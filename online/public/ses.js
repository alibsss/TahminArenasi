// Sunucu sesi: soruyu ve kazananı cihazın kendi Türkçe sesiyle okur. Televizyon tarayıcıları için eski söz dizimiyle yazıldı.
(function () {
  var s = window.speechSynthesis, sesler = [], dinle = [], bitti = false;
  function yukle() { try { sesler = s ? s.getVoices() : []; } catch (e) { sesler = []; } for (var i = 0; i < dinle.length; i++) dinle[i](); }
  function turkce() { for (var i = 0; i < sesler.length; i++) if (/^tr/i.test(sesler[i].lang)) return sesler[i]; return null; }
  if (s) { yukle(); if ("onvoiceschanged" in s) s.onvoiceschanged = yukle; }
  setTimeout(function () { bitti = true; yukle(); }, 3000);
  function sayi(n) { return String(Math.round(n * 1000) / 1000).replace(".", ","); }
  function ad(t) { t = String(t || "").toLocaleLowerCase("tr-TR"); return t.charAt(0).toLocaleUpperCase("tr-TR") + t.slice(1); }
  var tek = "";
  window.SunucuSesi = {
    /** "var", "yok" ya da henüz bilinmiyorsa "bekle" */
    durum: function () { return !s ? "yok" : turkce() ? "var" : sesler.length || bitti ? "yok" : "bekle"; },
    degisince: function (f) { dinle.push(f); },
    sus: function () { tek = ""; if (s) s.cancel(); },
    /** Aynı anahtar iki kez okunmaz. */
    oku: function (key, metin) {
      if (!s || !turkce() || key === tek) return; tek = key; s.cancel();
      var u = new SpeechSynthesisUtterance(metin), v = turkce(); u.voice = v; u.lang = v.lang; u.rate = 0.97; s.speak(u);
    },
    /** Odanın durumuna göre okunacak cümle. Cevap yalnızca açıklandıktan sonra gelir. */
    oda: function (S) {
      var g = S.game, p = {}, i; if (!g || g.paused) return; for (i = 0; i < S.players.length; i++) p[S.players[i].id] = S.players[i].name;
      if (S.phase === "question") return this.oku("q" + g.qid, (g.ad && !g.img ? ad(g.ad) + ". " : "") + g.q);
      if (S.phase === "reveal" && g.reveal) {
        var l = [], r = g.reveal.rows, best = null; for (i = 0; i < r.length; i++) if (r[i].d !== null && (best === null || r[i].d === best) && p[r[i].id]) { best = r[i].d; l.push(ad(p[r[i].id])); }
        return this.oku("r" + g.qid, "Doğru cevap " + sayi(g.reveal.a) + ". " + (l.length ? (best === 0 ? "Tam isabet: " : "En yakın tahmin: ") + l.join(" ve ") + "." : "Kimse cevap vermedi."));
      }
      if (S.phase === "final" && g.winners) {
        var w = []; for (i = 0; i < g.winners.length; i++) if (p[g.winners[i]]) w.push(ad(p[g.winners[i]]));
        var t = g.teamScore; this.oku("f" + g.qid, t ? (t[0] === t[1] ? "Maç berabere bitti." : "Kazanan " + (t[0] > t[1] ? "mavi takım." : "turuncu takım.")) : w.length ? (w.length > 1 ? "Kazananlar " : "Arenanın şampiyonu ") + w.join(" ve ") + ". Tebrikler!" : "Maç bitti.");
      }
    }
  };
})();
