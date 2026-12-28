// Televizyon ekranı: odayı yalnızca gösterir, oyuncu sayılmaz. Eski televizyon tarayıcıları için sade söz dizimi.
(function () {
  var kutu = document.getElementById("tv"), net = document.getElementById("net"), ws = null, S = null, kod = "", fark = 0, son = "", dene = 0, saatT = 0, ses = window.SunucuSesi, sesIste = false;
  var token = "tv"; for (var i = 0; i < 26; i++) token += "abcdefghijklmnopqrstuvwxyz0123456789".charAt(Math.floor(Math.random() * 36));
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function sayi(n, s) { if (/yil$/.test(s) || /^(telefon|plaka|alankodu|ilharita)$/.test(s)) return String(n).replace(".", ","); var p = String(Math.round(Math.abs(n) * 1000) / 1000).split("."); return (n < 0 ? "-" : "") + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (p[1] ? "," + p[1] : ""); }
  function kisi(id) { for (var i = 0; i < S.players.length; i++) if (S.players[i].id === id) return S.players[i]; return null; }
  function yuz(p, c) { return '<span class="yuz ' + (c || "") + '"><img class="av" alt="" src="' + esc(p.photo || "/kozmetik/avatar/" + p.av + ".webp") + '">' + (p.fr && p.fr !== "fr00" ? '<img class="fr" alt="" src="/kozmetik/cerceve/' + esc(p.fr) + '.webp">' : "") + "</span>"; }
  function koy(h) { if (h !== son) { son = h; kutu.innerHTML = h; bagla(); } }
  function ust() {
    var d = ses.durum(), t = S.ses === "ben" ? "Sesi kapat" : S.ses === "baska" ? "Sesi buradan ver" : "Sesli oku";
    return '<div class="ust"><div class="ad"><img src="/icons/logo.svg" alt="">' + esc(S.title) + '</div><div class="sag">' + location.host + '/o/<span class="kod">' + esc(S.code) + "</span>" + (d === "yok" ? "" : '<button data-is="ses">' + t + "</button>") + '<button data-is="tam">Tam ekran</button></div></div>';
  }
  function bagla() { var b = kutu.querySelectorAll("[data-is]"); for (var i = 0; i < b.length; i++) b[i].onclick = function () { ISLER[this.getAttribute("data-is")](); }; }
  function yolla(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }
  // Sesli soru: televizyonda kendiliğinden çalmayı dener; tarayıcı izin vermezse düğmeyle çalınır.
  var cal = { id: "", n: 0, on: false, a: new Audio(), t: 0 };
  cal.a.onended = cal.a.onerror = function () { cal.on = false; if (S) ciz(); };
  function cal_(oto) { var g = S && S.game, a = S && S.phase === "reveal"; if (!g || !g.ses || cal.on || (cal.id === g.qid && cal.n > 1 && !a)) return; if (cal.id !== g.qid) { cal.id = g.qid; cal.n = 0; } cal.a.src = g.ses; cal.on = true; cal.n++; ses.sus(); var p = cal.a.play(); if (p && p["catch"]) p["catch"](function () { cal.on = false; cal.n--; if (S) ciz(); }); ciz(); }
  function calBak() { var g = S.game, q = S.phase === "question" && g && g.ses ? g.qid : ""; if (cal.son === q + S.phase) return; cal.son = q + S.phase; clearTimeout(cal.t); if (cal.on) { cal.a.pause(); cal.on = false; } if (q) { cal.id = q; cal.n = 0; cal.t = setTimeout(function () { if (cal.id === q && !cal.n) cal_(true); }, S.ses === "ben" ? 1500 + g.q.length * 80 : 900); } }
  var ISLER = {
    dinle: function () { cal_(); },
    ses: function () { sesIste = S.ses !== "ben"; yolla({ t: "ses", on: sesIste, zorla: true }); if (!sesIste) ses.sus(); },
    tam: function () { var e = document.documentElement, f = e.requestFullscreen || e.webkitRequestFullscreen; if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else if (f) f.call(e); },
    gir: function () { var v = document.getElementById("k").value.toLocaleUpperCase("tr-TR").replace(/İ/g, "I").replace(/[^A-Z]/g, ""); if (v.length === 4) ac(v); else giris("Kod 4 harftir."); }
  };
  function giris(h) {
    koy('<div class="orta giris"><img src="/icons/logo.svg" alt="" style="height:12rem"><h1>Oda kodunu yaz</h1><p>Kod, telefondaki oda ekranında yazar.</p><input id="k" maxlength="4" autocomplete="off" aria-label="Oda kodu"><button data-is="gir">Televizyonda göster</button><p class="hata">' + esc(h || "") + "</p></div>");
    var k = document.getElementById("k"); k.focus(); k.onkeydown = function (e) { if (e.keyCode === 13) ISLER.gir(); };
  }
  function kupaAd(k, t) { var x = k.n / Math.pow(2, t); return x === 1 ? "Final" : x === 2 ? "Yarı final" : "Çeyrek final"; }
  function kupa(k) {
    var T = k.eski.slice(), h = '<div class="yan kupa"><div class="saat bos" id="saat"></div>'; if (T.length < Math.round(Math.log(k.n) / Math.LN2)) T.push(k.es); var es = T[T.length - 1];
    h += '<p class="kat" style="text-align:center">' + kupaAd(k, T.length) + "</p>"; for (var i = 0; i < es.length; i++) { h += '<div class="es">'; for (var j = 0; j < 2; j++) { var id = es[i].ids[j], p = kisi(id); h += '<div class="satir ' + (es[i].k ? (es[i].k === id ? "sira" : "cikti") : "") + '">' + (p ? yuz(p, "kucuk") : "") + "<span>" + esc(p ? p.name : "Ayrıldı") + (k.yok[id] ? " <small>bekleniyor</small>" : "") + '</span><b class="puan">' + es[i].pts[id] + "</b></div>"; } h += "</div>"; } return h + "</div>";
  }
  function yan() {
    if (S.game.kupa) return kupa(S.game.kupa); var g = S.game, l = S.players.filter(function (p) { return p.score !== undefined; }).sort(function (a, b) { return (a.out ? 1 : 0) - (b.out ? 1 : 0) || (g.elim ? b.lives - a.lives : 0) || b.score - a.score; }), h = '<div class="yan"><div class="saat bos" id="saat"></div>', q = S.phase === "question";
    for (var i = 0; i < l.length && i < 8; i++) { var p = l[i], b = q && g.locked.indexOf(p.id) > -1, r = q && S.settings.order === "sira" && g.now.indexOf(p.id) > -1; h += '<div class="satir ' + (b ? "bitti " : "") + (r ? "sira " : "") + (p.out ? "cikti" : "") + '">' + yuz(p, "kucuk") + "<span>" + esc(p.name) + (b ? " <small>hazır</small>" : p.out ? " <small>elendi</small>" : S.settings.mode === "hayatta" ? " <small>" + p.lives + " can</small>" : "") + '</span><b class="puan">' + (g.duel && g.duel.pts[p.id] !== undefined && S.settings.mode !== "final" ? g.duel.pts[p.id] : p.score) + "</b></div>"; }
    if (l.length > 8) h += '<div class="satir"><span style="padding-left:1rem"><small>ve ' + (l.length - 8) + " kişi daha</small></span></div>"; return h + "</div>";
  }
  function ciz() {
    var g = S.game, h = ust(), i, p;
    if (S.phase === "lobby" || !g) {
      var q = qrcode(0, "M"); q.addData(location.origin + "/o/" + S.code); q.make();
      h += '<div class="orta lobi"><div class="sol"><div class="qr">' + q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }) + "</div><p>Karekodu okut ya da<br>uygulamada <b>" + esc(S.code) + '</b> yaz</p></div><div class="sag"><h1>' + esc(S.title) + "</h1><p>" + (S.paket ? "Soru paketi: " + esc(S.paket.ad) : S.players.length ? S.players.length + " oyuncu hazır" : "Oyuncular bekleniyor") + '</p><div class="kisiler">';
      for (i = 0; i < S.players.length; i++) { p = S.players[i]; h += '<div class="kisi">' + yuz(p) + "<b>" + esc(p.name) + "</b></div>"; } h += '</div></div></div><div class="alt">Oyunu odanın kurucusu başlatır</div>';
    } else if (S.phase === "final") {
      var w = g.winners.map(kisi).filter(Boolean), t = g.teamScore, ad = t ? (t[0] === t[1] ? "Berabere" : t[0] > t[1] ? "Mavi takım" : "Turuncu takım") : w.map(function (x) { return x.name; }).join(" ve ");
      h += '<div class="orta son"><div class="pat">'; for (i = 0; i < w.length && i < 4 && !(t && t[0] === t[1]); i++) h += Dans.html(w[i].dn, yuz(w[i], w.length > 1 ? "" : "dev")); h += '</div><p class="kim">' + (t && t[0] === t[1] ? "Kazanan yok" : "Arenanın şampiyonu") + "</p><h1" + (ad.length > 18 ? ' style="font-size:5rem"' : "") + ">" + esc(ad) + '</h1><div class="liste">';
      for (i = 0; i < g.final.length && i < 5; i++) { p = kisi(g.final[i]); if (p) h += "<div>" + (i + 1) + ". " + esc(p.name) + "<i>" + p.score + "</i></div>"; } h += "</div></div>";
    } else {
      var a = S.phase === "reveal" && g.reveal, bas = g.kupa ? kupaAd(g.kupa, g.kupa.tur) + (g.kupa.ek ? ", ek soru" : ", soru " + g.kupa.no + " / 5") : g.tie ? "Eşitlik sorusu" : g.open ? "Soru " + g.round : "Soru " + g.round + " / " + g.total;
      h += '<div class="orta"><div class="soru kart"><p class="kat">' + esc(g.c) + (g.yz ? ", soran: " + esc(g.yz) : "") + ", " + bas + (g.final2x ? ", iki kat puan" : "") + (a && g.ad ? ", " + esc(g.ad) : "") + "</p>" + (g.img ? '<img class="resim" alt="" src="' + esc(g.img) + '"' + (a || g.blof && g.blof.sec ? ' style="height:9rem"' : "") + ">" : "") + '<h2 class="' + (g.img && (a || g.blof && g.blof.sec) ? "kisa" : g.img || a ? "resimli" : g.q.length > 85 ? "uzun" : "") + '">' + esc(g.q) + "</h2>" + (g.ses ? '<button class="dinle" data-is="dinle">' + (cal.id === g.qid && cal.on ? "Çalıyor…" : cal.id === g.qid && cal.n && !a ? (cal.n > 1 ? "Dinleme bitti" : "Bir daha dinle") : "Sesi dinle") + "</button>" : "");
      if (!a && g.blof && g.blof.sec) { h += '<div class="secn">'; for (i = 0; i < g.blof.sec.length; i++) h += "<b>" + sayi(g.blof.sec[i].v, g.s) + "</b>"; h += "</div>"; }
      if (a) { var c = sayi(a.a, g.s), e = []; h += '<div class="cevap pat ' + (c.length > 11 || g.img ? "uzun" : "") + '">' + c + "</div>"; for (i = 0; i < a.rows.length && i < 3; i++) { p = kisi(a.rows[i].id); if (p && a.rows[i].d !== null) e.push(esc(p.name) + " " + sayi(a.rows[i].g, g.s)); } h += '<p style="font-size:2.5rem">' + (e.length ? "En yakınlar: " + e.join(", ") : "Kimse cevap vermedi") + "</p>"; }
      h += "</div>" + yan() + '</div><div class="alt">' + (g.paused ? "Oyun duraklatıldı" : a ? "Kurucu sıradaki soruyu açacak" : S.settings.order === "sira" && g.now[0] && kisi(g.now[0]) ? "Sıra: " + esc(kisi(g.now[0]).name) : g.now.length + (g.blof && g.blof.sec ? " kişi daha puan koyacak" : " kişi daha cevaplayacak")) + "</div>";
    }
    koy(h); saat(); if (S.ses === "ben") ses.oda(S);
  }
  function saat() { var e = document.getElementById("saat"), g = S && S.game; if (!e || !g) return; if (S.phase !== "question" || !g.deadline) { e.className = "saat bos"; return; } var n = Math.max(0, Math.ceil((g.deadline - Date.now() - fark) / 1000)); e.className = "saat" + (n <= 5 ? " az" : ""); if (e.textContent !== String(n)) e.textContent = n; }
  function ac(k) {
    kod = k; try { history.replaceState(null, "", "/tv#" + k); } catch (e) {} clearTimeout(saatT); var s = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/api/rooms/" + k + "/ws"); ws = s;
    s.onopen = function () { s.send(JSON.stringify({ t: "hello", token: token, tv: true })); if (sesIste) s.send(JSON.stringify({ t: "ses", on: true })); };
    s.onmessage = function (e) { if (s !== ws || e.data === "pong") return; var m = JSON.parse(e.data); if (m.t !== "state") return; dene = 0; net.hidden = true; S = m.s; fark = S.now - Date.now(); if (sesIste && S.ses === "baska") { sesIste = false; ses.sus(); } calBak(); ciz(); };
    s.onclose = function (e) { if (s !== ws) return; ws = null; if (e.code === 4004) { S = null; return giris("Bu oda kapanmış ya da kod yanlış."); } net.hidden = false; saatT = setTimeout(function () { ac(kod); }, Math.min(8000, 600 * Math.pow(2, dene++))); };
  }
  setInterval(saat, 200); setInterval(function () { if (ws && ws.readyState === 1) ws.send("ping"); }, 15000); ses.degisince(function () { if (S) ciz(); });
  if (navigator.wakeLock) { var uyan = function () { navigator.wakeLock.request("screen").catch(function () {}); }; uyan(); document.addEventListener("visibilitychange", function () { if (!document.hidden) uyan(); }); }
  var ilk = location.hash.slice(1).toUpperCase(); if (/^[A-Z]{4}$/.test(ilk)) { kutu.innerHTML = '<div class="orta giris"><h1>Odaya bağlanıyor…</h1></div>'; ac(ilk); } else giris();
})();
