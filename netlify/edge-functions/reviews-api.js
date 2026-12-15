import { createClient } from "https://esm.sh/@supabase/supabase-js@2.42.0";
import {
  CONFIG,
  getEnv,
  buildApiHeaders,
  enforceCanonicalDomain,
  normalizeThai,
  validateReviewContactLeak
} from "./shared-config.js";

const RATE_LIMIT_MAP = new Map();
const MAX_RATE_ENTRIES = 500;
const MAX_JSON_BODY_BYTES = 16 * 1024; // ป้องกัน Payload ขนาดใหญ่เกินจริง (16 KB)

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: buildApiHeaders({
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "Netlify-CDN-Cache-Control": "no-store",
      ...extraHeaders
    })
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

async function parseSafeJsonBody(req) {
  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > MAX_JSON_BODY_BYTES) {
    return { error: "Payload too large", status: 413 };
  }
  const rawText = await req.text();
  if (rawText.length > MAX_JSON_BODY_BYTES) {
    return { error: "Payload too large", status: 413 };
  }
  try {
    const data = JSON.parse(rawText);
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return { error: "รูปแบบข้อมูลไม่ถูกต้อง", status: 400 };
    }
    return { data };
  } catch {
    return { error: "รูปแบบ JSON ไม่ถูกต้อง", status: 400 };
  }
}

export default async (req) => {
  const domainRedirect = enforceCanonicalDomain(req);
  if (domainRedirect) return domainRedirect;

  const url = new URL(req.url);
  const cleanPath = url.pathname.replace(/\/+$/, "");
  const method = (req.method || "GET").toUpperCase();

  if (!["GET", "HEAD", "POST"].includes(method)) {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: {
        "Allow": "GET, HEAD, POST",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow"
      }
    });
  }

  const serviceKey = getEnv("SUPABASE_SERVICE_ROLE_KEY");
  const isHelpfulEndpoint = cleanPath === "/api/reviews/helpful";
  const isBaseEndpoint = cleanPath === "/api/reviews";

  if (!isBaseEndpoint && !isHelpfulEndpoint) {
    return jsonResponse({ error: "Not Found" }, 404);
  }

  const isReviewSubmit = method === "POST" && isBaseEndpoint;
  const activeKey = isReviewSubmit && serviceKey ? serviceKey : CONFIG.SUPABASE_KEY;
  const supabase = createClient(CONFIG.SUPABASE_URL, activeKey);

  // 1. GET / HEAD: ดึงรีวิวที่ approved แล้ว
  if (method === "GET" || method === "HEAD") {
    if (!isBaseEndpoint) {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: {
          "Allow": "POST",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow"
        }
      });
    }

    const profileId = Number(url.searchParams.get("profileId"));
    if (!Number.isInteger(profileId) || profileId <= 0) {
      return jsonResponse({ error: "Invalid profileId" }, 400);
    }

    try {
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
          .limit(1000)
      ]);

      const { data: reviews, error } = listRes;
      if (error || !Array.isArray(reviews)) {
        if (error) console.error("reviews-api GET error:", error.code, error.message);
        return jsonResponse({ reviews: [], avg: "5.0", count: 0 }, 200);
      }

      const ratingRows = Array.isArray(statsRes?.data) && statsRes.data.length > 0 ? statsRes.data : reviews;
      const count = statsRes?.count ?? ratingRows.length;
      const avg =
        ratingRows.length > 0
          ? (ratingRows.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / ratingRows.length).toFixed(1)
          : "5.0";

            return new Response(
        method === "HEAD" ? null : JSON.stringify({ reviews, avg, count }),
        {
          status: 200,
          headers: buildApiHeaders({
            "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=3600",
            "Netlify-CDN-Cache-Control": "public, s-maxage=3600, stale-while-revalidate=3600",
            "Netlify-Vary": "query=profileId"
          })
        }
      );

    } catch (e) {
      console.error("reviews-api GET unexpected error:", e?.message || e);
      return jsonResponse({ reviews: [], avg: "5.0", count: 0 }, 200);
    }
  }

  // 2. POST /api/reviews/helpful: กดปุ่มมีประโยชน์
  if (method === "POST" && isHelpfulEndpoint) {
    const ip = getClientIp(req);
    if (ip !== "unknown" && !checkRateLimit(`help:${ip}`, 20, 5 * 60 * 1000)) {
      return jsonResponse({ error: "กดบ่อยเกินไป กรุณารอสักครู่ค่ะ" }, 429);
    }

    const parsed = await parseSafeJsonBody(req);
    if (parsed.error) {
      return jsonResponse({ error: parsed.error }, parsed.status);
    }

    const reviewId = Number(parsed.data?.reviewId);
    if (!Number.isInteger(reviewId) || reviewId <= 0) {
      return jsonResponse({ error: "Invalid reviewId" }, 400);
    }

    try {
      const { error: rpcErr } = await supabase.rpc("increment_review_helpful", {
        review_id_to_update: reviewId
      });
      if (rpcErr) {
        console.error("reviews-api helpful RPC error:", rpcErr.code, rpcErr.message);
        return jsonResponse({ error: "ไม่สามารถบันทึกคะแนนได้" }, 500);
      }

      return jsonResponse({ success: true }, 200);
    } catch (e) {
      console.error("reviews-api helpful unexpected error:", e?.message || e);
      return jsonResponse({ error: "ไม่สามารถบันทึกคะแนนได้" }, 500);
    }
  }

  // 3. POST /api/reviews: รับรีวิวใหม่
  if (method === "POST" && isBaseEndpoint) {
    const ip = getClientIp(req);
    if (ip !== "unknown" && !checkRateLimit(`rev:${ip}`, 3, 10 * 60 * 1000)) {
      return jsonResponse(
        { error: "คุณส่งรีวิวถี่เกินไป กรุณารอสักครู่แล้วลองใหม่นะคะ" },
        429
      );
    }

    const parsed = await parseSafeJsonBody(req);
    if (parsed.error) {
      return jsonResponse({ error: parsed.error }, parsed.status);
    }

    const body = parsed.data;
    const profileId = Number(body.profileId);
    const rawRating = Number(body.rating);
    const rating = Number.isFinite(rawRating) ? Math.min(5, Math.max(1, Math.round(rawRating))) : 5;
    const title = normalizeThai(String(body.title || "")).replace(/\s+/g, " ").trim().slice(0, 80);
    const comment = normalizeThai(String(body.comment || ""))
      .replace(/\r\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .slice(0, 400);
    const isAnon = Boolean(body.isAnon);
    const name = isAnon
      ? "ผู้ใช้ไม่ประสงค์ออกนาม"
      : normalizeThai(String(body.name || "")).replace(/\s+/g, " ").trim().slice(0, 30) || "ผู้ใช้บริการ";
    const tags = Array.isArray(body.tags)
      ? [
          ...new Set(
            body.tags
              .map((t) =>
                normalizeThai(String(t || ""))
                  .replace(/^[^\p{L}\p{N}]+/u, "")
                  .replace(/[\uFE0F\u200D]/g, "")
                  .trim()
                  .slice(0, 24)
              )
              .filter(Boolean)
          )
        ].slice(0, 6)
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
        429
      );
    }

    const rawCheckText = `${comment} ${title} ${isAnon ? "" : name}`;
    if (validateReviewContactLeak(rawCheckText)) {
      return jsonResponse(
        { error: "เพื่อความปลอดภัย ไม่อนุญาตให้ระบุเบอร์โทรศัพท์, ID LINE หรือลิงก์ภายนอกในรีวิวนะคะ" },
        400
      );
    }

    try {
      const { error: insErr } = await supabase.from("profile_reviews").insert([
        {
          profile_id: profileId,
          reviewer_name: name,
          is_anonymous: isAnon,
          rating,
          title: title || "รีวิวความประทับใจ",
          comment,
          tags,
          status: "pending"
        }
      ]);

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
        200
      );
    } catch (e) {
      console.error("reviews-api unexpected error:", e?.message || e);
      return jsonResponse({ error: "เกิดข้อผิดพลาดในการบันทึก กรุณาลองใหม่อีกครั้ง" }, 500);
    }
  }

  return jsonResponse({ error: "Method Not Allowed" }, 405);
};
