// Soru açıkken uygulamadan çıkan, o soruya cevap veremez. Odada, günün sorusunda ve düelloda aynı kural.
export function ayrilBolum(X) {
  const { store, toast, lig, duello } = X, PC = matchMedia("(pointer:fine)").matches, HOS = 5000;
  let bas = 0, son = null, saat = 0;                                   // arka plana geçilen an ve son arka plan aralığı
  /* ---------- oda ---------- */
  const uygun = (S) => { const g = S?.game; return g && S.phase === "question" && !g.paused && S.players.some((p) => p.mine && g.turn.includes(p.id) && !g.kacti.includes(p.id) && (g.blof || !g.locked.includes(p.id))); };
  function gonder() {
    const k = store.get("kacti"), S = X.S; if (!k || !S || k.code !== X.code) return;
    if (S.game?.qid !== k.qid || !uygun(S)) return store.set("kacti", null);
    X.sessiz({ t: "ayril", qid: k.qid });
  }
  function yaz() { const S = X.S; if (!uygun(S)) return; store.set("kacti", { code: X.code, qid: S.game.qid }); gonder(); }
  /** Her oda durumunda: soru, uygulama arka plandayken açıldıysa kısa bir hoşgörüden sonra aynı kural işler. */
  function durum() {
    gonder(); clearTimeout(saat); const S = X.S; if (!uygun(S) || (!bas && !son)) return;
    const ac = X.geldi - S.game.gecen, b = bas || son.b, s = bas ? Date.now() : son.s;
    if (s - Math.max(b, ac) > HOS) yaz(); else if (bas) saat = setTimeout(durum, HOS + 200 - (s - Math.max(b, ac)));
  }
  /* ---------- günün sorusu ve düello ---------- */
  const yanan = new Set(); let gidiyor = false;
  async function yolla() {
    const l = store.get("ayrik", []); if (!l.length || gidiyor) return; gidiyor = true;
    try { for (const x of l) { const r = await fetch("/api/hesap" + x.yol, { method: "POST", keepalive: true, headers: { "x-arena": X.token, "content-type": "application/json" }, body: JSON.stringify(x.b) }); if (r.status < 500) store.set("ayrik", store.get("ayrik", []).filter((y) => y.a !== x.a)); } } catch {} finally { gidiyor = false; }
  }
  function tekli() { for (const x of [lig.acik(), duello.acik()]) if (x && !yanan.has(x.a)) { yanan.add(x.a); store.set("ayrik", [...store.get("ayrik", []), x].slice(-10)); } yolla(); }
  /* ---------- olaylar ---------- */
  function cikti() { if (window.arenaYenile) return; yaz(); tekli(); }      // uygulamanın kendi güncellemesi çıkmak sayılmaz
  async function dondu() {
    if (bas) { son = { b: bas, s: Date.now() }; bas = 0; } durum();
    if (!yanan.size) return; while (gidiyor) await new Promise((r) => setTimeout(r, 60)); await yolla(); if (store.get("ayrik", []).length) return;
    yanan.clear(); toast("Uygulamadan çıktığın için o soru 0 sayıldı."); lig.tazele(); duello.tazele();
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") { bas ||= Date.now(); cikti(); durum(); } else dondu(); });
  // Bilgisayarda başka pencereye geçmek de çıkmaktır.
  if (PC) { addEventListener("blur", () => setTimeout(() => { if (!document.hasFocus()) cikti(); }, 300)); addEventListener("focus", () => { if (!bas) dondu(); }); }
  if (document.visibilityState === "hidden") bas = Date.now(); yolla();
  return { durum };
}
export const UYARI = '<p class="mute sm center">Uygulamadan çıkarsan bu soruya cevap veremezsin.</p>';
