import { DurableObject } from "cloudflare:workers";
import { ITEMS, satista, FREE, ACHIEVEMENTS, TITLES } from "../public/catalog.js";
import { REWARDS } from "./engine.js";
import { LEVEL_GOLD, XP, level, TASKS, TASK_GOLD, ALL_GOLD, LOGIN_GOLD, pickTasks, trDay, trHour, quiet } from "../public/ilerleme.js";
import { Lig } from "./lig.js";
import { Paket } from "./paket.js";
import { Duello } from "./duello.js";
import { Kulup } from "./kulup.js";
import { Ozel } from "./ozel.js";
import { Giris } from "./giris.js";
import { Gece } from "./gece.js";
import { Sezon } from "./sezon.js";
import { Yedek } from "./yedek.js";
import { PartiHesap } from "./partiHesap.js";
import { KahveHesap } from "./kahveHesap.js";
import { KizmaHesap } from "./kizmaHesap.js";
import { KizmaEk } from "./kizmaEk.js";
import { newKeys, sendPush, validSub } from "./push.js";

const START_GOLD = 200;
const PC_DAY = 3000;                                   // bilgisayar oyunundan günde en çok bu kadar altın hesaba geçer
const now = () => Date.now();
const id = (n, abc = "abcdefghjkmnpqrstuvwxyz23456789") => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => abc[b % abc.length]).join("");
const parse = (s) => { try { return JSON.parse(s); } catch { return []; } };

/** Kalıcı oyuncu hesapları: altın, envanter, ödüller, istatistik. Tek örnek ("main") çalışır. */
class Cekirdek extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS acc(k TEXT PRIMARY KEY, pid TEXT UNIQUE, name TEXT, gold INTEGER, av TEXT, fr TEXT, ef TEXT, owned TEXT, rewards TEXT,
      games INTEGER DEFAULT 0, wins INTEGER DEFAULT 0, points INTEGER DEFAULT 0, exact INTEGER DEFAULT 0, photo TEXT, pv INTEGER DEFAULT 0, seen INTEGER, high INTEGER DEFAULT 0, streak INTEGER DEFAULT 0, best INTEGER DEFAULT 0, earned INTEGER DEFAULT 0, cats TEXT DEFAULT '[]', ach TEXT DEFAULT '[]', fresh TEXT DEFAULT '[]');
      CREATE TABLE IF NOT EXISTS done(g TEXT PRIMARY KEY, at INTEGER);
      CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, title TEXT, n INTEGER, phase TEXT, look TEXT, at INTEGER);
      CREATE TABLE IF NOT EXISTS pc(k TEXT PRIMARY KEY, imp INTEGER DEFAULT 0, day TEXT DEFAULT '', got INTEGER DEFAULT 0, wins INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS ek(k TEXT PRIMARY KEY, titles TEXT DEFAULT '[]', title TEXT, seri INTEGER DEFAULT 0, fcode TEXT UNIQUE);
      CREATE TABLE IF NOT EXISTS friend(a TEXT, b TEXT, st TEXT, at INTEGER, PRIMARY KEY(a,b));
      CREATE TABLE IF NOT EXISTS davet(too TEXT, frm TEXT, room TEXT, at INTEGER, PRIMARY KEY(too,frm));
      CREATE TABLE IF NOT EXISTS sev(k TEXT PRIMARY KEY, xp INTEGER);
      CREATE TABLE IF NOT EXISTS gun(k TEXT PRIMARY KEY, day TEXT, g TEXT, hep INTEGER DEFAULT 0, seri INTEGER DEFAULT 0, son TEXT DEFAULT '');
      CREATE TABLE IF NOT EXISTS karne(a TEXT, b TEXT, n INTEGER, aw INTEGER, bw INTEGER, ax INTEGER, bx INTEGER, son TEXT, PRIMARY KEY(a,b));
      CREATE TABLE IF NOT EXISTS abone(ep TEXT PRIMARY KEY, k TEXT, p256dh TEXT, auth TEXT, at INTEGER, hat TEXT DEFAULT '');
      CREATE TABLE IF NOT EXISTS bild(k TEXT PRIMARY KEY, davet INTEGER DEFAULT 1, istek INTEGER DEFAULT 1, gorev INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS anahtar(id INTEGER PRIMARY KEY, pub TEXT, jwk TEXT, site TEXT);
      CREATE TABLE IF NOT EXISTS gonderi(i TEXT PRIMARY KEY, at INTEGER);
      CREATE TABLE IF NOT EXISTS move(code TEXT PRIMARY KEY, k TEXT, exp INTEGER);`);
    // Yayın denemelerinden kalan hesaplar. Gerçek cihaz kimlikleri "test_" ile başlamaz.
    this.sql.exec("DELETE FROM acc WHERE substr(k,1,5)='test_'");
  }
  row(k) { return this.sql.exec("SELECT * FROM acc WHERE k=?", k).toArray()[0] ?? null; }
  ensure(k, name) {
    this.tazele();
    let a = this.row(k);
    if (!a) {
      const av = FREE.av[crypto.getRandomValues(new Uint8Array(1))[0] % FREE.av.length];
      this.sql.exec("INSERT INTO acc(k,pid,name,gold,av,fr,ef,owned,rewards,seen) VALUES(?,?,?,?,?,?,?,?,?,?)", k, id(12), name ?? "", START_GOLD, av, "fr00", "ef00", "[]", "[]", now());
      a = this.row(k);
    } else if (name && name !== a.name) { this.sql.exec("UPDATE acc SET name=?, seen=? WHERE k=?", name, now(), k); a.name = name; }
    return a;
  }
  /** Unvan, seri ve arkadaş kodu: ana hesap tablosuna dokunmadan ayrı tutulur. */
  ek(k) {
    let e = this.sql.exec("SELECT * FROM ek WHERE k=?", k).toArray()[0];
    for (let i = 0; !e && i < 5; i++) { this.sql.exec("INSERT OR IGNORE INTO ek(k,fcode) VALUES(?,?)", k, id(6, "ABCDEFGHJKLMNPRSTUVYZ23456789")); e = this.sql.exec("SELECT * FROM ek WHERE k=?", k).toArray()[0]; }
    return e;
  }
  /** Unvan verir; ilk unvan kendiliğinden takılır. Yeni kazanılanları döndürür. */
  grant(k, ids) {
    const e = this.ek(k), have = parse(e.titles), add = ids.filter((x) => !have.includes(x) && TITLES.some((t) => t.id === x));
    if (add.length) this.sql.exec("UPDATE ek SET titles=?, title=coalesce(title,?) WHERE k=?", JSON.stringify([...have, ...add]), add.at(-1), k);
    return add.map((x) => "unvan:" + x);
  }
  setTitle(k, t) { const e = this.ek(k); if (t && !parse(e.titles).includes(t)) return { error: "Bu unvanı henüz kazanmadın." }; this.sql.exec("UPDATE ek SET title=? WHERE k=?", t || "", k); return this.me(k); }
  /* ---------- seviye ---------- */
  /** Seviye puanı. İlk okumada eski maçlardan başlatılır; geçmiş seviyeler için altın verilmez, çerçeveler verilir. */
  xp(k) {
    let r = this.sql.exec("SELECT xp FROM sev WHERE k=?", k).toArray()[0];
    if (!r) {
      const a = this.row(k); if (!a) return 0;
      r = { xp: a.games * XP.mac + a.wins * XP.birinci + a.exact * XP.tam };
      this.sql.exec("INSERT INTO sev VALUES(?,?)", k, r.xp); this.frames(k, level(r.xp).l);
    }
    return r.xp;
  }
  frames(k, l) {
    const own = parse(this.row(k).owned), add = ITEMS.filter((i) => i.sv && i.sv <= l && !own.includes(i.id)).map((i) => i.id);
    if (add.length) this.sql.exec("UPDATE acc SET owned=? WHERE k=?", JSON.stringify([...own, ...add]), k);
  }
  /** Puan ekler; atlanan her seviyenin altını ve çerçevesi o an verilir. */
  addXp(k, n) {
    const old = this.xp(k), a = level(old).l, b = level(old + n).l;
    if (n) this.sql.exec("UPDATE sev SET xp=xp+? WHERE k=?", n, k);
    if (b > a) { const g = (b - a) * LEVEL_GOLD; this.sql.exec("UPDATE acc SET gold=gold+?, earned=earned+? WHERE k=?", g, g, k); this.frames(k, b); }
    return [...(n ? ["xp:" + n] : []), ...(b > a ? [`sv:${b}:${(b - a) * LEVEL_GOLD}`] : [])];
  }

  /* ---------- günlük görev ve giriş ödülü ---------- */
  isDost(x, y) { return this.sql.exec("SELECT 1 FROM friend WHERE st='dost' AND ((a=? AND b=?) OR (a=? AND b=?))", x, y, y, x).toArray().length > 0; }
  /** Bugünün görevleri. Gün değiştiyse alınmamış ödüller hesaba yazılır, yeni görevler seçilir. */
  gunRow(k) {
    const day = trDay(now()); let r = this.sql.exec("SELECT * FROM gun WHERE k=?", k).toArray()[0];
    if (r?.day === day) return { ...r, g: parse(r.g) };
    if (r) {
      const l = parse(r.g), T = (x) => TASKS.find((t) => t.id === x.id);
      const left = l.filter((x) => x.ok && !x.al).reduce((n, x) => n + TASK_GOLD[T(x)?.z ?? 0], 0) + (!r.hep && l.length && l.every((x) => x.ok) ? ALL_GOLD : 0);
      if (left) this.pay(k, left);
    }
    const pid = this.row(k).pid, dost = this.sql.exec("SELECT 1 FROM friend WHERE st='dost' AND (a=? OR b=?) LIMIT 1", pid, pid).toArray().length > 0;
    const g = pickTasks(r ? parse(r.g).map((x) => x.id) : [], dost).map((id) => ({ id, v: 0, ok: 0, al: 0 }));
    this.sql.exec("INSERT INTO gun(k,day,g) VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET day=excluded.day, g=excluded.g, hep=0", k, day, JSON.stringify(g));
    return { seri: 0, son: "", ...r, k, day, g, hep: 0 };
  }
  pay(k, n) { this.sql.exec("UPDATE acc SET gold=gold+?, earned=earned+? WHERE k=?", n, n, k); }
  /** Görev sayaçlarını ilerletir. Tamamlanan görev seviye puanını hemen, altınını "Ödülü al" ile verir. */
  progress(k, add) {
    if (k.includes("|")) return [];
    const r = this.gunRow(k), done = []; let ch = false;
    for (const x of r.g) { const t = TASKS.find((t) => t.id === x.id), n = add[t?.k]; if (!n || x.ok) continue; ch = true; x.v = Math.min(t.goal, x.v + n); if (x.v >= t.goal) { x.ok = 1; done.push(x.id); } }
    if (ch) this.sql.exec("UPDATE gun SET g=? WHERE k=?", JSON.stringify(r.g), k);
    return done;
  }
  /** Maçta gönderilen tepki. Bugün artık sayılmayacaksa false döner; oda yeniden sormaz. */
  tepki(k) { return this.ctx.storage.transactionSync(() => { const d = this.progress(k, { tepki: 1 }); if (d.length) this.addXp(k, d.length * XP.gorev); return this.gunRow(k).g.some((x) => x.id.startsWith("tepki") && !x.ok); }); }
  gun(k) {
    if (k.includes("|")) return null;
    const r = this.gunRow(k), t = now(), dun = trDay(t - 864e5), al = r.son === r.day, seri = al ? r.seri : r.son === dun ? (r.seri % 7) + 1 : 1;
    return {
      gorev: r.g.map((x) => { const y = TASKS.find((t) => t.id === x.id); return { id: x.id, n: y.n, v: x.v, goal: y.goal, z: y.z, gold: TASK_GOLD[y.z], ok: !!x.ok, al: !!x.al }; }),
      hep: { gold: ALL_GOLD, ok: r.g.every((x) => x.ok), al: !!r.hep }, giris: { gun: seri, gold: LOGIN_GOLD[seri - 1], al, liste: LOGIN_GOLD },
      kalan: 864e5 - ((t + 3 * 36e5) % 864e5),
    };
  }
  /** Ödülü bir kez verir. Bağlantı kopup istek yeniden gelirse altın ikinci kez eklenmez. */
  odul(k, ne) {
    return this.ctx.storage.transactionSync(() => {
      this.ensure(k); const r = this.gunRow(k), no = { ...this.me(k), got: [], tekrar: true };
      let gold = 0, hediye = null;
      if (ne === "giris") {
        const g = this.gun(k).giris; if (g.al) return no;
        gold = g.gold; this.sql.exec("UPDATE gun SET seri=?, son=? WHERE k=?", g.gun, r.day, k);
        if (g.gun === LOGIN_GOLD.length) hediye = this.addReward(`giris:${k}:${r.day}`, k, "esya");      // 7. günün sürpriz hediyesi
      } else if (ne === "hep") {
        if (r.hep) return no; if (!r.g.every((x) => x.ok)) return { error: "Önce üç görevi de tamamla." };
        gold = ALL_GOLD; this.sql.exec("UPDATE gun SET hep=1 WHERE k=?", k);
      } else {
        const x = r.g.find((x) => x.id === ne); if (!x) return { error: "Bu görev yenilendi." }; if (x.al) return no; if (!x.ok) return { error: "Bu görev henüz bitmedi." };
        x.al = 1; gold = TASK_GOLD[TASKS.find((t) => t.id === ne).z]; this.sql.exec("UPDATE gun SET g=? WHERE k=?", JSON.stringify(r.g), k);
      }
      this.pay(k, gold);
      return { ...this.me(k), got: [], odul: gold, hediye };
    });
  }

  /* ---------- arkadaş karnesi ---------- */
  /** İki arkadaşın birlikte bitirdiği maçı yazar. x, y: { pid, rank, exact, points, team } */
  karneYaz(x, y) {
    const [p, q] = x.pid < y.pid ? [x, y] : [y, x], es = p.team !== undefined && p.team === q.team, aw = !es && p.rank < q.rank ? 1 : 0, bw = !es && q.rank < p.rank ? 1 : 0;
    const old = this.sql.exec("SELECT son FROM karne WHERE a=? AND b=?", p.pid, q.pid).toArray()[0], son = JSON.stringify([{ t: now(), a: p.points, b: q.points, w: aw ? "a" : bw ? "b" : es ? "takim" : "esit" }, ...(old ? parse(old.son) : [])].slice(0, 5));
    this.sql.exec("INSERT INTO karne VALUES(?,?,1,?,?,?,?,?) ON CONFLICT(a,b) DO UPDATE SET n=n+1, aw=aw+excluded.aw, bw=bw+excluded.bw, ax=ax+excluded.ax, bx=bx+excluded.bx, son=excluded.son", p.pid, q.pid, aw, bw, p.exact, q.exact, son);
  }
  /** Karneyi my oyuncusunun gözünden okur. */
  karneOku(r, my) {
    const f = r.a === my;
    return { pid: f ? r.b : r.a, n: r.n, ben: f ? r.aw : r.bw, o: f ? r.bw : r.aw, tamBen: f ? r.ax : r.bx, tamO: f ? r.bx : r.ax, son: parse(r.son).map((s) => ({ t: s.t, ben: f ? s.a : s.b, o: f ? s.b : s.a, w: s.w === "a" || s.w === "b" ? ((s.w === "a") === f ? "ben" : "o") : s.w })) };
  }

  /* ---------- telefon bildirimi ---------- */
  bildRow(k) { return this.sql.exec("SELECT davet,istek,gorev FROM bild WHERE k=?", k).toArray()[0] ?? { davet: 1, istek: 1, gorev: 0 }; }
  /** İmza anahtarı ilk istekte burada üretilir; kaynak koda ya da depoya hiç yazılmaz. */
  async pushKey(site) {
    const q = () => this.sql.exec("SELECT * FROM anahtar WHERE id=1").toArray()[0];
    if (!q()) { const n = await newKeys(); this.sql.exec("INSERT OR IGNORE INTO anahtar VALUES(1,?,?,?)", n.pub, JSON.stringify(n.jwk), site); }
    return q().pub;
  }
  abone(k, s, sil) {
    this.ensure(k);
    if (sil) this.sql.exec("DELETE FROM abone WHERE ep=? AND k=?", String(sil), k);
    if (s) {
      if (!validSub(s)) return { error: "Bu tarayıcının bildirim adresi desteklenmiyor." };
      this.sql.exec("INSERT INTO abone(ep,k,p256dh,auth,at) VALUES(?,?,?,?,?) ON CONFLICT(ep) DO UPDATE SET k=excluded.k, p256dh=excluded.p256dh, auth=excluded.auth, at=excluded.at", s.endpoint, k, s.keys.p256dh, s.keys.auth, now());
      this.sql.exec("DELETE FROM abone WHERE k=? AND ep NOT IN (SELECT ep FROM abone WHERE k=? ORDER BY at DESC LIMIT 4)", k, k);
    }
    return this.bildir(k, {});
  }
  bildir(k, b) {
    const r = this.bildRow(k); for (const x of ["davet", "istek", "gorev"]) if (typeof b[x] === "boolean") r[x] = b[x] ? 1 : 0;
    this.sql.exec("INSERT INTO bild VALUES(?,?,?,?) ON CONFLICT(k) DO UPDATE SET davet=excluded.davet, istek=excluded.istek, gorev=excluded.gorev", k, r.davet, r.istek, r.gorev);
    if (r.gorev) this.ctx.waitUntil(this.planla());
    return { davet: !!r.davet, istek: !!r.istek, gorev: !!r.gorev, cihaz: this.sql.exec("SELECT count(*) n FROM abone WHERE k=?", k).toArray()[0].n };
  }
  /** Aynı şey gap süresi içinde ikinci kez gitmez. */
  seyrek(i, gap) {
    this.sql.exec("DELETE FROM gonderi WHERE at<?", now() - 864e5);
    const r = this.sql.exec("SELECT at FROM gonderi WHERE i=?", i).toArray()[0]; if (r && now() - r.at < gap) return false;
    this.sql.exec("INSERT OR REPLACE INTO gonderi VALUES(?,?)", i, now()); return true;
  }
  /** Günde en çok 3.000 bildirim: ücretsiz sunucunun sınırlarının çok altında kalır. */
  async push(k, tur, data, opt) {
    if (!this.bildRow(k)[tur] || (tur === "gorev" && quiet(now()))) return 0;
    const subs = this.sql.exec("SELECT * FROM abone WHERE k=?", k).toArray(), key = this.sql.exec("SELECT * FROM anahtar WHERE id=1").toArray()[0]; if (!subs.length || !key) return 0;
    const day = trDay(now()); if (this.pushDay !== day) { this.pushDay = day; this.pushN = 0; } if ((this.pushN += subs.length) > 3000) return 0;
    let ok = 0;
    for (const s of subs) try { const st = await sendPush(s, data, { pub: key.pub, jwk: JSON.parse(key.jwk) }, key.site, opt); if (st === 404 || st === 410) this.sql.exec("DELETE FROM abone WHERE ep=?", s.ep); else if (st < 300) ok++; else console.warn("bildirim", new URL(s.ep).host, st); } catch (e) { console.warn("bildirim", String(e)); }
    return ok;
  }
  /** Görev hatırlatması her akşam 19.00'da, yalnızca isteyen ve görevi kalanlara gider. */
  async planla() {
    if (await this.ctx.storage.getAlarm()) return;
    const t = now(), h = Math.floor((t + 3 * 36e5) / 864e5) * 864e5 + 16 * 36e5; await this.ctx.storage.setAlarm(h > t ? h : h + 864e5);
  }
  async alarm() {
    const t = now(), day = trDay(t);
    if (!quiet(t) && trHour(t) >= 19) {
      const l = this.sql.exec("SELECT DISTINCT abone.k FROM abone JOIN bild ON bild.k=abone.k WHERE bild.gorev=1 AND abone.hat<>? LIMIT 10", day).toArray();
      for (const { k } of l) {
        this.sql.exec("UPDATE abone SET hat=? WHERE k=?", day, k);
        const g = this.gun(k), n = g.gorev.filter((x) => !x.ok).length;
        if (n || !g.giris.al) await this.push(k, "gorev", { t: "Tahmin Arenası", m: n ? `Bugün ${n} görevin kaldı. Gece yarısı yenilenecek.` : "Günlük giriş ödülün seni bekliyor.", u: "/", tag: "gorev" }, { ttl: 3 * 3600, topic: "gorev" });
      }
      if (l.length === 10) return this.ctx.storage.setAlarm(t + 60_000);          // kalanlar bir dakika sonra
    }
    if (this.sql.exec("SELECT 1 FROM bild WHERE gorev=1 LIMIT 1").toArray().length) await this.planla();
  }
  /* Bölümlerin eklendiği yerler. */
  tazele() {}
  lookEk() { return {}; }
  meEk() { return {}; }
  settled() {}
  mergeEk() {}
  who(a) { const { sv, un, av, fr, ef, photo, tac, rz, kb } = this.look(a); return { pid: a.pid, name: a.name || "İsimsiz", sv, un, av, fr, ef, photo, tac, rz, kb }; }
  dostlar(pid) { return this.sql.exec("SELECT a,b FROM friend WHERE st='dost' AND (a=? OR b=?)", pid, pid).toArray().map((r) => (r.a === pid ? r.b : r.a)); }
  byPid(pid) { return this.sql.exec("SELECT * FROM acc WHERE pid=?", pid).toArray()[0] ?? null; }
  look(a) { return { ...this.lookEk(a), sv: level(this.xp(a.k)).l, un: this.sql.exec("SELECT title FROM ek WHERE k=?", a.k).toArray()[0]?.title || null, tp: parse(a.owned).filter((x) => x.startsWith("tp")), pid: a.pid, gold: a.gold, av: a.av, fr: a.fr, ef: a.ef, photo: a.photo ? `/api/foto/${a.pid}?v=${a.pv}` : null, wins: a.wins, rewards: parse(a.rewards) }; }
  prof(k, name) { return this.look(this.ensure(k, name)); }
  me(k, name) { this.ensure(k, name); this.xp(k); this.gun(k); const a = this.row(k), e = this.ek(k); return { titles: parse(e.titles), seri: e.seri, fcode: e.fcode, puan: level(this.xp(k)), gun: this.gun(k), ...this.meEk(k, a), ...this.look(a), name: a.name, owned: [...FREE.av, "fr00", "ef00", "dn00", "dn01", ...parse(a.owned)], games: a.games, points: a.points, exact: a.exact, high: a.high, streak: a.streak, best: a.best, earned: a.earned, cats: parse(a.cats), ach: parse(a.ach) }; }
  /** Tamamlanan başarıları bir kez öder. */
  achieve(k) {
    const a = this.me(k), done = a.ach, add = ACHIEVEMENTS.filter((x) => !done.includes(x.id) && x.v(a) >= x.goal);
    if (!add.length) return [];
    const gold = add.reduce((n, x) => n + x.gold, 0);
    this.sql.exec("UPDATE acc SET ach=?, gold=gold+?, earned=earned+? WHERE k=?", JSON.stringify([...done, ...add.map((x) => x.id)]), gold, gold, k);
    return add.map((x) => x.id);
  }
  /** Jokerler altınla satılmaz; yalnızca çarktan kazanılır. Eski sürümlerin isteği burada geri çevrilir. */
  buyJoker() { return { error: "Jokerler artık satılmıyor. Çarktan kazanabilirsin." }; }

  buy(k, item) {
    const it = ITEMS.find((x) => x.id === item), a = this.ensure(k), own = parse(a.owned);
    if (!it) return { error: "Ürün bulunamadı." };
    if (it.sv) return { error: `Bu çerçeve satılmaz. ${it.sv}. seviyede kazanılır.` };
    if (it.odul && !own.includes(item)) return { error: `Bu çerçeve satılmaz. ${it.odul}.` };
    if (!it.price || own.includes(item)) return { error: "Bu ürün zaten senin." };
    if (!satista(it, now())) return { error: "Bu ürünün satışı bitti." };
    if (a.gold < it.price) return { error: `Altının yetmiyor. ${it.price - a.gold} altın daha gerekli.` };
    own.push(item);
    if (it.kind === "tp" || it.kind === "dn") { this.sql.exec("UPDATE acc SET gold=gold-?, owned=? WHERE k=?", it.price, JSON.stringify(own), k); if (it.kind === "dn") this.dansSec(k, item); }
    else this.sql.exec(`UPDATE acc SET gold=gold-?, owned=?, ${it.kind}=?${it.kind === "av" ? ", photo=NULL" : ""} WHERE k=?`, it.price, JSON.stringify(own), item, k);
    const got = this.achieve(k);
    if (got.includes("set_yilbasi")) got.push(...this.grant(k, ["yilbasi"]));
    return { ...this.me(k), got };
  }
  equip(k, item) {
    const it = ITEMS.find((x) => x.id === item), a = this.ensure(k);
    if (!it || it.kind === "tp" || ((it.price || it.sv || it.odul) && !parse(a.owned).includes(item))) return { error: it?.sv ? `Bu çerçeve ${it.sv}. seviyede açılır.` : "Önce bu ürünü almalısın." };
    if (it.kind === "dn") this.dansSec(k, item); else this.sql.exec(`UPDATE acc SET ${it.kind}=?${it.kind === "av" ? ", photo=NULL" : ""} WHERE k=?`, item, k);
    return this.me(k);
  }
  setPhoto(k, data) {
    this.ensure(k);
    if (data !== null && !(typeof data === "string" && data.length < 60_000 && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(data))) return { error: "Bu fotoğraf kullanılamadı." };
    this.sql.exec("UPDATE acc SET photo=?, pv=pv+1 WHERE k=?", data, k);
    return this.me(k);
  }
  photo(pid) { return this.sql.exec("SELECT photo FROM acc WHERE pid=?", pid).toArray()[0]?.photo ?? null; }

  once(g) { if (this.sql.exec("SELECT 1 FROM done WHERE g=?", g).toArray().length) return false; this.sql.exec("INSERT INTO done VALUES(?,?)", g, now()); this.sql.exec("DELETE FROM done WHERE at<?", now() - 7 * 864e5); return true; }
  /** Bahisler birlikte düşülür: birinin altını yetmezse hiçbirinden düşülmez. */
  takeBets(g, rows) {
    return this.ctx.storage.transactionSync(() => {
      const short = rows.filter(([k, bet]) => this.ensure(k).gold < bet).map(([k]) => k);
      if (short.length) return { short };
      if (this.once("bet:" + g)) for (const [k, bet] of rows) if (bet) this.sql.exec("UPDATE acc SET gold=gold-? WHERE k=?", bet, k);
      return { ok: true };
    });
  }
  settle(g, rows) {
    return this.ctx.storage.transactionSync(() => {
      if (!this.once("pay:" + g)) return false;
      const got = {}, dost = {};
      // Karne ve seviye yalnızca en az iki gerçek oyunculu, en az 5 soruluk, bitmiş maçlarda işler.
      const ana = rows.filter((x) => x.count && x.real && x.rank !== undefined && !x.k.includes("|")).map((x) => ({ ...x, pid: this.ensure(x.k).pid }));
      ana.forEach((x, i) => ana.slice(i + 1).forEach((y) => { if (x.k !== y.k && this.isDost(x.pid, y.pid)) { dost[x.k] = dost[y.k] = 1; this.karneYaz(x, y); } }));
      for (const x of rows) {
        this.ensure(x.k); this.xp(x.k);
        const a = this.ensure(x.k), streak = x.count ? (x.win ? a.streak + 1 : 0) : a.streak, cats = [...new Set([...parse(a.cats), ...x.cats])];
        this.sql.exec("UPDATE acc SET gold=gold+?, games=games+?, wins=wins+?, points=points+?, exact=exact+?, seen=?, high=max(high,?), streak=?, best=max(best,?), earned=earned+?, cats=? WHERE k=?",
          x.pay, x.count, x.win, x.points, x.exact, now(), x.points, streak, streak, Math.max(0, x.pay - x.bet), JSON.stringify(cats), x.k);
        if (x.count) got[x.k] = this.achieve(x.k);
        if (x.count && x.real) {
          const s = x.win ? this.ek(x.k).seri + 1 : 0; this.ek(x.k); this.sql.exec("UPDATE ek SET seri=? WHERE k=?", s, x.k);
          got[x.k].push(...this.grant(x.k, [s >= 3 && "firtina", s >= 5 && "yenilmez", s >= 10 && "efsane", x.exact >= 3 && "kahin", x.exact >= 5 && "zihin"].filter(Boolean)));
          if (x.rank !== undefined) {
            const bit = this.progress(x.k, { mac: 1, kazan: x.win, tam: x.exact, puan: x.points, resim: x.resim, dost: dost[x.k] ?? 0 });
            got[x.k].push(...bit.map((t) => "gorev:" + t), ...this.addXp(x.k, XP.mac + x.win * XP.birinci + x.exact * XP.tam + bit.length * XP.gorev));
          }
        }
      }
      this.settled(rows, got, ana);
      return got;
    });
  }
  addReward(g, k, prize) { return this.ctx.storage.transactionSync(() => { if (!REWARDS[prize] || !this.once("spin:" + g)) return false; const l = parse(this.ensure(k).rewards); l.push(prize); this.sql.exec("UPDATE acc SET rewards=? WHERE k=?", JSON.stringify(l.slice(-60)), k); return true; }); }
  takeReward(k, prize) { const l = parse(this.ensure(k).rewards), i = l.indexOf(prize); if (i < 0) return false; l.splice(i, 1); this.sql.exec("UPDATE acc SET rewards=? WHERE k=?", JSON.stringify(l), k); return true; }

  /** Ana sayfadaki açık oda listesi. info boşsa oda listeden çıkar. */
  listRoom(code, info) {
    if (!info) this.sql.exec("DELETE FROM rooms WHERE code=?", code);
    else this.sql.exec("INSERT OR REPLACE INTO rooms VALUES(?,?,?,?,?,?)", code, info.title, info.n, info.phase, JSON.stringify(info.look), now());
  }
  rooms() { return this.sql.exec("SELECT * FROM rooms WHERE at>? ORDER BY phase='lobby' DESC, at DESC LIMIT 30", now() - 6 * 36e5).toArray().map((r) => ({ code: r.code, title: r.title, n: r.n, phase: r.phase, look: parse(r.look) })); }

  /* ---------- arkadaşlar ---------- */
  /** st: iste (a, b'ye istek attı), dost, engel (a, b'yi engelledi). Dostluk tek satırdır. */
  friends(k, b) {
    const me = this.ensure(k, b.name), my = me.pid, act = String(b.act ?? ""), t = now(), q = (s, ...v) => this.sql.exec(s, ...v).toArray();
    this.pres ??= new Map();
    if ("room" in b) this.pres.set(my, { at: t, room: /^[A-Z]{4}$/.test(b.room ?? "") ? b.room : null });
    const rel = (x) => q("SELECT * FROM friend WHERE (a=? AND b=?) OR (a=? AND b=?)", my, x, x, my);
    const count = () => q("SELECT count(*) n FROM friend WHERE (a=? OR b=?) AND st<>'engel'", my, my)[0].n;
    if (act === "ekle") {
      const o = b.code ? q("SELECT acc.* FROM ek JOIN acc ON acc.k=ek.k WHERE fcode=?", String(b.code).toUpperCase())[0] : q("SELECT * FROM acc WHERE pid=?", String(b.pid))[0];
      if (!o || o.k.includes("|")) return { error: "Bu kodla bir oyuncu bulunamadı." };
      if (o.pid === my) return { error: "Bu senin kodun. Arkadaşınınkini yaz." };
      const l = rel(o.pid);
      if (l.some((x) => x.st === "engel")) return { error: "Bu oyuncuya istek gönderilemiyor." };
      if (l.some((x) => x.st === "dost")) return { error: `${o.name || "Bu oyuncu"} zaten arkadaşın.` };
      if (l.some((x) => x.a === my)) return { error: "İsteğin daha önce gönderildi, cevap bekleniyor." };
      if (l.length) this.sql.exec("UPDATE friend SET st='dost', at=? WHERE a=? AND b=?", t, o.pid, my);
      else if (count() >= 100) return { error: "Arkadaş listen dolu." };
      else this.sql.exec("INSERT INTO friend VALUES(?,?,'iste',?)", my, o.pid, t);
      if (!l.length && this.seyrek(`i:${my}:${o.pid}`, 6e5)) this.ctx.waitUntil(this.push(o.k, "istek", { t: "Yeni arkadaşlık isteği", m: `${me.name || "Bir oyuncu"} seni arkadaş olarak ekledi.`, u: "/arkadas", tag: "istek" }, { ttl: 864e5 / 1000 }));
      return { ...this.friends(k, {}), msg: l.length ? `${o.name} artık arkadaşın.` : `${o.name || "Oyuncu"} için istek gönderildi.` };
    }
    const x = String(b.pid ?? "");
    if (act === "kabul") this.sql.exec("UPDATE friend SET st='dost', at=? WHERE a=? AND b=? AND st='iste'", t, x, my);
    if (act === "sil") this.sql.exec("DELETE FROM friend WHERE ((a=? AND b=?) OR (a=? AND b=?)) AND st<>'engel'", my, x, x, my);
    if (act === "engelle" && x && x !== my) { this.sql.exec("DELETE FROM friend WHERE a=? AND b=?", my, x); this.sql.exec("DELETE FROM friend WHERE a=? AND b=? AND st<>'engel'", x, my); this.sql.exec("INSERT INTO friend VALUES(?,?,'engel',?)", my, x, t); }
    if (act === "ac") this.sql.exec("DELETE FROM friend WHERE a=? AND b=? AND st='engel'", my, x);
    let bildirim;
    if (act === "davet") {
      if (!/^([KTPH]:)?[A-Z]{4}$/.test(b.room ?? "")) return { error: "Önce bir odaya gir." }; const kz = b.room[1] === ":", tn = b.room[0] === "T" && kz, pr = b.room[0] === "P" && kz, kh = b.room[0] === "H" && kz;
      if (!rel(x).some((r) => r.st === "dost")) return { error: "Yalnızca arkadaşlarını çağırabilirsin." };
      this.sql.exec("INSERT OR REPLACE INTO davet VALUES(?,?,?,?)", x, my, b.room, t);
      const o = q("SELECT k FROM acc WHERE pid=?", x)[0];
      if (o && this.bildRow(o.k).davet && q("SELECT 1 FROM abone WHERE k=? LIMIT 1", o.k).length) bildirim = this.seyrek(`d:${my}:${x}`, 6e5) ? "gitti" : "bekle";
      if (bildirim === "gitti") this.ctx.waitUntil(this.push(o.k, "davet", { t: `${me.name || "Arkadaşın"} seni ${kh ? "Kahvehane masasına" : pr ? "Parti Oyunları odasına" : tn ? "Kızma Birader turnuvasına" : kz ? "Kızma Birader masasına" : "odasına"} çağırıyor`, m: kz && !pr ? "Dokun, masaya otur." : "Dokun, odaya gir.", u: kh ? `/kahve/?o=${b.room.slice(2)}` : pr ? `/parti/?o=${b.room.slice(2)}` : kz ? `/kizma/?${tn ? "t" : "o"}=${b.room.slice(2)}` : "/o/" + b.room, tag: "davet" }, { ttl: 600, topic: "davet" }));
    }
    if (act === "karne") {
      if (!rel(x).some((r) => r.st === "dost")) return { error: "Karne yalnızca arkadaşlar arasında görünür." };
      const r = q("SELECT * FROM karne WHERE a=? AND b=?", ...[my, x].sort())[0];
      return { karne: r ? this.karneOku(r, my) : { pid: x, n: 0, ben: 0, o: 0, tamBen: 0, tamO: 0, son: [] } };
    }
    if (act === "gordu") this.sql.exec("DELETE FROM davet WHERE too=?", my);
    this.sql.exec("DELETE FROM davet WHERE at<?", t - 6e5);
    const who = (pid) => { const a = q("SELECT * FROM acc WHERE pid=?", pid)[0]; if (!a) return null; return this.who(a); };
    const all = q("SELECT * FROM friend WHERE a=? OR b=? ORDER BY at DESC", my, my), of = (f) => all.filter(f).map((r) => who(r.a === my ? r.b : r.a)).filter(Boolean);
    const list = of((r) => r.st === "dost").map((f) => { const p = this.pres.get(f.pid), on = !!p && t - p.at < 75e3; const o = q("SELECT k FROM acc WHERE pid=?", f.pid)[0]; return { ...f, on, room: on ? p.room : null, bil: !on && !!this.bildRow(o.k).davet && q("SELECT 1 FROM abone WHERE k=? LIMIT 1", o.k).length > 0 }; }).sort((a, c) => c.on - a.on || a.name.localeCompare(c.name, "tr"));
    // En çok oynadığın, en zorlu rakibin, en çok yendiğin: yalnızca şu anki arkadaşlar arasından.
    const kr = q("SELECT * FROM karne WHERE a=? OR b=?", my, my).map((r) => this.karneOku(r, my)).filter((r) => list.some((f) => f.pid === r.pid)), en = (f) => { const r = kr.filter((r) => r[f] > 0).sort((a, c) => c[f] - a[f] || c.n - a.n)[0]; return r ? { pid: r.pid, n: r[f] } : null; };
    return { bildirim, en: { cok: en("n"), zor: en("o"), yen: en("ben") }, code: this.ek(k).fcode, list, gelen: of((r) => r.st === "iste" && r.b === my), giden: of((r) => r.st === "iste" && r.a === my), engel: of((r) => r.st === "engel" && r.a === my), davet: q("SELECT * FROM davet WHERE too=?", my).map((d) => ({ ...who(d.frm), room: d.room })).filter((d) => d.pid) };
  }

  board() {
    const q = (o) => this.sql.exec(`SELECT * FROM acc WHERE name<>'' AND games>0 ORDER BY ${o} LIMIT 30`).toArray().map((a) => ({ ...this.look(a), rewards: undefined, name: a.name, games: a.games, points: a.points }));
    return { gold: q("gold DESC, wins DESC"), wins: q("wins DESC, points DESC") };
  }
  /** Hesabı başka cihaza taşımak için 15 dakika geçerli, tek kullanımlık kod. */
  moveCode(k) { this.ensure(k); this.sql.exec("DELETE FROM move WHERE exp<? OR k=?", now(), k); const code = id(8, "ABCDEFGHJKLMNPRSTUVYZ23456789"); this.sql.exec("INSERT INTO move VALUES(?,?,?)", code, k, now() + 9e5); return code; }
  /** Bilgisayar oyunundaki işlemleri hesaba işler. Her işlemin kimliği vardır; bağlantı kopup yeniden gelse de bir kez sayılır. */
  pcSync(k, name, ops) {
    return this.ctx.storage.transactionSync(() => {
      const a0 = this.ensure(k), no = []; if (name && !a0.name) this.sql.exec("UPDATE acc SET name=? WHERE k=?", name, k);
      this.sql.exec("INSERT OR IGNORE INTO pc(k) VALUES(?)", k);
      const day = new Date(now() + 3 * 36e5).toISOString().slice(0, 10);
      this.sql.exec("UPDATE pc SET day=?, got=0, wins=0 WHERE k=? AND day<>?", day, k, day);
      const lim = () => this.sql.exec("SELECT * FROM pc WHERE k=?", k).toArray()[0];
      const pay = (n) => { const g = Math.max(0, Math.min(n, PC_DAY - lim().got)); this.sql.exec("UPDATE pc SET got=got+? WHERE k=?", g, k); return g; };
      const setBag = (l) => this.sql.exec("UPDATE acc SET rewards=? WHERE k=?", JSON.stringify(l.slice(-60)), k);
      const int = (v, max) => (Number.isInteger(v) ? Math.max(0, Math.min(max, v)) : 0);
      for (const o of ops) {
        if (!o || typeof o.id !== "string" || !/^[a-f0-9]{32}$/.test(o.id)) continue;
        if (!this.once(`pc:${k}:${o.id}`)) continue;
        let r = null;
        if (o.t === "al") r = this.buy(k, String(o.item));
        else if (o.t === "kusan") r = this.equip(k, String(o.item));
        else if (o.t === "jal") r = this.buyJoker(k, String(o.item));
        else if (o.t === "jkul") { if (!this.takeReward(k, String(o.item))) r = { error: "Bu joker daha önce kullanılmış." }; }
        else if (o.t === "jkaz") { if (REWARDS[o.item] && lim().wins < 30) { this.sql.exec("UPDATE pc SET wins=wins+1 WHERE k=?", k); setBag([...parse(this.row(k).rewards), o.item]); } }
        else if (o.t === "mac") {
          const bet = int(o.bet, 200), win = int(o.pay, bet ? Math.round(bet * 2.5) : 50), net = win - bet;
          const d = net > 0 ? pay(net) : net;
          this.sql.exec("UPDATE acc SET gold=max(0,gold+?), earned=earned+?, seen=? WHERE k=?", d, Math.max(0, d), now(), k);
        } else if (o.t === "aktar" && !lim().imp) {
          // Bilgisayarda birikenler hesaba bir kez taşınır.
          const a = this.row(k), fresh = !a.games && a.gold === START_GOLD && a.owned === "[]", gold = int(o.gold, 20000);
          const owned = [...new Set([...parse(a.owned), ...(Array.isArray(o.owned) ? o.owned : []).filter((x) => ITEMS.some((i) => i.id === x && i.price))])];
          const sets = (Array.isArray(o.sets) ? o.sets : []).map((s) => "set_" + s).filter((s) => ACHIEVEMENTS.some((x) => x.id === s));
          this.sql.exec("UPDATE acc SET gold=?, owned=?, ach=? WHERE k=?", fresh ? gold : a.gold + Math.max(0, gold - START_GOLD), JSON.stringify(owned), JSON.stringify([...new Set([...parse(a.ach), ...sets])]), k);
          setBag([...parse(a.rewards), ...(Array.isArray(o.bag) ? o.bag : []).filter((x) => REWARDS[x]).slice(0, 40)]);
          if (fresh) for (const x of Array.isArray(o.wear) ? o.wear.slice(0, 3) : []) this.equip(k, String(x));
          this.sql.exec("UPDATE pc SET imp=1 WHERE k=?", k); this.achieve(k);
        }
        if (r?.error) no.push({ id: o.id, error: r.error });
      }
      return { ...this.me(k), no };
    });
  }
  /** İki hesabı birleştirir: from hesabındakiler to hesabına geçer, from boşalır. Başlangıç altını iki kez sayılmaz, bakiye büyük olanın altına da inmez. */
  merge(from, to) {
    if (from === to) return;
    this.ctx.storage.transactionSync(() => {
      if (!this.row(from) || !this.row(to)) return;
      const xp = this.xp(from), ga = this.gunRow(from), gb = this.gunRow(to); this.xp(to);
      const a = this.row(from), b = this.row(to);
      const u = (f) => JSON.stringify([...new Set([...parse(b[f]), ...parse(a[f])])]);
      this.sql.exec(`UPDATE acc SET gold=gold+?, owned=?, cats=?, ach=?, rewards=?, games=games+?, wins=wins+?, points=points+?, exact=exact+?, earned=earned+?, high=max(high,?), best=max(best,?) WHERE k=?`,
        a.gold - Math.min(START_GOLD, a.gold, b.gold), u("owned"), u("cats"), u("ach"), JSON.stringify([...parse(b.rewards), ...parse(a.rewards)].slice(-60)), a.games, a.wins, a.points, a.exact, a.earned, a.high, a.best, to);
      // Hedefte ücretsiz görünüm varsa satın alınmış olan korunur.
      const price = (x) => { const i = ITEMS.find((i) => i.id === x); return i?.price || i?.sv || (i?.odul ? 1 : 0); };
      for (const c of ["av", "fr", "ef"]) if (!price(b[c]) && price(a[c])) this.sql.exec(`UPDATE acc SET ${c}=? WHERE k=?`, a[c], to);
      this.sql.exec("UPDATE acc SET gold=0, owned='[]', cats='[]', rewards='[]', games=0, wins=0, points=0, exact=0, earned=0, high=0, best=0, streak=0, name='', av=?, fr='fr00', ef='ef00', photo=NULL WHERE k=?", FREE.av[0], from);
      // Seviye puanları toplanır. Günün ödülü iki hesapta ayrı ayrı alınamasın diye daha ilerideki gün kaydı kalır.
      this.sql.exec("UPDATE sev SET xp=xp+? WHERE k=?", xp, to); this.sql.exec("UPDATE sev SET xp=0 WHERE k=?", from); this.frames(to, level(this.xp(to)).l);
      const w = (g) => g.g.filter((x) => x.al).length * 100 + g.hep * 100 + g.g.filter((x) => x.ok).length * 10 + g.g.reduce((n, x) => n + x.v, 0), g = w(ga) > w(gb) ? ga : gb, s = ga.son > gb.son || (ga.son === gb.son && ga.seri > gb.seri) ? ga : gb;
      this.sql.exec("UPDATE gun SET g=?, hep=?, seri=?, son=? WHERE k=?", JSON.stringify(g.g), g.hep, s.seri, s.son, to);
      this.sql.exec("UPDATE abone SET k=? WHERE k=?", to, from); this.sql.exec("INSERT OR IGNORE INTO bild SELECT ?,davet,istek,gorev FROM bild WHERE k=?", to, from); this.sql.exec("DELETE FROM bild WHERE k=?", from);
      for (const r of this.sql.exec("SELECT * FROM karne WHERE a=? OR b=?", a.pid, a.pid).toArray()) {
        this.sql.exec("DELETE FROM karne WHERE a=? AND b=?", r.a, r.b); const o = this.karneOku(r, a.pid); if (o.pid === b.pid) continue;
        const [x, y] = [b.pid, o.pid].sort(), f = x === b.pid, e = this.sql.exec("SELECT * FROM karne WHERE a=? AND b=?", x, y).toArray()[0], v = f ? [o.ben, o.o, o.tamBen, o.tamO] : [o.o, o.ben, o.tamO, o.tamBen];
        const son = [...(e ? parse(e.son) : []), ...o.son.map((s) => ({ t: s.t, a: f ? s.ben : s.o, b: f ? s.o : s.ben, w: s.w === "ben" ? (f ? "a" : "b") : s.w === "o" ? (f ? "b" : "a") : s.w }))].sort((m, n) => n.t - m.t).slice(0, 5);
        this.sql.exec("INSERT OR REPLACE INTO karne VALUES(?,?,?,?,?,?,?,?)", x, y, o.n + (e?.n ?? 0), v[0] + (e?.aw ?? 0), v[1] + (e?.bw ?? 0), v[2] + (e?.ax ?? 0), v[3] + (e?.bx ?? 0), JSON.stringify(son));
      }
      this.mergeEk(from, to, a, b);
      const t = parse(this.ek(from).titles), had = this.ek(to).title; if (t.length) { this.grant(to, t); if (had) this.sql.exec("UPDATE ek SET title=? WHERE k=?", had, to); }
      this.sql.exec("DELETE FROM friend WHERE (a=? AND b=?) OR (a=? AND b=?)", a.pid, b.pid, b.pid, a.pid);
      this.sql.exec("UPDATE OR IGNORE friend SET a=? WHERE a=?", b.pid, a.pid); this.sql.exec("UPDATE OR IGNORE friend SET b=? WHERE b=?", b.pid, a.pid);
      this.sql.exec("DELETE FROM friend WHERE a=? OR b=?", a.pid, a.pid);
      if (this.sql.exec("SELECT imp FROM pc WHERE k=?", from).toArray()[0]?.imp) this.sql.exec("INSERT INTO pc(k,imp) VALUES(?,1) ON CONFLICT(k) DO UPDATE SET imp=1", to);
    });
  }
  redeem(code) { const m = this.sql.exec("SELECT k FROM move WHERE code=? AND exp>?", code, now()).toArray()[0]; if (!m) return null; this.sql.exec("DELETE FROM move WHERE code=?", code); return m.k; }
}

/** Hesabın bölümleri ayrı dosyalardadır; hepsi aynı veritabanını kullanır. */
export class Arena extends Yedek(KahveHesap(PartiHesap(KizmaEk(KizmaHesap(Gece(Sezon(Giris(Ozel(Kulup(Duello(Paket(Lig(Cekirdek))))))))))))) {}
