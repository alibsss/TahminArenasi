import { cleanQuestions, normText } from "./engine.js";
import { PAKET_MIN, PAKET_MAX, PAKET_SAYI, RENKLER } from "../public/ilerleme.js";

const ABC = "abcdefghjkmnprstuvyz23456789", kod = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => ABC[x % ABC.length]).join("");
/** Oyuncuların kendi soru paketleri. Cevapları yalnızca paketin sahibi görür; linkle alan kendi kopyasını edinir. */
export const Paket = (B) => class extends B {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql.exec("CREATE TABLE IF NOT EXISTS paket(id TEXT PRIMARY KEY, k TEXT, kok TEXT, ad TEXT, renk TEXT, qs TEXT, link TEXT UNIQUE, at INTEGER); CREATE INDEX IF NOT EXISTS paket_k ON paket(k)");
  }
  paketler(k) { return this.q("SELECT * FROM paket WHERE k=? ORDER BY at DESC", k).map((p) => ({ id: p.id, ad: p.ad, renk: p.renk, link: p.link, alinan: p.kok !== p.id, qs: JSON.parse(p.qs) })); }
  paket(k, b = {}) {
    return this.ctx.storage.transactionSync(() => {
      this.ensure(k); const t = Date.now(), n = this.q("SELECT count(*) n FROM paket WHERE k=?", k)[0].n;
      if (b.act === "bak" || b.act === "al") {
        const p = this.q("SELECT paket.*, acc.name FROM paket LEFT JOIN acc ON acc.k=paket.k WHERE link=?", String(b.link ?? "").toLowerCase())[0]; if (!p) return { error: "Bu paket silinmiş ya da link yanlış." };
        const var_ = this.q("SELECT 1 FROM paket WHERE k=? AND kok=?", k, p.kok).length > 0;
        if (b.act === "bak") return { paket: { ad: p.ad, renk: p.renk, n: JSON.parse(p.qs).length, kim: p.name || "Bir oyuncu", var: var_ } };
        if (var_) return { error: "Bu paket zaten sende var." }; if (n >= PAKET_SAYI) return { error: `En fazla ${PAKET_SAYI} paketin olabilir.` };
        this.sql.exec("INSERT INTO paket VALUES(?,?,?,?,?,?,?,?)", crypto.randomUUID(), k, p.kok, p.ad, p.renk, p.qs, kod(8), t);
      } else if (b.act === "sil") this.sql.exec("DELETE FROM paket WHERE id=? AND k=?", String(b.id), k);
      else if (b.act === "kaydet") {
        const ad = normText(b.ad, 30), qs = cleanQuestions(b.qs, PAKET_MAX).map(({ q, a }) => ({ q, a })), renk = RENKLER.includes(b.renk) ? b.renk : RENKLER[0];
        if (ad.length < 2) return { error: "Pakete bir ad ver." }; if (qs.length < PAKET_MIN) return { error: `Pakette en az ${PAKET_MIN} farklı soru olmalı.` };
        if (b.id) { if (!this.q("SELECT 1 FROM paket WHERE id=? AND k=?", String(b.id), k).length) return { error: "Paket bulunamadı." }; this.sql.exec("UPDATE paket SET ad=?, renk=?, qs=?, at=? WHERE id=?", ad, renk, JSON.stringify(qs), t, String(b.id)); }
        else { if (n >= PAKET_SAYI) return { error: `En fazla ${PAKET_SAYI} paketin olabilir.` }; const id = crypto.randomUUID(); this.sql.exec("INSERT INTO paket VALUES(?,?,?,?,?,?,?,?)", id, k, id, ad, renk, JSON.stringify(qs), kod(8), t); }
      }
      return { list: this.paketler(k) };
    });
  }
  /** Oda için: yalnızca kendi paketi. */
  paketAl(k, id) { const p = this.q("SELECT * FROM paket WHERE id=? AND k=?", id, k)[0]; return p ? { id: p.id, kok: p.kok, ad: p.ad, renk: p.renk, qs: cleanQuestions(JSON.parse(p.qs), PAKET_MAX, p.ad, "p") } : null; }
  /** Paketin cevaplarını bilen hesaplar yarışamaz. */
  paketBilen(kok, ks) { return ks.filter((k) => this.q("SELECT 1 FROM paket WHERE kok=? AND k=?", kok, k.split("|")[0]).length); }
  mergeEk(from, to, a, b) { super.mergeEk(from, to, a, b); this.sql.exec("UPDATE paket SET k=? WHERE k=?", to, from); }
};
