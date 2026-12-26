import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CARKLAR } from "../public/ilerleme.js";
import * as E from "../src/engine.js";

const BANK = JSON.parse(readFileSync(new URL("../src/questions.json", import.meta.url)));
const BY = new Map(BANK.map((q) => [q.i, q]));
const CATS = [...new Set(BANK.map((q) => q.c))];
const seeded = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
function setup(n, s = {}, seed = 1) {
  const r = E.newRoom("ABCD", "T0"), rng = seeded(seed);
  for (let i = 0; i < n; i++) E.addPlayer(r, "T" + i, "Oyuncu " + i);
  E.setSettings(r, "T0", s, CATS);
  const go = (now = 0) => E.start(r, "T0", BANK, [], now, rng);
  const tok = (id) => r.players.find((p) => p.id === id).owner;
  const ans = () => BY.get(r.game.qs[r.game.round]).a;
  /** f(id) → cevaptan sapma ya da null (boş) */
  const play = (f, now = 0) => { while (r.phase === "question") { const id = E.currentIds(r)[0], d = f(id); if (d === null) E.passTurn(r, now, BY); else E.guess(r, tok(id), id, ans() + d, now, BY); } };
  const next = () => E.next(r, "T0", BANK, 0, rng);
  return { r, go, tok, ans, play, next, rng };
}

test("soru havuzu geçerli ve tekrarsız", () => {
  assert.ok(BANK.length > 300);
  assert.equal(new Set(BANK.map((q) => q.i)).size, BANK.length);
  for (const q of BANK) assert.ok(q.q.endsWith("?") || q.q.endsWith(")"), q.q), assert.ok(Number.isFinite(q.a)), assert.ok(q.c && q.s);
});
test("aynı soru gelmez, aynı kalıp 6 soru geçmeden tekrarlanmaz", () => {
  for (let k = 0; k < 200; k++) {
    const qs = E.pickQuestions(BANK, 30, seeded(k));
    assert.equal(new Set(qs.map((q) => q.i)).size, 30);
    qs.forEach((q, i) => assert.ok(!qs.slice(Math.max(0, i - 6), i).some((x) => x.s === q.s), `tohum ${k} soru ${i}`));
  }
});
test("tek kategori seçilse de soru seçimi tamamlanır", () => { for (const c of CATS) { const p = BANK.filter((q) => q.c === c); assert.equal(E.pickQuestions(p, 30, seeded(3)).length, Math.min(30, p.length)); } });
test("klasik puanlama ve eşit uzaklık", () => {
  const { r, go, play } = setup(4); go();
  const [a, b, c, d] = r.game.order; play((id) => ({ [a]: 0, [b]: 3, [c]: -3, [d]: 9 })[id]);
  assert.deepEqual([a, b, c, d].map((i) => r.game.score[i]), [5, 4, 4, 2]);
});
test("yalnızca sırası gelen, yalnızca kendi adına, bir kez cevap verir", () => {
  const { r, go, tok } = setup(3); go();
  const [x, y] = r.game.turn;
  assert.throws(() => E.guess(r, tok(y), y, 1, 0, BY), /Sıra sende değil/);
  assert.throws(() => E.guess(r, tok(y), x, 1, 0, BY), /adına/);
  E.guess(r, tok(x), x, 1, 0, BY);
  assert.throws(() => E.guess(r, tok(x), x, 2, 0, BY), /kilitli/);
  assert.throws(() => E.guess(r, tok(y), y, NaN, 0, BY), /sayı/);
});
test("cevap ve başkasının tahmini açıklanmadan gönderilmez", () => {
  const { r, go, tok } = setup(3); go();
  const x = r.game.turn[0]; E.guess(r, tok(x), x, 987654.25, 0, BY);
  for (const t of ["T0", "T1", "T2"]) {
    const v = E.view(r, t, BY, new Set(["T0"]), 0), s = JSON.stringify(v);
    assert.ok(!s.includes("987654.25")); assert.ok(!("a" in v.game) && !v.game.reveal && !v.game.qs);
    assert.ok(!/"T[012]"/.test(s), "başka cihazın gizli kimliği sızdı");
  }
});
test("risk: en yakın iki kat, en uzak -2, puan sıfırın altına inmez", () => {
  const { r, go, play, next } = setup(3, { mode: "risk" }); go();
  const [a, b, c] = r.game.order, f = (id) => ({ [a]: 0, [b]: 1, [c]: 5 })[id];
  play(f); assert.deepEqual([a, b, c].map((i) => r.game.score[i]), [10, 4, 0]);
  next(); play((id) => ({ [a]: 5, [b]: 1, [c]: 0 })[id]); assert.deepEqual([a, b, c].map((i) => r.game.score[i]), [8, 8, 10]);
});
test("kapışma: yalnızca en yakın", () => { const { r, go, play } = setup(3, { mode: "kapisma" }); go(); const [a, b, c] = r.game.order; play((id) => ({ [a]: 0, [b]: 1, [c]: 2 })[id]); assert.deepEqual([a, b, c].map((i) => r.game.score[i]), [5, 0, 0]); });
test("son soru iki kat, oyun seçilen soru sayısında biter", () => {
  const { r, go, play, next } = setup(2, { rounds: 5 }); go(); const [a] = r.game.order; let n = 0;
  while (r.phase !== "final") { play((id) => (id === a ? 0 : 1)); n++; next(); }
  assert.equal(n, 5); assert.equal(r.game.score[a], 30); assert.deepEqual(r.game.winners, [a]);
});
test("eleme: her soruda bir kişi gider, son kalan kazanır", () => {
  const { r, go, play, next } = setup(5, { mode: "eleme" }); go(); const o = r.game.order; let n = 0;
  while (r.phase !== "final") { play((id) => o.indexOf(id)); n++; next(); }
  assert.equal(n, 4); assert.deepEqual(r.game.winners, [o[0]]); assert.deepEqual(r.game.final, o);
});
test("hayatta kalma: 3 can, herkes eşitse kimse kaybetmez, boş bırakan kaybeder", () => {
  const { r, go, play, next } = setup(2, { mode: "hayatta" }); go(); const [a, b] = r.game.order;
  play(() => 1); assert.deepEqual([r.game.lives[a], r.game.lives[b]], [3, 3]); next();
  play((id) => (id === b ? null : 50)); assert.equal(r.game.lives[b], 2); next();
  play((id) => (id === b ? 9 : 1)); next(); play((id) => (id === b ? 9 : 1)); next();
  assert.equal(r.phase, "final"); assert.deepEqual(r.game.winners, [a]);
});
test("takım: çift oyuncu şartı ve toplam puan", () => {
  assert.throws(() => setup(5, { mode: "takim" }).go(), /çift/); assert.throws(() => setup(3, { mode: "takim" }).go(), /en az 4/);
  const { r, go, play, next } = setup(4, { mode: "takim", rounds: 5 }); go(); const o = r.game.order;
  while (r.phase !== "final") { play((id) => (r.game.team[id] === 0 ? 0 : 5)); next(); }
  assert.deepEqual(r.game.winners.sort(), o.filter((id) => r.game.team[id] === 0).sort());
});
test("birincilik eşitse yalnızca eşit kalanlar ek soruda yarışır", () => {
  const { r, go, play, next } = setup(3, { rounds: 5 }); go(); const [a, b, c] = r.game.order;
  for (let i = 0; i < 5; i++) { play((id) => (id === c ? 9 : 1)); next(); }
  assert.equal(r.phase, "question"); assert.deepEqual([...r.game.turn].sort(), [a, b].sort());
  play(() => 2); next(); assert.equal(r.phase, "question", "yine eşit: yeni soru");
  play((id) => (id === b ? 0 : 2)); next();
  assert.equal(r.phase, "final"); assert.deepEqual(r.game.winners, [b]); assert.equal(r.game.final[0], b);
  assert.equal(new Set(r.game.qs).size, r.game.qs.length);
});
test("herkes sürekli boş bırakırsa oyun yine de biter", () => { for (const mode of Object.keys(E.MODES)) { const { r, go, play, next } = setup(mode === "birebir" ? 2 : 4, { mode, rounds: 5 }); go(); let n = 0; while (r.phase !== "final") { play(() => null); next(); assert.ok(++n < 80, mode); } } });
test("aynı anda modunda herkes istediği sırada cevaplar", () => { const { r, go, tok } = setup(3, { order: "ayni" }); go(); for (const id of [...r.game.turn].reverse()) E.guess(r, tok(id), id, 1, 0, BY); assert.equal(r.phase, "reveal"); });
test("süre: sıra değişince yenilenir", () => { const { r, go, tok } = setup(2, { timer: 15 }); go(1000); assert.equal(r.game.deadline, 16000); const id = r.game.turn[0]; E.guess(r, tok(id), id, 1, 5000, BY); assert.equal(r.game.deadline, 20000); });
test("oyun ortasında ayrılan oyuncu sırayı kilitlemez", () => {
  for (let seed = 0; seed < 600; seed++) for (const order of ["sira", "ayni"]) {
    const modes = Object.keys(E.MODES).filter((m) => m !== "birebir"), mode = modes[seed % modes.length], { r, go, tok, ans, next, rng } = setup(mode === "kupa" ? (seed % 2 ? 4 : 8) : 4 + 2 * (seed % 3), { rounds: 5, order, mode }, seed); go(); let n = 0;
    while (r.phase !== "final") {
      assert.ok(++n < 2000);
      if (rng() < 0.03 && r.players.length > 1) { const p = r.players.filter((p) => p.owner !== "T0"); if (p.length) { const x = p[Math.floor(rng() * p.length)]; E.removePlayer(r, x.owner, x.id, 0, BY); continue; } }
      if (r.phase === "reveal") { next(); continue; }
      const ids = E.currentIds(r); assert.ok(ids.length, "sıra boş kaldı"); const id = ids[Math.floor(rng() * ids.length)];
      const sec = r.game.blof?.sec; if (rng() < 0.1) E.passTurn(r, 0, BY); else if (sec) { const l = sec.map((_, i) => i).filter((i) => !sec[i].ids.includes(id)); E.koy(r, tok(id), id, l[Math.floor(rng() * l.length)], 1 + Math.floor(rng() * 3), 0, BY); } else E.guess(r, tok(id), id, ans() + Math.floor(rng() * 5) - 2, 0, BY);
      for (const s of Object.values(r.game.score)) assert.ok(s >= 0);
      E.view(r, "T0", BY, new Set(), 0);
    }
    assert.ok(r.game.winners.length >= 1);
  }
});
test("aynı isim, dolu oda, yetkisiz ayar reddedilir; kurucu kopunca devredilir", () => {
  const { r } = setup(2);
  assert.throws(() => E.addPlayer(r, "X", "oyuncu 1"), /kullanılıyor/);
  assert.throws(() => E.setSettings(r, "T1", { rounds: 5 }, CATS), /kurucusu/);
  assert.throws(() => E.claimHost(r, "T1", new Set(["T0"])), /bağlı/);
  E.claimHost(r, "T1", new Set()); assert.equal(r.host, "T1");
  for (let i = 0; i < 10; i++) E.addPlayer(r, "Y" + i, "y" + i); assert.throws(() => E.addPlayer(r, "Z", "z"), /dolu/);
});
test("PC izleyiciyken oynar, oynarken izleyiciye döner", () => {
  const r = E.newRoom("ABCD", "PC"); E.addPlayer(r, "T1", "a"); E.addPlayer(r, "T2", "b");
  const on = new Set(["PC", "T1", "T2"]); assert.equal(E.view(r, "PC", BY, on, 0).watchers, 1);
  const p = E.addPlayer(r, "PC", "pc"); assert.equal(E.view(r, "PC", BY, on, 0).watchers, 0);
  E.removePlayer(r, "PC", p.id, 0, BY); assert.equal(E.view(r, "PC", BY, on, 0).watchers, 1); assert.equal(r.host, "PC");
});
const finishGame = ({ r, play, next }, f, max = 400) => { let n = 0; while (r.phase !== "final") { play(f); next(); assert.ok(++n < max, "oyun bitmiyor"); } return n; };
test("turnuva: ikili eşleşmeler, tek şampiyon, her kişi sayısında biter", () => {
  for (let n = 3; n <= 12; n++) { const x = setup(n, { mode: "turnuva" }, n); x.go(); const o = x.r.game.order; assert.equal(x.r.game.turn.length, 2); const best = o[n >> 1];
    finishGame(x, (id) => (id === best ? 0 : 1 + o.indexOf(id))); assert.deepEqual(x.r.game.winners, [best]); assert.equal(x.r.game.out.length, n - 1); assert.equal(x.r.game.final.length, n); }
});
test("bire bir: tam 2 kişi, 5 soru alan kazanır", () => { assert.throws(() => setup(3, { mode: "birebir" }).go(), /2 oyuncuyla/); const x = setup(2, { mode: "birebir" }); x.go(); const [a] = x.r.game.order; assert.equal(finishGame(x, (id) => (id === a ? 0 : 1)), 5); assert.deepEqual(x.r.game.winners, [a]); assert.equal(x.r.game.score[a], 5); });
test("final düellosu: ilk ikisi finale kalır, finali kazanan şampiyon olur", () => {
  const x = setup(4, { mode: "final", rounds: 5 }); x.go(); const o = x.r.game.order; for (let i = 0; i < 5; i++) { x.play((id) => o.indexOf(id)); x.next(); }
  assert.equal(x.r.phase, "question"); assert.deepEqual([...x.r.game.turn].sort(), [o[0], o[1]].sort()); finishGame(x, (id) => (id === o[1] ? 0 : 3));
  assert.deepEqual(x.r.game.winners, [o[1]]); assert.deepEqual(x.r.game.final, [o[1], o[0], o[2], o[3]]);
});
test("ani ölüm: yakın yarı kalır", () => { const x = setup(7, { mode: "ani" }); x.go(); const o = x.r.game.order; x.play((id) => o.indexOf(id)); assert.equal(x.r.game.out.length, 3); assert.equal(1 + finishGame(x, (id) => o.indexOf(id)), 4); assert.deepEqual(x.r.game.winners, [o[0]]); });
test("maraton en az 50 soru, zamana karşı süre kısalır ve hız bonusu verir", () => {
  const x = setup(2, { mode: "maraton", rounds: 5 }); x.go(); assert.equal(x.r.game.total, 50);
  const z = setup(2, { mode: "zaman", rounds: 5 }); z.go(); assert.equal(z.r.game.deadline, 20000); const [a] = z.r.game.order; z.play((id) => (id === a ? 0 : 1)); assert.equal(z.r.game.score[a], 7); z.next(); assert.equal(z.r.game.deadline, 19000);
});
test("özel mod: kendi sıralama puanları", () => { const x = setup(3, { mode: "ozel", points: [100, 50, 7, 0, 0, 0, 0, 0, 0, 0] }); x.go(); const o = x.r.game.order; x.play((id) => o.indexOf(id)); assert.deepEqual(o.map((i) => x.r.game.score[i]), [100, 50, 7]); });
test("duraklatma süreyi ve cevabı durdurur", () => { const x = setup(2, { timer: 30 }); x.go(0); E.pause(x.r, "T0", 10000); const id = x.r.game.turn[0]; assert.equal(x.r.game.deadline, null); assert.throws(() => E.guess(x.r, x.tok(id), id, 1, 0, BY), /duraklatıldı/); E.pause(x.r, "T0", 50000); assert.equal(x.r.game.deadline, 70000); });
test("bahis: birinci 2,5 katı ya da 50, ikinci bahsini alır, iptalde iade", () => {
  const mk = () => { const x = setup(3, { rounds: 5 }); x.r.players.forEach((p, i) => { E.setProfile(x.r, p.id, { gold: 200, rewards: [] }); E.setBet(x.r, p.owner, p.id, [100, 40, 0][i]); }); return x; };
  let x = mk(); const [a, b, c] = x.r.players.map((p) => p.id); assert.throws(() => E.setBet(x.r, "T0", a, 15), /10'un/); assert.throws(() => E.setBet(x.r, "T1", a, 10), /kendi/); x.go(); finishGame(x, (id) => [a, b, c].indexOf(id)); assert.deepEqual(x.r.game.pay, { [a]: 250, [b]: 40, [c]: 0 });
  x = mk(); x.go(); finishGame(x, (id) => [c, a, b].indexOf(id)); assert.deepEqual(x.r.game.pay, { [a]: 100, [b]: 0, [c]: 50 });
  x = mk(); x.go(); E.endGame(x.r, "T0"); assert.deepEqual(x.r.game.pay, { [a]: 100, [b]: 40, [c]: 0 }); assert.deepEqual(x.r.game.wheels, []);
});
test("çark: kendi çarkını, bir kez, son üç ödül tekrar etmez", () => {
  const x = setup(2, { rounds: 5 }); const seen = [];
  for (let k = 0; k < 30; k++) { x.go(); const a = x.r.game.order[0], w = () => x.r.game.winners[0]; finishGame(x, (id) => (id === a ? 0 : 1)); assert.throws(() => E.spin(x.r, x.tok(w()) === "T0" ? "T1" : "T0", x.rng, true, w()), /zaten/); const { prize } = E.spin(x.r, x.tok(w()), x.rng); assert.ok(!seen.slice(-3).includes(prize)); seen.push(prize); assert.throws(() => E.spin(x.r, x.tok(w()), x.rng), /zaten/); E.toLobby(x.r, "T0"); }
});
test("ödüller: her biri tanımlandığı gibi çalışır, rakibin göremez", () => {
  const all = Object.keys(E.REWARDS), x = setup(3, { rounds: 10 }); x.r.players.forEach((p) => E.setProfile(x.r, p.id, { gold: 0, rewards: [...all] })); x.go(); const g = x.r.game; g.turn.forEach((id) => (g.score[id] = 4));
  const [a, b, c] = g.turn, t = x.tok(a), use = (k, tg) => { E.checkReward(x.r, t, a, k, tg); E.useReward(x.r, a, k, tg, BANK, BY, 0, x.rng); };
  assert.throws(() => E.checkReward(x.r, x.tok(b), b, "p2"), /sıran/); assert.throws(() => use("ceza"), /kendiliğinden/); assert.throws(() => use("r2", a), /rakip/);
  use("p2"); use("p5"); assert.equal(g.score[a], 11); use("r3", b); use("r2", b); assert.equal(g.score[b], 0); use("al", b); assert.equal(g.score[a], 11); use("al", c); assert.equal(g.score[a], 13); assert.equal(g.score[c], 2);
  const q0 = g.qs[0], d0 = g.deadline; use("sure"); assert.equal(g.deadline, d0 + 10000); use("soru"); assert.notEqual(g.qs[0], q0); use("guclu"); const [lo, hi] = g.hints[a]; assert.ok(lo <= x.ans() && x.ans() <= hi);
  const other = JSON.stringify(E.view(x.r, x.tok(b), BY, new Set(), 0).game); assert.ok(other.includes('"hints":{}')); use("x2"); const s = g.score[a]; x.play((id) => (id === a ? 0 : 5)); assert.equal(g.score[a], s + 10);
});
test("ipucu aralığı bütün sorularda cevabı içerir", () => { for (const q of BANK) for (const k of [true, false]) { const [l, h] = E.hintRange(q, k); assert.ok(l <= q.a && q.a <= h && h > l, q.q); } });
test("kendi soruları: temizlenir, tekrarı atılır, havuza girer", () => { const x = setup(2); E.setCustom(x.r, "T0", [{ q: "Dükkân kaç yılında açıldı?", a: 1998 }, { q: "dükkân kaç yılında açıldı", a: 1 }, { q: "x", a: 1 }, { q: "Geçersiz olan soru", a: "abc" }]); assert.equal(x.r.custom.length, 1); E.setSettings(x.r, "T0", { cats: [E.CUSTOM_CAT] }, [...CATS, E.CUSTOM_CAT]); E.start(x.r, "T0", [...BANK, ...x.r.custom], [], 0, x.rng); assert.equal(x.r.game.total, 1); });
test("oda adı Türkçe ek alır", () => { for (const [n, w] of [["EMRE", "EMRE'NİN ODASI"], ["ALİ", "ALİ'NİN ODASI"], ["OKTAY", "OKTAY'IN ODASI"], ["OĞUZ", "OĞUZ'UN ODASI"], ["GÜL", "GÜL'ÜN ODASI"], ["AYŞE", "AYŞE'NİN ODASI"], ["IŞIL", "IŞIL'IN ODASI"], ["FATMA", "FATMA'NIN ODASI"], ["", "ABCD ODASI"]]) assert.equal(E.roomTitle(n, "ABCD"), w); });
test("Türkçe büyük harf", () => assert.equal(E.normName("  ışıl   ilk<b> "), "IŞIL İLKB"));
test("sürüm numarası her yerde aynı", () => { const f = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8"), v = JSON.parse(f("public/version.json")).v; assert.ok(f("public/app.js").includes(`const VERSION = "${v}"`)); assert.equal(f("yayin-surumu.txt").trim(), v); });

test("resimli soru sayısı: 5'te 5, 10'da 5, sonrası yarı; kapalıyken hiç", () => {
  for (const [rounds, n] of [[5, 5], [10, 5], [20, 10], [50, 25]]) { const x = setup(2, { rounds, resim: true }, rounds); x.go(); const l = x.r.game.qs.map((i) => BY.get(i)); assert.equal(l.length, rounds); assert.equal(l.filter((q) => q.img).length, n); }
  const y = setup(2, { rounds: 20, resim: false }); y.go(); assert.ok(y.r.game.qs.every((i) => !BY.get(i).img));
  const z = setup(2, { rounds: 10, resim: true, cats: ["Tarih"] }); z.go(); assert.equal(z.r.game.qs.filter((i) => BY.get(i).c === "Tarih").length, 5);
});
test("resimli soruda dosya var ve cevap görünümde yok", async () => {
  const { existsSync } = await import("node:fs");
  for (const q of BANK.filter((q) => q.img)) assert.ok(existsSync(new URL(`../public/kozmetik/resim/${q.i}.webp`, import.meta.url)), q.i);
  const x = setup(2, { rounds: 5 }); x.go(); const v = E.view(x.r, "T0", BY, new Set(["T0"]), 0).game; assert.ok(v.img); assert.equal(v.a, undefined); assert.equal(v.reveal, undefined);
});
test("yeni konular: en az 75 soru, kaynaklı, tek konuda da aynı kalıp art arda gelmez", () => {
  for (const c of ["Futbol", "Yemek", "Sinema", "Uzay"]) {
    const l = BANK.filter((q) => q.c === c && q.ek === 2); assert.ok(l.length >= 75, c); assert.ok(l.every((q) => q.k?.length > 5));
    for (let k = 0; k < 40; k++) { const qs = E.pickQuestions(BANK.filter((q) => q.c === c), 20, seeded(k)); qs.forEach((q, i) => assert.ok(!qs.slice(Math.max(0, i - 5), i).some((x) => x.s === q.s), `${c} ${k} ${i}`)); }
  }
});
test("soru paketi: kurucu yarışmaz, yalnız paket ya da yarı yarıya, altın yok", () => {
  const x = setup(3), qs = E.cleanQuestions(Array.from({ length: 12 }, (_, i) => ({ q: `Paket sorusu ${i} nedir?`, a: i })), 50, "Aile", "p"), all = [...BANK, ...qs], by = new Map(all.map((q) => [q.i, q]));
  E.setBet(x.r, "T1", x.r.players[1].id, 0); E.setPaket(x.r, "T0", { id: "1", kok: "1", ad: "Aile", renk: "mor", qs }); assert.equal(x.r.players.length, 2); assert.throws(() => E.addPlayer(x.r, "T0", "KURUCU"), /sunucu/); assert.throws(() => E.setPaket(x.r, "T1", null));
  E.setSettings(x.r, "T0", { rounds: 20, order: "ayni" }, CATS); E.start(x.r, "T0", BANK, [], 0, x.rng); assert.equal(x.r.game.total, 12); assert.ok(x.r.game.qs.every((i) => i[0] === "p")); assert.ok(Object.values(x.r.game.bets).every((b) => b === 0));
  for (let k = 0; k < 12; k++) { for (const p of x.r.players) E.guess(x.r, p.owner, p.id, p.owner === "T1" ? by.get(x.r.game.qs[k]).a : 999, 0, by); E.next(x.r, "T0", BANK, 0, x.rng); }
  assert.equal(x.r.phase, "final"); assert.ok(Object.values(x.r.game.pay).every((v) => v === 0)); assert.deepEqual(x.r.game.wheels, []); E.toLobby(x.r, "T0"); assert.ok(x.r.paket);
  E.setSettings(x.r, "T0", { rounds: 10, karisik: true }, CATS); E.start(x.r, "T0", BANK, [], 0, x.rng); assert.equal(x.r.game.total, 10); assert.equal(x.r.game.qs.filter((i) => by.get(i).c === "Aile").length, 5);
});

const kupaKur = (n, seed) => { const x = setup(n, { mode: "kupa", order: "ayni" }, seed); x.go(); x.cev = (f) => { for (const id of [...x.r.game.turn]) E.guess(x.r, x.tok(id), id, f(id), 0, BY); }; x.dogru = () => BY.get(x.r.game.qs[x.r.game.round]).a; return x; };
test("turnuva: 4 ve 8 kişi, 5 soru, kazanan tur atlar, ödül", () => {
  for (const [n, tur, pay] of [[4, 2, [100, 0]], [8, 3, [200, 75]]]) {
    const x = kupaKur(n, n), sira = [...x.r.game.order], guc = (id) => sira.indexOf(id); assert.equal(x.r.game.kupa.es.length, n / 2); let q = 0;
    while (x.r.phase !== "final") { const d = x.dogru(); x.cev((id) => d + guc(id)); q++; assert.equal(E.view(x.r, "T0", BY, new Set(), 0).game.reveal.a, d); x.next(); }
    assert.equal(q, 5 * tur); assert.deepEqual(x.r.game.winners, [sira[0]]); assert.equal(x.r.game.pay[sira[0]], pay[0]); assert.equal(x.r.game.pay[x.r.game.final[1]], pay[1]); assert.equal(Object.values(x.r.game.pay).reduce((a, b) => a + b), pay[0] + pay[1]);
  }
  for (const n of [3, 5, 6]) assert.throws(() => kupaKur(n, 1), /4 ya da 8|en az 4/);
});
test("turnuva: eşitlikte yalnız eşitlere ek soru, soru tekrar etmez", () => {
  const x = kupaKur(4, 9), [a, b, c, d] = x.r.game.order; for (let k = 0; k < 5; k++) { const v = x.dogru(); x.cev((id) => (id === d ? v + 5 : v)); x.next(); }
  assert.deepEqual([...x.r.game.turn].sort(), [a, b].sort()); let v = x.dogru(); x.cev((id) => (id === a ? v : v + 1)); x.next(); assert.equal(x.r.game.kupa.tur, 2); assert.deepEqual([...x.r.game.turn].sort(), [a, c].sort()); assert.equal(new Set(x.r.game.qs).size, x.r.game.qs.length);
});
test("turnuva: kopan oyuncu 60 saniye beklenir, dönmezse rakip geçer", () => {
  const x = kupaKur(4, 5), g = x.r.game, [a, b] = g.kupa.es[0].ids, on = new Set(x.r.players.map((p) => p.owner)), off = new Set([...on].filter((t) => t !== x.tok(a)));
  assert.equal(E.kupaBagli(x.r, on, 1000), null); assert.equal(E.kupaBagli(x.r, off, 1000), 61000); assert.equal(E.kupaBagli(x.r, off, 30000), 61000); assert.equal(E.kupaSure(x.r, 50000, BY), false); assert.equal(E.kupaBekle(x.r), 61000);
  E.kupaBagli(x.r, on, 55000); assert.equal(E.kupaSure(x.r, 70000, BY), false, "dönen oyuncu devam eder"); E.kupaBagli(x.r, off, 80000); assert.equal(E.kupaSure(x.r, 140000, BY), true); assert.equal(g.kupa.es[0].k, b); assert.ok(g.out.includes(a)); assert.ok(!g.turn.includes(a) && !g.turn.includes(b));
});
test("blöf: tahminler isimsiz, kendine koyulmaz, doğruya koyan kazanır", () => {
  const x = setup(3, { mode: "blof", order: "ayni", rounds: 5 }); x.go(); const g = x.r.game, [a, b, c] = g.turn, d = BY.get(g.qs[0]).a; E.guess(x.r, x.tok(a), a, d + 1, 0, BY); E.guess(x.r, x.tok(b), b, d + 50, 0, BY); assert.equal(E.view(x.r, x.tok(a), BY, new Set(), 0).game.blof.sec, undefined); E.guess(x.r, x.tok(c), c, d + 90, 0, BY);
  assert.equal(x.r.phase, "question"); const v = E.view(x.r, x.tok(b), BY, new Set(), 0).game; assert.equal(v.blof.sec.length, 3); assert.ok(!JSON.stringify(v.blof).includes('"ids"')); assert.deepEqual(v.blof.sec.map((o) => o.benim), [[], [b], []]); assert.equal(v.reveal, undefined);
  assert.throws(() => E.koy(x.r, x.tok(a), a, 0, 2, 0, BY), /Kendi/); assert.throws(() => E.koy(x.r, x.tok(a), a, 1, 9, 0, BY)); assert.throws(() => E.guess(x.r, x.tok(a), a, 3, 0, BY));
  E.koy(x.r, x.tok(a), a, 1, 1, 0, BY); E.koy(x.r, x.tok(b), b, 0, 3, 0, BY); assert.equal(x.r.phase, "question"); E.koy(x.r, x.tok(c), c, 1, 2, 0, BY); assert.equal(x.r.phase, "reveal"); assert.deepEqual([g.score[a], g.score[b], g.score[c]], [14, 13, 8]); x.next(); assert.ok(!g.blof.sec);
  for (const id of g.turn) E.guess(x.r, x.tok(id), id, 7, 0, BY); assert.equal(x.r.phase, "reveal", "herkes aynı şeyi yazdıysa puan koyma yok");
});
test("sesli sorular: kapalıyken gelmez, açıkken sayısı ve süresi doğru, 3.000 soru", () => {
  assert.ok(BANK.length >= 3000); assert.ok(BANK.filter((q) => q.ses).length >= 80);
  for (let k = 0; k < 40; k++) { const x = setup(2, { rounds: 10, cats: k % 2 ? ["Tarih"] : [] }, k); x.go(); assert.ok(x.r.game.qs.every((i) => !BY.get(i).ses)); }
  for (const [n, s] of [[5, 2], [10, 3], [20, 5]]) for (let k = 0; k < 20; k++) {
    const x = setup(2, { rounds: n, sesli: true, resim: k % 2 === 0, timer: 20, order: "ayni" }, k); x.go(1000); const l = x.r.game.qs.map((i) => BY.get(i)); assert.equal(l.length, n); assert.equal(new Set(x.r.game.qs).size, n); assert.equal(l.filter((q) => q.ses).length, s);
    assert.equal(x.r.game.deadline, 1000 + 20000 + Math.ceil(l[0].ses ?? 0) * 1000);
  }
  for (const mode of ["hayatta", "final", "maraton", "blof", "kupa", "takim", "zaman"]) { const x = setup(4, { mode, sesli: true }, 5); x.go(); assert.ok(x.r.game.qs.some((i) => BY.get(i).ses) || x.r.game.open, mode); assert.ok(x.r.game.qs.length); }
});
test("çark: ağırlıklar tutar, gerçek maç değilse altın ve eşya çıkmaz", () => {
  for (const [no, keys] of Object.entries(CARKLAR)) {
    const say = {}, rng = seeded(9), r = { phase: "final", game: { accs: { p: "k" } }, players: [{ id: "p", owner: "t" }] }, yeni = () => { r.wheelHist = {}; r.game.wheels = [{ id: "p", sira: +no, prize: null }]; };
    for (let i = 0; i < 20000; i++) { yeni(); const k = E.spin(r, "t", rng).prize; say[k] = (say[k] ?? 0) + 1; }
    assert.deepEqual(Object.keys(say).sort(), keys.map((c) => c.k).sort()); const al = keys.filter((c) => c.t === "altin").sort((a, b) => a.v - b.v); al.forEach((c, i) => i && assert.ok(say[c.k] < say[al[i - 1].k])); assert.ok(say[al.at(-1).k] < 250 && say.ceza < 900);
    for (let i = 0; i < 3000; i++) { yeni(); assert.ok(!/^(g\d|esya|xp)/.test(E.spin(r, "t", rng, false).prize)); }
  }
  // Beklenen altın sırayla azalır; aynı anahtar her çarkta aynı ödüldür.
  const ort = (l) => l.reduce((n, c) => n + (c.t === "altin" ? c.v * c.a : 0), 0) / l.reduce((n, c) => n + c.a, 0); assert.ok(ort(CARKLAR[1]) > ort(CARKLAR[2]) * 1.5 && ort(CARKLAR[2]) > ort(CARKLAR[3]) * 1.5);
  const g = {}; for (const c of Object.values(CARKLAR).flat()) assert.equal((g[c.k] ??= c).v, c.v);
});
test("ilk üç çark çevirir: kendi çarkını, bir kez; takımda ve berabere birincilikte çark sırası", () => {
  const x = setup(5, { rounds: 5, order: "ayni" }); x.go(); while (x.r.phase !== "final") { x.play((id) => x.r.game.order.indexOf(id) * 7); x.next(); } const g = x.r.game, w = g.wheels; assert.deepEqual(w.map((y) => [y.id, y.sira]), g.final.slice(0, 3).map((id, i) => [id, i + 1])); for (const p of g.order) g.accs[p] = "h" + p;
  assert.throws(() => E.spin(x.r, x.tok(g.final[3]), x.rng ?? Math.random), /ilk üç/); assert.throws(() => E.spin(x.r, x.tok(w[1].id), Math.random, true, w[0].id), /zaten/); const s = E.spin(x.r, x.tok(w[1].id), Math.random); assert.equal(s.sira, 2); assert.equal(s.ilk.id, w[0].id); assert.throws(() => E.spin(x.r, x.tok(w[1].id), Math.random), /zaten/);
  E.spin(x.r, null, Math.random); E.spin(x.r, null, Math.random); assert.ok(w.every((y) => y.prize)); const v = E.view(x.r, "T0", BY, new Set(), 1).game; assert.equal(v.wheels.length, 3); assert.equal(v.wheel.id, w[0].id);
  // Eski sürümde bitmiş maç: tek çark, eski geçmiş dizisi
  const r = { phase: "final", game: { accs: { p: "k" }, wheel: { id: "p", prize: null } }, players: [{ id: "p", owner: "t" }], wheelHist: ["x2"] }; assert.equal(E.spin(r, "t", Math.random).sira, 1); assert.equal(r.wheelHist[1].length, 2);
  const iki = setup(2, { rounds: 5 }); iki.go(); while (iki.r.phase !== "final") { iki.play((id) => iki.r.game.order.indexOf(id) * 7); iki.next(); } assert.deepEqual(iki.r.game.wheels.map((y) => y.sira), [1, 2]);
});
test("uygulamadan çıkan o soruya cevap veremez, sonraki soruda sürer", () => {
  // Aynı anda: çıkan cevapsız kalır, diğerleri sürer, sonraki soruda yeniden oynar.
  let x = setup(3, { rounds: 5, order: "ayni" }); x.go(); let g = x.r.game, [a, b, c] = g.turn, A = x.tok(a), cik = (id) => E.ayrildi(x.r, x.tok(id), 5, BY);
  assert.equal(cik(a), true); assert.equal(cik(a), false); assert.throws(() => E.guess(x.r, A, a, 5, 6, BY), /kilitli/); assert.deepEqual(E.view(x.r, A, BY, new Set(), 9).game.kacti, [a]);
  E.guess(x.r, x.tok(b), b, 5, 6, BY); assert.equal(cik(b), false); E.guess(x.r, x.tok(c), c, 9, 6, BY); assert.equal(x.r.phase, "reveal"); assert.equal(g.reveal.rows.find((r) => r.id === a).d, null); assert.equal(cik(b), false);
  E.next(x.r, x.r.host, BANK, 10, x.rng); E.guess(x.r, A, a, 5, 11, BY); assert.equal(g.guesses[a], 5);
  // Sırayla: sırası gelmemiş oyuncu çıkarsa sırası atlanır; sırası gelen çıkarsa sıra ilerler ve süre yenilenir.
  x = setup(4, { rounds: 5, order: "sira", timer: 20 }); x.go(0); g = x.r.game; const t = g.turn; cik = (id, n = 5) => E.ayrildi(x.r, x.tok(id), n, BY);
  cik(t[1]); assert.deepEqual(E.currentIds(x.r), [t[0]]); assert.equal(g.pos, 0); E.guess(x.r, x.tok(t[0]), t[0], 5, 1000, BY); assert.deepEqual(E.currentIds(x.r), [t[2]]); cik(t[2], 3000); assert.deepEqual(E.currentIds(x.r), [t[3]]); assert.ok(g.deadline >= 23000); cik(t[3]); assert.equal(x.r.phase, "reveal");
  // Oyuncu odadan çıkarılınca da kapanmış sıra atlanır.
  x = setup(4, { rounds: 5, order: "sira" }); x.go(0); g = x.r.game; const u = [...g.turn]; cik = (id) => E.ayrildi(x.r, x.tok(id), 5, BY); cik(u[1]); E.removePlayer(x.r, x.r.host, u[0], 6, BY); assert.deepEqual(E.currentIds(x.r), [u[2]]);
  // Duraklatılmış oyunda çıkmak serbest.
  E.pause(x.r, x.r.host, 7); assert.equal(cik(u[2]), false);
  // Herkes çıkarsa soru kapanır; bütün modlar sona kadar sürer.
  for (const mode of ["klasik", "hayatta", "final", "eleme", "takim", "zaman", "blof", "kupa", "risk", "maraton", "turnuva", "ani"]) for (const order of ["sira", "ayni"]) {
    x = setup(4, { mode, order, rounds: 5 }, 3); x.go(0); let n = 0;
    while (x.r.phase !== "final" && n++ < 4000) { if (x.r.phase === "reveal") { E.next(x.r, x.r.host, BANK, n, x.rng); continue; } const l = E.currentIds(x.r); assert.ok(l.length, mode); const id = l[Math.floor(x.rng() * l.length)]; if (x.rng() < 0.35) E.ayrildi(x.r, x.tok(x.r.game.turn[Math.floor(x.rng() * x.r.game.turn.length)]), n, BY); else if (x.r.game.blof?.sec) { const o = x.r.game.blof.sec.findIndex((s) => !s.ids.includes(id)); E.koy(x.r, x.tok(id), id, o, 1, n, BY); } else E.guess(x.r, x.tok(id), id, Math.floor(x.rng() * 900), n, BY); }
    assert.equal(x.r.phase, "final", mode + order);
  }
});
