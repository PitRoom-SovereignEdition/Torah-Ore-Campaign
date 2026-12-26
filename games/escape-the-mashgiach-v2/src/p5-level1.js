/* ================= LEVEL 1: THE DORM ================= */
const MAP={},DRESS={},PLACE={},SPAWN={};
const LOCKT=4,UX=15.45,UZ=14.5;/* the tea urn */
MAP[1]=()=>{WH=2.9;carve(1,9,44,11);carve(1,18,44,20);carve(1,9,3,20);carve(42,9,44,20);
 addRooms([['n1',1,2,7,7,'1'],['n2',9,2,15,7,'2'],['n3',17,2,23,7,'3'],['n4',25,2,31,7,'4'],['n5',33,2,38,7,'5'],['n6',40,2,44,7,'Store'],
 ['c1',5,13,11,16,'Linen'],['c2',13,13,20,16,'Tea room'],['c3',22,13,25,16,'Washroom'],['c4',27,13,33,16,'Coats'],['c5',35,13,40,16,'His office'],
 ['s1',1,22,7,27,'6'],['s2',9,22,15,27,'7'],['s5',17,22,23,27,'8'],['s4',25,22,31,27,'9'],['s6',33,22,38,27,'Store'],['s3',40,22,44,27,'Stairs']]);
 /* fire doors narrow both side corridors to one door each */
 for(const x of[1,3,42,44])solid[I(x,15)]=1;
 addDoors([[4,8,-1,'n1'],[12,8,-1,'n2'],[20,8,-1,'n3'],[28,8,-1,'n4'],[35,8,-1,'n5'],[42,8,-1,'n6'],[8,12,1,'c1'],[14,12,1,'c2'],[16,17,-1,'c2'],[23,12,1,'c3'],[24,17,-1,'c3'],[30,12,1,'c4'],[37,12,1,'c5'],
 [4,21,1,'s1'],[12,21,1,'s2'],[20,21,1,'s5'],[28,21,1,'s4'],[35,21,1,'s6'],[42,21,1,'s3'],[2,15,1,'fA'],[43,15,1,'fB']],{s3:()=>!P.key?'Locked. The stairwell key hangs in his office.':'Locked. Aim at the lock and hold to turn the key.'})};
DRESS[1]=()=>{dorm('n1',[0,2,5],['mess','mess','none']);dorm('n2',[0,2,5],['sleep','sleep','mess']);dorm('n3',[0,2,5],['mess','sleep','sleep']);dorm('n4',[0,3,6],['none','none','none']);dorm('n5',[0,2,4],['mess','sleep','sleep']);
 dorm('s1',[0,2,5],['sleep','none','sleep']);dorm('s2',[0,3,6],['mess','sleep','none']);dorm('s5',[0,2,5],['sleep','mess','sleep']);dorm('s4',[0,2,5],['mess','sleep','sleep']);
 store('n6');store('s6');
 G.own=rm('n1').beds[0];G.inbed={type:'inbed',x:1.5,z:2.55,y:.82,yaw:PI+.35,fx:2.5,fz:3.2,r:1.7,n:0,bx:1.5,bz:2.6};
 /* linen room: shelves of folded sheets and pillows */
 {const r=rm('c1');for(let x=5;x<=11;x++)if(x!=8){furn[I(x,16)]=1;for(const y of[.1,.6,1.1,1.6,2.1]){bx('plank',x+.5,y,16.6,1,.03,.7);if(y<2)bx(pick(['white','b0','matt']),x+.5,y+.16,16.6,rr(.6,.9),.28,.5)}}closet(5,13,0,1);r.deskp=[10.5,.02,13.6]}
 /* tea room: table, urn, cups. Two doors: front hall and back hall */
 {desk(15,14,3);desk(19,16);for(let i=0;i<5;i++)add(cyl(.035,.03,.09),'white',i<3?16.4+i*.45:19.2+(i-3)*.5,.83,i<3?14.3+R()*.4:16.5+R()*.2);closet(13,16,1,0);closet(20,13,-1,0);rm('c2').deskp=[19.5,.8,16.5];cup(14.5,13.6);
  /* the urn stands on the middle table, where it can be seen through both doors */
  add(cyl(.15,.16,.38,16),'metal',UX,.98,UZ);add(cyl(.11,.15,.06,16),'metal',UX,1.2,UZ);bx('brass',UX,.88,UZ+.18,.03,.05,.08);
  const led=new T.Mesh(ss,new T.MeshBasicMaterial({color:0xff3b20}));led.scale.setScalar(.012);led.position.set(UX,1.02,UZ+.16);led.visible=false;WR.add(led);G.urnLed=led;G.urnP={x:14.5,z:14.5};
  addSign(sign([['Do not leave the urn on',.8],['it rattles the whole floor',.7]],.6,.3,48),16.4,1.6,13.02,0)}
 {for(let i=0;i<3;i++){furn[I(22,13+i)]=1;add(cyl(.24,.14,.18,14),'tile',22.4,.85,13.5+i);add(cyl(.05,.08,.76),'tile',22.4,.38,13.5+i);bx('metal',22.2,1.08,13.5+i,.2,.04,.04)}bx('metal',22.02,1.65,14.5,.02,.8,2.6);closet(25,13,-1,0);cup(25.4,15.6);rm('c3').deskp=[25.4,.02,14.6]}
 /* his office: desk against the east wall, his back to the door; key hooks on the south wall behind his chair */
 {furn[I(40,14)]=furn[I(40,15)]=1;bx('plank',40.45,.76,15,.75,.05,1.85);for(const z of[14.2,15.8])for(const x of[40.15,40.75])bx('plank',x,.37,z,.05,.74,.05);
  bx('paper',40.4,.795,15.1,.3,.01,.42,.1);bx('paper',40.55,.8,14.7,.22,.01,.3,-.3);books(40.6,.79,15.5,.45,1);
  bx('plank',39.3,.46,15,.42,.05,.42);bx('plank',39.08,.76,15,.04,.56,.42);for(const a of[-.17,.17])for(const b of[-.17,.17])bx('metal',39.3+a,.22,15+b,.03,.44,.03);
  bx('plank',37.3,1.6,16.93,1.7,.75,.04);for(let i=0;i<5;i++)for(const y of[1.78,1.48])if(!(i==1&&y<1.6))add(cyl(.008,.008,.07,5),'brass',36.7+i*.32,y,16.88,PI/2);
  for(const[x,y]of[[36.7,1.66],[37.66,1.66],[38.3,1.36],[36.7,1.36]])bx('brass',x,y,16.87,.02,.12,.01);
  addSign(sign([['Keys',1]],.3,.12,120,'#cfc8ad'),37.3,2.06,16.9,PI);
  closet(35,13,1,0);closet(35,16,1,0);rm('c5').deskp=[40.45,.8,14.5];G.desk={x:39.5,z:15.5,sx:39.35,sz:15.0,yaw:PI/2}}
 G.hooks=coatRows(27,7,[[13.45,0,3],[16.5,PI,-1]]);closet(27,15,1,0);rm('c4').deskp=[32.5,.02,15];
 {const h=G.hooks[0];if(h){const hat=makeHead(0).hat;hat.position.set(h.x,1.95,h.z);hat.rotation.y=h.ry;hat.visible=false;WR.add(hat);G.extraHat=hat}}
 /* the noticeboard: a room list and a note pinned under it */
 add(new T.PlaneGeometry(1.4,.9),'cork',16.2,1.5,9.02);add(new T.PlaneGeometry(.5,.64),'list',15.85,1.55,9.03);add(new T.PlaneGeometry(.3,.22),'note',16.6,1.22,9.035);add(new T.PlaneGeometry(.22,.3),'paper',16.62,1.66,9.03);
 for(const[x,y]of[[15.85,1.85],[16.6,1.31]])add(ss,'b1',x,y,9.04,0,0,0,.012,.012,.008);
 addSign(sign([['Room list',1]],.5,.13,110,'#26332e','#d9d3ba'),16.2,2.04,9.025,0);
 /* shoe rack in the front hall, by the washroom */
 furn[I(26,11)]=1;for(const y of[.12,.42,.72])bx('plank',26.5,y,11.72,.94,.03,.42);for(const x of[26.06,26.94])bx('plank',x,.4,11.72,.03,.8,.42);for(let i=0;i<5;i++)add(ss,'shoe',26.15+(i%3)*.3,i<3?.18:.48,11.7+rr(-.05,.05),0,rr(-.3,.3),0,.05,.045,.14);
 addLamps([[6.5,10.5,1],[14.5,10.5,0],[21.5,10.5,0],[28.5,10.5,1],[36.5,10.5,0],[43,10.5,1],[2,13.2,0],[43,13.2,1],[6.5,19.5,1],[14.5,19.5,0],[21.5,19.5,1],[28.5,19.5,0],[36.5,19.5,1],[42.5,19.5,1]]);addLamps([[40.5,14.25,1,.8]]);
 for(const z of[9.25,18.25]){add(cyl(.05,.05,43,8),'metal',22.5,2.68,z,0,0,PI/2);add(cyl(.03,.03,43,8),'white',22.5,2.55,z-.08,0,0,PI/2)}
 addSign(sign([['סדר לילה',1.3],['Lights out 11:30'],['Head count 1:10'],['and every quarter hour'],['Phones are forbidden']],.8,1.05,58),18.6,1.55,9.02,0);
 addSign(sign([['Bed check is done once.',.9],['If you are counted twice,',.9],['do not answer.',.9]],.75,.5,46),33.2,1.55,20.98,PI);
 addSign(sign([['כיבוי אורות',1.2],['Who is out of bed?',1]],.8,.5,62),10.5,1.6,9.02,0);
 addSign(sign([['Stairs',1]],.6,.24,120,'#23483a','#d8e6cf'),40.9,2.1,20.98,PI);
 addSign(sign([['Fire door',1]],.5,.16,100,'#6b2420','#e8dcc4'),2.5,2.4,14.98,PI);addSign(sign([['Fire door',1]],.5,.16,100,'#6b2420','#e8dcc4'),43.5,2.4,14.98,PI);
 {const l=new T.Mesh(lump(.8,.3,1.5,4),M.b0);l.position.set(own().bx,.72,own().bz+.1);l.castShadow=l.receiveShadow=true;l.visible=false;WR.add(l);G.dummy=l}};
SPAWN[1]=[[2.5,5,PI+.5],[2.5,5.5,PI+.6],[2.5,5.5,PI+.6],[2.5,5.5,PI+.6],[29.5,14.6,0],[41.5,10.5,PI],[12.5,24.5,0],[12.5,24.5,0]];

/* ---------- the room-list puzzle ---------- */
const FIRST=['Menachem','Pinchas','Ari','Yosef','Baruch','Chaim','Leib','Avraham','Nosson','Zev','Eliezer','Moshe','Gedalya','Tzvi','Refael','Shimon'],LAST=['Klein','Stern','Fisher','Weiss','Adler','Berger','Levin','Kaplan','Feld','Gross','Hertz','Lerner','Marcus','Halpern','Brandt','Singer'];
function puzzle(){const opts=[['n3','3'],['n5','5'],['s1','6'],['s5','8'],['s4','9']];shuffle(opts);const B=opts[0],A=opts[1],F=shuffle(FIRST.slice()),L=shuffle(LAST.slice());let fi=0;
 const swap=L.pop(),list={};for(const r of['1','2','3','4','5','6','7','8','9'])list[r]=[];
 list['1']=['Gold, Shmuel','(you)'];list['4']=['empty until Pesach'];list[A[1]].push('Rosen, Dovid');list[B[1]].push(swap+', '+F[fi++]);
 for(const r of['2','3','5','6','7','8','9'])while(list[r].length<(r=='7'?1:2))list[r].push(L.pop()+', '+F[fi++]);
 const bedsB=rm(B[0]).beds,sb=bedsB.filter(b=>b.kind=='sleep');G.pz={A:rm(A[0]),B:rm(B[0]),swap,list,bed:sb[0],empty:bedsB.find(b=>b.kind!='sleep')}}
function readList(){const p=G.pz,lines=[];for(let r=1;r<=9;r++)lines.push([r+'   '+p.list[r].join('  ·  '),r==1&&G.ti>=4?'red':'']);X.paper({x:15.9,y:1.5,z:9.2});G.f.readList=1;showNote('Room list: winter',lines,G.ti>=4?'Someone has written PRESENT after your name, in red.':'Pinned by the madrich.')}
function readNote(){X.paper({x:16.6,y:1.2,z:9.2});G.f.readNote=1;showNote('A note pinned under the list',[['From Sunday:'],['ROSEN and '+G.pz.swap.toUpperCase()+' swap rooms.'],['Bring your own blankets.'],['— the madrich','dim']])}

/* ---------- placing the things you need ---------- */
const shoeMesh=(x,z,ry,big)=>{const s=new T.Group(),wm=big?M.shoe:std({color:0xd9d6cc,roughness:.6});for(const a of[-.09,.09]){const m=new T.Mesh(ss,wm);m.scale.set(big?.07:.065,.06,big?.19:.16);m.position.set(a,.07,0);const l=new T.Mesh(cyl(.048,.056,.1),wm);l.position.set(a,.12,-.08);const so=new T.Mesh(box(.12,.03,big?.38:.32),big?M.metal:M.shirt);so.position.set(a,.02,0);for(const q of[m,l,so])q.castShadow=true;s.add(m,l,so)}s.position.set(x,0,z);s.rotation.y=ry;return s};
PLACE[1]=()=>{puzzle();const p=G.pz,b=p.bed,fz=b.dir>0?b.bz+1.08:b.bz-1.08;
 /* doors hang so that the open door never hides your bed, Dovi's bed or the urn from the doorway */
 for(const d of doors)hinge(d,0);const dr=id=>doors.find(d=>d.r==id);hingeAway(dr('n1'),own().bx);hingeAway(dr(p.B.id),b.bx);hingeAway(doorAt(16,17),UX);
 item({id:'list',x:15.85,z:9.25,y:1.55,r:1.6,dim:1,hold:1,label:()=>G.light?'Hold to read the room list':'Too dark to read. Turn your light on',can:()=>G.light,use:readList});
 item({id:'note',x:16.6,z:9.25,y:1.22,r:1.6,dim:1,hold:.8,label:()=>G.light?'Hold to read the note':'Too dark to read. Turn your light on',can:()=>G.light,use:readNote});
 item({id:'dshoes',x:b.bx+.22,z:fz,y:.1,r:2,gy:.12,m:shoeMesh(b.bx+.22,fz,.5),hold:1.4,avail:()=>!G.f.own,label:()=>'Hold to slide your shoes out'+(P.crouch?'':' (crouch first)'),
  tick:()=>{if(!P.crouch&&b.sl&&!b.sl.w&&R()<.02)wake(b.sl)},
  use(){G.f.own=1;P.shoes=1;P.loud=0;X.rustle({x:b.bx,y:.2,z:fz});if(!P.crouch&&b.sl)wake(b.sl);say('Your shoes. They are a little louder than bare feet.',4);G.occ={t:0,bed:p.empty,armed:1}}});
 item({id:'rack',x:26.5,z:11.5,y:.75,r:2,gy:.12,m:shoeMesh(26.5,11.72,0,1),avail:()=>!P.loud&&!G.f.own,can:()=>G.ti>=2,label:()=>G.ti>=2?'Take the big shoes (loud all night)':'Somebody\'s big shoes',
  use(){P.shoes=1;P.loud=1;X.step(.5,1);say('Two sizes too big. Every step slaps the floor now.',4)}});
 const pl=new T.Mesh(lump(.55,.14,.36,2),M.shirt);pl.position.set(8.5,.09,15.3);pl.castShadow=true;
 item({id:'pillow',x:8.5,z:15.3,y:.15,r:2,gy:.2,m:pl,avail:()=>!P.pillow&&!G.f.stuff,can:()=>G.ti>=3,label:()=>G.ti>=3?'Take the pillow':'A spare pillow',use(){P.pillow=1;X.rustle(null,.6);say('A spare pillow. Now your bed.',3)}});
 item({id:'stuff',x:own().bx,z:own().bz+.35,y:.7,r:2,hold:3.5,avail:()=>G.ti>=3&&(G.f.stuff||0)<2&&(P.pillow||G.f.stuff>=1),prog:()=>G.f.stuffP||0,setP:v=>{G.f.stuffP=v;if(v>=2&&!G.f.stuff){G.f.stuff=1;P.pillow=0;useH=0;X.rustle({x:1.5,y:.6,z:3},1);noise(1.5,3,2.5,'blankets rustling',1);say('The blanket rustled loudly. Let go, listen, then hold again to finish.',3.5)}},
  label:()=>(G.f.stuff||0)<1?'Hold to shape the pillow under the blanket':'Hold to pull the blanket up over it',tick:(h)=>{if((h*3|0)!=((h-.05)*3|0))X.rustle({x:1.5,y:.6,z:3},.3)},
  use(){G.f.stuff=2;G.f.stuffP=3.5;X.rustle({x:1.5,y:.6,z:3},1);say('From the door it looks like you.',3);if(!G.f.count2)after(2,()=>msg('Shmuli','ok good. now hide. dont be in the hall when he gets to 1',0,8,{quiet:1}))}});
 item({id:'key',x:37.34,z:16.7,y:1.4,r:2.1,m:keyMesh(37.34,1.4,16.84,1),hold:1.6,avail:()=>!P.key,label:()=>'Hold to lift the key ring off its hook',
  tick:()=>{if(E.pen&&E.pen.s=='quiet')penHear('the keys clinked while the pen was quiet')},
  use(){P.key=1;X.keys({x:37.3,y:1.4,z:16.8},.35);say('The ring is cold. Now out, the way you came.',4);G.f.extraHatArm=1}});
 item({id:'lock',x:42.9,z:20.95,y:1.05,r:1.8,dim:1,hold:LOCKT,avail:()=>(G.f.lockP||0)<LOCKT,can:()=>!!P.key&&(!G.f.jam||G.ti==7),prog:()=>G.f.lockP||0,setP:v=>{G.f.lockP=v;if(v>=2&&!G.f.jam){G.f.lockP=2;jam()}},
  label:()=>!P.key?'The stairwell lock. The key is in his office':(G.f.lockP||0)<2?'Hold to work the key':G.ti==7?'Hold to finish turning the key':'Jammed halfway. Not while he is on this floor',
  tick:(h,dt)=>{G.lk=(G.lk||0)-dt;if(G.lk<=0){G.lk=.45;X.keys({x:42.8,y:1.1,z:20.9},1.4);noise(42.8,20.9,7,'the key grinding in the stairwell lock',1)}},
  use(){G.f.lockP=LOCKT;const d=doors.find(q=>q.r=='s3');d.locked=false;d.open=1;X.clunk({x:42.5,z:21.4});X.creak({x:42.5,z:21.4},1.5);noise(42.5,21,9,'the stairwell door',1);say('It turns. The door swings open onto the stairs.',3)}});
 const um=new T.Mesh(cyl(.001,.001,.001),M.metal);um.position.set(UX,1.05,UZ);
 item({id:'urn',x:UX,z:UZ,y:1.0,r:2,m:um,gy:.1,can:()=>G.ti>=6&&!G.f.urnOn&&E.st!='lured',label:()=>G.f.urnOn?'The urn is heating':G.ti>=6?'Switch on the urn':'The tea urn',use(){urnOn()}});
 extras(4,'c4',['n1',p.B.id],2)};

/* ---------- head counts ---------- */
function count1(){if(P.hid==G.inbed){G.f.count=1;X.pen({x:E.x,y:1.3,z:E.z},8);say('[pen scratching] He counted you.',3);
  after(9,()=>{if(P.hid==G.inbed&&!G.ev.k4){G.ev.k4=1;hush(5);after(1.2,()=>X.knock({x:1.4,y:.12,z:3.3},1))}});after(16,()=>msg('Shmuli','did he count u',0,8,{quiet:1}))}
 else caught('count','your bed was empty at the 1:10 count')}
function count2(){const stuffed=(G.f.stuff||0)>=2;if(P.hid==G.inbed||stuffed){G.f.count2=stuffed||G.f.count2;X.pen({x:E.x,y:1.3,z:E.z},stuffed?16:8);if(stuffed){E.t-=3;if(P.hid&&roomAt(P.x,P.z)?.id=='n1')say('[pen] He stands over your bed a long time. Then he counts it.',4)}
  else{say('He counted you. Your bed still needs stuffing before the next round.',5);after(40,()=>{if(G.ti==3&&!G.f.count2)roundTwo()})}}
 else caught('count','your bed was empty at the '+clock()+' count')}
function roundTwo(){msg('Avi','hes starting his round. hes at 5 now',0,8);sitF(him,0);E.seated=0;E.pen=null;E.sc=null;startRound(['n5','n4','n3','n2','n1'],{sp:DIF().round,knock:0,target:'n1',count:id=>{if(id=='n1')count2()},after:'write',done:()=>{if(G.f.count2)after(4,()=>msg('Avi','hes going back to his office',0,7))}})}

/* ---------- the lock jams: he comes, and locks the floor behind him ---------- */
function jam(){G.f.jam=1;useH=0;holdT=0;checkpoint(MID1);X.jam({x:42.5,y:1.1,z:21});G.shake=.6;G.ds=.5;hush(3);say('The key jams halfway with a bang that goes through the whole floor.',4);
 after(1,()=>msg('Yanky','WHAT WAS THAT',0,6));after(2.2,()=>msg('Avi','hes up',0,6));after(3.4,()=>msg('Eli','hes running',0,6));
 after(10,()=>{if(!G.ev.unk){G.ev.unk=1;G.cph='C';sysMsg('A number you don\'t have was added to the group.');after(3,()=>msg('Unknown number',P.hid?'good. stay in there':'hide. not near the stairs',0,7))}});
 lockdown(0)}
function lampOff(x,z){for(const l of lamps)if(l.on&&!l.desk&&hyp(l.x-x,l.z-z)<1.5){l.on=0;X.click({x:l.x,y:2.6,z:l.z})}}
function lockdown(mid){sitF(him,0);E.seated=0;E.pen=null;E.home='guard';G.guard={x:42.5,z:19.6,yaw:-PI/2};const sp=1.5;
 const sweep=[{go:[43.5,16.7],sp},{wait:.7,face:PI},{fn:()=>{lockDoor(doorAt(43,15));tell('he locked the fire door by the stairs')}},
  {go:[36.5,19.5],sp,then:()=>lampOff(36.5,19.5)},{go:[28.5,19.5],sp},{go:[24.5,18.5],sp},{wait:.7,face:PI},{fn:()=>{lockDoor(doorAt(24,17));tell('he locked the washroom')}},
  {go:[21.5,19.5],sp,then:()=>lampOff(21.5,19.5)},{go:[12.5,19.5],sp},{go:[6.5,19.5],sp,then:()=>lampOff(6.5,19.5)},{go:[2.5,16.7],sp},{wait:.7,face:PI},{fn:()=>{lockDoor(doorAt(2,15));tell('he locked the other fire door. only way between the halls is the tea room now')}},
  {go:[G.guard.x,G.guard.z],sp:1.6},{fn:()=>{G.f.guard=1;E.st='guard';E.atG=1;E.t=0;E.leg=rr(24,34);E.yaw=-PI/2}}];
 E.sc=mid?sweep:[{go:[42.5,19.4],sp:2.5},{wait:2,face:-PI/2},{fn:()=>beginSearch(42.5,20)},...sweep];E.st='script';E.t=0}
function tell(t){if(G.cph=='C')msg('Unknown number',t,0,8);else msg('Avi',t,0,8)}
function sysMsg(t){if(G.mute)return;const m=document.createElement('div');m.className='m s';m.textContent=t;const q=$('msgs');q.prepend(m);while(q.children.length>3)q.lastChild.remove();after(8,()=>m.remove());G.chat.push({who:'',txt:t,t:clock()});X.buzz()}

/* ---------- the urn ---------- */
function urnOn(){G.f.urnOn=1;G.urnT=DIF().urn;G.urnLed.visible=true;urnSound(1,{x:UX,y:1,z:UZ});X.click({x:UX,y:1,z:UZ});say('It clicks on and starts to tick. About '+G.urnT+' seconds.',4)}
function urnTick(dt){if(G.urnT>0){G.urnT-=dt;if(G.urnT<=0){urnSound(2,{x:UX,y:1,z:UZ});G.urnBoil=1;say('[the urn rattles and whistles]',3);
  if(['guard','script','patrol','search','investigate'].includes(E.st)&&E.st!='chase'){E.st='lured';E.home='guard';E.ls=0;E.lsi=0;E.sc=null;G.f.lured=1;const p0=path(...(near(E.x,E.z)),...(near(G.urnP.x,G.urnP.z)),1),L=p0?p0.length:20;G.cdEnd=G.t+L/1.6+2+DIF().tea*(G.teaK||1)+L/1.4+1.5;G.cdLabel='He is back at the stairs in';
   after(1.5,()=>{if(G.cph=='C')msg('Unknown number','go. now',0,5)})}}}}
function luredTick(dt,ang){const u=G.urnP;
 if(E.ls==0){if(!E.lsi){E.lsi=1;go(u.x,u.z)}if(moveE(dt,1.6*ang)){E.ls=1;E.lsi=0;E.t=0;urnSound(0);G.urnLed.visible=false;G.urnBoil=0;G.f.urnOn=0;X.click({x:UX,y:1,z:UZ});E.tea=0}}
 else if(E.ls==1){E.sp=0;E.yaw+=angd(E.yaw,PI/2)*dt*3;E.tea-=dt;if(E.tea<=0){E.tea=1.7;if(E.t<2.5)X.pour({x:UX,y:1,z:UZ});else X.spoon({x:UX,y:1,z:UZ})}
  if(E.t>DIF().tea*(G.teaK||1)){E.ls=2;E.lsi=0;G.teaK=(G.teaK||1)*.75;const p0=path(...(near(E.x,E.z)),...(near(G.guard.x,G.guard.z)),1);G.cdEnd=G.t+(p0?p0.length:20)/1.4+1}}
 else{if(!E.lsi){E.lsi=1;go(G.guard.x,G.guard.z)}if(moveE(dt,1.4*ang)){E.st='guard';E.atG=1;E.t=0;E.leg=rr(24,34);G.cdEnd=0;if(!G.win&&LV==1){G.f.lured=0;G.ti=6;objK='';G.tb=1;msg('Unknown number','too slow. he is back. do it again',0,8)}}}}

/* ---------- level 1 tasks ---------- */
TASKS[1]=[
 {t:'Be in bed for the head count',s:()=>P.hid==G.inbed?'Stay still. Let him count you.':'Get into your bed (aim at the mattress). Not under it: he counts beds, not floors.',
  w:()=>(E.st=='round'?'He is knocking room by room. He reaches room 1 at about '+clockAt(G.t+roundEta())+'.':'Someone is doing the 1:10 head count.')+' An empty bed gets you written up.',
  at:()=>P.hid?null:{x:1.5,y:.8,z:3},ok:()=>G.f.count&&roomAt(E.x,E.z)?.id!='n1'&&dP()>6,
  enter(r){const st=()=>{E.x=26.5;E.z=10.5;E.yaw=-PI/2;E.path=null;startRound(['n3','n2','n1'],{sp:1.15,knock:1,target:'n1',count:id=>{if(id=='n1')count1()},after:'patrol'})};
   if(r){st();return}E.st='wait';E.x=30.5;E.z=10.5;G.mkT=9;
   after(2,()=>msg('Shmuli','u awake??',0,12,{quiet:1}));after(5,()=>msg('Shmuli','mashgiach went home at 11. i saw him leave',0,10,{quiet:1}));after(8,()=>{msg('Shmuli','so who is knocking on doors',0,9,{quiet:1});st()});
   after(12,()=>say(touch?'Left thumb walks (push to the edge to run). Right thumb looks. Use is the big button.':'WASD to move, mouse to look, E to use, F light, C crouch, M mutes the chat.',7))}},
 {t:'Work out which room Dovi sleeps in now',s:()=>G.f.readList&&G.f.readNote?'You have read the list and the note (pause to read them again). Go to his room.':'Read the room list and the note pinned under it, on the board in the front hall.',
  w:'Dovi hid your shoes under his bed. Reading needs your light, and he can see it from the end of the hall.',
  at:()=>G.f.readList&&G.f.readNote?null:!G.f.readList?{x:15.85,y:1.55,z:9.2}:{x:16.6,y:1.22,z:9.2},ok:()=>roomAt(P.x,P.z)==G.pz.B,
  enter(r){if(r){E.x=34.5;E.z=19.5;patrol();return}patrol();after(3,()=>msg('Yanky','lol dovi hid ur shoes under his bed',0,9));after(7,()=>msg('Shmuli','u cant go out barefoot. its snowing',0,8));after(12,()=>msg('Yanky','he swapped rooms on sunday btw. no idea which',0,9))}},
 {t:'Get shoes: your choice',s:()=>'Yours stick out from under Dovi\'s bed. Crouch so you don\'t wake the room. Or take the big pair on the rack in the front hall: no sleepers, but loud for the rest of the night.',
  w:'Noise builds up. Every boy you wake makes him search more of the floor.',at:()=>G.f.own?null:{x:G.pz.bed.bx+.22,y:.1,z:G.pz.bed.dir>0?G.pz.bed.bz+1.08:G.pz.bed.bz-1.08},ok:()=>P.shoes,
  enter(r){if(r){E.x=34.5;E.z=19.5;patrol();return}say('So this is Dovi\'s room now.',3)}},
 {t:'Stuff your bed before the round reaches room 1',s:()=>!P.pillow&&(G.f.stuff||0)<1?'Get the spare pillow from the linen room, across the front hall from your room.':(G.f.stuff||0)<1?'Shape the pillow under your blanket (hold). You can stop and come back.':(G.f.stuff||0)<2?'Pull the blanket up over it (hold).':'Done. Hide, and let him count it.',
  w:()=>E.home=='round'||E.st=='round'?'His round started at 5 and works toward 1. He reaches your room at about '+clockAt(G.t+roundEta())+'. An empty bed gets you written up.':'His next round starts at room 5 and ends at yours.',
  at:()=>!P.pillow&&(G.f.stuff||0)<1?{x:8.5,y:.15,z:15.3}:(G.f.stuff||0)<2?{x:1.5,y:.75,z:3}:null,ok:()=>G.f.count2,
  enter(r){after(r?3:6,roundTwo)}},
 {t:'Take the stairwell key from behind him',s:()=>E.st=='write'&&E.seated?'He is writing at his desk with his back to the door. Move only while the pen scratches. When it stops, freeze.':'He is on his way back to his office. Wait until he sits down.',
  w:()=>'The key ring hangs on the hooks behind his chair. Keep your light off'+(S.mute?'.':', and turn the chat off first ('+(touch?'Chat on button':'M')+'): this close, he hears a buzz.'),at:()=>({x:37.34,y:1.4,z:16.8}),ok:()=>P.key,
  enter(r){if(r){E.home='write';E.st='write';E.x=G.desk.sx;E.z=G.desk.sz;E.seated=1;E.yaw=G.desk.yaw;sitF(him,1,1);E.pen={s:'scr',t:5,k:0};E.path=null}after(5,()=>msg('Avi','hes in his office writing. door open',0,8))}},
 {t:()=>G.f.jam?'Hide. He heard the lock.':'Unlock the stairwell door',s:()=>G.f.jam?'He is locking the doors between the halls as he goes. Stay out of his sight until he settles at the stairs.':'Back hall, east end. The lock is stiff: aim at it and hold to work the key.',
  w:()=>G.f.jam?'The doors he locks change your way around. Listen for which ones.':'Every turn of the key is loud.',at:()=>G.f.jam?null:{x:42.9,y:1.05,z:20.95},ok:()=>G.f.guard,
  enter(r){if(r&&!G.f.jam){E.home='write';E.st='write';E.x=G.desk.sx;E.z=G.desk.sz;E.seated=1;E.yaw=G.desk.yaw;sitF(him,1,1);E.pen={s:'scr',t:5,k:0};E.path=null}if(!r)after(4,()=>msg('Yanky','u got it?? stairwell is the last door in the back hall',0,9))}},
 {t:'Lure him off the stairs',s:()=>!G.f.urnOn?'Switch on the urn in the tea room. It boils in about '+DIF().urn+' seconds and he will go to it.':G.urnT>0?'It is heating. Get to where you will wait, in the back hall, before it boils.':'It is boiling. Stay hidden until he walks past you.',
  w:'He is guarding the stairwell door. The urn is loud: plan where you will be before it boils.',at:()=>G.f.urnOn?null:{x:UX,y:1.05,z:UZ},ok:()=>G.f.lured,
  enter(r){if(r){Object.assign(E,{x:G.guard.x,z:G.guard.z,yaw:-PI/2,path:null,sc:null});E.home='guard';E.st='guard';E.atG=1;E.t=0;E.leg=rr(24,34)}if(!G.ev.urnTip){G.ev.urnTip=1;after(4,()=>msg('Unknown number','the urn in the tea room. he cant stand it boiling',0,9))}}},
 {t:'Get down the stairs before he is back',s:()=>(G.f.lockP||0)<LOCKT?'Finish turning the key (hold), then go down.':'The door is open. Go down.',w:'When the clock runs out he is back at the stairs.',
  at:()=>(G.f.lockP||0)<LOCKT?{x:42.9,y:1.05,z:20.95}:{x:42.5,y:.5,z:24},ok:()=>G.win,nocp:1,enter(){}}];
/* mid-task checkpoint: after the lock jams, if you are caught he starts his sweep again */
const MID1={spawn:[20.5,24.6,0],hideIn:1,enter(){Object.assign(E,{x:42.5,z:19.4,yaw:-PI/2,path:null});lockdown(1)}};
