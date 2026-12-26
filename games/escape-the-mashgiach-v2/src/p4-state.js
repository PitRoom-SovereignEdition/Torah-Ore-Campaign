/* ---------- state ---------- */
const P={x:2.5,z:5.5,yaw:0,pitch:0,vx:0,vz:0,h:1.62,crouch:0,run:0,sta:1,air:1,breath:0,bat:80,hid:null,step:0,bob:0,shoes:0,loud:0,key:0,cups:0,pages:[],leak:0,fear:0,moving:0};
const E={x:30.5,z:10.5,yaw:-PI/2,st:'wait',path:null,pi:0,t:0,sp:0,step:0,see:0,last:[0,0],seenT:99,goal:null,rp:0,keyT:0,near:0,checks:[],dw:0,home:'patrol'};
const G={on:0,paused:0,t:0,light:1,strikes:0,tens:0,busy:0,obj:'',seq:[],flash:0,shake:0,ds:0,buzz:0,nbuzz:150,nlt:22,dead:0,uses:{bed:0,closet:0},ev:{},win:0,grace:0,cl:0,f:{},nz:0,calm:0,chat:[],mute:0,why:'',cp:null,ti:0};
const DF=()=>[.82,1,1.17][S.d];
/* difficulty changes what he does, not only how fast he is */
const DIF=()=>({search:[1,2,3][S.d],wait:[0,.5,.85][S.d],fake:[0,.35,.65][S.d],keysTell:S.d==0,penWarn:[3,1,0][S.d],quietMove:[1.3,.35,.2][S.d],lies:[0,1,3][S.d],memory:S.d>=1,lightsOff:S.d>=1,tea:[24,18,13][S.d],urn:[18,15,12][S.d],round:[1.05,1.25,1.4][S.d],sweepPeek:S.d==2,buzz:[2,3.2,4][S.d],listen:[1.6,2.4,3.2][S.d],ln:[2.4,1.6,1][S.d],brk:[50,40,32][S.d],pry:[15,17,19][S.d],bimahSp:[.55,.62,.7][S.d],rush:[2.2,2.6,2.9][S.d]});
const clockAt=t=>{const m=67+(t/15|0);return(m/60|0)+':'+String(m%60).padStart(2,'0')};
const clock=()=>clockAt(G.t);
const after=(s,f)=>G.seq.push({t:G.t+s,f});
let subT=0;const say=(s,d=4)=>{$('sub').textContent=s;subT=d};
const val=f=>typeof f=='function'?f():f;
const own=()=>G.own;

/* ---------- where things are, in the words the boys use ---------- */
const RN={Seforim:'seforim room',Coats:'coat room',Electric:'electric room',Store:'store room',Linen:'linen room','His office':'office',Entry:'entry'},rn=n=>n.length>2?'the '+(RN[n]||n.toLowerCase()):n;
function locName(x,z){const r=roomAt(x,z);if(r)return 'in '+rn(r.n);
 let hall='hall';if(LV==1)hall=z<12.5?'front hall':z>17.5?'back hall':x<4.5?'west corridor':'east corridor';else{hall='beis medrash';if(hyp(x-22.5,z-15)<4.6)return 'by the bimah'}
 const fd=doors.filter(d=>!d.fire&&rm(d.r)).map(d=>({d,q:hyp(d.cx-x,d.cz-z)})).sort((a,b)=>a.q-b.q)[0];
 if(fd&&fd.q<3.6)return 'in the '+hall+' by '+rn(rm(fd.d.r).n);
 return 'in the '+hall}

/* ---------- group chat on the phone ---------- */
function msg(who,txt,img,hold=7,o={}){if(S.mute&&!o.force){G.missed=(G.missed||0)+1;G.chat.push({who,txt:(txt||'(photo)')+'  [missed: chat was off]',t:clock()});return}
 X.buzz();if(G.on&&!o.quiet)noise(P.x,P.z,DIF().buzz*(P.hid?1.25:1),'your phone buzzed',1);
 const m=document.createElement('div');m.className='m'+(who=='Unknown number'?' u':'');const b=document.createElement('b');b.textContent=who;m.append(b,txt||'');if(img){const i=new Image;i.src=img;i.alt='Photo of you from behind';m.append(i)}
 const q=$('msgs');q.prepend(m);/* a short landscape phone screen keeps one message, so the stick stays clear */while(q.children.length>(innerHeight<520?1:3))q.lastChild.remove();after(hold,()=>m.remove());G.chat.push({who,txt:txt||'(photo)',t:clock()})}
const mt=()=>{$('bM').textContent=S.mute?'Chat off':'Chat on';$('bM').classList.toggle('off',!!S.mute)};
function mute(){S.mute=!S.mute;saveS();mt();if(S.mute){$('msgs').innerHTML=''}if(G.on)say(S.mute?'Group chat muted. No buzzing, but you will miss where they see him.':'Group chat on. Every message buzzes, and he can hear it.',4)}

/* ---------- tasks ---------- */
const TASKS={};let objK='';
function enterTask(restore){const k=TASKS[LV][G.ti];if(!restore&&!k.nocp)checkpoint();G.tStart=G.t;G.tb=1;if(k.enter)k.enter(restore)}
function tasks(){const L=TASKS[LV];if(!L)return;let ch=0;while(G.ti<L.length-1&&!G.dead&&L[G.ti].ok()){G.ti++;ch=1;enterTask(0)}
 const k=L[G.ti],run=E.st=='chase'&&!P.hid,t=run?'Run':val(k.t),u=run?'Break his line of sight, then hide where he did not see you go.':val(k.s),w=run?(G.why?'He noticed you: '+G.why+'.':''):val(k.w)||'',key=t+u+w;
 if(key!=objK){objK=key;$('ot').textContent=t;$('os').textContent=u;$('ow').textContent=w;$('on').textContent=run?'He sees you':'Task '+(G.ti+1)+' of '+L.length;$('obj').classList.toggle('run',run)}
 if(G.tb){G.tb=0;$('bt').textContent=val(k.t);$('bs').textContent=val(k.w)||val(k.s);$('ban').classList.add('show');G.bh=G.t+4.6;X.pick()}if(G.bh&&G.t>G.bh){G.bh=0;$('ban').classList.remove('show')}
 const cd=G.cdEnd?Math.max(0,G.cdEnd-G.t):-1;$('cd').classList.toggle('hide',cd<0);if(cd>=0){$('cdt').textContent=(cd/60|0)+':'+String(Math.ceil(cd%60)%60).padStart(2,'0');$('cdl').textContent=G.cdLabel||''}
 /* where to point: the next door on the way, or the thing itself */
 G.mk=null;if(P.hid||run||G.t<(G.mkT||0))return;const a=k.at&&k.at();if(!a)return;const s0=near(P.x,P.z),n=a.d?[a.x,a.z-a.d.d]:near(a.x,a.z);if(!s0||!n)return;const p=path(s0[0],s0[1],n[0],n[1]);if(!p){G.mk={x:a.x,y:a.y,z:a.z,m:hyp(a.x-P.x,a.z-P.z)};return}
 let q=null;for(const c of p){const d=doorAt(c[0],c[1]);if(d&&hyp(d.cx-P.x,d.cz-P.z)>.7&&!d.open){q=d;break}}G.mk=q?{x:q.cx,y:1.5,z:q.cz,m:p.length}:{x:a.x,y:a.y+.25,z:a.z,m:hyp(a.x-P.x,a.z-P.z)}}
const pv3=new T.Vector3();
function marker(){const e=$('mk'),m=G.mk;if(!m||!S.m||G.busy||G.bh||G.note){e.style.opacity=0;return}cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();pv3.set(m.x,m.y,m.z).applyMatrix4(cam.matrixWorldInverse);const back=pv3.z>-.05;const w=innerWidth,h=innerHeight,f=h/2/Math.tan(cam.fov*PI/360);let x,y;if(back){x=pv3.x>=0?w:0;y=h*.5}else{x=w/2+pv3.x/-pv3.z*f;y=h/2-pv3.y/-pv3.z*f}const L=34,off=x<L||x>w-L||back;x=cl(x,L,w-L);y=cl(y,h*.26,off?h*.42:h*.6);e.style.opacity=1;e.style.transform=`translate(${x}px,${y}px)`;e.className=off?(x>w/2?'r':'l'):'';$('mm').textContent=Math.max(1,Math.round(m.m))+' m'}

/* ---------- readable notes (they stay in the pause screen once read) ---------- */
function showNote(title,lines,foot){G.note=1;const b=$('notebox');b.innerHTML='';const h=document.createElement('h3');h.textContent=title;b.append(h);for(const l of lines){const p=document.createElement('div');p.className=l[1]||'';p.textContent=l[0];b.append(p)}if(foot){const f=document.createElement('p');f.className='foot';f.textContent=foot;b.append(f)}const c=document.createElement('p');c.className='close';c.textContent=touch?'Tap to put it back':'E or click to put it back';b.append(c);$('note').classList.remove('hide');G.noteT=G.t;G.notes=G.notes||{};G.notes[title]={lines,foot}}
function hideNote(){if(!G.note)return;G.note=0;$('note').classList.add('hide')}

/* ---------- items ---------- */
const items=[];const glowT=tex(cv(64,64,g=>{const q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,244,205,.95)');q.addColorStop(.25,'rgba(255,236,180,.35)');q.addColorStop(1,'rgba(255,230,170,0)');g.fillStyle=q;g.fillRect(0,0,64,64)}));
const avail=o=>!o.avail||o.avail();
/* small things in the dark (dim) only glint when your light is on them */
function item(o){items.push(o);if(o.m)scene.add(o.m);if(o.m){if(o.dim)o.glint=1;o.gl=new T.Sprite(new T.SpriteMaterial({map:glowT,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending}));o.gl.position.set(o.m.position.x,o.m.position.y+(o.gy||.06),o.m.position.z);const z=o.glint?.42:o.id?.75:.4;o.gl.scale.set(z,z,z);scene.add(o.gl)}inter.push(o);return o}
function clearItems(){for(const o of items){if(o.m)scene.remove(o.m);if(o.gl)scene.remove(o.gl);const i=inter.indexOf(o);if(i>=0)inter.splice(i,1)}items.length=0}
function drop(o){const i=inter.indexOf(o);if(i>=0)inter.splice(i,1);if(o.m)scene.remove(o.m);if(o.gl)scene.remove(o.gl);const j=items.indexOf(o);if(j>=0)items.splice(j,1)}
function syncItems(){for(const o of items){const a=avail(o);if(o.m)o.m.visible=a;if(o.gl&&!a)o.gl.visible=false}}
function keyMesh(x,y,z,ring){const k=new T.Group();const one=(ox,rz)=>{const g=new T.Group(),a=new T.Mesh(new T.TorusGeometry(.035,.008,6,14),M.brass),b=new T.Mesh(box(.014,.13,.009),M.brass);b.position.y=-.1;const c=new T.Mesh(box(.045,.017,.009),M.brass);c.position.set(.022,-.15,0);g.add(a,b,c);g.position.x=ox;g.rotation.z=rz;k.add(g)};one(0,0);if(ring){one(.02,.35);one(-.02,-.3);const r=new T.Mesh(new T.TorusGeometry(.05,.006,6,18),M.metal);r.position.y=.04;k.add(r)}k.position.set(x,y,z);return k}
const PG=['Kislev 5742. Beds in the dorm: 41. Boys counted at one o\'clock: 41. Counted again on the way out: 42.','We stopped paying a man to do bed check in 5744. Nobody told him.','If the keys stop, he has not left. He is listening.','The names in red were here. Please stop telling their parents they went home.','Second seder, 5744. Thirty hats on the rack, twenty-nine boys in the room.','He sits with them now. They say he knows every line. They say he never turns a page.','We pulled the fuses so he would think everyone had gone to bed.'];
function extras(n,first,skip,banks=2){const spots=rooms.filter(r=>r.deskp&&!skip.includes(r.id)).sort(()=>R()-.5);
 for(let i=0;i<n;i++){const p=(i==0?rm(first):spots.filter(r=>r.id!=first)[i-1]).deskp,j=i+(LV==2?4:0),m=new T.Mesh(box(.15,.004,.21),M.paper);m.position.set(p[0],p[1]+.02,p[2]);m.rotation.y=R()*3;item({x:p[0],z:p[2],y:p[1],r:1.9,label:()=>'Read torn page',m,use(o){drop(o);X.paper();P.pages.push(j);showNote('A torn page',[['“'+PG[j]+'”']])}})}
 for(const q of spots.filter(r=>r.id!=first).slice(n-1,n-1+banks)){const p=q.deskp,m=new T.Mesh(box(.07,.025,.14),M.white);m.position.set(p[0]+.1,p[1]+.03,p[2]);item({x:p[0]+.1,z:p[2],y:p[1],r:1.9,label:()=>'Take power bank',m,use(o){drop(o);X.pick();P.bat=Math.min(100,P.bat+35);say('Phone charged to '+Math.round(P.bat)+'%. There are not many of these.')}})}
 for(const c of cupsW){c.g.visible=true;item({x:c.x,z:c.z,y:.15,r:1.6,label:()=>'Take washing cup',use(o){c.g.visible=false;drop(o);P.cups++;X.click();if(!G.ev.ct){G.ev.ct=1;say(touch?'Throw it to make him look somewhere else.':'G throws it. He goes to where it lands.')}}})}}
function wire(){for(const d of doors)inter.push({d,x:d.cx,z:d.cz,y:1.1,r:1.75,get hold(){return d.locked&&!(d.need&&d.need())?2.4:0},label(){const n=d.locked&&d.need&&d.need();return n||(d.locked?'Hold to unlock':d.open?'Close door':'Open door')},can:()=>!d.locked||!(d.need&&d.need()),
 use(){if(d.locked){d.locked=false;d.open=1;X.creak({x:d.cx,z:d.cz},2);return}if(d.open&&hyp(P.x-d.cx,P.z-d.cz)<.75)return;d.open=d.open?0:1;X.creak({x:d.cx,y:1,z:d.cz},P.crouch?.45:1);noise(d.cx,d.cz,P.crouch?2.6:5.5,'a door creaked',1)}});
 for(const h of hides)inter.push({h,x:h.bx,z:h.bz,y:h.type=='bed'?.35:1.2,r:h.r,label:()=>h.off?(h.type=='bed'?'Something is shoved under it':'Nailed shut'):h.type=='bed'?(h.table?'Hide under table':'Hide under bed'):'Hide in closet',can:()=>!h.off,use(){hide(h)}});
 if(G.inbed)inter.push({h:G.inbed,x:G.inbed.bx,z:G.inbed.bz,y:.78,r:1.7,label:()=>'Get into bed',use(){hide(G.inbed)}})}
