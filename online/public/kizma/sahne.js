// Üç boyutlu tahta. Kuralları bilmez: sunucudan gelen olayı canlandırır, sonra gelen durumu gösterir.
import { SAFE, abs, legal, newGame, targets } from "/kizma/motor.js";
import { SND, bell, hiss, knock, on, saatA, sesAkisi, tone } from "/kizma/sesler.js";
const T = window.THREE, $ = (i) => document.getElementById(i);
export const COL = [["Kırmızı", "#c4142c"], ["Mavi", "#1c6fe0"], ["Yeşil", "#0d8a4a"], ["Sarı", "#eaa60f"]];
export const SUR = { buz: ["Buz", "#2a8fe0", "5 saniyede bir rakip piyonu seç. O piyon, sahibinin bir turunda oynayamaz; diğerleri oynar."], kalkan: ["Kalkan", "#c08a14", "Piyonun, sıra sana dönene kadar kırılamaz."], roket: ["Roket", "#cf3a1f", "Piyonun 3-5 kare ileri fırlar."], miknatis: ["Mıknatıs", "#8a35c4", "Seçtiğin rakip piyon 3 kare geri gelir."], sandik: ["Sandık", "#8a531f", "İçinden TL, ek zar ya da kalkan çıkar."], yer: ["Yer değiştir", "#0f9a8a", "Önündeki bir rakip piyonu seç, onunla yer değiştir."], cift: ["Çift zar", "#d0488a", "Bir daha atarsın, gelen sayının iki katı gidersin."], tuzak: ["Tuzak", "#39414f", "Piyonun 5 kareye kadar geri düşer."] };
const rr1 = (a) => (Math.random() - .5) * a, AZ = matchMedia("(prefers-reduced-motion:reduce)").matches, TEL = matchMedia("(pointer:coarse)").matches;

/* ---- yerleşim: tahta birimi = 1 kare, merkez (0,0). Kendi rengin hep sağ altta durur. ---- */
let DON = 0;
const rot=(x,y,k)=>{while(k--)[x,y]=[10-y,x];return[x,y]};
const ARM=[[0,4],[1,4],[2,4],[3,4],[4,4],[4,3],[4,2],[4,1],[4,0],[5,0]];
const TR=[0,1,2,3].flatMap(k=>ARM.map(([x,y])=>rot(x,y,k)));
const TRAY=[[1.25,1.15],[8.75,1.15],[8.75,8.2],[1.25,8.2]],HO=[[-.62,-.62],[.62,-.62],[-.62,.62],[.62,.62]];
const yon = (seat) => (seat + DON) % 4, yol = (a) => TR[(a + DON * 10) % 40];
const cell = (seat, i, v) => { const s = yon(seat), [x, y] = v < 0 ? [TRAY[s][0] + HO[i][0], TRAY[s][1] + HO[i][1]] : v < 40 ? TR[(s * 10 + v) % 40] : rot(v - 39, 5, s); return [x - 5, y - 5]; };

/* ---- durum ---- */
let R, scene, cam, die, spot, glow, flash, movers, pawns = [], marks = [], nameCv, nameTex, anims = [], dirty = true, S = null, oy = [], ben = -1, tahta = "kraliyet", gen = 0, busy = false, hedef = null, bakis = "lobi", boltM = null;
const lin = (h) => new T.Color(h).convertSRGBToLinear(), init = {};
const anim = (ms, f, kal) => new Promise((r) => anims.push({ s: performance.now(), d: Math.max(1, ms), f, r, kal })), ease = (t) => 1 - (1 - t) ** 3, smooth = (t) => t * t * (3 - 2 * t), wait = (ms) => anim(ms, () => {});

/* ---- 1-2. model yardımcıları ve üretilen dokular ---- */
function wood(w,h,base,dark,n,a){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle=base;g.fillRect(0,0,w,h);
  g.strokeStyle=dark;for(let i=0;i<n;i++){const y=Math.random()*h,A=4+Math.random()*14,f=1+Math.random()*1.5,p=Math.random()*7;g.globalAlpha=a*Math.random();g.lineWidth=.6+Math.random()*2.6;g.beginPath();for(let x=0;x<=w;x+=16)g.lineTo(x,y+A*Math.sin(x/w*6.283*f+p)+3*Math.sin(x/90+i));g.stroke()}
  g.globalAlpha=1;return c}
function tex(c,rep){const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=8;if(rep){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rep,rep)}return t}
function rr(w,h,r){const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s}
function frame(w,h,t,d,mat,r=.15,b=.04){const s=rr(w,h,r);s.holes.push(rr(w-2*t,h-2*t,Math.max(.02,r-t/2)));const g=new T.ExtrudeGeometry(s,{depth:d,bevelSize:b,bevelThickness:b,bevelSegments:4,curveSegments:8});g.rotateX(-Math.PI/2);const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;return m}
function marble(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle='#e9e5de';g.fillRect(0,0,w,h);
  for(let i=0;i<70;i++){let x=Math.random()*w,y=Math.random()*h,a=.6+rr1(.7);g.globalAlpha=.04+Math.random()*.16;g.strokeStyle=i%4?'#7d7a78':'#a58a62';g.lineWidth=1+Math.random()*7;g.beginPath();g.moveTo(x,y);for(let j=0;j<60;j++){a+=rr1(.5);x+=Math.cos(a)*w/50;y+=Math.sin(a)*h/50;g.lineTo(x,y)}g.stroke()}g.globalAlpha=1;return c}
const cv = (n) => { const c = document.createElement("canvas"); c.width = c.height = n; return c; };
/** Kraliyet tahtası: koyu mavi cila üstünde ince damask deseni. */
function royal(n, h) {
  const c = cv(n), g = c.getContext("2d"), q = g.createRadialGradient(n * .5, n * .5, n * .05, n * .5, n * .5, n * .75); q.addColorStop(0, h ? "#777" : "#2347b4"); q.addColorStop(.55, h ? "#777" : "#142f86"); q.addColorStop(1, h ? "#777" : "#0a1a54"); g.fillStyle = q; g.fillRect(0, 0, n, n);
  const u = n / 14, P = new Path2D("M0-.44C.1-.3.3-.3.3-.1.3.04.16.08.08 0 .1.16.05.3 0 .44-.05.3-.1.16-.08 0-.16.08-.3.04-.3-.1-.3-.3-.1-.3 0-.44ZM0-.3C.05-.2.12-.18.12-.1.08-.04 0-.06 0-.14 0-.06-.08-.04-.12-.1-.12-.18-.05-.2 0-.3Z");
  for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) { g.save(); g.translate((x + (y % 2) / 2) * u, y * u); g.scale(u * 1.15, u * 1.15); g.fillStyle = h ? "#9a9a9a" : "#6f9bff"; g.globalAlpha = h ? 1 : .085 + Math.random() * .03; g.fill(P, "evenodd"); g.restore(); }
  g.globalAlpha = 1; for (let i = 0; i < n * 6; i++) { g.fillStyle = Math.random() < .5 ? "#fff" : "#000"; g.globalAlpha = .03; g.fillRect(Math.random() * n, Math.random() * n, 1 + Math.random() * 2, 1); } g.globalAlpha = 1; return c;
}
/** 3. kabartma: yükseklik resminden normal haritası çıkarır. */
function normal(c, k = 2) {
  const w = c.width, h = c.height, s = c.getContext("2d").getImageData(0, 0, w, h).data, o = cv(w), g = o.getContext("2d"), d = g.createImageData(w, h), H = (x, y) => s[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (H(x - 1, y) - H(x + 1, y)) * k, b = (H(x, y - 1) - H(x, y + 1)) * -k, l = 1 / Math.hypot(a, b, 1), i = (y * w + x) * 4; d.data[i] = (a * l * .5 + .5) * 255; d.data[i + 1] = (b * l * .5 + .5) * 255; d.data[i + 2] = (l * .5 + .5) * 255; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); const t = new T.CanvasTexture(o); t.anisotropy = 8; return t;
}
/** Kahvehane tahtası: ceviz üstüne sekiz köşeli yıldız kakma. */
function kakma(n) {
  const c = wood(n, n, "#7a4522", "#3a1b0a", 900, .5), g = c.getContext("2d"), u = n / 9; for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) { g.save(); g.translate((x + .5) * u, (y + .5) * u); g.globalAlpha = .34; g.fillStyle = (x + y) % 2 ? "#c98d4e" : "#4a2310"; for (let k = 0; k < 2; k++) { g.fillRect(-u * .3, -u * .3, u * .6, u * .6); g.rotate(Math.PI / 4); } g.globalAlpha = .5; g.fillStyle = (x + y) % 2 ? "#4a2310" : "#c98d4e"; g.beginPath(); g.arc(0, 0, u * .13, 0, 7); g.fill(); g.restore(); } return c;
}
/** Sahil tahtası: kumdan turkuaza inen kıyı, köpüklü dalga çizgileri. */
function dalga(n) {
  const c = cv(n), g = c.getContext("2d"), q = g.createLinearGradient(0, 0, 0, n); [["#0e7fa8", 0], ["#18a3bd", .45], ["#4cc7c9", .7], ["#a9dfcb", .82], ["#e9d5a2", .9], ["#dcc08a", 1]].forEach(([k, o]) => q.addColorStop(o, k)); g.fillStyle = q; g.fillRect(0, 0, n, n); g.lineCap = "round";
  for (let r = 0; r < 26; r++) { const y0 = r / 26 * n * .88; g.strokeStyle = "#fff"; g.globalAlpha = .1 + .22 * (r / 26); g.lineWidth = 3 + r * .28; g.beginPath(); for (let x = 0; x <= n; x += 16) g.lineTo(x, y0 + Math.sin(x / n * 6.283 * 5 + r * 1.3) * 13 + Math.sin(x / n * 6.283 * 2 + r * .7) * 16); g.stroke(); }
  for (let i = 0; i < 9000; i++) { g.globalAlpha = .16; g.fillStyle = Math.random() < .5 ? "#8a6a3c" : "#fff"; g.fillRect(Math.random() * n, n * (.86 + Math.random() * .14), 3, 3); } g.globalAlpha = 1; return c;
}
/** Yılbaşı tahtası: koyu kırmızı, kar taneleri. */
function karli(n) {
  const c = cv(n), g = c.getContext("2d"), q = g.createRadialGradient(n / 2, n / 2, n * .05, n / 2, n / 2, n * .75); q.addColorStop(0, "#c41e33"); q.addColorStop(.6, "#96101f"); q.addColorStop(1, "#5a0712"); g.fillStyle = q; g.fillRect(0, 0, n, n); g.strokeStyle = "#ffe9e0"; g.lineCap = "round"; const u = n / 9;
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) { g.save(); g.translate((x + (y % 2) / 2) * u, y * u); g.rotate((x * 7 + y * 3) % 5 / 5); const r = u * (.24 + (x * 5 + y * 3) % 4 * .04); g.globalAlpha = .17; g.lineWidth = u * .022; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); g.moveTo(-r * .28, -r * .85); g.lineTo(0, -r * .58); g.lineTo(r * .28, -r * .85); g.moveTo(-r * .2, -r * .5); g.lineTo(0, -r * .3); g.lineTo(r * .2, -r * .5); g.stroke(); g.rotate(Math.PI / 3); } g.restore(); } return c;
}
const small = (c, n) => { const o = cv(n); o.getContext("2d").drawImage(c, 0, 0, n, n); return o; };
/* zemin, çizgi, yazı, altının parlaklığı, cila yansıması */
const BOARD = { kraliyet: [() => royal(2048), "#0a1440", "#ffe3a0", "#e9bd5a", .34], ahsap: [() => wood(2048, 2048, "#c99a5c", "#6e3d16", 900, .5), "#4a2812", "#2a1307", "#b8863b", .1], mermer: [() => marble(2048, 2048), "#5c5148", "#2b2623", "#c79a48", .26], abanoz: [() => wood(2048, 2048, "#33221a", "#0a0503", 900, .55), "#c08d44", "#f1dcae", "#d8a850", .22],
  kahve: [() => kakma(2048), "#2c1509", "#ffe9bd", "#d9a24a", .14], sahil: [() => dalga(2048), "#0c5a74", "#06303f", "#fff1c4", .3], yilbasi: [() => karli(2048), "#4a0713", "#fff3da", "#ecc46a", .26] }, bc = {};
const boardCv = (k) => bc[k] || (bc[k] = BOARD[k][0]());
/** Tahtadaki bütün çizimler. tur: renk, yükseklik (h) ya da metal haritası (m). */
function cizim(g, n, tur) {
  const U = n / 11.5, B = BOARD[tahta], altin = tur === "h" ? "#fff" : tur === "m" ? "#0040ff" : B[3], koyu = tur === "h" ? "#111" : tur === "m" ? "#00a000" : B[1];
  const kare = (a, w, c) => { g.strokeStyle = c; g.lineWidth = U * w; g.strokeRect(U * a, U * a, n - 2 * U * a, n - 2 * U * a); }; kare(.16, .07, koyu); kare(.26, .035, altin); kare(.36, .014, altin);
  g.lineJoin = "round"; for (const [w, c] of [[.16, koyu], [.075, altin]]) { g.strokeStyle = c; g.lineWidth = U * w; g.beginPath(); TR.forEach(([x, y]) => g.lineTo((x + .75) * U, (y + .75) * U)); g.closePath(); g.stroke(); }
  // ortada altın kakma
  g.save(); g.translate(n / 2, n / 2); g.lineWidth = U * .03; for (const r of [.62, .69]) { g.beginPath(); g.arc(0, 0, U * r, 0, 7); g.stroke(); } g.restore();
}
const DICE={fildisi:['#fbf3e0','#d8c6a2','#4d3527','#120904',{roughness:.3,clearcoat:.8}],altin:['#e2a93a','#9a6a10','#3a2200','#120800',{metalness:1,roughness:.22,clearcoat:.6}],zumrut:['#0c8a52','#064a2c','#fffaf0','#efe2b8',{roughness:.12,clearcoat:1}],buz:['#bfe6fa','#eefaff','#1c5f96','#0a2f55',{roughness:.08,clearcoat:1,transparent:true,opacity:.86}]};
function dieMats(sk){const D=DICE[sk],A3=[.27,.5,.73],at={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
  return[2,5,1,6,3,4].map(n=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle=D[0];x.fillRect(0,0,256,256);if(sk==='buz'){x.strokeStyle='#fff';for(let i=0;i<14;i++){x.globalAlpha=.3;x.lineWidth=1+Math.random()*3;x.beginPath();x.moveTo(Math.random()*256,Math.random()*256);x.lineTo(Math.random()*256,Math.random()*256);x.stroke()}x.globalAlpha=1}
    at[n].forEach(k=>{const a=A3[k%3]*256,b=A3[k/3|0]*256;x.fillStyle=D[1];x.beginPath();x.arc(a,b+2,27,0,7);x.fill();const z=x.createRadialGradient(a,b+9,2,a,b,25);z.addColorStop(0,D[2]);z.addColorStop(1,D[3]);x.fillStyle=z;x.beginPath();x.arc(a,b,24,0,7);x.fill()});
    return new T.MeshPhysicalMaterial({map:tex(c),clearcoatRoughness:.12,envMapIntensity:.8,...D[4]})})}
function dieMesh(){const g=new T.BoxGeometry(1,1,1,10,10,10),P=g.attributes.position,N=g.attributes.normal,r=.17,v=new T.Vector3,q=new T.Vector3;
  for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i);q.copy(v).clampScalar(-.5+r,.5-r);v.sub(q).normalize();N.setXYZ(i,v.x,v.y,v.z);q.addScaledVector(v,r);P.setXYZ(i,q.x,q.y,q.z)}
  const m=new T.Mesh(g,dieMats('fildisi'));m.sk='fildisi';m.scale.setScalar(1);m.castShadow=true;return m}
const FACE={2:[1,0,0],5:[-1,0,0],1:[0,1,0],6:[0,-1,0],3:[0,0,1],4:[0,0,-1]};
function faceQ(n,yaw=.2){return new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw).multiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(...FACE[n]),new T.Vector3(0,1,0)))}
function setDie(n){die.quaternion.copy(faceQ(n));die.position.set(0,.53,0);dirty=true}

function names() {
  const g = nameCv.getContext("2d"), n = 2048, U = n / 11.5; g.drawImage(boardCv(tahta), 0, 0); cizim(g, n, "r"); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = BOARD[tahta][2]; g.shadowColor = "#000a"; g.shadowBlur = ["ahsap", "mermer", "sahil"].includes(tahta) ? 0 : 14;
  S?.players.forEach((p, t) => { const [x, y] = TRAY[yon(p.seat)]; g.font = `${U * .46}px "Paytone One",Rubik,sans-serif`; g.fillText(oy[t]?.ad ?? "", (x + .75) * U, (y + 1.8 + .75) * U, U * 3); }); g.shadowBlur = 0; nameTex.needsUpdate = true; dirty = true;
}
/** Tahta değişince renk, kabartma, metal ve cila birlikte değişir. */
function tahtaGiy(k) {
  if (init.tahta === k) return; init.tahta = k; tahta = k; const h = k === "kraliyet" ? royal(1024, true) : small(boardCv(k), 1024), g = h.getContext("2d"); cizim(g, 1024, "h"); const m = cv(1024), q = m.getContext("2d"); q.fillStyle = { kraliyet: "#005c00", ahsap: "#009000", mermer: "#004400", abanoz: "#006000", kahve: "#008000", sahil: "#005800", yilbasi: "#005c00" }[k]; q.fillRect(0, 0, 1024, 1024); cizim(q, 1024, "m");
  const M = init.ust, t = new T.CanvasTexture(m); M.normalMap?.dispose(); M.metalnessMap?.dispose(); M.normalMap = normal(h, k === "kraliyet" ? 1.4 : 1); M.normalScale.set(.55, .55); M.metalnessMap = M.roughnessMap = t; M.needsUpdate = true; init.yanGuc.value = !kalite ? 0 : TEL ? BOARD[k][4] * .9 : BOARD[k][4];
}

/* ---- 7. parçacıklar ---- */
const PS=[];
function pool(add,N=1100){const g=new T.BufferGeometry,A={};for(const[k,n]of[['position',3],['color',3],['size',1],['alpha',1]]){A[k]=new T.BufferAttribute(new Float32Array(N*n),n);g.setAttribute(k,A[k])}
  const m=new T.ShaderMaterial({uniforms:{s:{value:1}},transparent:true,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,vertexShader:'attribute float size;attribute float alpha;attribute vec3 color;varying vec4 c;uniform float s;void main(){c=vec4(color,alpha);vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=size*s/-p.z;gl_Position=projectionMatrix*p;}',
    fragmentShader:'varying vec4 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c.rgb,c.a*smoothstep(.5,.05,d));}'});
  const o=new T.Points(g,m);o.frustumCulled=false;scene.add(o);const p={o,A,N,L:[]};PS.push(p);return p}
function emit(add,x,y,z,v,life,s0,s1,c0,c1,g=0,a=1){const p=PS[add?0:1];if(p.L.length>=p.N)p.L.shift();p.L.push({x,y,z,v,life,t:0,s0,s1,c0:new T.Color(c0),c1:new T.Color(c1),g,a})}
function tick(dt){for(const p of PS){if(!p.L.length&&!p.was)continue;p.L=p.L.filter(q=>(q.t+=dt)<q.life);
    p.L.forEach((q,i)=>{const k=q.t/q.life;q.v[1]-=q.g*dt;q.x+=q.v[0]*dt;q.y+=q.v[1]*dt;q.z+=q.v[2]*dt;if(q.g>0&&q.y<.05){q.y=.05;q.v[1]*=-.3}
      p.A.position.setXYZ(i,q.x,q.y,q.z);p.A.color.setXYZ(i,q.c0.r+(q.c1.r-q.c0.r)*k,q.c0.g+(q.c1.g-q.c0.g)*k,q.c0.b+(q.c1.b-q.c0.b)*k);p.A.size.setX(i,q.s0+(q.s1-q.s0)*k);p.A.alpha.setX(i,q.a*(1-k)*Math.min(1,k*8+.2))});
    p.o.geometry.setDrawRange(0,p.L.length);for(const k in p.A)p.A[k].needsUpdate=true;p.was=p.L.length;dirty=true}}

function trail(kind,x,y,z){if(kind==='alev')for(let i=0;i<4;i++)emit(1,x+rr1(.3),y+.12+Math.random()*.3,z+rr1(.3),[rr1(.5),.9+Math.random()*1.3,rr1(.5)],.45+Math.random()*.35,.62,.08,i%2?'#ffb030':'#ff5a10','#a01000',0,.75);
  if(kind==='buz')for(let i=0;i<3;i++)emit(i?1:0,x+rr1(.45),y+.1+Math.random()*.5,z+rr1(.45),[rr1(.6),.25+rr1(.5),rr1(.6)],.8+Math.random()*.6,i?.17:.4,i?.05:.7,i?'#d8f6ff':'#cfeaf7','#6cc4f2',0,i?1:.28);
  if(kind==='duman')for(let i=0;i<2;i++)emit(0,x+rr1(.25),y+.15,z+rr1(.25),[rr1(.35),.5+Math.random()*.5,rr1(.35)],1+Math.random()*.6,.4,1.25,'#d9d3cb','#8d8780',0,.34);
  if(kind==='gokkusagi')['#ff2a2a','#ff9a1a','#ffe92a','#30d84a','#2aa0ff','#8a48ff'].forEach((c,i)=>emit(1,x,y+.95-i*.14,z,[0,0,0],1.1,.24,.15,c,c,0,.62))}
function sparkle(x,z,c0='#ffd98a',c1='#ff7a1a',n=80,y=.5,sp=5){for(let i=0;i<n;i++)emit(1,x,y,z,[rr1(sp),1.5+Math.random()*sp*.8,rr1(sp)],.6+Math.random()*.6,.2,.04,c0,c1,9)}
function flare(x,z,c='#ffb45a',k=5,ms=700){flash.color.copy(lin(c));flash.position.set(x,1.4,z);return anim(ms,t=>flash.intensity=k*(1-t))}
function bolt(x,z){const p=[];for(let i=0;i<=12;i++){const k=i/12;p.push(new T.Vector3(x+rr1(1.5)*k,.1+k*9,z+rr1(1.5)*k-k*2))}
  boltM=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p,false,'catmullrom',0),60,.055,6),new T.MeshBasicMaterial({color:0xdcecff,transparent:true,toneMapped:false}));scene.add(boltM);const b=boltM;
  if(on())hiss(300,.4,1.3,saatA(),.18,.004),hiss(1800,.5,.6,saatA(),.12,.002);flare(x,z,'#9cc8ff',14,600);sparkle(x,z,'#ffffff','#5aa0ff',90);
  return anim(520,t=>{b.material.opacity=(t<.15||(t>.25&&t<.45)||(t>.55&&t<.7))?1:.12*(1-t)}).then(()=>{scene.remove(b);b.geometry.dispose();dirty=true})}
async function party(kaz){const g=gen,fire=kaz==='havai',C=[['#ff5a4a','#ff1a5a'],['#6ac8ff','#2a50ff'],['#ffe27a','#ff9a1a'],['#8aff9a','#1ac050'],['#ff9af0','#a030ff']];
  for(let k=0;k<(fire?9:6);k++){if(g!==gen)return;const x=rr1(9),z=rr1(8)-1;
    if(fire){const y=2.6+Math.random()*2,c=C[k%5];for(let i=0;i<95;i++){const a=Math.random()*6.283,b=Math.acos(2*Math.random()-1),s=3.2+Math.random()*.7;emit(1,x,y,z,[s*Math.sin(b)*Math.cos(a),s*Math.cos(b),s*Math.sin(b)*Math.sin(a)],.9+Math.random()*.5,.24,.05,c[0],c[1],2)}flare(x,z,c[0],7,500);if(on())hiss(500,.5,.8,saatA(),.17,.003)}
    else for(let i=0;i<50;i++)emit(1,rr1(11),4+Math.random()*3,rr1(11),[rr1(1),-1,rr1(1)],1.3+Math.random()*.7,.16,.08,'#ffe9a8','#d9901a',2);
    await new Promise(r=>setTimeout(r,330))}}

/* ---- piyonlar ve sürpriz kareler ---- */
function badge(k){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),q=g.createRadialGradient(100,80,10,128,128,135);q.addColorStop(0,'#fff');q.addColorStop(.22,SUR[k][1]);q.addColorStop(1,'#120a06');g.fillStyle=SUR[k][1];g.fillRect(0,0,256,256);g.globalAlpha=.55;g.fillStyle=q;g.fillRect(0,0,256,256);g.globalAlpha=1;
  g.translate(128,128);g.strokeStyle=g.fillStyle='#fff';g.lineWidth=15;g.lineCap=g.lineJoin='round';const P=s=>new Path2D(s);
  if(k==='buz')for(let i=0;i<6;i++){g.stroke(P('M0 0V-84M-23-72 0-49 23-72'));g.rotate(Math.PI/3)}
  if(k==='kalkan')g.fill(P('M0-86C24-66 48-60 68-60 72 6 48 58 0 88-48 58-72 6-68-60-48-60-24-66 0-86Z')),g.fillStyle=SUR[k][1],g.fill(P('M0-58C18-45 32-41 46-40 48 6 32 38 0 60Z'));
  if(k==='roket'){g.rotate(.7);g.fill(P('M0-94C34-60 36-12 26 34H-26C-36-12-34-60 0-94ZM-32 0-58 46-30 38ZM32 0 58 46 30 38Z'));g.fillStyle='#ffd24a';g.fill(P('M-17 44H17L0 92Z'));g.fillStyle=SUR[k][1];g.beginPath();g.arc(0,-30,13,0,7);g.fill()}
  if(k==='miknatis'){g.lineWidth=36;g.lineCap='butt';g.stroke(P('M-48-66V8A48 48 0 0 0 48 8V-66'));g.fillStyle='#ff5a4a';g.fillRect(-67,-80,38,32);g.fillRect(29,-80,38,32)}
  if(k==='sandik'){g.fill(P('M-74-8V-20C-74-52-54-64-34-64H34C54-64 74-52 74-20V-8Z'));g.fillRect(-74,4,148,60);g.fillStyle='#ffd24a';g.fillRect(-15,-16,30,40);g.fillStyle='#3a1d08';g.beginPath();g.arc(0,2,7,0,7);g.fill()}
  if(k==='yer'){g.lineWidth=20;g.stroke(P('M-62-26H48M20-58 52-26 20 6'));g.stroke(P('M62 34H-48M-20 2-52 34-20 66'))}
  if(k==='cift'){g.font='900 118px Rubik,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('x2',0,6)}
  if(k==='tuzak'){g.lineWidth=13;g.beginPath();g.arc(0,8,62,0,7);g.stroke();for(let i=0;i<10;i++){g.save();g.translate(0,8);g.rotate(i*Math.PI/5);g.fill(P('M-15-60 0-24 15-60Z'));g.restore()}}
  return c}
const gc={};const G=(k,f)=>gc[k]||(gc[k]=f());
function shape(kind,seat){const g=new T.Group,tm=init.pm[seat],add=(geo,mat,x=0,y=0,z=0,sx=1,sy=sx,sz=sx,rx=0,ry=0,rz=0)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.set(rx,ry,rz);m.castShadow=m.receiveShadow=true;g.add(m);return m};
  const lathe=(k,p)=>G(k,()=>new T.LatheGeometry(p.map(a=>new T.Vector2(...a)),40)),ball=G('ball',()=>new T.SphereGeometry(1,24,18)),cone=G('cone',()=>new T.ConeGeometry(1,1,14)),phys=(k,o)=>G(k,()=>new T.MeshPhysicalMaterial({clearcoat:.6,clearcoatRoughness:.2,envMapIntensity:.8,...o,color:lin(o.color)}));
  const dark=phys('mD',{color:'#0d0b0a',roughness:.3}),ped=()=>{add(lathe('ped',[[0,0],[.3,0],[.335,.025],[.34,.09],[.315,.13],[.27,.15],[.25,.2],[.2,.25],[.185,.3],[.22,.34],[0,.35]]),tm);const r=add(init.pr,init.brass,0,.14);r.castShadow=false};
  if(kind==='tekerlek'){const rub=phys('mR',{color:'#16161a',roughness:.75,clearcoat:.1}),ch=phys('mC',{color:'#cfd3d8',metalness:1,roughness:.2});add(lathe('wb',[[0,0],[.3,0],[.33,.03],[.33,.09],[.28,.13],[0,.14]]),tm);
    const w=new T.Group;const a=(geo,mat,...r)=>{const m=add(geo,mat,...r);w.add(m);return m};a(G('ty',()=>new T.TorusGeometry(.33,.135,18,44)),rub);for(let i=0;i<26;i++){const q=i/26*6.283;a(G('tr',()=>new T.BoxGeometry(.05,.035,.25)),rub,Math.cos(q)*.462,Math.sin(q)*.462,0,1,1,1,0,0,q+Math.PI/2)}
    a(G('rm',()=>new T.TorusGeometry(.215,.03,10,36)),ch,0,0,.09);for(let i=0;i<5;i++){const q=i/5*6.283+.3;a(G('sp',()=>new T.BoxGeometry(.2,.06,.05)),ch,Math.cos(q)*.11,Math.sin(q)*.11,.08,1,1,1,0,0,q)}a(G('hb',()=>new T.CylinderGeometry(.075,.075,.06,20)),tm,0,0,.11,1,1,1,Math.PI/2);a(G('dk',()=>new T.CylinderGeometry(.21,.21,.1,32)),tm,0,0,0,1,1,1,Math.PI/2);w.position.y=.6;w.rotation.set(-.35,.35,0);g.add(w);g.userData.spin=w}
  else if(kind==='damacana'){const pl=phys('mP',{color:'#58b4ea',roughness:.08,clearcoat:1,transparent:true,opacity:.62,side:T.DoubleSide}),wa=phys('mW',{color:'#1d78c4',roughness:.1,transparent:true,opacity:.55});
    const p=[[0,0],[.29,0],[.32,.03]];for(let i=0;i<4;i++){const y=.06+i*.165;p.push([.33,y],[.33,y+.1],[.3,y+.13])}p.push([.33,.73],[.32,.79],[.24,.9],[.13,.96],[.115,1.0],[.115,1.08]);add(lathe('wa',[[0,.02],[.28,.02],[.28,.7],[0,.7]]),wa).castShadow=false;add(lathe('jug',p),pl);
    add(lathe('cap',[[0,1.17],[.12,1.17],[.14,1.15],[.14,1.05],[.125,1.03]]),tm);add(lathe('lab',[[.337,.23],[.342,.24],[.342,.46],[.337,.47]]),tm);add(lathe('jb',[[0,0],[.34,0],[.35,.03],[.34,.07],[.3,.08]]),tm)}
  else if(kind==='tup'){const gri=phys('mGr',{color:'#d7dbe2',metalness:.7,roughness:.35});add(lathe('tpb',[[0,0],[.27,0],[.28,.03],[.28,.09],[.25,.1]]),gri);add(lathe('tpg',[[0,.08],[.2,.09],[.31,.15],[.35,.24],[.355,.6],[.32,.72],[.22,.8],[.1,.83],[0,.83]]),tm);const sr=add(lathe('tps',[[.357,.36],[.363,.37],[.363,.5],[.357,.51]]),gri);sr.castShadow=false;
    add(G('tpy',()=>new T.TorusGeometry(.17,.024,10,32).rotateX(Math.PI/2)),gri,0,1.0);for(let i=0;i<4;i++){const q=i*Math.PI/2+.4;add(G('tpd',()=>new T.CylinderGeometry(.018,.018,.22,8)),gri,Math.cos(q)*.17,.9,Math.sin(q)*.17)}add(G('tpv',()=>new T.CylinderGeometry(.045,.06,.15,14)),init.brass,0,.88);add(G('tpk',()=>new T.CylinderGeometry(.075,.075,.035,18)),phys('mKr',{color:'#c81e2c',roughness:.4}),0,.965)}
  else if(kind==='cay'){const cm=phys('mCm',{color:'#eaf6ff',roughness:.04,clearcoat:1,transparent:true,opacity:.3,side:T.DoubleSide}),ty=phys('mTy',{color:'#7a1604',roughness:.18,clearcoat:.4,envMapIntensity:.35,transparent:true,opacity:.95,emissive:lin('#7a2000'),emissiveIntensity:.4}),be=phys('mBe',{color:'#fbf7ef',roughness:.25});
    add(lathe('cyt',[[0,0],[.22,0],[.24,.03],[.42,.09],[.44,.12],[.41,.12],[.24,.065],[0,.06]]),be);const cz=add(G('cyr',()=>new T.TorusGeometry(.4,.026,8,44).rotateX(Math.PI/2)),tm,0,.118);cz.castShadow=false;add(lathe('cyb',[[.2,.072],[.33,.1],[.31,.105],[.2,.078]]),tm);
    add(lathe('cyc',[[0,.1],[.2,.1],[.22,.13],[.235,.3],[.2,.48],[.165,.6],[.19,.76],[.25,.9]]),ty).castShadow=false;add(lathe('cyg',[[0,.075],[.215,.075],[.24,.12],[.258,.3],[.222,.48],[.186,.6],[.212,.76],[.285,.98],[.29,1.0]]),cm);add(G('cye',()=>new T.TorusGeometry(.286,.012,8,40).rotateX(Math.PI/2)),init.brass,0,.99).castShadow=false;add(G('cyk',()=>new T.CylinderGeometry(.012,.012,.8,8)),phys('mCs',{color:'#dfe4ea',metalness:1,roughness:.2}),.08,.72,.05,1,1,1,.12,0,-.3)}
  else if(kind==='tac'){ped();const al=init.brass,h=new T.Group,a=(...r)=>{const m=add(...r);h.add(m);return m};a(lathe('tcb',[[.27,0],[.31,.02],[.31,.12],[.285,.14],[.27,.1]]),al);a(G('tcd',()=>new T.TorusGeometry(.3,.02,8,40).rotateX(Math.PI/2)),al,0,.025);a(ball,tm,0,.1,0,.255,.27,.255);
    for(let i=0;i<8;i++){const q=i/8*6.283,x=Math.cos(q),z=Math.sin(q),u=i%2;a(cone,al,x*.3,u?.22:.27,z*.3,.075,u?.22:.33,.05,0,-q+Math.PI/2);a(ball,u?al:G('tci',()=>new T.MeshPhysicalMaterial({color:lin('#fdf6ea'),roughness:.1,clearcoat:1})),x*.3,u?.35:.46,z*.3,.042);a(ball,i%4?G('tcz',()=>new T.MeshPhysicalMaterial({color:lin('#12a862'),roughness:.05,clearcoat:1,emissive:lin('#04341c')})):G('tck',()=>new T.MeshPhysicalMaterial({color:lin('#d8142c'),roughness:.05,clearcoat:1,emissive:lin('#40040a')})),x*.315,.07,z*.315,.034)}
    a(ball,al,0,.41,0,.05);a(G('tch',()=>new T.BoxGeometry(.03,.13,.03)),al,0,.49);a(G('tch2',()=>new T.BoxGeometry(.09,.03,.03)),al,0,.5);h.position.set(0,.55,0);h.rotation.set(-.1,.2,0);g.add(h)}
  else if(kind==='aslan'){ped();const gold=phys('mG',{color:'#c98a34',metalness:.45,roughness:.42,clearcoat:.35}),lt=phys('mGl',{color:'#e6bd78',metalness:.3,roughness:.45,clearcoat:.3}),m1=phys('mM',{color:'#6b3410',metalness:.25,roughness:.6,clearcoat:.2}),m2=phys('mM2',{color:'#854717',metalness:.25,roughness:.6,clearcoat:.2});const h=new T.Group,a=(...r)=>{const m=add(...r);h.add(m);return m};
    // yele: geriye ve aşağı yatan, üst üste binen tutamlar
    a(ball,m1,0,-.03,-.1,.27,.3,.2);for(let r=0;r<4;r++){const n=15-r;for(let i=0;i<n;i++){const q=(i+r*.5)/n*6.283,dn=Math.max(0,-Math.sin(q)),R0=.2+r*.02;a(ball,(i+r)%3?m1:m2,Math.cos(q)*(R0+.02),Math.sin(q)*(R0+.03)-dn*.07,.05-r*.075,.062,.115+dn*.06,.075,-.75+r*.1,0,q-Math.PI/2+Math.cos(q)*.35)}}
    for(let i=0;i<7;i++){const q=(i-3)/3;add(ball,i%2?m1:m2,q*.17,.47-Math.abs(q)*-.03,.12-Math.abs(q)*.08,.07,.17,.06,-.15,0,q*.35)}
    a(ball,gold,0,.01,.06,.19,.205,.17);a(ball,gold,0,.05,.17,.07,.12,.09,-.25);a(ball,gold,0,-.05,.2,.1,.07,.1);
    [-1,1].forEach(s=>{a(ball,lt,s*.052,-.085,.255,.066,.052,.06);a(ball,dark,s*.083,.065,.2,.026,.019,.018,0,0,-s*.25);a(ball,G('eyL',()=>new T.MeshBasicMaterial({color:0xf0b030})),s*.083,.066,.212,.013);a(ball,gold,s*.09,.1,.185,.06,.02,.035,0,0,s*.3);a(ball,gold,s*.12,-.02,.14,.075,.07,.07);a(ball,gold,s*.17,.2,.0,.062,.066,.035);a(ball,m1,s*.17,.2,.028,.036,.04,.015)});
    a(ball,dark,0,-.03,.305,.045,.028,.025);a(ball,lt,0,-.145,.2,.062,.045,.06);a(ball,m1,0,-.2,.16,.05,.075,.045);h.position.set(0,.8,.02);h.rotation.set(-.38,.3,0);g.add(h)}
  else if(kind==='kurt'){ped();const fur=phys('mF',{color:'#5f6772',metalness:.35,roughness:.5,clearcoat:.3}),dk=phys('mFd',{color:'#3a4049',metalness:.35,roughness:.5,clearcoat:.3}),lt=phys('mL',{color:'#c9ced4',metalness:.25,roughness:.5,clearcoat:.3});const h=new T.Group,a=(...r)=>{const m=add(...r);h.add(m);return m};
    // boyun ve göğüs kürkü: aşağı sarkan tutamlar
    add(ball,dk,0,.52,-.03,.2,.26,.19);for(let r=0;r<3;r++)for(let i=0;i<13;i++){const q=(i+r*.5)/13*6.283,f=Math.sin(q);add(ball,f>.35?lt:(i+r)%2?fur:dk,Math.cos(q)*(.2-r*.02),.4+r*.11,f*(.18-r*.015)-.02,.05,.125,.045,-f*.35,0,Math.cos(q)*.35)}
    a(ball,fur,0,.02,-.03,.185,.18,.2);a(ball,dk,0,.1,-.05,.14,.12,.17);
    a(lathe('sno',[[.0,.0],[.105,.0],[.1,.08],[.075,.2],[.055,.29],[.03,.32],[0,.325]]),fur,0,-.03,.09,1,1,.8,Math.PI/2-.08);a(ball,lt,0,-.085,.2,.072,.04,.15,.05);a(ball,dark,0,-.005,.405,.036,.028,.026);a(ball,fur,0,.05,.13,.055,.06,.12,.35);
    [-1,1].forEach(s=>{a(cone,dk,s*.115,.25,-.06,.07,.23,.045,-.12,0,-s*.2);a(cone,lt,s*.114,.235,-.03,.035,.15,.02,-.12,0,-s*.2);a(ball,dark,s*.088,.05,.13,.034,.022,.022,0,s*.5,s*.35);a(ball,G('eye',()=>new T.MeshBasicMaterial({color:0xffc22e})),s*.092,.05,.143,.018,.014,.013);a(ball,dk,s*.09,.085,.125,.056,.017,.04,0,s*.4,s*.4);
      for(let i=0;i<4;i++)a(ball,i%2?lt:fur,s*(.165+i*.008),.01-i*.06,.0-i*.02,.04,.11,.06,.1,0,s*(.55-i*.08))});h.position.set(0,.85,.04);h.rotation.set(-.3,.45,0);g.add(h)}
  else{add(init.pg,tm);add(init.pr,init.brass,0,.145).castShadow=false;add(init.pr,init.brass,0,.722,0,.6,.75,.6).castShadow=false}
  g.scale.set(1.16,1.24,1.16);if(kind!=='klasik')g.scale.setScalar(1.33);
  const ice=add(G('ice',()=>{const q=new T.IcosahedronGeometry(1,1);return q}),phys('mI',{color:'#a9e0ff',roughness:.05,clearcoat:1,transparent:true,opacity:.74,flatShading:true,emissive:lin('#1f8fe6'),emissiveIntensity:.42}),0,.52,0,.47,.74,.47);ice.castShadow=false;ice.visible=false;{const k=new T.Sprite(G('sK',()=>new T.SpriteMaterial({map:init.tm.buz[1].map,depthTest:false,toneMapped:false})));k.center.set(.5,0);k.scale.set(1.35,.86,1);k.position.y=1.02;k.renderOrder=5;ice.add(k)}
  if(kind!=='klasik'){const hl=add(G('hl',()=>new T.TorusGeometry(.4,.058,10,44).rotateX(Math.PI/2)),G('hm'+seat,()=>new T.MeshStandardMaterial({color:lin(COL[seat][1]),emissive:lin(COL[seat][1]),emissiveIntensity:.75,roughness:.35})),0,.07);hl.castShadow=false}
  
  const sh=add(ball,G('mS',()=>new T.MeshPhysicalMaterial({color:lin('#ffd76a'),emissive:lin('#a86a00'),emissiveIntensity:.5,roughness:.05,clearcoat:1,transparent:true,opacity:.26,depthWrite:false})),0,.55,0,.52,.74,.52);sh.castShadow=false;sh.visible=false;g.userData.ice=ice;g.userData.sh=sh;return g}

/* ---- market resimleri: gerçek modelden çekilir ---- */
const pics={};
function snap(o,y=.72,d=3.7){const s=new T.Scene,L=new T.DirectionalLight(lin('#ffe2b8'),1.6),c=new T.PerspectiveCamera(30,1,.1,20),n=288,rt=new T.WebGLRenderTarget(n,n);rt.texture.encoding=T.sRGBEncoding;s.environment=scene.environment;s.background=new T.Color('#22328c');L.position.set(-3,5,4);s.add(L,new T.AmbientLight(0xffffff,.35),o);c.position.set(0,y+1.15,d);c.lookAt(0,y,0);
  R.setRenderTarget(rt);R.render(s,c);const b=new Uint8Array(n*n*4);R.readRenderTargetPixels(rt,0,0,n,n,b);R.setRenderTarget(null);rt.dispose();const v=document.createElement('canvas');v.width=v.height=n;const g=v.getContext('2d'),im=g.createImageData(n,n);for(let r=0;r<n;r++)im.data.set(b.subarray(r*n*4,(r+1)*n*4),(n-1-r)*n*4);g.putImageData(im,0,0);dirty=true;return`url(${v.toDataURL()})`}
export function resim(c, k) {
  const id = c + "/" + k; if (pics[id]) return pics[id]; let r;
  if (c === "tas") r = snap(shape(k, 1));
  else if (c === "zar") { const m = new T.Mesh(die.geometry, dieMats(k)); m.rotation.set(.1, .6, 0); r = snap(m, 0, 3.1); }
  else if (c === "tahta") { const v = cv(200), g = v.getContext("2d"), eski = tahta; g.drawImage(boardCv(k), 0, 0, 620, 620, 0, 0, 200, 200); tahta = k; g.scale(200 / 620, 200 / 620); cizim(g, 2048, "r"); tahta = eski; r = `url(${v.toDataURL()})`; }
  else r = {yok:'linear-gradient(#5b4636,#3b2a20)',duman:'radial-gradient(circle at 35% 65%,#e2dcd4,#0000 38%),radial-gradient(circle at 62% 38%,#aaa39b,#0000 42%),linear-gradient(#4c4139,#2a211b)',buz:'radial-gradient(circle at 30% 60%,#fff,#0000 9%),radial-gradient(circle at 66% 34%,#fff,#0000 7%),radial-gradient(circle at 72% 72%,#e5f8ff,#0000 11%),linear-gradient(135deg,#bfeaff,#2a7fc4)',alev:'radial-gradient(ellipse at 50% 85%,#fff2a0,#ffae1f 22%,#e8380c 48%,#0000 68%),linear-gradient(#2a0f08,#5a1c08)',gokkusagi:'linear-gradient(#ff3b30,#ff9a1a 20%,#ffe62e 40%,#34c84a 60%,#2a90ff 80%,#8a48ff)',kivilcim:'radial-gradient(circle at 50% 50%,#fff,#ffc04a 12%,#c2500a 26%,#0000 48%),linear-gradient(#2a1a10,#3b2314)',yildirim:'linear-gradient(105deg,#0000 46%,#fff 47% 51%,#0000 52%),radial-gradient(circle,#7fb4ff,#13244a 70%)',altin:'radial-gradient(circle at 25% 30%,#ffe9a8,#0000 8%),radial-gradient(circle at 60% 20%,#ffd76a,#0000 9%),radial-gradient(circle at 75% 60%,#ffe9a8,#0000 8%),radial-gradient(circle at 40% 72%,#ffcf4a,#0000 10%),linear-gradient(#4a3010,#2a1a08)',havai:'radial-gradient(circle at 32% 38%,#fff,#ff4a6a 7%,#0000 26%),radial-gradient(circle at 70% 60%,#fff,#4ab0ff 7%,#0000 28%),linear-gradient(#0c1030,#1c1440)'}[k];
  return pics[id] = r;
}

/* ---- sahne ---- */
export function baslat(canvas) {
  R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); R.setPixelRatio(Math.min(devicePixelRatio || 1, TEL ? 1.75 : 2)); R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  scene = new T.Scene(); scene.background = lin("#070a1c"); scene.fog = new T.FogExp2(lin("#0b1236").getHex(), .017); cam = new T.PerspectiveCamera(30, 1, 1, 120); movers = new T.Group(); scene.add(movers);
  // 4. malzemeler bu küçük odadan yansıma alır: sıcak avizeler, mavi gece pencereleri
  const room = new T.Scene(), pan = (w, h, x, y, z, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: lin(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.add(new T.Mesh(new T.BoxGeometry(30, 16, 30), new T.MeshBasicMaterial({ color: lin("#4a3a3c"), side: T.BackSide }))); pan(5, 5, -6, 7, -4, "#ffe2b0", 14); pan(1.2, 7, 12, 3, 3, "#8fb8ff", 7); pan(1.2, 7, 12, 3, -4, "#8fb8ff", 7); pan(12, 2.4, 0, 4, 13, "#ffd090", 5); pan(9, 9, 2, 7.9, 2, "#ffdca0", 2.2); pan(1.2, 7, -13, 3, 5, "#b48cff", 5);
  scene.environment = new T.PMREMGenerator(R).fromScene(room, .03).texture;
  // 5. ışık: üstte sıcak avize, yanlarda buz mavisi ve mor
  spot = new T.SpotLight(lin("#ffdcae"), 1.6, 0, .55, .8); spot.position.set(-6.5, 15, -5); spot.castShadow = true; spot.shadow.mapSize.setScalar(TEL ? 1536 : 2048); spot.shadow.camera.near = 8; spot.shadow.camera.far = 32; spot.shadow.bias = -.0004; spot.shadow.normalBias = .02; spot.shadow.radius = 4; scene.add(spot, spot.target);
  const rim = new T.DirectionalLight(lin("#8fb2ff"), .5), mor = new T.DirectionalLight(lin("#a06bff"), .28); rim.position.set(9, 6, 4); mor.position.set(-8, 5, 8); scene.add(rim, mor, new T.AmbientLight(lin("#5a6cc0"), .16));
  glow = new T.PointLight(0xffffff, 0, 6, 1.6); glow.position.set(0, 1.8, 0); flash = new T.PointLight(lin("#ffb45a"), 0, 8, 1.6); scene.add(glow, flash); [spot, rim, mor, glow, flash].forEach((l) => l.layers.enable(1)); scene.children.filter((o) => o.isAmbientLight).forEach((l) => l.layers.enable(1));
  const std = (o) => new T.MeshStandardMaterial(o), brass = std({ color: lin("#e0ac4c"), metalness: 1, roughness: .24 }); init.brass = brass;
  const wc = wood(1024, 1024, "#4a2418", "#140603", 420, .6), wn = normal(small(wc, 512), 1.5), wal = tex(wc, .18); wn.wrapS = wn.wrapT = T.RepeatWrapping; wn.repeat.set(.18, .18);
  const walM = new T.MeshPhysicalMaterial({ map: wal, normalMap: wn, normalScale: new T.Vector2(.5, .5), roughness: .36, clearcoat: .9, clearcoatRoughness: .14, envMapIntensity: .75 }); init.walM = walM;
  // masa: koyu mermer, altın kenar
  const mc = marble(1024, 1024), mg = mc.getContext("2d"); mg.globalCompositeOperation = "multiply"; mg.fillStyle = "#1b2147"; mg.fillRect(0, 0, 1024, 1024); mg.globalCompositeOperation = "source-over"; const mt = tex(mc, 3);
  const masa = new T.Mesh(new T.CylinderGeometry(14, 13.6, .7, 96), new T.MeshPhysicalMaterial({ map: mt, roughness: .22, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: .5 })); masa.position.y = -.97; masa.receiveShadow = true; const kenar = new T.Mesh(new T.TorusGeometry(13.95, .14, 12, 120).rotateX(Math.PI / 2), brass); kenar.position.y = -.68; scene.add(masa, kenar);
  const fr = frame(12.6, 12.6, .55, .74, walM, .35, .07); fr.position.y = -.55; const ic = frame(11.62, 11.62, .07, .05, brass, .1, .015); ic.position.y = .14; scene.add(fr, ic);
  nameCv = cv(2048); nameTex = tex(nameCv); init.yan = new T.WebGLRenderTarget(4, 4, { minFilter: T.LinearFilter }); init.yanGuc = { value: .3 }; init.coz = { value: new T.Vector2(1, 1) };
  init.ust = new T.MeshStandardMaterial({ map: nameTex, metalness: 1, roughness: 1, envMapIntensity: .5 });
  // 6. yansıma: piyonlar ve zar cilalı tahtada görünür, kabartma yansımayı hafifçe büker
  init.ust.onBeforeCompile = (s) => { s.uniforms.yan = { value: init.yan.texture }; s.uniforms.yanGuc = init.yanGuc; s.uniforms.coz = init.coz; s.fragmentShader = "uniform sampler2D yan;uniform float yanGuc;uniform vec2 coz;\n" + s.fragmentShader.replace("#include <tonemapping_fragment>", "vec2 yu=gl_FragCoord.xy/coz+(normal.xy-normalize(vNormal).xy)*.03;vec4 yc=vec4(0.);for(int i=-2;i<3;i++){yc+=texture2D(yan,yu+vec2(float(i)*.0016,float(i*i)*.0011));}yc*=.2;gl_FragColor.rgb=mix(gl_FragColor.rgb,yc.rgb,yc.a*yanGuc);\n#include <tonemapping_fragment>"); };
  const top = new T.Mesh(new T.BoxGeometry(11.5, .5, 11.5), [0, 0, 1, 0, 0, 0].map((k) => (k ? init.ust : walM))); top.position.y = -.25; top.receiveShadow = true; scene.add(top);
  // 9. çoğaltma: 72 kare, sütunlar, mumlar ve paralar tek seferde çizilir
  const L = []; TR.forEach(([x, y], n) => L.push([x - 5, y - 5, n % 10 ? -1 : n / 10])); for (let k = 0; k < 4; k++) { for (let q = 1; q < 5; q++) { const [x, y] = rot(q, 5, k); L.push([x - 5, y - 5, k]); } for (let i = 0; i < 4; i++) L.push([TRAY[k][0] + HO[i][0] - 5, TRAY[k][1] + HO[i][1] - 5, -2]); } init.kare = L;
  const M = new T.Matrix4(), rimG = new T.LatheGeometry([[.36, .012], [.375, .05], [.4, .068], [.425, .05], [.44, 0]].map((a) => new T.Vector2(...a)), 40), rims = new T.InstancedMesh(rimG, brass, L.length), fl = new T.InstancedMesh(new T.CylinderGeometry(.38, .38, .024, 32), new T.MeshPhysicalMaterial({ roughness: .5, clearcoat: .3, clearcoatRoughness: .4, envMapIntensity: .26 }), L.length);
  L.forEach(([x, z], i) => { M.makeTranslation(x, i >= 40 && (i - 40) % 8 > 3 ? .03 : 0, z); rims.setMatrixAt(i, M); fl.setMatrixAt(i, M); }); rims.castShadow = rims.receiveShadow = fl.receiveShadow = true; scene.add(rims, fl); init.fl = fl;
  init.ev = TRAY.map(([x, y]) => { const g = new T.ExtrudeGeometry(rr(2.6, 2.6, .2), { depth: .02, bevelEnabled: false }); g.rotateX(-Math.PI / 2); const f = new T.Mesh(g, new T.MeshPhysicalMaterial({ roughness: .55, clearcoat: .35, envMapIntensity: .4 })); f.position.set(x - 5, .005, y - 5); f.receiveShadow = true; const w = frame(2.76, 2.76, .1, .1, walM, .22, .03), w2 = frame(2.86, 2.86, .035, .07, brass, .24, .012); w.position.set(x - 5, 0, y - 5); w2.position.set(x - 5, 0, y - 5); scene.add(f, w, w2); return f; });
  const ar = new T.Shape(); [[-.2, -.07], [.02, -.07], [.02, -.19], [.24, 0], [.02, .19], [.02, .07], [-.2, .07]].forEach((p, i) => (i ? ar.lineTo(...p) : ar.moveTo(...p)));
  for (let k = 0; k < 4; k++) { const m = new T.Mesh(new T.ShapeGeometry(ar).rotateX(-Math.PI / 2), std({ color: lin("#fff4dc"), emissive: lin("#ffdf9a"), emissiveIntensity: .35, roughness: .5 })), [x, z] = TR[k * 10]; m.position.set(x - 5, .016, z - 5); m.rotation.y = -k * Math.PI / 2; scene.add(m); }
  const st = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? .11 : .26; st[i ? "lineTo" : "moveTo"](r * Math.sin(a), r * Math.cos(a)); } init.stars = SAFE.map((n) => { const m = new T.Mesh(new T.ShapeGeometry(st).rotateX(-Math.PI / 2), std({ color: lin("#b07a12"), emissive: lin("#ffb52e"), emissiveIntensity: .5, roughness: .4 })); m.position.set(TR[n][0] - 5, .016, TR[n][1] - 5); scene.add(m); return m; });
  const med = new T.Mesh(new T.CylinderGeometry(.5, .52, .03, 48), brass); med.receiveShadow = true; scene.add(med); die = dieMesh(); movers.add(die); setDie(6);
  // ışıma: parlak yerlerin çevresinde yumuşak hale
  const hc = cv(128), hg = hc.getContext("2d"), hq = hg.createRadialGradient(64, 64, 0, 64, 64, 64); hq.addColorStop(0, "#fff"); hq.addColorStop(.25, "#ffffff66"); hq.addColorStop(1, "#fff0"); hg.fillStyle = hq; hg.fillRect(0, 0, 128, 128); init.hale = new T.CanvasTexture(hc); init.og = {}; init.masa = masa; init.isik = { spot, amb: scene.children.find((o) => o.isAmbientLight), rim }; init.mt = { salon: mt }; salon(brass, M);
  const rg = new T.TorusGeometry(.48, .065, 10, 48).rotateX(Math.PI / 2); for (let i = 0; i < 16; i++) { const m = new T.Mesh(rg, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, toneMapped: false })); m.visible = false; scene.add(m); marks.push(m); }
  pool(1); pool(0); init.tg = new T.CylinderGeometry(.385, .385, .05, 36); init.tm = {}; for (const k in SUR) { const c = badge(k), t = tex(c); SUR[k][3] = c.toDataURL(); init.tm[k] = [std({ color: lin(SUR[k][1]) }), std({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .55, roughness: .3 }), std()]; } init.tl = [];
  const pts = [[0, 0], [.3, 0], [.335, .025], [.34, .08], [.315, .125], [.285, .14], [.29, .165], [.27, .2], [.21, .27], [.155, .38], [.12, .52], [.105, .66], [.115, .71], [.19, .735], [.205, .76], [.19, .785], [.12, .8], [.105, .82]]; for (let i = 0; i <= 16; i++) { const a = -1.02 + i / 16 * (Math.PI / 2 + 1.02); pts.push([.205 * Math.cos(a), .985 + .205 * Math.sin(a)]); }
  init.pg = new T.LatheGeometry(pts.map((p) => new T.Vector2(Math.max(0, p[0]), p[1])), 48); init.pr = new T.TorusGeometry(.292, .022, 10, 48).rotateX(Math.PI / 2); init.pm = COL.map((c) => new T.MeshPhysicalMaterial({ color: lin(c[1]), roughness: .3, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.05 }));
  vitrin(); document.fonts?.load('60px "Paytone One"', "ĞŞİ").then(() => names()).catch(() => {}); new ResizeObserver(() => fit(true)).observe(canvas.parentElement); fit(true); requestAnimationFrame(loop);
}
/** 8-9. Kraliyet salonu: sütunlar, mumlar, altınlar ve ışık huzmesi. Sis uzaktakini yumuşatır. */
function salon(brass, M) {
  const sg = (init.og.salon = new T.Group()); scene.add(sg);
  const std = (o) => new T.MeshStandardMaterial(o), q = new T.Quaternion(), v = new T.Vector3(), s = new T.Vector3(1, 1, 1), zemin = new T.Mesh(new T.CircleGeometry(70, 64).rotateX(-Math.PI / 2), std({ color: lin("#141a3e"), roughness: .35, envMapIntensity: .3 })); zemin.position.y = -9; sg.add(zemin);
  const kol = new T.LatheGeometry([[0, 0], [1.7, 0], [1.7, .6], [1.35, .8], [1.45, 1.1], [1.15, 1.4], [1.02, 8], [1.0, 20], [1.4, 20.6], [1.7, 21.2], [1.7, 22]].map((p) => new T.Vector2(...p)), 24), N = 14, K = new T.InstancedMesh(kol, std({ color: lin("#5a68b4"), roughness: .38, envMapIntensity: .5 }), N), H = new T.InstancedMesh(new T.TorusGeometry(1.12, .12, 8, 28).rotateX(Math.PI / 2), brass, N * 2); init.fener = [];
  const hale = (x, y, z, c, r, o) => { const m = new T.Sprite(new T.SpriteMaterial({ map: init.hale, color: lin(c), blending: T.AdditiveBlending, transparent: true, opacity: o, depthWrite: false, fog: false })); m.position.set(x, y, z); m.scale.setScalar(r); m.userData.o = o; sg.add(m); init.fener.push(m); return m; };
  for (let i = 0; i < N; i++) { const a = i / N * 6.283 + .22, x = Math.cos(a) * 40, z = Math.sin(a) * 40; M.makeTranslation(x, -9, z); K.setMatrixAt(i, M); M.makeTranslation(x, -7.4, z); H.setMatrixAt(i * 2, M); M.makeTranslation(x, 7, z); H.setMatrixAt(i * 2 + 1, M); hale(x * .94, 1.6 + (i % 2) * .4, z * .94, i % 3 ? "#ffb45e" : "#8fb4ff", 6, .5); hale(x * .94, 1.6 + (i % 2) * .4, z * .94, "#fff2d8", 1.5, 1); } sg.add(K, H);
  // masadaki şamdanlar ve alevleri
  const Y = [[-8.7, -8], [8.7, -8], [-9.6, 3.5], [9.6, 3.5], [0, -10.2]], sam = new T.LatheGeometry([[0, 0], [.62, 0], [.66, .08], [.5, .18], [.18, .3], [.13, .6], [.24, .74], [.13, .9], [.12, 1.5], [.3, 1.66], [.34, 1.8], [.24, 1.82], [0, 1.8]].map((p) => new T.Vector2(...p)), 28), mum = new T.CylinderGeometry(.19, .2, 1.5, 20), al = new T.LatheGeometry([[0, -.2], [.07, -.13], [.095, -.02], [.07, .12], [.03, .26], [0, .38]].map((p) => new T.Vector2(...p)), 14), I = (g, m) => { const o = new T.InstancedMesh(g, m, Y.length); o.castShadow = true; sg.add(o); return o; };
  const a = I(sam, brass), b = I(mum, std({ color: lin("#f6e8cf"), emissive: lin("#ff9a3a"), emissiveIntensity: .16, roughness: .6 })), c = I(al, new T.MeshBasicMaterial({ color: 0xffe2a4, toneMapped: false, fog: false })); c.castShadow = false; Y.forEach(([x, z], i) => { const h = .85 + (i % 3) * .06; for (const [o, y] of [[a, 0], [b, 2.5 * h], [c, 2.5 * h + .93]]) { M.makeTranslation(x, -.62 + y, z); o.setMatrixAt(i, M); } hale(x, -.62 + 2.5 * h + 1, z, "#ff9e3e", 3.6, .55); });
  for (const [x, z] of [[-8.7, -8], [8.7, -8]]) { const l = new T.PointLight(lin("#ffa24a"), 1.1, 11, 1.8); l.position.set(x, 2.8, z); l.layers.enable(1); sg.add(l); }
  // dağınık altınlar: her biri biraz farklı durur
  const P = new T.InstancedMesh(new T.CylinderGeometry(.3, .3, .06, 28), std({ color: lin("#f0b63e"), metalness: 1, roughness: .28 }), 84); P.castShadow = P.receiveShadow = true; let n = 0; const koy = (x, z, y, yat) => { if (n >= 84) return; q.setFromEuler(new T.Euler(yat ? rr1(.5) : 0, Math.random() * 6, yat ? rr1(.5) : 0)); v.set(x, y, z); M.compose(v, q, s); P.setMatrixAt(n++, M); };
  for (const [x, z] of [[-7.6, 7.9], [7.9, 7.6], [7.4, -9.4], [-9.6, -2], [9.7, -2.6]]) { for (let k = 0; k < 2; k++) { const h = 3 + Math.floor(Math.random() * 5); for (let j = 0; j < h; j++) koy(x + k * .72 + rr1(.06), z + k * .3 + rr1(.06), -.59 + j * .062); } for (let j = 0; j < 6; j++) koy(x + rr1(3.2), z + rr1(2.2) + 1, -.58, false); } P.count = n; sg.add(P);
  // ışık huzmesi
  const hz = new T.Mesh(new T.CylinderGeometry(1.1, 7.6, 17, 40, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: "varying vec2 u;varying vec3 n;varying vec3 e;void main(){u=uv;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}", fragmentShader: "varying vec2 u;varying vec3 n;varying vec3 e;uniform float t;void main(){float k=pow(abs(dot(n,e)),2.2)*smoothstep(0.,.5,u.y)*(1.-smoothstep(.85,1.,u.y));k*=.75+.25*sin(u.x*31.+t)*sin(u.x*13.-t*.6);gl_FragColor=vec4(vec3(1.,.82,.55)*k*.075,1.);}" })); hz.position.set(-3.2, 7.6, -2.5); hz.lookAt(-6.5, 15, -5); hz.rotateX(Math.PI / 2); sg.add(hz); init.huzme = hz;
}
const ORT = { kahve: "kahve", sahil: "sahil", yilbasi: "yilbasi" };
const HAVA = { salon: ["#070a1c", "#0b1236", "#ffdcae", 1.6, "#5a6cc0", .16, "#ffffff"], kahve: ["#1a0d06", "#2a160a", "#ffd49a", 1.75, "#a8784c", .3, "#ffffff"], sahil: ["#6fc6ea", "#a8dff0", "#fff0cf", 1.55, "#a8dcf5", .4, "#ffffff"], yilbasi: ["#142c58", "#1b3866", "#ffe2c0", 1.7, "#7fa0e0", .34, "#ffffff"] };
/** Masanın çevresi: her masanın kendi yeri, ışığı ve eşyası var. İlk kullanıldığında kurulur. */
function ortamGiy(k) {
  const o = ORT[k] ?? "salon"; if (init.ortam === o) return; init.ortam = o; const [bg, sis, is, ig, am, ag] = HAVA[o]; scene.background = lin(bg); scene.fog.color.copy(lin(sis)); init.isik.spot.color.copy(lin(is)); init.isik.spot.intensity = ig; init.isik.amb.color.copy(lin(am)); init.isik.amb.intensity = ag;
  if (!init.og[o]) { const g = (init.og[o] = new T.Group()); scene.add(g); ({ kahve, sahil, yilbasi })[o](g); } for (const x in init.og) init.og[x].visible = x === o; init.masa.material.map = init.mt[o]; init.masa.material.roughness = o === "salon" ? .22 : .6; init.masa.material.clearcoat = o === "salon" ? 1 : .15; init.masa.material.needsUpdate = true; init.huzme.visible = o === "salon" && bakis === "lobi"; dirty = true;
}
/** Aynı eşyadan birçok kopyayı tek çizimle koyar. L: [x, y, z, boy, dönüş y, eğim] */
function cogalt(g, geo, mat, L, golge = true) { const m = new T.InstancedMesh(geo, mat, L.length), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(); L.forEach(([x, y, z, b = 1, d = 0, t = 0], i) => { M.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(t, d, 0, "YXZ")), new T.Vector3(b, b, b)); m.setMatrixAt(i, M); }); m.castShadow = m.receiveShadow = golge; m.frustumCulled = false; g.add(m); return m; }
const lat = (p, n = 32) => new T.LatheGeometry(p.map((a) => new T.Vector2(...a)), n), sm = (c, o = {}) => new T.MeshStandardMaterial({ color: lin(c), roughness: .5, ...o }), MY = -.62;
const isilti = (g, x, y, z, c, r, op) => { const m = new T.Sprite(new T.SpriteMaterial({ map: init.hale, color: lin(c), blending: T.AdditiveBlending, transparent: true, opacity: op, depthWrite: false, fog: false })); m.position.set(x, y, z); m.scale.setScalar(r); m.userData.o = op; g.add(m); init.fener.push(m); return m; };
function kahve(g) {
  // kareli muşamba örtü
  const c = cv(512), x = c.getContext("2d"); x.fillStyle = "#efe4d0"; x.fillRect(0, 0, 512, 512); x.fillStyle = "#b3202a"; x.globalAlpha = .62; for (let i = 0; i < 8; i += 2) { x.fillRect(i * 64, 0, 64, 512); x.fillRect(0, i * 64, 512, 64); } init.mt.kahve = tex(c, 4.5);
  const zemin = new T.Mesh(new T.CircleGeometry(60, 48).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: tex(wood(512, 512, "#5a3218", "#25110a", 200, .6), 8), roughness: .7 })); zemin.position.y = -9; g.add(zemin); const duvar = new T.Mesh(new T.CylinderGeometry(30, 30, 34, 40, 1, true), new T.MeshStandardMaterial({ map: tex(wood(1024, 512, "#6b3d1f", "#2c140a", 260, .6), 1), roughness: .85, side: T.BackSide })); duvar.material.map.repeat.set(6, 1); duvar.position.y = 6; g.add(duvar);
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + .3; isilti(g, Math.cos(a) * 25, 5.5, Math.sin(a) * 25, "#ffb45e", 9, .6); isilti(g, Math.cos(a) * 25, 5.5, Math.sin(a) * 25, "#fff0cf", 2, 1); }
  // ince belli çaylar, tabaklar, kesme şekerler, bakır çaydanlık
  const Y = [[-8.2, -7.6], [8.3, -8], [-5.2, 9.3], [5.6, 9.1], [9.4, 2.6], [-9.5, 1.2]], L = (h = 0, b = 2.1) => Y.map(([a, d], i) => [a, MY + h, d, b, i]);
  cogalt(g, lat([[0, 0], [.22, 0], [.24, .03], [.42, .09], [.44, .12], [.41, .12], [.24, .065], [0, .06]]), sm("#fbf7ef", { roughness: .25 }), L()); cogalt(g, new T.TorusGeometry(.4, .024, 8, 40).rotateX(Math.PI / 2).translate(0, .118, 0), sm("#b3202a"), L(), false);
  cogalt(g, lat([[0, .1], [.2, .1], [.22, .13], [.235, .3], [.2, .48], [.165, .6], [.19, .76], [.24, .88], [0, .88]]), new T.MeshPhysicalMaterial({ color: lin("#7a1604"), roughness: .18, clearcoat: .4, envMapIntensity: .35, emissive: lin("#7a2000"), emissiveIntensity: .35 }), L()); cogalt(g, lat([[.215, .075], [.24, .12], [.258, .3], [.222, .48], [.186, .6], [.212, .76], [.285, .98], [.29, 1]]), new T.MeshPhysicalMaterial({ color: lin("#eaf6ff"), roughness: .04, clearcoat: 1, transparent: true, opacity: .26, side: T.DoubleSide }), L(), false);
  cogalt(g, new T.BoxGeometry(.26, .2, .34), sm("#ffffff", { roughness: .8 }), Y.flatMap(([a, d], i) => [[a + .95, MY + .3, d + .35, 1, i], [a + .72, MY + .3, d + .72, 1, i * 2 + 1]]));
  const bak = sm("#c8743a", { metalness: 1, roughness: .28 }), cd = new T.Group(), k = (geo, y, m = bak) => { const o = new T.Mesh(geo, m); o.position.y = y; o.castShadow = true; cd.add(o); return o; }; k(lat([[0, 0], [1.2, 0], [1.45, .3], [1.4, .9], [.95, 1.35], [.7, 1.4], [.7, 1.5], [0, 1.5]]), 0); k(lat([[0, 0], [.75, 0], [.95, .25], [.88, .65], [.5, .95], [.18, 1.02], [.12, 1.12], [.16, 1.24], [0, 1.3]]), 1.5); const sap = k(new T.TorusGeometry(.62, .085, 10, 24, Math.PI), .72); sap.position.x = 1.25; sap.rotation.z = -Math.PI / 2; const em = k(new T.CylinderGeometry(.09, .24, 1.35, 14), .95); em.position.x = -1.55; em.rotation.z = .85; cd.position.set(.2, MY, -10.4); g.add(cd);
}
function sahil(g) {
  // gökyüzü kubbesi, deniz, kumsal
  const s = cv(256), x = s.getContext("2d"), q = x.createLinearGradient(0, 0, 0, 256); [["#2f8fd6", 0], ["#7cc9ee", .5], ["#dff3f4", .74], ["#fff0cf", .8]].forEach(([k, o]) => q.addColorStop(o, k)); x.fillStyle = q; x.fillRect(0, 0, 256, 256); const kub = new T.Mesh(new T.SphereGeometry(80, 32, 20), new T.MeshBasicMaterial({ map: tex(s), side: T.BackSide, fog: false, toneMapped: false })); kub.position.y = -20; g.add(kub);
  const dn = normal(small(dalga(512), 256), 3); dn.wrapS = dn.wrapT = T.RepeatWrapping; dn.repeat.set(14, 14); const deniz = new T.Mesh(new T.CircleGeometry(78, 64).rotateX(-Math.PI / 2), new T.MeshPhysicalMaterial({ color: lin("#0b7fa6"), normalMap: dn, roughness: .16, envMapIntensity: .9 })); deniz.position.y = -9.3; g.add(deniz); const kc = cv(256), kx = kc.getContext("2d"); kx.fillStyle = "#e8d09a"; kx.fillRect(0, 0, 256, 256); for (let i = 0; i < 9000; i++) { kx.globalAlpha = .25; kx.fillStyle = Math.random() < .5 ? "#c7a566" : "#fff4d4"; kx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5); }
  const kum = new T.Mesh(new T.CylinderGeometry(25, 34, 1.4, 64), new T.MeshStandardMaterial({ map: tex(kc, 9), roughness: .95 })); kum.position.y = -9.4; g.add(kum); init.mt.sahil = tex(wood(1024, 1024, "#c9b48c", "#7d623d", 420, .6), 1.6);
  // çizgili şemsiyeler
  const p = cv(256), px = p.getContext("2d"); for (let i = 0; i < 12; i++) { px.fillStyle = i % 2 ? "#ffffff" : "#e8452f"; px.fillRect(i * 256 / 12, 0, 256 / 12 + 1, 256); } const U = [0, 1, 2, 3, 4, 5, 6].map((i) => { const a = i / 7 * 6.283 + .5; return [Math.cos(a) * 21, -8.7, Math.sin(a) * 21, 1, i, .08]; }); cogalt(g, new T.ConeGeometry(4.4, 1.7, 24, 1, true).translate(0, 7.6, 0), new T.MeshStandardMaterial({ map: tex(p), side: T.DoubleSide, roughness: .8 }), U); cogalt(g, new T.CylinderGeometry(.11, .11, 8, 8).translate(0, 4, 0), sm("#f4efe4"), U);
  // masadakiler: deniz yıldızı, midye, limonata
  const st = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? .36 : .95; st[i ? "lineTo" : "moveTo"](r * Math.sin(a), r * Math.cos(a)); } cogalt(g, new T.ExtrudeGeometry(st, { depth: .08, bevelSize: .12, bevelThickness: .1, bevelSegments: 4 }).rotateX(-Math.PI / 2), sm("#f0733c", { roughness: .8 }), [[-7.7, MY + .1, -8.3, 1.1, .4], [8, MY + .1, 8.2, .9, 1.2], [9.6, MY + .1, -1.5, .75, 2]]);
  const mid = new T.SphereGeometry(1, 20, 10, 0, 6.283, 0, 1.5); { const a = mid.attributes.position; for (let i = 0; i < a.count; i++) { const X = a.getX(i), Z = a.getZ(i), t = Math.atan2(Z, X), k = 1 + .07 * Math.cos(t * 18); a.setXYZ(i, X * k, a.getY(i) * .42, Z * k * (Z > 0 ? 1 : .72)); } mid.computeVertexNormals(); } cogalt(g, mid, sm("#ffe3d2", { roughness: .4 }), [[-5, MY, 9.4, .62, .4], [-6.3, MY, 8.6, .45, 2], [4.6, MY, 9.7, .5, 1], [6.8, MY, -9.2, .6, 3], [-9.7, MY, 2.6, .55, 1.4], [1, MY, -10.2, .5, 2.2]]);
  const B = [[-9.3, MY, -3.6, 1.35], [8.6, MY, -7, 1.35]]; cogalt(g, lat([[0, .05], [.5, .05], [.58, 1.25], [0, 1.25]]), new T.MeshPhysicalMaterial({ color: lin("#ffd94a"), roughness: .1, clearcoat: 1, transparent: true, opacity: .85 }), B); cogalt(g, lat([[0, 0], [.55, 0], [.66, 1.55], [.63, 1.55]]), new T.MeshPhysicalMaterial({ color: lin("#ffffff"), transparent: true, opacity: .25, roughness: .05, side: T.DoubleSide }), B, false); cogalt(g, new T.CylinderGeometry(.05, .05, 2.1, 10).translate(.2, 1.2, 0), sm("#e8452f"), B.map(([a, b, c, d]) => [a, b, c, d, 0, .16]));
}
function yilbasi(g) {
  const c = cv(512), x = c.getContext("2d"); x.fillStyle = "#1d5a3a"; x.fillRect(0, 0, 512, 512); x.strokeStyle = "#f2e6d0"; for (let i = 0; i < 4; i++) { x.globalAlpha = .2; x.lineWidth = 22; x.strokeRect(-20, i * 128 + 30, 560, 40); x.strokeRect(i * 128 + 30, -20, 40, 560); x.globalAlpha = .75; x.lineWidth = 3; x.strokeRect(-20, i * 128 + 20, 560, 60); x.strokeRect(i * 128 + 20, -20, 60, 560); } init.mt.yilbasi = tex(c, 3);
  const kar = new T.Mesh(new T.CircleGeometry(70, 64).rotateX(-Math.PI / 2), sm("#b9cdf5", { roughness: .95, envMapIntensity: .35 })); kar.position.y = -9; g.add(kar);
  // ışıklı çamlar
  const A = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + .1, r = 44 + (i % 3) * 5; A.push([Math.cos(a) * r, -9, Math.sin(a) * r, 1.7 + (i % 4) * .25, i]); } const cy = sm("#12694a", { roughness: .95, flatShading: true }), ky = sm("#eef5ff", { roughness: 1, flatShading: true }); [[4.9, 7.5, 1], [3.9, 6.6, 4.8], [2.7, 5.6, 8.6]].forEach(([r, h, y]) => { cogalt(g, new T.ConeGeometry(r, h, 11, 1, true).translate(0, y + h / 2, 0), cy, A, false); cogalt(g, new T.ConeGeometry(r * .42, h * .42, 11, 1, true).translate(0, y + h * .795, 0), ky, A, false); });
  const R_ = ["#ff4a4a", "#ffd24a", "#5ac8ff", "#7dff8a"]; R_.forEach((k, ki) => cogalt(g, new T.SphereGeometry(.34, 8, 6), new T.MeshBasicMaterial({ color: lin(k).multiplyScalar(1.6), toneMapped: false, fog: false }), A.flatMap(([X, , Z, b], i) => [3.2, 6.5, 10].map((y, j) => { const t = i * 1.7 + j * 2.1 + ki * 1.57, r = [3.9, 2.8, 1.7][j] * b; return [X + Math.cos(t) * r, -9 + y * b, Z + Math.sin(t) * r, 1]; })), false)); A.forEach(([X, , Z, b], i) => isilti(g, X * .9, 2, Z * .9, R_[i % 4], 12, .3));
  // hediyeler, süsler, baston şekerler
  const H = [[-8.3, -8, 1.5, "#c8182c"], [8.2, -7.9, 1.7, "#f2ead8"], [6.4, -9.9, 1.1, "#1c6fe0"], [-9.7, 3.4, 1.2, "#e8b23a"]]; H.forEach(([X, Z, b, k], i) => { const o = new T.Group(), kt = new T.Mesh(new T.BoxGeometry(b, b * .8, b), sm(k, { roughness: .4 })), rn = sm(k === "#c8182c" ? "#ffe2a0" : "#c8182c", { roughness: .3 }); kt.position.y = b * .4; kt.castShadow = true; o.add(kt); for (const d of [0, 1]) { const e = new T.Mesh(new T.BoxGeometry(d ? b * 1.02 : b * .18, b * .82, d ? b * .18 : b * 1.02), rn); e.position.y = b * .4; o.add(e); const f = new T.Mesh(new T.TorusGeometry(b * .17, b * .045, 8, 20), rn); f.position.set(d ? .16 * b : -.16 * b, b * .93, 0); f.rotation.z = d ? -.5 : .5; o.add(f); } o.position.set(X, MY, Z); o.rotation.y = i * .7 + .3; g.add(o); });
  [["#c8182c", 0], ["#e8b23a", 1], ["#1c6fe0", 2]].forEach(([k, n]) => cogalt(g, new T.SphereGeometry(.5, 24, 18), new T.MeshPhysicalMaterial({ color: lin(k), metalness: .6, roughness: .14, clearcoat: 1 }), [[[-5.4, 9.2], [9.6, 1.2]], [[-4.2, 9.8], [7.6, 8.4]], [[-6.6, 9.9], [-3.4, -9.8]]][n].map(([a, b]) => [a, MY + .5, b, 1])));
  const bs = cv(64), bx = bs.getContext("2d"); bx.fillStyle = "#fff"; bx.fillRect(0, 0, 64, 64); bx.fillStyle = "#d8142c"; bx.beginPath(); bx.moveTo(0, 0); bx.lineTo(32, 0); bx.lineTo(64, 32); bx.lineTo(64, 64); bx.closePath(); bx.fill(); const bt = tex(bs, 1); bt.repeat.set(10, 1); const eg = new T.CatmullRomCurve3([[0, 0, 0], [0, 0, -1.6], [.1, 0, -2.1], [.5, 0, -2.4], [.95, 0, -2.1], [1, 0, -1.7]].map((v) => new T.Vector3(...v))); cogalt(g, new T.TubeGeometry(eg, 40, .13, 10), new T.MeshPhysicalMaterial({ map: bt, roughness: .2, clearcoat: 1 }), [[4.4, MY + .13, 10.2, 1, -.6], [-.6, MY + .13, -9.2, 1, 1.2], [9.4, MY + .13, 5.4, .9, .3]]);
}
/** Renkler, masadaki yerini herkesin kendi görüşüne göre alır. */
function boya() { init.kare.forEach(([, , k], i) => init.fl.setColorAt(i, lin(k === -1 ? "#b9c5e6" : k === -2 ? "#aebbe0" : COL[(k + 4 - DON) % 4][1]))); init.fl.instanceColor.needsUpdate = true; init.ev.forEach((m, k) => m.material.color.copy(lin(COL[(k + 4 - DON) % 4][1]).multiplyScalar(.72))); }

/* ---- kamera ---- */
let ust = 0, alt = 0, yanb = 0, don = .5; const goz = { p: new T.Vector3(0, 9, 30), h: new T.Vector3(), y: 0 };
export function bosluk(a, b, c = 0) { if (a === ust && b === alt && c === yanb) return; ust = a; alt = b; yanb = c; fit(true); }
function hesapla() {
  const w = cam.w, h = cam.h; if (bakis === "lobi") { const d = w < h ? 34 : 27, y = w < h ? 12 : 8.5; return { p: new T.Vector3(Math.sin(don) * d, y, Math.cos(don) * d), h: new T.Vector3(0, w < h ? -3 : 0, 0), y: 0 }; }
  const e = w < h ? 1.2 : 1, Y = (h - ust - alt) / h, v = new T.Vector3(), c = cam.clone(); c.clearViewOffset(); const pts = [[-6.35, 0, 6.4], [6.35, 0, 6.4], [-6.35, .3, -6.4], [6.35, .3, -6.4], [0, 1.1, -5]];
  for (let d = 14; d < 90; d += .25) { c.position.set(0, Math.sin(e) * d, Math.cos(e) * d); c.lookAt(0, 0, 0); c.updateMatrixWorld(); c.updateProjectionMatrix(); let lo = 9, hi = -9, ok = true; for (const p of pts) { v.set(...p).project(c); if (Math.abs(v.x) > .985 * (1 - 2 * yanb / w)) ok = false; lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); } if (ok && hi - lo <= 2 * Y) return { p: c.position.clone(), h: new T.Vector3(), y: ((alt - ust) / h - (lo + hi) / 2) * h / 2 }; } return { p: new T.Vector3(0, 60, 30), h: new T.Vector3(), y: 0 };
}
function uygula(g) { cam.position.copy(g.p); cam.lookAt(g.h); cam.setViewOffset(cam.w, cam.h, 0, g.y, cam.w, cam.h); cam.updateMatrixWorld(); scene.fog.density = .017 * Math.min(1, 24 / g.p.length()) * (bakis === "mac" ? .6 : 1); dirty = true; }
export function fit(hemen) {
  const c = R.domElement.parentElement, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; if (cam.w !== w || cam.h !== h) { cam.w = w; cam.h = h; R.setSize(w, h, false); const p = R.getPixelRatio(); init.yan.setSize(Math.round(w * p / 2), Math.round(h * p / 2)); init.coz.value.set(w * p, h * p); PS.forEach((q) => (q.o.material.uniforms.s.value = h * p / (2 * Math.tan(Math.PI / 12)))); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  const y = hesapla(); if (hemen && !init.gecis) { Object.assign(goz, y); uygula(goz); return; } hedef = y;
}
/** lobi: salonda dolaşan alçak kamera. mac: tahtaya tepeden bakış. */
export function bak(b) { if (bakis === b) return; bakis = b; init.huzme.visible = b === "lobi" && init.ortam === "salon"; const a = { p: goz.p.clone(), h: goz.h.clone(), y: goz.y }; init.gecis = true; fit(false); const f = hedef; anim(AZ ? 1 : 1900, (t) => { const k = smooth(t); goz.p.lerpVectors(a.p, f.p, k); goz.h.lerpVectors(a.h, f.h, k); goz.y = a.y + (f.y - a.y) * k; uygula(goz); }, true).then(() => { init.gecis = false; fit(true); }); }

/* ---- çizim döngüsü ---- */
let last = 0, lt = 0, ort = 0, yuk = 0, agir = 0, kalite = 2;
/** Zayıf telefonda hareketler takılmasın: önce çözünürlük, sonra yansıma ve gölge ayrıntısı azalır. */
function hafiflet(ms) {
  yuk = yuk ? yuk * .92 + ms * .08 : ms; agir = yuk > 38 ? agir + 1 : 0; if (agir < 35 || !kalite) return; agir = 0; yuk = 0; kalite--;
  R.setPixelRatio(kalite ? Math.min(1.25, R.getPixelRatio()) : 1); if (!kalite) { init.yanGuc.value = 0; spot.shadow.mapSize.setScalar(1024); spot.shadow.map?.dispose(); spot.shadow.map = null; } cam.w = 0; fit(true);
}
function ciz() {
  // Yansıma geçişi: yalnızca piyonlar ve zar, tahtanın altına aynalanmış olarak çizilir.
  if (kalite && (bakis === "mac" || init.gecis)) { const bg = scene.background, m = cam.layers.mask; movers.scale.y = -1; scene.background = null; cam.layers.set(1); R.shadowMap.autoUpdate = false; R.setRenderTarget(init.yan); R.setClearColor(0, 0); R.clear(); R.render(scene, cam); R.setRenderTarget(null); cam.layers.mask = m; scene.background = bg; movers.scale.y = 1; movers.updateMatrixWorld(true); R.shadowMap.autoUpdate = true; }
  R.render(scene, cam); init.kayit?.();
}
function loop(now) {
  requestAnimationFrame(loop); if (document.hidden) { lt = now; return; }
  for (const a of [...anims]) { const t = Math.min(1, (now - a.s) / a.d); a.f(Math.max(0, t)); if (t === 1) { anims.splice(anims.indexOf(a), 1); a.r(); } dirty = true; }
  if (anims.length && now - lt < 400) hafiflet(now - lt); const dt = Math.min(.05, (now - lt) / 1000); lt = now; tick(dt);
  if (bakis === "lobi" && !init.gecis && !AZ && now - last > 30) { don += (now - last > 500 ? 0 : (now - last)) * .00004; Object.assign(goz, hesapla()); uygula(goz); }
  // Ortam: alev titremesi, huzme ve havadaki toz. Pil için saniyede 14 kare yeter.
  if (!AZ && now - ort > 70) { ort = now; init.fener.forEach((f, i) => { f.material.opacity = f.userData.o * (.86 + .14 * Math.sin(now / 130 + i * 2.1) * Math.sin(now / 77 + i)); }); init.huzme.material.uniforms.t.value = now / 1700; if (init.ortam !== "sahil" && Math.random() < .5) emit(1, rr1(12) - 2, .6 + Math.random() * 4, rr1(12) - 1, [rr1(.25), .06 + rr1(.1), rr1(.25)], 4 + Math.random() * 3, .07, .05, "#ffe2ae", "#9fb8ff", 0, .4); if (init.ortam === "yilbasi") for (let i = 0; i < 3; i++) emit(1, rr1(20), 7 + Math.random() * 2, rr1(20), [rr1(.7), -1.1 - Math.random() * .7, rr1(.7)], 6, .13, .1, "#ffffff", "#cfe2ff", 0, .75); dirty = true; }
  if (marks.some((m) => m.visible) && now - last > 30) { const k = .5 + .5 * Math.sin(now / 260); marks.forEach((m) => { m.material.opacity = .5 + .5 * k; m.scale.setScalar(1 + .08 * k); }); if (init.zip) for (const m of init.zip) pawns[S.turn][m.i].position.y = base(m.from) + .16 * k; dirty = true; }
  if (dirty || init.kayit) { ciz(); dirty = false; last = now; }
}

/* ---- durum gösterme ---- */
const base = (v) => (v < 0 ? .045 : .014), katman = (m) => { m.traverse((o) => o.layers.enable(1)); return m; };
const state = () => S.players.forEach((p, t) => p.pcs.forEach((v, i) => { const u = pawns[t][i].userData; u.ice.visible = !!p.frz[i]; u.sh.visible = !!p.shd[i]; }));
function sync() { S.players.forEach((p, t) => p.pcs.forEach((v, i) => { const [x, z] = cell(p.seat, i, v), m = pawns[t][i]; m.position.set(x, base(v), z); m.rotation.set(0, 0, 0); })); state(); dirty = true; }
const gorunus = (t, c) => oy[t]?.eq?.[c];
function zarGiy() { const z = gorunus(S.turn, "zar") || "fildisi"; if (die.sk !== z && DICE[z]) { init.zm ??= {}; die.material = init.zm[z] ??= dieMats(z); die.sk = z; } }
/** Sunucudan gelen tam durum: her şey yerine konur, süren canlandırma bırakılır. */
export function kur(s, o, b, tah) {
  gen++; const L = anims.filter((a) => a.kal), biten = anims.filter((a) => !a.kal); anims.length = 0; anims.push(...L); if (init.yakin) { init.yakin = init.gecis = false; queueMicrotask(() => fit(true)); } biten.forEach((a) => a.r()); busy = false; S = structuredClone(s); oy = o; ben = b; PS.forEach((p) => (p.L = p.L.filter((q) => q.life > 3))); if (boltM) scene.remove(boltM); flash.intensity = 0; DON = b >= 0 ? (2 - S.players[b].seat + 4) % 4 : 0;
  tahtaGiy(BOARD[tah] ? tah : "kraliyet"); ortamGiy(tahta); boya(); names(); init.stars.forEach((m) => (m.visible = !!S.opts.safe)); init.tl.forEach((m) => scene.remove(m)); init.tl = S.tiles.flatMap((x) => { const m = new T.Mesh(init.tg, init.tm[x.k]), [a, c] = yol(x.a), h = new T.Sprite(new T.SpriteMaterial({ map: init.hale, color: lin(SUR[x.k][1]), blending: T.AdditiveBlending, transparent: true, opacity: .5, depthWrite: false })); m.position.set(a - 5, .022, c - 5); m.rotation.y = Math.PI / 2; m.receiveShadow = true; h.position.set(a - 5, .25, c - 5); h.scale.setScalar(1.7); scene.add(m, h); return [m, h]; });
  pawns.flat().forEach((m) => movers.remove(m)); pawns = S.players.map((p, t) => p.pcs.map(() => { const m = katman(shape(ITEMT.includes(gorunus(t, "tas")) ? gorunus(t, "tas") : "klasik", p.seat)); movers.add(m); return m; })); katman(die); zarGiy(); sync(); setDie(S.die || 6); isaret(null); light();
}
const ITEMT = ["klasik", "tekerlek", "damacana", "kurt", "aslan", "tup", "cay", "tac"];
/** Ana sayfada duran masa: dağılmış piyonlarla örnek bir an. */
export function vitrin(masa = "kraliyet") { const s = newGame([0, 1, 2, 3].map((seat) => ({ seat })), { mode: "surpriz" }, 0); [[4, 17, -1, -1], [2, 41, -1, -1], [9, 26, 40, -1], [6, -1, -1, 33]].forEach((p, i) => (s.players[i].pcs = p)); kur(s, [], -1, masa); }
export const mesgul = () => busy, durumS = () => S;
/** Oynanabilecek piyonların ve seçilebilecek rakiplerin halkaları. */
export function isaret(tur) {
  marks.forEach((m) => (m.visible = false)); if (init.zip) { const z = init.zip; init.zip = null; z.forEach((m) => { if (pawns[S.turn]?.[m.i]) pawns[S.turn][m.i].position.y = base(m.from); }); } if (!tur || !S) { dirty = true; return; }
  if (tur === "sec") targets(S).slice(0, 16).forEach((m, j) => { const [a, b] = cell(S.players[m.q].seat, m.i, m.from), q = marks[j]; q.position.set(a, .1, b); q.material.color.set({ buz: 0x7fd4ff, yer: 0x4dffe0 }[S.pick.k] ?? 0xd58aff); q.visible = true; });
  else { const L = legal(S), s = S.players[S.turn].seat; init.zip = L; L.forEach((m, j) => { const [a, b] = cell(s, m.i, m.from), [c, d] = cell(s, m.i, m.to), q = marks[j], r = marks[j + 4]; q.material.color.set(0xffc12e); q.position.set(a, .1, b); q.visible = true; r.position.set(c, .1, d); r.material.color.set(m.cap ? 0xff4433 : 0xffffff); r.visible = true; }); } dirty = true;
}
function light() { const p = S.players[S.turn], [x, y] = TRAY[yon(p.seat)], a = glow.position.clone(); glow.color.copy(lin(COL[p.seat][1])).lerp(new T.Color(1, .85, .6), .35); glow.intensity = S.phase === "over" ? 0 : 2.1; anim(500, (t) => glow.position.set(a.x + (x - 5 - a.x) * smooth(t), 1.8, a.z + (y - 5 - a.z) * smooth(t))); }

/* ---- olay canlandırma ---- */
function throwDie(n, seat) {
  const [x, y] = TRAY[yon(seat)], sx = (x - 5) * 1.05, sz = (y - 5) * 1.05, q = faceQ(n, rr1(.45)), ax = new T.Vector3(sz, rr1(2.4), -sx).normalize().negate(), tq = new T.Quaternion(), m = new T.Matrix4(), spin = 15 + Math.random() * 3, hop = (t, a, b, h) => { const u = (t - a) / (b - a); return u < 0 || u > 1 ? 0 : 4 * h * u * (1 - u); };
  SND.dice(1150); return anim(1150, (t) => { const e = ease(t), r = (1 - ease(Math.min(1, t / .94))) * spin; die.quaternion.copy(tq.setFromAxisAngle(ax, r)).multiply(q); m.makeRotationFromQuaternion(die.quaternion); const k = m.elements, ext = (Math.abs(k[1]) + Math.abs(k[5]) + Math.abs(k[9]) - 1) * .62 + 1; die.position.set(sx * (1 - e), .03 + .5 * ext + hop(t, -.25, .42, 3) + hop(t, .42, .7, 1.1) + hop(t, .7, .87, .35), sz * (1 - e)); });
}
const iz = (t, m, y = 0) => { const k = gorunus(t, "iz"); if (k && k !== "yok") trail(k, m.position.x, m.position.y + y - .1, m.position.z); if (m.userData.spin) m.userData.spin.rotation.z -= .16; };
/** Kırma anında kamera piyona yaklaşır, vuruşta sarsılır, piyon uçarken geri çekilir. */
function yakin(x, z) {
  if (AZ || init.gecis) return null; const a = { p: goz.p.clone(), h: goz.h.clone(), y: goz.y }, n = new T.Vector3(x, .4, z), f = { p: n.clone().add(a.p.clone().multiplyScalar(.5)), h: a.h.clone().lerp(n, .85), y: a.y }; f.p.y *= .86; init.gecis = init.yakin = true; let sar = 0;
  const koy = (k) => { goz.p.lerpVectors(a.p, f.p, k); goz.h.lerpVectors(a.h, f.h, k); goz.y = a.y; if (sar > 0) { goz.p.x += rr1(sar); goz.p.y += rr1(sar); goz.h.x += rr1(sar * .6); } uygula(goz); };
  return { git: anim(300, (t) => koy(smooth(t))), sars: () => { sar = .55; }, don: (u) => { sar = Math.max(0, .55 * (1 - u * 3)); koy(1 - smooth(Math.max(0, (u - .3) / .7))); }, son: () => { init.gecis = init.yakin = false; fit(true); } };
}
/** Kırılan piyon havadan evine uçar. */
async function crush(t, c, g, de) {
  const e = pawns[c.q][c.i], a = e.position.clone(), [x, z] = cell(S.players[c.q].seat, c.i, -1); e.userData.ice.visible = e.userData.sh.visible = false; const ky = yakin(a.x, a.z); if (ky) { await ky.git; if (g !== gen) return; } SND.hit(); ky?.sars(); de({ k: "kirdi", t, q: c.q }); navigator.vibrate?.(c.q === ben ? [60, 40, 90] : 30);
  if (gorunus(t, "kir") === "yildirim") bolt(a.x, a.z); else { sparkle(a.x, a.z); flare(a.x, a.z); }
  await anim(860, (u) => { const k = smooth(u); e.position.set(a.x + (x - a.x) * k, a.y + (base(-1) - a.y) * k + 10 * u * (1 - u), a.z + (z - a.z) * k); e.rotation.z = Math.sin(u * Math.PI) * 2.2; ky?.don(u); }); if (g !== gen) return; ky?.son(); e.rotation.z = 0; if (g === gen) SND.step();
}
/** Bir sunucu olayını oynatır, bitince yeni durumu yerleştirir. de: ekrana yazı bildirir. Yarıda kesilirse false döner. */
export async function oynat(e, yeni, de) {
  const g = gen, t = e.t, p = S.players[t]; busy = true; isaret(null); const bitti = () => g !== gen;
  if (e.k === "zar") { zarGiy(); de({ k: "atiyor", t }); await throwDie(e.d, p.seat); if (bitti()) return false; de({ k: "atti", t, d: e.d, r: e.r }); if (e.r === "pass" || e.r === "three") SND.pass(); await wait(e.r === "move" ? 120 : 900); }
  if (e.k === "oyna") {
    const me = pawns[t][e.i], q = marks[4], [hx, hz] = cell(p.seat, e.i, e.to); q.position.set(hx, .1, hz); q.material.color.set(e.cap ? 0xff4433 : 0xffffff); q.visible = true;
    for (let v = e.from < 0 ? 0 : e.from + 1; v <= e.to; v++) { const a = me.position.clone(), [x, z] = cell(p.seat, e.i, v), h = e.from < 0 ? 1.3 : .42; await anim(e.from < 0 ? 520 : 270, (u) => { const k = smooth(u); me.position.set(a.x + (x - a.x) * k, a.y + (base(v) - a.y) * k + h * 4 * u * (1 - u), a.z + (z - a.z) * k); iz(t, me, .12); }); if (bitti()) return false; if (e.from < 0) SND.out(); else if (v !== e.to || !e.cap) SND.step(); } q.visible = false;
    if (e.cap) { await crush(t, e.cap, g, de); if (bitti()) return false; }
    if (e.tile) {
      sparkle(hx, hz, "#ffffff", SUR[e.tile][1], 60); flare(hx, hz, SUR[e.tile][1], 6); bell(e.tile === "buz" ? 1568 : 988, .2); bell(1319, .15, .09); de({ k: "kare", t, tile: e.tile, none: e.none, boost: e.boost, chest: e.chest, fall: e.fall }); if (e.tile === "kalkan" || e.chest?.k === "kalkan") me.userData.sh.visible = true; await wait(e.boost ? 500 : 850); if (bitti()) return false;
      if (e.boost) { const a = me.position.clone(), [x, z] = cell(p.seat, e.i, e.boost.to); if (on()) hiss(700, .6, .7, saatA(), .18, .05); await anim(720, (u) => { const k = smooth(u); me.position.set(a.x + (x - a.x) * k, a.y + (base(1) - a.y) * k + 9 * u * (1 - u), a.z + (z - a.z) * k); me.rotation.y = k * 6.283; trail("alev", me.position.x, me.position.y - .1, me.position.z); }); me.rotation.y = 0; if (bitti()) return false; SND.step(); if (e.boost.cap) { await crush(t, e.boost.cap, g, de); if (bitti()) return false; } }
      if (e.fall != null) { const a = me.position.clone(), [x, z] = cell(p.seat, e.i, e.fall); if (on()) tone(420, .3, saatA(), .55, .01, "sawtooth", 90); await anim(640, (u) => { const k = smooth(u); me.position.set(a.x + (x - a.x) * k, a.y + 1.6 * u * (1 - u), a.z + (z - a.z) * k); me.rotation.x = Math.sin(u * 18) * .35 * (1 - u); if (Math.random() < .6) emit(0, me.position.x + rr1(.3), .2, me.position.z + rr1(.3), [rr1(.4), .4, rr1(.4)], .7, .3, .8, "#6a7180", "#2a2f3a", 0, .4); }); me.rotation.x = 0; if (bitti()) return false; SND.pass(); }
    }
    if ((e.boost?.to ?? e.to) > 39 && e.from < 40) { SND.goal(); sparkle(me.position.x, me.position.z); flare(me.position.x, me.position.z); de({ k: "hedef", t }); } await wait(260);
  }
  if (e.k === "sec") {
    const m = pawns[e.q][e.i], a = m.position.clone(), s = S.players[e.q].seat; de({ k: "secti", t, q: e.q, tip: e.tip }); if (e.q === ben) navigator.vibrate?.(50);
    if (e.tip === "buz") { m.userData.ice.visible = true; for (let n = 0; n < 70; n++) emit(n % 2, a.x + rr1(.6), .2 + Math.random(), a.z + rr1(.6), [rr1(2.5), Math.random() * 1.6, rr1(2.5)], 1, n % 2 ? .18 : .5, .05, "#e8faff", "#5cb8f0", 1, n % 2 ? 1 : .4); flare(a.x, a.z, "#7fd0ff", 7); [2093, 2637, 3136].forEach((f, n) => bell(f, .12, n * .06, .5)); }
    else if (e.tip === "yer") { const n = pawns[t][e.me], b = n.position.clone(), [c, d] = cell(p.seat, e.me, e.ben), [f, h] = cell(s, e.i, e.to); [523, 784, 1047, 784].forEach((q, i) => bell(q, .14, i * .1, .4)); await anim(1150, (u) => { const k = smooth(u), y = 4 * u * (1 - u), w = Math.sin(k * Math.PI) * .9, dx = d - b.z, dz = c - b.x, l = Math.hypot(dx, dz) || 1; n.position.set(b.x + (c - b.x) * k + dx / l * w, b.y + y * 1.9, b.z + (d - b.z) * k - dz / l * w); m.position.set(a.x + (f - a.x) * k - dx / l * w, a.y + y * 1.1, a.z + (h - a.z) * k + dz / l * w); for (const q of [n, m]) emit(1, q.position.x, q.position.y + .4, q.position.z, [rr1(.5), .2, rr1(.5)], .6, .28, .04, "#b8fff2", "#0f9a8a"); }); if (bitti()) return false; SND.step(); }
    else { if (on()) tone(520, .25, saatA(), .5, .02, "triangle", 140); for (let n = e.from - 1; n >= e.to; n--) { const b = m.position.clone(), [c, d] = cell(s, e.i, n); await anim(210, (u) => { m.position.x = b.x + (c - b.x) * u; m.position.z = b.z + (d - b.z) * u; if (Math.random() < .5) emit(1, m.position.x + rr1(.5), .3 + Math.random() * .6, m.position.z + rr1(.5), [0, .4, 0], .5, .2, .05, "#e6b0ff", "#7a2fa8"); }); if (bitti()) return false; } SND.step(); }
    await wait(800);
  }
  if (bitti()) return false; S = structuredClone(yeni); sync(); zarGiy(); light(); busy = false; return true;
}
/** Ekrandaki sahneyi yazısıyla birlikte kısa videoya kaydeder. Yalnızca istenince çalışır, maçı yavaşlatmaz. */
const TUR_ = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
export const kayitVar = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream && TUR_.some((t) => MediaRecorder.isTypeSupported(t)));
export function kaydet(ust, alt) {
  const src = R.domElement, dik = src.height >= src.width, w = dik ? 720 : 1280, h = dik ? 1280 : 720, c = cv(8), x = c.getContext("2d"); c.width = w; c.height = h; const u = w / 720, k = Math.max(w / src.width, h / src.height), sw = w / k, sh = h / k, F = (n) => `${n * Math.min(u, 1.2)}px "Paytone One",Rubik,sans-serif`;
  init.kayit = () => { x.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, w, h); for (const [y0, y1] of [[0, 190], [h, h - 150]]) { const q = x.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, "#050817e6"); q.addColorStop(1, "#05081700"); x.fillStyle = q; x.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0)); } x.textAlign = "center"; x.fillStyle = "#ffe6a6"; x.font = F(50); x.fillText("Kızma Birader", w / 2, 74, w - 40); x.fillStyle = "#fff"; x.font = F(34); x.fillText(ust, w / 2, 124, w - 40); x.fillStyle = "#cfdcff"; x.font = F(26); x.fillText(alt, w / 2, h - 36, w - 40); };
  ciz(); const akis = c.captureStream(30), ses = sesAkisi(); if (ses) for (const t of ses.getAudioTracks()) akis.addTrack(t); const tip = TUR_.find((t) => MediaRecorder.isTypeSupported(t)), r = new MediaRecorder(akis, { mimeType: tip, videoBitsPerSecond: 5e6 }), par = []; r.ondataavailable = (e) => e.data.size && par.push(e.data); r.start(250);
  return () => new Promise((ok) => { r.onstop = () => { init.kayit = null; akis.getVideoTracks().forEach((t) => t.stop()); ok(new Blob(par, { type: tip.split(";")[0] })); }; r.stop(); });
}
export function kutla(kaz) { SND.win(); party(kaz); }
/** Dokunulan yer: "zar", piyon numarası ya da [oyuncu, piyon]. */
export function dokun(ev, tur) {
  if (busy || !S || !tur) return null; const w = cam.w, h = cam.h, b = R.domElement.getBoundingClientRect(), v = new T.Vector3(), D = (x, y, z) => { v.set(x, y, z).project(cam); return Math.hypot((v.x + 1) / 2 * w - (ev.clientX - b.left), (1 - v.y) / 2 * h - (ev.clientY - b.top)); };
  if (tur === "zar") return D(0, .6, 0) < w / 11 + 22 ? "zar" : null; let best = null, bd = Math.max(30, w / 24);
  if (tur === "sec") { targets(S).forEach((m) => { const q = pawns[m.q][m.i].position, d = Math.min(D(q.x, .15, q.z), D(q.x, .8, q.z)); if (d < bd) { bd = d; best = [m.q, m.i]; } }); return best; }
  legal(S).forEach((m) => { const q = pawns[S.turn][m.i].position, [x, z] = cell(S.players[S.turn].seat, m.i, m.to), d = Math.min(D(q.x, .15, q.z), D(q.x, .8, q.z), D(x, .1, z)); if (d < bd) { bd = d; best = m.i; } }); return best;
}
