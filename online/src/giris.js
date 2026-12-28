import { adAnahtar, adHata, adTemiz, sifreHata, telGizli, telTemiz } from "../public/girisKural.js";
import { uygunsuz } from "./uygunsuz.js";
import { normName } from "./engine.js";

const now = () => Date.now(), DK = 60_000, SAAT = 36e5, TUR = 100_000;       // Cloudflare en çok 100.000 PBKDF2 turuna izin verir
const enc = new TextEncoder(), b64 = (u) => btoa(String.fromCharCode(...u)), unb = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function ozetle(gizli, tuz, tur) {
  const k = await crypto.subtle.importKey("raw", enc.encode(gizli.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
  return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unb(tuz), iterations: tur }, k, 256)));
}
const yeniTuz = () => b64(crypto.getRandomValues(new Uint8Array(16)));
/** Süre farkından ipucu çıkmasın diye bütün karakterler karşılaştırılır. */
const esit = (a, b) => { if (a.length !== b.length) return false; let f = 0; for (let i = 0; i < a.length; i++) f |= a.charCodeAt(i) ^ b.charCodeAt(i); return f === 0; };
const YANLIS = "Kullanıcı adı ya da şifre yanlış.", COK = "Çok fazla deneme yapıldı. 15 dakika sonra yeniden dene.";
const ISTEK = "Bilgiler doğruysa isteğin oyunun sahibine iletildi. Kod, kayıtlı numarana WhatsApp ya da SMS ile gelecek.";

/** Kullanıcı adı ve şifreyle giriş. Hesabın kendisi acc tablosundadır; burada yalnızca o hesaba açılan kapı durur. */
export const Giris = (B) => class extends B {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS giris(u TEXT PRIMARY KEY, ad TEXT, k TEXT UNIQUE, tuz TEXT, ozet TEXT, tur INTEGER, tel TEXT, at INTEGER, son INTEGER);
      CREATE TABLE IF NOT EXISTS deneme(a TEXT PRIMARY KEY, n INTEGER, bit INTEGER);
      CREATE TABLE IF NOT EXISTS sifir(u TEXT PRIMARY KEY, at INTEGER, tuz TEXT, ozet TEXT, bit INTEGER, n INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS sahipk(id INTEGER PRIMARY KEY, k TEXT);`);
  }
  girisK(k) { return this.q("SELECT * FROM giris WHERE k=?", k)[0] ?? null; }
  girisli(k) { return !!this.girisK(k); }
  girisU(ad) { return this.q("SELECT * FROM giris WHERE u=?", adAnahtar(ad))[0] ?? null; }
  meEk(k, a) { const g = k.includes("|") ? null : this.girisK(k); return { ...super.meEk(k, a), giris: g ? { ad: g.ad, tel: telGizli(g.tel) } : null }; }

  /* ---------- deneme sınırı ---------- */
  dolu(a, en) { const r = this.q("SELECT * FROM deneme WHERE a=? AND bit>?", a, now())[0]; return !!r && r.n >= en; }
  say(a, sure) {
    this.sql.exec("DELETE FROM deneme WHERE bit<=?", now());
    this.sql.exec("INSERT INTO deneme VALUES(?,1,?) ON CONFLICT(a) DO UPDATE SET n=n+1", a, now() + sure);
  }
  unut(a) { this.sql.exec("DELETE FROM deneme WHERE a=?", a); }
  /** Şifreyi dener. Aynı ağdan 8, bütün ağlardan 40 yanlıştan sonra 15 dakika kilitlenir. */
  async dogru(g, u, sifre, ip) {
    const dar = `g:${u}|${ip}`, genis = `g:${u}`; if (this.dolu(dar, 8) || this.dolu(genis, 40) || this.dolu(`gi:${ip}`, 60)) return { error: COK };
    // Olmayan adda da aynı iş yapılır; süreden adın kayıtlı olup olmadığı anlaşılmaz. Sayaç beklemeden önce artar.
    this.say(dar, 15 * DK); this.say(genis, 15 * DK); this.say(`gi:${ip}`, 15 * DK);
    const o = await ozetle(sifre, g?.tuz ?? "AAAAAAAAAAAAAAAAAAAAAA==", g?.tur ?? TUR);
    if (!g || !esit(o, g.ozet)) return { error: YANLIS };
    this.unut(dar); this.unut(genis); return { ok: true };
  }

  async giris(act, k, b, ip = "") {
    const ad = String(b.ad ?? "").slice(0, 60), sifre = String(b.sifre ?? "").slice(0, 200), u = adAnahtar(ad);
    if (act === "/ac") {
      const tel = telTemiz(b.tel), h = adHata(ad) || sifreHata(sifre, ad); if (h) return { error: h };
      if (uygunsuz(ad)) return { error: "Bu kullanıcı adı kullanılamaz. Başka bir ad seç." };
      if (!tel) return { error: "Telefon numaranı kontrol et. Örnek: 0532 123 45 67" };
      if (this.dolu(`a:${ip}`, 30)) return { error: "Bu ağdan bugün çok sayıda hesap açıldı. Yarın yeniden dene." };
      const tuz = yeniTuz(), ozet = await ozetle(sifre, tuz, TUR);
      return this.ctx.storage.transactionSync(() => {
        if (this.girisK(k)) return { error: "Bu cihazdaki hesabın zaten bir adı var. Giriş yap bölümünü kullan." };
        if (this.girisU(ad)) return { error: "Bu kullanıcı adı alınmış. Başka bir ad seç ya da hesap seninse giriş yap." };
        if (this.q("SELECT count(*) n FROM giris WHERE tel=?", tel)[0].n >= 5) return { error: "Bu numarayla en çok 5 hesap açılabilir." };
        this.say(`a:${ip}`, 24 * SAAT);
        this.ensure(k, normName(adTemiz(ad)));
        this.sql.exec("INSERT INTO giris VALUES(?,?,?,?,?,?,?,?,?)", u, adTemiz(ad), k, tuz, ozet, TUR, tel, now(), now());
        return { token: k, ad: adTemiz(ad), yerel: this.yerel(k) };
      });
    }
    if (act === "/gir") {
      const g = this.girisU(ad), d = await this.dogru(g, u, sifre, ip); if (d.error) return d;
      this.sql.exec("UPDATE giris SET son=? WHERE u=?", now(), u);
      // Bu cihazda adı konmamış, oynanmış bir hesap varsa ne yapılacağını oyuncu seçer; kendiliğinden birleşmez.
      const a = k !== g.k && !this.girisK(k) ? this.row(k) : null, dolu = a && (a.games > 0 || a.gold > 200 || a.owned !== "[]" || a.rewards !== "[]");
      return { token: g.k, ad: g.ad, isim: this.row(g.k)?.name || normName(g.ad), yerel: this.yerel(g.k), misafir: dolu ? { name: a.name, games: a.games, gold: a.gold } : null };
    }
    if (act === "/birlestir") {
      const e = String(b.eski ?? ""); if (!this.girisK(k) || !/^[A-Za-z0-9_-]{20,64}$/.test(e) || e === k) return { error: "Geçersiz istek." };
      if (this.girisK(e)) return { error: "O hesabın kendi adı ve şifresi var." };
      this.merge(e, k); return this.me(k);
    }
    if (act === "/sifre" || act === "/tel") {
      const g = this.girisK(k); if (!g) return { error: "Önce hesabına giriş yap." };
      const tel = act === "/tel" ? telTemiz(b.tel) : null, yeni = String(b.yeni ?? "").slice(0, 200);
      if (act === "/tel" && !tel) return { error: "Telefon numaranı kontrol et. Örnek: 0532 123 45 67" };
      const h = act === "/sifre" ? sifreHata(yeni, g.ad) : ""; if (h) return { error: h };
      const d = await this.dogru(g, g.u, sifre, ip); if (d.error) return { error: d.error === YANLIS ? "Şimdiki şifren yanlış." : d.error };
      if (tel) { this.sql.exec("UPDATE giris SET tel=? WHERE u=?", tel, g.u); this.sql.exec("DELETE FROM sifir WHERE u=?", g.u); } else await this.sifreYaz(g.u, yeni);
      return this.me(k);
    }
    if (act === "/unuttum") {
      const tel = telTemiz(b.tel); if (!u || !tel) return { error: "Kullanıcı adını ve kayıtlı numaranı yaz." };
      if (this.dolu(`u:${ip}`, 10)) return { error: COK }; this.say(`u:${ip}`, SAAT);
      const g = this.girisU(ad), r = g && this.q("SELECT * FROM sifir WHERE u=?", u)[0];
      if (g && esit(g.tel, tel) && !(r && r.bit > now() && r.ozet)) {
        this.sql.exec("INSERT INTO sifir(u,at,bit) VALUES(?,?,0) ON CONFLICT(u) DO UPDATE SET at=excluded.at, tuz=NULL, ozet=NULL, bit=0, n=0", u, now());
        const s = this.q("SELECT k FROM sahipk WHERE id=1")[0]?.k;
        if (s && this.seyrek("sifir:" + u, 10 * DK)) this.ctx.waitUntil(this.push(s, "istek", { t: "Şifre sıfırlama isteği", m: `${g.ad} şifresini unuttu. Kodu göndermek için dokun.`, u: "/s/sahip", tag: "sifir" }, { ttl: 86400, topic: "sifir" }));
      }
      return { ok: true, msg: ISTEK };
    }
    if (act === "/sifirla") {
      const h = sifreHata(sifre, ad), kod = String(b.kod ?? "").replace(/\D/g, ""), r = this.q("SELECT * FROM sifir WHERE u=? AND ozet IS NOT NULL AND bit>?", u, now())[0], kotu = { error: "Kod yanlış ya da süresi dolmuş." };
      if (h) return { error: h }; if (this.dolu(`k:${ip}`, 20)) return { error: COK }; this.say(`k:${ip}`, 15 * DK);
      if (!r || kod.length !== 6) return kotu; if (r.n >= 5) return { error: "Bu kodla çok fazla deneme yapıldı. Yeni kod iste." };
      this.sql.exec("UPDATE sifir SET n=n+1 WHERE u=?", u);
      if (!esit(await ozetle(kod, r.tuz, TUR), r.ozet)) return kotu;
      if (!this.q("SELECT 1 FROM sifir WHERE u=? AND ozet=?", u, r.ozet).length) return kotu;      // aynı kod aynı anda iki kez kullanılamaz
      this.sql.exec("DELETE FROM sifir WHERE u=?", u); await this.sifreYaz(u, sifre);
      const g = this.girisU(ad); return { token: g.k, ad: g.ad, isim: this.row(g.k)?.name || normName(g.ad), yerel: this.yerel(g.k), misafir: null };
    }
    return { error: "Bulunamadı." };
  }
  async sifreYaz(u, sifre) {
    const tuz = yeniTuz(), ozet = await ozetle(sifre, tuz, TUR); this.sql.exec("UPDATE giris SET tuz=?, ozet=?, tur=? WHERE u=?", tuz, ozet, TUR, u);
    this.sql.exec("DELETE FROM deneme WHERE a=? OR substr(a,1,?)=?", `g:${u}`, u.length + 3, `g:${u}|`);
  }
  /** Bu hesaptan oynayan telefonsuz oyuncuların adları; giriş yapılan yeni cihazda da listelensin. */
  yerel(k) { return this.q("SELECT k FROM acc WHERE substr(k,1,?)=? ORDER BY seen DESC LIMIT 12", k.length + 1, k + "|").map((r) => r.k.slice(k.length + 1)); }

  /* ---------- sahibin sayfası ---------- */
  async sahipHesap(b, k) {
    if (k) this.sql.exec("INSERT OR REPLACE INTO sahipk VALUES(1,?)", k);
    const out = {}, g = b.u ? this.q("SELECT * FROM giris WHERE u=?", String(b.u))[0] : null;
    if (b.act === "kodver") {
      if (!g) return { error: "Hesap bulunamadı." };
      const kod = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, "0"), tuz = yeniTuz(), ozet = await ozetle(kod, tuz, TUR);
      this.sql.exec("INSERT INTO sifir(u,at,tuz,ozet,bit,n) VALUES(?,?,?,?,?,0) ON CONFLICT(u) DO UPDATE SET tuz=excluded.tuz, ozet=excluded.ozet, bit=excluded.bit, n=0", g.u, now(), tuz, ozet, now() + 24 * SAAT);
      out.kod = { u: g.u, ad: g.ad, tel: g.tel, kod };
    }
    if (b.act === "istekSil" && g) this.sql.exec("DELETE FROM sifir WHERE u=?", g.u);
    if (b.act === "bagla") {
      const e = this.q("SELECT * FROM acc WHERE pid=?", String(b.pid))[0]; if (!g || !e || e.k.includes("|") || this.girisK(e.k)) return { error: "Bu hesap bağlanamıyor." };
      this.merge(e.k, g.k); out.oldu = `${e.name || "İsimsiz"} hesabı ${g.ad} hesabına eklendi.`;
    }
    const ara = adAnahtar(b.ara ?? "").slice(0, 20);
    if (ara.length >= 2) {
      out.ara = String(b.ara);
      out.eski = this.q("SELECT * FROM acc WHERE instr(k,'|')=0 AND name<>'' AND (games>0 OR earned>0 OR owned<>'[]') AND k NOT IN (SELECT k FROM giris) ORDER BY seen DESC LIMIT 5000").filter((a) => adAnahtar(a.name).includes(ara)).slice(0, 30).map((a) => ({ pid: a.pid, name: a.name, games: a.games, gold: a.gold, esya: JSON.parse(a.owned).length, seen: a.seen }));
      out.uye = this.q("SELECT u,ad,tel,son FROM giris WHERE instr(u,?)>0 ORDER BY son DESC LIMIT 30", ara);
    }
    this.sql.exec("DELETE FROM sifir WHERE at<?", now() - 7 * 24 * SAAT);
    return { ...out, istek: this.q("SELECT sifir.u, sifir.at, sifir.bit, sifir.ozet IS NOT NULL verildi, giris.ad, giris.tel FROM sifir JOIN giris ON giris.u=sifir.u ORDER BY verildi, sifir.at DESC LIMIT 50"), uyeSay: this.q("SELECT count(*) n FROM giris")[0].n };
  }
};
