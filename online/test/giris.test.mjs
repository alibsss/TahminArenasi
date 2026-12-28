// Kullanıcı adı ve şifreyle giriş: gerçek SQLite ve gerçek şifre özetiyle, ağ kullanmadan.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
registerHooks({ resolve: (s, c, n) => (s === "cloudflare:workers" ? { url: "data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}", shortCircuit: true } : n(s, c)) });
const { Arena } = await import("../src/arena.js");
const { adAnahtar, adHata, telTemiz, sifreHata, telGizli } = await import("../public/girisKural.js");
let T = Date.UTC(2026, 11, 28, 9); Date.now = () => T;
function make(db = new DatabaseSync(":memory:")) {
  const sql = { exec(q, ...v) { if (!v.length && q.includes(";")) { db.exec(q); return { toArray: () => [] }; } const s = db.prepare(q); const r = /^\s*SELECT/i.test(q) ? s.all(...v) : (s.run(...v), []); return { toArray: () => r.map((o) => ({ ...o })) }; } };
  return new Arena({ waitUntil() {}, storage: { sql, transactionSync(f) { db.exec("SAVEPOINT s"); try { const r = f(); db.exec("RELEASE s"); return r; } catch (e) { db.exec("ROLLBACK TO s"); throw e; } }, getAlarm: async () => null, setAlarm: async () => {} } }, {});
}
const A = "a".repeat(24), B = "b".repeat(24), C = "c".repeat(24), D = "d".repeat(24), TEL = "0532 123 45 67";
const ac = (a, k, ad = "Işık", x = {}) => a.giris("/ac", k, { ad, sifre: "arena2026", tel: TEL, ...x }, "1");

test("ad, şifre ve telefon kuralları", () => {
  for (const x of ["Işık", "IŞIK", "isik", " ı ş ı k"]) assert.equal(adAnahtar(x), "isik");
  assert.ok(adHata("ab") && adHata("a".repeat(17)) && adHata("<b>x") && adHata("12345")); assert.equal(adHata("Ali_34"), "");
  for (const x of ["05321234567", "+90 532 123 45 67", "532-123-4567", "00905321234567", "905321234567"]) assert.equal(telTemiz(x), "905321234567", x);
  assert.equal(telTemiz("+49 151 12345678"), "4915112345678"); for (const x of ["", "0212 123 45 67", "532123", "abc", null]) assert.equal(telTemiz(x), null);
  assert.ok(sifreHata("12345") && sifreHata("123456") && sifreHata("aaaaaaa") && sifreHata("ali_34", "Ali_34")); assert.equal(sifreHata("arena2026"), ""); assert.equal(telGizli("905321234567"), "0532 *** ** 67");
});
test("telefondaki hesap ada bağlanır, silinip yeni kimlikle girince hepsi geri gelir", async () => {
  const a = make(); a.ensure(A, "ESKİ"); a.sql.exec("UPDATE acc SET gold=4321, owned='[\"fr22\"]', games=7 WHERE k=?", A); a.ensure(A + "|DEDE", "DEDE");
  assert.equal(a.me(A).giris, null); const r = await ac(a, A); assert.equal(r.token, A);
  const m = a.me(A); assert.deepEqual([m.gold, m.games, m.owned.includes("fr22"), m.giris], [4321, 7, true, { ad: "Işık", tel: "0532 *** ** 67" }]);
  const g = await a.giris("/gir", B, { ad: "ISIK", sifre: "arena2026" }, "2"); assert.equal(g.token, A); assert.deepEqual(g.yerel, ["DEDE"]); assert.equal(g.misafir, null);
  const s = JSON.stringify(a.q("SELECT * FROM giris")); assert.ok(!s.includes("arena2026"), "şifre açık saklanmaz");
});
test("aynı ad ikinci kez alınamaz, aynı cihaz iki ad alamaz", async () => {
  const a = make(); await ac(a, A); assert.match((await ac(a, B, "işik")).error, /alınmış/); assert.match((await ac(a, A, "Başka")).error, /zaten/);
  const [x, y] = await Promise.all([ac(a, B, "Can"), ac(a, C, "CAN")]); assert.equal([x, y].filter((r) => r.token).length, 1, "aynı anda gelen iki istekten biri kazanır");
  for (let i = 0; i < 3; i++) assert.ok((await ac(a, String(i).repeat(24), "Oyuncu" + i)).token); assert.match((await ac(a, D, "Altinci")).error, /en çok 5/);
});
test("yanlış şifre kilitler, süre geçince açılır, doğru şifre sayacı siler", async () => {
  const a = make(); await ac(a, A); const gir = (s, ip = "9") => a.giris("/gir", B, { ad: "Işık", sifre: s }, ip);
  for (let i = 0; i < 7; i++) assert.match((await gir("yanlis1")).error, /yanlış/); assert.ok((await gir("arena2026")).token);
  for (let i = 0; i < 8; i++) await gir("yanlis1"); assert.match((await gir("arena2026")).error, /15 dakika/, "kilitliyken doğru şifre de geçmez"); assert.ok((await gir("arena2026", "başka ağ")).token);
  T += 16 * 60_000; assert.ok((await gir("arena2026")).token); assert.equal((await a.giris("/gir", B, { ad: "Yokboyle", sifre: "arena2026" }, "9")).error, "Kullanıcı adı ya da şifre yanlış.");
  const r = await Promise.all(Array.from({ length: 20 }, () => gir("yanlis1", "toplu"))); assert.equal(r.filter((x) => /15 dakika/.test(x.error)).length, 12, "aynı anda gelen denemeler de sayılır");
});
test("cihazdaki adsız hesap yalnızca istenirse eklenir", async () => {
  const a = make(); await ac(a, A); a.ensure(B, "ARKADAŞ"); a.sql.exec("UPDATE acc SET gold=900, games=3 WHERE k=?", B); const once = a.me(A).gold;
  const g = await a.giris("/gir", B, { ad: "Işık", sifre: "arena2026" }, "1"); assert.deepEqual(g.misafir, { name: "ARKADAŞ", games: 3, gold: 900 }); assert.equal(a.me(A).gold, once);
  await a.giris("/birlestir", A, { eski: B }, "1"); assert.equal(a.me(A).gold, once + 700); assert.equal(a.me(A).games, 3); assert.equal(a.me(A).giris.ad, "Işık");
  await ac(a, C, "Can"); assert.ok((await a.giris("/birlestir", A, { eski: C }, "1")).error, "adı olan hesap birleştirilemez"); assert.ok((await a.giris("/birlestir", D, { eski: A }, "1")).error);
});
test("şifre sıfırlama: kod yalnızca kayıtlı numaraya hazırlanır, bir kez ve 5 denemeyle sınırlıdır", async () => {
  const a = make(); await ac(a, A); const iste = (tel, ip = "5") => a.giris("/unuttum", B, { ad: "isik", tel }, ip);
  const y = await iste("0555 000 00 00"), d = await iste(TEL); assert.equal(y.msg, d.msg, "numaranın doğruluğu belli edilmez"); assert.equal((await a.sahipHesap({}, D)).istek.length, 1);
  const sif = (kod, sifre = "yeniSifre1", ip = "5") => a.giris("/sifirla", B, { ad: "Işık", kod, sifre }, ip); assert.ok((await sif("000000")).error, "kod verilmeden sıfırlanmaz");
  let k = (await a.sahipHesap({ act: "kodver", u: "isik" }, D)).kod; assert.equal(k.tel, "905321234567"); assert.match(k.kod, /^\d{6}$/); assert.ok(!JSON.stringify(a.q("SELECT * FROM sifir")).includes(k.kod));
  const kotu = k.kod === "111111" ? "222222" : "111111"; for (let i = 0; i < 5; i++) assert.ok((await sif(kotu)).error); assert.match((await sif(k.kod)).error, /Yeni kod/);
  k = (await a.sahipHesap({ act: "kodver", u: "isik" }, D)).kod; const r = await Promise.all([sif(k.kod), sif(k.kod)]); const yk = r.filter((x) => x.token); assert.equal(yk.length, 1); assert.notEqual(yk[0].token, A, "eski cihazların kimliği geçersiz olur"); assert.equal(a.row(A), null);
  assert.ok((await a.giris("/gir", C, { ad: "Işık", sifre: "arena2026" }, "6")).error, "eski şifre geçmez"); assert.ok((await a.giris("/gir", C, { ad: "Işık", sifre: "yeniSifre1" }, "6")).token);
  k = (await a.sahipHesap({ act: "kodver", u: "isik" }, D)).kod; T += 25 * 36e5; assert.ok((await sif(k.kod, "baskaSifre1", "7")).error, "süresi dolan kod geçmez");
});
test("sahip kaybolan eski hesabı bulur ve bağlar", async () => {
  const a = make(); a.ensure(B, "IŞIK"); a.sql.exec("UPDATE acc SET gold=5000, games=20, wins=9 WHERE k=?", B); await ac(a, A);
  const l = await a.sahipHesap({ ara: "ışı" }, ""); assert.deepEqual([l.eski.length, l.eski[0].games, l.uye[0].u], [1, 20, "isik"]);
  assert.match((await a.sahipHesap({ act: "bagla", u: "isik", pid: l.eski[0].pid }, "")).oldu, /eklendi/); const m = a.me(A); assert.deepEqual([m.games, m.gold >= 5000, m.giris.ad], [20, true, "Işık"]);
  assert.ok((await a.sahipHesap({ act: "bagla", u: "isik", pid: a.row(A).pid }, "")).error);
});
test("şifre ve numara değiştirmek şimdiki şifreyi ister", async () => {
  const a = make(); await ac(a, A); assert.match((await a.giris("/sifre", A, { sifre: "yanlis1", yeni: "yeniSifre1" }, "1")).error, /yanlış/); const Y = (await a.giris("/sifre", A, { sifre: "arena2026", yeni: "yeniSifre1" }, "1")).token; assert.ok(a.girisli(Y) && !a.girisli(A));
  assert.ok((await a.giris("/tel", Y, { sifre: "arena2026", tel: "05551112233" }, "1")).error); assert.equal((await a.giris("/tel", Y, { sifre: "yeniSifre1", tel: "05551112233" }, "1")).giris.tel, "0555 *** ** 33"); assert.ok((await a.giris("/sifre", B, { sifre: "x", yeni: "yeniSifre1" }, "1")).error);
});
