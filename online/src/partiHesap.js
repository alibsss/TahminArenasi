import { trDay, trWeek } from "../public/ilerleme.js";
const now = () => Date.now(), GUNLUK = 10;
export const PARTI_TL = [10, 30];
/** Parti Oyunları hesabı: haftalık yıldız sıralaması, açık odalar ve maç ödülü. Ödül, Kızma Birader ile ortak TL'dir. */
export const PartiHesap = (B) => class extends B {
  constructor(ctx, env) {
    super(ctx, env); this.sql.exec(`CREATE TABLE IF NOT EXISTS parti(k TEXT PRIMARY KEY, hafta TEXT DEFAULT '', y INTEGER DEFAULT 0, ty INTEGER DEFAULT 0, mac INTEGER DEFAULT 0, kaz INTEGER DEFAULT 0, gun TEXT DEFAULT '', gn INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS partioda(code TEXT PRIMARY KEY, title TEXT, n INTEGER, oyun TEXT, sur INTEGER, at INTEGER);`);
  }
  partiRow(k) {
    this.ensure(k); let r = this.q("SELECT * FROM parti WHERE k=?", k)[0]; if (!r) { this.sql.exec("INSERT INTO parti(k) VALUES(?)", k); r = this.q("SELECT * FROM parti WHERE k=?", k)[0]; }
    const h = trWeek(now()), g = trDay(now()); if (r.hafta !== h) { this.sql.exec("UPDATE parti SET hafta=?, y=0 WHERE k=?", h, k); Object.assign(r, { hafta: h, y: 0 }); } if (r.gun !== g) { this.sql.exec("UPDATE parti SET gun=?, gn=0 WHERE k=?", g, k); Object.assign(r, { gun: g, gn: 0 }); } return r;
  }
  partiMe(k0) {
    const k = this.yeniK(k0), r = this.partiRow(k), m = this.kizMe(k); return { ad: m.ad, pid: m.pid, sev: m.sev.i, tl: m.tl, y: r.y, ty: r.ty, mac: r.mac, kaz: r.kaz, kalan: Math.max(0, GUNLUK - r.gn), sira: this.q("SELECT acc.name ad, acc.pid pid, parti.y y FROM parti JOIN acc ON acc.k=parti.k WHERE parti.hafta=? AND parti.y>0 ORDER BY parti.y DESC, parti.kaz DESC LIMIT 10", trWeek(now())) };
  }
  /** Yalnızca oda sunucusu çağırır; aynı maç iki kez işlenmez. Günde ilk 10 maç TL kazandırır. */
  partiBitti(g, rows) {
    return this.ctx.storage.transactionSync(() => { if (!this.once("parti:" + g)) return null; const out = {}; for (const x of rows) { const k = this.yeniK(x.k), r = this.partiRow(k); this.kizRow(k); const tl = r.gn < GUNLUK ? PARTI_TL[x.kaz ? 1 : 0] : 0; if (tl) this.sql.exec("UPDATE kizma SET tl=tl+? WHERE k=?", tl, k); this.sql.exec("UPDATE parti SET y=y+?, ty=ty+?, mac=mac+1, kaz=kaz+?, gn=gn+1 WHERE k=?", x.y, x.y, x.kaz ? 1 : 0, k); out[x.k] = { tl, y: x.y }; } return out; });
  }
  partiListe(code, o) { if (!o) this.sql.exec("DELETE FROM partioda WHERE code=?", code); else this.sql.exec("INSERT OR REPLACE INTO partioda VALUES(?,?,?,?,?,?)", code, o.title, o.n, o.oyun, o.sur, now()); }
  partiOdalar() { return this.q("SELECT code, title, n, oyun, sur FROM partioda WHERE at>? AND n<12 ORDER BY sur, at DESC LIMIT 20", now() - 30 * 60_000); }
  mergeEk(from, to, a, b) {
    super.mergeEk(from, to, a, b); const f = this.q("SELECT * FROM parti WHERE k=?", from)[0]; if (!f) return; const t = this.partiRow(to), ay = f.hafta === t.hafta ? f.y : 0;
    this.sql.exec("UPDATE parti SET y=y+?, ty=ty+?, mac=mac+?, kaz=kaz+?, gn=max(gn,?) WHERE k=?", ay, f.ty, f.mac, f.kaz, f.gun === t.gun ? f.gn : 0, to); this.sql.exec("DELETE FROM parti WHERE k=?", from);
  }
};
