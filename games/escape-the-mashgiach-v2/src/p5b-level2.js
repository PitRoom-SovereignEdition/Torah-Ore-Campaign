/* ================= LEVEL 2: THE BEIS MEDRASH ================= */
const BX=22.5,BZ=15,BOX={x:4.5,y:1.5,z:27.6},PAY={x:1.7,y:1.45,z:4.5},WALLP={x:24.5,y:1.45,z:27.8},BAR={x:32.9,y:.62,z:3.2};
/* the corners of his walk round the bimah */
const BC=[[19.5,12.5],[25.5,12.5],[25.5,17.5],[19.5,17.5]];
MAP[2]=()=>{WH=3.9;carve(1,9,44,20);
 addRooms([['n1',1,2,7,7,'Entry'],['a2',9,2,17,7,'Seforim'],['a3',19,2,27,7,'Shiur room'],['n6',29,2,35,7,'Store'],['c5',37,2,44,7,'His office'],['b1',1,22,7,27,'Electric'],['c4',9,22,17,27,'Coats'],['b3',19,22,27,27,'Tea room'],['b4',29,22,35,27,'Otzar'],['s3',37,22,44,27,'Basement']]);
 addDoors([[4,8,-1,'n1'],[13,8,-1,'a2'],[23,8,-1,'a3'],[32,8,-1,'n6'],[40,8,-1,'c5'],[4,21,1,'b1'],[13,21,1,'c4'],[23,21,1,'b3'],[32,21,1,'b4'],[40,21,1,'s3']],
  {s3:()=>G.f.forced||G.f.power&&P.key?'':!P.key?'Locked: a deadbolt, and a magnet lock.':'The deadbolt would turn, but the magnet lock holds. No power.'});
 PTS[2]=[[2.5,9.5],[14.5,9.5],[25.5,9.5],[33.5,9.5],[42.5,9.5],[8.5,12.5],[17.5,12.5],[33.5,12.5],[43.5,12.5],[8.5,16.5],[17.5,16.5],[27.5,16.5],[43.5,16.5],[6.5,20.5],[14.5,20.5],[24.5,20.5],[33.5,20.5],[43.5,20.5]]};

/* benches and tables: the table is a hiding place */
function tableRow(x,z,w,dir){/* table cell z, bench cell z-dir; open side faces dir */for(let i=0;i<w;i++)furn[I(x+i,z)]=furn[I(x+i,z-dir)]=1;const cx=x+w/2,cz=z+.5;bx('plank',cx,.78,cz,w-.1,.06,.86);bx('plank',cx,.7,cz-dir*.36,w-.3,.1,.04);for(const a of[-1,1])for(const b of[-.34,.34])bx('plank',cx+a*(w/2-.15),.38,cz+b,.08,.76,.08);
 bx('plank',cx,.45,cz-dir*.95,w-.2,.05,.36);for(const a of[-1,1])bx('plank',cx+a*(w/2-.3),.22,cz-dir*.95,.06,.44,.32);
 for(let i=0;i<w*1.6;i++){const bxx=x+rr(.3,w-.3);for(let k=0;k<1+R()*2.5;k++)bx(pick(['b0','b1','b2','hat']),bxx,.835+k*.05,cz+rr(-.06,.22)*dir,.2,.05,.28,rr(-.25,.25))}
 hides.push({type:'bed',table:1,x:cx,z:cz+dir*.1,y:.42,yaw:dir>0?PI:0,fx:(cx|0)+.5,fz:cz+dir,r:1.9,n:0,bx:cx,bz:cz+dir*.2})}
function bookcase(x,z,w=1){for(let i=0;i<w;i++){furn[I(x+i,z)]=opq[I(x+i,z)]=1;for(const b of[-1,1])add(new T.PlaneGeometry(1,2.2),'books',x+i+.5,1.2,z+.5+b*.44,0,b>0?0:PI)}bx('plank',x+w/2,2.36,z+.5,w,.1,.98);bx('plank',x+w/2,.05,z+.5,w,.1,.94);for(const e of[0,w])bx('plank',x+e+(e?-.02:.02),1.2,z+.5,.05,2.3,.94)}
/* someone learning: a seated figure leaning over a sefer */
function learner(x,z,ry){const g=new T.Group(),c=new T.Mesh(CS,M.cloth);c.castShadow=true;g.add(c);const h=makeHead(0);h.position.set(0,2.17,.03);h.scale.setScalar(1.12);g.add(h);for(const a of[-1,1]){const u=new T.Mesh(cyl(.06,.05,.5,8),M.cloth);u.position.set(a*.25,1.66,.2);u.rotation.x=-.95;g.add(u)}g.scale.setScalar(.88);g.position.set(x,-.86,z);g.rotation.y=ry;WR.add(g);const l={g,h,x,z,ry};learners.push(l);return l}
function fuseMesh(x,y,z,dead){const g=new T.Group(),b=new T.Mesh(cyl(.045,.045,.16,12),dead?M.hat:M.white);g.add(b);for(const a of[-1,1]){const c=new T.Mesh(cyl(.052,.052,.04,12),M.brass);c.position.y=a*.09;g.add(c)}g.position.set(x,y,z);return g}
/* hook numbers: one painted strip above each row of coats */
function hookStrip(list,z,ry){const c=cv(2304,64,(g,a,b)=>{g.fillStyle='#cfc8ad';g.fillRect(0,0,a,b);grime(g,a,b,10,'40,30,10',.25,60);g.fillStyle='#1b1d19';g.textAlign='center';g.textBaseline='middle';g.font=`900 50px ${SERIF}`;for(const[x,n]of list)g.fillText(String(n),(ry?18-x:x-9)/9*a,b/2+3)});const m=new T.Mesh(new T.PlaneGeometry(9,.25),std({map:tex(c)}));m.position.set(13.5,2.16,z);m.rotation.y=ry;m.receiveShadow=true;WR.add(m)}

DRESS[2]=()=>{
 for(const x of[2,9,16,28,35]){tableRow(x,10,4,-1);tableRow(x,19,4,1)}
 for(const x of[3,11,29,37])bookcase(x,14,6);
 /* bimah */for(let x=20;x<=24;x++)for(let z=13;z<=16;z++)furn[I(x,z)]=1;bx('plank',22.5,.15,15,5,.3,4);for(const z of[13.1,16.9])bx('plank',22.5,1.1,z,5,.08,.1);for(const x of[20.1,24.9]){bx('plank',x,1.1,13.7,.1,.08,1.3);bx('plank',x,1.1,16.3,.1,.08,1.3)}for(let i=0;i<=10;i++)for(const z of[13.1,16.9])add(cyl(.025,.025,.8,6),'plank',20.1+i*.48,.7,z);bx('plank',22.5,.75,15,1.7,.9,1.1);bx('b1',22.5,1.23,15,1.8,.05,1.2);bx('plank',20.45,.7,15,.5,.8,.6);addLamps([[23.4,15.35,1,1.24]]);
 for(const[x,z]of[[7,12.6],[15.2,17.3],[27,12.7],[34,17.2],[42.5,12.6]]){furn[I(x,z)]=1;const a=(x|0)+.5,b=(z|0)+.5;bx('plank',a,.55,b,.5,1.1,.4);bx('plank',a,1.14,b,.6,.05,.5)}
 for(const[x,z,y]of[[4.4,11.45,PI],[11.6,18.45,0],[17.5,11.45,PI],[30.5,18.45,0],[36.6,11.45,PI]])learner(x,z,y);
 {const l=learner(3.6,18.45,0);l.extra=1;l.g.visible=false}
 /* entry: the payphone on the west wall */
 closet(1,7,1,0);closet(7,7,-1,0);desk(6,3);windowAt(3.5,2.03,1);radiator(3.5,2.1);cup(2.2,2.5);
 bx('metal',1.07,1.45,4.5,.14,.62,.34);bx('hat',1.15,1.62,4.38,.05,.24,.07);bx('hat',1.15,1.38,4.6,.04,.16,.14);bx('white',1.145,1.28,4.4,.01,.08,.1);addSign(sign([['Payphone',1],['14',1.4]],.34,.24,90,'#cfc8ad'),1.03,2.02,4.5,PI/2);
 /* seforim room */
 bookcase(9,4,3);bookcase(15,4,3);bookcase(9,2,2);closet(17,7,-1,0);desk(12,2,2);bx('paper',12.9,.795,2.65,.34,.01,.26,.2);rm('a2').deskp=[16.5,.02,2.6];
 tableRow(20,3,3,1);tableRow(24,3,3,1);closet(19,7,1,0);windowAt(23.5,2.03,1);rm('a3').deskp=[25.4,.82,3.5];cup(19.6,5.5);
 /* store: shelves, and an iron bar against the east wall */
 /* store: shelves on the back wall; the iron bar leans on them, straight ahead of the door */store('n6');bx('plank',32.9,.04,3.34,.5,.08,.2);
 desk(39,3,3);closet(37,7,1,0);closet(44,7,-1,0);windowAt(38.5,2.03,1);windowAt(43.5,2.03,1);books(41,.79,3.4,.7,0);rm('c5').deskp=[44.5,.02,2.6];
 /* electric room: the fuse box, three slots and a main switch */
 closet(1,22,1,0);closet(7,22,-1,0);bx('metal',4.5,1.5,27.93,1.3,1.3,.14);bx('lampOff',4.5,1.5,27.84,1.1,1.1,.05);for(let i=0;i<3;i++)bx('hat',4.2+i*.3,1.55,27.8,.16,.34,.05);bx('metal',5.05,1.5,27.8,.08,.34,.08);bx('plank',5.05,1.66,27.74,.05,.18,.05);for(const x of[4.1,4.5,4.9])bx('metal',x,3,27.93,.06,1.7,.06);rm('b1').deskp=[6.5,.02,27.4];
 
 G.fm=[0,1,2].map(i=>{const m=fuseMesh(4.2+i*.3,1.55,27.74,i==2);m.visible=i==2;WR.add(m);return m});
 /* coat room: two rows of hooks, numbered, and the hook list above them */
 coatRows(9,9,[[22.45,0,4],[27.5,PI,-1]]);closet(9,25,1,0);closet(17,24,-1,0);
 {const B=coats.filter(c=>c.z>25).sort((a,b)=>a.x-b.x),A=coats.filter(c=>c.z<25).sort((a,b)=>a.x-b.x);B.forEach((c,i)=>c.num=i+1);A.forEach((c,i)=>c.num=10+i);
  hookStrip(B.map(c=>[c.x,c.num]),27.955,PI);hookStrip(A.map(c=>[c.x,c.num]),22.045,0);
  addSign(sign([['Coat hooks',1],['second seder',.7],['______  .  .  ______',.6],['______  .  .  ______',.6],['______  .  .  ______',.6],['______  .  .  ______',.6]],.9,.75,64),13.5,2.6,27.95,PI)}
 /* tea room: the wall phone on the far wall */
 tableRow(20,26,3,-1);desk(26,27);bx('metal',26.5,.95,27.5,.28,.34,.28);closet(27,22,-1,0);cup(19.6,22.6);rm('b3').deskp=[22.5,.82,26.5];
 bx('hat',24.5,1.45,27.95,.26,.4,.08);bx('white',24.42,1.48,27.89,.07,.3,.06);bx('metal',24.57,1.42,27.9,.08,.14,.02);bx('metal',24.5,1.05,27.97,.02,.6,.02);addSign(sign([['Entry payphone: 14',1]],.4,.1,60),24.5,1.78,27.95,PI);
 bookcase(29,24,2);bookcase(33,24,3);bookcase(29,27,7);closet(29,22,1,0);rm('b4').deskp=[34.5,.02,26.4];
 addLamps([[4.5,12.5],[40.5,17.5]]);addLamps([[12,12.5],[19,12.5],[26,12.5],[33,12.5],[40.5,12.5],[4.5,17.5],[12,17.5],[19,17.5],[26,17.5],[33,17.5]],0);
 addSign(sign([['בית מדרש',1.3],['Quiet. Someone is learning.',.75]],1.1,.5,60),6.4,1.7,9.02,0);addSign(sign([['Last one out',1],['counts the hats.',1]],.8,.5,62),16,1.7,9.02,0);addSign(sign([['Basement',1]],.8,.24,100,'#23483a','#d8e6cf'),38.5,2.1,20.98,PI);addSign(sign([['חשמל',1.3],['Electric',.8]],.6,.4,90,'#6b2420','#e8dcc4'),2.8,1.75,20.98,PI)};
SPAWN[2]=[[2.5,5,PI+.5],[4.5,24.5,0],[17.5,16.5,0],[13.5,5.5,PI],[16.5,24.5,-PI/2],[13.5,25,0],[24.5,24.5,0]];

/* ---------- placing the things you need ---------- */
PLACE[2]=()=>{P.bat=45;G.light=0;G.bright=0;G.silT=0;E.mur=0;E.freeze=0;
 for(const l of learners){l.g.visible=!l.extra;l.awake=0;l.q=0;l.hush=0;l.told=0;l.look=0;l.h.rotation.y=0;l.g.rotation.set(0,l.ry,0)}
 G.fm.forEach((m,i)=>m.visible=i==2);deadFuse();
 /* his hook: always in the back row, which you see from the door */
 const back=coats.filter(c=>c.num<=9),his=pick(back),F=shuffle(FIRST.slice()),L=shuffle(LAST.slice());let k=0;
 for(const c of coats){c.chk=0;c.his=c==his;c.who=c.his?null:L[k]+', '+F[k++]}G.hk=his;
 for(const d of doors)hinge(d,0);const dr=id=>doors.find(d=>d.r==id);hingeAway(dr('a2'),12.9);hingeAway(dr('b1'),BOX.x);hingeAway(dr('b3'),WALLP.x);hingeAway(dr('n6'),BAR.x);hingeAway(dr('c4'),his.x);
 item({id:'boxr',x:BOX.x,y:BOX.y,z:BOX.z,r:2.4,dim:1,read:1,hold:1.2,avail:()=>!G.f.boxRead,can:()=>G.light,label:()=>G.light?'Hold to open the fuse box':'Too dark to see the fuse box. Turn your light on',use:readBox});
 item({id:'fuse1',x:20.4,y:1.16,z:15,r:2.2,gy:.1,m:fuseMesh(20.4,1.16,15),hold:.8,avail:()=>!G.f.f1&&G.f.boxRead,label:()=>'Hold to lift the fuse off the bimah'+(P.crouch?'':' (crouch first)'),
  tick:()=>{if(!P.crouch&&R()<.06)noise(20.4,15,4,'the fuse scraped on the bimah',1)},
  use(){G.f.f1=1;X.click({x:20.4,y:1.2,z:15});say('One. It is warm, as if somebody had been holding it.',4);if(E.st=='bimah'){E.freeze=G.t+5;E.mur=0}}});
 item({id:'fuse2',x:12.9,y:.83,z:2.6,r:2,dim:1,m:fuseMesh(12.9,.83,2.6),hold:.6,avail:()=>!G.f.f2&&G.f.boxRead,can:()=>G.light,label:()=>G.light?'Take the fuse':'Too dark to find it. Turn your light on',
  use(){G.f.f2=1;X.click({x:12.9,y:.9,z:2.6});silence(9);say('Behind you, the whole beis medrash has stopped learning.',4);after(9.5,()=>{X.mutter({x:13.5,y:1.3,z:9.3});say('[one voice, just outside the door]',2.5)})}});
 /* the fuse box: two fuses in, then the main switch. Let go between steps if you need to */
 const stg=()=>G.f.fitP||0;
 item({id:'box',x:BOX.x,y:BOX.y,z:BOX.z,r:2.4,dim:1,hold:3.6,avail:()=>G.f.boxRead&&G.f.f1&&G.f.f2&&!G.f.bang,prog:stg,
  setP:v=>{const a=stg();G.f.fitP=v;for(const[s,i]of[[1.4,0],[2.8,1]])if(a<s&&v>=s){G.f.fitP=s;G.fm[i].visible=true;useH=0;X.clunk(BOX);noise(BOX.x,BOX.z,7,'a fuse clunked into the box',1);say(i?'Both fuses are in. Last, the main switch.':'One in. Let go and listen. Then hold again.',3)}},
  label:()=>stg()<1.4?'Hold to fit the bimah fuse':stg()<2.8?'Hold to fit the seforim fuse':'Hold to throw the main switch',use:bang});
 item({id:'box2',x:BOX.x,y:BOX.y,z:BOX.z,r:2.4,dim:1,hold:2.4,avail:()=>G.ti>=6&&P.spare&&!G.f.power,prog:()=>G.f.sp2||0,can:()=>G.t>(G.f.cool||0),
  setP:v=>{const a=G.f.sp2||0;G.f.sp2=v;if(a<1.4&&v>=1.4){G.f.sp2=1.4;G.f.route=G.f.route||'power';useH=0;deadFuse();X.clunk(BOX);noise(BOX.x,BOX.z,7,'a fuse clunked into the box',1);say('His spare is in. Throw the switch, and run.',3)}},
  label:()=>(G.f.sp2||0)<1.4?'Hold to fit his spare fuse':G.t<=(G.f.cool||0)?'The breaker is still hot':G.f.trips?'Hold to throw the main switch again':'Hold to throw the main switch',use:powerOn});
 /* coat pockets: one of them is his */
 for(const c of coats)item({x:c.x,y:1.3,z:c.z,r:1.6,dim:1,hold:.9,coat:c,avail:()=>G.ti>=4&&!P.spare&&!c.chk,label:()=>'Hold to check the pockets (hook '+c.num+')',
  use(){if(c.his){P.spare=1;P.key=1;X.keys({x:c.x,y:1.2,z:c.z},.5);say('Two fuses wrapped in paper. Under them, a ring of keys. His.',4);return}
   c.chk=1;G.f.wrong=(G.f.wrong||0)+1;X.rustle({x:c.x,y:1.3,z:c.z},.8);noise(c.x,c.z,4.5,'a coat hanger rattled',1);say('Not his. Sewn in the collar: '+c.who+'.',3.5);
   if(G.f.wrong==2&&!S.mute)after(2,()=>msg('Unknown number','his is the one nobody signed for',0,8))}});
 item({id:'hooks',x:13.5,y:2.6,z:27.85,r:3.2,dim:1,read:1,hold:.8,avail:()=>G.ti>=3,can:()=>G.light,label:()=>G.light?'Hold to read the hook list':'Too dark to read. Turn your light on',use:readHooks});
 /* the tea room phone: call the payphone, and he goes to answer it */
 const wm=new T.Mesh(cyl(.001,.001,.001),M.metal);wm.position.set(WALLP.x,WALLP.y,WALLP.z);
 item({id:'wphone',x:WALLP.x,y:WALLP.y,z:WALLP.z,r:2.2,m:wm,gy:.05,hold:2.2,avail:()=>G.ti>=5&&(!G.f.dialed||again()),label:()=>'Hold to dial 14, the entry payphone'+(G.f.dialed?' again':''),
  tick:(h,dt)=>{G.dl=(G.dl||0)-dt;if(G.dl<=0){G.dl=.32;X.click({x:WALLP.x,y:1.5,z:WALLP.z})}},use:dial});
 const bar=new T.Mesh(cyl(.022,.022,1.15,8),M.metal);bar.position.set(BAR.x,BAR.y,BAR.z);bar.rotation.x=-.24;bar.castShadow=true;
 item({id:'bar',x:BAR.x,y:BAR.y,z:BAR.z,r:2,gy:.2,m:bar,avail:()=>G.ti>=6&&!P.bar&&!G.f.power,label:()=>'Take the iron bar (to force the basement door)',use(){P.bar=1;G.f.route=G.f.route||'force';X.clang({x:BAR.x,y:.3,z:BAR.z});say('Heavy and cold. This will be loud.',3)}});
 item({id:'pry',x:40.5,y:1.1,z:21.1,r:1.9,dim:1,hold:4.5,avail:()=>P.bar&&!G.f.forced&&doors.find(d=>d.r=='s3').locked,can:()=>P.key,prog:()=>G.f.pryP||0,
  setP:v=>{const a=G.f.pryP||0;G.f.pryP=v;for(const s of[1.5,3])if(a<s&&v>=s){G.f.pryP=s;useH=0;heave()}},
  label:()=>!P.key?'Locked. You need his key first':'Hold to heave on the iron bar ('+((G.f.pryP||0)<1.5?1:(G.f.pryP||0)<3?2:3)+' of 3)',
  tick:(h,dt)=>{G.pk=(G.pk||0)-dt;if(G.pk<=0){G.pk=.4;X.creak({x:40.5,y:1.1,z:21.2},1.2)}},use(){heave();G.f.forced=1;const d=doors.find(d=>d.r=='s3');d.locked=false;d.open=1;X.slam({x:40.5,z:21.4});say('The magnet lock tears out of the frame. The door will never shut again.',4)}});
 extras(3,'b4',['n1','b1'],1)};

function readBox(){X.creak({x:BOX.x,y:1.5,z:BOX.z},.6);G.f.boxRead=1;
 showNote('Inside the fuse box',[['1   Beis medrash lights . . . . . empty'],['2   Rooms and halls . . . . . empty'],['3   Basement door . . . . . in place'],['Taped inside the lid, in pencil:','dim'],['“Pulled 1 and 2, so he would think we had all gone to bed.'],['One is on the bimah. One is in the seforim room.'],['Put them back and throw the main switch, and the basement opens.”']],'The basement door has a magnet lock. With no power, it stays shut.')}
function readHooks(){X.paper({x:13.5,y:2.5,z:27.7});G.f.readHooks=1;const l=coats.filter(c=>!c.his).sort((a,b)=>a.who<b.who?-1:1).map(c=>[c.who+'  . . . .  hook '+c.num]);
 showNote('Coat hooks, second seder',l,'Seventeen hooks. Sixteen names.')}

/* ---------- the learners: your light stops them, and he hears the silence ---------- */
function silence(s){G.silT=G.t+s;hush(s*.8);if(E.st=='bimah')E.mur=0}
function learn(dt){if(LV!=2||!G.on||G.busy)return;const D=DIF();lv2(dt);
 for(const l of learners){if(!l.g.visible)continue;const d=hyp(l.x-P.x,l.z-P.z),seen=inView(l.x,1.1,l.z,.5)&&los(P.x,P.z,l.x,l.z),me=Math.atan2(P.x-l.x,P.z-l.z);
  const lit=G.light&&!P.hid&&d<7&&inView(l.x,1.1,l.z,.9)&&los(P.x,P.z,l.x,l.z);
  if(lit){l.q+=dt;l.hush=G.t+3;if(l.q>D.ln&&!l.told){l.told=1;quiet(l)}}else{l.q=Math.max(0,l.q-dt*.6);if(!l.q)l.told=0}
  if(l.awake&&!P.hid&&!P.crouch&&d<2.8&&G.t>(l.said||0)){l.said=G.t+20;X.mutter({x:l.x,y:1.4,z:l.z});X.mutter({x:l.x,y:1.4,z:l.z});noise(l.x,l.z,11,'a learner called out when you walked past him',1);say(pick(['“Who is walking there?”','“Someone is up. Over here.”']),2.5)}
  /* the head: down over the sefer while you watch. When you look away, or light him up, it turns to you */
  const want=l.look||G.t<l.hush?cl(angd(l.ry,me),-2.4,2.4):!seen&&(G.f.f1||d<6)?cl(angd(l.ry,me),-2.4,2.4)*(G.f.f2?1:.5):0;
  if(!seen||G.t<l.hush||l.look)l.h.rotation.y=lerp(l.h.rotation.y,want,1-Math.exp(-dt*(G.t<l.hush?6:2)));
  l.g.rotation.x=G.t<l.hush||l.look||G.t<G.silT?0:.06+Math.sin(G.t*1.9+l.x)*.05}
 /* one voice at a time, never right next to you, none while the room is silent */
 G.ln=(G.ln??2)-dt;if(G.ln<=0&&G.t>G.silT&&!G.f.power){G.ln=rr(.7,1.5);const c=learners.filter(l=>l.g.visible&&G.t>l.hush&&hyp(l.x-P.x,l.z-P.z)>2.5);if(c.length){const l=pick(c);X.mutter({x:l.x,y:1.1,z:l.z})}}}
function quiet(l){G.woke=(G.woke||0)+1;if(!G.ev.qtip){G.ev.qtip=1;say('He stopped learning when your light touched him. The silence carries.',4)}
 if(['chase','investigate','search','lured'].includes(E.st))return;G.why='a learner went quiet when your light touched him';G.calm=0;E.st='investigate';E.t=0;E.last=[l.x,l.z];go(l.x,l.z);if(E.home=='bimah')E.bk=null}

/* ---------- his walk round the bimah ---------- */
function bimahTick(dt,ang){const D=DIF(),d=dP();if(G.t<(E.freeze||0)){E.sp=0;E.mur=0;E.yaw+=angd(E.yaw,Math.atan2(20.4-E.x,15-E.z))*dt*2;return}
 if(E.bk==null){let b=0,bd=99;BC.forEach((c,i)=>{const q=hyp(c[0]-E.x,c[1]-E.z);if(q<bd)bd=q,b=i});E.bk=b;E.bs=0;E.bsi=0}
 const c=BC[E.bk];
 if(E.bs==0){if(!E.bsi){E.bsi=1;go(c[0],c[1])}E.mur=G.t>G.silT?1:0;if(moveE(dt,D.bimahSp*ang)){E.bs=1;E.t=0;E.mur=0;E.bl=D.listen*rr(.8,1.25)}}
 else{E.sp=0;E.mur=0;E.yaw+=angd(E.yaw,Math.atan2(c[0]-BX,c[1]-BZ)+Math.sin(E.t*.9)*.7)*dt*2.5;
  /* he has stopped to listen: anything that moves near him now, he hears */
  if(!P.hid&&d<7.5*DF()&&P.moving>D.quietMove){G.why='you moved while he stood still and listened';G.calm=0;E.st='investigate';E.t=0;E.last=[P.x,P.z];go(P.x,P.z);E.bk=null;return}
  if(E.t>E.bl){E.bs=0;E.bsi=0;E.bk=(E.bk+1)%4}}
 if(E.mur){E.mt=(E.mt||0)-dt;if(E.mt<=0){E.mt=rr(.8,1.3);X.mutter({x:E.x,y:1.6,z:E.z})}}}
function bimahHome(){Object.assign(E,{home:'bimah',st:'bimah',bk:null,sc:null,pen:null,seated:0});sitF(him,0)}

/* ---------- the fuse box goes wrong ---------- */
function bang(){G.f.bang=1;G.f.fitP=3.6;useH=0;holdT=0;checkpoint(MID2);X.jam(BOX);X.slam(BOX);G.shake=.7;G.ds=.6;G.flash=S.r?.15:.5;G.flick=1.4;hush(4);
 say('The main switch bangs and spits sparks. The third fuse was dead all along.',5);
 after(1.2,()=>msg('Avi','WHAT WAS THAT',0,6));after(2.4,()=>msg('Yanky','hes running',0,6));
 after(10,()=>{if(!G.ev.unk){G.ev.unk=1;G.cph='C';sysMsg('A number you don\'t have was added to the group.');after(3,()=>msg('Unknown number','the third fuse was dead. he keeps spares in his coat',0,9))}});rush(0)}
function rush(mid){/* he runs to the electric room, looks in, searches it, then stands at its door */
 E.sc=[{go:[4.5,19.4],sp:mid?1.6:DIF().rush},{wait:2.5,face:0},{fn:()=>{G.why=G.why||'the fuse box banged';beginSearch(BOX.x,24.5)}}];
 E.home='guard';G.guard={x:4.5,z:19.6,yaw:0,leg:1};E.st='script';E.t=0;E.pen=null;E.bk=null;E.mur=0;sitF(him,0)}
const MID2={spawn:[16.5,24.5,-PI/2],hideIn:1,enter(){Object.assign(E,{x:BC[1][0],z:BC[1][1],path:null});rush(1)}};

/* ---------- the payphone ---------- */
/* after the breaker trips he is back at the basement door: one more call is allowed, and he listens for less time */
const again=()=>G.ti==6&&G.f.trips&&G.f.cb&&!G.f.dial2&&!G.f.power&&!G.f.forced;
function dial(){if(G.f.dialed){G.f.dial2=1;G.f.answered=0;G.f.goPh=0;G.f.cb=0}G.f.dialed=1;X.click({x:WALLP.x,y:1.5,z:WALLP.z});say('You hang up. Far off, in the entry, a bell starts ringing.',4);after(3,()=>{G.f.ring=1;G.rt=0})}
function ringTick(dt){if(!G.f.ring||G.f.answered)return;G.rt-=dt;if(G.rt<=0){G.rt=2.7;X.bell({x:1.2,y:1.6,z:4.5},1);silence(2.2);
  if(['guard','script','patrol','bimah','search','investigate','lurk','fakeleave'].includes(E.st)&&!G.f.goPh){G.f.goPh=1;E.st='lured';E.home='guard';E.ls=0;E.lsi=0;E.sc=null;E.mur=0}}}
function phoneTick(dt,ang){
 if(E.ls==0){if(!E.lsi){E.lsi=1;go(PAY.x,PAY.z)}if(moveE(dt,1.6*ang)){E.ls=1;E.lsi=0;E.t=0;G.f.answered=1;X.click({x:1.2,y:1.5,z:4.5});silence(4);say('[the ringing stops. He has picked up]',3);after(3,()=>{if(!S.mute)msg('Unknown number','he always calls back',0,8)})}}
 else if(E.ls==1){E.sp=0;E.yaw+=angd(E.yaw,-PI/2)*dt*3;if(E.t>DIF().tea*(G.f.dial2?.6:1)){E.ls=2;E.t=0;X.clunk({x:1.2,y:1.5,z:4.5});E.dk=0}}
 else if(E.ls==2){E.sp=0;E.dk-=dt;if(E.dk<=0){E.dk=.35;X.click({x:1.2,y:1.5,z:4.5})}if(E.t>3){E.ls=3;callback()}}}
function callback(){G.f.cb=1;for(let i=0;i<5;i++)after(i*2.7,()=>{X.bell({x:WALLP.x,y:1.5,z:WALLP.z},1.2);silence(2)});for(const l of learners)l.look=0;
 G.why='the tea room phone rang: he called back the number that called him';G.calm=0;E.st='investigate';E.t=0;E.last=[WALLP.x,26.4];go(WALLP.x,26.4)}

/* ---------- the way out: power, or force ---------- */
function powerOn(){G.f.power=1;G.f.sp2=2.4;G.bright=.35;for(const l of lamps)l.on=1;X.clunk(BOX);X.slam(BOX);X.clunk({x:40.5,y:2,z:21});noise(BOX.x,BOX.z,9,'the main switch',1);
 G.cdEnd=G.t+DIF().brk;G.cdLabel='The breaker trips in';for(const l of learners)if(l.g.visible)l.look=1;
 say('Every light in the building comes on. Everyone who was learning has turned to look at you.',5);after(2,()=>{if(!S.mute)msg('Unknown number','run',0,5)});
 /* he knows what the lights mean: he leaves whatever he is doing and makes for the basement door */
 if(!['chase'].includes(E.st))after(2,()=>{if(E.st!='chase'){G.guard={x:40.5,z:19.6,yaw:-PI/2,leg:-1};E.home='guard';E.st='guard';E.atG=0;E.sc=null;E.path=null}})}
function trip(){G.f.power=0;G.cdEnd=0;G.bright=0;G.f.trips=(G.f.trips||0)+1;G.f.sp2=1.4;G.f.cool=G.t+6;lamps.forEach(l=>l.on=l.on0);for(const l of learners)l.look=0;X.clunk(BOX);G.flick=.8;say('The breaker trips. Dark again. The magnet lock clunks shut.',4)}
function heave(){const d={x:40.5,y:1.2,z:21.2};X.jam(d);X.slam(d);G.shake=.35;noise(40.5,21,DIF().pry,'the basement door frame cracked',1);say('Crack. The whole beis medrash heard that.',2.5)}
function lv2(dt){ringTick(dt);dir2(dt);
 if(G.f.power&&G.cdEnd&&G.t>=G.cdEnd){if(doors.find(d=>d.r=='s3').locked)trip();else G.cdEnd=0}}

/* ---------- things that change while you are not looking ---------- */
function dir2(dt){const r=roomAt(P.x,P.z),l1=learners[1],x6=learners.find(l=>l.extra);
 /* a seat by the coat room is empty when you come back past it, and full again later */
 if(G.f.f1&&!G.ev.seat&&l1&&hyp(l1.x-P.x,l1.z-P.z)>9&&!inView(l1.x,1,l1.z,.3)){G.ev.seat=1;l1.g.visible=false;G.seatT=G.t+40}
 if(G.ev.seat==1&&G.t>G.seatT&&!inView(l1.x,1,l1.z,.3)){G.ev.seat=2;l1.g.visible=true}
 /* after the bang, someone is sitting at the bench by the electric room who was not there before */
 if(x6){if(G.f.bang&&!G.ev.six&&r?.id=='c4'&&!inView(x6.x,1,x6.z,.2)){G.ev.six=1;x6.g.visible=true}
  if(G.ev.six==1&&x6.g.visible&&hyp(x6.x-P.x,x6.z-P.z)<3.6&&inView(x6.x,1.2,x6.z,.85)&&los(P.x,P.z,x6.x,x6.z)&&G.grace<=0){G.ev.six=2;G.flick=.7;X.hisbreath({x:x6.x,y:1.4,z:x6.z},1);after(.55,()=>{x6.g.visible=false})}}}
/* his spare goes in where the dead fuse was */
function deadFuse(){G.fm[2].children[0].material=(G.f.sp2||0)>=1.4?M.white:M.hat}
function restore2(){G.fm.forEach((m,i)=>m.visible=i==2||(G.f.fitP||0)>=[1.4,2.8][i]);deadFuse();G.bright=G.f.power?.35:0;G.silT=0;E.mur=0;E.freeze=0;for(const l of learners){if(!l.extra&&!(G.ev.seat==1&&l==learners[1]))l.g.visible=true;l.q=0;l.hush=0;l.told=0;l.look=G.f.power?1:0}}

/* ---------- level 2 tasks ---------- */
const pa=(x,y,z)=>({x,y,z});
TASKS[2]=[
 {t:'Find out why the basement door is dead',s:()=>'The fuse box is in the electric room, across the beis medrash from the entry. You need your light to see inside it.',
  w:'The ones learning stop when your light touches them, and he notices the silence. Keep it off near them.',at:()=>pa(BOX.x,BOX.y,BOX.z),ok:()=>G.f.boxRead,
  enter(r){bimahHome();if(r)return;Object.assign(E,{x:BC[0][0],z:BC[0][1],yaw:PI/2,path:null});G.mkT=6;
   after(2,()=>msg('Shmuli','u made it down??',0,9,{quiet:1}));after(5.5,()=>msg('Yanky','who is learning down there at 2 in the morning',0,9,{quiet:1}));
   after(9,()=>{msg('Avi','i can see in from my window. hes walking round the bimah',0,9);G.f.chat=1});after(14,()=>msg('Shmuli','the basement door is electric. no power no door',0,9))}},
 {t:'Take the fuse from the bimah',s:()=>E.st=='bimah'&&E.bs==1?'He has stopped at a corner to listen. Freeze until he walks on.':'It is on the near side of the bimah. He walks round it, learning out loud. When he stops at a corner, he is listening.',
  w:'Crouch. While he is learning out loud he hears less.',at:()=>pa(20.4,1.16,15),ok:()=>G.f.f1,enter(r){if(r)bimahHome()}},
 {t:'Take the fuse from the seforim room',s:()=>'On the desk at the back of the seforim room. It is pitch dark in there: you need your light, and your battery is low.',
  w:'Close the door behind you before you turn your light on. He can see light through a doorway.',at:()=>pa(12.9,.83,2.6),ok:()=>G.f.f2,enter(r){if(r)bimahHome();else after(3,()=>msg('Avi','he stopped walking. hes just standing at the bimah',0,8))}},
 {t:()=>G.f.bang?'Get out. He heard the bang':'Put the fuses back',
  s:()=>G.f.bang?'He is running to the electric room. Get out of sight, and not in the electric room: he will search it.':(G.f.fitP||0)<2.8?'In the electric room. Hold to fit each fuse. You can let go and come back between them.':'Both fuses are in. Throw the main switch.',
  w:()=>G.f.bang?'The bench by the electric room is a bad place to be now.':'Each fuse clunks into place. Listen between them.',at:()=>G.f.bang?null:pa(BOX.x,BOX.y,BOX.z),ok:()=>G.f.bang&&E.st=='guard'&&E.atG,
  enter(r){if(r)bimahHome();else after(2,()=>msg('Yanky','hes still at the bimah. go',0,7))}},
 {t:'Find his coat',s:()=>!G.f.readHooks?'His spare fuses are in his coat, on the rack in the coat room next door. Read the hook list above the coats.':'Which hook is nobody\'s? Check that coat\'s pockets. Every wrong coat rattles.',
  w:'He is guarding the electric room door. Now and then he walks along to the coat room.',at:()=>G.f.readHooks?null:pa(13.5,2.62,27.9),ok:()=>P.spare,
  enter(r){if(r){Object.assign(E,{x:4.5,z:19.6,yaw:0,path:null,sc:null});G.guard={x:4.5,z:19.6,yaw:0,leg:1};E.home='guard';E.st='guard';E.atG=1;E.t=0;E.leg=rr(18,26)}}},
 {t:'Get him away from the basement door',s:()=>!G.f.dialed?'Call the entry payphone from the wall phone in the tea room. When it rings, he goes to answer it.':'It is ringing. Stay out of his way while he walks to it.',
  w:()=>!G.f.dialed?'He is standing guard at the basement door. He knows what you want.':'While the phone rings, he does not listen for anything else.',at:()=>G.f.dialed?null:pa(WALLP.x,WALLP.y,WALLP.z),ok:()=>G.f.answered,
  enter(r){G.guard={x:40.5,z:19.6,yaw:-PI/2,leg:-1};E.home='guard';
   if(r){Object.assign(E,{x:40.5,z:19.6,yaw:-PI/2,path:null,sc:null});E.st='guard';E.atG=1;E.t=0;E.leg=rr(22,30);return}
   /* he stands a moment, then takes the middle aisle to the basement door: stay in the coat room until he is past */
   E.st='script';E.t=0;E.path=null;E.sc=[{wait:6,face:PI/2},{go:[8.5,16.5],sp:1.3},{go:[27.5,16.5],sp:1.3}];
   after(1.5,()=>{if(!S.mute)msg('Unknown number','he touched his pocket. he knows. hes going to the basement door. stay where you are till hes past',0,9)})}},
 {t:'Open the basement door: your choice',
  s:()=>G.f.power?'The lights are on. Get to the basement door and unlock it before the breaker trips.':G.f.forced?'Go down.':P.bar?'Force the basement door: hold to heave, three times.':(G.f.sp2||0)>=1.4?'His spare is in. Throw the main switch.':
   'Power: fit his spare fuse and throw the switch. Every light comes on and you have under a minute. Or force it with the iron bar from the store room: three loud heaves, and the door never shuts again.',
  w:()=>G.f.power?'He can see you anywhere in the light.':P.bar?'He hears every heave from across the beis medrash.':E.st=='lured'?'He is on the phone in the entry. Not for long.':again()?'He is back at the basement door. You could call the payphone once more.':'He is not on the phone any more.',
  at:()=>{const d=doors.find(d=>d.r=='s3');if(!d.locked)return pa(d.cx,.8,23.5);if(P.bar||G.f.route=='force')return P.bar?pa(40.5,1.1,21.1):pa(BAR.x,BAR.y,BAR.z);if(G.f.power)return pa(d.cx,1.2,d.cz);if(G.f.route=='power')return pa(BOX.x,BOX.y,BOX.z);return null},
  ok:()=>G.win,nocp:1,enter(){}}];
