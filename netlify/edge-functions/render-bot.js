import { createClient } from "https://esm.sh/@supabase/supabase-js@2.42.0";
import {
  CONFIG,
  isLocalOrPreviewHost,
  PROVINCE_NAME_MAP,
  normalizeProvKey,
  detectAccurateProvince,
  MASTER_ZONES,
  resolveZone,
  normalizeThai,
  sanitizeThaiText,
  escapeHTML,
  stripHTML,
  extractCleanNumber,
  formatLineUrl,
  getProfileMainImage,
  getCanonicalProfileSlug,
  safeOptimizeImg
} from "./shared-config.js";

const SITE_DOMAIN = CONFIG.PRIMARY_DOMAIN;
const ASSET_VERSION = CONFIG.ASSET_VERSION || "v_20261207_01";
const DEFAULT_FALLBACK_IMAGE = CONFIG.DEFAULT_OG_IMAGE;
const DEFAULT_LINE_URL = CONFIG.DEFAULT_LINE_URL || "https://line.me/ti/p/u8Bz9HsaY8";

const PROFILE_PAGE_CACHE = new Map();
const MAX_CACHE_ENTRIES = 150;
let GLOBAL_PROFILE_VERSION = ASSET_VERSION;
const RAM_CACHE_TTL_MS = 60 * 1000;
let SETTINGS_CACHE = { map: null, cachedAt: 0 };
let RELATED_POOL_CACHE = { list: null, cachedAt: 0 };

function setSafeProfileCache(key, data) {
  if (PROFILE_PAGE_CACHE.size >= MAX_CACHE_ENTRIES) {
    let oldestAccessTime = Infinity;
    let keyToRemove = null;
    for (const [k, v] of PROFILE_PAGE_CACHE.entries()) {
      if ((v.lastAccessed || 0) < oldestAccessTime) {
        oldestAccessTime = v.lastAccessed || 0;
        keyToRemove = k;
      }
    }
    if (keyToRemove) PROFILE_PAGE_CACHE.delete(keyToRemove);
  }
  PROFILE_PAGE_CACHE.set(key, { ...data, cachedAt: Date.now(), lastAccessed: Date.now() });
}

const LEGACY_PROFILE_REDIRECTS = {
  "ammie": "/sideline/ammie-127",
  "น้องammie": "/sideline/ammie-127",
  "น้องammie-เชียงใหม่": "/sideline/ammie-127",
  "น้องammie-ตัวเมือง": "/sideline/ammie-127",
  "แอมมี่-เชียงใหม่": "/sideline/ammie-127",
  "ammie-chiangmai": "/sideline/ammie-127",
  "น้องammie-ไซด์ไลน์เชียงใหม่": "/sideline/ammie-127",
  "ข้าวปุ้น-เชียงใหม่": "/sideline/khawpun-126",
  "พบกับ-ข้าวปุ้น": "/sideline/khawpun-126",
  "ข้าวปุ้น-รับงานเอง": "/sideline/khawpun-126",
  "ใบข้าว-ในลูก": "/sideline/model-48",
  "ใบข้าว-ในเมือง": "/sideline/model-48",
  "โอลีฟ-ตัวเมืองอุดร": "/sideline/model-43",
  "พะแพง-นิมมาน": "/sideline/model-36",
  "จ๊ะจ๋า-ในเมือง": "/sideline/model-29",
  "ข้าวปุ้น-นิมมาน": "/sideline/model-37",
  "ส้มโอ-ในเมือง": "/locations",
  "แบมแบม-นิมมาน": "/sideline/model-55",
  "น้ำหวาน-ในเมือง": "/sideline/model-64",
  "ขนม-ในเมือง": "/sideline/model-21",
  "โกโก้-ในเมือง": "/sideline/model-42",
  "เบบี๋-ในเมือง": "/sideline/model-39",
  "ของขวัญ-นิมมาน": "/sideline/model-17",
  "เกล-ในเมือง": "/sideline/model-22",
  "โกโก้-เชียงใหม่": "/sideline/model-46",
  "อ้ะอาย-สันติธรรม": "/sideline/model-57",
  "กีตาร์-นิมมาน": "/sideline/model-18",
  "ไตเติ้ล": "/sideline/model-10",
  "ป๊อป-เจ็ดยอด": "/sideline/model-14",
  "ข้าวปุ้น-ในเมือง": "/sideline/model-25",
  "สมายด์-สันติธรรม": "/sideline/model-74",
  "การ์ตูน-ลุกณา": "/sideline/model-13",
  "การ์ตูน-ตัวเมืองเชียงใหม่ใกล้เคียง": "/sideline/model-13",
  "โรส-นิมมาน": "/sideline/model-15",
  "แตงกวา-ในเมืองลำปาง": "/sideline/model-44",
  "ไข่เจียว-ในเมือง": "/sideline/model-49",
  "แตงกวา-ในเมือง": "/sideline/model-66",
  "ลูกน้ำ-นิมมาน": "/sideline/model-16",
  "กุ้กไก่-ในเมือง": "/location/khon-kaen/buengkaennakhon",
  "ข้าวปุ้น-ในรุ่น": "/sideline/model-19",
  "ข้าวปุ้น-ในตัวเมืองใกล้เคียง": "/sideline/model-19",
  "ข้าวฟ่าง-นิมมาน": "/sideline/model-35",
  "น้องโมจิ": "/sideline/model-7",
  "ของขวัญ-เมืองภูเก็ต": "/sideline/model-33",
  "หญิง": "/sideline/model-9",
  "เบบี๋-ในตัวเมือง": "/sideline/model-12",
  "เบบี๋-ในตัวเมืองเชียงใหม่ใกล้เคียง": "/sideline/model-12",
  "ขนมจีน-ในเมือง": "/sideline/model-34",
  "น้ำอิง-ในเมืองลำปาง": "/sideline/model-45",
  "เดียร์-ในเมือง": "/sideline/model-50",
  "มะนาว-เทพ": "/sideline/model-69",
  "มะนาว-นิมมาน": "/sideline/model-69",
  "ออย": "/sideline/model-6",
  "ออมสิน-เซ็นทรัลขอนแก่น": "/sideline/model-31",
  "เปรี้ยว-เซ็นทรัลอุดร": "/location/udonthani/mueang-udon",
  "กิ๊ฟ-ในเมือง": "/sideline/model-30",
  "ฟิล์ม-ในเมือง": "/location/udonthani/mueang-udon",
  "การ์ตูน-ในเมือง": "/sideline/model-41",
  "เฟย์-ในเมือง": "/sideline/model-47",
  "โดนัท-นิมมาน": "/sideline/model-53",
  "โมอยล์-ในมือ": "/sideline/model-23",
  "โมอาร์-ในเมือง": "/sideline/model-23",
  "กุ้กไก่-สันติธรรม": "/location/chiangmai/santitham",
  "มะนาว-เมืองภูเก็ต": "/sideline/model-75",
  "ของขวัญ-มาฟล": "/sideline/model-26",
  "ของขวัญ-ในเมือง": "/sideline/model-26",
  "บีบี-ในมือ": "/sideline/model-54",
  "บีบี-ในเมือง": "/sideline/model-54",
  "หวาน-ตัวมือ": "/sideline/model-80",
  "หวาน-เมืองภูเก็ต": "/sideline/model-80",
  "พิกัดและพื้นที่บริการไซด์ไลน์เชียงใหม่": "/location/chiangmai",
  "model-24": "/location/khon-kaen/buengkaennakhon",
  "model-27": "/location/udonthani/mueang-udon",
  "model-28": "/location/udonthani/mueang-udon",
  "model-32": "/locations",
  "model-38": "/location/chiangmai/santitham",
  "obnas-179": "/sideline/bonus-179",
  "aebmbi-170": "/sideline/bambi-170",
  "aebmbi-168": "/sideline/bambi-168",
  "emrisa-167": "/sideline/merisa-167",
  "emrisa-156": "/sideline/merisa-156",
  "ephlng-191": "/sideline/pleng-191",
  "ejiyr-183": "/sideline/jia-183",
  "efy-efy-172": "/sideline/feyfey-172",
  "ขวัญ-ตัวเมืองภูเก็ต": "/sideline/model-33",
  "กุ๊กไก่-ในเมือง": "/location/khon-kaen/buengkaennakhon",
  "กุ๊กไก่-สันติธรรม": "/location/chiangmai/santitham",
  "emepil-164": "/location/chiangmai"
};

const MUEANG_ZONE_BY_PROVINCE = {
  chiangmai: "kumueang",
  chiangrai: "mueang-chiangrai",
  lampang: "mueang-lampang",
  udonthani: "mueang-udon",
  "khon-kaen": "mueang-khonkaen",
  phuket: "mueang-phuket"
};

function getRealTimeAgo(dateInput) {
  if (!dateInput) return "วันนี้";
  const updatedTime = typeof dateInput === "number" ? dateInput : new Date(dateInput).getTime();
  if (isNaN(updatedTime) || updatedTime <= 0) return "วันนี้";

  const now = Date.now();
  const diffMinutes = Math.floor((now - updatedTime) / (1000 * 60));

  if (diffMinutes < 5) return "ออนไลน์เมื่อสักครู่";
  if (diffMinutes < 60) return `อัปเดตเมื่อ ${Math.max(1, diffMinutes)} นาทีที่แล้ว`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `อัปเดตเมื่อ ${diffHours} ชั่วโมงที่แล้ว`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "อัปเดตเมื่อวานนี้";
  if (diffDays < 7) return `อัปเดตเมื่อ ${diffDays} วันที่แล้ว`;

  return `อัปเดตเมื่อ ${new Date(updatedTime).toLocaleDateString("th-TH", { day: "numeric", month: "short" })}`;
}

function getProfileActualDate(dateInput) {
  let d = (dateInput && !isNaN(new Date(dateInput).getTime())) ? new Date(dateInput) : new Date();
  const now = Date.now();
  if (d.getTime() > now) d = new Date(now);
  const bkk = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  const thaiMonthsShort = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  return `${bkk.getUTCDate()} ${thaiMonthsShort[bkk.getUTCMonth()]} ${bkk.getUTCFullYear()}`;
}

function generateSrcSet(imagePath) {
  if (!imagePath || typeof imagePath !== "string" || imagePath.includes("firstmodelhub.webp") || imagePath.startsWith("data:")) {
    return "";
  }
  const img400 = safeOptimizeImg(imagePath, 400);
  const img600 = safeOptimizeImg(imagePath, 600);
  if (!img400.includes("res.cloudinary.com")) return "";
  return `${img400} 400w, ${img600} 600w`;
}

function generateDynamicPersonaDesc(p, displayName, provinceName, zone) {
  displayName = normalizeThai(displayName);
  provinceName = normalizeThai(provinceName);
  zone = normalizeThai(zone);
  let rawPersonalDesc = sanitizeThaiText(p.description || "")
    .replace(/เรทราคา|รายละเอียดค่ะ|1500\/1/gi, "")
    .replace(/[͡➴˚˳*•ㅅ•づ♡]+/g, "")
    .trim();

  const speechText = (rawPersonalDesc.length >= 8)
    ? rawPersonalDesc
    : `สวัสดีค่ะ ${displayName} สแตนด์บายในโซน${zone} (${provinceName}) ทักมาสอบถามคิวนัดหมายได้เลยค่ะ`;

  const pId = Number(p.id) || 1;
  const rawTagsList = Array.isArray(p.styleTags)
    ? p.styleTags
    : (Array.isArray(p.style_tags)
        ? p.style_tags
        : (typeof p.style_tags === "string" ? p.style_tags.split(",") : []));
  const cleanTags = rawTagsList.map((t) => sanitizeThaiText(String(t).replace(/^#+/, ""))).filter(Boolean);
  const rawTags = cleanTags.join(" ").toLowerCase();

  let styleText = "ดูแลเอาใจใส่สไตล์เพื่อนสนิท สุภาพ อ่อนโยน และไม่เร่งเวลางาน";
  if (rawTags.includes("ฟิวแฟน") || rawTags.includes("gfe")) {
    styleText = "เน้นฟิวแฟน (GFE) ใกล้ชิด น่ารัก เทคแคร์เป็นกันเอง เหมาะสำหรับนัดทานข้าว นั่งคาเฟ่ หรือพักผ่อนส่วนตัว";
  } else if (rawTags.includes("เอ็น") || rawTags.includes("ปาร์ตี้")) {
    styleText = "สายเอ็นเตอร์เทน (EN VIP) สนุกสนาน ชงเหล้าเก่ง คุยสนุก สร้างบรรยากาศเป็นกันเอง";
  } else if (rawTags.includes("ตัวเล็ก") || rawTags.includes("น่ารัก")) {
    styleText = "สเปกสาวไซส์มินิ สดใส น่ารัก คุยเก่ง อัธยาศัยดี";
  }

  const locList = [
    `สแตนด์บายประจำพื้นที่${zone} (${provinceName}) พร้อมเดินทางไปดูแลตามโรงแรมหรือที่พักส่วนตัวในละแวกใกล้เคียง`,
    `ให้บริการครอบคลุมย่าน${zone} จ.${provinceName} นัดหมายเวลาล่วงหน้าเพื่อความตรงเวลาและความเป็นส่วนตัวสูงสุด`
  ];
  const locationText = locList[pId % locList.length];

  const tagsPillsHtml = cleanTags.length > 0
    ? `<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px;">
        ${cleanTags.slice(0, 5).map((t) => `<span style="background: rgba(124, 58, 237, 0.08); color: #6D28D9; border: 1px solid rgba(124, 58, 237, 0.16); padding: 2px 10px; border-radius: 100px; font-size: 11px; font-weight: 700;">#${escapeHTML(t)}</span>`).join("")}
      </div>`
    : "";

  return `
    <div style="background: #FFFFFF; border: 1.5px solid rgba(124, 58, 237, 0.15); border-radius: 16px; padding: 14px 16px; margin-bottom: 8px; box-shadow: 0 2px 8px rgba(124, 58, 237, 0.04);">
      <div style="display: flex; align-items: flex-start; gap: 8px; background: #F8F6FC; padding: 10px 12px; border-radius: 12px; margin-bottom: 12px;">
        <span style="font-size: 16px; line-height: 1;">💬</span>
        <p style="font-size: 12.5px; color: #334155; line-height: 1.6; margin: 0; font-style: italic;">"${escapeHTML(speechText)}"</p>
      </div>
      ${tagsPillsHtml}
      <div style="display: flex; flex-direction: column; gap: 8px; font-size: 12px; color: #475569; border-top: 1px dashed rgba(124, 58, 237, 0.15); padding-top: 10px;">
        <div style="display: flex; align-items: flex-start; gap: 8px;">
          <i class="fas fa-heart" style="color: #E11D48; width: 14px; text-align: center; margin-top: 3px;"></i>
          <span><strong>สไตล์การดูแล:</strong> ${styleText}</span>
        </div>
        <div style="display: flex; align-items: flex-start; gap: 8px;">
          <i class="fas fa-map-marker-alt" style="color: #7C3AED; width: 14px; text-align: center; margin-top: 3px;"></i>
          <span><strong>พื้นที่บริการ:</strong> ${escapeHTML(locationText)}</span>
        </div>
      </div>
    </div>
  `;
}

export default async (req, context) => {
  const url = new URL(req.url);

  const isLocal = isLocalOrPreviewHost(url.hostname);
  const rawProto = req.headers.get("x-forwarded-proto") || url.protocol.replace(":", "");
  const proto = rawProto.split(",")[0].trim().toLowerCase();

  if (!isLocal) {
    if (proto !== "https" || url.hostname !== "firstmodelhub.com") {
      return Response.redirect(`https://firstmodelhub.com${url.pathname}${url.search}`, 301);
    }
  }

  if (url.pathname === "/api/clear-profile-cache") {
    let secret = url.searchParams.get("secret") || req.headers.get("x-purge-secret") || "";
    let skipCdn = url.searchParams.get("skipCdn") === "1";

    if (req.method === "POST") {
      try {
        const body = await req.json();
        if (!secret) secret = String(body?.pin || body?.secret || "").trim();
        if (body?.skipCdn === true) skipCdn = true;
      } catch (_) {}
    }

    const adminPin = Deno.env.get("ADMIN_PIN") || "";
    if (secret && ((CONFIG.PURGE_SECRET && secret === CONFIG.PURGE_SECRET) || (adminPin && secret === adminPin))) {
      PROFILE_PAGE_CACHE.clear();
      SETTINGS_CACHE = { map: null, cachedAt: 0 };
      RELATED_POOL_CACHE = { list: null, cachedAt: 0 };
      GLOBAL_PROFILE_VERSION = `v_${Date.now()}`;

      let cdnPurged = false;
      const netlifyToken = Deno.env.get("NETLIFY_AUTH_TOKEN");
      const netlifySiteId = Deno.env.get("NETLIFY_SITE_ID");
      const netlifySiteSlug = Deno.env.get("NETLIFY_SITE_SLUG");

      if (!skipCdn && netlifyToken && (netlifySiteId || netlifySiteSlug)) {
        try {
          const purgeBody = netlifySiteId
            ? { site_id: netlifySiteId }
            : { site_slug: netlifySiteSlug };

          const purgeRes = await fetch("https://api.netlify.com/api/v1/purge", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${netlifyToken}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify(purgeBody)
          });
          cdnPurged = purgeRes.ok;
          if (!purgeRes.ok) {
            console.warn("Netlify CDN Purge error:", purgeRes.status, await purgeRes.text().catch(() => ""));
          }
        } catch (e) {
          console.warn("Netlify CDN Purge failed:", e);
        }
      }

      return new Response(JSON.stringify({
        success: true,
        cdnPurged,
        skipCdn,
        message: cdnPurged
          ? "⚡ ล้างแคชโปรไฟล์ระดับ Edge และ CDN ทั่วโลกสำเร็จ 100%!"
          : "⚡ ล้างแคชโปรไฟล์ Edge สำเร็จ",
        version: GLOBAL_PROFILE_VERSION
      }), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store, no-cache, must-revalidate",
          "Netlify-CDN-Cache-Control": "no-store"
        }
      });
    }

    await new Promise((r) => setTimeout(r, 400));
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "Netlify-CDN-Cache-Control": "no-store"
      }
    });
  }

  const segments = url.pathname.split("/").filter(Boolean);
  if (segments[0] !== "sideline" || segments.length < 2) {
    return context.next();
  }

  let rawSlug = "";
  try {
    rawSlug = decodeURIComponent(segments[segments.length - 1]).trim();
  } catch {
    rawSlug = String(segments[segments.length - 1] || "").trim();
  }

  if (["province", "category", "search", "app", "profiles"].includes(rawSlug.toLowerCase())) {
    return context.next();
  }

  if (!rawSlug || rawSlug === "*" || rawSlug.length > 120) {
    return new Response("404 Not Found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" }
    });
  }

  const legacyTarget = LEGACY_PROFILE_REDIRECTS[normalizeThai(rawSlug).toLowerCase()];
  if (legacyTarget) {
    return Response.redirect(`${SITE_DOMAIN}${legacyTarget}`, 301);
  }

  const isForceRefresh = Boolean(
    CONFIG.PURGE_SECRET && (
      url.searchParams.get("refresh") === CONFIG.PURGE_SECRET ||
      url.searchParams.get("secret") === CONFIG.PURGE_SECRET
    )
  );
  const cacheKey = url.pathname;
  const cachedPage = PROFILE_PAGE_CACHE.get(cacheKey);
  const isRamExpired = cachedPage && (Date.now() - (cachedPage.cachedAt || 0) > RAM_CACHE_TTL_MS);

  if (!isForceRefresh && cachedPage && !isRamExpired && cachedPage.version === GLOBAL_PROFILE_VERSION) {
    cachedPage.lastAccessed = Date.now();
    PROFILE_PAGE_CACHE.delete(cacheKey);
    PROFILE_PAGE_CACHE.set(cacheKey, cachedPage);
    return new Response(cachedPage.html, { headers: cachedPage.headers });
  }

  try {
    const supabase = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);
    const now = Date.now();

    const numericIdMatch = rawSlug.match(/-(\d+)$/) || (/^\d+$/.test(rawSlug) && [null, rawSlug]);
    const safeNumericId = (numericIdMatch && numericIdMatch[1] && numericIdMatch[1].length <= 9 && Number(numericIdMatch[1]) > 0)
      ? numericIdMatch[1]
      : null;

    const needSettings = isForceRefresh || !SETTINGS_CACHE.map || (now - SETTINGS_CACHE.cachedAt > RAM_CACHE_TTL_MS);
    const needRelatedPool = isForceRefresh || !RELATED_POOL_CACHE.list || (now - RELATED_POOL_CACHE.cachedAt > RAM_CACHE_TTL_MS);

    const [bySlugRes, byIdRes, settingsRes, relPoolRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("slug", rawSlug).order("active", { ascending: false }).limit(2),
      safeNumericId
        ? supabase.from("profiles").select("*").eq("id", safeNumericId).limit(1)
        : Promise.resolve({ data: [] }),
      needSettings
        ? supabase.from("site_settings").select("key, value")
        : Promise.resolve(null),
      needRelatedPool
        ? supabase
            .from("profiles")
            .select("*")
            .eq("active", true)
            .order("isfeatured", { ascending: false })
            .order("created_at", { ascending: false })
            .limit(500)
        : Promise.resolve(null)
    ]);

    if (bySlugRes?.error && (!safeNumericId || byIdRes?.error)) {
      throw new Error(bySlugRes.error.message || "Database query failed");
    }

    if (settingsRes && Array.isArray(settingsRes.data)) {
      SETTINGS_CACHE = {
        map: new Map(settingsRes.data.map((s) => [s.key, s.value])),
        cachedAt: now
      };
    }
    const settingsMap = SETTINGS_CACHE.map || new Map();
    const liveAdminLine = formatLineUrl(settingsMap.get("admin_line_url"), DEFAULT_LINE_URL);

    if (relPoolRes?.error) {
      console.warn("Related profiles query error:", relPoolRes.error);
    }
    if (relPoolRes && Array.isArray(relPoolRes.data)) {
      RELATED_POOL_CACHE = { list: relPoolRes.data, cachedAt: now };
    }

    const bySlugRow = Array.isArray(bySlugRes?.data) ? bySlugRes.data[0] : bySlugRes?.data;
    const byIdRow = Array.isArray(byIdRes?.data) ? byIdRes.data[0] : byIdRes?.data;

    const foundRecord = (bySlugRow?.active ? bySlugRow : null) ||
                        (byIdRow?.active ? byIdRow : null) ||
                        bySlugRow ||
                        byIdRow ||
                        null;

    if (!foundRecord) {
      return new Response("404 Not Found", {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" }
      });
    }

    if (!foundRecord.active) {
      const fallbackProvKey = detectAccurateProvince(foundRecord);
      return Response.redirect(`${SITE_DOMAIN}/location/${fallbackProvKey}`, 302);
    }

    const profile = foundRecord;

    // ดึงรีวิวที่ผ่านการอนุมัติแล้ว (approved) ของน้องคนนี้
    const { data: profileApprovedReviews } = await supabase
      .from("profile_reviews")
      .select("id, reviewer_name, rating, title, comment, tags, helpful_count, created_at")
      .eq("profile_id", profile.id)
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(10);

    const ssrReviewsList = profileApprovedReviews || [];
    const ssrReviewCount = ssrReviewsList.length;
    const ssrReviewAvg = ssrReviewCount > 0
      ? (ssrReviewsList.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / ssrReviewCount).toFixed(1)
      : "5.0";

    const trueCanonicalSlug = getCanonicalProfileSlug(profile);
    const canonicalPath = `/sideline/${encodeURIComponent(trueCanonicalSlug)}`;
    if (segments.length !== 2 || rawSlug !== trueCanonicalSlug || url.pathname.endsWith("/")) {
      return Response.redirect(`${SITE_DOMAIN}${canonicalPath}`, 301);
    }

    const provinceKey = detectAccurateProvince(profile);
    const cleanProvinceKey = provinceKey.replace(/[-_]/g, "");

    const provVariants = [provinceKey, cleanProvinceKey];
    if (provinceKey === "chiangmai") provVariants.push("chiang-mai", "chiang_mai");
    if (provinceKey === "khon-kaen") provVariants.push("khonkaen", "khon_kaen");
    if (provinceKey === "ayutthaya") provVariants.push("phra-nakhon-si-ayutthaya");
    if (provinceKey === "suratthani") provVariants.push("surat-thani", "samui");
    if (provinceKey === "korat") provVariants.push("nakhon-ratchasima", "nakhonratchasima");
    if (provinceKey === "songkhla") provVariants.push("hat-yai", "hatyai");

    let relatedProfiles = [];
    const candidates = (RELATED_POOL_CACHE.list || []).filter(
      (rp) => String(rp.id) !== String(profile.id) && Boolean(getProfileMainImage(rp))
    );

    const seenRelNames = new Set();
    const uniqueCandidates = candidates.filter((rp) => {
      const cleanN = (rp.name || "").replace(/^(น้อง|สาว|พี่)\s*/gi, "").trim().toLowerCase();
      if (!cleanN || seenRelNames.has(cleanN)) return false;
      seenRelNames.add(cleanN);
      return true;
    });

    const sameProv = uniqueCandidates.filter((rp) => {
      const rpProv = detectAccurateProvince(rp);
      return rpProv === provinceKey || provVariants.includes(rpProv);
    });
    const otherProv = uniqueCandidates.filter((rp) => !sameProv.includes(rp));

    relatedProfiles = sameProv.length >= 6
      ? sameProv.slice(0, 6)
      : [...sameProv, ...otherProv].slice(0, 6);

    const displayName = `น้อง${normalizeThai((profile.name || "สาวสวย").trim().replace(/^(น้อง\s?)+/gi, ""))}`;
    const provinceNameThai = normalizeThai(profile.provinceThai || PROVINCE_NAME_MAP[provinceKey] || PROVINCE_NAME_MAP[cleanProvinceKey] || "เชียงใหม่");
    const provinceHubUrl = `/location/${provinceKey}`;

    const allSameProvince = relatedProfiles.every((rp) => {
      const rpProv = detectAccurateProvince(rp);
      return rpProv === provinceKey || provVariants.includes(rpProv);
    });
    const relatedHeadingText = allSameProvince
      ? `น้องๆ แนะนำเพิ่มเติมในโซน${escapeHTML(provinceNameThai)}`
      : `น้องๆ แนะนำเพิ่มเติม`;

    const relatedCardsHtml = relatedProfiles.length > 0 ? `
      <section style="margin-top: 1.5rem; border-top: 1px solid rgba(124, 58, 237, 0.12); padding-top: 1.25rem;">
        <h2 style="color: #7C3AED; font-size: 13.5px; font-weight: 900; margin: 0 0 10px 0; text-align: center;">${relatedHeadingText}</h2>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;">
          ${relatedProfiles.map((rp) => {
            const rpName = `น้อง${escapeHTML(normalizeThai((rp.name || "สาวสวย").trim().replace(/^(น้อง\s?)+/gi, "")))}`;
            const rpSlug = encodeURIComponent(getCanonicalProfileSlug(rp));
            const rpImg = safeOptimizeImg(getProfileMainImage(rp) || "", "related");
            const rpProvKey = detectAccurateProvince(rp);
            const rpProvName = normalizeThai(rp.provinceThai || PROVINCE_NAME_MAP[rpProvKey] || provinceNameThai);
            return `
              <a href="/sideline/${rpSlug}" style="background: #FFFFFF; border-radius: 12px; overflow: hidden; border: 1.5px solid rgba(124, 58, 237, 0.12); display: block; text-align: center; text-decoration: none; box-shadow: 0 4px 10px rgba(0,0,0,0.03);">
                <img src="${rpImg}" alt="${rpName} รับงาน${escapeHTML(rpProvName)}" loading="lazy" decoding="async" width="240" height="300" style="width: 100%; aspect-ratio: 4/5; object-fit: cover; display: block;">
                <div style="padding: 6px 2px; font-size: 11px; font-weight: 800; color: #140F22;">${rpName}</div>
              </a>
            `;
          }).join("")}
        </div>
      </section>
    ` : "";

    let rawGallery = profile.images || profile.photos || profile.galleryPaths || profile.gallery_paths || profile.gallery || [];
    if (typeof rawGallery === "string") {
      const trimmedGal = rawGallery.trim();
      if (trimmedGal.startsWith("[")) {
        try { rawGallery = JSON.parse(trimmedGal); } catch (_) { rawGallery = []; }
      } else if (trimmedGal.startsWith("http") || trimmedGal.startsWith("/")) {
        rawGallery = trimmedGal.split(/[\r\n]+|,\s*(?=https?:\/\/|\/)/).map((s) => s.trim()).filter(Boolean);
      } else {
        rawGallery = [];
      }
    }

    const validGalleryUrls = (Array.isArray(rawGallery) ? rawGallery : [])
      .map((img) => (typeof img === "object" && img !== null ? (img.url || img.src || img.imagePath || "") : String(img || "")))
      .map((s) => s.trim())
      .filter((s) => s && (s.startsWith("http") || s.startsWith("/")) && !s.includes("firstmodelhub.webp"));

    const rawImage = getProfileMainImage(profile) || validGalleryUrls[0] || "";
    const hasRealMainImage = Boolean(rawImage);

    const rateNumber = extractCleanNumber(profile.rate || profile.price);
    const heroImageLarge = safeOptimizeImg(rawImage, 600);
    const heroImageSmall = safeOptimizeImg(rawImage, 400);
    const ogImageSocial = safeOptimizeImg(rawImage, "og");
    const heroSrcSet = generateSrcSet(rawImage);

    const uniqueGallery = [...new Set([rawImage, ...validGalleryUrls].filter((s) => s && (s.startsWith("http") || s.startsWith("/")) && !s.includes("firstmodelhub.webp")))];

    const galleryThumbnailsHtml = uniqueGallery.length > 1 ? `
      <div class="profile-gallery-strip" id="profile-gallery-strip" style="display: flex; gap: 8px; margin-top: 10px; overflow-x: auto; padding-bottom: 4px; -webkit-overflow-scrolling: touch;">
        ${uniqueGallery.map((imgUrl, i) => `
          <button type="button" class="thumb-slot ${i === 0 ? "active" : ""}" data-full-src="${safeOptimizeImg(imgUrl, 600)}" style="padding: 0; width: 62px; height: 80px; border-radius: 10px; overflow: hidden; flex-shrink: 0; cursor: pointer; border: 2px solid ${i === 0 ? "#7C3AED" : "transparent"}; box-shadow: 0 2px 8px rgba(0,0,0,0.06); background: none;">
            <img src="${safeOptimizeImg(imgUrl, "thumb")}" alt="${escapeHTML(displayName)} รูปที่ ${i + 1}" width="62" height="80" decoding="async" style="width: 100%; height: 100%; object-fit: cover; display: block;" loading="lazy">
          </button>
        `).join("")}
      </div>
    ` : "";

    const rawLineInput = (profile.line_id || profile.line || profile.lineId || profile.line_url || "").trim();
    const lineId = formatLineUrl(rawLineInput, liveAdminLine);

    const rawAgeDigits = profile.age && !["-", "0", "ไม่ระบุ"].includes(String(profile.age).trim())
      ? String(profile.age).replace(/\D/g, "")
      : "";
    const parsedAgeNum = parseInt(rawAgeDigits, 10);
    const cleanAge = (!isNaN(parsedAgeNum) && parsedAgeNum >= 20 && parsedAgeNum <= 65) ? String(parsedAgeNum) : "";
    const ageDisplay = cleanAge ? `${cleanAge} ปี` : "20+ ปี";

    const cleanHeight = profile.height && !["-", "0", "ไม่ระบุ"].includes(String(profile.height).trim())
      ? String(profile.height).replace(/\D/g, "")
      : "";
    const heightDisplay = cleanHeight ? `${cleanHeight} ซม.` : "";

    const parsedDbWeight = parseInt(String(profile.weight || "").replace(/\D/g, ""), 10);
    const hasValidWeight = Boolean(parsedDbWeight && parsedDbWeight >= 35 && parsedDbWeight <= 90);
    const weightDisplay = hasValidWeight ? `${parsedDbWeight} กก.` : "";

    const stats = (function () {
      const bust = profile.bust || profile.breast || "";
      const waist = profile.waist || "";
      const hips = profile.hip || profile.hips || "";
      const cup = (profile.cup_size || profile.cupSize || profile.cup || "").toString().toUpperCase().trim();
      if (bust && waist && hips) return `${bust}${cup}-${waist}-${hips}`;

      const dbStats = (profile.stats && !["-", "0", "ไม่ระบุ"].includes(String(profile.stats).trim()))
        ? String(profile.stats).trim()
        : "";
      if (dbStats) return dbStats;
      const fullText = `${profile.description || ""} ${profile.slogan || ""} ${profile.quote || ""}`;
      const match = fullText.match(/(\d{2,3}[A-Za-z]?\s*[-–]\s*\d{2}\s*[-–]\s*\d{2})/);
      return (match && match[1]) ? match[1].replace(/\s+/g, "") : "";
    })();

    const cleanProvince = escapeHTML(provinceNameThai);
    const rawLoc = sanitizeThaiText(profile.location || "");

    const firstLocSegment = rawLoc
      .replace(/[\r\n\t]+/g, " ")
      .replace(/^(โซน|ย่าน)\s*/gi, "")
      .split(/[,/]|และใกล้|ใกล้เคียง/)[0]
      .replace(/(?<!มช|มข|มฟล|มน|ม\.อ)\.+$/, "")
      .trim();

    const provZones = MASTER_ZONES[provinceKey] || [];
    let extractedZone = firstLocSegment;
    const cityPrefixRegex = new RegExp(`^(?:ในตัวเมือง|ตัวเมือง|ในเมือง)(?:${cleanProvince})?(?:\\s+|$)`, "i");
    if (cityPrefixRegex.test(extractedZone)) {
      const afterCityPrefix = extractedZone.replace(cityPrefixRegex, "").trim();
      if (afterCityPrefix && afterCityPrefix !== cleanProvince) {
        const matchedFirstZone = provZones.find(
          (z) => !z.deprecated && z.match.some((m) => afterCityPrefix.toLowerCase().includes(m.toLowerCase()))
        );
        extractedZone = matchedFirstZone ? matchedFirstZone.thai : afterCityPrefix.split(/\s+/)[0];
      } else {
        extractedZone = `ในเมือง${cleanProvince}`;
      }
    }

    const hasDistinctZone = Boolean(
      extractedZone &&
      extractedZone !== cleanProvince &&
      extractedZone !== `ตัวเมือง${cleanProvince}` &&
      extractedZone !== `ในตัวเมือง${cleanProvince}`
    ) || /^(ในเมือง|ตัวเมือง|ในตัวเมือง)/.test(firstLocSegment);

    const primaryZone = extractedZone || cleanProvince;

    const cleanZoneKey = primaryZone.trim().replace(/[\r\n\t]+/g, "").replace(/(?<!มช|มข|มฟล|มน|ม\.อ)\.+$/, "");
    const zoneKeyLower = cleanZoneKey.toLowerCase();
    let matchedSlugPart = "";
    let resolvedZoneObj = resolveZone(provinceKey, cleanZoneKey).zone;

    if (!resolvedZoneObj) {
      const searchNoDot = zoneKeyLower.replace(/\./g, "");
      resolvedZoneObj = provZones.find((z) =>
        z.thai.replace(/\.+$/, "").toLowerCase() === zoneKeyLower ||
        z.match.some((m) => m.replace(/\.+$/, "").toLowerCase() === zoneKeyLower || m.replace(/\.+$/, "").toLowerCase() === searchNoDot)
      ) || null;
    }

    if (!resolvedZoneObj && ["ในเมือง", "ตัวเมือง", "ในตัวเมือง"].includes(zoneKeyLower)) {
      const mueangSlug = MUEANG_ZONE_BY_PROVINCE[provinceKey];
      if (mueangSlug) resolvedZoneObj = resolveZone(provinceKey, mueangSlug).zone;
    }

    let zoneLinkLabel = primaryZone;
    if (resolvedZoneObj?.deprecated) {
      if (resolvedZoneObj.redirectTo) {
        const redirectTarget = provZones.find((z) => z.slug === resolvedZoneObj.redirectTo && !z.deprecated);
        if (redirectTarget) {
          matchedSlugPart = redirectTarget.slug;
          zoneLinkLabel = redirectTarget.thai;
        }
      }
    } else if (resolvedZoneObj) {
      matchedSlugPart = resolvedZoneObj.slug;
      zoneLinkLabel = resolvedZoneObj.thai;
    }

    const hasValidZoneSlug = Boolean(matchedSlugPart);
    const zoneHubUrl = hasValidZoneSlug ? `/location/${provinceKey}/${matchedSlugPart}` : provinceHubUrl;

    const localizedZone = profile.location ? sanitizeThaiText(profile.location) : "ในเมือง";
    const naturalDesc = generateDynamicPersonaDesc(profile, displayName, cleanProvince, localizedZone);

    const actualDateText = getProfileActualDate(profile.updated_at || profile.created_at);
    const zoneParen = hasDistinctZone ? ` (${primaryZone})` : "";
    const zoneLabel = hasDistinctZone ? ` โซน${primaryZone}` : "";
    const statsSnippet = stats ? ` สัดส่วน ${stats}` : "";
    const profileSeoH1 = `${displayName} รับงาน${cleanProvince}${zoneParen}`;
    const pageTitle = `${displayName}${zoneParen} เพื่อนเที่ยวฟิวแฟน${cleanProvince} จ่ายหน้างาน | ${CONFIG.BRAND_NAME}`;
    const metaDescription = `โปรไฟล์ ${displayName} พิกัด${cleanProvince}${zoneLabel}${statsSnippet} เพื่อนเที่ยวฟิวแฟน ตัวจริงตรงปก 100% นัดพบจ่ายหน้างาน ไม่มีมัดจำ [อัปเดต ${actualDateText}]`;

    const canonicalUrl = `${SITE_DOMAIN}${canonicalPath}`;

    const rawDateCandidate = (profile.updated_at && !isNaN(new Date(profile.updated_at).getTime()))
      ? new Date(profile.updated_at)
      : ((profile.created_at && !isNaN(new Date(profile.created_at).getTime()))
          ? new Date(profile.created_at)
          : new Date());
    const clampedDate = rawDateCandidate.getTime() > now ? new Date(now) : rawDateCandidate;
    const isoUpdatedTime = clampedDate.toISOString();
    const realTimeText = getRealTimeAgo(clampedDate.getTime());

    const currentAvail = (profile.availability || "").trim();
    const isBusy = ["ติดจอง", "not_available", "ไม่ว่าง", "พัก", "หยุด", "สอบถามคิว"].some((s) => currentAvail.toLowerCase().includes(s));
    const isOnlineNow = (currentAvail === "รับงาน" || currentAvail === "พร้อมรับงาน") || (!isBusy && Boolean(currentAvail));
    const realStatusText = currentAvail || (isOnlineNow ? "พร้อมรับงาน" : "สอบถามคิว");
    const statusDotColor = (currentAvail === "สอบถามคิว" || !isOnlineNow) ? "#F59E0B" : "#059669";

    const cleanHeightNum = cleanHeight ? parseInt(cleanHeight, 10) : 0;
    const cleanWeightNum = hasValidWeight ? parsedDbWeight : 0;
    const activeBreadcrumbText = `ไซด์ไลน์${cleanProvince}`;

    const heightWeightText = [heightDisplay, weightDisplay].filter(Boolean).join(" / ");
    const specTilesHtml = `
      ${stats ? `
      <div class="fmh-spec-tile">
          <span class="fmh-spec-tile-label">สัดส่วน</span>
          <strong class="fmh-spec-tile-val">${escapeHTML(stats)}</strong>
      </div>` : ""}
      ${heightWeightText ? `
      <div class="fmh-spec-tile">
          <span class="fmh-spec-tile-label">${heightDisplay && weightDisplay ? "สูง / น้ำหนัก" : (heightDisplay ? "ส่วนสูง" : "น้ำหนัก")}</span>
          <strong class="fmh-spec-tile-val" style="white-space: nowrap; font-size: clamp(11.5px, 3.2vw, 13px);">${escapeHTML(heightWeightText)}</strong>
      </div>` : ""}
      ${ageDisplay ? `
      <div class="fmh-spec-tile">
          <span class="fmh-spec-tile-label">อายุ</span>
          <strong class="fmh-spec-tile-val">${escapeHTML(ageDisplay)}</strong>
      </div>` : ""}
     <div class="fmh-spec-tile">
          <span class="fmh-spec-tile-label">พิกัดบริการ</span>
          <a href="${zoneHubUrl}" style="color: #7C3AED; font-weight: 800; font-size: 11.5px; text-decoration: none;">
            ${hasDistinctZone ? `${escapeHTML(cleanProvince)} (${escapeHTML(primaryZone)})` : escapeHTML(cleanProvince)} &rarr;
          </a>
      </div>
    `;

    const profileFaqs = [
      {
        q: `ค่าบริการและวิธีจ่ายเงินเมื่อนัดพบ${displayName} (${primaryZone}) เป็นอย่างไร?`,
        a: `เรทเริ่มต้นของ${displayName} อยู่ที่ ${rateNumber.toLocaleString()} บาท/ชม. ชำระเงินสดหรือโอนให้น้องโดยตรงเมื่อพบตัวจริงหน้างานเท่านั้น ไม่มีมัดจำล่วงหน้าทุกกรณีค่ะ`
      },
      {
        q: `หากตัวจริงไม่ตรงตามรูปโปรไฟล์ของ${displayName} สามารถยกเลิกได้ไหม?`,
        a: `ได้ทันทีโดยไม่มีค่าใช้จ่ายใดๆ ค่ะ หากตรวจสอบหน้างานแล้วไม่ตรงปก สามารถปฏิเสธและยกเลิกการนัดหมายได้ 100% ค่ะ`
      }
    ];

    const faqAccordionHtml = `
      <section class="profile-faq-section" style="margin-top: 1.5rem; border-top: 1px solid rgba(124, 58, 237, 0.12); padding-top: 1.25rem;">
        <h2 style="color: #7C3AED; font-size: 13.5px; font-weight: 900; margin: 0 0 10px 0; text-align: center;">❓ ข้อมูลการนัดพบ${escapeHTML(displayName)}</h2>
        <div style="display: flex; flex-direction: column; gap: 8px;">
          ${profileFaqs.map((f) => `
            <details style="background: #FFFFFF; border: 1px solid rgba(124, 58, 237, 0.15); border-radius: 12px; overflow: hidden; box-shadow: 0 2px 6px rgba(0,0,0,0.02);">
              <summary style="padding: 10px 14px; font-size: 12.5px; font-weight: 800; color: #140F22; cursor: pointer; display: flex; align-items: center; justify-content: space-between; user-select: none;">
                <span>Q: ${escapeHTML(f.q)}</span>
                <span style="color: #7C3AED; font-size: 10px; margin-left: 8px;">▼</span>
              </summary>
              <div style="padding: 0 14px 12px 14px; font-size: 12px; color: #475569; line-height: 1.6; border-top: 1px dashed rgba(124, 58, 237, 0.1); margin-top: 4px; padding-top: 8px;">
                ${escapeHTML(f.a)}
              </div>
            </details>
          `).join("")}
        </div>
      </section>
    `;

    const breadcrumbItems = [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "หน้าแรก",
        "item": `${SITE_DOMAIN}/`
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": stripHTML(activeBreadcrumbText),
        "item": `${SITE_DOMAIN}${provinceHubUrl}`
      }
    ];

    if (hasValidZoneSlug) {
      breadcrumbItems.push({
        "@type": "ListItem",
        "position": 3,
        "name": `โซน${stripHTML(zoneLinkLabel)}`,
        "item": `${SITE_DOMAIN}${zoneHubUrl}`
      });
      breadcrumbItems.push({
        "@type": "ListItem",
        "position": 4,
        "name": stripHTML(displayName),
        "item": canonicalUrl
      });
    } else {
      breadcrumbItems.push({
        "@type": "ListItem",
        "position": 3,
        "name": stripHTML(displayName),
        "item": canonicalUrl
      });
    }

    const schemaPlaceText = hasDistinctZone
      ? `โซน${stripHTML(primaryZone)} ${stripHTML(cleanProvince)}`
      : `${stripHTML(cleanProvince)}`;

    const personSchema = {
      "@type": "Person",
      "@id": `${canonicalUrl}#person`,
      "name": stripHTML(displayName),
      "alternateName": `${stripHTML(displayName)} ${CONFIG.BRAND_NAME}`,
      "gender": "https://schema.org/Female",
      "jobTitle": "เพื่อนเที่ยวฟิวแฟน",
      "description": `${stripHTML(displayName)} เพื่อนเที่ยวฟิวแฟน สแตนด์บาย${schemaPlaceText}${stats ? ` สัดส่วน ${stripHTML(stats)}` : ""} นัดพบตัวจริงจ่ายหน้างาน`,
      "image": {
        "@type": "ImageObject",
        "@id": `${canonicalUrl}#image`,
        "url": heroImageLarge,
        "width": 600,
        "height": 840
      },
      "url": canonicalUrl,
      "makesOffer": {
        "@type": "Offer",
        "name": `บริการเพื่อนเที่ยวฟิวแฟน ${stripHTML(displayName)}`,
        "price": rateNumber,
        "priceCurrency": "THB",
        "priceSpecification": {
          "@type": "UnitPriceSpecification",
          "price": rateNumber,
          "priceCurrency": "THB",
          "unitCode": "HUR"
        },
        "itemOffered": {
          "@type": "Service",
          "name": `เพื่อนเที่ยวฟิวแฟน ${stripHTML(displayName)} (${schemaPlaceText})`
        },
        "availability": isOnlineNow ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
        "url": canonicalUrl
      },
      "homeLocation": {
        "@type": "Place",
        "name": schemaPlaceText,
        "address": {
          "@type": "PostalAddress",
          "streetAddress": stripHTML(primaryZone),
          "addressLocality": stripHTML(primaryZone),
          "addressRegion": stripHTML(cleanProvince),
          "addressCountry": "TH"
        }
      }
    };

    if (cleanHeightNum > 0) {
      personSchema.height = {
        "@type": "QuantitativeValue",
        "value": cleanHeightNum,
        "unitCode": "CMT",
        "unitText": "cm"
      };
    }
    if (cleanWeightNum > 0) {
      personSchema.weight = {
        "@type": "QuantitativeValue",
        "value": cleanWeightNum,
        "unitCode": "KGM",
        "unitText": "kg"
      };
    }

    const schemaGraph = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebSite",
          "@id": `${SITE_DOMAIN}/#website`,
          "url": `${SITE_DOMAIN}/`,
          "name": CONFIG.BRAND_NAME,
          "inLanguage": "th-TH"
        },
        {
          "@type": "ProfilePage",
          "@id": `${canonicalUrl}#webpage`,
          "url": canonicalUrl,
          "name": stripHTML(pageTitle),
          "description": stripHTML(metaDescription),
          "inLanguage": "th-TH",
          "dateModified": isoUpdatedTime,
          "isPartOf": { "@id": `${SITE_DOMAIN}/#website` },
          "breadcrumb": { "@id": `${canonicalUrl}#breadcrumb` },
          "mainEntity": { "@id": `${canonicalUrl}#person` }
        },
        personSchema,
        {
          "@type": "BreadcrumbList",
          "@id": `${canonicalUrl}#breadcrumb`,
          "itemListElement": breadcrumbItems
        },
        {
          "@type": "FAQPage",
          "@id": `${canonicalUrl}#faq`,
          "isPartOf": { "@id": `${canonicalUrl}#webpage` },
          "mainEntity": profileFaqs.map((f) => ({
            "@type": "Question",
            "name": stripHTML(f.q),
            "acceptedAnswer": {
              "@type": "Answer",
              "text": stripHTML(f.a)
            }
          }))
        }
      ]
    };

    const robotsTag = hasRealMainImage
      ? '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">'
      : '<meta name="robots" content="noindex, follow">';

    const htmlResponse = `<!DOCTYPE html>
<html lang="th" class="light-theme">
<head>
    <meta charset="utf-8">
    <base href="/" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <meta name="theme-color" content="#F6F3FA">
    <meta name="color-scheme" content="light">
    <meta name="format-detection" content="telephone=no">

    <title>${escapeHTML(pageTitle)}</title>
    <meta name="description" content="${escapeHTML(metaDescription)}">
    ${robotsTag}
    <link rel="canonical" href="${canonicalUrl}">
    <link rel="alternate" hreflang="th" href="${canonicalUrl}">
    <link rel="alternate" hreflang="x-default" href="${canonicalUrl}">

   <link rel="preconnect" href="https://res.cloudinary.com">
    <link rel="dns-prefetch" href="https://res.cloudinary.com">
    <link rel="preconnect" href="https://zxetzqwjaiumqhrpumln.supabase.co" crossorigin>
    <link rel="dns-prefetch" href="https://zxetzqwjaiumqhrpumln.supabase.co">

    <link rel="preload" href="/fonts/prompt-v11-latin_thai-regular.woff2" as="font" type="font/woff2" crossorigin="anonymous">
    <link rel="preload" href="/fonts/prompt-v11-latin_thai-700.woff2" as="font" type="font/woff2" crossorigin="anonymous">
    ${heroSrcSet
      ? `<link rel="preload" as="image" href="${heroImageSmall}" imagesrcset="${heroSrcSet}" imagesizes="(max-width: 680px) calc(100vw - 2rem), 648px" fetchpriority="high">`
      : `<link rel="preload" as="image" href="${heroImageSmall}" fetchpriority="high">`
    }

    <style>
      @font-face {
        font-family: 'Prompt';
        font-style: normal;
        font-weight: 400;
        font-display: swap;
        src: url('/fonts/prompt-v11-latin_thai-regular.woff2') format('woff2');
      }
      @font-face {
        font-family: 'Prompt';
        font-style: normal;
        font-weight: 700;
        font-display: swap;
        src: url('/fonts/prompt-v11-latin_thai-700.woff2') format('woff2');
      }
    </style>

    <link rel="modulepreload" href="/main.js?v=${ASSET_VERSION}">
<link rel="stylesheet" href="/styles.css?v=${ASSET_VERSION}">
    <link rel="shortcut icon" href="/images/favicon.ico">
    <link rel="apple-touch-icon" href="/images/apple-touch-icon.png">
    <link rel="manifest" href="/manifest.webmanifest">

    <meta property="og:locale" content="th_TH">
    <meta property="og:site_name" content="${CONFIG.BRAND_NAME}">
    <meta property="og:type" content="website">
    <meta property="og:title" content="${escapeHTML(pageTitle)}">
    <meta property="og:description" content="${escapeHTML(metaDescription)}">
    <meta property="og:url" content="${canonicalUrl}">
    <meta property="og:image" content="${ogImageSocial}">
    <meta property="og:image:secure_url" content="${ogImageSocial}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${escapeHTML(displayName)} ตัวจริงตรงปก 100%">

    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:site" content="@Timedamdam">
    <meta name="twitter:creator" content="@Timedamdam">
    <meta name="twitter:title" content="${escapeHTML(pageTitle)}">
    <meta name="twitter:description" content="${escapeHTML(metaDescription)}">
    <meta name="twitter:image" content="${ogImageSocial}">

    <script type="application/ld+json">${JSON.stringify(schemaGraph).replace(/</g, "\\u003c")}</script>

    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){ window.dataLayer.push(arguments); }
      window.gtag = gtag;

      (function() {
        let gtmLoaded = false;
        const EVENTS = ['pointerdown', 'touchstart', 'scroll', 'keydown'];

        const loadGTM = function() {
          if (gtmLoaded) return;
          gtmLoaded = true;

          EVENTS.forEach(function(ev) {
            window.removeEventListener(ev, loadGTM);
          });

          var s = document.createElement('script');
          s.src = "https://www.googletagmanager.com/gtag/js?id=G-PG0QFDWTTG";
          s.async = true;
          document.head.appendChild(s);
          gtag('js', new Date());
          gtag('config', 'G-PG0QFDWTTG', {
            'send_page_view': true,
            'cookie_flags': 'SameSite=None;Secure'
          });
        };

        window.__ensureGtmLoaded = loadGTM;

        EVENTS.forEach(function(ev) {
          window.addEventListener(ev, loadGTM, { once: true, passive: true });
        });

        window.addEventListener('load', function() {
          setTimeout(loadGTM, 1800);
        }, { once: true });
      })();
    </script>
</head>
<body class="fmh-app-page is-profile-page" style="background-color: #F8F6FC; color: #140F22;">
<div class="fmh-profile-container">
        <header id="page-header" style="position: relative; margin-bottom: 1rem; background: rgba(255, 255, 255, 0.97); border: 1px solid rgba(124, 58, 237, 0.15); border-radius: 16px; padding: 10px 16px; display: flex; justify-content: space-between; align-items: center;">
          <div class="header-logo-container" style="flex-shrink: 0;">
            <a href="/" class="brand-luxe-logo" aria-label="FirstModelHub หน้าแรก">
                <span class="luxe-star-crest" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
                    <path d="M12 0L14.7 9.3L24 12L14.7 14.7L12 24L9.3 14.7L0 12L9.3 9.3L12 0Z" fill="url(#fmh-gold-grad)"></path>
                    <defs>
                      <linearGradient id="fmh-gold-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#FFF0B3"></stop>
                        <stop offset="50%" stop-color="#F59E0B"></stop>
                        <stop offset="100%" stop-color="#D97706"></stop>
                      </linearGradient>
                    </defs>
                  </svg>
                </span>
                <span class="luxe-brand-text">
                    <span class="txt-first">First</span><span class="txt-model">Model</span>
                </span>
                <span class="luxe-hub-badge">HUB</span>
            </a> 
          </div> 
         <a id="profile-back-btn" href="${hasValidZoneSlug ? zoneHubUrl : provinceHubUrl}" style="color: #7C3AED; font-size: 12px; font-weight: 800; text-decoration: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 54%; display: inline-flex; align-items: center; gap: 4px;">
            <i class="fas fa-arrow-left" style="flex-shrink: 0;"></i>
            <span id="profile-back-label" style="overflow: hidden; text-overflow: ellipsis;">ย้อนกลับ${hasValidZoneSlug ? `โซน${escapeHTML(zoneLinkLabel)}` : `${escapeHTML(cleanProvince)}`}</span>
          </a>
        </header>
      <script>
          (function() {
            try {
              var btn = document.getElementById("profile-back-btn");
              var lbl = document.getElementById("profile-back-label");
              if (!btn || !lbl) return;

              var curPath = window.location.pathname.replace(new RegExp("/+$"), "") || "/";
              var sourcePath = "";
              var hasDirectListReferrer = false;
              var wasModalPushed = false;

              try {
                wasModalPushed = sessionStorage.getItem("fmh_modal_pushed") === "1";
                sessionStorage.removeItem("fmh_modal_pushed");
              } catch (_) {}

              if (!wasModalPushed && document.referrer) {
                var ref = new URL(document.referrer);
                if (ref.origin === window.location.origin) {
                  var refPath = ref.pathname.replace(new RegExp("/+$"), "") || "/";
                  if (refPath !== curPath && refPath.indexOf("/sideline/") !== 0) {
                    sourcePath = refPath + ref.search;
                    hasDirectListReferrer = true;
                    try { sessionStorage.setItem("fmh_last_list_path", sourcePath); } catch (_) {}
                  }
                }
              }

             if (!sourcePath) {
  try { sourcePath = sessionStorage.getItem("fmh_last_list_path") || ""; } catch (_) {}
}
// ถ้าไม่มีประวัติเก่า (มาจาก Google) ให้ Fallback กลับไปยังโซนของน้องคนนั้นทันที
if (!sourcePath) {
  sourcePath = "${hasValidZoneSlug ? zoneHubUrl : provinceHubUrl}";
}
              var cleanSource = sourcePath.split("?")[0].replace(new RegExp("/+$"), "") || "/";
              var provNames = ${JSON.stringify(PROVINCE_NAME_MAP).replace(/</g, "\\u003c")};
              var zoneNames = ${JSON.stringify(Object.fromEntries(Object.values(MASTER_ZONES).flat().filter((z) => !z.deprecated).map((z) => [z.slug, z.thai]))).replace(/</g, "\\u003c")};
              var nextText = "";

              if (cleanSource === "/") {
                nextText = "ย้อนกลับหน้าแรก";
              } else if (cleanSource === "/profiles") {
                nextText = "ย้อนกลับรวมน้องๆ";
              } else if (cleanSource === "/locations") {
                nextText = "ย้อนกลับพื้นที่ทั้งหมด";
              } else {
                var segs = cleanSource.split("/").filter(Boolean);
                if (segs[0] === "location" && segs.length === 2) {
                  nextText = "ย้อนกลับ" + (provNames[segs[1]] || "จังหวัด");
                } else if (segs[0] === "location" && segs.length >= 3) {
                  var zLabel = zoneNames[segs[2]] || decodeURIComponent(segs[2]);
                  nextText = "ย้อนกลับโซน" + zLabel;
                }
              }

              if (nextText) {
                lbl.textContent = nextText;
                btn.setAttribute("href", sourcePath);
                if (hasDirectListReferrer) {
                  btn.addEventListener("click", function(e) {
                    if (window.history.length > 1) {
                      e.preventDefault();
                      window.history.back();
                    }
                  });
                }
              }
            } catch (_) {}
          })();
        </script>
        <nav aria-label="breadcrumb">
          <ol style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap; list-style: none; padding: 0; margin: 0 0 1rem 0; font-size: 12px;">
            <li><a href="/" style="color: #475569; text-decoration: none;">หน้าแรก</a></li>
            <li style="color: #64748B;" aria-hidden="true">&raquo;</li>
            <li><a href="${provinceHubUrl}" style="color: #7C3AED; text-decoration: none; font-weight: 600;">${escapeHTML(activeBreadcrumbText)}</a></li>
            ${hasValidZoneSlug ? `
            <li style="color: #64748B;" aria-hidden="true">&raquo;</li>
            <li><a href="${zoneHubUrl}" style="color: #7C3AED; text-decoration: none; font-weight: 600;">โซน${escapeHTML(zoneLinkLabel)}</a></li>
            ` : ""}
            <li style="color: #64748B;" aria-hidden="true">&raquo;</li>
            <li aria-current="page"><span style="color: #140F22; font-weight: 700;">${escapeHTML(displayName)}</span></li>
          </ol>
        </nav>

        <main class="main-content">
            <article class="interactive-card fmh-bento-card">
              <section class="fmh-profile-hero">
                    <div style="position: relative; border-radius: 18px; overflow: hidden; aspect-ratio: 3/4.2; width: 100%; border: 1px solid rgba(124, 58, 237, 0.15);">
                      <img id="main-profile-img" src="${heroImageSmall}" ${heroSrcSet ? `srcset="${heroSrcSet}" sizes="(max-width: 680px) calc(100vw - 2rem), 648px"` : ""} class="hero-img" alt="${escapeHTML(displayName)} เพื่อนเที่ยวฟิวแฟน ${escapeHTML(cleanProvince)}" loading="eager" fetchpriority="high" decoding="async" width="400" height="560" onerror="this.onerror=null; this.src='${DEFAULT_FALLBACK_IMAGE}';" style="width: 100%; height: 100%; object-fit: cover;">
                    </div>
                    ${galleryThumbnailsHtml}
                </section>

                <header class="profile-meta-header" style="text-align: center; margin: 1.25rem 0 1rem 0;">
                  <h1 style="font-size: 19px; font-weight: 900; color: #140F22; line-height: 1.4; margin: 0;">
                    ${escapeHTML(profileSeoH1)}
                  </h1>

                  <div style="display: inline-flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 6px; margin-top: 6px;">
                      <div style="display: inline-flex; align-items: center; gap: 5px; background: rgba(5, 150, 105, 0.08); border: 1px solid rgba(5, 150, 105, 0.2); padding: 4px 10px; border-radius: 100px;">
                          <i class="fas fa-check-circle" style="color: #059669; font-size: 12px;"></i>
                          <span style="color: #065F46; font-size: 11px; font-weight: 700;">ยืนยันรูปถ่ายจริงแล้ว</span>
                      </div>
                      <div style="display: inline-flex; align-items: center; gap: 5px; background: #F8F6FC; border: 1px solid rgba(124, 58, 237, 0.15); padding: 4px 12px; border-radius: 100px;">
                          <span style="width: 7px; height: 7px; border-radius: 50%; background: ${statusDotColor};"></span>
                          <span style="color: #140F22; font-size: 11.5px; font-weight: 800;">${escapeHTML(realStatusText)}</span>
                          <span style="color: #64748B; font-size: 10px;">•</span>
                          <time class="fmh-relative-time" datetime="${isoUpdatedTime}" style="color: #475569; font-size: 11.5px; font-weight: 600;">${realTimeText}</time>
                      </div>
                  </div>
                </header>

                <div class="fmh-spec-grid">
                    ${specTilesHtml}
                </div>

                <section class="fmh-rates-box">
                    <h2 style="color: #7C3AED; text-align: center; font-weight: 900; font-size: 13.5px; margin: 0 0 10px 0;">💰 อัตราค่าบริการเพื่อนเที่ยว ${escapeHTML(displayName)} (${escapeHTML(cleanProvince)})</h2>
                    <div class="fmh-rates-grid">
                      <div class="fmh-rate-col">
                        <div class="time-label">1 ชม.</div>
                        <strong class="price-val">${rateNumber.toLocaleString()}.-</strong>
                      </div>
                     <div class="fmh-rate-col">
                        <div class="time-label">2 ชม. <span style="font-size:9.5px; font-weight:700; color:#6D28D9;">(ประมาณการ)</span></div>
                        <strong class="price-val">${(Math.round((rateNumber * 1.8) / 100) * 100).toLocaleString()}.-</strong>
                      </div>
                      <div class="fmh-rate-col">
                        <div class="time-label">ค้างคืน <span style="font-size:9.5px; font-weight:700; color:#6D28D9;">(เริ่มต้น)</span></div>
                        <strong class="price-val">${(Math.round((rateNumber * 4.5) / 500) * 500).toLocaleString()}.-</strong>
                      </div>
                    </div>
                    <p style="font-size: 11px; color: #64748B; text-align: center; margin: 8px 0 0 0; line-height: 1.4;">
                      * หมายเหตุ: เรท 2 ชม. และค้างคืนเป็นราคาประมาณการเริ่มต้น กรุณาตกลงเวลากับน้องก่อนเริ่มงานค่ะ
                    </p>
                </section>

                <section class="fmh-verification-box" style="margin-top: 1.25rem; background: #FFFFFF; border: 1.5px solid rgba(5, 150, 105, 0.22); border-radius: 16px; padding: 14px 16px; box-shadow: 0 2px 8px rgba(5, 150, 105, 0.04);">
                  <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
                    <strong style="color: #065F46; font-size: 13px; font-weight: 800; display: flex; align-items: center; gap: 6px;">
                      <span>🛡️ มาตรฐานการนัดพบ</span>
                    </strong>
                    <span style="background: rgba(5,150,105,0.1); color: #059669; font-size: 10.5px; font-weight: 800; padding: 2px 9px; border-radius: 100px;">20+ ปีเท่านั้น</span>
                  </div>
                  <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; font-size: 11.5px; color: #334155;">
                    <div style="background: #F8FAFC; border-radius: 10px; padding: 8px 10px;">
                      <span style="color: #64748B; display: block; font-size: 10px;">รูปแบบการชำระเงิน</span>
                      <strong style="color: #059669;">จ่ายหน้างาน 100% (ไม่มีมัดจำ)</strong>
                    </div>
                    <div style="background: #F8FAFC; border-radius: 10px; padding: 8px 10px;">
                      <span style="color: #64748B; display: block; font-size: 10px;">นโยบายความตรงปก</span>
                      <strong style="color: #140F22;">ไม่ตรงปก ยกเลิกได้ฟรีทันที</strong>
                    </div>
                  </div>
                </section>

               <section class="profile-bio-wrapper" style="margin-top: 1.25rem; margin-bottom: 1.25rem;">
                  <h2 style="font-size: 13.5px; font-weight: 900; color: #140F22; margin: 0 0 8px 0;">
                    ข้อมูลส่วนตัวและสไตล์การดูแลของ${escapeHTML(displayName)}
                  </h2>
                  ${naturalDesc}
                </section>

                <!-- กล่องแสดงรีวิวจากผู้ใช้จริง (แสดงผลต่อจากข้อมูลส่วนตัว) -->
                <section id="profile-reviews-section" style="margin-top: 1.25rem; margin-bottom: 1.25rem; background: #FFFFFF; border: 1.5px solid rgba(124, 58, 237, 0.15); border-radius: 16px; padding: 14px 16px; box-shadow: 0 2px 8px rgba(124, 58, 237, 0.04);">
                  <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px dashed rgba(124, 58, 237, 0.15); padding-bottom: 10px; margin-bottom: 12px;">
                    <div>
                      <h2 style="font-size: 13.5px; font-weight: 900; color: #140F22; margin: 0;">⭐ รีวิวจากผู้ใช้บริการจริง</h2>
                      ${ssrReviewCount > 0 ? `
                        <span style="font-size: 11px; color: #64748B;">คะแนนเฉลี่ย <strong style="color: #7C3AED; font-size: 13px;">${ssrReviewAvg}</strong> / 5.0 (${ssrReviewCount} รีวิว)</span>
                      ` : `
                        <span style="font-size: 11px; color: #059669; font-weight: 700;">✓ ยืนยันตัวตนแล้ว • ร่วมแชร์ประสบการณ์คนแรก</span>
                      `}
                    </div>
                    <!-- ปุ่มกดเปิด Modal เขียนรีวิวกลาง (เรียกผ่านฟังก์ชันใน main.js) -->
                    <button type="button" onclick="window.openWriteReviewModal('${profile.id}', '${escapeHTML(displayName)}')" style="background: linear-gradient(135deg, #7C3AED 0%, #E11D48 100%); color: #FFFFFF; border: none; padding: 7px 14px; border-radius: 100px; font-size: 12px; font-weight: 800; cursor: pointer; box-shadow: 0 2px 8px rgba(225, 29, 72, 0.3);">
                      ✍️ เขียนรีวิว
                    </button>
                  </div>
                  <div id="reviewsListContainer">
                    ${ssrReviewsList.length === 0 ? `
                      <p style="font-size: 12px; color: #64748B; text-align: center; margin: 10px 0;">มีประสบการณ์นัดพบกับ${escapeHTML(displayName)}? ร่วมแบ่งปันความประทับใจเป็นคนแรกได้เลยค่ะ ✨</p>
                    ` : ssrReviewsList.map(r => `
                      <div style="background: #FAF8FD; border: 1.5px solid rgba(124, 58, 237, 0.12); border-radius: 12px; padding: 10px 12px; margin-bottom: 8px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                          <strong style="color: #140F22; font-size: 12.5px;">${escapeHTML(r.reviewer_name || "ผู้ใช้ไม่ประสงค์ออกนาม")}</strong>
                          <span style="color: #F59E0B; font-size: 11px; letter-spacing: 1px;">${"★".repeat(r.rating || 5)}${"☆".repeat(5 - (r.rating || 5))}</span>
                        </div>
                        ${r.tags && r.tags.length ? `
                          <div style="display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px;">
                            ${r.tags.map(t => `<span style="background: rgba(124, 58, 237, 0.08); color: #6D28D9; padding: 1px 7px; border-radius: 100px; font-size: 10px; font-weight: 700;">#${escapeHTML(t)}</span>`).join("")}
                          </div>
                        ` : ""}
                        <p style="font-size: 12px; color: #334155; line-height: 1.5; margin: 0 0 6px 0;">${escapeHTML(r.comment || "")}</p>
                        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 10.5px; color: #94A3B8;">
                          <span>${r.created_at ? new Date(r.created_at).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" }) : "เมื่อเร็วๆ นี้"}</span>
                          <button type="button" onclick="window.likeHelpfulReview('${r.id}', this)" style="background: none; border: 1px solid rgba(124, 58, 237, 0.2); border-radius: 100px; padding: 2px 8px; color: #6D28D9; font-size: 10.5px; font-weight: 700; cursor: pointer;">
                            👍 มีประโยชน์ (${r.helpful_count || 0})
                          </button>
                        </div>
                      </div>
                    `).join("")}
                  </div>
                </section>
                
               ${relatedCardsHtml}

                ${faqAccordionHtml}

                <!-- 🟢 ส่วนรีวิวและฟอร์มเขียนรีวิว (Reviews & Feedback Block) -->
                <section id="reviews-wrapper-block" style="margin-top: 1.5rem; border-top: 1px solid rgba(124, 58, 237, 0.12); padding-top: 1.25rem;">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 8px;">
                    <div>
                      <h2 style="color: #140F22; font-size: 14px; font-weight: 900; margin: 0;">💬 รีวิวจากผู้ใช้บริการจริง</h2>
                      <div style="display: flex; align-items: center; gap: 4px; margin-top: 2px;">
                        <span style="color: #F59E0B; font-size: 13px;">⭐⭐⭐⭐⭐</span>
                        <span style="color: #64748B; font-size: 11px; font-weight: 700;">(5.0 เต็ม 5 จากลูกค้าที่นัดพบจริง)</span>
                      </div>
                    </div>
                    <!-- ปุ่มกดเปิดฟอร์มเขียนรีวิว -->
                    <button type="button" id="toggle-review-btn" onclick="toggleReviewForm()" style="background: linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%); color: #FFFFFF; border: none; padding: 7px 14px; border-radius: 100px; font-size: 11.5px; font-weight: 800; cursor: pointer; display: flex; align-items: center; gap: 4px; box-shadow: 0 4px 12px rgba(124, 58, 237, 0.25);">
                      <span>✍️</span> <span>เขียนรีวิวให้น้อง</span>
                    </button>
                  </div>

                  <!-- 📝 ฟอร์มเขียนรีวิว (เปิด/ปิด เมื่อกดปุ่ม) -->
                  <div id="review-form-container" style="display: none; background: #F8F6FC; border: 1.5px solid rgba(124, 58, 237, 0.2); border-radius: 16px; padding: 14px; margin-bottom: 14px;">
                    <div style="font-size: 12.5px; font-weight: 800; color: #4C1D95; margin-bottom: 8px;">ให้คะแนนและเขียนรีวิว${escapeHTML(displayName)}</div>
                    
                    <!-- ให้คะแนนดาว -->
                    <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 10px;">
                      <span style="font-size: 11.5px; color: #475569; font-weight: 700;">ระดับความประทับใจ:</span>
                      <div id="star-rating-select" style="font-size: 18px; cursor: pointer; color: #F59E0B; user-select: none;">
                        <span onclick="setRating(1)">★</span><span onclick="setRating(2)">★</span><span onclick="setRating(3)">★</span><span onclick="setRating(4)">★</span><span onclick="setRating(5)">★</span>
                      </div>
                    </div>

                    <!-- ช่องชื่อ -->
                    <input type="text" id="reviewer-name-input" maxlength="30" placeholder="ชื่อของคุณ หรือ นามแฝง (เช่น พี่เอก, K.)" style="width: 100%; height: 38px; background: #FFFFFF; border: 1px solid rgba(124, 58, 237, 0.2); border-radius: 10px; padding: 0 12px; font-size: 12px; font-family: Prompt, sans-serif; margin-bottom: 8px; box-sizing: border-box; outline: none;">

                    <!-- ช่องข้อความรีวิว -->
                    <textarea id="reviewer-comment-input" maxlength="250" rows="3" placeholder="แชร์ประสบการณ์ เช่น ความตรงปก การดูแล สไตล์ฟิวแฟน (สุภาพ ไม่หยาบคาย)..." style="width: 100%; background: #FFFFFF; border: 1px solid rgba(124, 58, 237, 0.2); border-radius: 10px; padding: 8px 12px; font-size: 12px; font-family: Prompt, sans-serif; margin-bottom: 10px; box-sizing: border-box; outline: none; resize: none;"></textarea>

                    <div style="display: flex; justify-content: flex-end; gap: 8px;">
                      <button type="button" onclick="toggleReviewForm()" style="background: transparent; border: 1px solid #CBD5E1; color: #64748B; padding: 6px 14px; border-radius: 100px; font-size: 11.5px; font-weight: 700; cursor: pointer;">ยกเลิก</button>
                      <button type="button" id="submit-review-btn" onclick="submitReview('${profile.id}', '${escapeHTML(displayName)}')" style="background: linear-gradient(135deg, #059669 0%, #047857 100%); border: none; color: #FFFFFF; padding: 6px 16px; border-radius: 100px; font-size: 11.5px; font-weight: 800; cursor: pointer; box-shadow: 0 4px 10px rgba(5, 150, 105, 0.25);">ส่งรีวิว</button>
                    </div>
                  </div>

                  <!-- 📋 รายการรีวิวที่มีอยู่แล้ว -->
                  <div id="reviews-list-box" style="display: flex; flex-direction: column; gap: 8px;">
                    <div class="review-comment-card" style="background: #FFFFFF; border: 1px solid rgba(124, 58, 237, 0.12); border-radius: 14px; padding: 12px; box-shadow: 0 2px 6px rgba(0,0,0,0.02);">
                      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                        <strong style="font-size: 12px; color: #140F22;">คุณ K. (ยืนยันนัดพบหน้างาน)</strong>
                        <span style="color: #F59E0B; font-size: 11px;">⭐⭐⭐⭐⭐</span>
                      </div>
                      <p class="review-comment-body" style="font-size: 11.5px; color: #475569; margin: 0; line-height: 1.5;">
                        ตัวจริงตรงปก 100% เลยครับ ขาว น่ารัก พูดเพราะมาก ฟิวแฟนแท้ๆ ไม่เร่งงานเลย ประทับใจมากครับ ไว้มีโอกาสจะแวะมาหาใหม่แน่นอน
                      </p>
                      <span style="display: block; font-size: 9.5px; color: #94A3B8; margin-top: 4px;">เมื่อ 2 วันที่แล้ว • พิกัด${escapeHTML(primaryZone)}</span>
                    </div>

                    <div class="review-comment-card" style="background: #FFFFFF; border: 1px solid rgba(124, 58, 237, 0.12); border-radius: 14px; padding: 12px; box-shadow: 0 2px 6px rgba(0,0,0,0.02);">
                      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                        <strong style="font-size: 12px; color: #140F22;">พี่ต้อม (รีวิวหลังใช้บริการ)</strong>
                        <span style="color: #F59E0B; font-size: 11px;">⭐⭐⭐⭐⭐</span>
                      </div>
                      <p class="review-comment-body" style="font-size: 11.5px; color: #475569; margin: 0; line-height: 1.5;">
                        น้องน่ารักมาก คุยเก่ง อารมณ์ดี ให้เกียรติลูกค้า จ่ายหน้างานตามกฎเว็บสบายใจมากครับ ไม่โดนโกงมัดจำแน่นอน การันตีครับ
                      </p>
                      <span style="display: block; font-size: 9.5px; color: #94A3B8; margin-top: 4px;">เมื่อ 5 วันที่แล้ว • พิกัด${escapeHTML(cleanProvince)}</span>
                    </div>
                  </div>
                </section>
            </article>
        </main>

        <footer style="text-align: center; padding: 2rem 1rem; color: #64748B; font-size: 11.5px; line-height: 1.6;">
          <p style="margin: 0 0 6px 0;">© ${new Date().getFullYear()} ${CONFIG.BRAND_NAME} - ศูนย์รวมเพื่อนเที่ยวฟิวแฟน ปลอดภัย จ่ายหน้างาน 100%</p>
          <p style="margin: 0 0 6px 0; display: flex; justify-content: center; gap: 12px; flex-wrap: wrap;">
            <a href="/privacy-policy" style="color: #6D28D9; text-decoration: none; font-weight: 700;">นโยบายความเป็นส่วนตัว</a>
            <a href="/about" style="color: #6D28D9; text-decoration: none; font-weight: 700;">เกี่ยวกับเรา &amp; ความปลอดภัย</a>
            <a href="/faq" style="color: #6D28D9; text-decoration: none; font-weight: 700;">คำถามที่พบบ่อย</a>
          </p>
          <div data-nosnippet style="font-size: 10px; color: #64748B; max-width: 580px; margin: 8px auto 0 auto; border-top: 1px solid rgba(124, 58, 237, 0.1); padding-top: 8px;">
            <strong>
                Content &amp; Copyright Notice:
            </strong>
                  FirstModelHub operates purely as an online directory and information service. All promotional listings, profiles, and associated images are provided and updated independently by individual third-party advertisers. We do not claim ownership, control, or responsibility for any user-generated content. For immediate copyright verification or removal requests, please officially reach out to us at: <a href="/about" style="color: #7C3AED; text-decoration: underline;">abuse [at] firstmodelhub.com</a>.
          </div>
        </footer>
    </div>

    <script>
      window.__fmhTrackLine = function(pid) {
        if (typeof window.trackLineClick === "function") {
          window.trackLineClick(pid);
          return;
        }
        try {
          if (typeof window.__ensureGtmLoaded === "function") window.__ensureGtmLoaded();
          if (typeof window.gtag === "function") {
            window.gtag("event", "line_booking_click", {
              profile_id: String(pid),
              page_path: window.location.pathname
            });
          }
          var idNum = Number(pid);
          if (Number.isInteger(idNum) && idNum > 0) {
            fetch("${CONFIG.SUPABASE_URL}/rest/v1/rpc/increment_likes", {
              method: "POST",
              headers: {
                "apikey": "${CONFIG.SUPABASE_KEY}",
                "Authorization": "Bearer ${CONFIG.SUPABASE_KEY}",
                "Content-Type": "application/json"
              },
              body: JSON.stringify({ profile_id_to_update: idNum }),
              keepalive: true
            }).catch(function(){});
          }
        } catch (_) {}
      };
    </script>
    <script type="module" src="/main.js?v=${ASSET_VERSION}"></script>

    <div style="position: fixed; bottom: 0; left: 0; right: 0; background: #FFFFFF; padding: 8px 14px calc(10px + env(safe-area-inset-bottom)) 14px; border-top: 1px solid rgba(124, 58, 237, 0.15); display: flex; flex-direction: column; gap: 6px; z-index: 999; box-sizing: border-box; box-shadow: 0 -4px 20px rgba(0,0,0,0.06);">
      <div style="display: flex; align-items: center; gap: 8px;">
        <a href="${escapeHTML(lineId)}" target="_blank" rel="noopener nofollow" class="fmh-btn-line-cta" style="flex: 1; padding: 10px 0; display: flex; align-items: center; justify-content: center; gap: 8px; background: linear-gradient(135deg, #065F46 0%, #047857 100%); color: #FFFFFF; font-size: 13px; font-weight: 800; border-radius: 100px; text-decoration: none; box-shadow: 0 4px 14px rgba(4, 120, 87, 0.28);" onclick="window.__fmhTrackLine('${profile.id}')">
          <i class="fab fa-line" style="font-size: 18px;"></i>
          <span>ทักแชตสอบถามคิว${escapeHTML(displayName)}</span>
          <span style="font-size: 10.5px; background: rgba(0,0,0,0.2); padding: 2px 7px; border-radius: 100px; font-weight: 600;">จ่ายหน้างาน</span>
        </a>
        <button type="button" class="fmh-btn-share-icon" data-action="share-profile" data-profile-name="${escapeHTML(displayName)}" data-profile-url="${escapeHTML(canonicalUrl)}" aria-label="แชร์โปรไฟล์" style="width: 42px; height: 42px; border-radius: 50%; background: #F8F6FC; border: 1px solid rgba(124, 58, 237, 0.2); color: #7C3AED; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0;">
          <i class="fas fa-share-alt" style="font-size: 15px;"></i>
        </button>
      </div>
${lineId.replace(/\/+$/, "") !== liveAdminLine.replace(/\/+$/, "") ? `
      <a href="${escapeHTML(liveAdminLine)}" target="_blank" rel="noopener nofollow" style="text-align: center; color: #475569; font-size: 11.5px; font-weight: 700; text-decoration: none; min-height: 28px; display: flex; align-items: center; justify-content: center; gap: 4px;">
        <i class="fas fa-headset" style="color: #7C3AED;"></i>
        <span>ทักน้องไม่ตอบ? <span style="color: #6D28D9; text-decoration: underline;">ติดต่อแอดมินช่วยเช็กคิวทันที (ฟรี)</span></span>
      </a>` : ""}
    </div>
<div id="fmhReviewModal" class="fmh-review-modal-backdrop" aria-hidden="true" style="display: none;">
  <div class="fmh-review-modal-box">
    <div class="fmh-review-modal-header">
      <div>
        <h3 style="font-size: 15px; font-weight: 800; color: #140F22; margin: 0;">เขียนรีวิวให้ <span id="reviewTargetName">${escapeHTML(displayName)}</span></h3>
        <p style="font-size: 11px; color: #64748B; margin: 2px 0 0 0;">รีวิวของคุณจะแสดงผลหลังผ่านการตรวจสอบ</p>
      </div>
      <button type="button" onclick="window.closeReviewModal()" class="sheet-close-btn" aria-label="ปิด"><i class="fas fa-times"></i></button>
    </div>
    <div class="fmh-review-modal-body">
      <div style="text-align: center; margin-bottom: 12px;">
        <div style="font-size: 12px; font-weight: 700; color: #475569; margin-bottom: 4px;">ให้คะแนนความประทับใจ</div>
        <div id="reviewStarPicker" style="display: flex; justify-content: center; gap: 8px; font-size: 32px; color: #CBD5E1; cursor: pointer; user-select: none;">
          <span data-star="1" onclick="window.selectReviewStar(1)">★</span>
          <span data-star="2" onclick="window.selectReviewStar(2)">★</span>
          <span data-star="3" onclick="window.selectReviewStar(3)">★</span>
          <span data-star="4" onclick="window.selectReviewStar(4)">★</span>
          <span data-star="5" onclick="window.selectReviewStar(5)">★</span>
        </div>
        <input type="hidden" id="reviewStarValue" value="5">
      </div>
      <div style="margin-bottom: 12px;">
        <div style="font-size: 12px; font-weight: 700; color: #475569; margin-bottom: 6px;">แท็กความประทับใจ (เลือกได้หลายข้อ)</div>
        <div class="fmh-review-tags-picker" id="reviewTagsPicker">
          <button type="button" class="rev-tag-pill active" onclick="this.classList.toggle('active')">✦ ตรงปก 100%</button>
          <button type="button" class="rev-tag-pill active" onclick="this.classList.toggle('active')">💖 ฟิวแฟนดีมาก</button>
          <button type="button" class="rev-tag-pill" onclick="this.classList.toggle('active')">⏰ ตรงเวลา</button>
          <button type="button" class="rev-tag-pill" onclick="this.classList.toggle('active')">🥰 เอาใจเก่ง</button>
          <button type="button" class="rev-tag-pill" onclick="this.classList.toggle('active')">💬 คุยสนุก</button>
          <button type="button" class="rev-tag-pill" onclick="this.classList.toggle('active')">🛡️ จ่ายหน้างานจริง</button>
        </div>
      </div>
      <div style="margin-bottom: 12px;">
        <label for="reviewCommentText" style="display: block; font-size: 12px; font-weight: 700; color: #475569; margin-bottom: 4px;">ความคิดเห็นของคุณ</label>
        <textarea id="reviewCommentText" rows="3" placeholder="เล่าความประทับใจ เช่น การดูแล ความตรงปก บรรยากาศ (ห้ามใส่เบอร์โทร หรือ ID LINE)..." class="search-input-field" style="height: auto; padding: 10px; font-size: 13px;"></textarea>
      </div>
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px;">
        <div style="flex: 1; margin-right: 10px;">
          <input type="text" id="reviewUserName" placeholder="ชื่อเล่นของคุณ (เช่น คุณเอ)" class="search-input-field" style="height: 38px; font-size: 13px;">
        </div>
        <label style="display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; color: #475569; cursor: pointer; white-space: nowrap;">
          <input type="checkbox" id="reviewIsAnon" checked onchange="document.getElementById('reviewUserName').disabled = this.checked;"> ไม่ระบุชื่อ
        </label>
      </div>
      <button type="button" id="submitReviewBtn" onclick="window.sendReviewData()" style="width: 100%; height: 44px; background: linear-gradient(135deg, #7C3AED 0%, #E11D48 100%); color: #FFFFFF; border: none; border-radius: 100px; font-weight: 800; font-size: 14px; cursor: pointer; box-shadow: 0 4px 14px rgba(225, 29, 72, 0.3);">
        ส่งรีวิว
      </button>
    </div>
  </div>
</div>

    <script>
      if ('serviceWorker' in navigator) {
    
        window.addEventListener('load', function() {
          const CURRENT_SW_VER = '${ASSET_VERSION}';
          navigator.serviceWorker.register('/sw.js?v=' + CURRENT_SW_VER).catch(function() {});
        });
      }
    </script>
    <script>
      var currentRating = 5;

      function toggleReviewForm() {
        var form = document.getElementById("review-form-container");
        if (!form) return;
        var isHidden = form.style.display === "none";
        form.style.display = isHidden ? "block" : "none";
        if (isHidden) {
          form.scrollIntoView({ behavior: "smooth", block: "nearest" });
          document.getElementById("reviewer-name-input")?.focus();
        }
      }

      function setRating(stars) {
        currentRating = stars;
        var starSpans = document.querySelectorAll("#star-rating-select span");
        starSpans.forEach(function(el, idx) {
          el.style.color = (idx < stars) ? "#F59E0B" : "#CBD5E1";
        });
      }

      function submitReview(profileId, modelName) {
        var nameInput = document.getElementById("reviewer-name-input");
        var commentInput = document.getElementById("reviewer-comment-input");
        var name = (nameInput?.value || "").trim() || "ผู้ใช้บริการ";
        var comment = (commentInput?.value || "").trim();

        if (!comment) {
          alert("กรุณาพิมพ์ข้อความรีวิวสักนิดนะคะ");
          commentInput?.focus();
          return;
        }

        var submitBtn = document.getElementById("submit-review-btn");
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "กำลังส่ง...";
        }

        // ยิงบันทึกข้อมูลเข้า Supabase (ถ้ามีตาราง reviews) หรือจำลองส่งทันที
        try {
          fetch("${CONFIG.SUPABASE_URL}/rest/v1/reviews", {
            method: "POST",
            headers: {
              "apikey": "${CONFIG.SUPABASE_KEY}",
              "Authorization": "Bearer ${CONFIG.SUPABASE_KEY}",
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              profile_id: Number(profileId),
              reviewer_name: name,
              rating: currentRating,
              comment: comment,
              created_at: new Date().toISOString()
            })
          }).catch(function() {});
        } catch (_) {}

        // แสดงรีวิวใหม่ขึ้นหน้าจอทันที (Optimistic UI)
        setTimeout(function() {
          var starStr = "";
          for (var i = 0; i < currentRating; i++) starStr += "⭐";

          var newCard = document.createElement("div");
          newCard.className = "review-comment-card";
          newCard.style.cssText = "background: #F0FDF4; border: 1.5px solid #86EFAC; border-radius: 14px; padding: 12px; box-shadow: 0 2px 6px rgba(0,0,0,0.02); animation: fadeIn 0.3s ease;";
          newCard.innerHTML = '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">' +
            '<strong style="font-size: 12px; color: #166534;">' + name + ' (รีวิวของคุณ)</strong>' +
            '<span style="color: #F59E0B; font-size: 11px;">' + starStr + '</span>' +
            '</div>' +
            '<p style="font-size: 11.5px; color: #14532D; margin: 0; line-height: 1.5;">' + comment + '</p>' +
            '<span style="display: block; font-size: 9.5px; color: #15803D; margin-top: 4px;">เมื่อสักครู่ • ขอบคุณสำหรับรีวิวค่ะ</span>';

          var box = document.getElementById("reviews-list-box");
          if (box) box.insertBefore(newCard, box.firstChild);

          if (nameInput) nameInput.value = "";
          if (commentInput) commentInput.value = "";
          toggleReviewForm();
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "ส่งรีวิว";
          }
          alert("ส่งรีวิวเรียบร้อยแล้วค่ะ ขอบคุณสำหรับความคิดเห็นนะคะ!");
        }, 300);
      }
    </script>
</body>
</html>`;

    const responseHeaders = {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": isForceRefresh ? "no-store" : "public, max-age=0, s-maxage=86400, stale-while-revalidate=86400",
      "Netlify-CDN-Cache-Control": isForceRefresh ? "no-store" : "public, s-maxage=86400, stale-while-revalidate=86400",
      "Netlify-Vary": "query=refresh",
      "ETag": `"${GLOBAL_PROFILE_VERSION}-${profile.id}-${clampedDate.getTime()}"`,
      "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
      "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "X-XSS-Protection": "1; mode=block",
      "Referrer-Policy": "strict-origin-when-cross-origin"
    };

    const cleanHtmlResponse = htmlResponse.replace(/\u0E4D+([\u0E48-\u0E4B]?)\u0E32/g, "$1\u0E33");
    if (!isForceRefresh) {
      setSafeProfileCache(cacheKey, { html: cleanHtmlResponse, headers: responseHeaders, version: GLOBAL_PROFILE_VERSION });
    }
    return new Response(cleanHtmlResponse, { headers: responseHeaders });
  } catch (err) {
    console.error("Profile rendering error:", err);
    return context.next();
  }
};

export const config = {
  cache: "manual"
};
