import { createClient } from "https://esm.sh/@supabase/supabase-js@2.42.0";
import {
  CONFIG,
  getEnv,
  buildApiHeaders,
  enforceCanonicalDomain,
  normalizeThai
} from "./shared-config.js";

const RATE_LIMIT_MAP = new Map();
const MAX_RATE_ENTRIES = 500;
const MAX_JSON_BODY_BYTES = 32 * 1024;

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: buildApiHeaders({
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "Netlify-CDN-Cache-Control": "no-store"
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

function makeTicketCode() {
  const d = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const rand = Array.from(bytes, (b) => chars[b % chars.length]).join("");
  return `CMP-${y}${m}${day}-${rand}`;
}

export default async (req) => {
  const domainRedirect = enforceCanonicalDomain(req);
  if (domainRedirect) return domainRedirect;

  const method = (req.method || "GET").toUpperCase();
  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: buildApiHeaders({
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type"
      })
    });
  }
  if (method !== "POST") {
    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  const ip = getClientIp(req);
  if (ip !== "unknown" && !checkRateLimit(`cmp:${ip}`, 4, 15 * 60 * 1000)) {
    return jsonResponse({ error: "คุณส่งคำร้องถี่เกินไป กรุณารอสักครู่แล้วลองใหม่" }, 429);
  }

  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > MAX_JSON_BODY_BYTES) {
    return jsonResponse({ error: "ขนาดข้อมูลใหญ่เกินกำหนด" }, 413);
  }

  let body = null;
  try {
    const raw = await req.text();
    if (raw.length > MAX_JSON_BODY_BYTES) return jsonResponse({ error: "ขนาดข้อมูลใหญ่เกินกำหนด" }, 413);
    body = JSON.parse(raw);
  } catch {
    return jsonResponse({ error: "รูปแบบข้อมูลไม่ถูกต้อง" }, 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonResponse({ error: "รูปแบบข้อมูลไม่ถูกต้อง" }, 400);
  }

  const category = normalizeThai(String(body.category || "")).trim().slice(0, 120);
  const targetInfo = normalizeThai(String(body.target_info || "")).trim().slice(0, 300);
  const description = normalizeThai(String(body.description || "")).trim().slice(0, 2000);
  const reporterName = normalizeThai(String(body.reporter_name || "")).trim().slice(0, 120);
  const contactChannel = String(body.contact_channel || "").trim().toLowerCase();
  const contactValue = normalizeThai(String(body.contact_value || "")).trim().slice(0, 160);
  const acceptedTerms = Boolean(body.accepted_terms);

  const rawUrls = Array.isArray(body.evidence_urls) ? body.evidence_urls : [];
  const evidenceUrls = rawUrls
    .map((u) => String(u || "").trim())
    .filter((u) => /^https:\/\/res\.cloudinary\.com\/tqfmkiye\/image\/upload\//i.test(u) && u.length <= 500)
    .slice(0, 4);

  if (category.length < 2) {
    return jsonResponse({ error: "กรุณาเลือกหัวข้อปัญหาที่ต้องการร้องเรียน" }, 400);
  }
  if (targetInfo.length < 2) {
    return jsonResponse({ error: "กรุณาระบุชื่อโปรไฟล์หรือลิงก์หน้าเว็บที่เกี่ยวข้อง" }, 400);
  }
  if (description.length < 15) {
    return jsonResponse({ error: "กรุณาระบุรายละเอียดข้อเท็จจริงอย่างน้อย 15 ตัวอักษร" }, 400);
  }
  if (evidenceUrls.length < 1) {
    return jsonResponse({ error: "ต้องแนบรูปภาพหลักฐานยืนยันความจริงอย่างน้อย 1 รูป" }, 400);
  }
  if (reporterName.length < 2) {
    return jsonResponse({ error: "กรุณาระบุชื่อจริงหรือชื่อที่ยืนยันตัวตนได้" }, 400);
  }
  if (!["phone", "line", "email"].includes(contactChannel)) {
    return jsonResponse({ error: "กรุณาเลือกประเภทช่องทางติดต่อกลับ" }, 400);
  }
  if (contactValue.length < 4) {
    return jsonResponse({ error: "กรุณาระบุข้อมูลติดต่อกลับที่สามารถติดต่อได้จริง" }, 400);
  }
  if (contactChannel === "phone" && !/^(?:\+?66|0)\d{8,9}$/.test(contactValue.replace(/[\s\-().]/g, ""))) {
    return jsonResponse({ error: "รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง" }, 400);
  }
  if (contactChannel === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactValue)) {
    return jsonResponse({ error: "รูปแบบอีเมลไม่ถูกต้อง" }, 400);
  }
  if (!acceptedTerms) {
    return jsonResponse({ error: "กรุณายืนยันข้อความรับรองความจริงและความรับผิดชอบทางกฎหมาย" }, 400);
  }

  const serviceKey = getEnv("SUPABASE_SERVICE_ROLE_KEY") || getEnv("SUPABASE_SERVICE_KEY");
  const activeKey = serviceKey || CONFIG.SUPABASE_KEY;
  const supabase = createClient(CONFIG.SUPABASE_URL, activeKey);

  const ticketCode = makeTicketCode();
  const userAgent = String(req.headers.get("user-agent") || "").trim().slice(0, 300);

  const { data, error } = await supabase
    .from("complaint_reports")
    .insert([{
      ticket_code: ticketCode,
      category,
      target_info: targetInfo,
      description,
      evidence_urls: evidenceUrls,
      reporter_name: reporterName,
      contact_channel: contactChannel,
      contact_value: contactValue,
            status: "pending",
      reporter_ip: ip,
      user_agent: userAgent
    }])
    .select("ticket_code, created_at")
    .single();

  if (error) {
    console.error("complaints-api insert error:", error.code, error.message);
    return jsonResponse({ error: "บันทึกข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" }, 500);
  }

  return jsonResponse({
    success: true,
    ticketCode: data?.ticket_code || ticketCode,
    createdAt: data?.created_at || new Date().toISOString()
  }, 200);
};
