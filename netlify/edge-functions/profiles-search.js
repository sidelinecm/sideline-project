import { createClient } from "https://esm.sh/@supabase/supabase-js@2.42.0";
import {
  CONFIG,
  buildApiHeaders,
  fetchAllActiveProfiles,
  detectAccurateProvince,
  matchProfileToZone,
  resolveZone,
  normalizeProvKey,
  normalizeThai,
  sanitizeThaiText,
  extractCleanNumber,
  getProfileMainImage,
  getCanonicalProfileSlug,
  deduplicateAcrossProvinces,
  safeOptimizeImg,
  isProfilePaused
} from "./shared-config.js";

const PUBLIC_COLS = "id, slug, name, person_key, imagePath, galleryPaths, provinceKey, provinceThai, location, description, quote, rate, age, height, weight, stats, likes, likes_count, rating_avg, review_count, availability, isfeatured, verified, styleTags, active, created_at, updated_at, image_updated_at";
const INVALID_PROV_KEYS = new Set(["", "no_province", "other", "undefined", "null", "none", "all", "national"]);

export default async (req) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
      status: 405,
      headers: buildApiHeaders({ "Cache-Control": "no-store" })
    });
  }

  try {
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const provRaw = (url.searchParams.get("province") || "").trim().toLowerCase();
    const prov = provRaw && provRaw !== "all" && provRaw !== "national" ? normalizeProvKey(provRaw) : "";
    const zone = (url.searchParams.get("zone") || "").trim();
    const style = (url.searchParams.get("style") || "").trim().toLowerCase();
    const avail = (url.searchParams.get("avail") || "").trim().toLowerCase();
    const budget = (url.searchParams.get("budget") || "").trim();
    const place = (url.searchParams.get("place") || "").trim().toLowerCase();
    const sort = (url.searchParams.get("sort") || "featured").trim();
    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(5000, Math.max(1, parseInt(url.searchParams.get("limit") || "100", 10) || 100));

    const supabase = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);
    const { data, error } = await fetchAllActiveProfiles(supabase, PUBLIC_COLS, 5000);
    if (error) {
      return new Response(JSON.stringify({ error: "Database error" }), {
        status: 500,
        headers: buildApiHeaders({ "Cache-Control": "no-store" })
      });
    }

    let list = Array.isArray(data) ? data.filter(Boolean) : [];
    list.forEach((p) => {
      const rawDbProv = normalizeProvKey(p.provinceKey || "");
      p.provinceKey = (rawDbProv && !INVALID_PROV_KEYS.has(rawDbProv))
        ? rawDbProv
        : detectAccurateProvince(p);
    });

    // 🟢 ซ่อนโปรไฟล์สถานะพักงานออกจากผลการค้นหา
    list = list.filter((p) => !isProfilePaused(p));

    if (prov) {
      list = list.filter((p) => p.provinceKey === prov);
    } else if (url.searchParams.get("dedup") === "1") {
      list = deduplicateAcrossProvinces(list);
    }

    if (zone && zone !== "ทั้งหมด") {
      const targetProv = prov || "chiangmai";
      const { zone: zObj } = resolveZone(targetProv, zone);
      if (zObj) {
        list = list.filter((p) => matchProfileToZone(p, zObj));
      } else {
        const zLow = zone.toLowerCase();
        list = list.filter((p) => `${p.location || ""} ${p.description || ""}`.toLowerCase().includes(zLow));
      }
    }

    if (style && style !== "all") {
      list = list.filter((p) => {
        const tags = Array.isArray(p.styleTags) ? p.styleTags.join(" ") : String(p.styleTags || "");
        const text = `${tags} ${p.description || ""} ${p.quote || ""}`.toLowerCase();
        if (style === "ตรงปก") return Boolean(p.verified) || text.includes("ตรงปก");
        return text.includes(style);
      });
    }

    if (avail && avail !== "all") {
      list = list.filter((p) => {
        const st = String(p.availability || "").toLowerCase();
        if (avail === "รับงาน") return st.includes("รับงาน") || st.includes("ว่าง") || st.includes("available");
        return st.includes(avail);
      });
    }

    if (budget) {
      list = list.filter((p) => {
        const r = extractCleanNumber(p.rate);
        if (budget === "low") return r > 0 && r <= 1500;
        if (budget === "mid") return r > 1500 && r <= 2500;
        if (budget === "vip") return r > 2500;
        return true;
      });
    }

    if (place) {
      list = list.filter((p) => {
        const text = `${p.description || ""} ${p.location || ""}`.toLowerCase();
        if (place === "verified") return Boolean(p.verified) || Number(p.review_count || 0) > 0;
        if (place === "incall") return text.includes("ห้องส่วนตัว") || text.includes("มีห้อง") || text.includes("ในห้อง");
        if (place === "outcall") return text.includes("ไปหา") || text.includes("นอกสถานที่") || text.includes("โรงแรม");
        return true;
      });
    }

    if (q) {
      const cleanQ = q.replace(/^(น้อง|สาว|พี่|รับงาน|ไซด์ไลน์|ย่าน|โซน)\s*/gi, "").trim() || q;
      const words = cleanQ.split(/\s+/).filter(Boolean);
      list = list.filter((p) => {
        const hay = `${p.id} ${p.name || ""} ${p.location || ""} ${p.provinceThai || ""} ${p.description || ""} ${p.rate || ""} ${p.stats || ""}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      });
    }

    list.sort((a, b) => {
      if (sort === "name_asc") return (a.name || "").localeCompare(b.name || "", "th");
      if (sort === "rating") return (Number(b.likes_count || b.likes || 0) - Number(a.likes_count || a.likes || 0));
      return (b.isfeatured ? 1 : 0) - (a.isfeatured ? 1 : 0) || (Number(b.id) || 0) - (Number(a.id) || 0);
    });

    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const slice = list.slice((page - 1) * limit, page * limit);

    const safeProfiles = slice.map((p) => {
      const rawImg = getProfileMainImage(p) || "";
      let gal = p.galleryPaths || [];
      if (typeof gal === "string") {
        try { gal = JSON.parse(gal); } catch { gal = gal.split(",").map((s) => s.trim()); }
      }
      let rawTags = p.styleTags || p.style_tags || [];
      if (typeof rawTags === "string") {
        try { rawTags = JSON.parse(rawTags); } catch { rawTags = rawTags.split(",").map((s) => s.trim()); }
      }
      const normalizedTags = (Array.isArray(rawTags) ? rawTags : [])
        .map((t) => sanitizeThaiText(String(t || "").replace(/^#+/, "").trim()))
        .map((t) => (["ฟิวแฟน", "ฟีลแฟน", "ฟิวเเฟน", "gfe"].includes(t.toLowerCase()) ? "ฟิวแฟน" : t))
        .filter(Boolean)
        .slice(0, 6);
      return {
        id: p.id,
        slug: getCanonicalProfileSlug(p),
        person_key: p.person_key || "",
        name: normalizeThai((p.name || "").replace(/^(น้อง\s?)+/gi, "").trim()),
        imagePath: safeOptimizeImg(rawImg, 600),
        galleryPaths: (Array.isArray(gal) ? gal : []).map((g) => {
          const u = String(typeof g === "object" && g !== null ? (g.url || g.src || g.imagePath || "") : (g || "")).trim();
          if (!u || u.length < 10 || u.includes("firstmodelhub.webp")) return "";
          return safeOptimizeImg(u, 600);
        }).filter(Boolean),
        provinceKey: p.provinceKey,
        provinceThai: p.provinceThai || "",
        location: sanitizeThaiText(p.location || ""),
        description: sanitizeThaiText(p.description || ""),
        quote: sanitizeThaiText(p.quote || ""),
        rate: extractCleanNumber(p.rate),
        age: p.age || "",
        height: p.height || "",
        weight: p.weight || "",
        stats: p.stats || "",
        line_id: `/go/line?id=${p.id}`,
        likes_count: Number(p.likes_count || p.likes || 0) || 0,
        rating_avg: Number(p.rating_avg || 5.0),
        review_count: Number(p.review_count || 0),
        availability: p.availability || "รับงาน",
        isfeatured: Boolean(p.isfeatured),
        verified: Boolean(p.verified),
        styleTags: normalizedTags,
        updated_at: p.updated_at || p.created_at || ""
      };
    });

    return new Response(req.method === "HEAD" ? null : JSON.stringify({ profiles: safeProfiles, total, page, totalPages }), {
      status: 200,
      headers: buildApiHeaders({
        "Cache-Control": "public, max-age=0, s-maxage=86400, stale-while-revalidate=86400",
        "Netlify-CDN-Cache-Control": "public, s-maxage=86400, stale-while-revalidate=86400"
      })
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: "Search failed" }), {
      status: 500,
      headers: buildApiHeaders({ "Cache-Control": "no-store" })
    });
  }
};

export const config = { cache: "manual" };
