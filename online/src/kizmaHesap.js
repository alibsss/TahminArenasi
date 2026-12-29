import { ITEM, TASK, TL_BAS, TL_BOT, TL_SIRA, TL_TAKIM, gorevler, urun } from "../public/kizma/motor.js";
import { trDay, trWeek } from "../public/ilerleme.js";

const now = () => Date.now(), TAZE = 90_000;
/** Kızma Birader hesabı: TL, ürünler, günlük görevler, haftalık sıralama ve açık odalar. Tahmin Arenası altınıyla karışmaz. */
export const KizmaHesap = (B) => class extends B {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS kizma(k TEXT PRIMARY KEY, tl INTEGER DEFAULT ${TL_BAS}, own TEXT DEFAULT '[]', eq TEXT DEFAULT '{}', day TEXT DEFAULT '', prog TEXT DEFAULT '{}', got TEXT DEFAULT '[]', hafta TEXT DEFAULT '', kaz INTEGER DEFAULT 0, kir INTEGER DEFAULT 0, mac INTEGER DEFAULT 0, tkaz INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS kizoda(code TEXT PRIMARY KEY, title TEXT, n INTEGER, en INTEGER, mode TEXT, hizli INTEGER, at INTEGER);`);
  }
  kizRow(k) {
    this.ensure(k); let r = this.q("SELECT * FROM kizma WHERE k=?", k)[0]; if (!r) { this.sql.exec("INSERT INTO kizma(k) VALUES(?)", k); r = this.q("SELECT * FROM kizma WHERE k=?", k)[0]; }
    const d = trDay(now()), h = trWeek(now()); if (r.day !== d) { this.sql.exec("UPDATE kizma SET day=?, prog='{}', got='[]' WHERE k=?", d, k); Object.assign(r, { day: d, prog: "{}", got: "[]" }); }
    if (r.hafta !== h) { this.sql.exec("UPDATE kizma SET hafta=?, kaz=0, kir=0 WHERE k=?", h, k); Object.assign(r, { hafta: h, kaz: 0, kir: 0 }); }
    return r;
  }
  kizMe(k) {
    const r = this.kizRow(k), a = this.row(k), p = JSON.parse(r.prog), got = JSON.parse(r.got);
    return { ad: a.name || "Oyuncu", pid: a.pid, tl: r.tl, own: JSON.parse(r.own), eq: JSON.parse(r.eq), mac: r.mac, kazandi: r.tkaz, gorev: gorevler(r.day).map((g) => ({ g, n: Math.min(TASK[g][1], p[g] ?? 0), al: got.includes(g) })) };
  }
  /** Odaya giren oyuncunun adı ve görünümü. */
  kizGiren(k) { const { ad, pid, eq } = this.kizMe(k); return { ad, pid, eq }; }
  kizma(k, b = {}) {
    return this.ctx.storage.transactionSync(() => {
      const r = this.kizRow(k), own = JSON.parse(r.own), c = String(b.c ?? ""), u = String(b.u ?? ""), it = Object.hasOwn(ITEM, c) ? urun(c, u) : null, id = c + "/" + u;
      if (b.act === "al") {
        if (!it || !it[2]) return { error: "Bu ürün satılmıyor." }; if (own.includes(id)) return { error: "Bu ürün zaten senin." }; if (r.tl < it[2]) return { error: `${it[2] - r.tl} TL eksik.` };
        this.sql.exec("UPDATE kizma SET tl=tl-?, own=?, eq=? WHERE k=?", it[2], JSON.stringify([...own, id]), JSON.stringify({ ...JSON.parse(r.eq), [c]: u }), k);
      } else if (b.act === "kus") {
        if (!it || (it[2] && !own.includes(id))) return { error: "Önce bu ürünü al." }; this.sql.exec("UPDATE kizma SET eq=? WHERE k=?", JSON.stringify({ ...JSON.parse(r.eq), [c]: u }), k);
      } else if (b.act === "gorev") {
        const g = String(b.g), got = JSON.parse(r.got); if (!gorevler(r.day).includes(g) || got.includes(g) || (JSON.parse(r.prog)[g] ?? 0) < TASK[g][1]) return { error: "Bu görevin ödülü hazır değil." };
        this.sql.exec("UPDATE kizma SET tl=tl+?, got=? WHERE k=?", TASK[g][2], JSON.stringify([...got, g]), k);
      }
      return this.kizMe(k);
    });
  }
  /** Biten maç. Kayıt yalnızca oda sunucusundan gelir ve bir kez işlenir. rows: { k, sira, kazandi, takim, tl, say } */
  kizBitti(g, rows) {
    return this.ctx.storage.transactionSync(() => {
      if (!this.once("kizma:" + g)) return null; const gercek = rows.length > 1, out = {};
      for (const x of rows) {
        const k = this.yeniK(x.k), r = this.kizRow(k), p = JSON.parse(r.prog), odul = gercek ? (x.takim ? TL_TAKIM[x.kazandi ? 0 : 1] : TL_SIRA[x.sira] ?? 5) : TL_BOT[x.kazandi ? 0 : 1];
        for (const [t, n] of Object.entries({ ...x.say, oyna: 1, kazan: x.kazandi ? 1 : 0 })) if (TASK[t] && n) p[t] = (p[t] ?? 0) + n;
        // Haftalık sıralamaya yalnızca en az iki gerçek oyuncunun maçları girer.
        this.sql.exec("UPDATE kizma SET tl=tl+?, prog=?, mac=mac+1, tkaz=tkaz+?, kaz=kaz+?, kir=kir+? WHERE k=?", odul + x.tl, JSON.stringify(p), x.kazandi ? 1 : 0, gercek && x.kazandi ? 1 : 0, gercek ? x.say.kir ?? 0 : 0, k);
        out[x.k] = { odul, sandik: x.tl };
      }
      return out;
    });
  }
  kizSira() { const h = trWeek(now()), l = (f) => this.q(`SELECT acc.name ad, acc.pid pid, kizma.${f} n FROM kizma JOIN acc ON acc.k=kizma.k WHERE hafta=? AND kizma.${f}>0 ORDER BY n DESC, acc.pid LIMIT 10`, h); return { kaz: l("kaz"), kir: l("kir") }; }

  /* ---------- açık odalar ---------- */
  kizListe(code, o) { if (!o) this.sql.exec("DELETE FROM kizoda WHERE code=?", code); else this.sql.exec("INSERT OR REPLACE INTO kizoda VALUES(?,?,?,?,?,?,?)", code, o.title, o.n, o.en, o.mode, o.hizli ? 1 : 0, now()); }
  kizOdalar() { return this.q("SELECT code, title, n, en, mode FROM kizoda WHERE hizli=0 AND at>? ORDER BY at DESC LIMIT 20", now() - 30 * 60_000); }
  /** Hızlı eşleşmede bekleyen odalar, en eskisi önce. */
  kizBekleyen() { return this.q("SELECT code FROM kizoda WHERE hizli=1 AND n<en AND at>? ORDER BY at LIMIT 3", now() - TAZE).map((r) => r.code); }

  mergeEk(from, to, a, b) {
    super.mergeEk(from, to, a, b); const f = this.q("SELECT * FROM kizma WHERE k=?", from)[0]; if (!f) return; const t = this.kizRow(to);
    this.sql.exec("UPDATE kizma SET tl=?, own=?, eq=?, mac=mac+?, tkaz=tkaz+? WHERE k=?", t.tl + Math.max(0, f.tl - TL_BAS), JSON.stringify([...new Set([...JSON.parse(t.own), ...JSON.parse(f.own)])]), t.eq === "{}" ? f.eq : t.eq, f.mac, f.tkaz, to);
    this.sql.exec("DELETE FROM kizma WHERE k=?", from);
  }
};
