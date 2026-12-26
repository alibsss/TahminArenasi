import BANK from "./questions.json" with { type: "json" };
import { pickQuestions } from "./engine.js";
import { DUELLO_GOLD, DUELLO_GUN, DUELLO_SURE, trDay, yakinlik } from "../public/ilerleme.js";

const BY_ID = new Map(BANK.map((q) => [q.i, q])), rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
/** Cevap verilmemiş soru en uzak sayılır. */
const uzak = (v, a) => (v === null ? 1e300 : Math.abs(v - a));
/** Düello: iki arkadaş aynı 5 soruyu istediği saatte cevaplar. Sonuç ikisi de bitirince ya da 24 saat dolunca belli olur. */
export const Duello = (B) => class extends B {
  constructor(ctx, env) {
    super(ctx, env);
    // c: cevaplar, w: kazanan (a, b, esit, sure, red), g: ödül verildi mi, ga ve gb: sonucu gördü mü
    this.sql.exec("CREATE TABLE IF NOT EXISTS duelkarne(a TEXT, b TEXT, aw INTEGER DEFAULT 0, bw INTEGER DEFAULT 0, es INTEGER DEFAULT 0, PRIMARY KEY(a,b)); CREATE TABLE IF NOT EXISTS duello(id TEXT PRIMARY KEY, a TEXT, b TEXT, qs TEXT, at INTEGER, ca TEXT DEFAULT '[]', cb TEXT DEFAULT '[]', w TEXT, bitti INTEGER, g INTEGER DEFAULT 0, ga INTEGER DEFAULT 0, gb INTEGER DEFAULT 0); CREATE INDEX IF NOT EXISTS duello_a ON duello(a, at); CREATE INDEX IF NOT EXISTS duello_b ON duello(b, at)");
  }
  puanlar(d, c) { const qs = JSON.parse(d.qs); return c.map((v, i) => { const q = BY_ID.get(qs[i]); return q ? yakinlik(v, q.a, q.s) : 0; }); }
  /** Süresi dolanlar kapanır: ödül verilmez, karneye yazılmaz. */
  duelloSure(my) { this.sql.exec("UPDATE duello SET w='sure', bitti=at+? WHERE w IS NULL AND at<? AND (a=? OR b=?)", DUELLO_SURE, Date.now() - DUELLO_SURE, my, my); }
  duelloKart(d, my, tam) {
    const ben = d.a === my ? "a" : "b", o = ben === "a" ? "b" : "a", cb = JSON.parse(d["c" + ben]), co = JSON.parse(d["c" + o]), qs = JSON.parse(d.qs), bitti = !!d.w, r = this.byPid(d[o]);
    const pb = this.puanlar(d, cb), po = this.puanlar(d, co), top = (l) => l.reduce((n, x) => n + x, 0), acik = d.w === "a" || d.w === "b" || d.w === "esit";
    const soru = (i) => { const q = BY_ID.get(qs[i]); return { i, id: q.i, q: q.q, c: q.c, s: q.s, img: q.img ? `/kozmetik/resim/${q.i}.webp` : undefined, ad: q.ad }; };
    return {
      id: d.id, o: r ? this.who(r) : { name: "Silinmiş oyuncu", av: "av07", fr: "fr00" }, benim: d.a === my, n: qs.length, i: cb.length, oBitti: co.length === qs.length, bitti, sonuc: !d.w ? null : d.w === ben ? "ben" : d.w === o ? "o" : d.w, kalan: Math.max(0, d.at + DUELLO_SURE - Date.now()),
      gold: d.g && d.w === ben ? DUELLO_GOLD : 0, gordu: !!d["g" + ben], ...(acik ? { p: top(pb), po: top(po) } : {}), t: d.bitti ?? d.at,
      ...(tam ? { soru: !bitti && cb.length < qs.length ? soru(cb.length) : null, cevap: acik ? qs.map((_, i) => ({ ...soru(i), a: BY_ID.get(qs[i]).a, v: cb[i], p: pb[i], ov: co[i], op: po[i] })) : null } : {}),
    };
  }
  duelloSoru(a, b) {
    const no = new Set([...this.kapali(), ...this.q("SELECT qs FROM duello WHERE a IN (?,?) OR b IN (?,?) ORDER BY at DESC LIMIT 60", a, b, a, b).flatMap((d) => JSON.parse(d.qs))]), l = BANK.filter((q) => !no.has(q.i) && !q.ses);
    const qs = pickQuestions(l.filter((q) => !q.img), 4, rnd); qs.splice(2, 0, ...pickQuestions(l.filter((q) => q.img), 1, rnd)); return qs.map((q) => q.i);
  }
  duello(k, b = {}) {
    let bild = null;
    const out = this.ctx.storage.transactionSync(() => {
      const me = this.ensure(k), my = me.pid, t = Date.now(), act = String(b.act ?? ""), oku = () => this.q("SELECT * FROM duello WHERE id=? AND (a=? OR b=?)", String(b.id), my, my)[0]; this.duelloSure(my);
      if (act === "meydan") {
        const o = this.byPid(String(b.pid)); if (!o || !this.isDost(my, o.pid)) return { error: "Yalnızca arkadaşlarına meydan okuyabilirsin." };
        if (this.q("SELECT 1 FROM duello WHERE w IS NULL AND ((a=? AND b=?) OR (a=? AND b=?))", my, o.pid, o.pid, my).length) return { error: `${o.name || "Bu arkadaşınla"} süren bir düellonuz var. Önce onu bitirin.` };
        if (this.q("SELECT count(*) n FROM duello WHERE w IS NULL AND a=?", my)[0].n >= 10) return { error: "Aynı anda en fazla 10 düello başlatabilirsin." };
        if (this.q("SELECT count(*) n FROM duello WHERE a=? AND b=? AND at>?", my, o.pid, t - 864e5)[0].n >= 10) return { error: "Bu arkadaşına bugün çok kez meydan okudun. Yarın yeniden dene." };
        const id = crypto.randomUUID(); this.sql.exec("INSERT INTO duello(id,a,b,qs,at) VALUES(?,?,?,?,?)", id, my, o.pid, JSON.stringify(this.duelloSoru(my, o.pid)), t);
        this.sql.exec("DELETE FROM duello WHERE bitti<?", t - 30 * 864e5);
        bild = [o.k, { t: `${me.name || "Arkadaşın"} sana meydan okudu`, m: "Aynı 5 soruyu 24 saat içinde cevapla.", u: "/s/duello", tag: "duello" + id }]; b.id = id;
        return { d: this.duelloKart(oku(), my, true) };
      }
      let d = b.id ? oku() : null; if (b.id && !d) return { error: "Bu düello artık yok." };
      if (act === "red" && !d.w && d.b === my && JSON.parse(d.cb).length === 0) { this.sql.exec("UPDATE duello SET w='red', bitti=?, gb=1 WHERE id=?", t, d.id); d = null; }
      else if (act === "cevap" && !d.w) {
        const ben = d.a === my ? "a" : "b", o = ben === "a" ? "b" : "a", c = JSON.parse(d["c" + ben]), n = JSON.parse(d.qs).length;
        if (b.v !== null) if (typeof b.v !== "number" || !Number.isFinite(b.v) || Math.abs(b.v) > 1e15) return { error: "Geçerli bir sayı yaz." };
        if (b.i === c.length && c.length < n) {
          c.push(b.v); this.sql.exec(`UPDATE duello SET c${ben}=? WHERE id=?`, JSON.stringify(c), d.id); d = oku();
          const co = JSON.parse(d["c" + o]), rk = this.byPid(d[o]);
          if (c.length === n && co.length === n) {
            // Önce toplam puan, eşitse daha çok soruda daha yakın olan. O da eşitse berabere.
            const p = this.puanlar(d, c), r = this.puanlar(d, co), top = (l) => l.reduce((x, y) => x + y, 0), qs = JSON.parse(d.qs).map((i) => BY_ID.get(i)), yakin = qs.reduce((s, q, i) => s + Math.sign(uzak(co[i], q.a) - uzak(c[i], q.a)), 0), f = top(p) - top(r) || yakin, w = f > 0 ? ben : f < 0 ? o : "esit";
            const odul = this.q("SELECT count(*) n FROM duello WHERE g=1 AND bitti>=? AND ((a=? AND b=?) OR (a=? AND b=?))", Date.parse(trDay(t)) - 3 * 36e5, d.a, d.b, d.b, d.a)[0].n < DUELLO_GUN && w !== "esit";
            this.sql.exec(`UPDATE duello SET w=?, bitti=?, g=?, g${ben}=1 WHERE id=?`, w, t, odul ? 1 : 0, d.id); if (odul) { const kz = this.byPid(d[w]); if (kz) this.pay(kz.k, DUELLO_GOLD); }
            const [x, y] = [d.a, d.b]; this.sql.exec("INSERT INTO duelkarne(a,b,aw,bw,es) VALUES(?,?,?,?,?) ON CONFLICT(a,b) DO UPDATE SET aw=aw+excluded.aw, bw=bw+excluded.bw, es=es+excluded.es", ...(x < y ? [x, y, w === "a" ? 1 : 0, w === "b" ? 1 : 0] : [y, x, w === "b" ? 1 : 0, w === "a" ? 1 : 0]), w === "esit" ? 1 : 0);
            if (rk) bild = [rk.k, { t: w === "esit" ? "Düello berabere bitti" : w === o ? "Düelloyu kazandın" : "Düello bitti", m: `${me.name || "Rakibin"}: ${top(p)} puan, sen: ${top(r)} puan.${odul && w === o ? ` +${DUELLO_GOLD} altın.` : ""}`, u: "/s/duello", tag: "duello" + d.id }];
          } else if (c.length === n && rk) bild = [rk.k, { t: "Sıra sende", m: `${me.name || "Rakibin"} düelloyu bitirdi. Süre dolmadan cevapla.`, u: "/s/duello", tag: "duello" + d.id }];
          d = oku();
        }
      }
      if (d?.w) { this.sql.exec(`UPDATE duello SET g${d.a === my ? "a" : "b"}=1 WHERE id=?`, d.id); }
      const l = this.q("SELECT * FROM duello WHERE a=? OR b=? ORDER BY w IS NOT NULL, coalesce(bitti, at) DESC LIMIT 40", my, my).filter((x) => !(x.w === "red" && x.b === my)).map((x) => this.duelloKart(x, my));
      return { d: d ? this.duelloKart(d, my, true) : null, list: l, gold: this.row(k).gold };
    });
    if (bild) this.ctx.waitUntil(this.push(bild[0], "davet", bild[1], { ttl: 6 * 3600, urgency: "high" }));
    return out;
  }
  meEk(k, a) {
    if (k.includes("|")) return super.meEk(k, a); this.duelloSure(a.pid);
    const l = this.q("SELECT * FROM duello WHERE (a=? OR b=?) AND (w IS NULL OR (w IN ('a','b','esit') AND ((a=? AND ga=0) OR (b=? AND gb=0)))) ORDER BY at", a.pid, a.pid, a.pid, a.pid).map((d) => this.duelloKart(d, a.pid));
    return { ...super.meEk(k, a), duello: { sira: l.filter((d) => !d.bitti && d.i < d.n).map((d) => ({ id: d.id, ad: d.o.name, i: d.i })), yeni: l.filter((d) => d.bitti).map((d) => ({ id: d.id, ad: d.o.name, sonuc: d.sonuc })), bekle: l.filter((d) => !d.bitti && d.i === d.n).length } };
  }
  friends(k, b) {
    const r = super.friends(k, b);
    if (b.act === "karne" && r?.karne) { const my = this.row(k).pid, o = String(b.pid), [x, y] = my < o ? [my, o] : [o, my], s = this.q("SELECT * FROM duelkarne WHERE a=? AND b=?", x, y)[0]; r.karne.duello = s ? { ben: my === x ? s.aw : s.bw, o: my === x ? s.bw : s.aw, es: s.es } : null; }
    return r;
  }
  mergeEk(from, to, a, b) {
    super.mergeEk(from, to, a, b);
    // İki hesap birbirine düello açmışsa o kayıt anlamını yitirir.
    this.sql.exec("DELETE FROM duello WHERE (a=? AND b=?) OR (a=? AND b=?)", a.pid, b.pid, b.pid, a.pid); this.sql.exec("UPDATE duello SET a=? WHERE a=?", b.pid, a.pid); this.sql.exec("UPDATE duello SET b=? WHERE b=?", b.pid, a.pid);
    for (const s of this.q("SELECT * FROM duelkarne WHERE a=? OR b=?", a.pid, a.pid)) {
      const f = s.a === a.pid, o = f ? s.b : s.a; this.sql.exec("DELETE FROM duelkarne WHERE a=? AND b=?", s.a, s.b); if (o === b.pid) continue; const m = f ? s.aw : s.bw, r = f ? s.bw : s.aw;
      this.sql.exec("INSERT INTO duelkarne(a,b,aw,bw,es) VALUES(?,?,?,?,?) ON CONFLICT(a,b) DO UPDATE SET aw=aw+excluded.aw, bw=bw+excluded.bw, es=es+excluded.es", ...(b.pid < o ? [b.pid, o, m, r] : [o, b.pid, r, m]), s.es);
    }
  }
};
