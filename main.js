/* FirstModelHub Core JS Bundle (v_luxe_2027_pro10) */
function parseRateToNumber(rate) {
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
  if (num < 100) return num * 100;
  if (num < 500) return num * 10;
  return num;
}
window.parseRateToNumber = parseRateToNumber;

window.__setLayerA11y = function(el, isOpen) {
  if (!el) return;
  if (isOpen) {
    el.removeAttribute("inert");
    el.setAttribute("aria-hidden", "false");
  } else {
    if (el.contains(document.activeElement) && typeof document.activeElement.blur === "function") {
      document.activeElement.blur();
    }
    el.setAttribute("aria-hidden", "true");
    el.setAttribute("inert", "");
  }
};


function updateLiveRelativeTimestamps() {
  const elements = document.querySelectorAll("time.fmh-relative-time");
  if (!elements || elements.length === 0) return;
  const isEN = (document.documentElement.lang || "").toLowerCase().startsWith("en") || /(?:^\/en(?:\/|$)|-en(?=\/|\.|$))/i.test(window.location.pathname);
  const now = Date.now();
  elements.forEach((el) => {
    const dt = el.getAttribute("datetime");
    if (!dt) return;
    const time = new Date(dt).getTime();
    if (isNaN(time)) return;
    const diffMin = Math.floor((now - time) / (1000 * 60));
    let text = isEN ? "Today" : "วันนี้";
    if (diffMin < 5) text = isEN ? "Active just now" : "ออนไลน์เมื่อสักครู่";
    else if (diffMin < 60) text = isEN ? `Updated ${Math.max(1, diffMin)} mins ago` : `อัปเดตเมื่อ ${Math.max(1, diffMin)} นาทีที่แล้ว`;
    else {
      const diffHours = Math.floor(diffMin / 60);
      if (diffHours < 24) text = isEN ? `Updated ${diffHours} hrs ago` : `อัปเดตเมื่อ ${diffHours} ชั่วโมงที่แล้ว`;
      else {
        const diffDays = Math.floor(diffHours / 24);
        if (diffDays === 1) text = isEN ? "Updated yesterday" : "อัปเดตเมื่อวานนี้";
        else if (diffDays < 7) text = isEN ? `Updated ${diffDays} days ago` : `อัปเดตเมื่อ ${diffDays} วันที่แล้ว`;
        else text = isEN
          ? `Updated ${new Date(time).toLocaleDateString("en-US", { day: "numeric", month: "short" })}`
          : `อัปเดตเมื่อ ${new Date(time).toLocaleDateString("th-TH", { day: "numeric", month: "short" })}`;
      }
    }
    if (el.textContent !== text) el.textContent = text;
  });
}


const SUPABASE_REST_URL = "https://zxetzqwjaiumqhrpumln.supabase.co/rest/v1";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp4ZXR6cXdqYWl1bXFocnB1bWxuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE2MTMzMTIsImV4cCI6MjA4NzE4OTMxMn0.ZNJq1fF51rlKnfvIw-AZ65R1OpCmgA3-CkE2OtxpaX4";
const PROFILE_SELECT_COLS = "id,slug,name,person_key,imagePath,galleryPaths,provinceKey,provinceThai,location,description,quote,rate,age,height,weight,stats,likes,likes_count,rating_avg,review_count,availability,isfeatured,verified,styleTags,active,created_at,updated_at,image_updated_at";

async function fetchSupabaseRest(endpoint) {
  try {
    const res = await fetch(`${SUPABASE_REST_URL}/${endpoint}`, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`
      }
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    console.warn("Supabase REST fallback:", e);
    return null;
  }
}

async function fetchAllSupabaseProfiles(maxRows = 5000) {
  try {
    const apiRes = await fetch(`/api/profiles-search?limit=${maxRows}`);
    if (apiRes.ok) {
      const payload = await apiRes.json();
      if (Array.isArray(payload?.profiles) && payload.profiles.length > 0 && (!window.totalProfilesCount || payload.profiles.length >= window.totalProfilesCount || payload.profiles.length < 500)) {
        return payload.profiles;
      }
    }
  } catch (_) {}

  const allRows = [];
  const pageSize = 1000;
  for (let offset = 0; offset < maxRows; offset += pageSize) {
    try {
      const res = await fetch(
        `${SUPABASE_REST_URL}/profiles?select=${PROFILE_SELECT_COLS}&active=eq.true&order=isfeatured.desc.nullslast,created_at.desc.nullslast,id.desc&limit=${pageSize}&offset=${offset}`,
        { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }
      );
      if (!res.ok) break;
      const chunk = await res.json();
      if (!Array.isArray(chunk) || chunk.length === 0) break;
      allRows.push(...chunk);
      if (chunk.length < pageSize) break;
    } catch (_) {
      break;
    }
  }
  return allRows;
}

(function () {
  "use strict";

  const DEFAULT_FALLBACK_IMG = "https://firstmodelhub.com/images/firstmodelhub.webp";

  const isEN = document.documentElement.lang === "en" || window.location.pathname.includes("-en");
  const PROVINCE_EN_MAP = {
    chiangmai: "Chiang Mai",
    chiangrai: "Chiang Rai",
    lampang: "Lampang",
    lamphun: "Lamphun",
    phitsanulok: "Phitsanulok",
    bangkok: "Bangkok",
    chonburi: "Chonburi / Pattaya",
    "khon-kaen": "Khon Kaen",
    khonkaen: "Khon Kaen",
    phuket: "Phuket",
    udonthani: "Udon Thani",
    ayutthaya: "Ayutthaya",
    korat: "Nakhon Ratchasima",
    songkhla: "Hat Yai / Songkhla",
    suratthani: "Surat Thani / Samui",
    national: "Nationwide (Thailand)"
  };

  const SEO_PROVINCES_DATA = {
    chiangmai: { zones: ["นิมมาน", "เจ็ดยอด", "สันติธรรม", "ช้างเผือก", "หลัง มช.", "คูเมือง", "แม่โจ้", "พายัพ", "เซ็นทรัลเฟส", "สนามบินเชียงใหม่", "แม่ริม", "หางดง", "สันกำแพง"] },
    bangkok: { zones: ["สุขุมวิท", "รัชดา", "ห้วยขวาง", "ลาดพร้าว", "ทองหล่อ", "เอกมัย", "สาทร", "สีลม", "บางนา", "รามอินทรา", "พระราม 9", "อารีย์"] },
    chonburi: { zones: ["พัทยา", "พัทยากลาง", "พัทยาใต้", "หาดจอมเทียน", "บางแสน", "ศรีราชา", "ตัวเมืองชลบุรี", "อมตะนคร", "แหลมฉบัง", "บ่อวิน"] },
    phuket: { zones: ["ตัวเมืองภูเก็ต", "ป่าตอง", "กะทู้", "ฉลอง", "กะรน", "กะตะ", "บางเทา", "ราไวย์", "กมลา"] },
    "khon-kaen": { zones: ["ในตัวเมืองขอนแก่น", "กังสดาล", "หลัง มข.", "เซ็นทรัลขอนแก่น", "บึงแก่นนคร", "ม.ภาค"] },
    khonkaen: { zones: ["ในตัวเมืองขอนแก่น", "กังสดาล", "หลัง มข.", "เซ็นทรัลขอนแก่น", "บึงแก่นนคร", "ม.ภาค"] },
    chiangrai: { zones: ["ตัวเมืองเชียงราย", "บ้านดู่", "หน้า มฟล."] },
    udonthani: { zones: ["ตัวเมืองอุดร", "UD Town", "หนองประจักษ์", "เซ็นทรัลอุดร"] },
    lampang: { zones: ["ตัวเมืองลำปาง"] },
    lamphun: { zones: ["ตัวเมืองลำพูน", "นิคมลำพูน", "เวียงยอง", "ป่าซาง", "เหมืองง่า", "บ้านกลาง"] },
    phitsanulok: { zones: ["ตัวเมืองพิษณุโลก", "รอบ มน.", "ท่าโพธิ์", "สมอแข", "ท็อปแลนด์", "เซ็นทรัลพิษณุโลก"] },
    ayutthaya: { zones: ["โรจนะ", "ตัวเมืองอยุธยา", "บางปะอิน", "ประตูชัย", "เสนา"] },
    korat: { zones: ["ในเมืองโคราช", "เซ็นทรัลโคราช", "เดอะมอลล์โคราช", "มทส.", "จอหอ", "ปากช่อง", "เขาใหญ่"] },
    songkhla: { zones: ["ตัวเมืองหาดใหญ่", "คอหงส์", "ม.อ.หาดใหญ่", "ลีการ์เดนส์", "ด่านนอก", "ตัวเมืองสงขลา"] },
    suratthani: { zones: ["ตัวเมืองสุราษฎร์", "เกาะสมุย", "เฉวง", "ละไม", "บ่อผุด", "เกาะพะงัน"] },
    national: { zones: ["เชียงใหม่", "กรุงเทพฯ", "ชลบุรี", "ภูเก็ต", "ขอนแก่น", "อุดรธานี", "เชียงราย", "ลำปาง"] }
  };

const ZONE_SLUG_MAP = {
    "nimman": "นิมมาน", "nimmanhaemin": "นิมมาน",
    "jedyod": "เจ็ดยอด", "jed-yod": "เจ็ดยอด",
    "santitham": "สันติธรรม",
    "changphueak": "ช้างเผือก", "changphuak": "ช้างเผือก",
    "cmu": "หลัง มช.", "langmor": "หลัง มช.", "lang-mor": "หลัง มช.",
    "front-cmu": "หน้า มช.", "namor": "หน้า มช.", "na-mor": "หน้า มช.",
    "kumueang": "คูเมือง", "ku-mueang": "คูเมือง",
    "thapae": "ท่าแพ", "tha-phae": "ท่าแพ",
    "huaykaew": "ห้วยแก้ว", "huay-kaew": "ห้วยแก้ว",
    "ruamchok": "รวมโชค", "ruam-chok": "รวมโชค",
    "sansai": "สันทราย", "san-sai": "สันทราย",
    "maejo": "แม่โจ้", "mae-jo": "แม่โจ้",
    "payap": "พายัพ",
    "centralfest": "เซ็นทรัลเฟส", "centralfestival": "เซ็นทรัลเฟส",
    "airport-cnx": "สนามบินเชียงใหม่", "cnx-airport": "สนามบินเชียงใหม่",
    "maerim": "แม่ริม", "mae-rim": "แม่ริม",
    "hangdong": "หางดง", "hang-dong": "หางดง",
    "sankamphaeng": "สันกำแพง", "saraphi": "สารภี", "doisaket": "ดอยสะเก็ด",
    "sukhumvit": "สุขุมวิท", "ratchada": "รัชดา", "huaikhwang": "ห้วยขวาง", "huai-khwang": "ห้วยขวาง",
    "ladprao": "ลาดพร้าว", "thonglor": "ทองหล่อ", "thong-lor": "ทองหล่อ",
    "ekkamai": "เอกมัย", "ekamai": "เอกมัย",
    "sathorn": "สาทร", "silom": "สีลม", "bangna": "บางนา", "bang-na": "บางนา",
    "ramintra": "รามอินทรา", "rama9": "พระราม 9", "rama-9": "พระราม 9", "ari": "อารีย์",
    "pattaya": "พัทยา", "pattaya-klang": "พัทยากลาง", "pattaya-tai": "พัทยาใต้",
    "jomtien": "หาดจอมเทียน", "hat-jomtien": "หาดจอมเทียน",
    "bangsaen": "บางแสน", "bang-saen": "บางแสน",
    "sriracha": "ศรีราชา", "sri-racha": "ศรีราชา", "mueang-chonburi": "ตัวเมืองชลบุรี",
    "amata": "อมตะนคร", "amatanakorn": "อมตะนคร", "laemchabang": "แหลมฉบัง", "bowin": "บ่อวิน",
    "mueang-phuket": "ตัวเมืองภูเก็ต", "patong": "ป่าตอง", "kathu": "กะทู้", "chalong": "ฉลอง",
    "karon": "กะรน", "kata": "กะตะ", "bangtao": "บางเทา", "bang-tao": "บางเทา",
    "rawai": "ราไวย์", "cherngtalay": "เชิงทะเล", "choeng-thale": "เชิงทะเล",
    "kamala": "กมลา", "phuket-airport": "สนามบินภูเก็ต",
    "mueang-khonkaen": "ในตัวเมืองขอนแก่น", "kangsadan": "กังสดาล",
    "kku": "หลัง มข.", "langmor-kku": "หลัง มข.", "lang-mor-kku": "หลัง มข.",
    "kku-front": "หน้า มข.", "namor-kku": "หน้า มข.",
    "nonmuang": "โนนม่วง", "non-muang": "โนนม่วง",
    "central-khonkaen": "เซ็นทรัลขอนแก่น", "buengkaennakhon": "บึงแก่นนคร",
    "m-phak-area": "ม.ภาค", "m-phak": "ม.ภาค", "mittraphap": "ถนนมิตรภาพ", "sila": "ศิลา",
    "mueang-chiangrai": "ตัวเมืองเชียงราย",
    "baandu": "บ้านดู่", "ban-du": "บ้านดู่",
    "mfu": "หน้า มฟล.", "na-mfu": "หน้า มฟล.", "mae-fah-luang": "หน้า มฟล.",
    "clock-tower": "หอนาฬิกา", "hor-nalika": "หอนาฬิกา", "night-bazaar": "ไนท์บาซาร์",
    "den-ha": "เด่นห้า", "rop-wiang": "รอบเวียง", "rim-kok": "ริมกก",
    "chiangrai-airport": "สนามบินเชียงราย", "maesai": "แม่สาย", "mae-sai": "แม่สาย",
    "mueang-lampang": "ตัวเมืองลำปาง", "suan-dok": "สวนดอก", "rop-wiang-lampang": "รอบเวียง",
    "lpru": "ม.ราชภัฏลำปาง", "rajabhat-lampang": "ม.ราชภัฏลำปาง",
    "sob-tui": "สบตุ๋ย", "sobtui": "สบตุ๋ย",
    "central-lampang": "เซ็นทรัลลำปาง", "atsavin": "อัศวิน", "kad-kong-ta": "กาดกองต้า", "ko-kha": "เกาะคา",
    "mueang-lamphun": "ตัวเมืองลำพูน", "nikom-lamphun": "นิคมลำพูน", "wiang-yong": "เวียงยอง",
    "pa-sang": "ป่าซาง", "mueang-nga": "เหมืองง่า", "ban-klang": "บ้านกลาง",
    "mueang-phitsanulok": "ตัวเมืองพิษณุโลก", "nu": "รอบ มน.", "rop-nu": "รอบ มน.",
    "tha-pho": "ท่าโพธิ์", "samo-khae": "สมอแข", "topland": "ท็อปแลนด์", "central-phitsanulok": "เซ็นทรัลพิษณุโลก",
    "mueang-udon": "ตัวเมืองอุดร", "udtown": "UD Town", "ud-town": "UD Town",
    "nongprajak": "หนองประจักษ์", "nong-prajak": "หนองประจักษ์", "central-udon": "เซ็นทรัลอุดร",
    "ban-chan": "บ้านจาน", "pho-si": "โพศรี", "thung-si-mueang": "ทุ่งศรีเมือง",
    "nong-sim": "หนองสิม", "rangsina": "ตลาดรังษิณา", "high-tech": "สี่แยกไฮเทค",
    "rojana": "โรจนะ", "mueang-ayutthaya": "ตัวเมืองอยุธยา", "bang-pa-in": "บางปะอิน",
    "pratu-chai": "ประตูชัย", "sena": "เสนา",
    "mueang-korat": "ในเมืองโคราช", "central-korat": "เซ็นทรัลโคราช", "themall-korat": "เดอะมอลล์โคราช",
    "sut": "มทส.", "suranaree": "มทส.", "joho": "จอหอ", "pakchong": "ปากช่อง", "khaoyai": "เขาใหญ่",
    "hatyai": "ตัวเมืองหาดใหญ่", "mueang-hatyai": "ตัวเมืองหาดใหญ่", "hat-yai": "ตัวเมืองหาดใหญ่", "kho-hong": "คอหงส์",
    "psu": "ม.อ.หาดใหญ่", "lee-gardens": "ลีการ์เดนส์", "dannok": "ด่านนอก", "mueang-songkhla": "ตัวเมืองสงขลา",
    "mueang-surat": "ตัวเมืองสุราษฎร์", "samui": "เกาะสมุย", "koh-samui": "เกาะสมุย",
    "chaweng": "เฉวง", "lamai": "ละไม", "bophut": "บ่อผุด", "phangan": "เกาะพะงัน"
  };

  const appState = {
    rawList: [],
    rawProfileById: new Map(),
    rawProfileBySlug: new Map(),
    normalizedCount: 0,
    isNormalizedAll: false,
    allProfiles: [],
    profileById: new Map(),
    profileBySlug: new Map(),
    provincesMap: new Map(),
    currentProfileSlug: null,
    isFetching: false,
    currentFilters: null,
    filteredProfiles: [],
    activePillTag: "all",
    renderId: 0
  };

  const domCache = {};
  
  function triggerHaptic(type = "light") {
  if (typeof navigator !== "undefined" && "vibrate" in navigator && (navigator.maxTouchPoints > 0 || "ontouchstart" in window)) {
    try {
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      if (type === "light") navigator.vibrate(10);
      else if (type === "medium") navigator.vibrate(15);
      else if (type === "success") navigator.vibrate([10, 40, 15]);
    } catch (_) {}
  }
}

  window.triggerHaptic = triggerHaptic;

  window.shareProfile = async function (name, profileUrl) {
  const shareTargetUrl = profileUrl || window.location.href;
  const shareData = { title: `${name} | FirstModelHub`, url: shareTargetUrl };

  if (typeof triggerHaptic === "function") triggerHaptic("light");

  try {
    if (navigator.share) {
      await navigator.share(shareData);
      return;
    }
  } catch (err) {
    if (err.name === "AbortError") return;
  }

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(shareTargetUrl);
      alert(`คัดลอกลิงก์โปรไฟล์ ${name} เรียบร้อยแล้วค่ะ!`);
      return;
    }
  } catch (_) {}

  prompt("คัดลอกลิงก์โปรไฟล์นี้:", shareTargetUrl);
};

 window.trackLineClick = function(profileId) {
  setTimeout(() => {
    try {
      if (typeof window.__ensureGtmLoaded === "function") window.__ensureGtmLoaded();
      if (typeof window.gtag === "function") {
        window.gtag("event", "line_booking_click", {
          profile_id: String(profileId),
          page_path: window.location.pathname
        });
      }
    } catch (_) {}
  }, 0);

  try {
    const idNum = Number(profileId);
    if (!Number.isInteger(idNum) || idNum <= 0) return;

    // 1) ยิงเข้า Supabase RPC ทันทีตอนกด (keepalive ทำงานต่อแม้เบราว์เซอร์จะสลับแอปไปเปิด LINE)
    fetch(`${SUPABASE_REST_URL}/rpc/increment_likes`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ profile_id_to_update: idNum }),
      keepalive: true
    }).catch(() => {});

    const idKey = String(idNum);
    const pNorm = appState?.profileById?.get(idKey);
    const pRaw = appState?.rawProfileById?.get(idKey);

    const badgeEls = document.querySelectorAll(`[data-profile-id="${idKey}"] .social-badge-likes span`);
    const domDigits = badgeEls[0]?.textContent?.replace(/\D/g, "") || "0";
    const domCount = parseInt(domDigits, 10) || 0;

    const currentBase = Math.max(
      Number(pNorm?.likes_count) || 0,
      Number(pRaw?.likes_count) || 0,
      Number(pNorm?.likes) || 0,
      Number(pRaw?.likes) || 0,
      domCount
    );
    const nextCount = currentBase + 1;

    if (pNorm) { pNorm.likes_count = nextCount; pNorm.likes = nextCount; }
    if (pRaw) { pRaw.likes_count = nextCount; pRaw.likes = nextCount; }

    const likesText = nextCount >= 10 ? String(nextCount) : "แนะนำ";
    badgeEls.forEach((el) => {
      el.textContent = likesText;
    });
  } catch (_) {}
};

// 🟢 ฟังก์ชันกดจองคิว LINE (รองรับทั้งการสั่น Haptic และนับยอดคลิก)
window.handleLineBooking = function(profileId, lineUrl) {
  if (typeof triggerHaptic === "function") triggerHaptic("success");
  window.trackLineClick(profileId);
};

  function sanitizeThaiText(text) {
    if (!text || typeof text !== "string") return "";
    return text
      .normalize("NFKC")
      .replace(/\u0E4D+([\u0E48-\u0E4B]?)\u0E32/g, "$1\u0E33")
      .normalize("NFC")
      .replace(/ตรงปก\s*💯\s*%?/g, "ตรงปก 100%")
      .replace(/ตรงปก\s*100\s*%/g, "ตรงปก 100%")
      .replace(/ตรงปก\s*%/g, "ตรงปก 100%")
      .replace(/การันตรี/g, "การันตี")
      .replace(/[\uD800-\uDFFF\uFFFD]/g, "")
      .replace(/[જ⁀➴˚༘⋆🫦🌷͙֒🔥💥💦🐻‍❄️ྀི₊✮⸜⸝✧✦⁺]+/g, " ")
      .replace(/\.{2,}/g, " ")
      .replace(/ฟิวแฟน|ฟีลแฟน|ฟิวเเฟน|ฟิวแฟว/g, "ฟิวแฟน")
      .replace(/(ฟิวแฟน\s*){2,}/gi, "ฟิวแฟน ")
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
      .replace(/(มีอารมร่วม|มีอารมณ์?ร่วม)/gi, "ดูแลเป็นกันเอง")
      .replace(/[\d๑-๙]+\s*น้ำ(?!หนัก|มัน|หอม|ตก|ใส|ดื่ม|แข็ง|ตาล|พริก)(\s*\/?\s*[\d๑-๙]+\s*ชม\.?)?/gi, "1 ชม.")
      .replace(/(บริการดูแลสไตล์ฟิวแฟน\s*)+/gi, "")
      .replace(/(ฟิวแฟน\s*){2,}/gi, "ฟิวแฟน ")
      .replace(/([!*~_·\-\/])\s*\1+/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function formatDisplayName(name) {
    if (!name || typeof name !== "string") return "";
    const clean = name.trim().replace(/^(น้อง\s*)+/gi, "").trim();
    if (!clean) return "";
    return isEN ? clean : `น้อง${clean}`;
  }

  
  function deduplicateProfilesByName(list) {
    if (!list || !Array.isArray(list)) return [];
    const seen = new Set();
    return list.filter(p => {
      const cleanN = (p.displayName || p.name || "")
        .replace(/^(น้อง|สาว|พี่)\s*/gi, "")
        .trim()
        .toLowerCase();
      // 🟢 แก้ไข: รวมรหัสจังหวัดเข้าไปเป็น Key ด้วย เพื่อไม่ให้คนละจังหวัดโดนลบทิ้ง
      const pKey = String(p.provinceKey || p.province_slug || "other").toLowerCase();
      const uniqueKey = `${cleanN}::${pKey}`;
      
      if (!cleanN || seen.has(uniqueKey)) return false;
      seen.add(uniqueKey);
      return true;
    });
  }

  function deduplicateAcrossProvincesClient(list) {
    if (!Array.isArray(list) || list.length === 0) return [];
    const groups = new Map();
    const sigToKey = new Map();

    const extractSig = (urlStr) => {
      const s = String(urlStr || "").trim().toLowerCase();
      if (!s || s.length < 10 || s.includes("firstmodelhub.webp")) return "";
      return s.split("?")[0].split("/").pop().replace(/\.(webp|jpg|jpeg|png|avif)$/i, "");
    };

    for (const p of list) {
      if (!p) continue;
      const sigs = [];
      const addSig = (u) => {
        const sg = extractSig(u);
        if (sg && !sigs.includes(sg)) sigs.push(sg);
      };
      if (Array.isArray(p.images)) p.images.forEach((im) => addSig(im?.cardSrc || im?.src || im));
      addSig(p.imagePath || p.image_url || p.imageUrl || p.img);
      if (Array.isArray(p.galleryPaths)) p.galleryPaths.forEach(addSig);

      let gKey = "";
      for (const s of sigs) {
        if (sigToKey.has(s)) {
          gKey = sigToKey.get(s);
          break;
        }
      }
      if (!gKey) {
        const pk = String(p.person_key || "").trim();
        const rawLine = String(p.lineId || p.line_id || p.line || "").trim().toLowerCase();
        const isAdminLine = !rawLine || /^\/?go\/line/i.test(rawLine) || /u8bz9hsay8|zrdtq11|vos730x|318afxwt|6lj8m9g|store\.line\.me/i.test(rawLine);
        const cleanN = (p.displayName || p.name || "").replace(/^(น้อง|สาว|พี่)\s*/gi, "").trim().toLowerCase();
        const cleanAge = p.safeAge || (p.age ? String(p.age).replace(/\D/g, "") : "");
        if (pk) gKey = `pk:${pk}`;
        else if (!isAdminLine && rawLine.length >= 4) gKey = `ln:${rawLine}`;
        else if (cleanN && cleanAge) gKey = `na:${cleanN}::${cleanAge}`;
        else if (sigs[0]) gKey = `im:${sigs[0]}`;
        else gKey = `nm:${cleanN || p.id}`;
      }
      for (const s of sigs) {
        if (!sigToKey.has(s)) sigToKey.set(s, gKey);
      }

      if (!groups.has(gKey)) groups.set(gKey, []);
      groups.get(gKey).push(p);
    }

    const out = [];
    for (const items of groups.values()) {
      const sorted = [...items].sort((a, b) => {
        const vDiff = (b.isVerified || b.verified ? 1 : 0) - (a.isVerified || a.verified ? 1 : 0);
        if (vDiff !== 0) return vDiff;
        const fDiff = (b.isfeatured ? 1 : 0) - (a.isfeatured ? 1 : 0);
        if (fDiff !== 0) return fDiff;
        return (Number(b.id) || 0) - (Number(a.id) || 0);
      });
      const best = sorted[0];
      const seenP = new Set([best.provinceKey]);
      const extras = [];
      for (let i = 1; i < sorted.length; i++) {
        const pk = sorted[i].provinceKey;
        if (pk && !seenP.has(pk)) {
          seenP.add(pk);
          extras.push(sorted[i].provinceNameThai || appState.provincesMap.get(pk) || pk);
        }
      }
      const fallbackExtraText =
        extras.length === 1
          ? `(+${extras[0]})`
          : extras.length > 1
            ? `(+อีก ${extras.length} จังหวัด)`
            : "";
      out.push({
        ...best,
        extraProvincesText: best.extraProvincesText || fallbackExtraText
      });
    }
    return out;
  }

  function escapeHTML(str) {
    if (str === null || str === undefined) return "";
    return String(str).replace(/[&<>'"]/g, tag => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
    }[tag] || tag));
  }

  function formatLuxuryRate(rate) {
    const num = parseRateToNumber(rate);
    if (num === 0) return isEN ? "Free" : "ฟรี";
    if (num >= 1000) {
      const kVal = num / 1000;
      return Number(kVal.toFixed(1)) + "k";
    }
    return String(num);
  }

function optimizeImg(imagePath, mode = "card") {
  if (!imagePath || typeof imagePath !== "string" || !imagePath.trim()) return DEFAULT_FALLBACK_IMG;
  
  let cleanPath = imagePath.trim();
  if (cleanPath.includes("firstmodelhub.webp") || cleanPath.length < 5) return DEFAULT_FALLBACK_IMG;
  if (cleanPath.startsWith("data:")) return cleanPath;

  
  if (cleanPath.includes("res.cloudinary.com")) {
    cleanPath = cleanPath.replace(/res\.cloudinary\.com\/[^\/]+\//i, "res.cloudinary.com/tqfmkiye/");
  }

  let transform = "f_auto,q_auto:eco,fl_lossy,w_320,h_448,c_fill,g_auto";
  if (mode === "thumb" || (typeof mode === "number" && mode <= 150)) {
    transform = "f_auto,q_auto:eco,fl_lossy,w_120,h_120,c_thumb,g_face";
  } else if (mode === 300 || mode === "swiper") {
    transform = "f_auto,q_auto:eco,fl_lossy,w_300,h_420,c_fill,g_auto";
  } else if (mode === "og") {
  transform = "f_auto,q_auto:good,fl_lossy,w_1200,h_630,c_fill,g_face";
} else if (mode === 600) {
  transform = "f_auto,q_auto:good,fl_lossy,w_600,h_840,c_fill,g_auto";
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
        return `https://res.cloudinary.com/tqfmkiye/image/upload/${transform}/${tailParts.join("/")}`;
      }
    }
  }

  if (/^https?:\/\//i.test(cleanPath)) return cleanPath;
  const formatted = cleanPath.replace(/^\/+/, "");
  const finalPath = formatted.startsWith("images/") ? formatted : `images/${formatted}`;
  return `https://res.cloudinary.com/tqfmkiye/image/upload/${transform}/${finalPath}`;
}
window.optimizeImg = optimizeImg;
          

  function normalizeProfile(raw) {
    if (!raw || typeof raw !== "object") return null;

    const rawName = raw.n || raw.name || raw.displayName || raw.title || "Model";
    const displayName = formatDisplayName(rawName);
    const mainImg = (raw.img || raw.imagePath || raw.image_url || raw.imageUrl || raw.image || raw.photo || raw.avatar || "").trim();
    
    let gallery = raw.g || raw.galleryPaths || raw.gallery_paths || raw.gallery || raw.photos || raw.images || [];
    if (typeof gallery === "string") {
      const trimmed = gallery.trim();
      if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
        try { 
          gallery = JSON.parse(trimmed); 
        } catch (_) { 
          gallery = []; 
        }
      } else if (trimmed.startsWith("http") || trimmed.startsWith("/")) {
        gallery = trimmed.split(/[\r\n]+|,\s*(?=https?:\/\/|\/)/).map(s => s.trim()).filter(Boolean);
      } else {
        gallery = [];
      }
    }

    const galleryArr = (Array.isArray(gallery) ? gallery : [])
      .map(item => (typeof item === "object" && item !== null) ? (item.src || item.url || item.imagePath || "") : String(item || ""))
      .map(s => s.trim())
      .filter(s => s.startsWith("http") || s.startsWith("/"));

    const combinedPhotos = [mainImg, ...galleryArr]
      .filter(s => s && (s.startsWith("http") || s.startsWith("/")) && !s.includes("firstmodelhub.webp"));

    const seenSignatures = new Set();
    const uniquePhotos = [];

    for (const urlStr of combinedPhotos) {
      const fileSig = urlStr.split("?")[0].split("/").pop();
      if (fileSig && !seenSignatures.has(fileSig)) {
        seenSignatures.add(fileSig);
        uniquePhotos.push(urlStr);
      }
    }

    let images = uniquePhotos.map(urlStr => ({
      src: optimizeImg(urlStr, 300),
      cardSrc: optimizeImg(urlStr, "card"),
      fullSrc: optimizeImg(urlStr, 600)
    }));

    if (images.length === 0) {
      images.push({ src: DEFAULT_FALLBACK_IMG, cardSrc: DEFAULT_FALLBACK_IMG, fullSrc: DEFAULT_FALLBACK_IMG });
    }

    let pKey = (raw.pk || raw.provinceKey || raw.province_slug || raw.province_key || raw.province || "").toString().toLowerCase().trim();
    const provAliasMap = {
      "chiang_mai": "chiangmai", "chiang-mai": "chiangmai",
      "khonkaen": "khon-kaen", "khon_kaen": "khon-kaen",
      "phra-nakhon-si-ayutthaya": "ayutthaya",
      "nakhon-ratchasima": "korat", "nakhonratchasima": "korat",
      "hat-yai": "songkhla", "hatyai": "songkhla",
      "samui": "suratthani", "surat-thani": "suratthani"
    };
    pKey = provAliasMap[pKey] || pKey;

    const INVALID_KEYS = ["", "no_province", "other", "undefined", "null", "none"];
    if (!pKey || INVALID_KEYS.includes(pKey)) {
      const fullText = `${raw.location || ''} ${raw.provinceThai || ''} ${raw.description || ''} ${raw.name || ''}`.toLowerCase();
      if (fullText.includes("ขอนแก่น") || fullText.includes("กังสดาล") || fullText.includes("มข") || fullText.includes("โนนม่วง") || fullText.includes("ม.ภาค") || fullText.includes("ศิลา")) pKey = "khon-kaen";
      else if (fullText.includes("กรุงเทพ") || fullText.includes("กทม") || fullText.includes("สุขุมวิท") || fullText.includes("รัชดา") || fullText.includes("ห้วยขวาง") || fullText.includes("ทองหล่อ") || fullText.includes("ลาดพร้าว")) pKey = "bangkok";
      else if (fullText.includes("ชลบุรี") || fullText.includes("พัทยา") || fullText.includes("บางแสน") || fullText.includes("ศรีราชา") || fullText.includes("จอมเทียน")) pKey = "chonburi";
      else if (fullText.includes("ภูเก็ต") || fullText.includes("ป่าตอง") || fullText.includes("กะทู้") || fullText.includes("บางเทา") || fullText.includes("เชิงทะเล") || fullText.includes("ฉลอง") || fullText.includes("ราไวย์")) pKey = "phuket";
      else if (fullText.includes("เชียงราย") || fullText.includes("บ้านดู่") || fullText.includes("มฟล") || fullText.includes("แม่ฟ้าหลวง") || fullText.includes("หอนาฬิกา") || fullText.includes("แม่สาย")) pKey = "chiangrai";
      else if (fullText.includes("ลำปาง") || fullText.includes("สวนดอก") || fullText.includes("สบตุ๋ย") || fullText.includes("ม.ราชภัฏลำปาง") || fullText.includes("เซ็นทรัลลำปาง")) pKey = "lampang";
      else if (fullText.includes("ลำพูน") || fullText.includes("นิคมลำพูน")) pKey = "lamphun";
      else if (fullText.includes("พิษณุโลก") || fullText.includes("มน.") || fullText.includes("ม.นเรศวร")) pKey = "phitsanulok";
      else if (fullText.includes("อุดร") || fullText.includes("ud town") || fullText.includes("หนองประจักษ์") || fullText.includes("โพศรี") || fullText.includes("เซ็นทรัลอุดร") || fullText.includes("บ้านจาน")) pKey = "udonthani";
      else if (fullText.includes("เชียงใหม่") || fullText.includes("นิมมาน") || fullText.includes("เจ็ดยอด") || fullText.includes("สันติธรรม") || fullText.includes("ช้างเผือก") || fullText.includes("หลัง มช") || fullText.includes("แม่โจ้") || fullText.includes("พายัพ") || fullText.includes("สันทราย") || fullText.includes("ท่าแพ") || fullText.includes("แม่ริม") || fullText.includes("หางดง")) pKey = "chiangmai";
      else pKey = "chiangmai";
    }

    const provinceThai = appState.provincesMap.get(pKey) || raw.provinceThai || raw.province_thai || raw.provinceName || "เชียงใหม่";
    const rawRate = raw.r || raw.rate || raw.price || raw.fee || raw.cost || 0;
    const numPrice = parseRateToNumber(rawRate);
    const displayPrice = numPrice > 0 ? `${numPrice.toLocaleString()}.-` : (isEN ? "Inquire" : "สอบถาม");

    const bust = raw.bust || raw.breast || "";
    const waist = raw.waist || "";
    const hips = raw.hip || raw.hips || "";
    const cup = (raw.cup_size || raw.cupSize || raw.cup || "").toString().toUpperCase().trim();

    const rawProp = String(raw.st || raw.stats || raw.proportion || raw.proportions || "").trim();
    const hasValidDbStats = rawProp && !["-", "0", "null", "ไม่ระบุ"].includes(rawProp);

    let statsStr = "";
    if (bust && waist && hips) {
      statsStr = `${bust}${cup}-${waist}-${hips}`;
    } else if (hasValidDbStats) {
      statsStr = rawProp;
    } else {
      const fullBio = `${raw.description || ""} ${raw.slogan || ""} ${raw.quote || ""}`;
      const foundMatch = fullBio.match(/(\d{2,3}[A-Za-z]?\s*[-–]\s*\d{2}\s*[-–]\s*\d{2})/);
      statsStr = (foundMatch && foundMatch[1]) ? foundMatch[1].replace(/\s+/g, "") : "";
    }

    const rawAge = raw.a || raw.age || raw.profile_age;
    const rawAgeDigits = rawAge && !["-", "0", "ไม่ระบุ"].includes(String(rawAge).trim()) ? String(rawAge).replace(/\D/g, "") : "";
    const parsedAgeNum = parseInt(rawAgeDigits, 10);
    const cleanAge = (!isNaN(parsedAgeNum) && parsedAgeNum >= 20 && parsedAgeNum <= 65) ? String(parsedAgeNum) : "";
    const resolvedAge = cleanAge;
    const ageDisplay = cleanAge ? (isEN ? `${cleanAge} yrs` : `${cleanAge} ปี`) : "";
    const rawHeight = raw.height || raw.profile_height;
    const cleanHeight = rawHeight && !["-", "0", "ไม่ระบุ"].includes(String(rawHeight).trim()) ? String(rawHeight).replace(/\D/g, "") : "";
    const heightDisplay = cleanHeight ? (isEN ? `${cleanHeight} cm` : `${cleanHeight} ซม.`) : "";

    const rawWeight = raw.weight || raw.profile_weight;
    const cleanWeight = rawWeight && !["-", "0", "ไม่ระบุ"].includes(String(rawWeight).trim()) ? String(rawWeight).replace(/\D/g, "") : "";
    const weightDisplay = cleanWeight ? (isEN ? `${cleanWeight} kg` : `${cleanWeight} กก.`) : "";

    const rawSkin = raw.skin_tone || raw.skinTone || raw.skin_color || raw.skinColor || raw.skin;
    const skinDisplay = rawSkin && !["-", "ไม่ระบุ"].includes(String(rawSkin).trim()) ? String(rawSkin).trim() : "";
    const statsDisplay = statsStr;

    const slogan = raw.slogan || raw.quote || raw.tagline || (isEN ? "Romantic Girlfriend Experience, verified photos" : "ดูแลเทคแคร์น่ารัก อัธยาศัยดีสไตล์ฟิวแฟน");
    const cleanStr = (window.__ssrSanitized || raw._sanitized) ? (s => s || "") : sanitizeThaiText;

    // 🟢 รวมคำสะกดแท็กให้เป็น "ฟิวแฟน" คำเดียวมาตรฐานทั้งระบบ
    const rawTags = raw.style_tags || raw.styleTags || raw.tags || [];
    const styleTags = (Array.isArray(rawTags) ? rawTags : typeof rawTags === "string" ? rawTags.split(",") : [])
      .map(s => String(s).trim())
      .map(s => (s === "ฟิวแฟน" || s === "ฟีลแฟน" || s === "ฟิวเเฟน" || s === "gfe") ? "ฟิวแฟน" : s)
      .filter(Boolean);

    const availabilityStatus = raw.availability || raw.status || (isEN ? "Available" : "รับงาน");
    const isAvail = !["ติดจอง", "ไม่ว่าง", "พัก", "หยุด", "สอบถามคิว", "สอบถาม", "off", "busy"].some(s => availabilityStatus.toLowerCase().includes(s));

    let rawLineVal = (raw.line_id || raw.lineId || raw.line || raw.line_url || raw.contact_line || "").toString().trim();
    
    if (/ZRDtq11|vos730x|318afxwt|6Lj8m9G|store\.line\.me/i.test(rawLineVal)) {
      rawLineVal = "https://line.me/ti/p/u8Bz9HsaY8";
    }

    return {
      ...raw,
      _sanitized: true,
      id: raw.id,
      slug: (() => {
        const s = String(raw.slug || "")
          .trim()
          .toLowerCase()
          .replace(/\s+/g, "-")
          .replace(/[^a-z0-9\-\u0E00-\u0E7F]/g, "")
          .replace(/-+/g, "-")
          .replace(/^-|-$/g, "");
        const bad = !s || /[\u0E00-\u0E7F]/.test(s) || /^(aekhth|ediyr|aikhejiyw|aetngom|aetngkwa|eoingeoy|emsa|hmiw)/.test(s);
        return bad ? `model-${raw.id}` : s;
      })(),
      location: isEN ? (PROVINCE_EN_MAP[pKey] || pKey) : cleanStr(raw.location || provinceThai),
      description: cleanStr(raw.description || ""),
      quote: isEN ? slogan : cleanStr(slogan),
      slogan: isEN ? slogan : cleanStr(slogan),
      displayName,
      images,
      provinceNameThai: provinceThai,
      provinceKey: pKey,
      displayPrice,
      _price: numPrice,
      bust: String(bust),
      cup,
      safeAge: resolvedAge,
      safeAgeDisplay: ageDisplay,
      safeHeight: heightDisplay,
      safeWeight: weightDisplay,
      safeStats: statsDisplay,
      safeSkin: skinDisplay,
      isAvailable: isAvail,
      availability: availabilityStatus,
      isVerified: raw.verified === true || raw.isVerified === true || raw.is_verified === true,
      hasVideo: raw.has_video === true || raw.hasVideo === true || raw.hasVideoClip === true,
      isfeatured: raw.isfeatured === true || raw.is_featured === true || raw.isFeatured === true,
      lineId: rawLineVal,
      line_id: rawLineVal,
      styleTags
    };
  }

  function getOrNormalizeProfile(idVal, slugVal) {
    const idKey = idVal != null ? String(idVal) : "";
    const slugKey = slugVal ? String(slugVal).toLowerCase() : "";

    const cached = (idKey && appState.profileById.get(idKey)) ||
                   (slugKey && appState.profileBySlug.get(slugKey));
    if (cached) return cached;

    const raw = (idKey && appState.rawProfileById.get(idKey)) ||
                (slugKey && appState.rawProfileBySlug.get(slugKey)) ||
                (Array.isArray(window.profilesData) && window.profilesData.find(p =>
                  (idKey && String(p.id) === idKey) ||
                  (slugKey && String(p.slug || "").toLowerCase() === slugKey)
                ));
    if (!raw) return null;

    const norm = normalizeProfile(raw);
    if (norm) {
      if (norm.id != null) appState.profileById.set(String(norm.id), norm);
      if (norm.slug) appState.profileBySlug.set(String(norm.slug).toLowerCase(), norm);
    }
    return norm;
  }

  function ensureAllProfilesNormalized() {
    if (appState.isNormalizedAll || appState.normalizedCount >= appState.rawList.length) {
      appState.isNormalizedAll = true;
      return appState.allProfiles;
    }
    for (let i = appState.normalizedCount; i < appState.rawList.length; i++) {
      const raw = appState.rawList[i];
      if (!raw) continue;
      const idKey = raw.id != null ? String(raw.id) : "";
      let p = idKey ? appState.profileById.get(idKey) : null;
      if (!p) {
        p = normalizeProfile(raw);
        if (p) {
          if (p.id != null) appState.profileById.set(String(p.id), p);
          if (p.slug) appState.profileBySlug.set(String(p.slug).toLowerCase(), p);
        }
      }
      if (p) appState.allProfiles.push(p);
    }
    appState.normalizedCount = appState.rawList.length;
    appState.isNormalizedAll = true;
    return appState.allProfiles;
  }

  function scheduleBackgroundNormalization() {
    if (appState.isNormalizedAll || appState.normalizedCount >= appState.rawList.length) {
      appState.isNormalizedAll = true;
      return;
    }
    const runChunk = () => {
      const end = Math.min(appState.normalizedCount + 3, appState.rawList.length);
      for (let i = appState.normalizedCount; i < end; i++) {
        const raw = appState.rawList[i];
        if (!raw) continue;
        const idKey = raw.id != null ? String(raw.id) : "";
        let p = idKey ? appState.profileById.get(idKey) : null;
        if (!p) {
          p = normalizeProfile(raw);
          if (p) {
            if (p.id != null) appState.profileById.set(String(p.id), p);
            if (p.slug) appState.profileBySlug.set(String(p.slug).toLowerCase(), p);
          }
        }
        if (p) appState.allProfiles.push(p);
      }
      appState.normalizedCount = end;
      if (end < appState.rawList.length) scheduleBackgroundNormalization();
      else appState.isNormalizedAll = true;
    };
    if ("requestIdleCallback" in window) requestIdleCallback(runChunk, { timeout: 1200 });
    else setTimeout(runChunk, 40);
  }

  function populateProvinceSelect() {
    if (!domCache.provinceSelect || domCache.provinceSelect.options.length > 1) return;
    const sortedProvinces = Array.from(appState.provincesMap.entries()).sort((a, b) => a[1].localeCompare(b[1], "th"));
    const fragment = document.createDocumentFragment();
    sortedProvinces.forEach(([k, nameThai]) => {
      const opt = document.createElement("option");
      opt.value = k;
      opt.textContent = isEN ? (PROVINCE_EN_MAP[k] || nameThai) : nameThai;
      fragment.appendChild(opt);
    });
    domCache.provinceSelect.appendChild(fragment);
    const routeMatch = window.location.pathname.match(/^\/(?:location|province)\/([^/]+)/);
    const activeProv = routeMatch ? decodeURIComponent(routeMatch[1]).toLowerCase() : window.currentProvinceSlug || "";
    if (activeProv && activeProv !== "national") {
      domCache.provinceSelect.value = activeProv;
    }
  }

// 🟢 ดึงโซนย่อยตามจังหวัดที่เลือกมาใส่ในดรอปดาวน์ #search-zone อัตโนมัติ
  function populateZoneSelect() {
    const zoneSelect = document.getElementById("search-zone");
    const provSelect = document.getElementById("search-province");
    if (!zoneSelect) return;

    const selectedProv = (provSelect?.value || "").toLowerCase();
    const fallbackProv = (window.currentProvinceSlug && window.currentProvinceSlug !== "national")
      ? window.currentProvinceSlug.toLowerCase()
      : "";
    const currentProv = selectedProv || fallbackProv;

    if (!currentProv || currentProv === "national" || currentProv === "all") {
      zoneSelect.innerHTML = '<option value="">📍 ทุกโซน (เลือกจังหวัดก่อนเพื่อเจาะจงย่าน)</option>';
      zoneSelect.value = "";
      return;
    }

    const activeZone = (window.currentZoneSlug || "").trim();
    zoneSelect.innerHTML = '<option value="">📍 ทุกโซน / ทุกย่าน</option>';

    const dynZones = window.dynamicZonesByProvince?.[currentProv];
    if (Array.isArray(dynZones) && dynZones.length > 0) {
      dynZones.forEach(z => {
        const opt = document.createElement("option");
        opt.value = z.thai;
        opt.textContent = `📍 โซน${z.thai} (${z.count})`;
        if (activeZone && (activeZone === z.thai || z.thai.includes(activeZone) || window.currentZoneKey === z.slug)) {
          opt.selected = true;
        }
        zoneSelect.appendChild(opt);
      });
      return;
    }

    // Fallback สำหรับกรณีรันไฟล์ index.html แบบออฟไลน์บน localhost
    const provModels = (appState.allProfiles || []).filter(
      p => (p.provinceKey || "").toLowerCase() === currentProv
    );
    const provZones = SEO_PROVINCES_DATA[currentProv]?.zones || [];
    const liveFallbackZones = provModels.length > 0
      ? provZones.filter(zName => {
          const zLower = zName.toLowerCase();
          return provModels.some(p => `${p.location || ""} ${p.description || ""}`.toLowerCase().includes(zLower));
        })
      : provZones;

   liveFallbackZones.forEach(zName => {
      const opt = document.createElement("option");
      opt.value = zName;
      opt.textContent = `📍 โซน${zName}`;
      if (activeZone && (activeZone === zName || zName.includes(activeZone))) {
        opt.selected = true;
      }
      zoneSelect.appendChild(opt);
    });
  }

  function populateInitialComponents() {
    populateProvinceSelect();
    
    initAgencyStories();
    

    const routeMatch = window.location.pathname.match(/^\/(?:location|province)\/([^/]+)/);
    const activeProvinceSlug = routeMatch ? decodeURIComponent(routeMatch[1]).toLowerCase() : window.currentProvinceSlug || "";
    if (domCache.provinceSelect && activeProvinceSlug && activeProvinceSlug !== "national") {
      domCache.provinceSelect.value = activeProvinceSlug;
    }

    const hasExistingSSRProfiles = domCache.profilesDisplayArea && domCache.profilesDisplayArea.children.length > 0;
    if (!hasExistingSSRProfiles) {
      executeFilterAndRender(false);
    }

    const vipSwiperEl = document.getElementById("vip-swiper-container");
if (!vipSwiperEl) return;

// ✅ ถ้าบนหน้าจอมีน้องในแถบ HOT อยู่แล้ว ให้อ่าน ID ของน้องเก็บไว้ทันที จะได้ไม่นำมาแสดงซ้ำด้านล่าง
const existingVipCards = vipSwiperEl.querySelectorAll(".vip-card-item");
if (existingVipCards.length > 0) {
  window.__hotProfileIds = new Set(Array.from(existingVipCards).map(el => String(el.dataset.profileId)));
  return;
}

const currentProv = window.currentProvinceSlug || "national";
const currentZone = (window.currentZoneSlug || "").trim().toLowerCase();
let pool = appState.allProfiles;
if (currentProv && currentProv !== "national" && currentProv !== "all") {
  pool = pool.filter(p => (p.provinceKey || "").toLowerCase() === currentProv.toLowerCase());
  if (currentZone) {
    pool = pool.filter(p => {
      const txt = `${p.location || ""} ${p.description || ""} ${(p.styleTags || []).join(" ")}`.toLowerCase();
      return txt.includes(currentZone);
    });
  }
}

// 🟢 จัดกลุ่มตามจังหวัด และสลับดึงคนที่มี #ฟิวแฟน จังหวัดละ 2 คน
let hotProfiles = [];
const isNation = !currentProv || currentProv === "national" || currentProv === "all";

if (isNation) {
  const fiwfanOnly = pool.filter(p => {
    const tagsStr = (Array.isArray(p.styleTags) ? p.styleTags.join(" ") : (p.styleTags || "")).toLowerCase();
    const descStr = (p.description || "").toLowerCase();
    const sloganStr = (p.slogan || p.quote || "").toLowerCase();
    return `${tagsStr} ${descStr} ${sloganStr}`.includes("ฟิวแฟน") || tagsStr.includes("gfe");
  });

  const provGroup = new Map();
  (fiwfanOnly.length >= 6 ? fiwfanOnly : pool).forEach(p => {
    const k = (p.provinceKey || "other").toLowerCase();
    if (!provGroup.has(k)) provGroup.set(k, []);
    provGroup.get(k).push(p);
  });

  const seenNames = new Set();
  const provKeys = Array.from(provGroup.keys());
  let round = 0;

  while (hotProfiles.length < 10 && round < 4) {
    let added = 0;
    for (const k of provKeys) {
      const list = provGroup.get(k) || [];
      if (list.length > round) {
        const item = list[round];
        const cleanN = (item.displayName || item.name || "").replace(/^(น้อง|สาว|พี่)\s*/gi, "").trim().toLowerCase();
        if (!seenNames.has(cleanN)) {
          seenNames.add(cleanN);
          hotProfiles.push(item);
          added++;
          if (hotProfiles.length >= 10) break;
        }
      }
    }
    if (added === 0) break;
    round++;
  }
} else {
  // หากอยู่หน้ารายจังหวัด ให้ดึงคนในจังหวัดนั้นที่ติดฟิวแฟน
  const provCandidates = pool.filter(p => {
    const tagsStr = (Array.isArray(p.styleTags) ? p.styleTags.join(" ") : (p.styleTags || "")).toLowerCase();
    return tagsStr.includes("ฟิวแฟน") || (p.description || "").includes("ฟิวแฟน");
  });
  hotProfiles = (provCandidates.length >= 5 ? provCandidates : pool).slice(0, 10);
}

    
    window.__hotProfileIds = new Set(hotProfiles.map(p => String(p.id)));

    // 2. ค้นหาช่วงบรรทัด ~415 ใน main.js (การสร้าง Hot Swiper) ให้รูปที่ 0 เท่านั้นที่เป็น high:
vipSwiperEl.innerHTML = hotProfiles.map((p, idx) => {
  const rankBadge = `#${idx + 1} HOT`;
  const pKey = (p.provinceKey || "national").toLowerCase();
  const locationText = isEN ? (PROVINCE_EN_MAP[pKey] || pKey) : (p.location || p.provinceNameThai || "ทั่วไทย");
  const slug = encodeURIComponent(p.slug || p.id);
  const imgSrc = p.images[0]?.src || DEFAULT_FALLBACK_IMG;
  const isOnline = p.isAvailable !== undefined
    ? Boolean(p.isAvailable)
    : !["ติดจอง", "ไม่ว่าง", "พัก", "หยุด", "สอบถามคิว", "สอบถาม", "busy", "off"].some(s => String(p.availability || p.status || "").toLowerCase().includes(s));
  const statusLabel = isEN ? (isOnline ? "Available" : "Inquire") : (isOnline ? "รับงาน" : "สอบถาม");

  // ✅ ให้รูปแรกสุดรูปเดียวเท่านั้นที่เป็น high เพื่อไม่แย่งเน็ต
  const isPriorityLCP = idx === 0;

  return `
    <div class="vip-card-item ${idx === 0 ? "active-glow" : ""}" data-profile-id="${p.id}" data-profile-slug="${slug}">
      <span class="vip-status-chip"><span aria-hidden="true">${isOnline ? "🟢" : "🟡"}</span> ${statusLabel}</span>
      <span class="hot-rank-badge">${rankBadge}</span>
      <img src="${imgSrc}" 
           alt="${escapeHTML(p.displayName)} ฟิวแฟน${escapeHTML(locationText)}" 
           width="175" 
           height="245" 
           loading="${isPriorityLCP ? "eager" : "lazy"}"
           fetchpriority="${isPriorityLCP ? "high" : "low"}"
           decoding="async" 
           onerror="this.onerror=null; this.src='${DEFAULT_FALLBACK_IMG}';">
      <div class="vip-card-overlay"></div>
      <a href="/sideline/${slug}" class="card-link" aria-label="ดูโปรไฟล์ ${escapeHTML(p.displayName)}"><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;">ดูโปรไฟล์ ${escapeHTML(p.displayName)}</span></a>

      <div class="vip-card-info">
        <strong class="vip-name" style="margin:0; font-size:14px; font-weight:900; display:block;">${escapeHTML(p.displayName)}</strong>
        <div class="vip-location">${escapeHTML(locationText)}</div>
      </div>
    </div>
  `;
}).join("");
    }

  function executeFilterAndRender(isUserTriggered = true) {
  try {
    ensureAllProfilesNormalized();
    const pathSegments = window.location.pathname.split("/").filter(Boolean);
    let urlProvince = null;
    let urlZone = null;

    if (pathSegments[0] === "location" || pathSegments[0] === "province") {
      urlProvince = pathSegments[1] ? decodeURIComponent(pathSegments[1]).toLowerCase() : null;
      urlZone = pathSegments[2] ? decodeURIComponent(pathSegments[2]).trim() : null;
    }

    let activeProvince = "all";
    if (urlProvince && urlProvince !== "profiles") {
      activeProvince = urlProvince;
    } else if (domCache.provinceSelect && domCache.provinceSelect.value && domCache.provinceSelect.value !== "") {
      activeProvince = domCache.provinceSelect.value;
    }
    if (activeProvince === "chiang_mai" || activeProvince === "chiang-mai") activeProvince = "chiangmai";

    // 🟢 ถ้าผู้ใช้อยู่หน้าย่าน/จังหวัดเดิม แล้วค้นหาจังหวัดอื่น ให้พาย้ายหน้าไปจังหวัดนั้นทันที
    if (isUserTriggered && activeProvince !== "all" && activeProvince !== "national" && activeProvince !== window.currentProvinceSlug) {
      const searchKeyword = (domCache.searchInput?.value || "").trim();
      const queryParam = searchKeyword ? `?q=${encodeURIComponent(searchKeyword)}` : "";
      window.location.href = `/location/${activeProvince}${queryParam}`;
      return;
    }

    

  const dynProvZones = window.dynamicZonesByProvince?.[activeProvince] || [];
  function findDynamicZone(val) {
    const cleanV = sanitizeThaiText(val || "").replace(/^(โซน|ย่าน)/, "").trim().toLowerCase();
    if (!cleanV) return null;
    for (let i = 0; i < dynProvZones.length; i++) {
      const z = dynProvZones[i];
      if (z.slug.toLowerCase() === cleanV || z.thai.toLowerCase() === cleanV) return z;
      if (Array.isArray(z.match) && z.match.some(m => m.toLowerCase() === cleanV)) return z;
    }
    return null;
  }

  let rawTargetZone = (urlZone || window.currentZoneSlug || "").trim();
  const dynZoneInit = findDynamicZone(rawTargetZone);
  let matchedZoneThai = dynZoneInit ? dynZoneInit.thai : (ZONE_SLUG_MAP[rawTargetZone.toLowerCase()] || rawTargetZone);
  matchedZoneThai = sanitizeThaiText(matchedZoneThai).replace(/^(โซน|ย่าน)/, "").trim().toLowerCase();

    const zoneDropdownEl = document.getElementById("search-zone");
    let targetZoneCriteria = matchedZoneThai;
    if (zoneDropdownEl && zoneDropdownEl.options.length > 1) {
      const chosen = (zoneDropdownEl.value || "").trim();
      targetZoneCriteria = chosen ? sanitizeThaiText(chosen).replace(/^(โซน|ย่าน)/, "").trim().toLowerCase() : "";
    }

    const currentCriteria = {
      text: (domCache.searchInput?.value || "").trim(),
      province: activeProvince,
      zone: targetZoneCriteria,
      avail: (domCache.availabilitySelect?.value || "all").trim(),
      budget: (document.getElementById("search-budget")?.value || "").trim(),
      place: (document.getElementById("search-place")?.value || "").trim(),
      featured: domCache.featuredSelect?.value === "true",
      sort: domCache.sortSelect?.value || "featured"
    };

    let results = [...appState.allProfiles];

    // 🟢 ตัดคนใน HOT ออกเฉพาะตอนอยู่ "หน้าแรกทั่วไทย" เพื่อไม่ให้ซ้ำกับ Swiper (ถ้าอยู่หน้ารายจังหวัด ให้คงไว้ตามเดิมเหมือน SSR)
    const isPillFiltered = appState.activePillTag && appState.activePillTag !== "all";
    const isNationHome = activeProvince === "all" || activeProvince === "national";

    if (isNationHome && window.__hotProfileIds && window.__hotProfileIds.size > 0 && !currentCriteria.text && (!currentCriteria.zone || currentCriteria.zone === "ทั้งหมด") && !isPillFiltered) {
      results = results.filter(p => !window.__hotProfileIds.has(String(p.id)));
    }
// 1. กรองตามจังหวัด
if (activeProvince !== "all" && activeProvince !== "national") {
      const cleanActive = activeProvince.toLowerCase().replace(/[-_]/g, "");
      results = results.filter(p => {
        const cleanK = String(p.provinceKey || p.province_slug || p.province || "").toLowerCase().replace(/[-_]/g, "");
        return cleanK === cleanActive || cleanK.includes(cleanActive);
      });
    }

    // 2. 🟢 กรองตามโซนย่อยอย่างแม่นยำ (รองรับ Alias คำพ้องเดียวกับ shared-config.js)
    const ZONE_MATCH_ALIASES = {
      "นิมมาน": ["นิมมาน", "nimman", "นิมมานเหมินท์", "ศิริมังคลาจารย์"],
      "เจ็ดยอด": ["เจ็ดยอด", "โพธาราม"],
      "หลัง มช.": ["หลัง มช", "หลังมอ", "หลัง มช.", "สุเทพ", "วัดอุโมงค์"],
      "หน้า มช.": ["หน้า มช", "หน้ามอ", "หน้า มช.", "กาดมาลิน"],
      "คูเมือง": ["คูเมือง", "ในเมืองเชียงใหม่", "ตัวเมืองเชียงใหม่", "ในตัวเมืองเชียงใหม่", "ในเมือง", "ตัวเมือง", "ในตัวเมือง"],
      "ตัวเมืองเชียงราย": ["ตัวเมือง", "ในเมือง", "ในตัวเมือง", "ตัวเมืองเชียงราย", "ในเมืองเชียงราย", "ในตัวเมืองเชียงราย"],
      "หน้า มฟล.": ["หน้า มฟล", "หน้า มฟล.", "มฟล", "มฟล.", "แม่ฟ้าหลวง", "ม.แม่ฟ้าหลวง"],
      "ในตัวเมืองขอนแก่น": ["ในตัวเมือง", "ในเมือง", "ตัวเมือง", "ตัวเมืองขอนแก่น", "ในเมืองขอนแก่น", "ในตัวเมืองขอนแก่น"],
      "หลัง มข.": ["หลัง มข", "หลัง มข.", "หลังมอ", "มข."],
      "ตัวเมืองภูเก็ต": ["ตัวเมืองภูเก็ต", "เมืองภูเก็ต", "ในเมือง", "ตัวเมือง", "ในตัวเมือง", "ในเมืองภูเก็ต", "ในตัวเมืองภูเก็ต"],
      "ตัวเมืองอุดร": ["ตัวเมือง", "ในเมือง", "ในตัวเมือง", "ตัวเมืองอุดร", "ตัวเมืองอุดรธานี", "ในเมืองอุดรธานี", "ในตัวเมืองอุดรธานี"],
      "ตัวเมืองลำปาง": ["ตัวเมือง", "ในเมือง", "ในตัวเมือง", "ตัวเมืองลำปาง", "ในเมืองลำปาง", "ในตัวเมืองลำปาง"]
    };

    if (currentCriteria.zone && currentCriteria.zone !== "ทั้งหมด") {
      const targetZ = currentCriteria.zone;
      const zoneWithSpace = targetZ.replace(/-/g, " ");
      const zoneWithoutDash = targetZ.replace(/-/g, "");
     const dynZoneActive = findDynamicZone(targetZ);
      let aliasList = ZONE_MATCH_ALIASES[matchedZoneThai] || ZONE_MATCH_ALIASES[targetZ] || [];
      if (dynZoneActive && Array.isArray(dynZoneActive.match)) {
        aliasList = dynZoneActive.match;
      }
      results = results.filter(p => {
        const loc = (p.location || "").toLowerCase();
        const desc = (p.description || "").replace(/(?:ไม่รับ|งด|ไม่ไป|ไม่สะดวก|ย้ายมาจาก)[^\n,.]*/gi, "").toLowerCase();
        const rawTags = Array.isArray(p.styleTags) ? p.styleTags : (Array.isArray(p.style_tags) ? p.style_tags : []);
        const tags = rawTags.join(" ").toLowerCase();
        const combined = `${loc} ${desc} ${tags}`;

        return combined.includes(targetZ) ||
               combined.includes(zoneWithSpace) ||
               combined.includes(zoneWithoutDash) ||
               aliasList.some(alias => combined.includes(alias.toLowerCase()));
      });
    }

    // 3. กรองตามแท็กหมวดหมู่ด่วน และรายการที่บันทึกไว้
    if (appState.activePillTag === "__saved__") {
      const savedIds = typeof window.getSavedProfileIds === "function" ? window.getSavedProfileIds() : [];
      results = results.filter(p => savedIds.includes(String(p.id)));
    } else if (appState.activePillTag && appState.activePillTag !== "all") {
      const filterTag = appState.activePillTag.toLowerCase().trim();
      results = results.filter(p => {
        const tagStr = (Array.isArray(p.styleTags) ? p.styleTags.join(" ") : (p.styleTags || "")).toLowerCase();
        const descStr = (p.description || "").toLowerCase();
        const sloganStr = (p.slogan || p.quote || "").toLowerCase();
        const locStr = (p.location || "").toLowerCase();
        const combined = `${tagStr} ${descStr} ${sloganStr} ${locStr}`;
        if (filterTag === "ตรงปก") return p.isVerified || combined.includes("ตรงปก");
        if (filterTag === "เอ็นเตอร์เทน") return combined.includes("เอ็นเตอร์เทน") || combined.includes("เด็กเอ็น") || /\ben\b/i.test(combined) || combined.includes("ชงเหล้า") || combined.includes("ปาร์ตี้");
        if (filterTag === "ค้างคืน") return combined.includes("ค้างคืน") || combined.includes("overnight") || combined.includes("เหมาคืน");
        if (filterTag === "ฟิวแฟน") return combined.includes("ฟิวแฟน") || combined.includes("gfe") || combined.includes("แฟน");
        return combined.includes(filterTag);
      });
    }
    if (currentCriteria.budget) {
      results = results.filter(p => {
        const r = Number(p._price || parseRateToNumber(p.rate)) || 0;
        if (currentCriteria.budget === "low") return r > 0 && r <= 1500;
        if (currentCriteria.budget === "mid") return r > 1500 && r <= 2500;
        if (currentCriteria.budget === "vip") return r > 2500;
        return true;
      });
    }
    if (currentCriteria.place) {
      results = results.filter(p => {
        const txt = `${p.description || ""} ${p.location || ""}`.toLowerCase();
        if (currentCriteria.place === "verified") return Boolean(p.isVerified || p.verified || Number(p.review_count || 0) > 0);
        if (currentCriteria.place === "incall") return txt.includes("ห้องส่วนตัว") || txt.includes("มีห้อง");
        if (currentCriteria.place === "outcall") return txt.includes("ไปหา") || txt.includes("นอกสถานที่") || txt.includes("โรงแรม");
        return true;
      });
    }

    // 4. กรองตามคำค้นหา (Keyword) ในช่องพิมพ์
    if (currentCriteria.text && currentCriteria.text !== currentCriteria.zone) {
      const cleanQuery = currentCriteria.text.toLowerCase().trim();
      let baseQuery = cleanQuery.replace(/^(น้อง|สาว|พี่|รับงาน|ไซด์ไลน์|ย่าน|โซน)\s*/gi, "").trim();
      if (!baseQuery) baseQuery = cleanQuery;
      const keywords = baseQuery.split(/\s+/).filter(Boolean);

      results = results.filter(p => {
        const name = (p.displayName || p.name || "").toLowerCase();
        const cleanName = name.replace(/^(น้อง\s?)+/gi, "").trim();
        const loc = (p.location || "").toLowerCase();
        const pName = (p.provinceNameThai || "").toLowerCase();
        const desc = (p.description || "").toLowerCase();
        const slogan = (p.slogan || p.quote || "").toLowerCase();
        const tags = Array.isArray(p.styleTags) ? p.styleTags.join(" ").toLowerCase() : (p.styleTags || "").toLowerCase();
        const idStr = String(p.id || "");
        const ageStr = String(p.safeAge || p.age || "");
        const priceStr = String(p._price || p.rate || "");
        const statsStr = String(p.safeStats || p.stats || "").toLowerCase();

        return keywords.every(k => (
          idStr === k ||
          name.includes(k) ||
          cleanName.includes(k) ||
          loc.includes(k) ||
          pName.includes(k) ||
          desc.includes(k) ||
          slogan.includes(k) ||
          tags.includes(k) ||
          ageStr === k ||
          priceStr.includes(k) ||
          statsStr.includes(k)
        ));
      });
    }

    // 5. กรองสถานะรับงาน (แปลงตัวพิมพ์เล็กเพื่อความแม่นยำ)
    if (currentCriteria.avail && currentCriteria.avail !== "all") {
      const targetAvail = currentCriteria.avail.toLowerCase();
      results = results.filter(p => {
        const status = (p.availability || "").toLowerCase();
        if (targetAvail === "รับงาน" || targetAvail === "available") {
          return status.includes("รับงาน") || status.includes("ว่าง") || status.includes("available") || status.includes("online");
        }
        return status.includes(targetAvail);
      });
    }

    // 5.1 กรองเฉพาะโปรไฟล์แนะนำ
    if (currentCriteria.featured) {
      results = results.filter(p => Boolean(p.isfeatured || p.is_featured));
    }

    if (isNationHome) {
      results = deduplicateAcrossProvincesClient(results);
    }

    const totalMatchingCount = results.length;

    const getClientZoneRelevanceScore = (p, zTarget) => {
      if (!p || !zTarget) return 0;
      const dynZ = findDynamicZone(zTarget);
      const kws = (dynZ && Array.isArray(dynZ.match) ? dynZ.match : [zTarget]).map(m => String(m).toLowerCase());
      const rawL = (p.location || "").toLowerCase();
      const firstTok = rawL.split(/[,/]|และ/)[0].trim();
      const primaryL = firstTok.replace(/^(ในตัวเมือง|ตัวเมือง|โซน|ย่าน)\s*(\/|และ)?\s*/gi, "").trim();
      if (kws.some(kw => firstTok.includes(kw) || (primaryL && primaryL.includes(kw)))) return 3;
      if (kws.some(kw => rawL.includes(kw))) return 2;
      return 1;
    };

    // 6. เรียงลำดับ (ปลดล็อกให้เรียงได้ทุกหน้า และเรียงตามความตรงโซนเหมือน SSR)
    results.sort((a, b) => {
      switch (currentCriteria.sort) {
        case "name_asc":
          return (a.displayName || a.name || "").localeCompare(b.displayName || b.name || "", "th");
        case "rating": {
          const scoreA = Number(a.review_count) > 0 ? (Number(a.rating_avg || 5) * 100 + Number(a.review_count)) : (Number(a.likes_count) || Number(a.likes) || 0);
          const scoreB = Number(b.review_count) > 0 ? (Number(b.rating_avg || 5) * 100 + Number(b.review_count)) : (Number(b.likes_count) || Number(b.likes) || 0);
          return scoreB - scoreA || (b.isfeatured ? 1 : 0) - (a.isfeatured ? 1 : 0) || (Number(b.id) || 0) - (Number(a.id) || 0);
        }
        case "featured":
        default: {
          if (currentCriteria.zone) {
            const zDiff = getClientZoneRelevanceScore(b, currentCriteria.zone) - getClientZoneRelevanceScore(a, currentCriteria.zone);
            if (zDiff !== 0) return zDiff;
          }
          return (b.isfeatured ? 1 : 0) - (a.isfeatured ? 1 : 0) || (Number(b.id) || 0) - (Number(a.id) || 0);
        }
      }
    });
  

    const isAllOrNational = activeProvince === "all" || activeProvince === "national";
    const resolvedSlug = isAllOrNational ? "national" : activeProvince;
    const provinceDisplayName = isEN 
      ? (PROVINCE_EN_MAP[resolvedSlug] || "Thailand") 
      : (isAllOrNational ? "ทั่วไทย" : appState.provincesMap.get(resolvedSlug) || "ทั่วไทย");

    if (zoneDropdownEl && zoneDropdownEl.options.length > 1) {
      window.currentZoneSlug = (zoneDropdownEl.value || "").trim();
      const matchedDynZ = findDynamicZone(window.currentZoneSlug);
      window.currentZoneKey = matchedDynZ ? matchedDynZ.slug : "";
    }
    const isFilteredView =
      activeProvince !== "all" ||
      Boolean(currentCriteria.text) ||
      Boolean(currentCriteria.zone) ||
      (appState.activePillTag && appState.activePillTag !== "all") ||
      (currentCriteria.avail && currentCriteria.avail !== "all") ||
      Boolean(currentCriteria.budget) ||
      Boolean(currentCriteria.place) ||
      Boolean(currentCriteria.featured);
    renderDisplayArea(results, isFilteredView, totalMatchingCount);
    appState.currentFilters = currentCriteria;
    appState.filteredProfiles = results;
    replaceDomPlaceholders(provinceDisplayName, totalMatchingCount, activeProvince);
    
  } catch (err) {
    console.error("Filter error:", err);
  }
}

window.executeFilterAndRender = executeFilterAndRender;

  
 if (!window.__logoClickRegistered) {
    window.__logoClickRegistered = true;
    document.addEventListener('click', (e) => {
      if (e.target.closest('.luxe-star-crest, .star, .dancing-neon-star')) return;

      const logoEl = e.target.closest('.brand-luxe-logo');
      if (!logoEl) return;

      if (typeof triggerHaptic === 'function') triggerHaptic('light');

      // ⚡ เช็คก่อนว่า Lightbox เปิดอยู่จริงไหม ถ้าไม่เปิดก็ไม่ต้องสั่งปิดให้เสียเวลาคำนวณ
      const lightboxModal = document.getElementById("lightbox");
      if (lightboxModal && lightboxModal.classList.contains("active") && typeof window.closeLightboxModal === 'function') {
        window.closeLightboxModal(false);
      }

      const isHome = (window.location.pathname === '/' || window.location.pathname === '') && !window.location.search;
      if (isHome) {
        e.preventDefault();
        // ⚡ แยกการเลื่อนจอไปทำในเฟรมถัดไป เพื่อให้ Next Paint ตอบสนองทันทีใน 0 ms
        requestAnimationFrame(() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      } else {
        e.preventDefault();
        window.location.href = '/';
      }
    }, { capture: true });
  }

async function renderDisplayArea(profiles, isFilteredOrLocationView, totalCountOverride = null) {
  if (!domCache.profilesDisplayArea) return;

  const hasExistingSSR = domCache.profilesDisplayArea.querySelector(".profile-card-new");
  const hasSearchQuery = Boolean(domCache.searchInput?.value?.trim());
  const isPillFiltering = appState.activePillTag && appState.activePillTag !== "all";

  if (hasExistingSSR && (appState.renderId || 0) === 0 && !hasSearchQuery && !isPillFiltering && !isFilteredOrLocationView) {
    appState.renderId = 1;
    return;
  }

  appState.renderId = (appState.renderId || 0) + 1;
  const activeRenderId = appState.renderId;

  if (domCache.noResultsMessage) {
    domCache.noResultsMessage.classList.add("hidden");
    domCache.noResultsMessage.style.display = "none";
    domCache.noResultsMessage.innerHTML = "";
  }
  if (domCache.fetchErrorMessage) {
    domCache.fetchErrorMessage.classList.add("hidden");
    domCache.fetchErrorMessage.style.display = "none";
  }

  // 🟢 2. จัดการส่วน Featured (แนะนำ) ด้านบน
  if (domCache.featuredSection) {
    const isHomeView = !isFilteredOrLocationView &&
                       !window.location.pathname.includes("/location/") &&
                       !window.location.pathname.includes("/province/") &&
                       (!appState.activePillTag || appState.activePillTag === "all") &&
                       (!domCache.searchInput?.value?.trim());

    const alreadyHasCards = domCache.featuredContainer && domCache.featuredContainer.children.length > 0;

    if (isHomeView && alreadyHasCards) {
      domCache.featuredSection.classList.remove("hidden");
      appState.featuredIds = new Set(
        Array.from(domCache.featuredContainer.querySelectorAll(".profile-card-new"))
          .map(el => String(el.getAttribute("data-profile-id") || ""))
          .filter(Boolean)
      );
    } else if (isHomeView) {
      const rawFeatured = appState.allProfiles.filter(p => p.isfeatured || p.is_featured);
      const featuredList = rawFeatured.length > 0 ? rawFeatured.slice(0, 8) : appState.allProfiles.slice(0, 6);
      const hasFeatured = featuredList.length > 0;
      appState.featuredIds = new Set(featuredList.map(p => String(p.id)));

      domCache.featuredSection.classList.toggle("hidden", !hasFeatured);
      if (hasFeatured && domCache.featuredContainer) {
        await renderProfilesBatch(domCache.featuredContainer, featuredList, activeRenderId);
      }
    } else {
      domCache.featuredSection.classList.add("hidden");
      appState.featuredIds = new Set();
    }
  }

  // 🟢 3. กรณีค้นหาแล้ว "ไม่พบโปรไฟล์ตรงกับเงื่อนไข" (0 ผลลัพธ์)
  if (!profiles || profiles.length === 0) {
    domCache.profilesDisplayArea.innerHTML = "";
    if (domCache.noResultsMessage) {
      domCache.noResultsMessage.innerHTML = isEN ? `
        <div style="text-align: center; padding: 40px 20px; color: var(--text-muted);">
          <i class="fas fa-search" style="font-size: 32px; color: var(--violet-main); margin-bottom: 12px;"></i>
          <p style="font-size: 14px; font-weight: 700; color: #140F22; margin: 0 0 6px 0;">No profiles found matching your filters</p>
          <p style="font-size: 12px; color: #64748B; margin: 0;">Try clearing filters or selecting another province.</p>
        </div>
      ` : `
        <div style="text-align: center; padding: 40px 20px; color: var(--text-muted);">
          <i class="fas fa-search" style="font-size: 32px; color: var(--violet-main); margin-bottom: 12px;"></i>
          <p style="font-size: 14px; font-weight: 700; color: #140F22; margin: 0 0 6px 0;">ไม่พบโปรไฟล์ตรงกับเงื่อนไขการค้นหา</p>
          <p style="font-size: 12px; color: #64748B; margin: 0;">ลองเปลี่ยนคำค้นหา หรือเลือกหมวดหมู่อื่นดูนะคะ</p>
        </div>
      `;
      domCache.noResultsMessage.classList.remove("hidden");
      domCache.noResultsMessage.style.display = "block";
    }
    return;
  }

  const isExplicitLocationPath = window.location.pathname.includes("/location/") ||
                                 window.location.pathname.includes("/province/") ||
                                 window.location.pathname.startsWith("/profiles");

  // 🟢 4. กรณีเป็นมุมมองการค้นหา, เลือกแท็ก หรือเปิดหน้ารายจังหวัด
  if (isFilteredOrLocationView || isExplicitLocationPath || (appState.activePillTag && appState.activePillTag !== "all")) {
    const routeMatch = window.location.pathname.match(/^\/(?:location|province)\/([^/]+)(?:\/([^/]+))?/);
    const isProfilesPage = window.location.pathname.startsWith("/profiles");
    const currentLocSlug = routeMatch
      ? decodeURIComponent(routeMatch[1]).toLowerCase()
      : (domCache.provinceSelect?.value || "national");
   const rawUrlZone = routeMatch && routeMatch[2] ? decodeURIComponent(routeMatch[2]).trim() : "";
    const dynListForTitle = window.dynamicZonesByProvince?.[currentLocSlug] || [];
    const matchedDynTitle = dynListForTitle.find(z => z.slug.toLowerCase() === rawUrlZone.toLowerCase());
    const currentZoneParam = matchedDynTitle?.thai || window.currentZoneSlug || ZONE_SLUG_MAP[rawUrlZone.toLowerCase()] || rawUrlZone;
    const provinceLabel = isEN
      ? (PROVINCE_EN_MAP[currentLocSlug] || currentLocSlug)
      : (currentLocSlug === "national" ? "ทั่วไทย" : (appState.provincesMap.get(currentLocSlug) || "ทั่วไทย"));
    const zoneLabelText = currentZoneParam ? ` โซน${escapeHTML(currentZoneParam)}` : "";
    const searchKeyword = domCache.searchInput?.value?.trim();

    let sectionTitle = isEN
      ? `📍 Models in <span class="province-name-highlight">${escapeHTML(provinceLabel)}${zoneLabelText}</span>`
      : (currentLocSlug === "national"
          ? `📍 รวมโปรไฟล์ <span class="province-name-highlight">ไซด์ไลน์ทั่วไทย</span>`
          : `📍 น้องๆ ในจังหวัด <span class="province-name-highlight">${escapeHTML(provinceLabel)}${zoneLabelText}</span>`);
    if (searchKeyword) {
      sectionTitle = isEN ? `🔍 Results for "${escapeHTML(searchKeyword)}"` : `🔍 ผลการค้นหา "${escapeHTML(searchKeyword)}"`;
    } else if (appState.activePillTag && appState.activePillTag !== "all") {
      sectionTitle = isEN
        ? `✨ Style: <span class="province-name-highlight">#${escapeHTML(appState.activePillTag)}</span>`
        : `✨ หมวดหมู่: <span class="province-name-highlight">#${escapeHTML(appState.activePillTag)}</span>`;
    }

    const numMatch = typeof totalCountOverride === "number" ? totalCountOverride : profiles.length;
    const countBadgeText = isEN ? `${numMatch} Profiles` : `${numMatch} โปรไฟล์`;

    
    const wrapper = document.createElement("div");
    wrapper.className = "section-content-wrapper";
    wrapper.style.cssText = "margin-top: 24px; margin-bottom: 14px; width: 100%; box-sizing: border-box;";
    wrapper.innerHTML = `
      <div class="province-header-row">
          <h2 class="province-clean-title">
              ${sectionTitle}
          </h2>
          <span class="province-count-pill">
              <span class="pulse-dot-el"></span>
              <span>${countBadgeText}</span>
          </span>
      </div>
      <div class="profile-grid profiles-grid-row"></div>
    `;

    domCache.profilesDisplayArea.innerHTML = "";
    domCache.profilesDisplayArea.appendChild(wrapper);
    const gridContainer = wrapper.querySelector(".profile-grid");
    await renderProfilesBatch(gridContainer, profiles, activeRenderId);

  // 🟢 5. กรณีหน้าแรกทั่วไป: ตัดคนที่ชื่อซ้ำข้ามจังหวัดออก + สร้างปุ่มจังหวัดอัตโนมัติตรงกับ SSR
  } else {
    const sortedProfiles = [...profiles].sort((a, b) => {
      if (a.isfeatured && !b.isfeatured) return -1;
      if (!a.isfeatured && b.isfeatured) return 1;
      return 0;
    });
    const featuredIds = appState.featuredIds || new Set();
    
    const hotIds = window.__hotProfileIds || new Set();
    const feedProfiles = sortedProfiles.filter(
      p => !featuredIds.has(String(p.id)) && !hotIds.has(String(p.id))
    );
    const sourceForCounts = (appState.allProfiles && appState.allProfiles.length > 0) ? appState.allProfiles : profiles;
    const provCounts = {};
    sourceForCounts.forEach(pr => {
      let k = String(pr.provinceKey || "").toLowerCase().trim();
      if (k === "chiang_mai" || k === "chiang-mai") k = "chiangmai";
      if (k === "khonkaen" || k === "khon_kaen") k = "khon-kaen";
      if (k) provCounts[k] = (provCounts[k] || 0) + 1;
    });

    const ALL_PROVINCE_HUBS = [
      { key: "chiangmai", name: "เชียงใหม่", tag: "ภาคเหนือ" },
      { key: "khon-kaen", name: "ขอนแก่น", tag: "ภาคอีสาน" },
      { key: "phuket", name: "ภูเก็ต", tag: "ภาคใต้" },
      { key: "udonthani", name: "อุดรธานี", tag: "ภาคอีสาน" },
      { key: "chiangrai", name: "เชียงราย", tag: "ภาคเหนือ" },
      { key: "lampang", name: "ลำปาง", tag: "ภาคเหนือ" },
      { key: "bangkok", name: "กรุงเทพฯ", tag: "ภาคกลาง" },
      { key: "chonburi", name: "ชลบุรี-พัทยา", tag: "ภาคตะวันออก" },
      { key: "korat", name: "นครราชสีมา", tag: "ภาคอีสาน" },
      { key: "songkhla", name: "สงขลา-หาดใหญ่", tag: "ภาคใต้" },
      { key: "suratthani", name: "สุราษฎร์-สมุย", tag: "ภาคใต้" },
      { key: "ayutthaya", name: "อยุธยา", tag: "ภาคกลาง" },
      { key: "lamphun", name: "ลำพูน", tag: "ภาคเหนือ" },
      { key: "phitsanulok", name: "พิษณุโลก", tag: "ภาคเหนือ" }
    ];

    const hasFullCount = sourceForCounts.length >= (window.totalProfilesCount || sourceForCounts.length);
    const cityHubCardsHtml = ALL_PROVINCE_HUBS
      .filter(cp => (provCounts[cp.key] || 0) > 0)
      .map(cp => {
        const countBadge = hasFullCount
          ? `<span class="city-count-pill">${provCounts[cp.key]} คน</span>`
          : `<span style="color: #6D28D9; font-size: 12px; font-weight: 800;">&rarr;</span>`;
        return `
          <a href="/location/${cp.key}" class="city-hub-card">
            <div style="display: flex; align-items: center; gap: 9px;">
              <span class="city-pin-3d" aria-hidden="true"><i class="fas fa-map-marker-alt"></i></span>
              <div>
                <strong class="city-hub-name">${cp.name}</strong>
                <span class="city-hub-tag">${cp.tag}</span>
              </div>
            </div>
            ${countBadge}
          </a>
        `;
      }).join("");

    const cityHubsHtml = `
      <section class="national-city-hubs-section" style="margin-top: 20px; margin-bottom: 26px;">
        <div class="featured-header-clean-row" style="margin-bottom: 12px;">
          <div class="featured-title-flex">
            <span class="section-tag-mini"><i class="fas fa-map-marked-alt"></i> พื้นที่หลัก</span>
            <h2 class="clean-section-h2" style="font-size: 16px; margin: 0;">เลือกพื้นที่บริการ <span class="province-name-highlight">ครอบคลุมทั่วไทย</span></h2>
          </div>
          <a href="/locations" style="color: #7C3AED; font-size: 11.5px; font-weight: 800; text-decoration: none;">ดูทั้งหมด &rarr;</a>
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 10px;">
          ${cityHubCardsHtml}
        </div>
      </section>
    `;

    const totalLiveCount = (window.__hydrateDone ? sourceForCounts.length : window.totalProfilesCount) || sourceForCounts.length || profiles.length;
    const visibleHomeFeed = feedProfiles.slice(0, 24);

    const wrapper = document.createElement("div");
    wrapper.className = "section-content-wrapper";
    wrapper.style.cssText = "margin-top: 10px; margin-bottom: 14px; width: 100%; box-sizing: border-box;";
    wrapper.innerHTML = `
      ${cityHubsHtml}
      <div class="province-header-row">
          <h2 class="province-clean-title">
              <span class="province-pin-icon"><i class="fas fa-heart" style="color: #E11D48;"></i></span>
              <span class="province-prefix">สาวรับงาน &amp; ไซด์ไลน์</span>
              <span class="province-name-highlight">สไตล์ฟิวแฟน ยอดนิยมทั่วไทย</span>
          </h2>
          <span class="province-count-pill">
              <span class="pulse-dot-el"></span>
              <span>ทั้งหมดทั่วไทย (${totalLiveCount} โปรไฟล์)</span>
          </span>
      </div>
      <div class="profile-grid profiles-grid-row"></div>
      <div style="text-align: center; margin-top: 20px;">
        <a href="/profiles" style="display: inline-flex; align-items: center; gap: 8px; background: linear-gradient(135deg, #7C3AED 0%, #E11D48 100%); color: #FFFFFF; font-size: 13px; font-weight: 800; padding: 11px 24px; border-radius: 100px; text-decoration: none; box-shadow: 0 6px 20px rgba(124, 58, 237, 0.25);">
          <span>ดูโปรไฟล์สาวๆ ทั้งหมด (${totalLiveCount} คน)</span>
          <span>&rarr;</span>
        </a>
      </div>
    `;

    domCache.profilesDisplayArea.innerHTML = "";
    domCache.profilesDisplayArea.appendChild(wrapper);
    const gridContainer = wrapper.querySelector(".profile-grid");
    await renderProfilesBatch(gridContainer, visibleHomeFeed, activeRenderId);
  }
}

function initLazyGoogleMap(provinceName = "", currentSlug = "") {
    const mapIframe = document.getElementById("google-map");
    if (!mapIframe || mapIframe.dataset.mapBound === "true") return;
    if (!mapIframe.src || mapIframe.src === "about:blank" || mapIframe.src.endsWith("about:blank")) {
      mapIframe.dataset.mapBound = "true";
      const isAllOrNational = !currentSlug || currentSlug === "national" || currentSlug === "all";
      const serverDataSrc = mapIframe.getAttribute("data-src");
      const pathSegments = window.location.pathname.split("/").filter(Boolean);
      const isSubZone = Boolean(window.currentZoneSlug) || (pathSegments.length >= 3 && pathSegments[0] === "location");
      const currentZone = window.currentZoneSlug || (isSubZone && pathSegments[2] ? decodeURIComponent(pathSegments[2]) : "");
      const targetName = isAllOrNational ? "ทั่วไทย" : (provinceName || "ทั่วไทย");
      const zoom = isAllOrNational ? 6 : (currentZone ? 14 : 12);
      const queryText = isAllOrNational ? "ประเทศไทย" : `จังหวัด${targetName}${currentZone ? ` ${currentZone}` : ""}`;
      const targetMapSrc = serverDataSrc || `https://maps.google.com/maps?q=${encodeURIComponent(queryText)}&t=&z=${zoom}&ie=UTF8&iwloc=&output=embed`;

      if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              mapIframe.src = targetMapSrc;
              observer.disconnect();
            }
          });
        }, { rootMargin: "250px" });
        observer.observe(mapIframe);
      } else {
        mapIframe.src = targetMapSrc;
      }
    }
  }
  
  function replaceDomPlaceholders(provinceName, count, currentSlug) {
    const isAllOrNational = !currentSlug || currentSlug === "national" || currentSlug === "all";
    
    const hasFullClientData = window.__hydrateDone || (!window.isTruncatedClientData && appState.allProfiles?.length > 0);
    const totalCount = isAllOrNational
      ? (hasFullClientData ? deduplicateAcrossProvincesClient(appState.allProfiles).length : (window.totalProfilesCount || appState.allProfiles?.length || 0))
      : (typeof count === "number" ? count : (appState.filteredProfiles?.length || 0));

    // อัปเดตตัวเลขจำนวนโปรไฟล์สด
    const liveCounterEl = document.getElementById("live-profile-count");
    if (liveCounterEl) {
      liveCounterEl.textContent = `${totalCount}`;
    }

    // 🟢 2. อัปเดต aria-label บน #hero-section ทันที
    const heroSectionEl = document.getElementById("hero-section");
    if (heroSectionEl) {
      const targetName = isAllOrNational ? "ทั่วไทย" : (provinceName || "ทั่วไทย");
      const zoneSlug = window.currentZoneSlug ? String(window.currentZoneSlug).trim() : "";

      const dynamicAria = isAllOrNational
        ? "ศูนย์รวมสาวรับงานและไซด์ไลน์ทั่วไทย"
        : (zoneSlug
            ? `สาวรับงานและไซด์ไลน์${targetName} โซน${zoneSlug}`
            : `ศูนย์รวมสาวรับงานและไซด์ไลน์${targetName}`);

      heroSectionEl.setAttribute("aria-label", dynamicAria);
    }

    // 🟢 3. จัดการ Google Map Iframe Lazy Load
    initLazyGoogleMap(provinceName, currentSlug);
    
    // 🟢 4. จัดการตัวนับจำนวนจังหวัด (Live Province Count)
    const pathSegments = window.location.pathname.split("/").filter(Boolean);
    const isSubZone = Boolean(window.currentZoneSlug) || (pathSegments.length >= 3 && pathSegments[0] === "location");
    const liveProvinceEl = document.getElementById("live-province-count");
    const targetName = isAllOrNational ? "ทั่วไทย" : (provinceName || "ทั่วไทย");

    if (liveProvinceEl) {
      if (isSubZone) {
        liveProvinceEl.textContent = "1";
      } else {
        const activeProvsCount = new Set(
          (appState.allProfiles || []).map(p => p.provinceKey).filter(Boolean)
        ).size;
        liveProvinceEl.textContent = isAllOrNational ? `${activeProvsCount || 1}` : "1";
      }
    }

    // 🟢 5. ซิงค์หัวข้อ H2 น้องแนะนำให้ตรงกับ SSR
    const featuredH2 = document.getElementById("featured-heading");
    if (featuredH2) {
      if (isEN) {
        const enLocName = isAllOrNational ? "Thailand" : (PROVINCE_EN_MAP[currentSlug] || currentSlug);
        featuredH2.innerHTML = `Featured Companions in <span class="province-name-highlight">${escapeHTML(enLocName)}</span>`;
    } else {
        featuredH2.innerHTML = isAllOrNational
          ? `โปรไฟล์แนะนำ <span class="province-name-highlight">ทั่วไทย</span>`
          : `โปรไฟล์แนะนำ <span class="province-name-highlight">${escapeHTML(targetName)}</span>`;
      }
    }

    if (isEN) return;

    // 🟢 6. อัปเดตเนื้อหา SEO Drawer สำหรับหน้ารายจังหวัด
    try {
      const resolvedKey = isAllOrNational ? "national" : currentSlug;
      const seoData = SEO_PROVINCES_DATA[resolvedKey] || SEO_PROVINCES_DATA.national || {};

      const seoDrawerInner = document.querySelector("#seo-drawer-wrapper .seo-content-inner");
      if (seoDrawerInner && (!seoDrawerInner.innerHTML || seoDrawerInner.innerHTML.trim() === "")) {
        if (seoData.seoContent) seoDrawerInner.innerHTML = seoData.seoContent;
      }
    } catch (err) {
      console.error("replaceDomPlaceholders error:", err);
    }
  }

  function showSearchSuggestions(inputVal) {
    ensureAllProfilesNormalized();
    const popover = document.getElementById("search-suggestions");
    const clearBtn = document.getElementById("clear-search-btn");

    if (clearBtn) clearBtn.style.display = inputVal ? "block" : "none";
    if (!popover) return;

    const query = (inputVal || "").toLowerCase().trim();

    if (!query) {
      const activeProvince = domCache.provinceSelect?.value || window.currentProvinceSlug || "chiangmai";
      const dynList = window.dynamicZonesByProvince?.[activeProvince];
      const configObj = SEO_PROVINCES_DATA[activeProvince] || SEO_PROVINCES_DATA.national;
      let topZones = ["ตัวเมือง"];
      if (Array.isArray(dynList) && dynList.length > 0) {
        topZones = [...dynList].sort((a, b) => (b.count || 0) - (a.count || 0)).slice(0, 4).map(z => z.thai);
      } else if (configObj && configObj.zones) {
        topZones = configObj.zones.filter(z => z !== "ทั้งหมด").slice(0, 4);
      }

      const labelTopSearch = isEN ? "Popular Searches:" : "คำค้นหายอดนิยม:";
      const labelGFE = isEN ? "❤️ #GFE" : "❤️ #ฟิวแฟน";

      let html = '<div style="background-color: #FFFFFF; border: 1px solid rgba(124, 58, 237, 0.15); border-radius: 16px; padding: 14px; box-shadow: 0 10px 30px rgba(20, 10, 40, 0.08);">';
      html += `<div style="font-size: 11.5px; font-weight: 800; color: #7C3AED; margin-bottom: 8px; display: flex; align-items: center; gap: 4px;"><i class="fas fa-lightbulb" style="color: #D97706;"></i> ${labelTopSearch}</div>`;
      html += '<div style="display: flex; flex-wrap: wrap; gap: 6px;">';
      html += `<span data-action="suggestion" data-slug="${isEN ? "GFE" : "ฟิวแฟน"}" data-is-profile="false" style="background: #FFE4E6; border: 1px solid rgba(225, 29, 72, 0.2); color: #E11D48; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 100px; cursor: pointer;">${labelGFE}</span>`;
      html += '<span data-action="suggestion" data-slug="1500" data-is-profile="false" style="background: rgba(5, 150, 105, 0.08); border: 1px solid rgba(5, 150, 105, 0.2); color: #059669; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 100px; cursor: pointer;">💰 1,500.-</span>';

      topZones.forEach(z => {
        html += `<span data-action="suggestion" data-slug="${escapeHTML(z)}" data-is-profile="false" style="background: #EFE9F8; border: 1px solid rgba(0,0,0,0.06); color: #362E47; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 100px; cursor: pointer;">📍 ${escapeHTML(z)}</span>`;
      });

      html += "</div></div>";
      popover.innerHTML = html;
      popover.style.display = "block";
      return;
    }

    const matchedProvinces = Array.from(appState.provincesMap.entries())
      .filter(([k, nameThai]) => nameThai.toLowerCase().includes(query) || k.toLowerCase().includes(query))
      .slice(0, 2);

    const cleanKeyword = query.replace(/^(น้อง\s?)+/gi, "").trim();
    const matchedProfiles = appState.allProfiles.filter(p => {
      const name = (p.displayName || p.name || "").toLowerCase().replace(/^(น้อง\s?)+/gi, "").trim();
      const loc = (p.location || "").toLowerCase();
      const idStr = String(p.id || "");
      return name.includes(cleanKeyword) || loc.includes(query) || idStr === query;
    }).slice(0, 4);

    if (matchedProvinces.length === 0 && matchedProfiles.length === 0) {
      popover.style.display = "none";
      return;
    }

    let popoverHtml = '<div style="background-color: #FFFFFF; border: 1px solid rgba(124, 58, 237, 0.15); border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(20, 10, 40, 0.08);">';

    if (matchedProvinces.length > 0) {
      popoverHtml += `<div style="padding: 7px 12px; background: #EDE9FE; font-size: 11px; font-weight: 800; color: #7C3AED;">${isEN ? "🗺️ Browse Province" : "🗺️ ไปที่หน้าจังหวัด"}</div>`;
      matchedProvinces.forEach(([k, nameThai]) => {
        const provTitle = isEN ? (PROVINCE_EN_MAP[k] || nameThai) : `ไซด์ไลน์${nameThai}`;
        popoverHtml += `
          <div onclick="window.location.href='/location/${k}'" style="padding: 10px 14px; cursor: pointer; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(0,0,0,0.05); color: #0D081B; font-size: 13px; font-weight: 700; transition: background 0.2s;" onmouseover="this.style.background='#EFE9F8'" onmouseout="this.style.background='transparent'">
            <span>📍 ${provTitle}</span>
            <i class="fas fa-arrow-right" style="color: #7C3AED; font-size: 12px;"></i>
          </div>
        `;
      });
    }

    if (matchedProfiles.length > 0) {
      popoverHtml += `<div style="padding: 7px 12px; background: #EDE9FE; font-size: 11px; font-weight: 800; color: #7C3AED;">${isEN ? "✨ Featured Companions" : "✨ โปรไฟล์แนะนำ"}</div>`;
      matchedProfiles.forEach(p => {
        const avatar = p.images && p.images[0] ? p.images[0].src : DEFAULT_FALLBACK_IMG;
        popoverHtml += `
          <div class="suggestion-item" data-action="suggestion" data-slug="${escapeHTML(String(p.slug || p.id))}" data-is-profile="true" style="display: flex; align-items: center; gap: 10px; padding: 10px 14px; cursor: pointer; border-bottom: 1px solid rgba(0,0,0,0.04); transition: background 0.2s;" onmouseover="this.style.background='#EFE9F8'" onmouseout="this.style.background='transparent'">
              <img src="${avatar}" style="width: 38px; height: 38px; border-radius: 50%; object-fit: cover; border: 1px solid rgba(124,58,237,0.15);">
              <div style="flex: 1; min-width: 0; text-align: left;">
                  <div style="font-size: 13px; font-weight: 800; color: #0D081B;">${escapeHTML(p.displayName || p.name)}</div>
                  <div style="font-size: 11px; color: #716486;">📍 ${escapeHTML(p.location || p.provinceNameThai)}</div>
              </div>
              <span style="color: #059669; font-weight: 800; font-size: 13px;">${escapeHTML(p.displayPrice)}</span>
          </div>
        `;
      });
    }

    popoverHtml += "</div>";
    popover.innerHTML = popoverHtml;
    popover.style.display = "block";
  }

 function createProfileCardDOM(p, index = 20) {
    const container = document.createElement("div");
    container.className = "profile-card-new-container";

    // 🟢 แก้ตรงนี้: เช็ครูปจาก p.images ก่อน ถ้าไม่มีค่อยไปดึงจาก imagePath หรือ galleryPaths อย่างปลอดภัย
    let rawPath = "";
    if (p.images && p.images[0] && p.images[0].src && !p.images[0].src.includes("firstmodelhub.webp")) {
      rawPath = p.images[0].cardSrc || p.images[0].src;
    } else if (p.imagePath && !p.imagePath.includes("firstmodelhub.webp")) {
      rawPath = p.imagePath;
    } else if (p.image_url && !p.image_url.includes("firstmodelhub.webp")) {
      rawPath = p.image_url;
    } else if (p.imageUrl && !p.imageUrl.includes("firstmodelhub.webp")) {
      rawPath = p.imageUrl;
    } else if (Array.isArray(p.galleryPaths) && p.galleryPaths.length > 0) {
      rawPath = p.galleryPaths.find(g => g && !g.includes("firstmodelhub.webp")) || "";
    }

    const imgSrc = rawPath ? optimizeImg(rawPath, "card") : "https://firstmodelhub.com/images/firstmodelhub.webp";
    
    const pKey = (p.provinceKey || p.province_slug || "national").toString().toLowerCase();
    let rawName = p.displayName || p.name || "Model";
    const modelName = isEN ? (p.name_en || rawName.replace(/^(น้อง|สาว|พี่)\s?/gi, "").trim()) : formatDisplayName(rawName);
    
    
    const ageDisplay = p.safeAgeDisplay || (p.age && !["-", "0", "ไม่ระบุ"].includes(String(p.age).trim()) ? `${p.age} ปี` : "");
    let rawLoc = String(isEN ? (PROVINCE_EN_MAP[pKey] || p.location || "Thailand") : (p.location || p.provinceNameThai || "ทั่วไทย"));
    let locName = "";
    const JUNK_LOCS = ["ใกล้เคียง", "พื้นที่ใกล้เคียง", "และใกล้เคียง", "ในพื้นที่ใกล้เคียง"];
    const activeZone = window.currentZoneSlug ? window.currentZoneSlug.trim() : "";
    if (activeZone) {
      locName = activeZone;
    } else {
      const tokens = rawLoc
        .split(/[,/]|และใกล้เคียง|และ/)
        .map(s => s.replace(/^(โซน|ย่าน)\s*/gi, "").replace(/\.+$/, "").trim())
        .filter(s => s && !JUNK_LOCS.includes(s));
      locName = tokens[0] || (p.provinceNameThai || "ทั่วไทย");
      if (/^(ในตัวเมือง|ตัวเมือง|ในเมือง)$/.test(locName)) {
        locName = `ในเมือง${p.provinceNameThai || ""}`;
      }
      if (p.extraProvincesText) {
        locName = `${locName} ${p.extraProvincesText}`;
      }
    }

    const isOnline = p.isAvailable !== undefined 
      ? Boolean(p.isAvailable) 
      : !["ติดจอง", "ไม่ว่าง", "พัก", "หยุด", "สอบถามคิว", "สอบถาม", "busy", "off"].some(s => String(p.availability || p.status || "").toLowerCase().includes(s));
      
    const statusClass = isOnline ? "status-online" : "status-busy";
    const availText = isEN ? (isOnline ? "Available" : "Inquire") : (isOnline ? "รับงาน" : (p.availability || "สอบถามคิว"));
    const luxuryPrice = formatLuxuryRate(p.rate || p._price || p.price);
    const profileSlug = encodeURIComponent(p.slug || p.id);

    // 🟢 แปลงแท็ก #ฟิวแฟน ให้เป็น #ฟิวแฟน มาตรฐานเดียวทั้งระบบ
    const rawTags = Array.isArray(p.styleTags) ? p.styleTags : (Array.isArray(p.style_tags) ? p.style_tags : []);
    const cleanTags = rawTags
      .map(t => String(t).replace(/^#+/, "").trim())
      .map(t => (t === "ฟิวแฟน" || t === "ฟีลแฟน" || t === "ฟิวเเฟน" || t === "gfe") ? "ฟิวแฟน" : t)
      .filter(t => t && !t.includes("รับงาน") && !t.includes("ไซด์ไลน์") && t.length <= 16)
      .map(t => {
        if (!isEN) return t;
        const tagMap = {
          "ตรงปก": "Verified", "น่ารัก": "Cute", "ผิวขาว": "Fair", "ตัวเล็ก": "Petite",
          "ฟิวแฟน": "GFE", "เอาใจเก่ง": "Caring", "คุยสนุก": "Friendly",
          "สายฝอ": "Exotic", "อวบ": "Curvy", "ไม่เร่งรีบ": "Relaxed"
        };
        return tagMap[t] || t;
      });

    const defaultTag = isEN ? "#GFE" : "#ฟิวแฟน";
    const vibeTagsHtml = cleanTags.length > 0
      ? cleanTags.slice(0, 2).map(t => `<span class="card-vibe-pill">#${escapeHTML(t)}</span>`).join("")
      : `<span class="card-vibe-pill">${defaultTag}</span>`;

    const isFeaturedModel = Boolean(p.isfeatured || p.is_featured);
    const rawLikes = Number(p.likes_count || p.likes || 0) || 0;
    const revCount = Number(p.review_count || 0);
    const revAvg = Number(p.rating_avg || p.rating || 5.0);

    let rightBadgeHtml = "";
    if (isFeaturedModel || rawLikes >= 25 || revCount >= 2) {
      rightBadgeHtml = `<span class="badge-hot-tag"><span aria-hidden="true">🔥</span> แนะนำ</span>`;
    }

    const viewProfileAria = isEN ? `View profile of ${modelName}` : `ดูโปรไฟล์ ${modelName}`;
  
    const provLabel = p.provinceNameThai || "เชียงใหม่";
    const altZone = (locName && locName !== provLabel) ? ` โซน${locName}` : "";
    const richAltText = `${modelName}${altZone} ${provLabel} - FirstModelHub`;

  
    let socialBadgeHtml = "";
    if (revCount > 0) {
      socialBadgeHtml = `<span class="social-badge-rating"><i class="fas fa-star" aria-hidden="true"></i><span>${revAvg.toFixed(1)} (${revCount})</span></span>`;
    } else if (rawLikes >= 10) {
      socialBadgeHtml = `<span class="social-badge-likes"><i class="fas fa-heart" aria-hidden="true"></i><span>${rawLikes}</span></span>`;
    } else if (p.isVerified) {
      socialBadgeHtml = `<span class="badge-verified-mini">✓ ยืนยัน</span>`;
    }

    const article = document.createElement("article");
    article.className = "profile-card-new interactive-card";
    article.setAttribute("data-profile-id", p.id);
    article.setAttribute("data-profile-slug", p.slug || p.id);
    article.style.cssText = "aspect-ratio: 3/4.2; display: flex; flex-direction: column;"; 

    const srcsetAttr = (rawPath && imgSrc.includes("res.cloudinary.com"))
      ? `srcset="${imgSrc.replace("w_320,h_448", "w_240,h_336")} 240w, ${imgSrc} 320w, ${imgSrc.replace("w_320,h_448", "w_480,h_672")} 480w"`
      : "";

    article.innerHTML = `
     <img src="${imgSrc}" ${srcsetAttr}
       alt="${escapeHTML(richAltText)}" 
       width="320" 
       height="448" 
       class="profile-card-img" 
       sizes="(max-width: 600px) 46vw, (max-width: 1024px) 31vw, 240px"
           style="width: 100%; height: 100%; object-fit: cover; aspect-ratio: 320/448;" 
           loading="${index < 2 ? "eager" : "lazy"}"
           fetchpriority="auto"
           decoding="async" 
         onerror="this.onerror=null; this.removeAttribute('srcset'); this.src='${DEFAULT_FALLBACK_IMG}';" />

    <div class="profile-card-badges-top">
          <div class="badges-left">
              <span class="badge-status ${statusClass}">
                  <span class="status-dot"></span>
                  <span>${availText}</span>
              </span>
          </div>
          <div class="badges-right">
              ${rightBadgeHtml}
          </div>
      </div>
      
     <a href="/sideline/${profileSlug}" class="card-link" aria-label="${escapeHTML(viewProfileAria)}"><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;">${escapeHTML(viewProfileAria)}</span></a>


      <div class="profile-card-info-content">
          <div class="profile-card-tags-row">
              ${vibeTagsHtml}
          </div>
          
        <div class="profile-card-social-strip" style="display: flex; align-items: center; justify-content: flex-end; gap: 4px; margin-bottom: 4px; width: 100%;">
            ${socialBadgeHtml}
          </div>

          <div class="profile-card-title-row"> 
            <strong class="profile-card-name">${escapeHTML(modelName)}</strong> 
            ${ageDisplay ? `<span class="profile-card-age-tag">${escapeHTML(ageDisplay)}</span>` : ""}
          </div>
          <div class="profile-card-bottom-row">
              <span class="profile-card-location" title="${escapeHTML(rawLoc)}">
                  <i class="fas fa-map-marker-alt" aria-hidden="true"></i> ${escapeHTML(locName)}
              </span>
              <span class="profile-card-price">${luxuryPrice}</span>
          </div>
      </div>
    `;
    container.appendChild(article);
    return container;
  }

  // 3. ค้นหาช่วงบรรทัด ~725 ใน main.js (ฟังก์ชัน renderProfilesBatch) แทนที่ด้วย:
async function renderProfilesBatch(containerEl, profilesList, renderId) {
  if (!containerEl || !profilesList) return;
  containerEl.dataset.activeRenderId = renderId;
  containerEl.innerHTML = "";

  const BATCH_SIZE = 4; // วาดเฉพาะ 4 คนแรก (2 แถวบนจอมือถือ) ให้เสร็จในพริบตา
  const firstBatch = profilesList.slice(0, BATCH_SIZE);
  const remainingBatch = profilesList.slice(BATCH_SIZE);

  const fragment = document.createDocumentFragment();
  for (let i = 0; i < firstBatch.length; i++) {
    if (renderId !== undefined && Number(containerEl.dataset.activeRenderId) !== renderId) return;
    fragment.appendChild(createProfileCardDOM(firstBatch[i], i));
  }
  containerEl.appendChild(fragment);

  // ที่เหลือทยอยวาดทีละ 6 ใบต่อเฟรม ไม่ให้เกิดอาการค้างบนมือถือ
  if (remainingBatch.length > 0) {
    let offset = 0;
    const CHUNK = 6;
    const renderNextChunk = () => {
      if (renderId !== undefined && Number(containerEl.dataset.activeRenderId) !== renderId) return;
      const restFragment = document.createDocumentFragment();
      const limit = Math.min(offset + CHUNK, remainingBatch.length);
      for (let j = offset; j < limit; j++) {
        restFragment.appendChild(createProfileCardDOM(remainingBatch[j], BATCH_SIZE + j));
      }
      containerEl.appendChild(restFragment);
      offset = limit;
      if (offset < remainingBatch.length) {
        requestAnimationFrame(renderNextChunk);
      }
    };
    setTimeout(() => requestAnimationFrame(renderNextChunk), 16);
  }
}
    
  function createProvinceSectionDOM(provinceKey, provinceName, profilesList) {
    const wrapper = document.createElement("div");
    wrapper.className = "section-content-wrapper province-section";
    wrapper.id = `province-${provinceKey}`;
    wrapper.style.cssText = "margin-top: 36px; margin-bottom: 16px; width: 100%; box-sizing: border-box;";
    
    const displayTitle = isEN ? (PROVINCE_EN_MAP[provinceKey] || provinceName) : provinceName;
    const badgeText = `${profilesList.length} โปรไฟล์`;
    const headerPrefix = isEN ? `Models in` : `น้องๆ ในจังหวัด`;

    wrapper.innerHTML = `
      <div class="province-header-row">
          <a href="/location/${provinceKey}" class="province-title-link">
              <h2 class="province-clean-title">
                  <span class="province-pin-icon"><i class="fas fa-map-marker-alt" aria-hidden="true"></i></span>
                  <span class="province-prefix">${headerPrefix}</span>
                  <span class="province-name-highlight">${escapeHTML(displayTitle)}</span>
              </h2>
          </a>
          <a href="/location/${provinceKey}" class="province-count-pill">
              <span class="pulse-dot-el"></span>
              <span>${badgeText}</span>
              <i class="fas fa-chevron-right arrow-mini" aria-hidden="true"></i>
          </a>
      </div>
      <div class="profile-grid profiles-grid-row"></div>
    `;
    return wrapper;
  }

// ==============================================================================
  // 🟢 ระบบ LIGHTBOX MODAL & TOUCH GESTURES (สมบูรณ์แบบ 100% ไร้รอยต่อ)
  // ==============================================================================

  let currentActivePhotoIdx = 0;
  let currentActivePhotoList = [];

  function syncLightboxGalleryUI() {
    const fallbackImg = (typeof DEFAULT_FALLBACK_IMG !== "undefined")
      ? DEFAULT_FALLBACK_IMG
      : "https://firstmodelhub.com/images/firstmodelhub.webp";
    const displayName = window.__lightboxModelName || "Model";

    const dotsContainer = document.getElementById("lightbox-dots-indicator");
    const counterBadge = document.getElementById("lightbox-photo-counter");
    const thumbStrip = document.getElementById("lightboxThumbnailStrip");

    if (currentActivePhotoList.length > 1) {
      if (dotsContainer) {
        dotsContainer.innerHTML = currentActivePhotoList.map((_, i) =>
          `<span class="gallery-dot ${i === currentActivePhotoIdx ? 'active' : ''}"></span>`
        ).join("");
        dotsContainer.style.display = "flex";
      }
      if (counterBadge) {
        counterBadge.innerHTML = `<i class="fas fa-camera" style="font-size: 10px;"></i> <span>${currentActivePhotoIdx + 1}/${currentActivePhotoList.length}</span>`;
        counterBadge.style.display = "flex";
      }
      if (thumbStrip) {
        thumbStrip.style.cssText = "display: flex; gap: 8px; margin-top: 10px; overflow-x: auto; padding: 2px 2px 6px 2px; -webkit-overflow-scrolling: touch;";
        thumbStrip.innerHTML = currentActivePhotoList.map((img, i) => `
          <div class="lightbox-thumb-item ${i === currentActivePhotoIdx ? "active" : ""}" data-thumb-idx="${i}" style="width: 58px; height: 76px; border-radius: 10px; overflow: hidden; flex-shrink: 0; cursor: pointer; border: 2px solid ${i === currentActivePhotoIdx ? "#7C3AED" : "transparent"}; box-shadow: 0 2px 8px rgba(0,0,0,0.06);">
            <img src="${img.src || fallbackImg}" alt="${escapeHTML(displayName)} รูปที่ ${i + 1}" width="58" height="76" style="width: 100%; height: 100%; object-fit: cover; display: block;" loading="lazy">
          </div>
        `).join("");

        thumbStrip.querySelectorAll(".lightbox-thumb-item").forEach(item => {
          item.onclick = function (e) {
            e.stopPropagation();
            const idx = parseInt(this.getAttribute("data-thumb-idx"), 10);
            updateLightboxPhoto(idx);
          };
        });
      }
    } else {
      if (dotsContainer) { dotsContainer.innerHTML = ""; dotsContainer.style.display = "none"; }
      if (counterBadge) { counterBadge.innerHTML = ""; counterBadge.style.display = "none"; }
      if (thumbStrip) { thumbStrip.innerHTML = ""; thumbStrip.style.display = "none"; }
    }
  }



  function updateLightboxPhoto(idx) {
    if (!currentActivePhotoList || currentActivePhotoList.length === 0) return;

    if (idx < 0) idx = currentActivePhotoList.length - 1;
    if (idx >= currentActivePhotoList.length) idx = 0;

    currentActivePhotoIdx = idx;
    const targetIdx = idx; // 🔒 ล็อกลำดับรูป ป้องกันรูปก่อนหน้าโหลดเสร็จทีหลังแล้วมาทับรูปปัจจุบัน
    const heroImg = document.getElementById("lightboxHeroImage");
    if (!heroImg) return;

    if (typeof triggerHaptic === "function") triggerHaptic("light");

    const photoObj = currentActivePhotoList[idx] || {};
    const nextSrc = photoObj.fullSrc || photoObj.src || "https://firstmodelhub.com/images/firstmodelhub.webp";

    heroImg.style.opacity = "0.3";
    heroImg.style.transform = "scale(0.98)";

    const preloader = new Image();
    preloader.onload = () => {
      if (currentActivePhotoIdx !== targetIdx) return; // ข้ามถ้านิ้วปัดไปรูปอื่นแล้ว
      heroImg.src = nextSrc;
      heroImg.style.opacity = "1";
      heroImg.style.transform = "scale(1)";
    };
    preloader.onerror = () => {
      if (currentActivePhotoIdx !== targetIdx) return;
      if (currentActivePhotoList.length > 1) {
        const pos = currentActivePhotoList.indexOf(photoObj);
        if (pos !== -1) currentActivePhotoList.splice(pos, 1);
        const nextValidIdx = Math.min(idx, currentActivePhotoList.length - 1);
        syncLightboxGalleryUI();
        updateLightboxPhoto(nextValidIdx);
        return;
      }
      heroImg.src = "https://firstmodelhub.com/images/firstmodelhub.webp";
      heroImg.style.opacity = "1";
      heroImg.style.transform = "scale(1)";
    };
    preloader.src = nextSrc;

    const thumbStrip = document.getElementById("lightboxThumbnailStrip");
    if (thumbStrip) {
      thumbStrip.querySelectorAll(".lightbox-thumb-item").forEach((t, i) => {
        const isActive = (i === idx);
        t.classList.toggle("active", isActive);
        t.style.borderColor = isActive ? "#7C3AED" : "transparent";
        if (isActive) t.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      });
    }

    const dotsContainer = document.getElementById("lightbox-dots-indicator");
    if (dotsContainer) {
      dotsContainer.querySelectorAll(".gallery-dot").forEach((dot, i) => {
        dot.classList.toggle("active", i === idx);
      });
    }

    const counterBadge = document.getElementById("lightbox-photo-counter");
    if (counterBadge && currentActivePhotoList.length > 1) {
      counterBadge.innerHTML = `<i class="fas fa-camera" style="font-size: 10px;"></i> <span>${idx + 1}/${currentActivePhotoList.length}</span>`;
    }
  }
    
    function initLightboxImageSwipe() {
    const heroContainer = document.querySelector(".lightbox-hero-container");
    if (!heroContainer || heroContainer.dataset.swipeBound === "true") return;
    heroContainer.dataset.swipeBound = "true";

    let touchStartX = 0;
    let touchStartY = 0;
    let touchEndX = 0;
    let touchEndY = 0;
    let isSwiping = false;

    // 🟢 [เพิ่ม] เก็บพิกัดเริ่มต้นตอนนิ้วแตะจอ
    heroContainer.addEventListener("touchstart", (e) => {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchEndX = touchStartX;
      touchEndY = touchStartY;
      isSwiping = false;
    }, { passive: true });

    // 🟢 [เพิ่ม] อัปเดตพิกัดตามการลากนิ้ว เพื่อเช็คว่าเป็นการปัด (Swipe) หรือแค่แตะ (Tap)
    heroContainer.addEventListener("touchmove", (e) => {
      touchEndX = e.touches[0].clientX;
      touchEndY = e.touches[0].clientY;
      if (Math.abs(touchEndX - touchStartX) > 10 || Math.abs(touchEndY - touchStartY) > 10) {
        isSwiping = true;
      }
    }, { passive: true });

    heroContainer.addEventListener("touchend", (e) => {
      // 🔒 ถ้ามีรูปเดียว ไม่ต้องคำนวณการปัดหรือแตะรูปใดๆ ทั้งสิ้น ป้องกันตัวเลขเด้ง
      if (!currentActivePhotoList || currentActivePhotoList.length <= 1) return;

      const diffX = touchEndX - touchStartX;
      const diffY = touchEndY - touchStartY;

      // 1. ตรวจจับการปัดนิ้วซ้าย / ขวา (Swipe)
      if (Math.abs(diffX) > 35 && Math.abs(diffX) > Math.abs(diffY) * 1.3) {
        if (diffX < 0) {
          updateLightboxPhoto(currentActivePhotoIdx + 1);
        } else {
          updateLightboxPhoto(currentActivePhotoIdx - 1);
        }
      } 
      // 2. ตรวจจับการแตะรูปซ้าย/ขวา
      else if (!isSwiping && Math.abs(diffX) < 10 && Math.abs(diffY) < 10) {
        if (e.target.closest(".lightbox-dots-wrapper, .lightbox-top-brand, .lightbox-close-circle-btn, .sheet-drag-pill-bar")) {
          return;
        }
        const rect = heroContainer.getBoundingClientRect();
        const tapX = touchEndX - rect.left;
        if (tapX < rect.width * 0.35) {
          updateLightboxPhoto(currentActivePhotoIdx - 1);
        } else {
          updateLightboxPhoto(currentActivePhotoIdx + 1);
        }
      }
    }, { passive: true });
    
    let lastTouchTime = 0;
    heroContainer.addEventListener("touchend", () => {
      lastTouchTime = Date.now();
    }, { passive: true });

    heroContainer.addEventListener("click", (e) => {
      if (Date.now() - lastTouchTime < 450) return;
      if (e.target.closest(".lightbox-dots-wrapper, .lightbox-top-brand, .lightbox-close-circle-btn, .sheet-drag-pill-bar")) {
        return;
      }
      if (!currentActivePhotoList || currentActivePhotoList.length <= 1) return;
      const rect = heroContainer.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      if (clickX < rect.width * 0.35) {
        updateLightboxPhoto(currentActivePhotoIdx - 1);
      } else {
        updateLightboxPhoto(currentActivePhotoIdx + 1);
      }
    });
  }
  
function generateModalPersonaBox(profile, displayName, provName, zoneName) {
  const isEnMode = document.documentElement.lang === "en" || window.location.pathname.includes("-en");
  if (isEnMode) {
    return `
      <div style="background: #FFFFFF; border: 1.5px solid rgba(124, 58, 237, 0.15); border-radius: 16px; padding: 14px 16px; margin-bottom: 8px; box-shadow: 0 2px 8px rgba(124, 58, 237, 0.04);">
        <div style="display: flex; flex-direction: column; gap: 8px; font-size: 12px; color: #475569;">
          <div style="display: flex; align-items: flex-start; gap: 8px;">
            <i class="fas fa-heart" style="color: #E11D48; width: 14px; text-align: center; margin-top: 3px;"></i>
            <span><strong>Style:</strong> Girlfriend Experience (GFE) — friendly, relaxed, and natural company for dining, outings, or private dates.</span>
          </div>
          <div style="display: flex; align-items: flex-start; gap: 8px;">
            <i class="fas fa-map-marker-alt" style="color: #7C3AED; width: 14px; text-align: center; margin-top: 3px;"></i>
            <span><strong>Service Area:</strong> Standby in ${escapeHTML(provName)} — available for hotel &amp; condo outcall.</span>
          </div>
          <div style="display: flex; align-items: flex-start; gap: 8px;">
            <i class="fas fa-shield-alt" style="color: #059669; width: 14px; text-align: center; margin-top: 3px;"></i>
            <span><strong>Safety Policy:</strong> Pay in person upon meeting (100% zero advance deposit). Free cancellation if photos do not match.</span>
          </div>
        </div>
      </div>
    `;
  }

  let rawPersonalDesc = (profile._sanitized ? (profile.description || "") : sanitizeThaiText(profile.description || ""))
    .replace(/เรทราคา|รายละเอียดค่ะ|1500\/1/gi, "")
    .replace(/[ฃ͡➴˚˳*•ㅅ•づ♡]+/g, "")
    .trim();

  const speechText = (rawPersonalDesc.length >= 8) 
    ? rawPersonalDesc 
    : "ยินดีที่ได้รู้จักค่ะ ทักมาพูดคุยสอบถามคิวหรือนัดเวลาล่วงหน้าได้เลยนะคะ เทคแคร์เป็นกันเอง ไม่ดุค่ะ";

  const profileIdStr = String(profile.id || "1");
  const isVariantB = profileIdStr.charCodeAt(profileIdStr.length - 1) % 2 === 0;

  const rt = String(profile.room_type || "").toLowerCase().trim();
  const wh = escapeHTML(String(profile.work_hours || "").trim());
  const tagsArr = Array.isArray(profile.styleTags) ? profile.styleTags : (Array.isArray(profile.style_tags) ? profile.style_tags : []);
  const tagsText = escapeHTML(tagsArr.slice(0, 4).join(", "));
  const skin = escapeHTML(String(profile.skinTone || "").trim());
  const safeZoneText = escapeHTML(zoneName);
  const customBio = String(profile.custom_bio || "").trim();
  const introText = customBio ? escapeHTML(customBio) : `รายละเอียดสัดส่วนและพิกัดบริการอัปเดตล่าสุด${wh ? ` (รับงานช่วง ${wh})` : ""}${skin ? ` • ${skin}` : ""} นัดพบตัวจริงตรงปกแล้วค่อยชำระค่าดูแลหน้างาน ไม่มีมัดจำล่วงหน้าค่ะ`;
  const styleText = tagsText ? `เพื่อนเที่ยวสไตล์ ${tagsText} — ดูแลเป็นกันเอง สุภาพ และไม่เร่งเวลาที่ตกลง` : "ดูแลเป็นกันเอง สุภาพ ตรงเวลา และไม่เร่งรีบตามเวลาที่ตกลง";
  const locationText = rt === "incall"
    ? `มีห้องพักส่วนตัวโซน${safeZoneText} สะอาด ปลอดภัย ไม่ต้องเปิดโรงแรมเพิ่ม`
    : rt === "outcall"
      ? `เดินทางไปหาตามโรงแรมหรือที่พักส่วนตัวในโซน${safeZoneText} (แจ้งพิกัดนัดหมายทางไลน์ได้โดยตรง)`
      : rt === "both"
        ? `มีห้องส่วนตัวโซน${safeZoneText} และเดินทางไปหาตามโรงแรมใกล้เคียงได้ค่ะ`
        : `ให้บริการโซน${safeZoneText} (ทักไลน์เช็กพิกัดและรูปแบบสถานที่กับน้องโดยตรง)`;
  const safetyText = "การันตีความปลอดภัย: ชำระเงินโดยตรงเมื่อพบหน้ากันเท่านั้น ไม่มีการโอนมัดจำล่วงหน้าทุกกรณี";

  return `
    <div class="luxe-persona-card">
      <div class="luxe-persona-header">
        <span><svg viewBox="0 0 20 20" width="15" height="15" fill="none" style="vertical-align:-2.5px;margin-right:4px;flex-shrink:0;"><path d="M10 1.5L12.1 7.9L18.5 10L12.1 12.1L10 18.5L7.9 12.1L1.5 10L7.9 7.9L10 1.5Z" fill="#7C3AED"/><circle cx="15.8" cy="4.2" r="1.3" fill="#EC4899"/></svg> ข้อมูลบริการ &amp; สไตล์น้อง</span>
        ${wh ? `<span class="luxe-workhours-pill">🕒 ${wh}</span>` : ""}
      </div>
      <div class="luxe-persona-quote">
        <span class="quote-ico"><svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M10 7H6a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h2v2a2 2 0 0 1-2 2H5v2h1a4 4 0 0 0 4-4V9a2 2 0 0 0-2-2zm10 0h-4a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h2v2a2 2 0 0 1-2 2h-1v2h1a4 4 0 0 0 4-4V9a2 2 0 0 0-2-2z"/></svg></span>
        <p>"${escapeHTML(speechText)}"</p>
      </div>
      ${customBio ? `<p class="luxe-custom-bio">${escapeHTML(customBio)}</p>` : ""}
      <div class="luxe-persona-rows">
        <div class="luxe-persona-row">
          <span class="row-ico is-rose"><i class="fas fa-heart"></i></span>
          <div class="row-body"><strong>สไตล์ดูแล</strong><span>${styleText}${skin ? ` • ${skin}` : ""}</span></div>
        </div>
        <div class="luxe-persona-row">
          <span class="row-ico is-violet"><i class="fas fa-map-marker-alt"></i></span>
          <div class="row-body"><strong>พิกัด &amp; สถานที่</strong><span>${locationText}</span></div>
        </div>
        <div class="luxe-persona-row">
          <span class="row-ico is-emerald"><i class="fas fa-shield-alt"></i></span>
          <div class="row-body"><strong>เงื่อนไขนัดพบ</strong><span>${safetyText}</span></div>
        </div>
      </div>
    </div>
  `;
}

  // ==============================================================================
  // 🟢 LIGHTBOX MODAL ENGINE (OPTIMIZED FOR ZERO-REFLOW & ULTRA-FAST INP < 40ms)
  // ==============================================================================
  

  let isLightboxCurrentlyOpen = false;

  function openProfileWithHistory(targetProfile) {
    window.__returnUrlBeforeModal = window.location.pathname + window.location.search;
    window.__returnPathBeforeModal = window.location.pathname.replace(/\/+$/, "") || "/";
    window.__isFromProfiles = window.location.pathname.startsWith("/profiles");
    window.__modalPushDepth = 1;
    window.__closingAllModals = false;
    try {
      if (window.__returnPathBeforeModal.indexOf("/sideline/") !== 0) {
        sessionStorage.setItem("fmh_last_list_path", window.__returnUrlBeforeModal);
      }
      sessionStorage.setItem("fmh_modal_pushed", "1");
    } catch (_) {}
    const nextUrl = `/sideline/${encodeURIComponent(targetProfile.slug || targetProfile.id)}`;
    history.pushState({ fmhModal: true, returnUrl: window.__returnUrlBeforeModal }, "", nextUrl);
    window.openLightboxModal(targetProfile);
  }

  window.openLightboxModal = function (profile) {
    if (!profile) return;
    // ⚡ บังคับให้เบราว์เซอร์วาดโครงสร้าง Modal ทันทีในเฟรมปัจจุบัน (ลด Presentation Delay)
    const lightboxEl = document.getElementById("lightbox");
    if (lightboxEl) {
      lightboxEl.style.display = "flex";
      lightboxEl.style.visibility = "visible";
      lightboxEl.style.opacity = "1";
    }
    if (!profile) return;
    const lightboxEl = document.getElementById("lightbox");
    const contentWrapperEl = document.getElementById("lightbox-content-wrapper-el");
    const scrollBodyEl = document.getElementById("lightboxScrollBody");
    const dockEl = document.querySelector(".floating-app-dock");
    if (!lightboxEl) return;

    clearTimeout(window.__lightboxCloseTimer);
    lightboxEl.dataset.isClosing = "false";

    const wasAlreadyOpen = isLightboxCurrentlyOpen;
    isLightboxCurrentlyOpen = true;

    // สั่นแบบเบาไม่ขวาง Thread
    if (typeof triggerHaptic === "function") triggerHaptic("light");

    // 🔒 3. เตรียมข้อมูลสำคัญ
    const fallbackImg = (typeof DEFAULT_FALLBACK_IMG !== "undefined") 
      ? DEFAULT_FALLBACK_IMG 
      : "https://firstmodelhub.com/images/firstmodelhub.webp";

    const isEn = document.documentElement.lang === "en" || window.location.pathname.includes("-en");
    const cleanName = (profile.name || profile.displayName || "สาวสวย").replace(/^(น้อง\s?)+/gi, "").trim();
    const displayName = isEn ? cleanName : `น้อง${cleanName}`;
    const pProvinceThai = profile.provinceThai || profile.provinceNameThai || "เชียงใหม่";
    const pProvText = pProvinceThai; 
    const pLocation = profile.location || pProvinceThai;
    const primaryZone = pLocation.replace(/^(ในตัวเมือง|ตัวเมือง|โซน|ย่าน)\s*(\/|และ)?\s*/gi, "").split(/[,/]|และใกล้/)[0].trim() || pProvText;
    const profileSlug = encodeURIComponent(profile.slug || profile.id);
    const canonicalProfileUrl = `https://firstmodelhub.com/sideline/${profileSlug}`;

    const isAvail = profile.isAvailable !== undefined
      ? Boolean(profile.isAvailable)
      : !["ติดจอง", "ไม่ว่าง", "พัก", "หยุด", "สอบถามคิว", "สอบถาม", "busy", "off"].some(s => String(profile.availability || "").toLowerCase().includes(s));
    
    const availStatus = isEn 
      ? (isAvail ? "Available Now" : "Inquire Schedule") 
      : (profile.availability || (isAvail ? "พร้อมรับงาน" : "สอบถามคิว"));
    const statusColor = isAvail ? "#0F766E" : "#E11D48";

    // ⚡ 4. หยอดข้อมูลส่วนหัวและสถานะ
    if (contentWrapperEl) contentWrapperEl.classList.remove("is-scrolled");
    if (scrollBodyEl) {
      scrollBodyEl.scrollTop = 0;
      if (!scrollBodyEl.dataset.luxeScrollBound) {
        scrollBodyEl.dataset.luxeScrollBound = "1";
        scrollBodyEl.addEventListener("scroll", () => {
          const cw = document.getElementById("lightbox-content-wrapper-el");
          if (cw) cw.classList.toggle("is-scrolled", scrollBodyEl.scrollTop > 180);
        }, { passive: true });
      }
    }

    const nameMainEl = document.getElementById("lightbox-profile-name-main");
    if (nameMainEl) {
      nameMainEl.innerHTML = `
        <span class="lightbox-name-gradient">${escapeHTML(displayName)}</span>
        ${profile.isVerified ? '<span class="fmh-verified-chip"><i class="fas fa-check-circle"></i> ยืนยัน</span>' : ""}
      `;
    }

    const tagsEl = document.getElementById("lightboxTags");
    if (tagsEl) {
      const tagList = (Array.isArray(profile.styleTags) ? profile.styleTags : []).map(t => String(t || "").replace(/^#+/, "").trim()).filter(Boolean).slice(0, 6);
      if (tagList.length > 0) {
        tagsEl.innerHTML = tagList.map(t => `<span class="lightbox-tag-pill">#${escapeHTML(t)}</span>`).join("");
        tagsEl.style.display = "flex";
      } else {
        tagsEl.innerHTML = "";
        tagsEl.style.display = "none";
      }
    }

    const availBadgeWrapper = document.getElementById("lightbox-availability-badge-wrapper");
    if (availBadgeWrapper) {
      const topRevCount = Number(profile.review_count || 0);
      const topRevAvg = Number(profile.rating_avg || 5).toFixed(1);
      const topRatingChip = topRevCount > 0
        ? `<button type="button" id="lightbox-top-rating-chip" onclick="document.getElementById('lightboxReviewsSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });" style="background: #FFFBEB; border: 1px solid rgba(245, 158, 11, 0.45); color: #92400E; padding: 4px 9px; border-radius: 100px; font-size: 11px; font-weight: 800; display: inline-flex; align-items: center; gap: 3px; cursor: pointer;"><span style="color: #D97706;">★</span><span>${topRevAvg} (${topRevCount})</span></button>`
        : "";
      availBadgeWrapper.innerHTML = `
        <div style="display: inline-flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 5px;">
          ${topRatingChip}
          <span class="lightbox-status-pill ${isAvail ? "is-available" : "is-busy"}">
              <span class="status-dot"></span>
              <span>${escapeHTML(availStatus)}</span>
          </span>
        </div>
      `;
    }

    // ⚡ 5. จัดการรูปภาพหลักทันที (ไม่กระตุก ไม่ภาพวาบ)
    const rawImages = Array.isArray(profile.images) && profile.images.length > 0
      ? profile.images
      : [{ src: fallbackImg, fullSrc: fallbackImg }];

    const filteredImages = rawImages.filter(img => img && !(img.src || "").includes("firstmodelhub.webp"));
    currentActivePhotoList = filteredImages.length > 0 ? filteredImages : rawImages;
    currentActivePhotoIdx = 0;

    window.__lightboxModelName = displayName;
    window.__lightboxSessionId = Date.now();

    const heroImg = document.getElementById("lightboxHeroImage");
    if (heroImg) {
      const firstPhoto = currentActivePhotoList[0] || {};
      const instantSrc = firstPhoto.cardSrc || firstPhoto.src || fallbackImg;
      const hiResSrc = firstPhoto.fullSrc || instantSrc;

      heroImg.onload = null;
      heroImg.onerror = function() {
        this.onerror = null;
        this.src = fallbackImg;
      };
      heroImg.style.opacity = "1";
      heroImg.style.transform = "scale(1)";
      heroImg.src = instantSrc;
      heroImg.alt = isEn
        ? `${displayName} VIP Companion in ${pProvText} - FirstModelHub`
        : `${displayName} เพื่อนเที่ยวฟิวแฟน${pProvText} โซน${primaryZone} ตรงปก 100% - FirstModelHub`;

      if (hiResSrc && hiResSrc !== instantSrc) {
        const currentSid = window.__lightboxSessionId;
        setTimeout(() => {
          if (window.__lightboxSessionId !== currentSid || !isLightboxCurrentlyOpen) return;
          const hiLoader = new Image();
          hiLoader.onload = () => {
            if (window.__lightboxSessionId === currentSid && isLightboxCurrentlyOpen) {
              heroImg.src = hiResSrc;
            }
          };
          hiLoader.src = hiResSrc;
        }, 80);
      }
    }

    // ⚡ เปิดแสดงผลหลังจากเตรียมหัวข้อและรูปเสร็จแล้ว (ลด Layout/Paint ซ้ำซ้อน)
    lightboxEl.style.display = "flex";
    lightboxEl.style.transition = "none";
    lightboxEl.style.visibility = "visible";
    lightboxEl.style.pointerEvents = "auto";
    window.__setLayerA11y(lightboxEl, true);
    lightboxEl.classList.add("active");
    lightboxEl.style.opacity = "1";

    if (contentWrapperEl) {
      contentWrapperEl.style.transition = "none";
      contentWrapperEl.style.transform = "translate3d(0, 0, 0) scale(1)";
      contentWrapperEl.style.opacity = "1";
    }

    if (wasAlreadyOpen && scrollBodyEl) {
      requestAnimationFrame(() => { scrollBodyEl.scrollTop = 0; });
    }

    // ⚡ 6. แสดงข้อมูลสเปกเฉพาะที่มีจริง + อัตราค่าบริการ
    const safeAge = profile.safeAgeDisplay || (profile.age && !["-", "0", "ไม่ระบุ"].includes(String(profile.age).trim()) ? `${profile.age} ปี` : "");
    const safeStats = profile.safeStats || (profile.stats && !["-", "0", "ไม่ระบุ"].includes(String(profile.stats).trim()) ? profile.stats : "");
    const safeHeight = profile.safeHeight || (profile.height && !["-", "0", "ไม่ระบุ"].includes(String(profile.height).trim()) ? `${profile.height} ซม.` : "");
    const displayPrice = profile.displayPrice || (profile.rate ? `${parseInt(profile.rate, 10).toLocaleString()}.-` : "1,500.-");

    const statTiles = [
      safeAge ? `<div class="bento-stat-tile" style="background: #F0ECF8; border-radius: 14px; padding: 10px 4px; text-align: center;"><div style="font-size: 10.5px; color: #827894; font-weight: 700;">${isEn ? "Age" : "อายุ"}</div><div style="font-weight: 900; font-size: 14px; color: #140F22; margin-top: 2px;">${escapeHTML(safeAge)}</div></div>` : "",
      safeStats ? `<div class="bento-stat-tile" style="background: #F0ECF8; border-radius: 14px; padding: 10px 4px; text-align: center;"><div style="font-size: 10.5px; color: #827894; font-weight: 700;">${isEn ? "Stats" : "สัดส่วน"}</div><div style="font-weight: 900; font-size: 14px; color: #140F22; margin-top: 2px;">${escapeHTML(safeStats)}</div></div>` : "",
      safeHeight ? `<div class="bento-stat-tile" style="background: #F0ECF8; border-radius: 14px; padding: 10px 4px; text-align: center;"><div style="font-size: 10.5px; color: #827894; font-weight: 700;">${isEn ? "Height" : "ส่วนสูง"}</div><div style="font-weight: 900; font-size: 14px; color: #140F22; margin-top: 2px;">${escapeHTML(safeHeight)}</div></div>` : ""
    ].filter(Boolean);

    const __stage1Sid = window.__lightboxSessionId;
    setTimeout(() => {
      if (!isLightboxCurrentlyOpen || window.__lightboxSessionId !== __stage1Sid) return;
      const detailsCompactEl = document.getElementById("lightboxDetailsCompact");
      if (detailsCompactEl) {
        const specCells = [
          safeAge ? `<div class="luxe-spec-cell"><span class="spec-lbl">${isEn ? "Age" : "อายุ"}</span><strong class="spec-val">${escapeHTML(safeAge)}</strong></div>` : "",
          safeStats ? `<div class="luxe-spec-cell"><span class="spec-lbl">${isEn ? "Stats" : "สัดส่วน"}</span><strong class="spec-val">${escapeHTML(safeStats)}</strong></div>` : "",
          safeHeight ? `<div class="luxe-spec-cell"><span class="spec-lbl">${isEn ? "Height" : "ส่วนสูง"}</span><strong class="spec-val">${escapeHTML(safeHeight)}</strong></div>` : ""
        ].filter(Boolean);
        const locMain = primaryZone || pLocation;
        const showProvSub = pProvText && locMain && !String(locMain).includes(pProvText);
        const locPillHtml = `<span class="luxe-loc-badge"><i class="fas fa-map-marker-alt"></i> ${escapeHTML(locMain)}${showProvSub ? ` · ${escapeHTML(pProvText)}` : ""}</span>`;
        const tagsTarget = document.getElementById("lightboxTags");
        if (tagsTarget) {
          const existingTags = Array.from(tagsTarget.querySelectorAll(".lightbox-tag-pill")).map(el => el.outerHTML).join("");
          tagsTarget.innerHTML = locPillHtml + existingTags;
          tagsTarget.style.display = "flex";
        }
        detailsCompactEl.innerHTML = `
          ${specCells.length > 0 ? `<div class="luxe-specs-grid" style="grid-template-columns: repeat(${specCells.length}, minmax(0, 1fr));">${specCells.join("")}</div>` : ""}
          ${!tagsTarget ? `<div class="luxe-location-row">${locPillHtml}</div>` : ""}
        `;
      }

      const parseFn = window.parseRateToNumber || ((r) => 1500);
      const rateNum = parseFn(profile._price || profile.rate || profile.price);
      const ratesGrid = document.getElementById("lightboxRatesGrid");
      if (ratesGrid) {
        const rate2Hrs = Math.round((rateNum * 1.8) / 100) * 100;
        const rateOvernight = Math.round((rateNum * 4.5) / 500) * 500;
        ratesGrid.innerHTML = `
          <div class="rate-tier-card is-featured">
            <span class="time-lbl">${isEn ? "1 Hr." : "1 ชม."}</span>
            <span class="time-sub">${isEn ? "Standard" : "มาตรฐาน"}</span>
            <strong>${rateNum.toLocaleString()}.-</strong>
          </div>
          <div class="rate-tier-card">
            <span class="time-lbl">${isEn ? "2 Hrs." : "2 ชม."}</span>
            <span class="time-sub">${isEn ? "Chill" : "ชิลล์"}</span>
            <strong>${rate2Hrs.toLocaleString()}.-</strong>
          </div>
          <div class="rate-tier-card is-overnight">
            <span class="time-lbl">${isEn ? "Overnight" : "ค้างคืน"}</span>
            <span class="time-sub">${isEn ? "Full Night" : "เหมาคืน"}</span>
            <strong>${rateOvernight.toLocaleString()}.-</strong>
          </div>
        `;
      }
      const miniTitleEl = document.getElementById("lightboxTopMiniTitle");
      if (miniTitleEl) {
        miniTitleEl.innerHTML = `<span class="mini-name">${escapeHTML(displayName)}</span><span class="mini-price">${rateNum.toLocaleString()}.-</span>`;
      }


      const rawLine = String(profile.line_id || profile.lineId || profile.line || "").trim();
      const isInvalidLine =
        !rawLine ||
        ["-", "null", "undefined", "ไม่ระบุ"].includes(rawLine.toLowerCase()) ||
        /ZRDtq11|vos730x|318afxwt|6Lj8m9G|rfVWHHN|c5BT0CA|sq2dBVx|tAvKT9Q|w2bWVLZ|p3e59fAb|w4AyxFu|132eodda|698yacfm|221ktbsk|store\.line\.me/i.test(rawLine);

      const pidNum = Number(profile.id);
      const isLiveHost = !["localhost", "127.0.0.1"].includes(window.location.hostname);
      let lineUrl = (isLiveHost && Number.isInteger(pidNum) && pidNum > 0)
        ? `/go/line?id=${encodeURIComponent(pidNum)}`
        : "https://line.me/ti/p/u8Bz9HsaY8";
      if (lineUrl.startsWith("https://") && !isInvalidLine) {
        if (/^(?:https?:\/\/|\/?go\/line)/i.test(rawLine)) lineUrl = rawLine.startsWith("go/") ? "/" + rawLine : rawLine;
        else if (rawLine.startsWith("@")) lineUrl = `https://page.line.me/${rawLine.replace(/^@+/, "")}`;
        else {
          const cleanId = rawLine.replace(/[^a-zA-Z0-9_\-\.]/g, "");
          if (cleanId) lineUrl = `https://line.me/ti/p/~${cleanId}`;
        }
      }

      const lineWrapper = document.getElementById("line-btn-sticky-wrapper");
      if (lineWrapper) {
        const lineBtnText = isEn ? `Chat ${displayName}` : `ทัก LINE น้อง${cleanName}`;
        const safeLineHref = escapeHTML(lineUrl);
        lineWrapper.innerHTML = `
          <div class="lightbox-sticky-cta-row">
            <a href="${safeLineHref}" target="_blank" rel="noopener nofollow" class="lightbox-line-cta" onclick="window.trackLineClick('${escapeHTML(String(profile.id))}')">
                <i class="fab fa-line" style="font-size: 18px; flex-shrink: 0;"></i>
                <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHTML(lineBtnText)}</span>
                <span class="cta-pay-pill">${isEn ? "Pay on Arrival" : "จ่ายหน้างาน"}</span>
            </a>
            <button type="button" class="lightbox-icon-circle-btn" data-action="share-profile" data-profile-name="${escapeHTML(displayName)}" data-profile-url="${escapeHTML(canonicalProfileUrl)}" aria-label="แชร์โปรไฟล์">
                <i class="fas fa-share-alt" style="font-size: 14px;"></i>
            </button>
            <button type="button" class="fmh-save-btn ${(window.isProfileSaved && window.isProfileSaved(profile.id)) ? "is-saved" : ""}" data-action="toggle-save" data-profile-id="${profile.id}" aria-label="บันทึกรายการโปรด">♥</button>
          </div>
        `;
      }
    }, 45);

    // 🚀 STAGE 2: แบ่งการเรนเดอร์ส่วนล่างออกเป็น 2 เฟรมย่อย ไม่บล็อกเธรดหลัก
    const runDeferredStep2 = () => {
      const relatedTitle = document.getElementById("lightboxRelatedTitle");
      if (relatedTitle) {
        relatedTitle.textContent = isEn ? `Recommended Models in ${pProvText}` : `น้องๆ แนะนำเพิ่มเติมในจังหวัด${pProvText}`;
      }

      const relatedGrid = document.getElementById("lightboxRelatedGrid");
      const relatedMore = document.getElementById("lightboxRelatedMoreLink");
      if (relatedGrid) {
        const pKey = (profile.provinceKey || profile.province_slug || "chiangmai").toLowerCase();
        const rawPool = appState.rawList.length > 0 ? appState.rawList : (window.profilesData || []);

        // 1. ดึงชื่อ รูป และ person_key ของน้องโปรไฟล์ปัจจุบันที่กำลังเปิดดูอยู่ (ไม่ให้แนะนำตัวเอง)
        const getCleanName = (name) => (name || "").replace(/^(น้อง|สาว|พี่)\s*/gi, "").trim().toLowerCase();
        const getImgSig = (url) => String(url || "").split("?")[0].split("/").pop().replace(/\.(webp|jpg|jpeg|png|avif)$/i, "").toLowerCase();

        const currentName = getCleanName(profile.displayName || profile.name);
        const currentImgSig = getImgSig(profile.imagePath || (profile.images && profile.images[0]?.src));
        const currentPersonKey = String(profile.person_key || "").trim();

        // ตัวกันซ้ำ: เก็บชื่อ, รหัสรูป และ person_key ที่เคยหยิบไปแล้ว
        const seenNames = new Set(currentName ? [currentName] : []);
        const seenImgs = new Set(currentImgSig && currentImgSig !== "firstmodelhub" ? [currentImgSig] : []);
        const seenKeys = new Set(currentPersonKey ? [currentPersonKey] : []);

        const sameRaw = [];
        const otherRaw = [];

        // 2. ลูปคัดกรองโดยตัดคนที่ซ้ำกันออกทันที
        for (let i = 0; i < rawPool.length; i++) {
          const item = rawPool[i];
          if (!item || String(item.id) === String(profile.id)) continue;

          const itemCleanName = getCleanName(item.displayName || item.name);
          const itemImgSig = getImgSig(item.imagePath || item.image_url || (item.images && item.images[0]?.src));
          const itemPersonKey = String(item.person_key || "").trim();

          
          if (!itemCleanName || seenNames.has(itemCleanName)) continue;
          if (itemImgSig && itemImgSig !== "firstmodelhub" && seenImgs.has(itemImgSig)) continue;
          if (itemPersonKey && seenKeys.has(itemPersonKey)) continue;

          
          seenNames.add(itemCleanName);
          if (itemImgSig && itemImgSig !== "firstmodelhub") seenImgs.add(itemImgSig);
          if (itemPersonKey) seenKeys.add(itemPersonKey);

          const itemProv = String(item.provinceKey || item.province_slug || "").toLowerCase();
          if (itemProv === pKey) {
            sameRaw.push(item);
          } else {
            otherRaw.push(item);
          }

          
          if (sameRaw.length >= 6) break;
        }

        
        
        let candidatesRaw = sameRaw.slice(0, 6);

        // ถ้าจังหวัดนั้นมีน้องน้อยกว่า 6 คน ให้แสดงเท่าที่มี (ไม่เอาจังหวัดอื่นมาปนให้ลูกค้าสับสน)
        const candidates = candidatesRaw.map(r => getOrNormalizeProfile(r.id, r.slug) || r).filter(Boolean);

        
        if (candidates.length > 0) {
          relatedGrid.innerHTML = candidates.map(rm => {
            const rmName = rm.displayName || formatDisplayName(rm.name || "สาวสวย");
            const rmImg = rm.images && rm.images[0] ? (rm.images[0].src || rm.images[0]) : optimizeImg(rm.imagePath || "", "card");
            const rmSlug = encodeURIComponent(rm.slug || rm.id);
            const rmRevCount = Number(rm.review_count || 0);
            const rmRevAvg = Number(rm.rating_avg || 5).toFixed(1);
            const rmBadge = rmRevCount > 0
              ? `<span style="position: absolute; top: 5px; right: 5px; background: rgba(15, 10, 26, 0.86); border: 1px solid rgba(251, 191, 36, 0.65); color: #FDE68A; font-size: 9.5px; font-weight: 800; padding: 2px 6px; border-radius: 999px; line-height: 1.2;">★ ${rmRevAvg}</span>`
              : "";
            return `
              <div class="lightbox-related-item" data-profile-id="${rm.id}" data-profile-slug="${rmSlug}" style="position: relative; background: #FFFFFF; border-radius: 12px; overflow: hidden; border: 1.5px solid rgba(124, 58, 237, 0.12); text-align: center; cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,0.03);">
                ${rmBadge}
                <img src="${rmImg}" alt="${escapeHTML(rmName)}" loading="lazy" decoding="async" width="100" height="125" style="width: 100%; aspect-ratio: 4/5; object-fit: cover; display: block;">
                <div style="padding: 6px 2px; font-size: 11px; font-weight: 800; color: #140F22;">${escapeHTML(rmName)}</div>
              </div>
            `;
          }).join("");

          relatedGrid.onclick = function (e) {
            const card = e.target.closest(".lightbox-related-item");
            if (!card) return;
            e.preventDefault();
            const tId = card.getAttribute("data-profile-id");
            const tSlug = decodeURIComponent(card.getAttribute("data-profile-slug") || "");
            const targetProfile = getOrNormalizeProfile(tId, tSlug);
            if (targetProfile) {
              if (window.__modalPushDepth) {
                window.__modalPushDepth += 1;
                history.pushState(
                  { fmhModal: true, returnUrl: window.__returnUrlBeforeModal },
                  "",
                  `/sideline/${encodeURIComponent(targetProfile.slug || targetProfile.id)}`
                );
                window.openLightboxModal(targetProfile);
              } else {
                openProfileWithHistory(targetProfile);
              }
            } else {
              window.location.href = `/sideline/${encodeURIComponent(tSlug || tId)}`;
            }
          };
        }

       if (relatedMore) {
          let originFullUrl = "";
          try {
            originFullUrl = window.__returnUrlBeforeModal || sessionStorage.getItem("fmh_last_list_path") || "";
          } catch (_) {
            originFullUrl = window.__returnUrlBeforeModal || "";
          }

          const safeDecodeUri = (str) => {
            try { return decodeURIComponent(String(str || "")); }
            catch (_) { return String(str || ""); }
          };

          const formatZoneLabel = (zName, provName) => {
            const cleanZ = String(zName || "").replace(/^โซน\s*/i, "").trim();
            if (!cleanZ) return provName || "";
            const skipZonePrefix = /^(?:ในตัวเมือง|ตัวเมือง|ในเมือง|หลัง|หน้า|รอบ|เกาะ|ย่าน|โซน)/.test(cleanZ);
            const zonePhrase = skipZonePrefix ? cleanZ : `โซน${cleanZ}`;
            if (provName && !cleanZ.includes(provName)) {
              return `${zonePhrase} (${provName})`;
            }
            return zonePhrase;
          };

          const rawOriginPath = originFullUrl.split("?")[0].trim();
          const originPathOnly = rawOriginPath ? (rawOriginPath.replace(/\/+$/, "") || "/") : "";
          const originSegs = originPathOnly.split("/").filter(Boolean);

          let backTargetUrl = "";
          let backLinkLabel = "";

          if (originPathOnly === "/" || originPathOnly === "/index-en") {
            backTargetUrl = originFullUrl || "/";
            backLinkLabel = isEn ? "View all models in Thailand →" : "ดูน้องๆ รับงานทั่วไทยทั้งหมด →";
          } else if (originPathOnly === "/profiles") {
            backTargetUrl = originFullUrl;
            backLinkLabel = isEn ? "View all profiles →" : "ดูโปรไฟล์น้องๆ ทั้งหมด →";
          } else if (originPathOnly === "/locations") {
            backTargetUrl = originFullUrl;
            backLinkLabel = isEn ? "View all service locations →" : "ดูพื้นที่ให้บริการทั้งหมด →";
          } else if ((originSegs[0] === "location" || originSegs[0] === "province") && originSegs.length === 2) {
            const origProvSlug = safeDecodeUri(originSegs[1]).toLowerCase();
            const origProvName = isEn
              ? (PROVINCE_EN_MAP[origProvSlug] || origProvSlug)
              : (appState.provincesMap.get(origProvSlug) || window.currentProvinceName || pProvText);
            backTargetUrl = originFullUrl;
            backLinkLabel = isEn
              ? `View all models in ${origProvName} →`
              : `ดูน้องๆ รับงานจังหวัด${origProvName}ทั้งหมด →`;
          } else if ((originSegs[0] === "location" || originSegs[0] === "province") && originSegs.length >= 3) {
            const origProvSlug = safeDecodeUri(originSegs[1]).toLowerCase();
            const origZoneSlug = safeDecodeUri(originSegs[2]).trim();
            const origProvName = isEn
              ? (PROVINCE_EN_MAP[origProvSlug] || origProvSlug)
              : (appState.provincesMap.get(origProvSlug) || window.currentProvinceName || pProvText);
            const dynOrigZones = window.dynamicZonesByProvince?.[origProvSlug] || [];
            const matchedOrigZone = dynOrigZones.find(z => z.slug.toLowerCase() === origZoneSlug.toLowerCase());
            const origZoneLabel = matchedOrigZone?.thai ||
              (window.currentZoneSlug && window.currentZoneKey === origZoneSlug ? window.currentZoneSlug : origZoneSlug);
            backTargetUrl = originFullUrl;
            backLinkLabel = isEn
              ? `View all models in ${origZoneLabel} (${origProvName}) →`
              : `ดูน้องๆ รับงาน${formatZoneLabel(origZoneLabel, origProvName)} ทั้งหมด →`;
          }

          if (!backTargetUrl) {
            const provSlug = profile.provinceKey || "chiangmai";
            const miniZoneMap = {
              "นิมมาน": "nimman", "เจ็ดยอด": "jedyod", "สันติธรรม": "santitham", "ช้างเผือก": "changphueak",
              "หลัง มช.": "cmu", "หลังมอ": "cmu", "หน้า มช.": "cmu", "คูเมือง": "kumueang",
              "ในเมืองเชียงใหม่": "kumueang", "ในตัวเมืองเชียงใหม่": "kumueang", "แม่โจ้": "maejo", "พายัพ": "payap",
              "ป่าตอง": "patong", "ตัวเมืองภูเก็ต": "mueang-phuket", "ในเมืองภูเก็ต": "mueang-phuket",
              "กะทู้": "kathu", "ฉลอง": "chalong", "บางเทา": "bangtao", "ราไวย์": "rawai", "กมลา": "kamala",
              "กังสดาล": "kangsadan", "หลัง มข.": "kku", "หน้า มข.": "kku", "เซ็นทรัลขอนแก่น": "central-khonkaen",
              "บึงแก่นนคร": "buengkaennakhon", "ในตัวเมืองขอนแก่น": "mueang-khonkaen", "ในเมืองขอนแก่น": "mueang-khonkaen",
              "บ้านดู่": "baandu", "หน้า มฟล.": "mfu", "ตัวเมืองเชียงราย": "mueang-chiangrai", "ในเมืองเชียงราย": "mueang-chiangrai",
              "UD Town": "udtown", "หนองประจักษ์": "nongprajak", "เซ็นทรัลอุดร": "central-udon",
              "ตัวเมืองอุดร": "mueang-udon", "ในเมืองอุดร": "mueang-udon",
              "ตัวเมืองลำปาง": "mueang-lampang", "ในเมืองลำปาง": "mueang-lampang",
              "สุขุมวิท": "sukhumvit", "รัชดา": "ratchada", "ห้วยขวาง": "huaikhwang", "ทองหล่อ": "thonglor",
              "พัทยา": "pattaya", "หาดจอมเทียน": "jomtien", "บางแสน": "bangsaen", "ศรีราชา": "sriracha",
              "ตัวเมืองหาดใหญ่": "hatyai", "เกาะสมุย": "samui", "ในเมืองโคราช": "mueang-korat"
            };
            const dynProvList = window.dynamicZonesByProvince?.[provSlug] || [];
            const cleanPrimary = primaryZone.replace(/(?<!มช|มข|มฟล|มน|ม\.อ)\.+$/, "").toLowerCase();
            let dynZoneObj = null;
            for (let zi = 0; zi < dynProvList.length; zi++) {
              const zItem = dynProvList[zi];
              if (zItem.thai.replace(/\.+$/, "").toLowerCase() === cleanPrimary) {
                dynZoneObj = zItem;
                break;
              }
              if (Array.isArray(zItem.match) && zItem.match.some(m => m.replace(/\.+$/, "").toLowerCase() === cleanPrimary)) {
                dynZoneObj = zItem;
                break;
              }
            }
            const cleanLookupKey = primaryZone.replace(/(?<!มช|มข|มฟล|มน|ม\.อ)\.+$/, "").trim();
            const zSlug = dynZoneObj?.slug || miniZoneMap[primaryZone] || miniZoneMap[cleanLookupKey] || "";
            backTargetUrl = zSlug ? `/location/${provSlug}/${zSlug}` : `/location/${provSlug}`;
            const hasDistinctFallbackZone = Boolean(primaryZone && primaryZone !== pProvText);
            backLinkLabel = isEn
              ? `View all models in ${primaryZone} →`
              : (hasDistinctFallbackZone
                  ? `ดูน้องๆ รับงาน${formatZoneLabel(primaryZone, pProvText)} ทั้งหมด →`
                  : `ดูน้องๆ รับงานจังหวัด${pProvText}ทั้งหมด →`);
          }

          relatedMore.innerHTML = `
            <a href="${escapeHTML(backTargetUrl)}" style="color: #7C3AED; font-size: 11.5px; font-weight: 800; text-decoration: none; display: inline-flex; align-items: center; min-height: 36px; padding: 4px 10px;">
              ${escapeHTML(backLinkLabel)}
            </a>
          `;
        }
      }

      const cleanFaqZone = String(primaryZone || "").replace(/^โซน\s*/i, "").trim();
      const isSkipPrefix = /^(?:ในตัวเมือง|ตัวเมือง|ในเมือง|หลัง|หน้า|รอบ|เกาะ|ย่าน|โซน)/.test(cleanFaqZone);
      const faqZonePhrase = !cleanFaqZone || cleanFaqZone === pProvText
        ? `จังหวัด${pProvText}`
        : (isSkipPrefix ? cleanFaqZone : `โซน${cleanFaqZone}`);
      const faqZoneWithProv = cleanFaqZone && !cleanFaqZone.includes(pProvText)
        ? `${faqZonePhrase} (${pProvText})`
        : faqZonePhrase;

      const faqSection = document.getElementById("lightboxFaqSection");
      const faqList = document.getElementById("lightboxFaqList");
      if (faqSection && faqList) {
        faqSection.style.display = "block";
        const modelFaqs = isEn ? [
          { q: `How do I pay when meeting ${displayName}?`, a: `Pay directly in cash or transfer to ${displayName} upon meeting in person. Zero advance deposit is required.` },
          { q: `What if she doesn't match her photos?`, a: `We guarantee 100% photo accuracy. You may decline and cancel immediately upon arrival at zero cost.` },
          { q: `Is hotel or condo outcall available in ${pProvText}?`, a: `Yes, ${displayName} is available for hotel and condominium outcall in ${pProvText}.` }
        ] : (() => {
          let customF = profile.custom_faqs;
          if (typeof customF === "string" && customF.trim().startsWith("[")) { try { customF = JSON.parse(customF); } catch (_) { customF = null; } }
          if (Array.isArray(customF) && customF.length > 0) return customF.filter(f => f && f.q && f.a);
          const rt = String(profile.room_type || "").toLowerCase();
          const wh = String(profile.work_hours || "").trim();
          const roomFaq = rt === "incall"
            ? { q: `นัดพบ${displayName} มีห้องส่วนตัวหรือต้องเปิดโรงแรมเอง?`, a: `${displayName} มีห้องพักส่วนตัวในพื้นที่${faqZoneWithProv} ไม่ต้องเสียค่าเปิดโรงแรมเพิ่มค่ะ` }
            : rt === "outcall"
              ? { q: `${displayName} เดินทางไปหาตามโรงแรมใน${faqZonePhrase} ได้ไหม?`, a: `ได้ค่ะ ${displayName} รับเดินทางไปดูแลตามโรงแรมในพื้นที่${faqZoneWithProv} โดยผู้จองจัดเตรียมสถานที่ค่ะ` }
              : rt === "both"
                ? { q: `${displayName} มีห้องส่วนตัวไหม หรือเดินทางไปหาได้ไหม?`, a: `สะดวกทั้ง 2 แบบค่ะ มีห้องส่วนตัวใน${faqZoneWithProv} และสามารถเดินทางไปหาตามโรงแรมใกล้เคียงได้ค่ะ` }
                : { q: `พิกัด${faqZonePhrase} มีห้องส่วนตัวหรือเดินทางนอกสถานที่ได้ไหม?`, a: `${displayName} ให้บริการในพื้นที่${faqZoneWithProv} สอบถามรูปแบบสถานที่กับน้องทางไลน์โดยตรงค่ะ` };
          return [
            roomFaq,
            { q: `นัดพบ${displayName} มีขั้นตอนการชำระเงินอย่างไร?`, a: `ชำระเงินสดหรือโอนตรงให้น้องตอนเจอตัวจริงหน้างาน 100% ไม่มีนโยบายโอนมัดจำล่วงหน้าค่ะ` },
            { q: wh ? `ช่วงเวลารับงานของ${displayName} คือกี่โมง?` : `หากน้องมาถึงแล้วไม่ตรงปก ทำอย่างไรได้บ้าง?`, a: wh ? `น้องเปิดรับคิวช่วง ${wh} แนะนำทักสอบถามคิวว่างล่วงหน้า 30–60 นาทีค่ะ` : `หากตัวจริงไม่ตรงตามรูปโปรไฟล์ สามารถยกเลิกงานหน้างานได้ทันทีโดยไม่มีค่าใช้จ่ายใดๆ ค่ะ` }
          ];
        })();
        faqList.innerHTML = modelFaqs.map(f => `
          <details style="background: #FFFFFF; border: 1px solid rgba(124, 58, 237, 0.15); border-radius: 12px; overflow: hidden; margin-bottom: 6px;">
            <summary style="padding: 10px 12px; font-size: 12px; font-weight: 800; color: #140F22; cursor: pointer; display: flex; align-items: center; justify-content: space-between; user-select: none;">
              <span>Q: ${escapeHTML(f.q)}</span>
              <span aria-hidden="true" style="color: #7C3AED; font-size: 10px; margin-left: 6px;">▼</span>
            </summary>
            <div style="padding: 0 12px 10px 12px; font-size: 11.5px; color: #475569; line-height: 1.55; border-top: 1px dashed rgba(124, 58, 237, 0.1); padding-top: 6px;">
              ${escapeHTML(f.a)}
            </div>
          </details>
        `).join("");
      }

      const hasDistinctZoneTitle = Boolean(primaryZone && primaryZone !== pProvText && !primaryZone.includes(pProvText));
      const zoneTitleParen = hasDistinctZoneTitle ? ` (${primaryZone})` : "";
      const titleAreaClient = hasDistinctZoneTitle ? `${primaryZone} ${pProvText}` : pProvText;
      const dynamicTitle = isEn
        ? `${displayName}${zoneTitleParen} - VIP Companion in ${pProvText} | FirstModelHub`
        : `${displayName} ไซด์ไลน์${titleAreaClient} รับงานฟิวแฟน จ่ายหน้างาน`;
      document.title = dynamicTitle;

      const canonicalLink = document.getElementById("canonical-link") || document.querySelector('link[rel="canonical"]');
      if (canonicalLink) canonicalLink.href = canonicalProfileUrl;
      const ogTitleEl = document.querySelector('meta[property="og:title"]');
      if (ogTitleEl) ogTitleEl.setAttribute("content", dynamicTitle);
      const ogUrlEl = document.querySelector('meta[property="og:url"]');
      if (ogUrlEl) ogUrlEl.setAttribute("content", canonicalProfileUrl);

      if (typeof window.gtag === "function") {
        window.gtag("event", "page_view", {
          page_title: dynamicTitle,
          page_location: canonicalProfileUrl,
          page_path: `/sideline/${profileSlug}`
        });
      }
    };

    const currentSessionId = window.__lightboxSessionId;
    setTimeout(() => {
      if (!isLightboxCurrentlyOpen || window.__lightboxSessionId !== currentSessionId) return;
          document.documentElement.classList.add("lightbox-open");
          if (dockEl) dockEl.classList.add("is-lightbox-hidden");

          syncLightboxGalleryUI();
          const descContainer = document.getElementById("lightboxDescriptionContainer");
          const descContent = document.getElementById("lightboxDescriptionContent");
          if (descContent && typeof generateModalPersonaBox === "function") {
            descContent.innerHTML = generateModalPersonaBox(profile, displayName, pProvText, primaryZone);
            descContent.style.cssText = "margin: 0;";
            if (descContainer) descContainer.style.display = "block";
          }
          // ⚡ แยกงานส่วนล่าง (Related & Reviews) ออกไปให้อยู่หลัง Main Thread ว่าง เพื่อลด INP / Presentation Delay ให้ต่ำกว่า 100ms
          const currentSidForAsync = currentSessionId;
          const runAsyncSecondaryTasks = () => {
            if (!isLightboxCurrentlyOpen || window.__lightboxSessionId !== currentSidForAsync) return;
            runDeferredStep2();
            if (typeof window.loadReviewsForLightbox === "function") {
              window.loadReviewsForLightbox(profile.id, displayName);
            }
          };
          if ('requestIdleCallback' in window) {
            requestIdleCallback(runAsyncSecondaryTasks, { timeout: 350 });
          } else {
            setTimeout(runAsyncSecondaryTasks, 150);
          }
    }, 85);
  };
    

  
 window.closeLightboxModal = function (updateHistory = true) {
    const lightboxEl = document.getElementById("lightbox");
    const contentWrapperEl = document.getElementById("lightbox-content-wrapper-el");
    if (!lightboxEl) return;

    if (lightboxEl.dataset.isClosing === "true") return;

    if (updateHistory && isLightboxCurrentlyOpen && window.history.state && window.history.state.fmhModal) {
      const stepsBack = Math.max(1, window.__modalPushDepth || 1);
      window.__closingAllModals = true;
      window.history.go(-stepsBack);
      return;
    }

    lightboxEl.dataset.isClosing = "true";

    const wasModalOpen = isLightboxCurrentlyOpen || lightboxEl.classList.contains("active");

    window.__setLayerA11y(lightboxEl, false);

    if (contentWrapperEl) {
      contentWrapperEl.style.transition = "transform 0.24s cubic-bezier(0.32, 0.72, 0, 1), opacity 0.2s ease";
      contentWrapperEl.style.transform = "translateY(40px) scale(0.97)";
      contentWrapperEl.style.opacity = "0";
    }
    lightboxEl.style.transition = "opacity 0.24s ease";
    lightboxEl.style.opacity = "0";

    isLightboxCurrentlyOpen = false;
    document.documentElement.classList.remove("lightbox-open");
    try { sessionStorage.removeItem("fmh_modal_pushed"); } catch (_) {}
    const dockEl = document.querySelector(".floating-app-dock");
    if (dockEl) dockEl.classList.remove("is-lightbox-hidden");

    clearTimeout(window.__lightboxCloseTimer);
    window.__lightboxCloseTimer = setTimeout(() => {
      lightboxEl.style.visibility = "hidden";
      lightboxEl.style.display = "none";
      lightboxEl.classList.remove("active");
      lightboxEl.style.pointerEvents = "none";
      lightboxEl.setAttribute("aria-hidden", "true");
      lightboxEl.dataset.isClosing = "false";

      const scrollBody = document.getElementById("lightboxScrollBody");
      if (scrollBody) scrollBody.scrollTop = 0;
    }, 240);

    const isProfilePath = window.location.pathname.includes("/profile/") || window.location.pathname.includes("/sideline/");
    if (wasModalOpen || (updateHistory && isProfilePath)) {
      const slug = (window.currentProvinceSlug || (domCache.provinceSelect && domCache.provinceSelect.value) || "").trim();
      const canonicalLink = document.getElementById("canonical-link") || document.querySelector('link[rel="canonical"]');
      const defaultHeroImg = (typeof DEFAULT_FALLBACK_IMG !== "undefined") ? DEFAULT_FALLBACK_IMG : "https://firstmodelhub.com/images/firstmodelhub.webp";

      let targetUrl = "";
      let targetTitle = "";
      let targetDesc = "";

      const savedReturnPath = window.__returnUrlBeforeModal || (isProfilePath ? "" : (window.location.pathname + window.location.search));

      if (slug && slug !== "national" && slug !== "all") {
        const zoneFromPath = savedReturnPath.match(/^\/location\/[^/]+\/([^/?#]+)/i)?.[1] || "";
        const zoneSlugKey = window.currentZoneKey || zoneFromPath || "";
        targetUrl = zoneSlugKey ? `/location/${slug}/${zoneSlugKey}` : `/location/${slug}`;

        const provName = (appState.provincesMap && appState.provincesMap.get(slug)) || window.currentProvinceName || "เชียงใหม่";
        const provNameEn = (typeof PROVINCE_EN_MAP !== "undefined" && PROVINCE_EN_MAP[slug]) || provName;

        // ประกาศตัวแปร currentZoneName อย่างปลอดภัย และแปลงชื่อไทยหากเผลอเป็น slug อังกฤษ
        let currentZoneName = String(window.currentZoneSlug || "").trim();
        if (currentZoneName && zoneSlugKey && currentZoneName.toLowerCase() === zoneSlugKey.toLowerCase()) {
          const h1Text = document.querySelector("#hero-h1 .h1-line-1")?.textContent || "";
          const zoneFromH1 = h1Text.match(/ไซด์ไลน์([^\s]+)/)?.[1] || "";
          if (zoneFromH1 && zoneFromH1 !== provName) {
            currentZoneName = zoneFromH1;
          }
        }

        if (currentZoneName && (zoneSlugKey || currentZoneName !== slug)) {
          const zoneLoc = window.currentZoneLocationParen || provName;
          targetTitle = isEN
            ? `${currentZoneName} (${provNameEn}) Escorts | FirstModelHub`
            : `ไซด์ไลน์${currentZoneName} รับงาน${currentZoneName} ${zoneLoc} รูปจริง ไม่มีมัดจำ`;
          targetDesc = isEN
            ? `Verified escorts & companions in ${currentZoneName}, ${provNameEn}. 100% real photos, pay on arrival.`
            : `ค้นหาโปรไฟล์ สาวรับงาน${currentZoneName} ไซด์ไลน์${currentZoneName} คัดรูปจริง 100% ตรงปก นัดเจอง่าย จ่ายหน้างาน ไม่มีมัดจำ`;
        } else {
          targetTitle = isEN
            ? `${provNameEn} Escorts & Companions | FirstModelHub`
            : `ไซด์ไลน์${provName} รับงาน${provName} ฟิวแฟน รูปจริง ไม่มีมัดจำ`;
          targetDesc = isEN
            ? `Verified escorts & companions in ${provNameEn}. Romantic Girlfriend Experience, pay on arrival.`
            : `รวมสาวรับงาน${provName} ไซด์ไลน์${provName} รูปจริงตรงปก 100% นัดเจอจ่ายหน้างาน ไม่มีมัดจำ`;
        }

        if (domCache.provinceSelect) domCache.provinceSelect.value = slug;
      } else {
        const isFromProfiles = window.__isFromProfiles || savedReturnPath.startsWith("/profiles") || window.location.pathname.startsWith("/profiles");
        const pageMatch = savedReturnPath.match(/^\/profiles(?:\?page=(\d+))?/i);
        const pageQuery = (pageMatch && pageMatch[1] && Number(pageMatch[1]) > 1) ? `?page=${pageMatch[1]}` : "";
        targetUrl = isEN ? "/index-en" : (isFromProfiles ? `/profiles${pageQuery}` : "/");

        if (isFromProfiles && !isEN) {
          const pageSuffix = pageQuery ? ` (หน้า ${pageMatch[1]})` : "";
          targetTitle = `รวมโปรไฟล์สาวรับงาน ไซด์ไลน์ VIP อัปเดตล่าสุด${pageSuffix} | FirstModelHub`;
        } else {
          targetTitle = isEN
            ? "Thailand Travel Companions & VIP Dinner Dates • 100% Real Photos (Pay on Arrival) | FirstModelHub"
            : "รับงาน ไซด์ไลน์ ทั่วไทย ฟิวแฟน รูปจริง ตรงปก ไม่มีมัดจำ";
        }

        const liveCount = window.totalProfilesCount || appState.allProfiles?.length || 0;
        const liveProvinces = (appState.provincesMap && appState.provincesMap.size > 0)
          ? appState.provincesMap.size
          : ((window.provincesData && window.provincesData.length > 0) ? window.provincesData.length : 1);

        targetDesc = isEN
          ? "Premier verified travel companions and VIP dinner dates across Thailand. 100% real verified photos, pay on arrival."
          : `ศูนย์รวม สาวรับงาน ไซด์ไลน์ เด็กเอ็น ทั่วไทย (${liveCount} โปรไฟล์) ครอบคลุม ${liveProvinces} จังหวัด คัดรูปจริงตรงปก 100% จ่ายหน้างาน ไร้มัดจำ`;

        if (domCache.provinceSelect) domCache.provinceSelect.value = "";
      }

      if (savedReturnPath && !savedReturnPath.includes("/sideline/") && savedReturnPath.includes("?")) {
        targetUrl = savedReturnPath;
      }
      if (updateHistory && isProfilePath) {
        history.replaceState(null, "", targetUrl);
      }

      document.title = targetTitle;
      const fullCanonical = `https://firstmodelhub.com${targetUrl === "/" ? "/" : targetUrl}`;
      if (canonicalLink) canonicalLink.href = fullCanonical;

      const hreflangTh = document.querySelector('link[rel="alternate"][hreflang="th"]');
      if (hreflangTh) hreflangTh.href = fullCanonical;

      const hreflangDefault = document.querySelector('link[rel="alternate"][hreflang="x-default"]');
      if (hreflangDefault) hreflangDefault.href = fullCanonical;

      const metaDescEl = document.querySelector('meta[name="description"]');
      if (metaDescEl) metaDescEl.setAttribute("content", targetDesc);

      const ogTitleEl = document.querySelector('meta[property="og:title"]');
      if (ogTitleEl) ogTitleEl.setAttribute("content", targetTitle);

      const ogDescEl = document.querySelector('meta[property="og:description"]');
      if (ogDescEl) ogDescEl.setAttribute("content", targetDesc);

      const ogUrlEl = document.querySelector('meta[property="og:url"]');
      if (ogUrlEl) ogUrlEl.setAttribute("content", fullCanonical);

      const ogImgEl = document.querySelector('meta[property="og:image"]');
      if (ogImgEl) ogImgEl.setAttribute("content", defaultHeroImg);

      if (updateHistory && isProfilePath && typeof window.gtag === "function") {
        window.gtag("event", "page_view", {
          page_title: targetTitle,
          page_location: fullCanonical,
          page_path: targetUrl
        });
      }
    }

    appState.currentProfileSlug = null;
  };

  
  function initLightboxSwipeDown() {
    const lightboxEl = document.getElementById("lightbox");
    const contentEl = document.getElementById("lightbox-content-wrapper-el");
    const dragBar = document.getElementById("lightbox-drag-bar");
    const scrollBody = document.getElementById("lightboxScrollBody");
    if (!lightboxEl || !contentEl) return;

    initLightboxImageSwipe();

    let startY = 0;
    let currentY = 0;
    let isDragging = false;
    let isEligible = false;

   contentEl.addEventListener("touchstart", (e) => {
      // 🔒 ยอมให้ลากปิดได้เฉพาะแตะที่ Drag Bar หัวภาพ หรือตอนที่สกอร์อยู่บนสุดเท่านั้น
      const isFromDragBar = dragBar && (dragBar.contains(e.target) || e.target === dragBar);
      const isAtTop = !scrollBody || scrollBody.scrollTop <= 0;
      const isHeaderArea = e.target.closest(".lightbox-top-brand") || e.target.closest(".sheet-drag-pill-bar");

      // 🟢 ป้องกันบั๊ก iOS Rubber-band: ถ้านิ้วเริ่มแตะต่ำกว่าขอบบนลงมาเกิน 120px แปลว่าไม่ได้ตั้งใจปิด
      const isStartNearTop = e.touches[0].clientY < 120;

      if (isFromDragBar || (isAtTop && isHeaderArea && isStartNearTop)) {
        isEligible = true;
        startY = e.touches[0].clientY;
        currentY = startY;
      } else {
        isEligible = false;
      }
    }, { passive: true });

    contentEl.addEventListener("touchmove", (e) => {
      if (!isEligible) return;
      currentY = e.touches[0].clientY;
      const deltaY = currentY - startY;

      if (deltaY > 0) {
        if (e.cancelable) e.preventDefault();
        isDragging = true;
        contentEl.style.transition = "none";
        const resistanceY = Math.pow(deltaY, 0.88);
        contentEl.style.transform = `translateY(${resistanceY}px)`;
      }
    }, { passive: false });

    contentEl.addEventListener("touchend", () => {
      if (!isEligible || !isDragging) return;
      const deltaY = currentY - startY;
      isDragging = false;
      isEligible = false;
      contentEl.style.transition = "transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)";

      // ต้องตั้งใจรูดลงเกิน 110px ถึงจะปิดหน้าต่าง
      if (deltaY > 110) {
        if (typeof triggerHaptic === "function") triggerHaptic("light");
        window.closeLightboxModal(true);
      } else {
        contentEl.style.transform = "translateY(0)";
      }
    }, { passive: true });
  } // 👈 ปิดฟังก์ชัน initLightboxSwipeDown อย่างสมบูรณ์

  // ==============================================================================
  // ⚡ CORE UTILITY FUNCTIONS (ป้องกัน ReferenceError ทุกจุด 100%)
  // ==============================================================================

  // 1. ฟังก์ชันซ่อนตัวโหลดแบบ Safe & Failsafe
  function hideGlobalLoader() {
    try {
      const loader = document.getElementById("global-loader-overlay");
      if (loader) {
        loader.style.opacity = "0";
        loader.style.pointerEvents = "none";
        setTimeout(() => { loader.style.display = "none"; }, 200);
      }
    } catch (_) {}
  }
  window.hideGlobalLoader = hideGlobalLoader;

function initDockAutoHide() {
    const floatingDock = document.querySelector(".floating-app-dock");
    if (!floatingDock || floatingDock.dataset.scrollBound === "true") return;
    floatingDock.dataset.scrollBound = "true";

    let lastScrollY = window.scrollY;
    let isHidden = false;
    let ticking = false;

    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const currentScrollY = window.scrollY;
        if (currentScrollY > lastScrollY && currentScrollY > 80 && !isHidden) {
          floatingDock.classList.add("dock-hidden");
          isHidden = true;
        } else if (currentScrollY < lastScrollY && isHidden) {
          floatingDock.classList.remove("dock-hidden");
          isHidden = false;
        }
        lastScrollY = Math.max(0, currentScrollY);
        ticking = false;
      });
    }, { passive: true });
  }
  
 

  // ==============================================================================
  // 🧭 URL ROUTING & NAVIGATION HANDLER
  // ==============================================================================
  async function handleUrlRouting(isInitial = false) {
    let rawPath = window.location.pathname.replace(/\/+$/, "") || "/";

    // ✅ ซิงค์สถานะปุ่ม Active บน Floating Bottom Dock อย่างแม่นยำ
    document.querySelectorAll(".floating-app-dock .dock-item").forEach(item => {
      item.classList.remove("active");
      const href = item.getAttribute("href");
      if ((rawPath === "/" && href === "/") || (href && href !== "/" && rawPath.startsWith(href))) {
        item.classList.add("active");
      }
    });

    // 🟢 ตรวจสอบหน้าโปรไฟล์เดี่ยว (Standalone Profile)
    const isStandaloneProfile = document.querySelector('article.interactive-card') && !document.getElementById('profiles-display-area');
    if (isStandaloneProfile) {
      hideGlobalLoader();
      if (typeof initDockAutoHide === 'function') initDockAutoHide();
      return; 
    }

    // 🟢 ตรวจสอบการเปิดโปรไฟล์แบบ Lightbox Modal (ผ่าน URL /sideline/...)
    const sidelineMatch = rawPath.match(/^\/(?:sideline|profile|app)\/([^/]+)/i);
    if (sidelineMatch) {
      let slugVal = decodeURIComponent(sidelineMatch[1]).trim();
      appState.currentProfileSlug = slugVal;

      let foundProfile = getOrNormalizeProfile(slugVal, slugVal);
      if (!foundProfile && typeof window.__hydrateRemainingProfiles === "function") {
        await window.__hydrateRemainingProfiles();
        foundProfile = getOrNormalizeProfile(slugVal, slugVal);
      }
      if (foundProfile) {
        window.openLightboxModal(foundProfile);
      }
      return;
    }
    
    if (!isInitial && isLightboxCurrentlyOpen && (window.__closingAllModals || (window.__returnPathBeforeModal === rawPath && domCache.profilesDisplayArea && domCache.profilesDisplayArea.children.length > 0))) {
      window.__closingAllModals = false;
      window.__modalPushDepth = 0;
      appState.currentProfileSlug = null;
      window.closeLightboxModal(false);
      return;
    }

    const initUrlParams = new URLSearchParams(window.location.search);
    const hasInitialQuery = Boolean(
      (domCache.searchInput && domCache.searchInput.value.trim()) ||
      initUrlParams.get("style") ||
      initUrlParams.get("avail") ||
      initUrlParams.get("budget") ||
      initUrlParams.get("place") ||
      (initUrlParams.get("sort") && initUrlParams.get("sort") !== "featured")
    );
    const hasExistingSSR = domCache.profilesDisplayArea && domCache.profilesDisplayArea.children.length > 0;
    if (isInitial && hasExistingSSR) {
      const routeMatch = rawPath.match(/^\/(?:location|province)\/([^/]+)/i);
      const locSlug = routeMatch ? decodeURIComponent(routeMatch[1]).toLowerCase().trim() : "national";
      window.currentProvinceSlug = locSlug;
      if (domCache.provinceSelect && locSlug !== "national") {
        domCache.provinceSelect.value = locSlug;
      }
      if (hasInitialQuery) {
        if (typeof window.__hydrateRemainingProfiles === "function") await window.__hydrateRemainingProfiles();
        executeFilterAndRender(true);
      }
      return;
    }

    // 🟢 ตรวจสอบหน้ารายจังหวัด และ โซนย่อย (เช่น /location/chiangmai/เจ็ดยอด)
    const locationMatch = rawPath.match(/^\/(?:location|province)\/([^/]+)(?:\/([^/]+))?/i);
    if (locationMatch) {
      let locSlug = "";
      let zoneSlug = "";
      try {
        locSlug = decodeURIComponent(locationMatch[1]).toLowerCase().trim();
        zoneSlug = locationMatch[2] ? decodeURIComponent(locationMatch[2]).trim() : "";
      } catch {
        locSlug = locationMatch[1].toLowerCase().trim();
        zoneSlug = locationMatch[2] ? locationMatch[2].trim() : "";
      }
      if (locSlug === "chiang_mai" || locSlug === "chiang-mai") locSlug = "chiangmai";
      if (locSlug === "khonkaen" || locSlug === "khon_kaen") locSlug = "khon-kaen";

      appState.currentProfileSlug = null;
      window.closeLightboxModal(false);
      window.currentProvinceSlug = locSlug;
      window.currentZoneSlug = zoneSlug;
      if (domCache.provinceSelect) domCache.provinceSelect.value = locSlug;

      if (typeof window.__hydrateRemainingProfiles === "function") await window.__hydrateRemainingProfiles();
      executeFilterAndRender(false);
      return;
    }

    // 🟢 ตรวจสอบหน้ารวมน้องๆ ทั้งหมด (/profiles)
    if (rawPath === "/profiles" || rawPath === "/profiles.html") {
      appState.currentProfileSlug = null;
      window.currentProvinceSlug = "national";
      window.currentZoneSlug = "";
      window.closeLightboxModal(false);
      if (domCache.provinceSelect) domCache.provinceSelect.value = "";

      if (typeof window.__hydrateRemainingProfiles === "function") await window.__hydrateRemainingProfiles();
      executeFilterAndRender(false);
      return;
    }

    // 🟢 กรณีหน้าหลักทั่วไป (Default Home: /)
    appState.currentProfileSlug = null;
    window.currentProvinceSlug = "national";
    window.currentZoneSlug = "";
    window.closeLightboxModal(false);
    if (domCache.provinceSelect) domCache.provinceSelect.value = "";

    if (!isInitial) {
      if (typeof window.__hydrateRemainingProfiles === "function") await window.__hydrateRemainingProfiles();
      executeFilterAndRender(false);
    }
  }
  
  async function initApplication() {
    // ⚡ 1. ตรวจสอบทันที: ถ้าเป็นหน้าโปรไฟล์เดี่ยว
    const isStandaloneProfile = document.querySelector('article.interactive-card') && !document.getElementById('profiles-display-area');
    if (isStandaloneProfile) {
      hideGlobalLoader();
      if (typeof initDockAutoHide === 'function') initDockAutoHide();
      
      // ⚡ ผูกระบบคลิกเปลี่ยนรูปภาพในอัลบั้ม: เปลี่ยนทันที 0ms ปลดล็อก INP ให้ผ่านเขียว
      const galleryStrip = document.getElementById('profile-gallery-strip');
      const mainProfileImg = document.getElementById('main-profile-img');
      if (galleryStrip && mainProfileImg) {
        galleryStrip.addEventListener('click', (e) => {
          const btn = e.target.closest('.thumb-slot');
          if (!btn) return;
          if (typeof triggerHaptic === 'function') triggerHaptic('light');
          const fullSrc = btn.getAttribute('data-full-src');
          if (fullSrc) {
            // ✅ ใช้ requestAnimationFrame แทน setTimeout 120ms (INP ลดฮวบเหลือ < 50ms)
            requestAnimationFrame(() => {
              mainProfileImg.src = fullSrc;
              mainProfileImg.removeAttribute('srcset');
            });

            galleryStrip.querySelectorAll('.thumb-slot').forEach(b => {
              b.classList.remove('active');
              b.style.borderColor = 'transparent';
            });
            btn.classList.add('active');
            btn.style.borderColor = '#7C3AED';
          }
        });
      }

      // ดักจับปุ่มแชร์โปรไฟล์ในหน้าเดี่ยว
      document.body.addEventListener('click', (e) => {
        const shareBtn = e.target.closest('[data-action="share-profile"]');
        if (shareBtn) {
          e.preventDefault();
          const name = shareBtn.getAttribute('data-profile-name') || 'FirstModelHub';
          const url = shareBtn.getAttribute('data-profile-url') || window.location.href;
          window.shareProfile(name, url);
        }
      });

      const revSection = document.getElementById("profile-reviews-section");
      if (revSection && revSection.dataset.profileId) {
        const runRefresh = () => setTimeout(() => window.refreshStandaloneReviews(revSection.dataset.profileId), 800);
        if (document.readyState === "complete") runRefresh();
        else window.addEventListener("load", runRefresh, { once: true });
      }
      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          const modal = document.getElementById("fmhReviewModal");
          if (modal && modal.classList.contains("is-active")) window.closeReviewModal();
        }
      });
      return; // 🛑 จบการทำงานหน้านี้ทันที ไม่ดึง DB ทั้งเว็บ
    }

    domCache.body = document.body;
    domCache.profilesDisplayArea = document.getElementById("profiles-display-area");
    domCache.noResultsMessage = document.getElementById("no-results-message");
    domCache.fetchErrorMessage = document.getElementById("fetch-error-message");
    domCache.searchForm = document.getElementById("search-form");
    domCache.searchInput = document.getElementById("search-keyword");
    domCache.provinceSelect = document.getElementById("search-province");
    domCache.availabilitySelect = document.getElementById("search-availability");
    domCache.featuredSelect = document.getElementById("search-featured");
    domCache.sortSelect = document.getElementById("sort-select");
    domCache.resetSearchBtn = document.getElementById("reset-search-btn");
    domCache.featuredSection = document.getElementById("featured-profiles");
    domCache.featuredContainer = document.getElementById("featured-profiles-container");
    const urlParams = new URLSearchParams(window.location.search);
    const initialQueryQ = urlParams.get("q");
    const initialQueryZone = urlParams.get("zone");
    const initialQueryStyle = urlParams.get("style");
    const initialQueryAvail = urlParams.get("avail");
    const initialQueryBudget = urlParams.get("budget");
    const initialQueryPlace = urlParams.get("place");
    const initialQuerySort = urlParams.get("sort");
    if (initialQueryZone && !window.currentZoneSlug) {
      window.currentZoneSlug = initialQueryZone.trim();
    }
    if (domCache.searchInput && initialQueryQ) {
      domCache.searchInput.value = initialQueryQ;
      const clearBtn = document.getElementById("clear-search-btn");
      if (clearBtn) clearBtn.style.display = "block";
    }
    if (initialQueryStyle) {
      appState.activePillTag = initialQueryStyle.trim();
      const sEl = document.getElementById("search-style");
      if (sEl) sEl.value = appState.activePillTag;
      document.querySelectorAll(".filter-pill-tab").forEach(p => {
        p.classList.toggle("active", (p.getAttribute("data-tag") || "") === appState.activePillTag);
      });
    }
    if (initialQueryAvail && domCache.availabilitySelect) {
      domCache.availabilitySelect.value = initialQueryAvail.trim();
    }
    if (initialQuerySort && domCache.sortSelect) {
      domCache.sortSelect.value = initialQuerySort.trim();
    }
    const budgetElInit = document.getElementById("search-budget");
    if (initialQueryBudget && budgetElInit) budgetElInit.value = initialQueryBudget.trim();
    const placeElInit = document.getElementById("search-place");
    if (initialQueryPlace && placeElInit) placeElInit.value = initialQueryPlace.trim();

    const menuToggleBtn = document.getElementById("menu-toggle");
    const sidebarMenuEl = document.getElementById("sidebar-menu");
    const sidebarOverlayEl = document.getElementById("sidebar-overlay");
    const closeMenuBtn = document.getElementById("close-menu-btn");

    const toggleSidebar = (isOpen) => {
      const floatingDock = document.querySelector(".floating-app-dock");
      if (floatingDock) {
        floatingDock.classList.toggle("is-lightbox-hidden", isOpen);
        floatingDock.style.pointerEvents = isOpen ? "none" : "";
      }
      document.body.style.overflow = isOpen ? "hidden" : "";
      if (sidebarMenuEl) {
        window.__setLayerA11y(sidebarMenuEl, isOpen);
        sidebarMenuEl.classList.toggle("active", isOpen);
        sidebarMenuEl.style.visibility = isOpen ? "visible" : "hidden";
      }
      if (sidebarOverlayEl) {
        sidebarOverlayEl.classList.toggle("active", isOpen);
        sidebarOverlayEl.style.visibility = isOpen ? "visible" : "hidden";
      }
    };

    if (menuToggleBtn) menuToggleBtn.onclick = () => toggleSidebar(true);
    if (closeMenuBtn) closeMenuBtn.onclick = () => toggleSidebar(false);
    if (sidebarOverlayEl) sidebarOverlayEl.onclick = () => toggleSidebar(false);
    if (sidebarMenuEl) {
      sidebarMenuEl.querySelectorAll("a").forEach(link => {
        link.onclick = () => toggleSidebar(false);
      });
    }

    const openFilterDockBtn = document.getElementById("open-filter-dock-btn");
    const openFilterHeaderBtn = document.getElementById("open-filter-header-btn");
    const closeSearchDrawerBtn = document.getElementById("close-search-drawer-btn");
    const applyFilterBtn = document.getElementById("apply-filter-btn");
    const searchBottomSheetEl = document.getElementById("search-bottom-sheet");
    const searchDrawerOverlayEl = document.getElementById("search-drawer-overlay");

    // 🟢 แก้ไขฟังก์ชัน toggleSearchDrawer ใน main.js
    const toggleSearchDrawer = (isOpen) => {
      const floatingDock = document.querySelector(".floating-app-dock");

      if (isOpen) {
        setTimeout(() => {
          if (searchBottomSheetEl && !searchBottomSheetEl.classList.contains("active")) return;
          const pSel = document.getElementById("search-province");
          if (!pSel || pSel.options.length <= 1) populateProvinceSelect();
          populateZoneSelect();
          if (typeof window.__hydrateRemainingProfiles === "function") {
            window.__hydrateRemainingProfiles().then(() => {
              ensureAllProfilesNormalized();
              const zEl = document.getElementById("search-zone");
              if (zEl && zEl.options.length <= 1) populateZoneSelect();
            });
          } else if (!appState.isNormalizedAll) {
            ensureAllProfilesNormalized();
          }
        }, 0);

        // ⚡ สั่งซ่อนเมนูลอยล่างสุดทันทีที่เปิดฟอร์มค้นหา ไม่ให้มาบังปุ่ม!
        if (floatingDock) {
          floatingDock.classList.add("is-lightbox-hidden");
          floatingDock.style.pointerEvents = "none";
        }
        document.body.style.overflow = "hidden"; // ล็อกไม่ให้หน้าข้างหลังเลื่อน
      } else {
        // ⚡ คืนค่าเมนูลอยกลับมาเมื่อปิดฟอร์มค้นหา
        if (floatingDock) {
          floatingDock.classList.remove("is-lightbox-hidden");
          floatingDock.style.pointerEvents = "";
        }
        document.body.style.overflow = "";
      }

      if (searchBottomSheetEl) {
        window.__setLayerA11y(searchBottomSheetEl, isOpen);
        searchBottomSheetEl.classList.toggle("active", isOpen);
        searchBottomSheetEl.style.pointerEvents = isOpen ? "auto" : "none";
        searchBottomSheetEl.style.visibility = isOpen ? "visible" : "hidden";
      }
      if (searchDrawerOverlayEl) {
        searchDrawerOverlayEl.classList.toggle("active", isOpen);
        searchDrawerOverlayEl.style.pointerEvents = isOpen ? "auto" : "none";
        searchDrawerOverlayEl.style.visibility = isOpen ? "visible" : "hidden";
      }
    };
    
    if (openFilterDockBtn) {
      openFilterDockBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleSearchDrawer(true);
      };
    }
    if (openFilterHeaderBtn) {
      openFilterHeaderBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleSearchDrawer(true);
      };
    }
    
    if (closeSearchDrawerBtn) closeSearchDrawerBtn.onclick = () => toggleSearchDrawer(false);
    if (searchDrawerOverlayEl) searchDrawerOverlayEl.onclick = () => toggleSearchDrawer(false);
    
    
    const styleSelectEl = document.getElementById("search-style");
    if (styleSelectEl) {
      styleSelectEl.addEventListener("change", () => {
        appState.activePillTag = styleSelectEl.value || "all";
        document.querySelectorAll(".filter-pill-tab").forEach(p => {
          p.classList.toggle("active", (p.getAttribute("data-tag") || "") === appState.activePillTag);
        });
      });
    }

    if (applyFilterBtn) {
      applyFilterBtn.onclick = async () => {
        if (typeof window.__hydrateRemainingProfiles === "function") {
          await window.__hydrateRemainingProfiles();
        }
        const selectedProv = (domCache.provinceSelect?.value || "").toLowerCase().trim();
        const selectedZone = (document.getElementById("search-zone")?.value || "").trim();
        const searchKeyword = (domCache.searchInput?.value || "").trim();
        const selectedStyle = (document.getElementById("search-style")?.value || "").trim();
        const selectedAvail = (domCache.availabilitySelect?.value || "").trim();
        const selectedBudget = (document.getElementById("search-budget")?.value || "").trim();
        const selectedPlace = (document.getElementById("search-place")?.value || "").trim();
        const selectedSort = (domCache.sortSelect?.value || "featured").trim();

        const pathSegsNow = window.location.pathname.replace(/\/+$/, "").split("/").filter(Boolean);
        const urlProvNow = (pathSegsNow[0] === "location" || pathSegsNow[0] === "province") && pathSegsNow[1]
          ? decodeURIComponent(pathSegsNow[1]).toLowerCase()
          : "national";
        const urlZoneSlugNow = (pathSegsNow[0] === "location" || pathSegsNow[0] === "province") && pathSegsNow[2]
          ? decodeURIComponent(pathSegsNow[2]).toLowerCase().trim()
          : "";

        let targetZoneSlug = "";
        if (selectedProv && selectedZone) {
          const dynZone = (window.dynamicZonesByProvince?.[selectedProv] || []).find(
            z => z.thai === selectedZone || z.slug.toLowerCase() === selectedZone.toLowerCase()
          );
          targetZoneSlug = dynZone ? dynZone.slug.toLowerCase() : "";
        }

        const params = new URLSearchParams();
        if (searchKeyword) params.set("q", searchKeyword);
        if (selectedStyle) params.set("style", selectedStyle);
        if (selectedAvail) params.set("avail", selectedAvail);
        if (selectedBudget) params.set("budget", selectedBudget);
        if (selectedPlace) params.set("place", selectedPlace);
        if (selectedSort && selectedSort !== "featured") params.set("sort", selectedSort);
        const queryParam = params.toString() ? `?${params.toString()}` : "";

        if (selectedProv && selectedProv !== "all" && selectedProv !== "national") {
          const isDiffProv = selectedProv !== urlProvNow;
          const isDiffZone = targetZoneSlug !== urlZoneSlugNow || (!targetZoneSlug && Boolean(selectedZone) && selectedZone !== (window.currentZoneSlug || "").trim());
          if (isDiffProv || isDiffZone) {
            let targetUrl = `/location/${selectedProv}`;
            if (targetZoneSlug) {
              targetUrl += `/${targetZoneSlug}${queryParam}`;
            } else if (selectedZone) {
              params.set("zone", selectedZone);
              targetUrl += `?${params.toString()}`;
            } else if (queryParam) {
              targetUrl += queryParam;
            }
            window.location.href = targetUrl;
            return;
          }
        } else if (urlProvNow !== "national" && urlProvNow !== "all") {
          window.location.href = "/" + queryParam;
          return;
        }

        executeFilterAndRender(true);
        toggleSearchDrawer(false);

        setTimeout(() => {
          const displayArea = document.getElementById("profiles-display-area");
          if (displayArea) {
            displayArea.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }, 100);
      };
    }

    if (domCache.provinceSelect) {
      domCache.provinceSelect.addEventListener("change", () => {
        populateZoneSelect();
      });
    }

    function scrollToProfilesArea() {
      const displayArea = document.getElementById("profiles-display-area");
      if (displayArea) {
        displayArea.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    if (domCache.searchInput) {
      domCache.searchInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          clearTimeout(window.searchTimeout);
          domCache.searchInput.blur();
          const popover = document.getElementById("search-suggestions");
          if (popover) popover.style.display = "none";
          if (applyFilterBtn) {
            applyFilterBtn.click();
          } else if (typeof window.__hydrateRemainingProfiles === "function") {
            window.__hydrateRemainingProfiles().then(() => {
              toggleSearchDrawer(false);
              executeFilterAndRender(true);
              scrollToProfilesArea();
            });
          } else {
            toggleSearchDrawer(false);
            executeFilterAndRender(true);
            scrollToProfilesArea();
          }
        }
      });

      domCache.searchInput.addEventListener("input", (e) => {
        clearTimeout(window.searchTimeout);
        const queryText = e.target.value;
        const clearBtn = document.getElementById("clear-search-btn");
        if (clearBtn) clearBtn.style.display = queryText ? "block" : "none";
        
        window.searchTimeout = setTimeout(async () => {
          if (typeof window.__hydrateRemainingProfiles === "function") {
            await window.__hydrateRemainingProfiles();
          }
          // 🟢 แก้ไข: ขณะกำลังพิมพ์ใน Drawer ให้โชว์เฉพาะคำแนะนำ (Suggestions) 
          // ไม่ต้อง Re-render การ์ดข้างหลัง ให้รอยืนยันกดปุ่ม "แสดงผลลัพธ์" หรือ Enter เท่านั้น
          showSearchSuggestions(queryText);
        }, 150);
      });

      domCache.searchInput.addEventListener("focus", () => {
        if (typeof window.__hydrateRemainingProfiles === "function") {
          window.__hydrateRemainingProfiles().then(() => {
            if (document.activeElement === domCache.searchInput) showSearchSuggestions(domCache.searchInput.value);
          });
        }
        showSearchSuggestions(domCache.searchInput.value);
      });
    }

    const clearSearchBtn = document.getElementById("clear-search-btn");
    if (clearSearchBtn) {
      clearSearchBtn.addEventListener("click", async () => {
        if (domCache.searchInput) {
          domCache.searchInput.value = "";
          domCache.searchInput.focus();
        }
        clearSearchBtn.style.display = "none";
        const popover = document.getElementById("search-suggestions");
        if (popover) popover.style.display = "none";
        if (typeof window.__hydrateRemainingProfiles === "function") await window.__hydrateRemainingProfiles();
        executeFilterAndRender(true);
      });
    }

    // ✅ อัปเดต UI ปุ่มก่อน แล้ว Yield คิวให้เบราว์เซอร์ Paint ทันที (INP เขียวแน่นอน)
document.querySelectorAll(".filter-pill-tab").forEach(pill => {
  pill.addEventListener("click", async function (e) {
    const targetHref = this.getAttribute("href");
    if (this.tagName === "A" && targetHref) return; // ถ้าเป็นลิงก์ URL ปล่อยให้เบราว์เซอร์ทำงานตามปกติ

    e.preventDefault();
    if (this.classList.contains("active")) return;

    // 1. สลับคลาส active ทันที + ซิงค์เข้า dropdown สไตล์
    document.querySelectorAll(".filter-pill-tab").forEach(p => p.classList.remove("active"));
    this.classList.add("active");
    appState.activePillTag = this.getAttribute("data-tag") || "all";
    const styleDropdown = document.getElementById("search-style");
    if (styleDropdown) {
      const hasMatchOpt = Array.from(styleDropdown.options).some(o => o.value === appState.activePillTag);
      styleDropdown.value = (appState.activePillTag === "all" || !hasMatchOpt) ? "" : appState.activePillTag;
    }

    
    await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));

    
    if (typeof window.__hydrateRemainingProfiles === "function") {
      await window.__hydrateRemainingProfiles();
    }
    executeFilterAndRender(true);
  });
});
  
    
    if (!window.__fmhBodyClickBound) {
      window.__fmhBodyClickBound = true;

      const openProfileModalSafe = (targetProfile) => {
        if (typeof openProfileWithHistory === "function") {
          openProfileWithHistory(targetProfile);
          return;
        }
        window.__returnUrlBeforeModal = window.location.pathname + window.location.search;
        window.__returnPathBeforeModal = window.location.pathname.replace(/\/+$/, "") || "/";
        window.__isFromProfiles = window.location.pathname.startsWith("/profiles");
        window.__modalPushDepth = 1;
        window.__closingAllModals = false;
        const nextUrl = `/sideline/${encodeURIComponent(targetProfile.slug || targetProfile.id)}`;
        history.pushState({ fmhModal: true, returnUrl: window.__returnUrlBeforeModal }, "", nextUrl);
        window.openLightboxModal(targetProfile);
      };

      document.body.addEventListener("click", (e) => {
        const closeLightboxBtn = e.target.closest("#closeLightboxBtn");
        const lightboxModal = document.getElementById("lightbox");
        if (lightboxModal && (closeLightboxBtn || e.target === lightboxModal)) {
          window.closeLightboxModal(true);
          return;
        }

        const homeDockBtn = e.target.closest('#dock-item-home, a[href="/"].dock-item');
        if (homeDockBtn) {
          if (window.location.pathname === "/" || window.location.pathname === "") {
            e.preventDefault();
            if (typeof triggerHaptic === "function") triggerHaptic("light");
            requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
            return;
          }
          if (typeof triggerHaptic === "function") triggerHaptic("light");
        }

        const shareBtn = e.target.closest('[data-action="share-profile"]');
        if (shareBtn) {
          e.preventDefault();
          e.stopPropagation();
          const name = shareBtn.getAttribute("data-profile-name") || "FirstModelHub";
          const url = shareBtn.getAttribute("data-profile-url") || window.location.href;
          window.shareProfile(name, url);
          return;
        }

        const searchInputEl = document.getElementById("search-keyword");
        const suggestionsEl = document.getElementById("search-suggestions");
        if (suggestionsEl && suggestionsEl.style.display !== "none" && searchInputEl && !searchInputEl.contains(e.target) && !suggestionsEl.contains(e.target)) {
          suggestionsEl.style.display = "none";
        }

        const suggestionTarget = e.target.closest('[data-action="suggestion"]');
        if (suggestionTarget) {
          const slug = suggestionTarget.dataset.slug || "";
          const isProfile = suggestionTarget.dataset.isProfile === "true";
          if (isProfile) {
            if (suggestionsEl) suggestionsEl.style.display = "none";
            toggleSearchDrawer(false);
            let decodedSugSlug = slug;
            try { decodedSugSlug = decodeURIComponent(slug); } catch (_) {}
            const targetProfile = getOrNormalizeProfile(decodedSugSlug, decodedSugSlug);
            if (targetProfile) {
              openProfileModalSafe(targetProfile);
            } else if (typeof window.__hydrateRemainingProfiles === "function") {
              window.__hydrateRemainingProfiles().then(() => {
                const hydratedProfile = getOrNormalizeProfile(decodedSugSlug, decodedSugSlug);
                if (hydratedProfile) {
                  openProfileModalSafe(hydratedProfile);
                } else {
                  window.location.href = `/sideline/${encodeURIComponent(decodedSugSlug)}`;
                }
              });
            } else {
              window.location.href = `/sideline/${encodeURIComponent(decodedSugSlug)}`;
            }
            return;
          } else if (domCache.searchInput) {
            domCache.searchInput.value = slug;
            const clearBtn = document.getElementById("clear-search-btn");
            if (clearBtn) clearBtn.style.display = slug ? "block" : "none";
            if (suggestionsEl) suggestionsEl.style.display = "none";
            executeFilterAndRender(true);
            return;
          }
        }

        const cardElement = e.target.closest(".profile-card-new, .vip-card-item, .story-item-el, .interactive-card");
        if (cardElement) {
          if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
          if (e.target.closest("button, a:not(.card-link):not(.story-item-el)")) return;

          const profileId = cardElement.getAttribute("data-profile-id");
          const profileSlug = cardElement.getAttribute("data-profile-slug");

          if (profileId || profileSlug) {
            e.preventDefault();
                           const searchId = String(profileId || "");
              let decodedSlug = String(profileSlug || "");
              try { decodedSlug = decodeURIComponent(decodedSlug); } catch (_) {}
               const targetProfile = getOrNormalizeProfile(searchId, decodedSlug);
               if (targetProfile) {
                openProfileModalSafe(targetProfile);
              } else if (typeof window.__hydrateRemainingProfiles === "function") {
                window.__hydrateRemainingProfiles().then(() => {
                  const hydratedProfile = getOrNormalizeProfile(searchId, decodedSlug);
                  if (hydratedProfile) {
                    openProfileModalSafe(hydratedProfile);
                  } else {
                    window.location.href = `/sideline/${encodeURIComponent(decodedSlug || searchId)}`;
                  }
                });
              } else {
                window.location.href = `/sideline/${encodeURIComponent(decodedSlug || searchId)}`;
              }
            
            return;
          }
        }
      });

      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          const revModal = document.getElementById("fmhReviewModal");
          if (revModal && revModal.style.display !== "none") {
            window.closeReviewModal();
            return;
          }
          if (isLightboxCurrentlyOpen) window.closeLightboxModal(true);
          toggleSidebar(false);
          toggleSearchDrawer(false);
        }
      });
    }

    const runWithFullHydration = async () => {
      if (typeof window.__hydrateRemainingProfiles === "function") {
        await window.__hydrateRemainingProfiles();
      }
      executeFilterAndRender(true);
    };
    if (domCache.availabilitySelect) domCache.availabilitySelect.addEventListener("change", runWithFullHydration);
    if (domCache.featuredSelect) domCache.featuredSelect.addEventListener("change", runWithFullHydration);
    if (domCache.sortSelect) domCache.sortSelect.addEventListener("change", runWithFullHydration);
    const budgetSelectEl = document.getElementById("search-budget");
    const placeSelectEl = document.getElementById("search-place");
    if (budgetSelectEl) budgetSelectEl.addEventListener("change", runWithFullHydration);
    if (placeSelectEl) placeSelectEl.addEventListener("change", runWithFullHydration);

    document.querySelectorAll(".region-tab").forEach(tab => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".region-tab").forEach(t => t.classList.remove("active"));
        tab.classList.add("active");
        const region = tab.getAttribute("data-region");
        if (region === "ทั้งหมด") window.location.href = isEN ? "/index-en" : "/";
        else if (region === "ภาคเหนือ") window.location.href = "/location/chiangmai";
        else if (region === "ภาคอีสาน") window.location.href = "/location/khon-kaen";
      });
    });

    initDockAutoHide();
    await (async function initializeData() {
      if (appState.isFetching) return false;
      appState.isFetching = true;

      const CLIENT_PROV_RULES = [
        { key: "chiangmai", kw: ["เชียงใหม่", "นิมมาน", "เจ็ดยอด", "สันติธรรม", "ช้างเผือก", "หลัง มช", "หน้า มช", "มช.", "ห้วยแก้ว", "สันทราย", "รวมโชค", "พายัพ", "แม่โจ้", "แม่ริม", "หางดง", "ท่าแพ", "คูเมือง", "เซ็นทรัลเฟส"] },
        { key: "bangkok", kw: ["กรุงเทพ", "กทม", "สุขุมวิท", "รัชดา", "ห้วยขวาง", "ลาดพร้าว", "ทองหล่อ", "เอกมัย", "สาทร", "บางนา", "สีลม", "พระราม", "อารีย์"] },
        { key: "chonburi", kw: ["ชลบุรี", "พัทยา", "บางแสน", "ศรีราชา", "จอมเทียน", "อมตะนคร", "แหลมฉบัง", "บ่อวิน"] },
        { key: "khon-kaen", kw: ["ขอนแก่น", "กังสดาล", "หลัง มข", "หน้า มข", "ม.ขอนแก่น", "บึงแก่นนคร", "โนนม่วง", "ม.ภาค", "เซ็นทรัลขอนแก่น", "ศิลา"] },
        { key: "udonthani", kw: ["อุดรธานี", "อุดร", "ud town", "ยูดี", "หนองประจักษ์", "บ้านจาน", "บ้านจั่น", "โพศรี", "ทุ่งศรีเมือง", "เซ็นทรัลอุดร", "รังษิณา", "ไฮเทค"] },
        { key: "chiangrai", kw: ["เชียงราย", "บ้านดู่", "มฟล", "แม่ฟ้าหลวง", "แม่สาย", "รอบเวียง", "หอนาฬิกา", "ริมกก", "เด่นห้า"] },
        { key: "lampang", kw: ["ลำปาง", "สวนดอก", "สบตุ๋ย", "ม.ราชภัฏลำปาง", "ราชภัฏลำปาง", "เกาะคา", "อัศวิน", "กาดกองต้า"] },
        { key: "lamphun", kw: ["ลำพูน", "นิคมลำพูน", "เวียงยอง", "ป่าซาง", "เหมืองง่า", "บ้านกลาง"] },
        { key: "phitsanulok", kw: ["พิษณุโลก", "รอบ มน", "มน.", "ม.นเรศวร", "ท่าโพธิ์", "สมอแข", "ท็อปแลนด์"] },
        { key: "phuket", kw: ["ภูเก็ต", "ป่าตอง", "กะทู้", "ฉลอง", "กะรน", "กะตะ", "บางเทา", "ราไวย์", "เชิงทะเล", "กมลา"] },
        { key: "korat", kw: ["โคราช", "นครราชสีมา", "มทส", "ปากช่อง", "เขาใหญ่", "จอหอ"] },
        { key: "songkhla", kw: ["หาดใหญ่", "สงขลา", "ม.อ.", "ลีการ์เดนส์", "ด่านนอก", "คอหงส์"] },
        { key: "suratthani", kw: ["สุราษฎร์", "สมุย", "เกาะสมุย", "เฉวง", "ละไม", "บ่อผุด", "พะงัน"] },
        { key: "ayutthaya", kw: ["อยุธยา", "โรจนะ", "บางปะอิน", "ประตูชัย", "เสนา"] }
      ];

      function detectClientProvince(raw) {
        let k = (raw.provinceKey || raw.province_key || raw.province_slug || "").toString().toLowerCase().trim();
        const alias = {
          "chiang_mai": "chiangmai", "chiang-mai": "chiangmai",
          "khonkaen": "khon-kaen", "khon_kaen": "khon-kaen",
          "phra-nakhon-si-ayutthaya": "ayutthaya",
          "nakhon-ratchasima": "korat", "nakhonratchasima": "korat",
          "hat-yai": "songkhla", "hatyai": "songkhla",
          "samui": "suratthani", "surat-thani": "suratthani"
        };
        k = alias[k] || k;
        if (k && !["no_province", "other", "undefined", "null", "none", "all", "national"].includes(k)) return k;
        const full = `${raw.location || ""} ${raw.description || ""} ${raw.name || ""}`.toLowerCase();
        for (const r of CLIENT_PROV_RULES) {
          if (r.kw.some(w => full.includes(w))) return r.key;
        }
        return "chiangmai";
      }

      function isProfilePausedClient(p) {
    if (!p) return false;
    const avail = String(p.availability || p.status || "").trim().toLowerCase();
    return avail === "พัก" || avail === "หยุด" || avail === "pause" || avail === "paused" || avail === "off" || avail === "ปิดรับ";
  }

  function filterValidProfiles(list) {
        if (!list || !Array.isArray(list)) return [];
        const seenIds = new Set();
        const validProfiles = [];

        for (const raw of list) {
          if (!raw || !raw.id) continue;
          const uniqueId = String(raw.id);
          if (seenIds.has(uniqueId)) continue;

          let candidateImg = (raw.img || raw.imagePath || raw.image_path || raw.image_url || raw.imageUrl || "").trim();
          if (!candidateImg || candidateImg.includes("firstmodelhub.webp") || candidateImg.length < 10) {
            let gal = raw.galleryPaths || raw.gallery_paths || raw.gallery || raw.photos || raw.images || [];
            if (typeof gal === "string") {
              const t = gal.trim();
              if (t.startsWith("[")) { try { gal = JSON.parse(t); } catch { gal = []; } }
              else gal = t.split(/[\r\n]+|,\s*(?=https?:\/\/|\/)/).map(s => s.trim()).filter(Boolean);
            }
            if (Array.isArray(gal)) {
              const foundGal = gal.find(g => {
                const v = typeof g === "object" && g !== null ? (g.url || g.src || g.imagePath || "") : String(g || "");
                return v.trim().length >= 10 && !v.includes("firstmodelhub.webp");
              });
              if (foundGal) candidateImg = typeof foundGal === "object" ? (foundGal.url || foundGal.src || foundGal.imagePath || "") : String(foundGal).trim();
            }
          }
          if (!raw.imagePath && candidateImg) raw.imagePath = candidateImg;

          const realProv = detectClientProvince(raw);
          raw.provinceKey = realProv;
          raw.province_slug = realProv;
          seenIds.add(uniqueId);

          if (!isProfilePausedClient(raw)) {
            validProfiles.push(raw);
          }
        }

        return validProfiles;
      }
      try {
        const provSource = (window.provincesData && Array.isArray(window.provincesData)) 
          ? window.provincesData 
          : await fetchSupabaseRest("provinces?select=*");

        if (provSource && Array.isArray(provSource)) {
          appState.provincesMap.clear();
          provSource.forEach(p => {
            const nameThai = p.nameThai || p.name_thai || p.name;
            let k = (p.key || p.slug || p.id || "").toString().toLowerCase();
            if (k === "chiang_mai" || k === "chiang-mai") k = "chiangmai";
            if (k && nameThai) appState.provincesMap.set(k, nameThai);
          });
        }

        let rawList = Array.isArray(window.profilesData) ? window.profilesData : null;

        if (!rawList || rawList.length === 0) {
          const data = await fetchAllSupabaseProfiles();
          if (Array.isArray(data)) {
            rawList = data;
            window.__hydrateDone = true;
          }
        }

        if (rawList && rawList.length > 0) {
          const cleanProfiles = window.__ssrSanitized ? rawList : filterValidProfiles(rawList);
          appState.rawList = cleanProfiles;
          appState.rawProfileById.clear();
          appState.rawProfileBySlug.clear();
          appState.profileById.clear();
          appState.profileBySlug.clear();
          appState.allProfiles = [];
          appState.normalizedCount = 0;
          appState.isNormalizedAll = false;

          for (let i = 0; i < cleanProfiles.length; i++) {
            const r = cleanProfiles[i];
            if (r.id != null) appState.rawProfileById.set(String(r.id), r);
            if (r.slug) appState.rawProfileBySlug.set(String(r.slug).toLowerCase(), r);
          }

                    const countEl = document.getElementById("live-profile-count");
          const provEl = document.getElementById("live-province-count");
          if (countEl && countEl.textContent.trim() === "--") {
            countEl.textContent = String(window.totalProfilesCount || cleanProfiles.length);
          }
          if (provEl && provEl.textContent.trim() === "--") {
            const activeProvs = new Set(cleanProfiles.map(p => p.provinceKey).filter(Boolean)).size;
            provEl.textContent = String(activeProvs || 1);
          }

          const hasSSRGrid = domCache.profilesDisplayArea && domCache.profilesDisplayArea.children.length > 0;
          if (hasSSRGrid) {
            const vipSwiperEl = document.getElementById("vip-swiper-container");

            if (vipSwiperEl) {
              const existingVipCards = vipSwiperEl.querySelectorAll(".vip-card-item");
              if (existingVipCards.length > 0) {
                window.__hotProfileIds = new Set(Array.from(existingVipCards).map(el => String(el.dataset.profileId)));
              }
            }
            const scheduleInitUI = window.requestIdleCallback || ((cb) => setTimeout(cb, 30));
            scheduleInitUI(() => {
              populateProvinceSelect();
              scheduleBackgroundNormalization();
            }, { timeout: 800 });
          } else {
            ensureAllProfilesNormalized();
            populateInitialComponents();
          }

          window.__hydrateRemainingProfiles = async () => {
            const isFullProv = window.currentProvinceSlug && window.currentProvinceSlug !== "national" && !window.isTruncatedClientData && appState.rawList.length >= (window.totalProfilesCount || 0);
            if (window.__hydrateDone || isFullProv) return;
            if (window.__hydratePromise) return window.__hydratePromise;
            window.__hydratePromise = (async () => {
              try {
                const data = await fetchAllSupabaseProfiles();
                if (Array.isArray(data) && data.length > 0) {
                  window.__ssrSanitized = false;
                  const moreValid = filterValidProfiles(data);
                  appState.rawList = moreValid;
                  appState.rawProfileById.clear();
                  appState.rawProfileBySlug.clear();
                  appState.profileById.clear();
                  appState.profileBySlug.clear();
                  appState.allProfiles = [];
                  appState.normalizedCount = 0;
                  appState.isNormalizedAll = false;
                  for (let i = 0; i < moreValid.length; i++) {
                    const r = moreValid[i];
                    if (r.id != null) appState.rawProfileById.set(String(r.id), r);
                    if (r.slug) appState.rawProfileBySlug.set(String(r.slug).toLowerCase(), r);
                  }
                  ensureAllProfilesNormalized();
                  window.__hydrateDone = true;
                } else {
                  window.__hydratePromise = null;
                }
              } catch (_) {
                window.__hydratePromise = null;
              }
            })();
            return window.__hydratePromise;
          };

          if (window.isTruncatedClientData) {
            const prewarm = () => setTimeout(() => { window.__hydrateRemainingProfiles?.(); }, 1800);
            if ("requestIdleCallback" in window) requestIdleCallback(prewarm, { timeout: 3500 });
            else setTimeout(prewarm, 2000);
          }

          return true;
        }

        return false;
      } catch (fetchErr) {
        console.error("Data Fetch Error:", fetchErr);
        domCache.fetchErrorMessage?.classList.remove("hidden");
        return false;
      } finally {
        appState.isFetching = false;
        hideGlobalLoader();
      }
    })();

    await handleUrlRouting(true);
    hideGlobalLoader();

    window.appState = appState;
    window.__resetAllFilters = () => {
      appState.activePillTag = "all";
      window.currentZoneSlug = "";
      executeFilterAndRender(true);
    };

    window.addEventListener("popstate", async () => {
      if (!window.__closingAllModals && window.__modalPushDepth > 0) {
        window.__modalPushDepth = Math.max(0, window.__modalPushDepth - 1);
      }
      await handleUrlRouting(false);
    });
  }
  
  
  function initAgencyStories() {
    const trackEl = document.getElementById("agency-stories-track");
    if (!trackEl) return;

    
    if (trackEl.children.length > 0) return;

    const profiles = appState.allProfiles;
    if (!profiles || !Array.isArray(profiles) || profiles.length === 0) return;

    
    
const uniqueStoryProfiles = deduplicateProfilesByName(profiles);
const validProfiles = uniqueStoryProfiles
  .filter(p => p && (p.imagePath || p.image_url || (p.images && p.images.length > 0)))
  .slice(0, 10);

    if (validProfiles.length === 0) return;

    const fallbackImg = "https://firstmodelhub.com/images/firstmodelhub.webp";

    // ฟังก์ชันสร้าง Story Item HTML แต่ละใบ
    const createStoryItemHtml = (p, idx, isAriaHidden = false) => {
      const rawName = p.displayName || p.name || "โมเดล";
      const cleanName = rawName.replace(/^(น้อง\s?)+/gi, "").trim();
      const fullName = isEN ? cleanName : `น้อง${cleanName}`;
      
      const rawImg = p.imagePath || p.image_url || (p.images && p.images[0] ? p.images[0].src : "") || fallbackImg;
      // 🟢 บีบอัดรูปวงกลม Story ให้เหลือ 120x120px โฟกัสใบหน้า (ขนาดไฟล์เหลือเพียง 3-5KB คมชัดระดับ Retina)
      const storyImg = typeof optimizeImg === "function" ? optimizeImg(rawImg, "thumb") : rawImg;
      
      const slug = encodeURIComponent(p.slug || p.id || cleanName);
      const profileId = p.id || "";
      
      const isOnline = p.isAvailable !== undefined 
        ? Boolean(p.isAvailable) 
        : !["ติดจอง", "ไม่ว่าง", "พัก", "หยุด", "สอบถามคิว", "สอบถาม", "busy", "off"].some(s => String(p.availability || "").toLowerCase().includes(s));
      
      const statusClass = isOnline ? "online" : "busy";
      const hiddenAttr = isAriaHidden ? 'aria-hidden="true" tabindex="-1" rel="nofollow"' : '';

      return `
        <a href="/sideline/${slug}" 
           class="story-item-el interactive-card" 
           data-profile-id="${escapeHTML(String(profileId))}" 
           data-profile-slug="${slug}" 
           aria-label="${isAriaHidden ? '' : `ดูโปรไฟล์ ${escapeHTML(fullName)}`}" 
           ${hiddenAttr}>
          <div class="story-ring-wrap">
            <div class="story-ring-glow">
            <img src="${storyImg}" 
                   alt="${escapeHTML(cleanName)}" 
                   loading="lazy" 
                   decoding="async" 
                   width="52" 
                   height="52" 
                   onerror="this.onerror=null; this.src='${fallbackImg}';">
            </div>
            <span class="story-status-dot ${statusClass}" aria-hidden="true"></span>
          </div>
          <span class="story-label">${escapeHTML(cleanName)}</span>
        </a>
      `;
    };

  // 🟢 แก้ปัญหาข้อ 3: ลดการเรนเดอร์ DOM ซ้ำซ้อน ประหยัด RAM ให้มือถือ
    const primaryHtml = validProfiles.map((p, idx) => createStoryItemHtml(p, idx, false)).join("");
    trackEl.innerHTML = primaryHtml;
    }
    
  // ==========================================================================
  // 🕵️‍♂️ STEALTH ADMIN CACHE PURGE (พร้อมกล่องแจ้งเตือนสถานะ สำเร็จ/ล้มเหลว)
  // ==========================================================================
  function showAdminStatusModal(status, title, message) {
    let modal = document.getElementById("admin-status-hud");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "admin-status-hud";
      modal.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%) scale(0.95);
        background: rgba(15, 23, 42, 0.96);
        backdrop-filter: blur(25px);
        -webkit-backdrop-filter: blur(25px);
        border-radius: 24px;
        padding: 24px 28px;
        z-index: 999999;
        color: #FFFFFF;
        text-align: center;
        width: 90%;
        max-width: 380px;
        box-shadow: 0 25px 60px rgba(0,0,0,0.6);
        transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        opacity: 0;
        pointer-events: none;
        box-sizing: border-box;
      `;
      document.body.appendChild(modal);
    }

    let iconHtml = "";
    let borderStyle = "";

    if (status === "loading") {
      iconHtml = `<div style="font-size: 38px; margin-bottom: 12px; animation: spin 1s linear infinite; display: inline-block;">⚡</div>`;
      borderStyle = "1.5px solid rgba(124, 58, 237, 0.6)";
    } else if (status === "success") {
      iconHtml = `<div style="font-size: 42px; margin-bottom: 12px; color: #059669; text-shadow: 0 0 20px #059669;">✓</div>`;
      borderStyle = "2px solid #059669";
      if (typeof triggerHaptic === "function") triggerHaptic("success");
    } else if (status === "error") {
      iconHtml = `<div style="font-size: 42px; margin-bottom: 12px; color: #FF1493; text-shadow: 0 0 20px #FF1493;">✕</div>`;
      borderStyle = "2px solid #FF1493";
      if (typeof triggerHaptic === "function") triggerHaptic("medium");
    }

    modal.style.border = borderStyle;
    modal.innerHTML = `
      ${iconHtml}
      <h3 style="margin: 0 0 8px 0; font-size: 16px; font-weight: 900;">${title}</h3>
      <p style="margin: 0; font-size: 12.5px; color: #CBD5E1; line-height: 1.6;">${message}</p>
      ${status === "error" ? `
        <button type="button" onclick="document.getElementById('admin-status-hud').style.opacity='0'; document.getElementById('admin-status-hud').style.pointerEvents='none';" 
          style="margin-top: 16px; background: rgba(255,255,255,0.15); border: none; color: #FFFFFF; padding: 8px 24px; border-radius: 100px; font-weight: 800; font-size: 12px; cursor: pointer;">
          ปิดหน้าต่าง
        </button>` : ""}
    `;

    modal.style.opacity = "1";
    modal.style.pointerEvents = "auto";
    modal.style.transform = "translate(-50%, -50%) scale(1)";
  }

  // ==========================================================================
  // 🕵️‍♂️ STEALTH ADMIN CACHE PURGE (ระบบตัดขาดจากลิงก์ + ป๊อปอัป PIN แบบสมบูรณ์)
  // ==========================================================================
  function initStealthAdminPurge() {
    const starElements = document.querySelectorAll(".luxe-star-crest, .brand-logo-text .star, .dancing-neon-star, .star");
    if (!starElements || starElements.length === 0) return;

    let tapCount = 0;
    let resetTimer = null;
    let lastTapTime = 0;

    starElements.forEach(star => {
      star.style.cursor = "pointer";
      star.style.userSelect = "none";
      star.style.webkitUserSelect = "none";
      star.style.touchAction = "manipulation";

      const handleTap = (e) => {
        e.preventDefault();
        e.stopPropagation();

        const now = Date.now();
        if (now - lastTapTime < 80) return;
        lastTapTime = now;

        tapCount++;
        if (typeof triggerHaptic === "function") triggerHaptic("light");

        star.style.transition = "transform 0.15s ease";
        star.style.transform = "scale(1.4) rotate(20deg)";
        setTimeout(() => { star.style.transform = ""; }, 150);

        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => { tapCount = 0; }, 1800);

        if (tapCount >= 5) {
          tapCount = 0;
          clearTimeout(resetTimer);
          if (typeof triggerHaptic === "function") triggerHaptic("medium");
          openAdminPinDialog();
        }
      };

      star.addEventListener("pointerdown", handleTap, { passive: false });
      star.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); }, { capture: true });
    });
  }

  function openAdminPinDialog() {
    let modal = document.getElementById("admin-pin-dialog-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "admin-pin-dialog-modal";
      modal.style.cssText = `
        position: fixed;
        inset: 0;
        background: rgba(10, 6, 20, 0.85);
        backdrop-filter: blur(25px);
        -webkit-backdrop-filter: blur(25px);
        z-index: 9999999;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        opacity: 0;
        transition: opacity 0.2s ease;
      `;
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div style="background: #140F22; border: 1.5px solid rgba(124, 58, 237, 0.4); border-radius: 26px; padding: 26px 20px; width: 100%; max-width: 320px; text-align: center; box-shadow: 0 25px 70px rgba(0,0,0,0.8); color: #FFFFFF; font-family: 'Prompt', sans-serif;">
        <div style="font-size: 34px; margin-bottom: 6px;">🔑</div>
        <h3 style="font-size: 16px; font-weight: 900; margin: 0 0 4px 0; color: #FFFFFF;">ADMIN CONTROL HUB</h3>
        <p style="font-size: 11.5px; color: #94A3B8; margin: 0 0 16px 0;">ใส่รหัสผ่านเพื่อสั่งล้างแคช CDN ทั่วโลก</p>
       <input type="password" id="admin-custom-pin-input" autocomplete="off" maxlength="32" placeholder="••••" style="width: 100%; height: 48px; background: rgba(255, 255, 255, 0.08); border: 1.5px solid rgba(124, 58, 237, 0.5); border-radius: 14px; color: #FFFFFF; font-size: 26px; text-align: center; letter-spacing: 10px; outline: none; margin-bottom: 16px; box-sizing: border-box;">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
          <button type="button" id="admin-pin-cancel-btn" style="height: 44px; background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.15); color: #CBD5E1; border-radius: 12px; font-weight: 700; font-size: 13px; cursor: pointer;">ยกเลิก</button>
          <button type="button" id="admin-pin-submit-btn" style="height: 44px; background: linear-gradient(135deg, #7C3AED 0%, #E11D48 100%); border: none; color: #FFFFFF; border-radius: 12px; font-weight: 900; font-size: 13px; cursor: pointer; box-shadow: 0 4px 15px rgba(225, 29, 72, 0.4);">ยืนยัน</button>
        </div>
      </div>
    `;

    modal.style.display = "flex";
    requestAnimationFrame(() => { modal.style.opacity = "1"; });

    const pinInput = document.getElementById("admin-custom-pin-input");
    const cancelBtn = document.getElementById("admin-pin-cancel-btn");
    const submitBtn = document.getElementById("admin-pin-submit-btn");

    setTimeout(() => { pinInput?.focus(); }, 120);

    const closeDialog = () => {
      modal.style.opacity = "0";
      setTimeout(() => { modal.style.display = "none"; }, 200);
    };

    cancelBtn.onclick = closeDialog;

    const executePurge = async () => {
      const val = pinInput.value.trim();
      if (!val) return;
      closeDialog();
      showAdminStatusModal("loading", "กำลังล้างแคชระบบ...", "กำลังตรวจสอบสิทธิ์และสั่งล้างแคช กรุณารอสักครู่...");

      try {
        const isLocal = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
        let cdnPurged = false;

        if (!isLocal) {
          // ยิง /api/clear-cache ล้างทั้ง CDN และหน้าจังหวัด/หน้าแรก ส่วน /api/clear-profile-cache ให้ล้างเฉพาะ RAM Edge
          const [resMain] = await Promise.all([
            fetch("/api/clear-cache", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ pin: val }),
              cache: "no-store"
            }),
            fetch("/api/clear-profile-cache", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ pin: val, skipCdn: true }),
              cache: "no-store"
            }).catch(() => null)
          ]);

          if (resMain.status === 401) {
            showAdminStatusModal("error", "รหัสผ่านไม่ถูกต้อง!", "กรุณาตรวจสอบ PIN แล้วลองใหม่อีกครั้ง");
            return;
          }
          if (!resMain.ok) {
            showAdminStatusModal("error", "ล้างแคชไม่สำเร็จ", `เซิร์ฟเวอร์ตอบกลับสถานะ ${resMain.status}`);
            return;
          }

          const resData = await resMain.json().catch(() => ({}));
          cdnPurged = Boolean(resData?.cdnPurged);
        }

        if (window.sessionStorage) {
          Object.keys(sessionStorage).forEach(k => {
            if (k.startsWith("fmh_") || k.startsWith("ssr_")) sessionStorage.removeItem(k);
          });
        }
        if (window.localStorage) {
          Object.keys(localStorage).forEach(k => {
            if (k.startsWith("fmh_") || k.startsWith("ssr_")) localStorage.removeItem(k);
          });
        }
        if ("caches" in window) {
          const cacheKeys = await caches.keys();
          await Promise.all(cacheKeys.map(k => caches.delete(k)));
        }

        const successDesc = isLocal
          ? "⚡ [โหมดทดสอบ Localhost] ล้างแคชในเครื่องสำเร็จเรียบร้อย!"
          : (cdnPurged
              ? "⚡ ล้าง Netlify CDN และแคชโปรไฟล์ทั่วโลกเรียบร้อย ทุกคนจะเห็นข้อมูลใหม่ทันที!"
              : "⚡ ล้างแคช Edge/Browser สำเร็จ (คำเตือน: ยังไม่ได้ตั้งค่า NETLIFY_AUTH_TOKEN หรือ NETLIFY_SITE_ID บน Netlify CDN)");

        showAdminStatusModal("success", "ล้างแคชสำเร็จ!", successDesc);
        setTimeout(() => { window.location.reload(); }, 1500);
      } catch (err) {
        showAdminStatusModal("error", "เกิดข้อผิดพลาด", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
      }
    };

    submitBtn.onclick = executePurge;
    pinInput.onkeydown = (e) => {
      if (e.key === "Enter") executePurge();
    };
  }

  const boot = () => {
    initApplication();
    requestAnimationFrame(() => {
      setTimeout(() => {
        initLightboxSwipeDown();
        initStealthAdminPurge();
        updateLiveRelativeTimestamps();
        initLazyGoogleMap(window.currentProvinceName || "", window.currentProvinceSlug || "");
      }, 0);
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();

// ==========================================================================
// 🚀 SEARCH BOTTOM SHEET & RUNTIME INTEGRITY PATCH (วางต่อท้าย main.js ล่างสุด)
// ==========================================================================

(function initSearchBottomSheetUXEnhancements() {
  "use strict";

  if (typeof window.zoneSlug === "undefined") {
    Object.defineProperty(window, "zoneSlug", {
      get: function() { return window.currentZoneSlug || ""; },
      set: function(v) { window.currentZoneSlug = v; },
      configurable: true
    });
  }

  function setupSheetGestures() {
    const sheetEl = document.getElementById("search-bottom-sheet");
    const overlayEl = document.getElementById("search-drawer-overlay");
    const closeBtn = document.getElementById("close-search-drawer-btn");
    const resetBtn = document.getElementById("reset-search-btn");
    const searchInput = document.getElementById("search-keyword");
    const bodyContent = sheetEl ? sheetEl.querySelector(".sheet-body-content") : null;

    if (!sheetEl) return;

    let touchStartY = 0;
    let touchCurrentY = 0;
    let isDragging = false;

    sheetEl.addEventListener("touchstart", (e) => {
      // 🟢 แก้ไข: อนุญาตให้ลากปิดได้เฉพาะตอนเอานิ้วแตะที่ "หัวบาร์ลาก" (.sheet-drag-handle) 
      // หรือส่วนหัว (.sheet-header) เท่านั้น เพื่อไม่ให้กวนการใช้งานฟอร์มด้านใน
      const isHeaderArea = e.target.closest(".sheet-drag-handle, .sheet-header");
      if (isHeaderArea && (!bodyContent || bodyContent.scrollTop <= 0)) {
        touchStartY = e.touches[0].clientY;
        touchCurrentY = touchStartY;
        isDragging = true;
      } else {
        isDragging = false;
      }
    }, { passive: true });

    sheetEl.addEventListener("touchmove", (e) => {
      if (!isDragging) return;
      touchCurrentY = e.touches[0].clientY;
      const deltaY = touchCurrentY - touchStartY;

      if (deltaY > 0) {
        sheetEl.style.transition = "none";
        const dampenedY = Math.pow(deltaY, 0.88);
        sheetEl.style.transform = `translate(-50%, ${dampenedY}px)`;
      }
    }, { passive: true });

    sheetEl.addEventListener("touchend", () => {
      if (!isDragging) return;
      isDragging = false;
      const deltaY = touchCurrentY - touchStartY;
      sheetEl.style.transition = "transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)";

      if (deltaY > 80) {
        if (typeof window.triggerHaptic === "function") window.triggerHaptic("light");
        window.__setLayerA11y(sheetEl, false);
        sheetEl.classList.remove("active");
        sheetEl.style.pointerEvents = "none";
        sheetEl.style.visibility = "hidden";
        setTimeout(() => { sheetEl.style.transform = ""; }, 300);
        if (overlayEl) {
          overlayEl.classList.remove("active");
          overlayEl.style.pointerEvents = "none";
          overlayEl.style.visibility = "hidden";
        }
        const floatingDock = document.querySelector(".floating-app-dock");
        if (floatingDock) {
          floatingDock.classList.remove("is-lightbox-hidden");
          floatingDock.style.pointerEvents = "";
        }
        document.body.style.overflow = "";
      } else {
        sheetEl.style.transform = "";
      }
    }, { passive: true });

    if (resetBtn && !resetBtn.dataset.patchBound) {
      resetBtn.dataset.patchBound = "true";
      resetBtn.addEventListener("click", () => {
        if (typeof window.triggerHaptic === "function") window.triggerHaptic("medium");

        if (searchInput) searchInput.value = "";
        const clearBtn = document.getElementById("clear-search-btn");
        if (clearBtn) clearBtn.style.display = "none";

        const popover = document.getElementById("search-suggestions");
        if (popover) popover.style.display = "none";

        const provSelect = document.getElementById("search-province");
        if (provSelect) provSelect.value = "";

        const zoneSelect = document.getElementById("search-zone");
        if (zoneSelect) {
          zoneSelect.innerHTML = '<option value="">📍 ทุกโซน (เลือกจังหวัดก่อนเพื่อเจาะจงย่าน)</option>';
          zoneSelect.value = "";
        }

        const styleSelect = document.getElementById("search-style");
        if (styleSelect) styleSelect.value = "";

        const budgetSelect = document.getElementById("search-budget");
        if (budgetSelect) budgetSelect.value = "";
        const placeSelect = document.getElementById("search-place");
        if (placeSelect) placeSelect.value = "";

        const availSelect = document.getElementById("search-availability");
        if (availSelect) availSelect.value = "";

        const featSelect = document.getElementById("search-featured");
        if (featSelect) featSelect.value = "";

        const sortSelect = document.getElementById("sort-select");
        if (sortSelect) sortSelect.value = "featured";

        document.querySelectorAll(".filter-pill-tab").forEach(p => p.classList.remove("active"));
        const allPill = document.querySelector('.filter-pill-tab[data-tag="all"]');
        if (allPill) allPill.classList.add("active");

        const zonePathMatch = window.location.pathname.match(/^\/(?:location|province)\/([^/]+)\/([^/]+)/i);
        if (zonePathMatch && zonePathMatch[1]) {
          window.location.href = `/location/${zonePathMatch[1]}`;
          return;
        }

        if (window.appState) window.appState.activePillTag = "all";
        window.currentZoneSlug = "";
        const doReset = () => {
          if (typeof window.__resetAllFilters === "function") {
            window.__resetAllFilters();
          } else if (typeof window.executeFilterAndRender === "function") {
            window.executeFilterAndRender(true);
          }
        };
        if (typeof window.__hydrateRemainingProfiles === "function") {
          window.__hydrateRemainingProfiles().then(doReset);
        } else {
          doReset();
        }
      });
    }
    }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setupSheetGestures);
  } else {
    setupSheetGestures();
  }
})();



document.addEventListener("error", function (e) {
  const img = e.target;
  if (!img || img.tagName !== "IMG") return;
  if (img.id === "lightboxHeroImage") return;
  if (img.dataset.fallbackApplied === "true") return;

  img.dataset.fallbackApplied = "true";
  if (img.hasAttribute("srcset")) img.removeAttribute("srcset");
  
  img.src = "https://firstmodelhub.com/images/firstmodelhub.webp";
  img.style.objectFit = "cover";
}, true);

// ==========================================================================
// 🌟 FMH REVIEW MODAL & RATING SYSTEM (API FIRST + SUPABASE FALLBACK)
// ==========================================================================
window.__currentReviewProfileId = null;
window.__lastReviewTriggerEl = null;
window.__fmhBookingToken = "";

(function captureBookingReviewToken() {
  try {
    const params = new URLSearchParams(window.location.search);
    const tok = (params.get("review_token") || params.get("token") || "").trim();
    const storeKey = `fmh_review_token:${window.location.pathname}`;
    if (tok) {
      window.__fmhBookingToken = tok;
      try { sessionStorage.setItem(storeKey, tok); } catch (_) {}
      params.delete("review_token");
      params.delete("token");
      const cleanQ = params.toString();
      history.replaceState(null, "", `${window.location.pathname}${cleanQ ? `?${cleanQ}` : ""}${window.location.hash || ""}`);
      window.addEventListener("DOMContentLoaded", () => {
        const openBtn = document.querySelector('[data-action="open-review-modal"]');
        if (openBtn && typeof window.openWriteReviewModal === "function") {
          setTimeout(() => window.openWriteReviewModal(openBtn.dataset.profileId, openBtn.dataset.profileName), 450);
        }
      }, { once: true });
    } else {
      const saved = sessionStorage.getItem(storeKey) || "";
      if (saved) window.__fmhBookingToken = saved;
    }
  } catch (_) {}
})();

function getFmhDeviceFingerprint() {
  try {
    let uid = localStorage.getItem("fmh_client_uid");
    if (!uid) {
      uid = (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem("fmh_client_uid", uid);
    }
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const scr = `${screen?.width || 0}x${screen?.height || 0}x${screen?.colorDepth || 0}`;
    return `${uid}|${scr}|${tz}|${navigator.language || ""}|${navigator.platform || ""}`.slice(0, 128);
  } catch (_) { return ""; }
}

const REVIEW_MOOD_LABELS = {
  1: "ไม่ประทับใจ 😕",
  2: "ควรปรับปรุงนิดหน่อย 🤔",
  3: "โอเค พอใช้ได้ 🙂",
  4: "ดีมาก แนะนำเลย ✨",
  5: "ประทับใจมาก ตรงปกสุดๆ 😍"
};

window.syncReviewAnonState = function() {
  const isAnon = document.getElementById("reviewIsAnon")?.checked ?? true;
  const wrap = document.getElementById("reviewUserNameWrap");
  const nameInput = document.getElementById("reviewUserName");
  if (wrap) wrap.style.display = isAnon ? "none" : "block";
  if (nameInput) {
    nameInput.disabled = isAnon;
    if (!isAnon) setTimeout(() => nameInput.focus(), 60);
  }
};

function showReviewFeedback(msg, isError = true) {
  const box = document.getElementById("reviewFormFeedback");
  if (!box) return;
  if (!msg) {
    box.className = "fmh-review-feedback";
    box.textContent = "";
    return;
  }
  box.className = isError ? "fmh-review-feedback is-error" : "fmh-review-feedback";
  box.textContent = msg;
}

window.selectReviewStar = function(val) {
  const rating = Math.min(5, Math.max(1, Number(val) || 5));
  const hiddenInput = document.getElementById("reviewStarValue");
  if (hiddenInput) hiddenInput.value = String(rating);

  document.querySelectorAll("#reviewStarPicker .fmh-review-star-btn").forEach((btn, idx) => {
    btn.classList.toggle("is-lit", idx < rating);
    btn.setAttribute("aria-checked", idx + 1 === rating ? "true" : "false");
  });

  const moodEl = document.getElementById("reviewMoodLabel");
  if (moodEl) moodEl.textContent = REVIEW_MOOD_LABELS[rating] || REVIEW_MOOD_LABELS[5];
};

window.openWriteReviewModal = function(profileId, profileName) {
  window.__currentReviewProfileId = profileId;
  window.__lastReviewTriggerEl = document.activeElement;

  const modal = document.getElementById("fmhReviewModal");
  const nameEl = document.getElementById("reviewTargetName");
  if (nameEl) nameEl.textContent = profileName || "น้อง";

  window.selectReviewStar(5);

  const formBody = document.getElementById("reviewFormBody");
  const successView = document.getElementById("reviewSuccessView");
  if (formBody) formBody.style.display = "flex";
  if (successView) successView.classList.remove("is-visible");

  const commentBox = document.getElementById("reviewCommentText");
  if (commentBox) {
    commentBox.value = "";
    if (!commentBox.dataset.counterBound) {
      commentBox.dataset.counterBound = "true";
      commentBox.addEventListener("input", () => {
        const cnt = document.getElementById("reviewCharCount");
        if (cnt) cnt.textContent = `${commentBox.value.length} / 400`;
      });
    }
  }
  const cntEl = document.getElementById("reviewCharCount");
  if (cntEl) cntEl.textContent = "0 / 400";

  const anonCheckbox = document.getElementById("reviewIsAnon");
  const nameInput = document.getElementById("reviewUserName");
  if (anonCheckbox) anonCheckbox.checked = true;
  if (nameInput) nameInput.value = "";
  window.syncReviewAnonState();
  showReviewFeedback("");
  const verifiedBanner = document.getElementById("reviewVerifiedBanner");
  if (verifiedBanner) verifiedBanner.style.display = window.__fmhBookingToken ? "block" : "none";

  document.querySelectorAll("#reviewTagsPicker .rev-tag-pill").forEach((btn, i) => {
    const defActive = i < 2;
    btn.classList.toggle("active", defActive);
    btn.setAttribute("aria-pressed", String(defActive));
  });

  if (modal) {
    window.__setLayerA11y(modal, true);
    modal.style.zIndex = "10050";
    modal.style.display = "flex";
    modal.classList.add("is-open");
    requestAnimationFrame(() => {
      modal.classList.add("is-active");
      const closeBtn = modal.querySelector(".sheet-close-btn");
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    });
    document.body.style.overflow = "hidden";
  }
};

window.closeReviewModal = function() {
  const modal = document.getElementById("fmhReviewModal");
  if (!modal) return;

  window.__setLayerA11y(modal, false);
  modal.classList.remove("is-active");

  setTimeout(() => {
    modal.classList.remove("is-open");
    modal.style.display = "none";
  }, 240);

  document.body.style.overflow = "";
  if (window.__lastReviewTriggerEl && typeof window.__lastReviewTriggerEl.focus === "function") {
    try { window.__lastReviewTriggerEl.focus({ preventScroll: true }); } catch (_) {}
  }
  window.__lastReviewTriggerEl = null;
};

if (!window.__fmhReviewClickBound) {
  window.__fmhReviewClickBound = true;
  document.addEventListener("click", (e) => {
    const modal = document.getElementById("fmhReviewModal");
    if (modal && e.target === modal) {
      window.closeReviewModal();
      return;
    }
    const openBtn = e.target.closest('[data-action="open-review-modal"]');
    if (openBtn) {
      e.preventDefault();
      window.openWriteReviewModal(openBtn.dataset.profileId, openBtn.dataset.profileName);
    }
  });
}

window.sendReviewData = async function() {
  const profileId = Number(window.__currentReviewProfileId);
  if (!Number.isInteger(profileId) || profileId <= 0) {
    showReviewFeedback("ไม่พบข้อมูลโปรไฟล์ที่ต้องการรีวิว กรุณาปิดแล้วเปิดใหม่อีกครั้งค่ะ");
    return;
  }

  const rating = Math.min(5, Math.max(1, Number(document.getElementById("reviewStarValue")?.value) || 5));
  const commentEl = document.getElementById("reviewCommentText");
  const comment = (commentEl?.value || "").trim();
  const isAnon = document.getElementById("reviewIsAnon")?.checked ?? true;
  const nameInput = document.getElementById("reviewUserName");
  const name = isAnon ? "ผู้ใช้ไม่ประสงค์ออกนาม" : ((nameInput?.value || "").trim() || "ผู้ใช้บริการ");

  const tagEls = document.querySelectorAll("#reviewTagsPicker .rev-tag-pill.active");
  const tags = Array.from(tagEls)
    .map(el => (el.dataset.tag || el.textContent).replace(/^[^\p{L}\p{N}]+/u, "").replace(/[\uFE0F\u200D]/g, "").trim())
    .filter(Boolean);

  showReviewFeedback("");

  if (comment.length < 5) {
    showReviewFeedback("กรุณาพิมพ์ความคิดเห็นอย่างน้อย 5 ตัวอักษรนะคะ");
    commentEl?.focus();
    return;
  }

  const asciiCheck = `${comment} ${isAnon ? "" : name}`.replace(/[๐-๙]/g, d => String("๐๑๒๓๔๕๖๗๘๙".indexOf(d)));
  const hasUrl = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|me|in|th|co|info|ly|xyz|vip|io|site|club|top|click)\b)/i.test(asciiCheck);
  const hasPhone = /(?:(?:\+?66|0)[\s.-]?[689]\d[\s.-]?\d{3}[\s.-]?\d{4}|0\d{1,2}[\s.-]\d{3,4}[\s.-]\d{4})/.test(asciiCheck);
  const hasLineId = /((?:id\s*line|line\s*id|ไอดี\s*ไลน์|แอดไลน์|line\s*:|ไลน์\s*:)\s*[:=@]?\s*[a-z0-9._-]{3,}|@[a-z0-9._-]{3,})/i.test(asciiCheck);

  if (hasUrl || hasPhone || hasLineId) {
    showReviewFeedback("เพื่อความปลอดภัย งดระบุเบอร์โทรศัพท์, ID LINE หรือลิงก์ภายนอกในรีวิวนะคะ");
    return;
  }

  const btn = document.getElementById("submitReviewBtn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "กำลังส่งรีวิว... ⏳";
  }

  try {
    let savedOk = false;
    let errMsg = "ไม่สามารถบันทึกรีวิวได้ในขณะนี้ กรุณาลองใหม่อีกครั้งนะคะ";

    try {
      const apiRes = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId, rating, title: "รีวิวความประทับใจ", comment, isAnon, name, tags,
          deviceFingerprint: getFmhDeviceFingerprint(),
          bookingToken: window.__fmhBookingToken || ""
        })
      });

      if (apiRes.ok) {
        savedOk = true;
      } else {
        const apiData = await apiRes.json().catch(() => ({}));
        errMsg = apiData?.error || errMsg;
      }
    } catch (_) {
      errMsg = "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้งค่ะ";
    }

    if (!savedOk) {
      throw new Error(errMsg);
    }

    window.__fmhBookingToken = "";
    try { sessionStorage.removeItem(`fmh_review_token:${window.location.pathname}`); } catch (_) {}
    const formBody = document.getElementById("reviewFormBody");
    const successView = document.getElementById("reviewSuccessView");
    if (formBody) formBody.style.display = "none";
    if (successView) successView.classList.add("is-visible");
  } catch (err) {
    showReviewFeedback(err?.message || "ไม่สามารถบันทึกรีวิวได้ในขณะนี้ กรุณาลองใหม่อีกครั้งนะคะ");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "ส่งรีวิวเลย ✨";
    }
  }
};

window.likeHelpfulReview = async function(reviewId, btnEl) {
  if (!reviewId || btnEl.dataset.liked === "true") return;
  btnEl.dataset.liked = "true";
  btnEl.style.color = "#059669";
  btnEl.style.borderColor = "#059669";

  const numMatch = btnEl.textContent.match(/\d+/);
  const currentCount = numMatch ? parseInt(numMatch[0], 10) : 0;
  btnEl.textContent = `👍 มีประโยชน์ (${currentCount + 1})`;

  try {
    const apiRes = await fetch("/api/reviews/helpful", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reviewId: Number(reviewId) })
    });
    if (apiRes.status === 404) {
      await fetch(`${SUPABASE_REST_URL}/rpc/increment_review_helpful`, {
        method: "POST",
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ review_id_to_update: Number(reviewId) })
      });
    }
  } catch (_) {}
};

function renderReviewCardsHtml(reviews) {
  if (!Array.isArray(reviews) || reviews.length === 0) return "";
  return reviews.slice(0, 10).map(r => {
    const tagList = Array.isArray(r.tags) ? r.tags : [];
    const esc = (s) => String(s || "").replace(/[&<>'"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[m]));
    return `
      <div style="background: #FAF8FD; border: 1px solid rgba(124, 58, 237, 0.1); border-radius: 12px; padding: 10px 12px; margin-bottom: 8px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
          <strong style="color: #140F22; font-size: 12.5px;">${esc(r.reviewer_name || "ผู้ใช้ไม่ประสงค์ออกนาม")}${r.is_verified_booking ? '<span style="color:#047857;font-size:10.5px;font-weight:800;margin-left:6px;background:#ECFDF5;padding:1px 7px;border-radius:100px;">✓ ยืนยันการนัดพบจริง</span>' : ""}</strong>
          <span style="color: #F59E0B; font-size: 11px; letter-spacing: 1px;">${"★".repeat(r.rating || 5)}${"☆".repeat(5 - (r.rating || 5))}</span>
        </div>
        ${tagList.length ? `
          <div style="display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px;">
            ${tagList.map(t => `<span style="background: rgba(124, 58, 237, 0.08); color: #6D28D9; padding: 1px 7px; border-radius: 100px; font-size: 10px; font-weight: 700;">#${esc(t)}</span>`).join("")}
          </div>
        ` : ""}
        <p style="font-size: 12px; color: #334155; line-height: 1.5; margin: 0 0 6px 0;">${esc(r.comment || "")}</p>
        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 10.5px; color: #64748B;">
          <span>${r.created_at ? new Date(r.created_at).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok" }) : "เมื่อเร็วๆ นี้"}</span>
          <button type="button" onclick="window.likeHelpfulReview('${r.id}', this)" style="background: none; border: 1px solid rgba(124, 58, 237, 0.2); border-radius: 100px; padding: 2px 8px; color: #6D28D9; font-size: 10.5px; font-weight: 700; cursor: pointer;">
            👍 มีประโยชน์ (${r.helpful_count || 0})
          </button>
        </div>
      </div>
    `;
  }).join("");
}

window.refreshStandaloneReviews = async function(profileId) {
  const listEl = document.getElementById("reviewsListContainer");
  const summaryEl = document.getElementById("reviewsSummaryText");
  if (!listEl || !profileId) return;
  try {
    const res = await fetch(`/api/reviews?profileId=${encodeURIComponent(profileId)}`);
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data?.reviews) && data.reviews.length > 0) {
      listEl.innerHTML = renderReviewCardsHtml(data.reviews);
      if (summaryEl) {
        summaryEl.innerHTML = `<span style="font-size: 11px; color: #64748B;">คะแนนเฉลี่ย <strong style="color: #7C3AED; font-size: 13px;">${data.avg}</strong> / 5.0 (${data.count} รีวิว)</span>`;
      }
    }
  } catch (_) {}
};

window.loadReviewsForLightbox = async function(profileId, profileName) {
  const container = document.getElementById("lightboxReviewsSection");
  if (!container) return;

  container.style.display = "block";
  container.innerHTML = `
    <div style="background: #FFFFFF; border: 1.5px solid rgba(124, 58, 237, 0.15); border-radius: 16px; padding: 14px 16px; margin: 12px 0; text-align: center;">
      <div style="color: #7C3AED; font-size: 13px; font-weight: 800;">กำลังโหลดรีวิวจากผู้ใช้จริง... ⏳</div>
    </div>
  `;

  try {
    let reviews = [];
    let totalCount = 0;
    let avgScore = "5.0";

    const apiRes = await fetch(`/api/reviews?profileId=${encodeURIComponent(profileId)}`);
    if (apiRes.ok) {
      const apiData = await apiRes.json();
      reviews = Array.isArray(apiData?.reviews) ? apiData.reviews : [];
      totalCount = Number(apiData?.count ?? reviews.length) || 0;
      avgScore = apiData?.avg || "5.0";
    } else {
      const res = await fetch(`${SUPABASE_REST_URL}/profile_reviews?profile_id=eq.${encodeURIComponent(profileId)}&status=eq.approved&select=id,reviewer_name,rating,title,comment,tags,helpful_count,is_verified_booking,created_at&order=created_at.desc&limit=10`, {
        headers: { "apikey": SUPABASE_ANON_KEY, "Authorization": `Bearer ${SUPABASE_ANON_KEY}` }
      });
      reviews = res.ok ? await res.json() : [];
      totalCount = reviews.length;
      avgScore = totalCount > 0
        ? (reviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / totalCount).toFixed(1)
        : "5.0";
    }

    const esc = (s) => String(s || "").replace(/[&<>'"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[m]));
    const isEnRev = document.documentElement.lang === "en" || window.location.pathname.includes("-en");
    const reviewSubHtml = totalCount === 0
      ? `<div style="font-size: 11px; color: #64748B; margin-top: 2px;">${isEnRev ? "No reviews yet • Verified after meeting" : "ยังไม่มีรีวิว • รีวิวหลังพบตัวจริงได้เลย"}</div>`
      : `<div style="font-size: 11px; color: #64748B; margin-top: 2px;">${isEnRev ? "Average" : "คะแนนเฉลี่ย"} <strong style="color: #6D28D9; font-size: 13px;">${avgScore}</strong> / 5.0 (${totalCount} ${isEnRev ? "reviews" : "รีวิว"})</div>`;

    const cleanTargetName = esc(String(profileName || "").replace(/^น้อง/, ""));
    const reviewsListHtml = totalCount === 0
      ? `<div style="text-align: center; padding: 10px 12px; background: #FAF8FE; border-radius: 12px; color: #64748B; font-size: 11.5px;">${isEnRev ? `Be the first to share a verified review for ${cleanTargetName} ✨` : `เป็นคนแรกที่รีวิวความตรงปกให้น้อง${cleanTargetName}ได้เลยนะคะ ✨`}</div>`
      : renderReviewCardsHtml(reviews.slice(0, 5));

    container.innerHTML = `
      <div class="lightbox-review-card">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px;">
          <div>
            <div style="font-size: 13px; font-weight: 900; color: #18122B; display:flex; align-items:center; gap:6px;"><i class="fas fa-star" style="color:#F59E0B;"></i> ${isEnRev ? "Verified Reviews" : "รีวิวจากผู้ใช้จริง"}</div>
            ${reviewSubHtml}
          </div>
          <button type="button" class="lightbox-write-review-btn" data-action="open-review-modal" data-profile-id="${esc(profileId)}" data-profile-name="${esc(profileName)}">
            <i class="fas fa-star" style="font-size:10px;margin-right:4px;"></i>${isEnRev ? "Write Review" : "เขียนรีวิว"}
          </button>
        </div>
        ${reviewsListHtml}
      </div>
    `;
  } catch (_) {
    const esc = (s) => String(s || "").replace(/[&<>'"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[m]));
    container.style.display = "block";
    container.innerHTML = `
      <div style="background: #FFFFFF; border: 1.5px solid rgba(124, 58, 237, 0.15); border-radius: 16px; padding: 14px 16px; margin: 12px 0;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
          <div style="font-size: 13.5px; font-weight: 900; color: #140F22;">⭐ คะแนนรีวิวจากผู้ใช้จริง</div>
          <button type="button" data-action="open-review-modal" data-profile-id="${esc(profileId)}" data-profile-name="${esc(profileName)}" style="background: linear-gradient(135deg, #7C3AED 0%, #E11D48 100%); color: #FFFFFF; border: none; padding: 7px 14px; border-radius: 100px; font-size: 12px; font-weight: 800; cursor: pointer;"><i class="fas fa-star" style="font-size:10px;margin-right:4px;"></i>เขียนรีวิว</button>
        </div>
        <div style="text-align: center; padding: 10px; color: #64748B; font-size: 12px;">ร่วมแบ่งปันประสบการณ์นัดพบเป็นคนแรกได้เลยค่ะ ✨</div>
      </div>`;
  }
};


/* === FMH BOOKMARK SYSTEM === */
(function initFmhBookmarkSystem() {
  const STORAGE_KEY = "fmh_saved_profiles";
  window.getSavedProfileIds = function() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(raw) ? raw.map(String) : [];
    } catch (_) { return []; }
  };
  window.isProfileSaved = function(id) {
    return window.getSavedProfileIds().includes(String(id));
  };
  window.syncSavedCountPill = function() {
    const el = document.getElementById("saved-count-pill");
    if (el) el.textContent = String(window.getSavedProfileIds().length);
    document.querySelectorAll('.fmh-save-btn[data-profile-id]').forEach((b) => {
      b.classList.toggle("is-saved", window.isProfileSaved(b.getAttribute("data-profile-id")));
    });
  };
  document.addEventListener("click", (e) => {
    const btn = e.target.closest('[data-action="toggle-save"]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const pid = String(btn.getAttribute("data-profile-id") || "");
    if (!pid) return;
    const list = window.getSavedProfileIds();
    const idx = list.indexOf(pid);
    if (idx >= 0) {
      list.splice(idx, 1);
      btn.classList.remove("is-saved");
    } else {
      list.push(pid);
      btn.classList.add("is-saved");
    }
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch (_) {}
    window.syncSavedCountPill();
  });
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", window.syncSavedCountPill);
  } else {
    window.syncSavedCountPill();
  }
})();


/* ========================================================
   FMH Official Complaint & Evidence Center
======================================================== */
(function() {
  let selectedFiles = [];

  function setFeedback(msg, isError = true) {
    const box = document.getElementById("cmpFeedbackBox");
    if (!box) return;
    if (!msg) {
      box.style.display = "none";
      box.textContent = "";
      return;
    }
    box.style.display = "block";
    box.style.background = isError ? "#FFF1F2" : "#ECFDF5";
    box.style.border = isError ? "1px solid #FDA4AF" : "1px solid #6EE7B7";
    box.style.color = isError ? "#9F1239" : "#065F46";
    box.textContent = msg;
  }

  function renderFilePreviews() {
    const list = document.getElementById("cmpFilePreviewList");
    if (!list) return;
    list.innerHTML = "";
    selectedFiles.forEach((file, idx) => {
      const wrap = document.createElement("div");
      wrap.style.cssText = "position:relative;width:68px;height:68px;border-radius:10px;overflow:hidden;border:1.5px solid #CBD5E1;background:#F1F5F9;";
      const img = document.createElement("img");
      img.src = URL.createObjectURL(file);
      img.alt = "หลักฐาน";
      img.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;";
      img.onload = () => { try { URL.revokeObjectURL(img.src); } catch (_) {} };
      const rm = document.createElement("button");
      rm.type = "button";
      rm.textContent = "×";
      rm.style.cssText = "position:absolute;top:2px;right:2px;width:20px;height:20px;border-radius:50%;border:none;background:rgba(15,23,42,0.8);color:#fff;font-size:12px;font-weight:800;cursor:pointer;line-height:1;";
      rm.onclick = () => {
        selectedFiles.splice(idx, 1);
        renderFilePreviews();
      };
      wrap.appendChild(img);
      wrap.appendChild(rm);
      list.appendChild(wrap);
    });
  }

  window.openComplaintModal = function(defaultTarget = "") {
    const modal = document.getElementById("fmhComplaintModal");
    const formBody = document.getElementById("complaintFormBody");
    const successView = document.getElementById("complaintSuccessView");
    if (!modal) return;
    selectedFiles = [];
    renderFilePreviews();
    setFeedback("");
    ["cmpCategory", "cmpTarget", "cmpDesc", "cmpEvidenceFiles", "cmpReporterName", "cmpContactValue"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    if (defaultTarget) {
      const t = document.getElementById("cmpTarget");
      if (t) t.value = defaultTarget;
    }
    const chk = document.getElementById("cmpAcceptTerms");
    if (chk) chk.checked = false;
    if (formBody) formBody.style.display = "flex";
    if (successView) successView.style.display = "none";
    modal.style.display = "flex";
    document.body.style.overflow = "hidden";
  };

  window.closeComplaintModal = function() {
    const modal = document.getElementById("fmhComplaintModal");
    if (modal) modal.style.display = "none";
    document.body.style.overflow = "";
  };

  if (!window.__fmhComplaintEscBound) {
    window.__fmhComplaintEscBound = true;
    document.addEventListener("click", (e) => {
      const modal = document.getElementById("fmhComplaintModal");
      if (modal && modal.style.display !== "none" && e.target === modal) {
        window.closeComplaintModal();
      }
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const modal = document.getElementById("fmhComplaintModal");
        if (modal && modal.style.display !== "none") {
          e.stopImmediatePropagation();
          window.closeComplaintModal();
        }
      }
    }, true);
  }

  window.handleComplaintFilesChange = function(inputEl) {
    setFeedback("");
    const incoming = Array.from(inputEl?.files || []);
    if (!incoming.length) return;
    for (const f of incoming) {
      if (!/^image\/(png|jpeg|jpg|webp)$/i.test(f.type)) {
        setFeedback("รองรับเฉพาะไฟล์รูปภาพ PNG, JPG หรือ WEBP เท่านั้น");
        continue;
      }
      if (f.size > 8 * 1024 * 1024) {
        setFeedback("ไฟล์รูปต้องมีขนาดไม่เกิน 8 MB ต่อรูป");
        continue;
      }
      if (selectedFiles.length < 4) selectedFiles.push(f);
    }
    if (inputEl) inputEl.value = "";
    renderFilePreviews();
  };

  async function uploadEvidenceToCloudinary(file) {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("upload_preset", "kissmodel");
    fd.append("folder", "complaints_evidence");
    const res = await fetch("https://api.cloudinary.com/v1_1/tqfmkiye/image/upload", {
      method: "POST",
      body: fd
    });
    const data = await res.json();
    if (!res.ok || !data?.secure_url) {
      throw new Error(data?.error?.message || "อัปโหลดรูปหลักฐานไม่สำเร็จ");
    }
    return data.secure_url;
  }

  window.submitComplaintForm = async function() {
    setFeedback("");
    const category = String(document.getElementById("cmpCategory")?.value || "").trim();
    const targetInfo = String(document.getElementById("cmpTarget")?.value || "").trim();
    const description = String(document.getElementById("cmpDesc")?.value || "").trim();
    const reporterName = String(document.getElementById("cmpReporterName")?.value || "").trim();
    const contactChannel = String(document.getElementById("cmpContactChannel")?.value || "").trim();
    const contactValue = String(document.getElementById("cmpContactValue")?.value || "").trim();
    const acceptedTerms = Boolean(document.getElementById("cmpAcceptTerms")?.checked);

    if (!category) return setFeedback("กรุณาเลือกหัวข้อปัญหาที่ต้องการร้องเรียน");
    if (targetInfo.length < 2) return setFeedback("กรุณาระบุชื่อโปรไฟล์หรือลิงก์หน้าเว็บที่เกี่ยวข้อง");
    if (description.length < 15) return setFeedback("กรุณาระบุรายละเอียดข้อเท็จจริงอย่างน้อย 15 ตัวอักษร");
    if (selectedFiles.length < 1) return setFeedback("กรุณาแนบรูปภาพหลักฐานยืนยันความจริงอย่างน้อย 1 รูป");
    if (reporterName.length < 2) return setFeedback("กรุณาระบุชื่อยืนยันตัวตนของคุณ");
    if (contactValue.length < 4) return setFeedback("กรุณาระบุช่องทางติดต่อกลับที่ติดต่อได้จริง");
    if (contactChannel === "phone" && !/^(?:\+?66|0)\d{8,9}$/.test(contactValue.replace(/[\s\-().]/g, ""))) {
      return setFeedback("กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง");
    }
    if (contactChannel === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactValue)) {
      return setFeedback("กรุณากรอกอีเมลให้ถูกต้อง");
    }
    if (!acceptedTerms) return setFeedback("กรุณาติ๊กยืนยันความจริงและความรับผิดชอบทางกฎหมายก่อนส่ง");

    const btn = document.getElementById("cmpSubmitBtn");
    const origText = btn ? btn.textContent : "";
    if (btn) {
      btn.disabled = true;
      btn.textContent = "กำลังอัปโหลดหลักฐานและบันทึกคำร้อง... ⏳";
    }

    try {
      const evidenceUrls = [];
      for (const file of selectedFiles) {
        evidenceUrls.push(await uploadEvidenceToCloudinary(file));
      }

      const res = await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          target_info: targetInfo,
          description,
          evidence_urls: evidenceUrls,
          reporter_name: reporterName,
          contact_channel: contactChannel,
          contact_value: contactValue,
          accepted_terms: true
        })
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result?.success) {
        throw new Error(result?.error || "ส่งคำร้องไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
      }

      const esc = (s) => String(s || "").replace(/[&<>'"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[m]));
      const formBody = document.getElementById("complaintFormBody");
      const successView = document.getElementById("complaintSuccessView");
      const codeOut = document.getElementById("cmpTicketCodeOut");
      const sumOut = document.getElementById("cmpSummaryOut");
      if (codeOut) codeOut.textContent = result.ticketCode || "-";
      if (sumOut) {
        sumOut.innerHTML =
          `<div><strong>หัวข้อ:</strong> ${esc(category)}</div>` +
          `<div><strong>เกี่ยวข้องกับ:</strong> ${esc(targetInfo)}</div>` +
          `<div><strong>ผู้ร้องเรียน:</strong> ${esc(reporterName)} (${esc(contactValue)})</div>` +
          `<div><strong>หลักฐานรูปภาพ:</strong> แนบสำเร็จ ${evidenceUrls.length} รูป</div>`;
      }
      if (formBody) formBody.style.display = "none";
      if (successView) successView.style.display = "block";
    } catch (err) {
      setFeedback(err?.message || "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText || "ส่งเรื่องร้องเรียนและบันทึกหลักฐาน";
      }
    }
  };
})();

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
