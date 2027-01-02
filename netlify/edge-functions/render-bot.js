import { createClient } from "https://esm.sh/@supabase/supabase-js@2.42.0";
import {
  CONFIG,
  getEnv,
  isLocalOrPreviewHost,
  enforceCanonicalDomain,
  buildHtmlHeaders,
  buildApiHeaders,
  PROVINCE_NAME_MAP,
  normalizeProvKey,
  detectAccurateProvince,
  MASTER_ZONES,
  resolveZone,
  LEGACY_PROFILE_REDIRECTS,
  BLOCKED_LINE_REGEX,
  detectReviewAbuse,
  normalizeThai,
  sanitizeThaiText,
  escapeHTML,
  stripHTML,
  extractCleanNumber,
  formatLineUrl,
  getProfileMainImage,
  fetchAllActiveProfiles,
  getCanonicalProfileSlug,
  safeOptimizeImg,
  isProfilePaused
} from "./shared-config.js";

const SITE_DOMAIN = CONFIG.PRIMARY_DOMAIN;
const ASSET_VERSION = CONFIG.ASSET_VERSION || "v_luxe_2027_pro9";
const DEFAULT_FALLBACK_IMAGE = CONFIG.DEFAULT_OG_IMAGE;
const DEFAULT_LINE_URL = CONFIG.DEFAULT_LINE_URL || "https://line.me/ti/p/u8Bz9HsaY8";

const PROFILE_PAGE_CACHE = new Map();
const MAX_CACHE_ENTRIES = 150;
let GLOBAL_PROFILE_VERSION = ASSET_VERSION;
const RAM_CACHE_TTL_MS = 60 * 1000;
const RELATED_POOL_TTL_MS = 15 * 60 * 1000;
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
  let d = dateInput && !isNaN(new Date(dateInput).getTime()) ? new Date(dateInput) : new Date();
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

function extractProfileTraits(p, rawLoc, primaryZone, provinceName, stats, cleanHeightNum, rateNumber, reviewsList = []) {
  const rawDesc = sanitizeThaiText(`${p.description || ""} ${p.slogan || ""} ${p.quote || ""} ${rawLoc || ""}`).toLowerCase();
  const rawTagsList = Array.isArray(p.styleTags)
    ? p.styleTags
    : Array.isArray(p.style_tags)
      ? p.style_tags
      : typeof p.style_tags === "string"
        ? p.style_tags.split(",")
        : [];
  const cleanTags = rawTagsList.map((t) => sanitizeThaiText(String(t).replace(/^#+/, ""))).filter(Boolean);
  const tagText = cleanTags.join(" ").toLowerCase();
  const combined = `${rawDesc} ${tagText}`;

  const dbRoomType = String(p.room_type || p.roomType || "").toLowerCase().trim();
  const hasNoRoom = /ไม่มีห้อง|ไม่รับที่ห้อง|ไม่สะดวกเปิดห้อง|ไม่รับห้อง/.test(combined);
  const hasIncallCue = !hasNoRoom && /(?:มีห้องส่วนตัว|มีห้องพัก|มีห้อง|ห้องส่วนตัว|พิกัดห้อง|คอนโดส่วนตัว|ที่ห้อง|พร้อมห้อง|รวมห้อง)/.test(combined);
  const hasOutcallCue = /เดินทางได้|ไปหาได้|นอกสถานที่|โรงแรมเท่านั้น|รับนอก/.test(combined);

  let roomMode = "ask";
  let roomLabel = "สอบถามสถานที่นัดพบโดยตรง";
  if (dbRoomType === "both" || (hasIncallCue && hasOutcallCue)) {
    roomMode = "both";
    roomLabel = "มีห้องส่วนตัว / เดินทางได้";
  } else if (dbRoomType === "incall" || hasIncallCue) {
    roomMode = "incall";
    roomLabel = "มีห้องพักส่วนตัว";
  } else if (dbRoomType === "outcall" || hasOutcallCue || hasNoRoom) {
    roomMode = "outcall";
    roomLabel = "เดินทางไปหาตามโรงแรม";
  }

  const dbHours = sanitizeThaiText(p.work_hours || p.workHours || p.available_time || "");
  const timeMatch = rawDesc.match(/((?:[01]?\d|2[0-4])[:.][0-5]\d\s*[-–ถึง]\s*(?:[01]?\d|2[0-4])[:.][0-5]\d(?:\s*น\.)?)/);
  const noOvernight = /ไม่ค้างคืน|ไม่รับค้างคืน|งดค้างคืน/.test(combined);
  const hasOvernight = !noOvernight && /ค้างคืน|รับค้าง/.test(combined);

  let hasExplicitHours = false;
  let workHoursText = dbHours || (timeMatch ? timeMatch[1] : "");
  if (workHoursText) {
    hasExplicitHours = true;
  } else if (/24\s*ชั่วโมง|ตลอดเวลา/.test(combined)) {
    workHoursText = "นัดหมายได้ 24 ชม. (เช็กคิวก่อน)";
    hasExplicitHours = true;
  } else if (hasOvernight || /รับดึก|หลังเที่ยงคืน/.test(combined)) {
    workHoursText = "ช่วงบ่าย – ดึก (สอบถามรอบดึกได้)";
    hasExplicitHours = true;
  } else {
    workHoursText = "สอบถามตารางคิวว่างโดยตรง";
  }

  const bustMatch = String(stats || "").match(/^(\d{2,3})([A-Za-z]?)/);
  const bustNum = bustMatch ? parseInt(bustMatch[1], 10) : 0;
  const cupChar = bustMatch && bustMatch[2] ? bustMatch[2].toUpperCase() : "";

  const noDrink = /ไม่ดื่ม|ไม่ทานเหล้า|ไม่กินเหล้า|ไม่รับงานดื่ม|งดดื่ม/.test(combined);
  const hasEntertain = !noDrink && (/สายเอ็น|เอ็นเตอร์เทน|ปาร์ตี้|ชงเหล้า|รับดื่ม|ดื่มได้/.test(combined) || tagText.includes("เอ็น"));
  const noMassage = /ไม่นวด|ไม่รับนวด|ไม่ได้นวด/.test(combined);
  const hasMassage = !noMassage && /นวดผ่อนคลาย|นวดน้ำมัน|นวดอโรม่า|รับนวด|นวดได้/.test(combined);
  const skinToneText = sanitizeThaiText(p.skinTone || p.skin_tone || "");
  const hasFairSkin = /ผิวขาว|ขาวเนียน|ขาวใส|ออร่า/.test(`${combined} ${skinToneText.toLowerCase()}`);
  const hasNoRush = /ไม่เร่ง|เต็มเวลา/.test(combined);

  const pId = Number(p.id) || 1;
  let primaryVibe = "ฟิวแฟน";
  let headlineStyle = ["รับงานฟิวแฟน", "เพื่อนเที่ยวฟิวแฟน", "ฟิวแฟน ดูแลใกล้ชิด"][pId % 3];
  let titleTag = ["รับงานฟิวแฟน", "เพื่อนเที่ยวฟิวแฟน", "ฟิวแฟนตรงปก"][pId % 3];

  if (hasEntertain && !/ฟิวแฟน|ฟีลแฟน/.test(tagText)) {
    primaryVibe = "เอ็นเตอร์เทน";
    headlineStyle = ["เพื่อนเที่ยวสายเอ็นเตอร์เทน", "สายเอ็น คุยสนุก"][pId % 2];
    titleTag = "สายเอ็นเตอร์เทน";
  } else if (hasMassage) {
    primaryVibe = "ฟิวแฟน & ผ่อนคลาย";
    headlineStyle = "ฟิวแฟน ดูแลผ่อนคลาย";
    titleTag = "ฟิวแฟนผ่อนคลาย";
  } else if ((cleanHeightNum > 0 && cleanHeightNum <= 158) || /ตัวเล็ก|ไซส์มินิ/.test(combined)) {
    primaryVibe = "ตัวเล็กน่ารัก ฟิวแฟน";
    headlineStyle = ["สาวตัวเล็ก รับงานฟิวแฟน", "ไซส์มินิ ฟิวแฟนขี้อ้อน"][pId % 2];
    titleTag = "ตัวเล็กฟิวแฟน";
  } else if (hasOvernight || rateNumber >= 3000) {
    primaryVibe = "ฟิวแฟนระดับพรีเมียม";
    headlineStyle = ["เพื่อนเที่ยวฟิวแฟน VIP", "ดูแลส่วนตัวระดับ VIP"][pId % 2];
    titleTag = "ฟิวแฟน VIP";
  } else if (hasFairSkin && (bustNum >= 35 || /หุ่นดี|เอาใจ/.test(combined))) {
    primaryVibe = "ผิวขาวหุ่นดี ฟิวแฟน";
    headlineStyle = ["สาวผิวขาว ฟิวแฟนเอาใจเก่ง", "ฟิวแฟน ผิวขาวหุ่นดี"][pId % 2];
    titleTag = ["ฟิวแฟนผิวขาว", "ผิวขาวหุ่นดี"][pId % 2];
  } else if (hasNoRush && !hasFairSkin) {
    primaryVibe = "ฟิวแฟนไม่เร่งงาน";
    headlineStyle = ["ฟิวแฟน เต็มเวลาไม่เร่งงาน", "ฟิวแฟนเป็นกันเอง ไม่เร่งรีบ"][pId % 2];
    titleTag = ["ฟิวแฟนไม่เร่งงาน", "ฟิวแฟนเต็มเวลา"][pId % 2];
  } else if (bustNum >= 36 || ["D", "E", "F"].includes(cupChar) || /อกใหญ่|อวบ|เซ็กซี่/.test(combined)) {
    primaryVibe = "หุ่นสวยเซ็กซี่ ฟิวแฟน";
    headlineStyle = ["ฟิวแฟน หุ่นดีเอาใจเก่ง", "หุ่นสวยเซ็กซี่ รับงานฟิวแฟน", "ฟิวแฟนสัดส่วนเป๊ะ ตรงปก"][pId % 3];
    titleTag = ["ฟิวแฟนหุ่นสวย", "หุ่นสวยฟิวแฟน", "สัดส่วนเป๊ะฟิวแฟน"][pId % 3];
  }

  const highlights = [];
  if (skinToneText && !/ผิวขาว/.test(skinToneText)) highlights.push(skinToneText);
  else if (hasFairSkin) highlights.push("ผิวขาวเนียน");
  if ((cleanHeightNum > 0 && cleanHeightNum <= 158) || /ตัวเล็ก|ไซส์มินิ/.test(combined)) highlights.push("ไซส์มินิตัวเล็ก");
  else if (cleanHeightNum >= 167) highlights.push("หุ่นสูงโปร่ง");
  if (bustNum >= 36 || ["D", "E", "F"].includes(cupChar)) highlights.push("หุ่นมีส่วนเว้าส่วนโค้ง");
  if (!/ไม่ตรงปก/.test(combined) && /ตรงปก/.test(combined)) highlights.push("ตรงปก 100%");
  if (hasNoRush) highlights.push("ให้เวลาเต็มที่ ไม่เร่งงาน");
  if (hasOvernight) highlights.push("รับค้างคืน");

  const reviewTagCounts = new Map();
  for (const r of reviewsList) {
    if (Array.isArray(r.tags)) {
      for (const rt of r.tags) {
        const cleanRt = sanitizeThaiText(String(rt || "").replace(/[\uFE0F\u200D#]/g, "")).trim();
        if (cleanRt) reviewTagCounts.set(cleanRt, (reviewTagCounts.get(cleanRt) || 0) + 1);
      }
    }
  }
  const topReviewTags = [...reviewTagCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([t]) => t);

  const allZones = String(rawLoc || "")
    .split(/[,/]+|และใกล้เคียง|ใกล้เคียง/)
    .map((z) => z.replace(/^(โซน|ย่าน)\s*/gi, "").replace(/(?<!มช|มข|มฟล|มน|ม\.อ)\.+$/, "").trim())
    .filter((z) => z && z !== provinceName && !/^(ใกล้เคียง|ละแวกใกล้เคียง|และ|อื่นๆ|ทุกโซน)$/.test(z));

  return {
    cleanTags,
    roomMode,
    roomLabel,
    workHoursText,
    hasExplicitHours,
    hasEntertain,
    hasMassage,
    hasOvernight,
    primaryVibe,
    headlineStyle,
    titleTag,
    highlights: [...new Set(highlights)].slice(0, 4),
    topReviewTags,
    allZones: allZones.length ? [...new Set(allZones)] : [primaryZone]
  };
}

function generateDynamicPersonaDesc(p, displayName, provinceName, zone, extra = {}) {
  displayName = normalizeThai(displayName);
  provinceName = normalizeThai(provinceName);
  zone = normalizeThai(zone);
  const traits = extra.traits || {};
  const pId = Number(p.id) || 1;
  const customBio = sanitizeThaiText(p.custom_bio || "");

  const rawPersonalDesc = sanitizeThaiText(p.description || "")
    .replace(/เรทราคา|รายละเอียดค่ะ|\d{3,5}\s*\/\s*1/gi, "")
    .replace(/[͡➴˚˳*•ㅅ•づ♡]+/g, "")
    .trim();

  const cleanQuote = sanitizeThaiText(p.quote || "").trim();
  const speechText =
    rawPersonalDesc.length >= 8
      ? (cleanQuote && !rawPersonalDesc.includes(cleanQuote) ? `${cleanQuote} — ${rawPersonalDesc}` : rawPersonalDesc)
      : (cleanQuote.length >= 6 ? cleanQuote : `สวัสดีค่ะ ${displayName} ประจำโซน${zone} (${provinceName}) ทักมาสอบถามคิวว่างและรายละเอียดได้โดยตรงค่ะ`);

  const cleanTags = traits.cleanTags || [];
  const rawTags = cleanTags.join(" ").toLowerCase();
  const descLower = rawPersonalDesc.toLowerCase();

  let styleText = "";
  if (traits.hasEntertain) {
    const enStyles = [
      "สายเอ็นเตอร์เทน คุยสนุก ชงเก่ง สร้างบรรยากาศเป็นกันเอง เหมาะทั้งนัดทานข้าวและปาร์ตี้ส่วนตัว",
      "บุคลิกร่าเริง เข้ากับคนง่าย ชวนคุยสนุก ดูแลดีตลอดเวลาที่นัดพบ ไม่ปล่อยให้อึดอัด"
    ];
    styleText = enStyles[pId % enStyles.length];
  } else if (traits.hasMassage) {
    styleText = "เน้นดูแลผ่อนคลาย นวดสบายๆ พร้อมเทคแคร์แบบเป็นกันเอง เหมาะกับวันที่อยากพักผ่อนเต็มที่";
  } else if (descLower.includes("ตัวเล็ก") || (extra.cleanHeightNum > 0 && extra.cleanHeightNum <= 158)) {
    styleText = "สาวไซส์มินิ ตัวเล็กน่ารัก ขี้อ้อนเป็นกันเอง ดูแลใกล้ชิดสไตล์ฟิวแฟน ไม่อึดอัดและไม่เร่งเวลา";
  } else if (rawTags.includes("ฟิวแฟน") || rawTags.includes("ฟีลแฟน") || rawTags.includes("gfe") || /ฟิวแฟน|ฟีลแฟน/.test(descLower)) {
    const gfeStyles = [
      "เน้นฟิวแฟน (GFE) อ่อนโยน เทคแคร์เก่ง ให้ฟีลเหมือนคนรู้ใจ เหมาะสำหรับนัดทานข้าว คาเฟ่ หรือพักผ่อนส่วนตัว",
      "ดูแลเอาใจใส่แบบคนสนิท พูดจาน่ารัก สุภาพ ตรงเวลา และเน้นความเป็นส่วนตัวของผู้นัดพบเป็นหลัก",
      "สายฟิวแฟนตัวจริง กอดอ้อนเป็นกันเอง ไม่เร่งงาน พูดคุยสบายๆ ได้ทั้งช่วงกลางวันและพักผ่อนช่วงค่ำ"
    ];
    styleText = gfeStyles[pId % gfeStyles.length];
  } else {
    styleText = "ดูแลเอาใจใส่แบบเป็นกันเอง สุภาพ ตรงต่อเวลา ให้ความสำคัญกับความสะอาดและความเป็นส่วนตัว";
  }

  if (traits.topReviewTags && traits.topReviewTags.length > 0) {
    styleText += ` • จุดเด่นที่ผู้ใช้จริงโหวตให้: ${traits.topReviewTags.join(", ")}`;
  }

  const zonesJoined = (traits.allZones && traits.allZones.length ? traits.allZones : [zone]).join(" / ");
  let locationText = "";
  if (traits.roomMode === "incall") {
    locationText = `รับนัดพบที่ห้องพักส่วนตัวในพื้นที่${zonesJoined} จ.${provinceName} สะอาด ปลอดภัย ไม่ต้องเปิดโรงแรมเพิ่ม`;
  } else if (traits.roomMode === "outcall") {
    locationText = `เดินทางไปพบตามโรงแรมหรือที่พักส่วนตัวในย่าน${zonesJoined} (${provinceName}) กรุณาแจ้งพิกัดล่วงหน้าเพื่อประเมินเวลาเดินทาง`;
  } else if (traits.roomMode === "both") {
    locationText = `มีห้องส่วนตัวในโซน${zonesJoined} และสามารถเดินทางไปหาตามโรงแรมใกล้เคียงใน จ.${provinceName} ได้ค่ะ`;
  } else {
    const locVariants = [
      `ประจำพื้นที่${zonesJoined} จ.${provinceName} สอบถามรูปแบบสถานที่ (ห้องส่วนตัวหรือนัดเจอโรงแรม) ได้โดยตรงทางแชต`,
      `ให้บริการในย่าน${zonesJoined} (${provinceName}) และละแวกใกล้เคียง แนะนำแจ้งโซนที่พักเพื่อให้เช็กคิวและเวลาเดินทางได้แม่นยำ`
    ];
    locationText = locVariants[pId % locVariants.length];
  }

  const mergedDisplayTags = [...cleanTags];
  for (const h of traits.highlights || []) {
    const isDupNoRush = h.includes("ไม่เร่ง") && mergedDisplayTags.some((ct) => ct.includes("ไม่เร่ง"));
    if (!isDupNoRush && !mergedDisplayTags.some((ct) => ct.includes(h) || h.includes(ct))) {
      mergedDisplayTags.push(h);
    }
  }
  const tagsPillsHtml =
    mergedDisplayTags.length > 0
      ? `<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px;">
        ${mergedDisplayTags
          .slice(0, 6)
          .map(
            (t) =>
              `<span style="background: rgba(124, 58, 237, 0.08); color: #6D28D9; border: 1px solid rgba(124, 58, 237, 0.16); padding: 2px 10px; border-radius: 100px; font-size: 11px; font-weight: 700;">#${escapeHTML(t)}</span>`
          )
          .join("")}
      </div>`
      : "";

  const cleanZoneShort = normalizeThai(extra.primaryZone || zone || "").split(/[,/]/)[0].trim();
  const zoneTextPhrase =
    cleanZoneShort && cleanZoneShort !== provinceName
      ? /^(?:ในตัวเมือง|ตัวเมือง|ในเมือง|หลัง|หน้า|รอบ|เกาะ|ย่าน|โซน)/.test(cleanZoneShort)
        ? cleanZoneShort
        : `โซน${cleanZoneShort}`
      : `ใน${provinceName}`;
  const statsPart = extra.stats ? ` สัดส่วน ${escapeHTML(extra.stats)}` : "";
  const ratePart = extra.rateNumber > 0 ? ` เรท ${Number(extra.rateNumber).toLocaleString()}.-` : "";
  const reviewNote = extra.reviewCount > 0 ? ` • คะแนนรีวิวจริง ${escapeHTML(String(extra.reviewAvg))}/5.0 (${extra.reviewCount} รีวิว)` : "";
  const highlightNote = traits.highlights && traits.highlights.length > 0 ? ` เด่นเรื่อง${escapeHTML(traits.highlights.slice(0, 2).join(" และ"))}` : "";

  const summaryVariants = [
    `${escapeHTML(displayName)} สแตนด์บาย${escapeHTML(zoneTextPhrase)} จ.${escapeHTML(provinceName)}${statsPart}${ratePart}${highlightNote}${reviewNote} — เช็กคิวว่างและนัดหมายได้โดยตรง`,
    `แนะนำ ${escapeHTML(displayName)} (${escapeHTML(traits.primaryVibe || "ฟิวแฟน")}) พื้นที่${escapeHTML(zoneTextPhrase)} จ.${escapeHTML(provinceName)}${statsPart}${ratePart}${reviewNote}`,
    `ข้อมูลส่วนตัวของ ${escapeHTML(displayName)} ประจำ${escapeHTML(zoneTextPhrase)} ${escapeHTML(provinceName)}${statsPart ? ` รูปร่าง${statsPart}` : ""}${ratePart}${highlightNote} นัดพบจ่ายหน้างานไม่มัดจำ`,
    `${escapeHTML(displayName)} เพื่อนเที่ยว${escapeHTML(zoneTextPhrase)} (${escapeHTML(provinceName)})${statsPart}${ratePart} สถานะ: ${escapeHTML(extra.realStatusText || "สอบถามคิว")}${reviewNote}`
  ];
  const summaryParagraph = customBio ? escapeHTML(customBio) : summaryVariants[pId % summaryVariants.length];

  return `
    <div style="background: #FFFFFF; border: 1.5px solid rgba(124, 58, 237, 0.15); border-radius: 16px; padding: 14px 16px; margin-bottom: 8px; box-shadow: 0 2px 8px rgba(124, 58, 237, 0.04);">
      <p style="font-size: 12.5px; color: #1E293B; line-height: 1.65; margin: 0 0 10px 0;">
        ${summaryParagraph}
      </p>
      <div style="display: flex; align-items: flex-start; gap: 8px; background: #F8F6FC; padding: 10px 12px; border-radius: 12px; margin-bottom: 12px;">
        <span style="font-size: 16px; line-height: 1;">💬</span>
        <p style="font-size: 12.5px; color: #334155; line-height: 1.6; margin: 0; font-style: italic;">"${escapeHTML(speechText)}"</p>
      </div>
      ${tagsPillsHtml}
      <div style="display: flex; flex-direction: column; gap: 8px; font-size: 12px; color: #475569; border-top: 1px dashed rgba(124, 58, 237, 0.15); padding-top: 10px;">
        <div style="display: flex; align-items: flex-start; gap: 8px;">
          <i class="fas fa-heart" style="color: #E11D48; width: 14px; text-align: center; margin-top: 3px;"></i>
          <span><strong>สไตล์การดูแล:</strong> ${escapeHTML(styleText)}</span>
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
  const domainRedirect = enforceCanonicalDomain(req);
  if (domainRedirect) return domainRedirect;

  const url = new URL(req.url);
  
  const method = (req.method || "GET").toUpperCase();
  const isLocal = isLocalOrPreviewHost(url.hostname);
  const redirectOrigin = isLocal ? url.origin : SITE_DOMAIN;

  if (url.pathname === "/api/clear-profile-cache") {
    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: buildApiHeaders({ "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, x-purge-secret" }) });
    }
    if (!["GET", "POST"].includes(method)) {
      return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
        status: 405,
        headers: buildApiHeaders({ "Allow": "GET, POST", "Cache-Control": "no-store" })
      });
    }

    let secret = url.searchParams.get("secret") || req.headers.get("x-purge-secret") || "";
    let skipCdn = url.searchParams.get("skipCdn") === "1";

    if (method === "POST") {
      try {
        const body = await req.json();
        if (!secret) secret = String(body?.pin || body?.secret || "").trim();
        if (body?.skipCdn === true) skipCdn = true;
      } catch (_) {}
    }

    const adminPin = getEnv("ADMIN_PIN");
    if (secret && ((CONFIG.PURGE_SECRET && secret === CONFIG.PURGE_SECRET) || (adminPin && secret === adminPin))) {
      PROFILE_PAGE_CACHE.clear();
      SETTINGS_CACHE = { map: null, cachedAt: 0 };
      RELATED_POOL_CACHE = { list: null, cachedAt: 0 };
      GLOBAL_PROFILE_VERSION = `v_${Date.now()}`;

      let cdnPurged = false;
      const netlifyToken = getEnv("NETLIFY_AUTH_TOKEN");
      const netlifySiteId = getEnv("NETLIFY_SITE_ID");
      const netlifySiteSlug = getEnv("NETLIFY_SITE_SLUG");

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

      return new Response(
        JSON.stringify({
          success: true,
          cdnPurged,
          skipCdn,
          message: cdnPurged
            ? "⚡ ล้างแคชโปรไฟล์ระดับ Edge และ CDN ทั่วโลกสำเร็จ 100%!"
            : "⚡ ล้างแคชโปรไฟล์ Edge สำเร็จ",
          version: GLOBAL_PROFILE_VERSION
        }),
        {
          status: 200,
          headers: buildApiHeaders({
            "Cache-Control": "no-store, no-cache, must-revalidate",
            "Netlify-CDN-Cache-Control": "no-store"
          })
        }
      );
    }

    await new Promise((r) => setTimeout(r, 400));
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: buildApiHeaders({
        "Cache-Control": "no-store",
        "Netlify-CDN-Cache-Control": "no-store"
      })
    });
  }

  const segments = url.pathname.split("/").filter(Boolean);
  if (segments[0] !== "sideline" || segments.length < 2) {
    return context.next();
  }

  if (!["GET", "HEAD"].includes(method)) {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: {
        "Allow": "GET, HEAD",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow"
      }
    });
  }

  const decodeSeg = (val) => {
    try {
      return decodeURIComponent(String(val || "")).trim();
    } catch {
      return String(val || "").trim();
    }
  };

  const firstSubSeg = decodeSeg(segments[1]);
  if (firstSubSeg.toLowerCase() === "province" && segments[2]) {
    const provTarget = normalizeProvKey(decodeSeg(segments[2]));
    return Response.redirect(`${redirectOrigin}/location/${encodeURIComponent(provTarget || "chiangmai")}`, 301);
  }

  const rawSlug = decodeSeg(segments[segments.length - 1]);
  const rawSlugLower = rawSlug.toLowerCase();

  if (rawSlug === "*" || rawSlugLower === "profiles") {
    return Response.redirect(`${redirectOrigin}/profiles`, 301);
  }

  if (["province", "category", "search", "app"].includes(rawSlugLower)) {
    return new Response("404 Not Found", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "no-store"
      }
    });
  }

  if (!rawSlug || rawSlug.length > 120) {
    return new Response("404 Not Found", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "no-store"
      }
    });
  }

  const legacyTarget = LEGACY_PROFILE_REDIRECTS[normalizeThai(rawSlug).toLowerCase()];
  if (legacyTarget) {
    return Response.redirect(`${redirectOrigin}${legacyTarget}`, 301);
  }

  const isForceRefresh = Boolean(
    CONFIG.PURGE_SECRET &&
      (url.searchParams.get("refresh") === CONFIG.PURGE_SECRET ||
        url.searchParams.get("secret") === CONFIG.PURGE_SECRET)
  );
  const cacheKey = url.pathname;
  const cachedPage = PROFILE_PAGE_CACHE.get(cacheKey);
  const isRamExpired = cachedPage && Date.now() - (cachedPage.cachedAt || 0) > RAM_CACHE_TTL_MS;

  if (!isForceRefresh && cachedPage && !isRamExpired && cachedPage.version === GLOBAL_PROFILE_VERSION) {
    cachedPage.lastAccessed = Date.now();
    PROFILE_PAGE_CACHE.delete(cacheKey);
    PROFILE_PAGE_CACHE.set(cacheKey, cachedPage);
    return new Response(method === "HEAD" ? null : cachedPage.html, { headers: cachedPage.headers });
  }

  try {
    const supabase = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);
    const now = Date.now();

    const numericIdMatch = rawSlug.match(/-(\d+)$/) || (/^\d+$/.test(rawSlug) && [null, rawSlug]);
    const safeNumericId =
      numericIdMatch && numericIdMatch[1] && numericIdMatch[1].length <= 9 && Number(numericIdMatch[1]) > 0
        ? numericIdMatch[1]
        : null;

    const cleanSlugWithoutId = rawSlug.replace(/-\d+$/, "").trim();
    const slugLookups = Array.from(new Set([
      rawSlug,
      rawSlugLower,
      cleanSlugWithoutId,
      cleanSlugWithoutId.toLowerCase()
    ])).filter(Boolean);

    const needSettings = isForceRefresh || !SETTINGS_CACHE.map || now - SETTINGS_CACHE.cachedAt > RAM_CACHE_TTL_MS;
    const needRelatedPool = isForceRefresh || !RELATED_POOL_CACHE.list || now - RELATED_POOL_CACHE.cachedAt > RELATED_POOL_TTL_MS;

    const [bySlugRes, byIdRes, settingsRes, relPoolRes] = await Promise.all([
      supabase.from("profiles").select("*").in("slug", slugLookups).order("active", { ascending: false }).limit(2),
      safeNumericId ? supabase.from("profiles").select("*").eq("id", safeNumericId).limit(1) : Promise.resolve({ data: [] }),
      needSettings ? supabase.from("site_settings").select("key, value") : Promise.resolve(null),
      needRelatedPool
        ? fetchAllActiveProfiles(
            supabase,
            "id, name, slug, imagePath, galleryPaths, location, provinceKey, provinceThai, description, rating_avg, review_count, isfeatured, active, created_at",
            5000
          )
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

    const foundRecord =
      (bySlugRow?.active ? bySlugRow : null) ||
      (byIdRow?.active ? byIdRow : null) ||
      bySlugRow ||
      byIdRow ||
      null;

    if (!foundRecord) {
      return new Response("404 Not Found", {
        status: 404,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "X-Robots-Tag": "noindex, nofollow",
          "Cache-Control": "no-store"
        }
      });
    }

    if (!foundRecord.active || isProfilePaused(foundRecord)) { // 🟢 ถ้าน้องพักอยู่ ให้ส่งลูกค้าไปหน้าจังหวัดของน้องทันที
      const fallbackProvKey = detectAccurateProvince(foundRecord);
      const hasActiveInProv = (RELATED_POOL_CACHE.list || []).some(
        (rp) => detectAccurateProvince(rp) === fallbackProvKey && Boolean(getProfileMainImage(rp))
      );
      const fallbackDest = (hasActiveInProv || PROVINCE_NAME_MAP[fallbackProvKey]) ? `/location/${fallbackProvKey}` : "/locations";
      return Response.redirect(`${redirectOrigin}${fallbackDest}`, 301);
    }

    const profile = foundRecord;

    const trueCanonicalSlug = getCanonicalProfileSlug(profile);
    const canonicalPath = `/sideline/${encodeURIComponent(trueCanonicalSlug)}`;
    if (segments.length !== 2 || rawSlug !== trueCanonicalSlug || url.pathname.endsWith("/")) {
      return Response.redirect(`${redirectOrigin}${canonicalPath}`, 301);
    }

    const [reviewsListRes, reviewRatingsRes] = await Promise.all([
      supabase
        .from("profile_reviews")
        .select("id, reviewer_name, rating, title, comment, tags, helpful_count, is_verified_booking, created_at")
        .eq("profile_id", profile.id)
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(10),
      supabase
        .from("profile_reviews")
        .select("rating", { count: "exact" })
        .eq("profile_id", profile.id)
        .eq("status", "approved")
        .limit(1000)
    ]);

    const ssrReviewsList = (Array.isArray(reviewsListRes?.data) ? reviewsListRes.data : []).filter(
      (r) => !detectReviewAbuse(`${r.comment || ""} ${r.title || ""}`, r.rating)
    );
    const ratingPool =
      Array.isArray(reviewRatingsRes?.data) && reviewRatingsRes.data.length > 0
        ? reviewRatingsRes.data
        : ssrReviewsList;
    const ssrReviewCount = reviewRatingsRes?.count ?? ratingPool.length;
    const ssrReviewAvg =
      ratingPool.length > 0
        ? (ratingPool.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / ratingPool.length).toFixed(1)
        : "5.0";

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
      (rp) => String(rp.id) !== String(profile.id) && Boolean(getProfileMainImage(rp)) && !isProfilePaused(rp)
    );

    // 1. กรองเอาเฉพาะน้องที่อยู่ "จังหวัดเดียวกัน" เท่านั้น ห้ามข้ามจังหวัด
    const sameProvCandidates = candidates.filter((rp) => {
      const rpProv = detectAccurateProvince(rp);
      return rpProv === provinceKey || provVariants.includes(rpProv);
    });

    // 2. ตัดชื่อซ้ำ หรือตัวตนซ้ำออกอย่างเด็ดขาด (เช่น น้องสตาร์คนละ ID)
    const currentName = normalizeThai((profile.name || "").replace(/^(น้อง|สาว|พี่)\s*/gi, "").trim()).toLowerCase();
    const currentImgSig = String(getProfileMainImage(profile) || "")
      .split("?")[0]
      .split("/")
      .pop()
      .replace(/\.(webp|jpg|jpeg|png|avif)$/i, "")
      .toLowerCase();

    const seenNames = new Set(currentName ? [currentName] : []);
    const seenImgs = new Set(currentImgSig && !currentImgSig.includes("firstmodelhub") ? [currentImgSig] : []);

    const strictSameProv = sameProvCandidates.filter((rp) => {
      const cleanN = normalizeThai((rp.name || "").replace(/^(น้อง|สาว|พี่)\s*/gi, "").trim()).toLowerCase();
      const imgSig = String(getProfileMainImage(rp) || "")
        .split("?")[0]
        .split("/")
        .pop()
        .replace(/\.(webp|jpg|jpeg|png|avif)$/i, "")
        .toLowerCase();

      if (!cleanN || seenNames.has(cleanN)) return false;
      if (imgSig && !imgSig.includes("firstmodelhub") && seenImgs.has(imgSig)) return false;

      seenNames.add(cleanN);
      if (imgSig && !imgSig.includes("firstmodelhub")) seenImgs.add(imgSig);
      return true;
    });

    // 3. เลือกมาแสดงสูงสุด 6 คนเฉพาะในจังหวัดเดียวกันเท่านั้น
    if (strictSameProv.length > 6) {
      const startIdx = (Number(profile.id) || 0) % strictSameProv.length;
      relatedProfiles = [...strictSameProv.slice(startIdx), ...strictSameProv.slice(0, startIdx)].slice(0, 6);
    } else {
      relatedProfiles = strictSameProv.slice(0, 6);
    }

    const displayName = `น้อง${normalizeThai((profile.name || "สาวสวย").trim().replace(/^(น้อง\s?)+/gi, ""))}`;
    const provinceNameThai = normalizeThai(
      profile.provinceThai || PROVINCE_NAME_MAP[provinceKey] || PROVINCE_NAME_MAP[cleanProvinceKey] || "เชียงใหม่"
    );
    const provinceHubUrl = `/location/${provinceKey}`;

    const allSameProvince = relatedProfiles.every((rp) => {
      const rpProv = detectAccurateProvince(rp);
      return rpProv === provinceKey || provVariants.includes(rpProv);
    });
    const relatedHeadingText = allSameProvince
      ? `น้องๆ แนะนำเพิ่มเติมในจังหวัด${escapeHTML(provinceNameThai)}`
      : `น้องๆ แนะนำเพิ่มเติม`;

    const relatedCardsHtml =
      relatedProfiles.length > 0
        ? `
      <section style="margin-top: 1.5rem; border-top: 1px solid rgba(124, 58, 237, 0.12); padding-top: 1.25rem;">
        <h2 style="color: #7C3AED; font-size: 13.5px; font-weight: 900; margin: 0 0 10px 0; text-align: center;">${relatedHeadingText}</h2>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;">
          ${relatedProfiles
            .map((rp) => {
              const rpName = `น้อง${escapeHTML(normalizeThai((rp.name || "สาวสวย").trim().replace(/^(น้อง\s?)+/gi, "")))}`;
              const rpSlug = encodeURIComponent(getCanonicalProfileSlug(rp));
              const rpImg = safeOptimizeImg(getProfileMainImage(rp) || "", "related");
              const rpProvKey = detectAccurateProvince(rp);
              const rpProvName = normalizeThai(rp.provinceThai || PROVINCE_NAME_MAP[rpProvKey] || provinceNameThai);
              const rpRawZone = sanitizeThaiText(rp.location || "").split(/[,/]/)[0].replace(/^(โซน|ย่าน)\s*/gi, "").trim();
              const rpSubLabel = rpRawZone && rpRawZone !== rpProvName ? rpRawZone : rpProvName;
              const rpRevCount = Number(rp.review_count || 0);
              const rpRevAvg = Number(rp.rating_avg || 5).toFixed(1);
              const rpBadge = rpRevCount > 0
                ? `<span style="position: absolute; top: 5px; right: 5px; background: rgba(15, 10, 26, 0.86); border: 1px solid rgba(251, 191, 36, 0.65); color: #FDE68A; font-size: 9.5px; font-weight: 800; padding: 2px 6px; border-radius: 999px; line-height: 1.2;">★ ${rpRevAvg}</span>`
                : "";
              return `
              <a href="/sideline/${rpSlug}" style="position: relative; background: #FFFFFF; border-radius: 12px; overflow: hidden; border: 1.5px solid rgba(124, 58, 237, 0.12); display: block; text-align: center; text-decoration: none; box-shadow: 0 4px 10px rgba(0,0,0,0.03);">
                ${rpBadge}
                <img src="${rpImg}" alt="${rpName} ${escapeHTML(rpSubLabel)} รับงาน${escapeHTML(rpProvName)}" loading="lazy" decoding="async" width="240" height="300" style="width: 100%; aspect-ratio: 4/5; object-fit: cover; display: block;">
                <div style="padding: 6px 4px; line-height: 1.3;">
                  <div style="font-size: 11px; font-weight: 800; color: #140F22; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${rpName}</div>
                  <div style="font-size: 10px; font-weight: 600; color: #6D28D9; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHTML(rpSubLabel)}</div>
                </div>
              </a>
            `;
            })
            .join("")}
        </div>
      </section>
    `
        : "";

    let rawGallery = profile.images || profile.photos || profile.galleryPaths || profile.gallery_paths || profile.gallery || [];
    if (typeof rawGallery === "string") {
      const trimmedGal = rawGallery.trim();
      if (trimmedGal.startsWith("[")) {
        try {
          rawGallery = JSON.parse(trimmedGal);
        } catch (_) {
          rawGallery = [];
        }
      } else if (trimmedGal.startsWith("http") || trimmedGal.startsWith("/")) {
        rawGallery = trimmedGal
          .split(/[\r\n]+|,\s*(?=https?:\/\/|\/)/)
          .map((s) => s.trim())
          .filter(Boolean);
      } else {
        rawGallery = [];
      }
    }

    const validGalleryUrls = (Array.isArray(rawGallery) ? rawGallery : [])
      .map((img) => (typeof img === "object" && img !== null ? img.url || img.src || img.imagePath || "" : String(img || "")))
      .map((s) => s.trim())
      .filter((s) => s && (s.startsWith("http") || s.startsWith("/")) && !s.includes("firstmodelhub.webp"));

    const rawImage = getProfileMainImage(profile) || validGalleryUrls[0] || "";
    const hasRealMainImage = Boolean(rawImage);

    const rateNumber = extractCleanNumber(profile.rate || profile.price);
    const heroImageLarge = safeOptimizeImg(rawImage, 600);
    const heroImageSmall = safeOptimizeImg(rawImage, 400);
    const ogImageSocial = safeOptimizeImg(rawImage, "og");
    const heroSrcSet = generateSrcSet(rawImage);

    const uniqueGallery = [
      ...new Set(
        [rawImage, ...validGalleryUrls].filter(
          (s) => s && (s.startsWith("http") || s.startsWith("/")) && !s.includes("firstmodelhub.webp")
        )
      )
    ];

    const galleryThumbnailsHtml =
      uniqueGallery.length > 1
        ? `
      <div class="profile-gallery-strip" id="profile-gallery-strip" style="display: flex; gap: 8px; margin-top: 10px; overflow-x: auto; padding-bottom: 4px; -webkit-overflow-scrolling: touch;">
        ${uniqueGallery
          .map(
            (imgUrl, i) => `
          <button type="button" class="thumb-slot ${i === 0 ? "active" : ""}" data-full-src="${safeOptimizeImg(imgUrl, 600)}" style="padding: 0; width: 62px; height: 80px; border-radius: 10px; overflow: hidden; flex-shrink: 0; cursor: pointer; border: 2px solid ${i === 0 ? "#7C3AED" : "transparent"}; box-shadow: 0 2px 8px rgba(0,0,0,0.06); background: none;">
           <img src="${safeOptimizeImg(imgUrl, "galleryThumb")}" alt="${escapeHTML(displayName)} รูปที่ ${i + 1}" width="62" height="80" decoding="async" style="width: 100%; height: 100%; object-fit: cover; display: block;" loading="lazy">
          </button>
        `
          )
          .join("")}
      </div>
    `
        : "";

    const rawLineInput = (profile.line_id || profile.line || profile.lineId || profile.line_url || "").trim();
    const lineId = formatLineUrl(rawLineInput, liveAdminLine);
    const isBlockedRawLine = BLOCKED_LINE_REGEX.test(rawLineInput);
    const safeLineCopyTarget = (!rawLineInput || isBlockedRawLine) ? lineId : rawLineInput;

    const rawAgeDigits =
      profile.age && !["-", "0", "ไม่ระบุ"].includes(String(profile.age).trim())
        ? String(profile.age).replace(/\D/g, "")
        : "";
    const parsedAgeNum = parseInt(rawAgeDigits, 10);
    const cleanAge = !isNaN(parsedAgeNum) && parsedAgeNum >= 20 && parsedAgeNum <= 65 ? String(parsedAgeNum) : "";
    const ageDisplay = cleanAge ? `${cleanAge} ปี` : "20+ ปี";

    const cleanHeight =
      profile.height && !["-", "0", "ไม่ระบุ"].includes(String(profile.height).trim())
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

      const dbStats =
        profile.stats && !["-", "0", "ไม่ระบุ"].includes(String(profile.stats).trim())
          ? String(profile.stats).trim()
          : "";
      if (dbStats) return dbStats;
      const fullText = `${profile.description || ""} ${profile.slogan || ""} ${profile.quote || ""}`;
      const match = fullText.match(/(\d{2,3}[A-Za-z]?\s*[-–]\s*\d{2}\s*[-–]\s*\d{2})/);
      return match && match[1] ? match[1].replace(/\s+/g, "") : "";
    })();

    const rawProvinceName = provinceNameThai;
    const rawLoc = sanitizeThaiText(profile.location || "");

    const firstLocSegment = rawLoc
      .replace(/[\r\n\t]+/g, " ")
      .replace(/^(โซน|ย่าน)\s*/gi, "")
      .split(/[,/]|และใกล้|ใกล้เคียง/)[0]
      .replace(/(?<!มช|มข|มฟล|มน|ม\.อ)\.+$/, "")
      .trim();

    const provZones = MASTER_ZONES[provinceKey] || [];
    let extractedZone = firstLocSegment;
    const escapedRegexProv = rawProvinceName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const cityPrefixRegex = new RegExp(`^(?:ในตัวเมือง|ตัวเมือง|ในเมือง)(?:${escapedRegexProv})?(?:\\s+|$)`, "i");
    if (cityPrefixRegex.test(extractedZone)) {
      const afterCityPrefix = extractedZone.replace(cityPrefixRegex, "").trim();
      if (afterCityPrefix && afterCityPrefix !== rawProvinceName) {
        const matchedFirstZone = provZones.find(
          (z) => !z.deprecated && z.match.some((m) => afterCityPrefix.toLowerCase().includes(m.toLowerCase()))
        );
        extractedZone = matchedFirstZone ? matchedFirstZone.thai : afterCityPrefix.split(/\s+/)[0];
      } else {
        extractedZone = `ในเมือง${rawProvinceName}`;
      }
    }

    const hasDistinctZone =
      Boolean(
        extractedZone &&
          extractedZone !== rawProvinceName &&
          extractedZone !== `ตัวเมือง${rawProvinceName}` &&
          extractedZone !== `ในตัวเมือง${rawProvinceName}`
      ) || /^(ในเมือง|ตัวเมือง|ในตัวเมือง)/.test(firstLocSegment);

    const primaryZone = extractedZone || rawProvinceName;

    const cleanZoneKey = primaryZone
      .trim()
      .replace(/[\r\n\t]+/g, "")
      .replace(/(?<!มช|มข|มฟล|มน|ม\.อ)\.+$/, "");
    const zoneKeyLower = cleanZoneKey.toLowerCase();
    let matchedSlugPart = "";
    let resolvedZoneObj = resolveZone(provinceKey, cleanZoneKey).zone;

    if (!resolvedZoneObj) {
      const searchNoDot = zoneKeyLower.replace(/\./g, "");
      resolvedZoneObj =
        provZones.find(
          (z) =>
            z.thai.replace(/\.+$/, "").toLowerCase() === zoneKeyLower ||
            z.match.some(
              (m) =>
                m.replace(/\.+$/, "").toLowerCase() === zoneKeyLower ||
                m.replace(/\.+$/, "").toLowerCase() === searchNoDot
            )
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

    const bestUpdatedVal = profile.lastUpdated || profile.updated_at || profile.created_at;
    const rawDateCandidate = bestUpdatedVal && !isNaN(new Date(bestUpdatedVal).getTime()) ? new Date(bestUpdatedVal) : new Date();
    const clampedDate = rawDateCandidate.getTime() > now ? new Date(now) : rawDateCandidate;
    const isoUpdatedTime = clampedDate.toISOString();
    const realTimeText = getRealTimeAgo(clampedDate.getTime());

    const currentAvail = (profile.availability || "").trim();
    const isBusy = ["ติดจอง", "not_available", "ไม่ว่าง", "พัก", "หยุด", "สอบถามคิว"].some((s) =>
      currentAvail.toLowerCase().includes(s)
    );
    const isOnlineNow = currentAvail === "รับงาน" || currentAvail === "พร้อมรับงาน" || (!isBusy && Boolean(currentAvail));
    const realStatusText = currentAvail || (isOnlineNow ? "พร้อมรับงาน" : "สอบถามคิว");
    const statusDotColor = currentAvail === "สอบถามคิว" || !isOnlineNow ? "#F59E0B" : "#0F766E";

    const cleanHeightNum = cleanHeight ? parseInt(cleanHeight, 10) : 0;
    const cleanWeightNum = hasValidWeight ? parsedDbWeight : 0;
    const localizedZone = profile.location ? sanitizeThaiText(profile.location) : "ในเมือง";
    const traits = extractProfileTraits(
      profile,
      rawLoc,
      primaryZone,
      rawProvinceName,
      stats,
      cleanHeightNum,
      rateNumber,
      ssrReviewsList
    );

    const naturalDesc = generateDynamicPersonaDesc(profile, displayName, rawProvinceName, localizedZone, {
      primaryZone,
      stats,
      rateNumber,
      cleanHeightNum,
      reviewCount: ssrReviewCount,
      reviewAvg: ssrReviewAvg,
      realStatusText,
      traits
    });

    const actualDateText = getProfileActualDate(profile.lastUpdated || profile.updated_at || profile.created_at);
    const zoneParen = hasDistinctZone ? ` (${primaryZone})` : "";
    const isRedundantCityZone = primaryZone === `ในเมือง${rawProvinceName}` || primaryZone === `ตัวเมือง${rawProvinceName}`;
    const cleanZonePhrase = /^(?:ในตัวเมือง|ตัวเมือง|ในเมือง|หลัง|หน้า|รอบ|เกาะ|ย่าน|โซน)/.test(primaryZone)
      ? primaryZone
      : `โซน${primaryZone}`;
    const zoneLabel = hasDistinctZone ? (isRedundantCityZone ? ` (ในตัวเมือง)` : ` ${cleanZonePhrase}`) : "";
    const statsSnippet = stats ? ` สัดส่วน ${stats}` : "";
    const currentCleanName = normalizeThai((profile.name || "").trim().replace(/^(น้อง\s?)+/gi, "")).toLowerCase();
    const hasSameNameInProv = (RELATED_POOL_CACHE.list || []).some(
      (rp) =>
        String(rp.id) !== String(profile.id) &&
        detectAccurateProvince(rp) === provinceKey &&
        normalizeThai((rp.name || "").trim().replace(/^(น้อง\s?)+/gi, "")).toLowerCase() === currentCleanName
    );
    const dupSuffix = hasSameNameInProv ? (stats ? ` สัดส่วน ${stats}` : ` #${profile.id}`) : "";

    const titleArea = hasDistinctZone
      ? primaryZone.includes(rawProvinceName)
        ? primaryZone
        : `${primaryZone} ${rawProvinceName}`
      : rawProvinceName;
    const profileSeoH1 = `${displayName} ไซด์ไลน์${rawProvinceName}${zoneParen} ${traits.headlineStyle}${dupSuffix}`;
    const rawPageTitle = `${displayName} ไซด์ไลน์${titleArea}${dupSuffix} ${traits.titleTag} จ่ายหน้างาน`;
    const autoPageTitle = rawPageTitle.length > 60 ? `${displayName} ไซด์ไลน์${titleArea}${dupSuffix} ${traits.titleTag}` : rawPageTitle;
    const dbCustomSeoTitle = sanitizeThaiText(profile.seo_title || "").trim();
    const pageTitle = (dbCustomSeoTitle && !/\|\s*First Model Hub$/i.test(dbCustomSeoTitle)) ? dbCustomSeoTitle : autoPageTitle;

    const pIdNum = Number(profile.id) || 1;
    const highlightMeta = traits.highlights.length > 0 ? ` ${traits.highlights[0]}` : "";
    const reviewMeta = ssrReviewCount > 0 ? ` รีวิว ${ssrReviewAvg}★` : "";
    const rateMetaText = rateNumber > 0 ? `เรท ${rateNumber.toLocaleString()}.-` : "สอบถามเรทโดยตรง";
    const metaVariants = [
      `${displayName} ไซด์ไลน์${rawProvinceName}${zoneLabel}${statsSnippet} ${rateMetaText} ${traits.primaryVibe}${highlightMeta}${reviewMeta} จ่ายหน้างานไม่มัดจำ (${actualDateText})`,
      `ข้อมูล${displayName} (${rawProvinceName}${zoneLabel})${statsSnippet} ${rateMetaText}${highlightMeta} ${traits.roomLabel} จ่ายหน้างานจริง${reviewMeta} (${actualDateText})`,
      `นัดพบ${displayName} ไซด์ไลน์${titleArea}${statsSnippet} ${rateMetaText} ${traits.primaryVibe} ตรงปก จ่ายหน้างาน 100%${reviewMeta} (${actualDateText})`
    ];
    const dbCustomMeta = sanitizeThaiText(profile.meta_description || "").trim();
    const metaDescription = (dbCustomMeta && !/บน First Model Hub|ตัวจริงปลอดภัย สะอาด/.test(dbCustomMeta)) ? dbCustomMeta : metaVariants[pIdNum % metaVariants.length];
    const canonicalUrl = `${SITE_DOMAIN}${canonicalPath}`;
    const activeBreadcrumbText = `ไซด์ไลน์${rawProvinceName}`;

    const heightWeightText = [heightDisplay, weightDisplay].filter(Boolean).join(" / ");
    const specTilesHtml = `
      ${
        stats
          ? `
      <div class="fmh-spec-tile">
          <span class="fmh-spec-tile-label">สัดส่วน</span>
          <strong class="fmh-spec-tile-val">${escapeHTML(stats)}</strong>
      </div>`
          : ""
      }
      ${
        heightWeightText
          ? `
      <div class="fmh-spec-tile">
          <span class="fmh-spec-tile-label">${heightDisplay && weightDisplay ? "สูง / น้ำหนัก" : heightDisplay ? "ส่วนสูง" : "น้ำหนัก"}</span>
          <strong class="fmh-spec-tile-val" style="white-space: nowrap; font-size: clamp(11.5px, 3.2vw, 13px);">${escapeHTML(heightWeightText)}</strong>
      </div>`
          : ""
      }
      ${
        ageDisplay
          ? `
      <div class="fmh-spec-tile">
          <span class="fmh-spec-tile-label">อายุ</span>
          <strong class="fmh-spec-tile-val">${escapeHTML(ageDisplay)}</strong>
      </div>`
          : ""
      }
     <div class="fmh-spec-tile">
          <span class="fmh-spec-tile-label">พิกัดบริการ</span>
          <a href="${zoneHubUrl}" style="color: #7C3AED; font-weight: 800; font-size: 11.5px; text-decoration: none;">
            ${hasDistinctZone ? `${escapeHTML(rawProvinceName)} (${escapeHTML(primaryZone)})` : escapeHTML(rawProvinceName)} &rarr;
          </a>
      </div>
    `;

    const formatZoneLabelText = (name) => {
      const clean = String(name || "").trim();
      return /^(?:ในตัวเมือง|ตัวเมือง|ในเมือง|หลัง|หน้า|รอบ|เกาะ|ย่าน|โซน)/.test(clean) ? clean : `โซน${clean}`;
    };

    let profileFaqs = [];
    let parsedCustomFaqs = profile.custom_faqs;
    if (typeof parsedCustomFaqs === "string" && parsedCustomFaqs.trim().startsWith("[")) {
      try {
        parsedCustomFaqs = JSON.parse(parsedCustomFaqs);
      } catch (_) {
        parsedCustomFaqs = null;
      }
    }
    if (Array.isArray(parsedCustomFaqs) && parsedCustomFaqs.length > 0) {
      profileFaqs = parsedCustomFaqs.filter((f) => f && f.q && f.a);
    } else {
      const formatThaiZoneList = (zones) => {
        const list = (zones || []).map((z, idx) => (idx === 0 ? formatZoneLabelText(z) : z));
        if (list.length <= 1) return list[0] || formatZoneLabelText(primaryZone);
        if (list.length === 2) return `${list[0]} และ${list[1]}`;
        return `${list.slice(0, -1).join(", ")} และ${list[list.length - 1]}`;
      };
      const zoneListText = formatThaiZoneList(traits.allZones);
      const rate2h = (Math.round((rateNumber * 1.8) / 100) * 100).toLocaleString();
      const rateNight = (Math.round((rateNumber * 4.5) / 500) * 500).toLocaleString();

      if (traits.roomMode === "incall") {
        profileFaqs.push({
          q: `นัดพบ${displayName} ต้องเปิดโรงแรมเองหรือมีห้องส่วนตัว?`,
          a: `${displayName} มีห้องพักส่วนตัวในพื้นที่${zoneListText} อยู่แล้ว สามารถนัดเข้าไปพบที่ห้องได้เลยโดยไม่ต้องเสียค่าเปิดโรงแรมเพิ่มค่ะ`
        });
      } else if (traits.roomMode === "outcall") {
        profileFaqs.push({
          q: `${displayName} เดินทางไปหาที่โรงแรมใน${zoneListText} ได้ไหม?`,
          a: `ได้ค่ะ ${displayName} รับเดินทางไปดูแลตามโรงแรมหรือที่พักส่วนตัวในย่าน${zoneListText} (${rawProvinceName}) โดยผู้จองเป็นผู้เตรียมสถานที่ค่ะ`
        });
      } else if (traits.roomMode === "both") {
        profileFaqs.push({
          q: `${displayName} มีห้องส่วนตัวไหม หรือให้เดินทางไปหาได้หรือเปล่า?`,
          a: `สะดวกทั้ง 2 แบบค่ะ น้องมีห้องส่วนตัวใน${zoneListText} และสามารถเดินทางไปหาตามโรงแรมใกล้เคียงใน จ.${rawProvinceName} ได้ค่ะ`
        });
      } else {
        const q1Pool = [
          {
            q: `พื้นที่นัดพบของ${displayName} ใน${rawProvinceName} สะดวกโซนไหนบ้าง?`,
            a: `${displayName} สแตนด์บายหลักใน${zoneListText} สามารถทักสอบถามพิกัดห้องหรือแจ้งโรงแรมที่พักเพื่อเช็กความสะดวกก่อนนัดเจอได้เลยค่ะ`
          },
          {
            q: `อยากนัดเจอ${displayName} แถว${zoneListText} ต้องเตรียมสถานที่ยังไง?`,
            a: `สามารถแจ้งโรงแรมหรือโซนที่พักใน${zoneListText} (${rawProvinceName}) ทางแชตได้เลยค่ะ น้องจะแจ้งรายละเอียดสถานที่และจุดนัดพบที่สะดวกให้โดยตรงค่ะ`
          },
          {
            q: `${displayName} รับนัดพบเฉพาะ${formatZoneLabelText(primaryZone)} หรือไปโซนอื่นใน${rawProvinceName} ด้วยไหม?`,
            a: `พื้นที่หลักของ${displayName} อยู่ที่${zoneListText} กรณีพักอยู่ละแวกใกล้เคียงใน จ.${rawProvinceName} สามารถทักสอบถามระยะทางและเวลาเดินทางก่อนนัดได้ค่ะ`
          }
        ];
        profileFaqs.push(q1Pool[pIdNum % q1Pool.length]);
      }

      if (rateNumber <= 0) {
        profileFaqs.push({
          q: `อัตราค่าบริการและการชำระเงินของ${displayName} เป็นอย่างไร?`,
          a: `สามารถทักสอบถามเรทค่าดูแลแต่ละชั่วโมงได้ทางแชตโดยตรง และชำระหน้างานกับน้อง 100% หลังพบตัวจริง (ไม่มีมัดจำ) ค่ะ`
        });
      } else if (rateNumber >= 2500) {
        profileFaqs.push({
          q: `เรท ${rateNumber.toLocaleString()} บาท ของ${displayName} มีแบบเหมาหลายชั่วโมงหรือค้างคืนไหม?`,
          a: `เรท ${rateNumber.toLocaleString()}.- เป็นค่าดูแลเริ่มต้น 1 ชม. ส่วนเรท 2 ชม. (ประมาณ ${rate2h}.-) และค้างคืน (เริ่ม ${rateNight}.-) สามารถตกลงช่วงเวลากับน้องก่อนเริ่มงานได้โดยตรงค่ะ`
        });
      } else {
        const q2Pool = [
          {
            q: `เรทเริ่มต้น ${rateNumber.toLocaleString()} บาทของ${displayName} จ่ายตอนไหนและรวมค่าเดินทางหรือยัง?`,
            a: `ชำระกับ${displayName} หน้างาน 100% หลังเจอตัวจริง (ไม่มัดจำล่วงหน้า) หากนัดใน${formatZoneLabelText(primaryZone)}มักไม่มีค่าเดินทางเพิ่ม ส่วนนอกโซนตกลงกันก่อนเริ่มงานค่ะ`
          },
          {
            q: `จองคิว${displayName} ต้องโอนมัดจำก่อนไหม หรือจ่ายหน้างานได้เลย?`,
            a: `ไม่มีการเก็บมัดจำก่อนทุกกรณีค่ะ นัดเจอตัวจริงเช็กความตรงปกเรียบร้อยแล้วค่อยชำระค่าบริการ ${rateNumber.toLocaleString()}.- กับ${displayName} หน้างานได้เลยค่ะ`
          },
          {
            q: `นอกจากเรท 1 ชม. ${rateNumber.toLocaleString()} บาท ${displayName} รับงาน 2 ชม. หรือค้างคืนไหม?`,
            a: `รับค่ะ โดยมีเรท 2 ชม. ประมาณ ${rate2h}.- และค้างคืนเริ่ม ${rateNight}.- แนะนำทักตกลงเวลาและเงื่อนไขกับ${displayName} ก่อนเริ่มงานนะคะ`
          }
        ];
        profileFaqs.push(q2Pool[pIdNum % q2Pool.length]);
      }

      const hoursHint = traits.hasExplicitHours ? ` (${traits.workHoursText})` : "";
      if (isOnlineNow) {
        const q3Online = [
          {
            q: `ตอนนี้${displayName} สถานะ ${realStatusText} ควรทักจองล่วงหน้านานแค่ไหน?`,
            a: `ช่วงนี้${displayName} เปิดรับคิวอยู่${hoursHint} แนะนำทักเช็กคิวว่างล่วงหน้า 30–60 นาที พร้อมแจ้งโซนที่พักเพื่อให้เดินทางตรงเวลาค่ะ`
          },
          {
            q: `ทักเช็กตารางเวลาว่างของ${displayName} ได้ช่วงไหนบ้าง?`,
            a: `สามารถทักสอบถามคิวว่างได้ทันทีทางแชต${hoursHint} โดยแจ้งเวลาที่สะดวกและโซนโรงแรมเพื่อให้น้องล็อกคิวให้ค่ะ`
          }
        ];
        profileFaqs.push(q3Online[pIdNum % q3Online.length]);
      } else {
        profileFaqs.push({
          q: `หาก${displayName} ขึ้นสถานะ ${realStatusText} สามารถทักเช็กคิวล่วงหน้าได้ไหม?`,
          a: `ทักสอบถามเวลาว่างรอบถัดไปได้ทางแชตเลยค่ะ${hoursHint} น้องจะแจ้งคิวที่เปิดรับล่วงหน้าให้ทราบโดยตรงค่ะ`
        });
      }

      if (ssrReviewCount > 0) {
        const revTagLine = traits.topReviewTags.length
          ? ` โดยจุดเด่นที่ผู้ใช้จริงโหวตให้มากที่สุดคือ ${traits.topReviewTags.join(", ")}`
          : "";
        profileFaqs.push({
          q: `รีวิวจากผู้ใช้บริการจริงของ${displayName} เป็นอย่างไรบ้าง?`,
          a: `ปัจจุบัน${displayName} มีคะแนนรีวิวเฉลี่ย ${ssrReviewAvg}/5.0 จากผู้ใช้จริง ${ssrReviewCount} ราย${revTagLine} และยึดนโยบายไม่ตรงปกยกเลิกฟรีทันทีค่ะ`
        });
      } else {
        profileFaqs.push({
          q: `สไตล์การดูแลและจุดเด่นของ${displayName} เป็นแบบไหน?`,
          a: `${displayName} เน้นสไตล์${traits.primaryVibe}${stats ? ` (สัดส่วน ${stats})` : ""}${traits.highlights.length ? ` เด่นเรื่อง${traits.highlights.join(", ")}` : ""} พบตัวจริงก่อนชำระเงินทุกครั้งค่ะ`
        });
      }
    }

    const faqAccordionHtml = `
      <section class="profile-faq-section" style="margin-top: 1.5rem; border-top: 1px solid rgba(124, 58, 237, 0.12); padding-top: 1.25rem;">
        <h2 style="color: #7C3AED; font-size: 13.5px; font-weight: 900; margin: 0 0 10px 0; text-align: center;">❓ ข้อมูลการนัดพบ${escapeHTML(displayName)}</h2>
        <div style="display: flex; flex-direction: column; gap: 8px;">
          ${profileFaqs
            .map(
              (f) => `
            <details style="background: #FFFFFF; border: 1px solid rgba(124, 58, 237, 0.15); border-radius: 12px; overflow: hidden; box-shadow: 0 2px 6px rgba(0,0,0,0.02);">
              <summary style="padding: 10px 14px; font-size: 12.5px; font-weight: 800; color: #140F22; cursor: pointer; display: flex; align-items: center; justify-content: space-between; user-select: none;">
                <span>Q: ${escapeHTML(f.q)}</span>
                <span style="color: #7C3AED; font-size: 10px; margin-left: 8px;">▼</span>
              </summary>
              <div style="padding: 0 14px 12px 14px; font-size: 12px; color: #475569; line-height: 1.6; border-top: 1px dashed rgba(124, 58, 237, 0.1); margin-top: 4px; padding-top: 8px;">
                ${escapeHTML(f.a)}
              </div>
            </details>
          `
            )
            .join("")}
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
        "name": stripHTML(formatZoneLabelText(zoneLinkLabel)),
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
      ? `${stripHTML(formatZoneLabelText(primaryZone))} ${stripHTML(rawProvinceName)}`
      : `${stripHTML(rawProvinceName)}`;



    const offerNode = {
      "@type": "Offer",
      "name": `บริการเพื่อนเที่ยว${stripHTML(traits.primaryVibe)} ${stripHTML(displayName)}`,
      "price": rateNumber,
      "priceCurrency": "THB",
      "priceSpecification": {
        "@type": "UnitPriceSpecification",
        "price": rateNumber,
        "priceCurrency": "THB",
        "unitCode": "HUR"
      },
      "availability": isOnlineNow ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
      "url": canonicalUrl
    };

    const serviceSchema = {
      "@type": "Service",
      "@id": `${canonicalUrl}#service`,
      "name": `บริการเพื่อนเที่ยว${stripHTML(traits.primaryVibe)} ${stripHTML(displayName)} (${schemaPlaceText})`,
      "serviceType": stripHTML(traits.primaryVibe),
      "description": stripHTML(metaDescription),
      "provider": { "@id": `${canonicalUrl}#person` },
      "areaServed": { "@type": "Place", "name": schemaPlaceText },
      "offers": offerNode
    };

    const personSchema = {
      "@type": "Person",
      "@id": `${canonicalUrl}#person`,
      "name": stripHTML(displayName),
      "alternateName": `${stripHTML(displayName)} ${CONFIG.BRAND_NAME}`,
      "gender": "https://schema.org/Female",
      "jobTitle": `เพื่อนเที่ยว (${stripHTML(traits.primaryVibe)})`,
      "description": `${stripHTML(displayName)} ไซด์ไลน์${stripHTML(rawProvinceName)} ประจำ${schemaPlaceText}${stats ? ` สัดส่วน ${stripHTML(stats)}` : ""} ${stripHTML(traits.primaryVibe)} (${stripHTML(traits.roomLabel)}) จ่ายหน้างานไม่มัดจำ`,
      "image": {
        "@type": "ImageObject",
        "@id": `${canonicalUrl}#image`,
        "url": heroImageLarge,
        "width": 600,
        "height": 840
      },
      "url": canonicalUrl,
      "homeLocation": {
        "@type": "Place",
        "name": schemaPlaceText,
        "address": {
          "@type": "PostalAddress",
          "streetAddress": stripHTML(primaryZone),
          "addressLocality": stripHTML(primaryZone),
          "addressRegion": stripHTML(rawProvinceName),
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
        serviceSchema,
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

    
    
    const allowIndexing = !isLocal && hasRealMainImage;
    const robotsTag = allowIndexing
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
    ${
      heroSrcSet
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

   
  <link rel="icon" href="/images/favicon.ico" sizes="any">
  <link rel="icon" type="image/webp" sizes="32x32" href="/images/favicon-32x32.webp">
  <link rel="icon" type="image/png" sizes="32x32" href="/images/favicon-32x32.png">
  <link rel="icon" type="image/png" sizes="96x96" href="/images/favicon-96x96.png">
  <link rel="icon" type="image/png" sizes="180x180" href="/images/favicon-180x180.png">
  <link rel="apple-touch-icon" href="/images/apple-touch-icon.png">
  <link rel="manifest" href="/manifest.webmanifest">
  

    <meta property="og:locale" content="th_TH">
    <meta property="og:site_name" content="${CONFIG.BRAND_NAME}">
    <meta property="og:type" content="profile">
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
      let gtmLoaded = false, interactTimer = null, loadTimer = null;
      const EVENTS = ['pointerdown', 'touchstart', 'scroll', 'keydown'];

      const loadGTM = function() {
        if (gtmLoaded) return;
        gtmLoaded = true;
        clearTimeout(interactTimer);
        clearTimeout(loadTimer);
        EVENTS.forEach(function(ev) { window.removeEventListener(ev, scheduleGTM); });
        if (!document.querySelector('script[src*="G-PG0QFDWTTG"]')) {
          var s = document.createElement('script');
          s.src = "https://www.googletagmanager.com/gtag/js?id=G-PG0QFDWTTG";
          s.async = true;
          document.head.appendChild(s);
        }
        gtag('js', new Date());
        gtag('config', 'G-PG0QFDWTTG', { 'send_page_view': true, 'cookie_flags': 'SameSite=None;Secure' });
      };

      const scheduleGTM = function() {
        if (gtmLoaded || interactTimer) return;
        EVENTS.forEach(function(ev) { window.removeEventListener(ev, scheduleGTM); });
        interactTimer = setTimeout(loadGTM, 350);
      };

      window.__ensureGtmLoaded = loadGTM;
      EVENTS.forEach(function(ev) { window.addEventListener(ev, scheduleGTM, { once: true, passive: true }); });
      window.addEventListener('load', function() { if (!gtmLoaded) loadTimer = setTimeout(loadGTM, 2200); }, { once: true });
    })();
  </script>
</head>
<body class="fmh-app-page is-profile-page" style="background-color: #F8F6FC; color: #140F22;">
<div class="fmh-profile-container">
        <header id="page-header" style="position: relative; margin-bottom: 1rem; background: rgba(255, 255, 255, 0.97); border: 1px solid rgba(124, 58, 237, 0.15); border-radius: 16px; padding: 10px 16px; display: flex; justify-content: space-between; align-items: center;">
          <div class="header-logo-container" style="flex-shrink: 0;">
            <a href="/" class="brand-luxe-logo" aria-label="FirstModelHub หน้าแรก">
                <span class="luxe-star-crest" aria-hidden="true">
                  <svg viewBox="0 0 28 28" width="25" height="25" fill="none">
                    <defs>
                      <linearGradient id="fmh-crest-bg" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#3B0764"></stop>
                        <stop offset="55%" stop-color="#7C3AED"></stop>
                        <stop offset="100%" stop-color="#E11D48"></stop>
                      </linearGradient>
                      <linearGradient id="fmh-gold-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#FEF9C3"></stop>
                        <stop offset="45%" stop-color="#FBBF24"></stop>
                        <stop offset="100%" stop-color="#D97706"></stop>
                      </linearGradient>
                    </defs>
                    <rect x="1.5" y="1.5" width="25" height="25" rx="8" fill="url(#fmh-crest-bg)" stroke="url(#fmh-gold-grad)" stroke-width="1.25"></rect>
                    <path d="M14 5.2L15.9 11.4L22.2 13.3L15.9 15.2L14 21.4L12.1 15.2L5.8 13.3L12.1 11.4L14 5.2Z" fill="url(#fmh-gold-grad)"></path>
                    <circle cx="20.4" cy="7.6" r="1.15" fill="#FEF9C3"></circle>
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
            <span id="profile-back-label" style="overflow: hidden; text-overflow: ellipsis;">ย้อนกลับ${hasValidZoneSlug ? (/^(?:ในตัวเมือง|ตัวเมือง|ในเมือง|หลัง|หน้า|รอบ|เกาะ)/.test(zoneLinkLabel) ? ` ${escapeHTML(zoneLinkLabel)}` : `โซน${escapeHTML(zoneLinkLabel)}`) : `${escapeHTML(rawProvinceName)}`}</span>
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
                  var zLabel = zoneNames[segs[2]] || "";
                  if (zLabel) {
                    nextText = /^(?:ในตัวเมือง|ตัวเมือง|ในเมือง|หลัง|หน้า|รอบ|เกาะ)/.test(zLabel)
                      ? ("ย้อนกลับ " + zLabel)
                      : ("ย้อนกลับโซน" + zLabel);
                  } else {
                    nextText = "ย้อนกลับ" + (provNames[segs[1]] || "พื้นที่");
                  }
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
            ${
              hasValidZoneSlug
                ? `
            <li style="color: #64748B;" aria-hidden="true">&raquo;</li>
            <li><a href="${zoneHubUrl}" style="color: #7C3AED; text-decoration: none; font-weight: 600;">${escapeHTML(formatZoneLabelText(zoneLinkLabel))}</a></li>
            `
                : ""
            }
            <li style="color: #64748B;" aria-hidden="true">&raquo;</li>
            <li aria-current="page"><span style="color: #140F22; font-weight: 700;">${escapeHTML(displayName)}</span></li>
          </ol>
        </nav>

        <main class="main-content">
            <article class="interactive-card fmh-bento-card">
              <section class="fmh-profile-hero">
                    <div style="position: relative; border-radius: 18px; overflow: hidden; aspect-ratio: 3/4.2; width: 100%; border: 1px solid rgba(124, 58, 237, 0.15);">
                      <img id="main-profile-img" src="${heroImageSmall}" ${heroSrcSet ? `srcset="${heroSrcSet}" sizes="(max-width: 680px) calc(100vw - 2rem), 648px"` : ""} class="hero-img" alt="${escapeHTML(displayName)} ไซด์ไลน์${hasDistinctZone ? escapeHTML(primaryZone) : ""} รับงาน${escapeHTML(rawProvinceName)}" loading="eager" fetchpriority="high" decoding="async" width="400" height="560" onerror="this.onerror=null; this.removeAttribute('srcset'); this.src='${DEFAULT_FALLBACK_IMAGE}';" style="width: 100%; height: 100%; object-fit: cover;">
                    </div>
                    ${galleryThumbnailsHtml}
                </section>

                <header class="profile-meta-header" style="text-align: center; margin: 1.25rem 0 1rem 0;">
                  <h1 style="font-size: 19px; font-weight: 900; color: #140F22; line-height: 1.4; margin: 0;">
                    ${escapeHTML(profileSeoH1)}
                  </h1>

                  <div style="display: inline-flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 6px; margin-top: 6px;">
                      <span class="fmh-verified-chip">
                          <i class="fas fa-check-circle" aria-hidden="true"></i>
                          <span>ยืนยันตัวตน</span>
                      </span>
                      ${
                        ssrReviewCount > 0
                          ? `<a href="#profile-reviews-section" id="fmh-top-rating-chip" onclick="event.preventDefault(); document.getElementById('profile-reviews-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });" style="display: inline-flex; align-items: center; gap: 4px; background: #FFFBEB; border: 1px solid rgba(245, 158, 11, 0.45); color: #92400E; padding: 4px 10px; border-radius: 100px; font-size: 11.5px; font-weight: 800; text-decoration: none; cursor: pointer;"><span style="color: #D97706;">★</span><span>${ssrReviewAvg} (${ssrReviewCount} รีวิว)</span></a>`
                          : ""
                      }
                      <span class="lightbox-status-pill ${isOnlineNow ? "is-available" : "is-busy"}">
                          <span class="status-dot"></span>
                          <span>${escapeHTML(realStatusText)}</span>
                      </span>
                      <time class="fmh-relative-time fmh-time-chip" datetime="${isoUpdatedTime}">${realTimeText}</time>
                  </div>
              </header>

                <div class="fmh-spec-grid">
                    ${specTilesHtml}
                </div>
                <div class="fmh-quick-specs-grid" style="margin-bottom: 1.25rem;">
                  <div class="fmh-quick-spec-item"><span class="fmh-quick-spec-label">⏰ เวลารับงาน</span><span class="fmh-quick-spec-val">${escapeHTML(traits.workHoursText)}</span></div>
                  <div class="fmh-quick-spec-item"><span class="fmh-quick-spec-label">📍 รูปแบบสถานที่</span><span class="fmh-quick-spec-val">${escapeHTML(traits.roomLabel)}</span></div>
                  <div class="fmh-quick-spec-item"><span class="fmh-quick-spec-label">💳 การชำระเงิน</span><span class="fmh-quick-spec-val" style="color:#0F766E;">ชำระหน้างานโดยตรง</span></div>
                  <div class="fmh-quick-spec-item"><span class="fmh-quick-spec-label">📅 ตรวจสอบรูปเมื่อ</span><span class="fmh-quick-spec-val">${escapeHTML(actualDateText)}</span></div>
                </div>

                <section class="fmh-rates-box">
                    <h2 style="color: #7C3AED; text-align: center; font-weight: 800; font-size: 13.5px; margin: 0 0 10px 0;">💰 อัตราค่าบริการ ${escapeHTML(displayName)} ไซด์ไลน์${escapeHTML(rawProvinceName)}${escapeHTML(zoneParen)}</h2>
                    <div class="fmh-rates-grid">
                      <div class="fmh-rate-col">
                        <div class="time-label">1 ชม.</div>
                        <strong class="price-val">${rateNumber.toLocaleString()}.-</strong>
                      </div>
                     <div class="fmh-rate-col">
                        <div class="time-label">2 ชม. <span style="font-size:11px; font-weight:700; color:#6D28D9;">(ประมาณการ)</span></div>
                        <strong class="price-val">${(Math.round((rateNumber * 1.8) / 100) * 100).toLocaleString()}.-</strong>
                      </div>
                      <div class="fmh-rate-col">
                        <div class="time-label">ค้างคืน <span style="font-size:11px; font-weight:700; color:#6D28D9;">(เริ่มต้น)</span></div>
                        <strong class="price-val">${(Math.round((rateNumber * 4.5) / 500) * 500).toLocaleString()}.-</strong>
                      </div>
                    </div>
                    <p style="font-size: 11px; color: #64748B; text-align: center; margin: 8px 0 0 0; line-height: 1.4;">
                      * หมายเหตุ: เรท 2 ชม. และค้างคืนเป็นราคาประมาณการเริ่มต้น กรุณาตกลงเวลากับน้องก่อนเริ่มงานค่ะ
                    </p>
                </section>

                <section class="fmh-verification-box" style="margin-top: 1.25rem; background: #FFFFFF; border: 1.5px solid rgba(5, 150, 105, 0.22); border-radius: 16px; padding: 14px 16px; box-shadow: 0 2px 8px rgba(5, 150, 105, 0.04);">
                  <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
                    <strong style="color: #0F766E; font-size: 13px; font-weight: 800; display: flex; align-items: center; gap: 6px;">
                      <span>🛡️ มาตรฐานการนัดพบ</span>
                    </strong>
                    <span style="background: rgba(5,150,105,0.1); color: #0F766E; font-size: 10.5px; font-weight: 800; padding: 2px 9px; border-radius: 100px;">20+ ปีเท่านั้น</span>
                  </div>
                  <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; font-size: 11.5px; color: #334155;">
                    <div style="background: #F8FAFC; border-radius: 10px; padding: 8px 10px;">
                      <span style="color: #64748B; display: block; font-size: 10px;">รูปแบบการชำระเงิน</span>
                      <strong style="color: #0F766E;">จ่ายหน้างาน 100% (ไม่มีมัดจำ)</strong>
                    </div>
                    <div style="background: #F8FAFC; border-radius: 10px; padding: 8px 10px;">
                      <span style="color: #64748B; display: block; font-size: 10px;">นโยบายความตรงปก</span>
                      <strong style="color: #140F22;">ไม่ตรงปก ยกเลิกได้ฟรีทันที</strong>
                    </div>
                  </div>
                </section>

               <section class="profile-bio-wrapper" style="margin-top: 1.25rem; margin-bottom: 1.25rem;">
                  <h2 style="font-size: 13.5px; font-weight: 900; color: #140F22; margin: 0 0 8px 0;">
                    ข้อมูลส่วนตัวของ${escapeHTML(displayName)} — รับงาน${escapeHTML(rawProvinceName)}${hasDistinctZone ? ` ${escapeHTML(primaryZone)}` : ""}
                  </h2>
                  ${naturalDesc}
                </section>

                <!-- กล่องแสดงรีวิวจากผู้ใช้จริง (แสดงผลต่อจากข้อมูลส่วนตัว) -->
                <section id="profile-reviews-section" data-profile-id="${profile.id}" style="margin-top: 1.25rem; margin-bottom: 1.25rem; background: #FFFFFF; border: 1.5px solid rgba(124, 58, 237, 0.15); border-radius: 16px; padding: 14px 16px; box-shadow: 0 2px 8px rgba(124, 58, 237, 0.04);">
                  <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px dashed rgba(124, 58, 237, 0.15); padding-bottom: 10px; margin-bottom: 12px;">
                    <div>
                      <h2 style="font-size: 13.5px; font-weight: 900; color: #18122B; margin: 0; display:flex; align-items:center; gap:6px;"><i class="fas fa-star" style="color:#F59E0B;"></i> รีวิวจากผู้ใช้บริการจริง</h2>
                      <div id="reviewsSummaryText">
                        ${
                          ssrReviewCount > 0
                            ? `
                          <span style="font-size: 11px; color: #64748B;">คะแนนเฉลี่ย <strong style="color: #7C3AED; font-size: 13px;">${ssrReviewAvg}</strong> / 5.0 (${ssrReviewCount} รีวิว)</span>
                        `
                            : `
                          <span style="font-size: 11px; color: #0F766E; font-weight: 700;">✓ ยืนยันตัวตนแล้ว • ร่วมแชร์ประสบการณ์คนแรก</span>
                        `
                        }
                      </div>
                    </div>
                    <button type="button" class="lightbox-write-review-btn" data-action="open-review-modal" data-profile-id="${profile.id}" data-profile-name="${escapeHTML(displayName)}">
                      <i class="fas fa-star" style="font-size:10px;margin-right:4px;"></i>เขียนรีวิว
                    </button>
                  </div>
                  <div id="reviewsListContainer">
                    ${
                      ssrReviewsList.length === 0
                        ? `
                      <p style="font-size: 12px; color: #64748B; text-align: center; margin: 10px 0;">มีประสบการณ์นัดพบกับ${escapeHTML(displayName)}? ร่วมแบ่งปันความประทับใจเป็นคนแรกได้เลยค่ะ ✨</p>
                    `
                        : ssrReviewsList
                            .map((r) => {
                              const rTags = Array.isArray(r.tags) ? r.tags : [];
                              const rStars = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
                              return `
                      <div style="background: #FAF8FD; border: 1.5px solid rgba(124, 58, 237, 0.12); border-radius: 12px; padding: 10px 12px; margin-bottom: 8px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                          <strong style="color: #140F22; font-size: 12.5px;">${escapeHTML(r.reviewer_name || "ผู้ใช้ไม่ประสงค์ออกนาม")}${r.is_verified_booking ? '<span style="color:#047857;font-size:10.5px;font-weight:800;margin-left:6px;background:#ECFDF5;padding:1px 7px;border-radius:100px;">✓ ยืนยันการนัดพบจริง</span>' : ""}</strong>
                          <span style="color: #F59E0B; font-size: 11px; letter-spacing: 1px;">${"★".repeat(rStars)}${"☆".repeat(5 - rStars)}</span>
                        </div>
                        ${
                          rTags.length
                            ? `
                          <div style="display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px;">
                            ${rTags.map((t) => `<span style="background: rgba(124, 58, 237, 0.08); color: #6D28D9; padding: 1px 7px; border-radius: 100px; font-size: 10px; font-weight: 700;">#${escapeHTML(String(t || "").replace(/[\uFE0F\u200D]/g, "").trim())}</span>`).join("")}
                          </div>
                        `
                            : ""
                        }
                        <p style="font-size: 12px; color: #334155; line-height: 1.5; margin: 0 0 6px 0;">${escapeHTML(r.comment || "")}</p>
                        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 10.5px; color: #64748B;">
                          <span>${r.created_at ? new Date(r.created_at).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok" }) : "เมื่อเร็วๆ นี้"}</span>
                          <button type="button" onclick="window.likeHelpfulReview('${escapeHTML(String(r.id))}', this)" style="background: none; border: 1px solid rgba(124, 58, 237, 0.2); border-radius: 100px; padding: 2px 8px; color: #6D28D9; font-size: 10.5px; font-weight: 700; cursor: pointer;">
                            👍 มีประโยชน์ (${Number(r.helpful_count) || 0})
                          </button>
                        </div>
                      </div>
                    `;
                            })
                            .join("")
                    }
                  </div>
                </section>
                
               ${relatedCardsHtml}

                ${faqAccordionHtml}

                </article>
        </main>

        <footer style="text-align: center; padding: 2rem 1rem; color: #64748B; font-size: 11.5px; line-height: 1.6;">
          <p style="margin: 0 0 6px 0;">© ${new Date().getFullYear()} ${CONFIG.BRAND_NAME} - ศูนย์รวมเพื่อนเที่ยวฟิวแฟน ปลอดภัย จ่ายหน้างาน 100%</p>
          <p style="margin: 0 0 6px 0; display: flex; justify-content: center; gap: 12px; flex-wrap: wrap;">
            <a href="/privacy-policy" style="color: #6D28D9; text-decoration: none; font-weight: 700;">นโยบายความเป็นส่วนตัว</a>
            <a href="/about" style="color: #6D28D9; text-decoration: none; font-weight: 700;">เกี่ยวกับเรา &amp; ความปลอดภัย</a>
            <a href="/faq" style="color: #6D28D9; text-decoration: none; font-weight: 700;">คำถามที่พบบ่อย</a>
          </p>
          <div data-nosnippet style="font-size: 10.5px; color: #64748B; max-width: 580px; margin: 12px auto 0 auto; border-top: 1px solid rgba(124, 58, 237, 0.1); padding-top: 10px; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;">
            <span>© FirstModelHub • สื่อกลางข้อมูลเพื่อนเที่ยว ปลอดภัย จ่ายหน้างาน 100%</span>
            <button type="button" data-complaint-target="${escapeHTML(`${displayName} (ID: ${profile.id}) - ${canonicalUrl}`)}" onclick="window.openComplaintModal && window.openComplaintModal(this.getAttribute('data-complaint-target'))" style="background: none; border: none; color: #7C3AED; font-size: 10.5px; font-weight: 700; text-decoration: underline; cursor: pointer; padding: 0;">
              แจ้งปัญหาเกี่ยวกับโปรไฟล์นี้
            </button>
          </div>
        </footer>
    </div>

<script>
      ;(function () {
  if (window.__fmhGuardActive) return;
  window.__fmhGuardActive = true;
  const isFormEl = (el) => Boolean(el && el.closest && el.closest("input, textarea, select, [contenteditable='true']"));
  document.addEventListener("contextmenu", (e) => {
    if (e.target && e.target.tagName === "IMG") { e.preventDefault(); return; }
    if (!isFormEl(e.target)) e.preventDefault();
  }, { passive: false });
  document.addEventListener("dragstart", (e) => {
    if (e.target && e.target.tagName === "IMG") e.preventDefault();
  }, { passive: false });
  document.addEventListener("keydown", (e) => {
    const k = (e.key || "").toUpperCase();
    const ctrl = e.ctrlKey || e.metaKey;
    if (k === "F12") { e.preventDefault(); return false; }
    if (ctrl && e.shiftKey && ["I", "J", "C", "K"].includes(k)) { e.preventDefault(); return false; }
    if (ctrl && ["U", "S"].includes(k)) { e.preventDefault(); return false; }
    if (ctrl && e.altKey && ["I", "J", "C", "U"].includes(k)) { e.preventDefault(); return false; }
  }, { passive: false });
})();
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

      // ✅ ย้ายเข้ามาอยู่ข้างในนี้อย่างถูกต้องแล้ว
      window.__fmhCopyLineId = function(btn, pid) {
        try {
          var raw = (btn.getAttribute("data-line-raw") || "").trim();
          var textToCopy = raw;
          if (/\\/ti\\/p\\/~/i.test(raw)) {
            textToCopy = raw.replace(/^.*\\/ti\\/p\\/~?/i, "");
          } else if (/^https?:\\/\\/page\\.line\\.me\\//i.test(raw)) {
            textToCopy = "@" + raw.replace(/^https?:\\/\\/page\\.line\\.me\\//i, "").replace(/^@+/, "");
          }
          var done = function() {
            window.__fmhTrackLine(pid);
            if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
            btn.innerHTML = "✓ คัดลอกแล้ว";
            clearTimeout(btn._copyTimer);
            btn._copyTimer = setTimeout(function() {
              btn.innerHTML = btn.dataset.origHtml;
            }, 2000);
          };
          var fallbackCopy = function(val) {
            var ta = document.createElement("textarea");
            ta.value = val;
            ta.setAttribute("readonly", "");
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            ta.setSelectionRange(0, 9999);
            try { if (document.execCommand("copy")) done(); } catch (_) {}
            document.body.removeChild(ta);
          };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(textToCopy).then(done).catch(function() {
              fallbackCopy(textToCopy);
            });
          } else {
            fallbackCopy(textToCopy);
          }
        } catch (_) {}
      };
    </script> <!-- ✅ ปิดสคริปต์ครั้งเดียวตรงนี้ตอนจบ -->

    <script type="module" src="/main.js?v=${ASSET_VERSION}"></script>

    <div class="fmh-profile-sticky-bar">
      <div style="display: flex; align-items: center; justify-content: center; gap: 7px;">
        <a href="/go/line?id=${profile.id}" target="_blank" rel="noopener nofollow" class="fmh-btn-line-cta"  onclick="window.__fmhTrackLine('${profile.id}')">
          <i class="fab fa-line" style="font-size: 17px; flex-shrink: 0;"></i>
          <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">ทัก LINE ${escapeHTML(displayName)}</span>
          <span style="font-size: 9.5px; background: rgba(0,0,0,0.14); padding: 2px 6px; border-radius: 100px; font-weight: 700; flex-shrink: 0;">จ่ายหน้างาน</span>
        </a>
        <button type="button" data-line-raw="${escapeHTML(safeLineCopyTarget)}" onclick="window.__fmhCopyLineId(this, '${profile.id}')" style="height: 38px; padding: 0 11px; border-radius: 100px; background: #ECFDF5; border: 1px solid rgba(6, 199, 85, 0.35); color: #059669; font-size: 11px; font-weight: 800; cursor: pointer; flex-shrink: 0; white-space: nowrap;">
          📋 คัดลอก ID
        </button>
        <button type="button" class="fmh-btn-share-icon" data-action="share-profile" data-profile-name="${escapeHTML(displayName)}" data-profile-url="${escapeHTML(canonicalUrl)}" aria-label="แชร์โปรไฟล์" style="width: 38px; height: 38px; border-radius: 50%; background: #F8F6FC; border: 1px solid rgba(124, 58, 237, 0.2); color: #7C3AED; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0;">
          <i class="fas fa-share-alt" style="font-size: 14px;"></i>
        </button>
        <button type="button" class="fmh-save-btn" data-action="toggle-save" data-profile-id="${profile.id}" aria-label="บันทึกรายการโปรด" style="width: 38px; height: 38px;">♥</button>
      </div>
${
  lineId.replace(/\/+$/, "") !== liveAdminLine.replace(/\/+$/, "")
    ? `
      <a href="${escapeHTML(liveAdminLine)}" target="_blank" rel="noopener nofollow" style="text-align: center; color: #475569; font-size: 11.5px; font-weight: 700; text-decoration: none; min-height: 40px; display: flex; align-items: center; justify-content: center; gap: 4px;">
        <i class="fas fa-headset" style="color: #7C3AED;"></i>
        <span>ทักน้องไม่ตอบ? <span style="color: #6D28D9; text-decoration: underline;">ติดต่อแอดมินช่วยเช็กคิวทันที (ฟรี)</span></span>
      </a>`
    : ""
}
    </div>
<div id="fmhReviewModal" class="fmh-review-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="reviewModalTitle" aria-hidden="true" inert style="display: none;" data-nosnippet>
  <div class="fmh-review-modal-box">
    <div class="fmh-review-sheet-handle" aria-hidden="true"></div>
    <div class="fmh-review-modal-header">
      <div>
        <h3 id="reviewModalTitle" style="font-size: 16px; font-weight: 900; color: #140F22; margin: 0;">✍️ เขียนรีวิวให้ <span id="reviewTargetName" style="color: #7C3AED;">${escapeHTML(displayName)}</span></h3>
        <p style="font-size: 11.5px; color: #64748B; margin: 2px 0 0 0;">ความคิดเห็นจะแสดงผลหลังผ่านการตรวจสอบค่ะ</p>
      </div>
      <button type="button" onclick="window.closeReviewModal()" class="sheet-close-btn" aria-label="ปิดหน้าต่างเขียนรีวิว"><i class="fas fa-times" aria-hidden="true"></i></button>
    </div>
    <div id="reviewFormBody" class="fmh-review-modal-body">
      <div id="reviewVerifiedBanner" style="display: none; background: #ECFDF5; border: 1px solid rgba(5, 150, 105, 0.3); color: #065F46; border-radius: 12px; padding: 8px 12px; font-size: 11.5px; font-weight: 800; text-align: center;">
        ✓ ลิงก์ยืนยันการนัดพบจริง — รีวิวนี้จะได้รับป้ายยืนยัน
      </div>
      <div class="fmh-review-rating-card">
        <div style="font-size: 12.5px; font-weight: 800; color: #1E1B4B;">ความประทับใจโดยรวม</div>
        <div id="reviewStarPicker" class="fmh-review-stars-row" role="radiogroup" aria-label="ให้คะแนน 1 ถึง 5 ดาว">
          <button type="button" class="fmh-review-star-btn is-lit" role="radio" aria-checked="false" aria-label="1 ดาว" data-star="1" onclick="window.selectReviewStar(1)">★</button>
          <button type="button" class="fmh-review-star-btn is-lit" role="radio" aria-checked="false" aria-label="2 ดาว" data-star="2" onclick="window.selectReviewStar(2)">★</button>
          <button type="button" class="fmh-review-star-btn is-lit" role="radio" aria-checked="false" aria-label="3 ดาว" data-star="3" onclick="window.selectReviewStar(3)">★</button>
          <button type="button" class="fmh-review-star-btn is-lit" role="radio" aria-checked="false" aria-label="4 ดาว" data-star="4" onclick="window.selectReviewStar(4)">★</button>
          <button type="button" class="fmh-review-star-btn is-lit" role="radio" aria-checked="true" aria-label="5 ดาว" data-star="5" onclick="window.selectReviewStar(5)">★</button>
        </div>
        <div id="reviewMoodLabel" class="fmh-review-mood-badge">ประทับใจมาก ตรงปกสุดๆ 😍</div>
        <input type="hidden" id="reviewStarValue" value="5">
      </div>
      <div>
        <div class="fmh-review-field-label">
          <span>จุดเด่นที่ประทับใจ</span>
          <span style="font-size: 11px; color: #64748B; font-weight: 600;">เลือกได้หลายข้อ</span>
        </div>
        <div class="fmh-review-tags-picker" id="reviewTagsPicker">
          <button type="button" class="rev-tag-pill active" data-tag="ตรงปก 100%" aria-pressed="true" onclick="this.classList.toggle('active'); this.setAttribute('aria-pressed', String(this.classList.contains('active')));">✦ ตรงปก 100%</button>
          <button type="button" class="rev-tag-pill active" data-tag="ฟิวแฟนดีมาก" aria-pressed="true" onclick="this.classList.toggle('active'); this.setAttribute('aria-pressed', String(this.classList.contains('active')));">💖 ฟิวแฟนดีมาก</button>
          <button type="button" class="rev-tag-pill" data-tag="ตรงเวลา" aria-pressed="false" onclick="this.classList.toggle('active'); this.setAttribute('aria-pressed', String(this.classList.contains('active')));">⏰ ตรงเวลา</button>
          <button type="button" class="rev-tag-pill" data-tag="เอาใจเก่ง" aria-pressed="false" onclick="this.classList.toggle('active'); this.setAttribute('aria-pressed', String(this.classList.contains('active')));">🥰 เอาใจเก่ง</button>
          <button type="button" class="rev-tag-pill" data-tag="คุยสนุก" aria-pressed="false" onclick="this.classList.toggle('active'); this.setAttribute('aria-pressed', String(this.classList.contains('active')));">💬 คุยสนุก</button>
          <button type="button" class="rev-tag-pill" data-tag="จ่ายหน้างานจริง" aria-pressed="false" onclick="this.classList.toggle('active'); this.setAttribute('aria-pressed', String(this.classList.contains('active')));">🛡️ จ่ายหน้างานจริง</button>
        </div>
      </div>
      <div>
        <label for="reviewCommentText" class="fmh-review-field-label">
          <span>เล่าประสบการณ์ของคุณ</span>
          <span id="reviewCharCount" style="font-size: 11px; color: #64748B; font-weight: 600;">0 / 400</span>
        </label>
        <textarea id="reviewCommentText" maxlength="400" rows="3" placeholder="เช่น ความตรงปก การเทคแคร์ บรรยากาศการนัดพบ (งดใส่เบอร์โทร ลิงก์ หรือ ID LINE นะคะ)..." class="fmh-review-textarea"></textarea>
      </div>
      <div>
        <label class="fmh-review-anon-row">
          <span style="font-size: 13px; font-weight: 700; color: #1E1B4B;">🕵️ ส่งรีวิวแบบไม่ระบุชื่อ (แนะนำ)</span>
          <input type="checkbox" id="reviewIsAnon" checked onchange="window.syncReviewAnonState()" style="width: 18px; height: 18px; accent-color: #7C3AED; cursor: pointer;">
        </label>
        <div id="reviewUserNameWrap" class="fmh-review-name-wrap" style="display: none;">
          <input type="text" id="reviewUserName" maxlength="30" placeholder="ระบุชื่อเล่นของคุณ (เช่น คุณเอ, พี่บอย)" class="fmh-review-name-input" disabled>
        </div>
      </div>
      <div id="reviewFormFeedback" class="fmh-review-feedback" role="alert"></div>
      <button type="button" id="submitReviewBtn" onclick="window.sendReviewData()" class="fmh-review-submit-btn">ส่งรีวิวเลย ✨</button>
    </div>
    <div id="reviewSuccessView" class="fmh-review-success-box">
      <div style="width: 58px; height: 58px; border-radius: 50%; background: #ECFDF5; color: #0F766E; font-size: 28px; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 12px;">✓</div>
      <h4 style="font-size: 17px; font-weight: 900; color: #140F22; margin: 0 0 6px 0;">ส่งรีวิวเรียบร้อยแล้วค่ะ!</h4>
      <p style="font-size: 13px; color: #475569; line-height: 1.6; margin: 0 0 18px 0;">ขอบคุณที่ร่วมแบ่งปันประสบการณ์นะคะ แอดมินกำลังตรวจสอบความเรียบร้อยก่อนนำขึ้นแสดงผลค่ะ</p>
      <button type="button" onclick="window.closeReviewModal()" class="fmh-review-submit-btn" style="background: linear-gradient(135deg, #0F766E 0%, #047857 100%); box-shadow: 0 6px 16px rgba(13, 148, 136, 0.28);">ปิดหน้าต่าง</button>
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
    
<div id="fmhComplaintModal" role="dialog" aria-modal="true" aria-labelledby="complaintModalTitle" style="display: none; position: fixed; inset: 0; z-index: 99999; background: rgba(15, 23, 42, 0.72); backdrop-filter: blur(4px); align-items: center; justify-content: center; padding: 12px;">
  <div style="background: #FFFFFF; border-radius: 20px; width: 100%; max-width: 520px; max-height: 90vh; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 24px 60px rgba(0,0,0,0.35); border: 1.5px solid rgba(124, 58, 237, 0.25);">
    <div style="padding: 14px 18px; background: linear-gradient(135deg, #1E1B4B 0%, #881337 100%); color: #FFFFFF; display: flex; align-items: center; justify-content: space-between; gap: 10px;">
      <div>
        <h3 id="complaintModalTitle" style="margin: 0; font-size: 15px; font-weight: 900;">🛡️ ยื่นเรื่องร้องเรียน &amp; ยืนยันตัวตน</h3>
        <p style="margin: 2px 0 0 0; font-size: 11px; color: #FECDD3;">ข้อมูลตัวตนและหลักฐานจะถูกเก็บเป็นความลับเพื่อการตรวจสอบเท่านั้น</p>
      </div>
      <button type="button" onclick="window.closeComplaintModal && window.closeComplaintModal()" aria-label="ปิดหน้าต่าง" style="width: 32px; height: 32px; border-radius: 50%; border: 1px solid rgba(255,255,255,0.25); background: rgba(255,255,255,0.12); color: #FFFFFF; font-size: 16px; font-weight: 800; cursor: pointer;">✕</button>
    </div>

    <div id="complaintFormBody" style="padding: 16px 18px; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; text-align: left; font-size: 12.5px; color: #1E293B;">
      <div style="background: #FFF1F2; border: 1px solid #FECDD3; border-radius: 10px; padding: 9px 11px; font-size: 11px; color: #881337; line-height: 1.55;">
        <strong>คำเตือนทางกฎหมาย:</strong> ผู้ที่แจ้งข้อมูลอันเป็นเท็จหรือกลั่นแกล้งให้เว็บไซต์เสียหาย (รวมถึงการแจ้งเท็จผ่าน Google หรือบุคคลที่สาม) จะถูกบันทึกข้อมูล IP/หลักฐานเพื่อดำเนินคดีตามกฎหมายอย่างถึงที่สุด
      </div>

      <div>
        <label for="cmpCategory" style="display: block; font-weight: 800; margin-bottom: 4px; color: #140F22;">1. หัวข้อปัญหาที่ต้องการแจ้ง <span style="color: #E11D48;">*</span></label>
        <select id="cmpCategory" style="width: 100%; padding: 9px 11px; border-radius: 10px; border: 1.5px solid #CBD5E1; font-size: 12.5px; font-family: inherit; background: #FFFFFF; color: #140F22;">
          <option value="">-- กรุณาเลือกหัวข้อปัญหา --</option>
          <option value="ขอให้นำรูปภาพออก / แอบอ้างรูปภาพหรือตัวตน">ขอให้นำรูปภาพออก / แอบอ้างรูปภาพหรือตัวตน</option>
          <option value="ร้องเรียนเนื้อหา / รีวิวหมิ่นประมาทหรือข้อมูลเท็จ">ร้องเรียนเนื้อหา / รีวิวหมิ่นประมาทหรือข้อมูลเท็จ</option>
          <option value="แจ้งพบน้องเรียกเก็บมัดจำ / ค่ารถล่วงหน้า">แจ้งพบน้องเรียกเก็บมัดจำ / ค่ารถล่วงหน้า</option>
          <option value="แจ้งละเมิดลิขสิทธิ์ (รูปภาพ / โลโก้ / ข้อความ)">แจ้งละเมิดลิขสิทธิ์ (รูปภาพ / โลโก้ / ข้อความ)</option>
          <option value="แจ้งปัญหาอื่นๆ / ยื่นหลักฐานโต้แย้ง">แจ้งปัญหาอื่นๆ / ยื่นหลักฐานโต้แย้ง</option>
        </select>
      </div>

      <div>
        <label for="cmpTarget" style="display: block; font-weight: 800; margin-bottom: 4px; color: #140F22;">2. ชื่อโปรไฟล์ หรือลิงก์หน้าเว็บที่เกี่ยวข้อง <span style="color: #E11D48;">*</span></label>
        <input type="text" id="cmpTarget" maxlength="250" placeholder="เช่น น้อง... หรือ https://firstmodelhub.com/sideline/..." style="width: 100%; padding: 9px 11px; border-radius: 10px; border: 1.5px solid #CBD5E1; font-size: 12.5px; font-family: inherit; box-sizing: border-box;">
      </div>

      <div>
        <label for="cmpDesc" style="display: block; font-weight: 800; margin-bottom: 4px; color: #140F22;">3. รายละเอียดข้อเท็จจริงและสิ่งที่ต้องการให้แก้ไข <span style="color: #E11D48;">*</span></label>
        <textarea id="cmpDesc" rows="3" maxlength="2000" placeholder="อธิบายเหตุการณ์ วันเวลา และรายละเอียดที่สามารถตรวจสอบได้จริง (อย่างน้อย 15 ตัวอักษร)..." style="width: 100%; padding: 9px 11px; border-radius: 10px; border: 1.5px solid #CBD5E1; font-size: 12.5px; font-family: inherit; box-sizing: border-box; resize: vertical;"></textarea>
      </div>

      <div>
        <label for="cmpEvidenceFiles" style="display: block; font-weight: 800; margin-bottom: 4px; color: #140F22;">4. แนบรูปภาพหลักฐานยืนยันความจริง (บังคับ 1–4 รูป) <span style="color: #E11D48;">*</span></label>
        <input type="file" id="cmpEvidenceFiles" accept="image/png,image/jpeg,image/webp,image/jpg" multiple onchange="window.handleComplaintFilesChange && window.handleComplaintFilesChange(this)" style="width: 100%; padding: 8px; border-radius: 10px; border: 1.5px dashed #7C3AED; background: #FAF5FF; font-size: 12px; box-sizing: border-box;">
        <p style="margin: 4px 0 0 0; font-size: 10.5px; color: #64748B;">รองรับภาพแชต, สลิป, หลักฐานยืนยันเจ้าของรูป (JPG/PNG/WEBP ไม่เกิน 8 MB ต่อรูป)</p>
        <div id="cmpFilePreviewList" style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px;"></div>
      </div>

      <div style="background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 12px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px;">
        <strong style="font-size: 12px; color: #140F22;">5. ยืนยันตัวตน &amp; ช่องทางติดต่อกลับที่ติดต่อได้จริง (เก็บเป็นความลับ)</strong>
        <div>
          <label for="cmpReporterName" style="display: block; font-weight: 700; font-size: 11.5px; margin-bottom: 3px;">ชื่อ-นามสกุลจริง หรือชื่อที่ใช้ยืนยันตัวตน <span style="color: #E11D48;">*</span></label>
          <input type="text" id="cmpReporterName" maxlength="100" placeholder="ระบุชื่อจริง / ชื่อผู้ติดต่อ" style="width: 100%; padding: 8px 10px; border-radius: 8px; border: 1.5px solid #CBD5E1; font-size: 12px; font-family: inherit; box-sizing: border-box;">
        </div>
        <div style="display: grid; grid-template-columns: 120px 1fr; gap: 8px;">
          <div>
            <label for="cmpContactChannel" style="display: block; font-weight: 700; font-size: 11.5px; margin-bottom: 3px;">ช่องทาง <span style="color: #E11D48;">*</span></label>
            <select id="cmpContactChannel" style="width: 100%; padding: 8px; border-radius: 8px; border: 1.5px solid #CBD5E1; font-size: 12px; font-family: inherit; background: #FFFFFF;">
              <option value="phone">เบอร์โทร</option>
              <option value="line">Line ID</option>
              <option value="email">อีเมล</option>
            </select>
          </div>
          <div>
            <label for="cmpContactValue" style="display: block; font-weight: 700; font-size: 11.5px; margin-bottom: 3px;">ข้อมูลติดต่อกลับ <span style="color: #E11D48;">*</span></label>
            <input type="text" id="cmpContactValue" maxlength="150" placeholder="เช่น 08xxxxxxxx / ID Line / อีเมล" style="width: 100%; padding: 8px 10px; border-radius: 8px; border: 1.5px solid #CBD5E1; font-size: 12px; font-family: inherit; box-sizing: border-box;">
          </div>
        </div>
      </div>

      <label style="display: flex; align-items: flex-start; gap: 8px; font-size: 11.5px; color: #334155; cursor: pointer; line-height: 1.5;">
        <input type="checkbox" id="cmpAcceptTerms" style="margin-top: 3px; width: 16px; height: 16px; accent-color: #BE123C; flex-shrink: 0;">
        <span>ข้าพเจ้ายืนยันว่าข้อมูล ตัวตน ช่องทางติดต่อ และรูปภาพหลักฐานที่ส่งมานี้<strong>เป็นความจริงทุกประการ</strong> หากเป็นการแจ้งเท็จหรือกลั่นแกล้ง ข้าพเจ้ายินยอมรับผิดชอบตามกฎหมายทั้งหมด</span>
      </label>

      <div id="cmpFeedbackBox" style="display: none; padding: 9px 11px; border-radius: 10px; font-size: 12px; font-weight: 700;"></div>

      <button type="button" id="cmpSubmitBtn" onclick="window.submitComplaintForm && window.submitComplaintForm()" style="width: 100%; padding: 12px; border: none; border-radius: 100px; background: linear-gradient(135deg, #7C3AED 0%, #BE123C 100%); color: #FFFFFF; font-size: 13px; font-weight: 900; cursor: pointer; box-shadow: 0 6px 16px rgba(190, 18, 60, 0.25);">
        ส่งเรื่องร้องเรียนและบันทึกหลักฐาน
      </button>
    </div>

    <div id="complaintSuccessView" style="display: none; padding: 24px 20px; text-align: center; font-size: 13px; color: #1E293B;">
      <div style="width: 56px; height: 56px; border-radius: 50%; background: #ECFDF5; color: #059669; font-size: 26px; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 10px;">✓</div>
      <h4 style="margin: 0 0 6px 0; font-size: 16px; font-weight: 900; color: #140F22;">บันทึกคำร้องและหลักฐานเรียบร้อยแล้ว</h4>
      <p style="margin: 0 0 12px 0; font-size: 12px; color: #475569;">รหัสเคสอ้างอิงของคุณคือ <strong id="cmpTicketCodeOut" style="color: #7C3AED; font-size: 14px;">-</strong><br>ทีมผู้ดูแลจะตรวจสอบข้อเท็จจริงและติดต่อกลับตามช่องทางที่คุณระบุไว้</p>
      <div id="cmpSummaryOut" style="text-align: left; background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 12px; padding: 10px 12px; font-size: 11.5px; color: #334155; margin-bottom: 14px; line-height: 1.6;"></div>
      <button type="button" onclick="window.closeComplaintModal && window.closeComplaintModal()" style="width: 100%; padding: 11px; border: none; border-radius: 100px; background: #0F766E; color: #FFFFFF; font-size: 13px; font-weight: 800; cursor: pointer;">ปิดหน้าต่าง</button>
    </div>
  </div>
</div>
</body>
</html>`;

    const responseHeaders = buildHtmlHeaders({
      "Cache-Control": isForceRefresh ? "no-store" : "public, max-age=0, s-maxage=86400, stale-while-revalidate=86400",
      "Netlify-CDN-Cache-Control": isForceRefresh ? "no-store" : "public, s-maxage=86400, stale-while-revalidate=86400",
      "Netlify-Vary": "query=refresh",
      "ETag": `"${GLOBAL_PROFILE_VERSION}-${profile.id}-${clampedDate.getTime()}"`,
      ...(!allowIndexing ? { "X-Robots-Tag": isLocal ? "noindex, nofollow" : "noindex, follow" } : {})
    });

    const cleanHtmlResponse = htmlResponse.replace(/\u0E4D+([\u0E48-\u0E4B]?)\u0E32/g, "$1\u0E33");
    if (!isForceRefresh) {
      setSafeProfileCache(cacheKey, { html: cleanHtmlResponse, headers: responseHeaders, version: GLOBAL_PROFILE_VERSION });
    }
    return new Response(method === "HEAD" ? null : cleanHtmlResponse, { headers: responseHeaders });
  } catch (err) {
    console.error("Profile rendering error:", err);
    return context.next();
  }
};

export const config = {
  cache: "manual"
};
