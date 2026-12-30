import { createClient } from "https://esm.sh/@supabase/supabase-js@2.42.0";
import {
  CONFIG,
  getEnv,
  buildApiHeaders,
  enforceCanonicalDomain,
  normalizeThai,
  validateReviewContactLeak,
  detectReviewAbuse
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
    req.headers.get("client-ip") ||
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

async function sha256Hex(value) {
  const salt = getEnv("REVIEW_HASH_SALT") || getEnv("PURGE_SECRET") || "fmh-review-footprint-2026";
  const data = new TextEncoder().encode(`${salt}:${String(value || "")}`);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function generateSecureToken(length = 24) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

async function handleCreateReviewToken(req, body, supabase, serviceKey) {
  const pin = String(body.pin || body.secret || req.headers.get("x-purge-secret") || "").trim();
  const adminPin = getEnv("ADMIN_PIN");
  if (!pin || !((CONFIG.PURGE_SECRET && pin === CONFIG.PURGE_SECRET) || (adminPin && pin === adminPin))) {
    await new Promise((r) => setTimeout(r, 400));
    return jsonResponse({ error: "Unauthorized" }, 401);
  }
  if (!serviceKey) return jsonResponse({ error: "Missing SUPABASE_SERVICE_ROLE_KEY on Netlify" }, 500);
  const profileId = Number(body.profileId);
  if (!Number.isInteger(profileId) || profileId <= 0) return jsonResponse({ error: "Invalid profileId" }, 400);
  const hours = Math.min(720, Math.max(1, Number(body.expiresHours) || 168));
  const token = generateSecureToken(24);
  const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
  const { error: tokErr } = await supabase.from("review_tokens").insert([{ token, profile_id: profileId, expires_at: expiresAt }]);
  if (tokErr) return jsonResponse({ error: "Failed to create review token" }, 500);
  return jsonResponse({ success: true, token, profileId, expiresAt }, 200);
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

  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: buildApiHeaders({ "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, x-purge-secret" }) });
  }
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
  const isTokenEndpoint = cleanPath === "/api/reviews/token";
  const isBaseEndpoint = cleanPath === "/api/reviews";

  if (!isBaseEndpoint && !isHelpfulEndpoint && !isTokenEndpoint) {
    return jsonResponse({ error: "Not Found" }, 404);
  }

  const isPrivWrite = method === "POST" && (isBaseEndpoint || isTokenEndpoint);
  const activeKey = isPrivWrite && serviceKey ? serviceKey : CONFIG.SUPABASE_KEY;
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
          .select("id, reviewer_name, rating, title, comment, tags, helpful_count, is_verified_booking, created_at")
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

      const { data: rawReviews, error } = listRes;
      if (error || !Array.isArray(rawReviews)) {
        if (error) console.error("reviews-api GET error:", error.code, error.message);
        return jsonResponse({ reviews: [], avg: "5.0", count: 0 }, 200);
      }
      const reviews = rawReviews.filter((r) => !detectReviewAbuse(`${r.comment || ""} ${r.title || ""}`, r.rating));
      const ratingRows = Array.isArray(statsRes?.data) && statsRes.data.length > 0 ? statsRes.data : reviews;
      const count = Math.max(0, (statsRes?.count ?? ratingRows.length) - (rawReviews.length - reviews.length));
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

  if (method === "POST" && isTokenEndpoint) {
    const parsed = await parseSafeJsonBody(req);
    if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);
    return handleCreateReviewToken(req, parsed.data, supabase, serviceKey);
  }

  // 3. POST /api/reviews: รับรีวิวใหม่ (เกราะ 4 ชั้น)
  if (method === "POST" && isBaseEndpoint) {
    const parsed = await parseSafeJsonBody(req);
    if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);
    const body = parsed.data;
    if (body.action === "create_token") {
      return handleCreateReviewToken(req, body, supabase, serviceKey);
    }

    const ip = getClientIp(req);
    if (ip !== "unknown" && !checkRateLimit(`rev:${ip}`, 3, 10 * 60 * 1000)) {
      return jsonResponse({ error: "คุณส่งรีวิวถี่เกินไป กรุณารอสักครู่แล้วลองใหม่นะคะ" }, 429);
    }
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

    const rawUa = String(req.headers.get("user-agent") || "").trim().slice(0, 300);
    const rawFp = String(body.deviceFingerprint || "").trim().slice(0, 128);
    const [ipHash, uaHash, fpHash] = await Promise.all([
      ip !== "unknown" ? sha256Hex(ip) : Promise.resolve(null),
      rawUa ? sha256Hex(rawUa) : Promise.resolve(null),
      rawFp ? sha256Hex(rawFp) : Promise.resolve(null)
    ]);

    if (ip !== "unknown" && !checkRateLimit(`rev:${ip}:${profileId}`, 1, 3 * 60 * 1000)) {
      return jsonResponse({ error: "คุณเพิ่งส่งรีวิวให้น้องคนนี้ไปเมื่อสักครู่ กรุณารอสัก 3 นาทีนะคะ" }, 429);
    }

    if (serviceKey && (ipHash || fpHash)) {
      try {
        const d14 = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
        const d1 = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const orF = [ipHash ? `ip_hash.eq.${ipHash}` : "", fpHash ? `device_fingerprint.eq.${fpHash}` : ""].filter(Boolean);
        const dupRes = await supabase.from("profile_reviews").select("id").eq("profile_id", profileId).gte("created_at", d14).or(orF.join(",")).limit(1);
        if (!dupRes.error && Array.isArray(dupRes.data) && dupRes.data.length > 0) {
          return jsonResponse({ error: "คุณได้ส่งรีวิวให้โปรไฟล์นี้ไปแล้วค่ะ (จำกัด 1 ครั้งต่อ 14 วัน)" }, 429);
        }
        if (ipHash) {
          const burstRes = await supabase.from("profile_reviews").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", d1);
          if (!burstRes.error && (burstRes.count || 0) >= 3) {
            return jsonResponse({ error: "คุณส่งรีวิวครบโควต้าวันนี้แล้ว กรุณาลองใหม่วันพรุ่งนี้ค่ะ" }, 429);
          }
        }
      } catch (rlErr) {
        console.warn("reviews-api persistent rate-limit check skipped:", rlErr?.message || rlErr);
      }
    }

    const rawCheckText = `${comment} ${title} ${isAnon ? "" : name}`;
    if (validateReviewContactLeak(rawCheckText)) {
      return jsonResponse({ error: "เพื่อความปลอดภัย ไม่อนุญาตให้ระบุเบอร์โทรศัพท์, ID LINE หรือลิงก์ภายนอกในรีวิวนะคะ" }, 400);
    }

    const bookingToken = String(body.bookingToken || body.booking_token || "").trim();
    let isVerifiedBooking = false;
    if (bookingToken) {
      if (!serviceKey) return jsonResponse({ error: "ระบบยังไม่พร้อมตรวจสอบลิงก์ยืนยันการนัดพบค่ะ" }, 500);
      const { data: tokRow, error: tokErr } = await supabase
        .from("review_tokens")
        .select("id, profile_id, used_at, expires_at")
        .eq("token", bookingToken)
        .maybeSingle();
      if (tokErr || !tokRow || Number(tokRow.profile_id) !== profileId || tokRow.used_at || new Date(tokRow.expires_at).getTime() <= Date.now()) {
        return jsonResponse({ error: "ลิงก์ยืนยันการรีวิวไม่ถูกต้อง หมดอายุ หรือถูกใช้งานไปแล้วค่ะ" }, 400);
      }
      const { data: usedRows, error: updErr } = await supabase
        .from("review_tokens").update({ used_at: new Date().toISOString() }).eq("id", tokRow.id).is("used_at", null).select("id");
      if (updErr || !Array.isArray(usedRows) || usedRows.length === 0) {
        return jsonResponse({ error: "ลิงก์ยืนยันการรีวิวนี้ถูกใช้งานไปแล้วค่ะ" }, 400);
      }
      isVerifiedBooking = true;
    }

    const moderationReason = detectReviewAbuse(rawCheckText, rating);
    const initialStatus = moderationReason ? "rejected" : "pending";

    try {
      const { error: insErr } = await supabase.from("profile_reviews").insert([{
        profile_id: profileId, reviewer_name: name, is_anonymous: isAnon, rating,
        title: title || "รีวิวความประทับใจ", comment, tags, status: initialStatus, is_approved: false,
        ip_hash: ipHash, ua_hash: uaHash, device_fingerprint: fpHash,
        is_verified_booking: isVerifiedBooking, moderation_reason: moderationReason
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
          is_verified_booking: isVerifiedBooking,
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
