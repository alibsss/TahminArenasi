import { adHata, adTemiz, sifreHata, telTemiz } from "/girisKural.js";

/** Kullanıcı adı ve şifre: açılıştaki kapı, profildeki hesap kartı, sahibin sıfırlama ve eski hesap bölümü. */
export function girisBolum(X) {
  const { $, app, esc, store, toast, open, coin } = X;
  const yeniKimlik = () => [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, "0")).join("");
  let ekran = "", eldeki = null, sonAd = "", bekle = null, meta = "";

  async function cagir(yol, b, tok = X.token) {
    let r, d; try { r = await fetch("/api/giris" + yol, { method: "POST", headers: { "x-arena": tok, "content-type": "application/json" }, body: JSON.stringify(b) }); d = await r.json(); } catch { throw new Error("Bağlantı yok, yeniden dene."); }
    if (!r.ok) throw new Error(d.error || "İşlem tamamlanamadı."); return d;
  }
  /* ---------- form parçaları ---------- */
  const alan = (id, ad, ek, not = "") => `<div class="alan"><label for="${id}">${ad}</label><input class="field sm2" id="${id}" ${ek}${not ? ` aria-describedby="${id}n"` : ""}>${not ? `<p class="mute sm" id="${id}n">${not}</p>` : ""}</div>`;
  const sifreAlan = (id, ad, tur, not = "") => `<div class="alan"><label for="${id}">${ad}</label><div class="gizli"><input class="field sm2" id="${id}" type="password" autocomplete="${tur}" maxlength="72" autocapitalize="none" spellcheck="false"${not ? ` aria-describedby="${id}n"` : ""}><button type="button" data-do="goster" data-i="${id}" aria-pressed="false">Göster</button></div>${not ? `<p class="mute sm" id="${id}n">${not}</p>` : ""}</div>`;
  const adAlan = (v) => alan("ga", "Kullanıcı adı", `autocomplete="username" maxlength="16" autocapitalize="words" spellcheck="false" value="${esc(v)}"`);
  const telAlan = (not) => alan("gt", "Telefon numarası", 'type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="0532 123 45 67"', not);
  const hataYeri = '<p class="ghata" id="gh" role="alert" hidden></p>', hata = (m) => { const h = $("#gh"); if (!h) return toast(m); h.textContent = m; h.hidden = !m; if (m) h.scrollIntoView({ block: "nearest" }); };

  /* ---------- açılış kapısı ---------- */
  function ciz(yeni) {
    const yazili = $("#ga")?.value; if (yazili) sonAd = yazili; ekran = yeni;
    const varOlan = eldeki && (eldeki.games > 0 || eldeki.gold > 200 || eldeki.rewards?.length), bas = (t, a) => `<h2>${t}</h2><p class="mute">${a}</p>`;
    const sekme = `<div class="seg two" role="group" aria-label="Hesap"><button type="button" data-do="gsekme" data-e="ac" aria-pressed="${ekran === "ac"}">Hesap aç</button><button type="button" data-do="gsekme" data-e="gir" aria-pressed="${ekran === "gir"}">Giriş yap</button></div>`;
    const govde = {
      ac: () => `${sekme}${varOlan ? `<div class="look eldeki">${X.disc(eldeki)}<span class="grow"><b>Hesabın hazır, adını koy</b><span class="mute sm">${esc(eldeki.name || "Bu telefondaki hesabın")}: ${Number(eldeki.gold).toLocaleString("tr-TR")} altın, ${eldeki.games} maç. Hepsi bu ada bağlanır.</span></span></div>` : bas("Hesabını aç", "Altının, eşyaların ve arkadaşların bu hesapta saklanır. Uygulamayı silsen de geri gelir.")}
        <form class="stack" data-form="gac">${adAlan(sonAd || (varOlan ? store.get("name", "") || eldeki.name || "" : store.get("name", "")))}${sifreAlan("gs", "Şifre", "new-password", "En az 6 karakter. Başka yerde kullandığın şifreyi yazma.")}${telAlan("Yalnızca şifreni unutursan sıfırlama kodu göndermek için saklanır. Diğer oyunculara gösterilmez.")}${hataYeri}<button class="btn main full" type="submit">Hesabımı aç</button></form>`,
      gir: () => `${sekme}${bas("Tekrar hoş geldin", "Kullanıcı adın ve şifrenle gir, kaldığın yerden devam et.")}<form class="stack" data-form="ggir">${adAlan(sonAd)}${sifreAlan("gs", "Şifre", "current-password")}${hataYeri}<button class="btn main full" type="submit">Giriş yap</button><button class="btn ghost full" type="button" data-do="gsekme" data-e="unuttum">Şifremi unuttum</button></form>`,
      unuttum: () => `${bas("Şifreni sıfırla", "Kullanıcı adını ve hesabı açarken yazdığın numarayı gir. Kod o numaraya WhatsApp ya da SMS ile gönderilir.")}<form class="stack" data-form="gunut">${adAlan(sonAd)}${telAlan("")}${hataYeri}<button class="btn main full" type="submit">Kod iste</button><button class="btn full" type="button" data-do="gsekme" data-e="kod">Kodum var</button><button class="btn ghost full" type="button" data-do="gsekme" data-e="gir">Girişe dön</button></form>`,
      kod: () => `${bas("Kodu gir", meta || "Numarana gelen 6 haneli kodu ve yeni şifreni yaz. Kod 24 saat geçerlidir.")}<form class="stack" data-form="gkod">${adAlan(sonAd)}${alan("gk", "Sıfırlama kodu", 'inputmode="numeric" autocomplete="one-time-code" maxlength="7"')}${sifreAlan("gs", "Yeni şifre", "new-password", "En az 6 karakter.")}${hataYeri}<button class="btn main full" type="submit">Şifremi değiştir ve gir</button><button class="btn ghost full" type="button" data-do="gsekme" data-e="unuttum">Kod gelmedi</button></form>`,
      misafir: () => `${bas("Bu telefonda bir hesap daha var", `${esc(bekle.misafir.name || "Adsız hesap")}: ${Number(bekle.misafir.gold).toLocaleString("tr-TR")} altın, ${bekle.misafir.games} maç. Bu hesap da seninse ${esc(bekle.ad)} hesabına ekleyebilirsin. Eklenince geri ayrılamaz.`)}${hataYeri}<button class="btn main full" data-do="gekle">Benim, hesabıma ekle</button><button class="btn full" data-do="gekleme">Başkasının, ekleme</button>`,
      yok: () => `${bas("Bağlantı kurulamadı", "Hesabını açmak için internet gerekiyor.")}<button class="btn main full" data-do="gyeniden">Yeniden dene</button>`,
      load: () => '<p class="mute center">Hesabın açılıyor…</p>',
    }[ekran]();
    app.className = "kapi"; app.innerHTML = `<header class="kapibas"><img src="/icons/logo.svg" alt=""><h1 class="logo"><span>Tahmin</span> <span>Arenası</span></h1></header><section class="card stack">${govde}</section>`; scrollTo(0, 0);
  }
  async function kapi() {
    ciz("load");
    try { const r = await fetch("/api/hesap", { headers: { "x-arena": X.token } }); if (!r.ok) throw 0; eldeki = await r.json(); } catch { return ciz("yok"); }
    if (eldeki.cikti) { store.set("token", yeniKimlik()); store.set("hesap", null); store.set("cikti", true); try { sessionStorage.setItem("arena_mesaj", "Bu cihazdan çıkış yapıldı. Şifrenle yeniden gir."); } catch {} return location.reload(); }
    if (eldeki.giris) return tamam({ token: X.token, ad: eldeki.giris.ad });
    ciz(store.get("cikti", false) ? "gir" : "ac");
  }
  /** Kimlik saklanır ve sayfa aynı adreste yeniden açılır; oda linkiyle gelen odaya girer. */
  function tamam(d) {
    store.set("token", d.token); store.set("hesap", d.ad); store.set("cikti", false);
    if (d.isim || !store.get("name", "")) store.set("name", d.isim || d.ad.toLocaleUpperCase("tr-TR"));
    if (d.yerel?.length) store.set("locals", [...new Set([...store.get("locals", []), ...d.yerel])].slice(0, 12));
    if (store.get("token") !== d.token) return hata("Bu tarayıcı bilgi saklamıyor. Gizli sekmeden çıkıp yeniden dene.");
    location.reload();
  }
  /** Hesaba yeni kimlik verildi: saklanır, sayfa yeniden açılınca bildirim kaydı da yenilenir. */
  function yenile(d, m) { store.set("pushAt", 0); try { sessionStorage.setItem("arena_mesaj", m); } catch {} tamam(d); }
  async function gonder(f, is) {
    const b = $("[type=submit]", f), t = b.textContent; hata(""); b.disabled = true; b.textContent = "Bekle…";
    try { await is(); } catch (e) { if (b.isConnected) { b.disabled = false; b.textContent = t; } hata(e.message); }
  }
  const sor = (m) => { if (m) throw new Error(m); };
  function girdi(d) { if (d.misafir) { bekle = d; return ciz("misafir"); } tamam(d); }

  /* ---------- profildeki kart ---------- */
  const kart = (m) => (m?.giris ? `<section class="card stack"><h3>Hesabım</h3><dl class="bill"><div><dt>Kullanıcı adı</dt><dd>${esc(m.giris.ad)}</dd></div><div><dt>Telefon</dt><dd>${esc(m.giris.tel)}</dd></div></dl><p class="mute sm">Uygulamayı silsen ya da telefon değiştirsen de bu ad ve şifrenle girince her şeyin geri gelir.</p><div class="row wrap"><button class="btn" data-do="gsifre">Şifreyi değiştir</button><button class="btn" data-do="gtel">Numarayı değiştir</button><button class="btn" data-do="ghepsi">Diğer cihazlardan çık</button><button class="btn" data-do="gcik">Çıkış yap</button></div></section>` : "");
  const kutu = (baslik, form, ic, dugme) => { open(`<form class="stack" data-form="${form}"><h3>${baslik}</h3><input type="text" autocomplete="username" value="${esc(store.get("hesap", ""))}" hidden>${sifreAlan("es", "Şimdiki şifren", "current-password")}${ic}${hataYeri}<button class="btn main full" type="submit">${dugme}</button><button class="btn ghost full" type="button" data-do="close">Vazgeç</button></form>`); $("#es").focus(); };

  /* ---------- sahibin sayfası ---------- */
  const telYaz = (t) => (t.startsWith("90") ? `0${t.slice(2, 5)} ${t.slice(5, 8)} ${t.slice(8, 10)} ${t.slice(10)}` : "+" + t), gun = (t) => new Date(t).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  function sahipHtml(h) {
    if (!h) return "";
    const k = h.kod, yazi = k && encodeURIComponent(`Tahmin Arenası şifre sıfırlama kodun: ${k.kod}\nKullanıcı adın: ${k.ad}\nKod 24 saat geçerli. Kimseyle paylaşma.`);
    return `<section class="card stack"><h3>Şifre sıfırlama istekleri <span class="mute sm">${h.istek.length}</span></h3>
      ${k ? `<div class="kodkutu"><b>${esc(k.ad)} için kod: <span class="num">${k.kod}</span></b><p class="sm">Yalnızca kayıtlı numaraya gönder: ${telYaz(k.tel)}</p><div class="row wrap"><a class="btn main" target="_blank" rel="noopener" href="https://wa.me/${k.tel}?text=${yazi}">WhatsApp’tan gönder</a><a class="btn" href="sms:+${k.tel}?&body=${yazi}">SMS ile gönder</a></div></div>` : ""}
      ${h.istek.map((r) => `<div class="gson"><div class="row between"><b>${esc(r.ad)}</b><span class="mute sm">${gun(r.at)}</span></div><p class="mute sm">${telYaz(r.tel)}${r.verildi && r.bit > Date.now() ? ". Kod hazırlandı, oyuncunun girmesi bekleniyor" : ""}</p><div class="row wrap"><button class="btn" data-do="skod" data-u="${esc(r.u)}">${r.verildi ? "Yeni kod hazırla" : "Kod hazırla"}</button><button class="btn ghost" data-do="ssil" data-u="${esc(r.u)}">İsteği sil</button></div></div>`).join("") || '<p class="mute">Bekleyen istek yok.</p>'}</section>
    <section class="card stack"><h3>Eski hesabı bul ve bağla</h3><p class="mute sm">Uygulamayı silince kaybolan hesaplar burada durur. Oyuncu önce yeni hesabını açsın, sonra eski hesabını buradan ona bağla. Şu an ${h.uyeSay} üye var.</p>
      <form class="row" data-form="sara"><input class="field sm2 grow" id="sq" autocomplete="off" aria-label="Oyuncu adı" placeholder="Oyuncunun adı" value="${esc(h.ara ?? "")}"><button class="btn main" type="submit">Ara</button></form>
      ${h.eski ? h.eski.map((a) => `<div class="gson"><div class="row between"><b>${esc(a.name)}</b><span class="mute sm">Son: ${gun(a.seen)}</span></div><p class="mute sm">${a.games} maç, ${a.gold.toLocaleString("tr-TR")} altın, ${a.esya} eşya</p><button class="btn" data-do="sbagla" data-p="${esc(a.pid)}" data-n="${esc(a.name)}">Bir üyeye bağla</button></div>`).join("") || '<p class="mute">Bu ada benzeyen adsız eski hesap yok.</p>' : ""}
      ${h.uye?.length ? `<h3>Üyeler</h3>${h.uye.map((r) => `<div class="gson"><div class="row between"><b>${esc(r.ad)}</b><button class="btn" data-do="skod" data-u="${esc(r.u)}">Sıfırlama kodu</button></div><p class="mute sm">${telYaz(r.tel)}</p></div>`).join("")}` : ""}</section>`;
  }

  return {
    kapi, kart, sahipHtml, /** Bilgisayar oyununun 1.10 ve önceki sürümleri kimliği kendisi verir ve girişi bilmez; orada kapı açılmaz. */
    get acik() { return !store.get("hesap") && !(window.chrome?.webview && !window.arenaPC); }, get yaziliyor() { return !!ekran && [...app.querySelectorAll("input")].some((i) => i.value && i.value !== i.defaultValue); },
    /** Sunucu bu kimliğe bağlı ad olup olmadığını söyler; cihazdaki kayıt ona uyar. */
    denetle(m) { if (m.giris) { if (store.get("hesap") !== m.giris.ad) store.set("hesap", m.giris.ad); } else if (m.giris === null && store.get("hesap")) { store.set("hesap", null); if (!X.code && this.acik) location.reload(); } },
    pages: {},
    do: {
      goster(b) { const i = $("#" + b.dataset.i), g = i.type === "password"; i.type = g ? "text" : "password"; b.textContent = g ? "Gizle" : "Göster"; b.setAttribute("aria-pressed", g); },
      gsekme: (b) => ciz(b.dataset.e), gyeniden: () => kapi(),
      async gekle(b) { b.disabled = true; try { await cagir("/birlestir", { eski: X.token }, bekle.token); tamam(bekle); } catch (e) { b.disabled = false; hata(e.message); } },
      gekleme() { store.set("onceki", X.token); tamam(bekle); },
      gsifre: () => kutu("Şifreyi değiştir", "gsifre", sifreAlan("ys", "Yeni şifre", "new-password", "En az 6 karakter. Şifre değişince diğer telefonlardan ve bilgisayar oyunundan çıkılır."), "Şifreyi değiştir"),
      gtel: () => kutu("Numarayı değiştir", "gtel", telAlan("Sıfırlama kodu artık bu numaraya gelir."), "Numarayı kaydet"),
      ghepsi: () => kutu("Diğer cihazlardan çık", "ghepsi", '<p class="mute sm">Bu telefon açık kalır. Diğer telefonlar ve bilgisayar oyunu hesabından çıkar; yeniden girmek için şifren gerekir. Altının ve eşyaların aynen kalır.</p>', "Hepsinden çık"),
      gcik: () => X.confirmBox("Çıkış yap", "Hesabın silinmez. Bu telefonda yeniden kullanmak için kullanıcı adın ve şifren gerekir.", "Çıkış yap", async () => {
        try { const s = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription(); if (s) { await X.api("/abone", { sil: s.endpoint }); await s.unsubscribe(); } } catch {}
        store.set("token", store.get("onceki", null) || yeniKimlik()); for (const k of ["onceki", "hesap", "name", "locals", "last", "watch"]) store.set(k, null); store.set("push", false); store.set("cikti", true); location.href = "/";
      }),
      skod: (b) => { b.disabled = true; X.sahipCall({ act: "kodver", u: b.dataset.u, ara: $("#sq")?.value }); },
      ssil: (b) => { b.disabled = true; X.sahipCall({ act: "istekSil", u: b.dataset.u }); },
      sbagla: (b) => open(`<form class="stack" data-form="sbagla" data-p="${esc(b.dataset.p)}"><h3>${esc(b.dataset.n)} hesabını bağla</h3><p class="mute sm">Altın, eşya ve istatistikler üyenin hesabına eklenir. Geri alınamaz; doğru kişi olduğundan emin ol.</p>${alan("su", "Üyenin kullanıcı adı", 'autocomplete="off" maxlength="16"')}<button class="btn main full" type="submit">Bağla</button><button class="btn ghost full" type="button" data-do="close">Vazgeç</button></form>`),
    },
    forms: {
      gac: (f) => gonder(f, async () => { const ad = adTemiz($("#ga").value), sifre = $("#gs").value, tel = $("#gt").value; sor(adHata(ad) || sifreHata(sifre, ad)); if (!telTemiz(tel)) sor("Telefon numaranı kontrol et. Örnek: 0532 123 45 67"); tamam(await cagir("/ac", { ad, sifre, tel })); }),
      ggir: (f) => gonder(f, async () => { const ad = $("#ga").value, sifre = $("#gs").value; if (!ad.trim() || !sifre) sor("Kullanıcı adını ve şifreni yaz."); girdi(await cagir("/gir", { ad, sifre })); }),
      gunut: (f) => gonder(f, async () => { const ad = $("#ga").value, tel = $("#gt").value; if (!ad.trim()) sor("Kullanıcı adını yaz."); if (!telTemiz(tel)) sor("Telefon numaranı kontrol et. Örnek: 0532 123 45 67"); meta = (await cagir("/unuttum", { ad, tel })).msg + " Kod gelince buraya yaz."; ciz("kod"); }),
      gkod: (f) => gonder(f, async () => { const ad = $("#ga").value, kod = $("#gk").value.replace(/\D/g, ""), sifre = $("#gs").value; if (!ad.trim()) sor("Kullanıcı adını yaz."); if (kod.length !== 6) sor("Kod 6 rakamdan oluşur."); sor(sifreHata(sifre, ad)); girdi(await cagir("/sifirla", { ad, kod, sifre })); }),
      gsifre: (f) => gonder(f, async () => { const yeni = $("#ys").value; sor(sifreHata(yeni, store.get("hesap", ""))); yenile(await cagir("/sifre", { sifre: $("#es").value, yeni }), "Şifren değişti. Diğer cihazlardan çıkıldı."); }),
      ghepsi: (f) => gonder(f, async () => { yenile(await cagir("/cikhepsi", { sifre: $("#es").value }), "Diğer cihazlardan çıkıldı."); }),
      gtel: (f) => gonder(f, async () => { const tel = $("#gt").value; if (!telTemiz(tel)) sor("Telefon numaranı kontrol et. Örnek: 0532 123 45 67"); X.me = await cagir("/tel", { sifre: $("#es").value, tel }); X.close(); if (X.page === "profil") X.drawPage(); toast("Numaran değişti."); }),
      sara: () => { const v = $("#sq").value.trim(); if (v.length < 2) return toast("En az 2 harf yaz."); X.sahipCall({ ara: v }); },
      sbagla: async (f) => { const v = adTemiz($("#su").value); if (!v) return toast("Üyenin kullanıcı adını yaz."); const { adAnahtar } = await import("/girisKural.js"); $("[type=submit]", f).disabled = true; await X.sahipCall({ act: "bagla", pid: f.dataset.p, u: adAnahtar(v), ara: $("#sq")?.value }); X.close(); },
    },
  };
}
