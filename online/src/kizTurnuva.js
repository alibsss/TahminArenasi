import { DurableObject } from "cloudflare:workers";
import { HAFTA_KAT, HAFTA_KOD, haftaBas } from "../public/kizma/yol.js";
import { ABC, TOKEN, json, rnd } from "./kizma.js";

const now = () => Date.now(), ARA = 5000, UZUN_MAC = 18 * 60_000, BOS = 40 * 60_000, HAFTA = 7 * 864e5, DUY = 15 * 60_000, DUY_N = 20, HAFTA_EN = 64;
const ADLAR = ["Yaman", "Defne", "Kaya", "Nehir", "Poyraz", "Ada", "Toprak", "Mira", "Atlas", "Lale", "Demir", "Su", "Rüzgâr", "Derya", "Çınar", "Ece"].map((x) => "Bot " + x);

/** Eleme usulü turnuva: 8 ya da 16 kişi. Maçları Kizma odaları oynatır; burası eşleştirir, sonucu alır ve turu ilerletir. */
export class KizTurnuva extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.arena = env.ARENA.getByName("main"); this.sira = Promise.resolve();
    ctx.blockConcurrencyWhile(async () => { this.r = (await ctx.storage.get("tur")) ?? null; }); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  serial(f) { const p = this.sira.then(f); this.sira = p.catch((e) => console.error("turnuva", e)); return p; }
  async create(code, en) { if (this.r) return false; this.r = { code, en, faz: "lobi", host: null, uye: [], oy: [], turlar: [], sonraki: 0, at: now() }; await this.yaz(); return true; }
  /* ---------- haftanın turnuvası: cumartesi 21.00, herkese açık, kendiliğinden başlar ---------- */
  /** Sayfa her açıldığında çağrılır; sıradaki turnuva hazır değilse kurar. */
  haftaKur() { return this.serial(async () => { const bas = haftaBas(now()); if (this.r?.hafta >= bas) return; await this.haftaYeni(bas); }); }
  async haftaYeni(bas) { const e = this.r; this.r = { code: HAFTA_KOD, en: HAFTA_EN, faz: "lobi", hafta: bas, duy: 0, host: null, uye: [], oy: [], turlar: [], sonraki: 0, kayit: e?.kayit ?? [], onceki: e?.sampAd ?? e?.onceki ?? null, at: now() }; await this.yaz(); }
  haftaAn() { const r = this.r; return Math.max(now() + 100, r.duy < r.kayit.length ? Math.max(r.hafta - DUY, r.duy ? now() + 30_000 : 0) : r.hafta); }
  async haftaAlarm() {
    const r = this.r, t = now(); if (r.duy < r.kayit.length && t >= r.hafta - DUY - 100 && t < r.hafta) { const l = r.kayit.slice(r.duy, r.duy + DUY_N); r.duy += DUY_N; await this.ctx.storage.put("tur", r); try { await this.arena.kizHaftaDuyur(l); } catch (e) { console.error("duyuru", e); } }
    const n = r.uye.length; r.uye = r.uye.filter((u) => this.bagli(u.k)); if (r.uye.length !== n) this.durum();
    if (t >= r.hafta - 100) { if (!r.uye.length) return this.haftaYeni(r.hafta + HAFTA); r.en = 8; while (r.en < r.uye.length) r.en *= 2; return this.basla(); } await this.yaz();
  }

  async yaz() { const r = this.r; r.at = now(); await this.ctx.storage.put("tur", r); await this.ctx.storage.setAlarm(r.hafta && r.faz === "lobi" ? this.haftaAn() : r.sonraki || now() + (r.faz === "oyun" ? 60_000 : BOS)); }
  async sil() { const c = this.r?.code; this.r = null; await this.ctx.storage.deleteAll(); await this.ctx.storage.deleteAlarm(); if (c) await this.arena.kizListe(c, null); }

  async fetch() { if (this.ctx.getWebSockets().length >= 100) return json({ error: "Turnuva dolu." }, 429); const p = new WebSocketPair(); this.ctx.acceptWebSocket(p[1]); return new Response(null, { status: 101, webSocket: p[0] }); }
  bagli(k, haric) { return this.ctx.getWebSockets().some((w) => w !== haric && w.readyState === WebSocket.OPEN && w.deserializeAttachment()?.k === k); }
  yolla(w, m) { try { w.send(JSON.stringify(m)); } catch {} }
  /** Hesap kimlikleri gönderilmez. macim: bu oyuncunun şimdi oynaması gereken odanın kodu. */
  gorunum(k) {
    const r = this.r, oy = r.faz === "lobi" ? r.uye : r.oy, ben = oy.findIndex((u) => u.k === k), son = r.turlar.at(-1)?.find((m) => m.kod && m.kaz === null && (m.a === ben || m.b === ben));
    return { t: "turnuva", code: r.code, en: r.en, faz: r.faz, host: oy.findIndex((u) => u.k === r.host), ben, oy: oy.map((u) => ({ ad: u.ad, pid: u.pid ?? null, sev: u.sev ?? null, bot: !!u.bot })), hafta: r.hafta ? { kalan: Math.max(0, r.hafta - now()), kayitli: r.kayit.includes(k), onceki: r.onceki } : null, turlar: r.turlar.map((t) => t.map(({ a, b, kaz, kod }) => ({ a, b, kaz, kod: kaz === null ? kod : null }))), macim: ben >= 0 && son ? son.kod : null, kalan: r.sonraki ? Math.max(0, r.sonraki - now()) : 0, sampiyon: r.sampiyon ?? null, odul: r.odul?.[k] ?? null };
  }
  durum() { for (const w of this.ctx.getWebSockets()) { const k = w.deserializeAttachment()?.k; if (k) this.yolla(w, this.gorunum(k)); } }
  async liste() { const r = this.r; if (r.hafta) return; await this.arena.kizListe(r.code, r.faz === "lobi" && r.uye.length ? { title: r.uye.find((u) => u.k === r.host)?.ad ?? "Turnuva", n: r.uye.length, en: r.en, mode: "turnuva", hizli: false } : null); }

  async webSocketMessage(ws, raw) { if (typeof raw !== "string" || raw.length > 1000) return ws.close(1009, "büyük"); let m; try { m = JSON.parse(raw); } catch { return; } if (m && typeof m === "object") await this.serial(() => this.mesaj(ws, m)); }
  webSocketClose(ws, c) { try { ws.close(c === 1005 || c === 1006 ? 1000 : c); } catch {} return this.serial(() => this.koptu(ws)); }
  webSocketError(ws) { return this.serial(() => this.koptu(ws)); }
  async koptu(ws) {
    const r = this.r, k = ws.deserializeAttachment()?.k; if (!r || !k || this.bagli(k, ws)) return; ws.serializeAttachment(null);
    if (r.faz === "lobi") { const u = r.uye.find((x) => x.k === k); if (u) u.kopuk = now(); await this.ctx.storage.put("tur", r); await this.ctx.storage.setAlarm(now() + 20_000); }
  }
  async cikar(k) { const r = this.r; r.uye = r.uye.filter((u) => u.k !== k); if (r.host === k) r.host = r.uye[0]?.k ?? null; if (!r.uye.length && !r.hafta) return this.sil(); this.durum(); await this.liste(); await this.yaz(); }
  async mesaj(ws, m) {
    const r = this.r;
    if (m.t === "hello") {
      if (!TOKEN.test(m.token ?? "")) return ws.close(4001, "kimlik"); if (!r) return ws.close(4004, "yok"); const k = m.token, g = await this.arena.kizGiren(k);
      let u = (r.faz === "lobi" ? r.uye : r.oy).find((x) => x.k === k); if (!u && r.faz === "lobi") { if (r.uye.length >= r.en) return ws.close(4003, "dolu"); r.uye.push((u = { k })); if (!r.hafta) r.host ??= k; }
      if (!u && r.hafta) { ws.serializeAttachment({ k }); return this.yolla(ws, this.gorunum(k)); } if (!u) return ws.close(4003, "sürüyor"); Object.assign(u, g, { kopuk: 0 }); ws.serializeAttachment({ k }); this.durum(); if (r.faz === "lobi") await this.liste(); return this.yaz();
    }
    const k = ws.deserializeAttachment()?.k; if (!k || !r) return;
    if (m.t === "cik") { ws.serializeAttachment(null); try { ws.close(4000, "çıktı"); } catch {} if (r.faz === "lobi") return this.cikar(k); return; }
    if (m.t === "kayit" && r.hafta) { r.kayit = r.kayit.filter((x) => x !== k); if (m.on && r.kayit.length < 500) r.kayit.push(k); this.yolla(ws, this.gorunum(k)); return r.faz === "lobi" ? this.yaz() : this.ctx.storage.put("tur", r); }
    if (m.t === "basla" && r.faz === "lobi" && r.host === k) return this.basla();
  }

  /** Gerçek oyuncular tabloya aralıklı yerleşir; birbirleriyle olabildiğince geç karşılaşırlar. */
  async basla() {
    const r = this.r, N = r.en, bit = Math.log2(N), yer = Array.from({ length: N }, (_, i) => { let x = 0; for (let b = 0; b < bit; b++) if (i & (1 << b)) x |= 1 << (bit - 1 - b); return x; });
    const u = [...r.uye]; for (let i = u.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [u[i], u[j]] = [u[j], u[i]]; } const oy = Array(N).fill(null); u.forEach((x, i) => (oy[yer[i]] = { ...x })); let b = 0; r.oy = oy.map((x) => x ?? { bot: true, ad: ADLAR[b % ADLAR.length] + (b >= ADLAR.length ? ` ${Math.floor(b / ADLAR.length) + 1}` : ""), i: b++ });
    r.gercek = u.length; r.faz = "oyun"; r.gid = `${r.code}-${now().toString(36)}`; await this.liste(); await this.turAc(r.oy.map((_, i) => i));
  }
  async turAc(kalan) {
    const r = this.r, tur = r.turlar.length, l = []; for (let i = 0; i < kalan.length; i += 2) l.push({ a: kalan[i], b: kalan[i + 1], kaz: null, kod: null, at: now() }); r.turlar.push(l); r.sonraki = 0;
    for (const [i, m] of l.entries()) {
      const A = r.oy[m.a], B = r.oy[m.b]; if (A.bot && B.bot) { m.kaz = rnd() < .5 ? m.a : m.b; continue; }
      const oy = [A, B].map((o) => (o.bot ? { bot: true, k: null, ad: o.ad, eq: {} } : { k: o.k, ad: o.ad, pid: o.pid, eq: o.eq, sev: o.sev }));
      for (let d = 0; d < 6 && !m.kod; d++) { const c = Array.from({ length: 4 }, () => ABC[Math.floor(rnd() * ABC.length)]).join(""); if (await this.env.KIZMA.getByName(c).createMac(c, { kod: r.code, tur, i, oy })) m.kod = c; } if (!m.kod) m.kaz = A.bot ? m.b : m.a;
    }
    this.durum(); await this.yaz(); await this.ilerle();
  }
  /** Maç odası çağırır. w: kazananın maçtaki sırası (0 ya da 1), cikan: maçı bırakanlar. */
  macBitti(tur, i, w, cikan = []) {
    return this.serial(async () => {
      const r = this.r, m = r?.turlar[tur]?.[i]; if (!m || m.kaz !== null || r.faz !== "oyun") return; const kim = [m.a, m.b]; m.kaz = kim[w === 1 ? 1 : 0];
      kim.forEach((o, j) => { const u = r.oy[o]; if (cikan[j] && !u.bot) Object.assign(u, { bot: true, k0: u.k, k: null }); }); this.durum(); await this.ilerle();
    });
  }
  async ilerle() {
    const r = this.r, son = r.turlar.at(-1); if (son.some((m) => m.kaz === null)) return this.yaz(); if (son.length > 1) { r.sonraki = now() + ARA; this.durum(); return this.yaz(); }
    const f = son[0], ikinci = f.kaz === f.a ? f.b : f.a, yari = (r.turlar.at(-2) ?? []).map((m) => (m.kaz === m.a ? m.b : m.a)), rows = [[f.kaz, 0], [ikinci, 1], ...yari.map((x) => [x, 2])].filter(([x]) => !r.oy[x].bot).map(([x, sira]) => ({ k: r.oy[x].k, sira }));
    r.faz = "bitti"; r.sampiyon = f.kaz; r.sampAd = r.oy[f.kaz].ad; if (rows.length) try { r.odul = await this.arena.kizTurnuva(r.gid, rows, r.gercek, r.hafta ? HAFTA_KAT : 1); } catch (e) { console.error("odul", e); } this.durum(); await this.yaz();
  }
  async alarm() { await this.serial(async () => {
    const r = this.r; if (!r) return; const t = now(); if (r.hafta && r.faz === "lobi") return this.haftaAlarm();
    if (r.faz === "lobi") { for (const u of [...r.uye]) if (!this.bagli(u.k)) { await this.cikar(u.k); if (!this.r) return; } if (!r.uye.length) return this.sil(); return this.yaz(); }
    if (r.faz === "bitti") return this.ctx.getWebSockets().length && !(r.hafta && t > r.hafta + 2 * 36e5) ? this.yaz() : r.hafta ? this.haftaYeni(Math.max(haftaBas(t), r.hafta + HAFTA)) : this.sil();
    if (r.sonraki) { if (t < r.sonraki - 50) return this.yaz(); return this.turAc(r.turlar.at(-1).map((m) => m.kaz)); }
    // Sonucu hiç gelmeyen maç turnuvayı kilitlemesin.
    for (const m of r.turlar.at(-1)) if (m.kaz === null && t - m.at > UZUN_MAC) m.kaz = rnd() < .5 ? m.a : m.b; await this.ilerle();
  }); }
}
