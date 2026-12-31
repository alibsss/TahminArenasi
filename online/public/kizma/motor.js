// Kızma Birader kuralları. Aynı dosyayı sunucu hakem olarak, telefon ise yalnızca göstermek için kullanır.
// Konum: -1 ev, 0..L-1 yol (kendi başlangıcından itibaren), L..L+3 hedef. L: dört köşeli tahtada 40, altı köşeli tahtada 60.
// opts: mode 'klasik'|'surpriz', team 2'ye 2, quick tek piyon + ek kurallar
const uz=S=>S.L||40,abs=(p,n,L=40)=>(p.seat*10+n)%L;
const SAFE=[5,15,25,35,45,55],KINDS=['buz','kalkan','roket','miknatis','sandik','yer','cift','tuzak'];
function makeTiles(rand,safe,L=40){const T=L>40?[...KINDS,'buz','roket','sandik','cift']:KINDS;for(;;){const c=[];for(let k=0;k<600&&c.length<T.length;k++){const a=Math.floor(rand()*L);
    if(a%10===0||(safe&&SAFE.includes(a))||c.some(b=>Math.min((a-b+L)%L,(b-a+L)%L)<3))continue;c.push(a)}
  if(c.length===T.length)return c.map((a,i)=>({a,k:T[i]}))}}
function newGame(players,opts,first=0,rand=Math.random){
  const n=opts.quick?1:opts.tas===2?2:4,z=()=>Array(n).fill(0),L=players.length>4?60:40;
  const S={L,players:players.map(p=>({...p,pcs:n===2?[0,-1]:Array(n).fill(opts.quick?0:-1),frz:z(),shd:z()})),opts:{...opts},tiles:opts.mode==='surpriz'?makeTiles(rand,opts.safe,L):[],turn:first,phase:'roll',die:0,sixes:0,tries:1,kat:1,rank:[],pick:null};
  S.tries=tries(S);return S}
const mate=(S,t,q)=>!!S.opts.team&&S.players[t].seat%2===S.players[q].seat%2;
function victim(S,t,n){const L=uz(S);if(n<0||n>=L)return null;const a=abs(S.players[t],n,L);
  for(let q=0;q<S.players.length;q++)if(q!==t)for(let i=0;i<S.players[q].pcs.length;i++){const v=S.players[q].pcs[i];if(v>=0&&v<L&&abs(S.players[q],v,L)===a)return{q,i}}
  return null}
// n karesine gelinebilir mi: false ya da {cap}
function canLand(S,t,n){if(n>uz(S)+3||S.players[t].pcs.includes(n))return false;const c=victim(S,t,n);
  if(c&&(mate(S,t,c.q)||S.players[c.q].shd[c.i]||(S.opts.safe&&SAFE.includes(abs(S.players[t],n,uz(S))))))return false;return{cap:c}}
function rawMoves(S,t,d){const p=S.players[t],out=[];
  p.pcs.forEach((v,i)=>{if(p.frz[i]||(v<0&&d!==6))return;const n=v<0?0:v+d*(S.kat||1),l=canLand(S,t,n);if(l)out.push({i,from:v,to:n,cap:l.cap})});return out}
function legal(S,d=S.die){const t=S.turn,m=rawMoves(S,t,d),home=S.players[t].pcs.includes(-1);
  if(S.opts.exit&&home){const ex=m.filter(x=>x.from<0);if(ex.length)return ex;
    const st=m.filter(x=>x.from===0);if(st.length)return st}
  if(S.opts.must){const c=m.filter(x=>x.cap);if(c.length)return c}
  return m}
function tries(S){const pc=S.players[S.turn].pcs;
  if(!S.opts.tries3||pc.some(v=>v>=0&&v<uz(S)))return 1;
  for(let d=1;d<6;d++)if(rawMoves(S,S.turn,d).length)return 1;return 3}
function next(S){S.players[S.turn].frz.fill(0); // buz, sahibinin bir turu bitince erir
  do S.turn=(S.turn+1)%S.players.length;while(S.rank.includes(S.turn));
  S.players[S.turn].shd.fill(0); // kalkan, sıra sahibine dönünce biter
  S.sixes=0;S.phase='roll';S.pick=null;S.kat=1;S.tries=tries(S)}
function roll(S,d){ // olay döndürür: move | again | retry | pass | three
  S.die=d;S.sixes=d===6?S.sixes+1:0;
  if(S.opts.three6&&S.sixes===3){next(S);return'three'}
  if(legal(S).length){S.phase='move';return'move'}
  if(d===6){S.tries=1;return'again'}
  if(S.tries>1){S.tries--;return'retry'}
  next(S);return'pass'}
function put1(S,t,i,l,n){S.players[t].pcs[i]=n;if(l.cap){const v=S.players[l.cap.q];v.pcs[l.cap.i]=-1;v.frz[l.cap.i]=0;v.shd[l.cap.i]=0}}
function targets(S){const t=S.turn,out=[],L=uz(S);if(!S.pick)return out;
  S.players.forEach((p,q)=>{if(q===t||mate(S,t,q))return;p.pcs.forEach((v,i)=>{if(v<0||v>=L)return;
    // yer değiştirme: yalnızca seni ileri götüren, kalkansız piyonlar
    if(S.pick.k==='yer'){const me=S.players[t],my=me.pcs[S.pick.i],b=(abs(p,v,L)-me.seat*10+L)%L;if(b>my&&!p.shd[i])out.push({q,i,from:v,to:(abs(me,my,L)-p.seat*10+L)%L,ben:b});return}
    if(S.pick.k==='buz'){if(!p.frz[i])out.push({q,i,from:v,to:v})}
    else if(v>=3&&!p.pcs.includes(v-3)&&!victim(S,q,v-3))out.push({q,i,from:v,to:v-3})})});return out}
function finish(S,r){const p=S.players[S.turn];
  if(p.pcs.every(v=>v>=uz(S))){r.done=true;S.rank.push(S.turn);const all=S.players.map((_,k)=>k);
    if(S.opts.team){const us=all.filter(k=>k===S.turn||mate(S,S.turn,k));if(us.every(k=>S.rank.includes(k))){S.rank=[...us,...all.filter(k=>!us.includes(k))];S.phase='over';return r}}
    else if(S.rank.length>=all.length-1){all.forEach(k=>S.rank.includes(k)||S.rank.push(k));S.phase='over';return r}
    next(S);return r}
  if(r.again){S.phase='roll';S.pick=null;S.tries=1}else next(S);return r}
function move(S,i,rand=Math.random){const m=S.phase==='move'&&legal(S).find(x=>x.i===i);if(!m)return null;S.kat=1;
  const t=S.turn,p=S.players[t];put1(S,t,i,m,m.to);
  const r={...m,again:S.die===6||!!(m.cap&&S.opts.bonus),done:false},tile=m.to<uz(S)&&S.tiles.find(x=>x.a===abs(p,m.to,uz(S)));
  if(!tile)return finish(S,r);r.tile=tile.k;
  if(tile.k==='kalkan')p.shd[i]=1;
  if(tile.k==='roket'){const o=[3,4,5].map(d=>({to:m.to+d,l:canLand(S,t,m.to+d)})).filter(x=>x.l);
    if(o.length){const b=o[Math.floor(rand()*o.length)];put1(S,t,i,b.l,b.to);r.boost={to:b.to,cap:b.l.cap};if(b.l.cap&&S.opts.bonus)r.again=true}}
  if(tile.k==='sandik'){const x=rand();if(x<.6)r.chest={k:'tl',n:10+5*Math.floor(rand()*5)};else if(x<.8){r.chest={k:'zar'};r.again=true}else{r.chest={k:'kalkan'};p.shd[i]=1}}
  if(tile.k==='cift'){r.again=true;S.kat=2}
  if(tile.k==='tuzak')for(let d=5;d;d--){const l=m.to-d>=0&&canLand(S,t,m.to-d);if(l&&!l.cap){p.pcs[i]=r.fall=m.to-d;break}}
  if(tile.k==='buz'||tile.k==='miknatis'||tile.k==='yer'){S.pick={k:tile.k,i,again:r.again};if(targets(S).length){S.phase='pick';return r}S.pick=null;r.none=true}
  return finish(S,r)}
function choose(S,q,i){const x=S.phase==='pick'&&targets(S).find(x=>x.q===q&&x.i===i);if(!x)return null;
  const k=S.pick.k,me=S.pick.i;if(k==='buz')S.players[q].frz[i]=1;else S.players[q].pcs[i]=x.to;if(k==='yer'){S.players[S.turn].pcs[me]=x.ben;x.me=me}
  return finish(S,{...x,k,again:S.pick.again,done:false})}
/** Yarışacak gerçek oyuncu kalmayınca kalanlar yoldaki ilerlemelerine göre sıralanır ve maç biter. */
function kapat(S){const tek=k=>S.players[k].pcs.reduce((a,v)=>a+v+1,0),top=k=>S.opts.team?S.players.reduce((a,_,q)=>a+(q===k||mate(S,k,q)?tek(q):0),0)*1000+(S.players[k].seat%2):tek(k);if(S.opts.team)S.rank=[];S.players.map((_,k)=>k).filter(k=>!S.rank.includes(k)).sort((a,b)=>top(b)-top(a)).forEach(k=>S.rank.push(k));S.phase='over';S.pick=null}
/** Arkasında 1-6 kare uzakta, gelip kırabilecek kaç rakip piyon var. */
function tehlike(S,t,n){const L=uz(S),p=S.players[t];if(n<0||n>=L||(S.opts.safe&&SAFE.includes(abs(p,n,L))))return 0;
  return S.players.reduce((s,o,q)=>q===t||mate(S,t,q)||S.rank.includes(q)?s:s+o.pcs.filter((v,i)=>{if(v<0||v>=L||o.frz[i])return false;const g=(abs(p,n,L)-abs(o,v,L)+L)%L;return g>0&&g<7&&v+g<L}).length,0)}
/* Bot zorluğu: 0 kolay (kırmayı çoğu zaman kaçırır), 1 orta (arada bir yanılır), 2 usta (hep en iyi hamle). Zar herkese aynı atılır. */
const YANIL=[.75,.35,0],sec1=(l,rand)=>l[Math.floor(rand()*l.length)];
function botTarget(S,zor=2,rand=Math.random){const l=targets(S);if(rand()<YANIL[zor])return sec1(l,rand);return l.sort((a,b)=>S.pick.k==='yer'?b.ben-a.ben:b.from-a.from)[0]}
function botPick(S,zor=2,rand=Math.random){const p=S.players[S.turn],L=uz(S);let l=legal(S);
  if(l.length>1&&rand()<YANIL[zor]){const k=l.filter(m=>!m.cap);if(!zor&&k.length)l=k;return sec1(l,rand).i}
  const kare=n=>n<L?S.tiles.find(x=>x.a===abs(p,n,L))?.k:null;
  return l.map(m=>({i:m.i,s:(m.cap?60+S.players[m.cap.q].pcs[m.cap.i]:0)+(m.from<0?40:0)+(m.to>=L&&m.from<L?35:0)+(kare(m.to)?kare(m.to)==='tuzak'?-22:18:0)+(m.from===0?8:0)+m.to/10+12*((m.from<0?0:tehlike(S,S.turn,m.from))-tehlike(S,S.turn,m.to))})).sort((a,b)=>b.s-a.s)[0].i}

/* ---------- güç kartları: herkesin maç başına bir kartı olur, bir kez kullanılır ---------- */
const yolda=(S,v)=>v>=0&&v<uz(S);
/** Dondurma kartının hedefi: kırılmamış, donmamış en ilerideki rakip piyon. */
function buzHedef(S){let b=null;S.players.forEach((p,q)=>{if(q!==S.turn&&!mate(S,S.turn,q))p.pcs.forEach((v,i)=>{if(yolda(S,v)&&!p.frz[i]&&(!b||v>b.v))b={q,i,v}})});return b}
function kartOlur(S){const p=S.players[S.turn],k=p.kart;if(!k)return false;if(k==='tekrar')return S.phase==='move';if(S.phase!=='roll')return false;
  return k==='cift'?S.kat===1:k==='kalkan'?p.pcs.some((v,i)=>yolda(S,v)&&!p.shd[i]):k==='buz'&&!!buzHedef(S)}
function kart(S){if(!kartOlur(S))return null;const p=S.players[S.turn],k=p.kart,r={kart:k};p.kart=null;
  if(k==='tekrar'){if(S.die===6)S.sixes=Math.max(0,S.sixes-1);S.phase='roll';S.tries=1}
  if(k==='cift')S.kat=2;if(k==='kalkan')p.pcs.forEach((v,i)=>{if(yolda(S,v))p.shd[i]=1});
  if(k==='buz'){const b=buzHedef(S);S.players[b.q].frz[b.i]=1;r.q=b.q;r.i=b.i}return r}
export const KART = { tekrar: ["Yeniden at", "Gelen zarı beğenmezsen bir kez daha atarsın.", "↻"], cift: ["Çift adım", "Zar atmadan önce kullan, gelen sayının iki katı gidersin.", "×2"], kalkan: ["Toplu kalkan", "Yoldaki bütün piyonların sıra sana dönene kadar kırılamaz.", "🛡"], buz: ["Dondur", "En öndeki rakip piyon bir tur oynayamaz.", "❄"] };

export { uz, tehlike, kart, kartOlur, abs, SAFE, newGame, mate, legal, roll, move, targets, choose, botTarget, botPick, tries, kapat };

/* ---------- market ve görevler ---------- */
export { CAT, ITEM, NADIR, nadir, urun } from "./urun.js";
/** Günlük görevler: [ad, kaç kez, TL] */
export const TASK = { kir: ["Rakip piyon kır", 3, 60], hedef: ["Hedefe piyon sok", 3, 50], oyna: ["Maç bitir", 1, 40], kazan: ["Maç kazan", 1, 80], alti: ["6 at", 5, 30], buz: ["Sürprizli maçta piyon dondur", 2, 50], sandik: ["Sürprizli maçta sandık aç", 2, 40] };
export const gorevler = (day) => { const n = Math.floor(Date.parse(day + "T00:00:00Z") / 864e5), k = Object.keys(TASK); return [k[n % 7], k[(n + 2) % 7], k[(n + 5) % 7]]; };
export const TL_BAS = 200, TL_SIRA = [50, 25, 10, 5], TL_BOT = [15, 5], TL_TAKIM = [40, 10];
export const EK = [["tries3", "Yolda piyonu olmayan, 6 için üç kez dener"], ["bonus", "Piyon kırana ek zar hakkı"], ["exit", "6 gelince piyon çıkarmak ve başlangıç karesini boşaltmak zorunlu"], ["must", "Kırma imkânı varsa kırmak zorunlu"], ["safe", "Yıldızlı karelerde piyon kırılamaz"]];
export const SOZ = ["Kızma birader!", "Eline sağlık", "Hadi, sıra sende", "Bol şans", "Bu sayılmaz!", "😂", "😡", "👏", "❄️", "🔥"];
/** Seviye adları ve gereken puan. Gerçek rakiple oynamak botla oynamaktan çok puan verir. */
export const SEVIYE = [["Çırak", 0], ["Kalfa", 150], ["Usta", 500], ["Büyük usta", 1200], ["Üstat", 2500], ["Efsane", 5000]], SEV_TL = 100;
export const seviye = (xp) => { const i = SEVIYE.findLastIndex((s) => xp >= s[1]), n = SEVIYE[i + 1]; return { i, ad: SEVIYE[i][0], xp, alt: SEVIYE[i][1], ust: n?.[1] ?? null, sonra: n?.[0] ?? null }; };
export const macXp = (gercek, kazandi, kir = 0) => (gercek ? 20 + (kazandi ? 30 : 0) + 3 * Math.min(10, kir) : 8 + (kazandi ? 8 : 0) + Math.min(10, kir));
/** Lig: yalnızca gerçek rakiple oynanan maçlar sayılır. Bir lige ilk kez çıkınca TL gelir, puan düşünce lig de düşer. */
export const LIG = [["Bronz", 0], ["Gümüş", 100], ["Altın", 250], ["Elmas", 500]], LIG_TL = [0, 150, 300, 600], LIG_KAZ = 20, LIG_KAY = 15;
export const lig = (p) => { const i = LIG.findLastIndex((x) => p >= x[1]), n = LIG[i + 1]; return { i, ad: LIG[i][0], p, alt: LIG[i][1], ust: n?.[1] ?? null, sonra: n?.[0] ?? null }; };
/** Gerçek oyuncular içindeki yere göre puan: baştaki artar, sondaki azalır, ortadakiler arada kalır. */
export const ligPuan = (yer, say, birinci) => (yer === 0 ? (birinci ? LIG_KAZ : LIG_KAZ / 2) : Math.round(LIG_KAZ - ((LIG_KAZ + LIG_KAY) * yer) / (say - 1)));
export const PIYON_AD = 14;
export const TUR_TL = [200, 100, 50];
export const SURE = 20_000, SURE_HIZ = 7000, SURE_SEC = 5000;
/** Ortalama maç süresi, dakika: kişi sayısı → piyon sayısı. */
export const DAKIKA = { 2: { 1: 2, 2: 4, 4: 12 }, 3: { 1: 3, 2: 8, 4: 25 }, 4: { 1: 5, 2: 13, 4: 40 }, 5: { 1: 10, 2: 24, 4: 68 }, 6: { 1: 11, 2: 30, 4: 85 } };
/** Bot seviyeleri, iddia tutarları ve bir masadaki en çok kişi. */
export const BOT_ZOR = ["Kolay", "Orta", "Usta"], IDDIA = [0, 25, 50, 100], KISI_EN = 6;
export const SEAT = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };
/** Bir olayın ekranda sürdüğü yaklaşık süre. Sunucu süreyi ve bot hamlesini buna göre başlatır. */
export function olaySure(e) {
  if (e.k === "zar") return 1250 + (e.r === "move" ? 200 : 1000);
  if (e.k === "kart") return 1500;
  if (e.k === "sec") return e.tip === "yer" ? 2100 : 1500;
  return 500 + (e.from < 0 ? 600 : (e.to - e.from) * 290) + (e.cap ? 1700 : 0) + (e.tile ? 1000 : 0) + (e.fall != null ? 700 : 0) + (e.boost ? 800 + (e.boost.cap ? 1700 : 0) : 0);
}
