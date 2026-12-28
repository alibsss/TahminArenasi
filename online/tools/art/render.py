#!/usr/bin/env python3
"""Avatar ve çerçeve çizimlerini ışıklı, gölgeli HD görsellere dönüştürür.
Her şekil ayrı ayrı kabartılır (yükseklik haritası -> yüzey yönü -> ışık, parlama, yansıma, gölge), sonra
arka plan, ışıma ve kıvılcımlar eklenir. Bütün çizimler bu projeye özeldir; dış kaynak görsel kullanılmaz.
Kullanım: python3 tools/art/render.py [id ...]   Gerekenler: pip install cairosvg opencv-python-headless numpy
"""
import json, subprocess, sys, pathlib, re, colorsys, copy
import xml.etree.ElementTree as ET
import numpy as np, cv2, cairosvg
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parent.parent
OUT = ROOT / "public/kozmetik"; S = 768
NS = "{http://www.w3.org/2000/svg}"; ET.register_namespace("", NS[1:-1])
hexrgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
m = lambda s: s + f'<g transform="matrix(-1 0 0 1 100 0)">{s}</g>'
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)

# ---------- şekilleri tek tek rasterle ----------
def leaves(svg, vb):
    root = ET.fromstring(f'<svg xmlns="{NS[1:-1]}">{svg}</svg>'); out = []
    def walk(e, chain):
        for c in e:
            if c.tag == NS + "g": walk(c, chain + [c])
            else: out.append((c, chain))
    walk(root, [])
    for el, chain in out:
        inner = ET.tostring(el, encoding="unicode")
        for g in reversed(chain):
            at = " ".join(f'{k}="{v}"' for k, v in g.attrib.items() if k != "class"); inner = f"<g {at}>{inner}</g>"
        png = cairosvg.svg2png(bytestring=f'<svg xmlns="{NS[1:-1]}" viewBox="{vb}" width="{S}" height="{S}">{inner}</svg>'.encode(), output_width=S, output_height=S)
        a = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
        if a[..., 3].max() < .05: continue
        al = a[..., 3]; rgb = a[..., 2::-1]
        yield al, rgb, el

def noise(seed, scale, oct=4):
    r = np.random.default_rng(seed); n = np.zeros((S, S), np.float32); amp = 1
    for o in range(oct):
        k = max(2, int(S / scale * 2 ** o)); n += amp * cv2.resize(r.random((k, k), np.float32), (S, S), interpolation=cv2.INTER_CUBIC); amp *= .5
    return (n - n.min()) / (np.ptp(n) + 1e-6)
YY, XX = np.mgrid[0:S, 0:S].astype(np.float32) / S
def bump(kind):
    if kind == "scale":
        k = 26; y = YY * k; row = np.floor(y); x = XX * k * .8 + (row % 2) * .5
        return (1 - np.clip(np.hypot((x % 1) - .5, (y % 1)) * 1.1, 0, 1)) * 5
    if kind == "brush": return cv2.resize(np.random.default_rng(3).random((S, 24), np.float32), (S, S)) * 1.2
    if kind == "crystal":
        r = np.random.default_rng(5); p = r.random((60, 2), np.float32); g = r.random((60, 2)) - .5; d = np.stack([np.hypot(XX - a, YY - b) for a, b in p]); i = d.argmin(0)
        return ((XX - p[i, 0]) * g[i, 0] + (YY - p[i, 1]) * g[i, 1]) * S * .55
    if kind == "fur":
        n = np.random.default_rng(7).random((S, S), np.float32); return cv2.filter2D(blur(n, 1), -1, np.eye(25, dtype=np.float32)[:, ::1] / 25) * 26
    return 0

L1 = np.array([-.5, -.68, .62]); L1 = L1 / np.linalg.norm(L1)
def shade(al, rgb, rim, metal, glow, bmp, flat=0.):
    """Tek şekli kabartıp ışıklandırır."""
    mask = (al > .5).astype(np.uint8); d = cv2.distanceTransform(mask, cv2.DIST_L2, 5); mx = float(d.max()) + 1e-3
    R = min(mx, S * .15); t = np.clip(d / R, 0, 1); h = np.sqrt(1 - (1 - t) ** 2) * R * .62
    r2 = min(mx, S * .014); h += np.sqrt(1 - (1 - np.clip(d / r2, 0, 1)) ** 2) * r2 * .55
    h = blur(h, max(1.2, min(4.5, mx * .07)))
    if isinstance(bmp, np.ndarray) and mx > S * .035: h = h + bmp * np.clip(d / 12, 0, 1)
    h = h.astype(np.float32); gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8; gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8
    k = 1.25; nx, ny, nz = -gx * k, -gy * k, np.ones_like(gx); ln = np.sqrt(nx * nx + ny * ny + 1); nx /= ln; ny /= ln; nz /= ln
    diff = np.clip(nx * L1[0] + ny * L1[1] + nz * L1[2], 0, 1)
    hv = L1 + np.array([0, 0, 1]); hv /= np.linalg.norm(hv); sp = np.clip(nx * hv[0] + ny * hv[1] + nz * hv[2], 0, 1)
    fres = np.clip(1 - nz, 0, 1); right = np.clip(nx * .8 + ny * .25, 0, 1)
    grad = 1.13 - .34 * YY
    if metal:
        v = ny * 1.25 + nx * .35                                   # yapay stüdyo yansıması
        env = .42 + .5 * np.clip(-v * 1.6, 0, 1) + .75 * np.exp(-((v + .22) / .10) ** 2) + .4 * np.exp(-((v - .42) / .09) ** 2) - .26 * np.exp(-((v - .10) / .13) ** 2)
        col = rgb * (env * grad * 1.12 + .16)[..., None] + (.95 * sp ** 60 + .22 * sp ** 12)[..., None] * (rgb * .4 + .6)
    else:
        col = rgb * ((.34 + .82 * diff) * grad)[..., None]
        col += rgb * (rgb * .25) * (.35 * fres)[..., None]             # kenarda ışık geçirgenliği
        col += (.42 * sp ** 46 + .12 * sp ** 9)[..., None]
    col += rim * (right * fres * 1.9 + .06 * right)[..., None]
    if glow: col = rgb * (.62 + .42 * diff + .3 * t)[..., None] + ((.30 * t ** 2 if mx < S * .05 else .10 * t) + .35 * sp ** 30)[..., None]
    return np.clip(col, 0, 1.6), al

def compose(svg, vb, acc, cfg, base=None):
    img = np.zeros((S, S, 3), np.float32) if base is None else base.copy(); A = np.zeros((S, S), np.float32); em = np.zeros((S, S, 3), np.float32)
    rim = hexrgb(cfg.get("rim", acc)); rim = rim * .7 + .3; b = bump(cfg.get("bump"))
    for al, rgb, el in leaves(svg, vb):
        f = (el.get("fill") if el.get("fill") not in (None, "none") else el.get("stroke") or "").lower()
        raw = hexrgb(f[:7]) if re.match(r"^#[0-9a-f]{6}", f) else rgb[al > .5].mean(0) if (al > .5).any() else np.zeros(3)
        hh, ss, vv = colorsys.rgb_to_hsv(*raw)
        gold = .085 < hh < .155 and ss > .45 and vv > .62
        metal = f in cfg.get("metal", ()) or (gold and not cfg.get("nogold")); glow = f in cfg.get("glow", ())
        dark = vv < .28 and ss > .3 and not metal
        full = np.broadcast_to(raw.astype(np.float32) * (1.25 if dark else 1), (S, S, 3))
        c, a = shade(al, full, rim, metal, glow, b if not glow else 0)
        sh = blur(np.roll(np.roll(al, int(S * .012), 0), int(S * .007), 1), S * .012)
        keep = 1 - .62 * sh * (A if base is None else np.maximum(A, .35)); img *= keep[..., None]; em *= (1 - al)[..., None]
        img = img * (1 - a[..., None]) + c * a[..., None]; A = A + a * (1 - A)
        if glow: em += full * a[..., None]
    k = float(np.clip(1.15 - em.max(-1).mean() * 7, .28, 1)); img += (blur(em, S * .012) * .55 + blur(em, S * .035) * .75) * k
    return img, A, em

def background(c, b, seed, kind):
    c, b = hexrgb(c), hexrgb(b); r = np.random.default_rng(seed); d = np.hypot(XX - .5, YY - .40)
    n = noise(seed, 260); n2 = noise(seed + 9, 130)
    g = np.exp(-(d / .33) ** 2); img = b * (.55 + .5 * n)[..., None] + c * (g * .85 + .34 * np.clip(n2 - .45, 0, 1) * (1 - g))[..., None]
    ang = np.arctan2(YY - .40, XX - .5); k = r.integers(9, 15)
    rays = np.clip(np.sin(ang * k + r.random() * 6) * .5 + np.sin(ang * (k * 2 + 1) + 2) * .3, 0, 1) * np.exp(-d * 2.4) * np.clip(d * 5, 0, 1)
    img += (c * .6 + .4) * (rays * .5)[..., None]
    for _ in range(70 if kind == "star" else 34):
        x, y, s = r.random(), r.random(), r.random() ** 3 * 2.6 + .7; cv2.circle(img, (int(x * S), int(y * S)), int(s), tuple(float(v) for v in np.minimum(1.3, c * .5 + .75)), -1, cv2.LINE_AA)
    img = img + blur(np.clip(img - .85, 0, 1), 6) * 1.4
    return np.clip(img, 0, 1.4) * (1.05 - .8 * np.clip(d - .42, 0, 1))[..., None]

def sparks(img, c, seed, n=26):
    r = np.random.default_rng(seed); lay = np.zeros_like(img); col = np.minimum(1, hexrgb(c) * .6 + .45)
    for _ in range(n):
        a = r.random() * 6.28; q = .30 + r.random() * .2; x, y = int((.5 + np.cos(a) * q) * S), int((.5 + np.sin(a) * q) * S); s = r.random() ** 2.5 * 13 + 2
        for dx, dy in ((s, 0), (0, s)): cv2.line(lay, (int(x - dx), int(y - dy)), (int(x + dx), int(y + dy)), tuple(map(float, col)), 1, cv2.LINE_AA)
        cv2.circle(lay, (x, y), max(1, int(s * .22)), (1, 1, 1), -1, cv2.LINE_AA)
    return img + lay + blur(lay, 5) * 2.2

def tone(img):
    img = img + blur(np.clip(img - .82, 0, 1), S * .02) * .9
    img = np.clip(img, 0, None); img = img / (1 + np.clip(img - .8, 0, None) * .55)
    g = img.mean(-1, keepdims=True); return np.clip(g + (img - g) * 1.17, 0, 1)

# ---------- omuz zırhı ----------
def armor(style, a, a2, t, gem):
    """a: koyu zırh, a2: açık zırh, t: kenar süsü, gem: taş"""
    s = f'<path d="M10 104C8 88 24 80 40 78H60C76 80 92 88 90 104Z" fill="{a}"/><path d="M41 62H59V84H41Z" fill="{a}"/>'
    if style in ("plate", "spike", "horn", "flame", "ice", "wing", "tech", "bolt"):
        ex = {"spike": f'<path d="M12 84L2 66L22 78Z" fill="{t}"/><path d="M22 80L16 60L32 77Z" fill="{t}"/>', "horn": f'<path d="M20 82C8 78 2 68 4 56C10 66 18 70 30 77Z" fill="{t}"/>',
              "flame": '<path d="M4 92C0 78 8 76 5 62C14 70 14 74 18 66C24 74 28 78 30 84Z" fill="#ff5a1f"/><path d="M10 90C8 82 13 80 12 72C18 78 19 80 22 76C24 82 25 84 25 88Z" fill="#ffc53d"/>',
              "ice": '<path d="M6 90L0 64L15 80L14 58L25 78L29 64L33 84Z" fill="#d9f6ff"/>', "wing": f'<path d="M20 86C4 82 -4 68 -2 50C4 60 12 62 18 68C16 62 18 58 20 54C24 64 30 70 34 80Z" fill="{t}"/>',
              "bolt": '<path d="M2 88L10 72L4 72L14 56L12 68H20L10 86Z" fill="#fff27a"/>'}.get(style, "")
        s += m(ex + f'<path d="M3 102C0 86 14 75 30 79C38 83 38 94 34 104H3Z" fill="{a2}"/><path d="M5 93C9 82 20 79 34 85" stroke="{t}" stroke-width="3.200" fill="none" stroke-linecap="round"/><circle cx="18" cy="91" r="3.600" fill="{t}"/>')
        s += f'<path d="M35 81L50 93L65 81L70 104H30Z" fill="{a2}"/><path d="M35 81L50 93L65 81" stroke="{t}" stroke-width="3.200" fill="none" stroke-linejoin="round"/>'
    elif style == "robe":
        s += m(f'<path d="M8 104C8 88 22 78 42 78L50 100V104Z" fill="{a2}"/><path d="M42 78L50 102" stroke="{t}" stroke-width="3.600"/><path d="M12 96C16 88 24 83 36 81" stroke="{t}" stroke-width="2"  fill="none"/>')
    elif style == "fur": s += "".join(f'<ellipse cx="{x}" cy="{y}" rx="10" ry="8" fill="{a2}"/>' for x, y in ((14, 95), (86, 95), (26, 89), (74, 89), (38, 87), (62, 87), (50, 90)))
    elif style == "scarf": s += f'<path d="M26 82C38 92 62 92 74 82L78 92C62 102 38 102 22 92Z" fill="{a2}"/><path d="M58 92L70 104H54Z" fill="{t}"/>'
    if gem: s += f'<path d="M50 87L57 95L50 104L43 95Z" fill="{t}"/><path d="M50 90.500L54.500 95.500L50 101L45.500 95.500Z" fill="{gem}"/>'
    return s
G = "#ffca4b"; SV = "#d5def0"
CFG = {  # id: (zırh, koyu, açık, süs, taş, ayarlar)
 "av11": ("horn", "#0b4a50", "#138c84", G, "#ff4f73", dict(bump="scale", glow=("#ffd83d", "#ff4f73"))),
 "av21": ("wing", "#9a4a08", "#e08a1c", "#fff0b0", "#ff5d73", dict(glow=("#ff5d73",), kind="star", metal=("#fff3bf", "#fff0b0", "#ffe37a"))),
 "av22": ("flame", "#5a1020", "#b3202f", G, "#ffc53d", dict(glow=("#ff4d2e", "#ffb52e", "#ff5a1f", "#ffc53d"), nogold=0)),
 "av10": ("robe", "#2a1670", "#5b34c9", G, "#2ee6d0", dict(glow=("#2ee6d0",), kind="star")),
 "av17": ("tech", "#12463a", "#1f7d63", "#b6ffa3", "#e8ff7a", dict(glow=("#e8ff7a",), kind="star")),
 "av23": ("spike", "#5a1712", "#a62b1c", G, "#2ee6d0", dict(glow=("#2ee6d0",), metal=("#e2452d", "#a62b1c", "#7d1f16"))),
 "av24": ("ice", "#12498f", "#4aa8ea", "#ffffff", "#2ec8ff", dict(bump="crystal", glow=("#2ec8ff",))),
 "av08": ("tech", "#4a2a78", "#dcd3f2", "#f27bf0", "#2ee6d0", dict(glow=("#8ffcee", "#2ee6d0", "#f27bf0"), kind="star", metal=("#dcd3f2",))),
 "av25": ("bolt", "#14225e", "#2c4fb8", "#f4ff6a", "#ffffff", dict(glow=("#f4ff6a", "#fff27a", "#ffffff"), metal=("#2c4fb8", "#1f3a94"))),
 "av18": ("spike", "#1d2236", "#4a536f", "#aeb8d6", "#ff4d3d", dict(glow=("#ff4d3d",), metal=("#59627f", "#3b435e", "#aeb8d6", "#4a536f"), bump="brush", rim="#ff6b5e")),
 "av07": ("tech", "#1b5f78", "#7de3ff", "#dff8ff", "#ff6b81", dict(glow=("#2ee6d0", "#ff6b81"), metal=("#7de3ff", "#c9f5ff", "#2b9cc0", "#dff8ff"))),
 "av15": ("robe", "#3d2412", "#7a4a28", G, "#2ee6d0", dict(bump="fur", glow=("#2ee6d0",))),
 "av06": ("scarf", "#2a3350", "#d23a52", "#ffca4b", None, dict(bump="fur")),
 "av03": ("scarf", "#7a3510", "#2f9e6b", "#ffca4b", None, dict(bump="fur")),
 "av04": ("fur", "#3a4666", "#eef3ff", SV, None, dict(bump="fur", glow=("#ffd83d",), rim="#8fd6ff")),
 "av05": ("plate", "#6b2f0c", "#c0641c", G, "#ff4f73", dict(bump="fur", glow=("#ff4f73",))),
 "av13": ("scarf", "#1c2547", "#e2452d", "#ffca4b", None, dict()),
 "av12": ("robe", "#2a1218", "#7d1f2e", G, "#2ee6d0", dict(glow=("#2ee6d0",))),
 "av16": ("robe", "#2b0f4a", "#6a2aa0", "#ff9be0", "#2ee6d0", dict(glow=("#2ee6d0",))),
 "av09": ("tech", "#10152e", "#2a3470", "#19f5ff", "#ff3df0", dict(glow=("#19f5ff", "#ff3df0", "#ff4f73", "#39437a"), rim="#19f5ff", metal=("#2a3470", "#dfe6ff"))),
 "av31": ("wing", "#1a1060", "#4a39d0", G, "#2ee6d0", dict(glow=("#2ee6d0",), kind="star", metal=("#3b2bb8", "#2a1c8c", "#6f5cff", "#8b7cff", "#4a39d0"))),
 "av32": ("ice", "#1c5cc0", "#8fd6ff", "#ffffff", "#2ec8ff", dict(glow=("#2ec8ff",), rim="#8fe4ff")),
 "av33": ("plate", "#1f4a26", "#2f7d3a", G, "#8fe06a", dict(glow=("#8fe06a",))),
 "av34": ("spike", "#120a26", "#2a1a55", "#8a4bff", "#d13bff", dict(glow=("#d13bff",), rim="#b05cff")),
 "av35": ("wing", "#3a1f8c", "#7a4be0", "#ff8be0", "#ffd83d", dict(bump="scale", glow=("#8ffcee", "#ffd83d"), nogold=1)),
 "av41": ("scarf", "#7a0f1e", "#e2243a", "#ffffff", None, dict(kind="star", nogold=1)),
 "av42": ("scarf", "#2a3a78", "#e2243a", "#3fbf5a", None, dict(kind="star", rim="#8fd6ff")),
 "av43": ("scarf", "#5a2a10", "#2f9e4f", "#ffca4b", None, dict(bump="fur", glow=("#ff3b45",), kind="star")),
 "av36": ("flame", "#6b1020", "#d6203c", G, "#fff06b", dict(glow=("#ff5a1f", "#ff9a32", "#ffd34d", "#fff06b", "#ff3d2e", "#ff7a1f", "#ffc53d"))),
}
def avatar(a):
    st, d, l, t, gem, cfg = CFG[a["id"]]; seed = int(a["id"][2:]) * 7
    body = armor(st, d, l, t, gem) + f'<g transform="translate(13 5) scale(.74)">{a["s"]}</g>'
    bg = background(a["c"], a["b"], seed, cfg.get("kind")); img, A, em = compose(body, "0 0 100 100", a["c"], cfg, None)
    aura = blur(A, S * .03) * (1 - A); bg = bg * (1 - .25 * blur(A, S * .02))[..., None] + hexrgb(a["c"]) * (aura * .95)[..., None]
    out = tone(sparks(bg * (1 - A[..., None]) + img, a["c"], seed))
    save(out, None, f"avatar/{a['id']}", (512, 160))

def save(rgb, al, name, sizes):
    im = (np.clip(rgb, 0, 1) * 255).astype(np.uint8)[..., ::-1]
    if al is not None: im = np.dstack([im, (np.clip(al, 0, 1) * 255).astype(np.uint8)])
    for z in sizes:
        p = OUT / f"{name}{'' if z == max(sizes) else '-k'}.webp"; p.parent.mkdir(parents=True, exist_ok=True)
        cv2.imwrite(str(p), cv2.resize(im, (z, z), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 90])

FCFG = dict(fr71=dict(glow=("#ffd34d", "#ff5fa2", "#5fdcff", "#ffe37a"), rim="#ffd34d"), fr72=dict(bump="crystal", glow=("#ffffff", "#5fdcff", "#ffe08a"), rim="#bff0ff"), fr51=dict(metal=("#6d3414", "#e08a4c", "#ffcf9e", "#c26a32"), glow=("#ffb06a",), rim="#ffb27a"), fr52=dict(metal=("#46587a", "#e6f0ff", "#cfdcf4"), glow=("#4db8ff", "#dff4ff"), rim="#a8dcff"), fr53=dict(glow=("#fff6d0",), rim="#ffe37a"),
 fr54=dict(bump="crystal", glow=("#5fdcff", "#e9fdff", "#9b7bff"), rim="#a9b8ff"), fr55=dict(glow=("#ff8a2b", "#ffe37a", "#ff3d7a", "#3cc4ff"), rim="#ffb84d"), fr41=dict(glow=("#ff3b45", "#ffd83d", "#3cc4ff", "#ffe37a"), rim="#8dffb0"), fr07=dict(metal=("#5d6a86", "#dfe8fa", "#ffffff", "#8c9bbb"), rim="#cfe0ff"), fr22=dict(metal=("#7a3d1c", "#d98a52", "#ffc99a"), rim="#ffb27a"), fr15=dict(rim="#ffb3d1"), fr12=dict(glow=("#ffffff",), rim="#8fe8ff"), fr23=dict(bump="brush", rim="#9be07a"),
 fr01=dict(glow=("#ff4d1f", "#ffc53d"), rim="#ffb03d"), fr02=dict(bump="crystal", glow=("#ffffff",), rim="#bff0ff"), fr04=dict(metal=("#d7dcf0",), glow=("#ff4f73",)), fr13=dict(metal=("#ff4f5e", "#ff9640", "#ffd83d", "#5fdc6a", "#3cc4ff", "#6f7bff", "#d36bff"), glow=("#ffffff",), rim="#ffffff"), fr03=dict(glow=("#fff06b",), metal=("#4a3fd6",), rim="#fff06b"),
 fr10=dict(metal=("#dff8ff",), glow=("#19f5ff", "#ff3df0"), rim="#19f5ff"), fr08=dict(glow=("#7dffc3",), rim="#7dffc3"), fr18=dict(glow=("#ffb52e",), rim="#fff0a0"), fr11=dict(glow=("#ff6a1f", "#ffd34d"), rim="#ff6a1f", bump="crystal"), fr16=dict(metal=("#8b97b3", "#5c6885", "#c9d3ea", "#262e45"), rim="#c9d3ea"), fr05=dict(glow=("#ffffff",), metal=("#6bd8ff", "#8fe8ff"), rim="#dff7ff"),
 fr26=dict(glow=("#ffb3c7", "#ff2d62"), rim="#ff8ab0"), fr09=dict(glow=("#ffffff", "#ffd6ff", "#a05cff"), rim="#c99bff"), fr17=dict(glow=("#e2d2ff", "#b99bff"), rim="#b99bff"), fr20=dict(bump="scale", glow=("#ffb3a0",), rim="#ffca4b"), fr28=dict(rim="#fff0b0"), fr06=dict(rim="#fff0b0"), fr29=dict(metal=("#7f93a8", "#f2fbff", "#b9f3ff", "#eafcff"), rim="#e0f8ff"), fr14=dict(glow=("#9a4bff",), rim="#9a4bff"), fr30=dict(glow=("#fff6c4", "#ffffff"), rim="#fff6c4"))
def frame(fid, svg):
    svg = re.sub(r"#([0-9a-f]{6})[0-9a-f]{2}\b", r"#\1", svg); cfg = FCFG.get(fid, {})
    cfg = {**cfg, "nogold": 0}; img, A, em = compose(svg, "-30 -30 180 180", cfg.get("rim", "#ffffff"), cfg)
    d = np.hypot(XX - .5, YY - .5) * 180
    halo = np.clip(blur(em, S * .022).max(-1) * 1.3 + blur(A, S * .02) * .28, 0, .8); hc = hexrgb(cfg.get("rim", "#ffffff"))
    full = img + hc * (halo * (1 - A))[..., None]; al = A + halo * (1 - A); al *= np.clip((d - 41.5) / 2.5, 0, 1)
    keep = np.maximum(al, 1e-3)[..., None]; save(tone(np.where(al[..., None] > .02, full / keep, 0)), al, f"cerceve/{fid}", (576, 192))

js = "const a=await import('%s'),c=await import('%s');console.log(JSON.stringify({a:a.AVATARS,f:c.FRAMES}))" % (HERE / "avatar-cizim.mjs", HERE / "cerceve-cizim.mjs")
D = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", js]))
only = set(sys.argv[1:])
for a in D["a"]:
    if not only or a["id"] in only: avatar(a)
for k, v in D["f"].items():
    if v and (not only or k in only): frame(k, v)
