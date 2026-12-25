// Çerçeve çizimleri (120x120; portre ortadaki 47 yarıçaplı dairede). render.py bunlardan HD görsel üretir.
const rot = (n, s, step = 360 / n, from = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${from + i * step} 60 60)">${s}</g>`).join("");
const ring = (c, w, r = 51, extra = "") => `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${c}" stroke-width="${w}" ${extra}/>`;
const arc = (c, i, n, w = 8) => { const p = (k) => { const a = (k / n) * 2 * Math.PI - Math.PI / 2; return `${(60 + 51 * Math.cos(a)).toFixed(2)} ${(60 + 51 * Math.sin(a)).toFixed(2)}`; }; return `<path d="M${p(i)}A51 51 0 0 1 ${p(i + 1.04)}" stroke="${c}" stroke-width="${w}" fill="none"/>`; };
const crown = (a, b) => `<path d="M40 15L36 -3L49 6L60 -8L71 6L84 -3L80 15Z" fill="${a}" stroke="${b}" stroke-width="2.500" stroke-linejoin="round"/><circle cx="60" cy="8" r="3.500" fill="#ff4f73"/>`;
const gem = (c, h) => `<path d="M60 0L68 8L60 19L52 8Z" fill="${c}" stroke="#ffffffaa" stroke-width="1"/><path d="M60 0L64 8L60 19L56 8Z" fill="${h}"/>`;

// 120x120 alan; portre ortadaki 47 yarıçaplı dairede durur.
const F = [
  ["fr00", "Standart", 0, ""],
  ["fr22", "Bakır", 120, ring("#7a3d1c", 10) + ring("#d98a52", 4, 53) + rot(8, `<circle cx="60" cy="9" r="3" fill="#ffc99a"/><circle cx="60" cy="9" r="1.200" fill="#7a3d1c"/>`)],
  ["fr07", "Gümüş Ay", 220, ring("#5d6a86", 9) + ring("#dfe8fa", 4, 53) + rot(3, `<circle cx="60" cy="8" r="6" fill="#fff"/><circle cx="63" cy="6.500" r="5" fill="#8c9bbb"/>`)],
  ["fr15", "Bahar Çiçeği", 240, ring("#5fae6b", 4) + rot(8, `<g>${rot(5, `<circle cx="60" cy="4.500" r="3.800" fill="#ffb3d1"/>`).replaceAll("60 60)", "60 9)")}<circle cx="60" cy="9" r="2.800" fill="#ffd84d"/></g>`)],
  ["fr12", "Okyanus", 360, ring("#0c5fa8", 10) + rot(12, `<path d="M47 10Q53 -1 60 7Q66 13 73 8L72 15H48Z" fill="#3cc4ff"/><circle cx="56" cy="6" r="1.800" fill="#fff"/>`)],
  ["fr23", "Kadim Ahşap", 390, ring("#5a3218", 12) + ring("#a5683a", 5, 53) + rot(10, `<path d="M52 7Q60 12 68 7M55 12Q60 15 65 12" stroke="#3d2010" stroke-width="1.800" fill="none"/>`) + rot(2, `<path d="M60 14C48 8 50 -2 60 0C70 -2 72 8 60 14Z" fill="#6cbf4a"/>`)],
  ["fr01", "Alev Çemberi", 520, `<g class="flick">${rot(14, `<path d="M50 14C49 4 57 5 57 -6C66 0 71 6 69 14Z" fill="#ff4d1f"/><path d="M54 14C54 8 59 8 60 2C65 7 66 10 65 14Z" fill="#ffc53d"/>`)}</g>` + ring("#ff7a1f", 6, 50)],
  ["fr02", "Buz Kristali", 580, ring("#4aa8ea", 7) + rot(12, `<path d="M54 13L60 -6L66 13Z" fill="#dff7ff"/><path d="M60 -6L66 13H60Z" fill="#8bd8ff"/>`) + rot(12, `<path d="M57 13L60 3L63 13Z" fill="#fff"/>`, 30, 15)],
  ["fr04", "Örümcek Ağı", 620, ring("#d7dcf0", 1.6, 48) + ring("#d7dcf0", 1.6, 53) + ring("#d7dcf0", 1.6, 58) + rot(16, `<path d="M60 0V13" stroke="#d7dcf0" stroke-width="1.600"/>`) + `<g transform="translate(94 20)"><circle r="7" fill="#1a1030" stroke="#ff4f73" stroke-width="2"/><path d="M-6 -3L-12 -7M-7 1L-14 1M-6 4L-11 9M6 -3L12 -7M7 1L14 1M6 4L11 9" stroke="#1a1030" stroke-width="2.400"/><circle cx="-2" cy="-1" r="1.400" fill="#ff4f73"/><circle cx="2" cy="-1" r="1.400" fill="#ff4f73"/></g>`],
  ["fr13", "Gökkuşağı", 620, ["#ff4f5e", "#ff9640", "#ffd83d", "#5fdc6a", "#3cc4ff", "#6f7bff", "#d36bff"].map((c, i) => arc(c, i, 7, 10)).join("") + ring("#fff", 1.5, 46)],
  ["fr03", "Şimşek", 650, ring("#4a3fd6", 7) + `<g class="flick">${rot(8, `<path d="M64 -5L53 8H60L55 18L69 5H61Z" fill="#fff06b" stroke="#a36a00" stroke-width="1"/>`)}</g>`],
  ["fr10", "Neon Siber", 700, ring("#101a3a", 14) + ring("#19f5ff", 2.6, 57) + ring("#19f5ff", 2.2, 45.5) + ring("#ff3df0", 3.4, 51, 'stroke-dasharray="24 16"') + rot(4, `<path d="M52 1H68L64 9H56Z" fill="#dff8ff"/>`)],
  ["fr08", "Zümrüt", 640, ring("#c98c1d", 8) + ring("#ffe08a", 2, 54) + rot(8, gem("#0fa968", "#7dffc3"))],
  ["fr18", "Güneş", 690, rot(16, `<path d="M55 12L60 -7L65 12Z" fill="#ffb52e"/>`) + ring("#ffe37a", 8, 50) + ring("#f08a12", 2, 46)],
  ["fr11", "Lav", 780, ring("#2a1010", 14) + rot(9, `<path d="M52 6L58 11L55 15L66 9L63 4L70 2" stroke="#ff6a1f" stroke-width="3" fill="none" stroke-linejoin="round"/>`) + `<g class="pulse">${rot(9, `<circle cx="60" cy="9" r="2.200" fill="#ffd34d"/>`, 40, 20)}</g>`],
  ["fr16", "Mekanik", 740, rot(12, `<rect x="54" y="0" width="12" height="14" rx="2.500" fill="#8b97b3"/>`) + ring("#5c6885", 11, 50) + ring("#c9d3ea", 2, 54) + rot(6, `<circle cx="60" cy="10" r="2.600" fill="#262e45"/>`, 60, 15)],
  ["fr05", "Elmas", 950, ring("#6bd8ff", 6) + rot(10, gem("#8fe8ff", "#fff"))],
  ["fr26", "Yakut", 900, ring("#7b1233", 10) + ring("#ffca4b", 2.5, 56) + ring("#ffca4b", 2.5, 46) + rot(8, gem("#ff2d62", "#ffb3c7"))],
  ["fr09", "Kozmik Galaksi", 1200, ring("#3a1a86", 13) + ring("#a05cff", 3, 55) + `<g class="spin">${rot(9, `<circle cx="60" cy="9" r="1.600" fill="#fff"/><circle cx="68" cy="6" r="1" fill="#ffd6ff"/>`)}<circle cx="60" cy="8" r="7" fill="#ffca4b"/><ellipse cx="60" cy="8" rx="12" ry="3" fill="none" stroke="#fff" stroke-width="1.800" transform="rotate(-18 60 8)"/></g>`],
  ["fr06", "Altın", 480, ring("#b5760f", 10) + ring("#ffe08a", 4, 53) + ring("#fff6d0", 1.2, 47) + rot(4, `<path d="M52 12L60 0L68 12Z" fill="#ffca4b" stroke="#8a4b05" stroke-width="1.500"/>`)],
  ["fr29", "Platin", 820, ring("#7f93a8", 11) + ring("#f2fbff", 4, 53) + ring("#b9f3ff", 1.5, 46) + rot(8, `<path d="M60 1L65 9L60 17L55 9Z" fill="#eafcff" stroke="#6b8197" stroke-width="1.200"/>`)],
  ["fr14", "Gölge", 880, ring("#120a26", 13) + `<g class="flick">${rot(12, `<path d="M52 12C50 2 58 2 56 -7C66 -2 70 5 67 12Z" fill="#3b1f78"/><path d="M57 12C57 6 61 5 61 0C65 5 66 8 64 12Z" fill="#9a4bff"/>`)}</g>`],
  ["fr30", "Kutsal Işık", 1300, `<g class="pulse">${rot(24, `<path d="M58.500 12L60 -8L61.500 12Z" fill="#fff6c4"/>`)}</g>` + ring("#ffe9a0", 6, 51) + ring("#fff", 2, 55) + rot(4, `<path d="M60 -2V18M53 6H67" stroke="#ffb52e" stroke-width="3" stroke-linecap="round"/>`)],
  ["fr17", "Kadim Rün", 980, ring("#1d1450", 13) + ring("#b99bff", 1.8, 57.5) + ring("#b99bff", 1.8, 44.8) + `<g class="pulse">${rot(8, `<path d="M56 14V4L64 9L56 11" stroke="#e2d2ff" stroke-width="2.200" fill="none"/>`)}${rot(8, `<path d="M57 4L63 14M63 4L57 14" stroke="#e2d2ff" stroke-width="2" fill="none"/>`, 45, 22.5)}</g>`],
  ["fr20", "Ejderha Kralı", 1500, ring("#8a1020", 8) + ring("#ffca4b", 2.5, 55) + `<path d="M20 34C4 30 -8 12 -6 -8C6 2 22 2 34 18Z" fill="#d6203c"/><path d="M-6 -8L20 32M2 2C6 14 4 20 2 24M14 6C14 16 12 24 10 30" stroke="#ffb3a0" stroke-width="2" fill="none"/><g transform="matrix(-1 0 0 1 120 0)"><path d="M20 34C4 30 -8 12 -6 -8C6 2 22 2 34 18Z" fill="#d6203c"/><path d="M-6 -8L20 32M2 2C6 14 4 20 2 24M14 6C14 16 12 24 10 30" stroke="#ffb3a0" stroke-width="2" fill="none"/></g><path d="M50 116L60 106L70 116L60 126Z" fill="#ffca4b"/>`],
  ["fr28", "Efsanevi Kraliyet", 1450, ring("#a8650c", 12) + ring("#ffe08a", 5, 53) + rot(12, `<circle cx="60" cy="9" r="2.800" fill="#fff6d0"/>`, 30, 15) + crown("#ffca4b", "#8a4b05")],
];
export const FRAMES = Object.fromEntries(F.map(([id, , , s]) => [id, s]));
