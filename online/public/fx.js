// Sıra efektleri: soru kartının arkasında çalışan hafif tuval animasyonları.
import { EFFECTS } from "/catalog.js";
const still = matchMedia("(prefers-reduced-motion:reduce)");
/** Yumuşak ışık lekesi: üst üste toplanınca gerçek parıltı ve ateş görünümü verir. */
const sprites = {};
function glow(c) {
  if (sprites[c]) return sprites[c];
  const s = document.createElement("canvas"); s.width = s.height = 64; const x = s.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, c); g.addColorStop(0.35, c + "99"); g.addColorStop(1, c + "00"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (sprites[c] = s);
}
const R = Math.random, pick = (a) => a[(R() * a.length) | 0];

/** Efekti bir kutunun içinde başlatır; durduran fonksiyonu döndürür. */
export function runFx(box, id, frozen = false) {
  const e = EFFECTS[id];
  box.style.setProperty("--fx", e?.bg ?? ""); box.classList.toggle("hasfx", !!e);
  if (!e) return () => {};
  const c = document.createElement("canvas"); c.className = "fx"; c.setAttribute("aria-hidden", "true"); box.prepend(c);
  const x = c.getContext("2d"), dpr = Math.min(1.5, devicePixelRatio || 1); let w = 0, h = 0, on = true, last = 0, T = 0;
  const size = () => { const b = box.getBoundingClientRect(); w = b.width; h = b.height; c.width = w * dpr; c.height = h * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); };
  size(); const ro = new ResizeObserver(size); if (!frozen) ro.observe(box);
  const spawn = (p = {}, first) => {
    const s = e.size * (0.5 + R()), k = e.k;
    Object.assign(p, { x: R() * w, y: R() * h, s, c: pick(e.c), a: R() * 6.3, r: (R() - 0.5) * 0.08, life: first ? R() : 0, sp: 0.6 + R() });
    if (k === "rainbow") p.y = first ? R() * h : h + 10;
    if (k === "rise") { const side = R(); p.s = Math.min(w, h * 2) * (0.05 + R() * 0.07); if (side < 0.62) { p.x = R() * w; p.y = h + p.s * 0.3; p.vy = -(h / 110) * (0.5 + R()); } else { p.x = side < 0.81 ? 0 : w; p.y = h * (0.15 + R() * 0.85); p.vy = -(h / 130) * (0.5 + R()); } p.life = first ? R() : 0; }
    if (k === "dragon") { const left = R() < 0.5; p.x = left ? 0 : w; p.y = h * (0.55 + R() * 0.5); p.vx = (left ? 1 : -1) * (w / 170) * (0.5 + R()); p.vy = -(h / 130) * R(); p.s = Math.min(w, h * 2) * (0.05 + R() * 0.09); }
    if (k === "fall") p.y = first ? R() * h : -10;
    if (k === "burst") { const a = R() * 6.3, v = 1 + R() * 4.5; p.x = p.cx = e.cx ?? w * 0.8; p.y = e.cy ?? h * 0.4; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; }
    return p;
  };
  const ps = Array.from({ length: e.k === "bolt" ? 0 : frozen ? Math.ceil(e.n * (e.k === "burst" ? 1 : 0.45)) : e.n }, () => spawn({}, true));
  const flame = (p) => { const k = Math.min(1, p.life * 1.15), c = k < 0.3 ? e.c[2] : k < 0.62 ? e.c[1] : e.c[0], z = p.s * (1.15 - k * 0.8); x.globalAlpha = Math.max(0, Math.min(1, p.life * 9) * (1 - k)) * (e.k === "dragon" ? 0.34 : 0.5); x.drawImage(glow(c), -z, -z * 1.5, z * 2, z * 3); };
  const star = (s, n = 4, inn = 0.28) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n, r = i % 2 ? s * inn : s; x.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } x.closePath(); x.fill(); };
  const flake = (s) => { x.lineWidth = Math.max(1, s / 5); x.strokeStyle = x.fillStyle; x.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3, cx = Math.cos(a) * s, cy = Math.sin(a) * s; x.moveTo(0, 0); x.lineTo(cx, cy); for (const d of [-0.5, 0.5]) { x.moveTo(cx * 0.6, cy * 0.6); x.lineTo(cx * 0.6 + Math.cos(a + d) * s * 0.35, cy * 0.6 + Math.sin(a + d) * s * 0.35); } } x.stroke(); };
  const frost = [];                                    // kart köşelerinden büyüyen buz kristalleri
  if (e.k === "mist" && id === "ef08" || e.shape === "flake") for (const [ox, oy, dx, dy] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]]) for (let i = 0; i < 7; i++) {
    const a = ((i + 0.5) / 7) * Math.PI / 2, L = Math.min(w, h) * (0.16 + R() * 0.3), ux = Math.cos(a) * dx, uy = Math.sin(a) * dy; frost.push([ox, oy, ox + ux * L, oy + uy * L, 2.4]);
    for (let q = 0.3; q < 0.95; q += 0.17) for (const s of [-1, 1]) { const b = Math.atan2(uy, ux) + s * 1.05, l = L * 0.3 * (1 - q); frost.push([ox + ux * L * q, oy + uy * L * q, ox + ux * L * q + Math.cos(b) * l, oy + uy * L * q + Math.sin(b) * l, 1.3]); }
  }
  let bolts = [];
  const bolt = () => { let bx = R() * w, by = -5; const pts = [[bx, by]]; while (by < h + 5) { by += 12 + R() * 22; bx += (R() - 0.5) * 46; pts.push([bx, by]); } return { pts, t: 1, c: pick(e.c) }; };
  function web() {
    x.strokeStyle = "#e6dcff"; x.lineWidth = 1.2; x.globalAlpha = 0.34 + Math.sin(T / 40) * 0.1;
    for (const [cx, cy, dx, dy] of [[w, 0, -1, 1], [0, h, 1, -1]]) { const L = Math.min(w, h) * 1.05; x.beginPath(); for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; x.moveTo(cx, cy); x.lineTo(cx + dx * Math.cos(a) * L, cy + dy * Math.sin(a) * L); } for (let r = 1; r <= 6; r++) for (let i = 0; i < 6; i++) { const q = (r / 6.3) * L, a = (i / 6) * Math.PI / 2, b = ((i + 1) / 6) * Math.PI / 2, mid = (a + b) / 2; x.moveTo(cx + dx * Math.cos(a) * q, cy + dy * Math.sin(a) * q); x.quadraticCurveTo(cx + dx * Math.cos(mid) * q * 0.88, cy + dy * Math.sin(mid) * q * 0.88, cx + dx * Math.cos(b) * q, cy + dy * Math.sin(b) * q); } x.stroke(); }
    const y = (Math.sin(T / 60) * 0.5 + 0.5) * h * 0.55; x.globalAlpha = 0.8; x.beginPath(); x.moveTo(w * 0.86, 0); x.lineTo(w * 0.86, y); x.stroke(); x.fillStyle = "#120a22"; x.beginPath(); x.arc(w * 0.86, y + 7, 8, 0, 7); x.fill(); x.lineWidth = 2; x.strokeStyle = "#ff4f73"; x.beginPath(); for (const s of [-1, 1]) for (const k of [-4, 1, 6]) { x.moveTo(w * 0.86 + s * 6, y + 7 + k / 2); x.lineTo(w * 0.86 + s * 15, y + 7 + k * 1.6); } x.stroke();
  }
  function draw(dt) {
    T += dt; x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, w, h); x.globalAlpha = 1;
    if (frost.length) { x.strokeStyle = "#e4f8ff"; x.lineCap = "round"; for (const [a, b, c2, d2, lw] of frost) { x.globalAlpha = 0.5 + 0.18 * Math.sin(T / 26 + a + d2); x.lineWidth = lw; x.beginPath(); x.moveTo(a, b); x.lineTo(c2, d2); x.stroke(); } x.globalAlpha = 1; }
    if (e.k === "web") return web();
    if (e.k === "rainbow") { const g = x.createLinearGradient(0, 0, w, h); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${(i * 60 + T * 1.6) % 360} 90% 58%)`); x.globalAlpha = 0.34; x.fillStyle = g; x.fillRect(0, 0, w, h); x.globalAlpha = 1; x.strokeStyle = g; x.lineWidth = 8; x.strokeRect(0, 0, w, h); }
    if (e.k === "rays") { x.save(); x.translate(w / 2, -h * 0.15); x.fillStyle = "#fff3b0"; for (let i = 0; i < 14; i++) { x.globalAlpha = 0.07 + 0.05 * Math.sin(T / 22 + i); x.rotate(0.449); x.beginPath(); const L = w + h; x.save(); x.rotate(T / 420); x.moveTo(0, 0); x.lineTo(-L * 0.09, L); x.lineTo(L * 0.09, L); x.fill(); x.restore(); } x.restore(); }
    if (e.k === "dragon") { x.globalAlpha = 0.16; x.strokeStyle = "#ffca4b"; x.lineWidth = 1.5; x.beginPath(); for (let r = 0; r * 16 < h + 20; r++) for (let i = -1; i * 26 < w + 26; i++) { const cx = i * 26 + (r % 2) * 13, cy = r * 16; x.moveTo(cx - 13, cy); x.quadraticCurveTo(cx, cy + 24, cx + 13, cy); } x.stroke(); }
    x.globalCompositeOperation = id === "ef13" ? "source-over" : "lighter";
    if (e.k === "bolt") {
      if (R() < 0.035 * e.n * dt && bolts.length < e.n) bolts.push(bolt());
      for (const b of bolts) { b.t -= 0.055 * dt; x.globalAlpha = Math.max(0, b.t) * 0.13; x.fillStyle = b.c; x.fillRect(0, 0, w, h); for (const [lw, al] of [[16, 0.16], [7, 0.35], [2.4, 1]]) { x.globalAlpha = Math.max(0, b.t) * al; x.strokeStyle = b.c; x.lineWidth = lw; x.lineJoin = "round"; x.beginPath(); b.pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); } }
      bolts = bolts.filter((b) => b.t > 0); return;
    }
    for (const p of ps) {
      p.a += p.r * dt; let al = 0.85;
      if (e.k === "rise") { p.y += p.vy * dt; p.x += Math.sin(T / 14 + p.a * 3) * 0.5; p.life += 0.017 * p.sp * dt; if (p.life >= 1) spawn(p); }
      if (e.k === "rainbow") { p.y -= p.sp * dt; al = 0.9; if (p.y < -12) spawn(p); }
      if (e.k === "fall") { p.y += p.sp * (e.size < 5 ? 3 : 1.1) * dt; p.x += Math.sin(T / 30 + p.s) * 0.5; if (p.y > h + 12) spawn(p); }
      if (e.k === "mist") { p.x += (p.sp - 0.8) * 0.9 * dt; al = 0.17 + 0.1 * Math.sin(T / 40 + p.s); if (p.x < -p.s) p.x = w + p.s; if (p.x > w + p.s) p.x = -p.s; }
      if (e.k === "twinkle" || e.k === "rays") { p.life += 0.012 * p.sp * dt; al = Math.sin(Math.min(1, p.life) * Math.PI); if (p.life >= 1) spawn(p); }
      if (e.k === "burst" || e.k === "dragon") { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (e.k === "burst" ? 0.05 : -0.02) * dt; p.vx *= 0.985; p.life += 0.014 * dt; al = 1 - p.life; if (p.life >= 1) { if (e.k === "burst" && ps[0] === p) { e.cx = R() * w; e.cy = R() * h * 0.7; } spawn(p); } }
      x.save(); x.globalAlpha = Math.max(0, al); x.fillStyle = p.c; x.translate(p.x, p.y);
      if (e.k === "mist") { const g = x.createRadialGradient(0, 0, 0, 0, 0, p.s); g.addColorStop(0, p.c); g.addColorStop(1, "transparent"); x.fillStyle = g; x.fillRect(-p.s, -p.s, p.s * 2, p.s * 2); }
      else if (e.k === "rise" || e.k === "dragon") flame(p);
      else if (e.k === "burst") { const z = p.s * 3.2; x.drawImage(glow(p.c), -z, -z, z * 2, z * 2); x.fillStyle = "#fff"; star(p.s * 0.7); }
      else if (e.shape === "snow") { const z = p.s * 1.5; x.drawImage(glow(p.c), -z, -z, z * 2, z * 2); }
      else if (e.shape === "flake") { x.rotate(p.a); flake(p.s); }
      else if (e.shape === "gem") { const z = p.s * 2.4; x.drawImage(glow(p.c), -z, -z, z * 2, z * 2); x.rotate(p.a / 3); star(p.s, 4, 0.42); x.globalAlpha *= 0.6; x.fillStyle = "#fff"; star(p.s * 0.45, 4, 0.5); }
      else if (e.k === "fall") { x.fillRect(-0.9, -p.s * 3, 1.8, p.s * 5); }
      else { const z = p.s * 3; x.drawImage(glow(p.c), -z, -z, z * 2, z * 2); star(p.s); }
      x.restore();
    }
  }
  function loop(t) { if (!on || !c.isConnected) return stop(); if (t - last > 30) { draw(Math.min(3, (t - last) / 16.7)); last = t; } requestAnimationFrame(loop); }
  function stop() { on = false; ro.disconnect(); c.remove(); }
  // Market kartları için tek kare: animasyon çalıştırmadan efektin kendi çizimi
  if (frozen) { if (e.k === "bolt") { bolts = [bolt(), bolt()]; draw(0.01); } else for (let i = 0; i < (e.k === "burst" ? 14 : 34); i++) draw(1); return stop; }
  if (still.matches) { for (let i = 0; i < 30; i++) draw(1); } else requestAnimationFrame(loop);
  return stop;
}
