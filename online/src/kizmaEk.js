import { bolum, MAC_TL, MAC_YILDIZ_TL, PATRON_ODUL, PATRON_TL } from "../public/kizma/macera.js";
import { BUL_TAM, BUL_TL, bulGunNo } from "../public/kizma/bulmaca.js";
import { trDay } from "../public/ilerleme.js";
import { uygunsuz } from "./uygunsuz.js";
import LISTE from "./bulmacalar.js";

const now = () => Date.now(), HARF = "ABCDEFGHJKLMNPRSTUVYZ", AILE_EN = 12, AILE_SAY = 3, AILE_TL = 150, AILE_MAC = 6;
/** Bugünün bulmacası. Gün, Türkiye saatiyle değişir. */
export function bulBugun(t = now()) { const gun = trDay(t), x = LISTE[((bulGunNo(gun) % LISTE.length) + LISTE.length) % LISTE.length]; return { gun, b: { m: x[0], r: x[1], k: x[2], g: x[3], z: [...x[4]].map(Number), o: x[5] } }; }

/** Kızma Birader ekleri: macera haritası, günün bulmacası ve aile ligi. */
export const KizmaEk = (B) => class extends B {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS kizbul(gun TEXT, pid TEXT, at INTEGER, hamle INTEGER DEFAULT 0, sn INTEGER DEFAULT 0, PRIMARY KEY(gun, pid));
      CREATE TABLE IF NOT EXISTS kizaile(kod TEXT PRIMARY KEY, ad TEXT, pid TEXT, ay TEXT, son TEXT DEFAULT '');
      CREATE TABLE IF NOT EXISTS kizaileu(kod TEXT, pid TEXT, puan INTEGER DEFAULT 0, mac INTEGER DEFAULT 0, kupa INTEGER DEFAULT 0, at INTEGER, PRIMARY KEY(kod, pid));`);
    if (!this.q("SELECT name FROM pragma_table_info('kizma') WHERE name='mc'").length) this.sql.exec("ALTER TABLE kizma ADD COLUMN mc TEXT DEFAULT '{}'");
  }
  kizPid(k0) { const k = this.yeniK(k0); this.kizRow(k); return this.row(k).pid; }

  /* ---------- macera haritası ---------- */
  kizMc(k) { return JSON.parse(this.kizRow(k).mc || "{}"); }
  kizMe(k) { return { ...super.kizMe(k), mc: this.kizMc(k) }; }
  /** Bir bölüm, öncekinden en az bir yıldız alınınca açılır. */
  kizMacAcik(k, n) { return !!bolum(n) && (n === 1 || !!this.kizMc(this.yeniK(k))[n - 1]); }
  /** Geçilen bölüm. İlk geçişte TL, her yeni yıldızda ek TL gelir; aynı yıldız ikinci kez ödenmez. */
  kizMacera(k0, g, n, y) {
    return this.ctx.storage.transactionSync(() => {
      const k = this.yeniK(k0), b = bolum(n); if (!b || !(y > 0) || !this.kizMacAcik(k, n) || !this.once("kizmac:" + g)) return null; const mc = this.kizMc(k), e = mc[n] ?? 0, ilk = !e, r = this.kizRow(k), own = JSON.parse(r.own), id = ilk && PATRON_ODUL[n], u = id && !own.includes(id) ? id : null;
      const tl = (ilk ? (b.patron ? PATRON_TL : MAC_TL) : 0) + MAC_YILDIZ_TL * Math.max(0, Math.min(3, y) - e); mc[n] = Math.max(e, Math.min(3, y)); this.sql.exec("UPDATE kizma SET mc=?, tl=tl+?, own=? WHERE k=?", JSON.stringify(mc), tl, JSON.stringify(u ? [...own, u] : own), k); return { ilk, tl, urun: u, once: e };
    });
  }

  /* ---------- günün bulmacası ---------- */
  /** h: doğrulanmış hamle sayısı; 0 ise yalnızca açılır. Süre, bulmaca ilk açıldığında başlar. */
  kizBulmaca(k0, h, gun) {
    return this.ctx.storage.transactionSync(() => {
      const k = this.yeniK(k0), pid = this.kizPid(k), t = now(), q = bulBugun(t); if (q.gun !== gun) return { error: "Gün değişti, yeni bulmacayı aç." }; this.sql.exec("DELETE FROM kizbul WHERE gun<?", trDay(t - 40 * 864e5)); this.sql.exec("INSERT OR IGNORE INTO kizbul(gun,pid,at) VALUES(?,?,?)", gun, pid, t);
      const r = this.q("SELECT * FROM kizbul WHERE gun=? AND pid=?", gun, pid)[0]; let tl = 0;
      if (h > 0 && (!r.hamle || h < r.hamle)) { tl = (r.hamle ? 0 : BUL_TL) + (h === q.b.o ? BUL_TAM : 0); this.sql.exec("UPDATE kizbul SET hamle=?, sn=? WHERE gun=? AND pid=?", h, Math.max(1, Math.round((t - r.at) / 1000)), gun, pid); if (tl) this.sql.exec("UPDATE kizma SET tl=tl+? WHERE k=?", tl, k); }
      const l = this.q("SELECT pid, hamle, sn FROM kizbul WHERE gun=? AND hamle>0 ORDER BY hamle, sn, pid", gun), i = l.findIndex((x) => x.pid === pid);
      return { gun, b: q.b, tl, bakiye: this.kizRow(k).tl, ben: i < 0 ? null : { hamle: l[i].hamle, sn: l[i].sn, yer: i + 1 }, say: l.length, sira: l.slice(0, 10).map((x) => ({ ...x, ad: this.kizAdi(x.pid), ben: x.pid === pid })) };
    });
  }

  /* ---------- aile ligi ---------- */
  kizAy() { return trDay(now()).slice(0, 7); }
  /** Ay değiştiyse geçen ayın birincisine kupasını verir, puanları sıfırlar. */
  aileAy(kod) {
    const a = this.q("SELECT * FROM kizaile WHERE kod=?", kod)[0], ay = this.kizAy(); if (!a || a.ay === ay) return a; const l = this.q("SELECT * FROM kizaileu WHERE kod=? ORDER BY puan DESC, pid", kod), en = l[0]?.puan ?? 0, yeter = l.reduce((n, x) => n + x.mac, 0) >= AILE_MAC; let son = a.son;
    if (en > 0) { const w = l.filter((x) => x.puan === en); if (yeter) for (const x of w) { this.sql.exec("UPDATE kizaileu SET kupa=kupa+1 WHERE kod=? AND pid=?", kod, x.pid); const k = this.q("SELECT k FROM acc WHERE pid=?", x.pid)[0]?.k; if (k) { this.kizRow(k); this.sql.exec("UPDATE kizma SET tl=tl+? WHERE k=?", AILE_TL, k); } } son = JSON.stringify({ ay: a.ay, kim: w.map((x) => x.pid), puan: en, kupa: yeter }); }
    this.sql.exec("UPDATE kizaileu SET puan=0, mac=0 WHERE kod=?", kod); this.sql.exec("UPDATE kizaile SET ay=?, son=? WHERE kod=?", ay, son, kod); return { ...a, ay, son };
  }
  aileGor(kod, pid) {
    const a = this.aileAy(kod), s = a.son ? JSON.parse(a.son) : null;
    return { kod, ad: a.ad, ay: a.ay, kur: a.pid === pid, uye: this.q("SELECT * FROM kizaileu WHERE kod=? ORDER BY puan DESC, kupa DESC, at", kod).map((x) => ({ pid: x.pid, ad: this.kizAdi(x.pid), puan: x.puan, mac: x.mac, kupa: x.kupa, ben: x.pid === pid })), son: s && { ay: s.ay, puan: s.puan, kupa: s.kupa, kim: s.kim.map((p) => this.kizAdi(p)) } };
  }
  kizAile(k0, b = {}) {
    return this.ctx.storage.transactionSync(() => {
      const pid = this.kizPid(k0), ben = () => this.q("SELECT kod FROM kizaileu WHERE pid=? ORDER BY at", pid).map((x) => x.kod), kod = String(b.kod ?? "").toUpperCase(); let acik;
      if (b.act === "kur") {
        const ad = String(b.ad ?? "").replace(/\s+/g, " ").trim(); if ([...ad].length < 3 || [...ad].length > 20) return { error: "Grup adı 3-20 harf olsun." }; if (!/^[\p{L}\p{N} .'’-]+$/u.test(ad)) return { error: "Grup adında yalnızca harf ve rakam kullan." }; if (uygunsuz(ad)) return { error: "Bu ad uygun değil, başka bir ad yaz." }; if (ben().length >= AILE_SAY) return { error: `En çok ${AILE_SAY} grupta olabilirsin.` };
        do acik = Array.from(crypto.getRandomValues(new Uint8Array(5)), (x) => HARF[x % HARF.length]).join(""); while (this.q("SELECT 1 FROM kizaile WHERE kod=?", acik).length); this.sql.exec("INSERT INTO kizaile(kod,ad,pid,ay) VALUES(?,?,?,?)", acik, ad, pid, this.kizAy()); this.sql.exec("INSERT INTO kizaileu(kod,pid,at) VALUES(?,?,?)", acik, pid, now());
      } else if (b.act === "bak" || b.act === "katil") {
        const a = this.q("SELECT * FROM kizaile WHERE kod=?", kod)[0]; if (!a) return { error: "Grup bulunamadı. Kodu kontrol et." }; const l = this.q("SELECT pid FROM kizaileu WHERE kod=?", kod), var_ = l.some((x) => x.pid === pid);
        if (b.act === "bak") return { bak: { kod, ad: a.ad, say: l.length, kur: this.kizAdi(a.pid), var: var_ } };
        if (!var_) { if (ben().length >= AILE_SAY) return { error: `En çok ${AILE_SAY} grupta olabilirsin.` }; if (l.length >= AILE_EN) return { error: `Grup dolu. En çok ${AILE_EN} kişi olur.` }; this.aileAy(kod); this.sql.exec("INSERT INTO kizaileu(kod,pid,at) VALUES(?,?,?)", kod, pid, now()); } acik = kod;
      } else if (b.act === "ayril") {
        if (!ben().includes(kod)) return { error: "Bu grupta değilsin." }; this.sql.exec("DELETE FROM kizaileu WHERE kod=? AND pid=?", kod, pid); const y = this.q("SELECT pid FROM kizaileu WHERE kod=? ORDER BY at LIMIT 1", kod)[0]; if (!y) this.sql.exec("DELETE FROM kizaile WHERE kod=?", kod); else this.sql.exec("UPDATE kizaile SET pid=? WHERE kod=? AND pid=?", y.pid, kod, pid);
      }
      return { acik, aile: ben().map((x) => this.aileGor(x, pid)) };
    });
  }
  /** Aynı gruptan en az iki gerçek oyuncunun birlikte bitirdiği maç: önde bitiren 3, sondaki 1, aradakiler 2 puan alır. */
  kizBitti(g, rows, kacan = []) {
    const o = super.kizBitti(g, rows, kacan); if (!o || rows.length < 2) return o; const s = [...rows].sort((a, b) => a.sira - b.sira).map((x) => ({ x, pid: this.kizPid(x.k) })), P = new Map();
    for (const { pid } of s) for (const { kod } of this.q("SELECT kod FROM kizaileu WHERE pid=?", pid)) P.set(kod, [...(P.get(kod) ?? []), pid]);
    for (const [kod, l] of P) { if (new Set(l).size < 2) continue; const a = this.aileAy(kod), ic = s.filter((y) => l.includes(y.pid)); ic.forEach(({ x, pid }, i) => { const p = x.takim ? (x.kazandi ? 3 : 1) : i === 0 ? 3 : i === ic.length - 1 ? 1 : 2; this.sql.exec("UPDATE kizaileu SET puan=puan+?, mac=mac+1 WHERE kod=? AND pid=?", p, kod, pid); (o[x.k].aile ??= []).push({ ad: a.ad, p }); }); } return o;
  }
  mergeEk(from, to, a, b) {
    const f = this.q("SELECT mc FROM kizma WHERE k=?", from)[0]; super.mergeEk(from, to, a, b); if (f) { const x = JSON.parse(f.mc || "{}"), y = this.kizMc(to); for (const n in x) y[n] = Math.max(y[n] ?? 0, x[n]); this.sql.exec("UPDATE kizma SET mc=? WHERE k=?", JSON.stringify(y), to); }
    if (!a?.pid || !b?.pid || a.pid === b.pid) return;
    for (const r of this.q("SELECT * FROM kizbul WHERE pid=?", a.pid)) { const e = this.q("SELECT * FROM kizbul WHERE gun=? AND pid=?", r.gun, b.pid)[0]; if (!e || (r.hamle && (!e.hamle || r.hamle < e.hamle))) this.sql.exec("INSERT OR REPLACE INTO kizbul VALUES(?,?,?,?,?)", r.gun, b.pid, r.at, r.hamle, r.sn); } this.sql.exec("DELETE FROM kizbul WHERE pid=?", a.pid);
    for (const r of this.q("SELECT * FROM kizaileu WHERE pid=?", a.pid)) this.sql.exec("INSERT INTO kizaileu VALUES(?,?,?,?,?,?) ON CONFLICT(kod,pid) DO UPDATE SET puan=puan+excluded.puan, mac=mac+excluded.mac, kupa=kupa+excluded.kupa", r.kod, b.pid, r.puan, r.mac, r.kupa, r.at); this.sql.exec("DELETE FROM kizaileu WHERE pid=?", a.pid); this.sql.exec("UPDATE kizaile SET pid=? WHERE pid=?", b.pid, a.pid);
  }
};
