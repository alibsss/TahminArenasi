// Sesler: dosya yok, hepsi tarayıcıda üretilir.
let A,out,nz,son=true,ak=null;
function audio(){if(!son)return;if(!A){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;A=new C;out=A.createDynamicsCompressor();const g=A.createGain();g.gain.value=1.5;out.connect(g);g.connect(A.destination);
  nz=A.createBuffer(1,A.sampleRate*.2,A.sampleRate);const d=nz.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}if(A.state!=='running')A.resume().catch(()=>{})}
const on=()=>son&&A&&A.state==='running';
function env(v,t,d,a=.002){const g=A.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d);g.connect(out);return g}
function tone(f,v,t,d,a,type='sine',f2){const o=A.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);o.connect(env(v,t,d,a));o.start(t);o.stop(t+d+.05)}
function hiss(f,q,v,t,d,a){const b=A.createBufferSource(),l=A.createBiquadFilter();b.buffer=nz;l.type='bandpass';l.frequency.value=f;l.Q.value=q;b.connect(l);l.connect(env(v,t,d,a));b.start(t);b.stop(t+d+.05)}
// ahşaba vuruş: kısa tık + sönen gövde sesi
function knock(f,v,w=0){if(!on())return;const t=A.currentTime+w;hiss(f*3.2,1.2,v*1.1,t,.025);tone(f,v,t,.09,.001,'sine',f*.82);tone(f*2.72,v*.4,t,.045,.001)}
const bell=(f,v,w=0,d=.9)=>{if(!on())return;const t=A.currentTime+w;tone(f,v,t,d,.004);tone(f*2,v*.35,t,d*.6,.004);tone(f*3.01,v*.14,t,d*.35,.004)};
const SND={dice(ms){for(let i=0;i<5;i++)knock(1500+Math.random()*900,.1,i*.045);[[.42,.55],[.7,.36],[.87,.2],[.95,.1]].forEach(([k,v])=>{knock(330+Math.random()*70,v,ms*k/1000);knock(1250+Math.random()*500,v*.55,ms*k/1000+.012)})},
  step:()=>knock(560+Math.random()*90,.42),out(){knock(420,.5);bell(660,.12,.05,.4)},
  hit(){knock(190,.8);knock(900,.4,.02);if(on())hiss(900,.7,.35,A.currentTime+.05,.14,.05)},
  turn(){bell(784,.2);bell(1047,.2,.14)},goal(){[659,784,1047].forEach((f,i)=>bell(f,.2,i*.1))},pass:()=>on()&&tone(240,.16,A.currentTime,.22,.01,'triangle',170),
  win(){[523,659,784,1047,784,1047,1319].forEach((f,i)=>bell(f,.24,i*.15,1.1))}};
export { audio, on, tone, hiss, knock, bell, SND };
export const sesAcik = () => son, sesAyar = (v) => { son = v; if (!v && A) A.suspend().catch(() => {}); };
export const saatA = () => A.currentTime;
/** Video kaydı için oyun seslerinin akışı. */
export const sesAkisi = () => { if (!A) return null; if (!ak) { ak = A.createMediaStreamDestination(); out.connect(ak); } return ak.stream; };
