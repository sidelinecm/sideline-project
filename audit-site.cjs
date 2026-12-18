const fs = require("fs");
const path = require("path");
const http = require("http");
const https = require("https");
const zlib = require("zlib");
const { execFileSync } = require("child_process");

const BASE_URL = (process.argv.find((a) => a.startsWith("--base="))?.split("=")[1] || "https://firstmodelhub.com").replace(/\/+$/, "");
const SKIP_IMAGES = process.argv.includes("--skip-images");

const MOBILE_UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
const GOOGLEBOT_UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

const ALLOWED_REVIEW_PARENTS = new Set([
  "Product", "LocalBusiness", "Organization", "Book", "Course",
  "CreativeWorkSeason", "CreativeWorkSeries", "Episode", "Event",
  "Game", "HowTo", "MediaObject", "Movie", "MusicPlaylist",
  "MusicRecording", "Recipe", "SoftwareApplication", "Restaurant",
  "Hotel", "Store", "HealthAndBeautyBusiness", "DaySpa", "BeautySalon"
]);

const report = {
  baseUrl: BASE_URL,
  startedAt: new Date().toISOString(),
  localIssues: [],
  dataIssues: [],
  redirectChecks: [],
  pages: [],
  brokenAssets: [],
  summary: { pass: 0, warn: 0, fail: 0 }
};

function addIssue(list, severity, scope, message) {
  list.push({ severity, scope, message });
}

function fetchRaw(targetUrl, { method = "GET", headers = {}, followRedirects = true, timeoutMs = 15000, maxRedirects = 6 } = {}) {
  return new Promise((resolve) => {
    const start = Date.now();
    const chain = [];

    function doReq(currentUrl, hopsLeft) {
      let u;
      try {
        u = new URL(currentUrl);
      } catch (e) {
        return resolve({ ok: false, status: 0, url: currentUrl, error: `Invalid URL: ${currentUrl}`, chain, ttfbMs: Date.now() - start, headers: {}, body: "" });
      }
      const lib = u.protocol === "https:" ? https : http;
      const req = lib.request(
        u,
        {
          method,
          headers: {
            "Accept": "text/html,application/xhtml+xml,application/json,*/*;q=0.8",
            "Accept-Encoding": "gzip, deflate, br",
            ...headers
          },
          timeout: timeoutMs
        },
        (res) => {
          const ttfbMs = Date.now() - start;
          const status = res.statusCode || 0;
          const loc = res.headers.location;

          if (followRedirects && status >= 300 && status < 400 && loc && hopsLeft > 0) {
            res.resume();
            const nextUrl = new URL(loc, currentUrl).toString();
            chain.push({ from: currentUrl, status, to: nextUrl });
            if (chain.some((c) => c.from === nextUrl)) {
              return resolve({ ok: false, status, url: currentUrl, error: "Redirect loop detected", chain, ttfbMs, headers: res.headers, body: "" });
            }
            return doReq(nextUrl, hopsLeft - 1);
          }

          if (method === "HEAD") {
            res.resume();
            return resolve({ ok: status >= 200 && status < 400, status, url: currentUrl, chain, ttfbMs, headers: res.headers, body: "" });
          }

          const chunks = [];
          res.on("data", (c) => chunks.push(c));
          res.on("end", () => {
            let buf = Buffer.concat(chunks);
            const enc = String(res.headers["content-encoding"] || "").toLowerCase();
            try {
              if (enc.includes("gzip")) buf = zlib.gunzipSync(buf);
              else if (enc.includes("br")) buf = zlib.brotliDecompressSync(buf);
              else if (enc.includes("deflate")) buf = zlib.inflateSync(buf);
            } catch (_) {}
            resolve({
              ok: status >= 200 && status < 400,
              status,
              url: currentUrl,
              chain,
              ttfbMs,
              headers: res.headers,
              body: buf.toString("utf8")
            });
          });
        }
      );

      req.on("timeout", () => {
        req.destroy();
        resolve({ ok: false, status: 0, url: currentUrl, error: "Timeout", chain, ttfbMs: Date.now() - start, headers: {}, body: "" });
      });
      req.on("error", (err) => {
        resolve({ ok: false, status: 0, url: currentUrl, error: err.message, chain, ttfbMs: Date.now() - start, headers: {}, body: "" });
      });
      req.end();
    }

    doReq(targetUrl, maxRedirects);
  });
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const cur = idx++;
      results[cur] = await fn(items[cur], cur);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, items.length)) }, worker));
  return results;
}

function listFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".git", ".netlify"].includes(entry.name)) continue;
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) listFiles(p, out);
    else out.push(p);
  }
  return out;
}

function stripTags(s) {
  return String(s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function getVisibleText(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
}

function checkLocalFiles() {
  console.log("1️⃣  กำลังตรวจสอบไฟล์ในเครื่อง (JS Syntax & Local HTML)...");
  const files = listFiles(".");

  for (const f of files) {
    if (!f.endsWith(".js") || f.includes("audit-site") || f.endsWith(".bak")) continue;
    const txt = fs.readFileSync(f, "utf8");
    const isESM = /^\s*(import|export)\s/m.test(txt);
    if (!isESM) {
      try {
        execFileSync("node", ["--check", f], { stdio: "pipe" });
      } catch (e) {
        addIssue(report.localIssues, "FAIL", f, `JS Syntax Error: ${e.stderr?.toString().trim() || e.message}`);
      }
    }
  }

  const staticRoutes = new Set(["/", "/profiles", "/locations", "/about", "/faq", "/blog", "/privacy-policy", "/index-en"]);
  for (const f of files) {
    if (!f.endsWith(".html")) continue;
    const html = fs.readFileSync(f, "utf8");

    const ids = new Map();
    let m;
    const idRe = /(?:^|[\s<])id=["']([^"']+)["']/gi;
    while ((m = idRe.exec(html)) !== null) {
      ids.set(m[1], (ids.get(m[1]) || 0) + 1);
    }
    const dupIds = [...ids.entries()].filter(([, c]) => c > 1).map(([k]) => k);
    if (dupIds.length > 0) {
      addIssue(report.localIssues, "WARN", f, `พบ ID ซ้ำกันใน HTML: ${dupIds.join(", ")}`);
    }

    if (!/<meta[^>]+name=["']viewport["']/i.test(html)) {
      addIssue(report.localIssues, "FAIL", f, "ขาด <meta name=\"viewport\"> สำหรับมือถือ");
    }

    const assetRe = /\b(?:src|href)=["'](\/[^"'?#]+\.(?:css|js|png|jpg|jpeg|webp|svg|ico|woff2?|webmanifest))["']/gi;
    while ((m = assetRe.exec(html)) !== null) {
      const relPath = m[1].replace(/^\/+/, "");
      if (!fs.existsSync(relPath)) {
        addIssue(report.localIssues, "WARN", f, `อ้างอิงไฟล์ Local ที่ไม่พบในโฟลเดอร์: /${relPath}`);
      }
    }
  }
}

function validateSchemaGraph(html, scopeLabel) {
  const issues = [];
  const scripts = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    scripts.push(m[1].trim());
  }
  if (scripts.length === 0) {
    issues.push({ severity: "WARN", message: `(${scopeLabel}) ไม่พบ JSON-LD Schema` });
    return { count: 0, issues };
  }

  function inspectNode(node, parentType = null) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach((n) => inspectNode(n, parentType));
      return;
    }

    const rawType = node["@type"];
    const types = Array.isArray(rawType) ? rawType : (rawType ? [rawType] : []);

    if (node["@graph"]) inspectNode(node["@graph"], null);

    if (node.aggregateRating) {
      const parentOk = types.some((t) => ALLOWED_REVIEW_PARENTS.has(t));
      if (!parentOk) {
        issues.push({
          severity: "FAIL",
          message: `(${scopeLabel}) [Google Rich Results] "aggregateRating" ถูกวางใน @type="${types.join(",")}" ซึ่ง Google ไม่รองรับ`
        });
      }
      const ar = node.aggregateRating;
      if (ar.itemReviewed) {
        issues.push({
          severity: "WARN",
          message: `(${scopeLabel}) [Google Rich Results] "aggregateRating" ที่ฝังอยู่ไม่ควรมีฟิลด์ "itemReviewed"`
        });
      }
      if (!ar.ratingValue || (!ar.reviewCount && !ar.ratingCount)) {
        issues.push({ severity: "FAIL", message: `(${scopeLabel}) aggregateRating ขาด ratingValue หรือ reviewCount` });
      }
    }

    if (node.review) {
      const parentOk = types.some((t) => ALLOWED_REVIEW_PARENTS.has(t));
      if (!parentOk) {
        issues.push({
          severity: "FAIL",
          message: `(${scopeLabel}) [Google Rich Results] "review" ถูกวางใน @type="${types.join(",")}" ซึ่ง Google ไม่รองรับ`
        });
      }
      const revs = Array.isArray(node.review) ? node.review : [node.review];
      revs.forEach((rv, idx) => {
        if (rv && rv.itemReviewed) {
          issues.push({ severity: "WARN", message: `(${scopeLabel}) review[${idx}] ที่ฝังอยู่ไม่ควรมี "itemReviewed"` });
        }
        if (rv && (!rv.author || !rv.reviewRating?.ratingValue)) {
          issues.push({ severity: "FAIL", message: `(${scopeLabel}) review[${idx}] ขาด author หรือ reviewRating.ratingValue` });
        }
      });
    }

    if (types.includes("Product")) {
      if (!node.name) issues.push({ severity: "FAIL", message: `(${scopeLabel}) Product ขาด name` });
      if (!node.image) issues.push({ severity: "WARN", message: `(${scopeLabel}) Product ขาด image` });
      if (!node.offers && !node.aggregateRating && !node.review) {
        issues.push({ severity: "FAIL", message: `(${scopeLabel}) Product ต้องมี offers, review หรือ aggregateRating อย่างน้อย 1 อย่าง` });
      }
    }

    if (types.includes("FAQPage")) {
      const qList = Array.isArray(node.mainEntity) ? node.mainEntity : [];
      if (qList.length === 0) {
        issues.push({ severity: "WARN", message: `(${scopeLabel}) FAQPage ไม่มีคำถามใน mainEntity` });
      }
      const seenQ = new Set();
      qList.forEach((q, idx) => {
        if (!q?.name || !q?.acceptedAnswer?.text) {
          issues.push({ severity: "FAIL", message: `(${scopeLabel}) FAQPage ข้อที่ ${idx + 1} ขาดคำถามหรือคำตอบ` });
        } else if (seenQ.has(q.name)) {
          issues.push({ severity: "WARN", message: `(${scopeLabel}) FAQPage มีคำถามซ้ำกัน: ${q.name.slice(0, 40)}` });
        }
        if (q?.name) seenQ.add(q.name);
      });
    }

    if (types.includes("BreadcrumbList")) {
      const items = Array.isArray(node.itemListElement) ? node.itemListElement : [];
      items.forEach((it, idx) => {
        if (it?.position !== idx + 1) {
          issues.push({ severity: "WARN", message: `(${scopeLabel}) BreadcrumbList position ไม่เรียงลำดับที่ ${idx + 1}` });
        }
        if (!it?.name || !it?.item) {
          issues.push({ severity: "FAIL", message: `(${scopeLabel}) BreadcrumbList ลำดับ ${idx + 1} ขาด name หรือ item` });
        }
      });
    }

    for (const [k, v] of Object.entries(node)) {
      if (k === "@graph" || k === "aggregateRating" || k === "review") continue;
      if (v && typeof v === "object") inspectNode(v, types[0] || parentType);
    }
  }

  for (let i = 0; i < scripts.length; i++) {
    try {
      const parsed = JSON.parse(scripts[i]);
      inspectNode(parsed);
    } catch (e) {
      issues.push({ severity: "FAIL", message: `(${scopeLabel}) JSON-LD ก้อนที่ ${i + 1} Parse ไม่ได้: ${e.message}` });
    }
  }
  return { count: scripts.length, issues };
}

function analyzePageHtml(url, res, uaLabel, apiStats, seenTitles, seenDescs) {
  const html = res.body || "";
  const issues = [];
  const uPath = new URL(url).pathname + new URL(url).search;

  if (res.status !== 200) {
    issues.push({ severity: "FAIL", message: `[${uaLabel}] HTTP Status ${res.status} (${res.error || ""})` });
    return { url, uaLabel, status: res.status, ttfbMs: res.ttfbMs, issues, internalLinks: [], assetUrls: [] };
  }

  if (res.chain.length > 0) {
    issues.push({
      severity: "WARN",
      message: `[${uaLabel}] มี Redirect (${res.chain.map((c) => `${c.status}->${c.to}`).join(" , ")}) ไม่ควรใส่ URL ที่ redirect ใน Sitemap`
    });
  }

  if (res.ttfbMs > 3000) {
    issues.push({ severity: "WARN", message: `[${uaLabel}] โหลดช้า TTFB ${res.ttfbMs} ms` });
  }

  // 1. SEO Meta & Headings
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) : "";
  if (!title) {
    issues.push({ severity: "FAIL", message: `[${uaLabel}] ไม่มี <title>` });
  } else {
    if (title.length < 15 || title.length > 95) {
      issues.push({ severity: "WARN", message: `[${uaLabel}] ความยาว Title (${title.length} ตัวอักษร) ควรอยู่ช่วง 15–95: "${title.slice(0, 60)}"` });
    }
    if (uaLabel === "Mobile") {
      if (seenTitles.has(title)) {
        issues.push({ severity: "WARN", message: `Title ซ้ำกับหน้า ${seenTitles.get(title)}` });
      } else {
        seenTitles.set(title, uPath);
      }
    }
  }

  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["']/i)
    || html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["']/i);
  const desc = descMatch ? stripTags(descMatch[1]) : "";
  if (!desc) {
    issues.push({ severity: "FAIL", message: `[${uaLabel}] ไม่มี <meta name="description">` });
  } else {
    if (desc.length < 40 || desc.length > 200) {
      issues.push({ severity: "WARN", message: `[${uaLabel}] Meta Description ยาว ${desc.length} ตัวอักษร` });
    }
    if (uaLabel === "Mobile") {
      if (seenDescs.has(desc)) {
        issues.push({ severity: "WARN", message: `Meta Description ซ้ำกับหน้า ${seenDescs.get(desc)}` });
      } else {
        seenDescs.set(desc, uPath);
      }
    }
  }

  const h1Matches = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  if (h1Matches.length === 0) {
    issues.push({ severity: "FAIL", message: `[${uaLabel}] ไม่พบแท็ก <h1>` });
  } else if (h1Matches.length > 1) {
    issues.push({ severity: "WARN", message: `[${uaLabel}] พบ <h1> มากกว่า 1 จุด (${h1Matches.length} จุด)` });
  }

  const canonMatch = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i)
    || html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i);
  const canonical = canonMatch ? canonMatch[1].trim() : "";
  if (!canonical) {
    issues.push({ severity: "FAIL", message: `[${uaLabel}] ไม่มี <link rel="canonical">` });
  } else if (canonical !== res.url && !uPath.startsWith("/profiles?page=")) {
    const cleanCanon = canonical.replace(/\/+$/, "");
    const cleanRes = res.url.replace(/\/+$/, "");
    if (cleanCanon !== cleanRes) {
      issues.push({ severity: "WARN", message: `[${uaLabel}] Canonical (${canonical}) ไม่ตรงกับ URL ปัจจุบัน (${res.url})` });
    }
  }

  const robotsMeta = html.match(/<meta[^>]+name=["']robots["'][^>]+content=["']([^"']+)["']/i)?.[1] || "";
  const xRobots = String(res.headers["x-robots-tag"] || "");
  if (/noindex/i.test(robotsMeta) || /noindex/i.test(xRobots)) {
    issues.push({ severity: "WARN", message: `[${uaLabel}] หน้านี้อยู่ในสถานะ noindex (${robotsMeta || xRobots})` });
  }

  if (!/<meta[^>]+property=["']og:image["']/i.test(html) || !/<meta[^>]+property=["']og:title["']/i.test(html)) {
    issues.push({ severity: "WARN", message: `[${uaLabel}] ขาด Open Graph (og:title หรือ og:image)` });
  }

  // 2. JSON-LD Schema
  const schemaCheck = validateSchemaGraph(html, uaLabel);
  issues.push(...schemaCheck.issues);

  // 3. UI/UX, Accessibility & Content Quality
  if (!/<meta[^>]+name=["']viewport["']/i.test(html)) {
    issues.push({ severity: "FAIL", message: `[${uaLabel}] ขาด meta viewport` });
  }

  const visibleText = getVisibleText(html);
  const badTokens = [
    { re: /\{\{[^}]+\}\}/, label: "มี Template ตัวแปรค้าง {{...}}" },
    { re: /\bundefined\b/, label: "มีคำว่า undefined หลุดบนหน้าเว็บ" },
    { re: /\bNaN\b/, label: "มีค่า NaN หลุดบนหน้าเว็บ" },
    { re: /\[object Object\]/, label: "มี [object Object] หลุดบนหน้าเว็บ" },
    { re: /\uFFFD/, label: "พบตัวอักษรภาษาไทยแตก ()" },
    { re: /\u0E4D[\u0E48-\u0E4B]?\u0E32/, label: "พบสระอำเพี้ยน (นิคหิต+สระอา)" }
  ];
  for (const bt of badTokens) {
    if (bt.re.test(visibleText)) {
      issues.push({ severity: "FAIL", message: `[${uaLabel}] ${bt.label}` });
    }
  }

  if (/<strong[^>]+id=["']live-profile-count["'][^>]*>\s*--\s*<\/strong>/i.test(html)) {
    issues.push({ severity: "FAIL", message: `[${uaLabel}] ตัวเลขโปรไฟล์ค้างเป็น "--"` });
  }

  // Check duplicate IDs
  const idCounts = new Map();
  let im;
  const idRe = /(?:^|[\s<])id=["']([^"']+)["']/gi;
  while ((im = idRe.exec(html)) !== null) {
    idCounts.set(im[1], (idCounts.get(im[1]) || 0) + 1);
  }
  const dupIds = [...idCounts.entries()].filter(([, c]) => c > 1).map(([k]) => k);
  if (dupIds.length > 0) {
    issues.push({ severity: "WARN", message: `[${uaLabel}] พบ ID ซ้ำกันใน DOM: ${dupIds.slice(0, 5).join(", ")}` });
  }

  // Check <img> tags
  let imgsMissingAlt = 0;
  let imgsMissingDim = 0;
  let fallbackImgs = 0;
  const imgRe = /<img\b([^>]+)>/gi;
  const assetUrls = new Set();
  while ((im = imgRe.exec(html)) !== null) {
    const attrs = im[1];
    if (!/\balt=/i.test(attrs)) imgsMissingAlt++;
    if (!/\bwidth=/i.test(attrs) || !/\bheight=/i.test(attrs)) imgsMissingDim++;
    const srcM = attrs.match(/\bsrc=["']([^"']+)["']/i);
    if (srcM && srcM[1]) {
      const s = srcM[1].trim();
      if (s.includes("firstmodelhub.webp") && !uPath.startsWith("/about")) fallbackImgs++;
      if (!s.startsWith("data:")) {
        try { assetUrls.add(new URL(s, res.url).toString()); } catch (_) {}
      }
    }
  }
  if (imgsMissingAlt > 0) {
    issues.push({ severity: "WARN", message: `[${uaLabel}] มีรูปภาพไม่มี alt จำนวน ${imgsMissingAlt} รูป` });
  }
  if (imgsMissingDim > 0) {
    issues.push({ severity: "WARN", message: `[${uaLabel}] มีรูปภาพไม่มี width/height จำนวน ${imgsMissingDim} รูป (อาจเกิดหน้ากระตุก CLS)` });
  }
  if (fallbackImgs > 3) {
    issues.push({ severity: "WARN", message: `[${uaLabel}] ใช้รูปสำรอง firstmodelhub.webp มากถึง ${fallbackImgs} รูป` });
  }

  // Check empty links/buttons (A11y)
  let emptyClickables = 0;
  const htmlNoScripts = html.replace(/<script[\s\S]*?<\/script>/gi, " ");
  const linkRe = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  const internalLinks = new Set();
  while ((im = linkRe.exec(htmlNoScripts)) !== null) {
    const attrs = im[1];
    const inner = stripTags(im[2]);
    const hasAria = /\baria-label=["'][^"']+["']/i.test(attrs) || /\btitle=["'][^"']+["']/i.test(attrs);
    if (!inner && !hasAria && !/<img[^>]+alt=["'][^"']+["']/i.test(im[2])) {
      emptyClickables++;
    }
    const hrefM = attrs.match(/\bhref=["']([^"']+)["']/i);
    if (hrefM && hrefM[1]) {
      const h = hrefM[1].trim();
      if (!h || h.startsWith("#") || h.startsWith("javascript:") || h.startsWith("mailto:") || h.startsWith("tel:")) continue;
      try {
        const abs = new URL(h, res.url);
        if (abs.origin === BASE_URL) internalLinks.add(abs.origin + abs.pathname + abs.search);
      } catch (_) {}
    }
  }
  if (emptyClickables > 0) {
    issues.push({ severity: "WARN", message: `[${uaLabel}] พบแท็ก <a> ไม่มีข้อความและไม่มี aria-label (${emptyClickables} จุด)` });
  }

  // Extract CSS & JS links to check 404
  const resRe = /<(?:script|link)\b[^>]+(?:src|href)=["']([^"']+)["'][^>]*>/gi;
  while ((im = resRe.exec(html)) !== null) {
    const u = im[1].trim();
    if (!u || u.startsWith("data:") || /\brel=["'](?:preconnect|dns-prefetch|canonical|alternate)/i.test(im[0])) continue;
    try {
      const abs = new URL(u, res.url);
      if (abs.origin === BASE_URL || /\.(css|js|png|webp|jpg|svg|woff2?)(\?|$)/i.test(abs.pathname)) {
        assetUrls.add(abs.toString());
      }
    } catch (_) {}
  }

  // 4. Data & Count Accuracy checks against API
  if (apiStats && uaLabel === "Mobile") {
    const liveCountM = html.match(/<strong[^>]+id=["']live-profile-count["'][^>]*>\s*(\d+)\s*<\/strong>/i);
    const liveProvM = html.match(/<strong[^>]+id=["']live-province-count["'][^>]*>\s*(\d+)\s*<\/strong>/i);

    if (uPath === "/") {
      if (liveCountM) {
        const shown = parseInt(liveCountM[1], 10);
        if (shown !== apiStats.total) {
          issues.push({ severity: "FAIL", message: `ยอดรวมหน้าแรกแสดง ${shown} คน แต่ API มีข้อมูลจริง ${apiStats.total} คน` });
        }
      }
      if (liveProvM) {
        const shownProv = parseInt(liveProvM[1], 10);
        if (shownProv !== apiStats.provCounts.size) {
          issues.push({ severity: "FAIL", message: `จำนวนจังหวัดหน้าแรกแสดง ${shownProv} จังหวัด แต่ข้อมูลจริงมี ${apiStats.provCounts.size} จังหวัด` });
        }
      }
      // Check each province pill count
      const pillRe = /href=["']\/location\/([a-z0-9-]+)["'][^>]*class=["'][^"']*filter-pill-tab[^"']*["'][^>]*>[\s\S]*?\((\d+)\)/gi;
      let pm;
      while ((pm = pillRe.exec(html)) !== null) {
        const pKey = pm[1].toLowerCase();
        const pShown = parseInt(pm[2], 10);
        const pActual = apiStats.provCounts.get(pKey) || 0;
        if (pShown !== pActual) {
          issues.push({ severity: "FAIL", message: `ปุ่มจังหวัด ${pKey} แสดง (${pShown}) แต่ API มี ${pActual} คน` });
        }
      }
    } else if (/^\/location\/([a-z0-9-]+)$/i.test(uPath)) {
      const pKey = uPath.split("/")[2].toLowerCase();
      const pActual = apiStats.provCounts.get(pKey) || 0;
      if (liveCountM) {
        const shown = parseInt(liveCountM[1], 10);
        if (shown !== pActual) {
          issues.push({ severity: "FAIL", message: `หน้าจังหวัด ${pKey} แสดง ${shown} คน แต่ API มี ${pActual} คน` });
        }
      }
    }
  }

  return {
    url,
    uaLabel,
    status: res.status,
    ttfbMs: res.ttfbMs,
    title,
    canonical,
    schemaCount: schemaCheck.count,
    issues,
    internalLinks: [...internalLinks],
    assetUrls: [...assetUrls]
  };
}

async function main() {
  console.log(`\n🚀 เริ่มตรวจสอบเว็บ ${BASE_URL} แบบละเอียดทุกมิติ...\n`);
  checkLocalFiles();

  // 2. Fetch API ground truth
  console.log("2️⃣  กำลังดึงข้อมูลจริงจาก /api/profiles-search?limit=5000...");
  const apiRes = await fetchRaw(`${BASE_URL}/api/profiles-search?limit=5000`, { headers: { "User-Agent": MOBILE_UA } });
  let apiStats = null;
  if (apiRes.ok) {
    try {
      const payload = JSON.parse(apiRes.body);
      const list = Array.isArray(payload.profiles) ? payload.profiles : [];
      const provCounts = new Map();
      const slugSet = new Set();
      let missingImg = 0;
      let missingRate = 0;

      for (const p of list) {
        const k = String(p.provinceKey || "").toLowerCase();
        if (k) provCounts.set(k, (provCounts.get(k) || 0) + 1);
        if (slugSet.has(p.slug)) addIssue(report.dataIssues, "WARN", "API", `พบ slug ซ้ำ: ${p.slug}`);
        slugSet.add(p.slug);
        if (!p.imagePath || p.imagePath.includes("firstmodelhub.webp")) missingImg++;
        if (!p.rate || p.rate <= 0) missingRate++;
      }

      apiStats = { total: payload.total || list.length, list, provCounts };
      console.log(`   📊 ข้อมูลจริงจาก API: ทั้งหมด ${apiStats.total} โปรไฟล์ | ${provCounts.size} จังหวัด`);
      for (const [k, c] of [...provCounts.entries()].sort((a, b) => b[1] - a[1])) {
        console.log(`      - ${k}: ${c} คน`);
      }
      if (missingImg > 0) addIssue(report.dataIssues, "WARN", "API", `มีโปรไฟล์ไม่มีรูปจริง (ใช้รูปสำรอง) ${missingImg} คน`);
      if (missingRate > 0) addIssue(report.dataIssues, "WARN", "API", `มีโปรไฟล์ไม่มีเรทราคา ${missingRate} คน`);
      if (list.length < apiStats.total) {
        addIssue(report.dataIssues, "FAIL", "API", `API คืนมา ${list.length} คน แต่มียอด total=${apiStats.total} (ข้อมูลขาด!)`);
      }
    } catch (e) {
      addIssue(report.dataIssues, "FAIL", "API", `JSON Parse ไม่ได้: ${e.message}`);
    }
  } else {
    addIssue(report.dataIssues, "FAIL", "API", `/api/profiles-search ตอบกลับ ${apiRes.status}`);
  }

  // 3. Collect all URLs from Sitemap + Core pages
  console.log("\n3️⃣  กำลังดึง URL ทั้งหมดจาก sitemap.xml และไฟล์ระบบ...");
  const urlSet = new Set([
    `${BASE_URL}/`,
    `${BASE_URL}/index-en`,
    `${BASE_URL}/profiles`,
    `${BASE_URL}/locations`,
    `${BASE_URL}/about`,
    `${BASE_URL}/faq`,
    `${BASE_URL}/blog`,
    `${BASE_URL}/privacy-policy`
  ]);

  async function parseSitemap(sUrl, depth = 0) {
    if (depth > 2) return;
    const sRes = await fetchRaw(sUrl, { headers: { "User-Agent": GOOGLEBOT_UA } });
    if (!sRes.ok) {
      addIssue(report.redirectChecks, "FAIL", sUrl, `Sitemap สถานะ ${sRes.status}`);
      return;
    }
    const locs = [...sRes.body.matchAll(/<loc>([^<]+)<\/loc>/gi)].map((m) => m[1].trim());
    if (/<sitemapindex/i.test(sRes.body)) {
      for (const sub of locs) await parseSitemap(sub, depth + 1);
    } else {
      for (const l of locs) urlSet.add(l);
    }
  }
  await parseSitemap(`${BASE_URL}/sitemap.xml`);

  for (const extra of ["/robots.txt", "/llms.txt", "/ai-catalog.json", "/manifest.webmanifest"]) {
    const r = await fetchRaw(`${BASE_URL}${extra}`, { method: "HEAD" });
    report.redirectChecks.push({
      severity: r.ok ? "PASS" : "WARN",
      url: `${BASE_URL}${extra}`,
      message: `HTTP ${r.status}`
    });
  }

  // 4. Test edge-case redirects & 404 handling
  const edgeTests = [
    { path: "/index.html", expectStatus: 301, desc: "Redirect /index.html -> /" },
    { path: "/profiles?page=1", expectStatus: 301, desc: "Redirect /profiles?page=1 -> /profiles" },
    { path: "/nonexistent-404-audit-check", expectStatus: 404, desc: "หน้าไม่มีอยู่ต้องได้ 404" },
    { path: "/location/chiangmai/nonexistent-zone-xyz", expectStatus: 404, desc: "โซนไม่มีอยู่ต้องได้ 404" }
  ];
  if (apiStats?.list?.[0]?.id) {
    edgeTests.push({ path: `/go/line?id=${apiStats.list[0].id}`, expectStatus: 302, desc: "ลิงก์จอง LINE Redirect 302" });
  }
  for (const et of edgeTests) {
    const r = await fetchRaw(`${BASE_URL}${et.path}`, { followRedirects: false, headers: { "User-Agent": MOBILE_UA } });
    const ok = r.status === et.expectStatus || (et.expectStatus === 302 && (r.status === 302 || r.status === 301));
    report.redirectChecks.push({
      severity: ok ? "PASS" : "FAIL",
      url: `${BASE_URL}${et.path}`,
      message: `${et.desc} -> ได้ ${r.status}${r.headers.location ? ` (${r.headers.location})` : ""}`
    });
  }

  // 5. Crawl all collected URLs (Mobile UA) + discover extra internal links
  const allToCrawl = [...urlSet];
  console.log(`\n4️⃣  กำลังตรวจหน้าเว็บทั้งหมด ${allToCrawl.length} URL (SEO, UI/UX, เนื้อหา, ตัวเลข, Schema)...`);
  const seenTitles = new Map();
  const seenDescs = new Map();
  const discoveredLinks = new Set();
  const allAssetUrls = new Set();

  const pageResults = await runPool(allToCrawl, 8, async (u) => {
    const res = await fetchRaw(u, { headers: { "User-Agent": MOBILE_UA } });
    const parsed = analyzePageHtml(u, res, "Mobile", apiStats, seenTitles, seenDescs);
    parsed.internalLinks.forEach((l) => { if (!urlSet.has(l)) discoveredLinks.add(l); });
    parsed.assetUrls.forEach((a) => allAssetUrls.add(a));
    return parsed;
  });
  report.pages.push(...pageResults);

  // Crawl newly discovered internal links not in sitemap
  const extraLinks = [...discoveredLinks].filter((l) => !l.startsWith(`${BASE_URL}/go/`));
  if (extraLinks.length > 0) {
    console.log(`   🔍 พบลิงก์ภายในเพิ่มเติมที่ไม่อยู่ใน Sitemap ${extraLinks.length} ลิงก์ กำลังตรวจสถานะ...`);
    const extraResults = await runPool(extraLinks, 8, async (u) => {
      const res = await fetchRaw(u, { headers: { "User-Agent": MOBILE_UA } });
      const parsed = analyzePageHtml(u, res, "Mobile-Link", apiStats, seenTitles, seenDescs);
      parsed.assetUrls.forEach((a) => allAssetUrls.add(a));
      return parsed;
    });
    report.pages.push(...extraResults);
  }

  // 6. Also check Googlebot rendering on key pages + sample/all /sideline/ pages
  const botTargets = allToCrawl.filter((u) => {
    const p = new URL(u).pathname;
    return p === "/" || p.startsWith("/location/") || p.startsWith("/sideline/");
  });
  console.log(`\n5️⃣  กำลังตรวจโหมด Googlebot (${botTargets.length} URL) เพื่อตรวจ render-bot.js & Rich Results Schema...`);
  const botResults = await runPool(botTargets, 8, async (u) => {
    const res = await fetchRaw(u, { headers: { "User-Agent": GOOGLEBOT_UA } });
    return analyzePageHtml(u, res, "Googlebot", apiStats, seenTitles, seenDescs);
  });
  report.pages.push(...botResults);

  // 7. Check all CSS/JS/Image asset URLs (HEAD)
  const assetList = [...allAssetUrls].filter((a) => !SKIP_IMAGES || !/\.(webp|jpg|jpeg|png|gif|avif)(\?|$)/i.test(a));
  console.log(`\n6️⃣  กำลังตรวจลิงก์ไฟล์ CSS/JS และรูปภาพทั้งหมด (${assetList.length} URL) ว่าไม่มี 404...`);
  await runPool(assetList, 5, async (aUrl) => {
    const r = await fetchRaw(aUrl, { method: "HEAD", headers: { "User-Agent": MOBILE_UA } });
    if (!r.ok) {
      report.brokenAssets.push({ url: aUrl, status: r.status, error: r.error || "" });
    }
  });

  // 8. Summarize & Write Report
  const lines = [];
  lines.push(`=== FIRSTMODELHUB FULL SITE AUDIT (${new Date().toLocaleString("th-TH")}) ===`);
  lines.push(`Base URL: ${BASE_URL}`);
  lines.push(`API Total Profiles: ${apiStats?.total ?? "N/A"} | Provinces: ${apiStats?.provCounts.size ?? "N/A"}\n`);

  let fails = 0;
  let warns = 0;

  const printSection = (title, items) => {
    lines.push(`\n--- ${title} ---`);
    if (items.length === 0) {
      lines.push("✅ ไม่พบปัญหา");
      return;
    }
    for (const it of items) {
      if (it.severity === "FAIL") fails++;
      else if (it.severity === "WARN") warns++;
      const icon = it.severity === "FAIL" ? "❌" : it.severity === "WARN" ? "⚠️" : "✅";
      lines.push(`${icon} [${it.scope || it.url}] ${it.message}`);
    }
  };

  printSection("1. ไฟล์ในเครื่อง (Local Code & HTML)", report.localIssues);
  printSection("2. ข้อมูลจริงจาก API / Supabase", report.dataIssues);
  printSection("3. Redirects & System Endpoints", report.redirectChecks);

  lines.push("\n--- 4. ผลการตรวจหน้าเว็บทุก URL (SEO / Schema / UI / UX / ตัวเลข) ---");
  let pageCleanCount = 0;
  for (const p of report.pages) {
    if (p.issues.length === 0) {
      pageCleanCount++;
      continue;
    }
    lines.push(`\n🌐 ${p.url} [${p.uaLabel}] (${p.status}, ${p.ttfbMs}ms, Schema:${p.schemaCount || 0})`);
    for (const iss of p.issues) {
      if (iss.severity === "FAIL") fails++;
      else warns++;
      lines.push(`   ${iss.severity === "FAIL" ? "❌" : "⚠️"} ${iss.message}`);
    }
  }
  lines.push(`\n✅ หน้าที่ผ่านฉลุย 100% (0 issues): ${pageCleanCount} / ${report.pages.length} การตรวจ`);

  lines.push("\n--- 5. ลิงก์ไฟล์ CSS/JS และรูปภาพที่เสีย (Broken Assets) ---");
  if (report.brokenAssets.length === 0) {
    lines.push(`✅ ไฟล์และรูปภาพทั้งหมด ${assetList.length} รายการ โหลดได้ปกติ 100%`);
  } else {
    for (const ba of report.brokenAssets) {
      fails++;
      lines.push(`❌ [${ba.status}] ${ba.url} ${ba.error}`);
    }
  }

  report.summary = { totalChecks: report.pages.length, cleanPages: pageCleanCount, fails, warns, brokenAssets: report.brokenAssets.length };

  fs.writeFileSync("audit-report.txt", lines.join("\n"), "utf8");
  fs.writeFileSync("audit-report.json", JSON.stringify(report, null, 2), "utf8");

  console.log("\n==========================================");
  console.log(`📊 สรุปผลตรวจทั้งหมด (${report.pages.length} การตรวจ + ${assetList.length} ไฟล์/รูป)`);
  console.log(`   ✅ ผ่านสมบูรณ์: ${pageCleanCount} หน้า`);
  console.log(`   ❌ ปัญหาร้ายแรง (FAIL): ${fails} รายการ`);
  console.log(`   ⚠️  คำเตือนแนะนำ (WARN): ${warns} รายการ`);
  console.log(`   🖼️  รูป/ไฟล์เสีย (404): ${report.brokenAssets.length} รายการ`);
  console.log("==========================================");
  console.log("📄 ดูรายงานฉบับเต็ม: cat audit-report.txt");
  console.log("🔍 ดูเฉพาะจุด ❌ FAIL: grep '❌' audit-report.txt\n");
}

main().catch((err) => {
  console.error("Fatal audit error:", err);
  process.exit(1);
});
