import { trDay, trWeek } from "../public/ilerleme.js";
import { KAT } from "../public/kahve/urun.js";
const now = () => Date.now(), GUNLUK = 15, parse = (x, d) => { try { return JSON.parse(x) ?? d; } catch { return d; } };
/** Maç ödülü: gerçek rakiple [kaybeden, kazanan], yalnızca botlarla [kaybeden, kazanan]. */
export const KAHVE_TL = [[10, 40], [4, 12]];
/** Kahvehane hesabı: haftalık galibiyet sıralaması, açık masalar, kart arkası ve örtü. TL, Kızma Birader ile ortaktır. */
export const KahveHesap = (B) => class extends B {
  constructor(ctx, env) {
    super(ctx, env); this.sql.exec(`CREATE TABLE IF NOT EXISTS kahve(k TEXT PRIMARY KEY, hafta TEXT DEFAULT '', p INTEGER DEFAULT 0, mac INTEGER DEFAULT 0, kaz INTEGER DEFAULT 0, gun TEXT DEFAULT '', gn INTEGER DEFAULT 0, own TEXT DEFAULT '[]', eq TEXT DEFAULT '{}', oy TEXT DEFAULT '{}');
      CREATE TABLE IF NOT EXISTS kahveoda(code TEXT PRIMARY KEY, title TEXT, n INTEGER, en INTEGER, oyun TEXT, sur INTEGER, at INTEGER);`);
  }
  kahveRow(k) {
    this.ensure(k); let r = this.q("SELECT * FROM kahve WHERE k=?", k)[0]; if (!r) { this.sql.exec("INSERT INTO kahve(k) VALUES(?)", k); r = this.q("SELECT * FROM kahve WHERE k=?", k)[0]; }
    const h = trWeek(now()), g = trDay(now()); if (r.hafta !== h) { this.sql.exec("UPDATE kahve SET hafta=?, p=0 WHERE k=?", h, k); Object.assign(r, { hafta: h, p: 0 }); } if (r.gun !== g) { this.sql.exec("UPDATE kahve SET gun=?, gn=0 WHERE k=?", g, k); Object.assign(r, { gun: g, gn: 0 }); } return r;
  }
  kahveMe(k0) {
    const k = this.yeniK(k0), r = this.kahveRow(k), m = this.kizMe(k); return { ad: m.ad, pid: m.pid, sev: m.sev.i, tl: m.tl, p: r.p, mac: r.mac, kaz: r.kaz, oy: parse(r.oy, {}), kalan: Math.max(0, GUNLUK - r.gn), own: parse(r.own, []), eq: parse(r.eq, {}), sira: this.q("SELECT acc.name ad, acc.pid pid, kahve.p p FROM kahve JOIN acc ON acc.k=kahve.k WHERE kahve.hafta=? AND kahve.p>0 ORDER BY kahve.p DESC, acc.pid LIMIT 10", trWeek(now())) };
  }
  /** Masaya oturan oyuncunun adı ve kart arkası. */
  kahveGiren(k0) { const k = this.yeniK(k0), m = this.kizGiren(k), e = parse(this.kahveRow(k).eq, {}); return { ad: m.ad, pid: m.pid, sev: m.sev, arka: e.arka ?? "kilim" }; }
  kahveAl(k0, b) {
    return this.ctx.storage.transactionSync(() => {
      const k = this.yeniK(k0), r = this.kahveRow(k), c = Object.hasOwn(KAT, b.c ?? "") ? b.c : null, u = c && Object.hasOwn(KAT[c][1], b.u ?? "") ? KAT[c][1][b.u] : null; if (!u || !["al", "kus"].includes(b.act)) return { error: "Bu ürün bulunamadı." };
      const own = parse(r.own, []), id = `${c}/${b.u}`, var_ = !u[1] || own.includes(id); if (b.act === "al") { if (var_) return { error: "Bu ürün zaten senin." }; const tl = this.kizMe(k).tl; if (tl < u[1]) return { error: `${u[1] - tl} TL eksik.` }; this.sql.exec("UPDATE kizma SET tl=tl-? WHERE k=?", u[1], k); own.push(id); } else if (!var_) return { error: "Önce bu ürünü al." };
      this.sql.exec("UPDATE kahve SET own=?, eq=? WHERE k=?", JSON.stringify(own), JSON.stringify({ ...parse(r.eq, {}), [c]: b.u }), k); return this.kahveMe(k);
    });
  }
  /** Yalnızca oda sunucusu çağırır; aynı maç iki kez işlenmez. Haftalık sıralamaya gerçek rakiple oynanan maçlar girer. rows: [{ k, kaz }] */
  kahveBitti(g, oyun, rows) {
    return this.ctx.storage.transactionSync(() => {
      if (!this.once("kahve:" + g)) return null; const ger = rows.length > 1, out = {};
      for (const x of rows) { const k = this.yeniK(x.k), r = this.kahveRow(k), o = parse(r.oy, {}); this.kizRow(k); const tl = r.gn < GUNLUK ? KAHVE_TL[ger ? 0 : 1][x.kaz ? 1 : 0] : 0, y = (o[oyun] ??= [0, 0]); y[0]++; if (x.kaz) y[1]++; if (tl) this.sql.exec("UPDATE kizma SET tl=tl+? WHERE k=?", tl, k); this.sql.exec("UPDATE kahve SET p=p+?, mac=mac+1, kaz=kaz+?, gn=gn+1, oy=? WHERE k=?", ger && x.kaz ? 1 : 0, x.kaz ? 1 : 0, JSON.stringify(o), k); out[x.k] = { tl }; } return out;
    });
  }
  kahveListe(code, o) { if (!o) this.sql.exec("DELETE FROM kahveoda WHERE code=?", code); else this.sql.exec("INSERT OR REPLACE INTO kahveoda VALUES(?,?,?,?,?,?,?)", code, o.title, o.n, o.en, o.oyun, o.sur, now()); }
  kahveOdalar() { return this.q("SELECT code, title, n, en, oyun, sur FROM kahveoda WHERE at>? AND n<en ORDER BY sur, at DESC LIMIT 20", now() - 40 * 60_000); }
  mergeEk(from, to, a, b) {
    super.mergeEk(from, to, a, b); const f = this.q("SELECT * FROM kahve WHERE k=?", from)[0]; if (!f) return; const t = this.kahveRow(to), o = parse(t.oy, {}); for (const [g, [m, w]] of Object.entries(parse(f.oy, {}))) { const y = (o[g] ??= [0, 0]); y[0] += m; y[1] += w; }
    this.sql.exec("UPDATE kahve SET p=p+?, mac=mac+?, kaz=kaz+?, gn=max(gn,?), own=?, eq=?, oy=? WHERE k=?", f.hafta === t.hafta ? f.p : 0, f.mac, f.kaz, f.gun === t.gun ? f.gn : 0, JSON.stringify([...new Set([...parse(t.own, []), ...parse(f.own, [])])]), t.eq === "{}" ? f.eq : t.eq, JSON.stringify(o), to); this.sql.exec("DELETE FROM kahve WHERE k=?", from);
  }
};
