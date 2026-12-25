import { DurableObject } from "cloudflare:workers";
import { ITEMS, FREE, JOKERS, ACHIEVEMENTS, TITLES } from "../public/catalog.js";
import { REWARDS } from "./engine.js";

const START_GOLD = 200;
const PC_DAY = 3000;                                   // bilgisayar oyunundan günde en çok bu kadar altın hesaba geçer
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
      CREATE TABLE IF NOT EXISTS pc(k TEXT PRIMARY KEY, imp INTEGER DEFAULT 0, day TEXT DEFAULT '', got INTEGER DEFAULT 0, wins INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS ek(k TEXT PRIMARY KEY, titles TEXT DEFAULT '[]', title TEXT, seri INTEGER DEFAULT 0, fcode TEXT UNIQUE);
      CREATE TABLE IF NOT EXISTS friend(a TEXT, b TEXT, st TEXT, at INTEGER, PRIMARY KEY(a,b));
      CREATE TABLE IF NOT EXISTS davet(too TEXT, frm TEXT, room TEXT, at INTEGER, PRIMARY KEY(too,frm));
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
  look(a) { return { un: this.sql.exec("SELECT title FROM ek WHERE k=?", a.k).toArray()[0]?.title || null, tp: parse(a.owned).filter((x) => x.startsWith("tp")), pid: a.pid, gold: a.gold, av: a.av, fr: a.fr, ef: a.ef, photo: a.photo ? `/api/foto/${a.pid}?v=${a.pv}` : null, wins: a.wins, rewards: parse(a.rewards) }; }
  prof(k, name) { return this.look(this.ensure(k, name)); }
  me(k, name) { const a = this.ensure(k, name), e = this.ek(k); return { titles: parse(e.titles), seri: e.seri, fcode: e.fcode, ...this.look(a), name: a.name, owned: [...FREE.av, "fr00", "ef00", ...parse(a.owned)], games: a.games, points: a.points, exact: a.exact, high: a.high, streak: a.streak, best: a.best, earned: a.earned, cats: parse(a.cats), ach: parse(a.ach) }; }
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
    if (it.until && now() > it.until) return { error: "Bu ürünün satışı bitti." };
    if (a.gold < it.price) return { error: `Altının yetmiyor. ${it.price - a.gold} altın daha gerekli.` };
    own.push(item);
    if (it.kind === "tp") this.sql.exec("UPDATE acc SET gold=gold-?, owned=? WHERE k=?", it.price, JSON.stringify(own), k);
    else this.sql.exec(`UPDATE acc SET gold=gold-?, owned=?, ${it.kind}=?${it.kind === "av" ? ", photo=NULL" : ""} WHERE k=?`, it.price, JSON.stringify(own), item, k);
    const got = this.achieve(k);
    if (got.includes("set_yilbasi")) got.push(...this.grant(k, ["yilbasi"]));
    return { ...this.me(k), got };
  }
  equip(k, item) {
    const it = ITEMS.find((x) => x.id === item), a = this.ensure(k);
    if (!it || it.kind === "tp" || (it.price && !parse(a.owned).includes(item))) return { error: "Önce bu ürünü almalısın." };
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
        if (x.count && x.real) {
          const s = x.win ? this.ek(x.k).seri + 1 : 0; this.ek(x.k); this.sql.exec("UPDATE ek SET seri=? WHERE k=?", s, x.k);
          got[x.k].push(...this.grant(x.k, [s >= 3 && "firtina", s >= 5 && "yenilmez", s >= 10 && "efsane", x.exact >= 3 && "kahin", x.exact >= 5 && "zihin"].filter(Boolean)));
        }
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
      return { ...this.friends(k, {}), msg: l.length ? `${o.name} artık arkadaşın.` : `${o.name || "Oyuncu"} için istek gönderildi.` };
    }
    const x = String(b.pid ?? "");
    if (act === "kabul") this.sql.exec("UPDATE friend SET st='dost', at=? WHERE a=? AND b=? AND st='iste'", t, x, my);
    if (act === "sil") this.sql.exec("DELETE FROM friend WHERE ((a=? AND b=?) OR (a=? AND b=?)) AND st<>'engel'", my, x, x, my);
    if (act === "engelle" && x && x !== my) { this.sql.exec("DELETE FROM friend WHERE a=? AND b=?", my, x); this.sql.exec("DELETE FROM friend WHERE a=? AND b=? AND st<>'engel'", x, my); this.sql.exec("INSERT INTO friend VALUES(?,?,'engel',?)", my, x, t); }
    if (act === "ac") this.sql.exec("DELETE FROM friend WHERE a=? AND b=? AND st='engel'", my, x);
    if (act === "davet") {
      if (!/^[A-Z]{4}$/.test(b.room ?? "")) return { error: "Önce bir odaya gir." };
      if (!rel(x).some((r) => r.st === "dost")) return { error: "Yalnızca arkadaşlarını çağırabilirsin." };
      this.sql.exec("INSERT OR REPLACE INTO davet VALUES(?,?,?,?)", x, my, b.room, t);
    }
    if (act === "gordu") this.sql.exec("DELETE FROM davet WHERE too=?", my);
    this.sql.exec("DELETE FROM davet WHERE at<?", t - 6e5);
    const who = (pid) => { const a = q("SELECT * FROM acc WHERE pid=?", pid)[0]; if (!a) return null; const { un, av, fr, ef, photo } = this.look(a); return { pid, name: a.name || "İsimsiz", un, av, fr, ef, photo }; };
    const all = q("SELECT * FROM friend WHERE a=? OR b=? ORDER BY at DESC", my, my), of = (f) => all.filter(f).map((r) => who(r.a === my ? r.b : r.a)).filter(Boolean);
    const list = of((r) => r.st === "dost").map((f) => { const p = this.pres.get(f.pid), on = !!p && t - p.at < 75e3; return { ...f, on, room: on ? p.room : null }; }).sort((a, c) => c.on - a.on || a.name.localeCompare(c.name, "tr"));
    return { code: this.ek(k).fcode, list, gelen: of((r) => r.st === "iste" && r.b === my), giden: of((r) => r.st === "iste" && r.a === my), engel: of((r) => r.st === "engel" && r.a === my), davet: q("SELECT * FROM davet WHERE too=?", my).map((d) => ({ ...who(d.frm), room: d.room })).filter((d) => d.pid) };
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
      const a = this.row(from), b = this.row(to); if (!a || !b) return;
      const u = (f) => JSON.stringify([...new Set([...parse(b[f]), ...parse(a[f])])]);
      this.sql.exec(`UPDATE acc SET gold=gold+?, owned=?, cats=?, ach=?, rewards=?, games=games+?, wins=wins+?, points=points+?, exact=exact+?, earned=earned+?, high=max(high,?), best=max(best,?) WHERE k=?`,
        a.gold - Math.min(START_GOLD, a.gold, b.gold), u("owned"), u("cats"), u("ach"), JSON.stringify([...parse(b.rewards), ...parse(a.rewards)].slice(-60)), a.games, a.wins, a.points, a.exact, a.earned, a.high, a.best, to);
      // Hedefte ücretsiz görünüm varsa satın alınmış olan korunur.
      const price = (x) => ITEMS.find((i) => i.id === x)?.price ?? 0;
      for (const c of ["av", "fr", "ef"]) if (!price(b[c]) && price(a[c])) this.sql.exec(`UPDATE acc SET ${c}=? WHERE k=?`, a[c], to);
      this.sql.exec("UPDATE acc SET gold=0, owned='[]', cats='[]', rewards='[]', games=0, wins=0, points=0, exact=0, earned=0, high=0, best=0, streak=0, name='', av=?, fr='fr00', ef='ef00', photo=NULL WHERE k=?", FREE.av[0], from);
      const t = parse(this.ek(from).titles), had = this.ek(to).title; if (t.length) { this.grant(to, t); if (had) this.sql.exec("UPDATE ek SET title=? WHERE k=?", had, to); }
      this.sql.exec("DELETE FROM friend WHERE (a=? AND b=?) OR (a=? AND b=?)", a.pid, b.pid, b.pid, a.pid);
      this.sql.exec("UPDATE OR IGNORE friend SET a=? WHERE a=?", b.pid, a.pid); this.sql.exec("UPDATE OR IGNORE friend SET b=? WHERE b=?", b.pid, a.pid);
      this.sql.exec("DELETE FROM friend WHERE a=? OR b=?", a.pid, a.pid);
      if (this.sql.exec("SELECT imp FROM pc WHERE k=?", from).toArray()[0]?.imp) this.sql.exec("INSERT INTO pc(k,imp) VALUES(?,1) ON CONFLICT(k) DO UPDATE SET imp=1", to);
    });
  }
  redeem(code) { const m = this.sql.exec("SELECT k FROM move WHERE code=? AND exp>?", code, now()).toArray()[0]; if (!m) return null; this.sql.exec("DELETE FROM move WHERE code=?", code); return m.k; }
}
