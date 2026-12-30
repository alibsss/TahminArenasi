// Oyun kuralları. Ağ, saat ve depolamadan bağımsızdır; bu yüzden tek başına test edilebilir.

import { CARK, CARKLAR, KUPA_GOLD, KUPA_BEKLE, BLOF_BAS, BLOF_KOY } from "../public/ilerleme.js";

export const MODES = {
  klasik: { name: "Klasik", min: 2 },
  risk: { name: "Risk", min: 2 },
  maraton: { name: "Maraton", min: 2 },
  zaman: { name: "Zamana Karşı", min: 2 },
  hayatta: { name: "Hayatta Kalma", min: 2 },
  eleme: { name: "Eleme", min: 3 },
  takim: { name: "Takım", min: 4 },
  turnuva: { name: "Mini Turnuva", min: 3 },
  kupa: { name: "Turnuva", min: 4, max: 8 },
  blof: { name: "Blöf", min: 3 },
  birebir: { name: "Bire Bir", min: 2, max: 2 },
  final: { name: "Final Düellosu", min: 3 },
  ani: { name: "Ani Ölüm", min: 2 },
  kapisma: { name: "Kapışma", min: 2 },
  ozel: { name: "Özel", min: 2 },
};
export const ROUNDS = [5, 10, 20, 30, 50, 100];
export const TIMERS = [0, 10, 15, 20, 25, 30, 45, 60];
export const MAX_PLAYERS = 12;
export const JOKER_KEYS = ["sure", "ipucu", "casus", "guclu", "x2", "soru"];
export const MAX_LIVES = 3;
export const MAX_BET = 200;
export const CUSTOM_CAT = "Kendi Sorularımız";
const RANK = [5, 4, 3, 2, 1, 0, 0, 0, 0, 0];
const ELIM = new Set(["hayatta", "eleme", "ani"]);
const OPEN = new Set(["hayatta", "eleme", "ani", "turnuva", "birebir", "kupa"]);      // soru sayısı önceden belli olmayan modlar

/** Şampiyon çarkındaki ödüller (Windows sürümündeki 11 ödül). */
export const REWARDS = {
  p2: { n: "+2 PUAN", d: "Puanına 2 ekler." },
  p5: { n: "+5 PUAN", d: "Puanına 5 ekler." },
  ceza: { n: "-5 PUAN", d: "Sonraki maçta kazandığın ilk 5 puan silinir." },
  r2: { n: "RAKİP -2", d: "Seçtiğin rakipten 2 puan düşer.", target: true },
  r3: { n: "RAKİP -3", d: "Seçtiğin rakipten 3 puan düşer.", target: true },
  x2: { n: "X2 PUAN", d: "Bu soruda kazandığın puan ikiye katlanır." },
  al: { n: "PUAN TRANSFERİ", d: "Seçtiğin rakipten 2 puan sana geçer.", target: true },
  ipucu: { n: "İPUCU", d: "Cevabın bulunduğu geniş aralığı yalnızca sana gösterir." },
  guclu: { n: "GÜÇLÜ İPUCU", d: "Cevabın bulunduğu dar aralığı yalnızca sana gösterir." },
  soru: { n: "SORU DEĞİŞTİR", d: "Kimse cevaplamadan soruyu değiştirir." },
  sure: { n: "+10 SANİYE", d: "Sıran sendeyken süreni 10 saniye uzatır." },
};
export const WHEEL = CARK.map((c) => c.k);
REWARDS.casus = { n: "CASUS", d: "Şu ana kadar kilitlenen rakip tahminlerini yalnızca sana gösterir." };   // yalnızca markette

export class GameError extends Error {}
const fail = (m) => { throw new GameError(m); };

export function normName(s) {
  return String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 16).toLocaleUpperCase("tr-TR");
}

/** EMRE → EMRE'NİN ODASI, ALİ → ALİ'NİN, OĞUZ → OĞUZ'UN */
export function roomTitle(name, code) {
  if (!name) return `${code} ODASI`;
  // Rakamla biten adda ek, rakamın okunuşuna uyar: ALİ3'ÜN, CAN26'NIN
  const son = name.match(/\d+$/)?.[0]; if (son) return `${name}'${/^0+$/.test(son) ? "IN" : son.endsWith("0") ? (/000$/.test(son) ? "İN" : son.endsWith("00") ? "ÜN" : ["", "UN", "NİN", "UN", "IN", "NİN", "IN", "İN", "İN", "IN"][+son.at(-2)]) : ["", "İN", "NİN", "ÜN", "ÜN", "İN", "NIN", "NİN", "İN", "UN"][+son.at(-1)]} ODASI`;
  const l = name.toLocaleLowerCase("tr-TR"), v = [...l].filter((c) => "aıeiouöüâîû".includes(c)).at(-1) ?? "i";
  const s = "aıâ".includes(v) ? "ın" : "eiî".includes(v) ? "in" : "ouû".includes(v) ? "un" : "ün";
  return `${name}'${(("aıeiouöüâîû".includes(l.at(-1)) ? "n" : "") + s).toLocaleUpperCase("tr-TR")} ODASI`;
}

export function newRoom(code, hostToken) {
  return {
    code, host: hostToken, phase: "lobby", seq: 1,
    settings: { mode: "klasik", rounds: 10, timer: 30, order: "sira", cats: [], final2x: true, points: [...RANK], lives: MAX_LIVES, hidden: false, resim: true, karisik: false, sesli: false, konus: false },
    hostName: "", players: [], used: [], custom: [], paket: null, ses: null, wheelHist: [], game: null,
  };
}

const P = (r, id) => r.players.find((p) => p.id === id);
const isHost = (r, tok) => r.host === tok;
const needHost = (r, tok) => isHost(r, tok) || fail("Bunu yalnızca oda kurucusu yapabilir.");

export function addPlayer(r, tok, rawName, { local = false } = {}) {
  const name = normName(rawName);
  if (!name) fail("Bir isim yaz.");
  if (local) needHost(r, tok);
  const mine = !local && r.players.find((p) => p.owner === tok && !p.local);
  if (r.players.some((p) => p !== mine && p.name === name)) fail(`${name} adı bu odada kullanılıyor. Başka bir isim yaz.`);
  if (!local && isHost(r, tok)) r.hostName = name;
  if (!local && !mine && r.paket && isHost(r, tok)) fail("Bu maçta sunucu sensin. Yarışmak için soru paketini kaldır.");
  if (mine) { if (r.phase === "lobby") mine.name = name; return mine; }
  if (r.phase !== "lobby") fail("Oyun başladı. Bu oyun bitince katılabilirsin.");
  if (r.players.length >= MAX_PLAYERS) fail(`Oda dolu (en fazla ${MAX_PLAYERS} oyuncu).`);
  const used = new Set(r.players.map((p) => p.color));
  let color = 0; while (used.has(color)) color++;
  const p = { id: "p" + r.seq++, owner: tok, local, name, color, bet: 0 };
  r.players.push(p);
  return p;
}

/** Kalıcı hesaptan gelen görünüm, bakiye ve ödüller. */
export function setProfile(r, id, prof) {
  const p = P(r, id); if (!p) return;
  p.prof = prof;
  p.bet = Math.min(p.bet ?? 0, prof.gold, MAX_BET);
}
export function setBet(r, tok, id, bet) {
  const p = P(r, id) ?? fail("Oyuncu bulunamadı.");
  if (p.owner !== tok) fail("Yalnızca kendi bahsini seçebilirsin.");
  if (r.phase !== "lobby") fail("Bahis oyun başlamadan seçilir.");
  if (!Number.isInteger(bet) || bet < 0 || bet > MAX_BET || bet % 10) fail("Bahis 0 ile 200 arasında, 10'un katı olmalı.");
  if (bet > (p.prof?.gold ?? 0)) fail("Altının bu bahse yetmiyor.");
  p.bet = bet;
}
export const normText = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
/** Oyuncunun yazdığı soruları temizler; kısa, tekrar eden ya da cevabı sayı olmayanlar alınmaz. */
export function cleanQuestions(list, max, cat = CUSTOM_CAT, pre = "o") {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).slice(0, max).flatMap((x) => {
    const q = normText(x?.q, 160), a = typeof x?.a === "number" ? x.a : NaN;
    const k = q.toLocaleLowerCase("tr-TR").replace(/[^\p{L}\p{N}]/gu, "");
    if (k.length < 5 || !Number.isFinite(a) || Math.abs(a) > 1e15 || seen.has(k)) return [];
    seen.add(k);
    let h = 5381; for (const c of k) h = ((h * 33) ^ c.codePointAt(0)) >>> 0;
    return [{ i: pre + h.toString(36) + k.length, c: cat, q, a, s: "ozel" }];
  });
}
/** Hazır paketle oynama. Paketi seçen kurucu sunucu olur: cevapları bildiği için yarışmaz. */
export function setPaket(r, tok, paket) {
  needHost(r, tok); if (r.phase !== "lobby") fail("Paket oyun başlamadan seçilir.");
  r.paket = paket; if (paket) r.players = r.players.filter((p) => p.owner !== tok || p.local);
}
export function setCustom(r, tok, list) {
  needHost(r, tok);
  if (r.phase !== "lobby" || !Array.isArray(list)) return;
  r.custom = cleanQuestions(list, 200);
}

export function removePlayer(r, tok, id, now, bankById) {
  const p = P(r, id) ?? fail("Oyuncu bulunamadı.");
  if (p.owner !== tok) needHost(r, tok);
  r.players = r.players.filter((x) => x.id !== id);
  const g = r.game;
  if (!g || r.phase === "lobby" || r.phase === "final") return p;
  delete g.guesses[id];
  if (g.kupa) { r.players.push(p); kupaDus(r, id, now, bankById); r.players = r.players.filter((x) => x.id !== id); if (r.players.length < 2) finish(r); else if (r.phase === "question") maybeReveal(r, now, bankById); return p; }
  if (g.blof?.koy) delete g.blof.koy[id];
  const wasTurn = g.turn.indexOf(id);
  g.turn = g.turn.filter((x) => x !== id);
  if (g.tie) g.tie = g.tie.filter((x) => x !== id);
  if (r.players.length < 2) { finish(r); return p; }
  if (r.phase === "question") {
    if (r.settings.order === "sira" && wasTurn > -1 && !g.paused) {
      if (wasTurn < g.pos) g.pos--;
      else if (wasTurn === g.pos) { atla(g); startClock(r, now); }
    }
    maybeReveal(r, now, bankById);
  }
  return p;
}

export function setSettings(r, tok, patch, categories) {
  needHost(r, tok);
  if (r.phase !== "lobby") fail("Ayarlar oyun sırasında değiştirilemez.");
  const s = r.settings;
  if (patch.mode in MODES) s.mode = patch.mode;
  if (ROUNDS.includes(patch.rounds)) s.rounds = patch.rounds;
  if (TIMERS.includes(patch.timer)) s.timer = patch.timer;
  if (patch.order === "sira" || patch.order === "ayni") s.order = patch.order;
  if (typeof patch.final2x === "boolean") s.final2x = patch.final2x;
  if (Array.isArray(patch.points) && patch.points.length === 10 && patch.points.every((x) => Number.isInteger(x) && x >= 0 && x <= 1000)) s.points = [...patch.points];
  if (typeof patch.hidden === "boolean") s.hidden = patch.hidden;
  if (typeof patch.resim === "boolean") s.resim = patch.resim;
  if (typeof patch.sesli === "boolean") s.sesli = patch.sesli;
  if (typeof patch.konus === "boolean") s.konus = patch.konus;
  if (typeof patch.karisik === "boolean") s.karisik = patch.karisik;
  if ([1, 2, 3, 5].includes(patch.lives)) s.lives = patch.lives;
  if (Array.isArray(patch.cats)) s.cats = categories.filter((c) => patch.cats.includes(c));
}

/** Aynı kategori 3, aynı soru kalıbı 6 soru geçmeden tekrar gelmez (havuz elverdiği sürece). */
export function pickQuestions(pool, count, rng, before = []) {
  let left = [...pool];
  const out = [];
  while (out.length < count && left.length) {
    const hist = [...before, ...out];
    const styles = new Set(hist.slice(-6).map((q) => q.s).filter((s) => s !== "ozel"));
    const cats = new Set(hist.slice(-3).map((q) => q.c));
    let ok = left.filter((q) => !styles.has(q.s) && !cats.has(q.c));
    if (!ok.length) ok = left.filter((q) => !styles.has(q.s));
    if (!ok.length) {
      // Hepsi yakın zamanda geçti: en uzun süredir sorulmayan kalıba dön.
      const last = (s) => hist.findLastIndex((q) => q.s === s);
      const oldest = Math.min(...left.map((q) => last(q.s)));
      ok = left.filter((q) => last(q.s) === oldest);
    }
    const cs = [...new Set(ok.map((q) => q.c))];
    const c = cs[Math.floor(rng() * cs.length)];
    const inCat = ok.filter((q) => q.c === c);
    const q = inCat[Math.floor(rng() * inCat.length)];
    out.push(q);
    left = left.filter((x) => x !== q);
  }
  return out;
}

const shuffle = (a, rng) => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

/** Resimli soru sayısı: 5 soruda 5, 10 soruda 5, daha uzun maçlarda yarısı. Yalnızca kendi sorularıyla oynayanlara karışmaz. */
export function pictureCount(s, want) {
  if (!s.resim || (s.cats.length && s.cats.every((c) => c === CUSTOM_CAT))) return 0;
  return want <= 5 ? want : Math.floor(want / 2);
}
export function start(r, tok, bank, seen, now, rng) {
  needHost(r, tok);
  if (r.phase !== "lobby") fail("Oyun zaten başladı.");
  const s = r.settings, n = r.players.length, m = MODES[s.mode];
  if (n < m.min) fail(`${m.name} modu için en az ${m.min} oyuncu gerekir.`);
  if (m.max && n > m.max) fail(`${m.name} modu ${m.max} oyuncuyla oynanır.`);
  if (s.mode === "takim" && n % 2) fail("Takım modu için oyuncu sayısı çift olmalı.");
  if (s.mode === "kupa" && n !== 4 && n !== 8) fail("Turnuva 4 ya da 8 oyuncuyla oynanır.");
  const inCat = bank.filter((q) => !q.img && !q.ses && (!s.cats.length || s.cats.includes(q.c))), pics = bank.filter((q) => q.img);
  const tum = s.mode === "kupa" ? 5 * Math.log2(n) : OPEN.has(s.mode) ? 40 : s.mode === "maraton" ? Math.max(50, s.rounds) : s.rounds;
  // Paket soruları: tek başına oynanıyorsa yalnızca onlar, karışıksa maçın yarısı.
  const pk = r.paket ? shuffle(r.paket.qs, rng).slice(0, s.karisik ? Math.ceil(tum / 2) : tum) : [], want = r.paket ? (s.karisik ? tum - pk.length : 0) : tum;
  const known = new Set([...(r.used ?? []), ...(Array.isArray(seen) ? seen.slice(-2000) : [])]);
  let fresh = inCat.filter((q) => !known.has(q.i)), recycled = false;
  // Sesli sorular açıksa her dört sorudan biri; kısa maçta 2 soru. Yalnızca kendi sorularıyla oynanırsa karışmaz.
  const sesler = s.sesli && want && !(s.cats.length && s.cats.every((c) => c === CUSTOM_CAT)) ? bank.filter((q) => q.ses) : [], yeniS = sesler.filter((q) => !known.has(q.i)), ns = sesler.length ? Math.min(sesler.length, want <= 5 ? 2 : Math.ceil(want / 4)) : 0, S2 = shuffle(yeniS.length >= ns ? yeniS : sesler, rng).slice(0, ns);
  const np = Math.min(pictureCount(s, want - ns), pics.length), nt = want - ns - np;
  const need = Math.min(OPEN.has(s.mode) ? n * 3 : nt, inCat.length);
  if (fresh.length < need) { fresh = inCat; recycled = true; r.used = []; }
  const newPics = pics.filter((q) => !known.has(q.i)), P2 = np ? pickQuestions(newPics.length >= np ? newPics : pics, np, rng) : [], T2 = pickQuestions(fresh, nt, rng);
  const slots = shuffle([...P2.map(() => 1), ...T2.map(() => 0), ...pk.map(() => 2), ...S2.map(() => 3)], rng), qs = slots.map((x) => (x === 3 ? S2.shift() : x === 2 ? pk.shift() : x ? P2.shift() : T2.shift()));
  if (!qs.length) fail("Bu kategorilerde soru yok.");
  const order = shuffle(r.players.map((p) => p.id), rng);
  r.game = {
    qs: qs.map((q) => q.i), total: qs.length, round: 0, order, recycled,
    score: Object.fromEntries(order.map((id) => [id, 0])),
    lives: Object.fromEntries(order.map((id) => [id, s.mode === "hayatta" ? s.lives ?? MAX_LIVES : 1])),
    out: [], team: s.mode === "takim" ? Object.fromEntries(order.map((id, i) => [id, i % 2])) : null,
    turn: [], pos: 0, guesses: {}, deadline: null, reveal: null, tie: null, tieCount: 0, winners: null, stats: {},
    x2: {}, hints: {}, debt: {}, speed: {}, notice: null, paused: null, duel: null, br: null,
    ses: Object.fromEntries(qs.filter((q) => q.ses).map((q) => [q.i, q.ses])), ozel: !!r.paket, bets: Object.fromEntries(r.players.map((p) => [p.id, r.paket || s.mode === "kupa" ? 0 : p.bet ?? 0])), accs: Object.fromEntries(r.players.map((p) => [p.id, p.acc])),
  };
  if (s.mode === "birebir") r.game.duel = { ids: [...order], pts: {}, need: 5 };
  if (s.mode === "turnuva") { r.game.br = { left: [...order], next: [], no: 1 }; nextMatch(r); }
  if (s.mode === "kupa") { const cihaz = new Set(r.players.map((p) => p.owner)).size; r.game.kupa = { n, odul: !r.paket && cihaz >= 3 ? KUPA_GOLD[n] : null, tur: 1, no: 0, es: ikili(order), eski: [], yok: {} }; }
  if (s.mode === "blof") { r.game.blof = {}; for (const id of order) r.game.score[id] = BLOF_BAS; }
  beginQuestion(r, now);
}

/* ---------- 4 ya da 8 kişilik turnuva ---------- */
// Bir turdaki bütün eşleşmeler aynı 5 soruyu birlikte cevaplar. Her soruda rakibinden yakın olan 1 puan alır.
const ikili = (l) => Array.from({ length: l.length / 2 }, (_, i) => ({ ids: [l[2 * i], l[2 * i + 1]], pts: { [l[2 * i]]: 0, [l[2 * i + 1]]: 0 }, k: null }));
const kupaAcik = (g) => g.kupa.es.filter((m) => !m.k);
function kupaBitir(g, m, k) { m.k = k; const y = m.ids.find((id) => id !== k); if (y && !g.out.includes(y)) g.out.push(y); }
/** Sonuçlanan tur kapanır, kazananlar yeniden eşleşir. Şampiyon çıktıysa kimliğini döndürür. */
function kupaTur(r) {
  const c = r.game.kupa; if (kupaAcik(r.game).length) return null;
  c.eski.push(c.es); if (c.es.length === 1) return c.es[0].k; c.es = ikili(c.es.map((m) => m.k)); c.tur++; c.no = 0; return null;
}
/** Bağlantısı kopan oyuncu 60 saniye beklenir. Zamanı dolanın rakibi tur atlar. Döner: bir şey değişti mi. */
export function kupaDus(r, id, now, bankById) {
  const g = r.game, c = g?.kupa; if (!c || (r.phase !== "question" && r.phase !== "reveal")) return false;
  const m = kupaAcik(g).find((m) => m.ids.includes(id)); if (!m) return false;
  kupaBitir(g, m, m.ids.find((x) => x !== id)); g.notice = { n: (g.notice?.n ?? 0) + 1, t: `${P(r, id)?.name ?? "Bir oyuncu"} dönmedi, rakibi tur atladı` };
  if (r.phase === "question") { const cur = g.turn[g.pos]; g.turn = g.turn.filter((x) => !m.ids.includes(x)); g.pos = Math.max(0, r.settings.order === "sira" ? g.turn.filter((x) => x in g.guesses).length : 0); if (r.settings.order === "sira") { g.pos = 0; atla(g); } if (g.turn[g.pos] !== cur) startClock(r, now); maybeReveal(r, now, bankById); }
  return true;
}
/** Kimlerin ne zamandır bağlı olmadığını tutar; ilk dolacak süreyi döndürür. */
export function kupaBagli(r, online, now) {
  const c = r.game?.kupa; if (!c || (r.phase !== "question" && r.phase !== "reveal")) return null;
  const l = c.es.flatMap((m) => (m.k ? [m.k] : m.ids)), yok = {}; for (const id of l) { const p = P(r, id); if (p && !online.has(p.owner)) yok[id] = c.yok[id] ?? now; }
  c.yok = yok; const t = kupaAcik(r.game).flatMap((m) => m.ids).map((id) => yok[id]).filter(Boolean); return t.length ? Math.min(...t) + KUPA_BEKLE : null;
}
export function kupaSure(r, now, bankById) { let d = false; for (const [id, t] of Object.entries(r.game?.kupa?.yok ?? {})) if (now - t >= KUPA_BEKLE - 500) d = kupaDus(r, id, now, bankById) || d; return d; }
/** Sıradaki oyuncu bağlantısı koptuğu için beklenen süre sonu; yoksa null. */
export const kupaBekle = (r) => { const t = currentIds(r).map((id) => r.game.kupa?.yok[id]).filter(Boolean); return t.length ? Math.max(...t) + KUPA_BEKLE : null; };

/* ---------- blöf ---------- */
/** Bütün tahminler kilitlenince isimsiz listelenir; herkes başkasının tahminlerinden birine puan koyar. */
function blofAc(r, now) {
  const g = r.game, v = [...new Set(g.turn.map((id) => g.guesses[id]).filter((x) => x !== null && x !== undefined))].sort((a, b) => a - b);
  const sec = v.map((x) => ({ v: x, ids: g.turn.filter((id) => g.guesses[id] === x) }));
  if (sec.length < 2) return false;
  // Tahmin sırasında uygulamadan çıkan, puan da koyamaz.
  g.blof = { sec, koy: Object.fromEntries(g.turn.filter((id) => g.kacti?.[id]).map((id) => [id, null])) }; if (r.settings.order === "sira") atla(g); startClock(r, now); return true;
}
export function koy(r, tok, id, i, n, now, bankById) {
  const g = r.game, p = P(r, id); if (r.phase !== "question" || !g?.blof?.sec) fail("Şu an puan koyulamaz."); if (g.paused) fail("Oyun duraklatıldı.");
  if (!p || p.owner !== tok) fail("Bu oyuncu adına puan koyamazsın."); if (id in g.blof.koy) fail("Seçimin zaten kilitli."); if (!currentIds(r).includes(id)) fail("Sıra sende değil.");
  const o = g.blof.sec[i]; if (!o) fail("Bir tahmin seç."); if (o.ids.includes(id)) fail("Kendi tahminine puan koyamazsın."); if (!BLOF_KOY.includes(n)) fail("1, 2 ya da 3 puan koy.");
  g.blof.koy[id] = { i, n }; if (r.settings.order === "sira") { g.pos++; atla(g); startClock(r, now); } maybeReveal(r, now, bankById);
}

const alive = (r) => r.game.order.filter((id) => P(r, id) && !r.game.out.includes(id));

function beginQuestion(r, now) {
  const g = r.game;
  const ids = g.tie ?? (g.kupa ? kupaAcik(g).flatMap((m) => m.ids).filter((id) => P(r, id)) : g.duel ? g.duel.ids.filter((id) => P(r, id)) : alive(r));
  const k = g.round % ids.length;            // her turda başka biri başlar
  g.turn = [...ids.slice(k), ...ids.slice(0, k)];
  g.pos = 0; g.guesses = {}; g.reveal = null; g.x2 = {}; g.hints = {}; g.speed = {}; g.notice = null; g.paused = null; g.spy = {}; g.kacti = {}; g.bas = now; if (g.blof) g.blof = {};
  r.phase = "question";
  r.used = [...new Set([...(r.used ?? []), g.qs[g.round]])];
  startClock(r, now);
}
/** Zamana Karşı modunda süre 20 saniyeden başlar, her soruda 1 saniye kısalır, 5'in altına inmez. */
export function turnSeconds(r) { return r.settings.mode === "zaman" ? Math.max(5, 20 - r.game.round) : r.settings.timer; }
/** Sesli soruda sesin süresi eklenir: dinlerken zaman azalmasın. */
function startClock(r, now) { const s = turnSeconds(r), g = r.game, ek = g.blof?.sec ? 0 : Math.ceil(g.ses?.[g.qs[g.round]] ?? 0); g.deadline = s ? now + (s + ek) * 1000 : null; }

export function pause(r, tok, now) {
  needHost(r, tok);
  const g = r.game;
  if (r.phase !== "question") fail("Yalnızca soru sırasında duraklatılabilir.");
  if (g.paused) { g.deadline = g.paused.left === null ? null : now + g.paused.left; g.paused = null; }
  else { g.paused = { left: g.deadline ? Math.max(1000, g.deadline - now) : null }; g.deadline = null; }
}

export function currentIds(r) {
  const g = r.game;
  if (r.phase !== "question") return [];
  if (r.settings.order === "sira") return g.turn.slice(g.pos, g.pos + 1);
  return g.turn.filter((id) => !(id in (g.blof?.sec ? g.blof.koy : g.guesses)));
}

export function guess(r, tok, id, value, now, bankById) {
  if (r.phase !== "question") fail("Bu soru kapandı.");
  if (r.game.paused) fail("Oyun duraklatıldı.");
  const p = P(r, id);
  if (!p || p.owner !== tok) fail("Bu oyuncu adına cevap veremezsin.");
  if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > 1e15) fail("Geçerli bir sayı yaz.");
  if (id in r.game.guesses) fail("Cevabın zaten kilitli.");
  if (r.game.blof?.sec) fail("Tahminler kapandı, şimdi puan koy.");
  if (!currentIds(r).includes(id)) fail("Sıra sende değil.");
  lock(r, id, value, now, bankById);
}
function lock(r, id, value, now, bankById) {
  const g = r.game;
  g.guesses[id] = value;
  if (g.deadline) g.speed[id] = (g.deadline - now) / 1000 >= turnSeconds(r) / 2;
  if (r.settings.order === "sira") { g.pos++; atla(g); startClock(r, now); }
  maybeReveal(r, now, bankById);
}
/** Süre dolunca ya da kurucu "geç" deyince: sıradaki(ler) cevapsız sayılır. */
export function passTurn(r, now, bankById) {
  if (r.phase !== "question") return;
  if (r.game.paused) r.game.paused = null;
  const g = r.game, ids = currentIds(r);
  for (const id of ids) (g.blof?.sec ? g.blof.koy : g.guesses)[id] = null;
  if (r.settings.order === "sira") { g.pos++; atla(g); startClock(r, now); }
  maybeReveal(r, now, bankById);
}
/** Sırada, cevabı önceden kapanmış (uygulamadan çıkmış) oyuncuları geçer. */
function atla(g) { const m = g.blof?.sec ? g.blof.koy : g.guesses; while (g.pos < g.turn.length && g.turn[g.pos] in m) g.pos++; }
/** Soru açıkken uygulamadan çıkan cihazın oyuncuları bu soruda cevapsız kalır; sırası gelmemiş olsa da. */
export function ayrildi(r, tok, now, bankById) {
  const g = r.game; if (r.phase !== "question" || g.paused) return false;
  const m = g.blof?.sec ? g.blof.koy : g.guesses, l = g.turn.filter((id) => P(r, id)?.owner === tok && !g.kacti?.[id] && (!(id in m) || (g.blof && !g.blof.sec && !g.tie))); if (!l.length) return false;
  g.kacti ??= {}; for (const id of l) { g.kacti[id] = 1; if (!(id in m)) m[id] = null; }
  if (r.settings.order === "sira") { const p = g.pos; atla(g); if (g.pos !== p) startClock(r, now); }
  maybeReveal(r, now, bankById); return true;
}
export function skip(r, tok, now, bankById) { needHost(r, tok); passTurn(r, now, bankById); }

function maybeReveal(r, now, bankById) {
  const g = r.game;
  if (r.phase !== "question") return;
  if (g.blof?.sec) { if (g.turn.every((id) => id in g.blof.koy)) reveal(r, bankById); return; }
  if (!g.turn.every((id) => id in g.guesses)) return;
  if (g.blof && !g.tie) { g.pos = 0; if (blofAc(r, now)) return maybeReveal(r, now, bankById); }
  reveal(r, bankById);
}

function reveal(r, bankById) {
  const g = r.game, s = r.settings, q = bankById.get(g.qs[g.round]);
  const rows = g.turn.map((id) => ({ id, g: g.guesses[id], d: g.guesses[id] === null ? null : Math.abs(g.guesses[id] - q.a), pts: 0, lost: 0 }));
  const given = rows.filter((x) => x.d !== null).sort((a, b) => a.d - b.d);
  const best = given[0]?.d, worst = given.at(-1)?.d;
  const last = !g.tie && !g.duel && !OPEN.has(s.mode) && g.round === g.total - 1;
  given.forEach((x) => { x.rank = given.findIndex((y) => y.d === x.d); });   // eşit uzaklık = eşit sıra
  if (g.kupa) {
    for (const m of kupaAcik(g)) {
      const [a, b] = m.ids.map((id) => given.find((x) => x.id === id)), w = a && b ? (a.d < b.d ? a : b.d < a.d ? b : null) : a ?? b;
      if (w) { m.pts[w.id]++; w.pts = 1; g.score[w.id]++; (g.stats[w.id] ??= { exact: 0, first: 0 }).first++; }
    }
    g.kupa.no++;
    for (const x of given) { const st = (g.stats[x.id] ??= { exact: 0, first: 0 }); if (x.d === 0) { st.exact++; if (q.img) st.resim = (st.resim ?? 0) + 1; } }
  } else if (g.blof && !g.tie) {
    // En yakın yazan 5 puan alır. En yakın tahmine puan koyan koyduğu kadar kazanır, yanlışa koyan kaybeder.
    const k = s.final2x && last ? 2 : 1;
    for (const x of rows) {
      let p = x.rank === 0 ? 5 * k : 0; const b = g.blof.koy?.[x.id];
      if (b) { const o = g.blof.sec[b.i], ok = Math.abs(o.v - q.a) === best; x.koy = { v: o.v, n: b.n * k, ok }; p += (ok ? b.n : -b.n) * k; }
      if (g.x2[x.id] && p > 0) p *= 2;
      const after = Math.max(0, g.score[x.id] + p); x.pts = after - g.score[x.id]; g.score[x.id] = after;
      const st = (g.stats[x.id] ??= { exact: 0, first: 0 }); if (x.d === 0) { st.exact++; if (q.img) st.resim = (st.resim ?? 0) + 1; } if (x.rank === 0) st.first++;
    }
  } else if (g.duel && !g.tie) {
    // Düelloda yalnızca tek başına en yakın olan 1 puan alır.
    g.duel.n = (g.duel.n ?? 0) + 1;
    const top = given.filter((x) => x.rank === 0);
    if (top.length === 1) { g.duel.pts[top[0].id] = (g.duel.pts[top[0].id] ?? 0) + 1; top[0].pts = 1; if (s.mode === "birebir") g.score[top[0].id]++; }
    for (const x of given) { const st = (g.stats[x.id] ??= { exact: 0, first: 0 }); if (x.d === 0) { st.exact++; if (q.img) st.resim = (st.resim ?? 0) + 1; } if (x.rank === 0) st.first++; }
  } else if (!g.tie) {
    const table = s.mode === "ozel" ? s.points : RANK;
    for (const x of given) {
      let p = table[x.rank] ?? 0;
      if (s.mode === "kapisma") p = x.rank === 0 ? 5 : 0;
      if (s.mode === "risk") p = x.d === best ? p * 2 : x.d === worst ? -2 : p;
      if (s.mode === "zaman" && x.rank === 0 && g.speed[x.id]) { p += 2; x.fast = true; }
      if (s.final2x && last && p > 0) p *= 2;
      if (g.x2[x.id] && p > 0) p *= 2;
      if (p > 0 && g.debt[x.id]) { const d = Math.min(p, g.debt[x.id]); p -= d; g.debt[x.id] -= d; }
      const after = Math.max(0, g.score[x.id] + p);     // toplam puan sıfırın altına inmez
      x.pts = after - g.score[x.id];
      g.score[x.id] = after;
      const st = (g.stats[x.id] ??= { exact: 0, first: 0 });
      if (x.d === 0) { st.exact++; if (q.img) st.resim = (st.resim ?? 0) + 1; }
      if (x.rank === 0) st.first++;
    }
    if (ELIM.has(s.mode)) {
      const none = rows.filter((x) => x.d === null);
      // Cevap vermeyen varsa en kötü odur; yoksa en uzak tahmin. Herkes eşitse kimse kaybetmez.
      let bad = none.length ? none : given.filter((x) => x.d === worst);
      if (s.mode === "ani") {
        // Yakın yarı kalır; sınırda eşit uzaklıkta olanlar da kalır.
        const keep = Math.ceil(rows.length / 2), limit = given[Math.min(keep, given.length) - 1]?.d;
        bad = rows.filter((x) => x.d === null || x.d > limit);
      }
      if (bad.length === rows.length) bad = [];
      for (const x of bad) {
        g.lives[x.id] = s.mode === "hayatta" ? g.lives[x.id] - 1 : 0;
        x.lost = 1;
        if (g.lives[x.id] <= 0) { g.out.push(x.id); x.out = true; }
      }
    }
  }
  rows.sort((a, b) => (a.d ?? Infinity) - (b.d ?? Infinity));
  g.reveal = { a: q.a, rows, last, tie: !!g.tie, duel: g.duel ? { ...g.duel, pts: { ...g.duel.pts } } : null, kupa: g.kupa ? { tur: g.kupa.tur, es: structuredClone(g.kupa.es) } : null };
  g.deadline = null;
  r.phase = "reveal";
}

function ranking(r) {
  const g = r.game, elim = ELIM.has(r.settings.mode) || !!g.br || !!g.kupa;
  const key = (id) => (g.fin ? [g.fin.indexOf(id) === 0 ? 2 : g.fin.includes(id) ? 1 : 0, g.score[id]] : elim ? [g.out.includes(id) ? g.out.indexOf(id) - 1000 : g.lives[id], g.score[id]] : [g.score[id]]);
  const cmp = (a, b) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; };
  const ids = g.order.filter((id) => P(r, id)).sort(cmp);
  return { ids, cmp };
}

export function next(r, tok, bank, now, rng) {
  needHost(r, tok);
  if (r.phase !== "reveal") fail("Şu an ilerlenemez.");
  const g = r.game;
  if (g.tie) {
    const bestD = g.reveal.rows.find((x) => x.d !== null && P(r, x.id))?.d;
    if (bestD !== undefined) g.tie = g.reveal.rows.filter((x) => x.d === bestD && P(r, x.id)).map((x) => x.id);
    if (g.tie.length <= 1 || g.tieCount >= 5) return finish(r);
    return tieQuestion(r, bank, now, rng);
  }
  if (g.kupa) {
    // 5 sorudan sonra önde olan tur atlar; eşitler ek soruyla ayrılır. 5 ek soruda da ayrılmazsa toplam puanı yüksek olan geçer.
    if (g.kupa.no >= 5) for (const m of kupaAcik(g)) { const [a, b] = m.ids, f = m.pts[a] - m.pts[b] || (g.kupa.no >= 10 ? g.score[a] - g.score[b] || 1 : 0); if (f) kupaBitir(g, m, f > 0 ? a : b); }
    const w = kupaTur(r); if (w) return finish(r, [w]);
    if (g.kupa.no >= 5 || g.round >= g.qs.length - 1) return drawQuestion(r, bank, now, rng, true);
    g.round++; return beginQuestion(r, now);
  }
  if (g.duel) {
    const w = duelWinner(r);
    if (w === null) return advance(r, bank, now, rng);
    const lose = g.duel.ids.find((id) => id !== w);
    if (g.br) {
      if (lose) g.out.push(lose);
      if (w) g.br.next.push(w);
      if (nextMatch(r)) return advance(r, bank, now, rng);
    } else if (g.fin) g.fin = [w, lose];
    g.duel = null;
    return finish(r, w ? [w] : null);
  }
  const elimDone = ELIM.has(r.settings.mode) && alive(r).length <= 1;
  if (!elimDone && (OPEN.has(r.settings.mode) || g.round < g.total - 1) && g.round < g.qs.length - 1) { g.round++; beginQuestion(r, now); return; }
  if (r.settings.mode === "final") {
    const top = ranking(r).ids.slice(0, 2);
    if (top.length === 2) { g.fin = [...top]; g.duel = { ids: [...top], pts: {}, need: 2 }; return advance(r, bank, now, rng); }
  }
  if (r.settings.mode !== "takim") {
    const { ids, cmp } = ranking(r);
    const top = ids.filter((id) => cmp(id, ids[0]) === 0);
    if (top.length > 1) { g.tie = top; return tieQuestion(r, bank, now, rng); }
  }
  finish(r);
}
function duelWinner(r) {
  const { ids, pts, need } = r.game.duel, here = ids.filter((id) => P(r, id));
  if (here.length < 2) return here[0] ?? undefined;
  const win = here.find((id) => (pts[id] ?? 0) >= need);
  if (win) return win;
  // Sonuç çıkmayan düello sonsuza uzamasın: önde olan, eşitse kurada önde olan kazanır.
  if ((r.game.duel.n ?? 0) >= need * 2 + 5) return (pts[here[1]] ?? 0) > (pts[here[0]] ?? 0) ? here[1] : here[0];
  return null;
}
/** Turnuvada sıradaki eşleşmeyi kurar; tek kişi kaldıysa false döner. Eşi olmayan bir üst tura geçer. */
function nextMatch(r) {
  const b = r.game.br, here = (id) => P(r, id);
  for (;;) {
    b.left = b.left.filter(here); b.next = b.next.filter(here);
    if (b.left.length >= 2) { const ids = b.left.splice(0, 2); r.game.duel = { ids, pts: {}, need: 2, final: !b.left.length && !b.next.length }; return true; }
    b.next.push(...b.left.splice(0));
    if (b.next.length <= 1) return false;
    b.left = b.next; b.next = []; b.no++;
  }
}
/** Düelloda sıradaki soru: hazırdan, bittiyse havuzdan. */
function advance(r, bank, now, rng) {
  const g = r.game;
  if (g.round < g.qs.length - 1 && !g.fin) { g.round++; return beginQuestion(r, now); }
  drawQuestion(r, bank, now, rng);
}
function tieQuestion(r, bank, now, rng) { r.game.tieCount++; drawQuestion(r, bank, now, rng); }
function drawQuestion(r, bank, now, rng, araya) {
  const g = r.game, done = new Set([...g.qs, ...r.used]);
  const pool = bank.filter((q) => !q.img && !q.ses && !done.has(q.i) && (!r.settings.cats.length || r.settings.cats.includes(q.c)));
  const any = pool.length ? pool : bank.filter((q) => !q.img && !q.ses && !g.qs.includes(q.i));
  const byId = new Map(bank.map((q) => [q.i, q]));
  const [q] = pickQuestions(any, 1, rng, g.qs.slice(0, g.round + 1).map((i) => byId.get(i)));
  if (!q) return finish(r);
  g.qs = [...g.qs.slice(0, g.round + 1), q.i, ...(araya ? g.qs.slice(g.round + 1) : [])];
  g.round++;
  beginQuestion(r, now);
}

function finish(r, champs) {
  const g = r.game;
  g.duel = null; g.paused = null;
  const { ids, cmp } = ranking(r);
  if (g.team) {
    const t = [0, 1].map((k) => ids.filter((id) => g.team[id] === k).reduce((n, id) => n + g.score[id], 0));
    g.teamScore = t;
    g.winners = t[0] === t[1] ? ids : ids.filter((id) => g.team[id] === (t[0] > t[1] ? 0 : 1));
  } else if (champs?.length) g.winners = champs;
  else if (g.tie?.length) g.winners = [...g.tie];
  else g.winners = ids.filter((id) => cmp(id, ids[0]) === 0);
  g.final = [...ids.filter((id) => g.winners.includes(id)), ...ids.filter((id) => !g.winners.includes(id))];
  // Bitiriş sırası: eşitler aynı sayıyı alır. Arkadaş karnesi kimin önde bitirdiğini buradan okur.
  let n = 0; g.rank = {};
  g.final.forEach((id, i) => { const w = g.winners.includes(id), up = g.final[i - 1]; if (i && !w && (g.winners.includes(up) || g.team || cmp(id, up) !== 0)) n = g.team ? 1 : n + 1; g.rank[id] = w ? 0 : n; });
  g.deadline = null;
  r.phase = "final";
  // Altın dağıtımı (Windows sürümüyle aynı): birinci bahissizse 50, bahisliyse 2,5 katı; ikinci bahsini geri alır.
  const solo = g.winners.length === 1;
  g.pay = Object.fromEntries(ids.map((id) => {
    const bet = g.bets?.[id] ?? 0;
    if (g.ozel) return [id, 0];
    if (g.kupa?.odul && !g.aborted) return [id, g.kupa.odul[g.rank[id]] ?? 0];
    if (g.aborted) return [id, bet];
    if (g.winners.includes(id) && !(g.team && g.winners.length === ids.length)) return [id, solo || g.team ? (bet ? Math.round(bet * 2.5) : g.team ? 30 : 50) : bet + 25];
    return [id, g.team && g.winners.length === ids.length ? bet : solo && !g.team && g.final[1] === id ? bet : 0];
  }));
  // Tek birinci varsa kürsüdeki üç kişi de çark çevirir. İkinci ile üçüncü eşitse ikisi de ikincinin çarkını alır.
  const kursu = solo && !g.aborted && !g.ozel ? (g.team ? g.final.slice(0, 1) : g.final.slice(0, 3)) : [];
  g.wheels = kursu.map((id, i) => ({ id, sira: i === 2 && g.rank[id] === g.rank[kursu[1]] ? 2 : i + 1, prize: null }));
}

/* ---------- şampiyon çarkı ve ödüller ---------- */
/** Maç sonundaki çarklar. Eski sürümde bitmiş maçta yalnızca birincinin çarkı vardır. */
export const carklar = (g) => (g ? (g.wheels ??= g.wheel ? [{ ...g.wheel, sira: 1 }] : []) : []);
/** Her çarkta son üç maçta çıkan ödüller geçici olarak çıkmaz. tok null ise çevrilmeyen çark kendiliğinden çevrilir. */
export function spin(r, tok, rng, gercek = true, id = null) {
  const l = r.phase === "final" ? carklar(r.game) : []; if (!l.length) fail("Şu an çevrilecek çark yok.");
  const benim = l.filter((w) => tok === null || P(r, w.id)?.owner === tok); if (!benim.length) fail("Çarkı yalnızca ilk üç çevirebilir.");
  const w = benim.find((w) => !w.prize && (!id || w.id === id)); if (!w) fail("Çark zaten çevrildi.");
  if (!r.wheelHist || Array.isArray(r.wheelHist)) r.wheelHist = { 1: r.wheelHist ?? [] };
  const son = r.wheelHist[w.sira] ?? [], c = CARKLAR[w.sira].filter((c) => !son.includes(c.k) && (gercek || !c.t || c.t === "cift")); let x = rng() * c.reduce((n, c) => n + c.a, 0);
  w.prize = (c.find((c) => (x -= c.a) < 0) ?? c[0]).k;
  r.wheelHist[w.sira] = [...son, w.prize].slice(-3);
  return { acc: r.game.accs[w.id], id: w.id, prize: w.prize, sira: w.sira, w, ilk: l[0] };
}
export function hintRange(q, strong) {
  const a = q.a, abs = Math.abs(a), d = Math.max(1, Math.floor(Math.log10(abs || 1)) + 1);
  const step = /yil$/.test(q.s) ? (strong ? 10 : 100) : d === 1 ? (strong ? 5 : 10) : (strong ? 1 : 5) * 10 ** (d - 1);
  const low = Math.floor(a / step) * step;
  return [low, low + step];
}
/** Ödül kullanılabilir mi? Değilse nedenini söyleyerek hata verir. */
export function checkReward(r, tok, id, k, target) {
  const g = r.game, p = P(r, id), R = REWARDS[k];
  if (!p || p.owner !== tok) fail("Bu ödül senin değil.");
  if (!R || k === "ceza") fail("Bu ödül kendiliğinden uygulanır.");
  if (!(p.prof?.rewards ?? []).includes(k)) fail("Bu ödül envanterinde yok.");
  if (r.phase !== "question" || g.paused || !currentIds(r).includes(id)) fail("Ödülü sıran sendeyken kullanabilirsin.");
  if ((g.tie || g.duel) && !["ipucu", "guclu", "sure", "casus"].includes(k)) fail("Düelloda ve eşitlik sorusunda yalnızca ipucu ve süre kullanılabilir.");
  if (g.kupa && !["ipucu", "guclu", "sure"].includes(k)) fail("Turnuvada yalnızca ipucu ve süre kullanılabilir.");
  if (g.blof?.sec) fail("Jokerler puan koyarken kullanılamaz."); if (g.blof && k === "casus") fail("Blöf modunda casus kullanılamaz.");
  if (k === "x2" && g.x2[id]) fail("X2 bu soruda zaten açık.");
  if (k === "sure" && (!g.deadline || r.settings.order !== "sira")) fail("Süre ödülü, süreli ve sırayla oynanan oyunda kullanılır.");
  if (k === "casus" && !Object.values(g.guesses).some((v) => v !== null)) fail("Henüz kilitlenmiş rakip tahmini yok.");
  if (k === "soru" && Object.keys(g.guesses).length) fail("Biri cevapladıktan sonra soru değiştirilemez.");
  if (R.target && (target === id || !P(r, target) || !(target in g.score) || g.out.includes(target))) fail("Bir rakip seç.");
}
export function useReward(r, id, k, target, bank, by, now, rng) {
  const g = r.game, add = (x, n) => (g.score[x] = Math.max(0, g.score[x] + n));
  if (k === "p2") add(id, 2);
  if (k === "p5") add(id, 5);
  if (k === "r2") add(target, -2);
  if (k === "r3") add(target, -3);
  if (k === "al") { const n = Math.min(2, g.score[target]); add(target, -n); add(id, n); }
  if (k === "x2") g.x2[id] = true;
  if (k === "sure") g.deadline += 10000;
  if (k === "ipucu" || k === "guclu") g.hints[id] = hintRange(by.get(g.qs[g.round]), k === "guclu");
  if (k === "casus") (g.spy ??= {})[id] = Object.entries(g.guesses).filter(([, v]) => v !== null).map(([p, v]) => ({ id: p, v }));
  if (k === "soru") {
    const done = new Set([...g.qs, ...r.used]), img = !!by.get(g.qs[g.round]).img, pool = bank.filter((q) => !!q.img === img && !q.ses && !done.has(q.i) && (img || !r.settings.cats.length || r.settings.cats.includes(q.c)));
    const [q] = pickQuestions(pool.length ? pool : bank.filter((q) => !!q.img === img && !q.ses && !g.qs.includes(q.i)), 1, rng, g.qs.slice(Math.max(0, g.round - 6), g.round).map((i) => by.get(i)));
    if (q) { g.qs[g.round] = q.i; r.used = [...r.used, q.i]; g.hints = {}; startClock(r, now); }
  }
  // Kimin neyi kullandığı söylenmez.
  g.notice = { n: (g.notice?.n ?? 0) + 1, t: k === "soru" ? "Bir oyuncu soruyu değiştirdi" : "Bir oyuncu özel avantajını kullandı" };
}
export function endGame(r, tok) { needHost(r, tok); if (r.phase === "question" || r.phase === "reveal") { r.game.aborted = true; finish(r); } }
export function toLobby(r, tok) {
  needHost(r, tok);
  if (r.phase !== "final") fail("Önce oyunu bitir.");
  r.game = null; r.phase = "lobby";
  for (const p of r.players) p.bet = Math.min(p.bet ?? 0, p.prof?.gold ?? 0);
}
export function claimHost(r, tok, online) {
  if (online.has(r.host)) fail("Oda kurucusu hâlâ bağlı.");
  if (!r.players.some((p) => p.owner === tok)) fail("Önce odaya katıl.");
  for (const p of r.players) if (p.local && p.owner === r.host) p.owner = tok;
  r.host = tok; if (r.phase === "lobby") r.paket = null;
  r.hostName = r.players.find((p) => p.owner === tok && !p.local)?.name ?? r.hostName;
}

/** Bir cihazın görebileceği durum. Açıklanmamış cevap ve tahminler asla gönderilmez. */
const look = (p) => ({ av: p.prof?.av ?? "av07", fr: p.prof?.fr ?? "fr00", ef: p.prof?.ef ?? "ef00", photo: p.prof?.photo ?? null, wins: p.prof?.wins ?? 0, un: p.prof?.un ?? null, sv: p.prof?.sv ?? 1, tac: p.prof?.tac ?? 0, rz: p.prof?.rz ?? 0, kb: p.prof?.kb ?? null, dn: p.prof?.dn ?? "dn00", pid: p.local ? null : p.prof?.pid ?? null });
export function view(r, tok, bankById, online, now, tv = 0) {
  const g = r.game, s = r.settings;
  const v = {
    code: r.code, title: roomTitle(r.hostName, r.code), phase: r.phase, host: isHost(r, tok), watchers: Math.max(0, [...online].filter((t) => !r.players.some((p) => p.owner === t && !p.local)).length), hostOnline: online.has(r.host), settings: s, now, custom: r.custom?.length ?? 0, tv, ses: !r.ses ? null : r.ses === tok ? "ben" : "baska", paket: r.paket ? { id: isHost(r, tok) ? r.paket.id : null, ad: r.paket.ad, renk: r.paket.renk, n: r.paket.qs.length } : null, pot: r.players.reduce((n, p) => n + (p.bet ?? 0), 0),
    players: r.players.map((p) => ({
      id: p.id, name: p.name, color: p.color, ...look(p), mine: p.owner === tok, local: p.local, host: p.owner === r.host && !p.local, on: online.has(p.owner),
      ...(p.owner === tok ? { gold: p.prof?.gold ?? 0, bet: p.bet ?? 0, rewards: p.prof?.rewards ?? [], tp: p.prof?.tp ?? [], debt: g?.debt?.[p.id] || undefined } : {}),
      ...(g && p.id in g.score ? { score: g.score[p.id], lives: g.lives[p.id], out: g.out.includes(p.id), team: g.team?.[p.id] } : {}),
    })),
  };
  if (g && r.phase !== "lobby") {
    const q = bankById.get(g.qs[g.round]);
    v.game = {
      kupa: g.kupa ? { n: g.kupa.n, tur: g.kupa.tur, no: Math.min(g.kupa.no + (r.phase === "question" ? 1 : 0), 5), ek: g.kupa.no >= (r.phase === "question" ? 5 : 6), es: g.kupa.es, eski: g.kupa.eski, odul: g.kupa.odul, yok: Object.fromEntries(Object.entries(g.kupa.yok).map(([id, t]) => [id, t + KUPA_BEKLE])) } : null,
      blof: g.blof?.sec ? { sec: g.blof.sec.map((o) => ({ v: o.v, benim: o.ids.filter((id) => P(r, id)?.owner === tok), ...(r.phase === "question" ? {} : { ids: o.ids }) })) } : g.blof ? {} : null,
      round: g.round + 1, total: g.total, ozel: !!g.ozel, elim: ELIM.has(s.mode), open: OPEN.has(s.mode) || !!g.duel, tie: !!g.tie, secs: turnSeconds(r), paused: !!g.paused, notice: g.notice,
      duel: g.duel, bracket: g.br ? { no: g.br.no, left: g.br.left, next: g.br.next } : null, x2: Object.keys(g.x2).filter((id) => P(r, id)?.owner === tok),
      spy: Object.fromEntries(Object.entries(g.spy ?? {}).filter(([id]) => P(r, id)?.owner === tok)),
      hints: Object.fromEntries(Object.entries(g.hints).filter(([id]) => P(r, id)?.owner === tok)), recycled: g.recycled, qid: q.i,
      final2x: s.final2x && !g.tie && !g.duel && !OPEN.has(s.mode) && g.round === g.total - 1,
      q: q.q, c: q.c, s: q.s, img: q.img ? `/kozmetik/resim/${q.i}.webp` : undefined, ses: q.ses ? `/kozmetik/ses/${q.i}.mp3` : undefined, ad: q.ses ? undefined : q.ad, yz: q.yz, deadline: g.deadline, gecen: Math.max(0, now - (g.bas ?? now)), kacti: Object.keys(g.kacti ?? {}), turn: g.turn, now: currentIds(r), locked: Object.keys(g.blof?.sec ? g.blof.koy : g.guesses),
    };
    if (r.phase === "reveal") v.game.reveal = g.reveal;
    if (r.phase === "final") Object.assign(v.game, { winners: g.winners, final: g.final, teamScore: g.teamScore, stats: g.stats, wheel: carklar(g)[0] ?? null, wheels: carklar(g), pay: g.pay, settled: !!g.settled, got: Object.fromEntries(Object.entries(g.got ?? {}).filter(([id]) => P(r, id)?.owner === tok)), aborted: !!g.aborted });
  }
  return v;
}
