/* ================= CAUGHT: every capture looks different, says why, and changes something ================= */
function caught(kind,why){if(G.busy||G.dead||G.win)return;G.dead=1;G.busy=1;G.why=why||G.why||'he got to you';hideNote();
 const h=P.hid;G.cap={k:0,kind,h,y0:P.yaw,p0:P.pitch,st:0};E.sp=0;him.visible=true;spot.intensity=0;
 if(kind=='closet'&&h){sitF(him,0);E.x=h.fx;E.z=h.fz;E.yaw=Math.atan2(h.bx-h.fx,h.bz-h.fz)}
 else if(kind=='bed'&&h){sitF(him,0);E.x=h.fx;E.z=h.fz;E.yaw=Math.atan2(h.x-h.fx,h.z-h.fz)}
 else if(kind=='inbed'){sitF(him,0);E.x=2.45;E.z=2.75;E.yaw=Math.atan2(P.x-E.x,P.z-E.z)}
 else if(kind=='count'){sitF(him,0);const a=P.yaw;let q=2.6;while(q>1.2&&blocked(P.x+Math.sin(a)*q,P.z+Math.cos(a)*q))q-=.2;E.x=P.x+Math.sin(a)*q;E.z=P.z+Math.cos(a)*q;E.yaw=Math.atan2(P.x-E.x,P.z-E.z);him.visible=false}
 else if(kind=='office'){E.yaw=Math.atan2(P.x-E.x,P.z-E.z)}
 G.cap.y1=Math.atan2(-(E.x-P.x),-(E.z-P.z));X.sting(kind=='count'?.4:.7);hush(6)}
function capStep(dt){const c=G.cap;c.k+=dt;const k=c.k,face=()=>{P.yaw=c.y0+angd(c.y0,c.y1)*cl(k/.25,0,1)};
 sl.intensity=0;switch(c.kind){
 case'hall':face();P.pitch=lerp(P.pitch,.28,dt*6);him.arms[1].rotation.x=lerp(him.arms[1].rotation.x,-1.45,dt*4);him.arms[1].l.rotation.x=lerp(him.arms[1].l.rotation.x,-.4,dt*4);if(k>.5){E.x+=(P.x-E.x)*dt*.8;E.z+=(P.z-E.z)*dt*.8}sl.intensity=.05;break;
 case'closet':if(k>.5&&!c.st){c.st=1;X.creak({x:c.h.x,z:c.h.z},2.2);$('slats').classList.add('hide');G.flash=S.r?.1:.25}if(c.st)sl.intensity=.12;P.pitch=lerp(P.pitch,.35,dt*3);break;
 case'bed':/* his shoes, then he bends down to look under */if(k>.9){him.position.y=lerp(him.position.y,-1.25,dt*3)}P.pitch=lerp(P.pitch,.1,dt*3);sl.intensity=.04;break;
 case'inbed':face();P.pitch=lerp(P.pitch,.7,dt*3);if(!c.st&&k>.3){c.st=1;X.pen({x:E.x,y:1.4,z:E.z},10)}him.b.rotation.x=lerp(him.b.rotation.x,.35,dt*2);sl.intensity=.05;break;
 case'office':face();if(!c.st&&k>.25){c.st=1;sitF(him,0);E.seated=0;X.chair({x:E.x,z:E.z})}P.pitch=lerp(P.pitch,.25,dt*4);sl.intensity=.05;break;
 case'count':if(!c.st){c.st=1;X.pen(null,14);say('“'+clock()+'. Room 1. Not in bed.”',3)}if(k>1.5){him.visible=true;P.yaw=c.y0+angd(c.y0,c.y1)*cl((k-1.5)/.6,0,1)}break}
 if(c.kind!='bed'&&c.kind!='count')him.position.y=0;
 if(k>(c.kind=='count'?2.6:1.8)&&!c.done){c.done=1;$('blk').style.opacity=1;X.slam(null);G.ds=1;sl.intensity=0;const kind=c.kind,h=c.h;after(.9,()=>{G.cap=null;him.visible=false;him.b.rotation.x=0;him.position.y=0;sheet(kind,h)})}}
/* what changes after each capture */
function consequence(kind,h){const s=G.strikes;
 if(s==1){if(h&&(h.type=='closet'||h.type=='bed')){h.off=1;G.cons.push({h});return h.type=='closet'?'The closet you were in has been nailed shut.':h.table?'A bench has been jammed under the table you used.':'Something heavy has been shoved under the bed you used.'}
  const c=doors.filter(d=>!d.locked&&!d.fire&&(LV==1?['n4','n6','s6','c1']:['a3','b4']).includes(d.r)&&!(d.r=='c1'&&G.ti<=3));const d=pick(c);if(d){lockDoor(d);G.cons.push({d});return 'He locked '+(rm(d.r).n.length>2?'the '+rm(d.r).n.toLowerCase():'room '+rm(d.r).n)+'. One less place to go.'}return ''}
 if(s==2&&LV==2){const l=pick(learners.filter(l=>l.g.visible&&!l.extra&&!l.awake));if(l){l.awake=1;G.cons.push({l});return 'One of the learners is watching the aisle now. Walk past him standing up and he calls out.'}return ''}
 if(s==2){const q=pick(sleepers.filter(q=>!q.awake&&!(G.pz&&G.pz.bed&&q==G.pz.bed.sl)));if(q){q.awake=1;G.cons.push({q});const r=roomAt(q.x,q.z);return 'The boy in '+(r?'room '+r.n:'the next room')+' is awake now. If you go near him, he will talk.'}return ''}
 return ''}
function sheet(kind,h){const s=++G.strikes,b=$('sheet'),third=s>=3,n=LV==1?['Levi, A.','Katz, D.','Brandt, Y.']:['Halpern, Z.','Stern, M.','Adler, B.'],st=LV==1?['in bed','out of bed','out again','still out']:['learning','wandering','wandering again','still wandering'];G.on=0;if(document.pointerLockElement)document.exitPointerLock();
 const ch=third?'':consequence(kind,h);const where=G.cp?(G.cp.mid?(LV==1?'from the moment the lock jammed':'from the moment the fuse box banged'):'from the start of task '+(G.cp.ti+1)):'';
 b.innerHTML=`<h2>${LV==1?'Night attendance':'Beis medrash, after midnight'}</h2><ol>${n.map(x=>`<li><span>${x}</span><span>${st[0]}</span></li>`).join('')}${[...Array(Math.min(s,3))].map((_,i)=>`<li class="x"><span>You</span><span>${st[i+1]}</span></li>`).join('')}</ol><p class="why"><b>Why: </b><span id="whyt"></span></p><p id="cons"></p><p class="cpl"></p><button id="cont">${third?'Try again':'Wake up'}</button>`;
 $('whyt').textContent=G.why+'.';$('cons').textContent=third?'Three times tonight. He writes your name in red. Nothing else changes: you go back '+where+'.':ch;b.querySelector('.cpl').textContent=third?'':'You go back '+where+'.';
 $('caught').classList.remove('hide');$('hud').classList.add('hide');$('cont').onclick=()=>{$('caught').classList.add('hide');if(third)G.strikes=0;restore();lock()}}

/* ---------- checkpoints: being caught never costs more than a few minutes ---------- */
function checkpoint(mid){G.cp={ti:G.ti,mid:mid||null,f:JSON.parse(JSON.stringify(G.f)),P:{key:P.key,shoes:P.shoes,loud:P.loud,pillow:P.pillow,bat:P.bat,cups:P.cups,spare:P.spare,bar:P.bar},doors:doors.map(d=>[d.open,d.locked,d.need]),lamps:lamps.map(l=>l.on),cph:G.cph||null,t:G.t}}
function placeAway(){/* put him well away from you and from where you are headed */const k=TASKS[LV][G.ti],a=k&&k.at&&k.at(),s0=near(P.x,P.z),n=a&&near(a.x,a.z),pp=(n&&s0&&path(s0[0],s0[1],n[0],n[1]))||[s0||[P.x,P.z]];let b=null,bs=-1;
 for(const p of pts){const r0=roomAt(p[0],p[1]),dr=r0&&doors.find(d=>d.r==r0.id);if(dr&&dr.locked)continue;let m=hyp(p[0]-P.x,p[1]-P.z);for(const c of pp)m=Math.min(m,hyp(p[0]-c[0],p[1]-c[1]));if(m+R()*2>bs)bs=m+R()*2,b=p}if(b){E.x=b[0];E.z=b[1]}}
function restore(){const c=G.cp;hideNote();G.seq.length=0;$('msgs').innerHTML='';$('slats').classList.add('hide');G.ti=c.ti;G.f=JSON.parse(JSON.stringify(c.f));
 Object.assign(P,c.P,{hid:null,crouch:0,sta:1,air:1,breath:0,leak:0,run:0,vx:0,vz:0,pitch:0,h:1.62,bat:Math.max(c.P.bat,40)});
 doors.forEach((d,i)=>{[d.open,d.locked,d.need]=c.doors[i];d.ang=d.open?1.52:0;d.byE=0;d.lockMe=0});lamps.forEach((l,i)=>{l.on=c.lamps[i]});G.cph=c.cph;
 G.cdEnd=0;G.urnT=0;G.urnBoil=0;if(G.urnLed)G.urnLed.visible=false;urnSound(0);
 Object.assign(E,{path:null,see:0,seenT:99,saw:null,chk:null,checks:[],ck:0,ckk:0,near:0,dw:0,sc:null,pen:null,seated:0,rl:null,ro:null,home:'patrol',cw:0,revisit:null,lamp:null,atG:0,ls:0,lsi:0,fs:0,atL:0,st:'patrol',t:0,sp:0,yaw:0});sitF(him,0);him.visible=true;him.b.rotation.x=0;him.position.y=0;
 const sp=c.mid?c.mid.spawn:SPAWN[LV][G.ti];Object.assign(P,{x:sp[0],z:sp[1],yaw:sp[2]});placeAway();
 if(c.mid)c.mid.enter();else{const k=TASKS[LV][G.ti];if(k.enter)k.enter(1);if(E.st=='patrol'&&!E.path)patrol(1)}
 for(const q of G.cons){if(q.h)q.h.off=1;if(q.d&&!q.d.locked)lockDoor(q.d);if(q.q)q.q.awake=1;if(q.l)q.l.awake=1}
 if(LV==2)restore2();
 /* back to the moment the lock jammed: you start hidden in the nearest closet, so you can listen to where he goes */
 if(c.mid&&c.mid.hideIn){const h=hides.filter(q=>q.type=='closet'&&!q.off).sort((a,b)=>hyp(a.fx-P.x,a.fz-P.z)-hyp(b.fx-P.x,b.fz-P.z))[0];if(h&&hyp(h.fx-P.x,h.fz-P.z)<8){G.grace=1;hide(h);h.n--;G.uses.closet--;G.used.pop();E.saw=null;P.x=h.x;P.z=h.z}}
 ghost.visible=false;G.coat=null;Object.assign(G,{on:1,dead:0,busy:0,cap:null,grace:6,calm:0,ne:30,buzz:0,tb:1,nz:Math.min(G.nz,30)});objK='';
 $('blk').style.opacity=0;$('hud').classList.remove('hide');$('bQ').classList.add('hide');
 say(G.strikes==1?'You are back. You do not remember walking here.':G.strikes==2?'Your blanket has been tucked in. Tightly.':'The page with your name on it is still warm.',5);last=performance.now()}

/* ---------- starting and winning ---------- */
function begin(n){$('caught').classList.add('hide');$('menu').classList.add('hide');$('load').classList.remove('hide');setTimeout(()=>{if(n!=LV||!rooms.length)build(n);start();$('load').classList.add('hide')},60)}
function start(){clearItems();hideNote();
 Object.assign(P,{x:2.5,z:5,yaw:PI+.5,pitch:0,h:1.62,hid:null,crouch:0,sta:1,air:1,breath:0,leak:0,bat:80,shoes:0,loud:0,key:0,cups:0,pages:[],run:0,pillow:0,spare:0,bar:0,vx:0,vz:0});
 Object.assign(E,{x:30.5,z:10.5,yaw:-PI/2,st:'wait',path:null,see:0,seenT:99,near:0,t:0,dw:0,saw:null,chk:null,checks:[],ck:0,sc:null,pen:null,seated:0,rl:null,home:'patrol',cw:0});sitF(him,0);
 Object.assign(G,{on:1,paused:0,t:0,light:1,strikes:0,tens:0,busy:0,dead:0,seq:[],uses:{bed:0,closet:0,inbed:0},ev:{},win:0,grace:0,cap:null,buzz:0,nbuzz:rr(150,210),nlt:20,ne:50,turn:0,f:{},nz:0,calm:0,chat:[],missed:0,why:'',cp:null,ti:0,used:[],cons:[],cph:null,occ:null,cdEnd:0,urnT:0,lies:0,ct:20,cn:0,zt:0,coat:null,notes:{},mkT:0,lastFk:'',fk:{},lk:0,teaK:1,offs:0,lastRevisit:0,lastFake:0,tb:0,bh:0,mk:null,bright:0,silT:0,woke:0});
 for(const h of hides){h.n=0;h.off=0}for(const q of sleepers){q.w=0;q.awake=0;q.up=0}doors.forEach(d=>{d.open=0;d.ang=0;d.locked=d.lock0;d.need=d.lock0?d.need0:undefined;d.byE=0});
 coats.forEach(c=>c.g.visible=true);lamps.forEach(l=>l.on=l.on0);if(G.extraHat)G.extraHat.visible=false;if(G.urnLed)G.urnLed.visible=false;urnSound(0);
 $('msgs').innerHTML='';ghost.visible=false;him.visible=true;objK='';$('ban').classList.remove('show');for(const i of['ot','os','on','ow'])$(i).textContent='';
 PLACE[LV]();syncItems();for(const i of['menu','set','caught'])$(i).classList.add('hide');$('hud').classList.remove('hide');$('blk').style.opacity=0;if(touch)$('pads').classList.remove('hide');mt();
 G.ti=0;enterTask(0);G.tb=0;after(10,()=>G.tb=1);last=performance.now()}
function win(){G.win=1;G.busy=1;G.dead=1;E.st='wait';him.visible=true;sitF(him,0);G.wx=doors.find(d=>d.r=='s3').cx;G.cdEnd=0;say('');
 msg('Shmuli',LV==1?'why r u back in bed':'im in the beis medrash. who r u',0,20,{force:1,quiet:1});after(2.6,()=>msg('Shmuli',LV==1?'u just walked in and lay down':'ur sitting right next to me',0,20,{force:1,quiet:1}));after(5.4,()=>{G.ds=.6;X.keys({x:G.wx,y:-1,z:26},3)});
 after(6.6,()=>{X.clunk(null);G.on=0;$('blk').style.opacity=1;if(document.pointerLockElement)document.exitPointerLock();const m=G.t/60|0,s=String(G.t%60|0).padStart(2,'0'),nx=MAP[LV+1];
  $('sheet').innerHTML=`<h2>${LV==1?'You made it to the stairs':'You made it to the basement'}</h2><ol><li><span>Time</span><span>${m}:${s}</span></li><li><span>Torn pages</span><span>${P.pages.length} of ${LV==1?4:3}</span></li><li><span>${LV==1?'Boys you woke':'Learners you stopped'}</span><span>${G.woke||0}</span></li>${LV==2?`<li><span>Basement door</span><span>${G.f.forced?'forced':'opened with the power on'}</span></li>`:''}</ol><p>${LV==1?'Below you is the beis medrash. Someone is learning in there, in the dark.':G.f.forced?'The door will not shut behind you. Below you is the kitchen. Something is moving the pots. It stops.':'Below you is the kitchen. Something is moving the pots.'}</p><button id="cont">${nx?'Go to Level 2':'Back to the menu'}</button>`;
  $('hud').classList.add('hide');$('caught').classList.remove('hide');$('cont').onclick=()=>{if(nx){begin(LV+1);lock()}else{$('caught').classList.add('hide');$('menu').classList.remove('hide')}}})}
