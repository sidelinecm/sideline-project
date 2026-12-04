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

const buildSafeUrl = (baseDomain, path) =>
  encodeURI(`${baseDomain}${path.trim().replace(/[\r\n\t]+/g, "").replace(/\s+/g, "-").replace(/\/+/g, "/")}`);

export default async () => {
  const domain = CONFIG.PRIMARY_DOMAIN;
  const nowIso = new Date().toISOString();
  const fallbackDate = nowIso;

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
    const seenNameKeys = new Set();
    const validProfiles = [];

    for (const p of rawProfiles) {
      if (!p || !p.id) continue;

      const rawName = (p.name || "").trim();
      const cleanName = rawName.toLowerCase().replace(/^(น้อง|สาว|พี่)\s*/gi, "");
      if (!cleanName || ["model", "สาวสวย", "-"].includes(cleanName)) continue;

      const mainImg = getProfileMainImage(p);
      if (!mainImg) continue;

      const realProvince = detectAccurateProvince(p);
      p._provKey = realProvince;

      let imgSig = "";
      const parts = mainImg.split("?")[0].split("/");
      imgSig = parts[parts.length - 1].replace(/\.(webp|jpg|jpeg|png|avif)$/i, "");

      const uniqueId = String(p.id);
      const imgProvKey = imgSig ? `${imgSig}::${realProvince}` : "";

      if (seenProfileIds.has(uniqueId)) continue;
      if (imgProvKey && seenImageKeys.has(imgProvKey)) continue;
      if (seenNameKeys.has(cleanName)) continue;

      seenProfileIds.add(uniqueId);
      if (imgProvKey) seenImageKeys.add(imgProvKey);
      seenNameKeys.add(cleanName);

      validProfiles.push(p);
    }

    const latestSiteDate = validProfiles.reduce((max, p) => {
      const d = safeGetIsoDate(p.updated_at || p.created_at, fallbackDate);
      return d > max ? d : max;
    }, fallbackDate);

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

    allProvKeys.forEach((cleanKey) => {
      if (!cleanKey) return;

      const provProfiles = validProfiles.filter((m) => m._provKey === cleanKey);
      if (provProfiles.length === 0) return;

      const provDate = provProfiles.reduce((max, m) => {
        const d = safeGetIsoDate(m.updated_at || m.created_at, fallbackDate);
        return d > max ? d : max;
      }, fallbackDate);

      appendUrl(buildSafeUrl(domain, `/location/${cleanKey}`), provDate, "daily", "0.9");
    });

    Object.entries(MASTER_ZONES).forEach(([provSlug, zones]) => {
      zones.forEach((z) => {
        if (z.deprecated) return;

        const zoneProfiles = validProfiles.filter(
          (p) => p._provKey === provSlug && matchProfileToZone(p, z)
        );

        if (zoneProfiles.length < 2) return;

        const zoneDate = zoneProfiles.reduce((max, m) => {
          const d = safeGetIsoDate(m.updated_at || m.created_at, fallbackDate);
          return d > max ? d : max;
        }, fallbackDate);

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
          const cleanName = sanitizeThaiText(p.name ? String(p.name) : "สาวสวย")
            .replace(/^(น้อง\s?)+/gi, "")
            .trim();
          const provName = (p.provinceThai || PROVINCE_NAME_MAP[p._provKey] || "").trim();
          const imgTitle = provName ? `น้อง${cleanName} ${provName}` : `น้อง${cleanName}`;
          imageXml = `\n    <image:image>\n      <image:loc>${escapeXml(imgUrl)}</image:loc>\n      <image:title>${escapeXml(imgTitle)}</image:title>\n    </image:image>`;
        }
      }

      appendUrl(safeProfileUrl, modDate, "weekly", "0.8", imageXml);
    });

    xml += `</urlset>`;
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