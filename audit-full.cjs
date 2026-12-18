const fs = require('fs');
const path = require('path');

const BASE_URL = 'https://firstmodelhub.com';
const PAGE_CONCURRENCY = 3;
const ASSET_CONCURRENCY = 4;
const TIMEOUT_MS = 18000;

const UA_MOBILE =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36';
const UA_GOOGLEBOT =
  'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

const reportLines = [];
const issues = { fail: [], warn: [], info: [] };

function log(msg = '') {
  console.log(msg);
  reportLines.push(msg);
}

function addIssue(level, url, category, detail) {
  issues[level].push({ url, category, detail });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchWithRetry(url, { ua = UA_MOBILE, method = 'GET', manualRedirect = false } = {}, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    const start = performance.now();
    try {
      const res = await fetch(url, {
        method,
        headers: {
          'User-Agent': ua,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'th-TH,th;q=0.9,en;q=0.8',
        },
        redirect: manualRedirect ? 'manual' : 'follow',
        signal: controller.signal,
      });
      const ttfb = Math.round(performance.now() - start);
      let body = '';
      if (method !== 'HEAD' && !(manualRedirect && res.status >= 300 && res.status < 400)) {
        body = await res.text();
      }
      return {
        ok: res.ok,
        status: res.status,
        finalUrl: res.url,
        locationHeader: res.headers.get('location'),
        ttfb,
        body,
        error: null,
      };
    } catch (err) {
      if (attempt < retries) {
        await sleep(350 * (attempt + 1));
        continue;
      }
      return {
        ok: false,
        status: 0,
        finalUrl: url,
        locationHeader: null,
        ttfb: Math.round(performance.now() - start),
        body: '',
        error: err.name === 'AbortError' ? `Timeout > ${TIMEOUT_MS}ms` : err.message,
      };
    } finally {
      clearTimeout(timer);
    }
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

function getAttr(attrStr, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = attrStr.match(re);
  return m ? (m[1] ?? m[2] ?? m[3] ?? '').trim() : null;
}

function extractTagAll(html, tag) {
  const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi');
  const out = [];
  let m;
  while ((m = re.exec(html)) !== null) out.push(stripTags(m[1]));
  return out;
}

function extractMeta(html, nameOrProp) {
  const re = /<meta\b([^>]+)>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const attrs = m[1];
    const n = getAttr(attrs, 'name') || getAttr(attrs, 'property');
    if (n && n.toLowerCase() === nameOrProp.toLowerCase()) {
      return getAttr(attrs, 'content');
    }
  }
  return null;
}

function extractCanonical(html) {
  const re = /<link\b([^>]+)>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const rel = getAttr(m[1], 'rel');
    if (rel && rel.toLowerCase().split(/\s+/).includes('canonical')) {
      return getAttr(m[1], 'href');
    }
  }
  return null;
}

function extractLinksAndAssets(html, pageUrl) {
  const cleanHtml = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ');

  const internalLinks = new Set();
  const assetUrls = new Set();

  const aRe = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = aRe.exec(cleanHtml)) !== null) {
    const href = getAttr(m[1], 'href');
    if (!href || href.startsWith('#') || /^(javascript:|mailto:|tel:|line:)/i.test(href)) continue;
    try {
      const abs = new URL(href, pageUrl);
      if (abs.origin === BASE_URL) {
        internalLinks.add(abs.origin + abs.pathname + abs.search);
      }
    } catch {
      addIssue('fail', pageUrl, 'MALFORMED_HREF', `ลิงก์ผิดรูปแบบ: "${href}"`);
    }
  }

  const imgRe = /<img\b([^>]+)>/gi;
  while ((m = imgRe.exec(cleanHtml)) !== null) {
    const src = getAttr(m[1], 'src') || getAttr(m[1], 'data-src');
    if (!src || /^(data:|blob:)/i.test(src)) continue;
    try {
      assetUrls.add(new URL(src, pageUrl).toString());
    } catch {}
  }

  const tagRe = /<(?:script|link)\b([^>]+)>/gi;
  while ((m = tagRe.exec(html)) !== null) {
    const attrs = m[1];
    const rel = (getAttr(attrs, 'rel') || '').toLowerCase();
    if (/(preconnect|dns-prefetch|canonical|alternate|manifest)/i.test(rel)) continue;
    const u = getAttr(attrs, 'src') || getAttr(attrs, 'href');
    if (!u || /^(data:|blob:)/i.test(u)) continue;
    try {
      const abs = new URL(u, pageUrl);
      if (abs.origin === BASE_URL || /\.(css|js|png|webp|jpg|jpeg|svg|woff2?)(\?|$)/i.test(abs.pathname)) {
        assetUrls.add(abs.toString());
      }
    } catch {}
  }

  return { internalLinks: [...internalLinks], assetUrls: [...assetUrls] };
}

function checkBreadcrumbs(html) {
  const navMatches = html.match(/<(?:nav|ol|ul)[^>]*aria-label=["'][^"']*breadcrumb[^"']*["'][^>]*>[\s\S]*?<\/(?:nav|ol|ul)>/gi) || [];
  const found = [];
  for (const nav of navMatches) {
    const liItems = extractTagAll(nav, 'li');
    liItems.forEach((txt, idx) => {
      if (!txt || ((txt === '»' || txt === '>') && idx === liItems.length - 1)) {
        found.push(`Breadcrumb ลำดับที่ ${idx + 1} ว่างเปล่า`);
      }
    });
  }
  return found;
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
      schemas.push({ valid: false, error: e.message });
    }
  }
  return schemas;
}

async function runPool(items, concurrency, worker, label = '') {
  let idx = 0;
  let done = 0;
  async function next() {
    while (idx < items.length) {
      const i = idx++;
      await worker(items[i], i);
      done++;
      if (label && (done % 40 === 0 || done === items.length)) {
        process.stdout.write(`   ⏳ ${label}: ${done}/${items.length}\r`);
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, next));
  if (label) console.log();
}

(async () => {
  log(`========================================================`);
  log(`🔍 FULL-SITE AUDIT (ตรวจครบ 100% ทุกหน้า/ทุกลิงก์/ทุกรูป)`);
  log(`เว็บ: ${BASE_URL}`);
  log(`เวลา: ${new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}`);
  log(`========================================================\n`);

  // 1. System Redirects & API Check
  log(`1️⃣  ตรวจ Redirects ระบบ & API ข้อมูลจริง...`);
  const redChecks = [
    { path: '/index.html', expectStatus: 301, expectLoc: `${BASE_URL}/` },
    { path: '/profiles?page=1', expectStatus: 301, expectLoc: `${BASE_URL}/profiles` },
  ];
  for (const rc of redChecks) {
    const r = await fetchWithRetry(`${BASE_URL}${rc.path}`, { manualRedirect: true });
    const ok = r.status === rc.expectStatus && (!rc.expectLoc || r.locationHeader === rc.expectLoc);
    log(`   ${ok ? '✅' : '❌'} ${rc.path} -> ${r.status} (${r.locationHeader || '-'})`);
    if (!ok) addIssue('fail', `${BASE_URL}${rc.path}`, 'SYSTEM_REDIRECT', `ได้ ${r.status} (${r.locationHeader}) แทน ${rc.expectStatus} -> ${rc.expectLoc}`);
  }

  let apiTotal = 0;
  const apiRes = await fetchWithRetry(`${BASE_URL}/api/profiles-search?limit=5000`);
  if (apiRes.ok) {
    try {
      const data = JSON.parse(apiRes.body);
      const list = Array.isArray(data) ? data : data.profiles || data.data || [];
      apiTotal = list.length;
      log(`   ✅ API /api/profiles-search: ${apiTotal} โปรไฟล์`);
    } catch (e) {
      addIssue('fail', `${BASE_URL}/api/profiles-search`, 'API_JSON', `Parse ไม่ได้: ${e.message}`);
    }
  } else {
    addIssue('fail', `${BASE_URL}/api/profiles-search`, 'API_HTTP', `Status ${apiRes.status}`);
  }

  // 2. Collect ALL URLs
  log(`\n2️⃣  รวบรวม URL ทั้งหมดจาก sitemap.xml และโครงสร้างหลัก...`);
  const smRes = await fetchWithRetry(`${BASE_URL}/sitemap.xml`, { ua: UA_GOOGLEBOT });
  if (!smRes.ok) addIssue('fail', `${BASE_URL}/sitemap.xml`, 'SITEMAP', `โหลด sitemap.xml ไม่ได้ (${smRes.status})`);

  const sitemapUrls = [...smRes.body.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map((m) => m[1].trim());
  const coreUrls = [
    `${BASE_URL}/`, `${BASE_URL}/index-en`, `${BASE_URL}/profiles`,
    `${BASE_URL}/profiles?page=2`, `${BASE_URL}/profiles?page=3`,
    `${BASE_URL}/profiles?page=4`, `${BASE_URL}/profiles?page=5`,
    `${BASE_URL}/locations`, `${BASE_URL}/blog`, `${BASE_URL}/faq`,
    `${BASE_URL}/about`, `${BASE_URL}/privacy-policy`,
  ];

  const primarySet = new Set([...coreUrls, ...sitemapUrls]);
  const primaryList = [...primarySet];
  log(`   📄 รวมหน้าตั้งต้นทั้งหมด: ${primaryList.length} URL (จาก Sitemap ${sitemapUrls.length})`);

  // 3. Crawl ALL primary pages (Mobile UA)
  log(`\n3️⃣  ตรวจทุกหน้า (${primaryList.length} URL) แบบละเอียด (HTML, SEO, Schema, Links)...`);
  const crawledData = new Map();
  const discoveredExtra = new Set();
  const allAssets = new Set();
  const indexableTitles = new Map();

  function inspectHtmlPage(url, res, tagLabel) {
    if (res.error || res.status === 0) {
      addIssue('fail', url, 'NETWORK', `[${tagLabel}] ${res.error}`);
      return;
    }
    if (res.status >= 400) {
      addIssue('fail', url, 'HTTP_ERROR', `[${tagLabel}] HTTP ${res.status}`);
      return;
    }
    if (res.ttfb > 3000) addIssue('warn', url, 'SLOW_TTFB', `[${tagLabel}] TTFB ${res.ttfb} ms`);

    const html = res.body;
    const uObj = new URL(url);
    const pathFull = uObj.pathname + uObj.search;
    const isPaginated = /^\/profiles\?page=([2-9]|\d{2,})/i.test(pathFull);
    const isExpectedNoindex = isPaginated || /\/(404|offline)/.test(uObj.pathname);

    if (html.includes('-- โปรไฟล์')) {
      addIssue('fail', url, 'PLACEHOLDER_TEXT', `[${tagLabel}] พบข้อความ "-- โปรไฟล์" ค้างบนหน้า`);
    }

    const title = extractTagAll(html, 'title')[0] || '';
    const desc = extractMeta(html, 'description') || '';
    const h1s = extractTagAll(html, 'h1');
    const canonical = extractCanonical(html);
    const robots = (extractMeta(html, 'robots') || 'index, follow').toLowerCase();

    if (!title) addIssue('fail', url, 'MISSING_TITLE', `[${tagLabel}] ไม่มี <title>`);
    else if (title.length < 15 || title.length > 95) addIssue('warn', url, 'TITLE_LEN', `[${tagLabel}] Title ยาว ${title.length} ตัวอักษร`);

    if (!desc) addIssue('warn', url, 'MISSING_DESC', `[${tagLabel}] ไม่มี Meta Description`);
    else if (desc.length < 40 || desc.length > 240) addIssue('warn', url, 'DESC_LEN', `[${tagLabel}] Meta Description ยาว ${desc.length} ตัวอักษร`);

    if (h1s.length === 0) addIssue('fail', url, 'MISSING_H1', `[${tagLabel}] ไม่มี <h1>`);
    else {
      if (h1s.length > 1) addIssue('warn', url, 'MULTI_H1', `[${tagLabel}] มี <h1> ${h1s.length} จุด`);
      if (/\(หน้า\s*\d+\)/.test(h1s[0])) addIssue('warn', url, 'H1_PAGINATION', `[${tagLabel}] H1 มีเลขหน้า: "${h1s[0]}"`);
    }

    if (!canonical) addIssue('warn', url, 'MISSING_CANONICAL', `[${tagLabel}] ไม่มี canonical`);
    else if (canonical.endsWith('/index.html')) addIssue('fail', url, 'BAD_CANONICAL', `[${tagLabel}] Canonical ชี้ /index.html`);

    const hasNoindex = robots.includes('noindex');
    if (isPaginated && !hasNoindex) {
      addIssue('warn', url, 'PAGINATION_INDEXED', `[${tagLabel}] หน้าแบ่งหน้าควรติด noindex, follow`);
    } else if (!isExpectedNoindex && hasNoindex) {
      addIssue('warn', url, 'UNEXPECTED_NOINDEX', `[${tagLabel}] ติด robots="${robots}"`);
    }

    if (isPaginated && html.includes('แนะนำยอดนิยม') && html.includes('HOW IT WORKS')) {
      addIssue('warn', url, 'PAGINATION_DUP_BLOCKS', `[${tagLabel}] หน้าแบ่งหน้ายังแสดงบล็อกหน้าแรกซ้ำ`);
    }

    if (!hasNoindex && tagLabel === 'Mobile') {
      if (!indexableTitles.has(title)) indexableTitles.set(title, []);
      indexableTitles.get(title).push(pathFull);
    }

    for (const bc of checkBreadcrumbs(html)) {
      addIssue('warn', url, 'EMPTY_BREADCRUMB', `[${tagLabel}] ${bc}`);
    }

    let faqSchemaCount = 0;
    for (const s of extractJsonLd(html)) {
      if (!s.valid) {
        addIssue('fail', url, 'BAD_JSONLD', `[${tagLabel}] JSON-LD พัง: ${s.error}`);
      } else {
        const nodes = Array.isArray(s.data) ? s.data : s.data['@graph'] ? s.data['@graph'] : [s.data];
        for (const n of nodes) {
          if (n && n['@type'] === 'FAQPage') faqSchemaCount++;
        }
      }
    }
    if (isPaginated && faqSchemaCount > 0) {
      addIssue('warn', url, 'PAGINATION_DUP_FAQ', `[${tagLabel}] หน้าแบ่งหน้ามี FAQPage Schema ซ้ำ`);
    }

    if (tagLabel === 'Mobile') {
      const { internalLinks, assetUrls } = extractLinksAndAssets(html, res.finalUrl || url);
      internalLinks.forEach((l) => {
        if (!primarySet.has(l) && !l.startsWith(`${BASE_URL}/go/`)) discoveredExtra.add(l);
      });
      assetUrls.forEach((a) => allAssets.add(a));
    }

    return { url, status: res.status, ttfb: res.ttfb, h1: h1s[0] || '' };
  }

  await runPool(primaryList, PAGE_CONCURRENCY, async (u) => {
    const res = await fetchWithRetry(u, { ua: UA_MOBILE });
    const parsed = inspectHtmlPage(u, res, 'Mobile');
    if (parsed) crawledData.set(u, parsed);
  }, 'ตรวจหน้าเว็บหลัก');

  // 4. Crawl any newly discovered internal links
  const extraList = [...discoveredExtra];
  if (extraList.length > 0) {
    log(`\n4️⃣  ตรวจลิงก์ภายในเพิ่มเติมที่พบบนหน้าเว็บ (${extraList.length} ลิงก์)...`);
    await runPool(extraList, PAGE_CONCURRENCY, async (u) => {
      const res = await fetchWithRetry(u, { ua: UA_MOBILE });
      const parsed = inspectHtmlPage(u, res, 'Mobile-Link');
      if (parsed) crawledData.set(u, parsed);
    }, 'ตรวจลิงก์เพิ่มเติม');
  } else {
    log(`\n4️⃣  ไม่พบลิงก์ภายในหลุดนอก Sitemap ✅`);
  }

  // 5. Googlebot check on ALL primary pages
  log(`\n5️⃣  ตรวจโหมด Googlebot ครบทุกหน้า (${primaryList.length} URL)...`);
  await runPool(primaryList, PAGE_CONCURRENCY, async (u) => {
    const res = await fetchWithRetry(u, { ua: UA_GOOGLEBOT });
    const mData = crawledData.get(u);
    if (res.error || res.status === 0) {
      addIssue('fail', u, 'BOT_NETWORK', `[Googlebot] ${res.error}`);
      return;
    }
    if (res.status >= 400) {
      addIssue('fail', u, 'BOT_HTTP', `[Googlebot] HTTP ${res.status}`);
      return;
    }
    if (res.ttfb > 3000) addIssue('warn', u, 'BOT_SLOW_TTFB', `[Googlebot] TTFB ${res.ttfb} ms`);
    const gH1 = extractTagAll(res.body, 'h1')[0] || '';
    if (mData && mData.h1 && gH1 && mData.h1 !== gH1) {
      addIssue('warn', u, 'BOT_H1_DIFF', `H1 Mobile ("${mData.h1}") != Googlebot ("${gH1}")`);
    }
  }, 'ตรวจ Googlebot');

  // 6. Check duplicate titles across indexable pages
  for (const [t, paths] of indexableTitles.entries()) {
    if (paths.length > 1) {
      addIssue('warn', paths.join(' , '), 'DUP_TITLE', `Title ซ้ำกัน ${paths.length} หน้า: "${t}"`);
    }
  }

  // 7. Check ALL Assets (CSS / JS / Images)
  const assetList = [...allAssets];
  log(`\n6️⃣  ตรวจไฟล์รูปภาพ / CSS / JS ทั้งหมด (${assetList.length} ไฟล์)...`);
  let brokenAssets = 0;
  await runPool(assetList, ASSET_CONCURRENCY, async (aUrl) => {
    let r = await fetchWithRetry(aUrl, { method: 'HEAD', ua: UA_MOBILE }, 2);
    if (r.status === 405 || r.status === 403 || r.status === 0) {
      r = await fetchWithRetry(aUrl, { method: 'GET', ua: UA_MOBILE }, 1);
    }
    if (r.error || r.status === 0 || r.status >= 400) {
      brokenAssets++;
      addIssue('fail', aUrl, 'BROKEN_ASSET', `ไฟล์/รูปเสีย Status ${r.status} ${r.error || ''}`);
    }
  }, 'ตรวจรูป/ไฟล์');

  // ==================== Final Report ====================
  const allCrawled = [...crawledData.values()];
  const avgTtfb = allCrawled.length ? Math.round(allCrawled.reduce((a, b) => a + b.ttfb, 0) / allCrawled.length) : 0;

  const groupBy = (arr) => {
    const map = new Map();
    for (const x of arr) {
      if (!map.has(x.category)) map.set(x.category, []);
      map.get(x.category).push(x);
    }
    return map;
  };

  const failGroups = groupBy(issues.fail);
  const warnGroups = groupBy(issues.warn);

  log(`\n========================================================`);
  log(`🏆 สรุปผลการตรวจครบ 100% ทุกหน้า & ทุกลิงก์ (${BASE_URL})`);
  log(`========================================================`);
  log(`📄 หน้าเว็บที่ตรวจทั้งหมด (Mobile)    : ${allCrawled.length} หน้า`);
  log(`🤖 หน้าเว็บที่ตรวจโหมด Googlebot     : ${primaryList.length} หน้า`);
  log(`🖼️  ไฟล์รูปภาพ / CSS / JS ที่ตรวจ     : ${assetList.length} ไฟล์`);
  log(`⏱️  ความเร็วเฉลี่ย (TTFB)            : ${avgTtfb} ms`);
  log(`❌ ปัญหาร้ายแรง (FAIL)              : ${issues.fail.length} รายการ`);
  log(`⚠️  คำเตือนแนะนำ (WARN)              : ${issues.warn.length} รายการ`);
  log(`🖼️  ไฟล์/รูปภาพเสีย (404)            : ${brokenAssets} ไฟล์`);
  log(`========================================================`);

  if (issues.fail.length === 0 && issues.warn.length === 0) {
    log(`\n✨ สมบูรณ์แบบ 100%! ไม่พบข้อผิดพลาด ไม่พบลิงก์เสีย และไม่พบปัญหา SEO ในทุกหน้าและทุกลิงก์เลยครับ! 🎉`);
  }

  if (failGroups.size > 0) {
    log(`\n--- ❌ รายการ FAIL (${issues.fail.length}) ---`);
    for (const [cat, list] of failGroups.entries()) {
      log(`\n• [${cat}] (${list.length} ครั้ง)`);
      list.slice(0, 10).forEach((x) => log(`  - ${x.url.replace(BASE_URL, '') || '/'} -> ${x.detail}`));
      if (list.length > 10) log(`  - ...และอีก ${list.length - 10} รายการ`);
    }
  }

  if (warnGroups.size > 0) {
    log(`\n--- ⚠️ รายการ WARN (${issues.warn.length}) ---`);
    for (const [cat, list] of warnGroups.entries()) {
      log(`\n• [${cat}] (${list.length} ครั้ง)`);
      list.slice(0, 10).forEach((x) => log(`  - ${x.url.replace(BASE_URL, '') || '/'} -> ${x.detail}`));
      if (list.length > 10) log(`  - ...และอีก ${list.length - 10} รายการ`);
    }
  }

  const outPath = path.join(process.cwd(), 'audit-full-report.txt');
  fs.writeFileSync(outPath, reportLines.join('\n'), 'utf8');
  log(`\n💾 บันทึกรายงานฉบับเต็มไว้ที่: ${outPath}`);
})();
