// Kızma Birader kuralları. Aynı dosyayı sunucu hakem olarak, telefon ise yalnızca göstermek için kullanır.
// Konum: -1 ev, 0..L-1 yol (kendi başlangıcından itibaren), L..L+3 hedef. L: dört köşeli tahtada 40, altı köşeli tahtada 60.
// opts: mode 'klasik'|'surpriz', team 2'ye 2, quick tek piyon + ek kurallar
const uz=S=>S.L||40,abs=(p,n,L=40)=>(p.seat*10+n)%L;
const yolda=(S,v)=>v>=0&&v<uz(S);
const SAFE=[5,15,25,35,45,55],KINDS=['buz','kalkan','roket','miknatis','sandik','yer','cift','tuzak'];
function makeTiles(rand,safe,L=40){const T=L>40?[...KINDS,'buz','roket','sandik','cift']:KINDS;for(;;){const c=[];for(let k=0;k<600&&c.length<T.length;k++){const a=Math.floor(rand()*L);
    if(a%10===0||(safe&&SAFE.includes(a))||c.some(b=>Math.min((a-b+L)%L,(b-a+L)%L)<3))continue;c.push(a)}
  if(c.length===T.length)return c.map((a,i)=>({a,k:T[i]}))}}
function newGame(players,opts,first=0,rand=Math.random){
  const n=opts.quick?1:opts.tas===2?2:4,z=()=>Array(n).fill(0),L=players.length>4?60:40;
  const S={L,players:players.map(p=>({...p,pcs:n===2?[0,-1]:Array(n).fill(opts.quick?0:-1),frz:z(),shd:z()})),opts:{...opts},tiles:opts.mode==='surpriz'?makeTiles(rand,opts.safe,L):[],turn:first,phase:'roll',die:0,sixes:0,tries:1,kat:1,ek:0,rank:[],pick:null,ilk:first,tur:0,olayT:0,su:[],kapali:null,kopru:null,hz:null};
  if(opts.kral&&n>1)S.players.forEach(p=>{p.kral=Math.floor(rand()*n)});if(opts.hazine)hazineKoy(S,rand);S.tries=tries(S);return S}
const mate=(S,t,q)=>!!S.opts.team&&S.players[t].seat%2===S.players[q].seat%2;
function victim(S,t,n){const L=uz(S);if(n<0||n>=L)return null;const a=abs(S.players[t],n,L);
  for(let q=0;q<S.players.length;q++)if(q!==t)for(let i=0;i<S.players[q].pcs.length;i++){const v=S.players[q].pcs[i];if(v>=0&&v<L&&abs(S.players[q],v,L)===a)return{q,i}}
  return null}
// n karesine gelinebilir mi: false ya da {cap}
function canLand(S,t,n){if(n>uz(S)+3||S.players[t].pcs.includes(n)||kapaliMi(S,t,n))return false;const c=victim(S,t,n);
  if(c&&(mate(S,t,c.q)||S.players[c.q].shd[c.i]||(S.opts.safe&&SAFE.includes(abs(S.players[t],n,uz(S))))))return false;return{cap:c}}
function rawMoves(S,t,d){const p=S.players[t],out=[];
  p.pcs.forEach((v,i)=>{if(p.frz[i]||(v<0&&d!==6))return;let n=v<0?0:v+d*(S.kat||1)+(S.ek||0),l=canLand(S,t,n);if(!l&&v>=0&&S.ek){n-=S.ek;l=canLand(S,t,n)}if(l)out.push({i,from:v,to:n,cap:l.cap})});return out}
function legal(S,d=S.die){const t=S.turn,m=rawMoves(S,t,d),home=S.players[t].pcs.includes(-1);
  if(S.opts.exit&&home){const ex=m.filter(x=>x.from<0);if(ex.length)return ex;
    const st=m.filter(x=>x.from===0);if(st.length)return st}
  if(S.opts.must){const c=m.filter(x=>x.cap);if(c.length)return c}
  return m}
function tries(S){const pc=S.players[S.turn].pcs;
  if(!S.opts.tries3||pc.some(v=>v>=0&&v<uz(S)))return 1;
  for(let d=1;d<6;d++)if(rawMoves(S,S.turn,d).length)return 1;return 3}
function next(S){S.players[S.turn].frz.fill(0); // buz, sahibinin bir turu bitince erir
  // Kralı kırılan bir tur bekler. Sıra baştaki oyuncuya dönünce tur sayısı artar, geçici kareler eskir.
  for(;;){S.turn=(S.turn+1)%S.players.length;if(S.turn===S.ilk){S.tur=(S.tur||0)+1;if(S.kapali&&--S.kapali.kal<=0)S.kapali=null;if(S.kopru&&--S.kopru.kal<=0)S.kopru=null}
    if(S.rank.includes(S.turn))continue;const p=S.players[S.turn];if(p.bekle){p.bekle=0;p.frz.fill(0);continue}break}
  const sp=S.players[S.turn];sp.shd=sp.shd.map(v=>Math.max(0,v-1)); // kalkan, sıra sahibine dönünce biter; kabuk bir tur daha dayanır
  if(S.su?.length)S.su=S.su.filter(x=>x.t!==S.turn||--x.kal>0);S.ek=0;S.iki=0;
  S.sixes=0;S.phase='roll';S.pick=null;S.kat=1;S.tries=tries(S)}
function roll(S,d){ // olay döndürür: move | again | retry | pass | three
  S.die=d;S.iki=0;S.sixes=d===6?S.sixes+1:0;
  if(S.opts.three6&&S.sixes===3){next(S);return'three'}
  if(legal(S).length){S.phase='move';return'move'}
  if(d===6){S.tries=1;return'again'}
  if(S.tries>1){S.tries--;return'retry'}
  next(S);return'pass'}
function put1(S,t,i,l,n){S.players[t].pcs[i]=n;if(!l.cap)return;const c=l.cap,v=S.players[c.q],b=v.pcs[c.i];
  // Dokuz can: ilk kırılışta piyon evine dönmez, başlangıcına yakın boş bir kareye kaçar.
  if(v.yet==='dokuz'&&v.yetn>0)for(let n=Math.min(4,b-1);n>=0;n--)if(bos(S,c.q,n)){v.yetn--;v.pcs[c.i]=c.kac=n;if(S.hz&&S.hz.t===c.q&&S.hz.i===c.i){S.hz.t=t;S.hz.i=i;c.hz=1}return}
  v.pcs[c.i]=-1;v.frz[c.i]=0;v.shd[c.i]=0;if(v.kral===c.i&&!v.dus){v.dus=1;v.bekle=1;c.kral=1}
  if(S.hz&&S.hz.t===c.q&&S.hz.i===c.i){S.hz.t=t;S.hz.i=i;c.hz=1}}
function targets(S){const t=S.turn,out=[],L=uz(S);if(!S.pick)return out;
  S.players.forEach((p,q)=>{if(q===t||mate(S,t,q))return;p.pcs.forEach((v,i)=>{if(v<0||v>=L)return;
    // yer değiştirme: yalnızca seni ileri götüren, kalkansız piyonlar
    if(S.pick.k==='yer'){const me=S.players[t],my=me.pcs[S.pick.i],b=(abs(p,v,L)-me.seat*10+L)%L;if(b>my&&!p.shd[i])out.push({q,i,from:v,to:(abs(me,my,L)-p.seat*10+L)%L,ben:b});return}
    if(S.pick.k==='buz'){if(!p.frz[i])out.push({q,i,from:v,to:v})}
    else if(v>=3&&bos(S,q,v-3))out.push({q,i,from:v,to:v-3})})});return out}
function finish(S,r){const p=S.players[S.turn],hz=hazineBak(S);if(hz)r.hz=hz;
  if(S.hz&&S.hz.t===S.turn&&p.pcs[S.hz.i]>=uz(S)){r.teslim=true;p.hzn=(p.hzn||0)+1;const n=S.players.reduce((a,x,q)=>a+(q===S.turn||mate(S,S.turn,q)?x.hzn||0:0),0);if(n>=S.hz.hedef){kapat(S,S.turn);return r}hazineKoy(S,Math.random)}
  if(S.hz&&p.pcs.every(v=>v>=uz(S))){r.done=true;kapat(S,S.turn);return r}
  if(p.pcs.every(v=>v>=uz(S))){r.done=true;S.rank.push(S.turn);const all=S.players.map((_,k)=>k);
    if(S.opts.team){const us=all.filter(k=>k===S.turn||mate(S,S.turn,k));if(us.every(k=>S.rank.includes(k))){S.rank=[...us,...all.filter(k=>!us.includes(k))];S.phase='over';return r}}
    else if(S.rank.length>=all.length-1){all.forEach(k=>S.rank.includes(k)||S.rank.push(k));S.phase='over';return r}
    next(S);return r}
  if(r.again){S.phase='roll';S.pick=null;S.tries=1}else next(S);return r}
function move(S,i,rand=Math.random){const m=S.phase==='move'&&legal(S).find(x=>x.i===i);if(!m)return null;S.kat=1;
  const t=S.turn,p=S.players[t];put1(S,t,i,m,m.to);
  const r={...m,again:S.die===6||!!(m.cap&&((S.opts.bonus&&m.cap.kac==null)||m.cap.kral)),done:false},L=uz(S),at=m.to<L?abs(p,m.to,L):-1,tile=at>=0&&S.tiles.find(x=>x.a===at);S.ek=0;
  if(p.kral===i&&!p.dus&&!p.tac&&m.to>=L){p.tac=1;r.tac=true;r.again=true}
  const su=at>=0&&S.su?.find(x=>x.a===at&&x.t!==t&&!mate(S,t,x.t));if(su){S.su=S.su.filter(x=>x.t!==su.t);for(let d=3;d;d--)if(bos(S,t,m.to-d)){p.pcs[i]=r.kay=m.to-d;break}r.kay??=m.to;return finish(S,r)}
  if(S.kopru&&S.kopru.a===at){const n=m.to+((S.kopru.b-S.kopru.a+L)%L),l=n<L&&canLand(S,t,n);if(l){put1(S,t,i,l,n);r.gecit={to:n,cap:l.cap};if(l.cap&&((S.opts.bonus&&l.cap.kac==null)||l.cap.kral))r.again=true}return finish(S,r)}
  if(!tile)return finish(S,r);r.tile=tile.k;
  if(tile.k==='kalkan')p.shd[i]=1;
  if(tile.k==='roket'){const o=[3,4,5].map(d=>({to:m.to+d,l:canLand(S,t,m.to+d)})).filter(x=>x.l);
    if(o.length){const b=o[Math.floor(rand()*o.length)];put1(S,t,i,b.l,b.to);r.boost={to:b.to,cap:b.l.cap};if(b.l.cap&&((S.opts.bonus&&b.l.cap.kac==null)||b.l.cap.kral))r.again=true;if(p.kral===i&&!p.dus&&!p.tac&&b.to>=L){p.tac=1;r.tac=true;r.again=true}}}
  if(tile.k==='sandik'){const x=rand();if(x<.6)r.chest={k:'tl',n:10+5*Math.floor(rand()*5)};else if(x<.8){r.chest={k:'zar'};r.again=true}else{r.chest={k:'kalkan'};p.shd[i]=1}}
  if(tile.k==='cift'){r.again=true;S.kat=2}
  if(tile.k==='tuzak')for(let d=5;d;d--){const l=m.to-d>=0&&canLand(S,t,m.to-d);if(l&&!l.cap){p.pcs[i]=r.fall=m.to-d;break}}
  if(tile.k==='buz'||tile.k==='miknatis'||tile.k==='yer'){S.pick={k:tile.k,i,again:r.again};if(targets(S).length){S.phase='pick';return r}S.pick=null;r.none=true}
  return finish(S,r)}
function choose(S,q,i){const x=S.phase==='pick'&&targets(S).find(x=>x.q===q&&x.i===i);if(!x)return null;
  const k=S.pick.k,me=S.pick.i;if(k==='buz')S.players[q].frz[i]=1;else S.players[q].pcs[i]=x.to;if(k==='yer'){S.players[S.turn].pcs[me]=x.ben;x.me=me}
  return finish(S,{...x,k,again:S.pick.again,done:false})}
/** Yarışacak gerçek oyuncu kalmayınca kalanlar yoldaki ilerlemelerine göre sıralanır ve maç biter. */
function kapat(S,once=null){if(once!=null)S.rank=S.players.map((_,k)=>k).filter(k=>k===once||mate(S,once,k)).sort((a,b)=>(b===once)-(a===once));const tek=k=>S.players[k].pcs.reduce((a,v)=>a+v+1,0),top=k=>S.opts.team?S.players.reduce((a,_,q)=>a+(q===k||mate(S,k,q)?tek(q):0),0)*1000+(S.players[k].seat%2):tek(k);if(S.opts.team&&once==null)S.rank=[];S.players.map((_,k)=>k).filter(k=>!S.rank.includes(k)).sort((a,b)=>top(b)-top(a)).forEach(k=>S.rank.push(k));S.phase='over';S.pick=null}
/** Arkasında 1-6 kare uzakta, gelip kırabilecek kaç rakip piyon var. */
function tehlike(S,t,n){const L=uz(S),p=S.players[t];if(n<0||n>=L||(S.opts.safe&&SAFE.includes(abs(p,n,L))))return 0;
  return S.players.reduce((s,o,q)=>q===t||mate(S,t,q)||S.rank.includes(q)?s:s+o.pcs.filter((v,i)=>{if(v<0||v>=L||o.frz[i])return false;const g=(abs(p,n,L)-abs(o,v,L)+L)%L;return g>0&&g<7&&v+g<L}).length,0)}
/* Bot zorluğu: 0 kolay (kırmayı çoğu zaman kaçırır), 1 orta (arada bir yanılır), 2 usta (hep en iyi hamle). Zar herkese aynı atılır. */
const YANIL=[.75,.35,0],sec1=(l,rand)=>l[Math.floor(rand()*l.length)];
function botTarget(S,zor=2,rand=Math.random){const l=targets(S);if(rand()<YANIL[zor])return sec1(l,rand);return l.sort((a,b)=>S.pick.k==='yer'?b.ben-a.ben:b.from-a.from)[0]}
function botPick(S,zor=2,rand=Math.random){const p=S.players[S.turn],L=uz(S);let l=legal(S);
  if(l.length>1&&rand()<YANIL[zor]){const k=l.filter(m=>!m.cap);if(!zor&&k.length)l=k;return sec1(l,rand).i}
  const kare=n=>n<L?S.tiles.find(x=>x.a===abs(p,n,L))?.k:null;
  const hz=S.hz,ozel=m=>(hz?(hz.t==null&&m.to<L&&abs(p,m.to,L)===hz.a?55:0)+(hz.t===S.turn&&hz.i===m.i?14:0)+(m.cap&&hz.t===m.cap.q&&hz.i===m.cap.i?70:0):0)+(p.kral===m.i&&!p.dus&&!p.tac?12*(m.from<0?0:tehlike(S,S.turn,m.from))-10*tehlike(S,S.turn,m.to)+(m.to>=L?25:0):0)+(m.to<L&&S.kopru?.a===abs(p,m.to,L)?22:0)-(m.to<L&&S.su?.some(x=>x.a===abs(p,m.to,L)&&x.t!==S.turn)?15:0);
  return l.map(m=>({i:m.i,s:ozel(m)+(m.cap?60+S.players[m.cap.q].pcs[m.cap.i]:0)+(m.from<0?40:0)+(m.to>=L&&m.from<L?35:0)+(kare(m.to)?kare(m.to)==='tuzak'?-22:18:0)+(m.from===0?8:0)+m.to/10+12*((m.from<0?0:tehlike(S,S.turn,m.from))-tehlike(S,S.turn,m.to))})).sort((a,b)=>b.s-a.s)[0].i}

/* ---------- güç kartları: herkesin maç başına bir kartı olur, bir kez kullanılır ---------- */

/** Dondurma kartının hedefi: kırılmamış, donmamış en ilerideki rakip piyon. */
function buzHedef(S){let b=null;S.players.forEach((p,q)=>{if(q!==S.turn&&!mate(S,S.turn,q))p.pcs.forEach((v,i)=>{if(yolda(S,v)&&!p.frz[i]&&(!b||v>b.v))b={q,i,v}})});return b}
function kartOlur(S){const p=S.players[S.turn],k=p.kart;if(!k)return false;if(k==='tekrar')return S.phase==='move';if(S.phase!=='roll')return false;
  return k==='cift'?S.kat===1:k==='kalkan'?p.pcs.some((v,i)=>yolda(S,v)&&!p.shd[i]):k==='buz'&&!!buzHedef(S)}
function kart(S){if(!kartOlur(S))return null;const p=S.players[S.turn],k=p.kart,r={kart:k};p.kart=null;
  if(k==='tekrar'){if(S.die===6)S.sixes=Math.max(0,S.sixes-1);S.phase='roll';S.tries=1}
  if(k==='cift')S.kat=2;if(k==='kalkan')p.pcs.forEach((v,i)=>{if(yolda(S,v))p.shd[i]=1});
  if(k==='buz'){const b=buzHedef(S);S.players[b.q].frz[b.i]=1;r.q=b.q;r.i=b.i}return r}

/* ---------- geçici kareler ve hazine ---------- */
const kapaliMi=(S,t,n)=>!!S.kapali&&n>=0&&n<uz(S)&&abs(S.players[t],n,uz(S))===S.kapali.a;
/** Kimsenin olmadığı, kapalı olmayan yol karesi mi. */
const bos=(S,t,n)=>n>=0&&n<uz(S)&&!S.players[t].pcs.includes(n)&&!victim(S,t,n)&&!kapaliMi(S,t,n);
const dolu=(S,a)=>S.players.some(p=>p.pcs.some(v=>yolda(S,v)&&abs(p,v,uz(S))===a));
/** Sürpriz, başlangıç, hazine ya da geçici kare olmayan, boş bir yer. */
function bosKare(S,rand,ek=()=>true){const L=uz(S),l=[];for(let a=0;a<L;a++)if(a%10&&!S.tiles.some(x=>x.a===a)&&S.hz?.a!==a&&S.kapali?.a!==a&&S.kopru?.a!==a&&S.kopru?.b!==a&&!S.su?.some(x=>x.a===a)&&!dolu(S,a)&&ek(a))l.push(a);return l.length?l[Math.floor(rand()*l.length)]:null}
/** Sandık, kimsenin eve girmek üzere olduğu yere konmaz; kalabalık tahtada böyle yer yoksa rastgele konur. */
function hazineKoy(S,rand){const L=uz(S),N=S.players[0].pcs.length,uzak=a=>S.players.every(p=>(a-p.seat*10+L)%L<L-10),h=S.hz?.hedef??(N===4?2:1);S.hz=null;const a=bosKare(S,rand,uzak)??bosKare(S,rand);S.hz={a,t:null,i:null,hedef:h}}
/** Sahipsiz sandığın karesine gelen piyon onu alır. */
function hazineBak(S){const h=S.hz;if(!h||h.t!=null)return null;const L=uz(S);for(const q of [S.turn,...S.players.keys()]){const i=S.players[q].pcs.findIndex(v=>yolda(S,v)&&abs(S.players[q],v,L)===h.a);if(i>=0){h.t=q;h.i=i;h.a=null;return{t:q,i}}}return null}

/* ---------- canlı tahta: üç turda bir olay ---------- */
export const OLAY = { firtina: ["Fırtına", "Yoldaki piyonlar bir iki kare savrulur, kimse kırılmaz.", "#7fb8ff"], kopru: ["Köprü açıldı", "Köprünün başına gelen karşıya geçer, yolu kısalır. İki tur açık kalır.", "#ffc45a"], deprem: ["Deprem", "Bir kare iki tur kapanır, kimse orada duramaz.", "#ff7a4a"] };
export const OLAY_TUR = 3;
export const olayVar = (S) => !!S.opts.olay && S.phase === "roll" && S.turn === S.ilk && S.tur > 0 && S.tur % OLAY_TUR === 0 && S.olayT !== S.tur && S.sixes === 0;
export function olayYap(S, rand = Math.random) {
  S.olayT = S.tur; const L = uz(S), yol = S.players.flatMap((p, q) => p.pcs.flatMap((v, i) => (yolda(S, v) && !p.shd[i] ? [[q, i]] : []))), l = [...(yol.length ? ["firtina"] : []), ...(S.kopru ? [] : ["kopru"]), ...(S.kapali ? [] : ["deprem"])]; if (!l.length) return null; const tip = l[Math.floor(rand() * l.length)], e = { k: "olay", tip };
  if (tip === "firtina") { e.l = []; for (const [q, i] of yol.sort(() => rand() - .5)) { const p = S.players[q], v = p.pcs[i], d = [-2, -1, 1, 2].sort(() => rand() - .5).find((d) => bos(S, q, v + d) && !S.tiles.some((x) => x.a === abs(p, v + d, L)) && S.kopru?.a !== abs(p, v + d, L)); if (d) { p.pcs[i] = v + d; e.l.push({ q, i, from: v, to: v + d }); } } const h = hazineBak(S); if (h) e.hz = h; }
  if (tip === "kopru") { const a = bosKare(S, rand, (a) => [6, 7, 8].some((d) => (a + d) % 10 && !S.tiles.some((x) => x.a === (a + d) % L))); if (a == null) return null; const o = [6, 7, 8].map((d) => (a + d) % L).filter((b) => b % 10 && !S.tiles.some((x) => x.a === b) && S.kapali?.a !== b); if (!o.length) return null; S.kopru = { a, b: o[Math.floor(rand() * o.length)], kal: 2 }; Object.assign(e, { a, b: S.kopru.b }); }
  if (tip === "deprem") { const a = bosKare(S, rand); if (a == null) return null; S.kapali = { a, kal: 2 }; e.a = a; }
  return e;
}

/* ---------- piyon yetenekleri: herkesin maçta bir hakkı vardır, klasik piyonun da ---------- */
export const YET = {
  pence: ["Pençe", "Hemen arkandaki karede rakip varsa geri atılıp onu kırarsın. Zar atmadan sıra geçer.", "🐾"], dokuz: ["Dokuz can", "İlk kırılışında evine dönmezsin, başlangıcına yakın boş bir kareye kaçarsın. Kendiliğinden çalışır.", "♥"], kaygan: ["Islak zemin", "En öndeki piyonunun arkasına su dökersin. Basan rakip 3 kare geri kayar.", "💧"],
  depar: ["Depar", "Bu atışta piyonun 5 kare fazla gider.", "»"], kabuk: ["Kabuk", "En öndeki piyonun iki tur boyunca kırılamaz.", "⬢"], ugur: ["Uğur", "Zar iki kez atılır, büyük olan sayılır.", "☘"], ayaz: ["Ayaz", "Peşindeki en yakın rakip piyon bir tur donar.", "❄"], kukre: ["Kükreme", "Arkandaki 6 karede duran rakip piyonlar üçer kare geri kaçar.", "📢"],
};
const PIYON_YET = { klasik: "ugur", mantar: "depar", simit: "ugur", top: "depar", cay: "kaygan", tekerlek: "depar", fincan: "kaygan", lale: "ugur", nazar: "ugur", damacana: "kaygan", tup: "kukre", kardan: "ayaz", kedi: "dokuz", penguen: "ayaz", kaplum: "kabuk", gemi: "depar", baykus: "ugur", kule: "kabuk", kurt: "pence", aslan: "pence", hayalet: "dokuz", ahtapot: "kaygan", robot: "kabuk", roket: "depar", ufo: "ayaz", kristal: "kabuk", gezegen: "dokuz", ejder: "kukre", anka: "dokuz", tac: "kukre", kure: "ayaz", yurek: "dokuz", ucurtma: "depar", tavsan: "depar", kiraz: "ugur", dondurma: "ayaz", fener: "ugur", karpuz: "kaygan", palamut: "kabuk", kabak: "kukre", semsiye: "kabuk", cam: "ayaz" };
export const yetenek = (tas) => PIYON_YET[tas] ?? "ugur";
const onde = (S, t) => { const p = S.players[t]; let b = -1; p.pcs.forEach((v, i) => { if (yolda(S, v) && (b < 0 || v > p.pcs[b])) b = i; }); return b; };
/** Verilen oyuncunun piyonlarına arkadan en çok u kare uzaktaki rakip piyonlar, yakından uzağa. */
function pesinde(S, t, u) { const L = uz(S), me = S.players[t], l = []; S.players.forEach((p, q) => { if (q === t || mate(S, t, q)) return; p.pcs.forEach((v, i) => { if (!yolda(S, v)) return; const g = Math.min(...me.pcs.filter((x) => yolda(S, x)).map((x) => (abs(me, x, L) - abs(p, v, L) + L) % L || 99)); if (g <= u) l.push({ q, i, v, g }); }); }); return l.sort((a, b) => a.g - b.g); }
function penceHedef(S) { const t = S.turn, p = S.players[t]; let b = null; p.pcs.forEach((v, i) => { if (!yolda(S, v) || p.frz[i]) return; for (const d of [1]) { const l = v - d >= 0 && canLand(S, t, v - d); if (l?.cap && (!b || S.players[l.cap.q].pcs[l.cap.i] > b.s)) b = { i, from: v, to: v - d, cap: l.cap, s: S.players[l.cap.q].pcs[l.cap.i] }; } }); return b; }
const suKare = (S, t) => { const i = onde(S, t), p = S.players[t], L = uz(S); return i < 0 ? [] : [1, 2, 3].map((d) => p.pcs[i] - d).filter((n) => n >= 0).map((n) => abs(p, n, L)).filter((a) => a % 10 && !S.tiles.some((x) => x.a === a) && S.kapali?.a !== a && S.kopru?.a !== a && !dolu(S, a)); };
const kukreL = (S) => pesinde(S, S.turn, 6).filter((x) => !S.players[x.q].shd[x.i]).map((x) => ({ ...x, to: [x.v - 3, x.v - 2, x.v - 1].find((n) => bos(S, x.q, n)) })).filter((x) => x.to != null);
function yetOlur(S) {
  const p = S.players[S.turn], k = p.yet, i = onde(S, S.turn); if (!k || !(p.yetn > 0) || S.phase !== "roll" || k === "dokuz") return false;
  return k === "ugur" ? !S.iki : i < 0 ? false : k === "pence" ? !!penceHedef(S) : k === "kaygan" ? suKare(S, S.turn).length > 0 && !S.su.some((x) => x.t === S.turn) : k === "depar" ? !S.ek : k === "kabuk" ? !p.shd[i] : k === "ayaz" ? pesinde(S, S.turn, 12).some((x) => !S.players[x.q].frz[x.i]) : k === "kukre" && kukreL(S).length > 0;
}
function yetKullan(S) {
  if (!yetOlur(S)) return null; const t = S.turn, p = S.players[t], k = p.yet, r = { yet: k }; p.yetn--;
  if (k === "ugur") S.iki = 1; if (k === "depar") S.ek = 5; if (k === "kabuk") { r.i = onde(S, t); p.shd[r.i] = 2; }
  if (k === "kaygan") { r.su = suKare(S, t); S.su.push(...r.su.map((a) => ({ a, t, kal: 3 }))); }
  if (k === "ayaz") { const x = pesinde(S, t, 12).find((x) => !S.players[x.q].frz[x.i]); S.players[x.q].frz[x.i] = 1; r.q = x.q; r.i = x.i; }
  if (k === "kukre") { r.l = []; for (const x of kukreL(S).sort((a, b) => a.v - b.v)) { const n = [x.v - 3, x.v - 2, x.v - 1].find((n) => bos(S, x.q, n)); if (n != null) { S.players[x.q].pcs[x.i] = n; r.l.push({ q: x.q, i: x.i, from: x.v, to: n }); } } }
  if (k === "pence") { const x = penceHedef(S); put1(S, t, x.i, { cap: x.cap }, x.to); Object.assign(r, { i: x.i, from: x.from, to: x.to, cap: x.cap }); }
  const h = hazineBak(S); if (h) r.hz = h; if (k === "pence") next(S); return r;
}
/** Bot hakkını boşa harcamaz: işe yarayacağı anı bekler, kolay bot çoğu zaman unutur. */
function botYet(S, zor = 2, rand = Math.random) {
  if (!yetOlur(S) || rand() < [.7, .3, 0][zor]) return false; const p = S.players[S.turn], k = p.yet, i = onde(S, S.turn), ev = p.pcs.every((v) => !yolda(S, v));
  if (k === "pence" || k === "kukre") return true; if (k === "ugur") return ev || rand() < .12; if (k === "depar") return rand() < .25; return tehlike(S, S.turn, p.pcs[i]) > 0;
}
/** Kraliyet: kimin kralının hangisi olduğunu yalnızca sahibi bilir. Düşen ya da hedefe giren kral herkese açılır. */
export const gizle = (S, t) => (!S?.opts.kral || S.phase === "over" ? S : { ...S, players: S.players.map((p, q) => (q === t || p.dus || p.tac || p.kral == null ? p : { ...p, kral: null })) });
export const KART = { tekrar: ["Yeniden at", "Gelen zarı beğenmezsen bir kez daha atarsın.", "↻"], cift: ["Çift adım", "Zar atmadan önce kullan, gelen sayının iki katı gidersin.", "×2"], kalkan: ["Toplu kalkan", "Yoldaki bütün piyonların sıra sana dönene kadar kırılamaz.", "🛡"], buz: ["Dondur", "En öndeki rakip piyon bir tur oynayamaz.", "❄"] };

export { uz, tehlike, kart, kartOlur, yetOlur, yetKullan, botYet, bos, canLand, abs, SAFE, newGame, mate, legal, roll, move, targets, choose, botTarget, botPick, tries, kapat };

/* ---------- market ve görevler ---------- */
export { CAT, ITEM, NADIR, nadir, urun } from "./urun.js";
/** Günlük görevler: [ad, kaç kez, TL] */
export const TASK = { kir: ["Rakip piyon kır", 3, 60], hedef: ["Hedefe piyon sok", 3, 50], oyna: ["Maç bitir", 1, 40], kazan: ["Maç kazan", 1, 80], alti: ["6 at", 5, 30], buz: ["Sürprizli maçta piyon dondur", 2, 50], sandik: ["Sürprizli maçta sandık aç", 2, 40] };
export const gorevler = (day) => { const n = Math.floor(Date.parse(day + "T00:00:00Z") / 864e5), k = Object.keys(TASK); return [k[n % 7], k[(n + 2) % 7], k[(n + 5) % 7]]; };
export const TL_BAS = 200, TL_SIRA = [50, 25, 10, 5], TL_BOT = [15, 5], TL_TAKIM = [40, 10];
export const EK = [["tries3", "Yolda piyonu olmayan, 6 için üç kez dener"], ["bonus", "Piyon kırana ek zar hakkı"], ["exit", "6 gelince piyon çıkarmak ve başlangıç karesini boşaltmak zorunlu"], ["must", "Kırma imkânı varsa kırmak zorunlu"], ["safe", "Yıldızlı karelerde piyon kırılamaz"]];
/** Kırma anında söylenen hazır laflar: kıran ve kırılan için ayrı. [kod, söz] */
export const LAF = { kir: [["gecmis", "Geçmiş olsun"], ["yol", "Eve kadar yolun var"], ["taksi", "Taksi çağırayım mı?"], ["selam", "Evdekilere selam söyle"], ["cay", "Bir çay iç, geri gel"], ["yine", "Yine bekleriz"]], kiril: [["hesap", "Bunun hesabı sorulur"], ["gor", "Görüşeceğiz"], ["sans", "Şans işte"], ["don", "Hemen dönüyorum"]] };
export const LAF_SURE = 9000, KRAL_TL = 15, SANDIK_TL = 25;
/** Özel modlar: [ayar, ad, açıklama] */
export const MOD = [["yet", "Piyon yetenekleri", "Her piyonun maçta bir kez kullanılan bir gücü olur."], ["kral", "Kraliyet", "Bir piyonun gizlice kral. Kralı kırılan bir tur bekler, kıran bir zar daha atar."], ["olay", "Canlı tahta", "Üç turda bir fırtına, köprü ya da deprem çıkar."], ["hazine", "Hazine avı", "Sandığı al, kırılmadan evine götür, maçı kazan."]];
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
  const kr = (c) => (c ? 1700 + (c.kral ? 900 : 0) + (c.hz ? 500 : 0) : 0), hz = (e.hz ? 900 : 0) + (e.teslim ? 1400 : 0);
  if (e.k === "yet") return 1500 + (e.from != null ? 700 : 0) + kr(e.cap) + hz;
  if (e.k === "olay") return 2800 + hz;
  if (e.k === "sec") return e.tip === "yer" ? 2100 : 1500;
  return 500 + hz + (e.tac ? 700 : 0) + (e.kay != null ? 1300 : 0) + (e.gecit ? 1500 + kr(e.gecit.cap) : 0) + (e.from < 0 ? 600 : (e.to - e.from) * 290) + kr(e.cap) + (e.tile ? 1000 : 0) + (e.fall != null ? 700 : 0) + (e.boost ? 800 + kr(e.boost.cap) : 0);
}
