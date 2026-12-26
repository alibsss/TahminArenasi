// Paylaşılabilir sonuç kartı. Resim cihazda çizilir, sunucuya gitmez.
const W = 1080, H = 1350, F = (n, w) => (w ? `${w} ${n}px Rubik, sans-serif` : `${n}px Paytone, Rubik, sans-serif`);
const img = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = u; });
/** Yazıyı sığana kadar küçültür. */
function yaz(x, t, cx, y, max, n, w, renk = "#fff") { let s = n; do { x.font = F(s, w); s -= 2; } while (x.measureText(t).width > max && s > 18); x.fillStyle = renk; x.fillText(t, cx, y); }
async function yuz(x, p, cx, cy, r) {
  const a = (p.photo && (await img(p.photo))) || (await img(`/kozmetik/avatar/${p.av ?? "av07"}.webp`)), f = p.fr && p.fr !== "fr00" ? await img(`/kozmetik/cerceve/${p.fr}.webp`) : null;
  x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = "#2a2f6e"; x.fill(); x.clip(); if (a) { const k = Math.min(a.width, a.height); x.drawImage(a, (a.width - k) / 2, (a.height - k) / 2, k, k, cx - r, cy - r, 2 * r, 2 * r); } x.restore();
  if (f) { const s = r * 3.15; x.drawImage(f, cx - s / 2, cy - s / 2, s, s); } else { x.lineWidth = r * 0.07; x.strokeStyle = "#8b6cff"; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); }
}
const SV = [["#6f7bff", "#3b3bb8"], ["#e08a4c", "#8a3f16"], ["#6fc3ff", "#2c5f9e"], ["#ffe08a", "#c27a0c"], ["#7ff0ff", "#6a3fe0"], ["#ffd34d", "#ff3d7a"]];
function rozet(x, n, cx, cy, h) { const w = h * 0.95, g = x.createLinearGradient(0, cy - h / 2, 0, cy + h / 2), c = SV[Math.min(5, Math.floor(n / 10))]; g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); x.fillStyle = g; x.beginPath(); x.roundRect(cx - w / 2, cy - h / 2, w, h, [h * 0.26, h * 0.26, h * 0.46, h * 0.46]); x.fill(); x.textAlign = "center"; yaz(x, String(n), cx, cy + h * 0.2, w * 0.8, h * 0.54, 800, Math.floor(n / 10) === 3 ? "#3a1f00" : "#fff"); }

/** o: { ust, buyuk, alt, kisi, kisiler, kare: [puan], liste: [{name, puan, av, fr, photo, sv, s}] } */
export async function kartCiz(o) {
  await Promise.all([document.fonts.load(F(40), "Şğİ"), document.fonts.load(F(40, 700), "Şğİ")]).catch(() => {});
  const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, W * 0.4, H); g.addColorStop(0, "#4a2fd0"); g.addColorStop(0.5, "#241c7a"); g.addColorStop(1, "#0c1130"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // ışık huzmeleri ve parıltılar
  x.save(); x.translate(W / 2, 430); for (let i = 0; i < 24; i++) { x.rotate((Math.PI * 2) / 24); x.fillStyle = i % 2 ? "#ffffff0b" : "#ffca4b12"; x.beginPath(); x.moveTo(0, 0); x.lineTo(1300, -85); x.lineTo(1300, 85); x.fill(); } x.restore();
  const l = x.createRadialGradient(W / 2, 430, 40, W / 2, 430, 520); l.addColorStop(0, "#ffca4b88"); l.addColorStop(1, "#ffca4b00"); x.fillStyle = l; x.fillRect(0, 0, W, 1000);
  const R = (i) => { const v = Math.sin(i * 127.1 + 3) * 43758.5; return v - Math.floor(v); }, col = ["#ffca4b", "#2ee6d0", "#ff7d9c", "#ffffff", "#9d86ff"];
  for (let i = 0; i < 90; i++) { x.save(); x.translate(R(i) * W, R(i + 200) * 860); x.rotate(R(i + 400) * 6); x.globalAlpha = 0.35 + R(i + 60) * 0.6; x.fillStyle = col[i % 5]; const s = 6 + R(i + 90) * 13; x.fillRect(-s / 2, -s / 4, s, s / 2); x.restore(); }
  x.textAlign = "center"; const logo = await img("/icons/logo.svg"); if (logo) x.drawImage(logo, W / 2 - 270, 44, 84, 84); x.textAlign = "left"; yaz(x, "Tahmin Arenası", W / 2 - 168, 106, 460, 54); x.textAlign = "center";
  const P = o.kisiler ?? [o.kisi], n = Math.min(P.length, 3), r = n > 1 ? 96 : 132, cy = 390; for (let i = 0; i < n; i++) await yuz(x, P[i], W / 2 + (i - (n - 1) / 2) * 310, cy, r); if (n === 1 && P[0].sv) rozet(x, P[0].sv, W / 2 + 130, cy + 128, 74);
  yaz(x, o.ust, W / 2, 640, 940, 42, 700, "#ffdd85"); x.shadowColor = "#0009"; x.shadowOffsetY = 7; x.shadowBlur = 0; yaz(x, o.buyuk, W / 2, 742, 960, 104); x.shadowColor = "transparent"; if (o.alt) yaz(x, o.alt, W / 2, 800, 920, 38, 500, "#cfd5ff");
  let y = 850; if (o.kare) { o.kare.forEach((p, i) => { const s = 116, bx = W / 2 + (i - (o.kare.length - 1) / 2) * 138 - s / 2; x.fillStyle = p >= 8 ? "#17a596" : p >= 4 ? "#c98a12" : "#a83a5c"; x.beginPath(); x.roundRect(bx, y - 12, s, s, 26); x.fill(); yaz(x, String(p), bx + s / 2, y + 66, 90, 58); }); y += 142; }
  const L = (o.liste ?? []).slice(0, o.kare ? 3 : 5), h = 78; for (let i = 0; i < L.length; i++) {
    const p = L[i], t = y + i * (h + 8); x.fillStyle = i ? "#ffffff17" : "#ffca4b38"; x.beginPath(); x.roundRect(90, t, W - 180, h, 24); x.fill(); x.textAlign = "left"; yaz(x, `${p.s ?? i + 1}.`, 118, t + 52, 60, 40, 0, i ? "#fff" : "#ffdd85"); await yuz(x, p, 216, t + h / 2, 23); yaz(x, p.name, 280, t + 52, 440, 40, 700); const w = x.measureText(p.name).width; if (p.sv) rozet(x, p.sv, 280 + w + 38, t + h / 2, 42); x.textAlign = "right"; yaz(x, String(p.puan), W - 122, t + 53, 200, 44, 0, "#ffdd85"); x.textAlign = "center";
  }
  x.fillStyle = "#0a0d2acc"; x.fillRect(0, H - 104, W, 104); yaz(x, o.link ?? location.host, W / 2, H - 38, 960, 38, 700, "#7cf5e7"); return c;
}
export async function kartPaylas(X, b, o) {
  const eski = b.innerHTML; b.disabled = true; b.textContent = "Kart hazırlanıyor…";
  try {
    const c = await kartCiz(o), blob = await new Promise((ok) => c.toBlob(ok, "image/png")), file = new File([blob], "tahmin-arenasi.png", { type: "image/png" }), veri = { files: [file], text: `${o.metin ?? "Tahmin Arenası"} ${o.url ?? location.origin}` };
    if (navigator.canShare?.(veri)) { try { await navigator.share(veri); return; } catch (e) { if (e.name === "AbortError") return; } }
    const u = URL.createObjectURL(blob); X.open(`<div class="stack center"><h3>Sonuç kartın</h3><img class="kartim" src="${u}" alt="Sonuç kartı"><a class="btn main full" href="${u}" download="tahmin-arenasi.png">Resmi indir</a><button class="btn ghost full" data-do="close">Kapat</button></div>`);
    setTimeout(() => URL.revokeObjectURL(u), 10 * 60_000);
  } catch { X.toast("Kart hazırlanamadı, yeniden dene."); } finally { b.disabled = false; b.innerHTML = eski; }
}
