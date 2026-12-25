import { DurableObject } from "cloudflare:workers";
import { ITEMS, FREE, JOKERS, ACHIEVEMENTS } from "../public/catalog.js";
import { REWARDS } from "./engine.js";

const START_GOLD = 200;
const now = () => Date.now();
const id = (n, abc = "abcdefghjkmnpqrstuvwxyz23456789") => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => abc[b % abc.length]).join("");
const parse = (s) => { try { return JSON.parse(s); } catch { return []; } };

/** Kalıcı oyuncu hesapları: altın, envanter, ödüller, istatistik. Tek örnek ("main") çalışır. */
export class Arena extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS acc(k TEXT PRIMARY KEY, pid TEXT UNIQUE, name TEXT, gold INTEGER, av TEXT, fr TEXT, ef TEXT, owned TEXT, rewards TEXT,
      games INTEGER DEFAULT 0, wins INTEGER DEFAULT 0, points INTEGER DEFAULT 0, exact INTEGER DEFAULT 0, photo TEXT, pv INTEGER DEFAULT 0, seen INTEGER, high INTEGER DEFAULT 0, streak INTEGER DEFAULT 0, best INTEGER DEFAULT 0, earned INTEGER DEFAULT 0, cats TEXT DEFAULT '[]', ach TEXT DEFAULT '[]', fresh TEXT DEFAULT '[]');
      CREATE TABLE IF NOT EXISTS done(g TEXT PRIMARY KEY, at INTEGER);
      CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, title TEXT, n INTEGER, phase TEXT, look TEXT, at INTEGER);
      CREATE TABLE IF NOT EXISTS move(code TEXT PRIMARY KEY, k TEXT, exp INTEGER);`);
    // Yayın denemelerinden kalan hesaplar. Gerçek cihaz kimlikleri "test_" ile başlamaz.
    this.sql.exec("DELETE FROM acc WHERE substr(k,1,5)='test_'");
  }
  row(k) { return this.sql.exec("SELECT * FROM acc WHERE k=?", k).toArray()[0] ?? null; }
  ensure(k, name) {
    let a = this.row(k);
    if (!a) {
      const av = FREE.av[crypto.getRandomValues(new Uint8Array(1))[0] % FREE.av.length];
      this.sql.exec("INSERT INTO acc(k,pid,name,gold,av,fr,ef,owned,rewards,seen) VALUES(?,?,?,?,?,?,?,?,?,?)", k, id(12), name ?? "", START_GOLD, av, "fr00", "ef00", "[]", "[]", now());
      a = this.row(k);
    } else if (name && name !== a.name) { this.sql.exec("UPDATE acc SET name=?, seen=? WHERE k=?", name, now(), k); a.name = name; }
    return a;
  }
  look(a) { return { pid: a.pid, gold: a.gold, av: a.av, fr: a.fr, ef: a.ef, photo: a.photo ? `/api/foto/${a.pid}?v=${a.pv}` : null, wins: a.wins, rewards: parse(a.rewards) }; }
  prof(k, name) { return this.look(this.ensure(k, name)); }
  me(k, name) { const a = this.ensure(k, name); return { ...this.look(a), name: a.name, owned: [...FREE.av, "fr00", "ef00", ...parse(a.owned)], games: a.games, points: a.points, exact: a.exact, high: a.high, streak: a.streak, best: a.best, earned: a.earned, cats: parse(a.cats), ach: parse(a.ach) }; }
  /** Tamamlanan başarıları bir kez öder. */
  achieve(k) {
    const a = this.me(k), done = a.ach, add = ACHIEVEMENTS.filter((x) => !done.includes(x.id) && x.v(a) >= x.goal);
    if (!add.length) return [];
    const gold = add.reduce((n, x) => n + x.gold, 0);
    this.sql.exec("UPDATE acc SET ach=?, gold=gold+?, earned=earned+? WHERE k=?", JSON.stringify([...done, ...add.map((x) => x.id)]), gold, gold, k);
    return add.map((x) => x.id);
  }
  buyJoker(k, j) {
    const it = JOKERS.find((x) => x.k === j), a = this.ensure(k), l = parse(a.rewards);
    if (!it) return { error: "Ürün bulunamadı." };
    if (a.gold < it.price) return { error: `Altının yetmiyor. ${it.price - a.gold} altın daha gerekli.` };
    if (l.length >= 40) return { error: "Çantan dolu. Önce elindekileri kullan." };
    l.push(j);
    this.sql.exec("UPDATE acc SET gold=gold-?, rewards=? WHERE k=?", it.price, JSON.stringify(l), k);
    return this.me(k);
  }

  buy(k, item) {
    const it = ITEMS.find((x) => x.id === item), a = this.ensure(k), own = parse(a.owned);
    if (!it) return { error: "Ürün bulunamadı." };
    if (!it.price || own.includes(item)) return { error: "Bu ürün zaten senin." };
    if (a.gold < it.price) return { error: `Altının yetmiyor. ${it.price - a.gold} altın daha gerekli.` };
    own.push(item);
    this.sql.exec(`UPDATE acc SET gold=gold-?, owned=?, ${it.kind}=?${it.kind === "av" ? ", photo=NULL" : ""} WHERE k=?`, it.price, JSON.stringify(own), item, k);
    const got = this.achieve(k);
    return { ...this.me(k), got };
  }
  equip(k, item) {
    const it = ITEMS.find((x) => x.id === item), a = this.ensure(k);
    if (!it || (it.price && !parse(a.owned).includes(item))) return { error: "Önce bu ürünü almalısın." };
    this.sql.exec(`UPDATE acc SET ${it.kind}=?${it.kind === "av" ? ", photo=NULL" : ""} WHERE k=?`, item, k);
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
      const got = {};
      for (const x of rows) {
        const a = this.ensure(x.k), streak = x.count ? (x.win ? a.streak + 1 : 0) : a.streak, cats = [...new Set([...parse(a.cats), ...x.cats])];
        this.sql.exec("UPDATE acc SET gold=gold+?, games=games+?, wins=wins+?, points=points+?, exact=exact+?, seen=?, high=max(high,?), streak=?, best=max(best,?), earned=earned+?, cats=? WHERE k=?",
          x.pay, x.count, x.win, x.points, x.exact, now(), x.points, streak, streak, Math.max(0, x.pay - x.bet), JSON.stringify(cats), x.k);
        if (x.count) got[x.k] = this.achieve(x.k);
      }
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

  board() {
    const q = (o) => this.sql.exec(`SELECT * FROM acc WHERE name<>'' AND games>0 ORDER BY ${o} LIMIT 30`).toArray().map((a) => ({ ...this.look(a), rewards: undefined, name: a.name, games: a.games, points: a.points }));
    return { gold: q("gold DESC, wins DESC"), wins: q("wins DESC, points DESC") };
  }
  /** Hesabı başka cihaza taşımak için 15 dakika geçerli, tek kullanımlık kod. */
  moveCode(k) { this.ensure(k); this.sql.exec("DELETE FROM move WHERE exp<? OR k=?", now(), k); const code = id(8, "ABCDEFGHJKLMNPRSTUVYZ23456789"); this.sql.exec("INSERT INTO move VALUES(?,?,?)", code, k, now() + 9e5); return code; }
  redeem(code) { const m = this.sql.exec("SELECT k FROM move WHERE code=? AND exp>?", code, now()).toArray()[0]; if (!m) return null; this.sql.exec("DELETE FROM move WHERE code=?", code); return m.k; }
}
