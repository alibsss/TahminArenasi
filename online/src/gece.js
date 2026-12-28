import BANK from "./questions.json" with { type: "json" };
import { pickQuestions, normText } from "./engine.js";
import { GECE_CEVAP, GECE_EN_AZ, GECE_GOLD, GECE_KATIL, GECE_N, GECE_PAY, GECE_SORU, GECE_TUR, YILBASI_GECE, geceAn, geceSon, yakinlik } from "../public/ilerleme.js";

const BY_ID = new Map(BANK.map((q) => [q.i, q])), rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32, now = () => Date.now(), HABER = 30 * 60_000;
/** Büyük gece turnuvası: belirlenen saatte herkes aynı soruları aynı anda cevaplar. Akış yalnızca sunucunun saatine bağlıdır. */
export const Gece = (B) => class extends B {
  constructor(ctx, env) {
    super(ctx, env);
    // st: 0 açık, 1 bitti ve ödüller verildi, 2 iptal. bil: başlangıç haberi gönderildi mi
    this.sql.exec(`CREATE TABLE IF NOT EXISTS gece(id TEXT PRIMARY KEY, ad TEXT, bas INTEGER, n INTEGER, qs TEXT, st INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS gecek(id TEXT, k TEXT, c TEXT DEFAULT '{}', p INTEGER DEFAULT 0, ms INTEGER DEFAULT 0, s INTEGER DEFAULT 0, gold INTEGER DEFAULT 0, gor INTEGER DEFAULT 0, PRIMARY KEY(id,k));
      CREATE TABLE IF NOT EXISTS gecebil(id TEXT, k TEXT, PRIMARY KEY(id,k));`);
    const y = YILBASI_GECE; if (now() < y.bas) this.sql.exec("INSERT OR IGNORE INTO gece(id,ad,bas,n) VALUES(?,?,?,?)", y.id, y.ad, y.bas, y.n);
    ctx.waitUntil(this.planla());
  }
  geceSira(id) { return this.q("SELECT gecek.k, gecek.p, gecek.ms, gecek.c, acc.pid FROM gecek JOIN acc ON acc.k=gecek.k WHERE id=? AND gecek.c<>'{}' ORDER BY gecek.p DESC, gecek.ms, acc.pid", id); }
  /** Biten turnuvanın ödüllerini bir kez dağıtır. */
  geceKapat() {
    const t = now(); if (this.geceBak > t) return;
    for (const g of this.q("SELECT * FROM gece WHERE st=0")) if (t >= geceSon(g)) this.ctx.storage.transactionSync(() => {
      const l = this.geceSira(g.id), odul = l.length >= GECE_EN_AZ;
      l.forEach((r, i) => {
        const gold = (odul && r.p ? GECE_GOLD[i] ?? 0 : 0) + (Object.keys(JSON.parse(r.c)).length * 2 >= g.n ? GECE_KATIL : 0);
        this.sql.exec("UPDATE gecek SET s=?, gold=? WHERE id=? AND k=?", i + 1, gold, g.id, r.k); if (gold) this.pay(r.k, gold);
        if (odul && r.p && i < 3) this.grant(r.k, [i ? "geceyildiz" : g.id === YILBASI_GECE.id ? "y2027" : "gecesamp"]);
        if (odul && r.p && !i) { const own = JSON.parse(this.row(r.k).owned); if (!own.includes("fr71")) this.sql.exec("UPDATE acc SET owned=? WHERE k=?", JSON.stringify([...own, "fr71"]), r.k); }
      });
      this.sql.exec("UPDATE gece SET st=1 WHERE id=?", g.id); this.sql.exec("DELETE FROM gecebil WHERE id=?", g.id);
    });
    // Sonraki bitişe kadar tabloya yeniden bakılmaz.
    this.geceBak = Math.min(...this.q("SELECT * FROM gece WHERE st=0").map(geceSon), t + 36e5);
  }
  tazele() { super.tazele(); this.geceKapat(); }
  /** Süren ya da sıradaki turnuva; yoksa son üç günde biten. */
  geceSimdi() { this.geceKapat(); return this.q("SELECT * FROM gece WHERE st=0 ORDER BY bas LIMIT 1")[0] ?? this.q("SELECT * FROM gece WHERE st=1 AND bas>? ORDER BY bas DESC LIMIT 1", now() - 3 * 864e5)[0] ?? null; }
  /** Sorular ilk soru açılırken seçilir; önceden hiçbir yerde durmaz. */
  geceSoru(g) {
    if (g.qs) return JSON.parse(g.qs);
    const no = new Set([...this.kapali(), ...this.q("SELECT qs FROM gece WHERE qs IS NOT NULL").flatMap((x) => JSON.parse(x.qs)), ...this.q("SELECT qs FROM gs ORDER BY day DESC LIMIT 3").flatMap((x) => JSON.parse(x.qs))]), l = BANK.filter((q) => !no.has(q.i) && !q.ses);
    const ni = Math.floor(g.n / 4), qs = pickQuestions(l.filter((q) => !q.img), g.n - ni, rnd), im = pickQuestions(l.filter((q) => q.img), ni, rnd); im.forEach((q, i) => qs.splice(i * 4 + 2, 0, q));
    g.qs = JSON.stringify(qs.map((q) => q.i)); this.sql.exec("UPDATE gece SET qs=? WHERE id=?", g.qs, g.id); return JSON.parse(g.qs);
  }
  gece(k, b = {}) {
    return this.ctx.storage.transactionSync(() => {
      const t = now(), a = this.ensure(k); if (k.includes("|")) return { error: "Turnuvaya kendi hesabınla katıl." };
      let g = this.geceSimdi(); if (!g) return { yok: true, now: t };
      const oku = () => this.q("SELECT * FROM gecek WHERE id=? AND k=?", g.id, k)[0], an = geceAn(g, t); let r = oku();
      if (b.act === "katil" && g.st === 0 && !r) { this.sql.exec("INSERT INTO gecek(id,k) VALUES(?,?)", g.id, k); r = oku(); }
      if (b.act === "gordu" && g.st === 1) this.sql.exec("UPDATE gecek SET gor=1 WHERE id=? AND k=?", g.id, k);
      if (b.act === "cevap") {
        if (typeof b.v !== "number" || !Number.isFinite(b.v) || Math.abs(b.v) > 1e15) return { error: "Geçerli bir sayı yaz." };
        if (b.id !== g.id || b.i !== an.i || !["soru", "topla"].includes(an.faz)) return { error: "Bu sorunun süresi doldu." };
        if (!r) { this.sql.exec("INSERT INTO gecek(id,k) VALUES(?,?)", g.id, k); r = oku(); }
        const c = JSON.parse(r.c), q = BY_ID.get(this.geceSoru(g)[an.i]);
        if (!(an.i in c)) { const p = yakinlik(b.v, q.a, q.s); c[an.i] = [b.v, p]; this.sql.exec("UPDATE gecek SET c=?, p=p+?, ms=ms+? WHERE id=? AND k=?", JSON.stringify(c), p, Math.min(GECE_SORU, t - g.bas - an.i * GECE_TUR), g.id, k); r = oku(); }
      }
      const out = { id: g.id, ad: g.ad, bas: g.bas, n: g.n, now: t, ...an, sure: GECE_SORU, ara: GECE_CEVAP, pay: GECE_PAY, kayitli: !!r, kisi: this.q("SELECT count(*) n FROM gecek WHERE id=?", g.id)[0].n, odul: GECE_GOLD, katil: GECE_KATIL, enaz: GECE_EN_AZ };
      if (an.faz === "bekle") return out;
      const c = r ? JSON.parse(r.c) : {};
      if (an.faz !== "bitti") { const q = BY_ID.get(this.geceSoru(g)[an.i]); out.soru = { id: q.i, q: q.q, c: q.c, s: q.s, img: q.img ? `/kozmetik/resim/${q.i}.webp` : undefined, ad: q.ad }; out.cevabim = c[an.i]?.[0] ?? null; }
      // Soru açıkken puan ve sıralama verilmez: kimse başkasının cevabından ipucu alamaz.
      if (an.faz === "soru" || an.faz === "topla") return out;
      if (an.faz === "cevap") { out.a = BY_ID.get(this.geceSoru(g)[an.i]).a; out.p = c[an.i]?.[1] ?? 0; }
      const key = g.id + an.i; if (this.geceL?.key !== key) this.geceL = { key, l: this.geceSira(g.id) };
      const l = this.geceL.l, x = l.findIndex((y) => y.k === k); out.sira = l.slice(0, 10).map((y, i) => ({ ...this.who(this.row(y.k)), p: y.p, s: i + 1, ben: y.k === k })); out.oynayan = l.length;
      out.ben = x < 0 ? null : { s: x + 1, p: l[x].p }; if (g.st === 1 && r) out.kazanc = r.gold;
      if (an.faz === "bitti") out.sonuc = this.geceSoru(g).map((id, i) => { const q = BY_ID.get(id); return { q: q.q, ad: q.ad, s: q.s, a: q.a, v: c[i]?.[0] ?? null, p: c[i]?.[1] ?? 0 }; });
      return out;
    });
  }
  meEk(k, a) {
    if (k.includes("|")) return super.meEk(k, a);
    const g = this.geceSimdi(), r = g && this.q("SELECT s, gold, gor FROM gecek WHERE id=? AND k=?", g.id, k)[0];
    return { ...super.meEk(k, a), gece: g ? { id: g.id, ad: g.ad, bas: g.bas, n: g.n, now: now(), kayitli: !!r, kisi: this.q("SELECT count(*) n FROM gecek WHERE id=?", g.id)[0].n, bitti: g.st === 1, yeni: g.st === 1 && r?.s > 0 && !r.gor ? { s: r.s, gold: r.gold } : null } : null };
  }
  mergeEk(from, to, a, b) { super.mergeEk(from, to, a, b); this.sql.exec("UPDATE OR IGNORE gecek SET k=? WHERE k=?", to, from); this.sql.exec("DELETE FROM gecek WHERE k=?", from); }

  /* ---------- zamanlayıcı ---------- */
  /** Bekleyen işlerin en yakınına kurulur: akşam görev hatırlatması, turnuva haberi, turnuvanın bitişi. */
  async planla() {
    const t = now(), l = this.q("SELECT * FROM gece WHERE st=0").flatMap((g) => [g.bas - HABER, geceSon(g) + 1000]).filter((x) => x > t);
    if (this.q("SELECT 1 FROM bild WHERE gorev=1 LIMIT 1").length) { const h = Math.floor((t + 3 * 36e5) / 864e5) * 864e5 + 16 * 36e5; l.push(h > t ? h : h + 864e5); }
    if (!l.length) return; const at = Math.min(...l), cur = await this.ctx.storage.getAlarm(); if (!cur || cur > at) await this.ctx.storage.setAlarm(at);
  }
  async alarm() {
    this.geceKapat(); let kalan = false; const t = now();
    for (const g of this.q("SELECT * FROM gece WHERE st=0 AND bas>? AND bas<=?", t, t + HABER)) {
      const l = this.q("SELECT DISTINCT k FROM abone WHERE k NOT IN (SELECT k FROM gecebil WHERE id=?) LIMIT 10", g.id);
      for (const { k } of l) { this.sql.exec("INSERT OR IGNORE INTO gecebil VALUES(?,?)", g.id, k); await this.push(k, "davet", { t: g.ad, m: `${Math.max(1, Math.round((g.bas - now()) / 60_000))} dakika sonra başlıyor. Dokun, yerini al.`, u: "/s/gece", tag: "gece" }, { ttl: 1800, topic: "gece" }); }
      if (l.length === 10) kalan = true;
    }
    await super.alarm(); if (kalan) await this.ctx.storage.setAlarm(now() + 60_000); else await this.planla();
  }

  /* ---------- sahibin sayfası ---------- */
  sahipGece(b = {}) {
    const g = this.q("SELECT * FROM gece WHERE st=0 ORDER BY bas LIMIT 1")[0], t = now();
    if (b.act === "geceKur") {
      const ad = normText(b.ad, 40), bas = Number(b.bas), n = Number(b.n);
      if (ad.length < 3) return { error: "Turnuvaya bir ad yaz." }; if (!Number.isFinite(bas) || bas < t + 2 * 60_000 || bas > t + 370 * 864e5) return { error: "Başlangıç en az 2 dakika sonra olmalı." }; if (![8, 12, 16, 20].includes(n)) return { error: "Soru sayısını seç." };
      if (g && g.bas <= t) return { error: "Süren turnuva bitmeden değiştirilemez." };
      if (g) { this.sql.exec("UPDATE gece SET ad=?, bas=?, n=? WHERE id=?", ad, bas, n, g.id); this.sql.exec("DELETE FROM gecebil WHERE id=?", g.id); } else this.sql.exec("INSERT INTO gece(id,ad,bas,n) VALUES(?,?,?,?)", "g" + t.toString(36), ad, bas, n);
      this.geceBak = 0; this.ctx.waitUntil(this.planla());
    }
    if (b.act === "geceIptal" && g) { if (g.bas <= t) return { error: "Süren turnuva iptal edilemez." }; this.sql.exec("UPDATE gece SET st=2 WHERE id=?", g.id); this.geceBak = 0; }
    const y = this.q("SELECT * FROM gece WHERE st=0 ORDER BY bas LIMIT 1")[0];
    return { n: GECE_N, simdi: y ? { ad: y.ad, bas: y.bas, n: y.n, kisi: this.q("SELECT count(*) n FROM gecek WHERE id=?", y.id)[0].n } : null };
  }
};
