import BANK from "./questions.json" with { type: "json" };
import { pickQuestions } from "./engine.js";
import { LIG_GOLD, GUNLUK_GOLD, GUNLUK_SERI, GUNLUK_EK, GUNLUK_N, trDay, trWeek, weekLeft, yakinlik } from "../public/ilerleme.js";

const BY_ID = new Map(BANK.map((q) => [q.i, q])), now = () => Date.now(), DAY = 864e5;
const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
const HATA = { yanlis: "Cevap yanlış", anlasilmaz: "Soru anlaşılmıyor", eski: "Bilgi eski" };
/** Sıralama: eşit puan aynı sırayı alır. l büyükten küçüğe dizilidir. */
const sira = (l, p) => l.findIndex((x) => x.p === p) + 1;

/** Haftalık lig, günün sorusu ve hatalı soru bildirimleri. */
export const Lig = (B) => class extends B {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS lig(w TEXT, k TEXT, p INTEGER, PRIMARY KEY(w,k));
      CREATE TABLE IF NOT EXISTS ligok(w TEXT PRIMARY KEY);
      CREATE TABLE IF NOT EXISTS ligodul(w TEXT, k TEXT, p INTEGER, ds INTEGER, dn INTEGER, gold INTEGER, gs INTEGER, gor INTEGER DEFAULT 0, PRIMARY KEY(w,k));
      CREATE TABLE IF NOT EXISTS gs(day TEXT PRIMARY KEY, qs TEXT);
      CREATE TABLE IF NOT EXISTS gsoy(day TEXT, k TEXT, cev TEXT, p INTEGER DEFAULT 0, bitti INTEGER DEFAULT 0, PRIMARY KEY(day,k));
      CREATE TABLE IF NOT EXISTS gseri(k TEXT PRIMARY KEY, son TEXT, n INTEGER);
      CREATE TABLE IF NOT EXISTS hata(q TEXT, pid TEXT, tur TEXT, at INTEGER, PRIMARY KEY(q,pid));
      CREATE TABLE IF NOT EXISTS sorudurum(q TEXT PRIMARY KEY, st TEXT, at INTEGER);`);
  }
  q(s, ...v) { return this.sql.exec(s, ...v).toArray(); }

  /* ---------- haftalık lig ---------- */
  ligEkle(k, n) { if (n > 0 && !k.includes("|")) { this.ligKapat(); this.sql.exec("INSERT INTO lig VALUES(?,?,?) ON CONFLICT(w,k) DO UPDATE SET p=p+excluded.p", trWeek(now()), k, n); } }
  /** Biten haftaları bir kez kapatır: ödül altını o an hesaba geçer, taç ve rozet bir hafta görünür. */
  ligKapat() {
    const w = trWeek(now()); if (this.ligW === w) return;
    this.ctx.storage.transactionSync(() => {
      for (const { w: x } of this.q("SELECT DISTINCT w FROM lig WHERE w<? AND w NOT IN (SELECT w FROM ligok) ORDER BY w", w)) {
        this.sql.exec("INSERT INTO ligok VALUES(?)", x);
        const l = this.q("SELECT lig.k, lig.p, acc.pid FROM lig JOIN acc ON acc.k=lig.k WHERE w=? AND p>0 ORDER BY p DESC", x), by = new Map(l.map((r) => [r.pid, r]));
        for (const r of l) {
          const d = [r, ...this.dostlar(r.pid).map((i) => by.get(i)).filter(Boolean)].sort((a, b) => b.p - a.p), ds = sira(d, r.p), gold = d.length >= 3 ? LIG_GOLD[ds - 1] ?? 0 : 0;
          this.sql.exec("INSERT OR IGNORE INTO ligodul(w,k,p,ds,dn,gold,gs) VALUES(?,?,?,?,?,?,?)", x, r.k, r.p, ds, d.length, gold, sira(l, r.p)); if (gold) this.pay(r.k, gold);
        }
      }
      const old = trWeek(now() - 35 * DAY); this.sql.exec("DELETE FROM lig WHERE w<?", old); this.sql.exec("DELETE FROM ligodul WHERE w<?", old);
    });
    this.ligW = w;
  }
  /** Her hesap okunmadan önce biten hafta kapanır; ödül o an bakiyede görünür. */
  tazele() { super.tazele(); this.ligKapat(); }
  gecen(k) { this.ligKapat(); return this.q("SELECT * FROM ligodul WHERE w=? AND k=?", trWeek(now() - 7 * DAY), k)[0] ?? null; }
  lookEk(a) { const g = a.k.includes("|") ? null : this.gecen(a.k); return { ...super.lookEk(a), tac: g && g.ds === 1 && g.dn >= 3 ? 1 : 0, rz: g && g.gs <= 10 ? g.gs : 0 }; }
  ligTablo(k, w) {
    const me = this.row(k), all = this.q("SELECT lig.p, acc.* FROM lig JOIN acc ON acc.k=lig.k WHERE w=? AND p>0 ORDER BY p DESC, acc.name", w), row = (l) => (r) => ({ ...this.who(r), p: r.p, s: sira(l, r.p), ben: r.k === k });
    const f = new Set(this.dostlar(me.pid)), d = all.filter((r) => r.k === k || f.has(r.pid)), ben = all.find((r) => r.k === k);
    return { dost: d.map(row(d)), genel: all.slice(0, 30).map(row(all)), ben: ben ? { p: ben.p, s: sira(all, ben.p), n: all.length } : { p: 0, s: 0, n: all.length } };
  }
  ligGor(k, gordu) {
    this.ensure(k); this.ligKapat(); if (gordu) this.sql.exec("UPDATE ligodul SET gor=1 WHERE k=?", k);
    const t = now(); return { ...this.ligTablo(k, trWeek(t)), kalan: weekLeft(t), odul: LIG_GOLD, gecen: { ...this.ligTablo(k, trWeek(t - 7 * DAY)), odul: this.gecen(k) } };
  }
  meEk(k, a) {
    if (k.includes("|")) return super.meEk(k, a);
    const g = this.gecen(k), w = trWeek(now()), p = this.q("SELECT p FROM lig WHERE w=? AND k=?", w, k)[0]?.p ?? 0, day = trDay(now()), s = this.q("SELECT * FROM gsoy WHERE day=? AND k=?", day, k)[0];
    return { ...super.meEk(k, a), lig: { p, kalan: weekLeft(now()) }, ligson: g && !g.gor && (g.gold || g.gs <= 10) ? { gold: g.gold, ds: g.ds, dn: g.dn, gs: g.gs } : null, gunluk: { i: s ? JSON.parse(s.cev).length : 0, bitti: !!s?.bitti, p: s?.p ?? 0, seri: this.seri(k) } };
  }
  settled(rows, got, ana) { super.settled(rows, got, ana); for (const x of ana) if (x.lig > 0) { this.ligEkle(x.k, x.lig); got[x.k]?.push("lig:" + x.lig); } }
  mergeEk(from, to, a, b) {
    super.mergeEk(from, to, a, b);
    this.sql.exec("INSERT INTO lig SELECT w,?,p FROM lig WHERE k=? ON CONFLICT(w,k) DO UPDATE SET p=p+excluded.p", to, from); this.sql.exec("DELETE FROM lig WHERE k=?", from);
    this.sql.exec("UPDATE OR IGNORE ligodul SET k=? WHERE k=?", to, from); this.sql.exec("DELETE FROM ligodul WHERE k=?", from);
    // Günün sorusu iki hesapta ayrı ayrı oynanıp ödül iki kez alınamaz: biten kayıt kalır.
    for (const r of this.q("SELECT * FROM gsoy WHERE k=?", from)) { const o = this.q("SELECT * FROM gsoy WHERE day=? AND k=?", r.day, to)[0]; if (!o || (r.bitti && !o.bitti)) this.sql.exec("INSERT OR REPLACE INTO gsoy VALUES(?,?,?,?,?)", r.day, to, r.cev, r.p, r.bitti); }
    this.sql.exec("DELETE FROM gsoy WHERE k=?", from);
    const s = this.q("SELECT * FROM gseri WHERE k=?", from)[0], o = this.q("SELECT * FROM gseri WHERE k=?", to)[0];
    if (s && (!o || s.son > o.son || (s.son === o.son && s.n > o.n))) this.sql.exec("INSERT OR REPLACE INTO gseri VALUES(?,?,?)", to, s.son, s.n); this.sql.exec("DELETE FROM gseri WHERE k=?", from);
    this.sql.exec("UPDATE OR IGNORE hata SET pid=? WHERE pid=?", b.pid, a.pid);
  }

  /* ---------- günün sorusu ---------- */
  seri(k) { const s = this.q("SELECT * FROM gseri WHERE k=?", k)[0], t = now(); return s && (s.son === trDay(t) || s.son === trDay(t - DAY)) ? s.n : 0; }
  /** Herkese aynı 5 soru. Son 90 günde çıkanlar ve bildirilen sorular seçilmez. */
  gunSorulari(day) {
    const r = this.q("SELECT qs FROM gs WHERE day=?", day)[0]; if (r) return JSON.parse(r.qs);
    const no = new Set([...this.kapali(), ...this.q("SELECT qs FROM gs ORDER BY day DESC LIMIT 90").flatMap((x) => JSON.parse(x.qs))]), l = BANK.filter((q) => !no.has(q.i) && !q.ses);
    const qs = pickQuestions(l.filter((q) => !q.img), GUNLUK_N - 1, rnd), img = pickQuestions(l.filter((q) => q.img), 1, rnd); qs.splice(2, 0, ...img);
    const ids = qs.map((q) => q.i); this.sql.exec("INSERT OR IGNORE INTO gs VALUES(?,?)", day, JSON.stringify(ids)); return ids;
  }
  /** b boşsa durum; { day, i, v } ise i. sorunun cevabı. Aynı cevap yeniden gelirse durum değişmez, ödül bir kez verilir. */
  gunluk(k, b = {}) {
    return this.ctx.storage.transactionSync(() => {
      const a = this.ensure(k), t = now(), day = trDay(t), qs = this.gunSorulari(day), oku = () => this.q("SELECT * FROM gsoy WHERE day=? AND k=?", day, k)[0] ?? { cev: "[]", p: 0, bitti: 0 };
      let r = oku(), cev = JSON.parse(r.cev), got = null;
      if ("v" in b) {
        if (b.day !== day) return { ...this.gunluk(k), yeni: true };
        if (b.v !== null) if (typeof b.v !== "number" || !Number.isFinite(b.v) || Math.abs(b.v) > 1e15) return { error: "Geçerli bir sayı yaz." };
        if (!r.bitti && b.i === cev.length && b.i < qs.length) {
          cev.push(b.v); const son = cev.length === qs.length, p = son ? cev.reduce((n, v, i) => { const q = BY_ID.get(qs[i]); return n + (q ? yakinlik(v, q.a, q.s) : 0); }, 0) : 0;
          this.sql.exec("INSERT OR REPLACE INTO gsoy VALUES(?,?,?,?,?)", day, k, JSON.stringify(cev), p, son ? 1 : 0);
          if (son) {
            const n = this.seri(k) + 1, ek = n % GUNLUK_SERI === 0 ? GUNLUK_EK : 0; this.sql.exec("INSERT OR REPLACE INTO gseri VALUES(?,?,?)", k, day, n);
            this.pay(k, GUNLUK_GOLD + ek); this.ligEkle(k, p); this.gunlukBitti?.(k); got = { gold: GUNLUK_GOLD, ek, p }; this.sql.exec("DELETE FROM gsoy WHERE day<?", trDay(t - 40 * DAY));
          }
          r = oku();
        }
      }
      const soru = (i) => { const q = BY_ID.get(qs[i]); return { i, id: q.i, q: q.q, c: q.c, s: q.s, img: q.img ? `/kozmetik/resim/${q.i}.webp` : undefined, ad: q.ad }; };
      const l = r.bitti ? this.q("SELECT gsoy.p, acc.* FROM gsoy JOIN acc ON acc.k=gsoy.k WHERE day=? AND bitti=1", day) : [], f = r.bitti ? new Set(this.dostlar(a.pid)) : null, d = l.filter((x) => x.k === k || f.has(x.pid)).sort((x, y) => y.p - x.p);
      return {
        day, n: qs.length, i: cev.length, bitti: !!r.bitti, p: r.p, seri: this.seri(k), kalan: DAY - ((t + 3 * 36e5) % DAY), got, gold: got ? this.row(k).gold : undefined,
        soru: r.bitti ? null : soru(cev.length),
        sonuc: r.bitti ? cev.map((v, i) => ({ ...soru(i), v, a: BY_ID.get(qs[i]).a, p: yakinlik(v, BY_ID.get(qs[i]).a, BY_ID.get(qs[i]).s) })) : null,
        dost: d.map((x) => ({ ...this.who(x), p: x.p, s: sira(d, x.p), ben: x.k === k })), herkes: l.length, iyi: l.length ? l.filter((x) => x.p < r.p).length : 0,
      };
    });
  }

  /* ---------- hatalı soru ---------- */
  /** Kapalı sorular: sahibin kapattıkları ve üç ayrı kişinin bildirdiği, henüz incelenmemiş olanlar. */
  kapali() { return this.q("SELECT q FROM sorudurum WHERE st IN ('kapali','bekle')").map((r) => r.q); }
  hata(k, q, tur) {
    if (!BY_ID.has(q)) return { error: "Bu soru bildirilemiyor." }; if (!Object.hasOwn(HATA, tur)) return { error: "Bir neden seç." };
    return this.ctx.storage.transactionSync(() => {
      const pid = this.ensure(k).pid, t = now(); if (this.q("SELECT 1 FROM hata WHERE q=? AND pid=?", q, pid).length) return { error: "Bu soruyu daha önce bildirdin. Teşekkürler." };
      if (this.q("SELECT count(*) n FROM hata WHERE pid=? AND at>?", pid, t - DAY)[0].n >= 20) return { error: "Bugün çok sayıda soru bildirdin. Yarın yeniden dene." };
      this.sql.exec("INSERT INTO hata VALUES(?,?,?,?)", q, pid, tur, t);
      const d = this.q("SELECT * FROM sorudurum WHERE q=?", q)[0], n = this.q("SELECT count(*) n FROM hata WHERE q=? AND at>?", q, d?.st === "acik" ? d.at : 0)[0].n;
      if (n >= 3 && (!d || d.st === "acik")) this.sql.exec("INSERT OR REPLACE INTO sorudurum VALUES(?,'bekle',?)", q, t);
      return { ok: true };
    });
  }
  /** Oyunun sahibinin listesi. act: ac (soru yeniden sorulsun), kapat. */
  sahip(b = {}) {
    if (b.q && BY_ID.has(b.q) && ["ac", "kapat"].includes(b.act)) this.sql.exec("INSERT OR REPLACE INTO sorudurum VALUES(?,?,?)", b.q, b.act === "ac" ? "acik" : "kapali", now());
    const st = Object.fromEntries(this.q("SELECT * FROM sorudurum").map((r) => [r.q, r]));
    return { list: this.q("SELECT q, max(at) at FROM hata GROUP BY q ORDER BY at DESC LIMIT 300").flatMap(({ q, at }) => { const s = BY_ID.get(q); return s ? [{ i: q, q: s.q, ad: s.ad, a: s.a, s: s.s, c: s.c, kaynak: s.k ?? null, img: s.img ? `/kozmetik/resim/${q}.webp` : undefined, at, st: st[q]?.st ?? "", yeni: !st[q] || st[q].st === "bekle" || st[q].at < at, tur: this.q("SELECT tur, count(*) n FROM hata WHERE q=? GROUP BY tur", q).map((r) => ({ n: r.n, t: HATA[r.tur] })) }] : []; }) };
  }
};
