import qrcode from "/qrcode.mjs";
import { AVATARS } from "/avatars.js";
import { ITEMS, EFFECTS, JOKERS, ACHIEVEMENTS, SETS, SET_GOLD, REACTIONS, TITLES, NEWYEAR_END, rarity, satista } from "/catalog.js";
import { runFx } from "/fx.js";
import { MAX_LEVEL, TASKS, XP } from "/ilerleme.js";
import { ligBolum } from "/lig.js";
import { paketBolum } from "/paket.js";
import { duelloBolum } from "/duello.js";
import { kulupBolum } from "/kulup.js";
import { etkinlikBolum } from "/etkinlik.js";
import { ayrilBolum, UYARI } from "/ayril.js";
import { ozelSatis, ozelAdi } from "/ozel.js";
import { CARKLAR, carkOdul } from "/ilerleme.js";
import { kartPaylas } from "/kart.js";
import { girisBolum } from "/giris.js";
import { geceBolum } from "/gece.js";
import { sezonBolum } from "/sezon.js";
import { konusBolum } from "/konus.js";

const VERSION = "4.1.0";
const KIZMA = `<a class="kizmak" href="/kizma/"><img src="/kizma/kapak.webp" alt="" width="900" height="360"><span><b>Kızma Birader</b><small>Arkadaşlarınla ya da botlarla oyna</small></span></a><a class="kizmak" href="/parti/"><img src="/parti/kapak.webp" alt="" width="900" height="360"><span><b>Parti Oyunları</b><small>Arkadaş grubuyla dört oyun</small></span></a><a class="kizmak" href="/kahve/"><img src="/kahve/kapak.webp" alt="" width="900" height="360"><span><b>Kahvehane</b><small>Yeni: Batak, Pişti, King, 101 Okey</small></span></a>`;

/* ---------- yardımcılar ---------- */
const $ = (s, el = document) => el.querySelector(s);
const app = $("#app"), dlg = $("#dlg");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = {
  get(k, d) { try { const v = localStorage.getItem("arena_" + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("arena_" + k, JSON.stringify(v)); } catch {} },
};
let token = store.get("token");
if (!token) { token = [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, "0")).join(""); store.set("token", token); }

const COLORS = ["#2ee6d0", "#ffca4b", "#ff7d9c", "#9d86ff", "#6fd36b", "#ff9647", "#5fb4ff", "#f27bf0", "#c8e34f", "#ff6b5e", "#ffffff", "#e0c3a0"];      // odada aynı avatarı seçenleri ayırır
const AV = Object.fromEntries(AVATARS.map((a) => [a.id, a]));
/** Portre + çerçeve. p: {av, fr, photo, name, on} */
function disc(p, cls = "") {
  const a = AV[p?.av] ?? AV.av07, fr = p?.fr && p.fr !== "fr00" ? p.fr : "", k = /big|huge|full/.test(cls) ? "" : "-k", e = EFFECTS[p?.ef], lux = fr && (FP[fr] ?? 0) > 700;
  return `<span class="disc ${cls} ${p?.on === false ? "off" : ""} ${fr ? "framed " + (HOT.has(fr) ? "hot" : "") : ""}" style="--c:${p?.color === undefined ? a.c : COLORS[p.color % COLORS.length]};--a:${a.c};--b:${a.b}${e ? `;--e:${e.c[0]}` : ""}" aria-hidden="true"><img class="face" src="${p?.photo ? esc(p.photo) : `/kozmetik/avatar/${a.id}${k}.webp?1`}" alt="" decoding="async" draggable="false">${fr ? `<img class="fr" src="/kozmetik/cerceve/${fr}${k}.webp?1" alt="" decoding="async" draggable="false">${lux ? '<i class="sheen"></i>' : ""}` : ""}</span>`;
}
const FP = Object.fromEntries(ITEMS.filter((i) => i.kind === "fr").map((i) => [i.id, i.sv || i.odul ? 1000 : i.price]));
const HOT = new Set(["fr54", "fr55", "fr01", "fr03", "fr10", "fr11", "fr14", "fr30", "fr18", "fr09"]);      // ışığı titreşen çerçeveler
/** Adın yanındaki seviye rozeti. Her on seviyede rengi değişir. */
const lv = (n, big = "") => (n ? `<span class="lv l${Math.min(5, Math.floor(n / 10))} ${big}" aria-label="Seviye ${n}">${n}</span>` : "");
const nm = (p) => `${esc(p.name)}${lv(p.sv)}${p.tac ? '<img class="tac" src="/kozmetik/ikon/tac.webp" alt="Haftanın birincisi">' : ""}${p.rz ? `<span class="rz" aria-label="Haftalık ligde ${p.rz}.">${p.rz}.</span>` : ""}${BOLUM.kulup?.rozet(p.kb) ?? ""}`;
const REW = {
  p2: ["+2 PUAN", "Puanına 2 ekler."], p5: ["+5 PUAN", "Puanına 5 ekler."], ceza: ["-5 PUAN", "Sonraki maçta kazandığın ilk 5 puan silinir."],
  r2: ["RAKİP -2", "Seçtiğin rakipten 2 puan düşer."], r3: ["RAKİP -3", "Seçtiğin rakipten 3 puan düşer."], x2: ["X2 PUAN", "Bu soruda kazandığın puan ikiye katlanır."],
  al: ["PUAN TRANSFERİ", "Seçtiğin rakipten 2 puan sana geçer."], ipucu: ["İPUCU", "Cevabın bulunduğu geniş aralığı yalnızca sana gösterir."], guclu: ["GÜÇLÜ İPUCU", "Cevabın bulunduğu dar aralığı yalnızca sana gösterir."],
  soru: ["SORU DEĞİŞTİR", "Kimse cevaplamadan soruyu değiştirir."], sure: ["+10 SANİYE", "Sıran sendeyken süreni 10 saniye uzatır."], casus: ["CASUS", "Şu ana kadar kilitlenen rakip tahminlerini yalnızca sana gösterir."],
};
const CARKR = { altin: "#c98500", esya: "#e0368f", xp: "#0f9a88", cift: "#8a3ff0" };
const coin = (n) => `<span class="coin">${Number(n).toLocaleString("tr-TR")}</span>`;

const I = {
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
  on: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zM17 8.5a5 5 0 0 1 0 7"/></svg>',
  off: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zM17 10l4 4m0-4-4 4"/></svg>',
  eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.5"/></svg>',
};

/** Türkçe sayı okuma: 783.562 → 783562, 8,3 → 8.3, 42.195 → 42195 (önizleme oyuncuya gösterilir). */
export function parseNum(raw) {
  let s = String(raw).trim().replace(/[\s\u00a0']/g, "").replace("−", "-");
  if (!s) return null;
  if (s.includes(",")) { if (s.indexOf(",") !== s.lastIndexOf(",")) return null; s = s.replace(/\./g, "").replace(",", "."); }
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null;
}
const PLAIN = new Set(["yil", "telefon", "plaka", "alankodu", "ilharita"]);
const fmt = (n, style) => n.toLocaleString("tr-TR", { maximumFractionDigits: 3, useGrouping: !PLAIN.has(style) && !/yil$/.test(style) });

const BOLUM = {}, PAGES = {}, FORMS = {}, HUB = [];
let ust = null;
let toastT;
/** Uyarı, açık pencerenin üstünde de görünsün diye en üst katmanda gösterilir. */
function toast(m) { const t = $("#toast"); t.textContent = m; t.hidden = false; if (t.showPopover) try { t.popover = "manual"; t.matches(":popover-open") && t.hidePopover(); t.showPopover(); } catch {} clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 3600); }

/* ---------- ses, titreşim, ekranı açık tutma ---------- */
let ac, muted = store.get("muted", false); const buf = {};
function unlock() {
  if (ac) { if (ac.state !== "running") ac.resume().catch(() => {}); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  for (const n of ["lock", "reveal", "countdown"])
    fetch(`/sounds/${n}.wav`).then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).then((b) => (buf[n] = b)).catch(() => {});
}
addEventListener("pointerup", unlock); addEventListener("keydown", unlock);
function play(n) { if (muted || !ac || ac.state !== "running" || !buf[n]) return; const s = ac.createBufferSource(); s.buffer = buf[n]; s.connect(ac.destination); s.start(); }
/** Sıra sana geldiğinde kısa, yükselen iki nota. */
function chime() {
  if (muted || !ac || ac.state !== "running") return;
  [660, 990].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + i * 0.12; o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.22, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3); o.connect(g).connect(ac.destination); o.start(at); o.stop(at + 0.32); });
}
function confetti() {
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  $("#conf")?.remove(); const c = document.createElement("canvas"); c.id = "conf"; document.body.append(c);
  const w = (c.width = innerWidth), h = (c.height = innerHeight), x = c.getContext("2d"), col = ["#ffca4b", "#2ee6d0", "#8b6cff", "#ff6b81", "#ffffff"];
  const bits = Array.from({ length: Math.min(170, w / 5 + 60) }, () => ({ x: Math.random() * w, y: -Math.random() * h * 0.9, s: 6 + Math.random() * 8, v: 2.4 + Math.random() * 3.2, a: Math.random() * 6, r: Math.random() * 0.16 - 0.08, c: col[(Math.random() * 5) | 0] }));
  const t0 = performance.now(); let pt = t0;
  (function f(t) { const k = Math.min(3, (t - pt) / 16.7); pt = t; x.clearRect(0, 0, w, h); for (const b of bits) { b.y += b.v * k; b.a += b.r * k; x.save(); x.translate(b.x + Math.sin(b.y / 46) * 18, b.y); x.rotate(b.a); x.fillStyle = b.c; x.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); x.restore(); } if (t - t0 < 6500 && c.isConnected && S?.phase === "final") requestAnimationFrame(f); else c.remove(); })(t0);
}
let wake;
async function keepAwake(on) {
  try { if (on && !wake && document.visibilityState === "visible") { wake = await navigator.wakeLock?.request("screen"); wake?.addEventListener("release", () => (wake = null)); } else if (!on) { await wake?.release(); wake = null; } } catch {}
}

/* ---------- bağlantı ---------- */
let sentCustom = false, page = null;
let ws, code = null, S = null, offset = 0, tries = 0, retryT, pingT, lastSeen = 0, gone = false;
function connect() {
  clearTimeout(retryT);
  if (!code || gone) return;
  const old = ws; ws = null; old?.close();
  const sock = ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/rooms/${code}/ws`);
  sock.onopen = () => { if (sock !== ws) return; lastSeen = Date.now(); sentCustom = false; sock.send(JSON.stringify({ t: "hello", token })); BOLUM.konus.yeniden(); };
  sock.onmessage = (e) => {
    if (sock !== ws) return;
    lastSeen = Date.now();
    if (e.data === "pong") return;
    const m = JSON.parse(e.data);
    if (m.t === "tepki") return showReact(m);
    if (m.t === "konus") return BOLUM.konus.durum(m);
    if (m.t === "rtc") return BOLUM.konus.gelen(m);
    if (m.t === "err") { pending = null; toast(m.m); return S && render(); }
    if (m.t === "state") { tries = 0; $("#net").hidden = true; onState(m.s); }
  };
  sock.onclose = (e) => {
    if (sock !== ws) return;
    ws = null;
    if (e.code === 4004) { gone = true; store.set("last", null); leaveLocal(); toast("Bu oda kapanmış ya da hiç açılmamış. Kodu kontrol et."); return; }
    pending = null;
    if (S) { $("#net").textContent = "Bağlantı koptu, yeniden bağlanıyor…"; $("#net").hidden = false; render(); }
    retryT = setTimeout(connect, Math.min(6000, 400 * 2 ** tries++));
  };
}
clearInterval(pingT);
pingT = setInterval(() => {
  if (!code || document.visibilityState !== "visible") return;
  if (ws?.readyState === 1) { if (Date.now() - lastSeen > 25000) return connect(); ws.send("ping"); }
}, 10000);
const wakeUp = () => { if (document.visibilityState !== "visible" || !code) return; if (S && S.phase !== "lobby") keepAwake(true); if (!ws || ws.readyState > 1 || Date.now() - lastSeen > 12000) { tries = 0; connect(); } };
document.addEventListener("visibilitychange", wakeUp); addEventListener("online", wakeUp); addEventListener("pageshow", wakeUp);
const sessiz = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
function send(m) { if (ws?.readyState !== 1) { toast("Bağlantı yok. Birkaç saniye içinde yeniden dene."); return false; } ws.send(JSON.stringify(m)); return true; }

function enter(c) {
  autoJoin = !!store.get("name", "") && store.get("watch") !== c;
  code = c; page = null; gone = false; S = null; tries = 0; handed = null; prev = {};
  history.replaceState(null, "", "/o/" + c);
  store.set("last", { code: c, at: Date.now() });
  watching = store.get("watch") === c;
  app.className = ""; screen = "load"; app.innerHTML = `<p class="center mute" style="margin:auto">Odaya bağlanıyor…</p>`;
  connect();
}
function leaveLocal() { BOLUM.konus.cik(); BOLUM.paket.ayril(); const w = ws; code = null; S = null; ws = null; stopFx(); w?.close(); clearTimeout(retryT); $("#net").hidden = true; history.replaceState(null, "", "/"); keepAwake(false); home(); }

/* ---------- durum ---------- */
let geldi = 0, autoJoin = false, watching = false, handed = null, prev = {}, pending = null, screen = "";
function onState(s) {
  offset = s.now - Date.now();
  S = s; if (s.cats) CATS = s.cats;
  if (s.phase === "question" || s.phase === "reveal") page = null;
  if (autoJoin) { autoJoin = false; if (!me() && s.phase === "lobby" && !(s.host && s.paket)) send({ t: "join", name: store.get("name", "") }); }
  if (s.host && s.phase === "lobby" && !sentCustom) { sentCustom = true; const own = store.get("own", []); if (own.length || s.custom) send({ t: "custom", list: own }); }
  if (s.phase === "question" && s.game.notice && s.game.notice.n !== prev.notice && prev.qid === s.game.qid) toast(s.game.notice.t + ".");
  if (s.phase === "final" && s.game.settled && !prev.settled) loadMe();
  const g = s.game, mine = g?.now.find((id) => pl(id)?.mine);
  if (g && s.phase === "question" && g.qid !== prev.qid) {
    const seen = store.get("seen", []).filter((x) => x !== g.qid); seen.push(g.qid); store.set("seen", seen.slice(-1500));
    if (g.recycled && g.round === 1) toast("Bu kategorilerde yeni soru azaldı, eskiler de karıştı.");
  }
  if (pending && (s.phase !== "question" || g.qid !== pending.qid || g.locked.includes(pending.id) || g.blof?.sec)) { if (s.phase === "question" || s.phase === "reveal") play("lock"); pending = null; }
  geldi = Date.now(); AYRIL.durum();
  if (s.phase === "reveal" && prev.phase !== "reveal") play("reveal");
  if (s.phase === "final" && prev.phase && prev.phase !== "final") { play("reveal"); setTimeout(confetti, 60); }
  if (mine && (mine !== prev.mine || g.qid !== prev.qid || !!g.blof?.sec !== prev.koy)) { chime(); try { navigator.vibrate?.(120); } catch {} }
  prev = { phase: s.phase, qid: g?.qid, mine, koy: !!g?.blof?.sec, notice: g?.notice?.n, settled: g?.settled };
  keepAwake(s.phase !== "lobby");
  if (code) store.set("last", { code, title: s.title, at: Date.now() });
  render(); BOLUM.konus.oda(); BOLUM.paket.durum(s);
}
const pl = (id) => S.players.find((p) => p.id === id);
const me = () => S.players.find((p) => p.mine && !p.local);

/* ---------- kalıcı hesap ---------- */
let ME = null, local = "";                                   // local: bu cihazdaki telefonsuz oyuncunun adı
async function api(act = "", body) {
  const r = await fetch("/api/hesap" + act, { method: body ? "POST" : "GET", headers: { "x-arena": token, ...(local ? { "x-yerel": encodeURIComponent(local) } : {}), ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || "İşlem tamamlanamadı."); return d;
}
let meAt = 0;
async function loadMe() { try { const y = local, d = await api(); if (y !== local) return; ME = d; meAt = Date.now(); if (!local) BOLUM.giris.denetle(ME); } catch { return; } const g = $("#mygold"); if (g) g.innerHTML = coin(ME.gold); { const h = $(".me"); if (h) put(".me", meBtn()); } put("#gun", dailyHtml()); put("#iki", BOLUM.lig.anaKart()); put("#duel", BOLUM.gece.ana() + BOLUM.duello.ana() + BOLUM.kulup.ana() + BOLUM.sezon.ana() + BOLUM.etkinlik.ana()); BOLUM.gece.kutla(); BOLUM.lig.ligson(ME); BOLUM.kulup.kutla(); if (page === "market" || page === "profil" || page === "etkinlik") drawPage(); reactBar(); }
async function act(path, body) {
  try { const d = await api(path, body); if (d.gold !== undefined) ME = d; if (S) send({ t: "sync" }); for (const id of path === "/al" ? [] : (d.got ?? []).filter((x) => !x.startsWith("unvan:"))) { const a = ACHIEVEMENTS.find((x) => x.id === id); if (a) toast(`Başarı: ${a.n}. +${a.gold} altın`); } return d; }
  catch (e) { toast(/fetch|JSON/i.test(e.message) ? "Bağlantı yok, yeniden dene." : e.message); return null; }
}
/** Alınan altın ekranın ortasında kısaca görünür. */
function goldFly(n) { const d = document.createElement("div"); d.className = "gfly"; d.setAttribute("role", "status"); d.innerHTML = `<span>+${n}</span>${coin("").replace(">0<", "><")}`; document.body.append(d); setTimeout(() => d.remove(), 1500); }
let fxStop = () => {}, fxKey = "";
function stopFx() { fxStop(); fxStop = () => {}; fxKey = ""; }
function setFx(box, id, key) { if (fxKey === key && box?.querySelector("canvas.fx")) return; stopFx(); if (box) { fxKey = key; fxStop = runFx(box, id); } }

/* ---------- çizim ---------- */
const last = new WeakMap();
function put(sel, html) { const el = $(sel); if (el && last.get(el) !== html) { last.set(el, html); el.innerHTML = html; } }
function mount(name, html, wide = false) { if (screen === name) return false; screen = name; app.className = wide ? "wide" : ""; stopFx(); app.innerHTML = html; scrollTo(0, 0); return true; }
const top = (right = "") => `<header class="row between"><div class="brand"><img src="/icons/logo.svg" alt=""><span>Tahmin Arenası</span></div><div class="row">${right}${code ? '<button class="icon rxopen" data-do="reacts" aria-label="Tepki gönder"><img src="/kozmetik/tepki/gul.webp" alt=""></button>' : ""}<button class="icon" data-do="mute" aria-label="${muted ? "Sesi aç" : "Sesi kapat"}">${muted ? I.off : I.on}</button>${code ? `<button class="icon" data-do="menu" aria-label="Oda menüsü">${I.menu}</button>` : ""}</div></header>`;
const goldBtn = (label = "") => `<button class="goldbtn" data-do="page" data-p="market" aria-label="Altının, markete git"><span id="mygold">${ME ? coin(ME.gold) : coin(0)}</span>${label ? `<b>${label}</b>` : ""}</button>`;

const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const android = /Android/.test(navigator.userAgent);
let installEvt; addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; });

const meBtn = () => `${disc(ME ?? {})}<b>${esc(store.get("name", "") || "Profilim")}</b>${lv(ME?.sv)}`;
function home() {
  const l = store.get("last"), fresh = l && Date.now() - l.at < 6 * 36e5;
  page = null; if (location.pathname !== "/") history.replaceState(null, "", "/");
  screen = ""; mount("home", `<header class="row between"><button class="me" data-do="page" data-p="profil">${meBtn()}</button><div class="row">${goldBtn("Market")}<button class="icon" data-do="mute" aria-label="${muted ? "Sesi aç" : "Sesi kapat"}">${muted ? I.off : I.on}</button></div></header>
  <section class="hero"><img src="/icons/logo.svg" alt=""><h1 class="logo"><span>Tahmin</span> <span>Arenası</span></h1><div class="parade">${[["av10", "fr10"], ["av11", "fr28"], ["av18", "fr01"], ["av21", "fr30"], ["av08", "fr09"]].map(([a, f]) => disc({ av: a, fr: f })).join("")}</div><p>En yakın tahmin kazanır. Herkes kendi telefonundan oynar.</p></section>
  <div class="stack">
    ${fresh ? `<button class="btn full" data-do="rejoin" data-code="${esc(l.code)}">${esc(l.title ?? l.code)}: geri dön</button>` : ""}
    <button class="btn main full" data-do="create">Oda kur</button>
    ${KIZMA}
    <div class="stack" id="ark">${arkAna()}</div>
    <div class="stack" id="duel">${BOLUM.gece.ana() + BOLUM.duello.ana() + BOLUM.kulup.ana() + BOLUM.sezon.ana() + BOLUM.etkinlik.ana()}</div>
    <div class="iki" id="iki">${BOLUM.lig.anaKart()}</div>
    <section class="card stack gun" id="gun">${dailyHtml()}</section>
    <section class="card stack"><h3>Açık odalar</h3><div class="stack" id="rooms"><p class="mute">Odalar aranıyor…</p></div><button class="btn ghost full" data-do="bycode">Kodla katıl</button></section>
    <button class="shopban" data-do="page" data-p="market">${disc({ av: today("av").id, fr: today("fr").id })}<span class="grow"><b>Tahmin Market</b><span>${Date.now() < NEWYEAR_END ? "Yılbaşı paketi geldi, 15 Ocak’a kadar" : `Bugün vitrinde: ${esc(today("av").name)}`}</span></span></button>
    <nav class="tiles four">${[["etkinlik", "Etkinlikler"], ["paket", "Soru paketim"], ["arkadas", "Arkadaşlar"], ["liderlik", "Liderlik"], ["profil", "Profil"], ["ayarlar", "Ayarlar"]].map(([k, n]) => `<button data-do="page" data-p="${k}">${n}${k === "arkadas" ? '<i class="dot" id="fdot" hidden></i>' : ""}</button>`).join("")}</nav>
    <button class="btn ghost full" data-do="page" data-p="guncelle">Sürüm ${VERSION}${newer ? " · Yeni sürüm var" : " · Güncellemeleri denetle"}</button>
    ${standalone ? "" : `<button class="btn ghost full" data-do="install">Ana ekrana uygulama olarak ekle</button>`}
  </div>`);
  loadMe(); loadRooms(); snow(); friendDot();
}
/** Günlük giriş ödülü ve üç görev. Ödülü sunucu bir kez verir. */
function dailyHtml() {
  const g = ME?.gun; if (!g) return `<h3>Günlük görevler</h3><p class="mute">Yükleniyor…</p>`;
  const h = Math.floor(g.kalan / 36e5), dk = Math.ceil((g.kalan % 36e5) / 6e4), n = g.gorev.filter((x) => x.ok).length, al = (k, gold) => `<button class="btn main claim" data-do="claim2" data-k="${k}">Ödülü al ${coin(gold)}</button>`;
  return `<div class="row between"><h3>Günlük görevler</h3><span class="mute sm">${h ? `${h} saat` : `${dk} dakika`} kaldı</span></div>
    <div class="giris"><div class="days" aria-label="Giriş serisi, ${g.giris.gun}. gün">${g.giris.liste.map((x, i) => `<span class="${i + 1 < g.giris.gun || (i + 1 === g.giris.gun && g.giris.al) ? "ok" : i + 1 === g.giris.gun ? "now" : ""}"><small>${i + 1}. gün</small><b>${x}</b>${i === 6 ? '<img src="/kozmetik/ikon/hediye.webp" alt="ve sürpriz hediye">' : ""}</span>`).join("")}</div>${g.giris.al ? `<p class="mute sm">Bugünkü giriş ödülünü aldın. ${g.giris.gun < 7 ? "Yarın yine gel; 7. gün sürpriz hediye var." : "Yarın yeni seri başlıyor."}</p>` : al("giris", g.giris.gold)}</div>
    ${g.gorev.map((x) => `<div class="task z${x.z} ${x.al ? "al" : ""}"><div class="grow"><b>${x.n}</b><div class="row between"><div class="bar"><i style="transform:scaleX(${x.v / x.goal})"></i></div><span class="mute sm">${x.v} / ${x.goal}</span></div></div>${x.al ? '<span class="tag go">Alındı</span>' : x.ok ? al(x.id, x.gold) : coin(x.gold)}</div>`).join("")}
    <div class="task all ${g.hep.al ? "al" : ""}"><div class="grow"><b>Üçünü de bitir</b><p class="mute sm">${n} / 3 tamamlandı</p></div>${g.hep.al ? '<span class="tag go">Alındı</span>' : g.hep.ok ? al("hep", g.hep.gold) : coin(g.hep.gold)}</div>
    <p class="mute sm">Görevler en az 2 telefonla oynanan, en az 5 soruluk maçlarda ilerler.</p>`;
}
async function loadRooms() {
  if (screen !== "home" || document.visibilityState !== "visible") return;
  try {
    const { rooms } = await fetch("/api/odalar").then((r) => r.json());
    put("#rooms", rooms.length ? rooms.map((r) => `<button class="look" data-do="room" data-code="${esc(r.code)}">${disc(r.look)}<span class="grow"><b>${esc(r.title)}</b><span class="mute sm">${r.n} oyuncu${r.phase === "lobby" ? "" : ", oyun sürüyor"}</span></span><span class="tag go">${r.phase === "lobby" ? "Gir" : "İzle"}</span></button>`).join("") : '<p class="mute">Şu an açık oda yok. Bir oda kur, arkadaşların burada görsün.</p>');
  } catch { put("#rooms", '<p class="mute">Odalar yüklenemedi. İnternet bağlantını kontrol et.</p>'); }
}
setInterval(loadRooms, 5000);

/* ---------- sayfalar: market, profil, liderlik, ayarlar, güncelleme ---------- */
const pageHead = (t, extra = "") => `<header class="row between"><div class="row"><button class="icon" data-do="back" aria-label="Geri dön">${I.back}</button><h2 class="ptitle">${t}</h2></div>${extra}</header>`;
function openPage(n) { ust = page && PAGES[page]?.ust && page !== n ? page : null; page = n; screen = ""; tab = { market: "vi", liderlik: "gold" }[n] ?? ""; if (n === "guncelle" && !code) history.replaceState(null, "", "/guncelle"); drawPage(); if (n === "market" || n === "profil") loadMe(); if (n === "liderlik") loadBoard(); if (n === "arkadas") friendsCall({}); if (n === "guncelle") checkUpdate(true); if (n === "ayarlar") loadBild(); PAGES[n]?.open?.(); }
function closePage() { if (ust) return openPage(ust); page = null; screen = ""; local = ""; if (S) { if (S.host && S.phase === "lobby" && !sentCustom) { sentCustom = true; send({ t: "custom", list: store.get("own", []) }); } render(); BOLUM.konus.ciz(); } else if (code) connect(); else home(); }
let tab = "", BOARD = null, upd = { state: "", info: null };
function drawPage() {
  const y = scrollY, same = screen === "page:" + page; screen = "page:" + page; app.className = "wide"; stopFx();
  // Sayfa kendiliğinden yenilenirse yazılmakta olan yazı ve imleç kaybolmaz.
  const typed = same ? [...app.querySelectorAll("input[id]:not([type=file])")].filter((x) => x.value !== x.defaultValue).map((x) => [x.id, x.value]) : [], act0 = same && document.activeElement?.matches?.("input[id]") ? document.activeElement.id : "", sel = act0 ? $("#" + act0).selectionStart : 0;
  app.innerHTML = ({ market: marketHtml, profil: profileHtml, liderlik: boardHtml, ayarlar: settingsHtml, guncelle: updateHtml, arkadas: friendsHtml }[page] ?? PAGES[page].html)();
  for (const [i, v] of drawPage.temiz ? [] : typed) { const x = $("#" + i); if (x) x.value = v; } drawPage.temiz = false;
  if (act0) { const x = $("#" + act0); x?.focus({ preventScroll: true }); try { x?.setSelectionRange(sel, sel); } catch {} }
  reactBar();
  scrollTo(0, same ? y : 0);
  paintEf();
  const cur = $(".tabs [aria-pressed=true]"); if (cur) cur.parentElement.scrollLeft = cur.offsetLeft - cur.parentElement.clientWidth / 2 + cur.offsetWidth / 2;
}
const KIND = { av: "Avatarlar", fr: "Çerçeveler", ef: "Efektler", dn: "Kazanma dansları" };
const SHOP = { vi: "Vitrin", ...KIND, ko: "Özel Koleksiyonlar", tp: "Tepkiler", en: "Envanterim", jo: "Jokerlerim" };
const RARE = ["Hepsi", "Yaygın", "Alışılmadık", "Nadir", "Destansı", "Efsanevi"];
let rare = 0;
/** Vitrindeki ürün her gün değişir; herkes aynı gün aynı ürünü görür. */
function today(k) { const l = ITEMS.filter((i) => i.kind === k && !i.until && !i.ozel && i.price > (k === "av" ? 700 : 600)); return l[Math.floor((Date.now() + 3 * 36e5) / 864e5) % l.length]; }
const has = (id) => ME?.owned.includes(id);
const view1 = (i, cls = "big") => (i.kind === "dn" ? `<span class="dnk">${disc(ME ?? {}, cls)}<img src="/kozmetik/ikon/dans.webp" alt=""></span>` : i.kind === "av" ? disc({ av: i.id }, cls) : i.kind === "fr" ? disc({ ...ME, fr: i.id }, cls) : `<span class="efbox" data-ef="${i.id}" style="${efNote(i.id)}"></span>`);
const efNote = (i) => { const c = EFFECTS[i]; return c ? `background:linear-gradient(160deg,${c.bg},#0c1130 130%)` : ""; };
/** Efekt kartlarına efektin kendi çiziminden bir kare koyar. */
function paintEf() { document.querySelectorAll(".efbox[data-ef]").forEach((b) => { if (!b.firstChild) runFx(b, b.dataset.ef, true); }); }
const onSale = (i) => satista(i.ids ? byId(i.ids[0]) : i);
/** Süreli ürünün etiketi: satıştayken son gün, değilken hangi günlerde satıldığı. */
const sureli = (i) => { const t = ozelSatis(i.id); return t ? `${new Date(t - 1).toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: "Europe/Istanbul" })} sonuna kadar` : `${ozelAdi(i.id)} ürünü`; };
const reactPic = (k, big = "") => { const r = REACTIONS[k]; return r.t ? `<span class="say ${big}">${r.t}</span>` : `<img class="rx ${big}" src="/kozmetik/tepki/${k}.webp" alt="${r.n}" draggable="false">`; };
const packOf = (id) => Object.keys(REACTIONS).filter((k) => REACTIONS[k].p === id);
const reactShop = () => `<p class="mute">Tepkiler maç sırasında herkesin ekranında, senin avatarının yanında çıkar. Paketi bir kez alırsın, hep kullanırsın. ${Object.keys(REACTIONS).filter((k) => !REACTIONS[k].p).map((k) => reactPic(k)).join("")} herkeste ücretsiz.</p>
  <div class="cols">${ITEMS.filter((i) => i.kind === "tp").map((i) => { const mine = has(i.id), poor = ME && !mine && ME.gold < i.price; return `<section class="card stack"><div class="row between"><h3>${i.name}</h3>${mine ? '<span class="tag go">Senin</span>' : coin(i.price)}</div><div class="rxgrid">${packOf(i.id).map((k) => `<button data-do="tryreact" data-k="${k}" aria-label="${esc(REACTIONS[k].t ?? REACTIONS[k].n)}, dene">${reactPic(k)}</button>`).join("")}</div><p class="mute sm">${i.id === "tp04" ? "Hareketli tepkiler. " : ""}Denemek için birine dokun.</p>${mine ? "" : `<button class="btn main full" data-do="buypack" data-id="${i.id}" ${poor ? "disabled" : ""}>${poor ? `${(i.price - ME.gold).toLocaleString("tr-TR")} altın daha gerekli` : "Satın al"}</button>`}${BOLUM.kulup.hediyeBtn(i.id)}</section>`; }).join("")}</div>`;
const rar = (i) => (i.sv ? [`Seviye ${i.sv} ödülü`, 5] : i.odul ? ["Özel ödül", 5] : rarity(i.price));
function itemCard(i) {
  const [rn, rc] = rar(i), on = ME && ME[i.kind] === i.id, mine = has(i.id), poor = ME && !mine && ME.gold < i.price;
  return `<article class="item r${rc} ${on ? "on" : ""}"><button class="pic ${i.sv || i.odul ? "sv" : ""}" data-do="try" data-id="${i.id}" aria-label="${esc(i.name)}, önizle">${view1(i)}<b>${esc(i.name)}</b><span class="rar">${i.until || i.ozel ? sureli(i) : rn}</span></button>
    ${on ? '<span class="act used">Kullanılıyor</span>' : mine ? `<button class="act use" data-do="equip" data-id="${i.id}">Kullan</button>` : i.sv ? `<span class="act used">${i.sv}. seviyede</span>` : i.odul ? '<span class="act used">Kazanılır</span>' : !onSale(i) ? '<span class="act used">Satışta değil</span>' : `<button class="act ${poor ? "poor" : ""}" data-do="item" data-id="${i.id}" aria-label="${esc(i.name)}, ${i.price} altına satın al">${coin(i.price)}<span>${poor ? "Biriktir" : "Satın al"}</span></button>`}
    <button class="act see" data-do="try" data-id="${i.id}">${mine ? "Senin, önizle" : "Önizle"}</button></article>`;
}
const grid = (l) => `<div class="grid">${l.map(itemCard).join("")}</div>`;
const byId = (id) => ITEMS.find((i) => i.id === id);
const jokers = () => `<p class="mute">Jokerler satılmaz, maç sonundaki çarktan kazanılır. Tek kullanımlıktır, sıran gelince cevap kutusunun altında çıkar.</p><div class="grid">${JOKERS.filter((j) => j.k !== "sure" || ME?.rewards?.includes("sure")).map((j) => { const n = (ME?.rewards ?? []).filter((x) => x === j.k).length; return `<article class="item r2"><div class="pic"><span class="jk">${REW[j.k][0]}</span><span class="mute sm">${REW[j.k][1]}</span>${n ? `<span class="own">Sende ${n} tane</span>` : ""}</div></article>`; }).join("")}</div>`;
function setCard({ n, ids }, full) {
  const got = ids.filter(has).length, left = ids.filter((x) => !has(x)).reduce((s, x) => s + byId(x).price, 0), done = got === ids.length, one = (k) => ids.find((x) => x.startsWith(k));
  return `<section class="card stack set ${done ? "done" : ""}"><div class="row between"><div style="min-width:0"><h3>${n}</h3><p class="mute sm">${done ? "Tamamlandı, ödülün hesabında" : `${got} / ${ids.length} parça, kalan ${coin(left)}`}</p><p class="sm">Tamamlama ödülü ${coin(SET_GOLD)}</p></div>${disc({ av: one("av"), fr: one("fr") }, "big")}</div><div class="bar"><i style="transform:scaleX(${got / ids.length})"></i></div>${full ? grid(ids.map(byId)) : `<div class="strip">${ids.map((x) => { const i = byId(x); return `<button data-do="try" data-id="${x}" aria-label="${esc(i.name)}" class="${has(x) ? "" : "dim"}">${view1(i, "")}</button>`; }).join("")}</div>`}</section>`;
}
function showcase() {
  const a = today("av"), f = today("fr"), e = today("ef"), can = ME ? ITEMS.filter((i) => i.kind !== "tp" && onSale(i) && i.price && !has(i.id) && i.price <= ME.gold).reverse().slice(0, 6) : [], near = ME ? ITEMS.filter((i) => i.kind !== "tp" && onSale(i) && i.price > ME.gold && !has(i.id)).slice(0, 4) : [];
  const ny = SETS.find((s) => s.until);
  return `${ny && onSale(ny) ? `<section class="card ny stack"><div class="row between wrap"><div><h2>Yılbaşı paketi</h2><p class="mute">15 Ocak’a kadar. Hepsini toplayan ${coin(SET_GOLD)} ve YILBAŞI YILDIZI unvanını alır.</p></div><button class="btn" data-do="tryset" data-ids="av41 fr41 ef41">Üzerimde dene</button></div>${grid(ny.ids.map(byId))}</section>` : ""}<section class="card q feat" id="feat"><div class="ftxt"><p class="cat">Günün vitrini</p><h2>${esc(a.name)}</h2><p class="mute">${esc(f.name)} çerçevesi ve ${esc(e.name)} efektiyle</p><div class="row wrap">${[a, f, e].map((i) => `<button class="btn" data-do="item" data-id="${i.id}">${{ av: "Avatar", fr: "Çerçeve", ef: "Efekt" }[i.kind]} ${has(i.id) ? "Senin" : coin(i.price)}</button>`).join("")}</div><button class="btn main" data-do="tryset" data-ids="${a.id} ${f.id} ${e.id}">Üzerimde dene</button></div>${disc({ av: a.id, fr: f.id }, "huge")}</section>
  ${can.length ? `<h3>Altınınla alabileceklerin</h3>${grid(can)}` : near.length ? `<h3>Hedefindekiler</h3>${grid(near)}` : ""}
  <div class="cols">${SETS.filter((s) => !s.until).slice(0, 6).map((s) => setCard(s)).join("")}</div>
  <section class="card stack"><h3>Altın nasıl kazanılır?</h3><ul class="news"><li>Maçı birinci bitir: 50 altın.</li><li>Günlük görevler ve giriş ödülü: günde 155 ile 245 altın.</li><li>Her yeni seviye: 25 altın.</li><li>Günün sorusu: 20 altın, 5 gün üst üste oynayana 50 altın daha.</li><li>Haftalık arkadaş ligi: ilk üçe 150, 100 ve 50 altın.</li><li>İlk üçe gir, ödül çarkını çevir: birincinin çarkında 1.000 altına kadar. Birinci, ikinci ve üçüncünün kazandığını da alır.</li><li>Bahis koyup kazan: bahsinin 2,5 katı.</li><li>Başarıları tamamla: 25 ile 1.000 altın arası.</li></ul><button class="btn" data-do="page" data-p="profil">Başarılarıma bak</button></section>`;
}
function inventory() {
  if (!ME) return '<p class="mute">Yükleniyor…</p>';
  return `<section class="card row between wrap"><div class="row">${disc(ME, "big")}<div><h3>${esc(local || store.get("name", "") || ME.name || "Oyuncu")}</h3><p class="mute sm">${esc(byId(ME.av)?.name ?? "")}, ${esc(byId(ME.fr)?.name ?? "")}, ${esc(byId(ME.ef)?.name ?? "")}</p></div></div><div class="stack"><span class="mute">${ME.owned.length} / ${ITEMS.length} ürün, ${SETS.filter((s) => s.ids.every(has)).length} / ${SETS.length} koleksiyon</span><button class="btn" data-do="tryset" data-ids="">Deneme Odası</button></div></section>
  ${Object.entries(KIND).map(([k, n]) => { const l = ITEMS.filter((i) => i.kind === k && has(i.id)); return `<h3>${n} <span class="mute sm">${l.length} / ${ITEMS.filter((i) => i.kind === k).length}</span></h3>${grid(l)}`; }).join("")}`;
}
function marketHtml() {
  const list = ITEMS.filter((i) => i.kind === tab && (onSale(i) || has(i.id)) && (!rare || (!i.sv && !i.odul && rarity(i.price)[1] === rare)));
  return `${pageHead("Tahmin Market", goldBtn())}<div class="tabs" role="group" aria-label="Market bölümleri">${Object.entries(SHOP).map(([k, n]) => `<button data-do="tab" data-t="${k}" aria-pressed="${tab === k}">${n}</button>`).join("")}</div>
  ${local ? `<p class="info">${esc(local)} adına alışveriş yapıyorsun.</p>` : ""}
  ${tab === "vi" ? showcase() : tab === "jo" ? jokers() : tab === "tp" ? reactShop() : tab === "en" ? inventory() : tab === "ko" ? SETS.filter((s) => onSale(s) || s.ids.some(has)).sort((a, b) => (b.until ? 1 : 0) - (a.until ? 1 : 0)).map((s) => setCard(s, true)).join("")
    : `<div class="seg" role="group" aria-label="Nadirlik">${RARE.map((n, i) => `<button data-do="rare" data-r="${i}" aria-pressed="${rare === i}">${n}</button>`).join("")}</div>${list.length ? grid(list) : '<p class="mute">Bu nadirlikte ürün yok.</p>'}`}`;
}
/** Deneme Odası: avatar, çerçeve ve efekti birlikte dener. Kalıcı seçimi değiştirmez. */
let TRY = null;
function tryBox(ids) {
  if (ids) { tryBox.id = ids.length === 1 ? ids[0] : ""; TRY = { av: ME.av, fr: ME.fr, ef: ME.ef }; for (const x of ids) if (x) TRY[byId(x).kind] = x; }
  const all = Object.values(TRY), same = all.every((x) => ME[byId(x).kind] === x), mine = all.every(has);
  open(`<div class="stack center"><h3>Deneme Odası</h3><div class="card q prev room" id="prev">${disc({ av: TRY.av, fr: TRY.fr, ef: TRY.ef }, "huge")}</div>
    ${["av", "fr", "ef"].map((k) => { const i = byId(TRY[k]), [rn, rc] = rar(i); return `<div class="trow r${rc}"><button data-do="step" data-k="${k}" data-d="-1" aria-label="Önceki ${KIND[k].toLowerCase()}">‹</button><div><b>${esc(i.name)}</b><span class="rar">${{ av: "Avatar", fr: "Çerçeve", ef: "Efekt" }[k]}, ${rn}</span></div><button data-do="step" data-k="${k}" data-d="1" aria-label="Sonraki ${KIND[k].toLowerCase()}">›</button>${has(i.id) ? '<span class="own">Senin</span>' : i.sv ? `<span class="own">${i.sv}. seviye</span>` : `<button class="price" data-do="item" data-id="${i.id}" aria-label="${esc(i.name)} satın al">${coin(i.price)}</button>`}</div>`; }).join("")}
    <p class="mute sm">Burada denediklerin, sen Kullan demeden değişmez.</p>${tryBox.id ? BOLUM.kulup.hediyeBtn(tryBox.id) : ""}${mine && !same ? '<button class="btn main full" data-do="wear">Kullan</button>' : ""}<button class="btn ghost full" data-do="close">Kapat</button></div>`);
  setFx($("#prev"), TRY.ef, "prev" + TRY.av + TRY.fr + TRY.ef);
}
function itemBox(id, bought) {
  if (byId(id).kind === "tp") return bought ? toast(`${byId(id).name} artık senin. Maçta üstteki gülen yüzden kullan.`) : undefined;
  const i = byId(id), [rn, rc] = rar(i), mine = has(id), on = ME?.[i.kind] === id, short = !mine && ME && ME.gold < i.price;
  const p = { ...ME, photo: i.kind === "av" ? null : ME?.photo, [i.kind]: id }, kind = { av: "avatar", fr: "çerçeve", ef: "efekt" }[i.kind];
  open(`<div class="stack center ${bought ? "won" : ""}"><div class="card q prev" id="prev">${disc(p, "huge")}</div><h3>${esc(i.name)}</h3><p class="rar r${rc}">${rn} ${kind}</p>${i.kind === "ef" && !bought ? '<p class="mute sm">Sıran geldiğinde soru kartında herkes görür.</p>' : ""}
    ${bought ? `<p>Artık senin ve kuşanıldı. Kalan altının ${coin(ME.gold)}</p>${(bought.got ?? []).map((x) => { if (x.startsWith("unvan:")) return `<p class="info">Yeni unvan: ${unvan(x.slice(6))}</p>`; const a = ACHIEVEMENTS.find((y) => y.id === x); return `<p class="info">${a.id.startsWith("set_") ? "Koleksiyon tamam" : "Başarı"}: ${a.n}. +${a.gold} altın</p>`; }).join("")}<button class="btn main full" data-do="close">Harika</button>`
      : on ? '<button class="btn full" disabled>Kullanılıyor</button><button class="btn ghost full" data-do="close">Kapat</button>'
      : mine ? `<button class="btn main full" data-do="equip" data-id="${id}">Kullan</button><button class="btn ghost full" data-do="close">Kapat</button>`
      : i.odul ? `<p class="mute">Bu çerçeve satılmaz. ${i.odul}.</p><button class="btn full" data-do="close">Tamam</button>`
      : i.sv ? `<p class="mute">Bu çerçeve satılmaz. ${i.sv}. seviyeye ulaşınca senin olur.</p><button class="btn full" data-do="close">Tamam</button>`
      : `<dl class="bill"><div><dt>Altının</dt><dd>${coin(ME?.gold ?? 0)}</dd></div><div><dt>Fiyat</dt><dd>${coin(i.price)}</dd></div><div class="sum"><dt>${short ? "Eksik" : "Kalan"}</dt><dd>${coin(Math.abs((ME?.gold ?? 0) - i.price))}</dd></div></dl>${short ? '<button class="btn full" disabled>Altının yetmiyor</button>' : `<p class="mute sm">Bu ${kind} için ${i.price.toLocaleString("tr-TR")} altın harcamayı onaylıyor musun?</p><button class="btn main full" data-do="buy" data-id="${id}">Onayla ve satın al</button>`}${BOLUM.kulup.hediyeBtn(id)}<button class="btn ghost full" data-do="close">Vazgeç</button>`}</div>`);
  setFx($("#prev"), i.kind === "ef" ? id : p.ef, "prev" + id + (bought ? "!" : ""));
}
function levelBox(m) {
  const p = m.puan, next = ITEMS.find((i) => i.sv > m.sv);
  return `<div class="lvbox">${lv(m.sv, "xl")}<div class="grow"><b>Seviye ${m.sv}</b><div class="bar"><i style="transform:scaleX(${p.need ? p.cur / p.need : 1})"></i></div><span class="mute sm">${p.need ? `${p.cur} / ${p.need} puan. Sonraki seviye 25 altın.` : "En yüksek seviyedesin."}</span></div></div>
  ${next ? `<button class="look" data-do="try" data-id="${next.id}">${disc({ ...m, fr: next.id })}<span class="grow"><b>${next.sv}. seviyenin ödülü</b><span class="mute sm">${esc(next.name)} çerçevesi, satılmaz</span></span></button>` : ""}
  <p class="mute sm">Biten maç ${XP.mac}, birincilik ${XP.birinci}, her tam isabet ${XP.tam}, biten görev ${XP.gorev} puan. En az 2 telefonla oynanan, en az 5 soruluk maçlar sayılır.</p>`;
}
function profileHtml() {
  const m = ME; if (!m) return `${pageHead("Profil")}<p class="mute center">Profil yükleniyor…</p>`;
  const locals = store.get("locals", []), lose = m.games - m.wins, bag = Object.entries(m.rewards.reduce((o, k) => ({ ...o, [k]: (o[k] ?? 0) + 1 }), {}));
  return `${pageHead("Profil", goldBtn())}
  ${locals.length ? `<div class="tabs"><button data-do="who" data-n="" aria-pressed="${!local}">${esc(store.get("name", "") || "Ben")}</button>${locals.map((n) => `<button data-do="who" data-n="${esc(n)}" aria-pressed="${local === n}">${esc(n)}</button>`).join("")}</div>` : ""}
  <div class="cols"><div class="stack"><section class="card stack center">${disc(m, "huge")}<h3>${esc(local || store.get("name", "") || m.name || "İsimsiz oyuncu")}</h3>${unvan(m.un)}${levelBox(m)}
    <div class="row wrap" style="justify-content:center"><button class="btn" data-do="photo">Fotoğraf yükle</button>${m.photo ? '<button class="btn" data-do="nophoto">Fotoğrafı kaldır</button>' : ""}<button class="btn" data-do="page" data-p="market">Market</button></div><input type="file" id="pfile" accept="image/*" hidden></section>
    ${local ? "" : BOLUM.giris.kart(m)}
    <section class="card"><h3>İstatistik</h3><dl class="stats">${[["Maç", m.games], ["Galibiyet", m.wins], ["Mağlubiyet", lose], ["Toplam puan", m.points], ["En yüksek skor", m.high], ["Tam isabet", m.exact], ["En uzun seri", m.best], ["Kazanılan altın", m.earned]].map(([n, v]) => `<div><dt>${n}</dt><dd>${Number(v).toLocaleString("tr-TR")}</dd></div>`).join("")}</dl></section>
    <section class="card stack"><h3>Unvanlar <span class="mute sm">${m.titles.length} / ${TITLES.length}</span></h3>${TITLES.map((t) => { const ok = m.titles.includes(t.id); return `<div class="row between"><div>${unvan(t.id, !ok)}<p class="mute sm">${t.d}${t.id === "firtina" && !ok && m.seri ? `. Serin: ${m.seri}` : ""}</p></div>${ok ? `<button class="btn" data-do="title" data-t="${m.un === t.id ? "" : t.id}">${m.un === t.id ? "Çıkar" : "Kullan"}</button>` : ""}</div>`; }).join("")}<p class="mute sm">Maç unvanları en az 2 kişilik, en az 5 soruluk oda maçlarında kazanılır.</p></section>
    <section class="card stack"><h3>Çantam</h3>${bag.length ? bag.map(([k, n]) => `<div class="row between"><div><b>${REW[k][0]}</b><p class="mute sm">${REW[k][1]}</p></div><span class="num">${n}</span></div>`).join("") : '<p class="mute">Çarktan kazandığın ödüller ve jokerler burada birikir.</p>'}</section></div>
  <div class="stack">${["av", "fr", "ef", "dn"].map((k) => `<section class="card stack"><h3>${KIND[k]} <span class="mute sm">${m.owned.filter((x) => x.startsWith(k)).length} / ${ITEMS.filter((i) => i.kind === k).length}</span></h3><div class="mini">${ITEMS.filter((i) => i.kind === k && has(i.id)).map((i) => `<button data-do="equip" data-id="${i.id}" aria-pressed="${m[k] === i.id}" aria-label="${esc(i.name)}">${k === "ef" ? `<span class="efbox" data-ef="${i.id}" style="${efNote(i.id)}"></span>` : k === "dn" ? view1(i, "") : disc(k === "av" ? { av: i.id } : { ...m, fr: i.id })}<span>${esc(i.name)}</span></button>`).join("")}</div></section>`).join("")}
    <section class="card stack"><h3>Başarılar <span class="mute sm">${m.ach.length} / ${ACHIEVEMENTS.length}</span></h3>${ACHIEVEMENTS.map((a) => { const v = Math.min(a.goal, a.v(m)), ok = m.ach.includes(a.id); return `<div class="ach ${ok ? "ok" : ""}"><div class="grow"><b>${a.n}</b><p class="mute sm">${a.d}</p>${ok ? "" : `<div class="bar"><i style="transform:scaleX(${v / a.goal})"></i></div>`}</div>${ok ? '<span class="tag">Tamam</span>' : coin(a.gold)}</div>`; }).join("")}</section>
    ${local ? "" : `<section class="card stack"><h3>Bilgisayar oyununa bağla</h3><p class="mute sm">Kod oluştur, bilgisayar oyununda Hesabım, Telefondaki hesabı bağla bölümüne yaz. Başka bir telefonda koda gerek yok; kullanıcı adın ve şifrenle gir.</p><button class="btn" data-do="movecode">Kod oluştur</button></section>`}</div></div>`;
}
async function loadBoard() { try { BOARD = await fetch("/api/liderlik").then((r) => r.json()); if (page === "liderlik") drawPage(); } catch { toast("Liderlik yüklenemedi."); } }
function boardHtml() {
  const l = BOARD?.[tab];
  return `${pageHead("Liderlik")}<div class="tabs"><button data-do="tab" data-t="gold" aria-pressed="${tab === "gold"}">En zenginler</button><button data-do="tab" data-t="wins" aria-pressed="${tab === "wins"}">En çok kazananlar</button></div>
  <section class="card">${!l ? '<p class="mute">Yükleniyor…</p>' : l.length ? l.map((p, i) => `<div class="res">${disc(p)}<div style="min-width:0"><b>${i + 1}. ${nm(p)}</b>${unvan(p.un)}<span class="g">${p.games} maç, ${p.wins} galibiyet, ${p.points.toLocaleString("tr-TR")} puan</span></div><div class="pts">${tab === "gold" ? coin(p.gold) : `${p.wins}<small>galibiyet</small>`}</div></div>`).join("") : '<p class="mute">Tamamlanan ilk maçtan sonra burada sıralama oluşur.</p>'}</section>`;
}
const sw = (k, n, d, v) => `<button class="switch" role="switch" aria-checked="${v}" data-do="toggle" data-k="${k}"><span class="grow"><b>${n}</b><span class="mute sm">${d}</span></span><i></i></button>`;
/* ---------- telefon bildirimi ---------- */
let BILD = null;
const canPush = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const pushOn = () => canPush && Notification.permission === "granted" && store.get("push", false);
async function loadBild() { try { BILD = await api("/bildirim", {}); if (page === "ayarlar") drawPage(); } catch {} }
function notifHtml() {
  const t = (k, n, d) => `<button class="switch" role="switch" aria-checked="${!!BILD?.[k]}" data-do="bild" data-k="${k}"><span class="grow"><b>${n}</b><span class="mute sm">${d}</span></span><i></i></button>`;
  const iosWeb = ios && !standalone, no = canPush && Notification.permission === "denied";
  return `<section class="card stack"><h3>Telefon bildirimleri</h3>${iosWeb ? `<p class="mute sm">iPhone’da bildirim yalnızca ana ekrana eklenen uygulamada çalışır. Önce uygulamayı ekle, sonra ana ekrandan açıp buraya yeniden gel.</p><button class="btn full" data-do="install">Nasıl eklenir?</button>`
    : !canPush ? '<p class="mute sm">Bu tarayıcı uygulama kapalıyken bildirim gösteremiyor. Telefonda Chrome, iPhone’da ana ekrana eklenen uygulama kullanılabilir.</p>'
    : no ? '<p class="mute sm">Bildirimlere daha önce izin verilmemiş. Telefonun ayarlarından Tahmin Arenası ya da tarayıcı için bildirimlere izin verip yeniden dene. Oyun bildirimsiz de aynen çalışır.</p>'
    : !pushOn() ? '<p class="mute sm">Arkadaşın seni odasına çağırınca uygulama kapalı olsa da haberin olur.</p><button class="btn main full" data-do="pushon">Bildirimleri aç</button>'
    : `${t("davet", "Oda daveti ve düello", "Arkadaşın çağırınca ya da meydan okuyunca")}${t("istek", "Arkadaşlık, hediye ve kulüp", "İstek, hediye ya da kulüp daveti gelince")}${t("gorev", "Görev hatırlatması", "Bitmemiş görevin varsa akşam 19.00’da")}<button class="btn ghost full" data-do="pushoff">Bu cihazda bildirimleri kapat</button>`}</section>`;
}
/** Bu cihazı bildirimlere yazar. İzin penceresi yalnızca düğmeye basınca açılır. */
async function pushJoin() {
  const reg = await navigator.serviceWorker.ready, { key } = await fetch("/api/anahtar").then((r) => r.json());
  const raw = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  let s = await reg.pushManager.getSubscription();
  if (s && s.options.applicationServerKey && String(new Uint8Array(s.options.applicationServerKey)) !== String(raw)) { await s.unsubscribe(); s = null; }
  s ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
  BILD = await api("/abone", { sub: s.toJSON() }); store.set("push", true); store.set("pushAt", Date.now());
}
function settingsHtml() {
  const own = store.get("own", []), fav = store.get("fav", []);
  return `${pageHead("Ayarlar")}<div class="cols"><div class="stack"><section class="card stack"><h3>Görünüm ve ses</h3>
    <div class="seg two"><button data-do="theme" data-v="dark" aria-pressed="${theme !== "light"}">Gece</button><button data-do="theme" data-v="light" aria-pressed="${theme === "light"}">Gündüz</button></div>
    ${sw("muted", "Sesler", "Kilit, cevap ve sıra sesleri", !muted)}${BOLUM.paket.sesAyar()}${sw("nocount", "Son 5 saniye uyarısı", "Süre biterken tıklama sesi", !store.get("nocount", false))}${sw("notepki", "Maç tepkileri", "Oyuncuların gönderdiği emoji ve sözler", !store.get("notepki", false))}${sw("noauto", "Otomatik güncelle", "Yeni sürüm çıkınca uygulama kendini yeniler", !store.get("noauto", false))}</section>
    ${notifHtml()}
    <section class="card stack"><h3>Soru geçmişi</h3><p class="mute sm">Kurduğun odalarda daha önce çıkan ${store.get("seen", []).length} soru yeniden sorulmaz.</p><button class="btn" data-do="clearseen">Geçmişi sıfırla</button></section>
    <section class="card stack"><h3>Favori sorular</h3>${fav.length ? fav.map((f, i) => `<div class="row between"><div><b>${esc(f.q)}</b><p class="mute sm">Cevap: ${fmt(f.a, f.s)}</p></div><button class="icon" data-do="unfav" data-i="${i}" aria-label="Favoriden çıkar">${I.x}</button></div>`).join("") : '<p class="mute sm">Cevap ekranındaki yıldızla eklediğin sorular burada durur.</p>'}</section></div>
  <div class="stack"><section class="card stack"><h3>Kendi soruların <span class="mute sm">${own.length}</span></h3><p class="mute sm">Bu cihazdan kurduğun odalarda havuza katılır. Yalnızca bunlarla oynamak için odada Kendi Sorularımız kategorisini seç.</p>
    <form class="stack" data-form="own"><input class="field sm2" id="oq" maxlength="160" autocomplete="off" aria-label="Soru" placeholder="Soruyu yaz"><input class="field sm2" id="oa" inputmode="decimal" autocomplete="off" aria-label="Cevap" placeholder="Sayısal cevap"><button class="btn main full" type="submit">Soruyu ekle</button></form>
    ${own.map((f, i) => `<div class="row between"><div><b>${esc(f.q)}</b><p class="mute sm">Cevap: ${fmt(f.a, "yil")}</p></div><button class="icon" data-do="unown" data-i="${i}" aria-label="Soruyu sil">${I.x}</button></div>`).join("")}</section></div></div>`;
}

/* ---------- unvan, resimli soru, kar ---------- */
const unvan = (id, dim) => { const t = TITLES.find((x) => x.id === id); return t ? `<span class="unvan ${dim ? "dim" : ""}" style="--u:${t.c}">${t.n}</span>` : ""; };
/** Resim açılmazsa soru yazıyla oynanır: ülkenin ya da ilin adı görünür. */
const qimg = (g, small) => (g.img ? `<figure class="qimg ${small ? "small" : ""}" data-ad="${esc(g.ad ?? "")}"><img src="${g.img}" alt="Soru resmi" width="720" height="480" draggable="false">${small && g.ad ? `<figcaption>${esc(g.ad)}</figcaption>` : ""}</figure>` : "");
document.addEventListener("error", (e) => { const f = e.target.closest?.(".qimg"); if (f) f.outerHTML = `<p class="info">${f.dataset.ad ? `Resim açılmadı. Sorulan: <b>${esc(f.dataset.ad)}</b>` : "Resim açılmadı. Tahminini yine de yazabilirsin."}</p>`; }, true);
function snow() {
  if (Date.now() > NEWYEAR_END || matchMedia("(prefers-reduced-motion:reduce)").matches || $("#kar")) return;
  const c = document.createElement("canvas"); c.id = "kar"; c.setAttribute("aria-hidden", "true"); document.body.append(c); const x = c.getContext("2d"); let w, h, last = 0;
  const size = () => { w = c.width = innerWidth; h = c.height = innerHeight; }; size(); addEventListener("resize", size);
  const f = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6, v: 0.3 + Math.random() * 0.7, a: Math.random() * 6 }));
  (function go(t) { if (screen !== "home") { removeEventListener("resize", size); return c.remove(); } if (t - last > 33) { last = t; x.clearRect(0, 0, w, h); x.fillStyle = theme === "light" ? "#8fb4ff" : "#fff"; for (const p of f) { p.y += (p.v * 1.5) / h; if (p.y > 1.02) { p.y = -0.02; p.x = Math.random(); } x.globalAlpha = 0.25 + p.r / 6; x.beginPath(); x.arc(p.x * w + Math.sin(t / 1400 + p.a) * 14, p.y * h, p.r, 0, 7); x.fill(); } } requestAnimationFrame(go); })(0);
}

/* ---------- maç tepkileri ---------- */
let reactOpen = false, reactAt = 0;
function reactBar() {
  let b = $("#tepki"); const on = S && code && !page && me() && !store.get("notepki", false);
  document.documentElement.classList.toggle("canreact", !!on);
  if (!on || !reactOpen) { b?.remove(); reactOpen = false; return; }
  if (!b) { b = document.createElement("div"); b.id = "tepki"; document.body.append(b); }
  const mine = Object.keys(REACTIONS).filter((k) => !REACTIONS[k].p || (me().tp ?? []).includes(REACTIONS[k].p)), wait = Math.max(0, 3000 - (Date.now() - reactAt));
  const html = `<div class="tray">${mine.map((k) => `<button data-do="react" data-k="${k}" ${wait ? "disabled" : ""} aria-label="${esc(REACTIONS[k].t ?? REACTIONS[k].n)}">${reactPic(k)}</button>`).join("")}</div>`;
  if (last.get(b) !== html) { last.set(b, html); b.innerHTML = html; }
  clearTimeout(reactBar.t); if (wait) reactBar.t = setTimeout(reactBar, wait + 20);
}
document.addEventListener("pointerdown", (e) => { if (reactOpen && !e.target.closest("#tepki,.rxopen")) { reactOpen = false; reactBar(); } });
/** Tepki, gönderenin avatarının yanında kısa süre görünür; soruya dokunmaz. */
function showReact(m, test) {
  const r = REACTIONS[m.k]; if (!r || (!test && (page || store.get("notepki", false)))) return;
  const p = m.id && S ? pl(m.id) : null, el = m.el ?? (m.id && (document.querySelector(`.ord[data-pl="${m.id}"] .disc`) ?? document.querySelector(`[data-pl="${m.id}"] .disc`))), q = el?.getBoundingClientRect(), ok = q && q.width && q.bottom > 0 && q.top < innerHeight && q.right > 0 && q.left < innerWidth;
  const d = document.createElement("div"); d.className = `pop ${r.big ? "big b-" + m.k : ""} ${r.t ? "txt" : ""}`; d.setAttribute("aria-hidden", "true"); d.innerHTML = reactPic(m.k) + (!ok && p ? `<b>${esc(p.name)}</b>` : "");
  document.body.append(d); const wd = d.offsetWidth, x = ok ? q.left + q.width / 2 : innerWidth / 2, y = ok ? q.top + q.height / 2 : innerHeight - 170;
  d.style.left = Math.max(6, Math.min(innerWidth - wd - 6, x - wd / 2)) + "px"; d.style.top = y - 30 + "px"; setTimeout(() => d.remove(), r.big ? 2600 : 2000);
}

/* ---------- arkadaşlar ---------- */
let FR = null, asked = "";
async function friendsCall(b) {
  const quiet = !b.act || b.act === "gordu";
  try {
    const r = await fetch("/api/hesap/arkadas", { method: "POST", headers: { "x-arena": token, "content-type": "application/json" }, body: JSON.stringify({ name: store.get("name", ""), room: S && code && !S.settings.hidden ? code : null, ...b }) }), d = await r.json();
    if (!r.ok) throw new Error(d.error); if (d.karne) return d; const eski = FR; FR = d; friendDot(); arkYeni(eski); if (b.act) drawPage.temiz = true; if (page === "arkadas" && document.activeElement?.id !== "fc") drawPage(); else if (page === "arkadas" && b.act) { document.activeElement.blur(); drawPage(); }
    if (d.davet.length) invited(d.davet[0]); return d;
  } catch (e) { if (!quiet) toast(/fetch|JSON/i.test(e.message) ? "Bağlantı yok, yeniden dene." : e.message); return null; }
}
function friendDot() { const e = $("#fdot"); if (e) { e.hidden = !FR?.gelen.length; e.textContent = FR?.gelen.length ?? ""; } }
/** Ana sayfadaki arkadaş kartı: gelen istekler, çevrimiçi arkadaşlar ve ekleme düğmesi. */
function arkAna() {
  const f = FR, on = f?.list.filter((x) => x.on) ?? [], n = f?.list.length ?? 0;
  const yazi = !f ? "Yükleniyor…" : on.length ? `${on.slice(0, 2).map((x) => esc(x.name)).join(", ")}${on.length > 2 ? ` ve ${on.length - 2} kişi daha` : ""} çevrimiçi` : n ? `${n} arkadaşın var, şu an çevrimiçi olan yok` : "Ekle, birlikte oynayın";
  return `${(f?.gelen ?? []).slice(0, 3).map((x) => `<div class="card arki">${disc(x)}<span class="grow"><b>${nm(x)}</b><span class="mute sm">Seni arkadaş olarak ekledi</span></span><button class="btn main" data-do="fact" data-a="kabul" data-pid="${x.pid}">Kabul et</button><button class="icon" data-do="fact" data-a="sil" data-pid="${x.pid}" aria-label="${esc(x.name)} isteğini reddet">${I.x}</button></div>`).join("")}
    <div class="card arkk"><button class="grow" data-do="page" data-p="arkadas">${on.length ? `<span class="yan">${on.slice(0, 3).map((x) => disc(x)).join("")}</span>` : ""}<span><b>Arkadaşlar</b><span class="mute sm">${yazi}</span></span></button><button class="btn main" data-do="arkekle">+ Ekle</button></div>`;
}
/** Oyuncunun yanındaki arkadaşlık düğmesi. Kendin, telefonsuz oyuncu ve hesabı olmayanlar için boştur. */
function arkBtn(p) {
  if (!p.pid || p.mine || p.local || !FR) return ""; const var_ = (l) => l.some((x) => x.pid === p.pid);
  return var_(FR.list) ? '<span class="arkd go">Arkadaşın</span>' : var_(FR.giden) ? '<span class="arkd">İstek gönderildi</span>' : var_(FR.engel) ? "" : var_(FR.gelen) ? `<button class="btn main ekle" data-do="fact" data-a="kabul" data-pid="${p.pid}">Kabul et</button>` : `<button class="btn ekle" data-do="fadd" data-pid="${p.pid}" aria-label="${esc(p.name)} oyuncusunu arkadaş ekle">+ Ekle</button>`;
}
const arkIz = (f) => f && [f.list, f.giden, f.gelen, f.engel].map((l) => l.map((x) => x.pid + (x.on ? 1 : 0)).join()).join("|");
/** Arkadaşlık bilgisi değişince açık ekranı tazeler, yeni isteği haber verir. */
function arkYeni(eski) {
  if (arkIz(eski) === arkIz(FR)) return; if ($("#ark")) put("#ark", arkAna()); if (S && !page && (S.phase === "lobby" || S.phase === "final")) render();
  if (!eski) return; const y = FR.gelen.find((x) => !eski.gelen.some((g) => g.pid === x.pid)), k = FR.list.find((x) => eski.giden.some((g) => g.pid === x.pid)); if (y) toast(`${y.name} seni arkadaş olarak ekledi.`); else if (k) toast(`${k.name} isteğini kabul etti.`);
}
function arkEkle() { open(`<div class="stack center"><h3>Arkadaş ekle</h3><p class="mute sm">Linki gönder, açan kişi sana istek yollasın.</p><button class="btn main full" data-do="fshare">${I.share} Arkadaş linkini gönder</button><p class="mute sm">Yan yanaysanız kodları yazın. Senin kodun:</p><div class="ver">${FR.code}</div><form class="stack" data-form="friend"><input class="field codein" maxlength="6" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" aria-label="Arkadaş kodu" placeholder="Kodunu yaz"><button class="btn full" type="submit">İstek gönder</button></form><button class="btn ghost full" data-do="close">Kapat</button></div>`); }
/** Çevrimiçi durumu ve davetler: arkadaşı olmayan seyrek, olan 20 saniyede bir sorar. Yalnızca ekran açıkken. */
let friendTick = 0;
setInterval(() => { if (document.visibilityState !== "visible") return; friendTick++; if (FR?.list.length || FR?.giden.length || (S && S.phase !== "question" && S.players.length > 1) || friendTick % 6 === 0) friendsCall({}); }, 20_000);
function invited(d) {
  if (d.room?.[1] === ":") { const pr = d.room[0] === "P", kh = d.room[0] === "H", u = kh ? `/kahve/?o=${d.room.slice(2)}` : pr ? `/parti/?o=${d.room.slice(2)}` : `/kizma/?${d.room[0] === "T" ? "t" : "o"}=${d.room.slice(2)}`, y = d.pid + d.room; if (asked === y || (S && S.phase !== "lobby") || dlg.open) return; asked = y; chime(); return open(`<div class="stack center">${disc(d, "huge")}<h3>${esc(d.name)} seni ${kh ? "Kahvehane masasına" : pr ? "Parti Oyunları odasına" : `Kızma Birader ${d.room[0] === "T" ? "turnuvasına" : "masasına"}`} çağırıyor</h3><a class="btn main full" href="${u}">Katıl</a><button class="btn ghost full" data-do="noinv">Şimdi değil</button></div>`); }
  const key = d.pid + d.room; if (asked === key || d.room === code) return; if (S && S.phase !== "lobby") return; if (dlg.open) return; asked = key;
  chime(); open(`<div class="stack center">${disc(d, "huge")}<h3>${esc(d.name)} seni odasına çağırıyor</h3>${unvan(d.un)}<button class="btn main full" data-do="joininv" data-code="${d.room}">Katıl</button><button class="btn ghost full" data-do="noinv">Şimdi değil</button></div>`);
}
const frow = (f, act) => `<div class="prow">${disc(f)}<button class="grow nm" data-do="karne" data-pid="${f.pid}" ${FR?.list.some((x) => x.pid === f.pid) ? "" : "disabled"}><b>${nm(f)}</b>${unvan(f.un)}</button>${act}</div>`;
function inviteBox() {
  const on = FR?.list.filter((f) => f.on || f.bil) ?? [];
  open(`<div class="stack"><h3>Arkadaş çağır</h3>${on.length ? on.map((f) => frow(f, `<button class="btn" data-do="call" data-pid="${f.pid}">${f.on ? "Çağır" : "Bildirim gönder"}</button>`)).join("") : `<p class="mute">${FR?.list.length ? "Şu an çağrılabilecek bir arkadaşın yok. Linki göndererek çağırabilirsin." : "Henüz arkadaşın yok. Odadaki oyuncuların yanındaki “+ Ekle” düğmesiyle ekleyebilirsin."}</p>`}<button class="btn full" data-do="share">${I.share} Linki gönder</button><button class="btn ghost full" data-do="close">Kapat</button></div>`);
}
function enler(f) {
  const l = [["cok", "En çok oynadığın", (n) => `${n} maç`], ["zor", "En zorlu rakibin", (n) => `${n} kez önünde bitirdi`], ["yen", "En çok yendiğin", (n) => `${n} kez önünde bitirdin`]].flatMap(([k, t, d]) => { const x = f.en?.[k], p = x && f.list.find((y) => y.pid === x.pid); return p ? [`<button class="en" data-do="karne" data-pid="${p.pid}">${disc(p)}<span class="mute sm">${t}</span><b>${esc(p.name)}</b><span class="mute sm">${d(x.n)}</span></button>`] : []; });
  return l.length ? `<section class="card enler">${l.join("")}</section>` : "";
}
/** İki arkadaş arasındaki karne. Yalnızca ikisi görür. */
function karneBox(f, k) {
  const ben = { ...ME, name: store.get("name", "") || ME?.name || "Sen" }, gun = (t) => new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
  const duo = (n, a, b) => `<div class="duo"><b>${a}</b><div><span>${n}</span><i style="--a:${a + b ? (a / (a + b)) * 100 : 50}%"></i></div><b>${b}</b></div>`;
  const duel = k.duello ? `${duo("Düello", k.duello.ben, k.duello.o)}${k.duello.es ? `<p class="mute sm center">${k.duello.es} düello berabere</p>` : ""}` : "";
  open(`<div class="stack karne"><div class="kvs"><div>${disc(ben, "big")}<b>${nm(ben)}</b></div><i>–</i><div>${disc(f, "big")}<b>${nm(f)}</b></div></div>
    ${!k.n ? '<p class="mute center">Karne birlikte bitirdiğiniz ilk maçtan sonra dolmaya başlar. En az 5 soruluk oda maçları sayılır.</p>' + duel
      : `<h3 class="center">${esc(f.name)} oyuncusuna karşı ${k.ben} galibiyet, ${k.o} yenilgi</h3><p class="mute sm center">Birlikte ${k.n} maç. Galibiyet, maçı onun önünde bitirmendir.</p>
    ${duo("Önde bitirme", k.ben, k.o)}${duo("Tam isabet", k.tamBen, k.tamO)}
${duel}    <h3>Son maçlar</h3>${k.son.map((s) => `<div class="kmac"><span class="mute sm">${gun(s.t)}</span><b>${s.ben} – ${s.o}</b><span class="tag ${s.w === "ben" ? "go" : s.w === "o" ? "no" : ""}">${{ ben: "Öndeydin", o: "Gerideydin", esit: "Eşit", takim: "Aynı takım" }[s.w]}</span></div>`).join("")}`}
    <button class="btn full" data-do="close">Kapat</button></div>`);
}
function friendsHtml() {
  const f = FR; if (!f) return `${pageHead("Arkadaşlar")}<p class="mute center">Yükleniyor…</p>`;
  return `${pageHead("Arkadaşlar")}<div class="cols"><div class="stack"><section class="card stack center"><p class="mute">Arkadaş kodun</p><div class="ver">${f.code}</div><button class="btn full" data-do="fshare">${I.share} Arkadaş linkini gönder</button></section>
    <form class="card stack" data-form="friend"><h3>Arkadaş ekle</h3><input id="fc" class="field codein" maxlength="6" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" aria-label="Arkadaş kodu" placeholder="Kodunu yaz"><button class="btn main full" type="submit">İstek gönder</button></form></div>
  <div class="stack">${enler(f)}${f.gelen.length ? `<section class="card stack"><h3>Gelen istekler</h3>${f.gelen.map((x) => frow(x, `<button class="btn main" data-do="fact" data-a="kabul" data-pid="${x.pid}">Kabul et</button><button class="icon" data-do="fact" data-a="sil" data-pid="${x.pid}" aria-label="Reddet">${I.x}</button>`)).join("")}</section>` : ""}
    <section class="card stack"><h3>Arkadaşların <span class="mute sm">${f.list.length}</span></h3>${f.list.length ? f.list.map((x) => frow(x, `${x.room && x.room !== code ? `<button class="btn main" data-do="joininv" data-code="${x.room}">Odasına katıl</button>` : `<span class="tag ${x.on ? "go" : ""}">${x.on ? "Çevrimiçi" : "Çevrimdışı"}</span>`}<button class="icon" data-do="fmenu" data-pid="${x.pid}" aria-label="${esc(x.name)} seçenekleri">${I.menu}</button>`)).join("") : '<p class="mute">Kodunu ya da linkini gönder. Odada ve maç sonunda oyuncuların yanındaki “+ Ekle” düğmesiyle de ekleyebilirsin.</p>'}</section>
    ${f.giden.length ? `<section class="card stack"><h3>Gönderdiğin istekler</h3>${f.giden.map((x) => frow(x, `<button class="btn" data-do="fact" data-a="sil" data-pid="${x.pid}">Geri al</button>`)).join("")}</section>` : ""}
    ${f.engel.length ? `<section class="card stack"><h3>Engellediklerin</h3>${f.engel.map((x) => frow(x, `<button class="btn" data-do="fact" data-a="ac" data-pid="${x.pid}">Engeli kaldır</button>`)).join("")}</section>` : ""}</div></div>`;
}

/* ---------- güncelleme ---------- */
let newer = null;
async function checkUpdate(manual) {
  if (manual) { upd = { state: "wait", info: upd.info }; if (page === "guncelle") drawPage(); }
  try {
    const i = await fetch("/version.json?t=" + Date.now(), { cache: "no-store" }).then((r) => r.json());
    upd = { state: i.v === VERSION ? "ok" : "new", info: i }; newer = i.v === VERSION ? null : i.v;
  } catch { if (manual) upd = { state: "err", info: upd.info }; }
  if (page === "guncelle") drawPage();
  autoUpdate();
}
/** Maç ortasında yenilemez: ana sayfada ya da bekleme odasında kendiliğinden kurar. */
function autoUpdate() {
  if (!newer || store.get("noauto", false) || dlg.open || BOLUM.giris.yaziliyor) return;
  let tried; try { tried = sessionStorage.getItem("arena_upd"); } catch {}
  if (tried === newer || (S && S.phase !== "lobby") || document.activeElement?.matches("input")) return;
  applyUpdate();
}
async function applyUpdate() {
  try { sessionStorage.setItem("arena_upd", newer ?? "x"); sessionStorage.setItem("arena_done", "1"); } catch {}
  try { const g = await navigator.serviceWorker?.getRegistration(); await g?.update(); } catch {}
  try { for (const k of await caches.keys()) if (k.startsWith("arena-online-")) await caches.delete(k); } catch {}
  await Promise.all(["/", "/app.js", "/style.css", "/catalog.js", "/avatars.js", "/fx.js", "/ilerleme.js", "/lig.js", "/kart.js", "/paket.js", "/duello.js", "/kulup.js", "/etkinlik.js", "/ayril.js", "/ozel.js", "/dans.js", "/dans.css", "/ses.js", "/tv.html", "/tv.js", "/tv.css", "/qrcode.js"].map((u) => fetch(u, { cache: "reload" }).catch(() => {})));
  (window.arenaYenile = true, location.reload());
}
function updateHtml() {
  const i = upd.info, s = upd.state;
  return `${pageHead("Uygulama güncelleme")}<section class="card stack center"><img src="/icons/logo.svg" alt="" width="96" height="96" style="margin:auto"><p class="mute">Yüklü sürüm</p><div class="ver">${VERSION}</div>
    <p class="${s === "new" ? "x2" : ""}" role="status">${{ wait: "Güncelleme aranıyor…", ok: "Uygulaman güncel.", new: `Yeni sürüm hazır: ${esc(i?.v ?? "")}`, err: "Denetlenemedi. İnternet bağlantını kontrol et." }[s] ?? ""}</p>
    ${s === "new" ? '<button class="btn main full" data-do="update">Şimdi güncelle</button>' : `<button class="btn full" data-do="check" ${s === "wait" ? "disabled" : ""}>Güncellemeleri denetle</button>`}
    <p class="mute sm">Altınların, eşyaların ve istatistiklerin güncellemede silinmez.</p></section>
  <section class="card">${sw("noauto", "Otomatik güncelle", "Yeni sürüm çıkınca uygulama kendini yeniler", !store.get("noauto", false))}</section>
  ${i ? `<section class="card stack"><h3>${esc(i.v)} sürümündeki yenilikler</h3><p class="mute sm">${esc(i.t)}</p><ul class="news">${i.n.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${(i.old ?? []).map((o) => `<p class="mute sm"><b>${esc(o.v)}</b> ${esc(o.n)}</p>`).join("")}</section>` : ""}
  <section class="card stack"><h3>Kaynaklar</h3><p class="mute sm">Bayraklar: flag-icons (MIT). Haritalar: Natural Earth ve turkey-map-react (MIT). Üç boyutlu nesneler ve tepkiler: Microsoft Fluent Emoji (MIT). Şehir konumları: GeoNames (CC BY 4.0). Ülke bilgileri: world-countries (ODbL). İl bilgileri: turkey-neighbourhoods ve memleketim-tr-cities (MIT). Karakter ve çerçeveler bu oyun için çizildi.</p></section>`;
}

function render() {
  if (!S || page) return;
  queueMicrotask(reactBar);
  autoUpdate();
  if (S.phase === "lobby") { return !me() && !watching && !(S.host && S.paket) ? joinScreen() : lobby(); }
  if (S.phase === "question") return question();
  if (S.phase === "reveal") return reveal();
  if (S.phase === "final") return final();
}

function joinScreen() {
  mount("join", `${top()}<section class="center stack" style="margin-top:24px"><h1 class="rtitle">${esc(S.title)}</h1></section>
  <form class="card stack" data-form="name"><label class="lbl" for="name" style="margin:0">Oyundaki adın</label><input id="name" class="field" maxlength="16" autocomplete="nickname" value="${esc(store.get("name", ""))}" placeholder="Adını yaz">
  <button class="btn main full" type="submit">Oyuncu olarak gir</button></form>
  <button class="btn full" data-do="watch">${I.eye} İzleyici olarak gir</button><p class="mute sm center">İzleyici soruları ve sonuçları görür, cevap vermez. Ortaya konan bilgisayar ya da televizyon için uygun. Sonradan oyuncu olabilirsin.</p>
  <section class="card stack"><h3>Odadakiler</h3><div class="plist" id="who"></div></section>`);
  put("#who", S.players.length ? S.players.map((p) => `<div class="prow">${disc(p)}<b>${nm(p)}</b></div>`).join("") : `<p class="mute">Henüz kimse yok.</p>`);
}

const MODES = [
  ["klasik", "Klasik", "En yakın 5 puan alır, sonrakiler 4, 3, 2, 1."],
  ["risk", "Risk", "En yakın iki kat puan alır, en uzak 2 puan kaybeder."],
  ["maraton", "Maraton", "En az 50 soruluk uzun yarış. En çok puan toplayan kazanır."],
  ["zaman", "Zamana Karşı", "Süre 20 saniyeden başlar, her soruda kısalır. İlk yarıda cevaplayan en yakın +2 alır."],
  ["hayatta", "Hayatta Kalma", "Her soruda en uzak tahmin can kaybettirir. Son kalan kazanır."],
  ["eleme", "Eleme", "Her soruda en uzak tahmin elenir. En az 3 oyuncu."],
  ["takim", "Takım", "İki takımın puanları toplanır. En az 4, çift sayıda oyuncu."],
  ["kupa", "Turnuva", "4 ya da 8 oyuncu. Eşleşmeler aynı 5 soruyu birlikte cevaplar, rakibinden çok soru alan tur atlar, eşitlere ek soru gelir. Birinciye 4 kişide 100, 8 kişide 200, ikinciye 75 altın. Ödül için en az 3 ayrı telefon gerekir."],
  ["blof", "Blöf", "Herkes gizlice tahmin yazar, tahminler isimsiz açılır. En doğru bulduğuna 1, 2 ya da 3 puan koyarsın. En yakın yazan 5 puan alır; doğruya koyan koyduğunu kazanır, yanlışa koyan kaybeder. En az 3 oyuncu."],
  ["turnuva", "Mini Turnuva", "İkili eşleşmeler. 2 soru alan üst tura çıkar, kaybeden elenir. En az 3 oyuncu."],
  ["birebir", "Bire Bir", "İki oyuncu. 5 soruyu ilk alan kazanır."],
  ["final", "Final Düellosu", "Sorular bitince ilk iki sıra finale kalır. Finalde 2 soru alan şampiyon olur. En az 3 oyuncu."],
  ["ani", "Ani Ölüm", "Her sorudan sonra yalnızca yakın yarı kalır. Son kalan kazanır."],
  ["kapisma", "Kapışma", "Yalnızca en yakın tahmin puan alır."],
  ["ozel", "Özel", "Sıralama puanlarını sen belirlersin."],
];
const NOROUND = new Set(["hayatta", "eleme", "turnuva", "birebir", "ani", "kupa"]);
let CATS = [];
fetch("/api/meta").then((r) => r.json()).then((m) => { if (!CATS.length) CATS = m.cats; if (screen === "lobby") render(); }).catch(() => {});

const joinUrl = () => `${location.origin}/o/${S.code}`;
function lobby() {
  mount("lobby", `${top()}
  <div class="cols"><div class="stack">
    <section class="card stack center"><h1 class="rtitle" id="rtitle"></h1><p class="mute sm" id="rnote"></p><div class="qr" id="qr" role="img" aria-label="Odaya katılma karekodu"></div>
      <button class="btn full" data-do="share">${I.share} Linki gönder</button><button class="btn full" data-do="tv" id="tvbtn">Televizyonda aç</button><p class="mute sm">Yedek yol: karekodu okut ya da <b>${esc(S.code)}</b> kodunu yaz.</p></section>
    <section class="card stack" id="role"></section>
    <section class="card stack"><h3 id="pcount"></h3><div class="plist" id="players"></div><div id="addlocal"></div></section>
  </div><section class="card" id="settings"></section></div>
  <div class="sticky" id="foot"></div>`, matchMedia("(min-width:900px)").matches);
  if (!$("#qr").firstChild) { const q = qrcode(0, "M"); q.addData(joinUrl()); q.make(); $("#qr").innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
  const n = S.players.length, h = S.host, s = S.settings;
  const mine = me(), own = S.players.filter((p) => p.mine);
  put("#rtitle", esc(S.title)); put("#rnote", s.hidden ? "Gizli oda. Yalnızca linkle ya da kodla girilir." : "Arkadaşların uygulamayı açınca bu odayı ana sayfada görür.");
  put("#tvbtn", S.tv ? "Televizyon bağlı" : "Televizyonda aç");
  put("#role", h && S.paket && !mine ? `<h3>Bu maçın sunucusu sensin</h3><p class="mute sm">Paketi sen seçtin, cevapları biliyorsun. Soruları sen ilerletirsin, arkadaşların yarışır.</p>` : `<h3>${mine ? "Bu cihaz oynuyor" : "Bu cihaz izliyor"}</h3><div class="seg two"><button data-do="play" aria-pressed="${!!mine}">Oyuncuyum</button><button data-do="watch" aria-pressed="${!mine}">İzleyiciyim</button></div>
    ${mine ? `<button class="look" data-do="page" data-p="profil">${disc(mine)}<span class="grow"><b>Görünümünü değiştir</b><span class="mute sm">Avatar, çerçeve, efekt ve çantan</span></span></button>` : `<p class="mute sm">Sorular ve cevaplar bu ekranda da görünür. Oynamak istersen Oyuncuyum’a bas.</p>`}
    ${own.length && !S.paket && s.mode !== "kupa" ? `<div class="stack"><b>Büyük ödül bahsi</b><p class="mute sm">Birinci bahsinin 2,5 katını alır, bahissiz birinci 50 altın. İkinci bahsini geri alır.</p>${own.map((p) => { const max = Math.min(200, Math.floor(p.gold / 10) * 10); return `<div class="row between"><span class="grow bname"><b>${esc(p.name)}</b> ${coin(p.gold)}</span><div class="step2"><button data-do="bet" data-id="${p.id}" data-v="${Math.max(0, p.bet - 10)}" ${p.bet <= 0 ? "disabled" : ""} aria-label="Bahsi azalt">−</button><output>${p.bet}</output><button data-do="bet" data-id="${p.id}" data-v="${Math.min(max, p.bet + 10)}" ${p.bet >= max ? "disabled" : ""} aria-label="Bahsi artır">+</button></div></div>`; }).join("")}</div>` : ""}`);
  put("#pcount", `Oyuncular (${n})${S.watchers ? ` <span class="tag">${S.watchers} izleyici</span>` : ""}`);
  put("#players", n ? S.players.map((p, i, l, ab = arkBtn(p)) => `<div class="prow" data-pl="${p.id}">${disc(p)}<span class="grow nm"><b>${nm(p)}</b>${unvan(p.un)}${ab.startsWith("<s") ? ab : ""}</span>${ab.startsWith("<b") ? ab : ""}${p.mine && !p.local ? '<span class="tag">Sen</span>' : ""}${p.local ? '<span class="tag">Telefonsuz</span>' : ""}${p.host ? '<span class="tag">Kurucu</span>' : ""}${!p.on ? '<span class="tag">Bağlı değil</span>' : ""}${h && !(p.mine && !p.local) ? `<button class="icon" data-do="remove" data-id="${p.id}" aria-label="${esc(p.name)} oyuncusunu çıkar">${I.x}</button>` : ""}</div>`).join("") : `<p class="mute">Linki gönder, katılanlar burada görünecek.</p>`);
  put("#addlocal", `<button class="btn full" data-do="invite" style="margin-bottom:8px">Arkadaş çağır</button>` + (!h ? "" : `<button class="btn ghost full" data-do="local">Telefonu olmayan birini ekle</button>`));
  const seg = (k, list) => `<div class="seg">${list.map(([v, t]) => `<button data-do="set" data-k="${k}" data-v='${JSON.stringify(v)}' aria-pressed="${s[k] === v}" ${h ? "" : "disabled"}>${t}</button>`).join("")}</div>`;
  const mode = MODES.find((m) => m[0] === s.mode), elim = NOROUND.has(s.mode);
  put("#settings", `<h3 style="margin-bottom:14px">${h ? "Oyun ayarları" : "Oyun ayarları (kurucu seçer)"}</h3>
    <div class="set"><label class="lbl">Mod</label>${seg("mode", MODES)}<p class="mute sm" style="margin-top:9px">${mode[2]}</p></div>
    <div class="set"><label class="lbl">Cevaplama</label>${seg("order", [["sira", "Sırayla"], ["ayni", "Herkes aynı anda"]])}</div>
    ${elim ? "" : `<div class="set"><label class="lbl">Soru sayısı</label>${seg("rounds", (s.mode === "maraton" ? [50, 100] : [5, 10, 20, 30, 50, 100]).map((x) => [x, x]))}</div>`}
    ${s.mode === "zaman" ? "" : `<div class="set"><label class="lbl">${s.order === "sira" ? "Kişi başı süre" : "Soru süresi"}</label>${seg("timer", [10, 15, 20, 25, 30, 45, 60].map((x) => [x, x + " sn"]).concat([[0, "Süresiz"]]))}</div>`}
    ${s.mode === "hayatta" ? `<div class="set"><label class="lbl">Can sayısı</label>${seg("lives", [1, 2, 3, 5].map((x) => [x, x]))}</div>` : ""}
    ${s.mode === "ozel" ? `<form class="set" data-form="points"><label class="lbl">Sıralama puanları</label><div class="pgrid">${s.points.map((x, i) => `<label>${i + 1}.<input class="field" inputmode="numeric" maxlength="4" value="${x}" ${h ? "" : "disabled"}></label>`).join("")}</div>${h ? '<button class="btn full" type="submit">Puanları kaydet</button>' : ""}</form>` : ""}
    ${elim || s.mode === "final" ? "" : `<div class="set"><label class="lbl">Son soru</label>${seg("final2x", [[true, "İki kat puan"], [false, "Normal"]])}</div>`}
    ${BOLUM.paket.oda()}
    ${S.paket && !s.karisik ? "" : `<div class="set"><label class="lbl">Sesli sorular</label>${seg("sesli", [[true, "Açık"], [false, "Kapalı"]])}<p class="mute sm" style="margin-top:9px">${s.sesli ? "Kısa maçta 2, uzun maçta dört sorudan biri dinlenerek cevaplanır. Telefonun sesini aç." : "Kaç kez çaldı, kaç saniye sürdü gibi sesli sorular gelmez."}</p></div><div class="set"><label class="lbl">Resimli sorular</label>${seg("resim", [[true, "Açık"], [false, "Kapalı"]])}<p class="mute sm" style="margin-top:9px">${s.resim ? "5 soruluk maçın tamamı, daha uzunların yarısı resimli olur." : "Yalnızca yazılı sorular gelir."}</p></div>`}
    <div class="set"><label class="lbl">Oda</label>${seg("hidden", [[false, "Ana sayfada görünsün"], [true, "Gizli"]])}</div>
    <div class="set"><label class="lbl">Sesli sohbet</label>${seg("konus", [[true, "Açık"], [false, "Kapalı"]])}<p class="mute sm" style="margin-top:9px">${s.konus ? (s.hidden ? "İsteyen oyuncu “Sese katıl” düğmesiyle konuşur." : "Oda ana sayfada görünüyor, tanımadığın kişiler de girebilir. Arkadaş arasında konuşmak için odayı gizle.") : "Açarsan oyuncular oynarken birbirini duyabilir."}</p></div>
    ${S.paket && !s.karisik ? "" : `<div class="set"><label class="lbl">Kategoriler</label><div class="seg"><button data-do="cat" data-c="" aria-pressed="${!s.cats.length}" ${h ? "" : "disabled"}>Hepsi</button>${CATS.map((c) => `<button data-do="cat" data-c="${esc(c)}" aria-pressed="${s.cats.includes(c)}" ${h ? "" : "disabled"}>${esc(c)}</button>`).join("")}</div></div>`}`);
  put("#foot", foot(h ? `<button class="btn main full" data-do="start" ${n < 2 || (s.mode === "kupa" && n !== 4 && n !== 8) ? "disabled" : ""}>${n < 2 ? "En az 2 oyuncu gerekli" : s.mode === "kupa" && n !== 4 && n !== 8 ? `Turnuva için ${n < 4 ? 4 - n : 8 - n} oyuncu daha` : "Oyunu başlat"}</button>` : `<p class="center mute">Kurucunun oyunu başlatması bekleniyor.</p>`));
}
/** Kurucunun bağlantısı koptuysa odadakilerden biri devralabilir. */
const foot = (html) => (!S.host && !S.hostOnline && me() ? `<div class="stack"><p class="center mute sm">Oda kurucusu bağlı değil.</p><button class="btn full" data-do="claim">Kuruculuğu ben alayım</button></div>` : html);

const hearts = (p) => `<span class="hearts" aria-label="${p.lives} can">${"♥".repeat(Math.max(0, p.lives))}<i>${"♥".repeat(Math.max(0, (S.settings.lives ?? 3) - Math.max(0, p.lives)))}</i></span>`;
const teamName = (t) => (t ? "Turuncu takım" : "Mavi takım");
function headLine() { const g = S.game; if (g.kupa) return `${kupaTur(g.kupa, g.kupa.tur)}, ${g.kupa.ek ? "ek soru" : `soru ${g.kupa.no} / 5`}`; return g.tie ? "Eşitlik sorusu" : g.open ? `Soru ${g.round}` : `Soru ${g.round} / ${g.total}`; }
const isWide = () => matchMedia("(min-width:900px)").matches;
const vs = (d) => (d ? `<div class="vs">${d.ids.map((id) => { const p = pl(id); return p ? `<div>${disc(p)}<b>${esc(p.name)}</b><span>${d.pts[id] ?? 0}</span></div>` : ""; }).join("<i>–</i>")}</div><p class="mute sm center">${d.final || S.settings.mode === "final" ? "Final. " : ""}${d.need} soru alan kazanır.</p>` : "");
const kupaTur = (k, t) => ({ 1: "Final", 2: "Yarı final", 4: "Çeyrek final" })[k.n / 2 ** t] ?? `${t}. tur`;
/** Turnuva tablosu: bütün turlar yan yana, süren eşleşmelerde anlık puan. */
function kupaTablo(k) {
  const turlar = [...k.eski, ...(k.eski.length < Math.log2(k.n) ? [k.es] : [])], son = (id) => { const t = k.yok[id]; return t ? `<small class="kop" data-t="${t}">bekleniyor</small>` : ""; };
  const yer = (id, m) => { const p = id && pl(id); return `<div class="ky ${m?.k === id && id ? "gec" : m?.k ? "ele" : ""} ${p?.mine ? "ben" : ""}">${p ? `${disc(p)}<span>${esc(p.name)}${son(id)}</span><b>${m.pts[id]}</b>` : `<span class="mute">${id ? "Ayrıldı" : "Belli değil"}</span>`}</div>`; };
  return `<h3>Turnuva tablosu</h3><div class="kupat">${Array.from({ length: Math.log2(k.n) }, (_, t) => `<div class="kt"><p class="cat">${kupaTur(k, t + 1)}</p>${Array.from({ length: k.n / 2 ** (t + 1) }, (_, i) => { const m = turlar[t]?.[i]; return `<div class="km ${m && !m.k ? "canli" : ""}">${m ? m.ids.map((id) => yer(id, m)).join("") : yer() + yer()}</div>`; }).join("")}</div>`).join("")}</div>`;
}
function board() {
  const g = S.game, l = S.players.filter((p) => p.score !== undefined).sort((a, b) => (g.elim ? a.out - b.out || b.lives - a.lives : 0) || b.score - a.score);
  if (g.kupa) return kupaTablo(g.kupa);
  if (g.bracket) return `<h3>Turnuva, ${g.bracket.no}. tur</h3>${vs(g.duel)}<div class="plist">${l.sort((a, b) => a.out - b.out).map((p) => `<div class="prow ${p.out ? "gone" : ""}">${disc(p)}<b class="grow">${nm(p)}</b><span class="tag">${p.out ? "Elendi" : g.duel?.ids.includes(p.id) ? "Yarışıyor" : g.bracket.next.includes(p.id) ? "Üst turda" : "Bekliyor"}</span></div>`).join("")}</div>`;
  return `${g.duel ? vs(g.duel) : ""}<h3>Puan durumu</h3><div class="plist">${l.map((p) => `<div class="prow ${p.out ? "gone" : ""}">${disc(p)}<b class="grow">${nm(p)}${p.team !== undefined ? ` <span class="tag t${p.team}">${p.team ? "Turuncu" : "Mavi"}</span>` : ""}</b>${S.settings.mode === "hayatta" ? hearts(p) : p.out ? '<span class="tag">Elendi</span>' : `<span class="num">${p.score}</span>`}</div>`).join("")}</div>`;
}

function question() {
  const g = S.game, seq = S.settings.order === "sira";
  const fresh = mount("q" + g.qid, `${top(`<span class="clock" id="clock"></span>`)}
  <div class="bar" id="bar"><i></i></div>
  <div class="cols play"><div class="stack"><section class="card q"><div class="row between"><span class="cat" id="cat"></span><span class="mute sm" id="rnd"></span></div>${qimg(g)}<h2>${esc(g.q)}</h2>${BOLUM.etkinlik.qses(g)}</section>
  <div class="order" id="order"></div></div><div class="stack"><section id="act"></section><section class="card stack" id="board"></section></div></div><div class="sticky" id="foot"></div>`, isWide());
  put("#board", board());
  put("#cat", esc(g.c) + (g.yz ? `, soran: ${esc(g.yz)}` : "") + (g.final2x ? ' <span class="x2">· İki kat puan</span>' : ""));
  put("#rnd", headLine());
  put("#order", g.turn.map((id) => { const p = pl(id); return p ? `<div data-pl="${id}" class="ord ${g.now.includes(id) && seq ? "now" : ""} ${g.locked.includes(id) ? "done" : ""}">${disc(p, g.now.includes(id) && seq && p.ef !== "ef00" ? "aura" : "")}<span>${esc(p.name)}</span></div>` : ""; }).join(""));
  if (seq && (fresh || g.now[0] !== question.now)) { const n = $("#order .now"); if (n) $("#order").scrollTo({ left: n.offsetLeft - $("#order").clientWidth / 2 + 30, behavior: fresh ? "auto" : "smooth" }); }
  question.now = g.now[0];
  { const who = seq ? pl(g.now[0]) : me(), ef = who?.ef ?? "ef00"; if (ef === "ef00") { if (fxKey) stopFx(); $(".q").classList.remove("hasfx"); } else setFx($(".q"), ef, g.qid + ef); }
  const id = g.now.find((x) => pl(x)?.mine), p = id && pl(id), act = $("#act"), sec = g.blof?.sec, key = g.qid + ":" + id + (sec ? "k" : "");
  const multi = S.players.filter((x) => x.mine && g.turn.includes(x.id)).length > 1;
  if (p && multi && handed !== key) {
    act.dataset.key = "";
    put("#act", `<div class="card wait turn">${disc(p)}<h3>Sıra ${esc(p.name)} oyuncusunda</h3><p class="mute" style="margin:8px 0 18px">Cihazı ona ver. Diğerleri ekrana bakmasın.</p><button class="btn main full" data-do="hand" data-key="${key}">Hazırım</button></div>`);
  } else if (p) {
    if (sec) {
      if (act.dataset.key !== key) { act.dataset.key = key; last.delete(act); KOY = { i: -1, n: 1 }; act.innerHTML = `<form class="card stack turn" data-form="koy" data-id="${id}"><div class="row">${disc(p)}<h3>${p.local || multi ? esc(p.name) + ", hangisi doğru?" : "Hangisi doğru?"}</h3></div><p class="mute sm">En yakın bulduğun tahmine puan koy. Doğruysa kazanır, yanlışsa kaybedersin.</p><div class="secn">${sec.map((o, i) => `<button type="button" data-do="kosec" data-i="${i}" aria-pressed="false" ${o.benim.includes(id) ? "disabled" : ""}><b>${fmt(o.v, g.s)}</b>${o.benim.includes(id) ? "<small>Senin tahminin</small>" : ""}</button>`).join("")}</div><div class="seg two uc">${[1, 2, 3].map((n) => `<button type="button" data-do="kon" data-n="${n}" aria-pressed="${n === 1}">${n} puan</button>`).join("")}</div><button class="btn main full" type="submit" disabled>Bir tahmin seç</button></form>`; }
      return bitir();
    }
    if (act.dataset.key !== key) {
      act.dataset.key = key; last.delete(act);
      act.innerHTML = `<form class="card stack turn" data-form="guess" data-id="${id}"><div class="row">${disc(p)}<h3>${p.local || multi ? esc(p.name) + ", tahminin?" : seq ? "Sıra sende" : "Tahminin ne?"}</h3></div>
      <input class="field guess" id="g" inputmode="decimal" autocomplete="off" maxlength="22" aria-label="Tahminin" placeholder="Bir sayı yaz"><div class="read" id="read"></div>
      <button class="btn main full" type="submit">Cevabı kilitle</button>${UYARI}</form><div id="tools" class="stack"></div>`;
      if (matchMedia("(pointer:fine)").matches || handed === key) $("#g").focus();
    }
    const b = $("button[type=submit]", act); b.disabled = !!pending || g.paused; b.textContent = pending ? "Kilitleniyor…" : "Cevabı kilitle";
    put("#tools", tools(p, g));
  } else {
    act.dataset.key = "";
    const cur = pl(g.now[0]), mineIn = S.players.some((x) => x.mine && g.locked.includes(x.id)), out = me()?.out || (me() && !g.turn.includes(me().id));
    const left = g.now.length, kac = S.players.some((x) => x.mine && g.kacti.includes(x.id)) && !(g.blof && !sec);
    put("#act", `<div class="card wait">${seq && cur ? disc(cur) + `<h3>${esc(cur.name)} düşünüyor</h3>` : `<h3>${left} kişi daha ${sec ? "puan koyacak" : "cevaplayacak"}</h3>`}<p class="mute" style="margin-top:8px">${kac ? "Uygulamadan çıktığın için bu soruya cevap veremezsin. Sonraki soruda devam edersin." : mineIn ? sec ? "Puanını koydun. Herkes bitirince açıklanacak." : "Cevabın kilitli. Herkes bitirince açıklanacak." : g.kupa && out ? (me()?.out ? "Elendin. Turnuvayı buradan izleyebilirsin." : "Eşleşmen bitti, sıradaki turu bekliyorsun.") : g.tie && out ? "Birincilik için eşit kalanlar yarışıyor." : out ? "Elendin, izlemeye devam edebilirsin." : !me() ? "İzleyicisin. Cevaplar herkes bitirince açıklanacak." : "Sıran gelince bu ekranda cevap kutusu açılacak."}</p></div>`);
  }
  bitir();
  function bitir() {
  const others = g.now.some((x) => !pl(x)?.mine);
  $("#app").classList.toggle("ispaused", g.paused);
  put("#foot", g.paused ? foot(S.host ? '<button class="btn main full" data-do="pause">Devam et</button>' : '<p class="center mute">Oyun duraklatıldı.</p>') : foot(S.host && others ? `<button class="btn ghost full" data-do="skip">${seq ? `${esc(pl(g.now[0])?.name ?? "")} oyuncusunu geç` : g.blof && !sec ? "Beklemeden tahminleri aç" : "Beklemeden cevabı aç"}</button>` : ""));
  tick();
  }
}
let KOY = { i: -1, n: 1 };

/** Ödül ve jokerler: yalnızca sahibinin ekranında görünür. */
function tools(p, g) {
  const n = p.rewards.reduce((o, k) => ({ ...o, [k]: (o[k] ?? 0) + 1 }), {}), keys = Object.keys(n).filter((k) => k !== "ceza"), h = g.hints[p.id], spy = g.spy[p.id];
  return `${h ? `<p class="info">İpucu: cevap ${fmt(h[0], g.s)} ile ${fmt(h[1], g.s)} arasında.</p>` : ""}${spy ? `<p class="info">Casus: ${spy.map((x) => `${esc(pl(x.id)?.name ?? "")} ${fmt(x.v, g.s)}`).join(", ")}</p>` : ""}${g.x2.includes(p.id) ? '<p class="info">Bu soruda puanın iki kat.</p>' : ""}${p.debt ? `<p class="info bad">Ceza: kazanacağın ilk ${p.debt} puan silinecek.</p>` : ""}
  ${keys.length ? `<details class="card bag" ${tools.open ? "open" : ""}><summary>Çantam (${p.rewards.filter((k) => k !== "ceza").length}). Yalnızca sen görürsün.</summary><div class="seg">${keys.map((k) => `<button data-do="use" data-id="${p.id}" data-k="${k}">${REW[k][0]}${n[k] > 1 ? ` ×${n[k]}` : ""}</button>`).join("")}</div></details>` : ""}`;
}
document.addEventListener("toggle", (e) => { if (e.target.matches?.(".bag")) tools.open = e.target.open; }, true);

function tick() {
  for (const e of document.querySelectorAll(".kop")) e.textContent = `${Math.max(0, Math.ceil((Number(e.dataset.t) - Date.now() - offset) / 1000))} sn bekleniyor`;
  const g = S?.game, c = $("#clock"); if (!c || S.phase !== "question") return;
  const b = $("#bar");
  if (!g.deadline) { c.textContent = g.paused ? "Durdu" : ""; b.style.visibility = "hidden"; return; }
  const left = Math.max(0, g.deadline - Date.now() - offset), s = Math.ceil(left / 1000), hot = s <= 5;
  b.style.visibility = ""; b.firstChild.style.transform = `scaleX(${Math.min(1, left / 1000 / S.game.secs)})`;
  if (c.textContent !== String(s)) { c.textContent = s; if (hot && s > 0 && (g.now.some((x) => pl(x)?.mine) || !me()) && !store.get("nocount", false)) play("countdown"); }
  c.classList.toggle("hot", hot); b.classList.toggle("hot", hot);
}
setInterval(tick, 200);

/** Hedef çizgisi: ortası gerçek cevap; sol taraf eksik, sağ taraf fazla tahminler. Karekök ölçek uçları yaklaştırır. */
function targetLine(rows, a) {
  const g = rows.filter((x) => x.d !== null && pl(x.id)), max = Math.max(...g.map((x) => x.d)) || 1;
  const pts = g.map((x) => ({ ...x, x: 50 + Math.sign(x.g - a) * 50 * Math.sqrt(x.d / max) })).sort((m, n) => m.x - n.x);
  const lanes = [-99, -99];                                  // üst ve alt sıra; üst üste binmeyi azaltır
  return `<div class="target" aria-hidden="true"><span class="bull"></span>${pts.map((x) => { const l = lanes[0] <= lanes[1] ? 0 : 1; const at = Math.min(100, Math.max(x.x, lanes[l] + 13)); lanes[l] = at; return `<span class="pin ${l ? "low" : ""}" style="--x:${at}%;--from:${x.g < a ? -10 : 110}%;--d:${0.15 + (x.d / max) * 0.5}s">${disc(pl(x.id))}</span>`; }).join("")}</div>`;
}
const teamsBox = () => { const t = [0, 1].map((k) => S.players.filter((p) => p.team === k).reduce((n, p) => n + p.score, 0)); return `<div class="teams">${t.map((n, k) => `<div class="team ${k ? "b" : ""}">${teamName(k)}<strong>${n}</strong></div>`).join("")}</div>`; };

function reveal() {
  const g = S.game, r = g.reveal, wide = isWide();
  const isFav = store.get("fav", []).some((f) => f.q === g.q);
  mount("r" + g.qid, `${top()}
  <div class="cols"><section class="card answer"><button class="icon fav" data-do="fav" aria-pressed="${isFav}" aria-label="Favoriye ekle">${I.star}</button>${qimg(g, true)}<p class="mute">${esc(g.q)}</p><div class="n">${fmt(r.a, g.s)}</div>${targetLine(r.rows, r.a)}${BOLUM.etkinlik.qses(g, true)}${/^[0-9a-f]{8}$/.test(g.qid) || g.img || g.ses ? `<button class="link" data-do="hata" data-q="${esc(g.qid)}">Bu soru hatalı</button>` : ""}</section>
  <div class="stack"><div id="teams"></div><section class="card" id="rows"></section></div></div><div class="sticky" id="foot"></div>`, wide);
  put("#teams", S.players.some((p) => p.team !== undefined) ? teamsBox() : r.duel ? `<section class="card">${vs(r.duel)}</section>` : g.kupa ? `<section class="card stack">${kupaTablo(g.kupa)}</section>` : "");
  put("#rows", r.rows.map((x) => {
    const p = pl(x.id); if (!p) return "";
    const off = x.d === null ? (g.kacti.includes(x.id) ? "Uygulamadan çıktı, cevap veremedi" : "Cevap vermedi") : `${fmt(x.g, g.s)}${x.d === 0 ? ", tam isabet" : `, ${fmt(x.d)} ${x.g < r.a ? "eksik" : "fazla"}`}`;
    const pts = g.tie ? "" : `<div class="pts ${x.pts > 0 ? "up" : x.pts < 0 ? "dn" : ""}">${x.pts > 0 ? "+" : ""}${x.pts}<small>${r.duel ? (x.fast ? "Hızlı" : "") : g.kupa ? "" : g.elim ? (x.out ? "Elendi" : S.settings.mode === "hayatta" ? hearts(p) : p.score + " puan") : p.score + " puan"}</small></div>`;
    return `<div class="res" data-pl="${p.id}">${disc(p)}<div style="min-width:0"><b>${nm(p)}</b><span class="g">${off}</span>${x.koy ? `<span class="g ${x.koy.ok ? "dogru" : "yanlis"}">${fmt(x.koy.v, g.s)} tahminine ${x.koy.n} puan koydu, ${x.koy.ok ? "kazandı" : "kaybetti"}</span>` : ""}</div>${pts || (x.d !== null && x.d === r.rows[0].d ? '<div class="pts up">En yakın</div>' : "<div></div>")}</div>`;
  }).join(""));
  const aliveN = S.players.filter((p) => p.score !== undefined && !p.out).length, end = (r.last && S.settings.mode !== "final") || (g.elim && aliveN <= 1);
  put("#foot", foot(S.host ? `<button class="btn main full" data-do="next">${end ? "Sonucu göster" : g.tie ? "Devam et" : "Sonraki soru"}</button>` : `<p class="center mute">Kurucu sıradaki soruyu açacak.</p>`));
}

function final() {
  const g = S.game, w = g.winners.map(pl).filter(Boolean), team = g.teamScore, order = g.final.map(pl).filter(Boolean);
  const title = team ? (team[0] === team[1] ? "Berabere" : teamName(team[0] > team[1] ? 0 : 1)) : w.map((p) => esc(p.name)).join(" ve ");
  const pod = !team && order.length > 2 ? `<div class="podium">${[1, 0, 2].map((i) => `<div class="step s${i + 1}">${disc(order[i])}<b>${esc(order[i].name)}</b><div class="blk"><span>${i + 1}</span>${order[i].score} puan</div></div>`).join("")}</div>` : "";
  mount("final" + g.qid, `${top()}<div class="cols"><section class="champ ${w.length > 1 ? "many" : ""}"><div class="row wrap" style="justify-content:center">${w.map((p) => window.Dans.html(p.dn, disc(p, "full"))).join("")}</div><p>${team && team[0] === team[1] ? "Kazanan yok" : w.length > 1 && !team ? "Arenanın şampiyonları" : "Arenanın şampiyonu"}</p><h1>${title}</h1>${w.length === 1 && !team ? unvan(w[0].un) : ""}</section>
  <div class="stack"><div id="kart"></div><div id="wheel"></div>${team ? teamsBox() : pod}<section class="card" id="rows"></section></div></div><div class="sticky" id="foot"></div>`, isWide());
  put("#rows", order.map((p, i) => { const st = g.stats[p.id] ?? { exact: 0, first: 0 }; return `<div class="res" data-pl="${p.id}">${disc(p)}<div style="min-width:0"><b>${i + 1}. ${nm(p)}</b>${unvan(p.un)}<span class="g">${st.first} kez en yakın${st.exact ? `, ${st.exact} tam isabet` : ""}</span>${arkBtn(p)}</div><div class="pts">${p.score}<small>${p.mine && g.settled && g.pay[p.id] ? "+" + g.pay[p.id] + " altın" : "puan"}</small></div></div>`; }).join("") + S.players.filter((p) => p.mine).flatMap((p) => (g.got?.[p.id] ?? []).map((id) => { if (id.startsWith("sv:")) { const [, n, gold] = id.split(":"), f = ITEMS.filter((i) => i.sv <= n).at(-1), yeni = f && f.sv > n - gold / 25; return `<div class="newtitle lvup"><p>${esc(p.name)} seviye atladı</p>${lv(Number(n), "xl")}<b>Seviye ${n}</b><p>+${gold} altın</p>${yeni ? `${disc({ ...p, fr: f.id }, "big")}<p class="sm">${esc(f.name)} çerçevesi artık senin</p>` : ""}</div>`; } if (id.startsWith("lig:")) return `<p class="info">+${id.slice(4)} haftalık lig puanı</p>`; if (id.startsWith("xp:")) return `<p class="info">+${id.slice(3)} seviye puanı</p>`; if (id.startsWith("gorev:")) return `<p class="info">Görev tamam: ${TASKS.find((t) => t.id === id.slice(6))?.n ?? ""}. Ödülün ana sayfada.</p>`; if (id.startsWith("unvan:")) return `<div class="newtitle"><p>${esc(p.name)} yeni bir unvan kazandı</p>${unvan(id.slice(6))}<p class="mute sm">Profilinden değiştirebilirsin.</p></div>`; const a = ACHIEVEMENTS.find((x) => x.id === id); return a ? `<p class="info">Başarı: ${a.n}. +${a.gold} altın</p>` : ""; })).join(""));
  put("#kart", `<button class="btn full" data-do="kart">${I.share} Sonuç kartını paylaş</button>`);
  if (g.wheels.length) cark(g.wheels); else if (g.ozel) { $("#wheel").className = "card center"; put("#wheel", `<h3>${esc(S.paket?.ad ?? "Kendi soru paketiniz")}</h3><p class="mute sm">Kendi sorularınızla oynadınız. Bu maç altın, lig ve seviye puanı vermez.</p>`); }
  put("#foot", foot(S.host ? `<button class="btn main full" data-do="lobby">Aynı odayla yeniden oyna</button>` : `<p class="center mute">Kurucu yeni oyunu başlatabilir. Odada kal.</p>`));
}

/** Ödül çarkları: ilk üç kişinin ayrı çarkı vardır. Sonuç sunucudan gelir, çark o dilimde durur. */
let CK = { key: "", id: "", don: "", kop: 0 };
const carkAd = (w) => (REW[w.prize]?.[0] ?? (w.ek?.altin ? `${w.ek.altin} ALTIN` : carkOdul(w.prize)?.y ?? "")) + (w.ek?.esya ? `: ${byId(w.ek.esya)?.name}` : w.ek?.cift ? `: ${w.ek.cift.map((k) => REW[k][0]).join(", ")}` : "");
function cark(l) {
  const box = $("#wheel"), key = S.game.qid; if (!box) return;
  if (CK.key !== key) CK = { key, id: (l.find((w) => pl(w.id)?.mine && !w.prize) ?? l.find((w) => pl(w.id)?.mine) ?? l[0]).id, don: "", kop: l.filter((w) => w.kopya).length };
  if (box.dataset.key !== key) { box.dataset.key = key; box.className = "card stack center"; box.innerHTML = `<h3>Ödül çarkları</h3>${l.length > 1 ? '<div class="ckl" id="wlist"></div><div id="wkop"></div>' : ""}<div class="stack" id="wbox"></div>`; }
  { const w = l.find((w) => w.id === CK.id), b = $("#wbox"); if (w?.prize && b.dataset.id === w.id && !b.dataset.done && !matchMedia("(prefers-reduced-motion:reduce)").matches) CK.don = w.id; }
  if (l.length > 1) {
    const goster = (w) => w.prize && CK.don !== w.id, kop = l.filter((w) => w.kopya && goster(w)), bir = pl(l[0].id);
    put("#wlist", l.map((w) => { const p = pl(w.id); return p ? `<button class="ck s${w.sira}" data-do="carksec" data-id="${w.id}" aria-pressed="${CK.id === w.id}"><i>${w.sira}</i>${disc(p)}<span class="grow"><b>${esc(p.name)}</b><span class="mute sm">${CK.don === w.id ? "Çark dönüyor…" : w.prize ? esc(carkAd(w)) : p.mine ? "Çarkın hazır" : "Henüz çevirmedi"}</span></span></button>` : ""; }).join(""));
    put("#wkop", bir ? `<p class="sm ckk">${kop.length ? `<b>${esc(bir.name)}</b> birinci olduğu için bunları da aldı: <b>${kop.map((w) => esc(carkAd(w))).join(" + ")}</b>` : `Birinci, ${l.length > 2 ? "ikinci ve üçüncünün" : "ikincinin"} kazandığını da alır.`}</p>` : "");
    const n = l.filter((w) => w.kopya).length; if (n > CK.kop) { CK.kop = n; if (bir?.mine) loadMe(); }
  }
  tekCark(l.find((w) => w.id === CK.id) ?? l[0], l);
}
function tekCark(w, l) {
  const box = $("#wbox"), p = pl(w.id), D = CARKLAR[w.sira]; if (!box || !p) return;
  if (box.dataset.id !== w.id) {
    box.dataset.id = w.id; delete box.dataset.done; const seg = 360 / D.length, col = ["#4a3fc0", "#1f6fc0"];
    const pt = (a, r) => `${(150 + r * Math.sin((a * Math.PI) / 180)).toFixed(1)} ${(150 - r * Math.cos((a * Math.PI) / 180)).toFixed(1)}`;
    box.innerHTML = `<p class="mute sm">${["", "Birincinin çarkı, en büyük ödüller", "İkincinin çarkı", "Üçüncünün çarkı"][w.sira]}</p><div class="wh"><svg viewBox="0 0 300 300" role="img" aria-label="${esc(p.name)} oyuncusunun ödül çarkı"><circle cx="150" cy="150" r="148" fill="${["", "#ffca4b", "#c9d3e8", "#d98a4e"][w.sira]}"/><circle cx="150" cy="150" r="141" fill="#0c1130"/><g id="wg">${D.map((c, i) => `<path d="M150 150L${pt(i * seg, 136)}A136 136 0 0 1 ${pt((i + 1) * seg, 136)}Z" fill="${c.k === "ceza" ? "#a31f3d" : CARKR[c.t] ?? col[i % 2]}" stroke="#ffe9a8" stroke-width="1.500"/><text transform="rotate(${(i + 0.5) * seg} 150 150) translate(150 26) rotate(90)" text-anchor="start" dominant-baseline="middle">${c.y}</text>`).join("")}</g><circle cx="150" cy="150" r="24" fill="${["", "#ffca4b", "#c9d3e8", "#d98a4e"][w.sira]}"/><circle cx="150" cy="150" r="17" fill="#ff4f73"/><path d="M150 26L137 -2H163Z" fill="#fff" stroke="#0c1130" stroke-width="3"/></svg></div><div id="wres"></div>`;
    if (w.prize) return stop(false);
  }
  if (!w.prize) { put("#wres", p.mine ? `<button class="btn main full" data-do="spin" data-id="${w.id}">${l.filter((x) => pl(x.id)?.mine).length > 1 ? `${esc(p.name)} için çevir` : "Çarkı çevir"}</button>` : `<p class="mute">${esc(p.name)} çarkı çevirecek.</p>`); return; }
  if (box.dataset.done) return;
  stop(true);
  function stop(anim) {
    box.dataset.done = "1"; const i = D.findIndex((c) => c.k === w.prize); if (i < 0) return; const end = 360 * 6 - (i + 0.5) * (360 / D.length), g = $("#wg"), c = D[i], say = () => {
      if (CK.don === w.id) { CK.don = ""; if (S?.phase === "final") cark(S.game.wheels); } if (box.dataset.id !== w.id || !box.isConnected) return;
      const e = w.ek ?? {}, it = e.esya && byId(e.esya), d = REW[w.prize]?.[1] ?? "", kim = `<b>${esc(p.name)}</b> kazandı. `, sonra = p.mine && l.find((x) => x.id !== w.id && !x.prize && pl(x.id)?.mine);
      put("#wres", `<p><b class="x2">${REW[w.prize]?.[0] ?? (e.altin ? `${e.altin} ALTIN` : c.y)}</b></p>${it ? `<div class="cikan">${view1(it)}</div><p><b>${esc(it.name)}</b></p><p class="mute sm">${kim}Ürün hesabında, marketten ya da envanterden kullanabilirsin.</p>`
        : e.altin ? `<p class="mute sm">${kim}Küçük ürünlerin hepsi zaten sende, yerine altın geldi.</p>` : e.cift ? `<div class="cikan">${e.cift.map((k) => `<span class="jk">${REW[k][0]}</span>`).join("")}</div><p class="mute sm">${kim}İkisi de sonraki maçta çantada.</p>`
        : `<p class="mute sm">${kim}${c.t ? c.d : d + (w.prize === "ceza" ? "" : " Sonraki maçta çantada.")}</p>`}${sonra ? `<button class="btn full" data-do="carksec" data-id="${sonra.id}">Sıradaki çark: ${esc(pl(sonra.id).name)}</button>` : ""}`);
      paintEf(); if (p.mine && c.t && c.t !== "cift") { loadMe(); if (anim && (c.t === "altin" || e.altin)) goldFly(c.v ?? e.altin); }
    };
    if (!anim || matchMedia("(prefers-reduced-motion:reduce)").matches) { g.style.transform = `rotate(${end}deg)`; return say(); }
    CK.don = w.id; put("#wres", '<p class="mute">Çark dönüyor…</p>'); g.style.transition = "transform 5.2s cubic-bezier(.12,.7,.12,1)"; requestAnimationFrame(() => requestAnimationFrame(() => (g.style.transform = `rotate(${end}deg)`))); setTimeout(() => { play("reveal"); say(); }, 5300);
  }
}

/* ---------- pencereler ---------- */
function open(html) { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); }
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
dlg.addEventListener("close", () => { if (fxKey.startsWith("prev")) stopFx(); });
function confirmBox(title, text, yes, fn) { open(`<div class="stack"><h3>${title}</h3><p class="mute">${text}</p><button class="btn main full" id="yes">${yes}</button><button class="btn ghost full" data-do="close">Vazgeç</button></div>`); $("#yes").onclick = () => { dlg.close(); fn(); }; }
function installBox() {
  const steps = ios ? ["Bu sayfayı Safari’de aç.", "Alttaki ya da üstteki <b>Paylaş</b> düğmesine dokun.", "<b>Ana Ekrana Ekle</b>’yi seç, sonra <b>Ekle</b>’ye dokun."]
    : android ? ["Bu sayfayı Chrome’da aç.", "Sağ üstteki üç noktaya dokun.", "<b>Ana ekrana ekle</b> ya da <b>Uygulamayı yükle</b>’yi seç."]
    : ["Adres çubuğunun sağındaki yükleme simgesine tıkla.", "<b>Yükle</b>’yi seç. Telefonda ise linki telefondan aç."];
  open(`<div class="stack"><h3>Ana ekrana ekle</h3><ol>${steps.map((x) => `<li>${x}</li>`).join("")}</ol><p class="mute sm">Uygulamadan girince açık odalar ana sayfada görünür.</p><button class="btn full" data-do="close">Tamam</button></div>`);
}

/* ---------- olaylar ---------- */
const DO = {
  kosec(b) { KOY.i = Number(b.dataset.i); document.querySelectorAll(".secn button").forEach((x) => x.setAttribute("aria-pressed", x === b)); const s = $("form[data-form=koy] [type=submit]"); s.disabled = false; s.textContent = `${KOY.n} puan koy`; },
  kon(b) { KOY.n = Number(b.dataset.n); document.querySelectorAll(".uc button").forEach((x) => x.setAttribute("aria-pressed", x === b)); const s = $("form[data-form=koy] [type=submit]"); if (!s.disabled) s.textContent = `${KOY.n} puan koy`; },
  async create(b) {
    b.disabled = true;
    try {
      const r = await fetch("/api/rooms", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) }), d = await r.json();
      if (!r.ok) throw new Error(d.error);
      enter(d.code);
    } catch (e) { b.disabled = false; toast(navigator.onLine === false ? "İnternet bağlantısı yok." : e.message && !/fetch|JSON/i.test(e.message) ? e.message : "Oda açılamadı. Biraz sonra yeniden dene."); }
  },
  room: (b) => enter(b.dataset.code),
  bycode() { open(`<form class="stack" data-form="code"><h3>Oda kodunu yaz</h3><input id="code" class="field codein" maxlength="4" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="ABCD" aria-label="Oda kodu"><button class="btn main full" type="submit">Katıl</button><button class="btn ghost full" type="button" data-do="close">Vazgeç</button></form>`); $("#code").focus(); },
  rejoin: (b) => enter(b.dataset.code),
  watch() {
    const m = me(); if (S.phase !== "lobby") return;
    watching = true; store.set("watch", code);
    { const f = $("#name")?.value.trim(); if (f) store.set("name", f); if (S.host) send({ t: "hostname", name: f || store.get("name", "") }); }
    if (m) send({ t: "remove", id: m.id }); else render();
  },
  play() {
    if (me()) return; const n = store.get("name", "");
    open(`<form class="stack" data-form="play"><h3>Oyuna katıl</h3><input class="field" id="pname" maxlength="16" autocomplete="nickname" aria-label="Adın" placeholder="Adını yaz" value="${esc(n)}"><button class="btn main full" type="submit">Oyuncu ol</button><button class="btn ghost full" type="button" data-do="close">Vazgeç</button></form>`); $("#pname").focus();
  },
page(b) { if (dlg.open) dlg.close(); openPage(b.dataset.p); },
  back: closePage,
  tab(b) { tab = b.dataset.t; rare = 0; drawPage(); },
  rare(b) { rare = Number(b.dataset.r); drawPage(); },
  item: (b) => { if (ME) byId(b.dataset.id).kind === "dn" ? BOLUM.kulup.dansBox(b.dataset.id) : itemBox(b.dataset.id); },
  async buy(b) { b.disabled = true; b.textContent = "Alınıyor…"; const i = b.dataset.id, d = await act("/al", { item: i }); if (page) drawPage(); if (d) { chime(); itemBox(i, { got: d.got }); } else itemBox(i); },
  try(b) { if (ME) byId(b.dataset.id).kind === "dn" ? BOLUM.kulup.dansBox(b.dataset.id) : tryBox([b.dataset.id]); },
  tryset(b) { if (ME) tryBox(b.dataset.ids.split(" ")); },
  step(b) { const { k, d } = b.dataset, l = ITEMS.filter((i) => i.kind === k && (onSale(i) || has(i.id))), n = l.findIndex((i) => i.id === TRY[k]); TRY[k] = l[(n + Number(d) + l.length) % l.length].id; tryBox(); $(`[data-do=step][data-k=${k}][data-d="${d}"]`)?.focus(); },
  async wear(b) { b.disabled = true; for (const [k, x] of Object.entries(TRY)) if (ME[k] !== x && !(await act("/kusan", { item: x }))) break; dlg.close(); drawPage(); toast("Yeni görünümün hazır."); },
  async equip(b) { const d = await act("/kusan", { item: b.dataset.id }); if (d) { if (dlg.open) dlg.close(); drawPage(); } },
  who(b) { local = b.dataset.n; ME = null; drawPage(); loadMe(); },
  photo: () => $("#pfile").click(),
  async nophoto() { if (await act("/foto", { data: null })) drawPage(); },
  async movecode() { const d = await act("/tasi", {}); if (d) open(`<div class="stack center"><h3>Taşıma kodun</h3><div class="ver">${d.code}</div><p class="mute sm">Bilgisayar oyununda Hesabım, Telefondaki hesabı bağla düğmesine bas. Kod 15 dakika geçerlidir ve bir kez kullanılır. Kimseyle paylaşma.</p><button class="btn full" data-do="close">Tamam</button></div>`); },
  moveget() { open(`<form class="stack" data-form="move"><h3>Taşıma kodunu gir</h3><p class="mute sm">Bu cihaz kodun hesabına bağlanır. Buradaki altın ve eşyaların da o hesaba eklenir.</p><input class="field codein" id="mv" maxlength="8" autocomplete="off" autocapitalize="characters" aria-label="Kod"><button class="btn main full" type="submit">Hesabı getir</button><button class="btn ghost full" type="button" data-do="close">Vazgeç</button></form>`); $("#mv").focus(); },
  toggle(b) { const k = b.dataset.k; if (k === "muted") { muted = !muted; store.set("muted", muted); } else store.set(k, !store.get(k, false)); drawPage(); },
  theme(b) { setTheme(b.dataset.v); drawPage(); },
  clearseen: () => confirmBox("Soru geçmişini sıfırla", "Daha önce çıkan sorular yeniden sorulabilir.", "Sıfırla", () => { store.set("seen", []); drawPage(); }),
  unfav(b) { const f = store.get("fav", []); f.splice(b.dataset.i, 1); store.set("fav", f); drawPage(); },
  unown(b) { const f = store.get("own", []); f.splice(b.dataset.i, 1); store.set("own", f); sentCustom = false; drawPage(); },
  fav(b) { const g = S.game, f = store.get("fav", []), i = f.findIndex((x) => x.q === g.q); if (i < 0) f.push({ q: g.q + (g.ad ? ` (${g.ad})` : ""), a: g.reveal.a, s: g.s }); else f.splice(i, 1); store.set("fav", f.slice(-200)); b.setAttribute("aria-pressed", i < 0); toast(i < 0 ? "Favorilere eklendi." : "Favorilerden çıkarıldı."); },
  check: () => checkUpdate(true),
  update(b) { b.disabled = true; b.textContent = "Güncelleniyor…"; applyUpdate(); },
  bet: (b) => send({ t: "bet", id: b.dataset.id, v: Number(b.dataset.v) }),
  pause() { if (dlg.open) dlg.close(); send({ t: "pause" }); },
  spin(b) { if (send({ t: "spin", id: b.dataset.id })) b.disabled = true; },
  carksec(b) { if (CK.don) return toast("Çark dönüyor, bitmesini bekle."); CK.id = b.dataset.id; cark(S.game.wheels); },
  use(b) {
    const { id, k } = b.dataset, need = ["r2", "r3", "al"].includes(k), rivals = S.players.filter((p) => p.id !== id && p.score !== undefined && !p.out);
    open(`<div class="stack"><h3>${REW[k][0]}</h3><p class="mute">${REW[k][1]} Bir kez kullanılır.</p>${need ? rivals.map((p) => `<button class="btn full" data-do="use2" data-id="${id}" data-k="${k}" data-t="${p.id}">${esc(p.name)} (${p.score} puan)</button>`).join("") : `<button class="btn main full" data-do="use2" data-id="${id}" data-k="${k}">Kullan</button>`}<button class="btn ghost full" data-do="close">Vazgeç</button></div>`);
  },
  use2(b) { dlg.close(); send({ t: "use", id: b.dataset.id, k: b.dataset.k, target: b.dataset.t }); },
  async install() { if (installEvt) { const e = installEvt; installEvt = null; e.prompt(); return; } installBox(); },
  mute(b) { muted = !muted; store.set("muted", muted); if (page) return; b.innerHTML = muted ? I.off : I.on; b.setAttribute("aria-label", muted ? "Sesi aç" : "Sesi kapat"); },
  menu() {
    open(`<div class="stack"><h3>${esc(S?.title ?? "Oda")}</h3><button class="btn full" data-do="share">${I.share} Linki gönder</button>
    ${S?.host && (S.phase === "question" || S.phase === "reveal") ? '<button class="btn full" data-do="end">Oyunu şimdi bitir</button>' : ""}
    ${S?.host && S.phase === "question" ? `<button class="btn full" data-do="pause">${S.game.paused ? "Devam et" : "Duraklat"}</button>` : ""}
    ${S?.phase === "lobby" ? `<nav class="tiles">${[["market", "Market"], ["arkadas", "Arkadaşlar"], ["liderlik", "Liderlik"], ["profil", "Profil"], ["ayarlar", "Ayarlar"], ["guncelle", "Güncelleme"]].map(([k, n]) => `<button data-do="page" data-p="${k}">${n}</button>`).join("")}</nav>` : ""}
    ${S ? `<button class="btn full" data-do="tv">Televizyonda aç</button>${window.SunucuSesi?.durum() === "var" ? `<button class="btn full" data-do="sessec">${S.ses === "ben" ? "Sunucu sesini kapat" : S.ses ? "Sunucu sesini bu cihaza al" : "Sunucu sesini aç"}</button>` : ""}` : ""}
    <button class="btn full" data-do="leave">Odadan çık</button><button class="btn ghost full" data-do="close">Kapat</button></div>`);
  },
  close: () => dlg.close(),
  react(b) { if (send({ t: "tepki", k: b.dataset.k })) { reactAt = Date.now(); reactOpen = false; reactBar(); } },
  reacts() { reactOpen = !reactOpen; reactBar(); },
  tryreact(b) { showReact({ k: b.dataset.k, el: b }, true); },
  buypack(b) { const i = byId(b.dataset.id); confirmBox(i.name, `Fiyatı ${coin(i.price)}. Alınca ${coin(ME.gold - i.price)} kalır.`, "Satın al", async () => { const d = await act("/al", { item: i.id }); if (d) { chime(); toast(`${i.name} artık senin. Maçta üstteki gülen yüzden kullan.`); drawPage(); } }); },
  async title(b) { if (await act("/unvan", { item: b.dataset.t })) drawPage(); },
  async fadd(b) { b.disabled = true; const d = await friendsCall({ act: "ekle", pid: b.dataset.pid }); if (d?.msg) { toast(d.msg); b.textContent = "Gönderildi"; }  else b.disabled = false; },
  async fact(b) { const { a, pid } = b.dataset, go = async () => { const d = await friendsCall({ act: a, pid }); if (d && a === "kabul") toast("Artık arkadaşsınız."); }; if (a === "sil") return confirmBox("Arkadaşlıktan çıkar", "Listenizden karşılıklı silinirsiniz.", "Çıkar", go); if (a === "engelle") return confirmBox("Engelle", "Bu oyuncu sana istek ve davet gönderemez.", "Engelle", go); go(); },
  fmenu(b) { const f = FR.list.find((x) => x.pid === b.dataset.pid); if (f) open(`<div class="stack center">${disc(f, "huge")}<h3>${nm(f)}</h3>${unvan(f.un)}<button class="btn main full" data-do="karne" data-pid="${f.pid}">Karnemiz</button><button class="btn full" data-do="dmeydan" data-pid="${f.pid}">Düelloya çağır</button><button class="btn full" data-do="hneler" data-pid="${f.pid}">Hediye gönder</button><button class="btn full" data-do="fact" data-a="sil" data-pid="${f.pid}">Arkadaşlıktan çıkar</button><button class="btn full" data-do="fact" data-a="engelle" data-pid="${f.pid}">Engelle</button><button class="btn ghost full" data-do="close">Kapat</button></div>`); },
  async karne(b) { const f = FR.list.find((x) => x.pid === b.dataset.pid); if (!f) return; const d = await friendsCall({ act: "karne", pid: f.pid }); if (d?.karne) karneBox(f, d.karne); },
  async claim2(b) { b.disabled = true; b.textContent = "Alınıyor…"; const d = await act("/odul", { ne: b.dataset.k }); if (d?.odul) { chime(); goldFly(d.odul); } if (d?.hediye) { const i = byId(d.hediye.esya); open(`<div class="stack center won"><h3>7 gün üst üste geldin</h3>${i ? `<div class="pic">${view1(i)}</div><p>Hediyen: <b>${esc(i.name)}</b></p>` : `<p>Marketteki uygun ürünlerin hepsi sende. Yerine ${coin(d.hediye.altin)}</p>`}<button class="btn main full" data-do="close">Harika</button></div>`); } if (screen === "home") { last.delete($("#gun")); put("#gun", dailyHtml()); const g = $("#mygold"); if (g && ME) g.innerHTML = coin(ME.gold); } if (!d) loadMe(); },
  async pushon(b) {
    b.disabled = true;
    try { if ((await Notification.requestPermission()) !== "granted") { drawPage(); return toast("İzin verilmedi. Oyun bildirimsiz de aynen çalışır."); } await pushJoin(); toast("Bildirimler açıldı."); }
    catch { toast("Bildirimler açılamadı. Bağlantını kontrol edip yeniden dene."); }
    drawPage();
  },
  async pushoff() { store.set("push", false); drawPage(); try { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (s) { await api("/abone", { sil: s.endpoint }); await s.unsubscribe(); } } catch {} toast("Bu cihazda bildirimler kapandı."); },
  async bild(b) { try { BILD = await api("/bildirim", { [b.dataset.k]: !BILD?.[b.dataset.k] }); drawPage(); } catch { toast("Bağlantı yok, yeniden dene."); } },
  async arkekle() { if (!FR) await friendsCall({}); if (FR) arkEkle(); else toast("Bağlantı yok, yeniden dene."); },
  async fshare() { const url = `${location.origin}/ekle/${FR.code}`; if (navigator.share && (ios || android)) { try { return await navigator.share({ title: "Tahmin Arenası", text: "Tahmin Arenası’nda arkadaş olalım", url }); } catch (e) { if (e.name === "AbortError") return; } } try { await navigator.clipboard.writeText(url); toast("Arkadaş linkin kopyalandı."); } catch { toast(url); } },
  async invite() { open('<p class="mute center">Arkadaşların yükleniyor…</p>'); await friendsCall({}); inviteBox(); },
  async call(b) { b.disabled = true; const d = await friendsCall({ act: "davet", pid: b.dataset.pid, room: code }); b.textContent = d ? "Çağrıldı" : "Olmadı"; if (d?.bildirim === "bekle") toast("Bu arkadaşına az önce bildirim gitti. 10 dakikada bir gönderilir."); },
  joininv(b) { dlg.close(); friendsCall({ act: "gordu" }); if (code) { ws?.close(); } enter(b.dataset.code); },
  noinv() { dlg.close(); friendsCall({ act: "gordu" }); },
  async share() {
    if (dlg.open) dlg.close();
    const url = `${location.origin}/o/${code}`;
    if (navigator.share && (ios || android)) { try { await navigator.share({ title: "Tahmin Arenası", text: `Tahmin Arenası, ${S?.title ?? "odamıza gel"}`, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(url); toast("Link kopyalandı. Gruba yapıştırabilirsin."); } catch { open(`<div class="stack"><h3>Oda linki</h3><input class="field sm" readonly value="${esc(url)}"><button class="btn full" data-do="close">Tamam</button></div>`); }
  },
  leave() {
    const m = me();
    confirmBox("Odadan çık", S && S.phase !== "lobby" && m ? "Puanların ve bahsin gider, bu oyuna geri dönemezsin." : "İstersen kodla yeniden girebilirsin.", "Çık", () => { if (m) send({ t: "remove", id: m.id }); store.set("last", null); setTimeout(leaveLocal, 150); });
  },
  end() { confirmBox("Oyunu bitir", "Şu anki puanlarla sonuç ekranına geçilir. Bahisler geri verilir, altın kazanılmaz.", "Bitir", () => send({ t: "end" })); },
  set: (b) => send({ t: "settings", s: { [b.dataset.k]: JSON.parse(b.dataset.v) } }),
  cat(b) { const c = b.dataset.c, cur = S.settings.cats; send({ t: "settings", s: { cats: !c ? [] : cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c] } }); },
  local() { open(`<form class="stack" data-form="local"><h3>Telefonsuz oyuncu</h3><p class="mute">Sırası gelince cevabını bu cihazdan yazar.</p><input class="field" id="lname" maxlength="16" autocomplete="off" aria-label="Oyuncu adı" placeholder="Adı"><button class="btn main full" type="submit">Ekle</button><button class="btn ghost full" type="button" data-do="close">Vazgeç</button></form>`); $("#lname").focus(); },
  remove(b) { const p = pl(b.dataset.id); if (p) confirmBox("Oyuncuyu çıkar", `${esc(p.name)} odadan çıkarılacak.`, "Çıkar", () => send({ t: "remove", id: p.id })); },
  start: () => send({ t: "start", seen: store.get("seen", []) }),
  kart(b) {
    const g = S.game, w = g.winners.map(pl).filter(Boolean), team = g.teamScore, order = g.final.map(pl).filter(Boolean), ber = team && team[0] === team[1];
    kartPaylas(X, b, { ust: ber ? "BERABERE" : w.length > 1 && !team ? "ARENANIN ŞAMPİYONLARI" : "ARENANIN ŞAMPİYONU", buyuk: team ? (ber ? `${team[0]} – ${team[1]}` : teamName(team[0] > team[1] ? 0 : 1)) : w.map((p) => p.name).join(" ve "), alt: `${S.title}, ${new Date().toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}`, kisiler: w.length ? w : order.slice(0, 1), liste: order.map((p, i) => ({ ...p, s: i + 1, puan: p.score })), metin: "Tahmin Arenası’nda maçı bitirdik. Sıra sende!", url: location.origin });
  },
  hand(b) { handed = b.dataset.key; render(); },
  skip: () => send({ t: "skip", qid: S.game.qid, pos: S.game.now[0] }),
  next: () => send({ t: "next", qid: S.game.qid }),
  lobby() { const l = S.phase === "final" ? S.game.wheels.filter((w) => !w.prize).map((w) => pl(w.id)).filter(Boolean) : []; if (!l.length) return send({ t: "lobby" }); confirmBox("Çevrilmemiş çark var", `${l.map((p) => esc(p.name)).join(", ")} çarkını henüz çevirmedi. Şimdi geçersen ödülü kendiliğinden verilir.`, "Yeniden oyna", () => send({ t: "lobby" })); },
  claim: () => send({ t: "claim" }),
};
/* ---------- ayrı dosyalardaki bölümler ---------- */
const X = {
  $, app, esc, store, disc, lv, nm, unvan, coin, I, toast, open, put, play, chime, goldFly, fmt, parseNum, pageHead, goldBtn, drawPage, yeniSayfa() { drawPage.temiz = true; drawPage(); }, openPage, closePage, confirmBox, api, act, qimg, loadMe, send, enter, friendsCall, ITEMS, grid, runFx, setFx, stopFx, paintEf, efNote,
  sahipCall: (b) => BOLUM.lig.sahipCall(b), sahipHesap: (l) => BOLUM.giris.sahipHtml(l.hesap) + BOLUM.gece.sahipHtml(l.gece) + BOLUM.sezon.sahipHtml(l.oneri), get meAt() { return meAt; }, pushOn, sessiz,
  close: () => dlg.open && dlg.close(), render: () => S && render(), get dlgOpen() { return dlg.open; }, get me() { return ME; }, set me(v) { ME = v; }, get S() { return S; }, get page() { return page; }, get screen() { return screen; }, get code() { return code; }, get FR() { return FR; }, get token() { return token; }, get muted() { return muted; },
};
for (const [k, f] of Object.entries({ lig: ligBolum, paket: paketBolum, duello: duelloBolum, kulup: kulupBolum, etkinlik: etkinlikBolum, giris: girisBolum, gece: geceBolum, sezon: sezonBolum, konus: konusBolum })) { const b = f(X); BOLUM[k] = b; Object.assign(PAGES, b.pages); Object.assign(DO, b.do); Object.assign(FORMS, b.forms); HUB.push(...(b.hub ?? [])); }
const AYRIL = ayrilBolum({ store, toast, sessiz, lig: BOLUM.lig, duello: BOLUM.duello, get S() { return S; }, get code() { return code; }, get token() { return token; }, get geldi() { return geldi; } });
PAGES.etkinlik = { ust: true, html: () => `${pageHead("Etkinlikler", goldBtn())}${KIZMA}<div class="hub">${HUB.map((h) => `<button class="kart2 ${h.renk}" data-do="${h.d ?? "page"}" data-p="${h.p ?? ""}"><img class="ikon" src="/kozmetik/ikon/${h.ikon}.webp" alt=""><span><b>${h.ad}</b><small>${h.ne(ME)}</small></span></button>`).join("")}</div>`, open: loadMe };
document.addEventListener("click", (e) => { const b = e.target.closest("[data-do]"); if (b && !b.disabled) DO[b.dataset.do]?.(b); });
document.addEventListener("submit", (e) => {
  e.preventDefault(); const f = e.target; FORMS[f.dataset.form]?.(f);
  if (f.dataset.form === "friend") { const c = f.querySelector("input").value.trim(); if (c.length !== 6) return toast("Arkadaş kodu 6 karakterdir."); friendsCall({ act: "ekle", code: c }).then((d) => { if (d?.msg) { if (dlg.open) dlg.close(); toast(d.msg); } }); }
  if (f.dataset.form === "code") { const c = $("#code").value.trim().toLocaleUpperCase("tr-TR").replace("İ", "I"); if (!/^[A-Z]{4}$/.test(c)) return toast("Kod 4 harften oluşur."); dlg.close(); enter(c); }
  if (f.dataset.form === "name") { const n = $("#name").value.trim(); if (!n) return toast("Bir isim yaz."); store.set("name", n); store.set("watch", null); $("#name").blur(); send({ t: "join", name: n }); }
  if (f.dataset.form === "play") { const n = $("#pname").value.trim(); if (!n) return toast("Bir isim yaz."); store.set("name", n); store.set("watch", null); if (send({ t: "join", name: n })) dlg.close(); }
  if (f.dataset.form === "local") { const n = $("#lname").value.trim(); if (!n) return toast("Bir isim yaz."); if (send({ t: "local", name: n })) { const up = n.toLocaleUpperCase("tr-TR"); store.set("locals", [...new Set([up, ...store.get("locals", [])])].slice(0, 12)); dlg.close(); } }
  if (f.dataset.form === "own") { const q = $("#oq").value.trim(), a = parseNum($("#oa").value), own = store.get("own", []); if (q.length < 6) return toast("Soruyu biraz daha açık yaz."); if (a === null) return toast("Cevap bir sayı olmalı."); if (own.some((x) => x.q.toLocaleLowerCase("tr-TR") === q.toLocaleLowerCase("tr-TR"))) return toast("Bu soru zaten ekli."); if (own.length >= 200) return toast("En fazla 200 soru ekleyebilirsin."); own.unshift({ q, a }); store.set("own", own); sentCustom = false; drawPage.temiz = true; drawPage(); toast("Soru eklendi."); }
  if (f.dataset.form === "points") { const v = [...f.querySelectorAll("input")].map((x) => Number(x.value)); if (v.some((x) => !Number.isInteger(x) || x < 0 || x > 1000)) return toast("Puanlar 0 ile 1000 arasında tam sayı olmalı."); if (send({ t: "settings", s: { points: v } })) toast("Puanlar kaydedildi."); }
  if (f.dataset.form === "move") { act("/getir", { code: $("#mv").value.trim() }).then((d) => { if (!d) return; token = d.token; store.set("token", token); dlg.close(); if (code) connect(); loadMe(); if (pushOn()) pushJoin().catch(() => {}); toast("Hesabın bu cihaza geldi."); }); }
  if (f.dataset.form === "koy" && KOY.i >= 0) { const b = $("[type=submit]", f); b.disabled = true; if (!send({ t: "koy", id: f.dataset.id, i: KOY.i, n: KOY.n })) b.disabled = false; else play("lock"); }
  if (f.dataset.form === "guess" && !pending) {
    const v = parseNum($("#g").value); if (v === null) return toast("Sadece sayı yaz. Örnek: 1453 ya da 8,3");
    if (send({ t: "guess", id: f.dataset.id, v })) { pending = { id: f.dataset.id, qid: S.game.qid }; $("#g").blur(); render(); }
  }
});
document.addEventListener("input", (e) => {
  for (const b of Object.values(BOLUM)) b.input?.(e);
  if (e.target.id === "fc") e.target.value = e.target.value.toLocaleUpperCase("tr-TR").replace(/İ/g, "I").replace(/[^A-Z0-9]/g, "");
  if (e.target.id === "code") e.target.value = e.target.value.toLocaleUpperCase("tr-TR").replace(/İ/g, "I").replace(/[^A-Z]/g, "");
  if (e.target.id === "g") { const v = parseNum(e.target.value); $("#read").innerHTML = v === null ? (e.target.value.trim() ? "Sadece sayı yaz" : "") : `Tahminin: <b>${esc(fmt(v, S.game.s))}</b>`; }
});

document.addEventListener("change", async (e) => {
  if (e.target.id !== "pfile" || !e.target.files[0]) return;
  try {
    const im = await createImageBitmap(e.target.files[0]), n = 192, c = document.createElement("canvas"), k = Math.min(im.width, im.height); c.width = c.height = n;
    c.getContext("2d").drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, 0, 0, n, n);
    if (await act("/foto", { data: c.toDataURL("image/jpeg", 0.8) })) { drawPage(); toast("Fotoğrafın kaydedildi."); }
  } catch { toast("Bu dosya fotoğraf olarak açılamadı."); }
});
let theme = store.get("theme", "dark");
function setTheme(v) { theme = v; store.set("theme", v); document.documentElement.dataset.theme = v; $("meta[name=theme-color]").content = v === "light" ? "#dfe4ff" : "#0c1130"; }
setTheme(theme);

/* ---------- açılış ---------- */
const m = location.pathname.match(/^\/o\/([a-z]{4})\/?$/i), ekle = location.pathname.match(/^\/ekle\/([a-z0-9]{6})\/?$/i);
const pkt = location.pathname.match(/^\/p\/([a-z0-9]{8})\/?$/i);
const kapali = BOLUM.giris.acik;                              // giriş yapılmadan oyun açılmaz; girişten sonra aynı adres yeniden yüklenir
if (kapali) BOLUM.giris.kapi(); else if (m) enter(m[1].toUpperCase()); else if (pkt) { home(); BOLUM.paket.al(pkt[1]); } else if (ekle) { home(); friendsCall({ act: "ekle", code: ekle[1] }).then((d) => { openPage("arkadas"); if (d?.msg) toast(d.msg); }); } else if (/^\/guncelle\/?$/.test(location.pathname)) openPage("guncelle"); else if (PAGES[location.pathname.match(/^\/s\/([a-z]+)\/?$/)?.[1]]) openPage(location.pathname.split("/")[2]); else if (/^\/arkadas\/?$/.test(location.pathname)) { home(); openPage("arkadas"); } else { if (location.pathname !== "/") history.replaceState(null, "", "/"); home(); }
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
  // Bildirime dokununca açık olan uygulama doğru yere gider; uygulama önündeyken gelen davet pencereyle gösterilir.
  navigator.serviceWorker.addEventListener("message", (e) => {
    const u = e.data?.git; if (kapali) return; if (/^\/(kizma|parti|kahve)\//.test(u ?? "") && !(S && S.phase !== "lobby")) return void (location.href = u); if (e.data?.push) return void friendsCall({});
    const o = String(u ?? "").match(/^\/o\/([A-Z]{4})$/); if (!u) return;
    const go = () => { if (dlg.open) dlg.close(); friendsCall({ act: "gordu" }); if (code) ws?.close(); enter(o[1]); };
    if (o && o[1] !== code) return S && S.phase !== "lobby" && me() ? confirmBox("Davete git", "Süren maçından ayrılıp arkadaşının odasına geçersin.", "Odaya geç", go) : go();
    if (/^\/s\/[a-z]+$/.test(u) && PAGES[u.slice(3)] && !(S && S.phase !== "lobby")) { if (dlg.open) dlg.close(); return openPage(u.slice(3)); }
    if (u === "/arkadas" && !(S && S.phase !== "lobby")) openPage("arkadas");
  });
  if (!kapali && pushOn() && Date.now() - store.get("pushAt", 0) > 864e5) pushJoin().catch(() => {});
}

try { if (sessionStorage.getItem("arena_done")) { sessionStorage.removeItem("arena_done"); toast(`Uygulama güncel: ${VERSION}`); } const ms = sessionStorage.getItem("arena_mesaj"); if (ms) { sessionStorage.removeItem("arena_mesaj"); toast(ms); } } catch {}
if (!kapali) { try { const d = sessionStorage.getItem("kizma_don"); if (d) { sessionStorage.removeItem("kizma_don"); if (/^\/(kizma|parti|kahve)\//.test(d)) location.replace(d); } } catch {} loadMe(); friendsCall({}); } checkUpdate(false);
setInterval(() => checkUpdate(false), 5 * 60_000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkUpdate(false); });
