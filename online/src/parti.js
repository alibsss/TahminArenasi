import { DurableObject } from "cloudflare:workers";
import { ABC, TOKEN, json, rnd } from "./kizma.js";
import { OYUN, varsayilan } from "./partiKural.js";
import { uygunsuz } from "./uygunsuz.js";

const now = () => Date.now(), EN = 12, KONUS_EN = 8, BOS = 60 * 60_000, KAYIT = 6000, LOBI_KOPUK = 45_000, OYUN_KOPUK = 90_000, NOKTA = 90_000, YAZI = 60;

/** Parti Oyunları'nın /api/parti/ altındaki istekleri. */
export async function partiApi(req, env, url) {
  const arena = env.ARENA.getByName("main"), yol = url.pathname.slice(10), m = yol.match(/^\/oda\/([A-Z]{4})\/ws$/);
  if (m) { if (![...m[1]].every((c) => ABC.includes(c))) return json({ error: "Oda bulunamadı." }, 404); if (req.headers.get("Upgrade") !== "websocket") return json({ error: "WebSocket gerekli." }, 426); return env.PARTI.getByName(m[1]).fetch(req); }
  if (yol === "/odalar") return json({ odalar: await arena.partiOdalar() });
  const tok = req.headers.get("x-arena") ?? ""; if (!TOKEN.test(tok)) return json({ error: "Geçersiz istek." }, 400); if (yol === "/hesap" && req.method === "GET") return json(await arena.partiMe(tok));
  if (yol !== "/oda" || req.method !== "POST") return json({ error: "Bulunamadı." }, 404); let b = {}; try { b = (await req.json()) ?? {}; } catch {}
  for (let i = 0; i < 6; i++) { const code = Array.from({ length: 4 }, () => ABC[Math.floor(rnd() * ABC.length)]).join(""); if (await env.PARTI.getByName(code).create(code, Object.hasOwn(OYUN, b.oyun) ? b.oyun : "ciz")) return json({ code }); } return json({ error: "Oda açılamadı, yeniden dene." }, 503);
}

/** Tek bir parti odası. Arkadaş grubu dağılmadan bir oyundan diğerine geçer; kuralları ve süreleri burası yürütür. */
export class Parti extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.arena = env.ARENA.getByName("main"); this.sira = Promise.resolve(); this.kayit = 0; this.saat = null; this.cizgi = []; this.nokta = 0; this.hiz = new Map();
    ctx.blockConcurrencyWhile(async () => { this.r = (await ctx.storage.get("oda")) ?? null; if (this.r) this.kur(); }); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  serial(f) { const p = this.sira.then(f); this.sira = p.catch((e) => console.error("parti", e)); return p; }
  async create(code, oyun) { if (this.r) return false; this.r = { code, oyun, faz: "lobi", host: null, uye: [], sid: 0, opts: { gizli: false, konus: true, ...varsayilan() }, G: null, n: 0, cikan: {}, yazi: [], yno: 0, at: [], son: now() }; await this.yaz(true); return true; }
  async yaz(hemen) { const r = this.r; if (!r) return; r.son = now(); if (!hemen && r.son - this.kayit < KAYIT) return; this.kayit = r.son; await this.ctx.storage.put("oda", r); await this.ctx.storage.setAlarm(r.son + (r.faz === "oyun" ? 60_000 : BOS)); }
  async sil() { clearTimeout(this.saat); this.saat = null; const c = this.r?.code; this.r = null; this.listede = null; await this.ctx.storage.deleteAll(); await this.ctx.storage.deleteAlarm(); if (c) await this.arena.partiListe(c, null); }

  /* ---------- süre ---------- */
  /** Sıradaki iş: oyunun süresi, ipucu ya da kopan oyuncunun bekleme sonu. */
  siradaki() { const r = this.r, G = r.faz === "oyun" ? r.G : null, l = [G?.son, G?.tik, ...r.uye.filter((u) => u.kopuk).map((u) => u.kopuk + (G ? OYUN_KOPUK : LOBI_KOPUK))].filter(Boolean); return l.length ? Math.min(...l) : 0; }
  kur() { clearTimeout(this.saat); this.saat = null; const t = this.r && this.siradaki(); if (t) this.saat = setTimeout(() => this.serial(() => this.zaman()), Math.max(30, t - now())); }
  async zaman() {
    const r = this.r; if (!r) return; const t = now(); let d = false;
    for (const u of [...r.uye]) if (u.kopuk && t >= u.kopuk + (r.faz === "oyun" ? OYUN_KOPUK : LOBI_KOPUK)) { await this.cikar(u); if (!this.r) return; }
    const G = r.faz === "oyun" ? r.G : null; if (G && ((G.son && t >= G.son) || (G.tik && t >= G.tik))) { OYUN[r.oyun].sure(G, this.c()); d = true; }
    if (d) await this.sonra(); else this.kur();
  }
  async alarm() { await this.serial(async () => { const r = this.r; if (!r) return; if (!this.ctx.getWebSockets().length && now() - r.son > (r.faz === "oyun" ? OYUN_KOPUK * 2 : BOS - 5000)) return this.sil(); await this.zaman(); if (this.r) await this.ctx.storage.setAlarm(now() + (r.faz === "oyun" ? 60_000 : BOS)); }); }

  /* ---------- görünüm ---------- */
  /** Kuralların gördüğü dünya. */
  c() { const r = this.r; return { now: now(), rnd, opts: r.opts[r.oyun], cikan: r.cikan, uye: r.uye.map((u) => u.id), oy: r.uye.filter((u) => !u.kopuk).map((u) => u.id), bagli: (i) => !!r.uye.find((u) => u.id === i && !u.kopuk), ad: (i) => r.uye.find((u) => u.id === i)?.ad ?? r.G?.ad?.[i] ?? "Oyuncu", takim: (i) => r.uye.find((u) => u.id === i)?.tak ?? null, haber: (x, s = "bilgi") => this.yaziEkle({ s, x }, null) }; }
  bagli(k, haric) { return this.ctx.getWebSockets().some((w) => w !== haric && w.readyState === WebSocket.OPEN && w.deserializeAttachment()?.k === k); }
  yolla(w, m) { try { w.send(JSON.stringify(m)); } catch {} }
  soketler() { return this.ctx.getWebSockets().filter((w) => w.readyState === WebSocket.OPEN && w.deserializeAttachment()?.k).map((w) => [w, this.r.uye.find((u) => u.k === w.deserializeAttachment().k)]).filter(([, u]) => u); }
  /** Hesap kimliği (k) hiçbir zaman gönderilmez. */
  gorunum(u) { const r = this.r, G = r.G; return { t: "durum", code: r.code, oyun: r.oyun, faz: r.faz, opts: r.opts, host: r.host, ben: u.id, n: r.n, uye: r.uye.map((x) => ({ id: x.id, ad: x.ad, pid: x.pid ?? null, sev: x.sev ?? null, y: x.y ?? 0, kopuk: !!x.kopuk, tak: x.tak ?? null })), G: G ? { faz: G.faz, f: G.f, ad: G.ad, ...OYUN[r.oyun].gor(G, u.id) } : null, kalan: G?.son && r.faz === "oyun" ? Math.max(0, G.son - now()) : 0, sonuc: r.faz === "bitti" ? { ...G.bitti, odul: r.odul?.[u.id] ?? null } : null }; }
  durum() { this.liste(); for (const [w, u] of this.soketler()) this.yolla(w, this.gorunum(u)); }
  liste() { const r = this.r, h = r.uye.find((u) => u.id === r.host), v = !r.opts.gizli && h ? { title: h.ad, n: r.uye.length, oyun: r.oyun, sur: r.faz === "oyun" ? 1 : 0 } : null, s = JSON.stringify(v); if (s === this.listede) return; this.listede = s; this.ctx.waitUntil(Promise.resolve(this.arena.partiListe(r.code, v)).catch(() => { this.listede = ""; })); }
  yaziEkle(o, kime) { const r = this.r, y = { no: ++r.yno, ...o, ...(kime ? { kime } : {}) }; r.yazi.push(y); if (r.yazi.length > YAZI) r.yazi.shift(); for (const [w, u] of this.soketler()) if (!kime || kime.includes(u.id)) this.yolla(w, { t: "yazi", ...y, kime: undefined, dar: !!kime }); }

  /* ---------- bağlantı ---------- */
  async fetch() { if (this.ctx.getWebSockets().length >= 40) return json({ error: "Oda dolu." }, 429); const p = new WebSocketPair(); this.ctx.acceptWebSocket(p[1]); return new Response(null, { status: 101, webSocket: p[0] }); }
  async webSocketMessage(ws, raw) { if (typeof raw !== "string" || raw.length > 12_000) return ws.close(1009, "büyük"); let m; try { m = JSON.parse(raw); } catch { return; } if (m && typeof m === "object") await this.serial(() => this.mesaj(ws, m)); }
  webSocketClose(ws, c) { try { ws.close(c === 1005 || c === 1006 ? 1000 : c); } catch {} return this.serial(() => this.koptu(ws)); }
  webSocketError(ws) { return this.serial(() => this.koptu(ws)); }
  async koptu(ws) {
    const r = this.r, a = ws.deserializeAttachment(); if (!r || !a?.k) return; ws.serializeAttachment(null); if (a.v) this.konusYay(ws); if (this.bagli(a.k, ws)) return; const u = r.uye.find((x) => x.k === a.k); if (!u) return;
    u.kopuk = now(); if (r.faz === "oyun") OYUN[r.oyun].koptu(r.G, this.c(), u.id); await this.sonra();
  }
  async cikar(u) {
    const r = this.r; if (r.faz === "oyun") { OYUN[r.oyun].ayrildi(r.G, this.c(), u.id); } r.uye = r.uye.filter((x) => x !== u); if (!r.uye.length) return this.sil();
    if (r.host === u.id) r.host = (r.uye.find((x) => !x.kopuk) ?? r.uye[0]).id; await this.sonra();
  }
  /** Her değişiklikten sonra: maç bittiyse ödülü yaz, herkese yeni durumu gönder, saati kur. */
  async sonra() {
    const r = this.r; if (!r) return; if (r.faz === "oyun" && r.G.bitti) {
      r.faz = "bitti"; const b = r.G.bitti, rows = []; for (const u of r.uye) { const y = b.yildiz[u.id] ?? 0; u.y = (u.y ?? 0) + y; if (r.basta.includes(u.id) && !u.kopuk) rows.push({ k: u.k, y, kaz: b.kaz.includes(u.id) }); }
      r.odul = {}; if (rows.length > 2 && !b.iptal) try { const o = await this.arena.partiBitti(r.gid, rows); if (o) for (const u of r.uye) if (o[u.k]) r.odul[u.id] = o[u.k]; } catch (e) { console.error("parti odul", e); }
    }
    r.n++; this.durum(); this.kur(); await this.yaz(r.faz !== "oyun");
  }
  hizli(k, ad, en, ms) { const t = now(), a = ad + k, l = (this.hiz.get(a) ?? []).filter((x) => t - x < ms); if (l.length >= en) return false; l.push(t); this.hiz.set(a, l); if (this.hiz.size > 300) this.hiz.clear(); return true; }

  async mesaj(ws, m) {
    const r = this.r;
    if (m.t === "hello") {
      if (!TOKEN.test(m.token ?? "")) return ws.close(4001, "kimlik"); if (!r) return ws.close(4004, "yok"); const k = m.token; if (r.at.includes(k)) return ws.close(4006, "çıkarıldı"); let u = r.uye.find((x) => x.k === k); if (!u && r.uye.length >= EN) return ws.close(4003, "dolu");
      const g = await this.arena.kizGiren(k), yeni = !u; if (!u) r.uye.push((u = { k, id: ++r.sid, y: 0 })); Object.assign(u, { ad: g.ad || `Oyuncu ${u.id}`, pid: g.pid, sev: g.sev, kopuk: 0 }); r.host ??= u.id; ws.serializeAttachment({ k });
      if (r.faz === "oyun") { r.G.ad[u.id] = u.ad; if (yeni && r.uye.length <= OYUN[r.oyun].cok && OYUN[r.oyun].geldi(r.G, this.c(), u.id)) r.basta.push(u.id); } if (yeni) this.yaziEkle({ s: "bilgi", x: `${u.ad} geldi` }, null);
      this.yolla(ws, { t: "yazilar", l: r.yazi.filter((y) => !y.kime || y.kime.includes(u.id)).map(({ kime, ...y }) => ({ ...y, dar: !!kime })) }); if (r.oyun === "ciz" && r.G) this.yolla(ws, { t: "tuval", no: r.G.no, l: this.cizgi }); await this.sonra(); return this.konusYay();
    }
    const k = ws.deserializeAttachment()?.k, u = r?.uye.find((x) => x.k === k); if (!u) return; const hata = (x) => this.yolla(ws, { t: "hata", m: x }), host = r.host === u.id;
    switch (m.t) {
      case "cik": { const v = ws.deserializeAttachment().v; for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment()?.k === k) { w.serializeAttachment(null); try { w.close(4000, "çıktı"); } catch {} } if (v) this.konusYay(); return this.cikar(u); }
      case "yenile": return this.yolla(ws, this.gorunum(u));
      case "c": return this.cizgiAl(ws, u, m);
      case "konus": case "rtc": return this.konusMesaj(ws, m);
      case "yaz": return this.yazAl(u, m, hata);
      case "ayar": {
        if (!host || r.faz === "oyun") return; if (Object.hasOwn(OYUN, m.oyun)) { r.oyun = m.oyun; if (r.faz === "bitti") { r.faz = "lobi"; r.G = null; } } const s = m.s ?? {}, o = OYUN[r.oyun].opts; for (const [a, [, l]] of Object.entries(o)) if (l.includes(s[a])) r.opts[r.oyun][a] = s[a]; if (typeof s.gizli === "boolean") r.opts.gizli = s.gizli;
        if (typeof s.konus === "boolean" && s.konus !== r.opts.konus) { r.opts.konus = s.konus; if (!s.konus) for (const w of this.konusanlar()) w.serializeAttachment({ ...w.deserializeAttachment(), v: undefined }); this.konusYay(); } return this.sonra();
      }
      case "takim": { if (r.faz === "oyun" || ![0, 1].includes(m.x)) return; const h = host && m.id ? r.uye.find((x) => x.id === m.id) : u; if (h) h.tak = m.x; return this.sonra(); }
      case "basla": return host && r.faz !== "oyun" ? this.basla(hata) : undefined;
      case "lobiye": if (r.faz === "bitti") { r.faz = "lobi"; r.G = null; return this.sonra(); } if (r.faz === "oyun" && host) { r.G.bitti = { iptal: true, baslik: "Oda kurucusu oyunu bitirdi", kaz: [], yildiz: {} }; r.G.faz = "son"; r.G.f++; return this.sonra(); } return;
      case "at": { const h = host && r.uye.find((x) => x.id === m.id && x !== u); if (!h) return; r.at.push(h.k); for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment()?.k === h.k) { w.serializeAttachment(null); try { w.close(4006, "çıkarıldı"); } catch {} } this.konusYay(); this.yaziEkle({ s: "bilgi", x: `${h.ad} odadan çıkarıldı` }, null); return this.cikar(h); }
    }
    // Oyun hamlesi. f: oyuncunun gördüğü aşama; geç kalan dokunuş yeni aşamaya işlemez.
    if (r.faz === "oyun" && m.f === r.G.f && OYUN[r.oyun].mesaj(r.G, this.c(), u.id, m)) return this.sonra();
  }
  async basla(hata) {
    const r = this.r, o = OYUN[r.oyun], l = r.uye.filter((u) => !u.kopuk); if (l.length < o.en) return hata(`${o.ad} için en az ${o.en} kişi gerekir. ${o.en - l.length} kişi daha çağır.`); if (l.length > o.cok) return hata(`${o.ad} en çok ${o.cok} kişiyle oynanır.`);
    r.faz = "oyun"; r.gid = `${r.code}-${now().toString(36)}`; r.odul = null; r.basta = l.map((u) => u.id); r.G = { f: 0, ad: Object.fromEntries(l.map((u) => [u.id, u.ad])) }; r.yazi = r.yazi.filter((y) => !y.kime); this.cizgi = []; this.nokta = 0; this.tuvalNo = 0; o.bas(r.G, this.c()); await this.sonra();
  }

  /* ---------- yazışma ---------- */
  yazAl(u, m, hata) {
    const r = this.r, x = String(m.x ?? "").replace(/\s+/g, " ").trim().slice(0, 120); if (!x) return; if (!this.hizli(u.k, "y", 6, 5000)) return hata("Biraz yavaş yaz."); if (uygunsuz(x)) return hata("Bu mesaj gönderilemez.");
    const s = r.faz === "oyun" ? OYUN[r.oyun].yazi(r.G, this.c(), u.id, x) : { kime: null }; if (s.cevap) this.yolla_(u, { t: "yazi", s: "bilgi", x: s.cevap, no: 0, dar: true }); if (!s.yok) this.yaziEkle({ id: u.id, ad: u.ad, x, ...(s.g ? { g: s.g } : {}) }, s.kime); if (s.degisti) return this.sonra(); return this.yaz(false);
  }
  yolla_(u, m) { for (const [w, x] of this.soketler()) if (x === u) this.yolla(w, m); }

  /* ---------- çizim ---------- */
  /** Çizgiler kaydedilmez, yalnızca odadakilere iletilir. o: [ne, renk, kalınlık, noktalar]. ne: b başla, d devam, s sil, g geri al, k kova */
  cizgiAl(ws, u, m) {
    const r = this.r, G = r.faz === "oyun" && r.oyun === "ciz" ? r.G : null; if (!G || G.faz !== "ciz" || G.cizen !== u.id || m.no !== G.no || !Array.isArray(m.o) || !this.hizli(u.k, "c", 200, 5000)) return; if (this.tuvalNo !== G.no) { this.tuvalNo = G.no; this.cizgi = []; this.nokta = 0; }
    const tam = (x, en) => Number.isInteger(x) && x >= 0 && x <= en, l = []; for (const o of m.o.slice(0, 20)) {
      if (!Array.isArray(o)) return; const [ne, a, b, p] = o; if (ne === "s") { this.cizgi = []; this.nokta = 0; l.push(["s"]); continue; } if (ne === "g") { this.cizgi.pop(); l.push(["g"]); continue; }
      if (ne === "k") { if (!tam(a, 15) || !tam(b, 1000) || !tam(p, 750)) return; const y = ["k", a, b, p]; this.cizgi.push(y); l.push(y); continue; }
      const n = ne === "d" ? a : p; if (!Array.isArray(n) || n.length > 400 || n.length % 2 || !n.every((x, i) => tam(x, i % 2 ? 750 : 1000)) || (this.nokta += n.length) > NOKTA) return;
      if (ne === "b" && tam(a, 15) && tam(b, 60) && n.length) { this.cizgi.push(["b", a, b, [...n]]); l.push(["b", a, b, n]); } else if (ne === "d" && this.cizgi.at(-1)?.[0] === "b") { this.cizgi.at(-1)[3].push(...n); l.push(["d", n]); }
    }
    if (l.length) for (const [w] of this.soketler()) if (w !== ws) this.yolla(w, { t: "c", no: G.no, o: l });
  }

  /* ---------- sesli sohbet: sunucu sesi taşımaz, konuşanları birbirine tanıtır ---------- */
  konusanlar(haric) { return this.ctx.getWebSockets().filter((w) => w !== haric && w.readyState === WebSocket.OPEN && w.deserializeAttachment()?.v); }
  konusYay(haric) { const r = this.r; if (!r) return; const l = r.opts.konus ? this.konusanlar(haric).map((w) => { const a = w.deserializeAttachment(); return { s: a.v, id: r.uye.find((u) => u.k === a.k)?.id ?? null, k: a.m ? 1 : 0 }; }) : []; for (const [w] of this.soketler()) if (w !== haric) { const a = w.deserializeAttachment(); this.yolla(w, { t: "konus", l, ben: l.some((x) => x.s === a.v) ? a.v : null }); } }
  konusMesaj(ws, m) {
    const a = ws.deserializeAttachment(); if (!this.r.opts.konus) return;
    if (m.t === "konus") { if (m.on && !a.v && this.konusanlar().length >= KONUS_EN) return this.yolla(ws, { t: "hata", m: `Sesli sohbette en çok ${KONUS_EN} kişi olabilir.` }); ws.serializeAttachment({ ...a, v: m.on ? a.v || crypto.randomUUID().slice(0, 12) : undefined, m: m.on && m.k ? 1 : 0 }); return this.konusYay(); }
    const to = this.konusanlar().find((w) => w !== ws && w.deserializeAttachment().v === m.to); if (!a.v || !to || !m.d || typeof m.d !== "object" || !this.hizli(a.v, "r", 600, 60_000)) return; this.yolla(to, { t: "rtc", from: a.v, d: { s: m.d.s, c: m.d.c } });
  }
}
