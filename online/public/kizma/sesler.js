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
/* Kırma sesleri: müzikli olanlar burada üretilir, sözler cihazın kendi Türkçe sesiyle söylenir. */
const alkis=(n,s,v=.28)=>{for(let i=0;i<n;i++)hiss(1300+Math.random()*900,.8,v*Math.random(),A.currentTime+Math.random()*s,.05)};
const FX={korna(t){for(const w of[0,.24])[392,494].forEach(f=>tone(f,.16,t+w,w?.4:.13,.01,'square'))},duduk(t){for(const [w,d] of[[0,.16],[.24,.5]])for(let i=0;i<d*22;i++)tone(2350+(i%2)*170,.13,t+w+i/22,.045,.004,'square')},
  trombon(t){[311,294,277,233].forEach((f,i)=>tone(f,.24,t+i*.27,i<3?.24:.8,.03,'sawtooth',i<3?f:f*.86))},davul(t){for(let i=0;i<9;i++)tone(150,.4,t+i*.07,.06,.002,'triangle',90);tone(110,.9,t+.72,.5,.002,'sine',46);hiss(5200,.6,.4,t+.72,.5)},
  kahkaha(t){for(let i=0;i<7;i++){const f=430-i*26;tone(f,.2,t+i*.15,.1,.02,'sawtooth',f*.72);hiss(1100,2,.16,t+i*.15,.09,.02)}},siren(t){for(let i=0;i<3;i++){tone(620,.16,t+i*.4,.2,.03,'square',980);tone(980,.16,t+i*.4+.2,.2,.03,'square',620)}},
  gong(t){[98,147,211,277,391].forEach((f,i)=>tone(f,.4/(i+1),t,2.2-i*.25,.008));hiss(1900,.7,.2,t,.5)},fanfar(t){[[523,0,.13],[523,.15,.13],[523,.3,.13],[698,.45,.3],[587,.78,.13],[698,.93,.7]].forEach(([f,w,d])=>[1,1.5].forEach(k=>tone(f*k,.13,t+w,d,.015,'sawtooth')))},
  robot(t){[880,1320,660,1760].forEach((f,i)=>tone(f,.12,t+i*.07,.05,.004,'square'))},ejder(t){for(let i=0;i<4;i++)tone(120+i*23,.34,t,1.25,.12,'sawtooth',44+i*7);hiss(420,.5,1,t+.05,1.2,.2);hiss(1600,.6,.45,t+.35,.8,.2)},alkis(){alkis(46,1.1)}};
let ses_=null;const sozluk=()=>{const s=window.speechSynthesis;if(!s)return null;ses_??=s.getVoices().find(v=>/^tr/i.test(v.lang))??null;return ses_};window.speechSynthesis?.addEventListener?.('voiceschanged',()=>{ses_=null;sozluk()});
export const turkceSes = () => !!sozluk();
/** Kırma sesini çalar. d: ürünün tarifi. Cihazda Türkçe ses yoksa söz yerine kısa bir zil duyulur. */
export function tepki(d){if(!son||!d)return;const s=d.f&&on()?A.currentTime+.02:0;if(s)FX[d.f]?.(s);if(!d.y)return;const v=sozluk();if(!v){if(!d.f)[988,784].forEach((f,i)=>bell(f,.2,i*.12,.4));return}
  setTimeout(()=>{if(!son)return;const u=new SpeechSynthesisUtterance(d.y);u.voice=v;u.lang=v.lang;u.rate=d.r??1;u.pitch=d.p??1;speechSynthesis.cancel();speechSynthesis.speak(u)},d.f?520:120)}
export { audio, on, tone, hiss, knock, bell, SND };
export const sesAcik = () => son, sesAyar = (v) => { son = v; if (!v) window.speechSynthesis?.cancel(); if (!v && A) A.suspend().catch(() => {}); };
export const saatA = () => A.currentTime;
/** Video kaydı için oyun seslerinin akışı. */
export const sesAkisi = () => { if (!A) return null; if (!ak) { ak = A.createMediaStreamDestination(); out.connect(ak); } return ak.stream; };
