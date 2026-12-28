// Aylık sezon yolu ile oyuncuların soru gönderme ve sahibin onaylama sayfaları.
import { ONERI_GOLD, XP, YOL_ADIM, YOL_GUNLUK, carkOdul, yol } from "/ilerleme.js";
export function sezonBolum(X) {
  const { $, esc, disc, coin, toast, pageHead, parseNum, store, ITEMS } = X, gun = (ms) => { const g = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5); return g ? `${g} gün` : h ? `${h} saat` : `${Math.max(1, Math.ceil(ms / 6e4))} dakika`; };
  const urun = (id) => ITEMS.find((i) => i.id === id)?.name ?? "Ürün", ikon = (k, c = "") => `<img class="ikon ${c}" src="/kozmetik/ikon/${k}.webp" alt="">`;
  const odulAdi = (o) => (o.esya ? urun(o.esya) : o.altin ? `${o.altin} altın` : o.t === "altin" ? `${o.v.toLocaleString("tr-TR")} altın` : o.t === "cerceve" ? `${urun(o.v)} çerçevesi` : o.t === "joker" ? carkOdul(o.v).y.toLocaleLowerCase("tr-TR").replace(/^./, (c) => c.toLocaleUpperCase("tr-TR")) + " jokeri" : "Sürpriz ürün");
  const hazir = (s) => Math.max(0, Math.min(30, Math.floor(s.p / YOL_ADIM)) - s.al);
  /* ---------- sezon yolu ---------- */
  function html() {
    const s = X.me?.sezon; if (!s) return `${pageHead("Sezon yolu")}<p class="mute center">Yükleniyor…</p>`;
    const l = yol(s.ay), n = Math.min(30, Math.floor(s.p / YOL_ADIM)), h = hazir(s);
    return `${pageHead(s.ad, X.goldBtn())}<div class="cols"><div class="stack"><section class="card q stack yolust"><p class="cat">${s.acik ? `Bitmesine ${gun(s.kalan)} var` : `${gun(s.kalan)} sonra başlıyor`}</p><div class="row">${disc({ ...X.me, fr: l[29].t === "cerceve" ? l[29].v : X.me.fr }, "big")}<div class="grow"><h3>${n} / 30 basamak</h3><div class="bar"><i style="transform:scaleX(${n >= 30 ? 1 : (s.p % YOL_ADIM) / YOL_ADIM})"></i></div><p class="sm">${n >= 30 ? "Yolu tamamladın." : s.acik ? `Sıradaki basamağa ${YOL_ADIM - (s.p % YOL_ADIM)} puan` : "Puanlar başlangıç gününden sonra işler."}</p></div></div>
      ${h ? `<button class="btn main full" data-do="sezonal">${h} ödülü birden al</button>` : ""}</section>
      <section class="card stack"><h3>Puan nasıl kazanılır?</h3><dl class="bill"><div><dt>Maç bitirmek</dt><dd>${XP.mac}</dd></div><div><dt>Birinci olmak</dt><dd>+${XP.birinci}</dd></div><div><dt>Her tam isabet</dt><dd>+${XP.tam}</dd></div><div><dt>Günlük görev</dt><dd>+${XP.gorev}</dd></div><div><dt>Günün sorusu</dt><dd>+${YOL_GUNLUK}</dd></div></dl><p class="mute sm">Maçlar en az 2 telefonla ve en az 5 soruyla oynanınca sayılır. Yol tamamen ücretsizdir. Almayı unuttuğun ödüller sezon bitince hesabına geçer.</p></section></div>
      <section class="card yol">${l.map((o, i) => `<div class="yb ${i < s.al ? "al" : i < n ? "hazir" : ""} ${(i + 1) % 10 === 0 ? "buyuk" : ""}"><i>${i + 1}</i>${o.t === "cerceve" ? disc({ ...X.me, fr: o.v }) : o.t === "altin" ? `<span class="ybc">${coin("").replace(">0<", "><")}</span>` : ikon(o.t === "esya" ? "hediye" : "cark")}<b class="grow">${odulAdi(o)}</b>${i < s.al ? '<span class="tag go">Alındı</span>' : i < n ? '<span class="tag">Hazır</span>' : ""}</div>`).join("")}</section></div>`;
  }
  const ana = () => { const s = X.me?.sezon; if (!s) return ""; const h = hazir(s), n = Math.min(30, Math.floor(s.p / YOL_ADIM)); return `<button class="look ozh sezonh" data-do="page" data-p="sezon">${ikon("hedef")}<span class="grow"><b>${s.ad} yolu</b><span class="sm">${!s.acik ? `${gun(s.kalan)} sonra başlıyor, 30 ödül` : h ? `${h} ödülün hazır` : `${n} / 30 basamak, ${gun(s.kalan)} kaldı`}</span></span>${h ? '<span class="tag go">Ödülü al</span>' : ""}</button>`; };

  /* ---------- soru gönder ---------- */
  let O = null; const DUR = { bekle: ["İnceleniyor", ""], onay: ["Oyunda", "go"], red: ["Alınmadı", "no"] };
  async function cagir(b) { try { O = await X.api("/oneri", b); if (X.page === "oneri") { if (b.act === "yaz") X.yeniSayfa(); else X.drawPage(); } return true; } catch (e) { toast(/fetch|JSON/i.test(e.message) ? "Bağlantı yok, yeniden dene." : e.message); return false; } }
  const sec = (id, cats, c) => `<select class="field sm2" id="${id}"><option value="">Kategori seç</option>${cats.map((x) => `<option ${x === c ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>`, say = (a) => String(a).replace(".", ",");
  function oneriHtml() {
    if (!O) return `${pageHead("Kendi sorunu yaz")}<p class="mute center">Yükleniyor…</p>`;
    return `${pageHead("Kendi sorunu yaz")}<div class="cols"><form class="card stack" data-form="oneri"><p>Sorun onaylanınca herkesin maçında çıkar, altında senin adın yazar. Onaylanan her soru ${coin(ONERI_GOLD)} kazandırır.</p>
      <div class="alan"><label for="oq">Soru</label><input class="field sm2" id="oq" maxlength="160" autocomplete="off" placeholder="Kız Kulesi kaç metredir?"></div><div class="alan"><label for="oa">Cevap, yalnızca sayı</label><input class="field sm2" id="oa" inputmode="decimal" autocomplete="off" maxlength="22"></div><div class="alan"><label for="oc">Kategori</label>${sec("oc", O.cats)}</div><label class="onay"><input type="checkbox" id="oy"> Cevap bir yıl</label><div class="alan"><label for="ok">Cevabı nereden biliyorsun?</label><input class="field sm2" id="ok" maxlength="120" autocomplete="off" placeholder="Site ya da kitap adı"></div><button class="btn main full" type="submit">Soruyu gönder</button><p class="mute sm">Kendi yazdığın soru, senin oynadığın maçlarda çıkmaz. Aynı anda en çok ${O.en} soru bekleyebilir.</p></form>
      <section class="card stack"><h3>Gönderdiklerin</h3>${O.list.map((s) => `<div class="gson"><div class="row between"><b>${esc(s.q)}</b><span class="tag ${DUR[s.st][1]}">${DUR[s.st][0]}</span></div><p class="mute sm">Cevap ${say(s.a)}, ${esc(s.c)}</p>${s.st === "onay" ? "" : `<button class="btn ghost" data-do="onerisil" data-id="${esc(s.id)}">Sil</button>`}</div>`).join("") || '<p class="mute">Henüz soru göndermedin.</p>'}</section></div>`;
  }
  function sahipHtml(h) {
    if (!h) return "";
    return `<section class="card stack"><h3>Oyuncuların gönderdiği sorular <span class="mute sm">${h.list.length}</span></h3><p class="mute sm">Cevabı kontrol etmeden onaylama. Gerekirse düzeltip onayla. Oyunda ${h.onayli} oyuncu sorusu var.</p>${h.list.map((s) => `<form class="gson stack" data-form="onerionay" data-id="${esc(s.id)}"><p class="mute sm">${esc(s.ad || "Bir oyuncu")}${s.kaynak ? `. Kaynak: ${esc(s.kaynak)}` : ""}</p><input class="field sm2" name="q" maxlength="160" aria-label="Soru" value="${esc(s.q)}"><input class="field sm2" name="a" inputmode="decimal" aria-label="Cevap" value="${say(s.a)}">${sec("oc-" + esc(s.id), h.cats, s.c)}<label class="onay"><input type="checkbox" name="y" ${s.yil ? "checked" : ""}> Cevap bir yıl</label><div class="row wrap"><button class="btn main" type="submit">Onayla</button><button class="btn" type="button" data-do="onerired" data-id="${esc(s.id)}">Alma</button><a class="btn ghost" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(s.q)}">Kontrol et</a></div></form>`).join("") || '<p class="mute">Bekleyen soru yok.</p>'}</section>
      <section class="card stack"><h3>Yedek</h3><p class="mute sm">Bütün hesapların tam kopyası. Bilgisayarındaki otomatik yayın da her gün bir yedek alır. Dosyada telefon numaraları bulunur, kimseyle paylaşma.</p><button class="btn full" data-do="yedekal">Yedeği şimdi indir</button></section>`;
  }
  return {
    ana, sahipHtml,
    hub: [{ p: "sezon", ikon: "hedef", renk: "ligk", ad: "Sezon yolu", ne: (m) => (m?.sezon ? (m.sezon.acik ? `${Math.min(30, Math.floor(m.sezon.p / YOL_ADIM))} / 30 basamak` : `${gun(m.sezon.kalan)} sonra başlıyor`) : "30 basamak, 30 ödül") }, { p: "oneri", ikon: "blof", renk: "gunk", ad: "Kendi sorunu yaz", ne: () => `Onaylanana ${ONERI_GOLD} altın` }],
    pages: { sezon: { html, open: async () => { await X.loadMe(); if (X.page === "sezon") X.drawPage(); } }, oneri: { html: oneriHtml, open: () => { O = null; cagir({}); } } },
    do: {
      async sezonal(b) { b.disabled = true; const d = await X.act("/sezon", {}); if (d?.sezonAlinan) { X.chime(); X.open(`<div class="stack center won"><h3>${d.sezonAlinan.length === 1 ? "Ödülün" : "Ödüllerin"}</h3><div class="stack">${d.sezonAlinan.map((o) => `<p class="info">${o.n}. basamak: ${esc(odulAdi(o))}</p>`).join("")}</div><button class="btn main full" data-do="close">Harika</button></div>`); } if (X.page === "sezon") X.drawPage(); },
      onerisil: (b) => { b.disabled = true; cagir({ act: "sil", id: b.dataset.id }); }, onerired: (b) => { b.disabled = true; X.sahipCall({ act: "oneriRed", oid: b.dataset.id }); },
      async yedekal(b) {
        const t = b.textContent; b.disabled = true; b.textContent = "Hazırlanıyor…";
        try { const r = await fetch("/api/sahip/yedek", { headers: { "x-sahip": store.get("sahip", "") } }); if (!r.ok) throw 0; const y = await r.text(); if (!JSON.parse(y.trim().split("\n").at(-1)).son) throw 0; const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([y])); a.download = `tahmin-arenasi-yedek-${new Date().toISOString().slice(0, 10)}.ndjson`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); toast("Yedek indirildi."); } catch { toast("Yedek alınamadı, yeniden dene."); }
        b.disabled = false; b.textContent = t;
      },
    },
    forms: {
      async oneri(f) { const a = parseNum($("#oa").value); if (!$("#oq").value.trim()) return toast("Soruyu yaz."); if (a === null) return toast("Cevap yalnızca sayı olmalı."); if (!$("#oc").value) return toast("Bir kategori seç."); const b = $("[type=submit]", f); b.disabled = true; if (await cagir({ act: "yaz", q: $("#oq").value, a, c: $("#oc").value, yil: $("#oy").checked, kaynak: $("#ok").value })) toast("Sorun gönderildi."); else b.disabled = false; },
      onerionay(f) { const a = parseNum(f.elements.a.value); if (a === null) return toast("Cevap yalnızca sayı olmalı."); $("[type=submit]", f).disabled = true; X.sahipCall({ act: "oneriOnay", oid: f.dataset.id, q: f.elements.q.value, a, c: $("select", f).value, yil: f.elements.y.checked }); },
    },
  };
}
