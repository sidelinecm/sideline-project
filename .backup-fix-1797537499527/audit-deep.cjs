const fs = require('fs');
const path = require('path');

const BASE_URL = 'https://firstmodelhub.com';
const CONCURRENCY = 3;
const TIMEOUT_MS = 15000;

const UA_MOBILE =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36';
const UA_GOOGLEBOT =
  'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

const reportLines = [];
const issues = { fail: [], warn: [], info: [] };

const FIX_GUIDE = {
  REDIRECT_INDEX_HTML: {
    title: '/index.html ไม่ Redirect ไป / (ตอบ 200 ซ้ำหน้าแรก)',
    fix: 'ตั้งค่า Server/Router ให้ /index.html ทำ 301 Redirect ไปที่ / เสมอ',
  },
  BROKEN_LINK_SOURCE: {
    title: 'พบลิงก์เสีย href="/..." ซ่อนอยู่ในหน้าเว็บ (ทำให้เกิด 404)',
    fix: 'เปิดไฟล์/โค้ดของหน้าที่ระบุไว้ด้านบน แล้วลบหรือแก้ href="/..." ให้เป็นลิงก์จริง',
  },
  HTTP: {
    title: 'หน้าเว็บตอบกลับ Error (4xx / 5xx)',
    fix: 'ตรวจสอบ Route หรือไฟล์ของ URL นั้นว่าทำไมเปิดไม่ได้',
  },
  NETWORK: {
    title: 'เชื่อมต่อ/โหลดหน้าเว็บไม่สำเร็จ (Timeout / Error)',
    fix: 'เช็ก Server ว่าทำงานหนักเกินไปหรือ Timeout ที่ 15 วินาทีหรือไม่',
  },
  PERF_TTFB: {
    title: 'เซิร์ฟเวอร์ตอบสนองช้า (TTFB สูง)',
    fix: 'เปิด Server Cache / Edge Cache (Cloudflare) หรือลดการยิง DB/API สดทุกครั้งที่เปิดหน้า',
  },
  SEO_TITLE: {
    title: 'ความยาว <title> ไม่เหมาะสม (สั้น/ยาวเกิน 95 ตัวอักษร)',
    fix: 'ปรับ <title> ให้กระชับอยู่ที่ 50–70 ตัวอักษร และเอา Keyword หลักไว้ด้านหน้า',
  },
  SEO_H1: {
    title: 'ไม่มี <h1> หรือมี <h1> มากกว่า 1 จุด',
    fix: 'ใส่ <h1> เพียง 1 จุดต่อหน้า ให้ตรงกับหัวข้อหลักของหน้านั้น',
  },
  SEO_H1_PAGINATION: {
    title: '<h1> มีคำว่า (หน้า 2), (หน้า 3) ติดอยู่',
    fix: 'เอา (หน้า X) ออกจาก <h1> แล้วไปแสดงเป็น Badge/ตัวเลขเล็กๆ แทน',
  },
  SEO_H1_KEYWORD: {
    title: '<h1> หน้า /profiles ไม่มี Keyword หลัก',
    fix: 'ปรับ <h1> เป็น "รวมโปรไฟล์เพื่อนเที่ยวและไซด์ไลน์ทั้งหมด"',
  },
  SEO_CANONICAL: {
    title: 'Tag Canonical ขาดหายหรือชี้ผิดหน้า',
    fix: 'ใส่ <link rel="canonical" href="..."> ให้ตรง URL หลักของหน้านั้น (ห้ามชี้ /index.html)',
  },
  SEO_NOINDEX: {
    title: 'หน้าพื้นที่/ย่านย่อยติดสถานะ noindex',
    fix: 'เช็กว่าตั้งใจปิดหรือไม่ ถ้ามีโปรไฟล์จริงควรเปลี่ยนเป็น index, follow เพื่อเก็บ SEO ย่านย่อย',
  },
  UX_PAGINATION_DUP: {
    title: 'หน้าแบ่งหน้า (?page=2+) แสดงบล็อกซ้ำหน้าแรก (Hero/HOT/FAQ)',
    fix: 'ตัด Hero, แนะนำยอดนิยม, How It Works และ FAQ ออกจากหน้า ?page=2+ ให้เหลือเฉพาะตัวกรอง + รายชื่อ',
  },
  SEO_PAGINATION_INDEX: {
    title: 'หน้าแบ่งหน้า (?page=2+) ยังเปิด index เสี่ยง Duplicate Content',
    fix: 'ใส่ <meta name="robots" content="noindex, follow"> ในหน้า ?page=2+ เพื่อไม่ให้ตีกับหน้าหลัก',
  },
  REDIRECT_LINK_SOURCE: {
    title: 'พบลิงก์ชี้ไป /location/bangkok ทั้งที่หน้ายัง Redirect 302',
    fix: 'ลบลิงก์ /location/bangkok ออกจากเมนู/บทความ หรือสร้างหน้ากรุงเทพฯ จริงให้เรียบร้อย',
  },
  REDIRECT_BANGKOK: {
    title: '/location/bangkok ยัง Redirect 302 ไป /locations',
    fix: 'อย่าใส่ /location/bangkok ใน Sitemap/ลิงก์ภายใน จนกว่าจะเปิดให้บริการจริง',
  },
  SITEMAP_DIRTY: {
    title: 'พบ URL ที่ Redirect/ไม่ควรอยู่ ใน sitemap.xml',
    fix: 'ลบ URL นั้นออกจาก sitemap.xml (Sitemap ควรมีเฉพาะหน้า 200 OK ที่ต้องการให้ Google เก็บ)',
  },
  UX_BREADCRUMB: {
    title: 'Breadcrumb แสดงผลไม่ครบ (มีช่องว่างเปล่า)',
    fix: 'เติมชื่อหน้าปัจจุบันลงใน Breadcrumb ลำดับสุดท้ายให้ครบ',
  },
  SCHEMA_INVALID: {
    title: 'โค้ด JSON-LD Schema ผิด Syntax (Google อ่านไม่ได้)',
    fix: 'แก้รูปแบบ JSON ใน <script type="application/ld+json"> ให้ถูกต้อง',
  },
  SCHEMA_DUP_FAQ: {
    title: 'หน้าแบ่งหน้า (?page=2+) ใส่ FAQPage Schema ซ้ำหน้าแรก',
    fix: 'ถอด JSON-LD FAQPage ออกจากหน้า ?page=2+ คงไว้เฉพาะหน้า /, /faq และ /location/[province]',
  },
  PERF_HTML_SIZE: {
    title: 'ไฟล์ HTML ใหญ่เกิน 400 KB',
    fix: 'ลดการฝังข้อมูล JSON ทั้งเว็บลงใน HTML ทุกหน้า ให้ดึงเฉพาะโปรไฟล์ที่แสดงในหน้านั้น',
  },
  CLOAKING_DIFF: {
    title: 'เนื้อหา H1 ระหว่าง Mobile กับ Googlebot ไม่ตรงกัน',
    fix: 'เช็ก render-bot.js ให้ส่ง H1 และโครงสร้างหลักตรงกับหน้าเว็บจริง (ป้องกันโดนมองว่า Cloaking)',
  },
};

function log(msg = '') {
  console.log(msg);
  reportLines.push(msg);
}

function addIssue(level, url, category, detail) {
  issues[level].push({ url, category, detail });
}

async function fetchWithTiming(url, userAgent = UA_MOBILE, manualRedirect = false) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const start = performance.now();
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': userAgent,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'th-TH,th;q=0.9,en;q=0.8',
        'Cache-Control': 'no-cache',
      },
      redirect: manualRedirect ? 'manual' : 'follow',
      signal: controller.signal,
    });
    const ttfb = Math.round(performance.now() - start);
    const body = manualRedirect && res.status >= 300 && res.status < 400 ? '' : await res.text();
    return {
      ok: res.ok,
      status: res.status,
      locationHeader: res.headers.get('location'),
      xCache: res.headers.get('x-cache') || res.headers.get('cf-cache-status') || '-',
      ttfb,
      body,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      locationHeader: null,
      xCache: '-',
      ttfb: Math.round(performance.now() - start),
      body: '',
      error: err.name === 'AbortError' ? `Timeout > ${TIMEOUT_MS}ms` : err.message,
    };
  } finally {
    clearTimeout(timer);
  }
}

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTagAll(html, tag) {
  const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi');
  const out = [];
  let m;
  while ((m = re.exec(html)) !== null) out.push(stripTags(m[1]));
  return out;
}

function extractMeta(html, nameOrProp) {
  const re1 = new RegExp(`<meta[^>]+(?:name|property)=["']${nameOrProp}["'][^>]+content=["']([^"']*)["'][^>]*>`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:name|property)=["']${nameOrProp}["'][^>]*>`, 'i');
  const m = html.match(re1) || html.match(re2);
  return m ? m[1].trim() : null;
}

function extractCanonical(html) {
  const re1 = /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["'][^>]*>/i;
  const re2 = /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["'][^>]*>/i;
  const m = html.match(re1) || html.match(re2);
  return m ? m[1].trim() : null;
}

function extractHrefs(html) {
  const re = /<a\b[^>]*href=["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
  const links = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    links.push({ href: m[1].trim(), text: stripTags(m[2]).slice(0, 60) });
  }
  return links;
}

function extractJsonLd(html) {
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  const schemas = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    const raw = m[1].trim();
    try {
      schemas.push({ valid: true, data: JSON.parse(raw) });
    } catch (e) {
      schemas.push({ valid: false, error: e.message, raw: raw.slice(0, 120) });
    }
  }
  return schemas;
}

function checkBreadcrumbs(html) {
  const navMatches = html.match(/<(?:nav|ol|ul)[^>]*aria-label=["'][^"']*breadcrumb[^"']*["'][^>]*>[\s\S]*?<\/(?:nav|ol|ul)>/gi) || [];
  const found = [];
  for (const nav of navMatches) {
    const liItems = extractTagAll(nav, 'li');
    liItems.forEach((txt, idx) => {
      if (!txt || ((txt === '»' || txt === '>') && idx === liItems.length - 1)) {
        found.push(`Breadcrumb ลำดับที่ ${idx + 1} ว่างเปล่า ("${txt}")`);
      }
    });
  }
  return found;
}

async function getSitemapUrls() {
  const res = await fetchWithTiming(`${BASE_URL}/sitemap.xml`, UA_GOOGLEBOT);
  if (!res.ok) return [];
  const locs = [];
  const re = /<loc>([\s\S]*?)<\/loc>/gi;
  let m;
  while ((m = re.exec(res.body)) !== null) locs.push(m[1].trim());
  return locs;
}

async function runPool(items, worker) {
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const current = items[idx++];
      await worker(current);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, next));
}

async function auditPage(url) {
  const mobile = await fetchWithTiming(url, UA_MOBILE, false);
  if (mobile.error) return addIssue('fail', url, 'NETWORK', mobile.error), null;
  if (mobile.status >= 400) return addIssue('fail', url, 'HTTP', `Status ${mobile.status}`), null;

  if (mobile.ttfb > 3000) addIssue('fail', url, 'PERF_TTFB', `ช้ามาก TTFB = ${mobile.ttfb} ms (Cache: ${mobile.xCache})`);
  else if (mobile.ttfb > 1200) addIssue('warn', url, 'PERF_TTFB', `TTFB ค่อนข้างช้า = ${mobile.ttfb} ms (Cache: ${mobile.xCache})`);

  const html = mobile.body;
  const pathName = new URL(url).pathname + new URL(url).search;

  const titles = extractTagAll(html, 'title');
  const title = titles[0] || '';
  if (!title) addIssue('fail', url, 'SEO_TITLE', 'ไม่มี <title>');
  else if (title.length > 95) addIssue('warn', url, 'SEO_TITLE', `Title ยาว ${title.length} ตัวอักษร (เกิน 95): "${title}"`);
  else if (title.length > 70) addIssue('info', url, 'SEO_TITLE', `Title ยาว ${title.length} ตัวอักษร: "${title}"`);

  const h1s = extractTagAll(html, 'h1');
  if (h1s.length === 0) addIssue('fail', url, 'SEO_H1', 'ไม่มี <h1>');
  else {
    if (h1s.length > 1) addIssue('warn', url, 'SEO_H1', `มี <h1> ซ้ำ ${h1s.length} จุด: ${JSON.stringify(h1s)}`);
    if (/\(หน้า\s*\d+\)/.test(h1s[0])) addIssue('warn', url, 'SEO_H1_PAGINATION', `H1 มีเลขหน้าติดอยู่: "${h1s[0]}"`);
    if (pathName.startsWith('/profiles') && !/(ไซด์ไลน์|เพื่อนเที่ยว|ฟิวแฟน|รับงาน)/.test(h1s[0])) {
      addIssue('warn', url, 'SEO_H1_KEYWORD', `H1 ไม่มี Keyword หลัก: "${h1s[0]}"`);
    }
  }

  const canonical = extractCanonical(html);
  const robots = extractMeta(html, 'robots') || 'index, follow (default)';
  if (!canonical) addIssue('warn', url, 'SEO_CANONICAL', 'ไม่มี <link rel="canonical">');
  else if (canonical.endsWith('/index.html')) addIssue('fail', url, 'SEO_CANONICAL', `Canonical ชี้ไป /index.html: ${canonical}`);

  if (robots.toLowerCase().includes('noindex') && !/[?&]page=([2-9]|\d{2,})/.test(url)) {
    addIssue('warn', url, 'SEO_NOINDEX', `ติด robots="${robots}"`);
  }

  const isPaginated = /[?&]page=([2-9]|\d{2,})/.test(url);
  if (isPaginated) {
    if (html.includes('แนะนำยอดนิยม') && html.includes('HOW IT WORKS')) {
      addIssue('warn', url, 'UX_PAGINATION_DUP', 'หน้าแบ่งหน้ายังแสดงบล็อกหน้าแรกซ้ำ (แนะนำยอดนิยม / HOW IT WORKS / FAQ)');
    }
    if (!robots.toLowerCase().includes('noindex')) {
      addIssue('warn', url, 'SEO_PAGINATION_INDEX', 'หน้าแบ่งหน้า (?page=2+) ยังเปิด index อยู่');
    }
  }

  for (const link of extractHrefs(html)) {
    if (link.href === '/...' || link.href.includes('/...')) {
      addIssue('fail', url, 'BROKEN_LINK_SOURCE', `พบ href="${link.href}" (ข้อความ: "${link.text}")`);
    }
    if (link.href.includes('/location/bangkok')) {
      addIssue('warn', url, 'REDIRECT_LINK_SOURCE', `พบลิงก์ไป /location/bangkok (ข้อความ: "${link.text}")`);
    }
  }

  for (const bci of checkBreadcrumbs(html)) addIssue('warn', url, 'UX_BREADCRUMB', bci);

  let faqCount = 0;
  for (const s of extractJsonLd(html)) {
    if (!s.valid) {
      addIssue('fail', url, 'SCHEMA_INVALID', `JSON-LD พัง: ${s.error}`);
      continue;
    }
    const items = Array.isArray(s.data) ? s.data : s.data['@graph'] ? s.data['@graph'] : [s.data];
    for (const item of items) {
      if (item && item['@type'] === 'FAQPage') faqCount++;
      if (item && item.telephone && pathName === '/') addIssue('info', url, 'SCHEMA_PII_CHECK', `พบ telephone="${item.telephone}" ใน JSON-LD`);
      if (item && item.legalName && pathName === '/') addIssue('info', url, 'SCHEMA_PII_CHECK', `พบ legalName="${item.legalName}" ใน JSON-LD`);
    }
  }
  if (isPaginated && faqCount > 0) addIssue('warn', url, 'SCHEMA_DUP_FAQ', 'หน้าแบ่งหน้า (?page=2+) มี FAQPage Schema ซ้ำหน้าแรก');

  const kb = Math.round(Buffer.byteLength(html, 'utf8') / 1024);
  if (kb > 400) addIssue('warn', url, 'PERF_HTML_SIZE', `ขนาด HTML ใหญ่ ${kb} KB`);

  return { url, status: mobile.status, ttfb: mobile.ttfb, kb };
}

function groupByCategory(list) {
  const map = new Map();
  for (const item of list) {
    if (!map.has(item.category)) map.set(item.category, []);
    map.get(item.category).push(item);
  }
  return map;
}

(async () => {
  log(`========================================================`);
  log(`🔬 DEEP AUDIT: ${BASE_URL}`);
  log(`เวลาที่รัน: ${new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}`);
  log(`========================================================\n`);

  log(`1️⃣  ตรวจ Redirects (/index.html, /location/bangkok)...`);
  for (const rUrl of [`${BASE_URL}/index.html`, `${BASE_URL}/location/bangkok`]) {
    const res = await fetchWithTiming(rUrl, UA_MOBILE, true);
    log(`   • ${rUrl.replace(BASE_URL, '')} -> Status: ${res.status} | Location: ${res.locationHeader || '-'} | TTFB: ${res.ttfb}ms`);
    if (rUrl.endsWith('/index.html') && res.status === 200) addIssue('fail', rUrl, 'REDIRECT_INDEX_HTML', 'ตอบ 200 OK แทน 301 Redirect ไป /');
    if (rUrl.endsWith('/location/bangkok') && res.status >= 300 && res.status < 400) addIssue('warn', rUrl, 'REDIRECT_BANGKOK', `Redirect ${res.status} -> ${res.locationHeader}`);
  }

  log(`\n2️⃣  ดึง URL จาก sitemap.xml และตรวจเชิงลึก...`);
  const sitemapUrls = await getSitemapUrls();
  log(`   📄 พบใน sitemap.xml: ${sitemapUrls.length} URL`);

  for (const u of sitemapUrls) {
    if (u.includes('/location/bangkok') || u.includes('/index.html')) addIssue('warn', u, 'SITEMAP_DIRTY', `ไม่ควรอยู่ใน sitemap.xml`);
  }

  const keyRoutes = [
    `${BASE_URL}/`, `${BASE_URL}/index-en`, `${BASE_URL}/profiles`,
    `${BASE_URL}/profiles?page=2`, `${BASE_URL}/profiles?page=3`,
    `${BASE_URL}/locations`, `${BASE_URL}/faq`, `${BASE_URL}/about`, `${BASE_URL}/editorial`,
  ];
  const locationUrls = sitemapUrls.filter((u) => u.includes('/location/'));
  const profileSamples = sitemapUrls.filter((u) => u.includes('/sideline/')).slice(0, 10);
  const allTargets = Array.from(new Set([...keyRoutes, ...locationUrls, ...profileSamples]));
  log(`   🎯 กำลังตรวจทั้งหมด ${allTargets.length} หน้า...`);

  const stats = [];
  await runPool(allTargets, async (u) => {
    const r = await auditPage(u);
    if (r) stats.push(r);
  });

  log(`\n3️⃣  เทียบโหมด Mobile vs Googlebot (5 หน้าหลัก)...`);
  for (const bu of [`${BASE_URL}/`, `${BASE_URL}/profiles`, `${BASE_URL}/profiles?page=3`, `${BASE_URL}/location/chiangmai`, `${BASE_URL}/location/khon-kaen`]) {
    const [m, g] = await Promise.all([fetchWithTiming(bu, UA_MOBILE), fetchWithTiming(bu, UA_GOOGLEBOT)]);
    const mH1 = extractTagAll(m.body, 'h1')[0] || '-';
    const gH1 = extractTagAll(g.body, 'h1')[0] || '-';
    log(`   • ${bu.replace(BASE_URL, '') || '/'}`);
    log(`     Mobile   : ${m.status} | TTFB ${m.ttfb}ms | H1: "${mH1}"`);
    log(`     Googlebot: ${g.status} | TTFB ${g.ttfb}ms | H1: "${gH1}"`);
    if (mH1 !== gH1) addIssue('warn', bu, 'CLOAKING_DIFF', `Mobile ("${mH1}") vs Googlebot ("${gH1}") ไม่ตรงกัน`);
  }

  // ==================== สรุปผลตรวจสอบ & ระบุปัญหา ====================
  const avgTtfb = stats.length ? Math.round(stats.reduce((a, b) => a + b.ttfb, 0) / stats.length) : 0;
  const failCats = groupByCategory(issues.fail);
  const warnCats = groupByCategory(issues.warn);

  let score = 100 - failCats.size * 12 - warnCats.size * 4;
  if (score < 0) score = 0;

  log(`\n========================================================`);
  log(`📋 สรุปผลการตรวจสอบ & ระบุข้อผิดพลาด (${allTargets.length} หน้า)`);
  log(`========================================================`);
  log(`🏆 คะแนนสุขภาพเว็บเชิงลึก : ${score} / 100`);
  log(`⏱️  ความเร็วเฉลี่ย (TTFB)    : ${avgTtfb} ms ${avgTtfb <= 800 ? '(เร็วมาก ✅)' : avgTtfb <= 1500 ? '(ปานกลาง ⚠️)' : '(ช้า ควรใส่ Cache ❌)'}`);
  log(`❌ ปัญหาร้ายแรง (FAIL)     : ${issues.fail.length} จุด (${failCats.size} ประเภท)`);
  log(`⚠️  คำเตือนแนะนำ (WARN)     : ${issues.warn.length} จุด (${warnCats.size} ประเภท)`);

  log(`\n--- 📌 เช็กลิสต์มาตรฐานเว็บ ---`);
  const hasCat = (cat) => failCats.has(cat) || warnCats.has(cat);
  log(`${!hasCat('REDIRECT_INDEX_HTML') ? '✅' : '❌'} 1. Redirect /index.html -> / (ไม่ซ้ำหน้าแรก)`);
  log(`${!hasCat('BROKEN_LINK_SOURCE') ? '✅' : '❌'} 2. ไม่มีลิงก์เสีย href="/..." ซ่อนอยู่`);
  log(`${!hasCat('PERF_TTFB') ? '✅' : '⚠️'} 3. ความเร็วเซิร์ฟเวอร์ TTFB (< 1,200 ms)`);
  log(`${!hasCat('SEO_H1_PAGINATION') && !hasCat('UX_PAGINATION_DUP') && !hasCat('SEO_PAGINATION_INDEX') ? '✅' : '⚠️'} 4. หน้าแบ่งหน้า (/profiles?page=2+) ไม่ซ้ำหน้าแรก`);
  log(`${!hasCat('SEO_TITLE') && !hasCat('SEO_H1') && !hasCat('SEO_H1_KEYWORD') ? '✅' : '⚠️'} 5. Title & H1 ตรงหลัก SEO`);
  log(`${!hasCat('UX_BREADCRUMB') ? '✅' : '⚠️'} 6. Breadcrumb แสดงครบทุกขั้น`);
  log(`${!hasCat('SCHEMA_INVALID') && !hasCat('SCHEMA_DUP_FAQ') ? '✅' : '⚠️'} 7. JSON-LD Schema ถูกต้องไม่ซ้ำซ้อน`);
  log(`${!hasCat('REDIRECT_LINK_SOURCE') && !hasCat('REDIRECT_BANGKOK') && !hasCat('SITEMAP_DIRTY') ? '✅' : '⚠️'} 8. ลิงก์ภายในและ Sitemap สะอาด (ไม่มี /location/bangkok ค้าง)`);
  log(`${!hasCat('CLOAKING_DIFF') ? '✅' : '⚠️'} 9. Mobile กับ Googlebot แสดงผลตรงกัน`);

  if (failCats.size > 0) {
    log(`\n--- ❌ ระบุปัญหาร้ายแรงที่ต้องรีบแก้ (FAIL) ---`);
    let idx = 1;
    for (const [cat, list] of failCats.entries()) {
      const guide = FIX_GUIDE[cat] || { title: cat, fix: 'ตรวจสอบ URL ด้านล่าง' };
      log(`\n${idx++}. [${cat}] ${guide.title} (พบ ${list.length} จุด)`);
      list.slice(0, 5).forEach((x) => log(`   • ${x.url.replace(BASE_URL, '') || '/'} -> ${x.detail}`));
      if (list.length > 5) log(`   • ...และอีก ${list.length - 5} หน้า`);
      log(`   🛠️  วิธีแก้: ${guide.fix}`);
    }
  }

  if (warnCats.size > 0) {
    log(`\n--- ⚠️ ระบุข้อควรปรับปรุงเพื่อให้สุดทาง (WARN) ---`);
    let idx = 1;
    for (const [cat, list] of warnCats.entries()) {
      const guide = FIX_GUIDE[cat] || { title: cat, fix: 'ตรวจสอบ URL ด้านล่าง' };
      log(`\n${idx++}. [${cat}] ${guide.title} (พบ ${list.length} จุด)`);
      list.slice(0, 5).forEach((x) => log(`   • ${x.url.replace(BASE_URL, '') || '/'} -> ${x.detail}`));
      if (list.length > 5) log(`   • ...และอีก ${list.length - 5} หน้า`);
      log(`   🛠️  วิธีแก้: ${guide.fix}`);
    }
  }

  if (issues.info.length > 0) {
    log(`\n--- ℹ️ ข้อสังเกตเพิ่มเติม (INFO) ---`);
    issues.info.slice(0, 10).forEach((it, i) => log(`${i + 1}. [${it.category}] ${it.url.replace(BASE_URL, '') || '/'} -> ${it.detail}`));
  }

  log(`\n--- 🐢 Top 5 หน้าที่โหลดช้าที่สุด ---`);
  [...stats].sort((a, b) => b.ttfb - a.ttfb).slice(0, 5).forEach((s, i) => {
    log(`${i + 1}. ${s.ttfb} ms | ${s.kb} KB | ${s.url.replace(BASE_URL, '') || '/'}`);
  });

  const outPath = path.join(process.cwd(), 'audit-deep-report.txt');
  fs.writeFileSync(outPath, reportLines.join('\n'), 'utf8');
  log(`\n========================================================`);
  log(`💾 บันทึกรายงานฉบับเต็มแล้ว: ${outPath}`);
  log(`========================================================`);
})();
