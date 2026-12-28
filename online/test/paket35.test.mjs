// Büyük gece turnuvası, sezon yolu, oyuncu soruları, diğer cihazlardan çıkış ve yedek.
import BANK from "../src/questions.json" with { type: "json" };
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
registerHooks({ resolve: (s, c, n) => (s === "cloudflare:workers" ? { url: "data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}", shortCircuit: true } : n(s, c)) });
const { Arena } = await import("../src/arena.js");
const { KIMLIK } = await import("../src/giris.js");
const { yedekAkis } = await import("../src/yedek.js");
const I = await import("../public/ilerleme.js");
const BY = new Map(BANK.map((q) => [q.i, q])), CATS = ["Bilim", "Tarih"], ILK = Date.UTC(2026, 11, 28, 9);
let T = ILK; Date.now = () => T;
function make(db = new DatabaseSync(":memory:")) {
  const x = { db, alarm: null, jobs: [] };
  const sql = { exec(q, ...v) { if (!v.length && q.includes(";")) { db.exec(q); return { toArray: () => [] }; } const s = db.prepare(q); const r = /^\s*SELECT/i.test(q) ? s.all(...v) : (s.run(...v), []); return { toArray: () => r.map((o) => ({ ...o })) }; } };
  x.a = new Arena({ waitUntil: (p) => x.jobs.push(p), storage: { sql, transactionSync(f) { db.exec("SAVEPOINT s"); try { const r = f(); db.exec("RELEASE s"); return r; } catch (e) { db.exec("ROLLBACK TO s"); throw e; } }, getAlarm: async () => x.alarm, setAlarm: async (t) => { x.alarm = t; } } }, {});
  return x;
}
const A = "a".repeat(24), B = "b".repeat(24), C = "c".repeat(24), D = "d".repeat(24), G = I.YILBASI_GECE;

test("yılbaşı turnuvası 31 Aralık 21.00'de, zamanlayıcı yarım saat önceye kurulu", async () => {
  T = ILK; const x = make(); await Promise.all(x.jobs); assert.equal(new Date(G.bas).toISOString(), "2026-12-31T18:00:00.000Z"); assert.equal(x.alarm, G.bas - 30 * 60_000);
  const g = x.a.gece(A); assert.deepEqual([g.faz, g.kayitli, g.kisi, g.soru], ["bekle", false, 0, undefined]); assert.equal(x.a.gece(A, { act: "katil" }).kisi, 1); assert.equal(x.a.gece(A, { act: "katil" }).kisi, 1); assert.ok(x.a.me(A).gece.kayitli);
});
test("turnuva akışı: soru açıkken cevap ve sıralama sızmaz, bir cevap hakkı var, ödül bir kez", () => {
  T = ILK; const { a } = make(); for (const [k, n] of [[A, "A"], [B, "B"], [C, "C"], [D, "D"]]) { a.ensure(k, n); a.gece(k, { act: "katil" }); } const once = Object.fromEntries([A, B, C, D].map((k) => [k, a.me(k).gold]));
  const s = []; for (let i = 0; i < G.n; i++) {
    T = G.bas + i * I.GECE_TUR + 3000; const d = a.gece(A); assert.deepEqual([d.faz, d.i], ["soru", i]); assert.ok(!("a" in d) && !("sira" in d) && !("p" in d) && !("ben" in d)); assert.ok(!JSON.stringify(d).includes('"k":')); s.push(d.soru.id);
    const q = BY.get(d.soru.id); assert.equal(a.gece(B).soru.id, q.i, "herkese aynı soru");
    const r = a.gece(A, { act: "cevap", id: G.id, i, v: q.a }); assert.equal(r.cevabim, q.a); a.gece(A, { act: "cevap", id: G.id, i, v: q.a + 999 }); assert.equal(a.gece(A).cevabim, q.a);
    T += 5000; a.gece(B, { act: "cevap", id: G.id, i, v: q.a }); if (i < 3) a.gece(C, { act: "cevap", id: G.id, i, v: q.a * 1.5 + 1 });
    assert.ok(a.gece(B, { act: "cevap", id: G.id, i: i + 1, v: 5 }).error); T = G.bas + i * I.GECE_TUR + I.GECE_SORU + I.GECE_PAY + 100; assert.ok(a.gece(C, { act: "cevap", id: G.id, i, v: q.a }).error, "süre bitince cevap alınmaz");
    const e = a.gece(A); assert.deepEqual([e.faz, e.a, e.p, e.ben.s], ["cevap", q.a, 10, 1]);
  }
  assert.equal(new Set(s).size, G.n); assert.equal(s.filter((i) => BY.get(i).img).length, 3); assert.ok(s.every((i) => !BY.get(i).ses));
  T = I.geceSon(G) + 10; const m = a.me(A), n = a.me(B), c = a.me(C), d = a.me(D);
  assert.deepEqual([m.gold, n.gold, c.gold, d.gold].map((v, i) => v - once[[A, B, C, D][i]]), [1100, 600, 250, 0], "hız eşitliği bozar, katılıma en az yarısını cevaplayan alır");
  assert.ok(m.owned.includes("fr71") && m.titles.includes("y2027") && n.titles.includes("geceyildiz") && !d.titles.length && !n.owned.includes("fr71")); assert.deepEqual(m.gece.yeni, { s: 1, gold: 1100 });
  T += 60_000; assert.equal(a.me(A).gold, m.gold); const f = a.gece(A, { act: "gordu" }); assert.deepEqual([f.faz, f.kazanc, f.sonuc.length, f.sira.length], ["bitti", 1100, G.n, 3]); assert.equal(a.me(A).gece.yeni, null);
  assert.ok(a.buy(B, "fr71").error && a.equip(B, "fr71").error && a.equip(A, "fr71").fr === "fr71"); T += 4 * 864e5; assert.equal(a.me(A).gece, null);
});
test("iki kişilik turnuvada büyük ödül yok; sahip kurar, değiştirir, iptal eder", async () => {
  T = ILK; const x = make(), { a } = x; assert.ok(a.sahipGece({ act: "geceKur", ad: "Cuma", bas: T, n: 12 }).error); const bas = T + 3 * 36e5; assert.deepEqual(a.sahipGece({ act: "geceKur", ad: "Cuma Gecesi", bas, n: 8 }).simdi, { ad: "Cuma Gecesi", bas, n: 8, kisi: 0 });
  await Promise.all(x.jobs); assert.equal(x.alarm, bas - 30 * 60_000); a.ensure(A, "A"); a.ensure(B, "B"); const g0 = a.me(A).gold; T = bas + 100; const d = a.gece(A); for (const k of [A, B]) a.gece(k, { act: "cevap", id: d.id, i: 0, v: 1 });
  assert.ok(a.sahipGece({ act: "geceIptal" }).error && a.sahipGece({ act: "geceKur", ad: "Başka", bas: T + 36e5, n: 8 }).error); T = bas + 8 * I.GECE_TUR + 5; assert.equal(a.me(A).gold, g0); assert.ok(!a.me(A).owned.includes("fr71"));
  a.sahipGece({ act: "geceKur", ad: "Sonraki", bas: T + 36e5, n: 8 }); assert.equal(a.sahipGece({ act: "geceIptal" }).simdi, null);
});
test("7. gün girişinde sürpriz hediye bir kez gelir", () => {
  T = ILK; const { a } = make(); a.ensure(A, "A"); let r; for (let i = 0; i < 7; i++) { r = a.odul(A, "giris"); assert.equal(!!r.hediye, i === 6, "gün " + (i + 1)); if (i < 6) T += 864e5; }
  assert.ok(r.hediye.esya ? r.owned.includes(r.hediye.esya) : r.hediye.altin); const n = a.me(A).owned.length; assert.ok(a.odul(A, "giris").tekrar); assert.equal(a.me(A).owned.length, n);
});
test("sezon yolu: 1 Ocak'ta açılır, basamak ödülü bir kez, biten sezonun ödülü kaybolmaz", () => {
  T = ILK; const { a } = make(); a.ensure(A, "A"); a.addXp(A, 500); assert.deepEqual([a.me(A).sezon.acik, a.me(A).sezon.p], [false, 0]); assert.ok(a.sezonAl(A).error);
  T = Date.parse("2027-01-01T00:00:01+03:00"); a.addXp(A, 250); assert.deepEqual([a.me(A).sezon.acik, a.me(A).sezon.p, a.me(A).sezon.ad], [true, 250, "Kış Sezonu"]);
  const g = a.me(A).gold, r = a.sezonAl(A); assert.equal(r.sezonAlinan.length, 2); assert.equal(r.gold - g, I.yol("2027-01")[0].v + I.yol("2027-01")[1].v); assert.ok(a.sezonAl(A).error);
  a.sezonEkle(A, 5000); const s = a.sezonAl(A); assert.equal(s.sezonAlinan.length, 28); assert.ok(s.owned.includes("fr72")); assert.ok(s.rewards.length >= 5); assert.ok(a.sezonAl(A).error);
  a.ensure(B, "B"); a.sezonEkle(B, 100); const b = a.me(B).gold; T = Date.parse("2027-02-01T00:00:01+03:00"); const m = a.me(B); assert.equal(m.gold - b, 22); assert.deepEqual([m.sezon.ay, m.sezon.p], ["2027-02", 0]); assert.equal(a.me(B).gold, m.gold);
  for (const ay of ["2027-01", "2027-02"]) { const y = I.yol(ay); assert.equal(y.length, 30); assert.ok(y.every((o) => o.t !== "joker" || I.CARK.some((c) => c.k === o.v && !c.t))); }
});
test("oyuncu sorusu: onaydan sonra çıkar, sahibinin odasında çıkmaz, altın bir kez", () => {
  T = ILK; const { a } = make(); a.ensure(A, "ALİ"); const yaz = (q, x = {}) => a.oneri(A, { act: "yaz", q, a: 7, c: "Bilim", ...x }, CATS); assert.ok(yaz("kısa").error && yaz("Bir haftada kaç gün var?", { a: "7" }).error && yaz("Bir haftada kaç gün var?", { c: "Yok" }).error);
  const r = yaz("Bir haftada kaç gün var?", { kaynak: "Takvim" }); assert.deepEqual([r.list.length, r.list[0].st], [1, "bekle"]); assert.ok(yaz("Bir haftada kaç gün var").error, "aynı soru"); assert.deepEqual(a.oyuncuSorulari([B]), []);
  const s = a.sahipOneri({}, CATS); assert.deepEqual([s.list.length, s.list[0].ad, s.list[0].kaynak], [1, "ALİ", "Takvim"]); const id = s.list[0].id, g = a.me(A).gold; assert.ok(a.sahipOneri({ act: "oneriOnay", oid: id, c: "Yok" }, CATS).error);
  a.sahipOneri({ act: "oneriOnay", oid: id, a: 7, c: "Tarih" }, CATS); assert.equal(a.me(A).gold - g, I.ONERI_GOLD); assert.deepEqual(a.oyuncuSorulari([B]).map((x) => [x.q, x.a, x.c, x.yz]), [["Bir haftada kaç gün var?", 7, "Tarih", "ALİ"]]); assert.deepEqual(a.oyuncuSorulari([B, A + "|DEDE"]), []);
  a.hata(B, id, "yanlis"); assert.ok(a.hata(B, id, "yanlis").error); a.hata(C, id, "yanlis"); assert.deepEqual(a.oyuncuSorulari([B]), [], "iki kişi bildirince durur"); a.sahipOneri({ act: "oneriOnay", oid: id }, CATS); assert.equal(a.me(A).gold - g, I.ONERI_GOLD, "ikinci kez altın yok");
  for (let i = 0; i < 5; i++) assert.ok(!yaz(`Deneme sorusu numara ${"bcdef"[i]} kaçtır?`).error); assert.ok(yaz("Altıncı deneme sorusu kaçtır?").error);
});
test("diğer cihazlardan çıkış: hesap aynen kalır, eski kimlik işe yaramaz, süren maçın kazancı kaybolmaz", async () => {
  T = ILK; const { a, db } = make(); a.ensure(A, "Işık"); a.ensure(A + "|DEDE", "DEDE"); await a.giris("/ac", A, { ad: "Işık", sifre: "arena2026", tel: "0532 123 45 67" }, "1"); a.gece(A, { act: "katil" }); a.odul(A, "giris"); a.oneri(A, { act: "yaz", q: "Bir haftada kaç gün var?", a: 7, c: "Bilim" }, CATS); a.sql.exec("UPDATE acc SET gold=5000 WHERE k=?", A);
  const once = a.me(A), kod = a.moveCode(A); assert.ok((await a.giris("/cikhepsi", A, { sifre: "yanlis99" }, "1")).error); const { token: Y } = await a.giris("/cikhepsi", A, { sifre: "arena2026" }, "1"); assert.match(Y, /^[0-9a-f]{36}$/); assert.equal(a.redeem(kod), null, "bekleyen bağlama kodu geçmez");
  const son = a.me(Y); for (const f of ["gold", "owned", "pid", "fcode", "titles", "giris", "gun", "gece"]) assert.deepEqual(son[f], once[f], f); assert.equal(a.row(A), null); assert.ok(a.row(Y + "|DEDE")); assert.equal(a.oneri(Y, {}, CATS).list.length, 1); assert.equal((await a.giris("/gir", B, { ad: "Işık", sifre: "arena2026" }, "2")).token, Y);
  a.ensure(B, "B"); const row = (k, o) => ({ k, pay: 50, count: 1, win: 0, points: 10, exact: 0, bet: 0, cats: [], real: true, resim: 0, rank: 1, ...o }), got = a.settle("m1", [row(A, { win: 1, rank: 0 }), row(B)]); assert.ok(got[A]); assert.equal(a.me(Y).games, 1); assert.equal(a.row(A), null); a.addReward("m1", A, "g100"); assert.ok(a.me(Y).gold >= once.gold + 150); assert.equal(a.row(A), null);
  // Kimlik taşıyan her tablo listede olmalı; yoksa o tablodaki kayıtlar geride kalır.
  const tab = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name).filter((n) => db.prepare(`SELECT 1 x FROM pragma_table_info('${n}') WHERE name='k'`).get()); assert.deepEqual(tab.filter((n) => n !== "tasindi").sort(), [...KIMLIK].sort());
});
test("yedek eksiksiz okunur ve boş veritabanına aynen geri yüklenir", async () => {
  T = ILK; const { a } = make(); for (let i = 0; i < 450; i++) a.ensure("k" + String(i).padStart(23, "0"), "O" + i); await a.giris("/ac", "k".padEnd(24, "0"), { ad: "Yedek", sifre: "arena2026", tel: "0532 123 45 67" }, "1"); a.gece(A, { act: "katil" });
  const l = (await new Response(yedekAkis(a)).text()).trim().split("\n").map((x) => JSON.parse(x)); assert.ok(l.at(-1).son); assert.ok(!l.some((x) => x.t === "anahtar")); assert.equal(l.filter((x) => x.t === "acc").reduce((n, x) => n + x.r.length, 0), 451);
  const y = make().a; assert.equal(y.yedekYukle(l.filter((x) => x.t)), l.at(-1).n); for (const t of a.yedekTablo()) assert.deepEqual(y.q(`SELECT * FROM ${t}`), a.q(`SELECT * FROM ${t}`), t); assert.ok((await y.giris("/gir", B, { ad: "yedek", sifre: "arena2026" }, "2")).token);
});
