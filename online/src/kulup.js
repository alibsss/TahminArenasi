import { normText } from "./engine.js";
import { uygunsuz } from "./uygunsuz.js";
import { ITEMS } from "../public/catalog.js";
import { AMBLEM, HEDIYE_GUN, HEDIYE_NOT, HEDIYE_SV, KULUP_FIYAT, KULUP_ODUL, KULUP_SV, KULUP_UYE, RENKLER, level, trDay, trWeek, weekLeft } from "../public/ilerleme.js";

const DAY = 864e5, sade = (s) => s.toLocaleLowerCase("tr-TR").replace(/[^\p{L}\p{N}]/gu, "");
/** Kulüpler, hediyeler ve kazanma dansı. */
export const Kulup = (B) => class extends B {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS dans(k TEXT PRIMARY KEY, id TEXT);
      CREATE TABLE IF NOT EXISTS hediye(id TEXT PRIMARY KEY, a TEXT, b TEXT, item TEXT, n INTEGER, at INTEGER, gor INTEGER DEFAULT 0); CREATE INDEX IF NOT EXISTS hediye_b ON hediye(b, gor); CREATE INDEX IF NOT EXISTS hediye_a ON hediye(a, at);
      CREATE TABLE IF NOT EXISTS kulup(id TEXT PRIMARY KEY, ad TEXT, sade TEXT UNIQUE, renk TEXT, amblem TEXT, kurucu TEXT, at INTEGER);
      CREATE TABLE IF NOT EXISTS uye(pid TEXT PRIMARY KEY, kid TEXT, at INTEGER); CREATE INDEX IF NOT EXISTS uye_k ON uye(kid);
      CREATE TABLE IF NOT EXISTS kdavet(kid TEXT, pid TEXT, kim TEXT, at INTEGER, PRIMARY KEY(kid,pid));
      CREATE TABLE IF NOT EXISTS kpuan(w TEXT, kid TEXT, pid TEXT, p INTEGER, PRIMARY KEY(w,kid,pid));
      CREATE TABLE IF NOT EXISTS kson(w TEXT, kid TEXT, ad TEXT, renk TEXT, amblem TEXT, p INTEGER, PRIMARY KEY(w,kid));
      CREATE TABLE IF NOT EXISTS krozet(w TEXT, pid TEXT, kid TEXT, gold INTEGER, gor INTEGER DEFAULT 0, PRIMARY KEY(w,pid));`);
  }
  /* ---------- dans ---------- */
  dansi(k) { return this.q("SELECT id FROM dans WHERE k=?", k)[0]?.id ?? "dn00"; }
  dansSec(k, id) { this.sql.exec("INSERT OR REPLACE INTO dans VALUES(?,?)", k, id); }

  /* ---------- hediye ---------- */
  verilebilir(it) { return !!it && ["av", "fr", "ef", "tp"].includes(it.kind) && it.price > 0 && !it.sv && !(it.until && Date.now() > it.until); }
  dostluk(x, y) { return this.q("SELECT at FROM friend WHERE st='dost' AND ((a=? AND b=?) OR (a=? AND b=?))", x, y, y, x)[0]?.at ?? null; }
  /** Engel varsa kısa nedeni, yoksa null. */
  hediyeEngel(me, o, it) {
    const t = this.dostluk(me.pid, o.pid); if (t === null) return "Arkadaşın değil";
    const g = Math.ceil((t + HEDIYE_GUN * DAY - Date.now()) / DAY); if (g > 0) return `${g} gün sonra gönderebilirsin`;
    if (it && JSON.parse(o.owned).includes(it.id)) return "Bu ürün onda zaten var"; return null;
  }
  hediye(k, b = {}) {
    let bild = null;
    const out = this.ctx.storage.transactionSync(() => {
      const me = this.ensure(k), act = String(b.act ?? ""), it = ITEMS.find((x) => x.id === b.item), sv = level(this.xp(k)).l, bugun = this.q("SELECT count(*) n FROM hediye WHERE a=? AND at>=?", me.pid, Date.parse(trDay(Date.now())) - 3 * 36e5)[0].n;
      const genel = sv < HEDIYE_SV ? `Hediye göndermek ${HEDIYE_SV}. seviyede açılır.` : bugun ? "Bugünkü hediyeni gönderdin. Yarın yeniden gönderebilirsin." : null;
      if (act === "kime") { if (!this.verilebilir(it)) return { error: "Bu ürün hediye edilemez." }; return { engel: genel, list: this.dostlar(me.pid).map((p) => this.byPid(p)).filter(Boolean).map((o) => ({ ...this.who(o), engel: this.hediyeEngel(me, o, it) })) }; }
      if (act === "neler") { const o = this.byPid(String(b.pid)); if (!o) return { error: "Arkadaş bulunamadı." }; const e = this.hediyeEngel(me, o), var_ = JSON.parse(o.owned); return { engel: genel ?? e, o: this.who(o), list: ITEMS.filter((x) => this.verilebilir(x) && !var_.includes(x.id)).map((x) => x.id) }; }
      if (act === "ver") {
        const o = this.byPid(String(b.pid)); if (!o || o.k.includes("|")) return { error: "Arkadaş bulunamadı." }; if (!this.verilebilir(it)) return { error: "Bu ürün hediye edilemez." }; if (genel) return { error: genel }; const e = this.hediyeEngel(me, o, it); if (e) return { error: e + "." };
        if (me.gold < it.price) return { error: `Altının yetmiyor. ${it.price - me.gold} altın daha gerekli.` };
        const n = Number.isInteger(b.n) && HEDIYE_NOT[b.n] ? b.n : 0;
        this.sql.exec("UPDATE acc SET gold=gold-? WHERE k=?", it.price, k); this.sql.exec("UPDATE acc SET owned=? WHERE k=?", JSON.stringify([...JSON.parse(o.owned), it.id]), o.k); this.sql.exec("INSERT INTO hediye(id,a,b,item,n,at) VALUES(?,?,?,?,?,?)", crypto.randomUUID(), me.pid, o.pid, it.id, n, Date.now()); const got = this.achieve(o.k); if (got.includes("set_yilbasi")) this.grant(o.k, ["yilbasi"]);
        bild = [o.k, { t: `${me.name || "Arkadaşın"} sana hediye gönderdi`, m: `${it.name}. ${HEDIYE_NOT[n]}`, u: "/", tag: "hediye" }]; return { ...this.me(k), verildi: true };
      }
      if (act === "gordum") this.sql.exec("UPDATE hediye SET gor=1 WHERE b=?", me.pid);
      return { ok: true };
    });
    if (bild) this.ctx.waitUntil(this.push(bild[0], "istek", bild[1], { ttl: DAY / 1000 }));
    return out;
  }

  /* ---------- kulüp ---------- */
  kulupOf(pid) { return this.q("SELECT kulup.* FROM uye JOIN kulup ON kulup.id=uye.kid WHERE uye.pid=?", pid)[0] ?? null; }
  /** Lig puanı kazanıldığı an oyuncunun o günkü kulübüne de yazılır; sonradan kulüp değiştirmek eski puanı taşımaz. */
  ligEkle(k, n) { super.ligEkle(k, n); if (!(n > 0) || k.includes("|")) return; const pid = this.row(k)?.pid, c = pid && this.kulupOf(pid); if (c) this.sql.exec("INSERT INTO kpuan VALUES(?,?,?,?) ON CONFLICT(w,kid,pid) DO UPDATE SET p=p+excluded.p", trWeek(Date.now()), c.id, pid, n); }
  /** Haftalık yarış: kulübün en iyi 5 üyesinin puanı toplanır. */
  kulupSira(w) { return this.q("SELECT kid, sum(p) p FROM (SELECT kid, p, row_number() OVER (PARTITION BY kid ORDER BY p DESC) r FROM kpuan WHERE w=?) WHERE r<=5 GROUP BY kid ORDER BY p DESC", w); }
  ligKapat() {
    super.ligKapat(); const w = trWeek(Date.now()); if (this.kulupW === w) return;
    this.ctx.storage.transactionSync(() => {
      for (const { w: x } of this.q("SELECT DISTINCT w FROM kpuan WHERE w<? AND w NOT IN (SELECT w FROM kson) ORDER BY w", w)) {
        const l = this.kulupSira(x); for (const r of l.slice(0, 20)) { const c = this.q("SELECT * FROM kulup WHERE id=?", r.kid)[0]; this.sql.exec("INSERT OR IGNORE INTO kson VALUES(?,?,?,?,?,?)", x, r.kid, c?.ad ?? "Kapanan kulüp", c?.renk ?? "mor", c?.amblem ?? "kalkan", r.p); }
        // Yarış sayılması için en az iki kulüp puan almış olmalı. Eşit birinciler ödülü ayrı ayrı alır.
        if (l.length >= 2) for (const r of l.filter((y) => y.p === l[0].p)) for (const u of this.q("SELECT pid FROM kpuan WHERE w=? AND kid=? AND p>0", x, r.kid)) { const a = this.byPid(u.pid); if (!a) continue; this.sql.exec("INSERT OR IGNORE INTO krozet(w,pid,kid,gold) VALUES(?,?,?,?)", x, u.pid, r.kid, KULUP_ODUL); this.pay(a.k, KULUP_ODUL); }
      }
      const old = trWeek(Date.now() - 35 * DAY); for (const t of ["kpuan", "krozet"]) this.sql.exec(`DELETE FROM ${t} WHERE w<?`, old); this.sql.exec("DELETE FROM kson WHERE w<?", old);
    });
    this.kulupW = w;
  }
  lookEk(a) {
    const r = a.k.includes("|") ? null : this.q("SELECT kson.renk, kson.amblem FROM krozet JOIN kson ON kson.w=krozet.w AND kson.kid=krozet.kid WHERE krozet.w=? AND krozet.pid=?", trWeek(Date.now() - 7 * DAY), a.pid)[0];
    return { ...super.lookEk(a), dn: this.dansi(a.k), kb: r ? { r: r.renk, a: r.amblem } : null };
  }
  meEk(k, a) {
    const s = super.meEk(k, a); if (k.includes("|")) return s;
    const c = this.kulupOf(a.pid), r = this.q("SELECT krozet.*, kson.ad FROM krozet JOIN kson ON kson.w=krozet.w AND kson.kid=krozet.kid WHERE krozet.pid=? AND gor=0 ORDER BY krozet.w DESC LIMIT 1", a.pid)[0];
    return { ...s, kulup: c ? { ad: c.ad, renk: c.renk, amblem: c.amblem } : null, kdavet: this.q("SELECT count(*) n FROM kdavet WHERE pid=? AND at>?", a.pid, Date.now() - 14 * DAY)[0].n, kson: r ? { ad: r.ad, gold: r.gold } : null,
      hediye: this.q("SELECT * FROM hediye WHERE b=? AND gor=0 ORDER BY at LIMIT 5", a.pid).map((h) => { const o = this.byPid(h.a); return { item: h.item, n: h.n, kim: o ? this.who(o) : null }; }) };
  }
  ayril(pid) {
    const c = this.kulupOf(pid); if (!c) return; this.sql.exec("DELETE FROM uye WHERE pid=?", pid); if (c.kurucu !== pid) return;
    const y = this.q("SELECT pid FROM uye WHERE kid=? ORDER BY at LIMIT 1", c.id)[0]; if (y) this.sql.exec("UPDATE kulup SET kurucu=? WHERE id=?", y.pid, c.id); else { this.sql.exec("DELETE FROM kulup WHERE id=?", c.id); this.sql.exec("DELETE FROM kdavet WHERE kid=?", c.id); }
  }
  kulup(k, b = {}) {
    let bild = null; this.ligKapat();
    const out = this.ctx.storage.transactionSync(() => {
      const me = this.ensure(k), my = me.pid, t = Date.now(), act = String(b.act ?? ""), sv = level(this.xp(k)).l; let c = this.kulupOf(my); const kur = c?.kurucu === my, n = (id) => this.q("SELECT count(*) n FROM uye WHERE kid=?", id)[0].n;
      if (act === "kur" || act === "duzenle") {
        const ad = normText(b.ad, 20), s = sade(ad), renk = RENKLER.includes(b.renk) ? b.renk : RENKLER[0], amb = Object.hasOwn(AMBLEM, b.amblem) ? b.amblem : "kalkan";
        if (s.length < 3) return { error: "Kulüp adı en az 3 harf olmalı." }; if (!/^[\p{L}\p{N} .'-]+$/u.test(ad)) return { error: "Kulüp adında yalnızca harf ve rakam kullan." }; if (uygunsuz(ad)) return { error: "Bu ad kullanılamaz. Başka bir ad seç." };
        if (this.q("SELECT 1 FROM kulup WHERE sade=? AND id<>?", s, c?.id ?? "").length) return { error: "Bu adda bir kulüp var. Başka bir ad seç." };
        if (act === "kur") {
          if (c) return { error: "Zaten bir kulüptesin." }; if (sv < KULUP_SV) return { error: `Kulüp kurmak ${KULUP_SV}. seviyede açılır.` }; if (me.gold < KULUP_FIYAT) return { error: `Altının yetmiyor. ${KULUP_FIYAT - me.gold} altın daha gerekli.` };
          const id = crypto.randomUUID(); this.sql.exec("UPDATE acc SET gold=gold-? WHERE k=?", KULUP_FIYAT, k); this.sql.exec("INSERT INTO kulup VALUES(?,?,?,?,?,?,?)", id, ad, s, renk, amb, my, t); this.sql.exec("INSERT INTO uye VALUES(?,?,?)", my, id, t);
        } else { if (!kur) return { error: "Kulübü yalnızca kurucusu düzenler." }; this.sql.exec("UPDATE kulup SET ad=?, sade=?, renk=?, amblem=? WHERE id=?", ad, s, renk, amb, c.id); }
      } else if (act === "davet") {
        const o = this.byPid(String(b.pid)); if (!c) return { error: "Önce bir kulübe katıl." }; if (!o || !this.isDost(my, o.pid)) return { error: "Yalnızca arkadaşlarını davet edebilirsin." }; if (this.kulupOf(o.pid)) return { error: `${o.name} zaten bir kulüpte.` }; if (n(c.id) >= KULUP_UYE) return { error: `Kulüp dolu, en çok ${KULUP_UYE} üye olur.` };
        this.sql.exec("INSERT OR REPLACE INTO kdavet VALUES(?,?,?,?)", c.id, o.pid, my, t); if (this.seyrek(`k:${c.id}:${o.pid}`, 36e5)) bild = [o.k, { t: `${c.ad} kulübüne davet`, m: `${me.name || "Arkadaşın"} seni kulübüne çağırıyor.`, u: "/s/kulup", tag: "kulup" }];
      } else if (act === "kabul") {
        const d = this.q("SELECT kulup.* FROM kdavet JOIN kulup ON kulup.id=kdavet.kid WHERE kdavet.pid=? AND kid=? AND kdavet.at>?", my, String(b.kid), t - 14 * DAY)[0]; if (!d) return { error: "Bu davetin süresi dolmuş." }; if (c) return { error: "Önce kulübünden ayrıl." }; if (n(d.id) >= KULUP_UYE) return { error: "Bu kulüp dolmuş." };
        this.sql.exec("INSERT INTO uye VALUES(?,?,?)", my, d.id, t); this.sql.exec("DELETE FROM kdavet WHERE pid=?", my);
      } else if (act === "red") this.sql.exec("DELETE FROM kdavet WHERE pid=? AND kid=?", my, String(b.kid));
      else if (act === "cikar" || act === "devret") {
        if (!kur) return { error: "Bunu yalnızca kurucu yapabilir." }; const p = String(b.pid); if (p === my || !this.q("SELECT 1 FROM uye WHERE pid=? AND kid=?", p, c.id).length) return { error: "Bu oyuncu kulüpte değil." };
        if (act === "cikar") this.sql.exec("DELETE FROM uye WHERE pid=?", p); else this.sql.exec("UPDATE kulup SET kurucu=? WHERE id=?", p, c.id);
      } else if (act === "ayril") this.ayril(my);
      else if (act === "gordum") this.sql.exec("UPDATE krozet SET gor=1 WHERE pid=?", my);
      c = this.kulupOf(my); const w = trWeek(t), sira = this.kulupSira(w), kart = (r, i) => { const x = this.q("SELECT * FROM kulup WHERE id=?", r.kid)[0]; return x && { ad: x.ad, renk: x.renk, amblem: x.amblem, uye: n(x.id), p: r.p, s: sira.findIndex((y) => y.p === r.p) + 1, ben: x.id === c?.id }; };
      const uyeler = c ? this.q("SELECT uye.pid, coalesce(kpuan.p,0) p FROM uye LEFT JOIN kpuan ON kpuan.w=? AND kpuan.kid=uye.kid AND kpuan.pid=uye.pid WHERE uye.kid=? ORDER BY p DESC, uye.at", w, c.id).flatMap((u) => { const a = this.byPid(u.pid); return a ? [{ ...this.who(a), p: u.p, kurucu: u.pid === c.kurucu, ben: u.pid === my }] : []; }) : [];
      return {
        kulup: c ? { ad: c.ad, renk: c.renk, amblem: c.amblem, kur: c.kurucu === my, uyeler, p: uyeler.slice(0, 5).reduce((s, u) => s + u.p, 0), s: sira.findIndex((y) => y.kid === c.id) + 1 } : null, sv, gold: this.row(k).gold, kalan: weekLeft(t),
        davet: this.q("SELECT kulup.*, kdavet.kim FROM kdavet JOIN kulup ON kulup.id=kdavet.kid WHERE kdavet.pid=? AND kdavet.at>? ORDER BY kdavet.at DESC", my, t - 14 * DAY).map((d) => ({ kid: d.id, ad: d.ad, renk: d.renk, amblem: d.amblem, uye: n(d.id), kim: this.byPid(d.kim)?.name ?? "" })),
        yaris: sira.slice(0, 20).map(kart).filter(Boolean), gecen: this.q("SELECT ad,renk,amblem,p FROM kson WHERE w=? ORDER BY p DESC LIMIT 3", trWeek(t - 7 * DAY)),
        cagir: c ? this.dostlar(my).map((p) => this.byPid(p)).filter((o) => o && !this.kulupOf(o.pid)).map((o) => ({ ...this.who(o), gitti: this.q("SELECT 1 FROM kdavet WHERE kid=? AND pid=?", c.id, o.pid).length > 0 })) : [],
      };
    });
    if (bild) this.ctx.waitUntil(this.push(bild[0], "istek", bild[1], { ttl: DAY / 1000 }));
    return out;
  }
  mergeEk(from, to, a, b) {
    super.mergeEk(from, to, a, b);
    this.sql.exec("UPDATE hediye SET a=? WHERE a=?", b.pid, a.pid); this.sql.exec("UPDATE hediye SET b=? WHERE b=?", b.pid, a.pid); this.sql.exec("INSERT OR IGNORE INTO dans SELECT ?, id FROM dans WHERE k=?", to, from); this.sql.exec("DELETE FROM dans WHERE k=?", from);
    const c = this.kulupOf(a.pid); if (c && !this.kulupOf(b.pid)) { this.sql.exec("UPDATE uye SET pid=? WHERE pid=?", b.pid, a.pid); this.sql.exec("UPDATE kulup SET kurucu=? WHERE kurucu=?", b.pid, a.pid); } else if (c) this.ayril(a.pid);
    this.sql.exec("DELETE FROM kdavet WHERE pid=?", a.pid); this.sql.exec("INSERT INTO kpuan SELECT w,kid,?,p FROM kpuan WHERE pid=? ON CONFLICT(w,kid,pid) DO UPDATE SET p=p+excluded.p", b.pid, a.pid); this.sql.exec("DELETE FROM kpuan WHERE pid=?", a.pid);
    this.sql.exec("UPDATE OR IGNORE krozet SET pid=? WHERE pid=?", b.pid, a.pid); this.sql.exec("DELETE FROM krozet WHERE pid=?", a.pid);
  }
};
