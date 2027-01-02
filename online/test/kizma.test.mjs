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
  const Z = (k, p0, p1) => { const s = G({ mode: "surpriz" }); eq(s.tiles.length, 8); s.tiles = [{ a: 8, k }]; s.players[0].pcs = p0; s.players[1].pcs = p1; E.roll(s, 3); return [s, E.move(s, 0, () => 0)]; };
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
  const rows = [{ k: A, sira: 0, kazandi: true, takim: false, tl: 20, say: { kir: 9, hedef: 9, alti: 9, buz: 9, sandik: 9 } }, { k: B, sira: 1, kazandi: false, takim: false, tl: 0, say: { kir: 1 } }]; { const o = a.kizBitti("m1", rows)[A]; eq([o.odul, o.sandik, o.xp, o.atla], [50, 20, 77, 0]); } eq(a.kizBitti("m1", rows), null, "aynı maç iki kez ödenmez"); eq([a.kizMe(A).tl, a.kizMe(B).tl], [150, 225]);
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
test("yeni kareler: yer değiştirme, çift zar, tuzak", () => {
  const Z = (k, p0, p1) => { const s = G({ mode: "surpriz" }); s.tiles = [{ a: 8, k }]; s.players[0].pcs = p0; s.players[1].pcs = p1; E.roll(s, 3); return [s, E.move(s, 0, () => 0)]; };
  let [s, r] = Z("yer", [5, -1, -1, -1], [2, 30, 41, -1]); eq(s.phase, "pick"); eq(E.targets(s).map((x) => [x.i, x.ben, x.to]), [[0, 22, 28], [1, 10, 28]]); r = E.choose(s, 1, 0); eq([s.players[0].pcs[0], s.players[1].pcs[0], r.me, s.turn], [22, 28, 0, 1]);
  [s, r] = Z("yer", [5, -1, -1, -1], [28, -1, -1, -1]); 
  [s, r] = Z("cift", [5, -1, -1, -1], [-1, -1, -1, -1]); eq([s.turn, s.phase, s.kat], [0, "roll", 2]); E.roll(s, 4); r = E.move(s, 0); eq([r.to, s.turn, s.kat], [16, 1, 1]);
  [s, r] = Z("tuzak", [5, 3, -1, -1], [-1, -1, -1, -1]); eq([r.fall, s.players[0].pcs[0]], [4, 4], "5 geride kendi piyonu varsa 4 geri");
});
test("15 dakika dolunca tur tamamlanır, en ilerideki kazanır", async () => {
  T = Date.UTC(2026, 11, 29, 14); Date.now = () => T; const x = await oda(), a = await x.gir(A), b = await x.gir(B); await x.de(a, { t: "ayar", s: { sure: 15, tas: 4, mode: "klasik" } }); await x.de(a, { t: "basla" }); assert.ok(a.son.sonra > 9e5 - 1 && a.son.S.players[0].pcs.length === 4);
  const r = x.o.r; T = r.sonAn + 1000; let n = 0; while (r.faz === "oyun" && n++ < 60) { T += 5000; await x.o.zaman(); } eq(r.faz, "bitti"); eq(a.son.sonuc.sure, true); const top = (k) => r.S.players[k].pcs.reduce((q, v) => q + v + 1, 0); assert.ok(top(r.S.rank[0]) >= top(r.S.rank[1])); Date.now = gercek;
});
test("seviye: atlayınca TL gelir; kartta para görünmez", () => {
  const a = arena(); a.ensure(A, "ALİ"); a.kizMe(A); a.sql.exec("UPDATE kizma SET xp=140 WHERE k=?", A); const o = a.kizBitti("z", [{ k: A, sira: 0, kazandi: true, takim: false, tl: 0, say: { kir: 2 } }])[A]; eq([o.xp, o.atla, o.sev.ad], [18, 100, "Kalfa"]); eq(a.kizMe(A).tl, 315);
  const k = a.kizKart(a.me(A).pid); eq([k.ad, k.mac, k.kir, k.sev.i, "tl" in k, "own" in k], ["ALİ", 1, 2, 1, false, false]); assert.ok(a.kizma(A, { act: "kus", c: "tas", u: "tac" }).error); assert.ok(a.kizma(A, { act: "al", c: "tas", u: "tac" }).error);
});
test("ses: yalnız sesteki iki kişi tanıştırılır, kopunca listeden düşer", async () => {
  const x = await oda(), a = await x.gir(A), b = await x.gir(B), l = (w) => w.l.filter((m) => m.t === "konus").at(-1); await x.de(a, { t: "konus", on: true }); eq([l(b).l.length, l(b).ben, l(a).l[0].id], [1, null, 0]); await x.de(a, { t: "rtc", to: "yok", d: { c: 1 } }); await x.de(b, { t: "konus", on: true }); const kim = l(b).ben; await x.de(a, { t: "rtc", to: kim, d: { s: { type: "offer" } } }); eq(b.l.at(-1).t, "rtc"); assert.ok(!JSON.stringify(b.l.at(-1)).includes(A));
  a.readyState = 3; await x.o.koptu(a); eq(l(b).l.length, 1); await x.de(b, { t: "ayar", s: { konus: false } });
});
const { KizTurnuva } = await import("../src/kizTurnuva.js");
test("turnuva: 8 kişilik eleme, iki gerçek oyuncu finalde buluşur, ödül bir kez", async () => {
  const a = arena(), odalar = new Map(), depo = new Map(), ws = [], ctx = { waitUntil() {}, blockConcurrencyWhile: (f) => f(), setWebSocketAutoResponse() {}, getWebSockets: () => ws.filter((w) => w.readyState === 1), storage: { get: async (k) => depo.get(k), put: async (k, v) => void depo.set(k, structuredClone(v)), setAlarm: async () => {}, deleteAll: async () => depo.clear(), deleteAlarm: async () => {} } };
  const t = new KizTurnuva(ctx, { ARENA: { getByName: () => new Proxy(a, { get: (o, f) => async (...v) => o[f](...v) }) }, KIZMA: { getByName: (c) => ({ createMac: async (kod, tur) => (odalar.set(c, tur), true) }) } }); await new Promise((r) => setImmediate(r)); await t.create("TURN", 8);
  const gir = async (k) => { const w = new WS(); ws.push(w); await t.webSocketMessage(w, JSON.stringify({ t: "hello", token: k })); w.x = () => w.l.at(-1); return w; }, p = await gir(A), q = await gir(B); eq(a.kizOdalar()[0].mode, "turnuva"); await t.webSocketMessage(q, '{"t":"basla"}'); eq(p.x().faz, "lobi"); await t.webSocketMessage(p, '{"t":"basla"}'); eq([p.x().faz, p.x().turlar[0].length], ["oyun", 4]); assert.ok(!JSON.stringify(p.x()).includes(A));
  for (let tur = 0; tur < 3; tur++) { const [m, n] = [p.x().macim, q.x().macim]; assert.ok(m && n); eq(m === n, tur === 2, "yalnız finalde karşılaşırlar"); for (const c of new Set([m, n])) { const o = odalar.get(c); await t.macBitti(o.tur, o.i, o.oy.findIndex((u) => u.k === A) >= 0 ? o.oy.findIndex((u) => u.k === A) : o.oy.findIndex((u) => u.k === B)); await t.macBitti(o.tur, o.i, 1); } if (tur < 2) { assert.ok(t.r.sonraki); t.r.sonraki = 1; await t.alarm(); } }
  eq(p.x().faz, "bitti"); eq(p.x().oy[p.x().sampiyon].ad, a.kizMe(A).ad); eq([p.x().odul, q.x().odul], [{ tl: 200, tac: true }, { tl: 100, tac: false }]); assert.ok(a.kizMe(A).own.includes("tas/tac")); eq(a.kizTurnuva(t.r.gid, [{ k: A, sira: 0 }], 2), null);
});
const U = await import("../public/kizma/urun.js");
test("ürünler: her türden 28-30 çeşit, fiyat nadirlikle artar", () => {
  for (const c of U.EV) { const l = U.ITEM[c]; assert.ok(l.length >= 7, c); eq(new Set(l.map((x) => x[0])).size, l.length); eq(l[0][2], 0); assert.ok(l.every((x) => x[2] !== null || x[3])); }
  for (const [c] of U.CAT) { if (U.EV.includes(c)) continue; const l = U.ITEM[c].filter((x) => !/sezonu$/.test(x[3] ?? "")); assert.ok(l.length >= (c === "ses" ? 20 : 28) && l.length <= 30, `${c}: ${l.length}`); eq(new Set(l.map((x) => x[0])).size, l.length); eq(new Set(l.map((x) => x[1])).size, l.length, c + " adları"); for (const n of [0, 1, 2, 3]) assert.ok(l.filter((x) => U.nadir(x) === n).length >= (c === "ses" ? 2 : 4), c + n); eq(l[0][2], 0); }
});
test("aynı piyondan masada bir tane olur: çekiliş eşit, seçilen piyon kapılmaz", async () => {
  Date.now = gercek; const say = [0, 0, 0, 0], K = [A, B, C, "d".repeat(24)];
  for (let g = 0; g < 400; g++) { const x = await oda(); for (const k of K) { x.a.ensure(k, k[0]); x.a.kizMe(k); x.a.sql.exec("UPDATE kizma SET own='[\"tas/tekerlek\"]', eq='{\"tas\":\"tekerlek\"}' WHERE k=?", k); } const w = []; for (const k of K) w.push(await x.gir(k)); const t = w[0].son.oy.map((u) => u.eq.tas); eq(t.filter((y) => y === "tekerlek").length, 1); eq(t.filter((y) => y === "klasik").length, 3); say[t.indexOf("tekerlek")]++; if (!g) assert.ok(w.some((y) => y.l.some((m) => m.t === "piyon" && m.ist === "tekerlek"))); }
  assert.ok(say.every((n) => n > 60 && n < 145), say.join());
  const x = await oda(); for (const [k, own, tas] of [[A, ["tas/kurt", "tas/simit"], "kurt"], [B, ["tas/kurt", "tas/aslan", "tas/simit"], "simit"]]) { x.a.ensure(k, k[0]); x.a.kizMe(k); x.a.sql.exec("UPDATE kizma SET own=?, eq=? WHERE k=?", JSON.stringify(own), JSON.stringify({ tas }), k); }
  const a = await x.gir(A), b = await x.gir(B), T_ = () => b.son.oy.map((u) => u.eq.tas); eq(T_(), ["kurt", "simit"]); await x.de(b, { t: "tas", x: "kurt" }); eq(T_(), ["kurt", "simit"], "kapılan piyon alınamaz"); assert.ok(b.l.at(-1).m.includes("başka birini")); await x.de(b, { t: "tas", x: "aslan" }); eq(T_(), ["kurt", "aslan"]); await x.de(b, { t: "tas", x: "anka" }); eq(T_()[1], "aslan", "sahip olunmayan seçilemez"); eq([a.son.taslar.length, b.son.taslar.length, "taslar" in a.son.oy[1]], [3, 4, false]);
  x.a.kizma(A, { act: "kus", c: "tas", u: "simit" }); await x.de(a, { t: "yenile" }); eq(T_(), ["simit", "aslan"]); await x.de(a, { t: "basla" }); eq(a.son.oy.map((u) => u.eq.tas), ["simit", "aslan"]);
});

/* ---------- 3.9.0 ---------- */
const Y = await import("../public/kizma/yol.js");
const bitir = async (x, g = 4000) => { let i = 0; while (x.o.r.faz === "oyun") { assert.ok(i++ < g); T = Math.max(T, x.o.isAt()) + 1; await x.o.zaman(); } };
test("güç kartları: bir kez kullanılır, doğru aşamada çalışır", () => {
  const K = (k, p0, p1) => { const s = G(); s.players[0].kart = k; s.players[0].pcs = p0; s.players[1].pcs = p1; return s; };
  let s = K("cift", [5, -1, -1, -1], [-1, -1, -1, -1]); assert.ok(E.kart(s)); eq(E.kart(s), null, "ikinci kez olmaz"); E.roll(s, 4); eq(E.move(s, 0).to, 13); eq(s.kat, 1);
  s = K("tekrar", [5, -1, -1, -1], [-1, -1, -1, -1]); eq(E.kart(s), null, "zar atmadan olmaz"); E.roll(s, 6); eq([s.phase, s.sixes], ["move", 1]); assert.ok(E.kart(s)); eq([s.phase, s.sixes, s.turn], ["roll", 0, 0]); E.roll(s, 2); eq(E.move(s, 0).to, 7);
  s = K("kalkan", [5, 9, -1, 41], [-1, -1, -1, -1]); assert.ok(E.kart(s)); eq(s.players[0].shd, [1, 1, 0, 0]); E.roll(s, 1); E.move(s, 0); eq(s.players[0].shd, [1, 1, 0, 0]); E.roll(s, 2); eq([s.turn, s.players[0].shd], [0, [0, 0, 0, 0]]);
  s = K("buz", [5, -1, -1, -1], [8, 22, 41, -1]); eq(E.kart(s), { kart: "buz", q: 1, i: 1 }); eq(s.players[1].frz, [0, 1, 0, 0]); E.roll(s, 1); E.move(s, 0); s.die = 2; eq(is(E.legal(s)), [0, 2]); eq(E.kartOlur(K("buz", [5, -1, -1, -1], [-1, 41, -1, -1])), false, "yolda rakip yoksa kullanılamaz");
});
test("1.000 kartlı otomatik maç kilitlenmeden biter", () => {
  const R = Math.random; for (let g = 0; g < 1000; g++) { const n = 2 + (g % 3), s = E.newGame((n === 2 ? [0, 2] : [0, 1, 2, 3].slice(0, n)).map((seat, i) => ({ seat, kart: Object.keys(E.KART)[(g + i) % 4] })), { ...BAZ, mode: g % 2 ? "surpriz" : "klasik", tas: 2, team: n === 4 && g % 4 === 2, tries3: g % 3 === 0 }); let a = 0, c = 0; while (s.phase !== "over") { assert.ok(a++ < 20000); if (E.kartOlur(s) && R() < .3) { assert.ok(E.kart(s)); c++; continue; } if (s.phase === "roll") E.roll(s, 1 + Math.floor(R() * 6)); else if (s.phase === "pick") { const x = E.botTarget(s); E.choose(s, x.q, x.i); } else assert.ok(E.move(s, E.botPick(s))); } assert.ok(c <= n); }
});
test("odada kart: açıksa dağıtılır, sırası olmayan kullanamaz; kapalıysa hiç yoktur", async () => {
  Date.now = () => T; const x = await oda(), a = await x.gir(A), b = await x.gir(B); eq("kart" in a.son.oy[0], false); await x.de(a, { t: "ayar", s: { kart: true } }); await x.de(b, { t: "kartsec", x: "kalkan" }); await x.de(b, { t: "kartsec", x: "constructor" }); eq(a.son.oy.map((o) => o.kart), ["tekrar", "kalkan"]); await x.de(a, { t: "basla" }); const r = x.o.r; eq(r.S.players.map((p) => p.kart), ["tekrar", "kalkan"]);
  r.S.turn = 1; r.S.phase = "roll"; const n = r.n; await x.de(a, { t: "kart", n }); eq(r.n, n); await x.de(b, { t: "kart", n }); eq([r.n, r.S.players[1].kart, r.S.players[1].shd[0], r.S.phase], [n + 1, null, 1, "roll"]); eq(b.l.at(-1).e.kart, "kalkan"); await bitir(x); Date.now = gercek;
});
test("hızlı mod: 7 saniye, 5 dakika; kendi eşleşme sırası vardır", async () => {
  Date.now = () => T; const x = await oda(), a = await x.gir(A), b = await x.gir(B); await x.de(a, { t: "ayar", s: { hizm: true } }); eq([b.son.opts.hizm, b.son.opts.sure], [true, 5]); await x.de(a, { t: "basla" }); eq(x.o.r.son - x.o.r.bosta, 7000); await x.de([a, b][x.o.r.S.turn], { t: "zar", n: x.o.r.n }); eq(x.o.r.son - x.o.r.bosta, 7000); x.o.r.faz = "lobi"; x.o.r.uye = []; await x.de(a, { t: "ayar", s: { hizm: false } });
  const k = arena(); k.kizListe("AAAA", { title: "a", n: 1, en: 2, mode: "hizm", hizli: true }); k.kizListe("BBBB", { title: "a", n: 1, en: 2, mode: "surpriz", hizli: true }); eq([k.kizBekleyen(), k.kizBekleyen(true)], [["BBBB"], ["AAAA"]]); Date.now = gercek;
});
test("rövanş serisi: maçlar kendiliğinden sürer, ilk 2 alan kazanır, ek ödül bir kez", async () => {
  Date.now = () => T; const x = await oda(), a = await x.gir(A), b = await x.gir(B); await x.de(a, { t: "ayar", s: { rov: 2, tas: 1 } }); await x.de(a, { t: "basla" }); let m = 0, s;
  for (;;) { await bitir(x); m++; s = a.son.sonuc.seri; eq(s.skor.reduce((p, q) => p + q), m); if (s.kim.length) break; assert.ok(a.son.seriKalan > 0); if (m === 1) { await x.de(a, { t: "tekrar" }); assert.ok(x.o.r.seriAt - T > 5000, "ikisi de hazır olmadan başlamaz"); await x.de(b, { t: "tekrar" }); assert.ok(x.o.r.seriAt - T <= 200); } T = x.o.r.seriAt + 1; await x.o.zaman(); eq([a.son.faz, a.son.skor.reduce((p, q) => p + q)], ["oyun", m]); }
  assert.ok(m >= 2 && m <= 3); eq(s.skor[s.kim[0]], 2); eq(s.tl, 30); eq(x.a.kizSeri(x.o.r.gid, [A], 2), 0); assert.ok(!JSON.stringify(a.son).includes(A)); await x.de(a, { t: "tekrar" }); eq(a.son.faz, "lobi");
  await x.de(a, { t: "basla" }); eq(a.son.skor, [0, 0]); await bitir(x); b.readyState = 3; await x.o.webSocketClose(b, 1006); T = x.o.r.seriAt + 1; await x.o.zaman(); eq([a.son.faz, a.son.sonuc.seri.koptu], ["bitti", true]); Date.now = gercek;
});
test("izleyen maçı görür, hiçbir şeye karışamaz; izlemeye kapalı masa kapalıdır", async () => {
  Date.now = () => T; const x = await oda(), a = await x.gir(A), b = await x.gir(B); await x.de(a, { t: "basla" }); eq(x.a.kizNerede([a.son.oy[0].pid, a.son.oy[1].pid, "yok"]), { [a.son.oy[0].pid]: "ABCD", [a.son.oy[1].pid]: "ABCD" });
  const c = new WS(); x.ws.push(c); await x.o.webSocketMessage(c, JSON.stringify({ t: "hello", token: C, izle: true })); eq([c.son.ben, c.son.faz, a.son.izl, a.son.oy.length], [-1, "oyun", 1, 2]); const r = x.o.r, n = r.n; for (const m of [{ t: "zar", n }, { t: "soz", x: "🔥" }, { t: "ayar", s: { kisi: 4 } }, { t: "tekrar" }, { t: "basla" }, { t: "konus", on: true }, { t: "kart", n }]) await x.de(c, m); eq([r.n, r.faz], [n, "oyun"]); assert.ok(!c.l.some((m) => m.t === "soz")); assert.ok(!JSON.stringify(c.l).includes(A));
  await bitir(x); eq(c.son.faz, "bitti"); eq(c.son.sonuc.ben, null); await x.de(c, { t: "tekrar" }); eq(r.faz, "bitti"); eq(x.a.kizNerede([a.son.oy[0].pid]), {}); c.readyState = 3; await x.o.webSocketClose(c, 1006); eq(a.son.izl, 0);
  await x.de(a, { t: "tekrar" }); await x.de(a, { t: "ayar", s: { izle: false } }); await x.de(a, { t: "basla" }); const d = new WS(); x.ws.push(d); await x.o.webSocketMessage(d, JSON.stringify({ t: "hello", token: C, izle: true })); eq(d.kod, 4005); eq(x.a.kizNerede([a.son.oy[0].pid]), {}); Date.now = gercek;
});
test("sıra bildirimi: yalnız ekranda olmayana gider, giderse süre dolana kadar beklenir", async () => {
  Date.now = () => T; const x = await oda(), a = await x.gir(A), b = await x.gir(B), g = []; x.a.kizCagir = (k) => (g.push(k), true); x.o.ctx.waitUntil = (p) => p; await x.de(a, { t: "basla" }); const r = x.o.r, S = r.S, w = [a, b][S.turn], k = [A, B][S.turn]; x.o.cagirBak(); eq(g, []);
  await x.de(w, { t: "gizli", on: true }); await new Promise((y) => setTimeout(y, 5)); eq(g, [k]); x.o.cagirBak(); eq(g.length, 1, "art arda gitmez"); w.readyState = 3; await x.o.webSocketClose(w, 1006); eq(x.o.isAt(), r.son + 900); await x.o.zaman(); Date.now = gercek;
});
test("giriş ödülü: yedi gün artar, 7. gün ürün verir, gün atlanınca başa döner", () => {
  Date.now = () => T; const a = arena(); a.ensure(A, "ALİ"); let tl = a.kizMe(A).tl; for (let g = 1; g <= 7; g++) { eq(a.kizMe(A).giris, { al: false, gun: g }); const o = a.kizma(A, { act: "giris" }); eq(o.odul[0].tl, Y.GIRIS_TL[g - 1]); eq(o.odul.length, g === 7 ? 2 : 1); tl += o.odul[0].tl; eq(o.tl, tl); assert.ok(a.kizma(A, { act: "giris" }).error); T += 864e5; } eq(a.kizMe(A).own.length, 1); eq(a.kizMe(A).giris.gun, 1); a.kizma(A, { act: "giris" }); T += 2 * 864e5; eq(a.kizMe(A).giris.gun, 1); Date.now = gercek;
});
test("sezon yolu: puanla açılır, bir kez ödenir, son basamak ayın piyonu; ay bitince ödül kaybolmaz", () => {
  T = Date.UTC(2026, 11, 30, 9); Date.now = () => T; const a = arena(); a.ensure(A, "ALİ"); eq(a.kizMe(A).sezon, { ay: "2027-01", p: 0, al: 0 }); a.kizBitti("s1", [{ k: A, sira: 0, kazandi: true, takim: false, tl: 0, say: { kir: 5 } }, { k: B, sira: 1, kazandi: false, takim: false, tl: 0, say: {} }]); eq(a.kizMe(A).sezon.p, 65); let o = a.kizma(A, { act: "sezon" }); eq(o.odul, [{ tl: Y.sezonOdul("2027-01", 1).tl }]); assert.ok(a.kizma(A, { act: "sezon" }).error);
  T = Date.UTC(2027, 0, 20); eq(a.kizMe(A).sezon.p, 65, "aralıkta kazanılan ocağa sayılır"); a.sql.exec("UPDATE kizma SET sezp=5000 WHERE k=?", A); o = a.kizma(A, { act: "sezon" }); eq([o.odul.length, o.sezon.al, o.odul.at(-1)], [19, 20, { id: "tas/kure" }]); assert.ok(a.kizma(A, { act: "sezon" }).error); eq(a.kizma(A, { act: "kus", c: "tas", u: "kure" }).eq.tas, "kure"); assert.ok(a.kizma(A, { act: "al", c: "tas", u: "yurek" }).error);
  a.kizMe(B); a.sql.exec("UPDATE kizma SET sezp=1300 WHERE k=?", B); T = Date.UTC(2027, 1, 2); eq(a.kizMe(B).sezon, { ay: "2027-02", p: 0, al: 0 }); assert.ok(a.kizMe(B).own.includes("tas/kure")); for (let m = 1; m <= 12; m++) assert.ok(E.urun("tas", Y.sezonOdul(`2027-${String(m).padStart(2, "0")}`, 20).tas)); Date.now = gercek;
});
test("albüm: bütün parçalar gerçek ürün; tamamlanınca bir kez öder", () => {
  for (const [k, , p] of Y.ALBUM) for (const x of p) { const [c, u] = x.split("/"); assert.ok(E.urun(c, u)?.[2] > 0, k + " " + x); } const a = arena(); a.ensure(A, "ALİ"); a.kizMe(A); assert.ok(a.kizma(A, { act: "album", a: "kahve" }).error); a.sql.exec("UPDATE kizma SET own=? WHERE k=?", JSON.stringify(Y.ALBUM[0][2]), A); const tl = a.kizMe(A).tl; eq(a.kizma(A, { act: "album", a: "kahve" }).tl, tl + 150); assert.ok(a.kizma(A, { act: "album", a: "kahve" }).error);
});
test("haftanın turnuvası: cumartesi 21.00'de kendiliğinden başlar, haber verir, sonraki haftaya geçer", async () => {
  const C6 = Date.parse("2027-01-02T21:00:00+03:00"); for (const [t, b] of [["2026-12-30T10:00:00+03:00", 0], ["2027-01-02T20:59:00+03:00", 0], ["2027-01-02T22:30:00+03:00", 0], ["2027-01-02T23:01:00+03:00", 7], ["2027-01-03T00:10:00+03:00", 7]]) eq(Y.haftaBas(Date.parse(t)), C6 + b * 864e5, t);
  T = C6 - 36e5; Date.now = () => T; const a = arena(), g = []; a.kizHaftaDuyur = (l) => void g.push(...l); let al = 0; const depo = new Map(), ws = [], ctx = { waitUntil() {}, blockConcurrencyWhile: (f) => f(), setWebSocketAutoResponse() {}, getWebSockets: () => ws.filter((w) => w.readyState === 1), storage: { get: async (k) => depo.get(k), put: async (k, v) => void depo.set(k, structuredClone(v)), setAlarm: async (t) => void (al = t), deleteAll: async () => depo.clear(), deleteAlarm: async () => {} } };
  const t = new KizTurnuva(ctx, { ARENA: { getByName: () => new Proxy(a, { get: (o, f) => async (...v) => o[f](...v) }) }, KIZMA: { getByName: () => ({ createMac: async () => true }) } }); await new Promise((r) => setImmediate(r)); await t.haftaKur(); eq(al, C6); const gir = async (k) => { const w = new WS(); ws.push(w); await t.webSocketMessage(w, JSON.stringify({ t: "hello", token: k })); w.x = () => w.l.at(-1); return w; }, p = await gir(A), q = await gir(B); await t.webSocketMessage(p, '{"t":"basla"}'); eq(p.x().faz, "lobi", "elle başlatılamaz"); await t.webSocketMessage(p, '{"t":"kayit","on":true}'); eq([p.x().hafta.kayitli, al], [true, C6 - 9e5]); T = al; await t.alarm(); eq(g, [A]); eq(al, C6);
  T = C6; await t.alarm(); eq([p.x().faz, p.x().en, p.x().turlar[0].length], ["oyun", 8, 4]); assert.ok(p.x().turlar[0].some((m) => m.kod)); const z = await gir(C); eq([z.x().ben, z.kod], [-1, undefined], "geç gelen izler"); for (let i = 0; i < 3; i++) { for (const [j, m] of t.r.turlar.at(-1).entries()) if (m.kaz === null) await t.macBitti(i, j, 0); if (i < 2) { t.r.sonraki = 1; await t.alarm(); } } eq(p.x().faz, "bitti"); assert.ok([p, q].some((w) => w.x().odul?.tl === 400)); const s = t.r.sampAd; ws.forEach((w) => (w.readyState = 3)); await t.alarm(); eq([t.r.hafta, t.r.faz, t.r.kayit, t.r.onceki], [C6 + 7 * 864e5, "lobi", [A], s]);
  T = C6 + 7 * 864e5 + 60_000; await t.alarm(); eq(t.r.hafta, C6 + 14 * 864e5, "kimse gelmezse atlanır"); Date.now = gercek;
});

/* ---------- 4.1.0 ---------- */
test("altı köşeli tahta: 60 kare, hedef 60'tan başlar, maçlar kurala uygun biter", () => {
  let s = E.newGame(E.SEAT[6].map((seat) => ({ seat })), { ...BAZ, mode: "surpriz", tas: 4 }); eq([s.L, s.tiles.length, s.players.length], [60, 12, 6]); s.tiles = []; s.players[5].pcs = [58, -1, -1, -1]; s.turn = 5; E.roll(s, 4); eq([E.move(s, 0).to, s.turn], [62, 0]);
  s.players[0].pcs = [47, -1, -1, -1]; s.players[5].pcs = [0, -1, -1, -1]; E.roll(s, 3); eq(E.move(s, 0).cap, { q: 5, i: 0 });
  for (let g = 0; g < 300; g++) { const n = 5 + (g % 2), z = E.newGame(E.SEAT[n].map((seat) => ({ seat, kart: "buz" })), { ...BAZ, mode: g % 3 ? "surpriz" : "klasik", tas: 2, team: n === 6 && g % 4 === 1, safe: g % 5 === 0 }); let a = 0; while (z.phase !== "over") { assert.ok(a++ < 30000); if (E.kartOlur(z) && a % 7 === 0) E.kart(z); else if (z.phase === "roll") E.roll(z, 1 + Math.floor(Math.random() * 6)); else if (z.phase === "pick") { const x = E.botTarget(z, g % 3); assert.ok(E.choose(z, x.q, x.i)); } else assert.ok(E.move(z, E.botPick(z, g % 3))); const k = z.players.flatMap((p) => p.pcs.filter((v) => v >= 0 && v < 60).map((v) => E.abs(p, v, 60))); eq(new Set(k).size, k.length); } eq(new Set(z.rank).size, n); if (z.opts.team) eq(new Set(z.rank.slice(0, 3).map((t) => t % 2)).size, 1); }
});
test("oda: 6 kişi, 3'e 3 takım, bot seviyesi", async () => {
  Date.now = () => T; const x = await oda(), a = await x.gir(A); await x.de(a, { t: "ayar", s: { kisi: 7 } }); eq(a.son.opts.kisi, 2); await x.de(a, { t: "ayar", s: { kisi: 6 } }); await x.de(a, { t: "ayar", s: { team: true } }); await x.de(a, { t: "ayar", s: { zor: 0, tas: 1 } }); eq([a.son.opts.kisi, a.son.opts.team, a.son.opts.zor], [6, true, 0]); await x.de(a, { t: "ayar", s: { kisi: 5 } }); eq(a.son.opts.team, false); await x.de(a, { t: "ayar", s: { kisi: 6 } });
  await x.de(a, { t: "basla" }); eq([a.son.S.L, new Set(a.son.oy.map((o) => o.ad)).size], [60, 6]); await bitir(x, 9000); eq([a.son.faz, a.son.sonuc.rank.length, a.son.sonuc.ozet.length], ["bitti", 6, 6]); const z = a.son.sonuc.ozet; assert.ok(z.every((o) => o.zar > 0 && o.top >= o.zar)); eq(z.reduce((n, o) => n + o.kir, 0), z.reduce((n, o) => n + o.kiril, 0)); Date.now = gercek;
});
test("iddialı masa: herkes kabul eder, TL baştan alınır, önde bitiren alır, toplam değişmez", async () => {
  Date.now = () => T; const x = await oda(), a = await x.gir(A), b = await x.gir(B), tl = (k) => x.a.kizMe(k).tl, hata = (w) => w.l.filter((m) => m.t === "hata").at(-1)?.m; await x.de(a, { t: "ayar", s: { rov: 2 } }); await x.de(a, { t: "ayar", s: { iddia: 30 } }); eq(a.son.opts.iddia, 0); await x.de(a, { t: "ayar", s: { iddia: 100, tas: 1 } }); eq([a.son.opts.iddia, a.son.opts.rov], [100, 1]);
  await x.de(a, { t: "basla" }); eq(a.son.faz, "lobi"); assert.ok(/kabul etmedi/.test(hata(a))); await x.de(b, { t: "varim", on: true, n: 50 }); eq(b.son.oy[1].varim, false, "eski tutar kabul sayılmaz"); await x.de(b, { t: "varim", on: true, n: 100 }); await x.de(a, { t: "ayar", s: { iddia: 50 } }); eq(a.son.oy.map((o) => o.varim), [true, false], "tutar değişince kabul düşer"); await x.de(a, { t: "ayar", s: { iddia: 100 } }); await x.de(b, { t: "varim", on: true, n: 100 });
  x.a.sql.exec("UPDATE kizma SET tl=99 WHERE k=?", B); await x.de(a, { t: "basla" }); assert.ok(/100 TL yok/.test(hata(a))); eq([a.son.faz, tl(A), tl(B)], ["lobi", 200, 99], "biri ödeyemezse kimseden alınmaz"); x.a.sql.exec("UPDATE kizma SET tl=200 WHERE k=?", B);
  await x.de(a, { t: "basla" }); eq([a.son.faz, tl(A), tl(B), a.son.pot], ["oyun", 100, 100, 200]); assert.ok(!JSON.stringify(a.son).includes(A)); await bitir(x); const s = a.son.sonuc, o = [a, b].map((w) => w.son.sonuc.ben), k = s.rank[0]; eq(s.pot, { n: 200, pay: 200, iade: false, kim: [k] }); eq([tl(A), tl(B)], [0, 1].map((i) => 100 + (i === k ? 200 : 0) + o[i].odul + o[i].sandik));
  await x.de(a, { t: "tekrar" }); eq(a.son.oy[1].varim, false); await x.de(b, { t: "varim", on: true, n: 100 }); const e = [tl(A), tl(B)]; if (Math.min(...e) >= 100) { await x.de(a, { t: "basla" }); await x.de(b, { t: "cik" }); await x.de(a, { t: "cik" }); eq([tl(A), tl(B)], e, "herkes çıkınca iade"); }
  const y = await oda(), c = await y.gir(A); await y.de(c, { t: "ayar", s: { iddia: 25 } }); await y.de(c, { t: "basla" }); eq(c.son.faz, "lobi", "botla iddia olmaz"); Date.now = gercek;
});
test("lig ve ezeli rakip: gerçek maçlar sayılır, bırakan puan kaybeder, ilk çıkışta TL gelir", () => {
  const a = arena(); for (const [k, n] of [[A, "ALİ"], [B, "MEHMET"], [C, "CAN"]]) a.ensure(k, n); const R = (k, sira, takim = false) => ({ k, sira, kazandi: sira === 0, takim, tl: 0, say: {} }), P = (k) => a.kizMe(k).lig.p, pid = (k) => a.kizMe(k).pid;
  let o = a.kizBitti("l1", [R(A, 0)]); eq([o[A].lig, P(A)], [undefined, 0], "botla lig yok"); o = a.kizBitti("l2", [R(A, 0), R(B, 1)]); eq([o[A].lig.d, P(A), P(B)], [20, 20, 0]); eq(o[A].rakip, [{ ad: "MEHMET", sen: 1, o: 0 }]);
  a.sql.exec("UPDATE kizma SET lig=95 WHERE k=?", A); const tl = a.kizMe(A).tl; o = a.kizBitti("l3", [R(A, 0), R(B, 2), R(C, 1)]); eq([o[A].lig.ad, o[A].lig.yon, o[A].lig.tl, a.kizMe(A).tl], ["Gümüş", 1, 150, tl + 200]); eq(o[C].lig.d, 3);
  o = a.kizBitti("l4", [R(B, 0)], [A]); eq([P(A), o[B].lig.d], [100, 20]); o = a.kizBitti("l5", [R(B, 0), R(A, 1)]); eq([o[A].lig.ad, o[A].lig.yon], ["Bronz", -1]); a.sql.exec("UPDATE kizma SET lig=95 WHERE k=?", A); o = a.kizBitti("l6", [R(A, 0), R(B, 1)]); eq(o[A].lig.tl, 0, "ödül bir kez");
  eq(a.kizKart(pid(B), A).ara, { sen: 3, o: 2 }); eq(a.kizKart(pid(A), A).rakip.map((x) => [x.ad, x.sen, x.o]), [["MEHMET", 3, 2], ["CAN", 1, 0]]); eq(a.kizArada(B, [pid(A)])[pid(A)], { sen: 2, o: 3 }); a.kizBitti("l7", [R(A, 0, true), R(B, 1, true)]); eq(a.kizKart(pid(B), A).ara.sen, 3, "takım maçı sayılmaz"); assert.ok(a.kizSira().lig.length);
  assert.ok(a.kizma(A, { act: "adver", l: ["orospu"] }).error); assert.ok(a.kizma(A, { act: "adver", l: ["<b>x"] }).error); assert.ok(a.kizma(A, { act: "adver", l: ["x".repeat(15)] }).error); eq(a.kizma(A, { act: "adver", l: [" Kara  Murat ", "", "Paşa", "Dört", "Beş"] }).padl, ["Kara Murat", "", "Paşa", "Dört"]); eq(a.kizGiren(A).padl.length, 4);
});

/* ---------- 4.3: özel modlar, macera, bulmaca, aile ligi, ev ---------- */
const MC = await import("../public/kizma/macera.js"), BL = await import("../public/kizma/bulmaca.js"), { bulBugun } = await import("../src/kizmaEk.js");
test("saat", () => { Date.now = () => T; });
const sonaKadar = async (x) => { let i = 0; while (x.o.r.faz === "oyun") { assert.ok(i++ < 8000); T = Math.max(T, x.o.isAt()) + 1; await x.o.zaman(); } };
test("özel modlar: bütün birleşimler biter, piyonlar üst üste gelmez", () => {
  for (let g = 0; g < 1600; g++) { const n = 2 + (g % 5), tas = [1, 2, 4][g % 3], P = ["kurt", "kedi", "cay", "tavsan", "kule", "ufo"], s = E.newGame(E.SEAT[n].map((seat, i) => ({ seat, yet: g & 1 ? E.yetenek(P[(i + g) % 6]) : null, yetn: 1 })), { ...BAZ, mode: g % 2 ? "surpriz" : "klasik", tas, quick: tas === 1, yet: !!(g & 1), kral: !!(g & 2), olay: !!(g & 4), hazine: !!(g & 8), team: n % 2 === 0 && n > 2 && g % 7 === 0 }); let a = 0;
    while (s.phase !== "over") { assert.ok(a++ < 20000); if (E.olayVar(s)) E.olayYap(s); if (E.botYet(s)) { assert.ok(E.yetKullan(s)); continue; } if (s.phase === "roll") E.roll(s, 1 + Math.floor(Math.random() * 6)); else if (s.phase === "pick") { const x = E.botTarget(s); E.choose(s, x.q, x.i); } else assert.ok(E.move(s, E.botPick(s))); const L = E.uz(s), y = s.players.flatMap((p) => p.pcs.filter((v) => v >= 0 && v < L).map((v) => E.abs(p, v, L))); eq(new Set(y).size, y.length, "aynı karede iki piyon"); } eq([...s.rank].sort(), s.players.map((_, i) => i)); }
});
test("kraliyet: rakibin kralı hiçbir iletide görünmez, düşünce açılır", async () => {
  const x = await oda(), a = await x.gir(A), b = await x.gir(B); await x.de(a, { t: "ayar", s: { kral: true, tas: 4, yet: true, olay: true } }); await x.de(a, { t: "basla" }); for (let i = 0; i < 400 && x.o.r.faz === "oyun"; i++) { T = Math.max(T, x.o.isAt()) + 1; await x.o.zaman(); }
  let n = 0; for (const [w, ben] of [[a, 0], [b, 1]]) for (const m of w.l) if (m.S && m.S.phase !== "over") { const p = m.S.players[1 - ben]; if (!p.dus && !p.tac) { eq(p.kral, null); n++; } assert.ok(m.S.players[ben].kral != null); } assert.ok(n > 20);
});
test("laf: yalnız kıran ve kırılan, birer kez, listedeki sözü söyler", async () => {
  const x = await oda(), a = await x.gir(A), b = await x.gir(B), c = await x.gir(C); await x.de(a, { t: "ayar", s: { mode: "klasik", bot: false, tas: 2 } }); await x.de(a, { t: "basla" }); const S = x.o.r.S, L = () => a.l.filter((m) => m.t === "laf"); await x.de(a, { t: "laf", x: "selam" }); eq(L().length, 0);
  S.turn = 0; S.phase = "move"; S.die = 3; S.players[0].pcs = [7, -1]; S.players[1].pcs = [(E.abs(S.players[0], 10) - S.players[1].seat * 10 + 40) % 40, -1]; await x.de(a, { t: "oyna", n: x.o.r.n, i: 0 }); eq(x.o.r.laf.q, 1);
  await x.de(c, { t: "laf", x: "selam" }); await x.de(a, { t: "laf", x: "küfür" }); await x.de(a, { t: "laf", x: "hesap" }); eq(L().length, 0); await x.de(a, { t: "laf", x: "selam" }); await x.de(a, { t: "laf", x: "yol" }); await x.de(b, { t: "laf", x: "gor" }); eq(L().map((m) => [m.i, m.ne, m.x]), [[0, "kir", "selam"], [1, "kiril", "gor"]]);
});
test("macera: sırayla açılır, yıldız ve patron ödülü bir kez gelir, oda oynanır", async () => {
  eq(MC.BOLUM_N, 40); for (let n = 1; n <= 40; n++) { const s = MC.bolumKur(n, E.yetenek); eq(s.turn, 0); eq(s.players.length, MC.bolum(n).rakip.length + 1); } const a = arena(); a.ensure(A, "ALİ"); eq(a.kizMacAcik(A, 2), false); eq(a.kizMacera(A, "g0", 2, 3), null);
  eq(a.kizMacera(A, "g1", 1, 1).tl, 25); eq(a.kizMacera(A, "g1", 1, 3), null, "aynı maç"); eq(a.kizMacera(A, "g2", 1, 1).tl, 0); eq(a.kizMacera(A, "g3", 1, 3).tl, 10); eq(a.kizMe(A).mc, { 1: 3 }); for (let n = 2; n <= 9; n++) a.kizMacera(A, "h" + n, n, 1); const o = a.kizMacera(A, "p1", 10, 2); eq([o.tl, o.urun], [110, "evo/altinzar"]); eq(a.kizMacera(A, "p2", 10, 3).urun, null); assert.ok(a.kizMe(A).own.includes("evo/altinzar")); assert.ok(a.kizma(A, { act: "al", c: "evo", u: "taht" }).error, "patron ürünü satılmaz"); eq(a.kizma(A, { act: "kus", c: "evo", u: "altinzar" }).eq.evo, "altinzar");
  const y = a.kimlikYenile(A); eq(a.kizMe(y).mc[10], 3);
  for (const n of [1, 4, 7, 14, 22, 40]) { const x = await oda(); for (let i = 1; i < n; i++) { x.a.ensure(A, "ALİ"); x.a.kizMacera(A, "k" + i, i, 1); } x.o.r = null; assert.ok(await x.o.createMacera("ABCD", n)); const w = await x.gir(A); eq([w.son.faz, w.son.ben, w.son.mac.n], ["oyun", 0, n]); await sonaKadar(x); const m = w.son.sonuc.mac; assert.ok(m.y >= 0 && m.y <= 3); eq(x.a.kizMe(A).mc[n] ?? 0, m.y); eq(x.a.kizSira().kaz, []); await x.de(w, { t: "tekrar" }); eq(w.son.faz, "oyun"); }
});
test("bulmaca: sunucu hamleleri kendisi oynatır, ödül günde bir kez", () => {
  const a = arena(); a.ensure(A, "ALİ"); a.ensure(B, "CAN"); const { gun, b } = bulBugun(), coz = (S, n, l) => { if (BL.bulBitti(S)) return l; if (n >= b.o) return null; const L = E.legal(S); for (const i of L.length ? L.map((x) => x.i) : [-1]) { const t = structuredClone(S); BL.bulOyna(t, b, n, i); const r = coz(t, n + 1, [...l, i]); if (r) return r; } return null; }, l = coz(BL.bulKur(b), 0, []); eq(BL.bulDene(b, l), b.o); eq(BL.bulDene(b, l.slice(0, -1)), 0); eq(BL.bulDene(b, [9, 9]), 0); eq(BL.bulDene(b, "x"), 0);
  eq(a.kizBulmaca(A, 0, gun).ben, null); T += 30e3; let r = a.kizBulmaca(A, b.o + 1, gun); eq([r.tl, r.ben.sn], [40, 30]); r = a.kizBulmaca(A, b.o, gun); eq(r.tl, 20); eq(a.kizBulmaca(A, b.o, gun).tl, 0); r = a.kizBulmaca(B, b.o, gun); eq([r.tl, r.ben.yer, r.sira.length], [60, 1, 2]); assert.ok(a.kizBulmaca(A, 1, "2020-01-01").error);
});
test("aile ligi: kur, katıl, puan, ay sonu kupası, ayrıl", () => {
  const a = arena(); a.ensure(A, "ALİ"); a.ensure(B, "CAN"); a.ensure(C, "ECE"); assert.ok(a.kizAile(A, { act: "kur", ad: "orospu" }).error); assert.ok(a.kizAile(A, { act: "kur", ad: "ab" }).error); const kod = a.kizAile(A, { act: "kur", ad: "Yılmaz ailesi" }).acik; eq(a.kizAile(B, { act: "bak", kod }).bak, { kod, ad: "Yılmaz ailesi", say: 1, kur: "ALİ", var: false }); assert.ok(a.kizAile(B, { act: "katil", kod: "QQQQQ" }).error); a.kizAile(B, { act: "katil", kod }); a.kizAile(B, { act: "katil", kod }); eq(a.kizAile(A).aile[0].uye.length, 2);
  const R = (k, sira) => ({ k, sira, kazandi: !sira, takim: false, tl: 0, say: {} }); let o = a.kizBitti("f1", [R(A, 0), R(B, 1), R(C, 2)]); eq(o[A].aile, [{ ad: "Yılmaz ailesi", p: 3 }]); eq(o[B].aile[0].p, 1); eq(o[C].aile, undefined); a.kizBitti("f2", [R(A, 1), R(C, 0)]); eq(a.kizAile(A).aile[0].uye.map((u) => [u.ad, u.puan, u.mac]), [["ALİ", 3, 1], ["CAN", 1, 1]]);
  a.kizBitti("f3", [R(A, 0), R(B, 1)]); a.kizBitti("f4", [R(A, 0), R(B, 1)]); const t0 = T; T += 40 * 864e5; const tl = a.kizMe(A).tl, f = a.kizAile(B).aile[0]; eq([f.son.kim, f.son.puan, f.son.kupa], [["ALİ"], 9, true]); eq(f.uye.map((u) => [u.puan, u.kupa]), [[0, 1], [0, 0]]); a.kizAile(A); eq(a.kizMe(A).tl, tl + 150, "kupa ödülü bir kez"); T = t0 + 40 * 864e5;
  eq(a.kizAile(A, { act: "ayril", kod }).aile, []); eq(a.kizAile(B).aile[0].kur, true); a.kizAile(B, { act: "ayril", kod }); assert.ok(a.kizAile(A, { act: "bak", kod }).error); T = t0; assert.ok(!JSON.stringify(a.kizAile(C)).includes(C));
});
test("macera: rakibin kralı tahta oturunca kral bölümü biter, nedeni yazılır", async () => {
  const x = await oda(); x.a.ensure(A, "ALİ"); for (let i = 1; i < 14; i++) x.a.kizMacera(A, "z" + i, i, 1); x.o.r = null; assert.ok(await x.o.createMacera("ABCD", 14)); const w = await x.gir(A), S = x.o.r.S, p = S.players[1]; S.turn = 1; S.phase = "move"; S.die = 2; p.pcs = [-1, -1, -1, -1]; p.pcs[p.kral] = 39; S.players[0].pcs = [1, 3, -1, -1]; await x.o.oyna(p.kral);
  eq([w.son.faz, w.son.sonuc.mac.y], ["bitti", 0]); const b = MC.bolum(14); eq(MC.neden(b, { kral: 0 }, false), "Rakibin kralı kırılmadan tahtına oturdu."); for (let n = 1; n <= 40; n++) assert.ok(MC.neden(MC.bolum(n), { kir: 0, kiril: 9, el: 99, kral: 0, teslim: 0 }, false).length > 10);
});
