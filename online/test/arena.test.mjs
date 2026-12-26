// Hesap sunucusunu gerçek SQLite üzerinde, saati ileri alarak dener. Ağ kullanmaz.
import BANK from "../src/questions.json" with { type: "json" };
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
registerHooks({ resolve: (s, c, n) => (s === "cloudflare:workers" ? { url: "data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}", shortCircuit: true } : n(s, c)) });
const { Arena } = await import("../src/arena.js");
const { TASKS, level, need, pickTasks, quiet, XP } = await import("../public/ilerleme.js");
const { encrypt, unb64, b64, validSub, sendPush, newKeys } = await import("../src/push.js");

let T = Date.UTC(2026, 11, 26, 9); Date.now = () => T;                     // 12.00 Türkiye
function make(db = new DatabaseSync(":memory:")) {
  const x = { db, alarm: null, jobs: [] };
  const sql = { exec(q, ...v) { if (!v.length && q.includes(";")) { db.exec(q); return { toArray: () => [] }; } const s = db.prepare(q); const r = /^\s*SELECT/i.test(q) ? s.all(...v) : (s.run(...v), []); return { toArray: () => r.map((o) => ({ ...o })) }; } };
  x.a = new Arena({ waitUntil: (p) => x.jobs.push(p), storage: { sql, transactionSync(f) { db.exec("SAVEPOINT s"); try { const r = f(); db.exec("RELEASE s"); return r; } catch (e) { db.exec("ROLLBACK TO s"); throw e; } }, getAlarm: async () => x.alarm, setAlarm: async (t) => { x.alarm = t; } } }, {});
  return x;
}
let n = 0; const A = "a".repeat(24), B = "b".repeat(24), C = "c".repeat(24);
const row = (k, o = {}) => ({ k, pay: 0, count: 1, win: 0, points: 10, exact: 0, bet: 0, cats: [], real: true, resim: 0, rank: 1, ...o });
const dost = (a, x, y) => { const code = a.friends(y, { name: "Y" }).code; a.friends(x, { act: "ekle", code, name: "X" }); a.friends(y, { act: "kabul", pid: a.me(x).pid }); };

test("seviye eğrisi: 100 puan, her seviyede 25 fazlası, en çok 50", () => {
  assert.deepEqual([level(0).l, level(99).l, level(100).l, level(224).l, level(225).l], [1, 1, 2, 2, 3]);
  let s = 0; for (let l = 1; l < 50; l++) s += need(l); assert.equal(level(s - 1).l, 49); assert.equal(level(s).l, 50); assert.equal(level(9e9).l, 50);
});
test("maç puanı, seviye altını bir kez, gerçek olmayan maçta puan yok", () => {
  const { a } = make(); a.ensure(A, "A"); a.ensure(B, "B"); a.sql.exec("UPDATE gun SET g='[]'"); const g0 = a.me(A).gold;
  const rows = [row(A, { win: 1, rank: 0, exact: 5 }), row(B)]; const got = a.settle("m1", rows);
  assert.ok(got[A].some((x) => x.startsWith("sv:"))); const m = a.me(A), xp = a.xp(A);
  assert.ok(xp >= XP.mac + XP.birinci + 5 * XP.tam); assert.equal(a.settle("m1", rows), false); assert.equal(a.xp(A), xp); assert.equal(a.me(A).gold, m.gold); assert.ok(m.gold > g0);
  a.settle("m2", [row(A, { real: false, win: 1, exact: 5 }), row(B, { real: false })]); assert.equal(a.xp(A), xp);
  a.settle("m3", [row(A, { rank: undefined }), row(B, { rank: undefined })]); assert.equal(a.xp(A), xp);
});
test("eski oyuncu geçmişine göre başlar: çerçeve var, geçmiş seviye altını yok", () => {
  const { a } = make(); a.ensure(A, "A"); a.sql.exec("UPDATE acc SET games=100, wins=40, exact=30, gold=777 WHERE k=?", A);
  const m = a.me(A); assert.equal(m.sv, level(100 * 20 + 40 * 30 + 30 * 10).l); assert.ok(m.sv >= 10); assert.equal(m.gold, 777); assert.ok(m.owned.includes("fr51"));
  assert.ok(a.buy(A, "fr55").error); assert.ok(a.equip(A, "fr55").error); assert.equal(a.equip(A, "fr51").fr, "fr51"); assert.equal(a.me(A).gold, 777);
});
test("atlanan seviyelerin çerçeveleri ve altını", () => {
  const { a } = make(); a.ensure(A, "A"); const g = a.me(A).gold; let s = 0; for (let l = 1; l < 50; l++) s += need(l);
  a.addXp(A, s); const m = a.me(A); assert.equal(m.sv, 50); assert.equal(m.gold, g + 49 * 25); assert.deepEqual(["fr51", "fr52", "fr53", "fr54", "fr55"].filter((x) => !m.owned.includes(x)), []);
  a.addXp(A, 500); assert.equal(a.me(A).gold, g + 49 * 25);
});
test("görev seçimi: üç zorluk, dünkü yok, aynı sayaç iki kez yok, arkadaşsıza arkadaş görevi yok", () => {
  let old = []; for (let i = 0; i < 3000; i++) { const t = pickTasks(old, i % 2 === 0), o = t.map((id) => TASKS.find((x) => x.id === id)); assert.deepEqual(o.map((x) => x.z), [0, 1, 2]); assert.equal(new Set(o.map((x) => x.k)).size, 3); assert.ok(!t.some((x) => old.includes(x))); if (i % 2) assert.ok(!t.includes("dost1")); old = t; }
});
test("görev ödülü bir kez alınır, bitmeyen alınmaz, gece yenilenir ve alınmayan ödül kaybolmaz", () => {
  const { a } = make(); a.ensure(A, "A"); a.me(A);
  a.sql.exec("UPDATE gun SET g=? WHERE k=?", JSON.stringify([{ id: "mac2", v: 0, ok: 0, al: 0 }, { id: "tam3", v: 0, ok: 0, al: 0 }, { id: "kazan2", v: 0, ok: 0, al: 0 }]), A);
  assert.ok(a.odul(A, "mac2").error); assert.ok(a.odul(A, "hep").error); assert.ok(a.odul(A, "yok").error);
  a.settle("x1", [row(A, { win: 1, exact: 1 }), row(B)]); const got = a.settle("x2", [row(A, { win: 1, exact: 2 }), row(B)]);
  assert.deepEqual(got[A].filter((x) => x.startsWith("gorev")), ["gorev:mac2", "gorev:tam3", "gorev:kazan2"]);
  const g = a.me(A).gold; assert.equal(a.odul(A, "mac2").gold, g + 20); const again = a.odul(A, "mac2"); assert.equal(again.gold, g + 20); assert.ok(again.tekrar && !again.odul);
  assert.equal(a.odul(A, "hep").gold, g + 60); assert.equal(a.odul(A, "hep").gold, g + 60);
  T = Date.UTC(2026, 11, 26, 20, 59, 59); assert.equal(a.me(A).gold, g + 60); const old = a.me(A).gun.gorev.map((x) => x.id);
  T += 1000; const m = a.me(A); assert.equal(m.gold, g + 60 + 35 + 50, "alınmayan iki ödül gece hesaba geçti"); assert.ok(!m.gun.gorev.some((x) => old.includes(x.id) || x.v)); assert.equal(a.me(A).gold, g + 145);
  T = Date.UTC(2026, 11, 26, 9);
});
test("giriş ödülü: 10 altınla başlar, 7. gün 100, gün kaçınca başa döner", () => {
  const { a } = make(), T0 = T; a.ensure(A, "A"); const al = () => { const r = a.odul(A, "giris"); return r.odul ?? 0; };
  const got = []; for (let i = 0; i < 8; i++) { got.push(al()); assert.equal(al(), 0); T += 864e5; } assert.deepEqual(got, [10, 15, 25, 35, 50, 70, 100, 10]);
  al(); T += 2 * 864e5; const o = a.me(A); assert.equal(o.gun.giris.gun, 1); assert.equal(al(), 10); T = T0;
});
test("karne: yalnız arkadaşlar, iki taraftan doğru, son 5 maç, takım arkadaşı yenilmez", () => {
  const { a } = make(); a.ensure(A, "A"); a.ensure(B, "B"); a.ensure(C, "C"); const pa = a.me(A).pid, pb = a.me(B).pid;
  a.settle("k0", [row(A, { win: 1, rank: 0 }), row(B)]); assert.ok(a.friends(A, { act: "karne", pid: pb }).error); dost(a, A, B); assert.equal(a.friends(A, { act: "karne", pid: pb }).karne.n, 0, "eski maç uydurulmaz");
  for (let i = 0; i < 6; i++) { T += 1000; a.settle("k1" + i, [row(A, { win: i < 4 ? 1 : 0, rank: i < 4 ? 0 : 1, exact: 1, points: 20 + i }), row(B, { win: i < 4 ? 0 : 1, rank: i < 4 ? 1 : 0, exact: 2 }), row(C, { rank: 2 })]); }
  a.settle("k2", [row(A, { win: 1, rank: 0, team: 0 }), row(B, { win: 1, rank: 0, team: 0 })]); a.settle("k3", [row(A, { rank: 1 }), row(B, { rank: 1 })]);
  const x = a.friends(A, { act: "karne", pid: pb }).karne, y = a.friends(B, { act: "karne", pid: pa }).karne;
  assert.deepEqual([x.n, x.ben, x.o, x.tamBen, x.tamO], [8, 4, 2, 6, 12]); assert.deepEqual([y.n, y.ben, y.o, y.tamBen, y.tamO], [8, 2, 4, 12, 6]); assert.equal(x.son.length, 5); assert.deepEqual(x.son.slice(0, 3).map((s) => s.w), ["esit", "takim", "o"]); assert.equal(y.son[2].w, "ben"); assert.equal(x.son[2].ben, 25);
  const f = a.friends(A, {}); assert.deepEqual(f.en, { cok: { pid: pb, n: 8 }, zor: { pid: pb, n: 2 }, yen: { pid: pb, n: 4 } }); assert.ok(a.friends(C, { act: "karne", pid: pa }).error);
  // hesap taşınınca karne ve seviye gelir
  const D = "d".repeat(24); a.ensure(D, ""); const xp = a.xp(A); a.merge(A, D); assert.equal(a.xp(D), xp); assert.equal(a.xp(A), 0); const z = a.friends(D, { act: "karne", pid: pb }).karne; assert.deepEqual([z.n, z.ben, z.o, z.son.length], [8, 4, 2, 5]);
  a.friends(D, { act: "sil", pid: pb }); assert.ok(a.friends(D, { act: "karne", pid: pb }).error); assert.ok(a.friends(B, { act: "karne", pid: a.me(D).pid }).error); assert.equal(a.friends(D, {}).en.cok, null);
});
test("birleştirmede günün ödülü ikinci kez alınamaz", () => {
  const { a } = make(); a.ensure(A, "A"); a.ensure(B, "B"); a.odul(A, "giris"); a.merge(A, B); assert.ok(a.odul(B, "giris").tekrar);
});
const phone = async () => { const k = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), auth = crypto.getRandomValues(new Uint8Array(16)); return { k, auth, pub: new Uint8Array(await crypto.subtle.exportKey("raw", k.publicKey)) }; };
/** Telefonun yaptığı çözme işi: RFC 8291 */
async function open(p, body) {
  const te = new TextEncoder(), salt = body.slice(0, 16), len = body[20], pub = body.slice(21, 21 + len), data = body.slice(21 + len), H = async (s, i, info, l) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: s, info }, await crypto.subtle.importKey("raw", i, "HKDF", false, ["deriveBits"]), l * 8));
  const sec = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", pub, { name: "ECDH", namedCurve: "P-256" }, false, []) }, p.k.privateKey, 256));
  const ikm = await H(p.auth, sec, Buffer.concat([te.encode("WebPush: info\0"), p.pub, pub]), 32), key = await crypto.subtle.importKey("raw", await H(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["decrypt"]);
  const out = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: await H(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12) }, key, data)); assert.equal(out.at(-1), 2); return new TextDecoder().decode(out.slice(0, -1));
}
test("bildirim: şifre çözülür, imza geçerli, yabancı adrese gitmez", async () => {
  const p = await phone(), sub = { ep: "https://fcm.googleapis.com/fcm/send/x", p256dh: b64(p.pub), auth: b64(p.auth) }; assert.equal(await open(p, await encrypt(sub, "Merhaba şğıİ")), "Merhaba şğıİ");
  const K = await newKeys(); let req; const F = globalThis.fetch; globalThis.fetch = async (u, o) => { req = o; return { status: 201 }; };
  assert.equal(await sendPush(sub, { t: "x" }, K, "https://ornek.dev"), 201); globalThis.fetch = F;
  const [, h, c, s] = req.headers.authorization.match(/t=([^.]+)\.([^.]+)\.([^,]+), k=/); assert.equal(JSON.parse(Buffer.from(c, "base64url")).aud, "https://fcm.googleapis.com");
  assert.ok(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, await crypto.subtle.importKey("raw", unb64(K.pub), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]), unb64(s), new TextEncoder().encode(`${h}.${c}`)));
  const keys = { p256dh: sub.p256dh, auth: sub.auth }; for (const e of ["https://web.push.apple.com/a", "https://updates.push.services.mozilla.com/a", "https://db5p.notify.windows.com/a"]) assert.ok(validSub({ endpoint: e, keys }), e);
  for (const e of ["http://fcm.googleapis.com/a", "https://ornek.com/a", "https://fcm.googleapis.com.ornek.com/a", "https://localhost/a", "x"]) assert.ok(!validSub({ endpoint: e, keys }), e); assert.ok(!validSub(null));
});
test("bildirim kuralları: 10 dakikada bir davet, kapatma, ölü abonelik, gece hatırlatma yok", async () => {
  const x = make(), { a } = x, p = await phone(), sent = [], F = globalThis.fetch, T0 = T; let status = 201; globalThis.fetch = async (u, o) => { sent.push(JSON.parse(await open(p, o.body))); return { status }; };
  const flush = async () => { while (x.jobs.length) await x.jobs.shift(); return sent.splice(0); };
  try {
    a.ensure(A, "ALİ"); a.ensure(B, "CAN"); await a.pushKey("https://ornek.dev"); assert.equal(await a.pushKey("x"), await a.pushKey("y"), "anahtar değişmez");
    const s = { endpoint: "https://fcm.googleapis.com/fcm/send/b", keys: { p256dh: b64(p.pub), auth: b64(p.auth) } }; assert.deepEqual(a.abone(B, s), { davet: true, istek: true, gorev: false, cihaz: 1 }); assert.ok(a.abone(B, { ...s, endpoint: "https://ornek.com" }).error);
    dost(a, A, B); let m = await flush(); assert.equal(m.length, 1); assert.equal(m[0].tag, "istek"); assert.match(m[0].m, /^X /);
    const pb = a.me(B).pid; T += 80_000; assert.ok(a.friends(A, {}).list[0].bil, "çevrimdışı ama bildirimle çağrılabilir");
    assert.equal(a.friends(A, { act: "davet", pid: pb, room: "ABCD" }).bildirim, "gitti"); m = await flush(); assert.equal(m[0].u, "/o/ABCD"); assert.equal(a.friends(A, { act: "davet", pid: pb, room: "ABCD" }).bildirim, "bekle"); assert.equal((await flush()).length, 0);
    T += 6e5 + 1; a.bildir(B, { davet: false }); a.friends(A, { act: "davet", pid: pb, room: "ABCD" }); assert.equal((await flush()).length, 0, "kapatılan tür gitmez"); a.bildir(B, { davet: true });
    a.bildir(B, { gorev: true }); await flush(); assert.equal(new Date(x.alarm).toISOString(), "2026-12-26T16:00:00.000Z"); T = x.alarm; x.alarm = null; await a.alarm(); m = await flush(); assert.equal(m.length, 1); assert.match(m[0].m, /3 görevin kaldı/); assert.equal(x.alarm, T + 864e5);
    x.alarm = null; T += 60_000; await a.alarm(); assert.equal((await flush()).length, 0, "günde bir kez"); T = Date.UTC(2026, 11, 27, 20, 30); assert.ok(quiet(T)); x.alarm = null; await a.alarm(); assert.equal((await flush()).length, 0, "23.30’da gitmez"); assert.ok(!quiet(Date.UTC(2026, 11, 27, 6))); assert.ok(quiet(Date.UTC(2026, 11, 27, 5, 59)));
    status = 410; a.friends(A, { act: "davet", pid: pb, room: "ABCD" }); await flush(); assert.equal(a.bildir(B, {}).cihaz, 0, "silinen uygulamanın aboneliği temizlenir");
  } finally { globalThis.fetch = F; T = T0; }
});
test("lig: hafta pazartesi 00.00 Türkiye saatiyle döner", async () => {
  const { trWeek, weekLeft } = await import("../public/ilerleme.js");
  assert.equal(trWeek(Date.UTC(2026, 11, 27, 20, 59)), "2026-12-21"); assert.equal(trWeek(Date.UTC(2026, 11, 27, 21)), "2026-12-28"); assert.equal(weekLeft(Date.UTC(2026, 11, 27, 20, 59)), 60_000);
});
test("lig: arkadaş ödülü bir kez, en az 3 kişi, taç bir hafta, sıfırlanan yalnız lig puanı", () => {
  const { a } = make(), T0 = T, D = "d".repeat(24); for (const [k, n] of [[A, "A"], [B, "B"], [C, "C"], [D, "D"]]) a.ensure(k, n);
  dost(a, A, B); dost(a, A, C); a.sql.exec("UPDATE acc SET name='A' WHERE k=?", A);
  a.settle("L1", [row(A, { win: 1, rank: 0, lig: 30 }), row(B, { lig: 20 }), row(C, { rank: 2, lig: 10 }), row(D, { rank: 3, lig: 40 })]);
  a.settle("L2", [row(A, { real: false, lig: 99 }), row(B, { real: false, lig: 99 })]);
  let l = a.ligGor(A); assert.deepEqual(l.dost.map((x) => [x.p, x.s, x.ben]), [[30, 1, true], [20, 2, false], [10, 3, false]]); assert.deepEqual(l.ben, { p: 30, s: 2, n: 4 }); assert.equal(l.genel[0].p, 40);
  a.sql.exec("UPDATE gun SET g='[]', hep=1"); const g = Object.fromEntries([A, B, C, D].map((k) => [k, a.me(k).gold])), xp = a.xp(A), games = a.me(A).games; T += 7 * 864e5;
  // B ve C yalnız A ile arkadaş: onların liginde 2 kişi var, ödül yok
  assert.deepEqual([A, B, C, D].map((k) => a.me(k).gold - g[k] - 0), [150, 0, 0, 0]); assert.equal(a.me(A).gold, g[A] + 150);
  const m = a.me(A); assert.equal(m.tac, 1); assert.equal(m.rz, 2); assert.equal(m.lig.p, 0); assert.deepEqual(m.ligson, { gold: 150, ds: 1, dn: 3, gs: 2 }); assert.equal(a.xp(A), xp); assert.equal(m.games, games); assert.equal(a.me(B).tac, 0);
  l = a.ligGor(A, true); assert.equal(l.gecen.dost.length, 3); assert.equal(l.ben.p, 0); assert.equal(a.me(A).ligson, null);
  T += 7 * 864e5; assert.equal(a.me(A).tac, 0); assert.equal(a.me(A).gold, g[A] + 150); T = T0;
});
test("günün sorusu: herkese aynı, kaldığı yerden, ödül bir kez, cevap bitmeden görünmez, 5 günde ek", () => {
  const { a } = make(), T0 = T; a.ensure(A, "A"); a.ensure(B, "B"); dost(a, A, B); const g = a.me(A).gold;
  const s0 = a.gunluk(A), ids = a.gunSorulari(s0.day); assert.equal(ids.length, 5); assert.equal(new Set(ids).size, 5); assert.equal(s0.soru.id, ids[0]); assert.ok(!JSON.stringify(s0).includes('"a":')); assert.equal(s0.sonuc, null);
  assert.ok(a.gunluk(A, { day: s0.day, i: 0, v: "x" }).error); a.gunluk(A, { day: s0.day, i: 0, v: 5 }); const again = a.gunluk(A, { day: s0.day, i: 0, v: 9 }); assert.equal(again.i, 1); assert.equal(again.soru.id, ids[1]);
  for (let i = 1; i < 5; i++) a.gunluk(A, { day: s0.day, i, v: 5 });
  const e = a.gunluk(A, { day: s0.day, i: 4, v: 5 }); assert.ok(e.bitti && e.sonuc.length === 5 && e.sonuc[0].v === 5 && e.got === null); assert.equal(a.me(A).gold, g + 20); assert.equal(a.me(A).lig.p, e.p);
  assert.equal(a.gunluk(B).soru.id, ids[0]); assert.deepEqual(a.gunluk(B).dost, []); assert.equal(e.dost.length, 1);
  for (let d = 1; d < 5; d++) { T += 864e5; const s = a.gunluk(A); assert.ok(!s.bitti); for (let i = 0; i < 5; i++) a.gunluk(A, { day: s.day, i, v: 1 }); } assert.equal(a.me(A).gold, g + 5 * 20 + 50); assert.equal(a.me(A).gunluk.seri, 5);
  assert.ok(a.gunluk(A, { day: s0.day, i: 0, v: 1 }).yeni, "dünün sorusu bugüne yazılmaz"); T += 2 * 864e5; assert.equal(a.me(A).gunluk.seri, 0); T = T0;
});
test("yakınlık puanı", async () => {
  const { yakinlik: y } = await import("../public/ilerleme.js"); assert.equal(y(1923, 1923, "yil"), 10); assert.equal(y(1920, 1923, "kulupyil"), 8); assert.equal(y(1700, 1923, "yil"), 0); assert.equal(y(100, 100, "x"), 10); assert.equal(y(105, 100, "x"), 7); assert.equal(y(0, 100, "x"), 0); assert.equal(y(-9, -10, "x"), 6);
});
test("hatalı soru: kişi başı bir kez, üç kişide kapanır, sahip açar ya da kapatır", () => {
  const { a } = make(), q = a.gunSorulari("2026-01-01")[0], D = "d".repeat(24); assert.ok(a.hata(A, "yok", "yanlis").error); assert.ok(a.hata(A, q, "toString").error);
  assert.ok(a.hata(A, q, "yanlis").ok); assert.ok(a.hata(A, q, "eski").error); a.hata(B, q, "yanlis"); assert.deepEqual(a.kapali(), []); a.hata(C, q, "eski"); assert.deepEqual(a.kapali(), [q]);
  const l = a.sahip().list; assert.equal(l.length, 1); assert.equal(l[0].st, "bekle"); assert.deepEqual(l[0].tur.map((x) => x.n).sort(), [1, 2]);
  T += 1000; a.sahip({ q, act: "ac" }); assert.deepEqual(a.kapali(), []); T += 1000; a.hata(D, q, "yanlis"); assert.deepEqual(a.kapali(), [], "açıldıktan sonra yeni 3 bildirim gerekir"); a.sahip({ q, act: "kapat" }); assert.deepEqual(a.kapali(), [q]);
});
test("soru paketi: sınırlar, yalnız sahibine, linkle kopya, paketi bilen bulunur", () => {
  const { a } = make(), qs = (n) => Array.from({ length: n }, (_, i) => ({ q: `Ailemizde ${i} numaralı soru?`, a: i }));
  assert.ok(a.paket(A, { act: "kaydet", ad: "Aile", renk: "mavi", qs: qs(4) }).error); assert.ok(a.paket(A, { act: "kaydet", ad: "", renk: "mavi", qs: qs(5) }).error); assert.ok(a.paket(A, { act: "kaydet", ad: "Aile", qs: [...qs(4), qs(1)[0]] }).error, "aynı soru sayılmaz");
  const [p] = a.paket(A, { act: "kaydet", ad: "Aile <b>", renk: "zzz", qs: qs(60) }).list; assert.equal(p.qs.length, 50); assert.equal(p.renk, "mor"); assert.ok(!p.ad.includes("<"));
  assert.deepEqual(a.paket(B).list, []); assert.equal(a.paketAl(B, p.id), null); assert.ok(a.paket(B, { act: "kaydet", id: p.id, ad: "Çalıntı", qs: qs(5) }).error); a.paket(B, { act: "sil", id: p.id }); assert.equal(a.paket(A).list.length, 1);
  const b = a.paket(B, { act: "bak", link: p.link }); assert.equal(b.paket.n, 50); assert.ok(!JSON.stringify(b).includes("numaralı")); const [k] = a.paket(B, { act: "al", link: p.link }).list; assert.ok(k.alinan && k.link !== p.link); assert.ok(a.paket(B, { act: "al", link: k.link }).error);
  assert.deepEqual(a.paketBilen(p.id, [A, B, C]), [A, B]); a.paket(A, { act: "sil", id: p.id }); assert.equal(a.paket(B).list.length, 1); assert.equal(a.paketAl(B, k.id).qs[0].s, "ozel");
});

test("düello: gizli, ödül günde 3, süre dolarsa ödül yok, karnede ayrı", () => {
  const { a } = make(), T0 = T; for (const [k, n] of [[A, "A"], [B, "B"], [C, "C"]]) a.ensure(k, n); dost(a, A, B); const pa = a.me(A).pid, pb = a.me(B).pid, ga = a.me(A).gold, gb = a.me(B).gold;
  assert.ok(a.duello(A, { act: "meydan", pid: a.me(C).pid }).error); const oyna = (iyi) => {
    const d = a.duello(A, { act: "meydan", pid: pb }).d; assert.ok(d.soru && !JSON.stringify(d).includes('"a":')); const qs = JSON.parse(a.q("SELECT qs FROM duello WHERE id=?", d.id)[0].qs), cv = (i) => BANK.find((q) => q.i === qs[i]).a; let x;
    for (let i = 0; i < 5; i++) x = a.duello(A, { act: "cevap", id: d.id, i, v: iyi ? cv(i) : -5 }); assert.ok(!x.d.bitti && x.d.p === undefined); const y = a.duello(B, { id: d.id }); assert.ok(y.d.oBitti && y.d.p === undefined && y.d.po === undefined && !y.d.cevap); assert.equal(a.me(B).duello.sira.length, 1);
    for (let i = 0; i < 5; i++) x = a.duello(B, { act: "cevap", id: d.id, i, v: iyi ? -5 : cv(i) }); a.duello(B, { act: "cevap", id: d.id, i: 4, v: 3 }); return x;
  };
  let x = oyna(true); assert.equal(x.d.sonuc, "o"); assert.equal(x.d.po, 50); assert.equal(x.d.cevap.length, 5); assert.equal(a.me(A).gold, ga + 30); assert.equal(a.me(A).duello.yeni.length, 1); a.duello(A, { id: x.d.id }); assert.equal(a.me(A).duello.yeni.length, 0);
  oyna(false); oyna(true); oyna(true); assert.equal(a.me(A).gold, ga + 60); assert.equal(a.me(B).gold, gb + 30); assert.deepEqual(a.friends(A, { act: "karne", pid: pb }).karne.duello, { ben: 3, o: 1, es: 0 }); assert.equal(a.friends(A, { act: "karne", pid: pb }).karne.n, 0);
  const d = a.duello(A, { act: "meydan", pid: pb }).d; assert.ok(a.duello(B, { act: "meydan", pid: pa }).error); T += 864e5 + 1; assert.equal(a.duello(B, { act: "cevap", id: d.id, i: 0, v: 1 }).d.sonuc, "sure"); assert.equal(a.me(B).gold, gb + 30); assert.ok(a.duello(C, { id: d.id }).error);
  const e = a.duello(A, { act: "meydan", pid: pb }).d; a.duello(B, { act: "red", id: e.id }); assert.equal(a.duello(A).list.find((l) => l.id === e.id).sonuc, "red"); T = T0;
});
test("hediye: seviye, 7 günlük arkadaşlık, günde 1, eşya varsa altın düşmez", () => {
  const { a } = make(), T0 = T; for (const [k, n] of [[A, "A"], [B, "B"], [C, "C"]]) a.ensure(k, n); dost(a, A, B); dost(a, A, C); const pb = a.me(B).pid, pc = a.me(C).pid, V = (x) => a.hediye(A, { act: "ver", item: "tp01", n: 2, ...x }); a.sql.exec("UPDATE acc SET gold=2000 WHERE k=?", A);
  assert.match(V({ pid: pb }).error, /seviye/); a.sql.exec("INSERT INTO sev(k,xp) VALUES(?,5000) ON CONFLICT(k) DO UPDATE SET xp=5000", A); assert.match(V({ pid: pb }).error, /gün sonra/); T += 7 * 864e5 + 1000;
  a.me(A); const g = a.me(A).gold; assert.ok(V({ pid: pb, item: "dn02" }).error); assert.ok(V({ pid: pb, item: "fr51" }).error); assert.ok(V({ pid: pb }).verildi); assert.equal(a.me(A).gold, g - 200); assert.ok(a.me(B).owned.includes("tp01")); assert.equal(a.me(B).hediye[0].kim.pid, a.me(A).pid); a.hediye(B, { act: "gordum" }); assert.equal(a.me(B).hediye.length, 0);
  assert.match(V({ pid: pc }).error, /Bugün/); T += 864e5; const h = a.me(A).gold; assert.match(V({ pid: pb }).error, /zaten var/); assert.equal(a.me(A).gold, h); assert.ok(V({ pid: pc }).verildi); assert.ok(!a.hediye(A, { act: "neler", pid: pc }).list.includes("tp01")); T = T0;
});
test("kazanma dansı: 2 ücretsiz, alınca kuşanılır, avatarı bozmaz", () => {
  const { a } = make(); a.ensure(A, "A"); const av = a.me(A).av; assert.equal(a.me(A).dn, "dn00"); assert.equal(a.equip(A, "dn01").dn, "dn01"); assert.ok(a.equip(A, "dn05").error); a.sql.exec("UPDATE acc SET gold=500 WHERE k=?", A); const r = a.buy(A, "dn02"); assert.equal(r.dn, "dn02"); assert.equal(r.av, av); assert.equal(a.prof(A).dn, "dn02"); assert.equal(a.row(A).gold, 250);
});
test("kulüp: kurma, uygunsuz ad, davet, çıkarma, devir, haftalık yarış bir kez öder", async () => {
  const { uygunsuz } = await import("../src/uygunsuz.js"); for (const x of ["Orospu", "0r0spu çocukları", "s i k", "Amına", "piçler", "SİKTİR", "yarrrak"]) assert.ok(uygunsuz(x), x); for (const x of ["Aslanlar", "Götürücüler", "Sıkı Dostlar", "Bıçak Sırtı", "Klasik Takım", "Pikniktekiler", "Fenerli Kartallar", "Ağırlık", "Kamyoncular", "Ambarlı", "Musiki", "Topçular", "Picasso", "Sikke Avcıları", "Amca Oğulları"]) assert.ok(!uygunsuz(x), x);
  const { a } = make(), T0 = T, D = "d".repeat(24); for (const [k, n] of [[A, "A"], [B, "B"], [C, "C"], [D, "D"]]) a.ensure(k, n); dost(a, A, B); dost(a, C, D); const pid = (k) => a.me(k).pid, xp = (k) => { a.sql.exec("INSERT INTO sev(k,xp) VALUES(?,9000) ON CONFLICT(k) DO UPDATE SET xp=9000", k); a.sql.exec("UPDATE acc SET gold=1000 WHERE k=?", k); };
  assert.match(a.kulup(A, { act: "kur", ad: "Aslanlar" }).error, /seviye/); xp(A); xp(C); a.me(A); a.me(C); const g = a.me(A).gold; assert.ok(a.kulup(A, { act: "kur", ad: "piç" }).error); const k1 = a.kulup(A, { act: "kur", ad: "Aslanlar", renk: "mavi", amblem: "aslan" }); assert.equal(k1.kulup.uyeler.length, 1); assert.equal(a.me(A).gold, g - 200); assert.match(a.kulup(C, { act: "kur", ad: "ASLANLAR!" }).error, /harf/); assert.match(a.kulup(C, { act: "kur", ad: "aslan lar" }).error, /var/); a.kulup(C, { act: "kur", ad: "Kartallar" });
  assert.ok(a.kulup(A, { act: "davet", pid: pid(D) }).error); a.kulup(A, { act: "davet", pid: pid(B) }); const d = a.kulup(B).davet[0]; assert.equal(d.ad, "Aslanlar"); assert.ok(a.kulup(D, { act: "kabul", kid: d.kid }).error); assert.equal(a.kulup(B, { act: "kabul", kid: d.kid }).kulup.uyeler.length, 2); assert.ok(a.kulup(B, { act: "cikar", pid: pid(A) }).error);
  a.settle("K1", [row(A, { win: 1, lig: 30 }), row(B, { lig: 20 }), row(C, { rank: 2, lig: 40 }), row(D, { rank: 3, lig: 90 })]); let y = a.kulup(A); assert.deepEqual(y.yaris.map((x) => [x.ad, x.p]), [["Aslanlar", 50], ["Kartallar", 40]]);
  a.sql.exec("UPDATE gun SET g='[]', hep=1"); const once = [A, B, C, D].map((k) => a.me(k).gold); a.sql.exec("UPDATE friend SET st='sil'"); T += 7 * 864e5; const lig = [A, B, C, D].map((k, i) => a.me(k).gold - once[i]); assert.deepEqual(lig, [50, 50, 0, 0]); assert.deepEqual(a.me(B).kb, { r: "mavi", a: "aslan" }); assert.equal(a.me(C).kb, null); assert.equal(a.me(A).kson.gold, 50); a.kulup(A, { act: "gordum" }); assert.equal(a.me(A).kson, null); assert.equal(a.kulup(A).gecen[0].ad, "Aslanlar"); assert.equal(a.kulup(A).yaris.length, 0);
  a.kulup(A, { act: "devret", pid: pid(B) }); assert.ok(a.kulup(B).kulup.kur); a.kulup(B, { act: "cikar", pid: pid(A) }); assert.equal(a.kulup(A).kulup, null); a.kulup(B, { act: "ayril" }); assert.equal(a.q("SELECT count(*) n FROM kulup")[0].n, 1); T += 7 * 864e5; assert.equal(a.me(B).kb, null); T = T0;
});
test("özel günler: tarihler, satış, görev ödülü bir kez, birleştirme", async () => {
  const { ozelAcik, ozelSirada, ozelSatis } = await import("../public/ozel.js"), T0 = T, g = (s) => Date.parse(s + "+03:00"), ad = (s) => ozelAcik(g(s)).map((e) => e.ev);
  assert.deepEqual(ad("2026-12-26T12:00:00"), ["yilbasi2027"]); assert.deepEqual(ad("2027-02-07T23:59:59"), []); assert.deepEqual(ad("2027-02-08T00:00:00"), ["ramazan2027"]); assert.deepEqual(ad("2027-03-08T23:00:00").sort(), ["ramazan2027", "rb2027"]); assert.deepEqual(ad("2027-05-19T10:00:00").sort(), ["genclik2027", "kb2027"]);
  assert.deepEqual(ad("2027-08-30T10:00:00").sort(), ["yaz2027", "zafer2027"]); assert.deepEqual(ad("2027-10-29T10:00:00"), ["cumhuriyet2027"]); assert.deepEqual(ad("2028-02-10T10:00:00"), []); assert.equal(ozelSirada(g("2026-12-26T12:00:00"))[0].ev, "ramazan2027"); assert.equal(ozelSatis("fr66", g("2027-06-01T00:00:00")), null);
  T = g("2027-10-29T10:00:00"); const { a } = make(); a.ensure(A, "A"); a.ensure(B, "B"); a.sql.exec("UPDATE acc SET gold=5000"); assert.ok(a.buy(A, "fr61").error); assert.ok(!a.buy(A, "fr66").error);
  a.settle("t0", [row(A, { exact: 50, real: false }), row(B, { real: false })]); assert.equal(a.me(A).ozel[0].g[1].v, 0);
  for (let i = 0; i < 5; i++) a.settle("t" + i + 1, [row(A, { exact: 2 }), row(B)]); const o = a.me(A).ozel[0]; assert.deepEqual(o.g.map((x) => [x.v, x.ok]), [[5, true], [10, true], [0, false]]); a.settle("t41", [row(A, { exact: 2 }), row(B)]);
  const once = a.me(A).gold; assert.ok(a.ozelOdul(A, o.ev, "hep").error); assert.equal(a.ozelOdul(A, o.ev, "mac").gold, once + 60); assert.ok(a.ozelOdul(A, o.ev, "mac").error); assert.ok(a.ozelOdul(A, "ramazan2027", "mac").error);
  for (let i = 0; i < 3; i++) a.gunlukBitti(A); a.ozelOdul(A, o.ev, "gun"); a.ozelOdul(A, o.ev, "tam"); assert.equal(a.ozelOdul(A, o.ev, "hep").odul, 100); assert.ok(a.ozelOdul(A, o.ev, "hep").error);
  a.mergeEk(A, B, a.row(A), a.row(B)); assert.ok(a.ozelDurum(B)[0].hep.al); assert.ok(a.ozelOdul(B, o.ev, "mac").error);
  T = g("2027-11-05T10:00:00"); assert.ok(a.me(A).owned.includes("fr66")); assert.ok(!a.equip(A, "fr66").error); assert.ok(a.buy(B, "ef66").error); assert.deepEqual(a.me(A).ozel, []); T = T0;
});
test("çark ödülleri hesaba bir kez yazılır", () => {
  const { a } = make(); a.ensure(A, "A"); const g = a.me(A).gold, x = a.xp(A); a.addReward("m1", A, "g1000"); a.addReward("m1", A, "g1000"); assert.equal(a.me(A).gold, g + 1000); a.addReward("m2", A, "xp"); assert.equal(a.xp(A), x + 40);
  const n = a.me(A).rewards.length, c = a.addReward("m3", A, "cift"); assert.equal(c.cift.length, 2); assert.equal(a.me(A).rewards.length, n + 2); assert.equal(a.addReward("m3", A, "cift"), null); a.addReward("m4", A, "casus"); assert.equal(a.me(A).rewards.length, n + 3);
  let son; const own = a.me(A).owned.length; for (let i = 0; i < 300; i++) { son = a.addReward("e" + i, A, "esya"); if (son.altin) break; assert.ok(!/^(fr6|av4[123]|fr41|ef4[12]|ef6)/.test(son.esya) || /fr60|ef60/.test(son.esya), son.esya); } assert.equal(son.altin, 250); const o = a.me(A).owned; assert.ok(o.length > own + 20); assert.equal(new Set(o).size, o.length);
});
test("jokerler satılmaz; günün sorusunda ve düelloda boş cevap 0 puandır", () => {
  const { a } = make(); a.ensure(A, "A"); a.ensure(B, "B"); a.sql.exec("UPDATE acc SET gold=5000, rewards='[\"x2\",\"sure\"]'"); assert.ok(a.buyJoker(A, "x2").error); assert.equal(a.me(A).gold, 5000); assert.deepEqual(a.me(A).rewards, ["x2", "sure"]);
  let g = a.gunluk(A); for (let i = 0; i < 5; i++) g = a.gunluk(A, { day: g.day, i, v: null }); assert.equal(g.bitti, true); assert.equal(g.p, 0); assert.ok(g.sonuc.every((s) => s.v === null && s.p === 0)); assert.ok(a.gunluk(B, { day: g.day, i: 0, v: "x" }).error);
  const pa = a.me(A).pid ?? a.row(A).pid, pb = a.row(B).pid; a.sql.exec("INSERT INTO friend VALUES(?,?,'dost',1)", pa, pb); let d = a.duello(A, { act: "meydan", pid: pb }).d;
  for (let i = 0; i < 5; i++) a.duello(A, { act: "cevap", id: d.id, i, v: null }); for (let i = 0; i < 5; i++) d = a.duello(B, { act: "cevap", id: d.id, i, v: i === 2 ? 1 : null }).d; assert.equal(d.sonuc, "ben"); assert.equal(d.po, 0);
});
test("birinci, ikinci ve üçüncünün kazandığını da bir kez alır", () => {
  const { a } = make(); a.ensure(A, "A"); a.ensure(B, "B"); const ga = a.me(A).gold, gb = a.me(B).gold;
  for (let i = 0; i < 2; i++) { a.addReward("m:b", B, "g50"); a.carkKopya("m:k:b", A, "g50", null); } assert.equal(a.me(B).gold, gb + 50); assert.equal(a.me(A).gold, ga + 50);
  const e = a.addReward("n:b", B, "cift"); a.carkKopya("n:k:b", A, "cift", e); a.carkKopya("n:k:b", A, "cift", e); assert.deepEqual(a.me(A).rewards, e.cift); assert.deepEqual(a.me(B).rewards, e.cift);
  a.carkKopya("o:k:b", A, "ceza", null); assert.ok(!a.me(A).rewards.includes("ceza")); const x = a.xp(A); a.carkKopya("p:k:b", A, "xp15", null); assert.equal(a.xp(A), x + 15); a.carkKopya("q:k:b", A, "ipucu", null); assert.equal(a.me(A).rewards.length, 3);
});
