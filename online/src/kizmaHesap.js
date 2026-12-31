import { ITEM, SEV_TL, TASK, TL_BAS, TL_BOT, TL_SIRA, TL_TAKIM, TUR_TL, LIG_KAY, LIG_TL, PIYON_AD, gorevler, lig, ligPuan, macXp, seviye, urun } from "../public/kizma/motor.js";
import { ALBUM, GIRIS_TL, GIRIS_URUN, SEZ_ADIM, SEZ_N, hediyeUrun, sezonAy, sezonOdul } from "../public/kizma/yol.js";
import { trDay, trWeek } from "../public/ilerleme.js";
import { uygunsuz } from "./uygunsuz.js";

const now = () => Date.now(), TAZE = 90_000, SERI_TL = { 2: 30, 3: 50 }, YEDEK_TL = 100;
const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
/** Kızma Birader hesabı: TL, ürünler, günlük görevler, haftalık sıralama ve açık odalar. Tahmin Arenası altınıyla karışmaz. */
export const KizmaHesap = (B) => class extends B {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS kizma(k TEXT PRIMARY KEY, tl INTEGER DEFAULT ${TL_BAS}, own TEXT DEFAULT '[]', eq TEXT DEFAULT '{}', day TEXT DEFAULT '', prog TEXT DEFAULT '{}', got TEXT DEFAULT '[]', hafta TEXT DEFAULT '', kaz INTEGER DEFAULT 0, kir INTEGER DEFAULT 0, mac INTEGER DEFAULT 0, tkaz INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS kizoda(code TEXT PRIMARY KEY, title TEXT, n INTEGER, en INTEGER, mode TEXT, hizli INTEGER, at INTEGER);
      CREATE TABLE IF NOT EXISTS kizyer(pid TEXT PRIMARY KEY, code TEXT, at INTEGER);
      CREATE TABLE IF NOT EXISTS kizrakip(a TEXT, b TEXT, w INTEGER, PRIMARY KEY(a, b));`);
    const var_ = new Set(this.q("SELECT name FROM pragma_table_info('kizma')").map((c) => c.name)); for (const c of ["xp", "tkir", "kupa"]) if (!var_.has(c)) this.sql.exec(`ALTER TABLE kizma ADD COLUMN ${c} INTEGER DEFAULT 0`);
    // giriş: son alınan gün ve kaçıncı gün; sezon: ay, puan, alınan basamak; albüm: ödülü alınan takımlar
    for (const [c, d] of [["gtar", "TEXT DEFAULT ''"], ["gseri", "INTEGER DEFAULT 0"], ["sez", "TEXT DEFAULT ''"], ["sezp", "INTEGER DEFAULT 0"], ["sezal", "INTEGER DEFAULT 0"], ["alb", "TEXT DEFAULT '[]'"], ["lig", "INTEGER DEFAULT 0"], ["ligen", "INTEGER DEFAULT 0"], ["padl", "TEXT DEFAULT '[]'"]]) if (!var_.has(c)) this.sql.exec(`ALTER TABLE kizma ADD COLUMN ${c} ${d}`);
  }
  kizRow(k) {
    this.ensure(k); let r = this.q("SELECT * FROM kizma WHERE k=?", k)[0]; if (!r) { this.sql.exec("INSERT INTO kizma(k) VALUES(?)", k); r = this.q("SELECT * FROM kizma WHERE k=?", k)[0]; }
    const d = trDay(now()), h = trWeek(now()); if (r.day !== d) { this.sql.exec("UPDATE kizma SET day=?, prog='{}', got='[]' WHERE k=?", d, k); Object.assign(r, { day: d, prog: "{}", got: "[]" }); }
    if (r.hafta !== h) { this.sql.exec("UPDATE kizma SET hafta=?, kaz=0, kir=0 WHERE k=?", h, k); Object.assign(r, { hafta: h, kaz: 0, kir: 0 }); }
    // Yeni ayda, geçen aydan alınmamış ödüller kaybolmaz: kendiliğinden hesaba geçer.
    const ay = sezonAy(d); if (r.sez !== ay) { if (r.sez) { this.kizSezonVer(k, r); r = this.q("SELECT * FROM kizma WHERE k=?", k)[0]; } this.sql.exec("UPDATE kizma SET sez=?, sezp=0, sezal=0 WHERE k=?", ay, k); Object.assign(r, { sez: ay, sezp: 0, sezal: 0 }); }
    return r;
  }
  /** Açılmış ama alınmamış sezon basamaklarını öder. */
  kizSezonVer(k, r) {
    const son = Math.min(SEZ_N, Math.floor(r.sezp / SEZ_ADIM)), own = JSON.parse(r.own), l = []; let tl = 0;
    for (let i = r.sezal + 1; i <= son; i++) { const o = sezonOdul(r.sez, i), id = o.tas ? "tas/" + o.tas : o.urun ? hediyeUrun(own, o.urun, rnd) : null; if (id && !own.includes(id)) { own.push(id); l.push({ id }); } else { const n = o.tl ?? YEDEK_TL; tl += n; l.push({ tl: n }); } }
    if (l.length) this.sql.exec("UPDATE kizma SET tl=tl+?, own=?, sezal=? WHERE k=?", tl, JSON.stringify(own), son, k); return l;
  }
  kizGiris(r) { const al = r.gtar === r.day; return { al, gun: al ? r.gseri : r.gtar === trDay(now() - 864e5) ? (r.gseri % 7) + 1 : 1 }; }
  kizMe(k) {
    const r = this.kizRow(k), a = this.row(k), p = JSON.parse(r.prog), got = JSON.parse(r.got);
    return { ad: a.name || "Oyuncu", pid: a.pid, tl: r.tl, own: JSON.parse(r.own), eq: JSON.parse(r.eq), mac: r.mac, kazandi: r.tkaz, sev: seviye(r.xp), lig: lig(r.lig), padl: JSON.parse(r.padl), kir: r.tkir, kupa: r.kupa, giris: this.kizGiris(r), sezon: { ay: r.sez, p: r.sezp, al: r.sezal }, alb: JSON.parse(r.alb), gorev: gorevler(r.day).map((g) => ({ g, n: Math.min(TASK[g][1], p[g] ?? 0), al: got.includes(g) })) };
  }
  /** Odaya giren oyuncunun adı ve görünümü. */
  kizGiren(k) { const { ad, pid, eq, sev, own, padl } = this.kizMe(k); return { ad, pid, eq, padl, sev: sev.i, taslar: ["klasik", ...own.filter((x) => x.startsWith("tas/")).map((x) => x.slice(4))] }; }
  /** Başka oyuncuların gördüğü kart: para ve görevler görünmez. */
  kizKart(pid, soran) {
    const a = this.q("SELECT k, name FROM acc WHERE pid=?", String(pid))[0]; if (!a) return { error: "Oyuncu bulunamadı." }; const r = this.q("SELECT * FROM kizma WHERE k=?", a.k)[0]; if (!r) return { error: "Bu oyuncu henüz Kızma Birader oynamadı." };
    const s = soran && this.q("SELECT pid FROM acc WHERE k=?", this.yeniK(soran))[0]?.pid, ben = s === String(pid);
    return { ad: a.name || "Oyuncu", pid, eq: JSON.parse(r.eq), sev: seviye(r.xp), lig: lig(r.lig), ara: s && !ben ? this.kizSkor(s, [pid])[pid] ?? null : null, rakip: ben ? this.kizRakip(s) : [], mac: r.mac, kazandi: r.tkaz, kir: r.tkir, kupa: r.kupa };
  }
  kizma(k, b = {}) {
    return this.ctx.storage.transactionSync(() => {
      const r = this.kizRow(k), own = JSON.parse(r.own), c = String(b.c ?? ""), u = String(b.u ?? ""), it = Object.hasOwn(ITEM, c) ? urun(c, u) : null, id = c + "/" + u;
      if (b.act === "al") {
        if (!it || !it[2]) return { error: "Bu ürün satılmıyor." }; if (own.includes(id)) return { error: "Bu ürün zaten senin." }; if (r.tl < it[2]) return { error: `${it[2] - r.tl} TL eksik.` };
        this.sql.exec("UPDATE kizma SET tl=tl-?, own=?, eq=? WHERE k=?", it[2], JSON.stringify([...own, id]), JSON.stringify({ ...JSON.parse(r.eq), [c]: u }), k);
      } else if (b.act === "kus") {
        if (!it || (it[2] !== 0 && !own.includes(id))) return { error: "Önce bu ürünü al." }; this.sql.exec("UPDATE kizma SET eq=? WHERE k=?", JSON.stringify({ ...JSON.parse(r.eq), [c]: u }), k);
      } else if (b.act === "gorev") {
        const g = String(b.g), got = JSON.parse(r.got); if (!gorevler(r.day).includes(g) || got.includes(g) || (JSON.parse(r.prog)[g] ?? 0) < TASK[g][1]) return { error: "Bu görevin ödülü hazır değil." };
        this.sql.exec("UPDATE kizma SET tl=tl+?, got=? WHERE k=?", TASK[g][2], JSON.stringify([...got, g]), k);
      } else if (b.act === "giris") {
        const g = this.kizGiris(r); if (g.al) return { error: "Bugünün ödülünü aldın. Yarın yine gel." }; const y = g.gun === 7 ? hediyeUrun(own, GIRIS_URUN, rnd) : null, tl = GIRIS_TL[g.gun - 1] + (g.gun === 7 && !y ? YEDEK_TL : 0);
        this.sql.exec("UPDATE kizma SET tl=tl+?, own=?, gtar=?, gseri=? WHERE k=?", tl, JSON.stringify(y ? [...own, y] : own), r.day, g.gun, k); return { ...this.kizMe(k), odul: [{ tl }, ...(y ? [{ id: y }] : [])] };
      } else if (b.act === "adver") {
        const l = (Array.isArray(b.l) ? b.l.slice(0, 4) : []).map((x) => String(x ?? "").replace(/\s+/g, " ").trim()); if (l.some((x) => [...x].length > PIYON_AD)) return { error: `Bir ad en çok ${PIYON_AD} harf olur.` };
        if (l.some((x) => x && !/^[\p{L}\p{N} .'’-]+$/u.test(x))) return { error: "Adlarda yalnızca harf ve rakam kullan." }; if (l.some((x) => x && uygunsuz(x))) return { error: "Bu ad uygun değil, başka bir ad yaz." }; this.sql.exec("UPDATE kizma SET padl=? WHERE k=?", JSON.stringify(l), k);
      } else if (b.act === "sezon") {
        const l = this.kizSezonVer(k, r); if (!l.length) return { error: "Alınacak ödül yok." }; return { ...this.kizMe(k), odul: l };
      } else if (b.act === "album") {
        const a = ALBUM.find((x) => x[0] === b.a), alb = JSON.parse(r.alb); if (!a || alb.includes(a[0]) || !a[2].every((x) => own.includes(x))) return { error: "Bu takım henüz tamamlanmadı." };
        this.sql.exec("UPDATE kizma SET tl=tl+?, alb=? WHERE k=?", a[3], JSON.stringify([...alb, a[0]]), k); return { ...this.kizMe(k), odul: [{ tl: a[3] }] };
      }
      return this.kizMe(k);
    });
  }
  /** Biten maç. Kayıt yalnızca oda sunucusundan gelir ve bir kez işlenir. rows: { k, sira, kazandi, takim, tl, say } */
  kizBitti(g, rows, kacan = []) {
    return this.ctx.storage.transactionSync(() => {
      if (!this.once("kizma:" + g)) return null; const gercek = rows.length > 1, out = {}, ligli = rows.length + kacan.length > 1, sirali = [...rows].sort((a, b) => a.sira - b.sira), pid = (k0) => { const k = this.yeniK(k0); this.kizRow(k); return this.row(k).pid; };
      if (ligli) for (const k0 of kacan) { const k = this.yeniK(k0); this.kizRow(k); this.sql.exec("UPDATE kizma SET lig=max(0,lig-?) WHERE k=?", LIG_KAY, k); }
      // Ezeli rakip: tekli maçta kim kimin önünde bitirdiyse onun hanesine yazılır.
      const duel = ligli && !rows[0].takim ? [...sirali.map((x) => pid(x.k)), ...kacan.map(pid)] : []; duel.slice(0, sirali.length).forEach((a, i) => duel.slice(i + 1).forEach((b) => a !== b && this.sql.exec("INSERT INTO kizrakip VALUES(?,?,1) ON CONFLICT(a,b) DO UPDATE SET w=w+1", a, b)));
      for (const x of rows) {
        const k = this.yeniK(x.k), r = this.kizRow(k), p = JSON.parse(r.prog), odul = gercek ? (x.takim ? TL_TAKIM[x.kazandi ? 0 : 1] : TL_SIRA[x.sira] ?? 5) : TL_BOT[x.kazandi ? 0 : 1];
        for (const [t, n] of Object.entries({ ...x.say, oyna: 1, kazan: x.kazandi ? 1 : 0 })) if (TASK[t] && n) p[t] = (p[t] ?? 0) + n;
        const xp = macXp(gercek, x.kazandi, x.say.kir ?? 0), atla = seviye(r.xp + xp).i - seviye(r.xp).i;
        // Haftalık sıralamaya yalnızca en az iki gerçek oyuncunun maçları girer.
        this.sql.exec("UPDATE kizma SET tl=tl+?, prog=?, mac=mac+1, tkaz=tkaz+?, kaz=kaz+?, kir=kir+?, tkir=tkir+?, xp=xp+?, sezp=sezp+? WHERE k=?", odul + x.tl + atla * SEV_TL, JSON.stringify(p), x.kazandi ? 1 : 0, gercek && x.kazandi ? 1 : 0, gercek ? x.say.kir ?? 0 : 0, x.say.kir ?? 0, xp, xp, k);
        out[x.k] = { odul, sandik: x.tl, xp, sev: seviye(r.xp + xp), atla: atla * SEV_TL };
        if (ligli) {
          const d = x.takim ? (x.kazandi ? ligPuan(0, 2, true) : -LIG_KAY) : ligPuan(sirali.indexOf(x), rows.length + kacan.length, x.sira === 0), p = Math.max(0, r.lig + d), y = lig(p), e = lig(r.lig), tl = LIG_TL.slice(r.ligen + 1, y.i + 1).reduce((a, n) => a + n, 0);
          this.sql.exec("UPDATE kizma SET lig=?, ligen=max(ligen,?), tl=tl+? WHERE k=?", p, y.i, tl, k); out[x.k].lig = { ...y, d: p - r.lig, yon: Math.sign(y.i - e.i), tl };
        }
        if (duel.length) { const ben = pid(x.k); out[x.k].rakip = Object.entries(this.kizSkor(ben, duel.filter((p) => p !== ben))).map(([p, s]) => ({ ad: this.kizAdi(p), ...s })); }
      }
      return out;
    });
  }
  /* ---------- iddialı masa ---------- */
  kizPotAl(id, l, n) {
    return this.ctx.storage.transactionSync(() => {
      const K = l.map((k) => this.yeniK(k)); if (new Set(K).size !== K.length || !(n > 0)) return { error: "İddia başlatılamadı." }; const yok = K.filter((k) => this.kizRow(k).tl < n); if (yok.length) return { error: `${yok.map((k) => this.row(k).name || "Oyuncu").join(", ")} için ${n} TL yok. Daha düşük bir tutar seç.` };
      if (!this.once("kizpot:" + id)) return { error: "İddia başlatılamadı." }; for (const k of K) this.sql.exec("UPDATE kizma SET tl=tl-? WHERE k=?", n, k); return { ok: true };
    });
  }
  kizPotVer(id, l, top) { return this.ctx.storage.transactionSync(() => { if (!l.length || !this.once("kizpotver:" + id)) return false; l.forEach((x, i) => { const k = this.yeniK(x); this.kizRow(k); this.sql.exec("UPDATE kizma SET tl=tl+? WHERE k=?", Math.floor(top / l.length) + (i < top % l.length ? 1 : 0), k); }); return true; }); }

  /* ---------- ezeli rakip ---------- */
  kizAdi(p) { return this.q("SELECT name FROM acc WHERE pid=?", p)[0]?.name || "Oyuncu"; }
  /** Bir oyuncunun verilen kişilerle arasındaki skor: { pid: { sen, o } } */
  kizSkor(ben, l) { const s = new Set(l.map(String)), o = {}; for (const r of this.q("SELECT a, b, w FROM kizrakip WHERE a=? OR b=?", ben, ben)) { const p = r.a === ben ? r.b : r.a; if (!s.has(p)) continue; o[p] ??= { sen: 0, o: 0 }; o[p][r.a === ben ? "sen" : "o"] += r.w; } return o; }
  kizArada(k, l) { const p = this.row(this.yeniK(k))?.pid; return p ? this.kizSkor(p, l) : {}; }
  kizRakip(ben) { const l = [...new Set(this.q("SELECT a, b FROM kizrakip WHERE a=? OR b=?", ben, ben).map((r) => (r.a === ben ? r.b : r.a)))]; return Object.entries(this.kizSkor(ben, l)).map(([pid, s]) => ({ pid, ...s })).sort((a, b) => b.sen + b.o - a.sen - a.o).slice(0, 5).map((x) => ({ ...x, ad: this.kizAdi(x.pid) })); }

  /** Biten turnuva: ilk iki ve yarı finalciler TL alır. En az iki gerçek oyuncu varsa şampiyona özel piyon ve kupa verilir. */
  kizTurnuva(g, rows, gercek, kat = 1) {
    return this.ctx.storage.transactionSync(() => {
      if (!this.once("kiztur:" + g)) return null; const out = {};
      for (const { k: k0, sira } of rows) { const k = this.yeniK(k0), r = this.kizRow(k), tl = (TUR_TL[sira] ?? 0) * kat, tac = sira === 0 && gercek > 1, own = JSON.parse(r.own); if (tac && !own.includes("tas/tac")) own.push("tas/tac");
        this.sql.exec("UPDATE kizma SET tl=tl+?, own=?, kupa=kupa+? WHERE k=?", tl, JSON.stringify(own), tac ? 1 : 0, k); out[k0] = { tl, tac }; }
      return out;
    });
  }
  /** Gerçek rakibe karşı kazanılan rövanş serisinin ek ödülü. */
  kizSeri(g, l, hedef) { return this.ctx.storage.transactionSync(() => { const tl = SERI_TL[hedef] ?? 0; if (!tl || !this.once("kizseri:" + g)) return 0; for (const x of l) { const k = this.yeniK(x); this.kizRow(k); this.sql.exec("UPDATE kizma SET tl=tl+? WHERE k=?", tl, k); } return tl; }); }

  /* ---------- izleme ve bildirim ---------- */
  kizYer(code, l) { this.sql.exec("DELETE FROM kizyer WHERE code=? OR at<?", code, now() - 2 * 36e5); for (const p of l) if (p) this.sql.exec("INSERT OR REPLACE INTO kizyer VALUES(?,?,?)", p, code, now()); }
  kizNerede(l) { const s = new Set(l), o = {}; for (const r of this.q("SELECT pid, code FROM kizyer WHERE at>?", now() - 2 * 36e5)) if (s.has(r.pid)) o[r.pid] = r.code; return o; }
  /** Sırası gelen oyuncunun telefonuna haber. En az bir cihaza gittiyse true. */
  async kizCagir(k0, code) { return (await this.push(this.yeniK(k0), "davet", { t: "Sıra sende", m: "Kızma Birader maçın sürüyor. Dokun, masana dön.", u: `/kizma/?o=${code}`, tag: "sira" }, { ttl: 60, topic: "sira" })) > 0; }
  async kizHaftaDuyur(l) { for (const k of l) await this.push(this.yeniK(k), "davet", { t: "Haftanın turnuvası 21.00’de", m: "Kızma Birader turnuvasına az kaldı. Dokun, yerini al.", u: "/kizma/?t=HAFT", tag: "hafta" }, { ttl: 1200, topic: "hafta" }); }

  kizSira() { const h = trWeek(now()), l = (f) => this.q(`SELECT acc.name ad, acc.pid pid, kizma.xp xp, kizma.${f} n FROM kizma JOIN acc ON acc.k=kizma.k WHERE hafta=? AND kizma.${f}>0 ORDER BY n DESC, acc.pid LIMIT 10`, h); return { kaz: l("kaz"), kir: l("kir"), lig: this.q("SELECT acc.name ad, acc.pid pid, kizma.xp xp, kizma.lig n FROM kizma JOIN acc ON acc.k=kizma.k WHERE kizma.lig>0 ORDER BY n DESC, acc.pid LIMIT 10") }; }

  /* ---------- açık odalar ---------- */
  kizListe(code, o) { if (!o) this.sql.exec("DELETE FROM kizoda WHERE code=?", code); else this.sql.exec("INSERT OR REPLACE INTO kizoda VALUES(?,?,?,?,?,?,?)", code, o.title, o.n, o.en, o.mode, o.hizli ? 1 : 0, now()); }
  kizOdalar() { return this.q("SELECT code, title, n, en, mode FROM kizoda WHERE hizli=0 AND at>? ORDER BY at DESC LIMIT 20", now() - 30 * 60_000); }
  /** Hızlı eşleşmede bekleyen odalar, en eskisi önce. */
  kizBekleyen(hizm = false) { return this.q("SELECT code FROM kizoda WHERE hizli=1 AND n<en AND at>? AND (mode='hizm')=? ORDER BY at LIMIT 3", now() - TAZE, hizm ? 1 : 0).map((r) => r.code); }

  mergeEk(from, to, a, b) {
    super.mergeEk(from, to, a, b); const f = this.q("SELECT * FROM kizma WHERE k=?", from)[0]; if (!f) return; const t = this.kizRow(to);
    this.sql.exec("UPDATE kizma SET tl=?, own=?, eq=?, mac=mac+?, tkaz=tkaz+?, xp=xp+?, tkir=tkir+?, kupa=kupa+? WHERE k=?", t.tl + Math.max(0, f.tl - TL_BAS), JSON.stringify([...new Set([...JSON.parse(t.own), ...JSON.parse(f.own)])]), t.eq === "{}" ? f.eq : t.eq, f.mac, f.tkaz, f.xp, f.tkir, f.kupa, to);
    this.sql.exec("UPDATE kizma SET gtar=max(gtar,?), gseri=max(gseri,?), sezal=max(sezal,?), sezp=max(sezp,?), alb=? WHERE k=?", f.gtar, f.gseri, f.sez === t.sez ? f.sezal : 0, f.sez === t.sez ? f.sezp : 0, JSON.stringify([...new Set([...JSON.parse(t.alb), ...JSON.parse(f.alb)])]), to);
    this.sql.exec("UPDATE kizma SET lig=max(lig,?), ligen=max(ligen,?), padl=? WHERE k=?", f.lig, f.ligen, t.padl === "[]" ? f.padl : t.padl, to);
    if (a?.pid && b?.pid && a.pid !== b.pid) { for (const r of this.q("SELECT * FROM kizrakip WHERE a=? OR b=?", a.pid, a.pid)) { const x = r.a === a.pid ? b.pid : r.a, y = r.b === a.pid ? b.pid : r.b; if (x !== y) this.sql.exec("INSERT INTO kizrakip VALUES(?,?,?) ON CONFLICT(a,b) DO UPDATE SET w=w+excluded.w", x, y, r.w); } this.sql.exec("DELETE FROM kizrakip WHERE a=? OR b=?", a.pid, a.pid); }
    this.sql.exec("DELETE FROM kizma WHERE k=?", from);
  }
};
