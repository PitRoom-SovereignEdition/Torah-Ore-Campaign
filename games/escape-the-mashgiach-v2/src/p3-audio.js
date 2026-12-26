/* ---------- audio ---------- */
let A=null,mst,rev,nb,drone,droneF;const au={};
function audio(){if(A){A.resume();return}try{A=new(window.AudioContext||webkitAudioContext)()}catch(e){return}
 mst=A.createGain();mst.gain.value=S.v;const cp=A.createDynamicsCompressor();cp.threshold.value=-10;cp.ratio.value=6;cp.attack.value=.002;mst.connect(cp).connect(A.destination);
 const sr=A.sampleRate;nb=A.createBuffer(1,sr*3,sr);{const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=R()*2-1}
 rev=A.createConvolver();const ir=A.createBuffer(2,sr*2.6,sr);for(let c=0;c<2;c++){const d=ir.getChannelData(c);let l=0;for(let i=0;i<d.length;i++){const t=i/d.length;l=l*.55+(R()*2-1)*.45;d[i]=l*Math.pow(1-t,3.2)}}rev.buffer=ir;const rg=A.createGain();rg.gain.value=.55;rev.connect(rg).connect(mst);
 au.amb=A.createGain();au.amb.gain.value=1;au.amb.connect(mst);
 const loop=(f,ty,q,g)=>{const s=A.createBufferSource();s.buffer=nb;s.loop=true;const b=A.createBiquadFilter();b.type=ty;b.frequency.value=f;b.Q.value=q;const v=A.createGain();v.gain.value=g;s.connect(b).connect(v).connect(au.amb);s.start();return{b,v}};
 au.rain=loop(2600,'bandpass',.4,.016);au.wind=loop(240,'bandpass',3,.07);
 const lf=A.createOscillator(),lg=A.createGain();lf.frequency.value=.07;lg.gain.value=110;lf.connect(lg).connect(au.wind.b.frequency);lf.start();
 drone=A.createGain();drone.gain.value=0;droneF=A.createBiquadFilter();droneF.type='lowpass';droneF.frequency.value=140;for(const f of[41,43.3,61.6,87.1]){const o=A.createOscillator();o.type='sawtooth';o.frequency.value=f;o.connect(droneF);o.start()}droneF.connect(drone).connect(mst)}
/* deliberate silence: the rain and wind drop out for a few seconds */
function hush(s){if(!A)return;const t=A.currentTime;au.amb.gain.cancelScheduledValues(t);au.amb.gain.setTargetAtTime(.04,t,.35);au.amb.gain.setTargetAtTime(1,t+s,1.2)}
function out(p,wet=.5,muf){const g=A.createGain();let n=g;if(muf){const f=A.createBiquadFilter();f.type='lowpass';f.frequency.value=muf;n.connect(f);n=f}
 if(p){const q=A.createPanner();q.panningModel='HRTF';q.distanceModel='inverse';q.refDistance=1.6;q.rolloffFactor=1.35;q.positionX.value=p.x;q.positionY.value=p.y??1.2;q.positionZ.value=p.z;n.connect(q);n=q}n.connect(mst);const w=A.createGain();w.gain.value=wet;n.connect(w).connect(rev);return g}
const env=(g,t,a,v,d)=>{g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d)};
function nz(o,t,f,ty,q,v,a,d,f2){const s=A.createBufferSource();s.buffer=nb;const b=A.createBiquadFilter();b.type=ty;b.frequency.setValueAtTime(f,t);if(f2)b.frequency.exponentialRampToValueAtTime(f2,t+a+d);b.Q.value=q;const g=A.createGain();env(g,t,a,v,d);s.connect(b).connect(g).connect(o);s.start(t,R()*2);s.stop(t+a+d+.05)}
function tn(o,t,ty,f,v,a,d,f2){const s=A.createOscillator();s.type=ty;s.frequency.setValueAtTime(f,t);if(f2)s.frequency.exponentialRampToValueAtTime(f2,t+a+d);const g=A.createGain();env(g,t,a,v,d);s.connect(g).connect(o);s.start(t);s.stop(t+a+d+.05)}
const snd=f=>(...a)=>{if(A&&A.state=='running')try{f(A.currentTime+.01,...a)}catch(e){}};
const muf=p=>p&&!los(cam.position.x,cam.position.z,p.x,p.z)?900:0;
const X={
 step:snd((t,v,sh)=>{const o=out(null,.25);nz(o,t,sh?900:300,'lowpass',1,v,.004,.09);tn(o,t,'sine',sh?120:80,v*.8,.003,.08,50)}),
 his:snd((t,p,v)=>{const o=out(p,.8,muf(p)?1300:0);nz(o,t,1800,'bandpass',1.4,v*1.1,.002,.05);tn(o,t,'sine',105,v*1.5,.003,.14,48);nz(o,t+.11,1200,'bandpass',1,v*.5,.002,.05)}),
 keys:snd((t,p,v)=>{const o=out(p,.5,muf(p)?2600:0);for(let i=0;i<6;i++){const q=t+R()*.28;tn(o,q,'sine',rr(2600,6200),v*rr(.05,.16),.001,rr(.05,.22));tn(o,q,'triangle',rr(3800,7400),v*.04,.001,.08)}}),
 knock:snd((t,p,n=3)=>{const o=out(p,.8,muf(p)?1400:0);for(let i=0;i<n;i++){nz(o,t+i*.48,420,'bandpass',2,2.6,.002,.09);tn(o,t+i*.48,'sine',150,2.2,.002,.13,80)}}),
 tap:snd((t,p)=>{const o=out(p,.5);for(const f of[1180,1730,2650])tn(o,t,'sine',f,.18,.001,.35);nz(o,t,2600,'bandpass',3,.4,.001,.03)}),
 creak:snd((t,p,v=1)=>{const o=out(p,.6,muf(p)?1500:0);let q=t;for(let i=0;i<26;i++){q+=rr(.012,.05);tn(o,q,'sawtooth',rr(260,420)+i*9,v*.16,.002,.03);nz(o,q,rr(700,1300),'bandpass',9,v*.5,.001,.03)}}),
 slam:snd((t,p)=>{const o=out(p,1);nz(o,t,500,'lowpass',1,5,.002,.3);tn(o,t,'sine',90,4,.002,.35,35)}),
 clang:snd((t,p)=>{const o=out(p,1);for(const f of[820,1370,2210,3140,4720])tn(o,t,'sine',f*rr(.97,1.03),.5,.001,rr(.3,.9));nz(o,t,3000,'highpass',1,1,.001,.05)}),
 jam:snd((t,p)=>{const o=out(p,1.2);nz(o,t,700,'bandpass',1.5,6,.001,.25);for(const f of[310,620,1240,1990])tn(o,t,'square',f,.25,.001,.5,f*.7);nz(o,t+.05,180,'lowpass',1,5,.002,.6);tn(o,t,'sine',70,4,.002,.5,30)}),
 lock:snd((t,p)=>{const o=out(p,.5);nz(o,t,1900,'bandpass',4,1.4,.001,.04);nz(o,t+.12,900,'bandpass',3,1.8,.001,.07);tn(o,t+.12,'square',140,.2,.001,.06)}),
 buzz:snd((t,p)=>{const o=out(p,.2);for(const k of[0,.42]){const s=A.createOscillator(),g=A.createGain();s.type='square';s.frequency.value=152;g.gain.setValueAtTime(.12,t+k);g.gain.setValueAtTime(0,t+k+.3);const f=A.createBiquadFilter();f.type='lowpass';f.frequency.value=480;s.connect(f).connect(g).connect(o);s.start(t+k);s.stop(t+k+.31)}}),
 bell:snd((t,p,v=1)=>{const o=out(p,.7,muf(p)?1800:0);for(let i=0;i<20;i++)for(const f of[1960,2940])tn(o,t+i*.055,'sine',f*rr(.99,1.01),v*.2,.001,.08)}),
 ring:snd((t)=>{const o=out(null,.6);for(let i=0;i<6;i++)tn(o,t+i*.13,'triangle',[880,1174,1396,1174,880,1174][i],.35,.004,.16)}),
 pen:snd((t,p,n=12,sl=1)=>{const o=out(p,.15);let q=t;for(let i=0;i<n;i++){nz(o,q,rr(3200,5200),'bandpass',2,.75,.02,rr(.05,.16)*sl,rr(2200,4200));q+=rr(.09,.24)*sl}}),
 chair:snd((t,p)=>{const o=out(p,.4);let q=t;for(let i=0;i<14;i++){q+=rr(.02,.05);tn(o,q,'sawtooth',rr(140,220),.25,.004,.04);nz(o,q,rr(400,800),'bandpass',6,.6,.002,.04)}}),
 heart:snd((t,v)=>{const o=out(null,0);tn(o,t,'sine',62,v,.01,.13,38);tn(o,t+.2,'sine',55,v*.7,.01,.15,34)}),
 breath:snd((t,v,inn)=>{const o=out(null,.05);nz(o,t,inn?900:600,'bandpass',1.2,v,.28,.42,inn?1500:420)}),
 hisbreath:snd((t,p,v=1)=>{const o=out(p,.2);nz(o,t,500,'bandpass',1.5,v*.9,.5,.8,300)}),
 gasp:snd((t)=>{const o=out(null,.4);nz(o,t,700,'bandpass',1.4,1.3,.18,.35,2300)}),
 whisper:snd((t,p)=>{const o=out(p,.6);let q=t;for(let i=0;i<9;i++){nz(o,q,pick([900,1400,2100,2900]),'bandpass',5,.9,.03,rr(.06,.2),pick([1100,1800]));q+=rr(.08,.22)}}),
 click:snd((t,p)=>{const o=out(p,.4);nz(o,t,2400,'bandpass',3,1,.001,.03);nz(o,t+.07,1500,'bandpass',3,.8,.001,.04)}),
 clunk:snd((t,p)=>{const o=out(p,1);nz(o,t,300,'lowpass',2,3,.002,.16);tn(o,t,'square',70,.3,.002,.1)}),
 pick:snd((t)=>{const o=out(null,.2);nz(o,t,1600,'bandpass',1,.5,.01,.09);tn(o,t+.04,'triangle',620,.1,.005,.12)}),
 paper:snd((t,p)=>{const o=out(p,.2);for(let i=0;i<5;i++)nz(o,t+i*.05,rr(2500,5000),'bandpass',1.5,.5,.01,.06)}),
 rustle:snd((t,p,v=1)=>{const o=out(p,.15);for(let i=0;i<8;i++)nz(o,t+i*.07,rr(1200,2600),'bandpass',1.2,.35*v,.03,.09)}),
 pour:snd((t,p)=>{const o=out(p,.4);nz(o,t,1100,'bandpass',2,.9,.3,1.6,1600)}),
 spoon:snd((t,p)=>{const o=out(p,.4);for(let i=0;i<3;i++)tn(o,t+i*.11,'sine',rr(3900,4700),.2,.001,.12)}),
 mutter:snd((t,p)=>{const o=out(p,.4);for(let i=0;i<4;i++){const f=A.createBiquadFilter();f.type='bandpass';f.frequency.value=pick([420,600,800]);f.Q.value=4;f.connect(o);tn(f,t+i*.2,'sawtooth',rr(95,125),1.1,.04,.15,88)}}),
 snore:snd((t,p)=>{const o=out(p,.2,700);nz(o,t,240,'bandpass',3,.5,.7,.6);tn(o,t+.1,'sawtooth',48,.12,.5,.6)}),
 thunder:snd((t,v)=>{const o=out(null,.9);nz(o,t,260,'lowpass',.6,v,.08,2.8,50);nz(o,t+.3,160,'lowpass',.6,v*.8,.3,2.6,40)}),
 rise:snd((t,d=2.5)=>{const o=out(null,.5);for(const f of[180,191,203]){const s=A.createOscillator(),g=A.createGain();s.type='sawtooth';s.frequency.setValueAtTime(f,t);s.frequency.exponentialRampToValueAtTime(f*2.6,t+d);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.06,t+d);g.gain.linearRampToValueAtTime(0,t+d+.03);s.connect(g).connect(o);s.start(t);s.stop(t+d+.05)}}),
 chase:snd((t)=>{const o=out(null,.3);for(const f of[55,58.3])tn(o,t,'sawtooth',f,.28,.01,.22,f*.8);nz(o,t,140,'lowpass',2,1,.004,.12)}),
 sting:snd((t,big=1)=>{const o=out(null,.7),ws=A.createWaveShaper(),c=new Float32Array(257);for(let i=0;i<257;i++)c[i]=Math.tanh((i/128-1)*5);ws.curve=c;const g=A.createGain();g.gain.value=.75*big;ws.connect(g).connect(o);
  for(const f of[311,329,466,494,740,784,1108,1174,1661]){const s=A.createOscillator(),e=A.createGain();s.type='sawtooth';s.frequency.setValueAtTime(f*.9,t);s.frequency.linearRampToValueAtTime(f*1.12,t+.1);s.frequency.linearRampToValueAtTime(f*rr(.8,1.05),t+1.3);env(e,t,.006,.16,1.3);const l=A.createOscillator(),lg=A.createGain();l.frequency.value=rr(17,31);lg.gain.value=f*.05;l.connect(lg).connect(s.frequency);l.start(t);l.stop(t+1.4);s.connect(e).connect(ws);s.start(t);s.stop(t+1.4)}
  nz(ws,t,2400,'bandpass',.6,1.1,.004,.9,700);nz(g,t,90,'lowpass',1,5,.004,.8);tn(g,t,'sine',120,3,.004,1.2,28)})};
/* the tea urn: 0 off, 1 heating (low rumble), 2 boiling (rattle and whistle) */
function urnSound(level,p){if(!A)return;if(!au.urn){const o=out(p,.4);const s=A.createBufferSource();s.buffer=nb;s.loop=true;const f=A.createBiquadFilter();f.type='lowpass';f.frequency.value=320;const g=A.createGain();g.gain.value=0;s.connect(f).connect(g).connect(o);s.start();const w=A.createOscillator();w.frequency.value=1850;const wg=A.createGain();wg.gain.value=0;const lf=A.createOscillator();lf.frequency.value=6;const lg=A.createGain();lg.gain.value=40;lf.connect(lg).connect(w.frequency);lf.start();w.connect(wg).connect(o);w.start();au.urn={g,f,wg}}
 const u=au.urn,t=A.currentTime;u.g.gain.setTargetAtTime(level==0?0:level==1?.35:1.3,t,level==2?.15:.8);u.f.frequency.setTargetAtTime(level==2?1500:320,t,.4);u.wg.gain.setTargetAtTime(level==2?.06:0,t,.4)}
