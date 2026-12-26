#!/usr/bin/env python3
"""Açık veriden doğrulanmış yazılı ve resimli sorular ekler; resimleri üretir. Var olan sorulara ve kimliklerine dokunmaz.
Kullanım: python3 tools/ek-sorular.py <veri.json> <paket klasörü> [--resimsiz]
Kaynaklar: Türkiye verileri turkey-neighbourhoods + memleketim-tr-cities + turkey-map-react (MIT, ilçe sayıları iki kaynakta aynı);
ülkeler world-countries; koordinatlar GeoNames; haritalar Natural Earth; bayraklar flag-icons (MIT); nesneler Microsoft Fluent Emoji (MIT).
"""
import json, sys, re, hashlib, random, math, pathlib
import numpy as np, cv2, cairosvg
root = pathlib.Path(__file__).resolve().parent.parent; V = json.load(open(sys.argv[1])); PK = pathlib.Path(sys.argv[2]); DRAW = "--resimsiz" not in sys.argv
OUT = root / "public/kozmetik/resim"; OUT.mkdir(parents=True, exist_ok=True)
F = root / "src/questions.json"; bank = [x for x in json.loads(F.read_text("utf-8")) if x.get("ek") != 1]
key = lambda q: re.sub(r"\W", "", q.lower()); seen = {key(x["q"]) for x in bank}; R = random.Random(2026); n0 = len(bank)
def add(c, q, a, s, img=None, ad=None, tag=""):
    k = key(q) + tag
    if k in seen: return None
    seen.add(k); x = {"i": hashlib.sha1(k.encode()).hexdigest()[:8], "c": c, "q": q, "a": a, "s": s, "ek": 1}
    if img: x["img"] = 1
    if ad: x["ad"] = ad
    bank.append(x); return x["i"]
fix = lambda s: ({"i": "İ", "ş": "Ş", "ç": "Ç", "ü": "Ü", "ö": "Ö"}.get(s[0], s[0].upper()) + s[1:])
U = {u["k"]: {**u, "ad": fix(u["ad"])} for u in V["ulke"]}; U["WS"]["ad"] = "Samoa"; IL = V["iller"]

# ---------- yazılı sorular ----------
for p in IL:
    add("Türkiye", f"{p['ad']} ilinde kaç ilçe vardır?", p["ilce"], "ilce")
    if p["ad"] != "İstanbul": add("Türkiye", f"{p['ad']} ilinin telefon alan kodu kaçtır?", p["tel"], "alankodu")
    add("Türkiye", f"{p['ad']} ili yaklaşık kaç kilometrekaredir?", p["alan"], "ilalan")
    add("Türkiye", f"{p['ad']} ili kaç ille komşudur?", p["komsu"], "ilkomsu")
BIG = "Ankara Antalya Adana Bursa Diyarbakır Edirne Erzurum Eskişehir Gaziantep Hatay Kars Kayseri Konya Malatya Mersin Muğla Samsun Sivas Şanlıurfa Trabzon Van Çanakkale Denizli Rize Aydın Sinop Mardin Isparta Balıkesir Hakkari Artvin Nevşehir".split()
use = {}; pairs = list(V["yol"].items()); R.shuffle(pairs); m = 0
for k, d in pairs:
    a, b = k.split("|")
    if a in BIG and b in BIG and use.get(a, 0) < 6 and use.get(b, 0) < 6 and m < 90: use[a] = use.get(a, 0) + 1; use[b] = use.get(b, 0) + 1; m += 1; add("Mesafeler", f"{a} ile {b} arası karayoluyla yaklaşık kaç kilometredir?", d, "yol")
def hav(a, b):
    x, y, u, w = map(math.radians, (a[1], a[0], b[1], b[0])); h = math.sin((u - x) / 2) ** 2 + math.cos(x) * math.cos(u) * math.sin((w - y) / 2) ** 2; return 6371 * 2 * math.asin(math.sqrt(h))
C = V["sehir"]; names = list(C); use = {}; m = 0; cand = [(a, b) for i, a in enumerate(names) for b in names[i + 1:]]; R.shuffle(cand); cand.sort(key=lambda p: not ({"İstanbul", "Ankara"} & set(p)))
for a, b in cand:
    d = hav(C[a], C[b]); lim = lambda x: 30 if x in ("İstanbul", "Ankara") else 4
    if d > 350 and use.get(a, 0) < lim(a) and use.get(b, 0) < lim(b) and m < 130: use[a] = use.get(a, 0) + 1; use[b] = use.get(b, 0) + 1; m += 1; add("Mesafeler", f"{a} ile {b} arasındaki kuş uçuşu mesafe yaklaşık kaç kilometredir?", int(round(d, -1)), "kus")
BELIRSIZ = {"FR", "CA", "DK", "CN", "MA", "IL", "RS", "KZ", "IN", "EG", "JO", "ES", "GB", "CY", "PS", "NL", "VA", "SM"}      # sınır sayısı sayım yöntemine göre değişenler
for u in U.values():
    if u["alan"] >= 300: add("Ülkeler", f"{u['ad']} yaklaşık kaç kilometrekaredir?", int(u["alan"]), "alan")
    if u["komsu"] and u["k"] not in BELIRSIZ: add("Ülkeler", f"{u['ad']} kaç ülkeyle kara sınırı paylaşır?", u["komsu"], "komsu")
    if u["tel"] and u["tel"] < 1000 and u["k"] not in ("KZ", "RU", "US", "CA", "VA"): add("Ülkeler", f"{u['ad']} için uluslararası telefon kodu kaçtır?", u["tel"], "telefon")
EL = dict(Hydrogen="hidrojenin", Helium="helyumun", Lithium="lityumun", Boron="borun", Nitrogen="azotun", Fluorine="florun", Neon="neonun", Magnesium="magnezyumun", Aluminium="alüminyumun", Silicon="silisyumun", Phosphorus="fosforun", Sulfur="kükürdün", Chlorine="klorun", Argon="argonun", Potassium="potasyumun", Calcium="kalsiyumun", Titanium="titanyumun", Chromium="kromun", Manganese="manganın", Cobalt="kobaltın", Nickel="nikelin", Copper="bakırın", Zinc="çinkonun", Iodine="iyodun", Tin="kalayın", Platinum="platinin", Mercury="cıvanın", Lead="kurşunun", Uranium="uranyumun", Plutonium="plütonyumun", Radium="radyumun", Tungsten="tungstenin")
for e in json.load(open(PK / "periodic-table-data-complete-1.1.0/package/pTable.json")):
    n = e["name"].replace("Aluminum", "Aluminium").replace("Sulphur", "Sulfur")
    if n in EL: add("Bilim", f"Periyodik tabloda {EL.pop(n)} atom numarası kaçtır?", e["atomic_number"], "atom")
print("bulunamayan element", EL); yazili = len(bank) - n0

# ---------- resimler ----------
W, H = 720, 480
def save(i, im): cv2.imwrite(str(OUT / f"{i}.webp"), im, [cv2.IMWRITE_WEBP_QUALITY, 82])
def png(svg, w, h):
    im = cv2.imdecode(np.frombuffer(cairosvg.svg2png(bytestring=svg.encode(), output_width=w, output_height=h), np.uint8), cv2.IMREAD_UNCHANGED)
    return im if im.ndim == 3 and im.shape[2] == 4 else cv2.cvtColor(im, cv2.COLOR_BGR2BGRA)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
def over(bg, im, x, y):
    h, w = im.shape[:2]; x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x0 >= x1 or y0 >= y1: return
    s = im[y0 - y:y1 - y, x0 - x:x1 - x]; a = s[..., 3:4].astype(np.float32) / 255; bg[y0:y1, x0:x1] = (bg[y0:y1, x0:x1] * (1 - a) + s[..., :3] * a).astype(np.uint8)
def bgr(h): return np.array([int(h[i:i + 2], 16) for i in (5, 3, 1)], np.float32)
def zemin(a, b):
    d = np.clip(np.hypot((xx - W / 2) / W, (yy - H * .42) / H) * 1.5, 0, 1)[..., None]; return (bgr(a) * (1 - d) + bgr(b) * d).astype(np.uint8)

def bayrak(i, k):
    f = png((PK / f"flag-icons-7.10.0/package/flags/4x3/{k.lower()}.svg").read_text(), 1120, 840).astype(np.float32); fw, fh = 560, 400; f = cv2.resize(f, (fw, fh), interpolation=cv2.INTER_AREA)
    gx, gy = np.meshgrid(np.arange(fw, dtype=np.float32), np.arange(fh + 40, dtype=np.float32)); amp = 11 * (gx / fw) ** .7; w = np.sin(gx / fw * 9.2)
    f = cv2.copyMakeBorder(f, 0, 0, 0, 0, cv2.BORDER_REPLICATE); f = cv2.remap(f, gx, gy - 20 - amp * w, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    f[..., :3] *= (1 + .17 * np.cos(gx / fw * 9.2) * (gx / fw) ** .5)[..., None]; f = np.clip(f, 0, 255).astype(np.uint8)
    im = zemin("#33509c", "#0c1436"); x, y = (W - fw) // 2, (H - fh - 40) // 2; sh = np.zeros_like(f); sh[..., 3] = (f[..., 3] * .45).astype(np.uint8); over(im, cv2.GaussianBlur(cv2.copyMakeBorder(sh, 30, 30, 30, 30, cv2.BORDER_CONSTANT), (0, 0), 12), x - 22, y - 12); over(im, f, x, y); save(i, im)

def harita(i, n3):
    g = V["harita"][n3]; pol = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
    pol = sorted(pol, key=lambda p: -abs(cv2.contourArea(np.array(p[0], np.float32)))); big = abs(cv2.contourArea(np.array(pol[0][0], np.float32))); c0 = np.array(pol[0][0]).mean(0); r = np.ptp(np.array(pol[0][0]), 0).max()
    pol = [p for p in pol if abs(cv2.contourArea(np.array(p[0], np.float32))) > big * .002 and np.hypot(*(np.array(p[0]).mean(0) - c0)) < r * 1.6]
    k = math.cos(math.radians(c0[1])); pts = [[np.array(q) * [k, -1] for q in p] for p in pol]; al = np.vstack([p[0] for p in pts]); lo, hi = al.min(0), al.max(0); s = min(620 / (hi[0] - lo[0]), 390 / (hi[1] - lo[1])); off = np.array([W, H]) / 2 - (lo + hi) / 2 * s
    d = " ".join("M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in q * s + off) + "Z" for p in pts for q in p)
    im = zemin("#2b6fb5", "#0b2350")
    for v in range(0, W, 60): cv2.line(im, (v, 0), (v, H), (150, 100, 60), 1)
    for v in range(0, H, 60): cv2.line(im, (0, v), (W, v), (150, 100, 60), 1)
    over(im, png(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9df0a0"/><stop offset="1" stop-color="#2f9e6b"/></linearGradient></defs><path d="{d}" transform="translate(7 10)" fill="#04102c" opacity=".5" fill-rule="evenodd"/><path d="{d}" fill="url(#a)" stroke="#f4fff0" stroke-width="2.5" stroke-linejoin="round" fill-rule="evenodd"/></svg>', W, H), 0, 0); save(i, im)

def ilharita(i, plaka):
    b = "".join(f'<path d="{p["path"]}" fill="{"#ffca4b" if p["plaka"] == plaka else "#4a68b8"}" stroke="#dfe8ff" stroke-width="{2 if p["plaka"] == plaka else .8}"/>' for p in sorted(IL, key=lambda p: p["plaka"] == plaka))
    im = zemin("#24407f", "#0a1230"); over(im, png(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB}">{b}</svg>', W, H), 0, 0); save(i, im)
_t = png('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-500 -500 2500 2500">' + "".join(f'<path d="{p["path"]}"/>' for p in IL) + "</svg>", 1250, 1250)[..., 3]; _y, _x = np.where(_t > 0); _w = (np.ptp(_x) + 1) * 2; _h = _w * H / W
VB = f"{_x.min() * 2 - 500 - _w * .04} {(_y.min() + _y.max()) - 500 - _h * .54} {_w * 1.08} {_h * 1.08}"

def sahne(i, code, n, seed, pal):
    r = np.random.default_rng(seed); e = cv2.imread(str(PK / f"lobehub-fluent-emoji-3d-1.1.0/package/assets/{code}.webp"), cv2.IMREAD_UNCHANGED); ys, xs = np.where(e[..., 3] > 20); e = e[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    size = min(120, math.sqrt(W * H / n) * 1.02); g = .80; pts = []
    while len(pts) < n:
        pts = []; dmin = size * g; t = 0
        while len(pts) < n and t < 60000:
            t += 1; p = (r.uniform(size * .55, W - size * .55), r.uniform(size * .55, H - size * .55))
            if all((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 >= dmin * dmin for q in pts): pts.append(p)
        if len(pts) < n: g -= .03; size *= .985
    assert len(pts) == n; im = zemin(*pal)
    for x, y in sorted(pts, key=lambda p: p[1]):
        s = size * r.uniform(.92, 1.04); k = s / max(e.shape[:2]); o = cv2.resize(e, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); h, w = o.shape[:2]; M = cv2.getRotationMatrix2D((w / 2, h / 2), r.uniform(-22, 22), 1); pad = int(s * .25); M[:, 2] += pad
        o = cv2.warpAffine(o, M, (w + 2 * pad, h + 2 * pad), flags=cv2.INTER_LINEAR); sh = np.zeros_like(o); sh[..., 3] = cv2.GaussianBlur(o[..., 3], (0, 0), max(1, s * .05)) // 2
        a, b = int(x - o.shape[1] / 2), int(y - o.shape[0] / 2); over(im, sh, a + int(s * .05), b + int(s * .09)); over(im, o, a, b)
    save(i, im); return g

BAY = "TR DE FR IT ES GB PT NL BE CH AT PL CZ GR BG RO HU UA RU SE NO FI DK IS IE AZ GE AM IR IQ SY SA AE QA KW JO LB EG MA TN DZ ZA NG KE ET GH IN PK BD CN JP KR MN KZ UZ TH VN ID MY PH AU NZ US CA MX BR AR CL PE CO CU".split()
T = [("Bayrağı görülen ülke yaklaşık kaç kilometrekaredir?", "alan"), ("Bayrağı görülen ülkenin uluslararası telefon kodu kaçtır?", "tel"), ("Bayrağı görülen ülke kaç ülkeyle kara sınırı paylaşır?", "komsu")]
for j, k in enumerate(BAY):
    u = U[k]; o = [t for t in (T[j % 3], T[(j + 1) % 3], T[0]) if u[t[1]] and not (t[1] == "komsu" and k in BELIRSIZ) and not (t[1] == "tel" and k in ("US", "CA", "RU", "KZ")) and not (t[1] == "alan" and k == "FR")][:1]
    for q, f in o:
        i = add("Bayraklar", q, int(u[f]), "bayrak", True, u["ad"], k)
        if i and DRAW: bayrak(i, k)
YILDIZ = dict(US=50, CN=5, AU=6, NZ=4, BR=27, VE=8, HN=5, PA=2, UZ=12, TJ=7, PG=5, WS=5, BI=3, CV=10, KM=4, SG=5, SI=3, TV=9, SB=5, FM=4, DM=10)
for k, n in YILDIZ.items():
    i = add("Bayraklar", "Bu bayrakta kaç yıldız vardır?", n, "yildiz", True, U[k]["ad"], k)
    if i and DRAW: bayrak(i, k)
HAR = "TR IT ES GB PT GR DE PL SE NO FI IS IE RO BG EG LY TN SA IQ IR TH VN JP KR MN MX BR AR CL PE CO CU AU NZ MG ZA NG KE ET PH KH NP LK CA US NA TD ML".split()
for j, k in enumerate(HAR):
    u = U[k]; f, q = ("alan", "Haritada şekli görülen ülke yaklaşık kaç kilometrekaredir?") if j % 2 == 0 or not u["komsu"] or k in BELIRSIZ else ("komsu", "Haritada şekli görülen ülke kaç ülkeyle kara sınırı paylaşır?")
    i = add("Haritalar", q, int(u[f]), "harita", True, u["ad"], k)
    if i and DRAW: harita(i, u["n3"])
for p in IL:
    i = add("Haritalar", "Haritada sarı ile gösterilen ilin plaka kodu kaçtır?", p["plaka"], "ilharita", True, p["ad"], str(p["plaka"]))
    if i and DRAW: ilharita(i, p["plaka"])
N = "1f353 çilek;1f34e elma;1f34a mandalina;1f34b limon;1f352 kiraz;1f349 karpuz dilimi;1f34c muz;1f346 patlıcan;1f955 havuç;1f336-fe0f acı biber;1f33d mısır;1f344 mantar;1f950 kruvasan;1f369 donut;1f36a kurabiye;1f9c1 kek;1f36c şeker;1f36d lolipop;1f354 hamburger;1f355 pizza dilimi;1f95a yumurta;1f9c0 peynir;1f388 balon;1f381 hediye paketi;26bd futbol topu;1f3c0 basketbol topu;1f3be tenis topu;1f3b2 zar;1f9f8 oyuncak ayı;1f511 anahtar;1f4a1 ampul;1f50b pil;270f-fe0f kurşun kalem;1f4d5 kitap;23f0 çalar saat;1f514 zil;1f48e elmas;1f451 taç;1f3c6 kupa;1f680 roket;1f697 araba;1f68c otobüs;2708-fe0f uçak;26f5 yelkenli;1f41f balık;1f420 tropik balık;1f427 penguen;1f424 civciv;1f41e uğur böceği;1f98b kelebek;1f41d arı;1f422 kaplumbağa;1f430 tavşan;1f431 kedi;1f436 köpek;1f43c panda;1f433 balina;1f980 yengeç;1f419 ahtapot;1f989 baykuş;1f338 çiçek;1f33b ayçiçeği;1f340 yonca;1f341 yaprak;2b50 yıldız;1f335 kaktüs;2744-fe0f kar tanesi;26c4 kardan adam;1f384 çam ağacı;1f9e6 çorap"
PAL = [("#6b4bd8", "#1a0f4a"), ("#1f8f8a", "#062b3a"), ("#c0528f", "#3a0f3a"), ("#3b74d6", "#0c1c4a"), ("#c97a35", "#3a1a0c"), ("#4f9a4a", "#0f3018")]
gmin = 1
for j, it in enumerate(N.split(";")):
    code, ad = it.split(" ", 1); n = [R.randint(14, 28), R.randint(29, 55), R.randint(56, 95), R.randint(96, 160)][j % 4]
    i = add("Kaç Tane?", f"Resimde kaç {ad} var?", n, "sayi", True)
    if i and DRAW: gmin = min(gmin, sahne(i, code, n, 1000 + j, PAL[j % 6]))
assert len({x["i"] for x in bank}) == len(bank)
F.write_text("[\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in bank) + "\n]\n", "utf-8")
from collections import Counter
print("eski", n0, "yazılı ek", yazili, "resimli", sum(1 for x in bank if x.get("img")), "toplam", len(bank), "en sık yerleşim", round(gmin, 2)); print(Counter(x["c"] for x in bank))
