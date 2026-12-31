// Yedek: hesap veritabanının tamamı satır satır okunur. Geçici tablolar ve bildirim imza anahtarı alınmaz.
const YOK = new Set(["deneme", "gonderi", "davet", "move", "rooms", "done", "anahtar", "gecebil", "tasindi", "kizoda", "partioda", "kahveoda"]), SAYFA = 200;
export const Yedek = (B) => class extends B {
  yedekTablo() { return this.q("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").map((r) => r.name).filter((n) => /^[a-z]+$/.test(n) && !YOK.has(n)); }
  yedekAl(ad, ofs) { if (!this.yedekTablo().includes(ad)) return []; return this.q(`SELECT * FROM ${ad} ORDER BY rowid LIMIT ${SAYFA} OFFSET ?`, ofs); }
  /** Yedekteki satırları geri yazar. Dışarıya açık değildir; yalnızca kurtarma gerekince ve denemelerde kullanılır. */
  yedekYukle(satirlar) {
    return this.ctx.storage.transactionSync(() => {
      const var_ = this.yedekTablo(); for (const t of var_) this.sql.exec(`DELETE FROM ${t} WHERE 1=1`);
      let n = 0; for (const { t, r } of satirlar) if (var_.includes(t)) for (const x of r) { const f = Object.keys(x).filter((c) => /^\w+$/.test(c)); this.sql.exec(`INSERT INTO ${t}(${f.join(",")}) VALUES(${f.map(() => "?").join(",")})`, ...f.map((c) => x[c])); n++; }
      return n;
    });
  }
};
export const yedekSayfa = SAYFA;
/** Yedeği satır satır akıtır: her satır { t: tablo, r: satırlar }. Son satır yedeğin eksiksiz bittiğini gösterir. */
export function yedekAkis(arena) {
  const enc = new TextEncoder(); let l = null, i = 0, ofs = 0, n = 0;
  return new ReadableStream({
    async pull(c) {
      l ??= await arena.yedekTablo(); if (i >= l.length) { c.enqueue(enc.encode(JSON.stringify({ son: true, n, at: new Date().toISOString() }) + "\n")); return c.close(); }
      const r = await arena.yedekAl(l[i], ofs); n += r.length; c.enqueue(enc.encode(JSON.stringify({ t: l[i], r }) + "\n")); if (r.length < SAYFA) { i++; ofs = 0; } else ofs += SAYFA;
    },
  });
}
