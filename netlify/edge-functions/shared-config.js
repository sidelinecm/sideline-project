// netlify/edge-functions/shared-config.js

export const CONFIG = {
  get SUPABASE_URL() {
    try { return Deno.env.get("SUPABASE_URL") || "https://zxetzqwjaiumqhrpumln.supabase.co"; }
    catch { return "https://zxetzqwjaiumqhrpumln.supabase.co"; }
  },
  get SUPABASE_KEY() {
    try { return Deno.env.get("SUPABASE_KEY") || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp4ZXR6cXdqYWl1bXFocnB1bWxuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE2MTMzMTIsImV4cCI6MjA4NzE4OTMxMn0.ZNJq1fF51rlKnfvIw-AZ65R1OpCmgA3-CkE2OtxpaX4"; }
    catch { return "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp4ZXR6cXdqYWl1bXFocnB1bWxuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE2MTMzMTIsImV4cCI6MjA4NzE4OTMxMn0.ZNJq1fF51rlKnfvIw-AZ65R1OpCmgA3-CkE2OtxpaX4"; }
  },
  get PURGE_SECRET() {
    try { return Deno.env.get("PURGE_SECRET") || ""; }
    catch { return ""; }
  },
  PRIMARY_DOMAIN: "https://firstmodelhub.com",
  CLOUDINARY_BASE_URL: "https://res.cloudinary.com/dduxw7k4/image/upload/",
  BRAND_NAME: "FirstModelHub",
  BRAND_LEGAL_NAME: "FirstModelHub Co., Ltd.",
  DEFAULT_OG_IMAGE: "https://firstmodelhub.com/images/firstmodelhub.webp",
  DEFAULT_TELEPHONE: "+66926997044",
  SOCIAL_LINKS: [
    "https://line.me/ti/p/u8Bz9HsaY8",
    "https://x.com/Timedamdam",
    "https://bsky.app/profile/sidelinechiangmai.bsky.social",
    "https://linktr.ee/kissmodel"
  ]
};

// คง BRAND_CONFIG ไว้เพื่อให้โค้ดเดิมที่ import อยู่ยังทำงานได้ 100%
export const BRAND_CONFIG = {
  PRIMARY_DOMAIN: CONFIG.PRIMARY_DOMAIN,
  BRAND_NAME: CONFIG.BRAND_NAME,
  BRAND_LEGAL_NAME: CONFIG.BRAND_LEGAL_NAME,
  DEFAULT_OG_IMAGE: CONFIG.DEFAULT_OG_IMAGE,
  DEFAULT_LINE_URL: CONFIG.SOCIAL_LINKS[0],
  DEFAULT_TELEPHONE: CONFIG.DEFAULT_TELEPHONE,
  CLOUDINARY_BASE_URL: CONFIG.CLOUDINARY_BASE_URL,
  SOCIAL_LINKS: CONFIG.SOCIAL_LINKS
};

export function normalizeProvKey(raw) {
  const k = String(raw || "").trim().toLowerCase();
  const alias = {
    "chiang_mai": "chiangmai", "chiang-mai": "chiangmai",
    "chiang_rai": "chiangrai", "chiang-rai": "chiangrai",
    "udon_thani": "udonthani", "udon-thani": "udonthani",
    "khonkaen": "khon-kaen", "khon_kaen": "khon-kaen",
    "phra-nakhon-si-ayutthaya": "ayutthaya",
    "nakhon-ratchasima": "korat", "nakhonratchasima": "korat",
    "hat-yai": "songkhla", "hatyai": "songkhla",
    "samui": "suratthani", "surat-thani": "suratthani"
  };
  return alias[k] || k;
}

export const MASTER_ZONES = {
  chiangmai: [
    { slug: "nimman", thai: "นิมมาน", match: ["นิมมาน", "nimman", "นิมมานเหมินท์", "ศิริมังคลาจารย์"], legacySlugs: ["nimmanhaemin"] },
    { slug: "jedyod", thai: "เจ็ดยอด", match: ["เจ็ดยอด", "โพธาราม"], legacySlugs: ["jed-yod"] },
    { slug: "santitham", thai: "สันติธรรม", match: ["สันติธรรม"] },
    { slug: "changphueak", thai: "ช้างเผือก", match: ["ช้างเผือก", "โชตนา"], legacySlugs: ["changphuak"] },
    { slug: "cmu", thai: "หลัง มช.", match: ["หลัง มช", "หลังมอ", "หลัง มช.", "สุเทพ", "วัดอุโมงค์"], legacySlugs: ["langmor", "lang-mor"] },
    { slug: "front-cmu", thai: "หน้า มช.", match: ["หน้า มช", "หน้ามอ", "หน้า มช.", "กาดมาลิน"], legacySlugs: ["namor", "na-mor"] },
    { slug: "kumueang", thai: "คูเมือง", match: ["คูเมือง", "ในเมืองเชียงใหม่", "ตัวเมืองเชียงใหม่", "ในตัวเมืองเชียงใหม่", "ในเมือง", "ตัวเมือง", "ในตัวเมือง"], legacySlugs: ["ku-mueang"] },
    { slug: "maejo", thai: "แม่โจ้", match: ["แม่โจ้"], legacySlugs: ["mae-jo"] },
    { slug: "payap", thai: "พายัพ", match: ["พายัพ"] },
    { slug: "centralfest", thai: "เซ็นทรัลเฟส", match: ["เซ็นทรัลเฟส", "เซ็นทรัลเฟสติวัล", "ศาลเด็ก"], legacySlugs: ["centralfestival"] },
    { slug: "airport-cnx", thai: "สนามบินเชียงใหม่", match: ["สนามบิน", "แอร์พอร์ต", "มหิดล"], legacySlugs: ["cnx-airport"] },
    { slug: "maerim", thai: "แม่ริม", match: ["แม่ริม"], legacySlugs: ["mae-rim"] },
    { slug: "hangdong", thai: "หางดง", match: ["หางดง", "กาดฝรั่ง"], legacySlugs: ["hang-dong"] },

    // โซนที่ยุบออกจาก Sitemap แล้ว -> สั่ง 301 กลับหน้าจังหวัดเชียงใหม่
    { slug: "thapae", thai: "ท่าแพ", match: ["ท่าแพ", "ช้างคลาน", "ไนท์บาซาร์"], legacySlugs: ["thaphae", "tha-phae"], deprecated: true },
    { slug: "huaykaew", thai: "ห้วยแก้ว", match: ["ห้วยแก้ว", "เมญ่า", "แยกรินคำ"], legacySlugs: ["huay-kaew"], deprecated: true },
    { slug: "ruamchok", thai: "รวมโชค", match: ["รวมโชค", "มีโชค"], legacySlugs: ["ruam-chok"], deprecated: true },
    { slug: "sansai", thai: "สันทราย", match: ["สันทราย"], legacySlugs: ["san-sai"], deprecated: true }
  ],

  "khon-kaen": [
    { slug: "kangsadan", thai: "กังสดาล", match: ["กังสดาล", "บึงหนองแวง"] },
    { slug: "kku", thai: "หลัง มข.", match: ["หลัง มข", "หลัง มข.", "หลังมอ", "มข. (หลังมอ)"], legacySlugs: ["langmor-kku", "lang-mor-kku"] },
    { slug: "kku-front", thai: "หน้า มข.", match: ["หน้า มข", "หน้า มข.", "หน้ามอ"], legacySlugs: ["namor-kku"] },
    { slug: "nonmuang", thai: "โนนม่วง", match: ["โนนม่วง"], legacySlugs: ["non-muang"] },
    { slug: "central-khonkaen", thai: "เซ็นทรัลขอนแก่น", match: ["เซ็นทรัลขอนแก่น", "เซ็นทรัล"] },
    { slug: "buengkaennakhon", thai: "บึงแก่นนคร", match: ["บึงแก่นนคร"] },
    { slug: "mueang-khonkaen", thai: "ในตัวเมืองขอนแก่น", match: ["ในตัวเมือง", "ในเมือง", "ตัวเมือง", "ตัวเมืองขอนแก่น", "ในเมืองขอนแก่น", "ในตัวเมืองขอนแก่น"] },
    { slug: "m-phak", thai: "ม.ภาค", match: ["ม.ภาค", "บ้านกอก"], legacySlugs: ["m-phak-area"] }
  ],

  phuket: [
    { slug: "patong", thai: "ป่าตอง", match: ["ป่าตอง", "บางลา"] },
    { slug: "mueang-phuket", thai: "ตัวเมืองภูเก็ต", match: ["ตัวเมืองภูเก็ต", "เมืองภูเก็ต", "ในเมือง", "ตัวเมือง", "ในตัวเมือง", "ในเมืองภูเก็ต", "ในตัวเมืองภูเก็ต"] },
    { slug: "kathu", thai: "กะทู้", match: ["กะทู้"] },
    { slug: "chalong", thai: "ฉลอง", match: ["ฉลอง"] },
    { slug: "karon", thai: "กะรน", match: ["กะรน"] },
    { slug: "kata", thai: "กะตะ", match: ["กะตะ"] },
    { slug: "bangtao", thai: "บางเทา", match: ["บางเทา", "ลากูน่า"], legacySlugs: ["bang-tao"] },
    { slug: "rawai", thai: "ราไวย์", match: ["ราไวย์"] },
    { slug: "cherngtalay", thai: "เชิงทะเล", match: ["เชิงทะเล"], legacySlugs: ["choeng-thale"] },
    { slug: "kamala", thai: "กมลา", match: ["กมลา"] }
  ],

  chiangrai: [
    { slug: "baandu", thai: "บ้านดู่", match: ["บ้านดู่"], legacySlugs: ["ban-du"] },
    { slug: "mfu", thai: "หน้า มฟล.", match: ["หน้า มฟล", "หน้า มฟล.", "มฟล", "มฟล.", "แม่ฟ้าหลวง", "ม.แม่ฟ้าหลวง", "มฟล. (แม่ฟ้าหลวง)"], legacySlugs: ["mae-fah-luang", "na-mfu"] },
    { slug: "mueang-chiangrai", thai: "ตัวเมืองเชียงราย", match: ["ตัวเมือง", "ในเมือง", "ในตัวเมือง", "ตัวเมืองเชียงราย", "ในเมืองเชียงราย", "ในตัวเมืองเชียงราย"] },
    { slug: "rim-kok", thai: "ริมกก", match: ["ริมกก"] },
    { slug: "maesai", thai: "แม่สาย", match: ["แม่สาย"], legacySlugs: ["mae-sai"] },

    // โซนเก่าที่ยุบรวมเข้าตัวเมืองเชียงราย
    { slug: "clock-tower", thai: "หอนาฬิกา", match: ["หอนาฬิกา", "ไนท์บาซาร์"], legacySlugs: ["hor-nalika", "night-bazaar"], deprecated: true, redirectTo: "mueang-chiangrai" }
  ],

  udonthani: [
    { slug: "udtown", thai: "UD Town", match: ["ud town", "ยูดีทาวน์", "udtown", "ud-town"], legacySlugs: ["ud-town"] },
    { slug: "nongprajak", thai: "หนองประจักษ์", match: ["หนองประจักษ์"], legacySlugs: ["nong-prajak"] },
    { slug: "central-udon", thai: "เซ็นทรัลอุดร", match: ["เซ็นทรัลอุดร", "เซ็นทรัล"] },
    { slug: "mueang-udon", thai: "ตัวเมืองอุดร", match: ["ตัวเมือง", "ในเมือง", "ในตัวเมือง", "ตัวเมืองอุดร", "ตัวเมืองอุดรธานี", "ในเมืองอุดร", "ในเมืองอุดรธานี", "ในตัวเมืองอุดร", "ในตัวเมืองอุดรธานี"] },
    { slug: "ban-chan", thai: "บ้านจั่น", match: ["บ้านจาน", "บ้านจั่น"] },
    { slug: "pho-si", thai: "โพศรี", match: ["โพศรี"] },
    { slug: "rangsina", thai: "ตลาดรังษิณา", match: ["รังษิณา", "ตลาดรังษิณา"] }
  ],

  lampang: [
    { slug: "mueang-lampang", thai: "ตัวเมืองลำปาง", match: ["ตัวเมือง", "ในเมือง", "ในตัวเมือง", "ตัวเมืองลำปาง", "ในเมืองลำปาง", "ในตัวเมืองลำปาง"], legacySlugs: ["in-mueang", "mueang"] },
    { slug: "sob-tui", thai: "สบตุ๋ย", match: ["สบตุ๋ย"], legacySlugs: ["sobtui"] },
    { slug: "atsavin", thai: "อัศวิน", match: ["อัศวิน"] },
    { slug: "ko-kha", thai: "เกาะคา", match: ["เกาะคา"] },

    // โซนเก่าที่ยุบรวมเข้าตัวเมืองลำปาง
    { slug: "suan-dok", thai: "สวนดอก", match: ["สวนดอก"], deprecated: true, redirectTo: "mueang-lampang" },
    { slug: "lpru", thai: "ม.ราชภัฏลำปาง", match: ["ราชภัฏลำปาง", "ม.ราชภัฏ", "ม.ราชภัฏลำปาง"], legacySlugs: ["rajabhat-lampang"], deprecated: true, redirectTo: "mueang-lampang" }
  ]
};

export function resolveZone(provinceKey, rawZoneSlug) {
  const normProv = normalizeProvKey(provinceKey);
  const zones = MASTER_ZONES[normProv] || [];
  const clean = String(rawZoneSlug || "").trim().toLowerCase();
  const normalized = clean.replace(/[\r\n\t]+/g, " ").replace(/[-_\s]+/g, " ").replace(/\.+$/, "").trim();
  const noSpace = normalized.replace(/\s+/g, "");

  for (const z of zones) {
    if (z.slug === clean) return { zone: z, isLegacy: false };
    if (z.legacySlugs && z.legacySlugs.includes(clean)) return { zone: z, isLegacy: true };

    const zThaiNorm = z.thai.toLowerCase().replace(/[-_\s]+/g, " ").replace(/\.+$/, "").trim();
    if (zThaiNorm === normalized) return { zone: z, isLegacy: true };

    if (z.match && z.match.some((m) => {
      const mNorm = m.toLowerCase().replace(/[-_\s]+/g, " ").replace(/\.+$/, "").trim();
      return mNorm === normalized || mNorm.replace(/\s+/g, "") === noSpace;
    })) {
      return { zone: z, isLegacy: true };
    }
  }
  return { zone: null, isLegacy: false };
}

export function getCanonicalProfileSlug(p) {
  if (!p) return "";
  const id = p.id;
  const raw = String(p.slug || "").trim().toLowerCase().replace(/\s+/g, "-");
  const isGarbageOrThai = !raw || /[\u0E00-\u0E7F]/.test(raw) ||
    /^(aekhth|ediyr|aikhejiyw|aetngom|aetngkwa|eoingeoy|emsa|hmiw)/.test(raw);
  return isGarbageOrThai ? `model-${id}` : raw;
}

export function safeOptimizeImg(imagePath, mode = "card") {
  const DEFAULT_FALLBACK_IMG = CONFIG.DEFAULT_OG_IMAGE;
  if (!imagePath || typeof imagePath !== "string" || !imagePath.trim()) return DEFAULT_FALLBACK_IMG;
  const cleanPath = imagePath.trim();
  if (cleanPath.includes("firstmodelhub.webp") || cleanPath.length < 10) return DEFAULT_FALLBACK_IMG;
  if (cleanPath.startsWith("data:")) return cleanPath;

  let transform = "f_auto,q_auto:eco,fl_lossy,w_320,h_448,c_fill,g_auto";
  if (mode === "thumb" || (typeof mode === "number" && mode <= 150)) {
    transform = "f_auto,q_auto:eco,fl_lossy,w_120,h_120,c_thumb,g_face";
  } else if (mode === "related") {
    transform = "f_auto,q_auto:eco,fl_lossy,w_240,h_300,c_fill,g_auto";
  } else if (mode === 300 || mode === "swiper") {
    transform = "f_auto,q_auto:eco,fl_lossy,w_300,h_420,c_fill,g_auto";
  } else if (mode === "og") {
    transform = "f_auto,q_auto:good,fl_lossy,w_1200,h_630,c_fill,g_face";
  } else if (typeof mode === "number") {
    transform = `f_auto,q_auto:good,fl_lossy,w_${mode},h_${Math.round(mode * 1.4)},c_fill,g_auto`;
  }

  const cldMarker = "/image/upload/";
  if (cleanPath.includes("res.cloudinary.com") && cleanPath.includes(cldMarker)) {
    const markerIdx = cleanPath.indexOf(cldMarker);
    const rest = cleanPath.slice(markerIdx + cldMarker.length);
    if (rest) {
      const parts = rest.split("/");
      const verIdx = parts.findIndex((seg) => /^v\d+$/.test(seg));
      let tailParts = [];

      if (verIdx !== -1) {
        tailParts = parts.slice(verIdx + 1);
      } else {
        const isTransformSeg = (seg) =>
          seg.includes(",") ||
          seg.includes(":") ||
          /^(?:f|q|w|h|c|g|e|l|fl|ar|bo|dpr|t)_/i.test(seg);
        let startIdx = 0;
        while (startIdx < parts.length - 1 && isTransformSeg(parts[startIdx])) {
          startIdx++;
        }
        tailParts = parts.slice(startIdx);
      }

      if (tailParts.length > 0) {
        return `${CONFIG.CLOUDINARY_BASE_URL}${transform}/${tailParts.join("/")}`;
      }
    }
  }

  if (/^https?:\/\//i.test(cleanPath)) return cleanPath;
  const formatted = cleanPath.replace(/^\/+/, "");
  const finalPath = formatted.startsWith("images/") ? formatted : `images/${formatted}`;
  return `${CONFIG.CLOUDINARY_BASE_URL}${transform}/${finalPath}`;
}

export default async (req, context) => context.next();