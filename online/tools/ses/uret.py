#!/usr/bin/env python3
"""Sesli soruların seslerini üretir; hepsi burada hesaplanır, hazır kayıt kullanılmaz. Sorular src/questions.json içine yazılır (ek: 4).
Kullanım: python3 tools/ses/uret.py   Gerekenler: numpy, ffmpeg
Dosya adı sorunun kimliğidir; kimlikten cevap anlaşılmaz."""
import json, hashlib, pathlib, subprocess, numpy as np
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = ROOT / "public/kozmetik/ses"; F = ROOT / "src/questions.json"; SR = 32000; OUT.mkdir(parents=True, exist_ok=True)
R = np.random.default_rng(20261226)
t = lambda s: np.arange(int(SR * s)) / SR
def ton(fr, s, son=6): x = t(s); return sum(a * np.sin(2 * np.pi * f * x) * np.exp(-x * d) for f, a, d in fr) * np.minimum(1, x * 900)
def alcak(x, k): c = np.ones(k) / k; return np.convolve(x, c, "same")
def zil(r): b = 1180 * r.uniform(.99, 1.01); return ton([(b, 1, 5), (b * 2.76, .55, 8), (b * 5.4, .3, 14), (b * 1.5, .25, 6)], .9)
def alkis(r): x = t(.12); n = r.normal(size=x.size); return (n - alcak(n, 9)) * np.exp(-x * r.uniform(38, 55)) * 1.3 + alcak(n, 30) * np.exp(-x * 60) * 2
def davul(r): x = t(.5); return np.sin(2 * np.pi * (62 * x + 9 * (1 - np.exp(-x * 26)))) * np.exp(-x * 9) * 1.5 + r.normal(size=x.size) * np.exp(-x * 160) * .5
def kapi(r): x = t(.16); return (np.sin(2 * np.pi * 190 * x) * .9 + np.sin(2 * np.pi * 410 * x) * .4) * np.exp(-x * 42) + alcak(r.normal(size=x.size), 14) * np.exp(-x * 70) * 1.6
def damla(r): x = t(.22); f = r.uniform(620, 760); return np.sin(2 * np.pi * (f * x + 1500 * x * x * 1.6)) * np.exp(-x * 22) * np.minimum(1, x * 300)
def korna(r): x = t(.28); z = np.minimum(1, np.minimum(x * 70, (.28 - x) * 70)); return sum(np.sign(np.sin(2 * np.pi * f * x)) for f in (392, 494)) * .32 * z
TUR = [("Zil kaç kez çaldı?", zil, .42, .85, "Zil"), ("Kaç alkış duydun?", alkis, .34, .6, "Alkış"), ("Davula kaç kez vuruldu?", davul, .3, .7, "Davul"), ("Kapı kaç kez çalındı?", kapi, .3, .62, "Kapı"), ("Kaç su damlası duydun?", damla, .24, .7, "Su damlası"), ("Korna kaç kez çaldı?", korna, .38, .75, "Korna")]
bank = [x for x in json.loads(F.read_text("utf-8")) if x.get("ek") != 4]; [p.unlink() for p in OUT.glob("*.mp3")]
def yaz(ad, x, q, a, tur, s):
    i = hashlib.sha1(f"ses3.0|{ad}|arena".encode()).hexdigest()[:8]; x = np.concatenate([np.zeros(int(SR * .25)), x, np.zeros(int(SR * .15))]); x = x / np.abs(x).max() * .86
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "56k", str(OUT / f"{i}.mp3")], input=x.astype(np.float32).tobytes(), check=True)
    bank.append({"i": i, "c": "Sesler", "q": q, "a": a, "s": s, "ek": 4, "ses": round(len(x) / SR, 1), "ad": tur, "k": "Oyun için üretilen ses"})
for q, f, az, cok, ad in TUR:
    for n in sorted(R.choice(np.arange(4, 27), 12, replace=False)):
        # Aralıklar düzensizdir; ses 14 saniyeyi geçmez.
        g = R.uniform(az, cok, n); g *= min(1, 12.5 / g.sum()); y = np.zeros(int(SR * (g.sum() + 1.2))); at = 0
        for k in range(n): s = f(R) * R.uniform(.8, 1); p = int(at * SR); y[p:p + s.size] += s; at += g[k]
        son = np.nonzero(np.abs(y) > 1e-3)[0][-1]; yaz(f"{q}{n}", y[:son + 1], q, int(n), ad, "sessayi")
for k, sn in enumerate((2.4, 3, 3.7, 4.5, 5.2, 6, 6.8, 7.5, 8.3, 9.1, 10, 11.2, 12.4, 13.5)):
    x = t(sn); f = (262, 330, 392, 440, 523)[k % 5]; z = np.minimum(1, np.minimum(x * 60, (sn - x) * 60)); y = sum(a * np.sin(2 * np.pi * f * h * x + .004 * f * np.sin(2 * np.pi * 5 * x)) for h, a in ((1, 1), (2, .4), (3, .18))) * z
    yaz(f"sure{sn}", y, "Ses kaç saniye sürdü?", sn, "Uzun ses", "sessure")
F.write_text("[\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in bank) + "\n]\n", "utf-8")
l = [x for x in bank if x.get("ek") == 4]; print(len(l), "ses,", sum(p.stat().st_size for p in OUT.glob("*.mp3")) // 1024, "KB, en uzun", max(x["ses"] for x in l), "sn", len({x["i"] for x in bank}) == len(bank))
