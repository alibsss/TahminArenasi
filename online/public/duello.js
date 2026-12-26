// Düello: arkadaşınla aynı 5 soruyu, ikinizin de istediği saatte.
import { DUELLO_GOLD, DUELLO_GUN } from "/ilerleme.js";
import { kartPaylas } from "/kart.js";
export function duelloBolum(X) {
  const { esc, disc, nm, coin, I, toast, open, pageHead, fmt, parseNum, qimg, $ } = X;
  let L = null, D = null, GOR = null, bekle = false;
  const kalan = (ms) => (ms > 36e5 ? `${Math.floor(ms / 36e5)} saat kaldı` : `${Math.max(1, Math.ceil(ms / 6e4))} dakika kaldı`);
  async function cagir(b = {}) {
    if (bekle) return null; bekle = true;
    try { const d = await X.api("/duello", b); if (d.list) L = d.list; if (d.gold !== undefined && X.me) X.me.gold = d.gold; return d; }
    catch (e) { toast(/fetch|JSON/i.test(e.message) ? "Bağlantı yok. Cevapların kayıtlı, birazdan devam et." : e.message); return null; } finally { bekle = false; }
  }
  const ciz = (ust) => { if (X.page === "duello") { X.yeniSayfa(); if (ust) scrollTo(0, 0); } };
  const SON = { ben: ["Kazandın", "go"], o: ["Kaybettin", "no"], esit: ["Berabere", ""], sure: ["Süre doldu", ""], red: ["Kabul edilmedi", ""] };
  const satir = (d) => `<button class="look" data-do="dgit" data-id="${d.id}">${disc(d.o)}<span class="grow"><b>${nm(d.o)}</b><span class="mute sm">${d.bitti ? (d.p !== undefined ? `${d.p} – ${d.po}${d.gold ? `, +${d.gold} altın` : ""}` : SON[d.sonuc][0]) : d.i < d.n ? `${d.oBitti ? "O bitirdi. " : ""}${kalan(d.kalan)}` : `Rakip bekleniyor, ${kalan(d.kalan)}`}</span></span>${d.bitti ? `<span class="tag ${SON[d.sonuc][1]}">${SON[d.sonuc][0]}</span>` : d.i < d.n ? `<span class="tag go">${d.i ? "Devam et" : "Oyna"}</span>` : ""}</button>`;
  function liste() {
    const a = L?.filter((d) => !d.bitti) ?? [], b = L?.filter((d) => d.bitti) ?? [];
    return `${pageHead("Düello", X.goldBtn())}<div class="cols"><div class="stack"><section class="card q ligust"><img class="ikon buyuk" src="/kozmetik/ikon/duello.webp" alt=""><div><h3>Aynı 5 soru, iki kişi</h3><p class="sm">İkiniz de istediğiniz saatte oynarsınız. 24 saatiniz var. Kazanan ${DUELLO_GOLD} altın alır.</p></div></section>
      <button class="btn main full" data-do="dsec">Arkadaşına meydan oku</button><section class="card stack"><h3>Süren düellolar</h3>${!L ? '<p class="mute">Yükleniyor…</p>' : a.map(satir).join("") || '<p class="mute">Süren düellon yok.</p>'}</section></div>
      <section class="card stack"><h3>Biten düellolar</h3>${b.map(satir).join("") || '<p class="mute">Sonuçlar burada durur.</p>'}<p class="mute sm">Aynı arkadaşınla günde en çok ${DUELLO_GUN} düello altın verir. Süre dolarsa ya da berabere biterse altın verilmez.</p></section></div>`;
  }
  const bas = (t) => `<header class="row between"><div class="row"><button class="icon" data-do="dgeri" aria-label="Geri dön">${I.back}</button><h2 class="ptitle">${t}</h2></div></header>`;
  function tek() {
    const d = D;
    if (d.soru) return `${bas("Düello")}<div class="row" style="justify-content:center">${disc(d.o)}<b>${esc(d.o.name)} karşısında</b></div><div class="nokta">${Array.from({ length: d.n }, (_, i) => `<i class="${i < d.i ? "ok" : i === d.i ? "now" : ""}"></i>`).join("")}</div>
      <div class="cols play"><section class="card q"><div class="row between"><span class="cat">${esc(d.soru.c)}</span><span class="mute sm">Soru ${d.i + 1} / ${d.n}</span></div>${qimg(d.soru)}<h2>${esc(d.soru.q)}</h2></section><div class="stack"><form class="card stack turn" data-form="duello"><h3>Tahminin ne?</h3><input class="field guess" id="dg" inputmode="decimal" autocomplete="off" maxlength="22" aria-label="Tahminin" placeholder="Bir sayı yaz"><div class="read" id="dread"></div><button class="btn main full" type="submit">Cevabı kilitle</button></form><p class="mute sm center">Rakibinin cevapları ikiniz de bitirince görünür. Gördüğün soruyu cevaplamadan uygulamadan çıkarsan o soru 0 sayılır.</p>${!d.benim && !d.i ? `<button class="btn ghost full" data-do="dred" data-id="${d.id}">Bu düelloyu istemiyorum</button>` : ""}</div></div>`;
    if (!d.bitti) return `${bas("Düello")}<section class="card stack center">${disc(d.o, "huge")}<h3>${esc(d.o.name)} bekleniyor</h3><p class="mute">Sen bitirdin. O da bitirince sonucu bildirimle öğrenirsin. ${kalan(d.kalan)}.</p><button class="btn full" data-do="dgeri">Düellolara dön</button></section>`;
    if (!d.cevap) return `${bas("Düello")}<section class="card stack center">${disc(d.o, "huge")}<h3>${SON[d.sonuc][0]}</h3><p class="mute">${d.sonuc === "sure" ? "24 saat içinde iki taraf da bitirmediği için sayılmadı." : `${esc(d.o.name)} bu düelloyu oynamadı.`}</p><button class="btn full" data-do="dgeri">Düellolara dön</button></section>`;
    const ben = { ...X.me, name: X.store.get("name", "") || X.me?.name || "Sen" };
    return `${bas("Düello sonucu")}<div class="cols"><div class="stack"><section class="card q stack center"><div class="kvs"><div>${disc(ben, "big")}<b>${esc(ben.name)}</b><strong class="ver">${d.p}</strong></div><i>–</i><div>${disc(d.o, "big")}<b>${esc(d.o.name)}</b><strong class="ver">${d.po}</strong></div></div><h2>${{ ben: "Düelloyu kazandın", o: "Bu sefer rakibin kazandı", esit: "Berabere" }[d.sonuc]}</h2>${d.gold ? `<p>${coin(d.gold)} hesabına eklendi</p>` : d.sonuc === "ben" ? '<p class="mute sm">Bu arkadaşınla bugünkü ödüllü düelloların doldu.</p>' : ""}${d.p === d.po && d.sonuc !== "esit" ? '<p class="mute sm">Puanlar eşit; daha çok soruda yakın olan kazandı.</p>' : ""}</section>
      <button class="btn main full" data-do="dmeydan" data-pid="${d.o.pid}">Yeniden meydan oku</button><button class="btn full" data-do="dpay">${I.share} Sonucu paylaş</button></div>
      <section class="card stack"><h3>Cevaplar</h3>${d.cevap.map((s) => `<div class="gson"><b>${esc(s.q)}${s.ad ? ` (${esc(s.ad)})` : ""}</b><p>Cevap <b>${fmt(s.a, s.s)}</b></p><p class="sm">Sen ${s.v === null ? "uygulamadan çıktın" : fmt(s.v, s.s)} <span class="puan p${s.p >= 8 ? 3 : s.p >= 4 ? 2 : 1}">${s.p}</span> &nbsp; ${esc(d.o.name)} ${s.ov === null ? "uygulamadan çıktı" : fmt(s.ov, s.s)} <span class="puan p${s.op >= 8 ? 3 : s.op >= 4 ? 2 : 1}">${s.op}</span></p></div>`).join("")}</section></div>`;
  }
  async function git(id) { const d = await cagir({ id }); if (!d) return; const ilk = d.d?.bitti && L?.find((x) => x.id === id && !x.gordu); D = d.d; ciz(true); if (ilk && D.sonuc === "ben") X.chime(); X.loadMe(); }
  async function meydan(pid) { X.close(); const d = await cagir({ act: "meydan", pid }); if (!d) return; D = d.d; L = null; if (X.page === "duello") ciz(true); else X.openPage("duello"); X.loadMe(); }
  /** Ana sayfadaki bekleyen düellolar. */
  const ana = () => { const d = X.me?.duello; return !d ? "" : d.yeni.slice(0, 2).map((x) => `<button class="look duy" data-do="dgit" data-id="${x.id}"><img class="ikon" src="/kozmetik/ikon/duello.webp" alt=""><span class="grow"><b>${esc(x.ad)} ile düellon bitti</b><span class="mute sm">Sonucu gör</span></span><span class="tag ${SON[x.sonuc][1]}">${SON[x.sonuc][0]}</span></button>`).join("") + d.sira.slice(0, 2).map((x) => `<button class="look duy" data-do="dgit" data-id="${x.id}"><img class="ikon" src="/kozmetik/ikon/duello.webp" alt=""><span class="grow"><b>${esc(x.ad)} ile düello</b><span class="mute sm">Sıra sende</span></span><span class="tag go">${x.i ? "Devam et" : "Oyna"}</span></button>`).join(""); };
  return {
    ana, acik: () => { if (D) GOR = D; return GOR?.soru ? { a: `d${GOR.id}:${GOR.i}`, yol: "/duello", b: { act: "cevap", id: GOR.id, i: GOR.i, v: null } } : null; }, tazele() { GOR = null; if (D && !D.bitti) git(D.id); },
    hub: [{ p: "duello", ikon: "duello", renk: "duek", ad: "Düello", ne: (m) => (m?.duello?.sira.length ? `${m.duello.sira.length} düelloda sıra sende` : `Arkadaşına meydan oku, ${DUELLO_GOLD} altın`) }],
    pages: { duello: { html: () => (D ? tek() : liste()), open: async () => { if (!D) { await cagir({}); ciz(); } } } },
    do: {
      async dgit(b) { const id = b.dataset.id; if (X.page !== "duello") { D = null; X.openPage("duello"); while (bekle) await new Promise((r) => setTimeout(r, 60)); } git(id); },
      async dgeri() { GOR = D; D = null; ciz(true); await cagir({}); ciz(); },
      async dsec() { open('<p class="mute center">Arkadaşların yükleniyor…</p>'); await X.friendsCall({}); const l = X.FR?.list ?? []; open(`<div class="stack"><h3>Kime meydan okuyorsun?</h3>${l.map((f) => `<button class="look" data-do="dmeydan" data-pid="${f.pid}">${disc(f)}<span class="grow"><b>${nm(f)}</b></span><span class="tag go">Meydan oku</span></button>`).join("") || '<p class="mute">Önce Arkadaşlar sayfasından arkadaş ekle.</p><button class="btn main full" data-do="page" data-p="arkadas">Arkadaş ekle</button>'}<button class="btn ghost full" data-do="close">Kapat</button></div>`); },
      dmeydan: (b) => { b.disabled = true; meydan(b.dataset.pid); },
      async dred(b) { await cagir({ act: "red", id: b.dataset.id }); D = null; ciz(true); X.loadMe(); },
      dpay: (b) => { const ben = { ...X.me, name: X.store.get("name", "") || X.me?.name || "OYUNCU" }, k = D.sonuc === "esit"; kartPaylas(X, b, { ust: k ? "DÜELLO BERABERE" : "DÜELLONUN GALİBİ", buyuk: k ? `${D.p} – ${D.po}` : (D.sonuc === "ben" ? ben : D.o).name, alt: `${ben.name} ${D.p}, ${D.o.name} ${D.po}`, kisiler: k ? [ben, D.o] : [D.sonuc === "ben" ? ben : D.o], liste: [[ben, D.p, "ben"], [D.o, D.po, "o"]].sort((x, y) => (y[2] === D.sonuc) - (x[2] === D.sonuc)).map(([p, puan], i) => ({ ...p, puan, s: i + 1 })), metin: "Tahmin Arenası’nda düello yaptık. Sıra sende!" }); },
    },
    forms: { async duello(f) { const v = parseNum($("#dg").value); if (v === null) return toast("Sadece sayı yaz. Örnek: 1453 ya da 8,3"); const s = $("button", f); s.disabled = true; s.textContent = "Kilitleniyor…"; X.play("lock"); const d = await cagir({ act: "cevap", id: D.id, i: D.i, v }); if (d) { D = d.d; if (D.bitti) { X.play("reveal"); if (D.gold) X.goldFly(D.gold); } if (!D.soru) X.loadMe(); ciz(true); } else { s.disabled = false; s.textContent = "Cevabı kilitle"; } } },
    input(e) { if (e.target.id === "dg") { const v = parseNum(e.target.value); $("#dread").innerHTML = v === null ? (e.target.value.trim() ? "Sadece sayı yaz" : "") : `Tahminin: <b>${esc(fmt(v, D.soru.s))}</b>`; } },
  };
}
