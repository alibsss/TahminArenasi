// Odada sesli sohbet. Ses telefonlar arasında doğrudan gider; sunucu yalnızca tanıştırma mesajlarını taşır, sesi duymaz ve saklamaz.
const ICE = [{ urls: "stun:stun.cloudflare.com:3478" }, { urls: "stun:stun.l.google.com:19302" }];
const MIK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4"/></svg>', KAP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4M4 4l16 16"/></svg>';
export function konusBolum(X) {
  const { esc, toast, open, sessiz } = X;
  let ses = null, ben = null, kapali = false, susta = false, liste = [], ac = null, saat = 0, bagli = false; const E = new Map();      // E: karşıdaki kişinin bağlantısı
  const var_ = () => !!(navigator.mediaDevices?.getUserMedia && window.RTCPeerConnection), acik = () => !!X.S?.settings.konus;
  function olcer(akis) { try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); const a = ac.createAnalyser(); a.fftSize = 256; ac.createMediaStreamSource(akis).connect(a); return { a, d: new Uint8Array(a.frequencyBinCount) }; } catch { return null; } }
  const duzey = (o) => { if (!o) return 0; o.a.getByteFrequencyData(o.d); let n = 0; for (const x of o.d) n += x; return n / o.d.length; };
  let benO = null;
  const ayarla = () => ses?.getAudioTracks().forEach((t) => (t.enabled = !kapali && !susta));
  function kes(id) { const e = E.get(id); if (!e) return; clearTimeout(e.saat); e.pc.onconnectionstatechange = e.pc.onicecandidate = e.pc.ontrack = null; e.pc.close(); e.el.srcObject = null; e.el.remove(); E.delete(id); }
  function esle(id) {
    const pc = new RTCPeerConnection({ iceServers: ICE }), el = document.createElement("audio"); el.autoplay = true; el.setAttribute("playsinline", ""); el.hidden = true; document.body.append(el);
    const e = { pc, el, bekleyen: [], o: null, dur: "bekle", saat: 0 }; E.set(id, e); for (const t of ses.getTracks()) pc.addTrack(t, ses);
    pc.ontrack = (v) => { el.srcObject = v.streams[0]; el.play().catch(() => {}); e.o = olcer(v.streams[0]); };
    pc.onicecandidate = (v) => v.candidate && sessiz({ t: "rtc", to: id, d: { c: v.candidate.toJSON() } });
    pc.onconnectionstatechange = () => { if (pc.connectionState === "connected") { e.dur = "var"; clearTimeout(e.saat); } else if (pc.connectionState === "failed") { e.dur = "yok"; toast("Bir oyuncuyla ses bağlantısı kurulamadı. İkiniz de aynı Wi-Fi’deyseniz genelde düzelir."); } ciz(); };
    e.saat = setTimeout(() => { if (e.dur === "bekle") { e.dur = "yok"; ciz(); } }, 20_000); return e;
  }
  /** Kimliği büyük olan arar; iki taraf aynı anda aramasın. */
  async function ara(id) { const e = esle(id); await e.pc.setLocalDescription(await e.pc.createOffer()); sessiz({ t: "rtc", to: id, d: { s: e.pc.localDescription.toJSON() } }); }
  async function gelen(m) {
    if (!ses || !ben || !m.from) return; let e = E.get(m.from);
    try {
      if (m.d.s) {
        if (m.d.s.type === "offer") { if (e) kes(m.from); e = esle(m.from); } if (!e) return; await e.pc.setRemoteDescription(m.d.s); for (const c of e.bekleyen.splice(0)) await e.pc.addIceCandidate(c).catch(() => {});
        if (m.d.s.type === "offer") { await e.pc.setLocalDescription(await e.pc.createAnswer()); sessiz({ t: "rtc", to: m.from, d: { s: e.pc.localDescription.toJSON() } }); }
      } else if (m.d.c && e) { if (e.pc.remoteDescription) await e.pc.addIceCandidate(m.d.c).catch(() => {}); else e.bekleyen.push(m.d.c); }
    } catch (x) { console.warn("ses", x); }
  }
  /** Sunucudan gelen konuşanlar listesi: { ben, l: [{ s: bağlantı, id: oyuncu, k: kapalı }] } */
  function durum(m) {
    liste = m.l; ben = m.ben ?? null; if (!ses) return ciz();
    if (!ben) return bagli ? void (bagli = false, birak(false)) : ciz(); bagli = true;
    const s = new Set(liste.map((x) => x.s)); for (const id of [...E.keys()]) if (!s.has(id)) kes(id);
    for (const x of liste) if (x.s !== ben && !E.has(x.s) && ben > x.s) ara(x.s).catch((h) => console.warn("ses", h)); ciz();
  }
  async function katil() {
    if (!var_()) return toast("Bu tarayıcıda sesli sohbet çalışmıyor.");
    try { ses = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); }
    catch (e) { ses = null; return toast(e.name === "NotAllowedError" ? "Mikrofon izni verilmedi. Tarayıcının ayarlarından izin verip yeniden dene." : "Mikrofon açılamadı."); }
    if (!X.code || !acik()) return birak(false); benO = olcer(ses); kapali = false; ayarla(); bagli = false; sessiz({ t: "konus", on: true }); clearInterval(saat); saat = setInterval(isik, 200); ciz();
  }
  function birak(haber = true) { if (haber && ses) sessiz({ t: "konus", on: false }); for (const id of [...E.keys()]) kes(id); ses?.getTracks().forEach((t) => t.stop()); ses = null; ben = null; benO = null; bagli = false; clearInterval(saat); ciz(); }
  function isik() { if (X.isik) return X.isik(liste.map((x) => [x.id, (x.s === ben ? (kapali ? 0 : duzey(benO)) : duzey(E.get(x.s)?.o)) > 14]));
    for (const x of liste) { const d = x.s === ben ? (kapali ? 0 : duzey(benO)) : duzey(E.get(x.s)?.o), i = document.querySelector(`#konus [data-s="${x.s}"]`); i?.classList.toggle("konusuyor", d > 14); } }
  function ciz() {
    if (X.konusCiz) return X.konusCiz({ ses: !!ses, kapali, liste: liste.map((x) => ({ id: x.id, k: !!x.k, ben: x.s === ben, dur: x.s === ben ? "var" : E.get(x.s)?.dur ?? "bekle" })) });
    let b = document.getElementById("konus"); const S = X.S; if (!S || !X.code || !acik() || X.page) return void b?.remove();
    if (!b) { b = document.createElement("div"); b.id = "konus"; } const h = document.querySelector("#app > header"); if (h && b.previousElementSibling !== h) h.after(b);
    const kisi = liste.map((x) => { const p = S.players.find((p) => p.id === x.id), e = E.get(x.s); return `<span class="kon" data-s="${esc(x.s)}">${p ? X.disc(p) : ""}<b>${esc(x.s === ben ? "Sen" : p?.name ?? "İzleyici")}</b>${x.k ? KAP : ""}${ses && x.s !== ben && e?.dur !== "var" ? `<small>${e?.dur === "yok" ? "duyulmuyor" : "bağlanıyor"}</small>` : ""}</span>`; }).join("");
    const html = `<div class="konl">${kisi || '<span class="mute sm">Sesli sohbette kimse yok.</span>'}</div>${ses ? `<button class="icon ${kapali ? "off" : "on"}" data-do="konsus" aria-pressed="${kapali}" aria-label="${kapali ? "Mikrofonu aç" : "Mikrofonu kapat"}">${kapali ? KAP : MIK}</button><button class="btn" data-do="konbirak">Ayrıl</button>` : `<button class="btn" data-do="konkat">Sese katıl</button>`}`;
    if (b.dataset.h !== html) { b.innerHTML = html; b.dataset.h = html; }
  }
  addEventListener("pagehide", () => ses && birak());
  return {
    /** Oyun kuralı gereği susması gerekenin mikrofonu, kendi ayarına dokunmadan kapanır. */
    sustur(v) { if (susta === !!v) return; susta = !!v; ayarla(); }, ciz, durum, gelen, yeniden() { for (const id of [...E.keys()]) kes(id); bagli = false; if (ses) sessiz({ t: "konus", on: true, k: kapali }); }, oda() { if (ses && !acik()) { birak(false); toast("Oda kurucusu sesli sohbeti kapattı."); } ciz(); }, cik() { if (ses) birak(false); liste = []; document.getElementById("konus")?.remove(); },
    pages: {}, do: {
      konkat: () => open(`<div class="stack"><h3>Sesli sohbete katıl</h3><p>Odada sese katılan herkes seni duyar. Mikrofonunu istediğin an kapatabilirsin.</p><p class="mute sm">Ses telefonlar arasında doğrudan gider, kaydedilmez. Bu yüzden bağlantı adresin odadaki diğer konuşanlara görünür. Tanımadığın kişilerin olduğu odada katılma.</p><button class="btn main full" data-do="konkat2">Mikrofonu aç ve katıl</button><button class="btn ghost full" data-do="close">Vazgeç</button></div>`),
      konkat2(b) { b.disabled = true; X.close(); katil(); }, konbirak: () => birak(),
      konsus() { kapali = !kapali; ayarla(); sessiz({ t: "konus", on: true, k: kapali }); ciz(); },
    }, forms: {},
  };
}
