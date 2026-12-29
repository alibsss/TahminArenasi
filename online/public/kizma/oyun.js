// Kızma Birader ekranları ve oda bağlantısı. Zarı ve hamleyi sunucu belirler; burası istek gönderir ve geleni gösterir.
import { CAT, DAKIKA, EK, ITEM, NADIR, SEVIYE, SOZ, TASK, TUR_TL, legal, mate, nadir, targets, urun } from "/kizma/motor.js";
import * as V from "/kizma/sahne.js";
import { konusBolum } from "/konus.js";
import { SND, audio, bell, knock, sesAcik, sesAyar } from "/kizma/sesler.js";

const $ = (s, r = document) => r.querySelector(s), esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), sayi = (n) => Number(n).toLocaleString("tr-TR"), dlg = $("#dlg");
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem("arena_" + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem("arena_" + k, JSON.stringify(v)); } catch {} } };
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, IK = { geri: "M15 5l-7 7 7 7", ses: "M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11", sus: "M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6", menu: "M4 7h16M4 12h16M4 17h16", kapat: "M6 6l12 12M18 6L6 18", mik: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4", mikyok: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4M4 4l16 16" };
const token = store.get("token", null), S_ = () => V.durumS();
let me = null, ekran = "ana", D = null, ws = null, kod = null, deneme = 0, tekrarT, sonN = -1, kuyruk = [], isler = false, bitisAt = 0, bekliyor = false, soz = {}, not = "", son = 0, bildi = "", odalar = null, gitti = false, macBas = 0, TU = null, tws = null, tkod = null, FR = null, sonraki = null, klip = null, klipte = false, geriT = 0, soruldu = "";

/* ---------- yardımcılar ---------- */
let tt; function toast(m) { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => (t.hidden = true), 3200); }
async function api(yol, b) { let r, d; try { r = await fetch("/api/kizma" + yol, { method: b ? "POST" : "GET", headers: { "x-arena": token, ...(b ? { "content-type": "application/json" } : {}) }, body: b ? JSON.stringify(b) : undefined }); d = await r.json(); } catch { throw new Error("Bağlantı yok, yeniden dene."); } if (!r.ok) throw new Error(d.error || "İşlem tamamlanamadı."); return d; }
const yaz = (id, h) => { const e = $(id); if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; } }, ac = (h) => { dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }, kapat = () => dlg.open && dlg.close();
const bas = (t, sag = "") => `<div class="bas"><h2>${t}</h2>${sag}<button class="ik" data-do="kapat" aria-label="Kapat">${svg(IK.kapat)}</button></div>`, sesDugme = () => `<button class="ik" data-do="ses" aria-label="${sesAcik() ? "Sesi kapat" : "Sesi aç"}">${svg(sesAcik() ? IK.ses : IK.sus)}</button>`;
const ad = (t) => (t === D?.ben ? "Sen" : D?.oy[t]?.ad ?? ""), adn = (t) => D?.oy[t]?.ad ?? "", renk = (t) => V.COL[(S_() ?? D.S)?.players[t]?.seat ?? 0][1];
async function yukle() { try { me = await api("/hesap"); } catch (e) { if (!me) toast(e.message); } }

const sevAd = (i) => (i == null ? "" : `<span class="sev s${i}">${SEVIYE[i][0]}</span>`);
const sevBar = (s) => `<span class="cubuk"><i style="width:${s.ust ? Math.round(((s.xp - s.alt) / (s.ust - s.alt)) * 100) : 100}%"></i></span>`;

/* ---------- ana sayfa ---------- */
function ciz() {
  if (ekran === "ana") return anaCiz(); if (ekran === "turnuva") return turCiz(); if (ekran === "lobi") return lobiCiz(); macCiz();
}
function anaCiz() {
  V.bak("lobi"); yaz("#ust", ""); yaz("#alt", ""); const hazir = me?.gorev.filter((g) => !g.al && g.n >= TASK[g.g][1]).length ?? 0;
  yaz("#orta", `<div class="sutun"><div class="bas"><a class="ik" href="/" aria-label="Tahmin Arenası’na dön">${svg(IK.geri)}</a><span style="flex:1"></span>${sesDugme()}<button class="tl" data-do="market" aria-label="Market, bakiyen ${me?.tl ?? 0} TL">${me ? sayi(me.tl) : "…"} TL</button></div>
    <h1 class="logo">Kızma Birader</h1>${me ? `<button class="sevk" data-do="kisi" data-p="${me.pid}">${sevAd(me.sev.i)}${sevBar(me.sev)}<span class="kucuk">${me.sev.ust ? `${sayi(me.sev.ust - me.sev.xp)} puan sonra ${me.sev.sonra}` : "En yüksek seviye"}</span></button>` : '<p class="alt1">Zarı at, turu tamamla, rakibini evine yolla.</p>'}
    <button class="btn ana tam" data-do="hizli">Hemen oyna</button><div class="iki"><button class="btn" data-do="kur">Oda kur</button><button class="btn" data-do="kodla">Kodla gir</button><button class="btn" data-do="turkur">Turnuva</button><button class="btn" data-do="arkadas">Arkadaşlar${FR?.list.filter((f) => f.on).length ? ` (${FR.list.filter((f) => f.on).length})` : ""}</button></div>
    ${odalar?.length ? `<section class="kart"><h3>Açık odalar</h3>${odalar.map((o) => `<button class="oda" data-do="${o.mode === "turnuva" ? "turgir" : "gir"}" data-c="${esc(o.code)}"><span><b>${esc(o.title)} ${o.mode === "turnuva" ? "turnuvası" : "masası"}</b><span class="kucuk">${o.mode === "turnuva" ? `Turnuva, ${o.n} / ${o.en} kişi` : `${o.mode === "surpriz" ? "Sürprizli" : "Klasik"}, ${o.n} kişi bekliyor`}</span></span><b>Katıl</b></button>`).join("")}</section>` : ""}
    <div class="uc"><button class="btn" data-do="market">Market</button><button class="btn" data-do="gorev">Görevler${hazir ? ` (${hazir})` : ""}</button><button class="btn" data-do="sira">Sıralama</button></div><button class="btn sade tam" data-do="kural">Nasıl oynanır?</button></div>`);
}
/** Uzun süre açık kalan sayfa eski sürümde takılmasın: ana sayfadayken yeni sürüm çıkmışsa kendini yeniler. */
let surum = null, surumAt = 0;
async function surumBak() { if (Date.now() - surumAt < 60_000) return; surumAt = Date.now(); try { const v = (await (await fetch("/version.json", { cache: "no-store" })).json()).v; if (surum && v !== surum && ekran === "ana" && !dlg.open) return location.reload(); surum ??= v; } catch {} }
async function odaYenile() { if (ekran !== "ana" || document.hidden) return; surumBak(); try { odalar = (await api("/odalar")).odalar; } catch {} if (ekran === "ana") anaCiz(); }
setInterval(odaYenile, 8000);

/* ---------- arkadaşlar ve davetler ---------- */
/** Arkadaş listesi Tahmin Arenası ile ortaktır. Maç sürerken sorulmaz. */
async function arkSor(b = {}) { const d = await api("/arkadas", b); FR = d; const x = d.davet[0]; if (x && ekran !== "mac" && x.room.slice(2) !== kod && x.room.slice(2) !== tkod && soruldu !== x.pid + x.room && !dlg.open) { soruldu = x.pid + x.room; SND.turn(); ac(`<div class="yigin">${bas(`${esc(x.ad)} seni çağırıyor`)}<p>${x.room[0] === "T" ? "Kızma Birader turnuvası kuruyor." : "Kızma Birader masasında seni bekliyor."}</p><button class="btn ana tam" data-do="davetgit" data-r="${esc(x.room)}">Katıl</button><button class="btn tam" data-do="davetyok">Şimdi değil</button></div>`); } return d; }
const arkTik = () => { if (!document.hidden && ekran !== "mac" && token) arkSor().then(() => ekran === "ana" && anaCiz()).catch(() => {}); }; setInterval(arkTik, 20_000);
const oda_ = () => (ekran === "turnuva" ? tkod && `T:${tkod}` : ekran === "lobi" && kod && !D?.hizli ? `K:${kod}` : null);
function arkCiz() {
  const o = oda_(), l = FR?.list ?? []; ac(`<div class="yigin">${bas(o ? "Arkadaşlarını çağır" : "Arkadaşlar")}${l.length ? l.map((f) => `<div class="uye" style="--k:${f.on ? "#3ad07a" : "#5a6796"}"><i></i><b>${esc(f.ad || "Oyuncu")}</b>${o ? `<button class="btn" data-do="cagir" data-p="${f.pid}">${f.on || f.bil ? "Çağır" : "Davet bırak"}</button>` : `<span class="kucuk">${f.on ? "Çevrimiçi" : "Çevrimdışı"}</span><button class="btn" data-do="kisi" data-p="${f.pid}">Kart</button>`}</div>`).join("") : '<p>Henüz arkadaşın yok. Maçta bir oyuncunun adına dokunup “Arkadaş ekle” diyebilirsin.</p>'}${o ? '<button class="btn ana tam" data-do="davet">Link gönder</button>' : '<p class="kucuk">Bir arkadaşını masaya çağırmak için önce oda ya da turnuva kur.</p>'}</div>`);
}

/* ---------- oyuncu kartı ---------- */
async function kisi(p) {
  let k; try { k = await api(`/oyuncu?p=${encodeURIComponent(p)}`); } catch (e) { return toast(e.message); } const ben = p === me?.pid, dost = FR?.list.some((f) => f.pid === p), u = ITEM.tas.find((x) => x[0] === (k.eq.tas ?? "klasik"))?.[0] ?? "klasik";
  ac(`<div class="yigin">${bas(esc(k.ad))}<div class="kisi"><i style='background-image:${V.resim("tas", u)}'></i><div>${sevAd(k.sev.i)}${sevBar(k.sev)}<p class="kucuk">${sayi(k.sev.xp)} puan${k.sev.ust ? `, ${k.sev.sonra} için ${sayi(k.sev.ust)}` : ""}</p></div></div><div class="rakam"><p><b>${sayi(k.mac)}</b>maç</p><p><b>${sayi(k.kazandi)}</b>galibiyet</p><p><b>${sayi(k.kir)}</b>kırma</p><p><b>${sayi(k.kupa)}</b>turnuva kupası</p></div>${ben ? `<p class="kucuk">Gerçek rakiple maç 20 puan, kazanınca 30 puan daha, her kırma 3 puan. Botla oynayınca daha az gelir. Her yeni seviyede 100 TL kazanırsın.</p><ol class="sevl">${SEVIYE.map(([a, n], i) => `<li>${sevAd(i)}<span class="kucuk">${sayi(n)} puan${i === k.sev.i ? ", buradasın" : ""}</span></li>`).join("")}</ol>` : dost ? '<p class="kucuk">Arkadaşın.</p>' : `<button class="btn ana tam" data-do="arkekle" data-p="${esc(p)}">Arkadaş ekle</button>`}</div>`);
}

/* ---------- turnuva ---------- */
function turBaglan(c) {
  tkod = c; const s = (tws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/kizma/turnuva/${c}/ws`)); s.onopen = () => s === tws && s.send(JSON.stringify({ t: "hello", token })); s.onmessage = (e) => { if (s !== tws || e.data === "pong") return; $("#net").hidden = true; const m = JSON.parse(e.data); TU = { ...m, at: performance.now() }; if (ekran !== "turnuva") return; turCiz(); if (m.macim) { toast("Maçın başlıyor"); odaya(m.macim, true); } };
  s.onclose = (e) => { if (s !== tws) return; tws = null; const x = { 4004: "Bu turnuva kapanmış ya da hiç açılmamış.", 4003: "Bu turnuva dolu ya da başlamış.", 4001: "Hesabın tanınmadı. Tahmin Arenası’ndan yeniden giriş yap." }[e.code]; if (x) { tkod = null; anaya(); return toast(x); } if (tkod === c && ekran === "turnuva") { $("#net").textContent = "Bağlantı koptu, yeniden bağlanıyor…"; $("#net").hidden = false; setTimeout(() => tkod === c && !tws && ekran === "turnuva" && turBaglan(c), 1200); } };
}
/** Turnuva tablosu. Maça girerken bağlantı bırakılır, maç bitince buraya dönülür. */
function turnuvaya(c) { kapat(); clearTimeout(geriT); if (kod) { gitti = true; const w = ws; ws = null; kod = null; konus.cik(); w?.close(); } D = null; sonN = -1; kuyruk = []; ekran = "turnuva"; TU = null; V.vitrin(tahtam()); V.bak("lobi"); history.replaceState(null, "", `/kizma/?t=${c}`); yaz("#orta", '<div class="sutun"><p class="alt1">Turnuva açılıyor…</p></div>'); yaz("#ust", ""); yaz("#alt", ""); turBaglan(c); }
function turBirak(cik) { const w = tws; tws = null; if (w?.readyState === 1) { if (cik) w.send('{"t":"cik"}'); w.close(); } if (cik) { tkod = null; TU = null; } }
const turAd = (n, son) => (n === 1 ? "Final" : n === 2 ? "Yarı final" : n === 4 ? "Çeyrek final" : "İlk tur") + (son ? "" : "");
function turCiz() {
  if (!TU) return; const t = TU, kur = t.host === t.ben, kisi_ = (i) => { const u = t.oy[i]; return u ? esc(i === t.ben ? `${u.ad} (sen)` : u.ad) : ""; }, elendi = t.ben >= 0 && t.turlar.some((l) => l.some((m) => m.kaz !== null && m.kaz !== t.ben && (m.a === t.ben || m.b === t.ben)));
  const mac = (m) => `<div class="tm">${[m.a, m.b].map((i) => `<span class="${m.kaz === i ? "k" : m.kaz !== null ? "e" : ""} ${i === t.ben ? "b" : ""}">${kisi_(i)}</span>`).join("")}</div>`;
  yaz("#orta", `<div class="sutun"><div class="bas"><button class="ik" data-do="turcik" aria-label="Turnuvadan çık">${svg(IK.geri)}</button><h2>${t.faz === "bitti" ? "Turnuva bitti" : `${t.en} kişilik turnuva`}</h2>${sesDugme()}</div>
    ${t.faz === "lobi" ? `<section class="kart"><p><b>${t.oy.length} / ${t.en}</b> oyuncu hazır. Boş kalan yerlere botlar girer.</p>${t.oy.map((u, i) => `<button class="uye" data-do="kisi" data-p="${u.pid}" style="--k:${V.COL[i % 4][1]}"><i></i><b>${kisi_(i)}</b>${sevAd(u.sev)}</button>`).join("")}<button class="btn tam" data-do="arkadas">Arkadaşlarını çağır</button><p class="kucuk">Maçlar ikişer kişilik, sürprizli ve en çok 10 dakika. Kaybeden elenir. Ödüller: ${TUR_TL[0]}, ${TUR_TL[1]} ve ${TUR_TL[2]} TL. En az iki gerçek oyuncu varsa şampiyon <b>Şampiyon tacı</b> piyonunu alır.</p></section>${kur ? '<button class="btn ana tam" data-do="turbasla">Turnuvayı başlat</button>' : '<p class="alt1">Kurucu başlatınca eşleşmeler açılır.</p>'}`
    : `${t.faz === "bitti" ? `<section class="kart samp"><p class="kucuk">Şampiyon</p><h2>${kisi_(t.sampiyon)}</h2>${t.odul?.tl ? `<p>Turnuvadan <b>${t.odul.tl} TL</b> kazandın${t.odul.tac ? " ve <b>Şampiyon tacı</b> piyonunu aldın" : ""}.</p>` : ""}</section>` : `<p class="alt1">${t.macim ? "Maçın hazır, masaya geçiyorsun." : elendi ? "Elendin. Turnuvayı buradan izleyebilirsin." : t.kalan ? "Sıradaki tur birazdan başlıyor." : "Diğer maçların bitmesi bekleniyor."}</p>`}${[...t.turlar].reverse().map((l) => `<section class="kart"><h3>${turAd(l.length)}</h3><div class="tml">${l.map(mac).join("")}</div></section>`).join("")}${t.faz === "bitti" ? '<button class="btn ana tam" data-do="turkur">Yeni turnuva</button>' : ""}`}</div>`);
}

/* ---------- bağlantı ---------- */
function baglan(c) {
  kod = c; gitti = false; clearTimeout(tekrarT); const s = (ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/kizma/oda/${c}/ws`));
  s.onopen = () => s === ws && s.send(JSON.stringify({ t: "hello", token })); s.onmessage = (e) => { if (s !== ws) return; son = Date.now(); if (e.data === "pong") return; deneme = 0; $("#net").hidden = true; mesaj(JSON.parse(e.data)); };
  s.onclose = (e) => { if (s !== ws) return; ws = null; if (gitti) return; const x = { 4004: "Bu oda kapanmış ya da hiç açılmamış.", 4003: "Bu oda dolu ya da maç başlamış.", 4001: "Hesabın tanınmadı. Tahmin Arenası’ndan yeniden giriş yap." }[e.code]; if (x) { anaya(); return toast(x); } if (!kod) return; $("#net").textContent = "Bağlantı koptu, yeniden bağlanıyor…"; $("#net").hidden = false; bekliyor = false; tekrarT = setTimeout(() => kod && baglan(kod), Math.min(5000, 400 * 2 ** deneme++)); };
}
const yolla = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); else toast("Bağlantı kuruluyor, birazdan yeniden dene."); };
setInterval(() => { if (ws?.readyState !== 1) return; if (Date.now() - son > 25_000) return ws.close(); ws.send("ping"); }, 9000);
function odaya(c, tur) { clearTimeout(geriT); turBirak(!tur); konus.cik(); klip = null; kapat(); sonN = -1; D = null; history.replaceState(null, "", `/kizma/?o=${c}`); baglan(c); }
function anaya() { clearTimeout(geriT); konus.cik(); if (ekran === "turnuva" || tkod) turBirak(true); klip = null; gitti = true; const w = ws; ws = null; kod = null; if (w?.readyState === 1) { w.send('{"t":"cik"}'); setTimeout(() => w.close(), 300); } $("#net").hidden = true; kapat(); D = null; sonN = -1; kuyruk = []; ekran = "ana"; V.vitrin(tahtam()); history.replaceState(null, "", "/kizma/"); anaCiz(); yukle().then(ciz); odaYenile(); }
function mesaj(m) {
  if (m.t === "hata") return toast(m.m); if (m.t === "piyon") return piyonDustu(m); if (m.t === "konus") return konus.durum(m); if (m.t === "rtc") return konus.gelen(m); if (m.t === "soz") { soz[m.i] = m.x; bell(1180, .08, 0, .2); ustCiz(); return setTimeout(() => { if (soz[m.i] === m.x) { delete soz[m.i]; ustCiz(); } }, 2800); }
  if (m.t === "ilk") { macBas = Date.now(); not = ""; setTimeout(() => { if (ekran === "mac" && !isler && !V.mesgul()) macCiz(); }, 2700); yazi(`En yüksek zar: ${m.z[m.kim]}`, `${ad(m.kim)} ${m.kim === D?.ben ? "başlıyorsun" : "başlıyor"}`); return; }
  if (m.t === "durum" && (m.faz === "lobi" || !D || D.faz === "lobi" || m.n !== sonN || !S_())) { kuyruk = []; return durum(m); } kuyruk.push(m); if (m.t === "olay") sonN = m.n; isle();
}
/** Tam durum: ilk giriş, yeniden bağlanma, oda ayarı ya da yeni maç. */
function durum(m) {
  sonraki = m.sonra != null ? performance.now() + m.sonra : null; const ilkMi = !D, yeniMac = m.faz === "oyun" && D?.faz !== "oyun"; if (yeniMac) klip = null; klipte = false; if (m.faz === "lobi" && D && D.faz !== "lobi") kapat(); D = m; sonN = m.n; bekliyor = false; soz = {}; bitisAt = performance.now() + m.kalan; if (ilkMi) konus.yeniden(); if (m.faz === "lobi") { ekran = "lobi"; V.bak("lobi"); return ciz(); }
  ekran = "mac"; kapat(); if (yeniMac) not = ""; V.kur(m.S, m.oy, m.ben, tahtam()); V.bak("mac"); macCiz(); if (m.faz === "bitti") sonuc();
}
async function isle() {
  if (isler) return; isler = true;
  while (kuyruk.length) {
    // Uygulama arkadayken ya da çok geride kalınca olaylar tek tek oynatılmaz, son duruma geçilir.
    if (document.hidden || kuyruk.filter((x) => x.t === "olay").length > 3) { const o = kuyruk.findLast((x) => x.t === "olay"), d = kuyruk.findLast((x) => x.t === "durum"); kuyruk = []; if (o) { D.S = o.S; bitisAt = performance.now() + o.kalan; V.kur(o.S, D.oy, D.ben, tahtam()); } if (d) Object.assign(D, d); bekliyor = false; macCiz(); if (D.faz === "bitti") sonuc(); continue; }
    const m = kuyruk.shift(); if (m.t === "durum") { const once = D.faz; D = { ...m, S: S_() }; sonraki = m.sonra != null ? performance.now() + m.sonra : null; bekliyor = false; if (m.kalan && once === "oyun" && !V.mesgul()) bitisAt = performance.now() + m.kalan; macCiz(); if (m.faz === "bitti") sonuc(); continue; }
    bitisAt = performance.now() + m.kalan; bekliyor = false; macCiz(true); klipBak(m); const tamam = await V.oynat(m.e, m.S, anlat); if (!tamam) continue; D.S = m.S; macCiz();
  }
  isler = false;
}
/** Senin en güzel kırman saklanır; maç bitince istersen video olarak paylaşılır. */
function klipBak(m) { const e = m.e, c = e.cap ?? e.boost?.cap, s = S_(); if (e.k !== "oyna" || !c || e.t !== D.ben || !s) return; const v = s.players[c.q].pcs[c.i]; if (!klip || v >= klip.v) klip = { v, once: structuredClone(s), e, sonra: m.S, oy: D.oy, ben: D.ben, q: c.q }; }
const tahtam = () => me?.eq.tahta ?? "kraliyet";

/* ---------- oda ---------- */
const tasAd = (k) => urun("tas", k)?.[1] ?? "Klasik";
/** Aynı piyonla gelen birden çok kişi olunca çekilişi kaybeden bilgilendirilir. */
function piyonDustu(m) { toast(`${tasAd(m.ist)} piyonu bu masada ${m.kim} adlı oyuncuya çıktı. ${m.tas === "klasik" ? "Sen klasik piyonla oynuyorsun." : `Sana ${tasAd(m.tas)} verildi.`}`); }
/** Resimler görününce, sırayla hazırlanır: liste uzun olsa da ekran takılmaz. */
const resKuy = []; let resIs = false, goren = null;
function resimle(kok) {
  goren?.disconnect(); resKuy.length = 0; goren = new IntersectionObserver((l) => { for (const x of l) if (x.isIntersecting) { goren.unobserve(x.target); resKuy.push(x.target); } if (!resIs && resKuy.length) { resIs = true; setTimeout(resSira, 0); } }, { root: dlg.contains(kok) || kok === dlg ? dlg : null, rootMargin: "160px" });
  kok.querySelectorAll("[data-r]").forEach((e) => goren.observe(e));
}
function resSira() { const e = resKuy.shift(); if (!e) return void (resIs = false); if (e.isConnected) { const [c, k] = e.dataset.r.split("/"); e.style.backgroundImage = V.resim(c, k); e.classList.add("var"); } setTimeout(resSira, 0); }
/** Odada piyon seçme: kendi piyonların. Masada başkasında olan seçilemez. */
function piyonSec() {
  const l = D.taslar ?? [], ben = D.oy[D.ben]; if (!ben || D.tur) return ""; const sirali = [...l].sort((a, b) => nadir(urun("tas", b)) - nadir(urun("tas", a)));
  return `<section class="kart"><h3>Piyonun</h3><div class="pis">${sirali.map((k) => { const o = k === "klasik" ? null : D.oy.find((u, i) => i !== D.ben && u.eq.tas === k), sec = ben.eq.tas === k; return `<button data-do="tassec" data-x="${k}" aria-pressed="${sec}" class="n${nadir(urun("tas", k))}" ${o ? "disabled" : ""}><i data-r="tas/${k}"></i><b>${tasAd(k)}</b><small>${o ? esc(o.ad) : sec ? "Seçili" : ""}</small></button>`; }).join("")}<button data-do="market" class="ekle"><i>+</i><b>Yeni al</b><small></small></button></div><p class="kucuk">Masada her özel piyondan bir tane olur. İki kişi aynı piyonla gelirse çekiliş yapılır.</p></section>`;
}
function lobiCiz() {
  const o = D.opts, kur = D.host === D.ben && !D.hizli, tur = D.tur, en = D.hizli ? o.kisi : Math.max(o.kisi, D.oy.length), KOL = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] }[en], sg = (k, l) => `<div class="seg" role="group">${l.map(([v, n]) => `<button data-do="ayar" data-k="${k}" data-v='${JSON.stringify(v)}' aria-pressed="${o[k] === v}" ${kur ? "" : "disabled"}>${n}</button>`).join("")}</div>`;
  const uyeler = KOL.map((s, i) => { const u = D.oy[i], tg = u?.pid ? "button" : "div"; return `<${tg} class="uye" ${u?.pid ? `data-do="kisi" data-p="${u.pid}"` : ""} style="--k:${V.COL[s][1]}"><i></i><b>${u ? esc(i === D.ben ? `${u.ad} (sen)` : u.ad) : tur ? "Rakibin masaya geliyor…" : D.hizli ? "Rakip aranıyor…" : o.bot ? "Bot oynayacak" : "Boş yer"}</b>${u ? sevAd(u.sev) : ""}<span class="kucuk">${u ? (i === D.host && !D.hizli ? "Kurucu" : u.var ? "Hazır" : "Bağlantısı koptu") : ""}${o.team ? `${u ? ", " : ""}${(i % 2) + 1}. takım` : ""}</span></${tg}>`; }).join("");
  yaz("#ust", ""); yaz("#alt", ""); yaz("#orta", `<div class="sutun"><div class="bas"><button class="ik" data-do="cik" aria-label="Odadan çık">${svg(IK.geri)}</button><h2>${tur ? "Turnuva maçı" : D.hizli ? "Rakip aranıyor" : `${esc(adn(D.host))} masası`}</h2>${mikDugme()}${sesDugme()}</div>
    <section class="kart">${uyeler}${D.hizli ? '<p class="kucuk" id="hs"></p>' : `<button class="btn tam" data-do="arkadas">Arkadaşlarını çağır</button><p class="kucuk">Oda kodu: <b>${D.code}</b></p>`}</section>
    ${piyonSec()}
    ${D.hizli ? "" : `<section class="kart"><div class="ayar"><span>Kaç kişi oynasın?</span>${sg("kisi", [[2, "2"], [3, "3"], [4, "4"]])}</div><div class="ayar"><span>Kurallar</span>${sg("mode", [["klasik", "Klasik"], ["surpriz", "Sürprizli"]])}</div><div class="ayar"><span>Uzunluk</span>${sg("tas", [[1, "1 piyon"], [2, "2 piyon"], [4, "4 piyon"]])}<span class="kucuk">Bu ayarla maç ortalama ${o.sure ? Math.min(o.sure, DAKIKA[en][o.tas]) : DAKIKA[en][o.tas]} dakika sürer.</span></div><div class="ayar"><span>Süre sınırı</span>${sg("sure", [[0, "Yok"], [15, "15 dakika"]])}${o.sure ? '<span class="kucuk">Süre dolunca piyonları en ileride olan kazanır.</span>' : ""}</div>${en === 4 ? `<div class="ayar"><span>Takım</span>${sg("team", [[false, "Herkes tek"], [true, "2’ye 2"]])}</div>` : ""}
      <details id="ekk"><summary>Diğer ayarlar</summary>${[["bot", "Boş yerlerde bot oynasın"], ["konus", "Sesli sohbet açık olsun"], ["gizli", "Oda açık odalar listesinde görünmesin"], ...EK].map(([k, n]) => `<label class="onay"><input type="checkbox" data-ay="${k}" ${o[k] ? "checked" : ""} ${kur ? "" : "disabled"}>${n}</label>`).join("")}</details></section>
    ${kur ? '<button class="btn ana tam" data-do="basla">Maçı başlat</button>' : '<p class="alt1">Kurucu başlatınca maç açılır.</p>'}`}</div>`); if ($("#orta [data-r]:not(.var)") && !dlg.open) resimle($("#orta"));
}

/* ---------- maç ---------- */
const benim = () => D?.faz === "oyun" && !V.mesgul() && !isler && S_()?.turn === D.ben && D.ben >= 0, tur = () => (!benim() || bekliyor ? null : { roll: "zar", move: "oyna", pick: "sec" }[S_().phase]);
function ustCiz() {
  if (ekran !== "mac" || !D) return; const s = S_() ?? D.S;
  yaz("#ust", `<div class="serit"><button class="ik" data-do="menu" aria-label="Menü">${svg(IK.menu)}</button><h1 id="saat">${sonraki ? "" : "Kızma Birader"}</h1>${mikDugme()}${sesDugme()}</div><div id="oyuncular">${s.players.map((p, t) => { const r = s.rank.indexOf(t), N = p.pcs.length, n = p.pcs.filter((v) => v > 39).length, o = D.oy[t]; return `<div class="pl ${konusur.has(t) ? "ses" : ""} ${o.pid ? "tik" : ""} ${s.players.length > 2 ? "dar" : ""} ${t === s.turn && s.phase !== "over" ? "on" : ""} ${o.var && !o.uzak ? "" : "yok"}" ${o.pid ? `data-do="kisi" data-p="${o.pid}" role="button" tabindex="0"` : ""} style="--k:${V.COL[p.seat][1]}"><b>${esc(t !== D.ben ? o.ad : s.players.length > 2 ? "Sen" : `${o.ad} (sen)`)}</b><span aria-label="Hedefte ${n} / ${N}">${!o.var ? "bağlanıyor" : o.uzak ? "uzakta" : r >= 0 && !s.opts.team ? `${r + 1}. oldu` : p.pcs.map((_, i) => `<i class="${i < n ? "f" : ""}"></i>`).join("")}</span>${s.opts.team ? `<small>${(t % 2) + 1}. takım</small>` : ""}${soz[t] ? `<em>${esc(soz[t])}</em>` : ""}</div>`; }).join("")}</div>`);
}
/** Yan tutulan telefonda bilgiler iki yana geçer, tahta bütün yüksekliği kullanır. */
const yanda = matchMedia("(orientation:landscape) and (max-height:540px)"), yerles = () => (yanda.matches ? V.bosluk(6, 6, $("#ust").offsetWidth) : V.bosluk($("#ust").offsetHeight + 4, $("#alt").offsetHeight + 4));
const yazi = (a, b = "") => { const m = $("#msg"); if (!m) return; m.textContent = a; $("#sub").textContent = b; };
function macCiz(oynuyor) {
  if (ekran !== "mac" || !D) return; yaz("#orta", ""); ustCiz();
  if (!$("#panel")) { yaz("#alt", `<div id="tepki" hidden>${["😂", "👏", "😡", "🔥"].map((x) => `<button class="btn" data-do="soz" data-x="${x}" aria-label="${x} gönder">${x}</button>`).join("")}</div><div id="sozler" hidden>${SOZ.map((x) => `<button class="btn" data-do="soz" data-x="${x}">${x}</button>`).join("")}</div><div id="tus"></div><div id="panel"><div id="sure"><i></i></div><div id="yazi" aria-live="polite"><p id="msg"></p><p id="sub"></p></div><button class="btn" data-do="sozac" aria-controls="sozler">Mesaj</button><button class="btn ana" id="at" data-do="at">Zar at</button></div>`); }
  yerles(); const s = S_() ?? D.S, x = oynuyor ? null : { roll: "zar", move: "oyna", pick: "sec" }[s.phase], ben = !oynuyor && D.faz === "oyun" && s.turn === D.ben;
  $("#at").disabled = !(ben && x === "zar"); if (!oynuyor && !V.mesgul()) V.isaret(ben && x !== "zar" ? x : null);
  $("#tus").innerHTML = ben && x === "sec" ? targets(s).map((m) => `<button class="btn" data-do="sec" data-q="${m.q}" data-i="${m.i}">${esc(adn(m.q))}, ${m.i + 1}. piyon</button>`).join("") : ben && x === "oyna" ? legal(s).map((m) => `<button class="btn" data-do="oyna" data-i="${m.i}">${m.i + 1}. piyonu oynat${m.cap ? " (rakibi kırar)" : ""}</button>`).join("") : "";
  if (oynuyor || Date.now() - macBas < 2600) return; if (D.faz === "bitti") return yazi("Maç bitti");
  if (ben && D.oy[D.ben].uzak) return yazi("Uzakta görünüyorsun", "Oynamak için ekrana dokun");
  if (ben) { yazi(x === "zar" ? (s.kat > 1 ? "Çift zar: bir daha at" : s.sixes ? "6 attın, bir daha at" : "Sıra sende") : x === "sec" ? "Piyon seç" : s.kat > 1 ? `${s.die} geldi, ${s.die * 2} gidersin` : `${s.die} geldi`, x === "zar" ? (s.kat > 1 ? "Gelen sayının iki katı gidersin" : not) || (s.tries > 1 ? `6 için ${s.tries} hakkın var` : "Zara ya da düğmeye dokun") : x === "sec" ? (s.pick.k === "buz" ? "Donduracağın piyona dokun" : s.pick.k === "yer" ? "Yer değiştireceğin piyona dokun" : "3 kare geri çekeceğin piyona dokun") : "Parlayan piyona dokun"); const k = `${sonN}`; if (x === "zar" && bildi !== k) { bildi = k; SND.turn(); navigator.vibrate?.(40); } }
  else yazi(`Sıra: ${adn(s.turn)}`, not || (!D.oy[s.turn].var ? "Bağlantısı koptu, yerine oyun oynuyor" : D.oy[s.turn].uzak ? "Uzakta, yerine oyun oynuyor" : ""));
}
/** Sahnenin bildirdiği anları yazıya çevirir. */
function anlat(x) {
  const b = x.t === D.ben, a = adn(x.t); if (x.k === "atiyor") return yazi(b ? "Zarı attın" : `${a} zar atıyor`);
  if (x.k === "atti") { not = { three: "Üçüncü 6, sıra geçti", pass: `${b ? "Oynayacak piyonun yoktu" : `${a} oynayamadı`}, sıra geçti` }[x.r] ?? ""; return yazi(b ? `${x.d} attın` : `${a} ${x.d} attı`, { three: "Üçüncü 6, sıra geçti", pass: "Oynayacak piyon yok, sıra geçti", retry: "6 için bir hak daha", again: "Bir zar daha", move: "" }[x.r]); }
  if (x.k === "kirdi") { not = ""; if (b || x.q === D.ben) { an(b ? "Kırdın!" : "Kırıldın!", b); const t = $("#tepki"); if (t && !klipte) { t.hidden = false; clearTimeout(t.z); t.z = setTimeout(() => (t.hidden = true), 4500); } } return yazi(b ? `${adn(x.q)} piyonunu kırdın!` : x.q === D.ben ? `${a} piyonunu kırdı!` : `${a}, ${adn(x.q)} piyonunu kırdı!`, "Piyon eve dönüyor"); }
  if (x.k === "hedef") return yazi(b ? "Bir piyonun hedefte!" : `${a} hedefe bir piyon soktu`);
  if (x.k === "secti" && x.tip === "yer") return yazi(b ? `${adn(x.q)} ile yer değiştirdin` : `${a}, ${x.q === D.ben ? "seninle" : `${adn(x.q)} ile`} yer değiştirdi`);
  if (x.k === "secti") return x.tip === "buz" ? yazi(x.q === D.ben ? "Piyonun dondu!" : `${adn(x.q)} piyonu dondu!`, "Bir tur oynayamaz, diğer piyonlar oynar") : yazi(x.q === D.ben ? "Piyonun geri çekildi" : `${adn(x.q)} piyonu geri çekildi`, "3 kare geriye");
  if (x.k === "kare") return yazi(`${V.SUR[x.tile][0]}!`, { buz: x.none ? "Dondurulacak piyon yok" : b ? "Bir rakip piyonu dondur" : `${a} bir piyon donduracak`, miknatis: x.none ? "Çekilecek piyon yok" : b ? "Bir rakip piyonu geri çek" : `${a} bir piyonu geri çekecek`, yer: x.none ? "Önünde uygun piyon yok" : b ? "Önündeki bir rakiple yer değiştir" : `${a} bir piyonla yer değiştirecek`, cift: "Bir zar daha, iki katı sayılır", tuzak: x.fall != null ? "Piyon geri düşüyor" : "Bu sefer kurtuldu", kalkan: "Bu piyon bir tur kırılamaz", roket: x.boost ? "Piyon ileri fırlıyor" : "Önü kapalı, fırlayamadı", sandik: x.chest && (x.chest.k === "tl" ? `İçinden ${x.chest.n} TL çıktı` : x.chest.k === "zar" ? "İçinden bir ek zar çıktı" : "İçinden kalkan çıktı") }[x.tile]);
}
setInterval(() => {
  const h = $("#hs"); if (h && D) { const k = Math.ceil((bitisAt - performance.now()) / 1000); h.textContent = D.tur ? "Maç birazdan başlıyor." : D.oy.length >= D.opts.kisi ? "Rakip bulundu, başlıyor…" : k > 0 ? `${k} saniye içinde kimse gelmezse botla oynarsın.` : "Başlıyor…"; }
  const sa = $("#saat"); if (sa && sonraki && D?.faz === "oyun") { const k = Math.max(0, Math.ceil((sonraki - performance.now()) / 1000)), y = k ? `${Math.floor(k / 60)}:${String(k % 60).padStart(2, "0")}` : "Son tur"; if (sa.textContent !== y) sa.textContent = y; sa.classList.toggle("az", k < 60); }
  const s = $("#sure"); if (!s) return; const st = S_(), bos = D?.faz !== "oyun" || !st || V.mesgul() || isler || D.oy[st.turn]?.bot; s.style.visibility = bos ? "hidden" : "visible"; if (bos) return; const n = st.phase === "pick" ? 5000 : 20_000, k = Math.max(0, Math.min(n, bitisAt - performance.now())), a = Math.ceil(k / 1000), az = k <= 5000; s.classList.toggle("az", az); s.firstChild.style.transform = `scaleX(${k / n})`; if (az && st.turn === D.ben && a !== s.a && a > 0) knock(700, .18); s.a = a;
}, 100);
const istek = (m) => { if (bekliyor) return; bekliyor = true; const n0 = sonN; setTimeout(() => { if (bekliyor && sonN === n0) { bekliyor = false; if (ekran === "mac" && !V.mesgul()) macCiz(); } }, 2500); V.isaret(null); $("#at").disabled = true; yolla({ ...m, n: sonN }); };
const hamle = (x) => { const t = tur(); if (t === "zar" && x === "zar") istek({ t: "zar" }); else if (t === "sec" && Array.isArray(x)) istek({ t: "sec", q: x[0], i: x[1] }); else if (t === "oyna" && Number.isInteger(x)) istek({ t: "oyna", i: x }); };
$("#c").addEventListener("click", (e) => { if (ekran === "mac") { const x = V.dokun(e, tur()); if (x !== null) hamle(x); } }); $("#c").addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") $("#c").style.cursor = ekran === "mac" && V.dokun(e, tur()) !== null ? "pointer" : ""; });

/* ---------- maç sonu ---------- */
function sonuc() {
  const s = S_() ?? D.S, r = D.sonuc; if (!r || r.gosterildi) return; r.gosterildi = true; $("#tepki").hidden = true; const kaz = r.kazanan, bende = kaz.includes(D.ben), n = sonN; V.kutla(D.oy[kaz[0]]?.eq?.kazan); yukle();
  setTimeout(() => { if (D?.faz !== "bitti" || sonN !== n) return; sonucAc(); if (D.tur) geriT = setTimeout(() => D?.tur && !klipte && turnuvaya(D.tur.kod), 9000); }, 2600);
}
function sonucAc() {
  const s = S_() ?? D.S, r = D.sonuc, kaz = r.kazanan, bende = kaz.includes(D.ben); ac(`<div class="yigin">${bas(bende ? "Kazandın!" : `${kaz.map((t) => esc(adn(t))).join(" ve ")} kazandı`)}${r.sure ? '<p class="kucuk">Süre doldu. Sıralama piyonların ilerlemesine göre yapıldı.</p>' : ""}<ol class="derece">${r.rank.map((t, i) => `<li><span>${s.opts.team ? (kaz.includes(t) ? "Kazandı" : "") : `${i + 1}.`}</span><b>${esc(ad(t))}</b></li>`).join("")}</ol>${r.ben ? `<p>Bu maçtan <b>${r.ben.odul + r.ben.sandik} TL</b> kazandın${r.ben.sandik ? `, ${r.ben.sandik} TL’si sandıktan` : ""}.${r.ben.xp ? ` Seviye puanın <b>+${r.ben.xp}</b>.` : ""}</p>${r.ben.atla ? `<p class="atla">Yeni seviye: ${sevAd(r.ben.sev.i)} <b>+${r.ben.atla} TL</b></p>` : ""}` : ""}${klip && V.kayitVar() ? '<button class="btn tam" data-do="klip">Kırma anını izle ve paylaş</button>' : ""}${D.tur ? '<button class="btn ana tam" data-do="turdon">Turnuva tablosuna dön</button>' : D.hizli ? '<button class="btn ana tam" data-do="yenihizli">Yeniden oyna</button>' : '<button class="btn ana tam" data-do="tekrar">Aynı odada yeniden oyna</button>'}<button class="btn tam" data-do="cik2">Ana sayfaya dön</button></div>`);
}
/** Büyük yazı: kırma anı. */
function an(t, iyi) { const e = $("#an"); e.textContent = t; e.className = iyi ? "iyi" : ""; e.hidden = false; e.style.animation = "none"; void e.offsetWidth; e.style.animation = ""; clearTimeout(e.z); e.z = setTimeout(() => (e.hidden = true), 1500); }
/** Saklanan kırma anını sahnede yeniden oynatır, bu sırada videosunu çeker. */
async function klipCek() {
  const k = klip, n = sonN; if (!k || klipte) return; clearTimeout(geriT); kapat(); klipte = true; $("#ust").style.visibility = $("#alt").style.visibility = "hidden"; let blob = null;
  try { await document.fonts?.load('40px "Paytone One"', "ĞŞİı"); V.kur(k.once, k.oy, k.ben, tahtam()); const dur = V.kaydet(`${k.oy[k.ben].ad}, ${k.oy[k.q].ad} piyonunu kırdı!`, location.host); await new Promise((r) => setTimeout(r, 700)); await V.oynat(k.e, k.sonra, () => {}); await new Promise((r) => setTimeout(r, 900)); blob = await dur(); } catch (e) { console.warn(e); }
  $("#ust").style.visibility = $("#alt").style.visibility = ""; if (!klipte || sonN !== n || D?.faz !== "bitti") return void (klipte = false); klipte = false; V.kur(D.S, D.oy, D.ben, tahtam()); macCiz(); if (!blob?.size) { toast("Video hazırlanamadı."); return sonucAc(); }
  const url = URL.createObjectURL(blob), dosya = new File([blob], `kizma-birader.${blob.type.includes("mp4") ? "mp4" : "webm"}`, { type: blob.type }), pay = !!navigator.canShare?.({ files: [dosya] }); klip.dosya = dosya; klip.url = url;
  ac(`<div class="yigin">${bas("Kırma anın")}<video src="${url}" controls autoplay loop playsinline></video>${pay ? '<button class="btn ana tam" data-do="klippay">Paylaş</button>' : ""}<a class="btn tam ${pay ? "" : "ana"}" href="${url}" download="${dosya.name}">Videoyu indir</a><button class="btn sade tam" data-do="klipgeri">Sonuca dön</button></div>`);
}

/* ---------- sesli sohbet ---------- */
let konusur = new Set(), kon = { ses: false, kapali: false, liste: [] };
const mikDugme = () => (!D?.opts.konus || D.ben < 0 ? "" : `<button class="ik mik ${kon.ses ? (kon.kapali ? "kap" : "on") : ""}" data-do="${kon.ses ? "konsus" : "konkat"}" aria-label="${kon.ses ? (kon.kapali ? "Mikrofonu aç" : "Mikrofonu kapat") : `Sesli sohbete katıl${kon.liste.length ? `, ${kon.liste.length} kişi konuşuyor` : ""}`}">${svg(kon.ses && !kon.kapali ? IK.mik : kon.ses ? IK.mikyok : IK.mik)}${kon.liste.length ? `<em>${kon.liste.length}</em>` : ""}</button>`);
const konus = konusBolum({
  esc, toast, open: ac, close: kapat, disc: () => "", sessiz: (m) => ws?.readyState === 1 && ws.send(JSON.stringify(m)), get code() { return kod; }, get S() { return D ? { settings: { konus: D.opts.konus }, players: [] } : null; }, page: null,
  konusCiz(k) { kon = k; if (ekran === "lobi" && D) lobiCiz(); else ustCiz(); }, isik(l) { const y = new Set(l.filter((x) => x[1]).map((x) => x[0])); if (y.size === konusur.size && [...y].every((x) => konusur.has(x))) return; konusur = y; ustCiz(); },
});

/* ---------- market, görevler, sıralama, kurallar ---------- */
let kat = "tas", marketY = 0;
function market(ayni) {
  marketY = ayni === true ? dlg.scrollTop : 0;
  if (!me) return toast("Bağlantı yok, yeniden dene."); const o = $(".kat")?.scrollLeft ?? 0;
  ac(`<div class="yigin">${bas("Market", `<span class="tl">${sayi(me.tl)} TL</span>`)}<p class="kucuk">TL oyun parasıdır, gerçek parayla alınmaz. Ürünler yalnızca görünümü değiştirir. Efsane ürünler oyunda parıldar${kat === "tahta" ? ". Masayı yalnızca sen görürsün" : ", odadaki herkes görür"}.</p><div class="kat">${CAT.map(([k, n]) => `<button data-do="kat" data-k="${k}" aria-pressed="${k === kat}">${n}</button>`).join("")}</div>
    <div class="mal">${ITEM[kat].map(([k, n, p, ozel], i) => { const nd = nadir(ITEM[kat][i]), bas_ = i === 0 || nadir(ITEM[kat][i - 1]) !== nd ? `<h3 class="nb n${nd}">${NADIR[nd]}</h3>` : ""; const var_ = p === 0 || me.own.includes(`${kat}/${k}`), u = (me.eq[kat] ?? ITEM[kat][0][0]) === k; return `${bas_}<div class="n${nd} ${u ? "use" : ""}"><i data-r="${kat}/${k}"></i><b>${n}</b><button class="btn ${var_ ? "" : "ana"}" data-do="${var_ ? "kus" : "al"}" data-u="${k}" ${u || (ozel && !var_) ? "disabled" : ""}>${u ? "Kullanılıyor" : var_ ? "Kullan" : ozel ?? `${p} TL`}</button></div>`; }).join("")}</div></div>`);
  $(".kat").scrollLeft = o; dlg.scrollTop = marketY; resimle(dlg);
}
async function marketIs(b, act) { b.disabled = true; const c = kat, u = b.dataset.u; try { me = { ...me, ...(await api("/hesap", { act, c, u })) }; if (act === "al") SND.goal(); else SND.step(); if (c === "tahta" && ekran === "mac" && !V.mesgul()) V.kur(S_(), D.oy, D.ben, tahtam()); else if (kod) yolla({ t: "yenile" }); else if (c === "tahta" && ekran === "ana") V.vitrin(tahtam()); } catch (e) { toast(e.message); } if (dlg.open) market(true); ciz(); }
function gorev() { if (!me) return toast("Bağlantı yok, yeniden dene."); ac(`<div class="yigin">${bas("Bugünün görevleri", `<span class="tl">${sayi(me.tl)} TL</span>`)}<p class="kucuk">Görevler her gece yarısı değişir. Botlarla oynadığın maçlar da sayılır.</p>${me.gorev.map(({ g, n, al }) => { const [t, m, p] = TASK[g], h = n >= m; return `<div class="gorev"><div><b>${t}</b> <span class="kucuk">${n} / ${m}</span><span class="cubuk"><i style="width:${n / m * 100}%"></i></span></div><button class="btn ${h && !al ? "ana" : ""}" data-do="goreval" data-g="${g}" ${h && !al ? "" : "disabled"}>${al ? "Alındı" : `${p} TL`}</button></div>`; }).join("")}</div>`); }
async function sira() { await yukle(); if (!me) return; const f = (l, u) => (l.length ? `<ol>${l.map((x) => `<li><button class="link" data-do="kisi" data-p="${x.pid}">${esc(x.ad || "Oyuncu")}</button> ${sevAd(SEVIYE.findLastIndex((s) => (x.xp ?? 0) >= s[1]))} ${x.n} ${u}</li>`).join("")}</ol>` : '<p class="kucuk">Bu hafta henüz kimse yok.</p>'); ac(`<div class="yigin">${bas("Haftalık sıralama")}<p class="kucuk">En az iki gerçek oyuncunun olduğu maçlar sayılır. Pazartesi sıfırlanır.</p><h3>En çok kazanan</h3>${f(me.sira.kaz, "maç")}<h3>En çok kıran</h3>${f(me.sira.kir, "piyon")}<p class="kucuk">Senin toplamın: ${me.mac} maç, ${me.kazandi} birincilik.</p></div>`); }
const kural = () => ac(`<div class="yigin">${bas("Nasıl oynanır?")}<ol><li>Bütün piyonlarını tam tur döndürüp kendi renginin hedefine ilk sokan kazanır.</li><li>Piyon evden yalnızca 6 ile çıkar. 6 gelince piyon çıkarabilir ya da yoldakini ilerletebilirsin.</li><li>6 atan bir zar daha atar. Üst üste üçüncü 6’da hamle yapılmaz, sıra geçer.</li><li>Rakibin karesine tam gelirsen piyonunu kırarsın, evine döner. Kendi piyonunun karesine gelemezsin.</li><li>Hedefe tam sayıyla girilir. Hedefteki piyon kırılamaz.</li><li>Her hamle için 20 saniyen var. Süren dolarsa yerine oyun oynar. İki kez üst üste oynamazsan uzakta sayılırsın; ekrana dokununca kaldığın yerden sürdürürsün.</li><li>Kısa oyunlarda herkesin bir ya da iki piyonu olur ve ilk piyon yolda başlar.</li></ol><h3>Sürprizli oyun</h3><p class="kucuk">Tahtada sekiz sürpriz kare olur, yerleri her maçta değişir.</p>${Object.values(V.SUR).map(([a, , t, r]) => `<div class="sur"><img src="${r}" alt=""><p><b>${a}:</b> ${t}</p></div>`).join("")}<h3>2’ye 2 takım</h3><p>Karşılıklı oturanlar takımdır ve birbirini kıramaz. İkisi de bitirince takım kazanır.</p><h3>Süre sınırı</h3><p>15 dakika dolunca başlanan tur tamamlanır. Piyonları toplamda en çok ilerleyen kazanır.</p><h3>Turnuva</h3><p>8 ya da 16 kişi eleme usulü oynar. Maçlar ikişer kişiliktir, kaybeden elenir.</p></div>`);

/* ---------- düğmeler ---------- */
const DO = {
  kapat: () => { kapat(); if (ekran === "lobi" && D) resimle($("#orta")); }, market: () => market(), kat: (b) => { kat = b.dataset.k; market(); }, al: (b) => marketIs(b, "al"), kus: (b) => marketIs(b, "kus"), gorev, sira, kural,
  async goreval(b) { b.disabled = true; try { me = { ...me, ...(await api("/hesap", { act: "gorev", g: b.dataset.g })) }; SND.goal(); } catch (e) { toast(e.message); } gorev(); ciz(); },
  ses() { sesAyar(!sesAcik()); store.set("kizses", sesAcik()); if (sesAcik()) { audio(); setTimeout(() => SND.turn(), 120); } ciz(); ustCiz(); },
  async hizli(b) { b.disabled = true; try { odaya((await api("/hizli", {})).code); } catch (e) { toast(e.message); b.disabled = false; } }, async kur(b) { b.disabled = true; try { odaya((await api("/oda", {})).code); } catch (e) { toast(e.message); b.disabled = false; } },
  ...konus.do, close: () => kapat(), kisi: (b) => kisi(b.dataset.p), klip: () => klipCek(), klipgeri: () => sonucAc(), async klippay() { try { await navigator.share({ files: [klip.dosya], title: "Kızma Birader" }); } catch (e) { if (e.name !== "AbortError") toast("Paylaşılamadı, videoyu indirip gönderebilirsin."); } },
  async arkadas() { if (FR) arkCiz(); const h = dlg.innerHTML; try { await arkSor(); } catch (e) { if (!FR) toast(e.message); return; } if (!dlg.open || dlg.innerHTML === h) arkCiz(); }, async cagir(b) { b.disabled = true; try { const d = await arkSor({ act: "davet", pid: b.dataset.p, room: oda_() }); b.textContent = "Çağrıldı"; if (d.bildirim === "bekle") toast("Bu arkadaşına az önce bildirim gitti. 10 dakikada bir gönderilir."); } catch (e) { b.disabled = false; toast(e.message); } },
  async arkekle(b) { b.disabled = true; try { const d = await arkSor({ act: "ekle", pid: b.dataset.p }); toast(d.msg ?? "İstek gönderildi."); b.textContent = "İstek gönderildi"; } catch (e) { toast(e.message); } },
  davetgit(b) { const [t, c] = b.dataset.r.split(":"); arkSor({ act: "gordu" }).catch(() => {}); if (kod) { gitti = true; ws?.send('{"t":"cik"}'); } t === "T" ? turnuvaya(c) : odaya(c); }, davetyok() { kapat(); arkSor({ act: "gordu" }).catch(() => {}); },
  turkur: () => ac(`<div class="yigin">${bas("Turnuva kur")}<p>Kaç kişilik olsun? Boş kalan yerlere botlar girer.</p><div class="iki"><button class="btn ana" data-do="turac" data-n="8">8 kişi</button><button class="btn ana" data-do="turac" data-n="16">16 kişi</button></div><p class="kucuk">8 kişilik turnuva 3 tur, 16 kişilik 4 tur sürer. Her maç ortalama 4 dakikadır.</p></div>`),
  async turac(b) { b.disabled = true; try { const { code } = await api("/turnuva", { en: +b.dataset.n }); if (tkod) turBirak(true); turnuvaya(code); } catch (e) { b.disabled = false; toast(e.message); } }, turgir: (b) => turnuvaya(b.dataset.c), turbasla: () => tws?.readyState === 1 && tws.send('{"t":"basla"}'), turdon: () => D?.tur && turnuvaya(D.tur.kod),
  turcik: () => (TU?.faz === "oyun" && !TU.turlar.some((l) => l.some((m) => m.kaz !== null && m.kaz !== TU.ben && (m.a === TU.ben || m.b === TU.ben))) ? ac(`<div class="yigin">${bas("Turnuvadan çıkılsın mı?")}<p>Sıradaki maçında yerine oyun oynar.</p><button class="btn tam" data-do="cik2">Çık</button><button class="btn ana tam" data-do="kapat">Kal</button></div>`) : anaya()),
  tassec: (b) => yolla({ t: "tas", x: b.dataset.x }), gir: (b) => odaya(b.dataset.c), kodla: () => { ac(`<form class="yigin" data-form="kod">${bas("Kodla gir")}<label for="kd">Arkadaşının gönderdiği 4 harf</label><input id="kd" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" style="min-height:56px;border-radius:14px;border:1px solid var(--cizgi);background:#0a103a;font:400 28px 'Paytone One';text-align:center;letter-spacing:.2em;text-transform:uppercase"><button class="btn ana tam" type="submit">Odaya gir</button></form>`); $("#kd").focus(); },
  ayar: (b) => yolla({ t: "ayar", s: { [b.dataset.k]: JSON.parse(b.dataset.v) } }), basla: () => yolla({ t: "basla" }), cik: () => anaya(), cik2: () => anaya(), tekrar() { kapat(); yolla({ t: "tekrar" }); }, async yenihizli() { anaya(); try { odaya((await api("/hizli", {})).code); } catch (e) { toast(e.message); } },
  async davet() { const T = ekran === "turnuva", c = T ? tkod : D.code, url = `${location.origin}/kizma/?${T ? "t" : "o"}=${c}`, text = T ? "Kızma Birader turnuvası kurdum, sen de gel!" : "Kızma Birader oynuyoruz, masaya gel!"; try { if (navigator.share) await navigator.share({ title: "Kızma Birader", text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); toast("Davet kopyalandı."); } } catch (e) { if (e.name !== "AbortError") toast(`Kodun: ${c}`); } },
  at: () => hamle("zar"), oyna: (b) => hamle(+b.dataset.i), sec: (b) => hamle([+b.dataset.q, +b.dataset.i]), sozac() { const s = $("#sozler"); s.hidden = !s.hidden; }, soz(b) { $("#sozler").hidden = $("#tepki").hidden = true; yolla({ t: "soz", x: b.dataset.x }); },
  menu: () => ac(`<div class="yigin">${bas("Menü")}<button class="btn tam" data-do="market">Market</button><button class="btn tam" data-do="gorev">Görevler</button><button class="btn tam" data-do="kural">Kurallar</button>${kon.ses ? '<button class="btn tam" data-do="konbirak">Sesli sohbetten ayrıl</button>' : ""}<button class="btn sade tam" data-do="ayrilsor">Maçtan çık</button></div>`), ayrilsor: () => (D?.faz === "bitti" ? anaya() : ac(`<div class="yigin">${bas("Maçtan çıkılsın mı?")}<p>Yerine bot oynar. Bu maçın ödülünü alamazsın ve maça geri dönemezsin.</p><button class="btn tam" data-do="cik">Maçtan çık</button><button class="btn ana tam" data-do="kapat">Oynamaya devam et</button></div>`)),
};
document.addEventListener("click", (e) => { const b = e.target.closest("[data-do]"); if (b && !b.disabled) DO[b.dataset.do]?.(b); }); document.addEventListener("change", (e) => { const k = e.target.dataset?.ay; if (k) yolla({ t: "ayar", s: { [k]: e.target.checked } }); });
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches?.("div[role=button]")) e.target.click(); });
document.addEventListener("submit", (e) => { e.preventDefault(); const c = $("#kd").value.trim().toLocaleUpperCase("tr-TR").replace(/İ/g, "I"); if (!/^[A-Z]{4}$/.test(c)) return toast("Kod 4 harften oluşur."); odaya(c); });
["pointerdown", "keydown"].forEach((x) => addEventListener(x, () => { audio(); if (D?.oy[D.ben]?.uzak && ws?.readyState === 1) { D.oy[D.ben].uzak = false; yolla({ t: "burada" }); } }, true)); document.addEventListener("visibilitychange", () => { if (document.hidden) return; audio(); if (kod && ws?.readyState !== 1) { clearTimeout(tekrarT); deneme = 0; baglan(kod); } else if (kod) ws.send("ping"); else if (ekran === "turnuva" && tkod && !tws) turBaglan(tkod); arkTik(); });
setInterval(() => tws?.readyState === 1 && tws.send("ping"), 9000);
navigator.serviceWorker?.addEventListener("message", (e) => { if (e.data?.push) return arkTik(); const u = e.data?.git; if (u && ekran !== "mac") location.href = u; });
yanda.addEventListener("change", () => ekran === "mac" && yerles()); new ResizeObserver(() => ekran === "mac" && yerles()).observe($("#alt"));

/* ---------- açılış ---------- */
// Windows programı hesabı kendisi verir; orada kullanıcı adı alınmamış olsa da oynanır.
if (!token || (!store.get("hesap", null) && !window.chrome?.webview)) { try { sessionStorage.setItem("kizma_don", location.pathname + location.search); } catch {} location.replace("/"); }
else {
  sesAyar(store.get("kizses", true)); const o = new URLSearchParams(location.search).get("o")?.toUpperCase(), tk = new URLSearchParams(location.search).get("t")?.toUpperCase();
  try { V.baslat($("#c")); $("#yukle").remove(); } catch (e) { console.error(e); $("#yukle").textContent = "3 boyutlu tahta bu cihazda açılamadı. Tarayıcını güncelle ya da başka bir tarayıcı dene."; throw e; }
  anaCiz(); yukle().then(() => { if (ekran === "ana") V.vitrin(tahtam()); ciz(); }); arkTik(); if (/^[A-Z]{4}$/.test(tk ?? "")) turnuvaya(tk); else if (/^[A-Z]{4}$/.test(o ?? "")) odaya(o); else odaYenile(); if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
}
