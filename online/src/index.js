import { DurableObject } from "cloudflare:workers";
import BANK from "./questions.json";
import * as E from "./engine.js";
import { REACTIONS } from "../public/catalog.js";
import { trDay, carkOdul } from "../public/ilerleme.js";
import { yedekAkis } from "./yedek.js";
import { kizmaApi } from "./kizma.js";
export { Arena } from "./arena.js";
export { Kizma } from "./kizma.js";
export { KizTurnuva } from "./kizTurnuva.js";
export { Parti } from "./parti.js";
import { partiApi } from "./parti.js";
export { Kahve } from "./kahve.js";
import { kahveApi } from "./kahve.js";

const BY_ID = new Map(BANK.map((q) => [q.i, q]));
const CATS = [...new Set(BANK.filter((q) => !q.img && !q.ses).map((q) => q.c))].sort((a, b) => a.localeCompare(b, "tr"));
const ABC = "ABCDEFGHJKLMNPRSTUVYZ";                  // karışan harfler (I, O, Q, W, X) yok
const ROOM_TTL = 6 * 60 * 60 * 1000;                 // 6 saat boş kalan oda silinir
const GRACE = 1200;                                  // ağ gecikmesi payı
const KONUS_EN = 8;                                  // sesli sohbette en çok kişi: her telefon diğerlerine ayrı ayrı bağlanır
const TOKEN = /^[A-Za-z0-9_-]{20,64}$/;

const accKey = (tok, local) => (local ? `${tok}|${local}` : tok);
const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
const json = (d, status = 200) => Response.json(d, { status, headers: { "cache-control": "no-store" } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/api/meta") return json({ cats: CATS, count: BANK.length });
    if (url.pathname === "/api/rooms" && req.method === "POST") {
      const { token } = await req.json().catch(() => ({}));
      if (!TOKEN.test(token ?? "")) return json({ error: "Geçersiz istek." }, 400);
      for (let i = 0; i < 6; i++) {
        const code = Array.from({ length: 4 }, () => ABC[Math.floor(rng() * ABC.length)]).join("");
        if (await env.ROOMS.getByName(code).create(code, token)) return json({ code });
      }
      return json({ error: "Oda açılamadı, tekrar dene." }, 503);
    }
    if (url.pathname.startsWith("/api/kizma/")) return kizmaApi(req, env, url);
    if (url.pathname.startsWith("/api/parti/")) return partiApi(req, env, url);
    if (url.pathname.startsWith("/api/kahve/")) return kahveApi(req, env, url);
    const arena = env.ARENA.getByName("main");
    const foto = url.pathname.match(/^\/api\/foto\/([a-z0-9]{12})$/);
    if (foto) {
      const d = await arena.photo(foto[1]), x = d?.match(/^data:(image\/\w+);base64,(.+)$/);
      if (!x) return json({ error: "Yok" }, 404);
      return new Response(Uint8Array.from(atob(x[2]), (c) => c.charCodeAt(0)), { headers: { "content-type": x[1], "cache-control": "public, max-age=604800", "x-content-type-options": "nosniff" } });
    }
    if (url.pathname === "/api/anahtar") return json({ key: await arena.pushKey(url.origin.replace(/^http:/, "https:")) });
    if (url.pathname === "/api/sahip" || url.pathname === "/api/sahip/yedek") {
      // Anahtar yayın sırasında sahibin bilgisayarında üretilir; kaynak kodda yoktur.
      const key = req.headers.get("x-sahip") ?? ""; if (!env.SAHIP || key.length !== env.SAHIP.length || !crypto.subtle.timingSafeEqual(new TextEncoder().encode(key), new TextEncoder().encode(env.SAHIP))) return json({ error: "Bu sayfa yalnızca oyunun sahibine açık." }, 403);
      if (url.pathname.endsWith("/yedek")) return new Response(yedekAkis(arena), { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
      const b = req.method === "POST" ? (await req.json().catch(() => null)) ?? {} : {}, ben = req.headers.get("x-arena") ?? "";
      const h = await arena.sahipHesap(b, TOKEN.test(ben) ? ben : "");
      const ge = h.error ? h : await arena.sahipGece(b), on = ge.error ? ge : await arena.sahipOneri(b, CATS);
      return json(on.error ? on : { ...(await arena.sahip(b)), hesap: h, gece: ge, oneri: on }, on.error ? 400 : 200);
    }
    if (url.pathname === "/api/odalar") return json({ rooms: await arena.rooms() });
    if (url.pathname === "/api/liderlik") return json(await arena.board());
    if (url.pathname.startsWith("/api/giris/")) {
      const tok = req.headers.get("x-arena"); if (req.method !== "POST" || !TOKEN.test(tok ?? "")) return json({ error: "Geçersiz istek." }, 400);
      const raw = await req.text(); if (raw.length > 4000) return json({ error: "Geçersiz istek." }, 413);
      let b; try { b = JSON.parse(raw); } catch {} if (!b || typeof b !== "object") return json({ error: "Geçersiz istek." }, 400);
      const out = await arena.giris(url.pathname.slice(10), accKey(tok, ""), b, req.headers.get("cf-connecting-ip") ?? "");
      return json(out, out.error ? 400 : 200);
    }
    if (url.pathname.startsWith("/api/hesap")) {
      const tok = req.headers.get("x-arena"), local = E.normName(decodeURIComponent(req.headers.get("x-yerel") ?? ""));
      if (!TOKEN.test(tok ?? "")) return json({ error: "Geçersiz istek." }, 400);
      const k = accKey(tok, local), act = url.pathname.slice(10);
      if (req.method === "GET" && !act) return json(await arena.me(k));
      if (req.method !== "POST") return json({ error: "Bulunamadı." }, 404);
      const raw = await req.text();
      if (raw.length > 70_000) return json({ error: "Dosya çok büyük." }, 413);
      let b = {}; try { b = JSON.parse(raw || "{}") ?? {}; } catch { return json({ error: "Geçersiz istek." }, 400); }
      let out;
      if (act === "/al") out = await arena.buy(k, String(b.item));
      else if (act === "/joker") out = await arena.buyJoker(k, String(b.item));
      else if (act === "/kusan") out = await arena.equip(k, String(b.item));
      else if (act === "/unvan") out = await arena.setTitle(k, b.item ? String(b.item) : "");
      else if (act === "/arkadas") out = await arena.friends(accKey(tok, ""), { ...b, name: E.normName(b.name ?? "") });
      else if (act === "/odul") out = await arena.odul(accKey(tok, ""), String(b.ne));
      else if (act === "/lig") out = await arena.ligGor(accKey(tok, ""), !!b.gordu);
      else if (act === "/gunluk") out = await arena.gunluk(accKey(tok, ""), b);
      else if (act === "/hata") out = await arena.hata(accKey(tok, ""), String(b.q), String(b.tur));
      else if (act === "/paket") out = await arena.paket(accKey(tok, ""), b);
      else if (act === "/duello") out = await arena.duello(accKey(tok, ""), b);
      else if (act === "/hediye") out = await arena.hediye(accKey(tok, ""), b);
      else if (act === "/kulup") out = await arena.kulup(accKey(tok, ""), b);
      else if (act === "/ozel") out = await arena.ozelOdul(accKey(tok, ""), String(b.ev), String(b.ne));
      else if (act === "/gece") out = await arena.gece(accKey(tok, ""), b);
      else if (act === "/sezon") out = await arena.sezonAl(accKey(tok, ""));
      else if (act === "/oneri") out = await arena.oneri(accKey(tok, ""), b, CATS);
      else if (act === "/abone") out = await arena.abone(accKey(tok, ""), b.sub ?? null, b.sil ?? null);
      else if (act === "/bildirim") out = await arena.bildir(accKey(tok, ""), b);
      else if (act === "/foto") out = await arena.setPhoto(k, b.data ?? null);
      else if (act === "/esitle") out = await arena.pcSync(k, E.normName(b.name ?? ""), Array.isArray(b.ops) ? b.ops.slice(0, 200) : []);
      else if (act === "/tasi") out = { code: await arena.moveCode(accKey(tok, "")) };
      else if (act === "/getir" && await arena.girisli(accKey(tok, ""))) out = { error: "Bu cihazda adı ve şifresi olan bir hesap açık. Önce çıkış yap, sonra diğer hesaba giriş yap." };
      else if (act === "/getir") { const t = await arena.redeem(String(b.code ?? "").toUpperCase()); if (t) await arena.merge(accKey(tok, ""), t); out = t ? { token: t } : { error: "Kod yanlış ya da süresi dolmuş." }; }
      else return json({ error: "Bulunamadı." }, 404);
      return json(out, out.error ? 400 : 200);
    }
    const m = url.pathname.match(/^\/api\/rooms\/([A-Z]{4})(\/ws)?$/);
    if (m && [...m[1]].every((c) => ABC.includes(c))) {
      const room = env.ROOMS.getByName(m[1]);
      if (!m[2]) return json(await room.info());
      if (req.headers.get("Upgrade") !== "websocket") return json({ error: "WebSocket gerekli." }, 426);
      return room.fetch(req);
    }
    if (url.pathname.startsWith("/api/")) return json({ error: "Bulunamadı." }, 404);
    // WhatsApp gibi uygulamalar link resmini yalnızca tam adresle gösterir.
    if (url.pathname === "/kizma/" || url.pathname === "/parti/" || url.pathname === "/kahve/") { const r = await env.ASSETS.fetch(req); if (!r.ok || !r.body) return r; const h = new Headers(r.headers); h.delete("content-length"); return new Response((await r.text()).replaceAll("%KOK%", url.origin), { status: r.status, headers: h }); }
    return env.ASSETS.fetch(req);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.arena = env.ARENA.getByName("main");
    this.queue = Promise.resolve();
    ctx.blockConcurrencyWhile(async () => { this.r = upgrade((await ctx.storage.get("room")) ?? null); });
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  /** Hesap sunucusu beklenirken başka mesaj araya girmesin diye işler sırayla yürür. */
  serial(fn) { const p = this.queue.then(fn); this.queue = p.catch(() => {}); return p; }
  bank() { const r = this.r, x = [...(r?.custom ?? []), ...(r?.paket?.qs ?? []), ...(r?.oyuncu ?? [])]; return x.length ? [...BANK, ...x] : BANK; }
  /** Yeni soru seçilecek havuz: bildirildiği için kapatılan sorular çıkmaz. */
  havuz() { const no = new Set(this.r?.gizli ?? []); const e = [...(this.r?.custom ?? []), ...(this.r?.oyuncu ?? [])], l = e.length ? [...BANK, ...e] : BANK; return no.size ? l.filter((q) => !no.has(q.i)) : l; }
  by() { return this.r?.custom?.length || this.r?.paket || this.r?.oyuncu?.length ? new Map(this.bank().map((q) => [q.i, q])) : BY_ID; }
  cats() { return this.r?.custom?.length ? [...CATS, E.CUSTOM_CAT] : CATS; }

  async create(code, token) {
    if (this.r) return false;
    this.r = E.newRoom(code, token);
    await this.save();
    return true;
  }
  info() { return this.r ? { ok: true, phase: this.r.phase, players: this.r.players.length } : { ok: false }; }

  async save() {
    this.r.touched = Date.now();
    await this.ctx.storage.put("room", this.r);
    const d = this.r.phase === "question" ? this.r.game.deadline : null;
    const k = E.kupaBagli(this.r, this.online(), Date.now()), at = d ? d + GRACE : Date.now() + ROOM_TTL;
    await this.ctx.storage.setAlarm(k ? Math.min(at, k) : at);
  }
  /** Turnuvada kopan ya da dönen oyuncu için bekleme süresini yeniler. */
  kupaTazele(except) {
    if (!this.r?.game?.kupa) return; const eski = JSON.stringify(this.r.game.kupa.yok); E.kupaBagli(this.r, this.online(except), Date.now());
    if (eski !== JSON.stringify(this.r.game.kupa.yok)) this.ctx.waitUntil(this.serial(async () => { if (this.r) await this.save(); }));
  }
  alarm() { return this.serial(() => this.onAlarm()); }
  async onAlarm() {
    const r = this.r, now = Date.now();
    if (!r) return;
    const d = r.phase === "question" ? r.game.deadline : null;
    if (r.game?.kupa && this.online().size) {
      E.kupaBagli(r, this.online(), now); if (E.kupaSure(r, now, this.by())) { await this.save(); return this.broadcast(); }
      // Sırası gelen oyuncunun bağlantısı koptuysa soru onu en çok 60 saniye bekler.
      const w = d && now >= d ? E.kupaBekle(r) : null; if (w && w > now) { r.game.deadline = w; await this.save(); return this.broadcast(); }
    }
    if (d) {
      if (now < d) return this.save();
      E.passTurn(r, now, this.by());
      if (!this.online().size) r.game.deadline = null;      // kimse bağlı değilse süre kendi kendine ilerlemesin
      await this.save();
      return this.broadcast();
    }
    if (now - r.touched >= ROOM_TTL - 60_000) {
      if (r.game && r.phase !== "final") { r.game.aborted = true; E.endGame(r, r.host); }
      await this.settle();                                  // yarım kalan maçın bahisleri iade edilir
      await this.arena.listRoom(r.code, null);
      for (const ws of this.ctx.getWebSockets()) ws.close(4004, "Oda kapandı");
      this.r = null;
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
    } else { const k = E.kupaBagli(r, this.online(), now); await this.ctx.storage.setAlarm(k && this.online().size ? k : r.touched + ROOM_TTL); }
  }

  async fetch() {
    const { 0: client, 1: server } = new WebSocketPair();
    if (this.ctx.getWebSockets().length >= 40) return json({ error: "Oda dolu." }, 429);
    this.ctx.acceptWebSocket(server);
    if (!this.r) server.close(4004, "Oda bulunamadı");
    return new Response(null, { status: 101, webSocket: client });
  }
  online(except) {
    const s = new Set();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except || ws.readyState !== WebSocket.OPEN) continue;
      const a = ws.deserializeAttachment(); if (a?.t && !a.tv) s.add(a.t);
    }
    return s;
  }
  send(ws, d) { try { ws.send(JSON.stringify(d)); } catch {} }
  /** Kurucu bağlıyken ve gizli değilken oda ana sayfada görünür. */
  list(on) {
    const r = this.r, show = r && !r.settings.hidden && on.has(r.host) && r.hostName;
    const h = r?.players.find((p) => p.owner === r.host && !p.local)?.prof;
    const info = show ? { title: E.roomTitle(r.hostName, r.code), n: r.players.length, phase: r.phase === "lobby" ? "lobby" : "oyun", look: h ? { av: h.av, fr: h.fr, photo: h.photo } : {} } : null;
    const key = JSON.stringify(info);
    if (key === this.listed) return;
    this.listed = key;
    this.ctx.waitUntil(this.arena.listRoom(r.code, info).catch(() => { this.listed = null; }));
  }
  /** Sesli sohbette olanlar. Sunucu sesi taşımaz, yalnızca konuşanları birbirine tanıtır. */
  konusanlar(except) { return this.ctx.getWebSockets().filter((w) => w !== except && w.readyState === WebSocket.OPEN && w.deserializeAttachment()?.v); }
  konusYay(except) {
    const l = this.r?.settings.konus ? this.konusanlar(except).map((w) => { const a = w.deserializeAttachment(); return { s: a.v, id: this.r.players.find((p) => p.owner === a.t && !p.local)?.id ?? null, k: a.k ? 1 : 0 }; }) : [];
    for (const w of this.ctx.getWebSockets()) { const a = w !== except && w.deserializeAttachment(); if (a?.t && !a.tv) this.send(w, { t: "konus", l, ben: l.some((x) => x.s === a.v) ? a.v : null }); }
  }
  konusMesaj(ws, m) {
    const a = ws.deserializeAttachment(); if (!this.r.settings.konus) return;
    if (m.t === "konus") {
      if (m.on && !a.v && this.konusanlar().length >= KONUS_EN) return this.send(ws, { t: "err", m: `Sesli sohbette en çok ${KONUS_EN} kişi olabilir.` });
      ws.serializeAttachment({ ...a, v: m.on ? a.v || crypto.randomUUID().slice(0, 12) : undefined, k: m.on && m.k ? 1 : 0 }); return this.konusYay();
    }
    // Tanıştırma mesajı yalnızca ikisi de sesteyken ve sınırlı sayıda iletilir.
    const to = this.konusanlar().find((w) => w !== ws && w.deserializeAttachment().v === m.to), dk = Math.floor(Date.now() / 60_000); if (!a.v || !to || !m.d || typeof m.d !== "object") return;
    this.rtc ??= new Map(); const n = this.rtc.get(a.v); if (n?.dk === dk && n.n >= 600) return; this.rtc.set(a.v, { dk, n: n?.dk === dk ? n.n + 1 : 1 }); if (this.rtc.size > 200) this.rtc.clear();
    this.send(to, { t: "rtc", from: a.v, d: { s: m.d.s, c: m.d.c } });
  }
  broadcast(except) {
    if (!this.r) return;
    this.list(this.online(except));
    const socks = this.ctx.getWebSockets().filter((w) => w !== except && w.readyState === WebSocket.OPEN).map((w) => w.deserializeAttachment()).filter((a) => a?.t), tv = new Set(socks.filter((a) => a.tv).map((a) => a.t)).size;
    if (this.r.ses && !socks.some((a) => a.t === this.r.ses)) this.r.ses = null;            // sesi okuyan cihaz ayrıldı
    const on = this.online(except), now = Date.now(), by = this.by(), cats = this.cats();
    for (const ws of this.ctx.getWebSockets()) {
      const t = ws.deserializeAttachment()?.t;
      if (t && ws !== except) this.send(ws, { t: "state", s: { ...E.view(this.r, t, by, on, now, tv), cats } });
    }
  }
  /** Oyuncuların altın, görünüm ve ödüllerini kalıcı hesaptan tazeler. */
  async sync(list) {
    await Promise.all(list.map(async (p) => { p.acc ??= accKey(p.owner, p.local ? p.name : ""); E.setProfile(this.r, p.id, await this.arena.prof(p.acc, p.name)); }));
  }
  async settle() {
    const r = this.r, g = r?.game;
    if (r?.phase !== "final" || g.settled || !g.gid) return;
    if (g.ozel) { g.settled = true; g.got = {}; return; }
    const by = this.by(), cats = g.aborted ? [] : [...new Set(g.qs.slice(0, g.round + 1).map((i) => by.get(i)?.c).filter(Boolean))];
    const real = !g.aborted && g.round >= 4 && new Set(Object.values(g.accs).filter((k) => k && !k.includes("|"))).size >= 2;
    // Lig puanı maç puanıdır. Kendi sorularıyla oynanan maç lige yazılmaz; özel puanlı modda soru başına en çok 10 sayılır.
    const own = g.qs.slice(0, g.round + 1).some((i) => by.get(i)?.c === E.CUSTOM_CAT), ligPuan = (id) => (own || !g.final.includes(id) ? 0 : Math.min(Math.max(0, g.score[id] - (g.blof ? 10 : 0)), 10 * (g.round + 1)));
    const rows = Object.keys(g.score).filter((id) => g.accs[id]).map((id) => ({ k: g.accs[id], pay: g.pay[id] ?? 0, count: g.aborted ? 0 : 1, win: !g.aborted && g.winners.includes(id) ? 1 : 0, points: g.aborted ? 0 : g.score[id], exact: g.aborted ? 0 : g.stats[id]?.exact ?? 0, bet: g.bets[id] ?? 0, cats, real, lig: g.aborted ? 0 : ligPuan(id), resim: g.stats[id]?.resim ?? 0, rank: g.rank?.[id], team: g.team?.[id] }));
    const got = (await this.arena.settle(g.gid, rows)) || {};
    g.got = Object.fromEntries(Object.keys(g.accs).map((id) => [id, got[g.accs[id]] ?? []]));
    g.settled = true;
    await this.sync(r.players);
  }
  async paketSec(tok, id) {
    if (this.r.host !== tok) throw new E.GameError("Bunu yalnızca oda kurucusu yapabilir.");
    const p = id ? await this.arena.paketAl(accKey(tok, ""), String(id)) : null; if (id && !p) throw new E.GameError("Bu paket artık yok.");
    E.setPaket(this.r, tok, p);
  }
  /** Oyuncu çeviremeden yeni oyuna geçildiyse ödülünü ona söyler. */
  carkHaber(w) { const p = this.r.players.find((p) => p.id === w.id), ad = carkOdul(w.prize)?.y; if (p && ad) for (const ws of this.ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (a?.t === p.owner && !a.tv) this.send(ws, { t: "err", m: `${p.name} için çark kendiliğinden çevrildi: ${ad}` }); } }
  async spin(tok, id) {
    // Altın ve eşya dilimleri yalnızca en az iki ayrı hesabın oynadığı maçta çıkar.
    const s = E.spin(this.r, tok, rng, new Set(Object.values(this.r.game.accs).filter((k) => k && !k.includes("|"))).size >= 2, id);
    const gid = this.r.game.gid, ek = await this.arena.addReward(s.sira === 1 ? gid : `${gid}:${s.id}`, s.acc, s.prize); if (ek && typeof ek === "object") s.w.ek = ek;
    // Birinci, ikinci ile üçüncünün kazandığını da alır; ceza geçmez. Onların ödülü eksilmez.
    if (s.w !== s.ilk && s.prize !== "ceza") { s.w.kopya = 1; await this.arena.carkKopya(`${gid}:k:${s.id}`, this.r.game.accs[s.ilk.id], s.prize, s.w.ek ?? null); }
    await this.sync(this.r.players.filter((p) => p.id === s.id || p.id === s.ilk.id));
  }
  async start(tok, seen, now) {
    const r = this.r;
    await this.sync(r.players);
    if (r.paket) {
      const b = new Set(await this.arena.paketBilen(r.paket.kok, r.players.filter((p) => !p.local).map((p) => p.acc))), l = r.players.filter((p) => !p.local && b.has(p.acc));
      if (l.length) throw new E.GameError(`${l.map((p) => p.name).join(", ")} bu paketin cevaplarını biliyor, bu maçta yalnızca izleyebilir.`);
    }
    r.gizli = await this.arena.kapali(); r.oyuncu = await this.arena.oyuncuSorulari(r.players.map((p) => p.acc));
    E.start(r, tok, this.havuz(), seen, now, rng);
    const g = r.game; g.gid = crypto.randomUUID();
    if (g.ozel) return;                                                          // paket maçında altın, bahis ve ceza yoktur
    const res = await this.arena.takeBets(g.gid, r.players.map((p) => [p.acc, g.bets[p.id]]));
    if (!res.ok) { r.game = null; r.phase = "lobby"; await this.sync(r.players); throw new E.GameError("Bir oyuncunun altını bahsine yetmedi. Bahisler düzeltildi, yeniden başlat."); }
    for (const p of r.players) {
      if (p.prof.rewards.includes("ceza") && (await this.arena.takeReward(p.acc, "ceza"))) { g.debt[p.id] = 5; p.prof.rewards.splice(p.prof.rewards.indexOf("ceza"), 1); }
      p.prof.gold -= g.bets[p.id];
    }
  }
  webSocketMessage(ws, raw) { return this.serial(() => this.onMessage(ws, raw)); }
  async onMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 60_000) return ws.close(1009, "Mesaj çok büyük");
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== "object") return;
    const r = this.r;
    if (!r) return ws.close(4004, "Oda bulunamadı");
    if (m.t === "hello") {
      if (!TOKEN.test(m.token ?? "")) return ws.close(4001, "Geçersiz");
      ws.serializeAttachment({ t: m.token, tv: m.tv ? 1 : 0 });
      this.kupaTazele(); if (this.r.settings.konus) { this.broadcast(); return this.konusYay(); }
      return this.broadcast();
    }
    const tok = ws.deserializeAttachment()?.t;
    if (!tok) return;
    if (m.t === "ses") {
      // Soruyu aynı anda yalnızca bir cihaz okur; son açan alır.
      if (m.on && (m.zorla || !r.ses)) r.ses = tok; else if (!m.on && r.ses === tok) r.ses = null;
      await this.save(); return this.broadcast();
    }
    if (ws.deserializeAttachment().tv) return;                                   // televizyon yalnızca gösterir
    if (m.t === "konus" || m.t === "rtc") return this.konusMesaj(ws, m);
    if (m.t === "tepki") {
      // Tepkiler kaydedilmez, yalnızca odadakilere iletilir. Paket sahibi olmayan gönderemez; 3 saniyede bir.
      const x = Object.hasOwn(REACTIONS, m.k) ? REACTIONS[m.k] : null, p = r.players.find((p) => p.owner === tok && !p.local), at = Date.now(); this.tepki ??= new Map();
      if (!x || !p || (x.p && !p.prof?.tp?.includes(x.p)) || at - (this.tepki.get(tok) ?? 0) < 2900) return;
      this.tepki.set(tok, at); for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment()?.t) this.send(w, { t: "tepki", id: p.id, k: m.k });
      // Görev sayacı: maç sürerken ve odada en az iki ayrı telefon varken sayılır. Görevi olmayan için bir daha sorulmaz.
      const day = trDay(at); if (this.tepkiGun !== day) { this.tepkiGun = day; this.tepkiYok = new Set(); }
      if (r.phase !== "lobby" && p.acc && !this.tepkiYok.has(tok) && new Set(r.players.filter((x) => !x.local).map((x) => x.owner)).size >= 2) this.ctx.waitUntil(this.arena.tepki(p.acc).then((on) => { if (!on) this.tepkiYok.add(tok); }).catch(() => {}));
      return;
    }
    const now = Date.now(), by = this.by(), cur = r.game?.qs[r.game.round];
    try {
      switch (m.t) {
        case "join": await this.sync([E.addPlayer(r, tok, m.name)]); break;
        case "hostname": if (r.host === tok && r.phase === "lobby") r.hostName = E.normName(m.name); break;
        case "local": await this.sync([E.addPlayer(r, tok, m.name, { local: true })]); break;
        case "sync": await this.sync(r.players.filter((p) => p.owner === tok)); break;
        case "bet": E.setBet(r, tok, m.id, m.v); break;
        case "paket": await this.paketSec(tok, m.id); break;
        case "custom": E.setCustom(r, tok, m.list); break;
        case "remove": E.removePlayer(r, tok, m.id, now, by); break;
        case "settings": {
          const once = r.settings.konus; E.setSettings(r, tok, m.s ?? {}, this.cats());
          if (once && !r.settings.konus) for (const w of this.konusanlar()) w.serializeAttachment({ ...w.deserializeAttachment(), v: undefined, k: 0 });
          break;
        }
        case "start": await this.start(tok, m.seen, now); break;
        case "ayril": if (m.qid !== cur || !E.ayrildi(r, tok, now, by)) return; break;
        case "guess": E.guess(r, tok, m.id, m.v, now, by); break;
        case "koy": E.koy(r, tok, m.id, m.i, m.n, now, by); break;
        case "pause": E.pause(r, tok, now); break;
        case "skip": if (m.qid !== cur || (m.pos !== r.game.turn[r.game.pos] && r.settings.order === "sira")) return; E.skip(r, tok, now, by); break;
        case "next": if (m.qid !== cur) return; E.next(r, tok, this.havuz(), now, rng); break;
        case "use": {
          E.checkReward(r, tok, m.id, m.k, m.target);
          const p = r.players.find((p) => p.id === m.id);
          if (!(await this.arena.takeReward(p.acc, m.k))) throw new E.GameError("Bu ödül daha önce kullanılmış.");
          p.prof.rewards.splice(p.prof.rewards.indexOf(m.k), 1);
          E.useReward(r, m.id, m.k, m.target, this.havuz(), by, Date.now(), rng);
          break;
        }
        case "spin": await this.spin(tok, typeof m.id === "string" ? m.id : null); break;
        case "end": E.endGame(r, tok); break;
        case "lobby":
          if (r.phase === "final" && r.host === tok) for (const w of E.carklar(r.game).filter((w) => !w.prize)) { await this.spin(null); this.carkHaber(w); }    // çevrilmeyen çark boşa gitmesin
          E.toLobby(r, tok); break;
        case "claim": E.claimHost(r, tok, this.online()); break;
        default: return;
      }
      await this.settle();
    } catch (e) {
      if (e instanceof E.GameError) { this.send(ws, { t: "err", m: e.message }); return this.broadcast(); }
      console.error(e);
      this.r = upgrade((await this.ctx.storage.get("room")) ?? null);   // yarım kalan değişikliği geri al
      return this.send(ws, { t: "err", m: "Beklenmeyen bir hata oldu, tekrar dene." });
    }
    await this.save();
    this.broadcast();
  }
  webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch {} this.koptu(ws); }
  webSocketError(ws) { this.koptu(ws); }
  koptu(ws) { this.kupaTazele(ws); this.broadcast(ws); if (ws.deserializeAttachment()?.v) this.konusYay(ws); }
}

/** Eski sürümde açılmış odaları yeni alanlarla tamamlar; yarım kalmış eski maç beklemeye döner. */
function upgrade(r) {
  if (!r) return r;
  const d = E.newRoom(r.code, r.host);
  r = { ...d, ...r, settings: { ...d.settings, ...r.settings } };
  if (r.game && !r.game.accs) { r.game = null; r.phase = "lobby"; }
  return r;
}
