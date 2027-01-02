import { DurableObject } from "cloudflare:workers";
import { HAFTA_KOD } from "../public/kizma/yol.js";
import { bolum, bolumKur, gidis, kralKacti, yildizla } from "../public/kizma/macera.js";
import { bulDene } from "../public/kizma/bulmaca.js";
import { bulBugun } from "./kizmaEk.js";
import { EK, IDDIA, KART, KISI_EN, KRAL_TL, LAF, LAF_SURE, MOD, SANDIK_TL, SEAT, SOZ, botYet, gizle, olayVar, olayYap, yetKullan, yetOlur, yetenek, urun, SURE, SURE_HIZ, SURE_SEC, kart, kartOlur, botPick, botTarget, choose, kapat, mate, move, newGame, olaySure, roll, targets, uz } from "../public/kizma/motor.js";

const ABC = "ABCDEFGHJKLMNPRSTUVYZ", TOKEN = /^[A-Za-z0-9_-]{20,64}$/, now = () => Date.now();
const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
/** Güvenli zar: 1-6 eşit olasılıkla. Sayı yalnızca burada üretilir, telefondan gelemez. */
const zar = () => { const a = new Uint8Array(1); do crypto.getRandomValues(a); while (a[0] > 251); return (a[0] % 6) + 1; };
const BOTLAR = ["Bot Yaman", "Bot Defne", "Bot Kaya", "Bot Nehir", "Bot Sarp", "Bot Ece"];
const BOT_TAS = ["mantar", "simit", "top", "cay", "tekerlek", "fincan", "lale", "nazar", "damacana", "tup", "kardan", "kedi", "penguen", "kaplum", "kurt", "robot"];
const BOS = 60 * 60_000, TERK = 5 * 60_000, KOPUK = 4000, SERI_ARA = 12_000, IZL_EN = 20, UZUN = 60_000, KAYIT = 8000, HIZLI = 20_000, UZAK = 2, TURBEK = 25_000, KONUS_EN = 4;
const anahtar = (o) => o.k ?? "b:" + o.ad;
export { ABC, BOTLAR, TOKEN, json, rnd };
const json = (d, status = 200) => Response.json(d, { status, headers: { "cache-control": "no-store" } });

/** Kızma Birader'in /api/kizma/ altındaki istekleri. */
export async function kizmaApi(req, env, url) {
  const arena = env.ARENA.getByName("main"), yol = url.pathname.slice(10), m = yol.match(/^\/oda\/([A-Z]{4})\/ws$/);
  if (m) { if (![...m[1]].every((c) => ABC.includes(c))) return json({ error: "Oda bulunamadı." }, 404); if (req.headers.get("Upgrade") !== "websocket") return json({ error: "WebSocket gerekli." }, 426); return env.KIZMA.getByName(m[1]).fetch(req); }
  const tm = yol.match(/^\/turnuva\/([A-Z]{4})\/ws$/); if (tm) { if (req.headers.get("Upgrade") !== "websocket") return json({ error: "WebSocket gerekli." }, 426); const t = env.KIZTUR.getByName(tm[1]); if (tm[1] === HAFTA_KOD) await t.haftaKur(); return t.fetch(req); }
  if (yol === "/odalar") return json({ odalar: await arena.kizOdalar() });
  const tok = req.headers.get("x-arena") ?? ""; if (!TOKEN.test(tok)) return json({ error: "Geçersiz istek." }, 400);
  if (yol === "/hesap" && req.method === "GET") return json({ ...(await arena.kizMe(tok)), sira: await arena.kizSira() });
  if (yol === "/oyuncu" && req.method === "GET") { const o = await arena.kizKart(url.searchParams.get("p") ?? "", tok); return json(o, o.error ? 404 : 200); }
  if (req.method !== "POST") return json({ error: "Bulunamadı." }, 404);
  const raw = await req.text(); if (raw.length > 2000) return json({ error: "Geçersiz istek." }, 413); let b; try { b = JSON.parse(raw || "{}"); } catch {} if (!b || typeof b !== "object") return json({ error: "Geçersiz istek." }, 400);
  if (yol === "/hesap") { const o = await arena.kizma(tok, b); return json(o, o.error ? 400 : 200); }
  if (yol === "/macera") { const n = Math.trunc(+b.n); if (!bolum(n)) return json({ error: "Bölüm bulunamadı." }, 400); if (!(await arena.kizMacAcik(tok, n))) return json({ error: "Önce bir önceki bölümü geç." }, 400); for (let i = 0; i < 6; i++) { const code = Array.from({ length: 4 }, () => ABC[Math.floor(rnd() * ABC.length)]).join(""); if (await env.KIZMA.getByName(code).createMacera(code, n)) return json({ code }); } return json({ error: "Bölüm açılamadı, yeniden dene." }, 503); }
  if (yol === "/bulmaca") { const q = bulBugun(), h = b.act === "coz" ? bulDene(q.b, b.l) : 0; if (b.act === "coz" && !h) return json({ error: "Bu hamleler bulmacayı çözmüyor." }, 400); return json(await arena.kizBulmaca(tok, h, q.gun)); }
  if (yol === "/aile") { const o = await arena.kizAile(tok, b); return json(o, o.error ? 400 : 200); }
  if (yol === "/arkadas") {
    // Arkadaş listesi Tahmin Arenası ile ortaktır; burada yalnızca görme, çağırma ve ekleme yapılır.
    const act = ["davet", "ekle", "gordu"].includes(b.act) ? b.act : "", o = await arena.friends(tok, { act, name: "", ...(act === "davet" ? { pid: String(b.pid), room: String(b.room) } : act === "ekle" ? (b.code ? { code: String(b.code) } : { pid: String(b.pid) }) : { room: null }) });
    if (o.error) return json({ error: o.error }, 400); const pl = o.list.map((f) => f.pid), [yer, ara] = await Promise.all([arena.kizNerede(pl), arena.kizArada(tok, pl)]); return json({ msg: o.msg, bildirim: o.bildirim, list: o.list.map((f) => ({ pid: f.pid, ad: f.name, on: f.on, bil: f.bil, mac: yer[f.pid] ?? null, ara: ara[f.pid] ?? null })), davet: o.davet.filter((d) => d.room?.[1] === ":").map((d) => ({ pid: d.pid, ad: d.name, room: d.room })) });
  }
  if (yol === "/turnuva") { for (let i = 0; i < 6; i++) { const code = Array.from({ length: 4 }, () => ABC[Math.floor(rnd() * ABC.length)]).join(""); if (code !== HAFTA_KOD && await env.KIZTUR.getByName(code).create(code, b.en === 16 ? 16 : 8)) return json({ code }); } return json({ error: "Turnuva açılamadı, yeniden dene." }, 503); }
  const ac = async (hizli, hizm) => { for (let i = 0; i < 6; i++) { const code = Array.from({ length: 4 }, () => ABC[Math.floor(rnd() * ABC.length)]).join(""); if (await env.KIZMA.getByName(code).create(code, hizli, hizm)) return code; } return null; };
  if (yol === "/oda") { const code = await ac(false); return code ? json({ code }) : json({ error: "Oda açılamadı, yeniden dene." }, 503); }
  if (yol === "/hizli") {
    const hizm = b.hizm === true; for (const c of await arena.kizBekleyen(hizm)) if (await env.KIZMA.getByName(c).yerVar(tok)) return json({ code: c });
    const code = await ac(true, hizm); return code ? json({ code }) : json({ error: "Oda açılamadı, yeniden dene." }, 503);
  }
  return json({ error: "Bulunamadı." }, 404);
}

/** Tek bir Kızma Birader odası. Zarı atan, hamleyi kontrol eden ve süreyi tutan hakem burasıdır; telefon yalnızca istek gönderir. */
export class Kizma extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.arena = env.ARENA.getByName("main"); this.sira = Promise.resolve(); this.kayit = 0; this.saat = null;
    ctx.blockConcurrencyWhile(async () => { this.r = (await ctx.storage.get("oda")) ?? null; if (this.r) this.kur(); });
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  serial(f) { const p = this.sira.then(f); this.sira = p.catch((e) => console.error("kizma", e)); return p; }

  async create(code, hizli, hizm = false) {
    if (this.r) return false;
    this.r = { code, hizli: !!hizli, faz: "lobi", host: null, uye: [], n: 0, no: 0, opts: { kisi: 2, mode: "surpriz", team: false, tas: 2, bot: true, gizli: false, ...Object.fromEntries(MOD.map(([k]) => [k, false])), sure: hizm ? 5 : hizli ? 15 : 0, hizm: !!hizm, kart: false, rov: 1, zor: hizli ? 2 : 1, iddia: 0, izle: true, konus: !hizli, ...Object.fromEntries(EK.map(([k]) => [k, false])) }, bas: 0, bit: 0, son: null, at: now() };
    if (hizli) this.r.bit = now() + HIZLI; await this.yaz(true); return true;
  }
  /** Turnuva maçı: oyuncular bellidir. tur: { kod, tur, i, oy: [{ k, ad, pid, eq, sev } | { bot, ad }] } */
  async createMac(code, tur) {
    if (!(await this.create(code, true))) return false; const r = this.r; Object.assign(r, { tur, bit: now() + TURBEK }); Object.assign(r.opts, { sure: 10, gizli: true }); await this.yaz(true); this.kur(); return true;
  }
  /** Macera bölümü: tek oyuncu ve bölümün botları. Oyuncu girer girmez başlar. */
  async createMacera(code, n) {
    const b = bolum(n); if (!b || !(await this.create(code, false))) return false; const r = this.r; r.mac = { n }; Object.assign(r.opts, { ...b.opts, kisi: b.rakip.length + 1, gizli: true, izle: false, konus: false, bot: true }); await this.yaz(true); return true;
  }
  /** Hızlı eşleşme: odada yer var mı. Aynı oyuncu kendi eski odasına düşmez. */
  yerVar(k) { const r = this.r; return !!r && r.faz === "lobi" && r.hizli && !r.tur && r.uye.length > 0 && r.uye.length < r.opts.kisi && !r.uye.some((u) => u.k === k) && r.bit - now() > 1500; }

  /* ---------- piyonlar: masada aynı özel piyondan bir tane olur ---------- */
  kimde(x, haric) { return x === "klasik" ? null : (this.r.faz === "lobi" ? this.r.uye : this.r.oy).find((u) => u !== haric && !u.bot && (u.tas ?? "klasik") === x) ?? null; }
  /** Kendi piyonlarından masada boşta olan en değerlisi; yoksa klasik. */
  yedek(u) { return [...(u.taslar ?? [])].filter((x) => x !== "klasik" && !this.kimde(x, u)).sort((a, b) => (urun("tas", b)?.[2] ?? 1e9) - (urun("tas", a)?.[2] ?? 1e9))[0] ?? "klasik"; }
  /** Aynı piyonla gelenler arasında eşit olasılıkla çekiliş yapılır. Odada elle seçilen piyon çekilişe girmez. */
  tasVer(u, ist = u.eq?.tas ?? "klasik") {
    const r = this.r, o = this.kimde(ist, u); u.ist = ist; if (!o) { u.tas = ist; return; } r.talip ??= {}; const n = (r.talip[ist] = Math.max(2, (r.talip[ist] ?? 1) + 1)), al = !o.elle && rnd() < 1 / n, kay = al ? o : u; if (al) { u.tas = ist; o.tas = "klasik"; } kay.tas = "klasik"; kay.tas = this.yedek(kay);
    const kim = al ? u : o; for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment()?.k === kay.k) this.yolla(w, { t: "piyon", ist, kim: kim.ad, tas: kay.tas });
  }
  /** Hesaptaki görünümü odaya taşır; masadaki piyon yalnızca oyuncu yenisini seçtiyse ve boştaysa değişir. */
  giy(u, g) { const ilk = u.tas === undefined, x = g.eq?.tas ?? "klasik"; Object.assign(u, g); if (ilk) return this.tasVer(u, x); if (x !== u.ist) { const o = this.kimde(x, u); u.ist = x; if (!o) { u.tas = x; u.elle = true; } else return o.ad; } }

  /* ---------- kayıt ve zamanlayıcı ---------- */
  /** Her hamlede diske yazılmaz: ücretsiz kota korunur. Sunucu yeniden başlarsa maç en çok birkaç saniye geriden sürer. */
  async yaz(hemen) { this.r.at = now(); if (!hemen && now() - this.kayit < KAYIT) return; this.kayit = now(); await this.ctx.storage.put("oda", this.r); await this.ctx.storage.setAlarm(now() + (this.r.faz === "oyun" ? 45_000 : this.r.tur && this.r.faz === "lobi" ? TURBEK + 2000 : BOS)); }
  kur() {
    clearTimeout(this.saat); this.saat = null; const r = this.r; if (!r) return; let at = 0;
    if (r.faz === "lobi" && r.hizli && (r.uye.length || r.tur)) at = r.bit; if (r.faz === "oyun") { at = this.isAt(); this.cagirBak(); } if (r.faz === "bitti") at = r.seriAt || 0;
    if (at) this.saat = setTimeout(() => this.serial(() => this.zaman()), Math.max(20, at - now()));
  }
  async alarm() { await this.serial(async () => {
    const r = this.r; if (!r) return;
    // Odada beklerken bağlantısı 15 saniye gelmeyen çıkarılır; boşalan oda silinir.
    if (r.faz === "lobi" && r.tur) { if (now() >= r.bit) return this.turBasla(); return this.yaz(true); }
    if (r.faz === "lobi") { for (const u of [...r.uye]) if (!this.bagli(u.k)) { await this.cikar(u.k); if (!this.r) return; } if (!r.uye.length) return this.sil(); return this.yaz(true); }
    const acik = this.ctx.getWebSockets().filter((w) => !w.deserializeAttachment()?.iz).length;
    if (r.faz === "oyun" && (acik || now() - (r.issiz || now()) < TERK)) { await this.yaz(true); if (!this.saat) this.kur(); return; }
    if (!acik) return this.sil(); await this.yaz(true);
  }); }
  /** Turnuva sunucusuna sonucu bildirir. Oyuncu çıktıysa yerini alan bot yoluna devam eder. */
  async turBildir(w) { const r = this.r; if (!r?.tur || r.turOldu) return; r.turOldu = true; const o = r.oy?.[w]; try { await this.env.KIZTUR.getByName(r.tur.kod).macBitti(r.tur.tur, r.tur.i, w, (r.oy ?? []).map((x) => !!x.cikti || (!x.bot && !this.bagli(x.k) && now() - (x.kopuk || 0) > UZUN)), !!o); } catch (e) { console.error("turnuva", e); } }
  async turBasla() {
    const r = this.r, t = now(); r.oy = null; if (!r.uye.length) { r.oy = r.tur.oy; const w = r.tur.oy.findIndex((o) => o.bot); await this.turBildir(w >= 0 ? w : Math.floor(rnd() * 2)); return this.sil(); }
    this.basla(); await this.yaz(true);
  }
  async sil() { clearTimeout(this.saat); this.saat = null; if (this.r?.pot) await this.potVer(); if (this.r?.tur) await this.turBildir(Math.max(0, (this.r.oy ?? []).findIndex((o) => o.bot || o.cikti)));  const c = this.r?.code; this.r = null; this.listede = null; await this.ctx.storage.deleteAll(); await this.ctx.storage.deleteAlarm(); for (const w of this.izleyen()) try { w.close(4004, "bitti"); } catch {} if (c) { await this.arena.kizListe(c, null); this.yerYaz(c, []); } }
  /** Arkadaşların maçı bulup izleyebilmesi için oynayanlar arenaya bildirilir. */
  yerYaz(c, l) { this.ctx.waitUntil(this.arena.kizYer(c, l).catch(() => {})); }
  izleyen() { return this.ctx.getWebSockets().filter((w) => w.readyState === WebSocket.OPEN && w.deserializeAttachment()?.iz); }

  /* ---------- bağlantı ---------- */
  bagli(k, haric) { return this.ctx.getWebSockets().some((w) => { const a = w !== haric && w.readyState === WebSocket.OPEN && w.deserializeAttachment(); return a && a.k === k && !a.iz; }); }
  yolla(w, m) { try { w.send(JSON.stringify(m)); } catch {} }
  /** Hamleyi duyurur. Kraliyet modunda kimse başkasının kralını göremez: durum herkese ayrı gönderilir. */
  olayYay(m) { const r = this.r; if (!r.opts.kral) return this.hepsi(m); for (const w of this.ctx.getWebSockets()) { const k = w.deserializeAttachment()?.k; if (k) this.yolla(w, { ...m, S: gizle(m.S, r.oy.findIndex((u) => u.k === k && !u.cikti)) }); } }
  hepsi(m) { const s = JSON.stringify(m); for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment()?.k) try { w.send(s); } catch {} }
  async fetch() {
    if (this.ctx.getWebSockets().length >= 48) return json({ error: "Oda dolu." }, 429);
    const p = new WebSocketPair(); this.ctx.acceptWebSocket(p[1]); return new Response(null, { status: 101, webSocket: p[0] });
  }
  /** Telefona giden görüntü. Hesap kimlikleri asla gönderilmez; herkes birbirini yalnızca sıra numarasıyla bilir. */
  gorunum(k) {
    const r = this.r, S = r.S, t = now(), oy = r.faz === "lobi" ? r.uye : r.oy;
    return { t: "durum", taslar: oy.find((u) => u.k === k && !u.cikti)?.taslar ?? [], code: r.code, faz: r.faz, hizli: r.hizli, n: r.n, opts: r.opts, tur: r.tur ? { kod: r.tur.kod, tur: r.tur.tur } : null, sonra: r.faz === "oyun" && r.sonAn ? Math.max(0, r.sonAn - t) : null, host: oy.findIndex((u) => u.k === r.host), ben: oy.findIndex((u) => u.k === k && !u.cikti), oy: oy.map((u) => ({ ad: u.ad, pid: u.pid ?? null, eq: { ...(u.eq ?? {}), tas: u.tas ?? "klasik" }, sev: u.sev ?? null, bot: !!u.bot || !!u.cikti, var: !!u.bot || this.bagli(u.k), uzak: !u.bot && !u.cikti && (u.bos ?? 0) >= UZAK, padl: u.padl ?? [], ...(r.opts.iddia && r.faz === "lobi" ? { varim: u.k === r.host || !!u.varim } : {}), ...(r.opts.kart ? { kart: u.kart ?? "tekrar" } : {}), ...(u.oz && r.mac ? { oz: u.oz } : {}) })), izl: this.izleyen().length, pot: r.pot ? r.pot.n * r.pot.k.length : null, skor: r.opts.rov > 1 && r.skor && oy ? oy.map((u) => r.skor[anahtar(u)] ?? 0) : null, seriKalan: r.faz === "bitti" && r.seriAt ? Math.max(0, r.seriAt - t) : null, S: S ? gizle(S, oy.findIndex((u) => u.k === k && !u.cikti)) : null, mac: r.mac ?? null, kalan: r.faz === "oyun" ? Math.max(0, r.son - t) : r.faz === "lobi" && r.hizli ? Math.max(0, r.bit - t) : 0, sonuc: r.faz === "bitti" ? { ...r.sonuc, ben: r.sonuc.odul?.[k] ?? null, odul: undefined } : null };
  }
  durum() { for (const w of this.ctx.getWebSockets()) { const k = w.deserializeAttachment()?.k; if (k) this.yolla(w, this.gorunum(k)); } }
  liste() {
    const r = this.r, v = r.faz === "lobi" && r.uye.length && !r.opts.gizli && !r.tur ? { title: r.uye.find((u) => u.k === r.host)?.ad ?? "Oda", n: r.uye.length, en: r.hizli ? r.opts.kisi : KISI_EN, mode: r.hizli && r.opts.hizm ? "hizm" : r.opts.mode, hizli: r.hizli } : null, s = JSON.stringify(v);
    if (s === this.listede || (!v && !this.listede)) return; this.listede = s; if (!v) this.listede = null; this.ctx.waitUntil(this.arena.kizListe(r.code, v).catch(() => { this.listede = ""; }));
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 16_000) return ws.close(1009, "büyük"); let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== "object" || (raw.length > 1000 && m.t !== "rtc")) return;
    await this.serial(() => this.mesaj(ws, m));
  }
  webSocketClose(ws, c) { try { ws.close(c === 1005 || c === 1006 ? 1000 : c); } catch {} return this.serial(() => this.koptu(ws)); }
  webSocketError(ws) { return this.serial(() => this.koptu(ws)); }
  async koptu(ws) {
    const r = this.r, k = ws.deserializeAttachment()?.k; if (!r || !k) return; if (ws.deserializeAttachment().iz) { ws.serializeAttachment(null); return this.durum(); } if (ws.deserializeAttachment().v) this.konusYay(ws); if (this.bagli(k, ws)) return; ws.serializeAttachment(null);
    if (r.faz === "lobi") { const u = r.uye.find((x) => x.k === k); if (u) u.kopuk = now(); this.durum(); await this.yaz(true); return this.ctx.storage.setAlarm(now() + 15_000); }
    const o = r.oy.find((x) => x.k === k); if (o) o.kopuk = now(); if (!r.oy.some((x) => !x.bot && !x.cikti && this.bagli(x.k))) r.issiz = now(); this.durum(); this.kur(); await this.yaz(true);
  }
  /* ---------- sesli sohbet: sunucu sesi duymaz, yalnızca telefonları tanıştırır ---------- */
  konusan(haric) { return this.ctx.getWebSockets().filter((w) => w !== haric && w.readyState === WebSocket.OPEN && w.deserializeAttachment()?.v); }
  konusYay(haric) {
    const r = this.r; if (!r) return; const oy = r.faz === "lobi" ? r.uye : r.oy, l = r.opts.konus ? this.konusan(haric).map((w) => { const a = w.deserializeAttachment(); return { s: a.v, id: oy.findIndex((u) => u.k === a.k), k: a.m ? 1 : 0 }; }) : [];
    for (const w of this.ctx.getWebSockets()) { const a = w !== haric && w.deserializeAttachment(); if (a?.k) this.yolla(w, { t: "konus", l, ben: l.some((x) => x.s === a.v) ? a.v : null }); }
  }
  konusMesaj(ws, m) {
    const a = ws.deserializeAttachment(); if (!this.r.opts.konus) return;
    if (m.t === "konus") { if (m.on && !a.v && this.konusan().length >= KONUS_EN) return this.yolla(ws, { t: "hata", m: "Sesli sohbet dolu." }); ws.serializeAttachment({ ...a, v: m.on ? a.v || crypto.randomUUID().slice(0, 12) : undefined, m: m.on && m.k ? 1 : 0 }); return this.konusYay(); }
    const to = this.konusan(ws).find((w) => w.deserializeAttachment().v === m.to), dk = Math.floor(now() / 60_000); if (!a.v || !to || !m.d || typeof m.d !== "object") return;
    this.rtc ??= new Map(); const n = this.rtc.get(a.v), s = n?.dk === dk ? n.n + 1 : 1; if (s > 600) return; if (this.rtc.size > 200) this.rtc.clear(); this.rtc.set(a.v, { dk, n: s }); this.yolla(to, { t: "rtc", from: a.v, d: { s: m.d.s, c: m.d.c } });
  }
  async cikar(k) {
    const r = this.r; if (r.faz === "lobi") { r.uye = r.uye.filter((u) => u.k !== k); if (r.host === k) r.host = r.uye[0]?.k ?? null; if (!r.uye.length) return this.sil(); this.durum(); this.liste(); this.kur(); return this.yaz(true); }
    const o = r.oy.find((x) => x.k === k && !x.cikti); if (!o) return; o.cikti = true; o.ad0 = o.ad; if (r.host === k) r.host = r.oy.find((x) => !x.bot && !x.cikti)?.k ?? null;
    if (!r.oy.some((x) => !x.bot && !x.cikti)) return this.sil(); if (r.faz === "oyun") this.yerYaz(r.code, r.opts.izle ? r.oy.filter((x) => !x.bot && !x.cikti).map((x) => x.pid) : []); this.durum(); this.kur(); await this.yaz(true);
  }

  async mesaj(ws, m) {
    const r = this.r;
    if (m.t === "hello") {
      if (!TOKEN.test(m.token ?? "")) return ws.close(4001, "kimlik"); if (!r) return ws.close(4004, "oda yok"); const k = m.token;
      if (m.izle && !(r.faz === "lobi" ? r.uye : r.oy).some((x) => x.k === k && !x.cikti)) { if (!r.opts.izle && !r.tur) return ws.close(4005, "kapalı"); if (this.izleyen().length >= IZL_EN) return ws.close(4003, "dolu"); ws.serializeAttachment({ k, iz: 1 }); return this.durum(); }
      const g = await this.arena.kizGiren(k);
      if (r.faz === "lobi" && !r.uye.some((u) => u.k === k)) { if (r.mac && r.uye.length) return ws.close(4003, "dolu"); if (r.tur && !r.tur.oy.some((o) => o.k === k)) return ws.close(4003, "turnuva"); if (r.uye.length >= (r.hizli ? r.opts.kisi : KISI_EN)) return ws.close(4003, "dolu"); r.uye.push({ k }); r.host ??= k; if (!r.hizli) { r.opts.kisi = Math.max(r.opts.kisi, r.uye.length); if (r.opts.kisi % 2 || r.opts.kisi < 4) r.opts.team = false; } }
      const o = (r.faz === "lobi" ? r.uye : r.oy).find((x) => x.k === k && !x.cikti); if (!o) return ws.close(4003, "sürüyor"); ws.serializeAttachment({ k }); this.giy(o, g); Object.assign(o, { kopuk: 0, bos: 0 }); r.issiz = 0;
      if (r.faz === "lobi" && r.hizli && r.uye.length >= (r.tur ? r.tur.oy.filter((o) => o.k).length : r.opts.kisi)) r.bit = Math.min(r.bit, now() + 2500);
      if (r.mac && r.faz === "lobi") { this.basla(); return this.yaz(true); }
      this.durum(); this.liste(); this.kur(); if (r.opts.konus) this.konusYay(); return this.yaz(true);
    }
    const k = ws.deserializeAttachment()?.k; if (!k || !r) return; const hata = (x) => this.yolla(ws, { t: "hata", m: x });
    // İzleyen hiçbir şeye karışamaz; yalnızca çıkabilir ya da durumu yeniden isteyebilir.
    if (ws.deserializeAttachment().iz) { if (m.t === "cik") { ws.serializeAttachment(null); try { ws.close(4000, "çıktı"); } catch {} return this.durum(); } if (m.t === "yenile") this.yolla(ws, this.gorunum(k)); return; }
    if (m.t === "gizli") { ws.serializeAttachment({ ...ws.deserializeAttachment(), g: m.on ? 1 : 0 }); if (m.on) this.cagirBak(); return; }
    if (m.t === "konus" || m.t === "rtc") return this.konusMesaj(ws, m);
    if (m.t === "cik") { if (ws.deserializeAttachment().v) this.konusYay(ws); ws.serializeAttachment(null); try { ws.close(4000, "çıktı"); } catch {} return this.cikar(k); }
    if (r.faz === "oyun" && m.t !== "yenile") this.uyan(k);
    if (m.t === "soz") { const oy = r.faz === "lobi" ? r.uye : r.oy, i = oy.findIndex((u) => u.k === k && !u.cikti); if (i < 0 || !SOZ.includes(m.x) || now() - (oy[i].soz ?? 0) < 1200) return; oy[i].soz = now(); return this.hepsi({ t: "soz", i, x: m.x }); }
    // Kıran ve kırılan, kırmadan hemen sonra birer hazır laf söyleyebilir.
    if (m.t === "laf") { const i = r.oy?.findIndex((u) => u.k === k && !u.cikti) ?? -1, L = r.laf; if (i < 0 || !L || now() - L.at > LAF_SURE) return; const ne = i === L.t ? "kir" : i === L.q ? "kiril" : null; if (!ne || L.dedi.includes(i) || !LAF[ne].some((x) => x[0] === m.x)) return; L.dedi.push(i); return this.hepsi({ t: "laf", i, ne, x: m.x }); }
    if (m.t === "macbitir") { if (!r.mac || r.faz !== "oyun" || gidis(bolum(r.mac.n), r.oy[0].oz) !== true) return; kapat(r.S); r.macErken = true; await this.bitir(); r.faz = "bitti"; r.n++; this.durum(); this.kur(); return this.yaz(true); }
    if (m.t === "yenile") { const o = (r.faz === "lobi" ? r.uye : r.oy).find((u) => u.k === k); if (o) { const kim = this.giy(o, await this.arena.kizGiren(k)); if (kim) hata(`Bu piyon masada ${kim} adlı oyuncuda. Bu maçta eski piyonunla oynarsın.`); } return this.durum(); }
    if (m.t === "tas") { const u = r.faz === "lobi" && r.uye.find((x) => x.k === k), o = u && u.taslar?.includes(m.x) && this.kimde(m.x, u); if (!u || !u.taslar?.includes(m.x)) return; if (o) return hata(`Bu piyon ${o.ad} adlı oyuncuda, başka birini seç.`); u.tas = m.x; u.elle = true; this.durum(); return this.yaz(true); }
    if (m.t === "kartsec") { const u = r.faz === "lobi" && r.uye.find((x) => x.k === k); if (!u || !Object.hasOwn(KART, m.x)) return; u.kart = m.x; this.durum(); return this.yaz(true); }
    if (m.t === "ayar") {
      if (r.faz !== "lobi" || r.host !== k || r.hizli || r.mac) return; const o = r.opts, s = m.s ?? {};
      if (Object.hasOwn(SEAT, s.kisi) && Number.isInteger(s.kisi)) o.kisi = Math.max(s.kisi, r.uye.length); if (["klasik", "surpriz"].includes(s.mode)) o.mode = s.mode;
      if ([1, 2, 4].includes(s.tas)) o.tas = s.tas;
      if ([0, 5, 15].includes(s.sure)) o.sure = s.sure; if ([1, 2, 3].includes(s.rov)) { o.rov = s.rov; if (s.rov > 1) o.iddia = 0; } if ([0, 1, 2].includes(s.zor)) o.zor = s.zor;
      // Tutar değişince herkes yeniden kabul eder. İddia tek maç içindir, seriyle birlikte olmaz.
      if (IDDIA.includes(s.iddia) && s.iddia !== o.iddia) { o.iddia = s.iddia; if (s.iddia) o.rov = 1; for (const u of r.uye) u.varim = false; }
      // Hızlı mod 5 dakikalık sınırla gelir; kapatılınca sınır da kalkar.
      if (typeof s.hizm === "boolean") { o.hizm = s.hizm; if (s.hizm) o.sure = 5; else if (o.sure === 5) o.sure = 0; }
      const sesli = o.konus; for (const a of ["team", "bot", "gizli", "konus", "kart", "izle", ...EK.map((x) => x[0]), ...MOD.map((x) => x[0])]) if (typeof s[a] === "boolean") o[a] = s[a];
      if (s.team === true) o.kisi = o.kisi > 4 ? 6 : 4; else if (o.kisi !== 4 && o.kisi !== 6) o.team = false; if (sesli && !o.konus) for (const w of this.konusan()) w.serializeAttachment({ ...w.deserializeAttachment(), v: undefined }); if (sesli !== o.konus) this.konusYay(); this.durum(); this.liste(); return this.yaz(true);
    }
    if (m.t === "basla") { if (r.faz !== "lobi" || r.host !== k || r.hizli) return; const e = this.olmaz() || (r.opts.iddia ? await this.iddiaTopla() : null); if (e) return hata(e); r.skor = {}; this.basla(); return this.yaz(true); }
    if (m.t === "varim") { const u = r.faz === "lobi" && r.opts.iddia && m.n === r.opts.iddia && r.uye.find((x) => x.k === k); if (!u) return; u.varim = !!m.on; this.durum(); return this.yaz(true); }
    if (m.t === "tekrar") { if (r.faz !== "bitti" || r.tur) return; if (r.mac) { await this.lobiye(k, true); this.basla(); return this.yaz(true); } if (r.seriAt) { r.hazir = [...new Set([...(r.hazir ?? []), k])]; if (r.oy.every((o) => o.bot || o.cikti || !this.bagli(o.k) || r.hazir.includes(o.k))) { r.seriAt = now() + 200; this.kur(); } return; } return this.lobiye(k); }
    if (r.faz !== "oyun") return;
    // Hamle isteği: doğru oyuncu, doğru aşama ve ekrandaki son durum olmalı. Tekrarlanan ya da geç kalan istek işlenmez.
    const S = r.S, me = r.oy.findIndex((u) => u.k === k && !u.cikti); if (me < 0 || S.turn !== me || m.n !== r.n) return this.yolla(ws, this.gorunum(k));
    if (m.t === "kart" && kartOlur(S)) return this.kartOyna(); if (m.t === "yet" && yetOlur(S)) return this.yetOyna(); if (m.t === "zar" && S.phase === "roll") return this.at(); if (m.t === "oyna" && S.phase === "move") return this.oyna(m.i, ws); if (m.t === "sec" && S.phase === "pick") return this.sec(m.q, m.i, ws);
    this.yolla(ws, this.gorunum(k));
  }

  /* ---------- maç ---------- */
  async lobiye(k, sessiz) {
    const r = this.r; if (r.hizli) return; r.uye = r.oy.filter((u) => !u.bot && !u.cikti && this.bagli(u.k)).map(({ k, ad, pid, eq, sev, taslar, tas, ist, elle, kart, padl }) => ({ k, ad, pid, eq, sev, taslar, tas, ist, elle, kart, padl })); if (!r.uye.some((u) => u.k === r.host)) r.host = k;
    r.faz = "lobi"; r.S = null; r.oy = null; r.sonuc = null; r.seriAt = 0; r.n++; if (sessiz) return; this.durum(); this.konusYay(); this.liste(); await this.yaz(true);
  }
  say_() { return this.r.opts.bot ? this.r.opts.kisi : this.r.uye.length; }
  olmaz() { const o = this.r.opts, n = this.say_(); return n < 2 ? "Başlamak için en az iki oyuncu gerekir. Bir arkadaşını çağır ya da botları aç." : o.team && n !== 4 && n !== 6 ? "Takım oyunu için dört ya da altı oyuncu gerekir." : null; }
  /* ---------- iddialı masa: herkes aynı tutarı koyar, gerçek oyuncular içinde en önde bitiren hepsini alır ---------- */
  async iddiaTopla() {
    const r = this.r, n = r.opts.iddia; if (r.uye.length < 2) return "İddialı masa için en az iki gerçek oyuncu gerekir."; const yok = r.uye.filter((u) => u.k !== r.host && !u.varim); if (yok.length) return `${yok.map((u) => u.ad).join(", ")} iddiayı henüz kabul etmedi.`;
    const id = `${r.code}-${now().toString(36)}`, k = r.uye.map((u) => u.k), x = await this.arena.kizPotAl(id, k, n); if (x.error) return x.error; r.pot = { id, n, k }; return null;
  }
  /** Ortadaki para bir kez dağıtılır. Alacak kimse kalmadıysa herkese geri döner. */
  async potVer(rows = [], takim = false) {
    const r = this.r, P = r.pot; if (!P) return null; r.pot = null; const top = P.n * P.k.length, hak = rows.filter((x) => P.k.includes(x.k)).sort((a, b) => a.sira - b.sira), al = !hak.length ? P.k : takim ? hak.filter((x) => x.kazandi === hak[0].kazandi).map((x) => x.k) : [hak[0].k];
    try { await this.arena.kizPotVer(P.id, al, top); } catch (e) { console.error("iddia", e); } return { n: top, pay: Math.floor(top / al.length), iade: !hak.length, kim: (r.oy ?? []).flatMap((o, t) => (al.includes(o.k) ? [t] : [])) };
  }
  basla() {
    const r = this.r, o = r.opts, say = this.say_(), e = this.olmaz(); if (e) return e;
    if (r.tur) r.oy = r.tur.oy.map((o) => { const u = !o.bot && r.uye.find((x) => x.k === o.k); return { ...o, ...(u || {}), eq: (u || o).eq ?? {}, tl: 0, say: {}, kopuk: o.bot || u ? 0 : now() - KOPUK }; }); else r.oy = r.uye.map((u) => ({ ...u, tl: 0, say: {} })); for (let i = 0; r.oy.length < say; i++) r.oy.push(r.mac ? this.rakip(i) : { k: null, bot: true, ad: BOTLAR[i], eq: {} }); for (const u of r.oy) u.oz = { zar: 0, top: 0, alti: 0, pas: 0, kir: 0, kiril: 0, tuzak: 0, dondu: 0, el: 0, kral: 0, teslim: 0 }; r.laf = null; r.macErken = false;
    // Yetenekli maçta botlar da masada boşta olan bir piyonla oynar.
    if (o.yet && !r.mac) for (const u of r.oy) if (u.bot && !r.tur) { const l = BOT_TAS.filter((x) => !r.oy.some((v) => v.tas === x)); u.tas = l[Math.floor(rnd() * l.length)]; }
    // Odaya hiç gelmeyen turnuva oyuncusunun piyonu da masadakilerle çakışmasın.
    r.oy.forEach((u, i) => { if (!u.bot && u.tas === undefined) { const x = u.eq?.tas ?? "klasik"; u.tas = x !== "klasik" && r.oy.some((v, j) => j !== i && v.tas === x) ? "klasik" : x; } });
    // İlk sırayı en yüksek zar belirler; eşit kalanlar yeniden atar.
    let c = r.oy.map((_, i) => i), z; const ilk = r.oy.map(() => 0); do { z = c.map((i) => (ilk[i] = zar())); const mx = Math.max(...z); c = c.filter((_, j) => z[j] === mx); } while (c.length > 1);
    if (r.mac) { ilk.fill(0); c[0] = 0; r.S = bolumKur(r.mac.n, (t) => yetenek(t ?? r.oy[0].tas), rnd); } else r.S = newGame(SEAT[say].map((seat, i) => ({ seat, kart: o.kart ? r.oy[i].kart ?? (r.oy[i].bot ? Object.keys(KART)[Math.floor(rnd() * 4)] : "tekrar") : null, yet: o.yet ? yetenek(r.oy[i].tas) : null, yetn: o.yet ? 1 : 0 })), { mode: o.mode, team: o.team, quick: o.tas === 1, tas: o.tas, three6: true, ...Object.fromEntries([...EK, ...MOD].map(([k]) => [k, !!o[k]])) }, c[0], rnd);
    r.faz = "oyun"; r.sureBitti = false; r.no++; r.gid = `${r.code}-${now().toString(36)}-${r.no}`; r.n++; r.bas = now(); r.bosta = now() + 3200; r.son = r.bosta + this.sure(); r.cag = {}; r.seriAt = 0; r.hazir = []; r.ilk = ilk; r.ilkO = c[0]; r.sonAn = o.sure ? r.bosta + o.sure * 60_000 : 0; r.sonuc = null; this.durum(); if (!r.mac) this.hepsi({ t: "ilk", z: ilk, kim: c[0] }); if (o.konus) this.konusYay(); this.liste(); if (o.izle || r.tur) this.yerYaz(r.code, r.oy.filter((x) => !x.bot).map((x) => x.pid)); this.kur(); return null;
  }
  sure() { return this.r.opts.hizm ? SURE_HIZ : SURE; }
  /** Sırası gelen oyuncu ekranda değilse telefonuna haber gider; giderse o tur süresi dolana kadar beklenir. Maç başına en çok üç kez. */
  cagirBak() {
    const r = this.r, o = r?.faz === "oyun" && r.S.phase !== "over" && r.oy[r.S.turn]; if (!o || o.bot || o.cikti) return; const w = this.ctx.getWebSockets().map((w) => w.readyState === WebSocket.OPEN && w.deserializeAttachment()).filter((a) => a && a.k === o.k && !a.iz); if (w.some((a) => !a.g)) return;
    const c = ((r.cag ??= {})[o.pid] ??= { n: 0, at: 0 }), t = now(); if (c.n >= 3 || t - c.at < 60_000) return; c.n++; c.at = t; const n = r.n;
    this.ctx.waitUntil(this.arena.kizCagir(o.k, r.code).then((ok) => ok && this.serial(() => { if (this.r === r && r.n === n && r.faz === "oyun") { o.bekle = n; this.kur(); } })).catch(() => {}));
  }
  /** Sıradaki oyuncunun yerine ne zaman oynanacağı: bot hemen, kopan oyuncu birkaç saniye sonra, diğerleri süre dolunca. */
  isAt() { const r = this.r, o = r.oy[r.S.turn]; if (o.bot || o.cikti) return r.bosta + 550; if (o.bekle === r.n) return r.son + 900; if (o.kopuk && !this.bagli(o.k)) return Math.min(r.son, Math.max(r.bosta + 550, o.kopuk + (now() - o.kopuk > UZUN ? 0 : KOPUK))); if ((o.bos ?? 0) >= UZAK) return Math.min(r.son + 900, r.bosta + 2500); return r.son + 900; }
  /** Üst üste iki hakkını kaçıran oyuncu uzakta sayılır: masayı 20 saniye bekletmez. Ekrana dokunduğu an yeniden kendisi oynar. */
  uyan(k) { const o = this.r.oy.find((u) => u.k === k && !u.cikti); if (!o?.bos) return; const uzakti = o.bos >= UZAK; o.bos = 0; if (uzakti) { if (this.r.oy[this.r.S.turn] === o) this.r.son = Math.max(this.r.son, now() + 8000); this.durum(); this.kur(); } }
  async zaman() {
    const r = this.r; if (!r) return; if (r.faz === "lobi") { if (r.tur) return now() >= r.bit - 50 ? this.turBasla() : this.kur(); if (r.hizli && r.uye.length && now() >= r.bit - 50) { this.basla(); await this.yaz(true); } else this.kur(); return; }
    if (r.faz === "bitti" && r.seriAt) return now() >= r.seriAt - 50 ? this.seriDevam() : this.kur();
    if (r.faz !== "oyun") return; if (now() < this.isAt() - 30) return this.kur(); if (r.issiz && now() - r.issiz > TERK) return this.sil();
    const S = r.S, o = r.oy[S.turn]; if (!o.bot && !o.cikti && this.bagli(o.k)) { o.bos = (o.bos ?? 0) + 1; if (o.bos === UZAK) this.durum(); }
    if ((o.bot || o.cikti) && kartOlur(S) && (S.players[S.turn].kart === "tekrar" ? S.die < 3 && rnd() < .4 : rnd() < .15)) return this.kartOyna();
    const zor = o.bot || o.cikti ? o.zor ?? r.opts.zor ?? 2 : 2; if ((o.bot || o.cikti) && botYet(S, zor, rnd)) return this.yetOyna(); if (S.phase === "roll") return this.at(); if (S.phase === "pick") { const x = botTarget(S, zor); return this.sec(x.q, x.i); } return this.oyna(botPick(S, zor));
  }
  say(t, x, n = 1) { const o = this.r.oy[t]; if (!o.bot && !o.cikti) o.say[x] = (o.say[x] ?? 0) + n; }
  async yay(e) {
    const r = this.r, S = r.S, t = now(); r.n++;
    // Gerçek oyuncuların hepsi bitirdiyse botların kendi arasındaki yarışı beklenmez.
    if (S.phase !== "over" && !S.opts.team && S.rank.length && r.oy.every((o, i) => o.bot || o.cikti || S.rank.includes(i))) kapat(S);
    // Süre dolunca başlanan tur bitirilir ki herkes eşit sayıda oynamış olsun; sonra en ilerideki kazanır.
    if (r.sonAn && t >= r.sonAn && S.phase === "roll" && S.turn !== e.t) { const N = S.players.length, x = (q) => (q - r.ilkO + N) % N; if (x(S.turn) <= x(e.t)) { r.sureBitti = true; kapat(S); } }
    const oz = r.oy[e.t]?.oz; if (oz && S.turn !== e.t) oz.el++;
    if (r.mac && S.phase !== "over" && (gidis(bolum(r.mac.n), r.oy[0].oz) === false || kralKacti(bolum(r.mac.n), r.oy[0].oz, S))) { r.macErken = true; kapat(S, 1); }
    r.bosta = Math.max(t, r.bosta - 400) + olaySure(e); r.son = r.bosta + (S.phase === "pick" ? SURE_SEC + 700 : this.sure()); if (S.phase === "over") await this.bitir();
    this.olayYay({ t: "olay", n: r.n, e, S, kalan: r.son - t, ...(r.mac ? { z: r.oy[0].oz } : {}) });
    if (S.phase !== "over" && olayVar(S)) { const o = olayYap(S, rnd); if (o) return this.yay({ t: S.turn, ...o }); }
    if (S.phase === "over") { r.faz = "bitti"; this.durum(); if (r.tur) await this.turBildir(S.rank[0]); this.yerYaz(r.code, []); this.kur(); return this.yaz(true); }
    this.kur(); await this.yaz(false);
  }
  /** Kırılan piyonları sayar, kral ödülünü ve laf hakkını verir. */
  kirdi(t, x) { const r = this.r, oz = (q, a) => { const z = r.oy[q].oz; if (z) z[a] = (z[a] ?? 0) + 1; }; for (const c of [x.cap, x.boost?.cap, x.gecit?.cap]) if (c) { r.laf = { t, q: c.q, at: now() + olaySure({ from: x.from ?? 0, to: x.to ?? 0 }), dedi: [] }; const sz = (l, o) => (r.oy[o].bot && rnd() < .4 ? l[Math.floor(rnd() * l.length)][0] : undefined), a = sz(LAF.kir, t), b = sz(LAF.kiril, c.q); if (a) c.laf = a; else if (b) c.lafq = b; if (c.kac != null) continue; this.say(t, "kir"); oz(t, "kir"); oz(c.q, "kiril"); if (c.kral) { oz(t, "kral"); r.oy[t].tl = (r.oy[t].tl ?? 0) + KRAL_TL; } } if (x.teslim) { oz(t, "teslim"); r.oy[t].tl = (r.oy[t].tl ?? 0) + SANDIK_TL; } }
  yetOyna() { const S = this.r.S, t = S.turn, x = yetKullan(S); if (!x) return; this.kirdi(t, x); return this.yay({ k: "yet", t, ...x }); }
  at() { const S = this.r.S, t = S.turn, d = S.iki ? Math.max(zar(), zar()) : zar(); if (d === 6) this.say(t, "alti"); const x = roll(S, d), z = this.r.oy[t].oz; if (z) { z.zar++; z.top += d; if (d === 6) z.alti++; if (x === "pass") z.pas++; } return this.yay({ k: "zar", t, d, r: x }); }
  kartOyna() { const S = this.r.S, t = S.turn, x = kart(S); return x && this.yay({ k: "kart", t, ...x }); }
  oyna(i, ws) {
    const S = this.r.S, t = S.turn, x = move(S, i, rnd); if (!x) return ws && this.yolla(ws, this.gorunum(ws.deserializeAttachment().k));
    const oz = (q, a) => { const z = this.r.oy[q].oz; if (z) z[a]++; }; this.kirdi(t, x); if (x.fall != null) oz(t, "tuzak"); if ((x.boost?.to ?? x.to) >= uz(S) && x.from < uz(S)) this.say(t, "hedef"); if (x.tile === "sandik") { this.say(t, "sandik"); if (x.chest.k === "tl") this.r.oy[t].tl = (this.r.oy[t].tl ?? 0) + x.chest.n; }
    return this.yay({ k: "oyna", t, ...x });
  }
  sec(q, i, ws) { const S = this.r.S, t = S.turn, x = targets(S).some((y) => y.q === q && y.i === i) && choose(S, q, i); if (!x) return ws && this.yolla(ws, this.gorunum(ws.deserializeAttachment().k)); if (x.k === "buz") { this.say(t, "buz"); const z = this.r.oy[q].oz; if (z) z.dondu++; } return this.yay({ ...x, tip: x.k, k: "sec", t }); }
  async bitir() {
    const r = this.r, S = r.S, kaz = (t) => t === S.rank[0] || mate(S, S.rank[0], t);
    // Bir dakikadan uzun süredir dönmeyen oyuncu ödül almaz.
    const rows = r.oy.flatMap((o, t) => (o.bot || o.cikti || (!this.bagli(o.k) && now() - (o.kopuk || 0) > UZUN) ? [] : [{ k: o.k, sira: S.rank.indexOf(t), kazandi: kaz(t), takim: !!S.opts.team, tl: o.tl, say: o.say }]));
    // Maçı bırakan ya da geri dönmeyen gerçek oyuncu ödül almaz, lig puanı da düşer.
    const kacan = r.oy.flatMap((o) => (!o.bot && o.k && !rows.some((x) => x.k === o.k) ? [o.k] : [])), pot = await this.potVer(rows, !!S.opts.team);
    let odul = null; if (rows.length) try { odul = await this.arena.kizBitti(r.gid, rows, kacan); } catch (e) { console.error("odul", e); } r.sonuc = { sure: !!r.sureBitti, rank: S.rank, kazanan: S.rank.filter(kaz), odul, pot, sn: Math.round((now() - r.bas) / 1000), ozet: r.oy.map((o) => o.oz ?? null) };
    if (r.mac) { const o = r.oy[0], b = bolum(r.mac.n), w = !r.macErken && S.rank[0] === 0, y = o.cikti ? 0 : yildizla(b, o.oz, w); let x = null; if (y) try { x = await this.arena.kizMacera(o.k, r.gid, r.mac.n, y); } catch (e) { console.error("macera", e); } r.sonuc.mac = { n: r.mac.n, y, z: o.oz, w, ...(x ?? {}) }; r.sonuc.kazanan = y ? [0] : S.rank.filter((t) => t).slice(0, 1); }
    if (r.opts.rov > 1 && !r.tur) await this.seriSay(kaz, rows);
  }

  rakip(i) { const x = bolum(this.r.mac.n).rakip[i]; return { k: null, bot: true, ad: x.ad, tas: x.tas, zor: x.zor, eq: { zar: ["fildisi", "kirmizi", "siyah"][x.zor], ...(bolum(this.r.mac.n).patron && !i ? { evz: "hali", evk: "fener", evb: "sancak" } : {}) } }; }

  /* ---------- rövanş serisi ---------- */
  async seriSay(kaz, rows) {
    const r = this.r, sk = (r.skor ??= {}); r.oy.forEach((o, t) => { if (kaz(t)) sk[anahtar(o)] = (sk[anahtar(o)] ?? 0) + 1; }); const kim = r.oy.flatMap((o, t) => ((sk[anahtar(o)] ?? 0) >= r.opts.rov ? [t] : []));
    r.sonuc.seri = { hedef: r.opts.rov, skor: r.oy.map((o) => sk[anahtar(o)] ?? 0), kim }; if (!kim.length) { r.seriAt = now() + olaySure({ k: "oyna", from: 0, to: 6 }) + SERI_ARA; return; }
    if (rows.length > 1) try { r.sonuc.seri.tl = await this.arena.kizSeri(r.gid, rows.filter((x) => kim.some((t) => r.oy[t].k === x.k)).map((x) => x.k), r.opts.rov); } catch (e) { console.error("seri", e); } r.skor = null;
  }
  /** Seri sürüyorsa sıradaki maç kendiliğinden başlar. Biri ayrıldıysa seri orada biter. */
  async seriDevam() {
    const r = this.r; r.seriAt = 0; if (r.oy.some((o) => o.cikti || (!o.bot && !this.bagli(o.k)))) { r.skor = null; if (r.sonuc.seri) r.sonuc.seri.koptu = true; r.n++; this.durum(); return this.yaz(true); }
    await this.lobiye(r.host, true); this.basla(); await this.yaz(true);
  }
}
