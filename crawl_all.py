import re, ssl, time, urllib.request, urllib.parse
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from concurrent.futures import ThreadPoolExecutor

SITE_URL = "https://firstmodelhub.com"
ctx = ssl.create_default_context()

class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = set()
        self.images = set()
        self.title = ""
        self.in_title = False
        self.h1_count = 0
        self.meta_desc = False
        self.canonical = False
        self.json_ld = 0

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == "a" and "href" in d:
            self.links.add(d["href"])
        elif tag == "img" and "src" in d:
            src = d["src"]
            if src.startswith("http"):
                self.images.add(src)
        elif tag == "title":
            self.in_title = True
        elif tag == "h1":
            self.h1_count += 1
        elif tag == "meta" and d.get("name", "").lower() == "description" and d.get("content", "").strip():
            self.meta_desc = True
        elif tag == "link" and "canonical" in d.get("rel", "") and d.get("href", "").strip():
            self.canonical = True
        elif tag == "script" and d.get("type") == "application/ld+json":
            self.json_ld += 1

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.title += data.strip()

def fetch(url, head_only=False):
    try:
        req = urllib.request.Request(url, method="HEAD" if head_only else "GET", headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, context=ctx, timeout=12) as res:
            body = "" if head_only else res.read().decode("utf-8", errors="ignore")
            return url, res.getcode(), body
    except Exception as e:
        return url, str(e), ""

def get_sitemap_urls(sitemap_url):
    urls = set()
    _, st, xml_text = fetch(sitemap_url)
    if st != 200 or not xml_text:
        return urls
    try:
        root = ET.fromstring(xml_text)
        ns = {'sm': 'http://sitemaps.org'}
        for loc in root.findall('.//sm:sitemap/sm:loc', ns):
            if loc.text:
                urls.update(get_sitemap_urls(loc.text.strip()))
        for loc in root.findall('.//sm:url/sm:loc', ns):
            if loc.text:
                urls.add(loc.text.strip())
    except Exception:
        pass
    return urls

print("==================================================")
print("🚀 กำลังรวบรวมรายชื่อหน้าเว็บทั้งหมด (จังหวัด / โซน / โปรไฟล์)...")
print("==================================================")

all_urls = get_sitemap_urls(f"{SITE_URL}/sitemap.xml")

# กวาดลิงก์จากหน้าแรกเผื่อมีหน้าใหม่ที่ยังไม่เข้า sitemap
_, _, home_html = fetch(SITE_URL)
if home_html:
    hp = PageParser()
    hp.feed(home_html)
    for l in hp.links:
        full = urllib.parse.urljoin(SITE_URL, l).split("#")[0].rstrip("/")
        if full.startswith(SITE_URL):
            all_urls.add(full)

all_urls.add(SITE_URL)
all_urls = sorted({u.rstrip("/") if u != SITE_URL else SITE_URL for u in all_urls})

print(f"📌 พบหน้าเว็บทั้งหมด {len(all_urls)} หน้า กำลังตรวจสอบทีละหน้า...\n")

page_results = []
all_images = set()

def audit_page(url):
    u, st, html = fetch(url)
    if st != 200:
        return {"url": u, "status": st, "issues": [f"เปิดหน้าไม่ได้ ({st})"], "imgs": set()}
    p = PageParser()
    p.feed(html)
    issues = []
    if not p.title:
        issues.append("ไม่มี Title")
    if p.h1_count != 1:
        issues.append(f"H1 ผิดปกติ ({p.h1_count} อัน)")
    if not p.meta_desc:
        issues.append("ไม่มี Meta Description")
    if not p.canonical:
        issues.append("ไม่มี Canonical")
    return {"url": u, "status": 200, "title": p.title, "issues": issues, "imgs": p.images, "links": p.links}

# รอบที่ 1: สแกนทุกหน้า
visited = set(all_urls)
queue = list(all_urls)

while queue:
    batch = queue[:30]
    queue = queue[30:]
    with ThreadPoolExecutor(max_workers=10) as ex:
        for res in ex.map(audit_page, batch):
            page_results.append(res)
            all_images.update(res["imgs"])
            for l in res.get("links", []):
                full = urllib.parse.urljoin(SITE_URL, l).split("#")[0].rstrip("/")
                if full.startswith(SITE_URL) and full not in visited and not any(full.endswith(ext) for ext in [".jpg", ".png", ".css", ".js", ".xml", ".json"]):
                    visited.add(full)
                    queue.append(full)

# แยกหมวดหมู่หน้าเว็บ
provinces, zones, profiles, others = [], [], [], []
for r in page_results:
    path = urllib.parse.urlparse(r["url"]).path.strip("/")
    parts = [x for x in path.split("/") if x]
    if not parts:
        others.append(r)
    elif parts[0] in ["location", "province", "area"]:
        if len(parts) == 2:
            provinces.append(r)
        else:
            zones.append(r)
    elif parts[0] in ["zone", "district"]:
        zones.append(r)
    elif parts[0] in ["profile", "model", "girl", "girls", "p"]:
        profiles.append(r)
    else:
        others.append(r)

def print_group(name, items):
    ok = [x for x in items if x["status"] == 200 and not x["issues"]]
    warn = [x for x in items if x["status"] == 200 and x["issues"]]
    err = [x for x in items if x["status"] != 200]
    print(f"📂 {name}: ทั้งหมด {len(items)} หน้า | ✅ สมบูรณ์ {len(ok)} | ⚠️ มีจุดสังเกต {len(warn)} | ❌ เสีย {len(err)}")
    for x in err + warn:
        print(f"   - {x['url']} -> {', '.join(x['issues'])}")

print_group("หน้าจังหวัด", provinces)
print_group("หน้าโซนย่อย", zones)
print_group("หน้าโปรไฟล์น้องๆ", profiles)
print_group("หน้าอื่นๆ (หน้าแรก/บทความ/FAQ)", others)

# รอบที่ 2: ตรวจรูปภาพทั้งหมดแบบไม่ซ้ำ URL
print(f"\n🖼️ กำลังตรวจสอบรูปภาพที่ไม่ซ้ำกันทั้งหมด {len(all_images)} รูป...")
broken_imgs = []
with ThreadPoolExecutor(max_workers=12) as ex:
    for u, st, _ in ex.map(lambda img: fetch(img, head_only=True), all_images):
        if st != 200:
            broken_imgs.append((u, st))

if not broken_imgs:
    print(f"✅ รูปภาพทั้งหมด {len(all_images)} รูป โหลดได้ปกติ 100% (ไม่มีรูปเสียเลย)")
else:
    print(f"❌ พบรูปภาพโหลดไม่ขึ้น {len(broken_imgs)} รูป:")
    for u, st in broken_imgs[:20]:
        print(f"   - {u} ({st})")

print("\n==================================================")
print("🏁 ตรวจสอบครบทุกหน้าเสร็จสมบูรณ์!")
print("==================================================")
