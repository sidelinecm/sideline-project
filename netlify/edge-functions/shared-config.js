// netlify/edge-functions/shared-config.js

export function getEnv(name) {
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

export const CONFIG = {
  get SUPABASE_URL() {
    return getEnv("SUPABASE_URL") || "https://zxetzqwjaiumqhrpumln.supabase.co";
  },
  get SUPABASE_KEY() {
    return (
      getEnv("SUPABASE_KEY") ||
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp4ZXR6cXdqYWl1bXFocnB1bWxuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE2MTMzMTIsImV4cCI6MjA4NzE4OTMxMn0.ZNJq1fF51rlKnfvIw-AZ65R1OpCmgA3-CkE2OtxpaX4"
    );
  },
  get PURGE_SECRET() {
    return getEnv("PURGE_SECRET") || "";
  },
  PRIMARY_DOMAIN: "https://firstmodelhub.com",
  PRIMARY_HOST: "firstmodelhub.com",
  CLOUDINARY_BASE_URL: "https://res.cloudinary.com/tqfmkiye/image/upload/",
  BRAND_NAME: "FirstModelHub",
  BRAND_LEGAL_NAME: "FirstModelHub Co., Ltd.",
  DEFAULT_OG_IMAGE: "https://firstmodelhub.com/images/firstmodelhub.webp",
  DEFAULT_LINE_URL: "https://line.me/ti/p/u8Bz9HsaY8",
  DEFAULT_TELEPHONE: "+66926997044",
  ASSET_VERSION: "v_luxe_2027_pro11",
  SOCIAL_LINKS: [
    "https://line.me/ti/p/u8Bz9HsaY8",
    "https://x.com/Timedamdam"
  ]
};

export const BRAND_CONFIG = {
  PRIMARY_DOMAIN: CONFIG.PRIMARY_DOMAIN,
  BRAND_NAME: CONFIG.BRAND_NAME,
  BRAND_LEGAL_NAME: CONFIG.BRAND_LEGAL_NAME,
  DEFAULT_OG_IMAGE: CONFIG.DEFAULT_OG_IMAGE,
  DEFAULT_LINE_URL: CONFIG.DEFAULT_LINE_URL,
  DEFAULT_TELEPHONE: CONFIG.DEFAULT_TELEPHONE,
  CLOUDINARY_BASE_URL: CONFIG.CLOUDINARY_BASE_URL,
  ASSET_VERSION: CONFIG.ASSET_VERSION,
  SOCIAL_LINKS: CONFIG.SOCIAL_LINKS
};

export const BLOCKED_LINE_REGEX =
  /ZRDtq11|vos730x|318afxwt|6Lj8m9G|rfVWHHN|c5BT0CA|sq2dBVx|tAvKT9Q|w2bWVLZ|p3e59fAb|w4AyxFu|132eodda|698yacfm|221ktbsk|store\.line\.me/i;

export const DISABLED_PROVINCE_KEYS = new Set(["bangkok"]);

export const DISABLED_ZONE_PATHS = new Set([
  "/location/ayutthaya/mueang-ayutthaya",
  "/location/lamphun/mueang-lamphun"
]);

export const PROVINCE_EN_MAP = {
  chiangmai: "Chiang Mai",
  chiangrai: "Chiang Rai",
  lampang: "Lampang",
  lamphun: "Lamphun",
  phitsanulok: "Phitsanulok",
  bangkok: "Bangkok",
  chonburi: "Chonburi",
  "khon-kaen": "Khon Kaen",
  phuket: "Phuket",
  udonthani: "Udon Thani",
  ayutthaya: "Ayutthaya",
  korat: "Nakhon Ratchasima",
  songkhla: "Hat Yai",
  suratthani: "Surat Thani"
};

export const CONTENT_SECURITY_POLICY =
  "default-src 'self' https: data: blob: 'unsafe-inline' 'unsafe-eval'; " +
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://esm.sh https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://www.clarity.ms https://www.googletagmanager.com https://www.google-analytics.com; " +
  "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://fonts.googleapis.com; " +
  "img-src 'self' data: blob: https: https://zxetzqwjaiumqhrpumln.supabase.co https://res.cloudinary.com https://images.unsplash.com; " +
  "font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com data:; " +
  "frame-src 'self' https://www.google.com https://maps.google.com; " +
  "frame-ancestors 'self'; " +
  "connect-src 'self' https: wss: https://zxetzqwjaiumqhrpumln.supabase.co https://www.clarity.ms https://www.google-analytics.com https://*.google-analytics.com https://*.googletagmanager.com;";

export const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "X-XSS-Protection": "1; mode=block",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "geolocation=(), microphone=(), camera=()",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  "Content-Security-Policy": CONTENT_SECURITY_POLICY
};

export const HTML_SECURITY_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  ...SECURITY_HEADERS
};

export const API_SECURITY_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload"
};

export function buildHtmlHeaders(extraHeaders = {}) {
  return {
    ...HTML_SECURITY_HEADERS,
    ...extraHeaders
  };
}

export function buildApiHeaders(extraHeaders = {}) {
  return {
    ...API_SECURITY_HEADERS,
    ...extraHeaders
  };
}

export function normalizeThai(text) {
  if (text == null) return "";
  return String(text)
    .normalize("NFKC")
    .replace(/\u0E4D+([\u0E48-\u0E4B]?)\u0E32/g, "$1\u0E33")
    .normalize("NFC");
}

export function isProfilePaused(p) {
  if (!p) return false;
  const avail = String(p.availability || p.status || "").trim().toLowerCase();
  // สถานะที่ถือว่าหยุดพักงานชั่วคราว ไม่ต้องโชว์หน้าร้าน
  return avail === "พัก" || avail === "หยุด" || avail === "pause" || avail === "paused" || avail === "off" || avail === "ปิดรับ";
}

export function isLocalOrPreviewHost(hostname) {
  const h = String(hostname || "").toLowerCase();
  if (h === "localhost" || h === "127.0.0.1" || h === "[::1]") return true;
  // ยกเว้นเฉพาะ Deploy Preview และ Branch Deploy ที่มี "--" (เช่น deploy-preview-12--site.netlify.app)
  // ส่วนโดเมนหลัก *.netlify.app (เช่น firstmodelhub.netlify.app) ต้อง 301 ไป firstmodelhub.com
  return h.includes("--") && h.endsWith(".netlify.app");
}

export function enforceCanonicalDomain(req) {
  const url = new URL(req.url);
  if (isLocalOrPreviewHost(url.hostname)) return null;

  const host = url.hostname.toLowerCase();
  const rawProto = req.headers.get("x-forwarded-proto") || url.protocol.replace(":", "");
  const proto = rawProto.split(",")[0].trim().toLowerCase();

  if (host !== CONFIG.PRIMARY_HOST || proto !== "https") {
    return Response.redirect(`${CONFIG.PRIMARY_DOMAIN}${url.pathname}${url.search}`, 301);
  }
  return null;
}

export const PROVINCE_NAME_MAP = {
  chiangmai: "เชียงใหม่",
  chiangrai: "เชียงราย",
  lampang: "ลำปาง",
  lamphun: "ลำพูน",
  phitsanulok: "พิษณุโลก",
  bangkok: "กรุงเทพฯ",
  chonburi: "ชลบุรี",
  "khon-kaen": "ขอนแก่น",
  phuket: "ภูเก็ต",
  udonthani: "อุดรธานี",
  ayutthaya: "อยุธยา",
  korat: "นครราชสีมา",
  songkhla: "สงขลา-หาดใหญ่",
  suratthani: "สุราษฎร์ธานี"
};

export const PROVINCE_DETECTION_RULES = [
  { key: "chiangmai", keywords: ["เชียงใหม่", "นิมมาน", "เจ็ดยอด", "สันติธรรม", "ช้างเผือก", "หลัง มช", "หน้า มช", "มช.", "ห้วยแก้ว", "สันทราย", "รวมโชค", "พายัพ", "แม่โจ้", "แม่ริม", "หางดง", "ท่าแพ", "คูเมือง", "เซ็นทรัลเฟส"] },
  { key: "bangkok", keywords: ["กรุงเทพ", "กทม", "สุขุมวิท", "รัชดา", "ห้วยขวาง", "ลาดพร้าว", "ทองหล่อ", "เอกมัย", "สาทร", "บางนา", "สีลม", "พระราม", "อารีย์"] },
  { key: "chonburi", keywords: ["ชลบุรี", "พัทยา", "บางแสน", "ศรีราชา", "จอมเทียน", "อมตะนคร", "แหลมฉบัง", "บ่อวิน"] },
  { key: "phuket", keywords: ["ภูเก็ต", "ป่าตอง", "กะทู้", "ฉลอง", "กะรน", "กะตะ", "บางเทา", "ราไวย์", "เชิงทะเล", "กมลา"] },
  { key: "khon-kaen", keywords: ["ขอนแก่น", "กังสดาล", "หลัง มข", "หน้า มข", "ม.ขอนแก่น", "บึงแก่นนคร", "โนนม่วง", "ม.ภาค", "เซ็นทรัลขอนแก่น", "ศิลา"] },
  { key: "udonthani", keywords: ["อุดรธานี", "อุดร", "ud town", "ยูดี", "หนองประจักษ์", "บ้านจาน", "บ้านจั่น", "โพศรี", "ทุ่งศรีเมือง", "เซ็นทรัลอุดร", "รังษิณา", "ไฮเทค"] },
  { key: "chiangrai", keywords: ["เชียงราย", "บ้านดู่", "มฟล", "แม่ฟ้าหลวง", "แม่สาย", "รอบเวียง", "หอนาฬิกา", "ริมกก", "เด่นห้า"] },
  { key: "lampang", keywords: ["ลำปาง", "สวนดอก", "สบตุ๋ย", "ม.ราชภัฏลำปาง", "ราชภัฏลำปาง", "เกาะคา", "อัศวิน", "กาดกองต้า"] },
  { key: "lamphun", keywords: ["ลำพูน", "นิคมลำพูน", "เวียงยอง", "ป่าซาง", "เหมืองง่า", "บ้านกลาง"] },
  { key: "korat", keywords: ["โคราช", "นครราชสีมา", "มทส", "ปากช่อง", "เขาใหญ่", "จอหอ"] },
  { key: "songkhla", keywords: ["หาดใหญ่", "สงขลา", "ม.อ.", "ลีการ์เดนส์", "ด่านนอก", "คอหงส์"] },
  { key: "suratthani", keywords: ["สุราษฎร์", "สมุย", "เกาะสมุย", "เฉวง", "ละไม", "บ่อผุด", "พะงัน"] },
  { key: "ayutthaya", keywords: ["อยุธยา", "โรจนะ", "บางปะอิน", "ประตูชัย", "เสนา"] },
  { key: "phitsanulok", keywords: ["พิษณุโลก", "รอบ มน", "มน.", "ม.นเรศวร", "ท่าโพธิ์", "สมอแข", "ท็อปแลนด์"] }
];

export function normalizeProvKey(raw) {
  const k = normalizeThai(raw || "").trim().toLowerCase();
  const alias = {
    "chiang_mai": "chiangmai", "chiang-mai": "chiangmai",
    "chiang_rai": "chiangrai", "chiang-rai": "chiangrai",
    "udon_thani": "udonthani", "udon-thani": "udonthani",
    "khonkaen": "khon-kaen", "khon_kaen": "khon-kaen",
    "phra-nakhon-si-ayutthaya": "ayutthaya",
    "nakhon-ratchasima": "korat", "nakhonratchasima": "korat",
    "hat-yai": "songkhla", "hatyai": "songkhla",
    "samui": "suratthani", "surat-thani": "suratthani",
    "pattaya": "chonburi"
  };
  return alias[k] || k;
}

export function detectAccurateProvince(p) {
  if (!p) return "chiangmai";
  const rawKey = normalizeThai(p.provinceKey || p.province_key || p.province_slug || p.province || "").toLowerCase().trim();
  const INVALID_KEYS = ["", "no_province", "other", "undefined", "null", "none"];
  if (rawKey && !INVALID_KEYS.includes(rawKey)) {
    return normalizeProvKey(rawKey);
  }
  const fullText = normalizeThai([p.location || "", p.description || "", p.name || ""].join(" ")).toLowerCase();
  for (const rule of PROVINCE_DETECTION_RULES) {
    if (rule.keywords.some((kw) => fullText.includes(kw))) return rule.key;
  }
  return "chiangmai";
}

export const MASTER_ZONES = {
  chiangmai: [
    // โซนหลักที่มีน้องพร้อมรับงานใน Sitemap (8 โซน)
    { slug: "nimman", thai: "นิมมาน", match: ["นิมมาน", "nimman", "นิมมานเหมินท์", "ศิริมังคลาจารย์"], legacySlugs: ["nimmanhaemin"] },
    { slug: "jedyod", thai: "เจ็ดยอด", match: ["เจ็ดยอด", "โพธาราม"], legacySlugs: ["jed-yod"] },
    { slug: "santitham", thai: "สันติธรรม", match: ["สันติธรรม"] },
    { slug: "changphueak", thai: "ช้างเผือก", match: ["ช้างเผือก", "โชตนา"], legacySlugs: ["changphuak"] },
    { slug: "cmu", thai: "หลัง มช.", match: ["หลัง มช", "หลังมอ", "หลัง มช.", "หลังมช", "สุเทพ", "วัดอุโมงค์"], legacySlugs: ["langmor", "lang-mor"] },
    { slug: "kumueang", thai: "คูเมือง", match: ["คูเมือง", "ในเมืองเชียงใหม่", "ตัวเมืองเชียงใหม่", "ในตัวเมืองเชียงใหม่", "ในเมือง", "ตัวเมือง", "ในตัวเมือง"], legacySlugs: ["ku-mueang"] },
    { slug: "maejo", thai: "แม่โจ้", match: ["แม่โจ้"], legacySlugs: ["mae-jo"] },
    { slug: "payap", thai: "พายัพ", match: ["พายัพ"] },

    // โซนรอบนอกที่มีคนค้นใน Google (เปิดไว้รองรับเมื่อมีน้องลงครบ 2+ คน)
    { slug: "centralfest", thai: "เซ็นทรัลเฟส", match: ["เซ็นทรัลเฟส", "เซ็นทรัลเฟสติวัล", "ศาลเด็ก"], legacySlugs: ["centralfestival"], deprecated: true },
    { slug: "airport-cnx", thai: "สนามบินเชียงใหม่", match: ["สนามบิน", "แอร์พอร์ต", "มหิดล"], legacySlugs: ["cnx-airport"], deprecated: true },
    { slug: "maerim", thai: "แม่ริม", match: ["แม่ริม"], legacySlugs: ["mae-rim"] },
    { slug: "hangdong", thai: "หางดง", match: ["หางดง", "กาดฝรั่ง"], legacySlugs: ["hang-dong"] },
    { slug: "sankamphaeng", thai: "สันกำแพง", match: ["สันกำแพง"] },

    // โซนเก่า/0 โปรไฟล์ -> ส่ง 301 ไปโซนใกล้เคียงหรือหน้าจังหวัดเชียงใหม่ (กันลูกค้าเจอหน้าว่าง)
    { slug: "front-cmu", thai: "หน้า มช.", match: ["หน้า มช", "หน้ามอ", "หน้า มช.", "หน้ามช", "กาดมาลิน", "มาลินพลาซ่า"], legacySlugs: ["namor", "na-mor"], deprecated: true, redirectTo: "cmu" },
    { slug: "thapae", thai: "ท่าแพ", match: ["ท่าแพ", "ช้างคลาน", "ไนท์บาซาร์"], legacySlugs: ["thaphae", "tha-phae"], deprecated: true },
    { slug: "huaykaew", thai: "ห้วยแก้ว", match: ["ห้วยแก้ว", "เมญ่า", "แยกรินคำ"], legacySlugs: ["huay-kaew"], deprecated: true },
    { slug: "ruamchok", thai: "รวมโชค", match: ["รวมโชค", "มีโชค"], legacySlugs: ["ruam-chok"], deprecated: true },
    { slug: "sansai", thai: "สันทราย", match: ["สันทราย"], legacySlugs: ["san-sai"], deprecated: true },
    { slug: "saraphi", thai: "สารภี", match: ["สารภี"], deprecated: true },
    { slug: "doisaket", thai: "ดอยสะเก็ด", match: ["ดอยสะเก็ด"], deprecated: true }
  ],

  "khon-kaen": [
    // โซนหลักที่มีน้องใน Sitemap (5 โซน) + โซนยอดฮิตที่ต้องคงไว้ (ม.ภาค)
    { slug: "kangsadan", thai: "กังสดาล", match: ["กังสดาล", "บึงหนองแวง"] },
    { slug: "kku", thai: "หลัง มข.", match: ["หลัง มข", "หลัง มข.", "หลังมอ", "หลังมข", "มข. (หลังมอ)"], legacySlugs: ["langmor-kku", "lang-mor-kku"] },
    { slug: "central-khonkaen", thai: "เซ็นทรัลขอนแก่น", match: ["เซ็นทรัลขอนแก่น", "เซ็นทรัล"] },
    { slug: "buengkaennakhon", thai: "บึงแก่นนคร", match: ["บึงแก่นนคร"] },
    { slug: "mueang-khonkaen", thai: "ในตัวเมืองขอนแก่น", match: ["ในตัวเมือง", "ในเมือง", "ตัวเมือง", "ตัวเมืองขอนแก่น", "ในเมืองขอนแก่น", "ในตัวเมืองขอนแก่น"] },
    { slug: "m-phak", thai: "ม.ภาค", match: ["ม.ภาค", "บ้านกอก"], legacySlugs: ["m-phak-area"] },

    // โซนเก่า/0 โปรไฟล์ -> ส่ง 301 ไปโซนหลักที่ใกล้ที่สุด
    { slug: "kku-front", thai: "หน้า มข.", match: ["หน้า มข", "หน้า มข.", "หน้ามอ", "หน้ามข"], legacySlugs: ["namor-kku"], deprecated: true, redirectTo: "kku" },
    { slug: "nonmuang", thai: "โนนม่วง", match: ["โนนม่วง"], legacySlugs: ["non-muang"], deprecated: true, redirectTo: "kku" },
    { slug: "mittraphap", thai: "ถนนมิตรภาพ", match: ["ถนนมิตรภาพ", "มิตรภาพ"], deprecated: true, redirectTo: "mueang-khonkaen" },
    { slug: "sila", thai: "ศิลา", match: ["ศิลา"], deprecated: true, redirectTo: "mueang-khonkaen" }
  ],

  phuket: [
    // โซนหลัก + โซนชายหาดที่ติดอันดับดีใน Google
    { slug: "mueang-phuket", thai: "ตัวเมืองภูเก็ต", match: ["ตัวเมืองภูเก็ต", "เมืองภูเก็ต", "ในเมือง", "ตัวเมือง", "ในตัวเมือง", "ในเมืองภูเก็ต", "ในตัวเมืองภูเก็ต"] },
    { slug: "patong", thai: "ป่าตอง", match: ["ป่าตอง", "บางลา"] },
    { slug: "rawai", thai: "ราไวย์", match: ["ราไวย์"] },
    { slug: "kamala", thai: "กมลา", match: ["กมลา"] },
    { slug: "bangtao", thai: "บางเทา", match: ["บางเทา", "ลากูน่า"], legacySlugs: ["bang-tao"], deprecated: true },
    { slug: "chalong", thai: "ฉลอง", match: ["ฉลอง"] },
    { slug: "karon", thai: "กะรน", match: ["กะรน"] },
    { slug: "kata", thai: "กะตะ", match: ["กะตะ"] },
    { slug: "kathu", thai: "กะทู้", match: ["กะทู้"], deprecated: true },

    // โซนรอง -> รวมเข้าโซนใกล้เคียง
    { slug: "cherngtalay", thai: "เชิงทะเล", match: ["เชิงทะเล"], legacySlugs: ["choeng-thale"], deprecated: true, redirectTo: "mueang-phuket" },
    { slug: "phuket-airport", thai: "สนามบินภูเก็ต", match: ["สนามบินภูเก็ต", "สนามบิน"], deprecated: true, redirectTo: "mueang-phuket" }
  ],

  chiangrai: [
    // โซนหลักที่มีน้องใน Sitemap (3 โซน)
    { slug: "baandu", thai: "บ้านดู่", match: ["บ้านดู่"], legacySlugs: ["ban-du"] },
    { slug: "mfu", thai: "หน้า มฟล.", match: ["หน้า มฟล", "หน้า มฟล.", "หน้ามฟล", "มฟล", "มฟล.", "แม่ฟ้าหลวง", "ม.แม่ฟ้าหลวง", "มฟล. (แม่ฟ้าหลวง)"], legacySlugs: ["mae-fah-luang", "na-mfu"] },
    { slug: "mueang-chiangrai", thai: "ตัวเมืองเชียงราย", match: ["ตัวเมือง", "ในเมือง", "ในตัวเมือง", "ตัวเมืองเชียงราย", "ในเมืองเชียงราย", "ในตัวเมืองเชียงราย"] },

    // โซนเก่า/0 โปรไฟล์ -> ส่ง 301 รวมเข้าตัวเมืองเชียงราย
    { slug: "clock-tower", thai: "หอนาฬิกา", match: ["หอนาฬิกา", "ไนท์บาซาร์"], legacySlugs: ["hor-nalika", "night-bazaar"], deprecated: true, redirectTo: "mueang-chiangrai" },
    { slug: "rim-kok", thai: "ริมกก", match: ["ริมกก"], deprecated: true, redirectTo: "mueang-chiangrai" },
    { slug: "maesai", thai: "แม่สาย", match: ["แม่สาย"], legacySlugs: ["mae-sai"], deprecated: true, redirectTo: "mueang-chiangrai" },
    { slug: "den-ha", thai: "เด่นห้า", match: ["เด่นห้า"], deprecated: true, redirectTo: "mueang-chiangrai" },
    { slug: "rop-wiang", thai: "รอบเวียง", match: ["รอบเวียง"], deprecated: true, redirectTo: "mueang-chiangrai" },
    { slug: "chiangrai-airport", thai: "สนามบินเชียงราย", match: ["สนามบินเชียงราย", "สนามบิน"], deprecated: true, redirectTo: "mueang-chiangrai" }
  ],

  udonthani: [
    // โซนหลัก + โซนยอดนิยมใน Google
    { slug: "mueang-udon", thai: "ตัวเมืองอุดร", match: ["ตัวเมือง", "ในเมือง", "ในตัวเมือง", "ตัวเมืองอุดร", "ตัวเมืองอุดรธานี", "ในเมืองอุดร", "ในเมืองอุดรธานี", "ในตัวเมืองอุดร", "ในตัวเมืองอุดรธานี", "รอบเมือง"] },
    { slug: "udtown", thai: "UD Town", match: ["ud town", "ยูดีทาวน์", "ยูดี", "udtown", "ud-town"], legacySlugs: ["ud-town"] },
    { slug: "nongprajak", thai: "หนองประจักษ์", match: ["หนองประจักษ์"], legacySlugs: ["nong-prajak"] },
    { slug: "central-udon", thai: "เซ็นทรัลอุดร", match: ["เซ็นทรัลอุดร", "เซ็นทรัล"] },

    // โซนย่อยที่ยัง 0 โปรไฟล์ -> ส่ง 301 รวมเข้าตัวเมืองอุดร
    { slug: "ban-chan", thai: "บ้านจั่น", match: ["บ้านจาน", "บ้านจั่น"], deprecated: true, redirectTo: "mueang-udon" },
    { slug: "pho-si", thai: "โพศรี", match: ["โพศรี"], deprecated: true, redirectTo: "mueang-udon" },
    { slug: "thung-si-mueang", thai: "ทุ่งศรีเมือง", match: ["ทุ่งศรีเมือง"], deprecated: true, redirectTo: "mueang-udon" },
    { slug: "nong-sim", thai: "หนองสิม", match: ["หนองสิม"], deprecated: true, redirectTo: "mueang-udon" },
    { slug: "rangsina", thai: "ตลาดรังษิณา", match: ["รังษิณา", "ตลาดรังษิณา"], deprecated: true, redirectTo: "mueang-udon" },
    { slug: "high-tech", thai: "สี่แยกไฮเทค", match: ["ไฮเทค", "สี่แยกไฮเทค"], deprecated: true, redirectTo: "mueang-udon" }
  ],

  lampang: [
    // โซนหลักที่มีน้องครบทุกคนในลำปาง
    { slug: "mueang-lampang", thai: "ตัวเมืองลำปาง", match: ["ตัวเมือง", "ในเมือง", "ในตัวเมือง", "ตัวเมืองลำปาง", "ในเมืองลำปาง", "ในตัวเมืองลำปาง"], legacySlugs: ["in-mueang", "mueang"] },

    // โซนเก่า/ย่านในเมืองทั้งหมด -> ส่ง 301 รวมเข้า mueang-lampang
    { slug: "central-lampang", thai: "เซ็นทรัลลำปาง", match: ["เซ็นทรัลลำปาง", "เซ็นทรัล"], deprecated: true, redirectTo: "mueang-lampang" },
    { slug: "rop-wiang-lampang", thai: "รอบเวียง", match: ["รอบเวียง"], deprecated: true, redirectTo: "mueang-lampang" },
    { slug: "suan-dok", thai: "สวนดอก", match: ["สวนดอก"], deprecated: true, redirectTo: "mueang-lampang" },
    { slug: "lpru", thai: "ม.ราชภัฏลำปาง", match: ["ราชภัฏลำปาง", "ม.ราชภัฏ", "ม.ราชภัฏลำปาง"], legacySlugs: ["rajabhat-lampang"], deprecated: true, redirectTo: "mueang-lampang" },
    { slug: "sob-tui", thai: "สบตุ๋ย", match: ["สบตุ๋ย"], legacySlugs: ["sobtui"], deprecated: true, redirectTo: "mueang-lampang" },
    { slug: "atsavin", thai: "อัศวิน", match: ["อัศวิน"], deprecated: true, redirectTo: "mueang-lampang" },
    { slug: "ko-kha", thai: "เกาะคา", match: ["เกาะคา"], deprecated: true, redirectTo: "mueang-lampang" },
    { slug: "kad-kong-ta", thai: "กาดกองต้า", match: ["กาดกองต้า"], deprecated: true, redirectTo: "mueang-lampang" }
  ],

  bangkok: [
    { slug: "sukhumvit", thai: "สุขุมวิท", match: ["สุขุมวิท", "อโศก", "พร้อมพงษ์", "นานา"] },
    { slug: "ratchada", thai: "รัชดา", match: ["รัชดา", "รัชดาภิเษก", "ศูนย์วัฒนธรรม"] },
    { slug: "huaikhwang", thai: "ห้วยขวาง", match: ["ห้วยขวาง"], legacySlugs: ["huai-khwang"] },
    { slug: "ladprao", thai: "ลาดพร้าว", match: ["ลาดพร้าว", "โชคชัย 4"] },
    { slug: "thonglor", thai: "ทองหล่อ", match: ["ทองหล่อ", "สุขุมวิท 55"], legacySlugs: ["thong-lor"] },
    { slug: "ekkamai", thai: "เอกมัย", match: ["เอกมัย", "สุขุมวิท 63"], legacySlugs: ["ekamai"] },
    { slug: "sathorn", thai: "สาทร", match: ["สาทร", "ช่องนนทรี", "สุรศักดิ์"] },
    { slug: "silom", thai: "สีลม", match: ["สีลม", "ศาลาแดง"] },
    { slug: "bangna", thai: "บางนา", match: ["บางนา", "อุดมสุข", "เมกาบางนา"], legacySlugs: ["bang-na"] },
    { slug: "ramintra", thai: "รามอินทรา", match: ["รามอินทรา", "เลียบด่วน"] },
    { slug: "rama9", thai: "พระราม 9", match: ["พระราม 9", "พระราม9", "อโศก-ดินแดง"], legacySlugs: ["rama-9"] },
    { slug: "ari", thai: "อารีย์", match: ["อารีย์", "สะพานควาย"] }
  ],

  chonburi: [
    { slug: "pattaya", thai: "พัทยา", match: ["พัทยา", "พัทยาเหนือ"] },
    { slug: "pattaya-klang", thai: "พัทยากลาง", match: ["พัทยากลาง"] },
    { slug: "pattaya-tai", thai: "พัทยาใต้", match: ["พัทยาใต้"] },
    { slug: "jomtien", thai: "หาดจอมเทียน", match: ["จอมเทียน", "หาดจอมเทียน"], legacySlugs: ["hat-jomtien"] },
    { slug: "bangsaen", thai: "บางแสน", match: ["บางแสน", "หาดวอนนภา", "ม.บูรพา"], legacySlugs: ["bang-saen"] },
    { slug: "sriracha", thai: "ศรีราชา", match: ["ศรีราชา", "เกาะลอย"], legacySlugs: ["sri-racha"] },
    { slug: "mueang-chonburi", thai: "ตัวเมืองชลบุรี", match: ["ตัวเมืองชลบุรี", "ในเมืองชลบุรี", "ในเมือง", "ตัวเมือง", "ในตัวเมือง"] },
    { slug: "amata", thai: "อมตะนคร", match: ["อมตะนคร", "อมตะซิตี้", "ดอนหัวฬ่อ"], legacySlugs: ["amatanakorn"] },
    { slug: "laemchabang", thai: "แหลมฉบัง", match: ["แหลมฉบัง"] },
    { slug: "bowin", thai: "บ่อวิน", match: ["บ่อวิน"] }
  ],

  lamphun: [
    { slug: "mueang-lamphun", thai: "ตัวเมืองลำพูน", match: ["ตัวเมืองลำพูน", "ในเมืองลำพูน", "ในเมือง", "ตัวเมือง", "ในตัวเมือง"] },
    { slug: "nikom-lamphun", thai: "นิคมลำพูน", match: ["นิคมลำพูน", "นิคมอุตสาหกรรมลำพูน"] },
    { slug: "wiang-yong", thai: "เวียงยอง", match: ["เวียงยอง"] },
    { slug: "pa-sang", thai: "ป่าซาง", match: ["ป่าซาง"] },
    { slug: "mueang-nga", thai: "เหมืองง่า", match: ["เหมืองง่า"] },
    { slug: "ban-klang", thai: "บ้านกลาง", match: ["บ้านกลาง"] }
  ],

  phitsanulok: [
    { slug: "mueang-phitsanulok", thai: "ตัวเมืองพิษณุโลก", match: ["ตัวเมืองพิษณุโลก", "ในเมืองพิษณุโลก", "ในเมือง", "ตัวเมือง", "ในตัวเมือง"] },
    { slug: "nu", thai: "รอบ มน.", match: ["รอบ มน", "รอบ มน.", "รอบมน", "มน.", "ม.นเรศวร"], legacySlugs: ["rop-nu"] },
    { slug: "tha-pho", thai: "ท่าโพธิ์", match: ["ท่าโพธิ์"] },
    { slug: "samo-khae", thai: "สมอแข", match: ["สมอแข"] },
    { slug: "topland", thai: "ท็อปแลนด์", match: ["ท็อปแลนด์"] },
    { slug: "central-phitsanulok", thai: "เซ็นทรัลพิษณุโลก", match: ["เซ็นทรัลพิษณุโลก", "เซ็นทรัล"] }
  ],

  ayutthaya: [
    { slug: "rojana", thai: "โรจนะ", match: ["โรจนะ", "นิคมโรจนะ"] },
    { slug: "mueang-ayutthaya", thai: "ตัวเมืองอยุธยา", match: ["ตัวเมืองอยุธยา", "ในเมืองอยุธยา", "ในเมือง", "ตัวเมือง", "ในตัวเมือง"] },
    { slug: "bang-pa-in", thai: "บางปะอิน", match: ["บางปะอิน"] },
    { slug: "pratu-chai", thai: "ประตูชัย", match: ["ประตูชัย"] },
    { slug: "sena", thai: "เสนา", match: ["เสนา"] }
  ],

  korat: [
    { slug: "mueang-korat", thai: "ในเมืองโคราช", match: ["ในเมืองโคราช", "ตัวเมืองโคราช", "ย่าโม", "ในเมือง", "ตัวเมือง", "ในตัวเมือง"] },
    { slug: "central-korat", thai: "เซ็นทรัลโคราช", match: ["เซ็นทรัลโคราช"] },
    { slug: "themall-korat", thai: "เดอะมอลล์โคราช", match: ["เดอะมอลล์โคราช"] },
    { slug: "sut", thai: "มทส.", match: ["มทส", "มทส.", "สุรนารี"], legacySlugs: ["suranaree"] },
    { slug: "joho", thai: "จอหอ", match: ["จอหอ"] },
    { slug: "pakchong", thai: "ปากช่อง", match: ["ปากช่อง"] },
    { slug: "khaoyai", thai: "เขาใหญ่", match: ["เขาใหญ่"] }
  ],

  songkhla: [
    { slug: "hatyai", thai: "ตัวเมืองหาดใหญ่", match: ["ตัวเมืองหาดใหญ่", "ในเมืองหาดใหญ่", "หาดใหญ่", "กิมหยง", "ในเมือง", "ตัวเมือง"], legacySlugs: ["mueang-hatyai", "hat-yai"] },
    { slug: "kho-hong", thai: "คอหงส์", match: ["คอหงส์"] },
    { slug: "psu", thai: "ม.อ.หาดใหญ่", match: ["ม.อ.", "ม.อ.หาดใหญ่", "มอ.หาดใหญ่"] },
    { slug: "lee-gardens", thai: "ลีการ์เดนส์", match: ["ลีการ์เดนส์", "ลีการ์เด้น"] },
    { slug: "dannok", thai: "ด่านนอก", match: ["ด่านนอก"] },
    { slug: "mueang-songkhla", thai: "ตัวเมืองสงขลา", match: ["ตัวเมืองสงขลา", "ในเมืองสงขลา"] }
  ],

  suratthani: [
    { slug: "mueang-surat", thai: "ตัวเมืองสุราษฎร์", match: ["ตัวเมืองสุราษฎร์", "ในเมืองสุราษฎร์", "ในเมือง", "ตัวเมือง", "ในตัวเมือง"] },
    { slug: "samui", thai: "เกาะสมุย", match: ["สมุย", "เกาะสมุย"], legacySlugs: ["koh-samui"] },
    { slug: "chaweng", thai: "เฉวง", match: ["เฉวง", "หาดเฉวง"] },
    { slug: "lamai", thai: "ละไม", match: ["ละไม", "หาดละไม"] },
    { slug: "bophut", thai: "บ่อผุด", match: ["บ่อผุด"] },
    { slug: "phangan", thai: "เกาะพะงัน", match: ["พะงัน", "เกาะพะงัน"] }
  ]
};

export const LEGACY_PROFILE_REDIRECTS = {
  "ammie": "/sideline/ammie-127",
  "น้องammie": "/sideline/ammie-127",
  "น้องammie-เชียงใหม่": "/sideline/ammie-127",
  "น้องammie-ตัวเมือง": "/sideline/ammie-127",
  "แอมมี่-เชียงใหม่": "/sideline/ammie-127",
  "ammie-chiangmai": "/sideline/ammie-127",
  "น้องammie-ไซด์ไลน์เชียงใหม่": "/sideline/ammie-127",
  "ข้าวปุ้น-เชียงใหม่": "/location/chiangmai",
  "พบกับ-ข้าวปุ้น": "/location/chiangmai",
  "ข้าวปุ้น-รับงานเอง": "/location/chiangmai",
  "ใบข้าว-ในลูก": "/sideline/model-48",
  "ใบข้าว-ในเมือง": "/sideline/model-48",
  "โอลีฟ-ตัวเมืองอุดร": "/sideline/model-43",
  "พะแพง-นิมมาน": "/sideline/model-36",
  "จ๊ะจ๋า-ในเมือง": "/sideline/model-29",
  "ข้าวปุ้น-นิมมาน": "/sideline/model-37",
  "ส้มโอ-ในเมือง": "/locations",
  "แบมแบม-นิมมาน": "/sideline/model-55",
  "แบมแม-นิมมาน": "/sideline/model-55",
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
  "กุ๊กไก่-ในเมือง": "/location/khon-kaen/buengkaennakhon",
  "ข้าวปุ้น-ในรุ่น": "/sideline/model-19",
  "ข้าวปุ้น-ในตัวเมืองใกล้เคียง": "/sideline/model-19",
  "ข้าวฟ่าง-นิมมาน": "/sideline/model-35",
  "น้องโมจิ": "/sideline/model-7",
  "ของขวัญ-เมืองภูเก็ต": "/sideline/model-33",
  "ขวัญ-ตัวเมืองภูเก็ต": "/sideline/model-33",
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
  "กุ๊กไก่-สันติธรรม": "/location/chiangmai/santitham",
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
  "ediyr-139": "/sideline/model-139",
  "eoingeoy-141": "/sideline/model-141",
  "aikhejiyw-134": "/sideline/model-134",
  "aekhth-81": "/sideline/model-81",
  "aetngom-52": "/sideline/model-52",
  "aetngkwa-116": "/sideline/model-116",
  "aekhthti-115": "/sideline/model-115",
  "emepil-164": "/location/chiangmai"
};

export function resolveZone(provinceKey, rawZoneSlug) {
  const normProv = normalizeProvKey(provinceKey);
  const zones = MASTER_ZONES[normProv] || [];
  const clean = normalizeThai(rawZoneSlug || "").trim().toLowerCase();
  const normalized = clean.replace(/[\r\n\t]+/g, " ").replace(/[-_\s]+/g, " ").replace(/\.+$/, "").trim();
  const noSpace = normalized.replace(/\s+/g, "");

  for (const z of zones) {
    if (z.slug === clean) return { zone: z, isLegacy: false };
    if (z.legacySlugs && z.legacySlugs.includes(clean)) return { zone: z, isLegacy: true };

    const zThaiNorm = normalizeThai(z.thai).toLowerCase().replace(/[-_\s]+/g, " ").replace(/\.+$/, "").trim();
    if (zThaiNorm === normalized) return { zone: z, isLegacy: true };

    if (
      z.match &&
      z.match.some((m) => {
        const mNorm = normalizeThai(m).toLowerCase().replace(/[-_\s]+/g, " ").replace(/\.+$/, "").trim();
        return mNorm === normalized || mNorm.replace(/\s+/g, "") === noSpace;
      })
    ) {
      return { zone: z, isLegacy: true };
    }
  }
  return { zone: null, isLegacy: false };
}

export function thaiDigitsToAscii(str) {
  const thaiNums = "๐๑๒๓๔๕๖๗๘๙";
  return String(str || "").replace(/[๐-๙]/g, (d) => String(thaiNums.indexOf(d)));
}

export function validateReviewContactLeak(rawText) {
  const cleaned = thaiDigitsToAscii(normalizeThai(rawText || "")).replace(/[\u200B-\u200D\uFEFF]/g, "");
  const compactDigitsText = cleaned.replace(/(\d)[\s.\-_/()]+(?=\d)/g, "$1");

  const hasUrl =
    /(?:https?:\/\/|www\.|\b(?:line\.me|lin\.ee|t\.me|wa\.me|bit\.ly)\/|\b[a-z0-9-]{2,}\.(?:com|net|org|me|in|th|co|info|ly|xyz|vip|io|site|club|top|click|cc|gg)\b)/i.test(
      cleaned
    );
  const hasPhone = /(?:(?:\+?66|0)[689]\d{8}|0\d{8,9})/.test(compactDigitsText);

  // บล็อก Line ID ทั้งไทย-อังกฤษ โดยไม่บล็อกคำปกติอย่าง "sideline service", "online chat", "line app"
  const hasLine =
    /(?:\b(?:id\s*line|line\s*id|add\s*line)\b[\s:=@-]*[a-z0-9._-]{3,}|\bline\b\s*(?:id|me)?\s*[:=@~]\s*[a-z0-9._-]{3,}|(?:ไอดี\s*ไลน์|ไลน์\s*ไอดี|แอด\s*ไลน์|ทัก\s*ไลน์|ไลน์)\s*(?:มาที่|ไปที่|ที่|ทาง|หา|นะ|ครับ|ค่ะ|:)*\s*[:=@~]?\s*[a-z0-9._-]{3,}|(?:^|[\s(,])@[a-z0-9._-]{3,})/i.test(
      cleaned
    );

  return hasUrl || hasPhone || hasLine;
}

export function detectReviewAbuse(rawText, rating = 5) {
  const cleaned = thaiDigitsToAscii(normalizeThai(rawText || ""))
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .toLowerCase();
  const compact = cleaned.replace(/[\s.\-_*\/\\|,!?:;"'()]+/g, "");

  const hardBanned = [
    "ไม่ตรงปก", "ตรงข้ามปก", "ไม่ตรงรูป", "ไม่เหมือนในรูป",
    "ไม่เหมือนรูป", "ไม่เหมือนตัวจริง", "รูปปลอม", "ตัวปลอม",
    "คนละคน", "แอบอ้าง", "มิจฉาชีพ", "มิจฯ",
    "หลอกโอน", "โอนก่อน", "เก็บมัดจำ", "เรียกมัดจำ",
    "ขอมัดจำ", "บิดเงิน", "ต้มตุ๋น", "โดนหลอก"
  ];
  for (const phrase of hardBanned) {
    if (cleaned.includes(phrase) || compact.includes(phrase)) {
      return `banned_phrase:${phrase}`;
    }
  }
  if (/ตรงปก\s*0\s*%|0\s*%\s*ตรงปก/.test(cleaned) || compact.includes("ตรงปก0%")) {
    return "banned_phrase:ตรงปก0%";
  }
  if (!/(ไม่|ไร้)\s*(?:หลอก|โกง)/.test(cleaned)) {
    if (cleaned.includes("หลอกลวง") || compact.includes("หลอกลวง") || /(?:^|\s)หลอก(?:\s|$)/.test(cleaned)) {
      return "banned_phrase:หลอก";
    }
    if (cleaned.includes("โกง") || compact.includes("โกง")) {
      return "banned_phrase:โกง";
    }
  }
  if (/(?:^|\s)มิจ(?:\s|$)/.test(cleaned)) return "banned_phrase:มิจ";

  if ((Number(rating) || 5) >= 4) {
    const negatives = [
      "ไม่คุ้ม", "เสียดายเงิน", "เสียความรู้สึก", "ผิดหวัง",
      "ห่วย", "แย่มาก", "ไม่แนะนำ", "หนีไป", "อย่าหลงเชื่อ", "เสียเวลา"
    ];
    for (const neg of negatives) {
      if (cleaned.includes(neg) || compact.includes(neg)) {
        return `contradiction_high_rating:${neg}`;
      }
    }
  }
  return null;
}

export function sanitizeThaiText(text) {
  if (!text || typeof text !== "string") return "";
  return normalizeThai(text)
    .replace(/ตรงปก\s*💯\s*%?/g, "ตรงปก 100%")
    .replace(/ตรงปก\s*100\s*%/g, "ตรงปก 100%")
    .replace(/ตรงปก\s*%/g, "ตรงปก 100%")
    .replace(/%([^\s.,!?)”"'<])/g, "% $1")
    .replace(/การันตรี/g, "การันตี")
    .replace(/ฟิวแฟน|ฟีลแฟน|ฟิวเเฟน|ฟิวแฟว/g, "ฟิวแฟน")
    .replace(/(ฟิวแฟน\s*){2,}/gi, "ฟิวแฟน ")
    .replace(/[\uD800-\uDFFF\uFFFD]/g, "")
    .replace(/[જ⁀➴˚༘⋆🫦🌷͙֒🔥💥💦🐻‍❄️ྀི₊✮⸜⸝✧✦⁺]+/g, " ")
    .replace(/\.{2,}/g, " ")
    .replace(/([\u0E31\u0E34-\u0E3A\u0E47-\u0E4E])\1+/g, "$1")
    .replace(/พาพับ/g, "พายัพ")
    .replace(/🚨/g, "")
    .replace(/เจ็+ดยอด/g, "เจ็ดยอด")
    .replace(/นิมาน/g, "นิมมาน")
    .replace(/(โซน|ย่าน|แถว|พัก|อยู่)\s*นิทาน/g, "$1นิมมาน")
    .replace(/ไกล้เคียง|ใกล้เครยง/g, "ใกล้เคียง")
    .replace(/ไม่มีมีดจำ/g, "ไม่มีมัดจำ")
    .replace(/ได้ค่ะได้ค่ะ/g, "ได้ค่ะ")
    .replace(/ฟรีถุงยาง!?/gi, "")
    .replace(/ฟรีแตกบนตัว!?/gi, "")
    .replace(/จู๋\s*ทำ\s*(\+\s*\d+)?(\.-)?/gi, "")
    .replace(/(69|➏➒|อมสด|ดูดสด|เอาร่องนม|จูบแลกลิ้น|แตกใน)/gi, "")
    .replace(/((พร้อม|มี)\s*)?อาบน้ำ(\s*ด้วยกัน)?/gi, "")
    .replace(/จูบ\s*(?:ได้|ปาก)?/gi, "")
    .replace(/(มีอารมร่วม|มีอารมณ์?ร่วม)/gi, "ดูแลเป็นกันเอง")
    .replace(/[\d๑-๙]+\s*น้ำ(?!หนัก|มัน|หอม|ตก|ใส|ดื่ม|แข็ง|ตาล|พริก)(\s*\/?\s*[\d๑-๙]+\s*ชม\.?)?/gi, "1 ชม.")
    .replace(/\/\s*1\s*ชม\.?/gi, " (1 ชม.)")
    .replace(/(บริการดูแลสไตล์ฟิวแฟน\s*)+/gi, "")
    .replace(/(ฟิวแฟน\s*){2,}/gi, "ฟิวแฟน ")
    .replace(/([!*~_·])\s*\1+|-{2,}/g, "")
    .replace(/\s*[,/]\s*(?=[,/]|$)/g, "")
    .replace(/^\s*[,/]\s*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function escapeHTML(str) {
  if (str == null) return "";
  return String(str).replace(/[&<>'"]/g, (tag) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;"
  }[tag] || tag));
}

export function stripHTML(str) {
  if (str == null) return "";
  return normalizeThai(
    String(str)
      .replace(/<\/(p|div|h\d)>|<br\s*\/?>/gi, " ")
      .replace(/<[^>]*>?/gm, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&")
      .replace(/\s+/g, " ")
      .trim()
  );
}

export function extractCleanNumber(rate) {
  if (!rate) return 1500;
  const str = String(rate).trim().toLowerCase();
  if (str.includes("ฟรี") || str === "free") return 0;
  if (str.includes("ตกลง") || str.includes("สอบถาม")) return 1500;

  const kMatch = str.match(/(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    const floatVal = parseFloat(kMatch[1]);
    return isNaN(floatVal) || floatVal <= 0 ? 1500 : Math.round(floatVal * 1000);
  }

  const pricePart = str.split(/[-–\/\(\s]/)[0].replace(/,/g, "");
  const digitMatch = pricePart.match(/\d+/) || str.replace(/,/g, "").match(/\d+/);
  const num = digitMatch ? parseInt(digitMatch[0], 10) : NaN;

  if (isNaN(num) || num <= 0) return 1500;
  if (num < 10) return num * 1000;
  if (num < 100 && num >= 10) return num * 100;
  if (num < 500) return num * 10;
  return num;
}

export function formatLineUrl(rawInput, fallbackAdminLine = CONFIG.DEFAULT_LINE_URL) {
  const safeFallback = /^https?:\/\//i.test(String(fallbackAdminLine || "").trim())
    ? String(fallbackAdminLine).trim()
    : CONFIG.DEFAULT_LINE_URL;

  if (!rawInput || typeof rawInput !== "string") return safeFallback;
  let trimmed = rawInput.trim();
  if (!trimmed || ["-", "null", "undefined", "ไม่ระบุ"].includes(trimmed.toLowerCase())) {
    return safeFallback;
  }
  if (BLOCKED_LINE_REGEX.test(trimmed)) {
    return safeFallback;
  }

  if (/^(?:line\.me|lin\.ee|page\.line\.me)\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.toString();
      }
    } catch {
      return safeFallback;
    }
    return safeFallback;
  }

  if (trimmed.startsWith("@")) {
    const handle = trimmed.replace(/^@+/, "").replace(/[^a-zA-Z0-9_\-\.]/g, "");
    return handle ? `https://page.line.me/${handle}` : safeFallback;
  }

  const cleanId = trimmed.replace(/[^a-zA-Z0-9_\-\.]/g, "");
  return cleanId ? `https://line.me/ti/p/~${cleanId}` : safeFallback;
}

export function getProfileMainImage(p) {
  if (!p) return null;
  let img = p.imagePath || p.image_path || p.image_url || p.imageUrl || p.img;
  const isInvalidImg = (val) => {
    const s = String(val || "").trim();
    return !s || s.length < 10 || ["-", "null", "undefined"].includes(s.toLowerCase()) || s.includes("firstmodelhub.webp");
  };

  if (isInvalidImg(img)) {
    let gallery = p.galleryPaths || p.gallery_paths || p.gallery || p.photos || p.images;
    if (typeof gallery === "string") {
      const t = gallery.trim();
      if (t.startsWith("[")) {
        try { gallery = JSON.parse(t); } catch { gallery = []; }
      } else {
        gallery = t.split(/[\r\n]+|,\s*(?=https?:\/\/|\/)/).map((s) => s.trim()).filter(Boolean);
      }
    }
    if (Array.isArray(gallery)) {
      const validGal = gallery.find((g) => {
        const val = typeof g === "object" && g !== null ? (g.url || g.src || g.imagePath || "") : String(g || "");
        return !isInvalidImg(val);
      });
      if (validGal) {
        img = typeof validGal === "object" ? (validGal.url || validGal.src || validGal.imagePath || "") : validGal;
      }
    }
  }
  if (isInvalidImg(img)) return null;
  return String(img).trim();
}

export function matchProfileToZone(p, zoneObj) {
  if (!p || !zoneObj) return false;
  let rawTags = (Array.isArray(p.styleTags) && p.styleTags.length > 0 ? p.styleTags : null) ||
                (Array.isArray(p.style_tags) && p.style_tags.length > 0 ? p.style_tags : null) ||
                p.styleTags || p.style_tags || p.tags || [];
  if (typeof rawTags === "string") {
    try { rawTags = JSON.parse(rawTags); } catch { rawTags = rawTags.split(",").map((s) => s.trim()); }
  }

  const tagsStr = Array.isArray(rawTags) ? rawTags.join(" ") : String(rawTags || "");
  const cleanDesc = sanitizeThaiText(p.description || "")
    .replace(/(?:ไม่รับ|งด|ไม่ไป|ไม่สะดวก|ย้ายมาจาก)[^\n,.]*/gi, "");
  const combined = normalizeThai(
    `${sanitizeThaiText(p.location || "")} ${cleanDesc} ${tagsStr}`
  ).toLowerCase();
  const combinedNoDot = combined.replace(/\./g, "");

  return (zoneObj.match || []).some((m) => {
    const mLower = normalizeThai(m).toLowerCase();
    return combined.includes(mLower) ||
      combined.includes(mLower.replace(/-/g, " ")) ||
      combined.includes(mLower.replace(/-/g, "")) ||
      combinedNoDot.includes(mLower.replace(/\./g, ""));
  });
}

export async function fetchAllActiveProfiles(supabase, selectCols = "*", maxRows = 5000) {
  const PAGE_SIZE = 1000;
  const allRows = [];
  for (let from = 0; from < maxRows; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("profiles")
      .select(selectCols)
      .eq("active", true)
      .order("isfeatured", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (error) return { data: null, error };
    if (!Array.isArray(data) || data.length === 0) break;
    allRows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  return { data: allRows, error: null };
}

export function getCanonicalProfileSlug(p) {
  if (!p) return "";
  const id = p.id;
  const raw = String(p.slug || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9\-\u0E00-\u0E7F]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  const isGarbageOrThai = !raw || /[\u0E00-\u0E7F]/.test(raw) ||
    /^(aekhth|ediyr|aikhejiyw|aetngom|aetngkwa|eoingeoy|emsa|hmiw)/.test(raw);
  return isGarbageOrThai ? `model-${id}` : raw;
}

export function safeOptimizeImg(imagePath, mode = "card") {
  const DEFAULT_FALLBACK_IMG = CONFIG.DEFAULT_OG_IMAGE;
  if (!imagePath || typeof imagePath !== "string" || !imagePath.trim()) return DEFAULT_FALLBACK_IMG;
  let cleanPath = imagePath.replace(/[\r\n\t]+/g, "").trim();
  if (cleanPath.includes("firstmodelhub.webp") || cleanPath.length < 10) return DEFAULT_FALLBACK_IMG;
  if (cleanPath.startsWith("data:")) return cleanPath;

  if (cleanPath.includes("res.cloudinary.com")) {
    cleanPath = cleanPath.replace(/res\.cloudinary\.com\/[^\/]+\//i, "res.cloudinary.com/tqfmkiye/");
  }

  let transform = "f_auto,q_auto:eco,fl_lossy,w_320,h_448,c_fill,g_auto";
  if (mode === "galleryThumb") {
    transform = "f_auto,q_auto:eco,fl_lossy,w_124,h_160,c_fill,g_face";
  } else if (mode === "thumb" || (typeof mode === "number" && mode <= 150)) {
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

export function getProfileImageSigs(p) {
  const sigs = [];
  const addSig = (urlStr) => {
    const s = String(urlStr || "").trim().toLowerCase();
    if (!s || s.length < 10 || s.includes("firstmodelhub.webp")) return;
    const file = s.split("?")[0].split("/").pop().replace(/\.(webp|jpg|jpeg|png|avif)$/i, "");
    if (file && !sigs.includes(file)) sigs.push(file);
  };
  addSig(getProfileMainImage(p));
  let gal = p?.galleryPaths || p?.gallery_paths || p?.gallery || [];
  if (typeof gal === "string") {
    try { gal = JSON.parse(gal); } catch { gal = gal.split(","); }
  }
  if (Array.isArray(gal)) gal.forEach((g) => addSig(typeof g === "object" ? (g?.url || g?.src || g?.imagePath) : g));
  return sigs;
}

export function getNationalPersonKey(p) {
  if (!p) return "";
  const explicitKey = String(p.person_key || "").trim();
  if (explicitKey) return `pk:${explicitKey}`;

  const rawLine = String(p.lineId || p.line_id || p.line || "").trim().toLowerCase();
  const isDefaultAdminLine = !rawLine || /u8bz9hsay8|zrdtq11|vos730x|318afxwt|6lj8m9g|store\.line\.me/i.test(rawLine);
  if (!isDefaultAdminLine && rawLine.length >= 4) return `ln:${rawLine}`;

  const cleanName = normalizeThai(p.name || "").replace(/^(น้อง|สาว|พี่)\s*/gi, "").trim().toLowerCase();
  const ageDigits = p.age && !["-", "0", "ไม่ระบุ"].includes(String(p.age).trim()) ? String(p.age).replace(/\D/g, "") : "";
  if (cleanName && ageDigits) return `na:${cleanName}::${ageDigits}`;

  const sig = p._imgSig || getProfileImageSigs(p)[0] || "";
  if (sig) return `im:${sig}`;

  return cleanName ? `nm:${cleanName}` : `id:${p.id}`;
}

export function deduplicateAcrossProvinces(profilesList = []) {
  const groups = new Map();
  const sigToGroupKey = new Map();

  // จัดกลุ่ม (เช็กทั้ง person_key / ชื่อ+อายุ และรูปร่วมใน gallery เผื่อสลับรูปปก)
  for (const p of profilesList) {
    if (!p) continue;
    const imgSigs = getProfileImageSigs(p);
    let groupKey = "";

    // ถ้ามีรูปตรงกับกลุ่มก่อนหน้า (เช่น น้องสตาร์สลับรูปปกกับรูปในแกลเลอรี) ให้รวมเข้ากลุ่มเดียวกัน
    for (const s of imgSigs) {
      if (sigToGroupKey.has(s)) {
        groupKey = sigToGroupKey.get(s);
        break;
      }
    }
    if (!groupKey) groupKey = getNationalPersonKey(p);

    for (const s of imgSigs) {
      if (!sigToGroupKey.has(s)) sigToGroupKey.set(s, groupKey);
    }

    if (!groups.has(groupKey)) groups.set(groupKey, []);
    groups.get(groupKey).push(p);
  }

  // เลือกการ์ดตัวแทนที่ดีที่สุด 1 ใบต่อ 1 คน + เก็บจังหวัด/โซนทั้งหมดของน้องไว้
  const result = [];
  for (const items of groups.values()) {
    const sorted = [...items].sort((a, b) => {
      const vDiff = (b.verified ? 1 : 0) - (a.verified ? 1 : 0);
      if (vDiff !== 0) return vDiff;
      const fDiff = (b.isfeatured ? 1 : 0) - (a.isfeatured ? 1 : 0);
      if (fDiff !== 0) return fDiff;
      const lDiff = (Number(b.likes_count ?? b.likes ?? 0) || 0) - (Number(a.likes_count ?? a.likes ?? 0) || 0);
      if (lDiff !== 0) return lDiff;
      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });

    const primary = { ...sorted[0] };
    const seenProv = new Set();
    const allProvinces = [];

    for (const item of sorted) {
      const pKey = item.provinceKey || detectAccurateProvince(item);
      if (!pKey || seenProv.has(pKey)) continue;
      seenProv.add(pKey);
      const pName = normalizeThai(item.provinceThai || PROVINCE_NAME_MAP[pKey] || pKey);
      const firstZone = sanitizeThaiText(item.location || "")
        .split(/[,/]|และใกล้เคียง|และ/)[0]
        .replace(/^(โซน|ย่าน)\s*/gi, "")
        .trim();
      allProvinces.push({
        id: item.id,
        slug: getCanonicalProfileSlug(item),
        provinceKey: pKey,
        provinceName: pName,
        zone: firstZone || pName
      });
    }

    primary._allProvinces = allProvinces;
    primary._extraProvinceNames = allProvinces.slice(1).map((x) => x.provinceName);
    result.push(primary);
  }

  return result;
}

export default async (req, context) => context.next();
