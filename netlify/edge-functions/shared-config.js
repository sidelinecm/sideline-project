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
  DEFAULT_LINE_URL: "https://line.me/ti/p/u8Bz9HsaY8",
  DEFAULT_TELEPHONE: "+66926997044",
  SOCIAL_LINKS: [
    "https://line.me/ti/p/u8Bz9HsaY8",
    "https://x.com/Timedamdam",
    "https://bsky.app/profile/sidelinechiangmai.bsky.social",
    "https://linktr.ee/kissmodel"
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
  SOCIAL_LINKS: CONFIG.SOCIAL_LINKS
};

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

export function detectAccurateProvince(p) {
  if (!p) return "chiangmai";
  const rawKey = (p.provinceKey || p.province_key || p.province_slug || p.province || "").toString().toLowerCase().trim();
  const INVALID_KEYS = ["", "no_province", "other", "undefined", "null", "none"];
  if (rawKey && !INVALID_KEYS.includes(rawKey)) {
    return normalizeProvKey(rawKey);
  }
  const fullText = [p.location || "", p.description || "", p.name || ""].join(" ").toLowerCase();
  for (const rule of PROVINCE_DETECTION_RULES) {
    if (rule.keywords.some((kw) => fullText.includes(kw))) return rule.key;
  }
  return "chiangmai";
}

export const MASTER_ZONES = {
  chiangmai: [
    { slug: "nimman", thai: "นิมมาน", match: ["นิมมาน", "nimman", "นิมมานเหมินท์", "ศิริมังคลาจารย์"], legacySlugs: ["nimmanhaemin"] },
    { slug: "jedyod", thai: "เจ็ดยอด", match: ["เจ็ดยอด", "โพธาราม"], legacySlugs: ["jed-yod"] },
    { slug: "santitham", thai: "สันติธรรม", match: ["สันติธรรม"] },
    { slug: "changphueak", thai: "ช้างเผือก", match: ["ช้างเผือก", "โชตนา"], legacySlugs: ["changphuak"] },
    { slug: "cmu", thai: "หลัง มช.", match: ["หลัง มช", "หลังมอ", "หลัง มช.", "หลังมช", "สุเทพ", "วัดอุโมงค์"], legacySlugs: ["langmor", "lang-mor"] },
    { slug: "front-cmu", thai: "หน้า มช.", match: ["หน้า มช", "หน้ามอ", "หน้า มช.", "หน้ามช", "กาดมาลิน", "มาลินพลาซ่า"], legacySlugs: ["namor", "na-mor"] },
    { slug: "kumueang", thai: "คูเมือง", match: ["คูเมือง", "ในเมืองเชียงใหม่", "ตัวเมืองเชียงใหม่", "ในตัวเมืองเชียงใหม่", "ในเมือง", "ตัวเมือง", "ในตัวเมือง"], legacySlugs: ["ku-mueang"] },
    { slug: "maejo", thai: "แม่โจ้", match: ["แม่โจ้"], legacySlugs: ["mae-jo"] },
    { slug: "payap", thai: "พายัพ", match: ["พายัพ"] },
    { slug: "centralfest", thai: "เซ็นทรัลเฟส", match: ["เซ็นทรัลเฟส", "เซ็นทรัลเฟสติวัล", "ศาลเด็ก"], legacySlugs: ["centralfestival"] },
    { slug: "airport-cnx", thai: "สนามบินเชียงใหม่", match: ["สนามบิน", "แอร์พอร์ต", "มหิดล"], legacySlugs: ["cnx-airport"] },
    { slug: "maerim", thai: "แม่ริม", match: ["แม่ริม"], legacySlugs: ["mae-rim"] },
    { slug: "hangdong", thai: "หางดง", match: ["หางดง", "กาดฝรั่ง"], legacySlugs: ["hang-dong"] },
    { slug: "sankamphaeng", thai: "สันกำแพง", match: ["สันกำแพง"] },
    { slug: "saraphi", thai: "สารภี", match: ["สารภี"] },
    { slug: "doisaket", thai: "ดอยสะเก็ด", match: ["ดอยสะเก็ด"] },

    // โซนที่ยุบออกจาก Sitemap แล้ว -> สั่ง 301 กลับหน้าจังหวัดเชียงใหม่
    { slug: "thapae", thai: "ท่าแพ", match: ["ท่าแพ", "ช้างคลาน", "ไนท์บาซาร์"], legacySlugs: ["thaphae", "tha-phae"], deprecated: true },
    { slug: "huaykaew", thai: "ห้วยแก้ว", match: ["ห้วยแก้ว", "เมญ่า", "แยกรินคำ"], legacySlugs: ["huay-kaew"], deprecated: true },
    { slug: "ruamchok", thai: "รวมโชค", match: ["รวมโชค", "มีโชค"], legacySlugs: ["ruam-chok"], deprecated: true },
    { slug: "sansai", thai: "สันทราย", match: ["สันทราย"], legacySlugs: ["san-sai"], deprecated: true }
  ],

  "khon-kaen": [
    { slug: "kangsadan", thai: "กังสดาล", match: ["กังสดาล", "บึงหนองแวง"] },
    { slug: "kku", thai: "หลัง มข.", match: ["หลัง มข", "หลัง มข.", "หลังมอ", "หลังมข", "มข. (หลังมอ)"], legacySlugs: ["langmor-kku", "lang-mor-kku"] },
    { slug: "kku-front", thai: "หน้า มข.", match: ["หน้า มข", "หน้า มข.", "หน้ามอ", "หน้ามข"], legacySlugs: ["namor-kku"] },
    { slug: "nonmuang", thai: "โนนม่วง", match: ["โนนม่วง"], legacySlugs: ["non-muang"] },
    { slug: "central-khonkaen", thai: "เซ็นทรัลขอนแก่น", match: ["เซ็นทรัลขอนแก่น", "เซ็นทรัล"] },
    { slug: "buengkaennakhon", thai: "บึงแก่นนคร", match: ["บึงแก่นนคร"] },
    { slug: "mueang-khonkaen", thai: "ในตัวเมืองขอนแก่น", match: ["ในตัวเมือง", "ในเมือง", "ตัวเมือง", "ตัวเมืองขอนแก่น", "ในเมืองขอนแก่น", "ในตัวเมืองขอนแก่น"] },
    { slug: "m-phak", thai: "ม.ภาค", match: ["ม.ภาค", "บ้านกอก"], legacySlugs: ["m-phak-area"] },
    { slug: "mittraphap", thai: "ถนนมิตรภาพ", match: ["ถนนมิตรภาพ", "มิตรภาพ"] },
    { slug: "sila", thai: "ศิลา", match: ["ศิลา"] }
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
    { slug: "kamala", thai: "กมลา", match: ["กมลา"] },
    { slug: "phuket-airport", thai: "สนามบินภูเก็ต", match: ["สนามบินภูเก็ต", "สนามบิน"] }
  ],

  chiangrai: [
    { slug: "baandu", thai: "บ้านดู่", match: ["บ้านดู่"], legacySlugs: ["ban-du"] },
    { slug: "mfu", thai: "หน้า มฟล.", match: ["หน้า มฟล", "หน้า มฟล.", "หน้ามฟล", "มฟล", "มฟล.", "แม่ฟ้าหลวง", "ม.แม่ฟ้าหลวง", "มฟล. (แม่ฟ้าหลวง)"], legacySlugs: ["mae-fah-luang", "na-mfu"] },
    { slug: "mueang-chiangrai", thai: "ตัวเมืองเชียงราย", match: ["ตัวเมือง", "ในเมือง", "ในตัวเมือง", "ตัวเมืองเชียงราย", "ในเมืองเชียงราย", "ในตัวเมืองเชียงราย"] },
    { slug: "rim-kok", thai: "ริมกก", match: ["ริมกก"] },
    { slug: "maesai", thai: "แม่สาย", match: ["แม่สาย"], legacySlugs: ["mae-sai"] },
    { slug: "den-ha", thai: "เด่นห้า", match: ["เด่นห้า"] },
    { slug: "rop-wiang", thai: "รอบเวียง", match: ["รอบเวียง"] },
    { slug: "chiangrai-airport", thai: "สนามบินเชียงราย", match: ["สนามบินเชียงราย", "สนามบิน"] },

    // โซนเก่าที่ยุบรวมเข้าตัวเมืองเชียงราย
    { slug: "clock-tower", thai: "หอนาฬิกา", match: ["หอนาฬิกา", "ไนท์บาซาร์"], legacySlugs: ["hor-nalika", "night-bazaar"], deprecated: true, redirectTo: "mueang-chiangrai" }
  ],

  udonthani: [
    { slug: "udtown", thai: "UD Town", match: ["ud town", "ยูดีทาวน์", "ยูดี", "udtown", "ud-town"], legacySlugs: ["ud-town"] },
    { slug: "nongprajak", thai: "หนองประจักษ์", match: ["หนองประจักษ์"], legacySlugs: ["nong-prajak"] },
    { slug: "central-udon", thai: "เซ็นทรัลอุดร", match: ["เซ็นทรัลอุดร", "เซ็นทรัล"] },
    { slug: "mueang-udon", thai: "ตัวเมืองอุดร", match: ["ตัวเมือง", "ในเมือง", "ในตัวเมือง", "ตัวเมืองอุดร", "ตัวเมืองอุดรธานี", "ในเมืองอุดร", "ในเมืองอุดรธานี", "ในตัวเมืองอุดร", "ในตัวเมืองอุดรธานี"] },
    { slug: "ban-chan", thai: "บ้านจั่น", match: ["บ้านจาน", "บ้านจั่น"] },
    { slug: "pho-si", thai: "โพศรี", match: ["โพศรี"] },
    { slug: "thung-si-mueang", thai: "ทุ่งศรีเมือง", match: ["ทุ่งศรีเมือง"] },
    { slug: "nong-sim", thai: "หนองสิม", match: ["หนองสิม"] },
    { slug: "rangsina", thai: "ตลาดรังษิณา", match: ["รังษิณา", "ตลาดรังษิณา"] },
    { slug: "high-tech", thai: "สี่แยกไฮเทค", match: ["ไฮเทค", "สี่แยกไฮเทค"] }
  ],

  lampang: [
    { slug: "mueang-lampang", thai: "ตัวเมืองลำปาง", match: ["ตัวเมือง", "ในเมือง", "ในตัวเมือง", "ตัวเมืองลำปาง", "ในเมืองลำปาง", "ในตัวเมืองลำปาง"], legacySlugs: ["in-mueang", "mueang"] },
    { slug: "sob-tui", thai: "สบตุ๋ย", match: ["สบตุ๋ย"], legacySlugs: ["sobtui"] },
    { slug: "atsavin", thai: "อัศวิน", match: ["อัศวิน"] },
    { slug: "ko-kha", thai: "เกาะคา", match: ["เกาะคา"] },
    { slug: "rop-wiang-lampang", thai: "รอบเวียง", match: ["รอบเวียง"] },
    { slug: "central-lampang", thai: "เซ็นทรัลลำปาง", match: ["เซ็นทรัลลำปาง", "เซ็นทรัล"] },
    { slug: "kad-kong-ta", thai: "กาดกองต้า", match: ["กาดกองต้า"] },

    // โซนเก่าที่ยุบรวมเข้าตัวเมืองลำปาง
    { slug: "suan-dok", thai: "สวนดอก", match: ["สวนดอก"], deprecated: true, redirectTo: "mueang-lampang" },
    { slug: "lpru", thai: "ม.ราชภัฏลำปาง", match: ["ราชภัฏลำปาง", "ม.ราชภัฏ", "ม.ราชภัฏลำปาง"], legacySlugs: ["rajabhat-lampang"], deprecated: true, redirectTo: "mueang-lampang" }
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

export function sanitizeThaiText(text) {
  if (!text || typeof text !== "string") return "";
  return text
    .replace(/ฟิลแฟน|ฟีลแฟน|ฟิวเเฟน|ฟิวแฟว/g, "ฟิวแฟน")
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
    .replace(/ตรงปก\s*💯?\s*%/g, "ตรงปก 100%")
    .replace(/ฟรีถุงยาง!?/gi, "")
    .replace(/ฟรีแตกบนตัว!?/gi, "")
    .replace(/จู๋\s*ทำ\s*(\+\s*\d+)?(\.-)?/gi, "")
    .replace(/(69|➏➒|อมสด|ดูดสด|เอาร่องนม|จูบแลกลิ้น|แตกใน)/gi, "")
    .replace(/(พร้อม|มี)?อาบน้ำด้วยกัน/gi, "")
    .replace(/(มีอารมร่วม|มีอารมณ์?ร่วม)/gi, "ดูแลเป็นกันเอง")
    .replace(/[\d๑-๙]+\s*น้ำ(?!หนัก|มัน|หอม|ตก|ใส|ดื่ม|แข็ง|ตาล|พริก)(\s*\/?\s*[\d๑-๙]+\s*ชม\.?)?/gi, "1 ชม.")
    .replace(/\/\s*1\s*ชม\.?/gi, " (1 ชม.)")
    .replace(/(บริการดูแลสไตล์ฟิวแฟน\s*)+/gi, "")
    .replace(/(ฟิวแฟน\s*){2,}/gi, "ฟิวแฟน ")
    .replace(/([!*~_·\-\/])\s*\1+/g, "")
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
  return String(str)
    .replace(/<\/(p|div|h\d)>|<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>?/gm, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractCleanNumber(rate) {
  if (!rate) return 1500;
  const str = String(rate).trim().toLowerCase();
  if (str.includes("ฟรี") || str === "free") return 0;
  if (str.includes("ตกลง") || str.includes("สอบถาม")) return 1500;
  if (str.includes("k")) {
    const floatVal = parseFloat(str.replace(/[^0-9.]/g, ""));
    return isNaN(floatVal) ? 1500 : Math.round(floatVal * 1000);
  }
  const pricePart = str.split(/[\/\(\s]/)[0];
  const cleanDigits = pricePart.replace(/\D/g, "");
  const num = parseInt(cleanDigits, 10);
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
  const trimmed = rawInput.trim();
  if (!trimmed || ["-", "null", "undefined", "ไม่ระบุ"].includes(trimmed.toLowerCase())) {
    return safeFallback;
  }
  if (/ZRDtq11|vos730x|318afxwt|6Lj8m9G|store\.line\.me/i.test(trimmed)) {
    return safeFallback;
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
  if (!img || String(img).includes("firstmodelhub.webp")) {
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
        return val.trim().length >= 15 && !val.includes("firstmodelhub.webp");
      });
      if (validGal) {
        img = typeof validGal === "object" ? (validGal.url || validGal.src || validGal.imagePath || "") : validGal;
      }
    }
  }
  if (!img || typeof img !== "string") return null;
  const trimmed = img.trim();
  if (trimmed.length < 15 || trimmed.includes("firstmodelhub.webp")) return null;
  return trimmed;
}

export function matchProfileToZone(p, zoneObj) {
  if (!p || !zoneObj) return false;
  let rawTags = p.style_tags || p.styleTags || p.tags || [];
  if (typeof rawTags === "string") {
    try { rawTags = JSON.parse(rawTags); } catch { rawTags = rawTags.split(",").map((s) => s.trim()); }
  }
  const tagsStr = Array.isArray(rawTags) ? rawTags.join(" ") : String(rawTags || "");
  const combined = `${sanitizeThaiText(p.location || "")} ${sanitizeThaiText(p.description || "")} ${tagsStr}`.toLowerCase();
  const combinedNoDot = combined.replace(/\./g, "");

  return (zoneObj.match || []).some((m) => {
    const mLower = m.toLowerCase();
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
  const raw = String(p.slug || "").trim().toLowerCase().replace(/\s+/g, "-");
  const isGarbageOrThai = !raw || /[\u0E00-\u0E7F]/.test(raw) ||
    /^(aekhth|ediyr|aikhejiyw|aetngom|aetngkwa|eoingeoy|emsa|hmiw)/.test(raw);
  return isGarbageOrThai ? `model-${id}` : raw;
}

export function safeOptimizeImg(imagePath, mode = "card") {
  const DEFAULT_FALLBACK_IMG = CONFIG.DEFAULT_OG_IMAGE;
  if (!imagePath || typeof imagePath !== "string" || !imagePath.trim()) return DEFAULT_FALLBACK_IMG;
  let cleanPath = imagePath.trim();
  if (cleanPath.includes("firstmodelhub.webp") || cleanPath.length < 10) return DEFAULT_FALLBACK_IMG;
  if (cleanPath.startsWith("data:")) return cleanPath;

  if (cleanPath.includes("res.cloudinary.com")) {
    cleanPath = cleanPath.replace(/res\.cloudinary\.com\/[^\/]+\//i, "res.cloudinary.com/dduxw7k4/");
  }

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
          /^(?:f_auto|q_auto(?::\w+)?|w_\d+|h_\d+|c_(?:fill|fit|thumb|scale|crop|limit|pad|lfill)|g_(?:auto|face|faces|center)|fl_lossy|dpr_[\d.]+|ar_[\d.:]+|e_[^/]+)$/i.test(seg);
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