// Aynı telefonda oyun: internet gerekmez. Sunucudaki hakemin işini telefon yapar ve aynı iletileri üretir, ekranlar farkı bilmez.
// Bu maçlarda ödül, görev, lig ve sıralama yoktur: hiçbir şey sunucuya gönderilmez.
import { LAF, SEAT, botPick, botTarget, botYet, choose, kapat, mate, move, newGame, olayVar, olayYap, olaySure, roll, yetKullan, yetenek } from "/kizma/motor.js";

const zar = () => { const a = new Uint8Array(1); do crypto.getRandomValues(a); while (a[0] > 251); return (a[0] % 6) + 1; };
const oz = () => ({ zar: 0, top: 0, alti: 0, pas: 0, kir: 0, kiril: 0, tuzak: 0, dondu: 0 });
/** k: { oy: [{ ad, bot, eq, padl }], opts: { mode, tas, zor } }, kayit: yarım kalan maç, ver: iletiyi alan, mesgul: ekran oynatıyor mu, sakla: her adımda kayıt */
export function yerelMac({ k, kayit, ver, mesgul, sakla }) {
  let r = kayit ?? { k, faz: "oyun", n: 0, S: null, oz: [], bas: 0, sonuc: null }, bekle = 0, saat = null;
  const durum = () => ver({ t: "durum", yerel: true, taslar: [], code: "", faz: r.faz, hizli: false, n: r.n, opts: { kisi: r.k.oy.length, hizm: false, konus: false, kart: false, rov: 1, iddia: 0, ...r.k.opts }, tur: null, sonra: null, host: -1, ben: -1, oy: r.k.oy.map((o) => ({ ad: o.ad, pid: null, eq: o.eq ?? {}, padl: o.padl ?? [], sev: null, bot: !!o.bot, var: true, uzak: false })), izl: 0, pot: null, skor: null, seriKalan: null, S: structuredClone(r.S), kalan: 0, sonuc: r.faz === "bitti" ? r.sonuc : null });
  const basla = () => {
    const n = r.k.oy.length, o = r.k.opts, ilk = Array(n).fill(0); let c = r.k.oy.map((_, i) => i), z; do { z = c.map((i) => (ilk[i] = zar())); const m = Math.max(...z); c = c.filter((_, j) => z[j] === m); } while (c.length > 1);
    r.S = newGame(SEAT[n].map((seat, i) => ({ seat, yet: o.yet ? yetenek(r.k.oy[i].eq?.tas) : null, yetn: o.yet ? 1 : 0 })), { mode: o.mode, team: false, quick: o.tas === 1, tas: o.tas, three6: true, yet: !!o.yet, olay: !!o.olay, hazine: !!o.hazine }, c[0]); r.faz = "oyun"; r.n++; r.oz = r.k.oy.map(oz); r.bas = Date.now(); r.sonuc = null; bekle = Date.now() + 3200; durum(); ver({ t: "ilk", z: ilk, kim: c[0] }); sakla(r);
  };
  const yay = (e) => {
    const S = r.S; r.n++; bekle = Math.max(bekle, Date.now()) + olaySure(e) + 450;
    if (S.phase !== "over" && S.rank.length && r.k.oy.every((o, i) => o.bot || S.rank.includes(i))) kapat(S);
    ver({ t: "olay", n: r.n, e, S: structuredClone(S), kalan: 0 }); if (S.phase === "over") { r.faz = "bitti"; r.sonuc = { sure: false, rank: S.rank, kazanan: S.rank.filter((t) => t === S.rank[0] || mate(S, S.rank[0], t)), ben: null, ozet: r.oz, sn: Math.round((Date.now() - r.bas) / 1000) }; durum(); sakla(null); } else { sakla(r); if (olayVar(S)) { const o = olayYap(S); if (o) yay({ t: S.turn, ...o }); } }
  };
  const kirdi = (t, x) => { for (const c of [x.cap, x.boost?.cap, x.gecit?.cap]) if (c) { if (r.k.oy[t].bot && Math.random() < .4) c.laf = LAF.kir[Math.floor(Math.random() * LAF.kir.length)][0]; if (c.kac != null) continue; r.oz[t].kir++; r.oz[c.q].kiril++; } };
  const yetenekKullan = () => { const t = r.S.turn, x = yetKullan(r.S); if (!x) return durum(); kirdi(t, x); yay({ k: "yet", t, ...x }); };
  const at = () => { const S = r.S, t = S.turn, d = S.iki ? Math.max(zar(), zar()) : zar(), x = roll(S, d), z = r.oz[t]; z.zar++; z.top += d; if (d === 6) z.alti++; if (x === "pass") z.pas++; yay({ k: "zar", t, d, r: x }); };
  const oyna = (i) => { const S = r.S, t = S.turn, x = move(S, i); if (!x) return durum(); kirdi(t, x); if (x.fall != null) r.oz[t].tuzak++; if (x.chest?.k === "tl") x.chest = { k: "bos" }; yay({ k: "oyna", t, ...x }); };
  const sec = (q, i) => { const S = r.S, t = S.turn, x = choose(S, q, i); if (!x) return durum(); if (x.k === "buz") r.oz[q].dondu++; yay({ ...x, tip: x.k, k: "sec", t }); };
  // Botlar ekran son hamleyi göstermeyi bitirince oynar; telefon kilitliyken maç durur.
  saat = setInterval(() => { if (r.faz !== "oyun" || document.hidden || Date.now() < bekle || mesgul() || !r.k.oy[r.S.turn].bot) return; const S = r.S, z = r.k.opts.zor ?? 1; if (botYet(S, z)) yetenekKullan(); else if (S.phase === "roll") at(); else if (S.phase === "pick") { const x = botTarget(S, z); sec(x.q, x.i); } else oyna(botPick(S, z)); }, 200);
  if (kayit) durum(); else basla();
  return { al(m) { if (m.t === "tekrar") return basla(); if (r.faz !== "oyun" || m.n !== r.n || r.k.oy[r.S.turn].bot) return; const f = r.S.phase; if (m.t === "yet") yetenekKullan(); else if (m.t === "zar" && f === "roll") at(); else if (m.t === "oyna" && f === "move") oyna(m.i); else if (m.t === "sec" && f === "pick") sec(m.q, m.i); }, bitir() { clearInterval(saat); } };
}
