const fs = require("fs");

const r = JSON.parse(fs.readFileSync("audit-report.json", "utf8"));

function normalizeMsg(msg) {
  return msg
    .replace(/^\[(Mobile|Mobile-Link|Googlebot)\]\s*/, "")
    .replace(/Title ซ้ำกับหน้า .+/, "Title ซ้ำกับหน้าอื่น")
    .replace(/Meta Description ซ้ำกับหน้า .+/, "Meta Description ซ้ำกับหน้าอื่น")
    .replace(/โหลดช้า TTFB \d+ ms/, "โหลดช้า TTFB > 3000 ms")
    .replace(/มีรูปภาพไม่มี width\/height จำนวน \d+ รูป.*/, "รูปภาพขาด width/height (เสี่ยงหน้ากระตุก CLS)")
    .replace(/มีรูปภาพไม่มี alt จำนวน \d+ รูป/, "รูปภาพขาด alt")
    .replace(/ใช้รูปสำรอง firstmodelhub\.webp มากถึง \d+ รูป/, "หน้านี้ใช้รูปสำรองหลายรูป")
    .replace(/พบแท็ก <a> ไม่มีข้อความและไม่มี aria-label \(\d+ จุด\)/, "มีแท็ก <a> ไม่มีข้อความ/aria-label")
    .replace(/ความยาว Title \(\d+ ตัวอักษร\).*/, "Title สั้น/ยาวเกิน 15-95 ตัวอักษร")
    .replace(/Meta Description ยาว \d+ ตัวอักษร/, "Meta Description สั้น/ยาวเกิน 40-200 ตัวอักษร")
    .replace(/พบ <h1> มากกว่า 1 จุด \(\d+ จุด\)/, "พบ <h1> มากกว่า 1 จุด")
    .replace(/Canonical \(.+?\) ไม่ตรงกับ URL ปัจจุบัน \(.+?\)/, "Canonical ไม่ตรงกับ URL ปัจจุบัน")
    .replace(/พบ ID ซ้ำกันใน DOM: .+/, "พบ ID ซ้ำกันใน HTML");
}

console.log(`\n📊 สรุปผลตรวจ ${r.baseUrl} (${r.summary.totalChecks} การตรวจ)`);
console.log(`✅ ผ่าน 100%: ${r.summary.cleanPages} หน้า | ❌ ร้ายแรง: ${r.summary.fails} | ⚠️ แนะนำ: ${r.summary.warns}\n`);

// 1. Local / API / Redirects
const topIssues = [
  ...r.localIssues.map((x) => ({ ...x, where: x.scope })),
  ...r.dataIssues.map((x) => ({ ...x, where: x.scope })),
  ...r.redirectChecks.filter((x) => x.severity !== "PASS").map((x) => ({ ...x, where: x.url }))
];
if (topIssues.length > 0) {
  console.log("=== 1. ระบบ / ไฟล์ในเครื่อง / API / Redirect ===");
  for (const it of topIssues) {
    console.log(`${it.severity === "FAIL" ? "❌" : "⚠️"} [${it.where}] ${it.message}`);
  }
  console.log("");
}

// 2. Group Page Issues
const failGroups = new Map();
const warnGroups = new Map();

for (const p of r.pages) {
  const shortUrl = p.url.replace(r.baseUrl, "") || "/";
  for (const iss of p.issues) {
    const key = normalizeMsg(iss.message);
    const target = iss.severity === "FAIL" ? failGroups : warnGroups;
    if (!target.has(key)) target.set(key, { count: 0, samples: [], detail: iss.message });
    const g = target.get(key);
    g.count++;
    if (g.samples.length < 3) g.samples.push(`${shortUrl} [${p.uaLabel}]`);
  }
}

console.log("=== 2. ปัญหาร้ายแรงที่ต้องแก้ (❌ FAIL) ===");
if (failGroups.size === 0) {
  console.log("✅ ไม่มีปัญหา FAIL บนหน้าเว็บ");
} else {
  for (const [k, g] of [...failGroups.entries()].sort((a, b) => b[1].count - a[1].count)) {
    console.log(`❌ (${g.count} ครั้ง) ${k}`);
    console.log(`   ตัวอย่าง: ${g.samples.join(" , ")}`);
  }
}

console.log("\n=== 3. สรุปคำเตือนจัดกลุ่ม (⚠️ WARN) ===");
const sortedWarns = [...warnGroups.entries()].sort((a, b) => b[1].count - a[1].count);
for (const [k, g] of sortedWarns.slice(0, 12)) {
  console.log(`⚠️ (${g.count} ครั้ง) ${k}`);
  console.log(`   ตัวอย่าง: ${g.samples.join(" , ")}`);
}
if (sortedWarns.length > 12) console.log(`...และอีก ${sortedWarns.length - 12} กลุ่มย่อย`);

console.log("\n=== 4. ไฟล์/รูปภาพที่เสีย (Broken Assets) ===");
const real404 = r.brokenAssets.filter((a) => a.status >= 400);
const netTimeout = r.brokenAssets.filter((a) => a.status === 0);
if (real404.length === 0) {
  console.log("✅ ไม่พบไฟล์/รูป 404 จริง");
} else {
  for (const ba of real404) {
    const usedOn = r.pages
      .filter((p) => Array.isArray(p.assetUrls) && p.assetUrls.includes(ba.url))
      .map((p) => p.url.replace(r.baseUrl, "") || "/");
    console.log(`❌ [${ba.status}] ${ba.url}`);
    console.log(`   พบอยู่ที่หน้า: ${[...new Set(usedOn)].slice(0, 4).join(" , ") || "ไม่ระบุ"}`);
  }
}
if (netTimeout.length > 0) {
  console.log(`ℹ️  อีก ${netTimeout.length} ลิงก์ขึ้น [0] เพราะเน็ตมือถือตัดสายตอนยิงเช็กพร้อมกันหลายเส้น (ไม่ใช่ 404 จริง)`);
}
console.log("");
