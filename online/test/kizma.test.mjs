// Kızma Birader: kurallar, oda hakemi ve TL hesabı.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
registerHooks({ resolve: (s, c, n) => (s === "cloudflare:workers" ? { url: "data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}", shortCircuit: true } : n(s, c)) });
const E = await import("../public/kizma/motor.js");
const eq = assert.deepEqual, is = (x) => x.map((m) => m.i);
const BAZ = { three6: true, tries3: false, bonus: false, exit: false, must: false, safe: false, mode: "klasik", team: false, quick: false };
const G = (o = {}, n = 2) => E.newGame((n === 2 ? [0, 2] : [0, 1, 2, 3].slice(0, n)).map((seat) => ({ seat })), { ...BAZ, ...o });
test("klasik kurallar", () => {
  let s = G(), r; eq(E.roll(s, 3), "pass"); eq(s.turn, 1);
  s = G(); s.players[0].pcs = [12, -1, -1, -1]; s.die = 6; eq(is(E.legal(s)), [0, 1, 2, 3]); s.players[0].pcs = [0, -1, -1, -1]; eq(is(E.legal(s)), [0], "kendi piyonunun üstüne çıkılmaz");
  s = G(); s.players[0].pcs = [17, -1, -1, -1]; s.players[1].pcs = [0, -1, -1, -1]; E.roll(s, 3); r = E.move(s, 0); assert.ok(r.cap && !r.again); eq(s.players[1].pcs[0], -1); eq(s.turn, 1);
  s = G(); s.players[0].pcs = [5, -1, -1, -1]; E.roll(s, 6); E.move(s, 0); eq(s.turn, 0); E.roll(s, 6); E.move(s, 0); const o = [...s.players[0].pcs]; eq(E.roll(s, 6), "three"); eq(s.players[0].pcs, o); eq(s.turn, 1);
  s = G(); s.players[0].pcs = [10, 12, 43, 40]; s.die = 2; eq(is(E.legal(s)), [1, 3], "hedefe tam sayıyla girilir");
});
test("buz yalnız seçilen piyonu bir tur dondurur, kalkan kırdırmaz", () => {
  const Z = (k, p0, p1) => { const s = G({ mode: "surpriz" }); eq(s.tiles.length, 6); s.tiles = [{ a: 8, k }]; s.players[0].pcs = p0; s.players[1].pcs = p1; E.roll(s, 3); return [s, E.move(s, 0, () => 0)]; };
  let [s] = Z("buz", [5, -1, -1, -1], [4, 9, -1, 41]); eq(s.phase, "pick"); eq(E.targets(s).map((x) => x.i), [0, 1]); assert.ok(!E.choose(s, 0, 0)); assert.ok(E.choose(s, 1, 1)); s.die = 2; eq(is(E.legal(s)), [0, 3]); E.roll(s, 2); E.move(s, 0); eq(s.players[1].frz, [0, 0, 0, 0]);
  [s] = Z("kalkan", [5, -1, -1, -1], [25, -1, -1, -1]); s.die = 3; eq(E.legal(s).length, 0); E.roll(s, 3); eq(s.players[0].shd[0], 0);
});
test("2.000 otomatik maç kilitlenmeden biter", () => {
  for (let g = 0; g < 2000; g++) { const n = 2 + (g % 3), s = G({ mode: g % 2 ? "surpriz" : "klasik", quick: g % 5 === 0, tas: g % 5 === 1 ? 2 : 4, team: n === 4 && g % 4 === 2, safe: g % 7 === 0, tries3: g % 3 === 0, bonus: g % 11 === 0 }, n); let a = 0; while (s.phase !== "over") { assert.ok(a++ < 20000); if (s.phase === "roll") E.roll(s, 1 + Math.floor(Math.random() * 6)); else if (s.phase === "pick") { const x = E.botTarget(s); assert.ok(E.choose(s, x.q, x.i)); } else assert.ok(E.move(s, E.botPick(s))); } eq([...s.rank].sort(), s.players.map((_, i) => i)); }
});

/* ---------- hesap ve oda ---------- */
let T = Date.UTC(2026, 11, 29, 9); const gercek = Date.now; Date.now = () => T;
const { Arena } = await import("../src/arena.js"), { Kizma } = await import("../src/kizma.js");
function arena() { const db = new DatabaseSync(":memory:"), sql = { exec(q, ...v) { if (!v.length && q.includes(";")) { db.exec(q); return { toArray: () => [] }; } const s = db.prepare(q), r = /^\s*SELECT/i.test(q) ? s.all(...v) : (s.run(...v), []); return { toArray: () => r.map((o) => ({ ...o })) }; } }; return new Arena({ waitUntil() {}, storage: { sql, transactionSync(f) { db.exec("SAVEPOINT s"); try { const r = f(); db.exec("RELEASE s"); return r; } catch (e) { db.exec("ROLLBACK TO s"); throw e; } }, getAlarm: async () => null, setAlarm: async () => {} } }, {}); }
const A = "a".repeat(24), B = "b".repeat(24), C = "c".repeat(24);
test("market: TL yetmeden alınmaz, altına dokunmaz; görev ödülü bir kez", () => {
  const a = arena(); a.ensure(A, "ALİ"); const g = a.me(A).gold; eq(a.kizMe(A).tl, 200); assert.ok(a.kizma(A, { act: "al", c: "tas", u: "aslan" }).error); assert.ok(a.kizma(A, { act: "kus", c: "tas", u: "kurt" }).error); assert.ok(a.kizma(A, { act: "al", c: "constructor", u: "x" }).error);
  let r = a.kizma(A, { act: "al", c: "tas", u: "damacana" }); eq([r.tl, r.eq.tas, r.own], [80, "damacana", ["tas/damacana"]]); assert.ok(a.kizma(A, { act: "al", c: "tas", u: "damacana" }).error); eq(a.kizma(A, { act: "kus", c: "tas", u: "klasik" }).eq.tas, "klasik"); eq(a.me(A).gold, g);
  const rows = [{ k: A, sira: 0, kazandi: true, takim: false, tl: 20, say: { kir: 9, hedef: 9, alti: 9, buz: 9, sandik: 9 } }, { k: B, sira: 1, kazandi: false, takim: false, tl: 0, say: { kir: 1 } }]; eq(a.kizBitti("m1", rows)[A], { odul: 50, sandik: 20 }); eq(a.kizBitti("m1", rows), null, "aynı maç iki kez ödenmez"); eq([a.kizMe(A).tl, a.kizMe(B).tl], [150, 225]);
  for (const { g } of a.kizMe(A).gorev) { const o = a.kizMe(A).tl; eq(a.kizma(A, { act: "gorev", g }).tl - o, E.TASK[g][2]); assert.ok(a.kizma(A, { act: "gorev", g }).error); } eq(a.kizSira().kir.map((x) => [x.ad, x.n]), [["ALİ", 9], ["", 1]]);
  T += 864e5; assert.ok(a.kizMe(A).gorev.every((x) => !x.n && !x.al)); T -= 864e5; const y = a.kimlikYenile(A); eq(a.kizMe(y).own, ["tas/damacana"]);
});
class WS { constructor() { this.l = []; this.readyState = 1; this.a = null; } send(s) { this.l.push(JSON.parse(s)); } close(c) { this.kod = c; this.readyState = 3; } serializeAttachment(a) { this.a = a; } deserializeAttachment() { return this.a; } get son() { return this.l.filter((m) => m.t === "durum").at(-1); } }
globalThis.WebSocket ??= { OPEN: 1 }; globalThis.WebSocketRequestResponsePair = class {};
async function oda(hizli = false) {
  const a = arena(), depo = new Map(), ws = [], ctx = { waitUntil() {}, blockConcurrencyWhile: (f) => f(), setWebSocketAutoResponse() {}, getWebSockets: () => ws.filter((w) => w.readyState === 1), storage: { get: async (k) => depo.get(k), put: async (k, v) => void depo.set(k, structuredClone(v)), setAlarm: async () => {}, deleteAll: async () => depo.clear(), deleteAlarm: async () => {} } };
  const o = new Kizma(ctx, { ARENA: { getByName: () => new Proxy(a, { get: (o, f) => async (...v) => o[f](...v) }) } }); await new Promise((r) => setImmediate(r)); o.kur = () => {}; await o.create("ABCD", hizli); const gir = async (k) => { const w = new WS(); ws.push(w); await o.webSocketMessage(w, JSON.stringify({ t: "hello", token: k })); return w; }, de = (w, m) => o.webSocketMessage(w, JSON.stringify(m)); return { o, a, gir, de, depo, ws };
}
test("oda: yalnız kurucu ayarlar, sırası olmayan ya da geç kalan istek işlenmez, zar telefondan gelmez", async () => {
  const x = await oda(), a = await x.gir(A), b = await x.gir(B); eq([a.son.ben, b.son.ben, a.son.host], [0, 1, 0]); assert.ok(!JSON.stringify(a.son).includes(A) && !JSON.stringify(a.son).includes(B), "kimlik sızmaz");
  await x.de(b, { t: "ayar", s: { mode: "klasik" } }); eq(a.son.opts.mode, "surpriz"); await x.de(a, { t: "ayar", s: { mode: "klasik", kisi: 2 } }); eq(b.son.opts.mode, "klasik"); await x.de(b, { t: "basla" }); eq(a.son.faz, "lobi"); await x.de(a, { t: "basla" }); eq(a.son.faz, "oyun");
  const S = () => x.o.r.S, w = () => [a, b][S().turn], d = () => [a, b][1 - S().turn]; let n = x.o.r.n; await x.de(d(), { t: "zar", n }); eq(x.o.r.n, n, "sırası olmayan atamaz"); await x.de(w(), { t: "oyna", n, i: 0 }); eq(x.o.r.n, n, "zar atmadan oynanmaz"); await x.de(w(), { t: "zar", n, d: 6 }); eq(x.o.r.n, n + 1); const e = a.l.filter((m) => m.t === "olay").at(-1).e; assert.ok(e.d >= 1 && e.d <= 6);
  await x.de(a, { t: "zar", n }); await x.de(b, { t: "zar", n }); eq(x.o.r.n, n + 1, "tekrarlanan istek işlenmez"); const c = await x.gir(C); eq(c.kod, 4003, "süren maça girilmez");
});
test("botlu maç sonuna kadar oynanır, ödül bir kez gelir, tekrar oynanır", async () => {
  const x = await oda(), a = await x.gir(A); await x.de(a, { t: "ayar", s: { kisi: 4, tas: 1 } }); await x.de(a, { t: "basla" }); eq(a.son.oy.map((o) => o.bot), [false, true, true, true]); let i = 0; while (x.o.r.faz === "oyun") { assert.ok(i++ < 5000); T = Math.max(T, x.o.isAt()) + 1; await x.o.zaman(); }
  eq(a.son.faz, "bitti"); const s = a.son.sonuc; assert.ok(s.ben && [5, 15].includes(s.ben.odul)); eq(x.a.kizMe(A).tl, 200 + s.ben.odul + s.ben.sandik); assert.ok(!JSON.stringify(a.son).includes(A)); eq(x.a.kizSira().kaz, [], "botlu maç sıralamaya girmez"); await x.de(a, { t: "tekrar" }); eq([a.son.faz, a.son.oy.length], ["lobi", 1]);
});
test("kopan oyuncunun yerine oynanır, dönünce kaldığı yerden sürer; çıkanın yerine bot geçer", async () => {
  const x = await oda(), a = await x.gir(A); let b = await x.gir(B); await x.de(a, { t: "basla" }); while (x.o.r.S.turn !== 1) { T = x.o.isAt() + 1; await x.o.zaman(); }
  b.readyState = 3; await x.o.webSocketClose(b, 1006); eq(a.son.oy[1].var, false); const son = x.o.r.son; assert.ok(x.o.isAt() < son); T = x.o.isAt() + 1; const n = x.o.r.n; await x.o.zaman(); assert.ok(x.o.r.n > n); b = await x.gir(B); eq([b.son.ben, b.son.faz, a.son.oy[1].var], [1, "oyun", true]);
  await x.de(b, { t: "cik" }); eq([a.son.oy[1].bot, a.son.faz], [true, "oyun"]); await x.de(a, { t: "cik" }); eq(x.o.r, null, "kimse kalmayınca oda silinir"); eq(x.depo.size, 0);
});
test("hızlı eşleşme: ikinci oyuncu bekleyen odaya girer, kimse gelmezse bot oynar", async () => {
  const x = await oda(true), a = await x.gir(A); eq(x.a.kizBekleyen(), ["ABCD"]); assert.ok(x.o.yerVar(B) && !x.o.yerVar(A)); T += 20_100; await x.o.zaman(); eq([a.son.faz, a.son.oy[1].bot, a.son.S.players[0].pcs], ["oyun", true, [0, -1]]); eq(x.a.kizBekleyen(), []); assert.ok(!x.o.yerVar(B)); Date.now = gercek;
});
test("uzakta kalan oyuncu masayı bekletmez, dokununca geri döner", async () => {
  T = Date.UTC(2026, 11, 29, 12); Date.now = () => T; const x = await oda(), a = await x.gir(A), b = await x.gir(B); await x.de(a, { t: "basla" }); eq(a.son.opts.tas, 2);
  const bek = []; while (bek.length < 4 && x.o.r.faz === "oyun") { const r = x.o.r; if (r.S.turn === 1) { bek.push(x.o.isAt() - r.bosta); T = x.o.isAt() + 1; await x.o.zaman(); } else { T = Math.max(T, r.bosta) + 1; await x.o.zaman(); r.oy[0].bos = 0; } }
  assert.ok(bek[0] > 20_000 && bek[1] > 20_000 && bek[2] <= 2500 && bek[3] <= 2500, String(bek)); eq([a.son.oy[1].uzak, a.son.oy[0].uzak], [true, false]);
  await x.de(b, { t: "burada" }); eq(a.son.oy[1].uzak, false); if (x.o.r.S.turn === 1) assert.ok(x.o.r.son - T >= 7900); Date.now = gercek;
});
test("gerçek oyuncular bitirince botların yarışı beklenmez", async () => {
  T = Date.UTC(2026, 11, 29, 13); Date.now = () => T; const x = await oda(), a = await x.gir(A); await x.de(a, { t: "ayar", s: { kisi: 4, mode: "klasik" } }); await x.de(a, { t: "basla" }); const S = x.o.r.S;
  S.turn = 0; S.phase = "move"; S.die = 3; S.players[0].pcs = [43, 39]; S.players[1].pcs = [5, -1]; S.players[2].pcs = [30, 41]; S.players[3].pcs = [20, -1]; await x.o.oyna(1); eq(a.son.faz, "bitti"); eq(a.son.sonuc.rank, [0, 2, 3, 1]); eq(a.son.sonuc.ben.odul, 15); Date.now = gercek;
});
