/* ================= DIRECTOR: chat, pressure, scares (each scare at most once a night) ================= */
/* a photo of you from behind, taken from where nobody is standing */
function photo(){const o={y:hemi.intensity,p:cam.position.clone(),r:cam.rotation.clone(),gv:ghost.visible,hv:him.visible};let d=2.3;while(d>.8&&opaque(P.x+Math.sin(P.yaw)*d,P.z+Math.cos(P.yaw)*d))d-=.1;
 bochur.visible=true;bochur.position.set(P.x,0,P.z);bochur.rotation.y=P.yaw+PI;ghost.visible=him.visible=ph.visible=dust.visible=false;hemi.intensity=.55;cam.position.set(P.x+Math.sin(P.yaw)*d,2.15,P.z+Math.cos(P.yaw)*d);cam.rotation.set(-.3,P.yaw,.07);cam.updateMatrixWorld();draw();
 const c=$('c'),w=c.width,h=c.height,a=Math.min(w,h*1.3),b=a/1.3;const u=cv(360,277,g=>g.drawImage(c,(w-a)/2,(h-b)/2,a,b,0,0,360,277)).toDataURL('image/jpeg',.75);
 bochur.visible=false;ph.visible=dust.visible=true;ghost.visible=o.gv;him.visible=o.hv;hemi.intensity=o.y;cam.position.copy(o.p);cam.rotation.copy(o.r);return u}
/* far visible end of the hall the player faces */
function corridorFar(){const ax=-Math.sin(P.yaw);if(Math.abs(ax)<.7)return null;let z;if(LV==1){if(!((P.z>9&&P.z<12)||(P.z>18&&P.z<21)))return null;z=P.z<12?10.5:19.5}else{z=[9.5,12.5,16.5,20.5].find(q=>Math.abs(P.z-q)<.8);if(z==null)return null}
 for(let d=13;d>6;d--){const x=P.x+Math.sign(ax)*d;if(x>1.5&&x<44&&!furn[I(x,z)]&&los(P.x,P.z,x,z))return[x,z]}return null}
function show(x,z,t){sitF(ghost,0);ghost.visible=true;ghost.position.set(x,0,z);ghost.face=1;ghost.arms.forEach(a=>a.rotation.x=0);ghost.until=G.t+t}
/* lightning: the windows flash. Twice a night at most, he is standing at the end of the hall in it */
function lightning(){G.flash=S.r?.35:1;const c=corridorFar();if(c&&(G.ev.lf||0)<2&&G.t>60&&hyp(E.x-c[0],E.z-c[1])>4&&R()<.6&&!P.hid){G.ev.lf=(G.ev.lf||0)+1;show(c[0],c[1],.42)}
 const r=roomAt(P.x,P.z);if(!c&&r&&!G.ev.win&&G.t>100){const w=wins.find(w=>roomAt(w.x,w.z+w.dir)==r&&inView(w.x,1.6,w.z,.8));if(w){G.ev.win=1;sitF(ghost,0);ghost.visible=true;ghost.position.set(w.x,-.2,w.z-w.dir*.02);ghost.rotation.y=w.dir>0?0:PI;ghost.face=0;ghost.until=G.t+.5;after(.1,()=>X.sting(.35))}}
 after(rr(.5,2),()=>X.thunder(1.6))}

/* ---------- the group chat ---------- */
const BOYS=['Shmuli','Yanky','Avi','Eli','Mendy'];let lastBoy='';
const boy=()=>{let b;do b=pick(BOYS);while(b==lastBoy);lastBoy=b;return b};
function chatTick(dt){if(!(LV==1?G.f.count:G.f.chat)||G.win||E.st=='wait')return;G.zt=(G.zt||0)-dt;if(G.zt<=0){G.zt=14;G.zold=G.znow;G.znow=locName(E.x,E.z)}
 G.ct=(G.ct??20)-dt;if(G.ct>0)return;G.ct=rr(25,35);const ph=G.cph||(G.ti<=(LV==1?2:1)?'A':'B'),D=DIF(),d=dP();
 if(E.st=='chase'){msg(boy(),'WHO IS RUNNING',0,5);return}
 if(ph=='A'){msg(boy(),pick(LV==1?['hes ','saw him ','careful hes ']:['from my window: hes ','hes ','i can see him. hes '])+locName(E.x,E.z),0,7);return}
 if(ph=='B'){/* late, and sometimes wrong: you can still learn from them, carefully */G.lies=G.lies||0;if(G.lies<D.lies&&R()<.5){G.lies++;const p=pick(pts.filter(p=>hyp(p[0]-E.x,p[1]-E.z)>14));msg(boy(),'hes '+locName(p[0],p[1]),0,7);G.lieT=G.t;return}
  msg(boy(),(R()<.5?'hes ':'he was ')+(D.lies?G.zold||G.znow:G.znow),0,7);return}
 /* C: the number you don't have */G.cn=(G.cn||0)+1;if(G.cn%2==0){msg(boy(),G.cn==2?'who is that number??':pick(['hes ','he was '])+(G.zold||G.znow),0,7);return}
 const r=roomAt(P.x,P.z),h=P.hid;let t;
 if(h)t=h.type=='closet'?'it smells like old coats in there doesnt it':h.table?'its dusty under that table isnt it':h.type=='bed'?'you can see under the door from there. so can he':'he knows that bed';
 else if(G.light)t=LV==1?'turn your light off. he can see it from the stairs':'turn your light off. they stop when it touches them';else if(P.crouch)t='why are you crawling';else if(r)t='why are you in '+(r.n.length>2?rn(r.n):'room '+r.n);else t=d<10?'dont turn around':'you walk like him now';
 msg('Unknown number',t,0,7)}

/* ---------- pressure: never more than about thirty quiet seconds ---------- */
function pressure(dt){const d=dP(),v=los(E.x,E.z,P.x,P.z);
 if(G.cdEnd||['chase','investigate','search','lurk','fakeleave','lured'].includes(E.st)||(d<9&&v)||d<6||(E.st=='round'&&d<13)||(E.st=='bimah'&&d<11)||(E.st=='write'&&roomAt(P.x,P.z)?.id=='c5'))G.calm=0;else G.calm+=dt;
 if(G.calm<[30,26,22][S.d]||G.dead||G.busy)return;G.calm=0;
 /* he comes your way. The boys warn you first, if you let them. From his desk he only steps out to look down the hall */
 if(!['patrol','write','guard','bimah'].includes(E.st))return;let b=null;
 if(E.st=='write')b=[37.5,11.2];else{let bs=1e9;for(const p of pts){const q=hyp(p[0]-P.x,p[1]-P.z);if(q<4||q>10)continue;const s=Math.abs(q-7)+rr(0,3);if(s<bs)bs=s,b=p}}if(!b)return;
 const home=E.st;if(E.st=='bimah'){E.mur=0;E.bk=null}if(E.st=='write'){sitF(him,0);E.seated=0;E.pen=null;X.chair({x:E.x,z:E.z})}
 if(G.cph!='C'&&!S.mute)msg(boy(),home=='write'?'his chair just moved':home=='bimah'?'he left the bimah. hes coming ur way':pick(['hes coming ur way','he just walked past my door. going ur way','he turned around. towards u']),0,6);
 E.home=home;E.sc=[{go:[b[0],b[1]],sp:1.3},{wait:rr(3,6),face:Math.atan2(P.x-b[0],P.z-b[1])},{fn:()=>{E.sc=null;goHome()}}];E.st='script';E.t=0}

/* ---------- room changes and scares ---------- */
function director(dt){const d=dP();G.tens=cl(G.tens+(d<7?.06:-.025)*dt,0,1);
 if(ghost.visible&&ghost.until&&G.t>ghost.until){ghost.visible=false;ghost.until=0;ghost.face=0}
 if(ghost.visible&&ghost.face)ghost.rotation.y=Math.atan2(P.x-ghost.position.x,P.z-ghost.position.z);
 G.nlt-=dt;if(G.nlt<=0){G.nlt=rr(30,55);lightning()}
 const r=roomAt(P.x,P.z);if(LV==1){
 /* the empty bed in Dovi's room is not empty when you come back */
 const o=G.occ;if(o&&o.armed&&o.bed){const b=o.bed,see=inView(b.bx,.8,b.bz,.5)&&los(P.x,P.z,b.bx,b.bz);
  if(o.st==null&&!see&&r!=G.pz.B&&hyp(P.x-b.bx,P.z-b.bz)>6){o.st=1;if(!o.g){const g=new T.Group(),q=new T.Mesh(lump(.8,.28,1.4,7),M.b2);q.position.y=.72;q.castShadow=true;const hh=new T.Mesh(ss,M.hair);hh.scale.set(.1,.11,.12);hh.position.set(0,.8,-b.dir*.7);g.add(q,hh);g.position.set(b.bx,0,b.bz);WR.add(g);o.g=g}o.g.visible=true}
  else if(o.st==1&&see&&hyp(P.x-b.bx,P.z-b.bz)<6){o.t+=dt;if(o.t>1.2){o.st=2;X.snore({x:b.bx,y:.7,z:b.bz})}}
  else if(o.st==2&&!see){o.st=3;o.armed=0;o.g.visible=false;X.creak({x:b.bx,y:.6,z:b.bz},.4);after(2,()=>{if(roomAt(P.x,P.z)==G.pz.B)say('Nobody was meant to sleep in that bed.',3)})}}
 /* an extra hat on the coat rack after you take his keys */
 if(G.f.extraHatArm&&G.extraHat&&!G.ev.hat&&r?.id=='c4'&&!inView(G.extraHat.position.x,1.9,G.extraHat.position.z,.3)){G.ev.hat=1;G.extraHat.visible=true;after(4,()=>{if(roomAt(P.x,P.z)?.id=='c4'&&!S.mute)msg('Unknown number','count the hats',0,6)})}
 /* a door you passed is open behind you */
 if(!G.ev.dopen&&G.t>150&&!r&&!P.hid){const D=doors.find(q=>!q.open&&!q.locked&&!q.fire&&rm(q.r)&&rm(q.r).beds&&hyp(q.cx-P.x,q.cz-P.z)>6&&hyp(q.cx-P.x,q.cz-P.z)<12&&!inView(q.cx,1,q.cz,.2)&&hyp(q.cx-E.x,q.cz-E.z)>8);if(D&&R()<dt*.05){G.ev.dopen=1;D.open=1;D.ang=1.52}}
 }
 if(G.coat||G.grace>0||E.st=='chase'||P.hid||G.busy)return;
 /* in the coat room, one of the coats is facing you */
 if(LV==1&&r?.id=='c4'&&!G.ev.coat&&G.t>40){const c=coats.filter(c=>hyp(c.x-P.x,c.z-P.z)<3.4&&inView(c.x,1.6,c.z,.75))[0];if(c){G.ev.coat=1;sitF(ghost,0);c.g.visible=false;ghost.visible=true;ghost.until=0;ghost.face=0;ghost.position.set(c.x,-.13,c.z);ghost.rotation.y=c.y0;ghost.head.rotation.y=0;G.coat={c,t:0,y0:c.y0}}return}
 G.ne=(G.ne??40)-dt;if(G.ne>0)return;G.ne=rr(26,44);
 /* the photo, once the number is in the chat */
 if(G.cph=='C'&&!G.ev.photo&&!roomAt(P.x,P.z)&&d>7&&!S.mute){G.ev.photo=1;const u=photo();msg('Unknown number','',u,9,{quiet:1});after(3.5,()=>{const a=P.yaw+PI;for(let q=7;q>3;q--){const x=P.x-Math.sin(a)*q,z=P.z-Math.cos(a)*q;if(inb(x,z)&&!solid[I(x,z)]&&!furn[I(x,z)]&&los(P.x,P.z,x,z)&&!ghost.visible){show(x,z,9);G.turn=1;break}}X.hisbreath({x:P.x+Math.sin(P.yaw),y:1.7,z:P.z+Math.cos(P.yaw)},.8)});return}
 /* the lamps go out one by one toward you, then his steps, then nothing */
 if(!r&&!G.ev.lamps&&G.t>170&&d>10){const L=lamps.filter(l=>l.on&&!l.desk&&Math.abs(l.z-P.z)<2&&los(P.x,P.z,l.x,l.z)).sort((a,b)=>hyp(b.x-P.x,b.z-P.z)-hyp(a.x-P.x,a.z-P.z));if(L.length>=2){G.ev.lamps=1;hush(8);L.forEach((l,i)=>after(.3+i*.85,()=>{l.on=0;X.clunk({x:l.x,y:2.8,z:l.z})}));const e=.3+L.length*.85,a=Math.atan2(L[0].x-P.x,L[0].z-P.z);for(let i=0;i<4;i++)after(e+1+i*.55,()=>X.his({x:P.x+Math.sin(a)*(6-i*1.1),y:.1,z:P.z+Math.cos(a)*(6-i*1.1)},.7));after(e+25,()=>L.forEach(l=>{if(!l.off)l.on=l.on0}));return}}
 /* sounds: never the same one twice in a row, and none of them is him unless it is */
 const deck=['rise','knock','whisper','step',LV==1?'pen':'page'].filter(k=>k!=G.lastFk&&(G.fk?.[k]||0)<2);if(!deck.length)return;const fk=pick(deck);G.lastFk=fk;G.fk=G.fk||{};G.fk[fk]=(G.fk[fk]||0)+1;
 if(fk=='rise')X.rise(3);else if(fk=='knock'){const D=doors.filter(D=>!D.open&&rm(D.r)&&hyp(D.cx-P.x,D.cz-P.z)<7)[0];if(D)X.knock({x:D.cx,y:1.3,z:D.cz},2)}
 else if(fk=='whisper')X.whisper({x:P.x+Math.sin(P.yaw)*.6,y:1.6,z:P.z+Math.cos(P.yaw)*.6});
 else if(fk=='page')X.paper({x:P.x-Math.sin(P.yaw)*2.5,y:1,z:P.z-Math.cos(P.yaw)*2.5});
 else if(fk=='pen')X.pen({x:P.x-Math.sin(P.yaw)*3,y:1,z:P.z-Math.cos(P.yaw)*3},6);
 else for(let i=0;i<4;i++)after(i*.5,()=>X.his({x:P.x+Math.sin(P.yaw)*(4-i*.8),y:.1,z:P.z+Math.cos(P.yaw)*(4-i*.8)},.6))}
/* the coat turns its head toward you. If you keep looking, the light goes, and it is only a coat */
function coatStep(dt){const c=G.coat;if(!c)return;c.t+=dt;const a=Math.atan2(P.x-ghost.position.x,P.z-ghost.position.z),w=cl(angd(c.y0,a),-1.9,1.9);ghost.head.rotation.y=w*cl((c.t-.7)/1.3,0,1);const gone=!inView(c.c.x,1.6,c.c.z,.1)||roomAt(P.x,P.z)?.id!='c4';
 if(c.t>2.7||gone&&c.t>1.2){G.coat=null;ghost.head.rotation.y=0;if(!gone){G.flick=.6;X.hisbreath({x:c.c.x,y:1.7,z:c.c.z},1.2);after(.6,()=>{ghost.visible=false;c.c.g.visible=true})}else{ghost.visible=false;c.c.g.visible=true}}}
