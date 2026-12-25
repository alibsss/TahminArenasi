// Ortak hesap denemesi. Çalışan yerel sunucu ister: node test/hesap.mjs http://localhost:8799
import assert from "node:assert/strict";
const B = process.argv[2] ?? "http://localhost:8799"; if (!/localhost|127\.0\.0\.1/.test(B)) throw new Error("Yalnızca yerel sunucuda çalışır.");
const hex = () => crypto.randomUUID().replaceAll("-", ""), P = () => hex() + "abcd";
const api = async (t, p, b) => { const r = await fetch(B + "/api/hesap" + p, { method: b ? "POST" : "GET", headers: { "x-arena": t }, body: b ? JSON.stringify(b) : undefined }); return r.json(); };
const op = (t, x = {}) => ({ id: hex(), t, ...x });
const pc = P(), tel = P();
let imp = op("aktar", { gold: 3000, owned: ["fr20", "yok", "av20"], sets: [], bag: ["sure", "kotu"], wear: ["fr20"] });
let m = await api(pc, "/esitle", { name: "ALİ", ops: [imp] });
assert.equal(m.fr, "fr20"); assert.ok(m.owned.includes("fr20") && !m.owned.includes("av20")); assert.deepEqual(m.rewards, ["sure"]); assert.equal(m.gold, 3000);
m = await api(pc, "/esitle", { ops: [imp, op("aktar", { gold: 9000 })] }); assert.equal(m.gold, 3000, "aktarım bir kez");
const buy = op("al", { item: "av11" }); m = await api(pc, "/esitle", { ops: [buy] }); const afterBuy = m.gold; assert.ok(m.owned.includes("av11"));
m = await api(pc, "/esitle", { ops: [buy] }); assert.equal(m.gold, afterBuy, "aynı işlem iki kez sayılmaz");
m = await api(pc, "/esitle", { ops: [op("al", { item: "av21" }), op("al", { item: "av35" })] }); assert.equal(m.no.length >= 1, true, "altın yetmezse alınmaz"); assert.ok(m.gold >= 0);
let g = m.gold; m = await api(pc, "/esitle", { ops: [op("mac", { bet: 100, pay: 999999 })] }); assert.equal(m.gold, g + 150, "kazanç bahisle sınırlı");
g = m.gold; m = await api(pc, "/esitle", { ops: [op("mac", { bet: 100, pay: 0 })] }); assert.equal(m.gold, Math.max(0, g - 100));
m = await api(pc, "/esitle", { ops: Array.from({ length: 200 }, () => op("mac", { bet: 0, pay: 50 })) }); assert.ok(m.gold <= g + 3000, "günlük sınır");
m = await api(pc, "/esitle", { ops: [op("jkaz", { item: "x2" }), op("jkul", { item: "sure" }), op("jkul", { item: "sure" })] }); assert.deepEqual(m.rewards, ["x2"]); assert.equal(m.no.length, 1);
// telefondaki hesapla birleştirme
let t = await api(tel, ""); await api(tel, "/al", { item: "fr22" }); t = await api(tel, ""); const tg = t.gold, pg = m.gold;
const { code } = await api(tel, "/tasi", {}); const r = await api(pc, "/getir", { code }); assert.equal(r.token, tel);
t = await api(tel, ""); assert.equal(t.gold, tg + pg - Math.min(200, tg, pg)); assert.equal(t.fr, "fr22"); assert.ok(["fr22", "fr20", "av11"].every((x) => t.owned.includes(x)));
assert.equal((await api(pc, "")).gold, 0, "eski hesap boşaldı"); assert.ok((await api(pc, "/getir", { code })).error, "kod tek kullanımlık");
assert.equal((await api(tel, "/esitle", { ops: [op("aktar", { gold: 9000 })] })).gold, t.gold, "birleşen hesaba yeniden aktarım yok");
console.log("Ortak hesap denemesi geçti.");
// 2.4: süreli satış, tepki paketi, unvan ve arkadaşlık kuralları
{
  const a = P(), b = P(), c = P(), f = (t, x) => api(t, "/arkadas", x);
  await api(a, "/esitle", { name: "ALİ", ops: [op("aktar", { gold: 5000 })] });
  let r = await api(a, "/al", { item: "tp01" }); assert.equal(r.gold, 4800); assert.ok(r.tp.includes("tp01")); assert.ok((await api(a, "/kusan", { item: "tp01" })).error); assert.ok((await api(a, "/unvan", { item: "efsane" })).error, "kazanılmayan unvan takılamaz");
  const A = await f(a, { name: "Ali" }), Bf = await f(b, { name: "Can" });
  assert.match((await f(a, { act: "ekle", code: Bf.code })).msg, /istek gönderildi/); assert.ok((await f(a, { act: "ekle", code: Bf.code })).error); assert.ok((await f(a, { act: "ekle", code: "ZZZZZZ" })).error);
  let s = await f(b, {}); assert.equal(s.gelen[0].name, "ALİ"); assert.equal(s.list.length, 0); const pa = s.gelen[0].pid;
  assert.ok((await f(b, { act: "davet", pid: pa, room: "ABCD" })).error, "arkadaş olmayan çağrılamaz");
  s = await f(b, { act: "kabul", pid: pa }); assert.equal(s.list.length, 1); const pb = (await f(a, { room: "ABCD" })).list[0].pid;
  assert.equal((await f(b, {})).list[0].room, "ABCD"); await f(a, { act: "davet", pid: pb, room: "ABCD" }); assert.equal((await f(b, {})).davet[0].room, "ABCD"); assert.equal((await f(b, { act: "gordu" })).davet.length, 0);
  await f(b, { act: "engelle", pid: pa }); assert.equal((await f(a, {})).list.length, 0); assert.ok((await f(a, { act: "ekle", code: Bf.code })).error, "engellenen istek atamaz"); await f(b, { act: "ac", pid: pa }); assert.match((await f(a, { act: "ekle", code: Bf.code })).msg, /istek/);
  // hesap birleşince arkadaşlık taşınır
  await f(b, { act: "kabul", pid: pa }); await api(c, ""); const { code } = await api(c, "/tasi", {}); await api(a, "/getir", { code }); assert.equal((await f(c, {})).list.length, 1); assert.equal((await f(b, {})).list.length, 1);
  // paketi olmayan tepki gönderemez
  const room = (await (await fetch(B + "/api/rooms", { method: "POST", body: JSON.stringify({ token: b }) })).json()).code, got = [], ws = (t, n) => new Promise((ok) => { const w = new WebSocket(`${B.replace("http", "ws")}/api/rooms/${room}/ws`); w.onopen = () => { w.send(JSON.stringify({ t: "hello", token: t })); w.send(JSON.stringify({ t: "join", name: n })); setTimeout(() => ok(w), 500); }; w.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === "tepki") got.push(m.k); }; });
  const w1 = await ws(b, "Can"), w2 = await ws(c, "Ali"), go = (w, k) => new Promise((ok) => { w.send(JSON.stringify({ t: "tepki", k })); setTimeout(ok, 300); });
  await go(w1, "cilgin"); await go(w1, "constructor"); assert.equal(got.length, 0); await go(w2, "cilgin"); await go(w2, "begen"); assert.deepEqual(got, ["cilgin", "cilgin"], "3 saniyede bir"); w1.close(); w2.close();
}
console.log("Arkadaş, tepki ve unvan denemesi geçti.");
