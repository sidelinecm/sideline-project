import { createClient } from "https://esm.sh/@supabase/supabase-js@2.42.0";
import {
  CONFIG,
  PROVINCE_NAME_MAP,
  normalizeProvKey,
  detectAccurateProvince,
  MASTER_ZONES,
  matchProfileToZone,
  fetchAllActiveProfiles,
  getCanonicalProfileSlug,
  getProfileMainImage,
  safeOptimizeImg,
  normalizeThai,
  sanitizeThaiText
} from "./shared-config.js";

const escapeXml = (str) =>
  !str
    ? ""
    : String(str).replace(/[<>&'"]/g, (c) => ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        "'": "&apos;",
        '"': "&quot;"
      }[c]));

const safeGetIsoDate = (dateStr, fallbackIso) => {
  if (!dateStr) return fallbackIso;
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return fallbackIso;
    return d.getTime() > Date.now() ? new Date().toISOString() : d.toISOString();
  } catch {
    return fallbackIso;
  }
};

const getLatestIsoDate = (items, fallbackIso) => {
  let latest = "";
  for (const item of items) {
    const raw = item?.updated_at || item?.created_at;
    if (!raw) continue;
    const d = safeGetIsoDate(raw, "");
    if (d && d > latest) latest = d;
  }
  return latest || fallbackIso;
};

const buildSafeUrl = (baseDomain, path) =>
  encodeURI(`${baseDomain}${path.trim().replace(/[\r\n\t]+/g, "").replace(/\s+/g, "-").replace(/\/+/g, "/")}`);

export default async (req) => {
  if (req && req.method && !["GET", "HEAD"].includes(req.method.toUpperCase())) {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { "Allow": "GET, HEAD" }
    });
  }

  const domain = CONFIG.PRIMARY_DOMAIN;
  const fallbackDate = new Date().toISOString();

  try {
    const supabase = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);

    const [provincesRes, profilesRes] = await Promise.all([
      supabase.from("provinces").select("*"),
      fetchAllActiveProfiles(supabase, "*", 5000)
    ]);

    if (profilesRes.error || !Array.isArray(profilesRes.data)) {
      throw new Error(profilesRes.error?.message || "Failed to fetch profiles");
    }

    const rawProfiles = profilesRes.data;
    const seenImageKeys = new Set();
    const seenProfileIds = new Set();
    const validProfiles = [];

    for (const p of rawProfiles) {
      if (!p || !p.id) continue;

      const rawName = normalizeThai(p.name || "").trim();
      const cleanName = rawName.toLowerCase().replace(/^(น้อง|สาว|พี่)\s*/gi, "");
      if (!cleanName || ["model", "สาวสวย", "-"].includes(cleanName)) continue;

      const mainImg = getProfileMainImage(p);
      if (!mainImg) continue;

      const realProvince = detectAccurateProvince(p);
      p._provKey = realProvince;

      const parts = mainImg.split("?")[0].split("/");
      const imgSig = parts[parts.length - 1].replace(/\.(webp|jpg|jpeg|png|avif)$/i, "");

      const uniqueId = String(p.id);
      const imgProvKey = imgSig ? `${imgSig}::${realProvince}` : "";

      if (seenProfileIds.has(uniqueId)) continue;
      if (imgProvKey && seenImageKeys.has(imgProvKey)) continue;

      seenProfileIds.add(uniqueId);
      if (imgProvKey) seenImageKeys.add(imgProvKey);

      validProfiles.push(p);
    }

    const latestSiteDate = getLatestIsoDate(validProfiles, fallbackDate);

    const seenUrls = new Set();
    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n`;
    xml += `        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;

    const appendUrl = (loc, lastmod, changefreq, priority, imageXml = "") => {
      if (!loc || seenUrls.has(loc)) return;
      seenUrls.add(loc);
      xml += `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>${imageXml}\n  </url>\n`;
    };

    const staticPages = [
      { path: "/", priority: "1.0", changefreq: "daily", lastmod: latestSiteDate },
      { path: "/index-en", priority: "0.8", changefreq: "daily", lastmod: latestSiteDate },
      { path: "/profiles", priority: "0.9", changefreq: "daily", lastmod: latestSiteDate },
      { path: "/locations", priority: "0.9", changefreq: "daily", lastmod: latestSiteDate },
      { path: "/blog", priority: "0.8", changefreq: "weekly", lastmod: latestSiteDate },
      { path: "/blog/what-is-trong-pok", priority: "0.8", changefreq: "monthly", lastmod: "2026-11-26T00:00:00.000Z" },
      { path: "/blog/safe-booking-anti-scam-guide", priority: "0.8", changefreq: "monthly", lastmod: "2026-11-26T00:00:00.000Z" },
      { path: "/blog/vip-etiquette-how-to-book-companion", priority: "0.8", changefreq: "monthly", lastmod: "2026-11-26T00:00:00.000Z" },
      { path: "/about", priority: "0.5", changefreq: "monthly", lastmod: "2026-11-01T00:00:00.000Z" },
      { path: "/faq", priority: "0.5", changefreq: "monthly", lastmod: "2026-11-01T00:00:00.000Z" },
      { path: "/privacy-policy", priority: "0.3", changefreq: "monthly", lastmod: "2026-11-01T00:00:00.000Z" }
    ];

    staticPages.forEach((p) => {
      appendUrl(domain + p.path, p.lastmod, p.changefreq, p.priority);
    });

    const allProvKeys = new Set();
    if (Array.isArray(provincesRes.data)) {
      provincesRes.data.forEach((p) => {
        if (p?.key) allProvKeys.add(normalizeProvKey(p.key));
      });
    }
    Object.keys(PROVINCE_NAME_MAP).forEach((k) => allProvKeys.add(normalizeProvKey(k)));

    const SITEMAP_KEY_ZONES = new Set([
      "phuket:patong", "phuket:rawai", "phuket:kamala", "phuket:bangtao", "phuket:chalong", "phuket:karon", "phuket:kata", "phuket:kathu", "phuket:mueang-phuket",
      "chiangmai:nimman", "chiangmai:jedyod", "chiangmai:santitham", "chiangmai:changphueak", "chiangmai:cmu", "chiangmai:kumueang", "chiangmai:maejo", "chiangmai:payap", "chiangmai:maerim", "chiangmai:hangdong",
      "khon-kaen:kangsadan", "khon-kaen:kku", "khon-kaen:central-khonkaen", "khon-kaen:buengkaennakhon", "khon-kaen:mueang-khonkaen", "khon-kaen:m-phak",
      "chiangrai:baandu", "chiangrai:mfu", "chiangrai:mueang-chiangrai",
      "udonthani:mueang-udon", "udonthani:udtown", "udonthani:nongprajak", "udonthani:central-udon",
      "lampang:mueang-lampang",
      "bangkok:sukhumvit", "bangkok:ratchada", "bangkok:huaikhwang", "bangkok:ladprao", "bangkok:thonglor", "bangkok:ekkamai", "bangkok:sathorn", "bangkok:silom", "bangkok:bangna", "bangkok:ramintra", "bangkok:rama9", "bangkok:ari",
      "suratthani:mueang-surat", "suratthani:samui", "suratthani:chaweng", "suratthani:bophut",
      "ayutthaya:mueang-ayutthaya", "ayutthaya:rojana",
      "chonburi:pattaya", "chonburi:bangsaen", "songkhla:hatyai", "lamphun:mueang-lamphun"
    ]);

    allProvKeys.forEach((cleanKey) => {
      if (!cleanKey || !PROVINCE_NAME_MAP[cleanKey]) return;
      const provProfiles = validProfiles.filter((m) => m._provKey === cleanKey);
      if (provProfiles.length === 0) return;
      const provDate = getLatestIsoDate(provProfiles, fallbackDate);
      appendUrl(buildSafeUrl(domain, `/location/${cleanKey}`), provDate, "daily", "0.9");
    });

    Object.entries(MASTER_ZONES).forEach(([provSlug, zones]) => {
      zones.forEach((z) => {
        if (z.deprecated) return;
        const zoneProfiles = validProfiles.filter(
          (p) => p._provKey === provSlug && matchProfileToZone(p, z)
        );
        if (zoneProfiles.length < 1) return;

        const zoneDate = getLatestIsoDate(zoneProfiles, fallbackDate);
        appendUrl(buildSafeUrl(domain, `/location/${provSlug}/${z.slug}`), zoneDate, "daily", "0.9");
      });
    });

    validProfiles.forEach((p) => {
      const canonicalSlug = getCanonicalProfileSlug(p);
      const safeProfileUrl = buildSafeUrl(domain, `/sideline/${canonicalSlug}`);
      const modDate = safeGetIsoDate(p.updated_at || p.created_at, fallbackDate);

      let imageXml = "";
      const imgPath = getProfileMainImage(p);
      if (imgPath) {
        const imgUrl = safeOptimizeImg(imgPath, 600);
        if (imgUrl && imgUrl !== CONFIG.DEFAULT_OG_IMAGE && !imgUrl.includes("firstmodelhub.webp")) {
          const cleanName = normalizeThai(sanitizeThaiText(p.name ? String(p.name) : "สาวสวย"))
            .replace(/^(น้อง\s?)+/gi, "")
            .trim() || "สาวสวย";
          const provName = normalizeThai((p.provinceThai || PROVINCE_NAME_MAP[p._provKey] || "").trim());
          const namePrefix = /^[a-zA-Z]/.test(cleanName) ? "น้อง " : "น้อง";
          let imgTitle = provName ? `${namePrefix}${cleanName} ${provName}` : `${namePrefix}${cleanName}`;
          imgTitle = imgTitle.replace("โอปออ", "โอปอ").replace("แอมแปร", "แอมแปร์");
          imageXml = `\n    <image:image>\n      <image:loc>${escapeXml(imgUrl)}</image:loc>\n      <image:title>${escapeXml(imgTitle)}</image:title>\n    </image:image>`;
        }
      }

      appendUrl(safeProfileUrl, modDate, "weekly", "0.8", imageXml);
    });

    xml += `</urlset>`;
    xml = xml.replace(/\u0E4D+([\u0E48-\u0E4B]?)\u0E32/g, "$1\u0E33").normalize("NFC");

    return new Response(xml, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=3600",
        "Netlify-CDN-Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch (err) {
    console.error("Sitemap error:", err);
    return new Response("Service Temporarily Unavailable", {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "Netlify-CDN-Cache-Control": "no-store",
        "Retry-After": "300"
      }
    });
  }
};