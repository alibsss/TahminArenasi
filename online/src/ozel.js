import { ITEMS } from "../public/catalog.js";
import { OZEL_GOREV, OZEL_HEP, ozelAcik } from "../public/ozel.js";
import { CARK, carkOdul } from "../public/ilerleme.js";

/** Özel gün görevleri ve şampiyon çarkının hesaba yazılan ödülleri. */
export const Ozel = (B) => class extends B {
  constructor(ctx, env) { super(ctx, env); this.sql.exec("CREATE TABLE IF NOT EXISTS ozelg(k TEXT, ev TEXT, mac INTEGER DEFAULT 0, tam INTEGER DEFAULT 0, gun INTEGER DEFAULT 0, al TEXT DEFAULT '[]', PRIMARY KEY(k,ev))"); }
  ozelEkle(k, f, n) { if (n > 0 && !k.includes("|")) for (const e of ozelAcik()) this.sql.exec(`INSERT INTO ozelg(k,ev,${f}) VALUES(?,?,?) ON CONFLICT(k,ev) DO UPDATE SET ${f}=${f}+excluded.${f}`, k, e.ev, n); }
  settled(rows, got, ana) { super.settled(rows, got, ana); for (const x of ana) if (x.real) { this.ozelEkle(x.k, "mac", 1); this.ozelEkle(x.k, "tam", x.exact); } }
  gunlukBitti(k) { super.gunlukBitti?.(k); this.ozelEkle(k, "gun", 1); }
  ozelDurum(k) {
    return ozelAcik().map((e) => { const r = this.q("SELECT * FROM ozelg WHERE k=? AND ev=?", k, e.ev)[0], al = JSON.parse(r?.al ?? "[]"), g = OZEL_GOREV.map((x) => ({ id: x.id, v: Math.min(x.goal, r?.[x.id] ?? 0), ok: (r?.[x.id] ?? 0) >= x.goal, al: al.includes(x.id) })); return { ev: e.ev, g, hep: { ok: g.every((x) => x.ok), al: al.includes("hep") } }; });
  }
  ozelOdul(k, ev, id) {
    return this.ctx.storage.transactionSync(() => {
      this.ensure(k); const d = this.ozelDurum(k).find((x) => x.ev === ev), g = id === "hep" ? d?.hep : d?.g.find((x) => x.id === id); if (!g?.ok) return { error: "Bu görev henüz bitmedi." }; if (g.al) return { error: "Bu ödülü aldın." };
      const n = id === "hep" ? OZEL_HEP : OZEL_GOREV.find((x) => x.id === id).gold; this.sql.exec("UPDATE ozelg SET al=? WHERE k=? AND ev=?", JSON.stringify([...d.g.filter((x) => x.al).map((x) => x.id), ...(d.hep.al ? ["hep"] : []), id]), k, ev); this.pay(k, n); return { ...this.me(k), odul: n };
    });
  }
  meEk(k, a) { return { ...super.meEk(k, a), ...(k.includes("|") ? {} : { ozel: this.ozelDurum(k) }) }; }
  /** Çark ödülü bir kez yazılır. Dönen değer ekranda gösterilecek ayrıntıdır: kazanılan eşya ya da ikinci ödül. */
  addReward(g, k, j) {
    const c = carkOdul(j); if (!c?.t) return super.addReward(g, k, j);
    return this.ctx.storage.transactionSync(() => {
      if (!this.once("cark:" + g)) return null; const rast = (l) => l[crypto.getRandomValues(new Uint32Array(1))[0] % l.length];
      if (c.t === "altin") { this.pay(k, c.v); return null; }
      if (c.t === "xp") { if (!k.includes("|")) this.addXp(k, c.v); return null; }
      if (c.t === "cift") { const l = CARK.filter((x) => !x.t && x.k !== "ceza"), a = rast(l), b = rast(l.filter((x) => x !== a)); super.addReward(g + ":1", k, a.k); super.addReward(g + ":2", k, b.k); return { cift: [a.k, b.k] }; }
      const own = JSON.parse(this.row(k).owned), l = ITEMS.filter((i) => ["av", "fr", "ef", "dn"].includes(i.kind) && i.price > 0 && i.price <= 600 && !i.until && !i.ozel && !own.includes(i.id)); if (!l.length) { this.pay(k, 250); return { altin: 250 }; }
      const it = rast(l); this.sql.exec("UPDATE acc SET owned=? WHERE k=?", JSON.stringify([...own, it.id]), k); this.achieve(k); return { esya: it.id };
    });
  }
  /** İkinci ya da üçüncünün çarkından çıkanın aynısı birinciye de yazılır. Çift ödülde aynı iki joker verilir. */
  carkKopya(g, k, j, ek) { if (!k || j === "ceza") return; if (ek?.cift) ek.cift.forEach((x, i) => super.addReward(`${g}:${i}`, k, x)); else this.addReward(g, k, j); }
  mergeEk(from, to, a, b) {
    super.mergeEk(from, to, a, b);
    // Ödül iki hesapta ayrı ayrı alınamasın: alınanlar birleşir, ilerleme toplanır.
    for (const r of this.q("SELECT * FROM ozelg WHERE k=?", from)) { const o = this.q("SELECT * FROM ozelg WHERE k=? AND ev=?", to, r.ev)[0], al = [...new Set([...JSON.parse(r.al), ...JSON.parse(o?.al ?? "[]")])]; this.sql.exec("INSERT OR REPLACE INTO ozelg VALUES(?,?,?,?,?,?)", to, r.ev, r.mac + (o?.mac ?? 0), r.tam + (o?.tam ?? 0), Math.max(r.gun, o?.gun ?? 0), JSON.stringify(al)); }
    this.sql.exec("DELETE FROM ozelg WHERE k=?", from);
  }
};
