// Soru paketleri, televizyon penceresi ve sunucu sesi ayarı.
import { PAKET_MIN, PAKET_MAX, RENKLER } from "/ilerleme.js";
export function paketBolum(X) {
  const { esc, I, toast, open, pageHead, parseNum, store, $ } = X, SES = window.SunucuSesi;
  let L = null, T = null;                                         // T: düzenlenen paket taslağı
  const hataMsg = (e) => toast(/fetch|JSON/i.test(e.message) ? "Bağlantı yok, yeniden dene." : e.message);
  const cagir = async (b) => { try { const d = await X.api("/paket", b); if (d.list) L = d.list; return d; } catch (e) { hataMsg(e); return null; } };
  const sakla = () => store.set("taslak", T);
  const say = (v) => String(v).replace(".", ",");
  async function yukle() { await cagir({}); if (X.page === "paket" && !T) X.drawPage(); }
  const kapak = (p, alt) => `<div class="kapak k-${p.renk}"><img src="/kozmetik/ikon/paket.webp" alt=""><b>${esc(p.ad)}</b><small>${alt}</small></div>`;
  function liste() {
    return `${pageHead("Soru paketlerim")}<p class="mute">Aileniz, sınıfınız ya da arkadaş grubunuz için kendi sorularını hazırla. Paketi oda kurarken seçersin; o maçta sen sunucu olursun, yarışmazsın.</p>
      <button class="btn main full" data-do="pkyeni">Yeni paket hazırla</button>${store.get("taslak") ? '<button class="btn full" data-do="pktaslak">Yarım kalan pakete devam et</button>' : ""}
      ${!L ? '<p class="mute center">Yükleniyor…</p>' : L.length ? `<div class="pgr">${L.map((p) => `<section class="card stack">${kapak(p, `${p.qs.length} soru${p.alinan ? ", arkadaşından" : ""}`)}<div class="seg"><button data-do="pkduz" data-id="${p.id}">Düzenle</button><button data-do="pkpay" data-id="${p.id}">Arkadaşına ver</button><button data-do="pksil" data-id="${p.id}">Sil</button></div></section>`).join("")}</div>` : '<section class="card"><p class="mute">Henüz paketin yok. Örnek: “Dedem kaç yaşında evlendi?”, “Yazlığa kaç kilometre yol var?”</p></section>'}
      <p class="mute sm">Paketle oynanan maçlar altın, lig ve seviye puanı vermez.</p>`;
  }
  function duzen() {
    return `<header class="row between"><div class="row"><button class="icon" data-do="pkgeri" aria-label="Geri dön">${I.back}</button><h2 class="ptitle">${T.id ? "Paketi düzenle" : "Yeni paket"}</h2></div></header>
      <div class="cols"><div class="stack"><section class="card stack">${kapak({ renk: T.renk, ad: T.ad || "Paketin adı" }, `${T.qs.length} soru`)}<label class="lbl" for="pkad">Paketin adı</label><input class="field sm2" id="pkad" maxlength="30" autocomplete="off" placeholder="Bizim aile" value="${esc(T.ad)}">
        <label class="lbl">Kapak rengi</label><div class="renkler">${RENKLER.map((r) => `<button class="k-${r}" data-do="pkrenk" data-r="${r}" aria-pressed="${T.renk === r}" aria-label="${r}"></button>`).join("")}</div></section>
      <form class="card stack" data-form="pksoru"><h3>Soru ekle</h3><input class="field sm2" id="pkq" maxlength="160" autocomplete="off" aria-label="Soru" placeholder="Soruyu yaz"><input class="field sm2" id="pka" inputmode="decimal" autocomplete="off" aria-label="Cevap" placeholder="Cevap, yalnızca sayı"><button class="btn full" type="submit">Soruyu ekle</button>${store.get("own", []).length ? '<button class="btn ghost full" type="button" data-do="pkown">Ayarlardaki sorularımı ekle</button>' : ""}</form></div>
      <section class="card stack"><h3>Sorular <span class="mute sm">${T.qs.length} / ${PAKET_MAX}</span></h3>${T.qs.map((s, i) => `<div class="row between"><div><b>${i + 1}. ${esc(s.q)}</b><p class="mute sm">Cevap: ${say(s.a)}</p></div><div class="row"><button class="icon" data-do="pkdeg" data-i="${i}" aria-label="Soruyu değiştir">✎</button><button class="icon" data-do="pkcik" data-i="${i}" aria-label="Soruyu sil">${I.x}</button></div></div>`).join("") || '<p class="mute">Eklediğin sorular burada sıralanır.</p>'}</section></div>
      <div class="sticky"><button class="btn main full" data-do="pkkaydet" ${T.qs.length < PAKET_MIN ? "disabled" : ""}>${T.qs.length < PAKET_MIN ? `En az ${PAKET_MIN} soru gerekli, ${PAKET_MIN - T.qs.length} soru daha ekle` : "Paketi kaydet"}</button></div>`;
  }
  const yaz = () => { sakla(); X.yeniSayfa(); };
  /** Odadaki paket seçimi. Yalnızca kurucu kendi paketlerini görür. */
  function oda() {
    const S = X.S, p = S.paket; if (S.host && !L) { L = []; cagir({}).then(() => { if (X.screen === "lobby") X.render(); }); }
    if (!S.host) return p ? `<div class="set"><label class="lbl">Soru paketi</label><p>${esc(p.ad)}, ${p.n} soru${S.settings.karisik ? ", normal sorularla karışık" : ""}. Bu maç altın ve lig puanı vermez.</p></div>` : "";
    return `<div class="set"><label class="lbl">Soru paketi</label><div class="seg"><button data-do="pksec" data-id="" aria-pressed="${!p}">Normal sorular</button>${(L ?? []).map((x) => `<button data-do="pksec" data-id="${x.id}" aria-pressed="${p?.id === x.id}">${esc(x.ad)}</button>`).join("")}<button data-do="page" data-p="paket">+ Paket hazırla</button></div>
      ${p ? `<div class="seg two" style="margin-top:10px"><button data-do="set" data-k="karisik" data-v="false" aria-pressed="${!S.settings.karisik}">Yalnız bu paket</button><button data-do="set" data-k="karisik" data-v="true" aria-pressed="${S.settings.karisik}">Normal sorularla karışık</button></div><p class="info" style="margin-top:10px">Bu maçta sunucu sensin; cevapları bildiğin için yarışmazsın. Altın, lig ve seviye puanı verilmez.</p>` : ""}</div>`;
  }

  /* ---------- televizyon ---------- */
  const tvBox = () => { const u = location.host + "/tv"; open(`<div class="stack center"><img class="ikon buyuk" src="/kozmetik/ikon/tv.webp" alt="" style="margin:auto"><h3>Televizyonda aç</h3><p class="mute">Televizyonun internet tarayıcısına bu adresi yaz:</p><p class="tvadr">${u}</p><p class="mute">Sonra oda kodunu gir:</p><div class="ver">${esc(X.code)}</div><p class="mute sm">Televizyon oyuncu sayılmaz. Bilgisayarın televizyona bağlıysa aşağıdaki düğmeyi kullan.</p><a class="btn main full" href="/tv#${X.code}" target="_blank" rel="noopener" data-do="close">Bu cihazda aç</a><button class="btn full" data-do="tvkopya">Adresi kopyala</button><button class="btn ghost full" data-do="close">Kapat</button></div>`); };

  /* ---------- sunucu sesi ---------- */
  const acik = () => store.get("sunucu", false) && SES?.durum() === "var";
  let sonSes = null;
  /** Her durum gelişinde çağrılır: ses bu cihazdaysa okur, sahipsizse ve ayar açıksa üstlenir. */
  function durum(S) {
    if (S.ses === "ben") { if (acik()) SES.oda(S); else { SES?.sus(); X.send({ t: "ses", on: false }); } }
    else { if (sonSes === "ben") { SES.sus(); if (S.ses === "baska") { store.set("sunucu", false); toast("Sunucu sesi artık başka bir cihazdan geliyor."); } } else if (!S.ses && acik()) X.send({ t: "ses", on: true }); }
    sonSes = S.ses;
  }
  const sesAyar = () => { const d = SES?.durum() ?? "yok", on = store.get("sunucu", false) && d !== "yok"; return d === "yok" ? `<div class="switch" style="cursor:default"><span class="grow"><b>Sunucu sesi</b><span class="mute sm">Bu cihazda Türkçe ses yok. Telefonun ya da bilgisayarın konuşma ayarlarından Türkçe ses ekleyebilirsin.</span></span></div>` : `<button class="switch" role="switch" aria-checked="${on}" data-do="sessec"><span class="grow"><b>Sunucu sesi</b><span class="mute sm">Soruyu ve kazananı Türkçe okur. Odada tek cihazdan ses çıkar.</span></span><i></i></button>`; };
  SES?.degisince(() => { if (X.page === "ayarlar") X.drawPage(); });

  return {
    oda, durum, sesAyar, ayril() { SES?.sus(); sonSes = null; },
    async al(link) { const d = await cagir({ act: "bak", link }); if (!d) return; const p = d.paket; open(`<div class="stack">${kapak(p, `${p.n} soru`)}<h3>${esc(p.kim)} sana bir soru paketi verdi</h3><p class="mute">Eklersen soruları ve cevapları görürsün. Bu paketle oda kurduğunda sunucu sen olursun.</p>${p.var ? '<p class="info">Bu paket zaten sende var.</p>' : `<button class="btn main full" data-do="pkal" data-l="${esc(link)}">Paketlerime ekle</button>`}<button class="btn ghost full" data-do="close">Kapat</button></div>`); },
    hub: [{ p: "paket", ikon: "paket", renk: "pakk", ad: "Soru paketlerim", ne: () => "Kendi sorularınla oyna" }],
    pages: { paket: { html: () => (T ? duzen() : liste()), open: yukle } },
    do: {
      pkyeni() { T = { ad: "", renk: RENKLER[0], qs: [] }; X.yeniSayfa(); scrollTo(0, 0); }, pktaslak() { T = store.get("taslak"); X.yeniSayfa(); },
      pkgeri() { T = null; X.yeniSayfa(); }, pkrenk(b) { T.renk = b.dataset.r; yaz(); },
      pkduz(b) { const p = L.find((x) => x.id === b.dataset.id); T = { id: p.id, ad: p.ad, renk: p.renk, qs: p.qs.map((x) => ({ ...x })) }; X.yeniSayfa(); scrollTo(0, 0); },
      pkcik(b) { T.qs.splice(b.dataset.i, 1); yaz(); }, pkdeg(b) { const [s] = T.qs.splice(b.dataset.i, 1); yaz(); $("#pkq").value = s.q; $("#pka").value = say(s.a); $("#pkq").focus(); },
      pkown() { const v = new Set(T.qs.map((x) => x.q)); T.qs = [...T.qs, ...store.get("own", []).filter((x) => !v.has(x.q)).map(({ q, a }) => ({ q, a }))].slice(0, PAKET_MAX); yaz(); },
      async pkkaydet(b) { if ((T.ad ?? "").trim().length < 2) { $("#pkad").focus(); return toast("Pakete bir ad ver."); } b.disabled = true; const d = await cagir({ act: "kaydet", ...T }); if (!d) { b.disabled = false; return; } T = null; store.set("taslak", null); X.yeniSayfa(); scrollTo(0, 0); toast("Paketin hazır. Oda kurarken seçebilirsin."); },
      pksil(b) { const p = L.find((x) => x.id === b.dataset.id); X.confirmBox("Paketi sil", `${esc(p.ad)} silinir. Linkle verdiğin kopyalar arkadaşlarında kalır.`, "Sil", async () => { await cagir({ act: "sil", id: p.id }); X.drawPage(); }); },
      async pkpay(b) { const p = L.find((x) => x.id === b.dataset.id), url = `${location.origin}/p/${p.link}`; if (navigator.share && /Android|iP/.test(navigator.userAgent)) { try { return await navigator.share({ title: p.ad, text: `Tahmin Arenası soru paketi: ${p.ad}`, url }); } catch (e) { if (e.name === "AbortError") return; } } try { await navigator.clipboard.writeText(url); toast("Paketin linki kopyalandı. Yalnız linki verdiğin kişi görür."); } catch { toast(url); } },
      async pkal(b) { b.disabled = true; const d = await cagir({ act: "al", link: b.dataset.l }); X.close(); if (d) { toast("Paket eklendi."); X.openPage("paket"); } },
      pksec(b) { const id = b.dataset.id || null, n = store.get("name", ""); if (X.send({ t: "paket", id }) && !id && X.S.paket && n && store.get("watch") !== X.code) X.send({ t: "join", name: n }); },
      tv: tvBox, async tvkopya() { try { await navigator.clipboard.writeText(`${location.origin}/tv#${X.code}`); toast("Adres kopyalandı."); } catch { toast(`${location.host}/tv`); } },
      sessec() { const on = !store.get("sunucu", false); store.set("sunucu", on); if (!on) SES.sus(); if (X.code) X.send({ t: "ses", on, zorla: true }); if (X.page) X.drawPage(); else { X.close(); toast(on ? "Sunucu sesi bu cihazda açık." : "Sunucu sesi kapandı."); } },
    },
    forms: {
      pksoru() { const q = $("#pkq").value.trim(), a = parseNum($("#pka").value); if (q.length < 6) return toast("Soruyu biraz daha açık yaz."); if (a === null) return toast("Cevap bir sayı olmalı."); if (T.qs.length >= PAKET_MAX) return toast(`Bir pakette en fazla ${PAKET_MAX} soru olur.`); if (T.qs.some((x) => x.q.toLocaleLowerCase("tr-TR") === q.toLocaleLowerCase("tr-TR"))) return toast("Bu soru pakette zaten var."); T.qs.push({ q, a }); yaz(); $("#pkq").focus(); },
    },
    input(e) { if (e.target.id === "pkad" && T) { T.ad = e.target.value; sakla(); const b = $(".kapak b"); if (b) b.textContent = T.ad || "Paketin adı"; } },
  };
}
