import { ABC, TOKEN, json, rnd } from "./kizma.js";
import { Parti } from "./parti.js";
import { IDDIA, OYUN, kisiSay, varsayilan } from "../public/kahve/kural.js";
import { uygunsuz } from "./uygunsuz.js";

const now = () => Date.now(), BOTLAR = ["Bot Hasan", "Bot Nazlı", "Bot Kemal", "Bot Sevim"], LOBI_KOPUK = 45_000, UZAK = 2, KOPUK_MS = 5000, UZAK_MS = 3000, TERK = 5 * 60_000;

/** Kahvehane'nin /api/kahve/ altındaki istekleri. */
export async function kahveApi(req, env, url) {
  const arena = env.ARENA.getByName("main"), yol = url.pathname.slice(10), m = yol.match(/^\/oda\/([A-Z]{4})\/ws$/);
  if (m) { if (![...m[1]].every((c) => ABC.includes(c))) return json({ error: "Oda bulunamadı." }, 404); if (req.headers.get("Upgrade") !== "websocket") return json({ error: "WebSocket gerekli." }, 426); return env.KAHVE.getByName(m[1]).fetch(req); }
  if (yol === "/odalar") return json({ odalar: await arena.kahveOdalar() });
  const tok = req.headers.get("x-arena") ?? ""; if (!TOKEN.test(tok)) return json({ error: "Geçersiz istek." }, 400); if (yol === "/hesap" && req.method === "GET") return json(await arena.kahveMe(tok)); if (req.method !== "POST") return json({ error: "Bulunamadı." }, 404);
  const raw = await req.text(); if (raw.length > 500) return json({ error: "Geçersiz istek." }, 413); let b; try { b = JSON.parse(raw || "{}"); } catch {} if (!b || typeof b !== "object") return json({ error: "Geçersiz istek." }, 400);
  if (yol === "/hesap") { const o = await arena.kahveAl(tok, b); return json(o, o.error ? 400 : 200); } if (yol !== "/oda") return json({ error: "Bulunamadı." }, 404);
  for (let i = 0; i < 6; i++) { const code = Array.from({ length: 4 }, () => ABC[Math.floor(rnd() * ABC.length)]).join(""); if (await env.KAHVE.getByName(code).create(code, Object.hasOwn(OYUN, b.oyun) ? b.oyun : "batak", b.bot === true)) return json({ code }); } return json({ error: "Masa açılamadı, yeniden dene." }, 503);
}

/** Tek bir kahvehane masası: Batak, Pişti, King, 101 Okey. Kartları burası dağıtır, kimsenin eli başkasına gönderilmez. Bağlantı ve ses işleri parti odasıyla ortaktır. */
export class Kahve extends Parti {
  async create(code, oyun, bot) { if (this.r) return false; this.r = { code, oyun, faz: "lobi", host: null, uye: [], sid: 0, opts: { gizli: !!bot, konus: true, iddia: 0, ...varsayilan() }, G: null, n: 0, yazi: [], yno: 0, at: [], son: now(), masa: [] }; await this.yaz(true); return true; }
  async sil() { clearTimeout(this.saat); this.saat = null; const c = this.r?.code; if (this.r?.pot) await this.potVer([]); this.r = null; this.listede = null; await this.ctx.storage.deleteAll(); await this.ctx.storage.deleteAlarm(); if (c) await this.arena.kahveListe(c, null); }
  kisi() { const r = this.r; return kisiSay(r.oyun, r.opts[r.oyun]); }
  oyunu() { return OYUN[this.r.oyun]; }
  c() { return { now: now(), rnd, opts: this.r.opts[this.r.oyun] }; }
  koltuk(u) { return this.r.masa.findIndex((m) => m.u === u.id); }

  /* ---------- süre: sıradaki oyuncunun, botun ya da bekleme ekranının bitişi ---------- */
  sureKur() {
    const r = this.r, G = r.G, t = now(); if (r.faz !== "oyun") return; const o = this.oyunu(), i = G.sira; G.son = t + (i === null ? o.oto(G) : o.sure); G.bas_ = t;
  }
  isAt() {
    const r = this.r, G = r.G, i = G.sira; if (i === null) return G.son; const u = this.oturan(i); if (!u) return Math.min(G.son, G.bas_ + (r.oyun === "okey" ? (G.faz === "cek" ? 700 : 1100) : G.yer?.length === 0 ? 1100 : 850)); if (u.kopuk) return Math.min(G.son, Math.max(G.bas_ + 900, u.kopuk + KOPUK_MS)); if ((u.bos ?? 0) >= UZAK) return Math.min(G.son, G.bas_ + UZAK_MS); return G.son + 700;
  }
  oturan(i) { const m = this.r.masa[i]; return m?.u ? this.r.uye.find((u) => u.id === m.u) : null; }
  siradaki() { const r = this.r, l = r.faz === "oyun" ? [this.isAt()] : r.uye.filter((u) => u.kopuk).map((u) => u.kopuk + LOBI_KOPUK); if (r.faz === "oyun" && r.issiz) l.push(r.issiz + TERK); return l.length ? Math.min(...l) : 0; }
  async zaman() {
    const r = this.r; if (!r) return; const t = now(); if (r.faz !== "oyun") { for (const u of [...r.uye]) if (u.kopuk && t >= u.kopuk + LOBI_KOPUK) { await this.cikar(u); if (!this.r) return; } return this.kur(); }
    if (r.issiz && t >= r.issiz + TERK) return this.sil(); if (t < this.isAt() - 20) return this.kur(); const G = r.G, o = this.oyunu(), i = G.sira;
    if (i === null) o.ilerle(G, this.c()); else { const u = this.oturan(i); if (u && !u.kopuk && t >= G.son) u.bos = (u.bos ?? 0) + 1; if (!o.hamle(G, this.c(), i, o.bot(G, this.c(), i))) { console.error("kahve bot", r.oyun, G.faz); if (!o.hamle(G, this.c(), i, o.yedek(G, i))) return this.sil(); } } this.sureKur(); return this.sonra();
  }
  async alarm() { await this.serial(async () => { const r = this.r; if (!r) return; if (!this.ctx.getWebSockets().length && now() - r.son > (r.faz === "oyun" ? TERK : 60 * 60_000 - 5000)) return this.sil(); await this.zaman(); if (this.r) await this.ctx.storage.setAlarm(now() + (this.r.faz === "oyun" ? 60_000 : 60 * 60_000)); }); }

  /* ---------- görünüm ---------- */
  gorunum(u) {
    const r = this.r, G = r.G, i = this.koltuk(u), t = now(); return { t: "durum", code: r.code, oyun: r.oyun, faz: r.faz, opts: r.opts, host: r.host, ben: u.id, yer: i, n: r.n, kisi: this.kisi(), pot: r.pot ? r.pot.n * r.pot.k.length : 0,
      uye: r.uye.map((x) => ({ id: x.id, ad: x.ad, pid: x.pid ?? null, sev: x.sev ?? null, kopuk: !!x.kopuk, uzak: (x.bos ?? 0) >= UZAK, ...(r.opts.iddia && r.faz !== "oyun" ? { varim: x.id === r.host || !!x.varim } : {}) })), masa: r.masa.map((m) => ({ u: m.u, ad: this.adi(m), arka: m.arka ?? "kilim" })),
      G: G ? { faz: G.faz, f: G.f, sira: G.sira, skor: G.skor, puan: G.puan ?? null, not: G.not ?? null, gecmis: G.gecmis, olay: G.olay, hazir: G.hazir ?? [], ...this.oyunu().gor(G, i) } : null, kalan: r.faz === "oyun" ? Math.max(0, G.son - t) : 0, sure: r.faz === "oyun" ? G.son - G.bas_ : 0, sonuc: r.faz === "bitti" ? { ...G.bitti, pot: r.potS ?? null, odul: r.odul?.[u.id] ?? null } : null };
  }
  adi(m) { return m.u ? this.r.uye.find((u) => u.id === m.u)?.ad ?? m.ad : m.ad; }
  liste() { const r = this.r, h = r.uye.find((u) => u.id === r.host), v = !r.opts.gizli && h ? { title: h.ad, n: r.uye.length, en: this.kisi(), oyun: r.oyun, sur: r.faz === "oyun" ? 1 : 0 } : null, s = JSON.stringify(v); if (s === this.listede) return; this.listede = s; this.ctx.waitUntil(Promise.resolve(this.arena.kahveListe(r.code, v)).catch(() => { this.listede = ""; })); }

  /* ---------- bağlantı ---------- */
  async koptu(ws) {
    const r = this.r, a = ws.deserializeAttachment(); if (!r || !a?.k) return; ws.serializeAttachment(null); if (a.v) this.konusYay(ws); if (this.bagli(a.k, ws)) return; const u = r.uye.find((x) => x.k === a.k); if (!u) return; u.kopuk = now(); if (r.uye.every((x) => x.kopuk)) r.issiz = now(); await this.sonra();
  }
  async cikar(u) {
    const r = this.r, i = this.koltuk(u); r.uye = r.uye.filter((x) => x !== u); if (i >= 0) { if (r.faz === "oyun") { r.masa[i] = { u: null, ad: BOTLAR[i], arka: "kilim" }; if (r.G.sira === i) this.sureKur(); this.yaziEkle({ s: "bilgi", x: `${u.ad} kalktı, yerine ${BOTLAR[i]} oturdu` }, null); } } if (!r.uye.length) return this.sil();
    if (r.host === u.id) r.host = (r.uye.find((x) => !x.kopuk) ?? r.uye[0]).id; await this.sonra();
  }
  /** Lobide koltuklar: herkes bir yere oturur, boş yerler bot olur. */
  yerles() { const r = this.r, n = this.kisi(), y = Array(n).fill(null), kal = []; for (const u of r.uye) { if (Number.isInteger(u.yer) && u.yer < n && !y[u.yer]) y[u.yer] = u; else kal.push(u); } for (const u of kal) { const i = y.indexOf(null); if (i >= 0) { y[i] = u; u.yer = i; } } r.masa = y.map((u, i) => (u ? { u: u.id, ad: u.ad, arka: u.arka } : { u: null, ad: BOTLAR[i], arka: "kilim" })); }
  async sonra() {
    const r = this.r; if (!r) return; if (r.faz !== "oyun" && r.faz !== "bitti") this.yerles();
    if (r.faz === "oyun" && r.G.bitti) {
      r.faz = "bitti"; const b = r.G.bitti, rows = []; r.masa.forEach((m, i) => { const u = this.oturan(i); if (u && !u.kopuk && r.basta.includes(u.id)) rows.push({ k: u.k, kaz: b.kaz.includes(i), sira: b.sirali.indexOf(i), id: u.id }); }); r.odul = {}; r.potS = await this.potVer(rows);
      if (rows.length && !b.iptal) try { const o = await this.arena.kahveBitti(r.gid, r.oyun, rows.map(({ k, kaz }) => ({ k, kaz }))); if (o) for (const x of rows) r.odul[x.id] = o[x.k]; } catch (e) { console.error("kahve odul", e); }
    }
    r.G && r.G.f++; r.n++; this.durum(); this.kur(); await this.yaz(r.faz !== "oyun");
  }

  /* ---------- iddia: herkes aynı oyun TL'sini koyar, gerçek oyuncular içinde en önde bitiren alır ---------- */
  async iddiaTopla() {
    const r = this.r, n = r.opts.iddia, l = r.uye; if (l.length < 2) return "İddialı masa için en az iki gerçek oyuncu gerekir."; const yok = l.filter((u) => u.id !== r.host && !u.varim); if (yok.length) return `${yok.map((u) => u.ad).join(", ")} iddiayı henüz kabul etmedi.`;
    const id = `H${r.code}-${now().toString(36)}`, k = l.map((u) => u.k), x = await this.arena.kizPotAl(id, k, n); if (x.error) return x.error; r.pot = { id, n, k }; return null;
  }
  async potVer(rows) {
    const r = this.r, P = r.pot; if (!P) return null; r.pot = null; const top = P.n * P.k.length, hak = rows.filter((x) => P.k.includes(x.k)).sort((a, b) => a.sira - b.sira), es = OYUN[r.oyun].esli?.(r.opts[r.oyun]) || hak[0]?.kaz, al = !hak.length || r.G?.bitti?.iptal ? null : es && hak[0].kaz ? hak.filter((x) => x.kaz) : [hak[0]];
    try { await this.arena.kizPotVer(P.id, al ? al.map((x) => x.k) : P.k, top); } catch (e) { console.error("kahve iddia", e); } return { n: top, iade: !al, kim: al ? al.map((x) => x.id) : [] };
  }

  async mesaj(ws, m) {
    const r = this.r;
    if (m.t === "hello") {
      if (!TOKEN.test(m.token ?? "")) return ws.close(4001, "kimlik"); if (!r) return ws.close(4004, "yok"); const k = m.token; if (r.at.includes(k)) return ws.close(4006, "çıkarıldı"); let u = r.uye.find((x) => x.k === k); const yeni = !u; if (yeni && r.uye.length >= this.kisi()) return ws.close(4003, "dolu"); if (yeni && r.pot) return ws.close(4005, "iddialı");
      const g = await this.arena.kahveGiren(k); if (yeni) r.uye.push((u = { k, id: ++r.sid })); Object.assign(u, { ad: g.ad || `Oyuncu ${u.id}`, pid: g.pid, sev: g.sev, arka: g.arka, kopuk: 0, bos: 0 }); r.host ??= u.id; r.issiz = 0; ws.serializeAttachment({ k });
      if (yeni) { this.yaziEkle({ s: "bilgi", x: `${u.ad} masaya geldi` }, null); if (r.faz === "bitti") { r.faz = "lobi"; r.G = null; } if (r.faz === "oyun") { const i = r.masa.findIndex((x) => !x.u); if (i >= 0) { r.masa[i] = { u: u.id, ad: u.ad, arka: u.arka }; u.yer = i; if (r.G.sira === i) this.sureKur(); } } } else { const i = this.koltuk(u); if (i >= 0) r.masa[i].arka = u.arka; }
      this.yolla(ws, { t: "yazilar", l: r.yazi.filter((y) => !y.kime || y.kime.includes(u.id)).map(({ kime, ...y }) => ({ ...y, dar: !!kime })) }); await this.sonra(); return this.konusYay();
    }
    const k = ws.deserializeAttachment()?.k, u = r?.uye.find((x) => x.k === k); if (!u) return; const hata = (x) => this.yolla(ws, { t: "hata", m: x }), host = r.host === u.id; if (m.t !== "konus" && m.t !== "rtc" && u.bos) { u.bos = 0; if (r.faz === "oyun") { if (r.G.sira === this.koltuk(u)) r.G.son = Math.max(r.G.son, now() + 8000); this.durum(); this.kur(); } }
    switch (m.t) {
      case "cik": { const v = ws.deserializeAttachment().v; for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment()?.k === k) { w.serializeAttachment(null); try { w.close(4000, "çıktı"); } catch {} } if (v) this.konusYay(); return this.cikar(u); }
      case "yenile": { const g = await this.arena.kahveGiren(k), i = this.koltuk(u); u.arka = g.arka; if (i >= 0) r.masa[i].arka = g.arka; return this.durum(); }
      case "konus": case "rtc": return this.konusMesaj(ws, m);
      case "yaz": return this.yazAl(u, m, hata);
      case "otur": { if (r.faz !== "lobi" || !Number.isInteger(m.x) || m.x < 0 || m.x >= this.kisi() || r.masa[m.x]?.u) return; u.yer = m.x; return this.sonra(); }
      case "varim": if (r.faz !== "oyun" && r.opts.iddia && m.n === r.opts.iddia) { u.varim = !!m.on; return this.sonra(); } return;
      case "ayar": {
        if (!host || r.faz === "oyun") return; const s = m.s ?? {}; if (r.faz === "bitti") { r.faz = "lobi"; r.G = null; } if (Object.hasOwn(OYUN, m.oyun)) { r.oyun = m.oyun; if (r.uye.length > this.kisi()) r.opts[r.oyun].kisi = 4; }
        const o = OYUN[r.oyun].opts, e = { ...r.opts[r.oyun] }; for (const [a, [, l]] of Object.entries(o)) if (l.includes(s[a])) r.opts[r.oyun][a] = s[a]; if (r.uye.length > this.kisi()) { r.opts[r.oyun] = e; return hata("Masada daha çok kişi var."); } if (typeof s.gizli === "boolean") r.opts.gizli = s.gizli; if (IDDIA.includes(s.iddia) && s.iddia !== r.opts.iddia) { r.opts.iddia = s.iddia; for (const x of r.uye) x.varim = false; }
        if (typeof s.konus === "boolean" && s.konus !== r.opts.konus) { r.opts.konus = s.konus; if (!s.konus) for (const w of this.konusanlar()) w.serializeAttachment({ ...w.deserializeAttachment(), v: undefined }); this.konusYay(); } return this.sonra();
      }
      case "basla": return host && r.faz !== "oyun" ? this.basla(hata) : undefined;
      case "lobiye": if (r.faz === "bitti") { r.faz = "lobi"; r.G = null; for (const x of r.uye) x.varim = false; return this.sonra(); } return;
      case "hazir": { const G = r.faz === "oyun" && r.G, i = this.koltuk(u); if (!G || G.faz !== "skor" || i < 0 || G.hazir.includes(i)) return; G.hazir.push(i); if (r.masa.every((x, j) => { const o = this.oturan(j); return !o || o.kopuk || (o.bos ?? 0) >= UZAK || G.hazir.includes(j); })) G.son = now(); return this.sonra(); }
      case "at": case "cek": case "yan": case "geri": case "ac": case "isle": case "soz": case "koz": case "sec": break;
      case "kov": { const h = host && r.uye.find((x) => x.id === m.id && x !== u); if (!h || r.faz === "oyun") return; r.at.push(h.k); for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment()?.k === h.k) { w.serializeAttachment(null); try { w.close(4006, "çıkarıldı"); } catch {} } this.konusYay(); return this.cikar(h); }
      default: return;
    }
    // Hamle: doğru oyuncu ve ekrandaki son durum olmalı. Geç kalan ya da tekrarlanan istek işlenmez, güncel durum geri gönderilir.
    if (r.faz !== "oyun") return; const G = r.G, i = this.koltuk(u), once = G.sira, f = G.faz; if (i < 0 || m.f !== G.f || G.sira !== i || !this.oyunu().hamle(G, this.c(), i, m)) return this.yolla(ws, { ...this.gorunum(u), red: true });
    // Aynı oyuncu sürdürüyorsa (101'de açma, işleme) süresi baştan başlamaz, yalnızca biraz uzar.
    if (G.sira === once && G.faz === "at" && f === "at") G.son = Math.max(G.son, now() + 15_000); else this.sureKur(); return this.sonra();
  }
  async basla(hata) {
    const r = this.r; for (const u of r.uye.filter((x) => x.kopuk)) await this.cikar(u); if (r.opts.iddia) { const e = await this.iddiaTopla(); if (e) return hata(e); }
    this.yerles(); for (const u of r.uye) Object.assign(u, { varim: false, bos: 0 }); Object.assign(r, { faz: "oyun", gid: `${r.code}-${now().toString(36)}`, odul: null, potS: null, basta: r.uye.map((u) => u.id), issiz: 0 }); r.G = { oyun: r.oyun, f: (r.G?.f ?? 0) + 1 }; this.oyunu().bas(r.G, this.c()); this.sureKur(); await this.sonra();
  }
  yazAl(u, m, hata) { const x = String(m.x ?? "").replace(/\s+/g, " ").trim().slice(0, 120); if (!x) return; if (!this.hizli(u.k, "y", 6, 5000)) return hata("Biraz yavaş yaz."); if (uygunsuz(x)) return hata("Bu mesaj gönderilemez."); this.yaziEkle({ id: u.id, ad: u.ad, x }, null); return this.yaz(false); }
}
