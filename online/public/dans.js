// Kazanma dansları. Uygulama ve televizyon ekranı aynı dosyayı kullanır; eski tarayıcılar için sade söz dizimi.
(function () {
  var I = "/kozmetik/ikon/", T = "/kozmetik/tepki/";
  // [resim listesi, kaç tane, hareket]: sac dört yana, yuk yukarı, yag yukarıdan aşağı, don avatarın çevresinde
  var SUS = { dn00: [[I + "yildiz"], 6, "sac"], dn01: [[I + "nota"], 6, "yuk"], dn02: [[I + "konfeti", I + "yildiz"], 10, "sac"], dn03: [[I + "robot", I + "simsek"], 6, "don"], dn04: [[I + "ay", I + "yildiz"], 8, "don"], dn05: [[T + "gokkusagi", I + "yildiz"], 10, "don"], dn06: [[I + "disko", I + "nota"], 10, "yag"], dn07: [[I + "alev", I + "yildiz"], 12, "sac"], dn08: [[I + "simsek"], 9, "yag"], dn09: [[I + "tac", I + "elmas", I + "yildiz"], 14, "yag"] };
  window.Dans = {
    html: function (id, ic) {
      var s = SUS[id] || SUS.dn00, h = "", n = s[1], i, a, u;
      for (i = 0; i < n; i++) { a = (i / n) * 6.283 + 0.4; u = 78 + (i % 3) * 16; h += '<img alt="" class="sus ' + s[2] + '" src="' + s[0][i % s[0].length] + '.webp" style="--x:' + (Math.cos(a) * u).toFixed(0) + "%;--y:" + (Math.sin(a) * u).toFixed(0) + "%;--l:" + (((i * 37) % 100) + 2) + "%;--a:" + ((360 / n) * i).toFixed(0) + "deg;--g:" + ((i * 0.13) % 0.9).toFixed(2) + 's">'; }
      return '<div class="dans ' + (SUS[id] ? id : "dn00") + '"><div class="oyna">' + ic + '</div><div class="susler" aria-hidden="true">' + h + "</div></div>";
    }
  };
})();
