import { cleanQuestions, normText } from "./engine.js";
import { uygunsuz } from "./uygunsuz.js";
import { ONERI_BEKLE, ONERI_GOLD, SEZON_ILK, YOL_ADIM, YOL_GUNLUK, sezonAdi, sezonSon, trAy, yol } from "../public/ilerleme.js";

const now = () => Date.now(), GUN = 864e5;
/** Aylık sezon yolu ile oyuncuların önerdiği sorular. */
export const Sezon = (B) => class extends B {
  constructor(ctx, env) {
    super(ctx, env);
    // al: ödülü alınan son basamak. oneri.st: bekle, onay, red
    this.sql.exec(`CREATE TABLE IF NOT EXISTS sezon(k TEXT, ay TEXT, p INTEGER DEFAULT 0, al INTEGER DEFAULT 0, PRIMARY KEY(k,ay));
      CREATE TABLE IF NOT EXISTS oneri(id TEXT PRIMARY KEY, k TEXT, q TEXT, c TEXT, a REAL, yil INTEGER, kaynak TEXT, at INTEGER, st TEXT, odendi INTEGER DEFAULT 0);
      CREATE INDEX IF NOT EXISTS oneri_k ON oneri(k);`);
  }

  /* ---------- sezon yolu ---------- */
  sezonEkle(k, n) { const ay = trAy(now()); if (n > 0 && ay >= SEZON_ILK && !k.includes("|")) this.sql.exec("INSERT INTO sezon(k,ay,p) VALUES(?,?,?) ON CONFLICT(k,ay) DO UPDATE SET p=p+excluded.p", k, ay, n); }
  addXp(k, n) { this.sezonEkle(k, n); return super.addXp(k, n); }
  gunlukBitti(k) { super.gunlukBitti?.(k); this.sezonEkle(k, YOL_GUNLUK); }
  /** Açılmış ama alınmamış basamakları verir. */
  sezonVer(r) {
    const l = yol(r.ay), son = Math.min(l.length, Math.floor(r.p / YOL_ADIM)), out = [];
    for (let i = r.al; i < son; i++) {
      const o = l[i]; let ek = null; if (o.t === "altin") this.pay(r.k, o.v);
      else if (o.t === "cerceve") { const own = JSON.parse(this.row(r.k).owned); if (!own.includes(o.v)) this.sql.exec("UPDATE acc SET owned=? WHERE k=?", JSON.stringify([...own, o.v]), r.k); }
      else ek = this.addReward(`sezon:${r.ay}:${r.k}:${i}`, r.k, o.t === "joker" ? o.v : "esya");
      out.push({ n: i + 1, ...o, ...(ek && typeof ek === "object" ? ek : {}) });
    }
    if (out.length) this.sql.exec("UPDATE sezon SET al=? WHERE k=? AND ay=?", son, r.k, r.ay); return out;
  }
  /** Biten sezonda alınmamış ödüller kaybolmaz, ilk girişte hesaba geçer. */
  sezonEski(k) { for (const r of this.q("SELECT * FROM sezon WHERE k=? AND ay<?", k, trAy(now()))) { this.sezonVer(r); this.sql.exec("DELETE FROM sezon WHERE k=? AND ay=?", k, r.ay); } }
  sezonAl(k) {
    return this.ctx.storage.transactionSync(() => {
      this.ensure(k); this.sezonEski(k); const r = this.q("SELECT * FROM sezon WHERE k=? AND ay=?", k, trAy(now()))[0], l = r ? this.sezonVer(r) : []; if (!l.length) return { error: "Alınacak ödül yok." };
      return { ...this.me(k), got: this.achieve(k), sezonAlinan: l };
    });
  }
  me(k, name) { this.ensure(k, name); if (!k.includes("|")) this.sezonEski(k); return super.me(k, name); }
  meEk(k, a) {
    if (k.includes("|")) return super.meEk(k, a);
    const ay = trAy(now()), acik = ay >= SEZON_ILK, x = acik ? ay : SEZON_ILK, r = this.q("SELECT * FROM sezon WHERE k=? AND ay=?", k, x)[0];
    return { ...super.meEk(k, a), sezon: { ay: x, ad: sezonAdi(x), acik, p: r?.p ?? 0, al: r?.al ?? 0, kalan: acik ? sezonSon(x) - now() : Date.parse(`${x}-01T00:00:00+03:00`) - now() } };
  }

  /* ---------- oyuncu soruları ---------- */
  oneri(k, b = {}, cats = []) {
    return this.ctx.storage.transactionSync(() => {
      this.ensure(k); const t = now();
      if (b.act === "yaz") {
        const [s] = cleanQuestions([{ q: b.q, a: b.a }], 1, "x", "u"), kaynak = normText(b.kaynak, 120);
        if (!s) return { error: "Soruyu yaz, cevabı da yalnızca sayı olarak gir." }; if (s.q.length < 12) return { error: "Soruyu biraz daha açık yaz." }; if (!cats.includes(b.c)) return { error: "Bir kategori seç." };
        if (uygunsuz(s.q) || uygunsuz(kaynak)) return { error: "Bu soru gönderilemiyor. Başka sözcüklerle yaz." };
        if (this.q("SELECT count(*) n FROM oneri WHERE k=? AND st='bekle'", k)[0].n >= ONERI_BEKLE) return { error: `En çok ${ONERI_BEKLE} sorun aynı anda bekleyebilir.` };
        if (this.q("SELECT 1 FROM oneri WHERE id=?", s.i).length) return { error: "Bu soru daha önce gönderilmiş." };
        this.sql.exec("INSERT INTO oneri VALUES(?,?,?,?,?,?,?,?,'bekle',0)", s.i, k, s.q, b.c, s.a, b.yil ? 1 : 0, kaynak, t);
        const o = this.q("SELECT k FROM sahipk WHERE id=1")[0]?.k; if (o && this.seyrek("oneri", 36e5)) this.ctx.waitUntil(this.push(o, "istek", { t: "Yeni soru önerisi", m: s.q.slice(0, 90), u: "/s/sahip", tag: "oneri" }, { ttl: 86400, topic: "oneri" }));
      }
      if (b.act === "sil") this.sql.exec("DELETE FROM oneri WHERE id=? AND k=? AND st<>'onay'", String(b.id), k);
      return { cats, gold: ONERI_GOLD, en: ONERI_BEKLE, list: this.q("SELECT id,q,c,a,yil,st FROM oneri WHERE k=? ORDER BY at DESC LIMIT 40", k) };
    });
  }
  /** Odadaki maça karışacak onaylı sorular. Sorunun sahibi odadaysa o soru çıkmaz: cevabı biliyor. */
  oyuncuSorulari(ks) {
    const var_ = new Set(ks.map((k) => k.split("|")[0]));
    return this.q("SELECT oneri.*, acc.name FROM oneri JOIN acc ON acc.k=oneri.k WHERE st='onay' ORDER BY random() LIMIT 80").filter((r) => !var_.has(r.k)).slice(0, 60).map((r) => ({ i: r.id, c: r.c, q: r.q, a: r.a, s: r.yil ? "yil" : "ozel", yz: r.name || "Bir oyuncu" }));
  }
  hata(k, q, tur) {
    if (!this.q("SELECT 1 FROM oneri WHERE id=? AND st='onay'", q).length) return super.hata(k, q, tur);
    const pid = this.ensure(k).pid; if (!["yanlis", "anlasilmaz", "eski"].includes(tur)) return { error: "Bir neden seç." }; if (this.q("SELECT 1 FROM hata WHERE q=? AND pid=?", q, pid).length) return { error: "Bu soruyu daha önce bildirdin. Teşekkürler." };
    this.sql.exec("INSERT INTO hata VALUES(?,?,?,?)", q, pid, tur, now());
    if (this.q("SELECT count(*) n FROM hata WHERE q=?", q)[0].n >= 2) { this.sql.exec("UPDATE oneri SET st='bekle' WHERE id=?", q); this.sql.exec("DELETE FROM hata WHERE q=?", q); } return { ok: true };
  }
  sahipOneri(b = {}, cats = []) {
    const r = b.oid ? this.q("SELECT * FROM oneri WHERE id=?", String(b.oid))[0] : null;
    if (r && b.act === "oneriOnay") {
      const q = normText(b.q ?? r.q, 160), a = b.a ?? r.a, c = b.c ?? r.c; if (q.length < 12 || typeof a !== "number" || !Number.isFinite(a) || !cats.includes(c)) return { error: "Soruyu, cevabı ve kategoriyi kontrol et." };
      this.sql.exec("UPDATE oneri SET q=?, a=?, c=?, yil=?, st='onay', odendi=1 WHERE id=?", q, a, c, (b.yil ?? !!r.yil) ? 1 : 0, r.id);
      if (!r.odendi && this.row(r.k)) { this.pay(r.k, ONERI_GOLD); this.ctx.waitUntil(this.push(r.k, "istek", { t: "Sorun onaylandı", m: `Artık herkes oynuyor. +${ONERI_GOLD} altın.`, u: "/s/oneri", tag: "oneri" }, { ttl: 86400 })); }
    }
    if (r && b.act === "oneriRed") this.sql.exec("UPDATE oneri SET st='red' WHERE id=?", r.id);
    return { cats, onayli: this.q("SELECT count(*) n FROM oneri WHERE st='onay'")[0].n, list: this.q("SELECT oneri.*, acc.name FROM oneri LEFT JOIN acc ON acc.k=oneri.k WHERE st='bekle' ORDER BY at LIMIT 50").map((x) => ({ id: x.id, q: x.q, a: x.a, c: x.c, yil: x.yil, kaynak: x.kaynak, ad: x.name, at: x.at })) };
  }
  mergeEk(from, to, a, b) {
    super.mergeEk(from, to, a, b);
    // Yalnızca henüz ödüle dönüşmemiş puan geçer; aynı basamak iki hesapta ayrı ayrı alınamaz.
    for (const r of this.q("SELECT * FROM sezon WHERE k=?", from)) { const kalan = Math.max(0, r.p - r.al * YOL_ADIM); this.sql.exec("INSERT INTO sezon(k,ay,p) VALUES(?,?,?) ON CONFLICT(k,ay) DO UPDATE SET p=p+excluded.p", to, r.ay, kalan); }
    this.sql.exec("DELETE FROM sezon WHERE k=?", from); this.sql.exec("UPDATE oneri SET k=? WHERE k=?", to, from);
  }
};
