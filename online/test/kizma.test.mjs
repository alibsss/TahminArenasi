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
  for (const [c] of U.CAT) { const l = U.ITEM[c]; assert.ok(l.length >= 28 && l.length <= 30, `${c}: ${l.length}`); eq(new Set(l.map((x) => x[0])).size, l.length); eq(new Set(l.map((x) => x[1])).size, l.length, c + " adları"); for (const n of [0, 1, 2, 3]) assert.ok(l.filter((x) => U.nadir(x) === n).length >= 4, c + n); eq(l[0][2], 0); }
});
test("aynı piyondan masada bir tane olur: çekiliş eşit, seçilen piyon kapılmaz", async () => {
  Date.now = gercek; const say = [0, 0, 0, 0], K = [A, B, C, "d".repeat(24)];
  for (let g = 0; g < 400; g++) { const x = await oda(); for (const k of K) { x.a.ensure(k, k[0]); x.a.kizMe(k); x.a.sql.exec("UPDATE kizma SET own='[\"tas/tekerlek\"]', eq='{\"tas\":\"tekerlek\"}' WHERE k=?", k); } const w = []; for (const k of K) w.push(await x.gir(k)); const t = w[0].son.oy.map((u) => u.eq.tas); eq(t.filter((y) => y === "tekerlek").length, 1); eq(t.filter((y) => y === "klasik").length, 3); say[t.indexOf("tekerlek")]++; if (!g) assert.ok(w.some((y) => y.l.some((m) => m.t === "piyon" && m.ist === "tekerlek"))); }
  assert.ok(say.every((n) => n > 60 && n < 145), say.join());
  const x = await oda(); for (const [k, own, tas] of [[A, ["tas/kurt", "tas/simit"], "kurt"], [B, ["tas/kurt", "tas/aslan", "tas/simit"], "simit"]]) { x.a.ensure(k, k[0]); x.a.kizMe(k); x.a.sql.exec("UPDATE kizma SET own=?, eq=? WHERE k=?", JSON.stringify(own), JSON.stringify({ tas }), k); }
  const a = await x.gir(A), b = await x.gir(B), T_ = () => b.son.oy.map((u) => u.eq.tas); eq(T_(), ["kurt", "simit"]); await x.de(b, { t: "tas", x: "kurt" }); eq(T_(), ["kurt", "simit"], "kapılan piyon alınamaz"); assert.ok(b.l.at(-1).m.includes("başka birini")); await x.de(b, { t: "tas", x: "aslan" }); eq(T_(), ["kurt", "aslan"]); await x.de(b, { t: "tas", x: "anka" }); eq(T_()[1], "aslan", "sahip olunmayan seçilemez"); eq([a.son.taslar.length, b.son.taslar.length, "taslar" in a.son.oy[1]], [3, 4, false]);
  x.a.kizma(A, { act: "kus", c: "tas", u: "simit" }); await x.de(a, { t: "yenile" }); eq(T_(), ["simit", "aslan"]); await x.de(a, { t: "basla" }); eq(a.son.oy.map((u) => u.eq.tas), ["simit", "aslan"]);
});
