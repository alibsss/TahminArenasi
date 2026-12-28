// Büyük gece turnuvası: herkes aynı anda, sunucunun saatine göre oynar. Sahibin kurma bölümü de buradadır.
import { GECE_GOLD, geceAn } from "/ilerleme.js";
const MED = ["altin", "gumus", "bronz"], IKI = (n) => String(n).padStart(2, "0"), DAMGA = 3 * 36e5;
const zaman = (t) => new Date(t).toLocaleString("tr-TR", { day: "numeric", month: "long", weekday: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
const sayac = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), g = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), d = Math.floor((s % 3600) / 60); return g ? `${g} gün ${h} saat` : h ? `${h}:${IKI(d)}:${IKI(s % 60)}` : `${IKI(d)}:${IKI(s % 60)}`; };
export function geceBolum(X) {
  const { $, esc, disc, nm, unvan, coin, toast, pageHead, fmt, parseNum, qimg, store } = X;
  let D = null, fark = 0, bekle = false, sonraki = 0, hata = false, gonderilen = "", bip = 0;
  const ikon = (k, c = "") => `<img class="ikon ${c}" src="/kozmetik/ikon/${k}.webp" alt="" draggable="false">`, simdi = () => Date.now() + fark;
  const anahtar = (d) => (d && !d.yok ? `${d.id}:${d.i}` : ""), yandi = () => store.get("gecekac", "") === anahtar(D) && D.faz === "soru";

  async function cek(b = {}) {
    if (bekle) return null; bekle = true; const t0 = Date.now(), eski = D;
    try {
      const d = await X.api("/gece", b); fark = d.now - (t0 + Date.now()) / 2; D = d; hata = false; sonraki = d.yok || d.faz === "bitti" ? (d.faz === "bitti" && !("kazanc" in d) && d.kayitli ? Date.now() + 3000 : Infinity) : simdiSonraki(d);
      if (eski?.faz !== d.faz && X.page === "gece") { if (d.faz === "cevap") X.play("reveal"); if (d.faz === "soru" && eski) X.play("lock"); }
      if (d.faz === "bitti" && d.kayitli && eski?.faz !== "bitti") { X.api("/gece", { act: "gordu" }).catch(() => {}); X.loadMe(); }
      if (X.page === "gece") ciz(eski); return d;
    } catch (e) { hata = true; sonraki = Date.now() + 2000; if (b.act) { gonderilen = ""; toast(/fetch|JSON/i.test(e.message) ? "Bağlantı yok, yeniden dene." : e.message); } if (X.page === "gece" && !D) X.drawPage(); return null; }
    finally { bekle = false; }
  }
  /** Bölüm değişince yeniden sorulur. Küçük rastgele gecikme, herkesin aynı anda yüklenmesini önler. */
  const simdiSonraki = (d) => Date.now() + (d.faz === "soru" ? d.kalan + d.pay : d.kalan) + 60 + Math.random() * 400;
  function ciz(eski) {
    // Soru açıkken sayfa baştan çizilmez; yazılan cevap yerinde kalır.
    const ayni = eski && anahtar(eski) === anahtar(D) && eski.faz === D.faz && eski.cevabim === D.cevabim && eski.kayitli === D.kayitli && eski.kisi === D.kisi && eski.kazanc === D.kazanc; if (!ayni) { if (anahtar(eski) !== anahtar(D) || eski.faz !== D.faz) X.yeniSayfa(); else X.drawPage(); if (D.faz === "soru" && matchMedia("(pointer:fine)").matches) $("#gc")?.focus(); }
  }
  const sira = (l) => l.map((p) => `<div class="res ${p.ben ? "ben" : ""}">${disc(p)}<div style="min-width:0"><b>${nm(p)}</b>${unvan(p.un)}</div><div class="pts">${MED[p.s - 1] ? ikon(MED[p.s - 1], "med") : `<span class="sira">${p.s}.</span>`}<span>${p.p}<small>puan</small></span></div></div>`).join("");
  const odul = (d) => `<section class="card stack"><h3>Ödüller</h3><div class="ligodul">${d.odul.map((x, i) => `<div>${ikon(MED[i])}<b>${i + 1}.</b>${coin(x)}</div>`).join("")}</div><div class="look">${disc({ ...(X.me ?? {}), fr: "fr71" })}<span class="grow"><b>Birinciye özel</b><span class="mute sm">Gece Şampiyonu çerçevesi ve unvanı. Satılmaz.</span></span></div><p class="mute sm">Soruların en az yarısını cevaplayan herkese ${d.katil} altın. İlk üç ödülü için en az ${d.enaz} kişi oynamalı.</p></section>`;
  const kural = (d) => `<section class="card stack"><h3>Nasıl oynanır?</h3><p>Herkese aynı anda aynı ${d.n} soru gelir. Her soruda ${d.sure / 1000} saniyen var, doğru cevaba ne kadar yakınsan o kadar çok puan alırsın: tam isabet 10 puan.</p><p class="mute sm">Puanlar eşitse daha hızlı cevaplayan öne geçer. Soru açıkken uygulamadan çıkan o soruya cevap veremez. Geç kalırsan kaldığı yerden katılırsın.</p></section>`;
  function html() {
    const d = D, bas = pageHead(d?.ad ? esc(d.ad) : "Büyük turnuva", X.goldBtn());
    if (!d) return `${pageHead("Büyük turnuva")}<p class="mute center">${hata ? "Bağlantı yok. Yeniden deneniyor…" : "Yükleniyor…"}</p>`;
    if (d.yok) return `${pageHead("Büyük turnuva")}<section class="card stack center">${ikon("kupa", "dev")}<h3>Şu an planlanmış turnuva yok</h3><p class="mute">Yenisi kurulunca ana sayfada görünür.</p></section>`;
    if (d.faz === "bekle") return `${bas}<div class="cols"><div class="stack"><section class="card q gecebas center">${ikon("oz-yilbasi", "buyuk")}<p class="cat">Başlamasına</p><div class="ver" id="gsay">${sayac(d.bas - simdi())}</div><p>${zaman(d.bas)}</p><p class="mute">${d.kisi ? `${d.kisi} kişi yerini aldı` : "İlk katılan sen ol"}</p></section>
      ${d.kayitli ? `<p class="info">Yerin hazır. Saat gelince bu sayfada kal, soru kendiliğinden açılır.</p>${X.pushOn() ? "" : '<button class="btn full" data-do="page" data-p="ayarlar">Hatırlatma için bildirimleri aç</button>'}` : '<button class="btn main full" data-do="gecekatil">Yerimi al</button>'}<button class="btn full" data-do="gecepay">Arkadaşlarını çağır</button></div><div class="stack">${odul(d)}${kural(d)}</div></div>`;
    const nokta = `<div class="nokta" aria-label="${d.n} sorudan ${Math.min(d.i + 1, d.n)}. soru">${Array.from({ length: d.n }, (_, i) => `<i class="${i < d.i ? "ok" : i === d.i ? "now" : ""}"></i>`).join("")}</div>`;
    if (d.faz === "bitti") return `${bas}<div class="cols"><div class="stack"><section class="card q center">${ikon(MED[(d.ben?.s ?? 9) - 1] ?? "madalya", "dev")}<h3>${d.ben ? `${d.ben.s}. oldun` : "Turnuva bitti"}</h3>${d.ben ? `<p>${d.oynayan} kişi arasında ${d.ben.p} puan</p>` : ""}${d.kazanc ? `<p class="info">${coin(d.kazanc)} hesabına eklendi.</p>` : ""}</section><section class="card"><h3>Sıralama</h3>${sira(d.sira) || '<p class="mute">Kimse oynamadı.</p>'}</section></div>
      <section class="card stack"><h3>Sorular ve cevaplar</h3>${d.sonuc.map((s, i) => `<div class="gson"><b>${i + 1}. ${esc(s.q)}${s.ad ? ` (${esc(s.ad)})` : ""}</b><p class="mute sm">Doğrusu ${fmt(s.a, s.s)}, ${s.v === null ? "cevap vermedin" : `sen ${fmt(s.v, s.s)} dedin: ${s.p} puan`}</p></div>`).join("")}</section></div>`;
    const soru = `<section class="card q"><div class="row between"><span class="cat">${esc(d.soru.c)}</span><span class="mute sm">Soru ${d.i + 1} / ${d.n}</span></div>${qimg(d.soru)}<h2>${esc(d.soru.q)}</h2>${d.faz === "cevap" && d.soru.ad ? `<p>${esc(d.soru.ad)}</p>` : ""}</section>`;
    if (d.faz === "cevap") return `${bas}${nokta}<div class="cols play"><div class="stack">${soru}<section class="card center stack"><p class="cat">Doğru cevap</p><div class="ver">${fmt(d.a, d.soru.s)}</div><p>${d.cevabim === null ? "Bu soruya cevap vermedin." : `Sen ${fmt(d.cevabim, d.soru.s)} dedin: <b>+${d.p} puan</b>`}</p></section></div><section class="card"><div class="row between"><h3>Sıralama</h3><span class="mute sm" id="gsay">${sayac(d.kalan)}</span></div>${sira(d.sira) || '<p class="mute">Henüz cevap veren yok.</p>'}${d.ben && d.ben.s > 10 ? `<p class="info">Sen ${d.ben.s}. sıradasın, ${d.ben.p} puan.</p>` : ""}</section></div>`;
    const yan = yandi(), kilit = d.cevabim !== null;
    return `${bas}${nokta}<div class="gecebar" aria-hidden="true"><i id="gbar"></i></div><div class="cols play">${soru}<div class="stack">${kilit ? `<section class="card center stack"><p class="cat">Cevabın kilitlendi</p><div class="ver">${fmt(d.cevabim, d.soru.s)}</div><p class="mute">Süre bitince doğru cevap herkese aynı anda açılır.</p></section>` : yan ? '<section class="card center"><h3>Uygulamadan çıktın</h3><p class="mute">Bu soruya cevap veremezsin. Sıradaki soruda buradayız.</p></section>' : `<form class="card stack turn" data-form="gececevap"><h3>Tahminin ne?</h3><input class="field guess" id="gc" inputmode="decimal" autocomplete="off" maxlength="22" aria-label="Tahminin" placeholder="Bir sayı yaz"><div class="read" id="gcread"></div><button class="btn main full" type="submit">Cevabı kilitle</button></form>`}<p class="center mute"><span id="gsay">${sayac(d.kalan)}</span> kaldı</p></div></div>`;
  }
  function yolla(v) { const k = anahtar(D); if (gonderilen === k || D.faz !== "soru" || D.cevabim !== null || yandi()) return; gonderilen = k; const b = $("[data-form=gececevap] button"); if (b) { b.disabled = true; b.textContent = "Kilitleniyor…"; } X.play("lock"); const bas = { act: "cevap", id: D.id, i: D.i, v }; const git = () => (bekle ? setTimeout(git, 80) : cek(bas)); git(); }
  function tik() {
    if (X.page !== "gece" || document.visibilityState !== "visible") return; if (!D) return void (sonraki < Date.now() && cek()); if (D.yok) return;
    const an = geceAn(D, simdi()), g = $("#gsay"); if (g && an.faz === D.faz && an.i === D.i) g.textContent = sayac(an.kalan); else if (g && D.faz === "soru") g.textContent = "00:00";
    const b = $("#gbar"); if (b) b.style.transform = `scaleX(${an.faz === "soru" && an.i === D.i ? an.kalan / D.sure : 0})`;
    if (D.faz === "soru" && an.faz === "soru" && an.kalan < 5000 && D.cevabim === null && !yandi()) { const s = Math.ceil(an.kalan / 1000); if (s !== bip) { bip = s; if (!store.get("nocount", false)) X.play("countdown"); } }
    // Süre biterken yazılmış ama kilitlenmemiş cevap boşa gitmesin.
    if (D.faz === "soru" && an.i === D.i && (an.faz === "topla" || an.kalan < 250) && D.cevabim === null) { const v = parseNum($("#gc")?.value ?? ""); if (v !== null) yolla(v); }
    if (Date.now() >= sonraki) { sonraki = Infinity; cek(); }
  }
  setInterval(tik, 200);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") { if (X.page === "gece" && D?.faz === "soru" && D.cevabim === null && gonderilen !== anahtar(D) && geceAn(D, simdi()).faz === "soru" && !window.arenaYenile) store.set("gecekac", anahtar(D)); return; }
    if (X.page === "gece") { const k = D && yandi(); cek().then(() => { if (k && X.page === "gece") X.yeniSayfa(); }); }
  });
  /** Ana sayfa kartı. */
  function ana() {
    const g = X.me?.gece; if (!g) return ""; const f = g.now - (X.meAt ?? Date.now()), kal = g.bas - Date.now() - f, canli = !g.bitti && kal <= 0;
    return `<button class="look ozh geceh ${canli ? "canli" : ""}" data-do="page" data-p="gece">${ikon(g.bitti ? "kupa" : "oz-yilbasi")}<span class="grow"><b>${esc(g.ad)}</b><span class="sm">${g.bitti ? "Bitti, sonuçlara bak" : canli ? "Şu an oynanıyor, hemen katıl" : `${zaman(g.bas)}. ${sayac(kal)} kaldı`}</span></span><span class="tag ${g.kayitli || canli ? "go" : ""}">${canli ? "Canlı" : g.bitti ? "Sonuç" : g.kayitli ? "Yerin hazır" : `${GECE_GOLD[0].toLocaleString("tr-TR")} altın`}</span></button>`;
  }
  function kutla() { const y = X.me?.gece?.yeni; if (!y || X.dlgOpen || X.screen !== "home") return; const ad = X.me.gece.ad; X.me.gece.yeni = null; X.chime(); X.open(`<div class="stack center won">${ikon(MED[y.s - 1] ?? "madalya", "dev")}<h3>${esc(ad)}: ${y.s}. oldun</h3>${y.gold ? `<p>${coin(y.gold)} hesabına eklendi.</p>` : ""}<button class="btn main full" data-do="page" data-p="gece">Sonuçlara bak</button><button class="btn ghost full" data-do="close">Kapat</button></div>`); X.api("/gece", { act: "gordu" }).catch(() => {}); }

  /* ---------- sahibin sayfası ---------- */
  function sahipHtml(h) {
    if (!h) return ""; const s = h.simdi, yerel = s ? new Date(s.bas + DAMGA).toISOString() : new Date(Date.now() + DAMGA + 864e5).toISOString().slice(0, 11) + "21:00";
    return `<section class="card stack"><h3>Büyük turnuva</h3>${s ? `<p><b>${esc(s.ad)}</b>, ${zaman(s.bas)}. ${s.kisi} kişi yerini aldı.</p>` : '<p class="mute">Kurulu turnuva yok. Yenisini kurunca herkesin ana sayfasında görünür.</p>'}
      <form class="stack" data-form="gecekur"><div class="alan"><label for="gkad">Adı</label><input class="field sm2" id="gkad" maxlength="40" value="${esc(s?.ad ?? "")}" placeholder="Cuma Gecesi Turnuvası"></div><div class="alan"><label for="gkbas">Başlangıç, Türkiye saatiyle</label><input class="field sm2" id="gkbas" type="datetime-local" value="${yerel.slice(0, 16)}"></div>
      <div class="alan"><label for="gkn">Soru sayısı</label><select class="field sm2" id="gkn">${[8, 12, 16, 20].map((n) => `<option ${n === (s?.n ?? h.n) ? "selected" : ""}>${n}</option>`).join("")}</select></div><button class="btn main full" type="submit">${s ? "Değişikliği kaydet" : "Turnuvayı kur"}</button>${s ? '<button class="btn ghost full" type="button" data-do="geceiptal">Turnuvayı iptal et</button>' : ""}</form></section>`;
  }
  return {
    ana, kutla, sahipHtml, hub: [{ p: "gece", ikon: "kupa", renk: "ozk", ad: "Büyük turnuva", ne: (m) => (m?.gece ? (m.gece.bitti ? "Bitti, sonuçlara bak" : zaman(m.gece.bas)) : "Yenisi yakında") }],
    pages: { gece: { html, open() { D = null; hata = false; sonraki = Infinity; bekle = false; cek(); } } },
    do: {
      async gecekatil(b) { b.disabled = true; const d = await cek({ act: "katil" }); if (d) { X.chime(); toast("Yerin hazır."); X.loadMe(); } else b.disabled = false; },
      async gecepay() { const url = location.origin + "/s/gece", text = `${D.ad}: ${zaman(D.bas)}. Herkes aynı anda oynuyor, sen de gel!`; try { if (navigator.share) await navigator.share({ title: D.ad, text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); toast("Davet kopyalandı."); } } catch (e) { if (e.name !== "AbortError") toast("Paylaşılamadı."); } },
      geceiptal: () => X.confirmBox("Turnuvayı iptal et", "Ana sayfadan kalkar, yerini alanların kaydı silinir.", "İptal et", () => X.sahipCall({ act: "geceIptal" })),
    },
    forms: {
      gececevap() { const v = parseNum($("#gc").value); if (v === null) return toast("Sadece sayı yaz. Örnek: 1453 ya da 8,3"); yolla(v); },
      gecekur() { const bas = Date.parse($("#gkbas").value + ":00+03:00"); if (!Number.isFinite(bas)) return toast("Başlangıç gününü ve saatini seç."); X.sahipCall({ act: "geceKur", ad: $("#gkad").value, bas, n: Number($("#gkn").value) }); },
    },
    input(e) { if (e.target.id === "gc") { const v = parseNum(e.target.value); $("#gcread").innerHTML = v === null ? (e.target.value.trim() ? "Sadece sayı yaz" : "") : `Tahminin: <b>${esc(fmt(v, D.soru.s))}</b>`; } },
  };
}
