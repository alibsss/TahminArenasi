// Günün bulmacası: herkese aynı tahta ve aynı zarlar. Hamleleri sunucu baştan oynatıp doğrular.
import { legal, move, newGame } from "./motor.js";
export const BUL_TL = 40, BUL_TAM = 20;
/** b: { m: piyonların, r: rakiplerin tahtadaki yerleri, k: kapalı kare, g: köprü [baş, son], z: zarlar, o: en az hamle } */
export function bulKur(b) {
  const S = newGame([{ seat: 0 }, { seat: 2 }], { mode: "klasik", tas: 4, team: false, quick: false }, 0), z = (n) => Array(n).fill(0);
  Object.assign(S.players[0], { pcs: [...b.m], frz: z(b.m.length), shd: z(b.m.length) }); Object.assign(S.players[1], { pcs: b.r.map((a) => (a + 20) % 40), frz: z(b.r.length), shd: z(b.r.length) });
  if (b.k != null) S.kapali = { a: b.k, kal: 1e6 }; if (b.g) S.kopru = { a: b.g[0], b: b.g[1], kal: 1e6 }; return bulZar(S, b, 0);
}
/** n. zarı ortaya koyar. */
export function bulZar(S, b, n) { S.turn = 0; S.rank = []; S.sixes = 0; S.kat = 1; S.die = b.z[n] ?? 1; S.phase = n < b.z.length && !bulBitti(S) ? "move" : "over"; return S; }
export const bulBitti = (S) => S.players[1].pcs.every((v) => v < 0);
/** i: oynanan piyon; oynanacak piyon yoksa -1 ile geçilir. Olay döner, olmazsa null. */
export function bulOyna(S, b, n, i) { if (S.phase !== "move") return null; const l = legal(S); let r; if (i === -1) { if (l.length) return null; r = { pas: true }; } else r = move(S, i, () => 0); if (!r) return null; bulZar(S, b, n + 1); return r; }
/** Hamle listesi bulmacayı çözüyorsa hamle sayısı, çözmüyorsa 0. */
export function bulDene(b, l) { if (!Array.isArray(l) || l.length > b.z.length) return 0; const S = bulKur(b); for (let n = 0; n < l.length; n++) { if (!Number.isInteger(l[n]) || !bulOyna(S, b, n, l[n])) return 0; if (bulBitti(S)) return n === l.length - 1 ? l.length : 0; } return 0; }
export const bulGunNo = (gun) => Math.floor(Date.parse(gun + "T00:00:00Z") / 864e5) - 20454;   // 1 Ocak 2026
