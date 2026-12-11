import { createClient } from "https://esm.sh/@supabase/supabase-js@2.42.0";
import { CONFIG } from "./shared-config.js";

const RATE_LIMIT_MAP = new Map();
const MAX_RATE_ENTRIES = 500;

function getEnv(name) {
  try {
    if (typeof Netlify !== "undefined" && Netlify?.env?.get) {
      return Netlify.env.get(name) || "";
    }
    if (typeof Deno !== "undefined" && Deno?.env?.get) {
      return Deno.env.get(name) || "";
    }
  } catch (_) {}
  return "";
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...extraHeaders
    }
  });
}

function getClientIp(req) {
  return (
    req.headers.get("x-nf-client-connection-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

function checkRateLimit(key, maxHits, windowMs) {
  const now = Date.now();
  if (RATE_LIMIT_MAP.size >= MAX_RATE_ENTRIES) {
    for (const [k, v] of RATE_LIMIT_MAP.entries()) {
      if (now > v.resetAt) RATE_LIMIT_MAP.delete(k);
    }
    if (RATE_LIMIT_MAP.size >= MAX_RATE_ENTRIES) {
      const oldestKey = RATE_LIMIT_MAP.keys().next().value;
      if (oldestKey) RATE_LIMIT_MAP.delete(oldestKey);
    }
  }
  const entry = RATE_LIMIT_MAP.get(key);
  if (!entry || now > entry.resetAt) {
    RATE_LIMIT_MAP.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxHits) return false;
  entry.count += 1;
  return true;
}

function thaiDigitsToAscii(str) {
  const thaiNums = "๐๑๒๓๔๕๖๗๘๙";
  return String(str || "").replace(/[๐-๙]/g, (d) => String(thaiNums.indexOf(d)));
}

export default async (req) => {
  const url = new URL(req.url);
  const serviceKey = getEnv("SUPABASE_SERVICE_ROLE_KEY");
  const isReviewSubmit = req.method === "POST" && !url.pathname.endsWith("/helpful");
  const activeKey = (isReviewSubmit && serviceKey) ? serviceKey : CONFIG.SUPABASE_KEY;
  const supabase = createClient(CONFIG.SUPABASE_URL, activeKey);

  // 1. GET: ดึงรีวิวที่ approved แล้ว
  if (req.method === "GET") {
    const profileId = Number(url.searchParams.get("profileId"));
    if (!Number.isInteger(profileId) || profileId <= 0) {
      return jsonResponse({ error: "Invalid profileId" }, 400, { "Cache-Control": "no-store" });
    }

    const [listRes, statsRes] = await Promise.all([
      supabase
        .from("profile_reviews")
        .select("id, reviewer_name, rating, title, comment, tags, helpful_count, created_at")
        .eq("profile_id", profileId)
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("profile_reviews")
        .select("rating", { count: "exact" })
        .eq("profile_id", profileId)
        .eq("status", "approved")
    ]);

    const { data: reviews, error } = listRes;
    if (error || !Array.isArray(reviews)) {
      if (error) console.error("reviews-api GET error:", error.code, error.message);
      return jsonResponse({ reviews: [], avg: "5.0", count: 0 }, 200, { "Cache-Control": "no-store" });
    }

    const ratingRows = Array.isArray(statsRes?.data) && statsRes.data.length > 0 ? statsRes.data : reviews;
    const count = statsRes?.count ?? ratingRows.length;
    const avg = ratingRows.length > 0
      ? (ratingRows.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / ratingRows.length).toFixed(1)
      : "5.0";

    return jsonResponse(
      { reviews, avg, count },
      200,
      { "Cache-Control": "public, max-age=15, s-maxage=30" }
    );
  }

  // 2. POST /api/reviews/helpful: กดปุ่มมีประโยชน์
  if (req.method === "POST" && url.pathname.endsWith("/helpful")) {
    const ip = getClientIp(req);
    if (ip !== "unknown" && !checkRateLimit(`help:${ip}`, 20, 5 * 60 * 1000)) {
      return jsonResponse({ error: "กดบ่อยเกินไป กรุณารอสักครู่ค่ะ" }, 429);
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON" }, 400);
    }

    const reviewId = Number(body?.reviewId);
    if (!Number.isInteger(reviewId) || reviewId <= 0) {
      return jsonResponse({ error: "Invalid reviewId" }, 400);
    }

    const { error: rpcErr } = await supabase.rpc("increment_review_helpful", {
      review_id_to_update: reviewId
    });
    if (rpcErr) {
      console.error("reviews-api helpful RPC error:", rpcErr.code, rpcErr.message);
      return jsonResponse({ error: "ไม่สามารถบันทึกคะแนนได้" }, 500);
    }

    return jsonResponse({ success: true }, 200, { "Cache-Control": "no-store" });
  }

  // 3. POST /api/reviews: รับรีวิวใหม่
  if (req.method === "POST") {
    const ip = getClientIp(req);
    if (ip !== "unknown" && !checkRateLimit(`rev:${ip}`, 3, 10 * 60 * 1000)) {
      return jsonResponse(
        { error: "คุณส่งรีวิวถี่เกินไป กรุณารอสักครู่แล้วลองใหม่นะคะ" },
        429,
        { "Cache-Control": "no-store" }
      );
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: "รูปแบบข้อมูลไม่ถูกต้อง" }, 400);
    }

    if (!body || typeof body !== "object") {
      return jsonResponse({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
    }

    const profileId = Number(body.profileId);
    const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5)));
    const title = String(body.title || "").replace(/\s+/g, " ").trim().slice(0, 80);
    const comment = String(body.comment || "").replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 400);
    const isAnon = Boolean(body.isAnon);
    const name = isAnon
      ? "ผู้ใช้ไม่ประสงค์ออกนาม"
      : (String(body.name || "").replace(/\s+/g, " ").trim().slice(0, 30) || "ผู้ใช้บริการ");
    const tags = Array.isArray(body.tags)
      ? [...new Set(
          body.tags
            .map((t) => String(t).replace(/^[^\p{L}\p{N}]+/u, "").replace(/[\uFE0F\u200D]/g, "").trim())
            .filter(Boolean)
        )].slice(0, 6)
      : [];

    if (!Number.isInteger(profileId) || profileId <= 0) {
      return jsonResponse({ error: "ไม่พบข้อมูลโปรไฟล์ที่ต้องการรีวิว" }, 400);
    }
    if (comment.length < 5) {
      return jsonResponse({ error: "กรุณากรอกความคิดเห็นอย่างน้อย 5 ตัวอักษรค่ะ" }, 400);
    }

    // กันสแปม 1 โปรไฟล์ต่อ 1 IP ส่งซ้ำติดๆ กัน
    if (ip !== "unknown" && !checkRateLimit(`rev:${ip}:${profileId}`, 1, 3 * 60 * 1000)) {
      return jsonResponse(
        { error: "คุณเพิ่งส่งรีวิวให้น้องคนนี้ไปเมื่อสักครู่ กรุณารอสัก 3 นาทีนะคะ" },
        429,
        { "Cache-Control": "no-store" }
      );
    }

    const rawCheckText = `${comment} ${title} ${isAnon ? "" : name}`;
    const asciiCheckText = thaiDigitsToAscii(rawCheckText);

    // 🟢 1. ยุบช่องว่างและอักขระคั่นระหว่างตัวเลขทิ้งก่อน เพื่อกันคนพิมพ์ "0 8 1 2 3 4..."
    const compactDigitsText = asciiCheckText.replace(/(\d)[\s.-]+(?=\d)/g, "$1");

    const hasUrl = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|me|in|th|co|info|ly|xyz|vip|io|site|club|top|click)\b)/i.test(asciiCheckText);
    const hasPhone = /(?:(?:\+?66|0)[689]\d{8}|0\d{8,9})/.test(compactDigitsText);
    
    // 🟢 2. ดักจับ LINE ให้ครอบคลุมคำเชื่อม เช่น "แอดไลน์มาที่", "ทักไลน์", "ไอดีไลน์"
    const hasLine = /((?:id\s*line|line\s*id|ไอดี\s*ไลน์|แอดไลน์|ทักไลน์|line|ไลน์)\s*(?:มาที่|หา|นะ|ครับ|ค่ะ|:)*\s*[:=@]?\s*[a-z0-9._-]{3,}|@[a-z0-9._-]{3,})/i.test(asciiCheckText);

    if (hasUrl || hasPhone || hasLine) {
      return jsonResponse(
        { error: "เพื่อความปลอดภัย ไม่อนุญาตให้ระบุเบอร์โทรศัพท์, ID LINE หรือลิงก์ภายนอกในรีวิวค่ะ" },
        400,
        { "Cache-Control": "no-store" }
      );
    }

    try {
      const { error: insErr } = await supabase.from("profile_reviews").insert([{
        profile_id: profileId,
        reviewer_name: name,
        is_anonymous: isAnon,
        rating,
        title: title || "รีวิวความประทับใจ",
        comment,
        tags,
        status: "pending"
      }]);

      if (insErr) {
        console.error("reviews-api insert error:", insErr.code, insErr.message, insErr.details);
        if (insErr.code === "23503") {
          return jsonResponse({ error: "ไม่พบโปรไฟล์นี้ในระบบ" }, 404);
        }
        return jsonResponse({ error: "เกิดข้อผิดพลาดในการบันทึก กรุณาลองใหม่อีกครั้ง" }, 500);
      }

      return jsonResponse(
        {
          success: true,
          message: "ส่งรีวิวเรียบร้อยแล้วค่ะ! แอดมินกำลังตรวจสอบความเรียบร้อยก่อนแสดงผลบนหน้าเว็บนะคะ"
        },
        200,
        { "Cache-Control": "no-store" }
      );
    } catch (e) {
      console.error("reviews-api unexpected error:", e?.message || e);
      return jsonResponse({ error: "เกิดข้อผิดพลาดในการบันทึก กรุณาลองใหม่อีกครั้ง" }, 500);
    }
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config = { path: ["/api/reviews", "/api/reviews/*"] };