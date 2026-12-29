// Kızma Birader ekranları ve oda bağlantısı. Zarı ve hamleyi sunucu belirler; burası istek gönderir ve geleni gösterir.
import { CAT, DAKIKA, EK, ITEM, SOZ, TASK, legal, mate, targets } from "/kizma/motor.js";
import * as V from "/kizma/sahne.js";
import { SND, audio, bell, knock, sesAcik, sesAyar } from "/kizma/sesler.js";

const $ = (s, r = document) => r.querySelector(s), esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), sayi = (n) => Number(n).toLocaleString("tr-TR"), dlg = $("#dlg");
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem("arena_" + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem("arena_" + k, JSON.stringify(v)); } catch {} } };
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, IK = { geri: "M15 5l-7 7 7 7", ses: "M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11", sus: "M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6", menu: "M4 7h16M4 12h16M4 17h16", kapat: "M6 6l12 12M18 6L6 18" };
const token = store.get("token", null), S_ = () => V.durumS();
let me = null, ekran = "ana", D = null, ws = null, kod = null, deneme = 0, tekrarT, sonN = -1, kuyruk = [], isler = false, bitisAt = 0, bekliyor = false, soz = {}, not = "", son = 0, bildi = "", odalar = null, gitti = false, macBas = 0;

/* ---------- yardımcılar ---------- */
let tt; function toast(m) { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => (t.hidden = true), 3200); }
async function api(yol, b) { let r, d; try { r = await fetch("/api/kizma" + yol, { method: b ? "POST" : "GET", headers: { "x-arena": token, ...(b ? { "content-type": "application/json" } : {}) }, body: b ? JSON.stringify(b) : undefined }); d = await r.json(); } catch { throw new Error("Bağlantı yok, yeniden dene."); } if (!r.ok) throw new Error(d.error || "İşlem tamamlanamadı."); return d; }
const yaz = (id, h) => { const e = $(id); if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; } }, ac = (h) => { dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }, kapat = () => dlg.open && dlg.close();
const bas = (t, sag = "") => `<div class="bas"><h2>${t}</h2>${sag}<button class="ik" data-do="kapat" aria-label="Kapat">${svg(IK.kapat)}</button></div>`, sesDugme = () => `<button class="ik" data-do="ses" aria-label="${sesAcik() ? "Sesi kapat" : "Sesi aç"}">${svg(sesAcik() ? IK.ses : IK.sus)}</button>`;
const ad = (t) => (t === D?.ben ? "Sen" : D?.oy[t]?.ad ?? ""), adn = (t) => D?.oy[t]?.ad ?? "", renk = (t) => V.COL[(S_() ?? D.S)?.players[t]?.seat ?? 0][1];
async function yukle() { try { me = await api("/hesap"); } catch (e) { if (!me) toast(e.message); } }

/* ---------- ana sayfa ---------- */
function ciz() {
  if (ekran === "ana") return anaCiz(); if (ekran === "lobi") return lobiCiz(); macCiz();
}
function anaCiz() {
  V.bak("lobi"); yaz("#ust", ""); yaz("#alt", ""); const hazir = me?.gorev.filter((g) => !g.al && g.n >= TASK[g.g][1]).length ?? 0;
  yaz("#orta", `<div class="sutun"><div class="bas"><a class="ik" href="/" aria-label="Tahmin Arenası’na dön">${svg(IK.geri)}</a><span style="flex:1"></span>${sesDugme()}<button class="tl" data-do="market" aria-label="Market, bakiyen ${me?.tl ?? 0} TL">${me ? sayi(me.tl) : "…"} TL</button></div>
    <h1 class="logo">Kızma Birader</h1><p class="alt1">Zarı at, turu tamamla, rakibini evine yolla.</p>
    <button class="btn ana tam" data-do="hizli">Hemen oyna</button><div class="iki"><button class="btn" data-do="kur">Oda kur</button><button class="btn" data-do="kodla">Kodla gir</button></div>
    ${odalar?.length ? `<section class="kart"><h3>Açık odalar</h3>${odalar.map((o) => `<button class="oda" data-do="gir" data-c="${esc(o.code)}"><span><b>${esc(o.title)} masası</b><span class="kucuk">${o.mode === "surpriz" ? "Sürprizli" : "Klasik"}, ${o.n} kişi bekliyor</span></span><b>Katıl</b></button>`).join("")}</section>` : ""}
    <div class="uc"><button class="btn" data-do="market">Market</button><button class="btn" data-do="gorev">Görevler${hazir ? ` (${hazir})` : ""}</button><button class="btn" data-do="sira">Sıralama</button></div><button class="btn sade tam" data-do="kural">Nasıl oynanır?</button></div>`);
}
/** Uzun süre açık kalan sayfa eski sürümde takılmasın: ana sayfadayken yeni sürüm çıkmışsa kendini yeniler. */
let surum = null, surumAt = 0;
async function surumBak() { if (Date.now() - surumAt < 60_000) return; surumAt = Date.now(); try { const v = (await (await fetch("/version.json", { cache: "no-store" })).json()).v; if (surum && v !== surum && ekran === "ana" && !dlg.open) return location.reload(); surum ??= v; } catch {} }
async function odaYenile() { if (ekran !== "ana" || document.hidden) return; surumBak(); try { odalar = (await api("/odalar")).odalar; } catch {} if (ekran === "ana") anaCiz(); }
setInterval(odaYenile, 8000);

/* ---------- bağlantı ---------- */
function baglan(c) {
  kod = c; gitti = false; clearTimeout(tekrarT); const s = (ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/kizma/oda/${c}/ws`));
  s.onopen = () => s === ws && s.send(JSON.stringify({ t: "hello", token })); s.onmessage = (e) => { if (s !== ws) return; son = Date.now(); if (e.data === "pong") return; deneme = 0; $("#net").hidden = true; mesaj(JSON.parse(e.data)); };
  s.onclose = (e) => { if (s !== ws) return; ws = null; if (gitti) return; const x = { 4004: "Bu oda kapanmış ya da hiç açılmamış.", 4003: "Bu oda dolu ya da maç başlamış.", 4001: "Hesabın tanınmadı. Tahmin Arenası’ndan yeniden giriş yap." }[e.code]; if (x) { anaya(); return toast(x); } if (!kod) return; $("#net").textContent = "Bağlantı koptu, yeniden bağlanıyor…"; $("#net").hidden = false; bekliyor = false; tekrarT = setTimeout(() => kod && baglan(kod), Math.min(5000, 400 * 2 ** deneme++)); };
}
const yolla = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); else toast("Bağlantı kuruluyor, birazdan yeniden dene."); };
setInterval(() => { if (ws?.readyState !== 1) return; if (Date.now() - son > 25_000) return ws.close(); ws.send("ping"); }, 9000);
function odaya(c) { kapat(); sonN = -1; D = null; history.replaceState(null, "", `/kizma/?o=${c}`); baglan(c); }
function anaya() { gitti = true; const w = ws; ws = null; kod = null; if (w?.readyState === 1) { w.send('{"t":"cik"}'); setTimeout(() => w.close(), 300); } $("#net").hidden = true; kapat(); D = null; sonN = -1; kuyruk = []; ekran = "ana"; V.vitrin(); history.replaceState(null, "", "/kizma/"); anaCiz(); yukle().then(ciz); odaYenile(); }
function mesaj(m) {
  if (m.t === "hata") return toast(m.m); if (m.t === "soz") { soz[m.i] = m.x; bell(1180, .08, 0, .2); ustCiz(); return setTimeout(() => { if (soz[m.i] === m.x) { delete soz[m.i]; ustCiz(); } }, 2800); }
  if (m.t === "ilk") { macBas = Date.now(); not = ""; setTimeout(() => { if (ekran === "mac" && !isler && !V.mesgul()) macCiz(); }, 2700); yazi(`En yüksek zar: ${m.z[m.kim]}`, `${ad(m.kim)} ${m.kim === D?.ben ? "başlıyorsun" : "başlıyor"}`); return; }
  if (m.t === "durum" && (m.faz === "lobi" || !D || D.faz === "lobi" || m.n !== sonN || !S_())) { kuyruk = []; return durum(m); } kuyruk.push(m); if (m.t === "olay") sonN = m.n; isle();
}
/** Tam durum: ilk giriş, yeniden bağlanma, oda ayarı ya da yeni maç. */
function durum(m) {
  const yeniMac = m.faz === "oyun" && D?.faz !== "oyun"; if (m.faz === "lobi" && D && D.faz !== "lobi") kapat(); D = m; sonN = m.n; bekliyor = false; soz = {}; bitisAt = performance.now() + m.kalan; if (m.faz === "lobi") { ekran = "lobi"; V.bak("lobi"); return ciz(); }
  ekran = "mac"; kapat(); if (yeniMac) not = ""; V.kur(m.S, m.oy, m.ben, tahtam()); V.bak("mac"); macCiz(); if (m.faz === "bitti") sonuc();
}
async function isle() {
  if (isler) return; isler = true;
  while (kuyruk.length) {
    // Uygulama arkadayken ya da çok geride kalınca olaylar tek tek oynatılmaz, son duruma geçilir.
    if (document.hidden || kuyruk.filter((x) => x.t === "olay").length > 3) { const o = kuyruk.findLast((x) => x.t === "olay"), d = kuyruk.findLast((x) => x.t === "durum"); kuyruk = []; if (o) { D.S = o.S; bitisAt = performance.now() + o.kalan; V.kur(o.S, D.oy, D.ben, tahtam()); } if (d) Object.assign(D, d); bekliyor = false; macCiz(); if (D.faz === "bitti") sonuc(); continue; }
    const m = kuyruk.shift(); if (m.t === "durum") { const once = D.faz; D = { ...m, S: S_() }; bekliyor = false; if (m.kalan && once === "oyun" && !V.mesgul()) bitisAt = performance.now() + m.kalan; macCiz(); if (m.faz === "bitti") sonuc(); continue; }
    bitisAt = performance.now() + m.kalan; bekliyor = false; macCiz(true); const tamam = await V.oynat(m.e, m.S, anlat); if (!tamam) continue; D.S = m.S; macCiz();
  }
  isler = false;
}
const tahtam = () => me?.eq.tahta ?? "kraliyet";

/* ---------- oda ---------- */
function lobiCiz() {
  const o = D.opts, kur = D.host === D.ben && !D.hizli, en = D.hizli ? o.kisi : Math.max(o.kisi, D.oy.length), KOL = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] }[en], sg = (k, l) => `<div class="seg" role="group">${l.map(([v, n]) => `<button data-do="ayar" data-k="${k}" data-v='${JSON.stringify(v)}' aria-pressed="${o[k] === v}" ${kur ? "" : "disabled"}>${n}</button>`).join("")}</div>`;
  const uyeler = KOL.map((s, i) => { const u = D.oy[i]; return `<div class="uye" style="--k:${V.COL[s][1]}"><i></i><b>${u ? esc(i === D.ben ? `${u.ad} (sen)` : u.ad) : D.hizli ? "Rakip aranıyor…" : o.bot ? "Bot oynayacak" : "Boş yer"}</b><span class="kucuk">${u ? (i === D.host && !D.hizli ? "Kurucu" : u.var ? "Hazır" : "Bağlantısı koptu") : ""}${o.team ? `${u ? ", " : ""}${(i % 2) + 1}. takım` : ""}</span></div>`; }).join("");
  yaz("#ust", ""); yaz("#alt", ""); yaz("#orta", `<div class="sutun"><div class="bas"><button class="ik" data-do="cik" aria-label="Odadan çık">${svg(IK.geri)}</button><h2>${D.hizli ? "Rakip aranıyor" : `${esc(adn(D.host))} masası`}</h2>${sesDugme()}</div>
    <section class="kart">${uyeler}${D.hizli ? '<p class="kucuk" id="hs"></p>' : `<button class="btn tam" data-do="davet">Arkadaşlarını çağır</button><p class="kucuk">Oda kodu: <b>${D.code}</b></p>`}</section>
    ${D.hizli ? "" : `<section class="kart"><div class="ayar"><span>Kaç kişi oynasın?</span>${sg("kisi", [[2, "2"], [3, "3"], [4, "4"]])}</div><div class="ayar"><span>Kurallar</span>${sg("mode", [["klasik", "Klasik"], ["surpriz", "Sürprizli"]])}</div><div class="ayar"><span>Uzunluk</span>${sg("tas", [[1, "1 piyon"], [2, "2 piyon"], [4, "4 piyon"]])}<span class="kucuk">Bu ayarla maç ortalama ${DAKIKA[en][o.tas]} dakika sürer.</span></div>${en === 4 ? `<div class="ayar"><span>Takım</span>${sg("team", [[false, "Herkes tek"], [true, "2’ye 2"]])}</div>` : ""}
      <details id="ekk"><summary>Diğer ayarlar</summary>${[["bot", "Boş yerlerde bot oynasın"], ["gizli", "Oda açık odalar listesinde görünmesin"], ...EK].map(([k, n]) => `<label class="onay"><input type="checkbox" data-ay="${k}" ${o[k] ? "checked" : ""} ${kur ? "" : "disabled"}>${n}</label>`).join("")}</details></section>
    ${kur ? '<button class="btn ana tam" data-do="basla">Maçı başlat</button>' : '<p class="alt1">Kurucu başlatınca maç açılır.</p>'}`}</div>`);
}

/* ---------- maç ---------- */
const benim = () => D?.faz === "oyun" && !V.mesgul() && !isler && S_()?.turn === D.ben && D.ben >= 0, tur = () => (!benim() || bekliyor ? null : { roll: "zar", move: "oyna", pick: "sec" }[S_().phase]);
function ustCiz() {
  if (ekran !== "mac" || !D) return; const s = S_() ?? D.S;
  yaz("#ust", `<div class="serit"><button class="ik" data-do="menu" aria-label="Menü">${svg(IK.menu)}</button><h1>Kızma Birader</h1>${sesDugme()}</div><div id="oyuncular">${s.players.map((p, t) => { const r = s.rank.indexOf(t), N = p.pcs.length, n = p.pcs.filter((v) => v > 39).length, o = D.oy[t]; return `<div class="pl ${s.players.length > 2 ? "dar" : ""} ${t === s.turn && s.phase !== "over" ? "on" : ""} ${o.var && !o.uzak ? "" : "yok"}" style="--k:${V.COL[p.seat][1]}"><b>${esc(t !== D.ben ? o.ad : s.players.length > 2 ? "Sen" : `${o.ad} (sen)`)}</b><span aria-label="Hedefte ${n} / ${N}">${!o.var ? "bağlanıyor" : o.uzak ? "uzakta" : r >= 0 && !s.opts.team ? `${r + 1}. oldu` : p.pcs.map((_, i) => `<i class="${i < n ? "f" : ""}"></i>`).join("")}</span>${s.opts.team ? `<small>${(t % 2) + 1}. takım</small>` : ""}${soz[t] ? `<em>${esc(soz[t])}</em>` : ""}</div>`; }).join("")}</div>`);
}
/** Yan tutulan telefonda bilgiler iki yana geçer, tahta bütün yüksekliği kullanır. */
const yanda = matchMedia("(orientation:landscape) and (max-height:540px)"), yerles = () => (yanda.matches ? V.bosluk(6, 6, $("#ust").offsetWidth) : V.bosluk($("#ust").offsetHeight + 4, $("#alt").offsetHeight + 4));
const yazi = (a, b = "") => { const m = $("#msg"); if (!m) return; m.textContent = a; $("#sub").textContent = b; };
function macCiz(oynuyor) {
  if (ekran !== "mac" || !D) return; yaz("#orta", ""); ustCiz();
  if (!$("#panel")) { yaz("#alt", `<div id="sozler" hidden>${SOZ.map((x) => `<button class="btn" data-do="soz" data-x="${x}">${x}</button>`).join("")}</div><div id="tus"></div><div id="panel"><div id="sure"><i></i></div><div id="yazi" aria-live="polite"><p id="msg"></p><p id="sub"></p></div><button class="btn" data-do="sozac" aria-controls="sozler">Mesaj</button><button class="btn ana" id="at" data-do="at">Zar at</button></div>`); }
  yerles(); const s = S_() ?? D.S, x = oynuyor ? null : { roll: "zar", move: "oyna", pick: "sec" }[s.phase], ben = !oynuyor && D.faz === "oyun" && s.turn === D.ben;
  $("#at").disabled = !(ben && x === "zar"); if (!oynuyor && !V.mesgul()) V.isaret(ben && x !== "zar" ? x : null);
  $("#tus").innerHTML = ben && x === "sec" ? targets(s).map((m) => `<button class="btn" data-do="sec" data-q="${m.q}" data-i="${m.i}">${esc(adn(m.q))}, ${m.i + 1}. piyon</button>`).join("") : ben && x === "oyna" ? legal(s).map((m) => `<button class="btn" data-do="oyna" data-i="${m.i}">${m.i + 1}. piyonu oynat${m.cap ? " (rakibi kırar)" : ""}</button>`).join("") : "";
  if (oynuyor || Date.now() - macBas < 2600) return; if (D.faz === "bitti") return yazi("Maç bitti");
  if (ben && D.oy[D.ben].uzak) return yazi("Uzakta görünüyorsun", "Oynamak için ekrana dokun");
  if (ben) { yazi(x === "zar" ? (s.sixes ? "6 attın, bir daha at" : "Sıra sende") : x === "sec" ? "Piyon seç" : `${s.die} geldi`, x === "zar" ? not || (s.tries > 1 ? `6 için ${s.tries} hakkın var` : "Zara ya da düğmeye dokun") : x === "sec" ? (s.pick.k === "buz" ? "Donduracağın piyona dokun" : "3 kare geri çekeceğin piyona dokun") : "Parlayan piyona dokun"); const k = `${sonN}`; if (x === "zar" && bildi !== k) { bildi = k; SND.turn(); navigator.vibrate?.(40); } }
  else yazi(`Sıra: ${adn(s.turn)}`, not || (!D.oy[s.turn].var ? "Bağlantısı koptu, yerine oyun oynuyor" : D.oy[s.turn].uzak ? "Uzakta, yerine oyun oynuyor" : ""));
}
/** Sahnenin bildirdiği anları yazıya çevirir. */
function anlat(x) {
  const b = x.t === D.ben, a = adn(x.t); if (x.k === "atiyor") return yazi(b ? "Zarı attın" : `${a} zar atıyor`);
  if (x.k === "atti") { not = { three: "Üçüncü 6, sıra geçti", pass: `${b ? "Oynayacak piyonun yoktu" : `${a} oynayamadı`}, sıra geçti` }[x.r] ?? ""; return yazi(b ? `${x.d} attın` : `${a} ${x.d} attı`, { three: "Üçüncü 6, sıra geçti", pass: "Oynayacak piyon yok, sıra geçti", retry: "6 için bir hak daha", again: "Bir zar daha", move: "" }[x.r]); }
  if (x.k === "kirdi") { not = ""; return yazi(b ? `${adn(x.q)} piyonunu kırdın!` : x.q === D.ben ? `${a} piyonunu kırdı!` : `${a}, ${adn(x.q)} piyonunu kırdı!`, "Piyon eve dönüyor"); }
  if (x.k === "hedef") return yazi(b ? "Bir piyonun hedefte!" : `${a} hedefe bir piyon soktu`);
  if (x.k === "secti") return x.tip === "buz" ? yazi(x.q === D.ben ? "Piyonun dondu!" : `${adn(x.q)} piyonu dondu!`, "Bir tur oynayamaz, diğer piyonlar oynar") : yazi(x.q === D.ben ? "Piyonun geri çekildi" : `${adn(x.q)} piyonu geri çekildi`, "3 kare geriye");
  if (x.k === "kare") return yazi(`${V.SUR[x.tile][0]}!`, { buz: x.none ? "Dondurulacak piyon yok" : b ? "Bir rakip piyonu dondur" : `${a} bir piyon donduracak`, miknatis: x.none ? "Çekilecek piyon yok" : b ? "Bir rakip piyonu geri çek" : `${a} bir piyonu geri çekecek`, kalkan: "Bu piyon bir tur kırılamaz", roket: x.boost ? "Piyon ileri fırlıyor" : "Önü kapalı, fırlayamadı", sandik: x.chest && (x.chest.k === "tl" ? `İçinden ${x.chest.n} TL çıktı` : x.chest.k === "zar" ? "İçinden bir ek zar çıktı" : "İçinden kalkan çıktı") }[x.tile]);
}
setInterval(() => {
  const h = $("#hs"); if (h && D) { const k = Math.ceil((bitisAt - performance.now()) / 1000); h.textContent = D.oy.length >= D.opts.kisi ? "Rakip bulundu, başlıyor…" : k > 0 ? `${k} saniye içinde kimse gelmezse botla oynarsın.` : "Başlıyor…"; }
  const s = $("#sure"); if (!s) return; const st = S_(), bos = D?.faz !== "oyun" || !st || V.mesgul() || isler || D.oy[st.turn]?.bot; s.style.visibility = bos ? "hidden" : "visible"; if (bos) return; const n = st.phase === "pick" ? 5000 : 20_000, k = Math.max(0, Math.min(n, bitisAt - performance.now())), a = Math.ceil(k / 1000), az = k <= 5000; s.classList.toggle("az", az); s.firstChild.style.transform = `scaleX(${k / n})`; if (az && st.turn === D.ben && a !== s.a && a > 0) knock(700, .18); s.a = a;
}, 100);
const istek = (m) => { if (bekliyor) return; bekliyor = true; const n0 = sonN; setTimeout(() => { if (bekliyor && sonN === n0) { bekliyor = false; if (ekran === "mac" && !V.mesgul()) macCiz(); } }, 2500); V.isaret(null); $("#at").disabled = true; yolla({ ...m, n: sonN }); };
const hamle = (x) => { const t = tur(); if (t === "zar" && x === "zar") istek({ t: "zar" }); else if (t === "sec" && Array.isArray(x)) istek({ t: "sec", q: x[0], i: x[1] }); else if (t === "oyna" && Number.isInteger(x)) istek({ t: "oyna", i: x }); };
$("#c").addEventListener("click", (e) => { if (ekran === "mac") { const x = V.dokun(e, tur()); if (x !== null) hamle(x); } }); $("#c").addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") $("#c").style.cursor = ekran === "mac" && V.dokun(e, tur()) !== null ? "pointer" : ""; });

/* ---------- maç sonu ---------- */
function sonuc() {
  const s = S_() ?? D.S, r = D.sonuc; if (!r || r.gosterildi) return; r.gosterildi = true; const kaz = r.kazanan, bende = kaz.includes(D.ben), n = sonN; V.kutla(D.oy[kaz[0]]?.eq?.kazan); yukle();
  setTimeout(() => { if (D?.faz !== "bitti" || sonN !== n) return; ac(`<div class="yigin">${bas(bende ? "Kazandın!" : `${kaz.map((t) => esc(adn(t))).join(" ve ")} kazandı`)}<ol class="derece">${r.rank.map((t, i) => `<li><span>${s.opts.team ? (kaz.includes(t) ? "Kazandı" : "") : `${i + 1}.`}</span><b>${esc(ad(t))}</b></li>`).join("")}</ol>${r.ben ? `<p>Bu maçtan <b>${r.ben.odul + r.ben.sandik} TL</b> kazandın${r.ben.sandik ? `, ${r.ben.sandik} TL’si sandıktan` : ""}.</p>` : ""}${D.hizli ? '<button class="btn ana tam" data-do="yenihizli">Yeniden oyna</button>' : '<button class="btn ana tam" data-do="tekrar">Aynı odada yeniden oyna</button>'}<button class="btn tam" data-do="cik2">Ana sayfaya dön</button></div>`); }, 2600);
}

/* ---------- market, görevler, sıralama, kurallar ---------- */
let kat = "tas";
function market() {
  if (!me) return toast("Bağlantı yok, yeniden dene."); const o = $(".kat")?.scrollLeft ?? 0;
  ac(`<div class="yigin">${bas("Market", `<span class="tl">${sayi(me.tl)} TL</span>`)}<p class="kucuk">TL oyun parasıdır, gerçek parayla alınmaz. Ürünler yalnızca görünümü değiştirir${kat === "tahta" ? ". Tahtayı yalnızca sen görürsün" : ", odadaki herkes görür"}.</p><div class="kat">${CAT.map(([k, n]) => `<button data-do="kat" data-k="${k}" aria-pressed="${k === kat}">${n}</button>`).join("")}</div>
    <div class="mal">${ITEM[kat].map(([k, n, p]) => { const var_ = !p || me.own.includes(`${kat}/${k}`), u = (me.eq[kat] ?? ITEM[kat][0][0]) === k; return `<div class="${u ? "use" : ""}"><i data-r="${kat}/${k}"></i><b>${n}</b><button class="btn ${var_ ? "" : "ana"}" data-do="${var_ ? "kus" : "al"}" data-u="${k}" ${u ? "disabled" : ""}>${u ? "Kullanılıyor" : var_ ? "Kullan" : `${p} TL`}</button></div>`; }).join("")}</div></div>`);
  $(".kat").scrollLeft = o; dlg.querySelectorAll("[data-r]").forEach((e) => { const [c, k] = e.dataset.r.split("/"); e.style.backgroundImage = V.resim(c, k); });
}
async function marketIs(b, act) { b.disabled = true; const c = kat, u = b.dataset.u; try { me = { ...me, ...(await api("/hesap", { act, c, u })) }; if (act === "al") SND.goal(); else SND.step(); if (c === "tahta" && ekran === "mac" && !V.mesgul()) V.kur(S_(), D.oy, D.ben, tahtam()); else if (kod) yolla({ t: "yenile" }); } catch (e) { toast(e.message); } if (dlg.open) market(); ciz(); }
function gorev() { if (!me) return toast("Bağlantı yok, yeniden dene."); ac(`<div class="yigin">${bas("Bugünün görevleri", `<span class="tl">${sayi(me.tl)} TL</span>`)}<p class="kucuk">Görevler her gece yarısı değişir. Botlarla oynadığın maçlar da sayılır.</p>${me.gorev.map(({ g, n, al }) => { const [t, m, p] = TASK[g], h = n >= m; return `<div class="gorev"><div><b>${t}</b> <span class="kucuk">${n} / ${m}</span><span class="cubuk"><i style="width:${n / m * 100}%"></i></span></div><button class="btn ${h && !al ? "ana" : ""}" data-do="goreval" data-g="${g}" ${h && !al ? "" : "disabled"}>${al ? "Alındı" : `${p} TL`}</button></div>`; }).join("")}</div>`); }
async function sira() { await yukle(); if (!me) return; const f = (l, u) => (l.length ? `<ol>${l.map((x) => `<li><b>${esc(x.ad || "Oyuncu")}</b>: ${x.n} ${u}</li>`).join("")}</ol>` : '<p class="kucuk">Bu hafta henüz kimse yok.</p>'); ac(`<div class="yigin">${bas("Haftalık sıralama")}<p class="kucuk">En az iki gerçek oyuncunun olduğu maçlar sayılır. Pazartesi sıfırlanır.</p><h3>En çok kazanan</h3>${f(me.sira.kaz, "maç")}<h3>En çok kıran</h3>${f(me.sira.kir, "piyon")}<p class="kucuk">Senin toplamın: ${me.mac} maç, ${me.kazandi} birincilik.</p></div>`); }
const kural = () => ac(`<div class="yigin">${bas("Nasıl oynanır?")}<ol><li>Bütün piyonlarını tam tur döndürüp kendi renginin hedefine ilk sokan kazanır.</li><li>Piyon evden yalnızca 6 ile çıkar. 6 gelince piyon çıkarabilir ya da yoldakini ilerletebilirsin.</li><li>6 atan bir zar daha atar. Üst üste üçüncü 6’da hamle yapılmaz, sıra geçer.</li><li>Rakibin karesine tam gelirsen piyonunu kırarsın, evine döner. Kendi piyonunun karesine gelemezsin.</li><li>Hedefe tam sayıyla girilir. Hedefteki piyon kırılamaz.</li><li>Her hamle için 20 saniyen var. Süren dolarsa yerine oyun oynar. İki kez üst üste oynamazsan uzakta sayılırsın; ekrana dokununca kaldığın yerden sürdürürsün.</li><li>Kısa oyunlarda herkesin bir ya da iki piyonu olur ve ilk piyon yolda başlar.</li></ol><h3>Sürprizli oyun</h3><p class="kucuk">Tahtada altı sürpriz kare olur, yerleri her maçta değişir.</p>${Object.values(V.SUR).map(([a, , t, r]) => `<div class="sur"><img src="${r}" alt=""><p><b>${a}:</b> ${t}</p></div>`).join("")}<h3>2’ye 2 takım</h3><p>Karşılıklı oturanlar takımdır ve birbirini kıramaz. İkisi de bitirince takım kazanır.</p></div>`);

/* ---------- düğmeler ---------- */
const DO = {
  kapat, market: () => market(), kat: (b) => { kat = b.dataset.k; market(); }, al: (b) => marketIs(b, "al"), kus: (b) => marketIs(b, "kus"), gorev, sira, kural,
  async goreval(b) { b.disabled = true; try { me = { ...me, ...(await api("/hesap", { act: "gorev", g: b.dataset.g })) }; SND.goal(); } catch (e) { toast(e.message); } gorev(); ciz(); },
  ses() { sesAyar(!sesAcik()); store.set("kizses", sesAcik()); if (sesAcik()) { audio(); setTimeout(() => SND.turn(), 120); } ciz(); ustCiz(); },
  async hizli(b) { b.disabled = true; try { odaya((await api("/hizli", {})).code); } catch (e) { toast(e.message); b.disabled = false; } }, async kur(b) { b.disabled = true; try { odaya((await api("/oda", {})).code); } catch (e) { toast(e.message); b.disabled = false; } },
  gir: (b) => odaya(b.dataset.c), kodla: () => { ac(`<form class="yigin" data-form="kod">${bas("Kodla gir")}<label for="kd">Arkadaşının gönderdiği 4 harf</label><input id="kd" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" style="min-height:56px;border-radius:14px;border:1px solid var(--cizgi);background:#0a103a;font:400 28px 'Paytone One';text-align:center;letter-spacing:.2em;text-transform:uppercase"><button class="btn ana tam" type="submit">Odaya gir</button></form>`); $("#kd").focus(); },
  ayar: (b) => yolla({ t: "ayar", s: { [b.dataset.k]: JSON.parse(b.dataset.v) } }), basla: () => yolla({ t: "basla" }), cik: () => anaya(), cik2: () => anaya(), tekrar() { kapat(); yolla({ t: "tekrar" }); }, async yenihizli() { anaya(); try { odaya((await api("/hizli", {})).code); } catch (e) { toast(e.message); } },
  async davet() { const url = `${location.origin}/kizma/?o=${D.code}`, text = "Kızma Birader oynuyoruz, masaya gel!"; try { if (navigator.share) await navigator.share({ title: "Kızma Birader", text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); toast("Davet kopyalandı."); } } catch (e) { if (e.name !== "AbortError") toast(`Oda kodun: ${D.code}`); } },
  at: () => hamle("zar"), oyna: (b) => hamle(+b.dataset.i), sec: (b) => hamle([+b.dataset.q, +b.dataset.i]), sozac() { const s = $("#sozler"); s.hidden = !s.hidden; }, soz(b) { $("#sozler").hidden = true; yolla({ t: "soz", x: b.dataset.x }); },
  menu: () => ac(`<div class="yigin">${bas("Menü")}<button class="btn tam" data-do="market">Market</button><button class="btn tam" data-do="gorev">Görevler</button><button class="btn tam" data-do="kural">Kurallar</button><button class="btn sade tam" data-do="ayrilsor">Maçtan çık</button></div>`), ayrilsor: () => (D?.faz === "bitti" ? anaya() : ac(`<div class="yigin">${bas("Maçtan çıkılsın mı?")}<p>Yerine bot oynar. Bu maçın ödülünü alamazsın ve maça geri dönemezsin.</p><button class="btn tam" data-do="cik">Maçtan çık</button><button class="btn ana tam" data-do="kapat">Oynamaya devam et</button></div>`)),
};
document.addEventListener("click", (e) => { const b = e.target.closest("[data-do]"); if (b && !b.disabled) DO[b.dataset.do]?.(b); }); document.addEventListener("change", (e) => { const k = e.target.dataset?.ay; if (k) yolla({ t: "ayar", s: { [k]: e.target.checked } }); });
document.addEventListener("submit", (e) => { e.preventDefault(); const c = $("#kd").value.trim().toLocaleUpperCase("tr-TR").replace(/İ/g, "I"); if (!/^[A-Z]{4}$/.test(c)) return toast("Kod 4 harften oluşur."); odaya(c); });
["pointerdown", "keydown"].forEach((x) => addEventListener(x, () => { audio(); if (D?.oy[D.ben]?.uzak && ws?.readyState === 1) { D.oy[D.ben].uzak = false; yolla({ t: "burada" }); } }, true)); document.addEventListener("visibilitychange", () => { if (document.hidden) return; audio(); if (kod && ws?.readyState !== 1) { clearTimeout(tekrarT); deneme = 0; baglan(kod); } else if (kod) ws.send("ping"); });
yanda.addEventListener("change", () => ekran === "mac" && yerles()); new ResizeObserver(() => ekran === "mac" && yerles()).observe($("#alt"));

/* ---------- açılış ---------- */
// Windows programı hesabı kendisi verir; orada kullanıcı adı alınmamış olsa da oynanır.
if (!token || (!store.get("hesap", null) && !window.chrome?.webview)) { try { sessionStorage.setItem("kizma_don", location.pathname + location.search); } catch {} location.replace("/"); }
else {
  sesAyar(store.get("kizses", true)); const o = new URLSearchParams(location.search).get("o")?.toUpperCase();
  try { V.baslat($("#c")); $("#yukle").remove(); } catch (e) { console.error(e); $("#yukle").textContent = "3 boyutlu tahta bu cihazda açılamadı. Tarayıcını güncelle ya da başka bir tarayıcı dene."; throw e; }
  anaCiz(); yukle().then(ciz); if (/^[A-Z]{4}$/.test(o ?? "")) odaya(o); else odaYenile(); if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
}
