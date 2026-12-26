/* ---------- hiding ---------- */
function hide(h){if(h.off)return;const v=canSee()>0||(E.st=='chase'&&E.seenT<1.3&&dP()<10);
 P.hid=h;h.n++;G.uses[h.type]=(G.uses[h.type]||0)+1;P.yaw=h.yaw;P.pitch=0;P.leak=0;P.crouch=0;h.type=='closet'?X.creak({x:h.x,z:h.z},.3):X.rustle(null,.5);
 if(h.type!='inbed')G.used.push({h,t:G.t});E.saw=v?h:null;
 if(!G.ev.hidetip&&h.type!='inbed'){G.ev.hidetip=1;say('He checks the hiding places closest to where he lost you first. '+(touch?'Press Hold breath':'Hold Space')+' when he is right next to you.',7)}
 if(h.type=='closet'&&!G.ev.kn&&G.t>70&&dP()>12&&E.st!='chase'){G.ev.kn=1;after(4.5,()=>{if(P.hid==h&&dP()>8){hush(4);X.knock({x:h.bx,y:1.2,z:h.bz},1);after(1.4,()=>{if(P.hid==h)say('That came from inside.',3)})}})}}
function leave(){const h=P.hid;if(!h)return;P.hid=null;P.x=h.fx;P.z=h.fz;P.breath=0;if(h.type=='bed')P.h=.6;if(h.type=='inbed')P.h=.9;X.step(.2)}

/* ---------- noise and senses ---------- */
/* pl=1 means the player made it: it fills the noise meter, and a noisy night makes him hear further */
function noise(x,z,r,why,pl){if(!G.on||G.grace>0)return;if(pl&&r>3.5){G.nz=Math.min(100,G.nz+(r-3.5)*1.6);G.nzp=[x,z]}
 const k=(1+G.nz/100*.6)*(E.st=='bimah'&&E.mur?.6:1),d=hyp(E.x-x,E.z-z)*(los(E.x,E.z,x,z)?1:1.35);if(d<r*DF()*k)hear(x,z,why,d)}
function hear(x,z,why,d){if(E.st=='wait'||E.st=='chase')return;
 if(E.st=='write'){if(roomAt(x,z)==roomAt(E.x,E.z)||d<5)penHear(why);return}
 if((E.st=='script'||E.st=='lured')&&d>6)return;
 G.why=why;G.calm=0;E.st='investigate';go(x,z);E.last=[x,z];E.t=0}
function near(x,z){let b=null,bd=99;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const a=(x|0)+i,c=(z|0)+j;if(!inb(a,c)||solid[I(a,c)]||furn[I(a,c)]||pit[I(a,c)])continue;const d=hyp(a+.5-x,c+.5-z);if(d<bd)bd=d,b=[a+.5,c+.5]}return b}
function go(x,z){const n=near(x,z);if(!n)return false;const s=near(E.x,E.z)||[E.x,E.z];E.path=path(s[0],s[1],n[0],n[1],1);E.pi=0;E.rp=.35;return!!E.path}
const free=(ax,az,bx,bz)=>{const d=hyp(bx-ax,bz-az),n=Math.ceil(d/.2);for(let i=0;i<=n;i++){const x=ax+(bx-ax)*i/n,z=az+(bz-az)*i/n;for(const[o,p]of[[.25,0],[-.25,0],[0,.25],[0,-.25]]){if(solid[I(x+o,z+p)]||furn[I(x+o,z+p)]||doorAt(x+o,z+p))return false}}return true};
const dP=()=>hyp(E.x-P.x,E.z-P.z);
function inView(x,y,z,c=.8){const dx=x-cam.position.x,dz=z-cam.position.z,d=hyp(dx,dz)||1;return(-Math.sin(P.yaw)*dx-Math.cos(P.yaw)*dz)/d>c}
const litAt=(x,z)=>lamps.some(l=>l.on&&hyp(l.x-x,l.z-z)<3.2);
function canSee(){if(P.hid||G.grace>0||E.st=='wait')return 0;const d=dP();if(!los(E.x,E.z,P.x,P.z))return 0;if(d<1.2)return 4;const fw=E.seated&&!E.pen?.6:1.05,a=Math.abs(angd(E.yaw,Math.atan2(P.x-E.x,P.z-E.z)));if(a>fw)return 0;
 const lit=G.light?1:litAt(P.x,P.z)?.6:.2,rg=lerp(P.crouch?2.8:4.6,12.5,lit)*DF();G.seeWhy=G.light?'your light was on':lit>.5?'you were under a lamp':P.crouch?'he saw you move':'you were standing up in the open';return d<rg?(1-d/rg)*1.7+.35:0}
/* he sees the beam on the walls from much further than he sees you */
function seesBeam(range){if(!G.light||P.hid||G.grace>0)return 0;const lx=P.x-Math.sin(P.yaw)*2.5,lz=P.z-Math.cos(P.yaw)*2.5,d=hyp(lx-E.x,lz-E.z);if(d>range*DF())return 0;const a=Math.abs(angd(E.yaw,Math.atan2(lx-E.x,lz-E.z)));return a<1.1&&los(E.x,E.z,lx,lz)&&los(P.x,P.z,lx,lz)}

/* ---------- moving ---------- */
function moveE(dt,sp){if(E.dw>0){E.dw-=dt;sp=0}const p=E.path;let tgt=null;if(p&&E.pi<p.length){let k=E.pi;while(k+1<p.length&&k<E.pi+7&&free(E.x,E.z,p[k+1][0],p[k+1][1]))k++;E.pi=k;tgt=p[k];const D=doorAt(tgt[0],tgt[1]);if(D&&!D.open&&hyp(D.cx-E.x,D.cz-E.z)<1.35){D.open=1;D.byE=1;E.dw=E.st=='chase'?.12:.75;X.creak({x:D.cx,y:1,z:D.cz},E.st=='chase'?1.8:1);if(E.st=='chase')X.slam({x:D.cx,z:D.cz})}
  if(hyp(tgt[0]-E.x,tgt[1]-E.z)<.12)E.pi++}
 E.sp=lerp(E.sp,tgt?sp:0,1-Math.exp(-dt*7));if(tgt&&E.dw<=0){const dx=tgt[0]-E.x,dz=tgt[1]-E.z,d=hyp(dx,dz)||1,m=Math.min(d,E.sp*dt);E.x+=dx/d*m;E.z+=dz/d*m;E.yaw+=angd(E.yaw,Math.atan2(dx,dz))*(1-Math.exp(-dt*(E.st=='chase'?11:5)));E.step+=m}
 for(const D of doors)if(D.byE&&D.open&&hyp(D.cx-E.x,D.cz-E.z)>1.7&&E.st!='chase'){D.byE=0;if(hyp(D.cx-P.x,D.cz-P.z)>.8){D.open=0;X.creak({x:D.cx,y:1,z:D.cz},.5);const q=D;after(.6,()=>{X.click({x:q.cx,z:q.cz});if(q.lockMe){q.lockMe=0;lockDoor(q)}})}}
 return!p||E.pi>=p.length}
function lockDoor(d,why){d.open=0;d.locked=true;d.need=()=>'Locked. He locked it.';X.lock({x:d.cx,y:1.1,z:d.cz});G.locked=G.locked||[];if(!G.locked.includes(d))G.locked.push(d)}

/* ---------- what he does when nothing is scripted ---------- */
function patrol(far){E.st='patrol';E.t=0;E.chk=null;E.lamp=null;const D=DIF();
 if(D.memory&&G.used.length&&R()<.3&&G.t-(G.lastRevisit||0)>50){const u=G.used[G.used.length-1];if(u.h&&!u.h.off&&hyp(u.h.fx-E.x,u.h.fz-E.z)>4){G.lastRevisit=G.t;E.revisit=u.h;go(u.h.fx,u.h.fz);E.goal=null;return}}
 if(D.lightsOff&&(G.offs||0)<3&&R()<.25&&G.t>60){const l=lamps.filter(l=>l.on&&!l.desk&&hyp(l.x-P.x,l.z-P.z)<11&&hyp(l.x-P.x,l.z-P.z)>4).sort((a,b)=>hyp(a.x-E.x,a.z-E.z)-hyp(b.x-E.x,b.z-E.z))[0];if(l){G.offs=(G.offs||0)+1;E.lamp=l;go(l.x,l.z);return}}
 let b=null,bs=1e9;const ref=G.nz>30&&G.nzp?G.nzp:[P.x,P.z],want=G.nz>30?6+G.nz*.06:[17,14,10][S.d]+(G.f.stuffed?3:0);
 for(let i=0;i<9;i++){const p=pick(pts),d=hyp(p[0]-ref[0],p[1]-ref[1]);const s=(far?-hyp(p[0]-P.x,p[1]-P.z)*3:Math.abs(d-want))+rr(0,8)+(E.goal==p?30:0)+(hyp(p[0]-E.x,p[1]-E.z)<4?20:0);if(s<bs)bs=s,b=p}E.goal=b;go(b[0],b[1])}
function goHome(){E.chk=null;E.cw=0;E.revisit=null;if(E.sc&&E.sc.length){E.st='script';E.sc[0].started=0;return}
 if(E.home=='round'&&E.rl&&E.rk<E.rl.length){E.st='round';E.rs=0;E.rsi=0;return}
 if(E.home=='write'){E.st='write';E.seated=0;E.pen=null;sitF(him,0);go(G.desk.x,G.desk.z);return}
 if(E.home=='guard'){E.st='guard';E.atG=0;go(G.guard.x,G.guard.z);return}
 if(E.home=='lured'){E.st='lured';E.ls=0;return}
 if(E.home=='bimah'){E.st='bimah';E.bk=null;return}
 patrol()}
/* searching: closest places to where he lost you first; places he saw you use or remembers before that */
function beginSearch(x,z){E.st='search';E.t=0;const D=DIF(),lastU=G.used[G.used.length-1];
 const c=hides.filter(h=>!h.off&&h.type!='inbed'&&hyp(h.fx-x,h.fz-z)<7.5&&los(h.fx,h.fz,x,z)).map(h=>{let w=hyp(h.fx-x,h.fz-z),why='it was the closest place to where he lost you';if(h==E.saw){w-=100;why='he saw you go in'}else if(D.memory&&(h.n>=2||lastU&&lastU.h==h&&G.t-lastU.t<150&&h.n>=2)){w-=20;why='you had hidden there before, and he remembered'}return{h,w,why}}).sort((a,b)=>a.w-b.w);
 E.checks=c.slice(0,D.search+(G.strikes?1:0)+(E.saw?1:0));E.lostAt=[x,z];nextCheck()}
function nextCheck(){const c=E.checks.shift();E.chk=c||null;E.t=0;E.ck=0;E.ckk=0;E.cw=0;if(!c){afterSearch();return}if(!go(c.h.fx,c.h.fz))nextCheck()}
function afterSearch(){E.saw=null;if(R()<DIF().fake&&E.lostAt&&G.t-(G.lastFake||0)>40){G.lastFake=G.t;const a=E.lostAt;let b=null;for(const p of shuffle(pts.slice()))if(hyp(p[0]-a[0],p[1]-a[1])>6&&hyp(p[0]-a[0],p[1]-a[1])<11){b=p;break}if(b){E.st='fakeleave';E.fs=0;E.t=0;go(b[0],b[1]);return}}goHome()}
function startChase(why){if(E.st!='chase'){E.st='chase';G.cl=0;X.sting(.42);G.ds=Math.max(G.ds,.5);G.shake=.4;E.ct=0;G.why=why||G.seeWhy||'he saw you';G.calm=0}E.seenT=0}
/* ---------- the pen: he writes with his back to the room ---------- */
function penTick(dt){const p=E.pen,d=dP(),inOff=roomAt(P.x,P.z)&&roomAt(P.x,P.z)==roomAt(E.x,E.z),pf=inOff?cl(1-d/6,0,1):0,D=DIF(),me={x:E.x+.3,y:1.05,z:E.z};p.t-=dt;
 const quiet=()=>{p.s='quiet';p.t=lerp(1.6,3.8,pf)+G.strikes*.3+(S.d==2?.5:0);say('[the pen stops]',Math.min(2,p.t))};
 if(p.s=='scr'){him.head.rotation.x=lerp(him.head.rotation.x,.42,dt*4);p.k-=dt;if(p.k<=0){p.k=rr(.85,1.2);X.pen(me,5)}if(p.t<=0){if(D.penWarn){p.s='slow';p.t=D.penWarn*.6;p.k=0}else quiet()}}
 else if(p.s=='slow'){p.k-=dt;if(p.k<=0){p.k=.6;X.pen(me,2,2.3)}if(p.t<=0)quiet()}
 else if(p.s=='quiet'){him.head.rotation.x=lerp(him.head.rotation.x,-.05,dt*3);if((inOff||d<5)&&P.moving>D.quietMove&&!P.hid)penHear('you moved while the pen was quiet');if(p.t<=0){p.s='scr';p.t=lerp(6,3,pf)*rr(.8,1.2);p.k=0}}
 else if(p.s=='turn'){p.t+=2*dt;const a=Math.atan2(P.x-E.x,P.z-E.z);E.yaw+=angd(E.yaw,a)*dt*3;him.head.rotation.x=0;if(p.t>.85){const vis=!P.hid&&los(E.x,E.z,P.x,P.z)&&d<7;if(vis)return caught('office',p.why);E.pen=null;E.seated=0;sitF(him,0);X.chair(me);E.last=[P.x,P.z];beginSearch(P.x,P.z)}}
 if(inOff&&G.light&&!P.hid&&p.s!='turn'){p.lt=(p.lt||0)+dt;if(p.lt>[2,1.2,.8][S.d])penHear('your light was on the wall in front of him')}else p.lt=0}
function penHear(why){const p=E.pen;if(!p||p.s=='turn')return;p.s='turn';p.t=0;p.why=why;G.why=why;X.chair({x:E.x,z:E.z})}

/* ---------- head count: he walks the rooms in order ---------- */
function startRound(list,o){E.st='round';E.home='round';E.rl=list.slice();E.rk=0;E.rs=0;E.rsi=0;E.ro=o;E.t=0}
function roundEta(){if(E.st!='round'&&E.home!='round')return 0;let t=0,x=E.x,z=E.z;for(let k=E.rk;k<E.rl.length;k++){const d=doors.find(o=>o.r==E.rl[k]);t+=hyp(d.cx-x,d.cz-z)*1.25/E.ro.sp+(k==E.rk?Math.max(0,6-(E.rs>=3?E.t:0)):7.5);x=d.cx;z=d.cz;if(E.rl[k]==E.ro.target)break}return t}
function roundTick(dt){const o=E.ro,id=E.rl[E.rk];if(!id){E.home=o.after||'patrol';E.rl=null;o.done&&o.done();goHome();return}
 const d=doors.find(q=>q.r==id),out=[d.cx,d.cz-d.d*1.1],inn=[d.cx,d.cz+d.d*1.8];
 if(!E.rsi){E.rsi=1;E.t=0;if(E.rs==0)go(out[0],out[1]);else if(E.rs==2)go(inn[0],inn[1]);else if(E.rs==4)go(out[0],out[1])}
 if(E.rs==0){if(moveE(dt,o.sp)){E.rs=1;E.rsi=0;if(o.knock){X.knock({x:d.cx,y:1.3,z:d.cz});if(hyp(d.cx-P.x,d.cz-P.z)<14&&!G.ev['k'+id]){G.ev['k'+id]=1;say('[three knocks, room '+rm(id).n+']',2)}}}}
 else if(E.rs==1){E.sp=0;E.yaw+=angd(E.yaw,Math.atan2(d.cx-E.x,d.cz-E.z))*dt*5;if(E.t>(o.knock?1.9:.6)){E.rs=2;E.rsi=0}}
 else if(E.rs==2){if(moveE(dt,o.sp*.85)){E.rs=3;E.rsi=0;X.pen({x:E.x,y:1.3,z:E.z},10)}}
 else if(E.rs==3){E.sp=0;const base=Math.atan2(0,d.d);E.yaw=base+Math.sin(E.t*1.1)*.85;if(E.t>3.4){E.rs=4;E.rsi=0;if(o.count)o.count(id)}}
 else if(E.rs==4){if(moveE(dt,o.sp)){E.rk++;E.rs=0;E.rsi=0}}}

/* ---------- scripted walks: a list of steps he works through (he still sees and hears) ---------- */
function runScript(dt,ang){const s=E.sc&&E.sc[0];if(!s){E.sc=null;goHome();return}
 if(s.go){if(!s.started){s.started=1;go(s.go[0],s.go[1])}if(moveE(dt,(s.sp||1.4)*ang)){E.sc.shift();s.then&&s.then()}}
 else if(s.wait!=null){if(!s.started){s.started=1;s.left=s.wait}E.sp=0;s.left-=dt;if(s.face!=null)E.yaw+=angd(E.yaw,s.face)*dt*4;if(s.left<=0){E.sc.shift();s.then&&s.then()}}
 else{E.sc.shift();s.fn&&s.fn()}}

/* ---------- the brain ---------- */
function ai(dt){E.t+=dt;E.seenT+=dt;const d=dP(),D=DIF();let v=canSee();
 if(E.st=='write'&&E.pen&&E.pen.s!='turn')v=d<1.2?4:0;
 if(v&&E.st!='chase'){E.see+=v*dt*DF();if(E.see>1)startChase(G.seeWhy);else if(E.see>.3&&!['round','write','script'].includes(E.st))E.yaw+=angd(E.yaw,Math.atan2(P.x-E.x,P.z-E.z))*dt*4}else E.see=Math.max(0,E.see-dt*.3);
 const ang=(1+G.strikes*.09);
 if(P.hid){const lim=P.hid.type=='bed'?2.5:P.hid.type=='inbed'?0:2.2;if(d<lim&&!P.breath&&!['wait','write'].includes(E.st)){P.leak+=dt*DF();if(P.leak>1.3)return caught(P.hid.type,'you breathed while he stood right next to you')}else P.leak=Math.max(0,P.leak-dt*.5)}
 else if(d<.85&&E.st!='wait'&&G.grace<=0&&los(E.x,E.z,P.x,P.z))return caught('hall',G.why&&E.st=='chase'?G.why:'you walked right into him');
 /* he sees the beam of your light down a hall */
 if(['patrol','guard','search','fakeleave','bimah'].includes(E.st)&&seesBeam(E.st=='guard'?20:14)){E.gl=(E.gl||0)+dt;if(E.gl>.8){E.gl=0;G.why='he saw your light down the hall';G.calm=0;E.last=[P.x,P.z];E.st='investigate';E.t=0;go(P.x,P.z)}}else E.gl=0;
 switch(E.st){
 case'wait':break;
 case'round':roundTick(dt);break;
 case'script':runScript(dt,ang);break;
 case'write':{if(!E.seated){if(!E.path)go(G.desk.x,G.desk.z);if(moveE(dt,1.25*ang)){E.seated=1;E.x=G.desk.sx;E.z=G.desk.sz;E.yaw=G.desk.yaw;sitF(him,1,1);X.chair({x:E.x,z:E.z});E.pen={s:'scr',t:rr(4,6),k:0}}}else{E.sp=0;E.yaw+=angd(E.yaw,G.desk.yaw)*dt*3;if(E.pen)penTick(dt)}break}
 case'guard':{const g=G.guard;if(!E.atG){if(!E.path)go(g.x,g.z);if(moveE(dt,1.4*ang)){E.atG=1;E.t=0;E.leg=rr(22,32)}break}E.sp=0;E.yaw+=angd(E.yaw,g.yaw+Math.sin(E.t*.45)*1.1)*dt*2;
  if(E.t>E.leg){E.sc=[{go:[g.x+(g.leg||-1)*rr(5,8),g.z],sp:1.2},{wait:rr(2,4),face:-PI/2},{go:[g.x,g.z],sp:1.2},{fn:()=>{E.atG=1}}];E.st='script';E.home='guard';E.t=0}break}
 case'lured':LV==1?luredTick(dt,ang):phoneTick(dt,ang);break;
 case'bimah':bimahTick(dt,ang);break;
 case'patrol':{const at=moveE(dt,1.25*ang);if(at&&E.t>1){if(E.lamp){const l=E.lamp;E.lamp=null;if(l.on){l.on=0;X.click({x:l.x,y:2.6,z:l.z});if(!G.ev.lampsay&&hyp(l.x-P.x,l.z-P.z)<12){G.ev.lampsay=1;say('[a light switch clicks. The lamp goes out]',3)}}patrol();break}
   if(E.revisit){const h=E.revisit;E.revisit=null;E.checks=[{h,why:'you had hidden there before, and he came back to check'}];E.lostAt=[h.fx,h.fz];E.st='search';nextCheck();break}
   E.wt=(E.wt||0)+dt;E.yaw+=Math.sin(G.t*.8)*dt*.9;if(E.wt>rr(2,4)){E.wt=0;if(E.near>45){E.near=0;patrol(1)}else if(R()<[0,.16,.26][S.d]&&G.t>90&&!P.hid)lurk();else patrol()}}break}
 case'investigate':if(moveE(dt,1.95*ang)||E.t>25)beginSearch(E.x,E.z);break;
 case'lurk':{/* he stands still in the dark where you are likely to come, keys silent */if(!E.atL){if(moveE(dt,1.5*ang)){E.atL=1;E.t=0;E.lt=rr(10,18)}}else{E.sp=0;E.yaw+=angd(E.yaw,Math.atan2(P.x-E.x,P.z-E.z))*dt*1.5;if(E.t>E.lt){E.atL=0;patrol(1)}}break}
 case'fakeleave':{if(E.fs==0){if(moveE(dt,1.3*ang)){E.fs=1;E.t=0;E.ft=rr(8,14)}}else if(E.fs==1){E.sp=0;const a=E.lostAt;E.yaw+=angd(E.yaw,Math.atan2(a[0]-E.x,a[1]-E.z))*dt*3;if(E.t>E.ft){E.fs=2;go(a[0],a[1])}}else if(moveE(dt,1.5*ang)){E.fs=0;goHome()}break}
 case'chase':{E.ct+=dt;if(v){E.seenT=0;E.last=[P.x,P.z]}if(P.hid&&E.saw==P.hid){if(hyp(E.x-P.hid.fx,E.z-P.hid.fz)<.8)return caught(P.hid.type,'he saw you go in');E.rp-=dt;if(E.rp<=0)go(P.hid.fx,P.hid.fz)}else{E.rp-=dt;if(E.rp<=0)go(E.seenT<1.2&&!P.hid?P.x:E.last[0],E.seenT<1.2&&!P.hid?P.z:E.last[1])}
  const at=moveE(dt,[3.3,3.75,4.15][S.d]*(1+G.strikes*.04)*Math.min(1,.35+E.ct));if(E.seenT<.4&&!P.hid&&d<6&&E.dw<=0&&free(E.x,E.z,P.x,P.z)){const a=Math.atan2(P.x-E.x,P.z-E.z);E.yaw+=angd(E.yaw,a)*dt*8}
  if(E.seenT>1.6&&E.saw!=P.hid&&(at||E.seenT>9)||(E.seenT>1.6&&!P.hid&&at))beginSearch(E.last[0],E.last[1]);G.cl-=dt;if(G.cl<=0){G.cl=.42;X.chase()}break}
 case'search':{const c=E.chk;if(!c){afterSearch();break}const h=c.h;if(moveE(dt,1.7*ang)){E.sp=0;E.yaw+=angd(E.yaw,Math.atan2(h.bx-E.x,h.bz-E.z))*dt*6;
   /* outside a closet he may just stand and wait, silent, before he opens it */
   if(h.type=='closet'&&E.cw==0)E.cw=R()<D.wait?rr(6,12):-1;
   if(E.cw>0){E.cw-=dt;if(E.cw<=0)E.cw=-1;break}
   E.ck+=dt;if(E.ck>.3&&!E.ckk){E.ckk=1;h.type=='closet'?X.creak({x:h.bx,y:1.4,z:h.bz},1.3):X.tap({x:h.bx,y:.5,z:h.bz})}
   if(E.ck>1.6){if(P.hid==h)return caught(h.type,c.why);E.ck=0;E.ckk=0;E.cw=0;nextCheck()}}else if(E.t>14){nextCheck()}break}}
 if(d<9)E.near+=dt;
 /* his sounds: hard soles, and keys that stop when he is close */
 if(E.st!='wait'){const s=E.st=='chase'?1.05:.78;if(E.step>s){E.step=0;X.his({x:E.x,y:.1,z:E.z},E.st=='chase'?1.7:E.st=='lurk'?.25:1)}E.keyT-=dt;
  const silent=['lurk','write'].includes(E.st)||E.cw>0||(E.st=='fakeleave'&&E.fs==1);const quiet=silent||(!D.keysTell&&d<4.5&&E.st!='chase')||E.sp<.2;
  if(E.keyT<=0&&!quiet){E.keyT=E.st=='chase'?.25:rr(.5,.95);X.keys({x:E.x,y:1,z:E.z},E.st=='chase'?1.7:1.15)}}}
function lurk(){/* pick a dark spot between him and you, close to where you are */let b=null,bs=1e9;for(const p of pts){const dp=hyp(p[0]-P.x,p[1]-P.z);if(dp<5||dp>11||litAt(p[0],p[1]))continue;const s=dp+hyp(p[0]-E.x,p[1]-E.z)*.3;if(s<bs)bs=s,b=p}if(!b){patrol();return}E.st='lurk';E.atL=0;E.t=0;go(b[0],b[1])}
