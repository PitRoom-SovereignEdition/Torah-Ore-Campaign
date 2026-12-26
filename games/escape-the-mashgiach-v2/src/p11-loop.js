/* ================= PLAYER, WORLD, LOOP ================= */
function collide(){const r=.27;for(let k=0;k<2;k++)for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const cx=(P.x|0)+i,cz=(P.z|0)+j;if(!blocked(cx+.5,cz+.5))continue;const nx=cl(P.x,cx,cx+1),nz=cl(P.z,cz,cz+1),dx=P.x-nx,dz=P.z-nz,d=hyp(dx,dz);if(d<r&&d>1e-5){P.x=nx+dx/d*r;P.z=nz+dz/d*r}else if(d<=1e-5){const p=near(P.x,P.z);if(p){P.x=p[0];P.z=p[1]}}}}
let bth=0,hb=0;
function player(dt){let ix=(K.KeyD||K.ArrowRight?1:0)-(K.KeyA||K.ArrowLeft?1:0)+mv.x,iy=(K.KeyS||K.ArrowDown?1:0)-(K.KeyW||K.ArrowUp?1:0)+mv.y;const l=hyp(ix,iy);if(l>1){ix/=l;iy/=l}
 const mvg=l>.12;if(G.note){ix=iy=0}
 if(P.hid){const h=P.hid,o=cl(angd(h.yaw,P.yaw),-1,1);P.yaw=h.yaw+o;P.pitch=cl(P.pitch,-.25,h.type=='bed'?.25:h.type=='inbed'?.9:.6);P.x=h.x;P.z=h.z;P.h=h.y;P.moving=0;P.vx=P.vz=0;
  if(K.Space&&P.air>0&&!P.gas){P.breath=1;P.air-=dt/9;if(P.air<=0){P.breath=0;P.gas=1;X.gasp();noise(P.x,P.z,5,'you gasped for air',1);P.leak+=.7}}else{P.breath=0;P.air=Math.min(1,P.air+dt/4);if(P.air>.4)P.gas=0}}
 else{P.breath=0;P.air=Math.min(1,P.air+dt/4);const w=(K.ShiftLeft||K.ShiftRight||mv.run)&&mvg&&!P.ex;if(w&&P.crouch)P.crouch=0;P.run=w;if(w){P.sta-=dt/6;if(P.sta<=0){P.ex=1;X.gasp()}}else{P.sta=Math.min(1,P.sta+dt/(mvg?9:6));if(P.sta>.35)P.ex=0}
  const sp=P.run?4.25:P.crouch?1.15:2.25,s=Math.sin(P.yaw),c=Math.cos(P.yaw),tx=(ix*c+iy*s)*sp,tz=(-ix*s+iy*c)*sp,k=1-Math.exp(-dt*11);P.vx=lerp(P.vx,tx,k);P.vz=lerp(P.vz,tz,k);const ox=P.x,oz=P.z;P.x+=P.vx*dt;P.z+=P.vz*dt;collide();const m=hyp(P.x-ox,P.z-oz);P.moving=m/dt;P.step+=m;P.bob+=m*(P.run?3.6:4.4);
  const sl=P.run?1.25:P.crouch?.75:.85;if(P.step>sl){P.step=0;const L=P.loud,n=P.run?(L?13:P.shoes?11:8):P.crouch?(L?2.8:1.2):L?7:P.shoes?4.8:3;X.step(P.run?.6:P.crouch?(L?.14:.06):L?.5:P.shoes?.32:.17,P.shoes);noise(P.x,P.z,n,L?'those big shoes slap the floor':P.run?'you were running':'he heard your steps',1);
   for(const q of sleepers)if(!q.w&&(q.awake?hyp(q.x-P.x,q.z-P.z)<2.6&&!P.crouch:!P.crouch&&hyp(q.x-P.x,q.z-P.z)<(P.run?4:L?2.4:1.7)))wake(q)}
  P.h=lerp(P.h,P.crouch?.95:1.62,1-Math.exp(-dt*9));
  if(P.z>23.35&&!G.win&&roomAt(P.x,P.z)?.id=='s3')win()}
 if(G.light){P.bat-=dt*.21;if(P.bat<=0){P.bat=0;G.light=0;say('The phone light dies.',3)}
  if(!P.hid)for(const q of sleepers)if(!q.w&&hyp(q.x-P.x,q.z-P.z)<3.4&&inView(q.x,.8,q.z,.93)&&los(P.x,P.z,q.x,q.z)&&P.pitch>-.75){q.l=(q.l||0)+dt;if(q.l>2.6){q.l=0;wake(q)}}}
 if(P.bat<8&&!G.light)P.bat+=dt*.05;
 const d=dP(),f=cl(1-d/13,0,1)*(E.st=='wait'?0:1);P.fear=lerp(P.fear,Math.max(E.st=='chase'?1:f*.75,G.tens*.4),dt*1.5);hb-=dt;if(hb<=0&&P.fear>.15){hb=lerp(1.15,.46,P.fear);X.heart(.15+P.fear*.9)}
 bth-=dt;if(bth<=0){bth=lerp(1.7,.62,Math.max(P.fear,1-P.sta));P.bi^=1;if(!P.breath)X.breath(.03+.14*Math.max(P.fear,(1-P.sta)*.9),P.bi)}}
/* a boy you wake mutters, and he hears it. A noisy floor makes him search further */
function wake(q){q.w=14;q.up=1;G.woke=(G.woke||0)+1;X.mutter({x:q.x,y:.8,z:q.z});G.nz=Math.min(100,G.nz+12);noise(q.x,q.z,9,'a boy you woke said something',1);say(q.awake?pick(['“Who is that? I can see you.”','“I’m telling him.”']):pick(['“Mmm. Turn it off.”','“Who’s up?”','“…not my bed check…”']),2.5)}
function findCand(){cand=null;if(G.note){$('hint').textContent='';return}if(P.hid){$('hint').textContent=touch?'Use to climb out':'E to climb out';return}let b=9;const px=cam.position.x,py=cam.position.y,pz=cam.position.z,cp=Math.cos(P.pitch),fx=-Math.sin(P.yaw)*cp,fy=Math.sin(P.pitch),fz=-Math.cos(P.yaw)*cp;
 for(const o of inter){if(!avail(o))continue;const k=o.d?.3:.75,dx=o.x-px,dy=(o.y-py)*k,dz=o.z-pz,h=hyp(dx,dz);if(h>o.r+(o.id?.35:0))continue;/* height counts less than side to side (forgiving), measured the same way for the view and the thing */const gy=fy*k,l=(hyp(h,dy)||1)*(hyp(fx,gy,fz)||1),a=(dx*fx+dy*gy+dz*fz)/l;if(a<(o.id?.45:.62)&&h>.6)continue;const s=h*.3+(1-a)*8-(o.h||o.d?0:o.id?.7:.2);if(s<b&&(o.d||o.h||o.id&&h<1.3||los(px,pz,o.x,o.z)))b=s,cand=o}
 const lb=cand?cand.label():'';/* "Hold E to read", not "Hold E  Hold to read" */$('hint').textContent=!cand?'':touch||cand.can&&!cand.can()?lb:val(cand.hold)?(/^Hold /.test(lb)?'Hold E '+lb.slice(5):'Hold E  '+lb):'E  '+lb}

/* ---------- animate ---------- */
function anim(f,sp,dt,st){if(f.seated){f.b.rotation.x=lerp(f.b.rotation.x,f.write?.22:.05,dt*3);f.b.position.y=0;f.arms.forEach((q,i)=>{const w=f.write&&E.pen&&E.pen.s=='scr'?Math.sin(G.t*9+i)*.04:0;q.rotation.x=lerp(q.rotation.x,f.write?-1.05+w:-.2,dt*5);q.l.rotation.x=lerp(q.l.rotation.x,f.write?-.7:-.1,dt*5)});return}
 f.ph+=sp*dt*3.9;const s=Math.sin(f.ph),a=cl(sp/1.3,0,1.3);f.feet.forEach((q,i)=>{const p=i?s:-s;q.position.z=.07+p*.24*a;q.position.y=.05+Math.max(0,Math.cos(f.ph+(i?0:PI)))*.07*a;f.legs[i].rotation.x=-p*.24*a/.9});const ch=st=='chase';f.lean=lerp(f.lean||0,ch?.3:.05,dt*4);f.b.rotation.x=f.lean;f.b.rotation.z=s*.02*a;f.b.position.y=Math.abs(s)*.02*a;
 if(!G.cap)f.arms.forEach((q,i)=>{const t=ch?-1.35+(i?1:-1)*s*.25:(i?-1:1)*s*.16*a;q.rotation.x=lerp(q.rotation.x,t,dt*6);q.l.rotation.x=lerp(q.l.rotation.x,ch?-.35:-.06,dt*5)});
 f.head.rotation.z=lerp(f.head.rotation.z,ch?.5:.16+G.strikes*.13+.05*Math.sin(G.t*.7),dt*3);if(!ch)f.head.rotation.x=.12;else f.head.rotation.x=-.25}
function world(dt){for(const d of doors){const g=d.open?1.52:0;d.ang=d.ang+cl(g-d.ang,-dt*(d.byE&&E.st=='chase'?9:2.6),dt*(d.byE&&E.st=='chase'?9:2.6));d.m.rotation.y=-d.ang*d.d*(d.hr?-1:1)}
 if(G.win){him.position.set(G.wx,-2.35,26.6);him.rotation.y=PI}else{him.position.set(E.x,E.seated?-.86:(G.cap&&G.cap.kind=='bed'?him.position.y:him.duck||0),E.z);him.rotation.y=E.yaw}
 const D=doorAt(E.x,E.z)||doorAt(E.x+Math.sin(E.yaw)*.5,E.z+Math.cos(E.yaw)*.5);him.duck=lerp(him.duck||0,D?-.16:0,dt*6);anim(him,E.sp,dt,E.st);
 for(const g of him.head.glints)g.visible=!E.seated&&(G.cap||dP()<5);
 for(const q of sleepers){q.t+=dt;q.b.scale.y=1+Math.sin(q.t*1.3)*.05;if(q.w>0){q.w-=dt;if(q.w<=0)q.w=0}q.g.rotation.y=lerp(q.g.rotation.y,q.w>10||q.awake?.07:0,dt*3);q.h.position.y=lerp(q.h.position.y,q.awake||q.w>10?.86:.79,dt*3);q.sn=(q.sn??rr(0,5))-dt;if(q.sn<=0){q.sn=rr(4.4,5.2);if(hyp(q.x-P.x,q.z-P.z)<6&&!q.awake)X.snore({x:q.x,y:.7,z:q.z})}}
 if(G.dummy){const p=LV==1?(G.f.stuff>=2?1:cl((G.f.stuffP||0)/3.5,0,1)):0;G.dummy.visible=p>0;G.dummy.scale.set(1,.3+.7*p,.45+.55*p)}
 if(G.urnLed)G.urnLed.material.color.setHex(G.urnBoil&&G.t%1<.5?0xff8a50:0xff3b20);
 for(let i=proj.length;i--;){const p=proj[i],o=p.m.position;if(p.dead)continue;p.vy-=9.8*dt;const nx=o.x+p.vx*dt,nz=o.z+p.vz*dt;let hit=0;if(opaque(nx,o.z)){p.vx*=-.4;hit=1}else o.x=nx;if(opaque(o.x,nz)){p.vz*=-.4;hit=1}else o.z=nz;o.y+=p.vy*dt;p.m.rotation.x+=dt*9;if(o.y<.06){o.y=.06;p.vy*=-.35;p.vx*=.55;p.vz*=.55;hit=1;p.b++}if(hit&&p.b<4&&hyp(p.vx,p.vy,p.vz)>.6){X.clang({x:o.x,y:o.y,z:o.z});if(!p.n){p.n=1;noise(o.x,o.z,19,'a cup clattered')}}if(p.b>4){p.dead=1;const w=p.m;item({x:o.x,z:o.z,y:.1,r:1.6,label:()=>'Pick up cup',m:w,use(q){drop(q);P.cups++;X.click(null)}});proj.splice(i,1)}}}
function lights(dt){const e=G.t;G.flick=Math.max(0,(G.flick||0)-dt);G.kill=Math.max(0,(G.kill||0)-dt);G.flash=Math.max(0,G.flash-dt*(G.flash>.5?1.6:1.1));const fl=S.r?G.flash:G.flash*(Math.sin(e*55)>-.2?1:.35);
 hemi.intensity=((P.hid&&G.on?.34:LV==2?.15:.1)+(G.bright||0))*S.b+fl*.9;M.win.color.setScalar(.34+fl*6);const near=E.st!='wait'&&G.on?cl(1-dP()/6,0,1):0;let k=1;if(G.flick>0)k=S.r?.5:R()<.5?.08:.8;else if(near>0&&R()<near*.2)k=.35;if(G.kill>0)k=0;if(P.bat<10)k*=.6+.4*Math.sin(e*9)*Math.sin(e*23);
 let wd=.3;while(wd<3&&!opaque(cam.position.x-Math.sin(P.yaw)*wd,cam.position.z-Math.cos(P.yaw)*wd))wd+=.15;k*=cl(wd/2.6,.12,1);if(him.visible&&inView(E.x,1.5,E.z,.8))k*=cl(dP()/3.4,.16,1);
 const on=G.light&&G.on&&!P.hid&&!G.cap?1:0;spot.intensity=lerp(spot.intensity,on*k*34,S.r?.2:.65);spill.intensity=on*k*.22;spill.position.copy(cam.position);
 const c=Math.cos(P.yaw),s=Math.sin(P.yaw);spot.position.set(cam.position.x+c*.16,cam.position.y-.14,cam.position.z-s*.16);const f=new T.Vector3(0,0,-6).applyQuaternion(cam.quaternion);spot.target.position.lerp(f.add(cam.position),G.on?cl(dt*16,0,1):1);
 const L=lamps.map(l=>({l,d:hyp(l.x-cam.position.x,l.z-cam.position.z)})).sort((a,b)=>a.d-b.d);for(const{l}of L){l.f+=dt;let v=l.on?1:0;if(l.bad&&Math.sin(l.f*3.1)*Math.sin(l.f*7.7)>.62)v*=S.r?.7:.15;const dh=hyp(l.x-E.x,l.z-E.z);if(dh<3&&E.st!='wait'&&!l.desk)v*=.35;l.k=lerp(l.k,v,.4);if(!l.desk)l.m.material=l.k>.1?M.lamp:M.lampOff;else l.m.visible=true}
 pool.forEach((p,i)=>{const q=L[i];if(!q){p.intensity=0;return}const{l,d}=q;if(l.desk){p.position.set(l.x-.15,l.y+.35,l.z);p.color.setHex(0xffc98a);p.distance=5;p.intensity=l.k*(G.on?1.1:2)*cl((12-d)/4,0,1)}else{p.position.set(l.x,WH-.35,l.z);p.color.setHex(0xa9cfa0);p.distance=LV==2?15:9;p.intensity=l.k*(G.on?(LV==2?4:1.3):2.6)*cl((17-d)/5,0,1)}p.intensity*=Math.sqrt(S.b)});
 ph.visible=G.on&&!P.hid&&!G.busy;dust.visible=!!on&&k>.2;dust.rotation.z+=dt*.01;
 if(drone&&A){const g=E.st=='lurk'||E.st=='write'?0:G.on&&E.st!='wait'?cl(1-dP()/15,0,1):.12;drone.gain.setTargetAtTime(.02+g*g*.16+(E.st=='chase'&&G.on?.08:0),A.currentTime,.4);droneF.frequency.setTargetAtTime(90+g*240,A.currentTime,.4)}}
function camera(dt){G.shake=Math.max(0,G.shake-dt*1.8);G.ds=Math.max(0,G.ds-dt*1.5);const b=P.hid?0:Math.sin(P.bob)*.022*cl(P.moving/2,0,1.4),a=P.hid?0:Math.cos(P.bob/2)*.018*cl(P.moving/2,0,1.4),s=G.shake*(S.r?.008:.022);
 cam.position.set(P.x+Math.cos(P.yaw)*a+rr(-s,s),P.h+b+rr(-s,s)+Math.sin(G.t*1.4)*.004,P.z-Math.sin(P.yaw)*a+rr(-s,s));cam.rotation.set(P.pitch+rr(-s,s)*.6,P.yaw,a*.3+rr(-s,s)*.6);ph.position.y=-.16-Math.abs(b)*.5;ph.position.x=(cam.aspect<1?.075:.13)+a*.3;
 if(A){const l=A.listener,f=new T.Vector3(0,0,-1).applyQuaternion(cam.quaternion),p=cam.position;if(l.positionX){l.positionX.value=p.x;l.positionY.value=p.y;l.positionZ.value=p.z;l.forwardX.value=f.x;l.forwardY.value=f.y;l.forwardZ.value=f.z}else{l.setPosition(p.x,p.y,p.z);l.setOrientation(f.x,f.y,f.z,0,1,0)}}}
function drawPhone(){const g=phC.getContext('2d');g.fillStyle=G.light?'#101b18':'#060807';g.fillRect(0,0,128,256);g.fillStyle='#dfe8df';g.textAlign='center';g.font=`600 34px ${SANS}`;g.fillText(clock(),64,80);g.font=`18px ${SANS}`;g.fillStyle=P.bat<20?'#e0584d':'#9fb3a6';g.fillText(Math.ceil(P.bat)+'%',64,112);
 if(S.mute&&G.missed){g.fillStyle='#e0b04d';g.fillText(G.missed+' unread',64,160)}g.fillStyle='#9fb3a6';g.fillText(G.light?'light on':'light off',64,220);phT.needsUpdate=true}
let hudT=0;function hud(dt){if(subT>0){subT-=dt;if(subT<=0)$('sub').textContent=''}hudT-=dt;$('air').style.opacity=P.hid?1:0;$('air').firstChild.style.width=P.air*100+'%';$('sta').style.opacity=P.sta<.98?1:0;$('sta').firstChild.style.width=P.sta*100+'%';if(hudT>0)return;hudT=.15;findCand();tasks();
 for(const o of items)if(o.gl){const a=avail(o),d=hyp(o.x-P.x,o.z-P.z);o.gl.visible=a&&(o.glint?G.light&&G.on&&!P.hid&&d<9&&inView(o.x,o.y,o.z,.93)&&los(P.x,P.z,o.x,o.z):d<(o.id?14:5));o.gl.material.opacity=(o.id?.5:.2)*(.65+.35*Math.sin(G.t*3.2))*cl(d/1.2,.35,1)}syncItems();
 $('clk').textContent=clock();$('ht').firstChild.style.width=G.nz+'%';$('ht').classList.toggle('hot',G.nz>60);$('bat').firstChild.style.width=P.bat+'%';$('bat').firstChild.style.background=P.bat<20?'#e0584d':'';$('cup').textContent=P.cups?P.cups+(P.cups>1?' cups':' cup'):'';$('slats').classList.toggle('hide',!(P.hid&&P.hid.type=='closet'&&!(G.cap&&G.cap.st)));
 if(touch){$('bB').classList.toggle('hide',!P.hid||P.hid.type=='inbed');$('bG').classList.toggle('hide',!P.cups||!!P.hid);$('bC').classList.toggle('on',!!P.crouch);$('bF').classList.toggle('on',!!G.light);$('bB').classList.toggle('on',!!P.breath);
  $('bE').textContent=G.note?'Close':P.hid?'Get out':cand?(val(cand.hold)?'Hold':cand.d?'Door':cand.h?(cand.h.type=='inbed'?'Bed':'Hide'):cand.id=='list'||cand.id=='note'||cand.read?'Read':'Use'):'';$('bE').classList.toggle('on',!!cand&&!P.hid);$('bE').style.opacity=cand||P.hid||G.note?1:.35}drawPhone()}
/* the phone rings now and then. Silence it fast */
function phone(dt){if(G.busy||E.st=='round'||E.st=='write'||G.note)return;if(G.buzz>0){G.buzz-=dt;G.bt-=dt;if(G.bt<=0){G.bt=.9;X.buzz()}if(G.buzz<=0){$('bQ').classList.add('hide');X.ring();noise(P.x,P.z,17,'your phone rang',1);say('It rang.',2);if(P.hid)P.leak+=.5}}else if((G.nbuzz-=dt)<=0){G.nbuzz=rr(170,240);G.buzz=2.6;G.bt=0;$('bQ').classList.remove('hide');$('bQ').textContent=touch?'Silence phone':'Q  Silence phone'}}
function step(dt){G.t+=dt;G.grace-=dt;for(let i=0;i<G.seq.length;i++)if(G.seq[i].t<=G.t){const f=G.seq[i].f;G.seq.splice(i--,1);f()}if(!G.on)return;
 if(G.cap)capStep(dt);
 if(!G.busy){player(dt);if(G.on&&!G.busy){ai(dt);if(G.on&&!G.busy){phone(dt);if(LV==1)urnTick(dt);chatTick(dt);pressure(dt);G.nz=Math.max(0,G.nz-dt*2.2)}if(!G.busy)director(dt)}coatStep(dt);
  if(G.turn&&ghost.visible&&inView(ghost.position.x,1.6,ghost.position.z,.8)){G.turn=0;ghost.until=G.t+.55;G.flick=.7;X.sting(.5)}
  /* holding: long jobs keep their progress if you let go */
  const tot=cand&&val(cand.hold);if(tot&&useH&&(!cand.can||cand.can())&&!G.note){let v;if(cand.prog){v=cand.prog()+dt;cand.setP(Math.min(v,tot));v=cand.prog()}else v=holdT+dt;holdT=v;cand.tick&&cand.tick(v,dt);
   if(cand.d&&(v*4|0)!=((v-dt)*4|0))X.keys({x:P.x,y:1.1,z:P.z+.4},1.6);if(cand.d&&!cand.nz){cand.nz=1;noise(P.x,P.z,16,'he heard a lock being worked',1)}
   $('prog').firstChild.style.width=v/tot*100+'%';if(useH&&v>=tot){holdT=0;useH=0;cand.use(cand)}}
  else{holdT=cand&&cand.prog&&tot?cand.prog():0;if(cand)cand.nz=0;if(tot&&holdT)$('prog').firstChild.style.width=holdT/tot*100+'%'}$('prog').style.opacity=holdT?1:0}
 world(dt);camera(dt);if(typeof learn=='function')learn(dt);hud(dt);marker()}
/* menu scene */
function menuCam(t){cam.position.set(6+Math.sin(t*.1)*.2,1.5,10.6);cam.rotation.set(innerWidth<innerHeight?-.1:-.02,-PI/2+Math.sin(t*.17)*.03,0);E.x=15.1;E.z=10.5;E.yaw=-PI/2;E.sp=0;him.position.set(11.2,0,10.4);him.rotation.y=-PI/2;anim(him,0,.016,'')}
let last=performance.now(),ema=16,fc=0;
function frame(now){requestAnimationFrame(frame);if(G.dev)return;const raw=now-last;last=now;const dt=cl(raw/1000,.001,.05);if(G.paused)return;
 if(G.on)step(dt);else if(G.cap||G.win){G.t+=dt;for(let i=0;i<G.seq.length;i++)if(G.seq[i].t<=G.t){const f=G.seq[i].f;G.seq.splice(i--,1);f()}}else if(!G.dead){G.t+=dt;menuCam(now/1000)}else return;
 lights(dt);post(dt);draw();ema=ema*.96+Math.min(raw,120)*.04;if(++fc>90){fc=0;if(ema>29&&pr>.6){pr=Math.max(.6,pr*.85);size()}}}
function post(dt){PU.t.value=G.t%100;PU.ca.value=G.on?cl(1-dP()/8,0,1)*(E.st=='wait'||E.st=='write'?0:.5)+G.ds*.6:0;PU.ds.value=S.r?G.ds*.35:G.ds;PU.br.value=.75+S.b*.45;PU.vg.value=1+P.fear*.35}
window.ETM={ren,learners,scene,WR,build,begin,start,TASKS,items,inter,get LV(){return LV},X,coats,lamps,G,P,E,S,K,step,lights,post,draw,camera,world,hud,ghost,him,caught,hide,leave,hides,doors,go,path,near,rooms,rm,roomAt,cam,photo,lightning,director,solid,furn,I,size,use,get cand(){return cand},findCand,hold(v){useH=v},patrol,noise,msg,sleepers,restore,checkpoint,los,DIF,clock,pts,SPAWN,MID1};
build(1);size();mt();requestAnimationFrame(()=>{$('load').classList.add('hide');$('menu').classList.remove('hide');requestAnimationFrame(frame)});
