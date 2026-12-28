// Haftalık lig, günün sorusu, hatalı soru bildirimi ve sahibin inceleme sayfası.
import { kartPaylas } from "/kart.js";

const kalan = (ms) => { const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5); return d ? `${d} gün ${h} saat` : h ? `${h} saat` : `${Math.max(1, Math.ceil(ms / 6e4))} dakika`; };
const ikon = (k, c = "") => `<img class="ikon ${c}" src="/kozmetik/ikon/${k}.webp" alt="" draggable="false">`;
const MED = ["altin", "gumus", "bronz"];

export function ligBolum(X) {
  const { esc, disc, nm, unvan, coin, I, toast, open, pageHead, fmt, parseNum, qimg, $ } = X;
  let LIG = null, GUN = null, tab = "dost", bekle = false, SAHIP = null;

  /* ---------- lig ---------- */
  async function ligYukle() { try { LIG = await X.api("/lig", { gordu: true }); if (X.page === "lig") X.drawPage(); } catch { toast("Lig yüklenemedi. Bağlantını kontrol et."); } }
  const satir = (p) => `<div class="res ${p.ben ? "ben" : ""}">${disc(p)}<div style="min-width:0"><b>${nm(p)}</b>${unvan(p.un)}</div><div class="pts">${MED[p.s - 1] ? ikon(MED[p.s - 1], "med") : `<span class="sira">${p.s}.</span>`}<span>${p.p}<small>puan</small></span></div></div>`;
  function ligHtml() {
    const l = LIG; if (!l) return `${pageHead("Haftalık lig")}<p class="mute center">Yükleniyor…</p>`;
    const list = l[tab], g = l.gecen, o = g.odul, ilk = (tab === "dost" ? g.dost : g.genel).slice(0, 3);
    return `${pageHead("Haftalık lig", X.goldBtn())}<div class="cols"><div class="stack">
      <section class="card q ligust">${ikon("kupa", "buyuk")}<div><p class="cat">Bu haftaki puanın</p><div class="ver">${l.ben.p}</div><p class="mute">${l.ben.s ? `Herkes arasında ${l.ben.s}. sıradasın` : "Bir maç bitir ya da günün sorusunu çöz"}</p><p class="sm">Bitmesine ${kalan(l.kalan)} var</p></div></section>
      <div class="tabs"><button data-do="ligtab" data-t="dost" aria-pressed="${tab === "dost"}">Arkadaşların</button><button data-do="ligtab" data-t="genel" aria-pressed="${tab === "genel"}">Herkes</button></div>
      <section class="card">${list.length ? list.map(satir).join("") : `<p class="mute">${tab === "dost" ? "Bu hafta arkadaşların arasında henüz puan alan yok." : "Bu hafta henüz puan alan yok."}</p>`}</section></div>
      <div class="stack"><section class="card stack"><h3>Ödüller</h3><div class="ligodul">${l.odul.map((x, i) => `<div>${ikon(MED[i])}<b>${i + 1}.</b>${coin(x)}</div>`).join("")}</div>
        <p class="mute sm">Arkadaş liginde en az 3 kişi puan alırsa ilk üç altın kazanır. Birinci bir hafta adının yanında taç taşır. Herkes tablosunda ilk 10’a rozet verilir.</p><p class="mute sm">Lig puanı, en az 2 telefonla oynanan en az 5 soruluk oda maçlarında ve günün sorusunda aldığın puandır. Pazartesi gece yarısı yeni hafta başlar; altının ve seviyen değişmez.</p></section>
      <section class="card stack"><h3>Geçen hafta</h3>${o ? `<p class="info">Arkadaş liginde ${o.ds}., herkes arasında ${o.gs}. oldun.${o.gold ? ` +${o.gold} altın kazandın.` : ""}</p>` : ""}${ilk.length ? ilk.map(satir).join("") : '<p class="mute">Geçen hafta için sonuç yok.</p>'}</section></div></div>`;
  }
  /** Geçen haftanın ödülü ana sayfada bir kez kutlanır. */
  function ligson(m) {
    const o = m?.ligson; if (!o || X.dlgOpen || X.screen !== "home") return; m.ligson = null;
    X.chime(); open(`<div class="stack center won">${ikon(o.gold ? MED[o.ds - 1] : "madalya", "dev")}<h3>${o.gold ? `Arkadaş liginde ${o.ds}. oldun` : `Herkes arasında ${o.gs}. oldun`}</h3>${o.gold ? `<p>${coin(o.gold)} hesabına eklendi.</p>` : ""}${o.ds === 1 && o.dn >= 3 ? `<p class="info">Bu hafta adının yanında taç var.</p>` : ""}${o.gs <= 10 ? `<p class="info">İlk 10 rozeti bir hafta adının yanında.</p>` : ""}<button class="btn main full" data-do="page" data-p="lig">Lige bak</button><button class="btn ghost full" data-do="close">Kapat</button></div>`);
    X.api("/lig", { gordu: true }).catch(() => {});
  }
  /** Ana sayfadaki iki kart. */
  function anaKart() {
    const m = X.me, g = m?.gunluk, l = m?.lig;
    return `<button class="kart2 gunk" data-do="page" data-p="gunluk">${ikon("gunluk")}<span><b>Günün sorusu</b><small>${!g ? "Yükleniyor" : g.bitti ? `${g.p} / 50 puan aldın` : g.i ? `${g.i + 1}. sorudan devam et` : "Aynı 5 soru, 20 altın"}</small></span></button>
      <button class="kart2 ligk" data-do="page" data-p="lig">${ikon("kupa")}<span><b>Haftalık lig</b><small>${!l ? "Yükleniyor" : `${l.p} puan, ${kalan(l.kalan)}`}</small></span></button>`;
  }

  /* ---------- günün sorusu ---------- */
  async function gunYukle(b = {}) {
    if (bekle) return; bekle = true;
    try { const d = await X.api("/gunluk", b); if (d.yeni) toast("Gece yarısı geçti, yeni sorular geldi."); GUN = d; if (d.gold !== undefined && X.me) X.me.gold = d.gold; if (X.page === "gunluk") { X.yeniSayfa(); scrollTo(0, 0); } if (d.got) { X.play("reveal"); X.goldFly(d.got.gold + d.got.ek); if (d.got.ek) toast("5 gün üst üste oynadın: +50 altın."); X.loadMe(); } }
    catch (e) { toast(/fetch|JSON/i.test(e.message) ? "Bağlantı yok. Cevapların kayıtlı, birazdan devam et." : e.message); const s = $("[data-form=gunluk] button"); if (s) { s.disabled = false; s.textContent = "Cevabı kilitle"; } }
    finally { bekle = false; }
  }
  const noktalar = (g) => `<div class="nokta" aria-label="${g.n} sorudan ${g.i} tanesi bitti">${Array.from({ length: g.n }, (_, i) => `<i class="${i < g.i ? "ok" : i === g.i ? "now" : ""}"></i>`).join("")}</div>`;
  function gunHtml() {
    const g = GUN; if (!g) return `${pageHead("Günün sorusu")}<p class="mute center">Yükleniyor…</p>`;
    if (!g.bitti) return `${pageHead("Günün sorusu")}${noktalar(g)}<div class="cols play"><section class="card q"><div class="row between"><span class="cat">${esc(g.soru.c)}</span><span class="mute sm">Soru ${g.i + 1} / ${g.n}</span></div>${qimg(g.soru)}<h2>${esc(g.soru.q)}</h2></section>
      <div class="stack"><form class="card stack turn" data-form="gunluk"><h3>Tahminin ne?</h3><input class="field guess" id="gg" inputmode="decimal" autocomplete="off" maxlength="22" aria-label="Tahminin" placeholder="Bir sayı yaz"><div class="read" id="gread"></div><button class="btn main full" type="submit">Cevabı kilitle</button></form>
      <p class="mute sm center">Bugün herkese aynı 5 soru geliyor. Doğru cevapları beşincisi bitince görürsün. Yarıda bırakırsan kaldığın yerden sürer, ama gördüğün soruyu cevaplamadan uygulamadan çıkarsan o soru 0 sayılır.</p></div></div>`;
    return `${pageHead("Günün sorusu", X.goldBtn())}<div class="cols"><div class="stack"><section class="card q ligust">${ikon("gunluk", "buyuk")}<div><p class="cat">Bugünkü puanın</p><div class="ver">${g.p}<small> / 50</small></div><p class="mute">${g.herkes > 1 ? `Bugün oynayan ${g.herkes} kişiden ${g.iyi} kişiyi geçtin` : "Bugün ilk bitiren sensin"}</p><p class="sm">Üst üste ${g.seri} gün. ${g.seri % 5 ? `${5 - (g.seri % 5)} gün sonra` : "5 gün sonra yeniden"} 50 altın</p></div></section>
      <button class="btn main full" data-do="gunpay">${I.share} Sonucu paylaş</button>
      <section class="card"><h3>Arkadaşların arasında</h3>${g.dost.map(satir).join("")}${g.dost.length < 2 ? '<p class="mute sm">Bitiren arkadaşların burada görünür.</p>' : ""}</section></div>
      <section class="card stack"><h3>Cevaplar</h3>${g.sonuc.map((s) => `<div class="gson"><div class="row between"><b>${esc(s.q)}${s.ad ? ` (${esc(s.ad)})` : ""}</b><span class="puan p${s.p >= 8 ? 3 : s.p >= 4 ? 2 : 1}">${s.p}</span></div><p class="sm">Cevap <b>${fmt(s.a, s.s)}</b>, ${s.v === null ? "uygulamadan çıktın" : `senin tahminin ${fmt(s.v, s.s)}`}</p><button class="link" data-do="hata" data-q="${s.id}">Bu soru hatalı</button></div>`).join("")}<p class="mute sm">Yeni sorular ${kalan(g.kalan)} sonra.</p></section></div>`;
  }

  /** Şu an cevap bekleyen soru; uygulamadan çıkılırsa boş cevap olarak gönderilir. */
  const acik = () => (GUN && !GUN.bitti ? { a: `g${GUN.day}:${GUN.i}`, yol: "/gunluk", b: { day: GUN.day, i: GUN.i, v: null } } : null), tazele = () => { if (GUN && !GUN.bitti) gunYukle(); };

  /* ---------- hatalı soru ---------- */
  const NEDEN = [["yanlis", "Cevap yanlış"], ["anlasilmaz", "Soru anlaşılmıyor"], ["eski", "Bilgi eski"]];
  const hataBox = (q) => open(`<div class="stack"><h3>Bu soruda ne yanlış?</h3><p class="mute sm">Üç ayrı oyuncu bildirirse soru incelenene kadar sorulmaz.</p>${NEDEN.map(([k, n]) => `<button class="btn full" data-do="hatagonder" data-q="${q}" data-t="${k}">${n}</button>`).join("")}<button class="btn ghost full" data-do="close">Vazgeç</button></div>`);

  /* ---------- sahibin sayfası ---------- */
  async function sahipCall(b) {
    const key = X.store.get("sahip", ""); try { const r = await fetch("/api/sahip", { method: b ? "POST" : "GET", headers: { "x-sahip": key, "x-arena": X.token, "content-type": "application/json" }, body: b ? JSON.stringify(b) : undefined }), d = await r.json(); if (!r.ok && b && SAHIP && !SAHIP.error) toast(d.error); else SAHIP = r.ok ? d : { error: d.error }; if (d.hesap?.oldu) toast(d.hesap.oldu); } catch { if (b && SAHIP && !SAHIP.error) toast("Bağlantı yok, yeniden dene."); else SAHIP = { error: "Bağlantı yok, yeniden dene." }; }
    if (X.page === "sahip") X.drawPage();
  }
  function sahipHtml() {
    const l = SAHIP; if (!l) return `${pageHead("Sahip sayfası")}<p class="mute center">Yükleniyor…</p>`; if (l.error) return `${pageHead("Sahip sayfası")}<section class="card"><p>${esc(l.error)}</p></section>`;
    const kart = (s) => `<div class="gson"><div class="row between"><b>${esc(s.q)}${s.ad ? ` (${esc(s.ad)})` : ""}</b><span class="tag ${s.st === "acik" ? "go" : s.st ? "no" : ""}">${{ bekle: "Durduruldu", kapali: "Kapalı", acik: "Açık" }[s.st] ?? "Soruluyor"}</span></div><p>Kayıtlı cevap <b>${fmt(s.a, s.s)}</b></p><p class="mute sm">${s.tur.map((t) => `${t.t}: ${t.n}`).join(", ")}${s.kaynak ? `. Kaynak: ${esc(s.kaynak)}` : ""}</p><div class="row wrap">${s.st !== "acik" || s.yeni ? `<button class="btn" data-do="sahipis" data-q="${s.i}" data-a="ac">Doğru, sorulsun</button>` : ""}${s.st !== "kapali" ? `<button class="btn" data-do="sahipis" data-q="${s.i}" data-a="kapat">Kapat</button>` : ""}<a class="btn ghost" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(s.q + (s.ad ? " " + s.ad : ""))}">Kontrol et</a></div></div>`;
    const y = l.list.filter((s) => s.yeni), e = l.list.filter((s) => !s.yeni);
    return `${pageHead("Sahip sayfası")}${X.sahipHesap(l.hesap)}<section class="card stack"><h3>Bildirilen sorular, inceleme bekleyenler <span class="mute sm">${y.length}</span></h3>${y.map(kart).join("") || '<p class="mute">Bekleyen bildirim yok.</p>'}</section>${e.length ? `<section class="card stack"><h3>İncelenenler</h3>${e.map(kart).join("")}</section>` : ""}`;
  }

  return {
    acik, tazele, sahipCall,
    hub: [
      { p: "gunluk", ikon: "gunluk", renk: "gunk", ad: "Günün sorusu", ne: (m) => (m?.gunluk?.bitti ? `${m.gunluk.p} / 50 puan aldın` : "Herkese aynı 5 soru, 20 altın") },
      { p: "lig", ikon: "kupa", renk: "ligk", ad: "Haftalık lig", ne: (m) => (m?.lig ? `Bu hafta ${m.lig.p} puanın var` : "Arkadaşların ve herkes") },
      { p: "arkadas", ikon: "kulup", renk: "arkk", ad: "Arkadaşlar", ne: () => "Kim çevrimiçi, karneniz nasıl" },
      { p: "market", ikon: "hediye", renk: "mark", ad: "Tahmin Market", ne: () => "Avatarlar, çerçeveler, efektler" },
    ],
    anaKart, ligson,
    pages: {
      lig: { html: ligHtml, open: ligYukle }, gunluk: { html: gunHtml, open: () => gunYukle() },
      sahip: { html: sahipHtml, open() { const k = location.hash.slice(1); if (k) { X.store.set("sahip", k); history.replaceState(null, "", "/s/sahip"); } sahipCall(); } },
    },
    do: {
      ligtab(b) { tab = b.dataset.t; X.drawPage(); },
      hata: (b) => hataBox(b.dataset.q),
      async hatagonder(b) { b.disabled = true; try { await X.api("/hata", { q: b.dataset.q, tur: b.dataset.t }); toast("Teşekkürler, soru incelenecek."); } catch (e) { toast(/fetch|JSON/i.test(e.message) ? "Bağlantı yok, yeniden dene." : e.message); } X.close(); },
      gunpay: (b) => kartPaylas(X, b, { ust: "GÜNÜN SORUSU", buyuk: `${GUN.p} / 50`, alt: `${GUN.seri} gün üst üste`, kare: GUN.sonuc.map((s) => s.p), kisi: { ...X.me, name: X.store.get("name", "") || X.me?.name || "OYUNCU" }, liste: GUN.dost.length > 1 ? GUN.dost.slice(0, 5).map((p) => ({ ...p, puan: p.p })) : [], metin: `Günün sorusunda 50 üzerinden ${GUN.p} aldım. Sen kaç alırsın?`, url: location.origin + "/s/gunluk" }),
      sahipis: (b) => { b.disabled = true; sahipCall({ q: b.dataset.q, act: b.dataset.a }); },
    },
    forms: {
      gunluk(f) { const v = parseNum($("#gg").value); if (v === null) return toast("Sadece sayı yaz. Örnek: 1453 ya da 8,3"); const s = $("button", f); s.disabled = true; s.textContent = "Kilitleniyor…"; X.play("lock"); gunYukle({ day: GUN.day, i: GUN.i, v }); },
    },
    input(e) { if (e.target.id === "gg") { const v = parseNum(e.target.value); $("#gread").innerHTML = v === null ? (e.target.value.trim() ? "Sadece sayı yaz" : "") : `Tahminin: <b>${esc(fmt(v, GUN.soru.s))}</b>`; } },
  };
}
