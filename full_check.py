import os, re, urllib.request, urllib.parse, ssl
from html.parser import HTMLParser
from concurrent.futures import ThreadPoolExecutor

SITE_URL = "https://firstmodelhub.com"
LOCAL_DIR = os.path.expanduser("~/my-web")
ctx = ssl.create_default_context()

class PageAuditParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = set()
        self.images = []
        self.scripts = []
        self.styles = []
        self.onclicks = []
        self.title = ""
        self.in_title = False
        self.h1_count = 0
        self.meta_desc = False
        self.canonical = False
        self.json_ld = 0

    def handle_starttag(self, tag, attrs):
        attr_dict = dict(attrs)
        if tag == "a" and "href" in attr_dict:
            self.links.add(attr_dict["href"])
        elif tag == "img":
            self.images.append((attr_dict.get("src", ""), attr_dict.get("alt", "")))
        elif tag == "script":
            if "src" in attr_dict:
                self.scripts.append(attr_dict["src"])
            if attr_dict.get("type") == "application/ld+json":
                self.json_ld += 1
        elif tag == "link":
            rel = attr_dict.get("rel", "")
            if "stylesheet" in rel and "href" in attr_dict:
                self.styles.append(attr_dict["href"])
            if "canonical" in rel:
                self.canonical = True
        elif tag == "title":
            self.in_title = True
        elif tag == "h1":
            self.h1_count += 1
        elif tag == "meta" and attr_dict.get("name", "").lower() == "description":
            self.meta_desc = True

        for k, v in attrs:
            if k.startswith("on") and v:
                fn = re.findall(r'([a-zA-Z0-9_]+)\s*\(', v)
                self.onclicks.extend(fn)

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.title += data.strip()

def check_url(url):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, context=ctx, timeout=10) as res:
            return url, res.getcode(), dict(res.headers)
    except Exception as e:
        return url, str(e), {}

print("==========================================")
print("🔍 เริ่มตรวจสอบเว็บไซต์แบบละเอียด...")
print("==========================================\n")

# 1. ตรวจหน้าแรกและการเชื่อมต่อ
url, status, headers = check_url(SITE_URL)
print(f"1. [การเชื่อมต่อหน้าแรก] {SITE_URL} -> สถานะ: {status}")
h_lower = {k.lower(): v for k, v in headers.items()}
for key in ["cache-control", "strict-transport-security", "x-frame-options", "content-security-policy"]:
    print(f"   - {key}: {'✅ มี' if key in h_lower else '❌ ขาด'}")

req = urllib.request.Request(SITE_URL, headers={"User-Agent": "Mozilla/5.0"})
html = urllib.request.urlopen(req, context=ctx, timeout=15).read().decode("utf-8", errors="ignore")
parser = PageAuditParser()
parser.feed(html)

# 2. ตรวจการแสดงผล & SEO
print("\n2. [การแสดงผลและ SEO บนหน้าแรก]")
print(f"   - Title: {'✅ ' + parser.title[:45] + '...' if parser.title else '❌ ไม่มี'}")
print(f"   - Meta Description: {'✅ มี' if parser.meta_desc else '❌ ไม่มี'}")
print(f"   - H1 Tag: {'✅ ปกติ (1 อัน)' if parser.h1_count == 1 else f'⚠️ พบ {parser.h1_count} อัน'}")
print(f"   - Canonical URL: {'✅ มี' if parser.canonical else '❌ ไม่มี'}")
print(f"   - Structured Data (Schema): {'✅ พบ ' + str(parser.json_ld) + ' ชุด' if parser.json_ld else '⚠️ ไม่พบ'}")
missing_alt = [src for src, alt in parser.images if not alt.strip() and not src.startswith("data:")]
print(f"   - รูปภาพทั้งหมด: {len(parser.images)} รูป (ไม่มี Alt: {len(missing_alt)} รูป)")

# 3. ตรวจลิงก์ภายในและไฟล์ทรัพยากร
print("\n3. [ตรวจสอบลิงก์และรูปภาพตัวอย่าง]")
internal_urls = set()
for link in parser.links:
    if link.startswith("/"):
        internal_urls.add(urllib.parse.urljoin(SITE_URL, link))
    elif link.startswith(SITE_URL):
        internal_urls.add(link)

sample_imgs = [src for src, _ in parser.images if src.startswith("http")][:15]
targets = list(internal_urls) + sample_imgs + [urllib.parse.urljoin(SITE_URL, s) for s in parser.scripts + parser.styles if not s.startswith("http")]

broken = []
with ThreadPoolExecutor(max_workers=10) as ex:
    for u, st, _ in ex.map(check_url, targets):
        if st != 200:
            broken.append((u, st))

print(f"   - ตรวจลิงก์หน้าเว็บ + ไฟล์ระบบ + รูปภาพ รวม {len(targets)} รายการ")
if not broken:
    print("   - ✅ ไม่พบลิงก์เสียหรือรูปโหลดไม่ขึ้นเลย (200 OK ทั้งหมด)")
else:
    for u, st in broken:
        print(f"   - ❌ เสีย: {u} ({st})")

# 4. ตรวจการใช้งานปุ่มกดและโค้ดในเครื่อง
print("\n4. [ตรวจสอบการใช้งานฟังก์ชันและจุดหน่วงใน main.js]")
main_js_path = os.path.join(LOCAL_DIR, "main.js")
if os.path.exists(main_js_path):
    js_code = open(main_js_path, encoding="utf-8", errors="ignore").read()
    defined_fns = set(re.findall(r'function\s+([a-zA-Z0-9_]+)|window\.([a-zA-Z0-9_]+)\s*=', js_code))
    flat_defined = {name for pair in defined_fns for name in pair if name}
    
    missing_fns = set(parser.onclicks) - flat_defined - {"alert", "confirm", "history", "window", "document"}
    if not missing_fns:
        print("   - ✅ ปุ่มกดในหน้าเว็บเชื่อมกับฟังก์ชันใน main.js ครบทุกปุ่ม")
    else:
        print(f"   - ⚠️ พบปุ่มที่เรียกฟังก์ชันไม่เจอใน main.js: {', '.join(missing_fns)}")

    reflow_hits = re.findall(r'\.(offsetWidth|offsetHeight|getBoundingClientRect|scrollY|innerWidth)', js_code)
    print(f"   - จุดอ่านค่าขนาดจอที่อาจทำให้เกิด Reflow: พบ {len(reflow_hits)} จุดใน main.js")
else:
    print("   - ⚠️ ไม่พบไฟล์ ~/my-web/main.js")

print("\n==========================================")
print("✅ ตรวจสอบเสร็จสมบูรณ์")
print("==========================================")
