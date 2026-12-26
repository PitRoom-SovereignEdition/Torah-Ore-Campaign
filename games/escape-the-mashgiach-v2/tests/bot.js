// Page-side test bot. It plays only through the game's real input handlers:
// KeyboardEvent on window, MouseEvent mousedown on the canvas then mousemove (movementX/Y) to look.
// It never moves the player or him directly. Before every E press it checks that the game's own aim
// (findCand, which uses the camera and line of sight) has picked the intended thing.
window.BOT=(()=>{const T={...ETM},{G,P,E,S}=ETM,$=i=>document.getElementById(i),hyp=Math.hypot,PI=Math.PI;
 const angd=(a,b)=>{let d=(b-a)%(2*PI);if(d>PI)d-=2*PI;if(d<-PI)d+=2*PI;return d};
 const DT=1/30;let log=[],shots=[],down={},drag=0,frames=0,stuck=0,lastPos=[0,0];
 const L=s=>{log.push(G.t.toFixed(1)+' t'+(G.ti+1)+' '+s)};
 /* touch mode: the same plans, played with fingers. Each touch is a PointerEvent (pointerType touch) sent to
    whatever element is on top at that point, so a covered button or a stick spot under the HUD shows up as a failure. */
 let TT=0,stk=null,lkp=null,pid=10;const tfail=[];
 function pe(type,id,x,y,el){el=el||(type=='pointerdown'?document.elementFromPoint(x,y):window);if(!el)return null;el.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',clientX:x,clientY:y,bubbles:true,cancelable:true}));return el}
 function stickUpdate(){const f=(down.KeyW?1:0)-(down.KeyS?1:0),s=(down.KeyD?1:0)-(down.KeyA?1:0);
  if(!f&&!s){if(stk){pe('pointerup',stk.id,stk.cx,stk.cy);stk=null}return}
  if(!stk){const x=innerWidth*.2,y=innerHeight*.72;stk={id:++pid,x,y,cx:x,cy:y};const el=pe('pointerdown',stk.id,x,y);if(el!==$('c'))tfail.push('stick spot covered by '+(el&&(el.id||el.tagName)))}
  const r=down.ShiftLeft?72:54,l=hyp(f,s);stk.cx=stk.x+s/l*r;stk.cy=stk.y-f/l*r;pe('pointermove',stk.id,stk.cx,stk.cy)}
 const BTN={KeyE:'bE',KeyF:'bF',KeyC:'bC',KeyG:'bG',Space:'bB',KeyQ:'bQ',KeyM:'bM'},bid={};
 function button(code,d){const b=$(BTN[code]);if(!b)return;
  if(code=='KeyE'&&G.note&&d){const n=$('note').getBoundingClientRect();pe('pointerdown',++pid,n.x+n.width/2,n.y+n.height*.8);return}
  if(d){const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;if(!r.width||x<0||y<0||x>innerWidth||y>innerHeight){tfail.push(b.id+' not on screen');return}bid[code]={id:++pid,x,y};const el=pe('pointerdown',bid[code].id,x,y);if(!el||!(el===b||b.contains(el)))tfail.push(b.id+' covered by '+(el&&(el.id||el.tagName)))}
  else if(bid[code]){const q=bid[code];b.dispatchEvent(new PointerEvent('pointerup',{pointerId:q.id,pointerType:'touch',clientX:q.x,clientY:q.y,bubbles:true}));b.dispatchEvent(new MouseEvent('click',{clientX:q.x,clientY:q.y,bubbles:true}));delete bid[code]}}
 function lift(){if(lkp){pe('pointerup',lkp.id,lkp.x,lkp.y);lkp=null}}
 function key(code,d){if(!!down[code]==d)return;down[code]=d;if(!TT)return window.dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code,bubbles:true}));
  if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft'].includes(code))stickUpdate();else if(BTN[code])button(code,d)}
 function tap(code){key(code,1);key(code,0)}
 function releaseAll(){for(const c in down)key(c,0);if(TT)lift()}
 /* drag-look needs the button held; a real click elsewhere (the Wake up button) lets it go, so if a move did nothing, press again */
 let lastLook=null;
 function mouse(dx,dy){if(TT){if(lastLook&&P.yaw==lastLook[0]&&P.pitch==lastLook[1]&&!P.hid)lift();
   if(!lkp){const x=innerWidth*.7,y=innerHeight*.4;lkp={id:++pid,x,y};const el=pe('pointerdown',lkp.id,x,y);if(el!==$('c'))tfail.push('look spot covered by '+(el&&(el.id||el.tagName)))}
   lkp.x+=Math.round(dx);lkp.y+=Math.round(dy);pe('pointermove',lkp.id,lkp.x,lkp.y);lastLook=[P.yaw,P.pitch];
   /* a thumb runs out of glass: lift it and put it down again */
   if(lkp.x<innerWidth*.5||lkp.x>innerWidth*.97||lkp.y<innerHeight*.08||lkp.y>innerHeight*.9)lift();return}
  if(lastLook&&P.yaw==lastLook[0]&&P.pitch==lastLook[1]&&!P.hid)drag=0;if(!drag){$('c').dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:0}));drag=1}window.dispatchEvent(new MouseEvent('mousemove',{movementX:Math.round(dx),movementY:Math.round(dy),bubbles:true}));lastLook=[P.yaw,P.pitch]}
 const kf=()=>(TT?.0062:document.pointerLockElement?.0021:.004)*S.s;
 /* one frame of mouse toward a yaw/pitch, like a hand on a mouse: at most 45 px a frame */
 function turn(yaw,pitch){const k=kf();let mx=-angd(P.yaw,yaw)/k,my=pitch==null?0:-(pitch-P.pitch)/k;mx=Math.max(-45,Math.min(45,mx));my=Math.max(-45,Math.min(45,my));if(Math.abs(mx)>=1||Math.abs(my)>=1)mouse(mx,my);return Math.abs(angd(P.yaw,yaw))+(pitch==null?0:Math.abs(pitch-P.pitch))}
 let aimN=0,lastAim=null;
 function aimAt(x,y,z){aimN++;const c=ETM.cam.position,dx=x-c.x,dz=z-c.z,d=hyp(dx,dz);return lastAim=turn(Math.atan2(-dx,-dz),Math.atan2(y-c.y,d))}
 function setCrouch(v){if(!!P.crouch!=!!v)tap('KeyC')}
 function setLight(v){if(!!G.light!=!!v)tap('KeyF')}
 /* ---------- actions: each tick returns true when finished ---------- */
 let path=null,pi=0,goal=null,doorWait=0;
 function goTo(x,z,o={}){if(P.hid){leaveHide();return false}if(!goal||goal[0]!=x||goal[1]!=z||!path){goal=[x,z];const s=ETM.near(P.x,P.z),g=ETM.near(x,z);path=s&&g&&ETM.path(s[0],s[1],g[0],g[1]);pi=0;if(!path){L('no path to '+x+','+z);key('KeyW',0);return false}}
  setCrouch(o.crouch);if(o.light!=null)setLight(o.light);if(o.run&&!P.crouch)key('ShiftLeft',1);else key('ShiftLeft',0);
  while(pi<path.length&&hyp(path[pi][0]-P.x,path[pi][1]-P.z)<.32)pi++;
  /* the path starts at the nearest cell, which can be behind us: skip a waypoint when the next one is nearer to us than to it */
  while(pi+1<path.length&&hyp(path[pi+1][0]-P.x,path[pi+1][1]-P.z)<=hyp(path[pi+1][0]-path[pi][0],path[pi+1][1]-path[pi][1])+.05&&!ETM.doors.some(q=>q.x==(path[pi][0]|0)&&q.z==(path[pi][1]|0)&&q.ang<.9))pi++;
  if(pi>=path.length){const d=hyp(x-P.x,z-P.z);if(d<.25){key('KeyW',0);key('ShiftLeft',0);path=null;goal=null;return true}const t=turn(Math.atan2(-(x-P.x),-(z-P.z)),0);key('KeyW',t<.4);return false}
  const w=path[pi],D=ETM.doors.find(q=>q.x==(w[0]|0)&&q.z==(w[1]|0));
  if(D&&D.locked){path=null;key('KeyW',0);return false}
  if(D&&D.ang<.9){key('KeyW',0);if(D.open){return false}/* aim at the door and press E */const t=aimAt(D.cx,1.1,D.cz);if(t<.12&&ETM.cand&&ETM.cand.d==D&&++doorWait>2){tap('KeyE');doorWait=0}return false}
  /* look a little ahead so corners are smooth */let tg=w;if(pi+1<path.length&&!ETM.doors.some(q=>q.x==(path[pi+1][0]|0)&&q.z==(path[pi+1][1]|0)&&q.ang<.9))tg=[(w[0]+path[pi+1][0])/2,(w[1]+path[pi+1][1])/2];if(hyp(tg[0]-P.x,tg[1]-P.z)<.3)tg=pi+1<path.length?path[pi+1]:w;
  const t=turn(Math.atan2(-(tg[0]-P.x),-(tg[1]-P.z)),o.pitch??0);key('KeyW',t<.5);
  const mvd=hyp(P.x-lastPos[0],P.z-lastPos[1]);lastPos=[P.x,P.z];if(down.KeyW&&mvd<.002){if(++stuck>45){stuck=0;path=null;L('re-path (stuck)')}}else stuck=0;return false}
 /* aim until the game itself has picked this thing, then press or hold E */
 let aimT=0,lastLb=null,relT=0,wasOff=0;
 function useIt(match,tx,ty,tz,o={}){key('KeyW',0);const t=aimAt(tx,ty,tz);const c=ETM.cand;const ok=c&&match(c);
  if(o.hold){/* a staged job stops and asks you to let go: when its label changes, let go for a moment */const lb=c&&c.label();if(down.KeyE&&lb!=lastLb){key('KeyE',0);relT=8}lastLb=lb;if(relT>0){relT--;return false}
   if(ok&&t<.1&&(!o.while||o.while())){key('KeyE',1)}else key('KeyE',0);if(o.done())return key("KeyE",0),aimT=0,true;if(++aimT>900){L('could not aim/hold '+(o.name||''));aimT=0}return false}
  if(ok&&t<.08){aimT=0;tap('KeyE');return true}if(++aimT>150){L('aim: cand='+(c?(c.id||c.label?.()):'none')+' want '+(o.name||''));aimT=0}return false}
 const hideTarget=h=>({x:h.bx,y:h.type=='bed'?.35:h.type=='inbed'?.78:1.2,z:h.bz});
 function hideIn(h){if(P.hid==h)return true;if(P.hid){leaveHide();return false}if(hyp(h.fx-P.x,h.fz-P.z)>.5){goTo(h.fx,h.fz,{crouch:0});return false}const a=hideTarget(h);return useIt(c=>c.h==h,a.x,a.y,a.z,{name:'hide '+h.type})}
 /* climb out only when he is not close: far away, or out of sight and not hunting */
 function leaveHide(){const d=hyp(E.x-P.x,E.z-P.z),v=ETM.los(E.x,E.z,P.x,P.z),hunt=['chase','search','investigate'].includes(E.st);if(d>8&&!(hunt&&d<11)||!v&&d>5&&!hunt){tap('KeyE');return true}return false}
 /* breath: hold Space while he is right outside */
 function breathe(){if(!P.hid)return key('Space',0);const near=ETM.E.st!='wait'&&hyp(E.x-P.x,E.z-P.z)<3.3,shown=!TT||!$('bB').classList.contains('hide');/* on touch, press the button only once it is on screen */key('Space',shown&&near&&P.air>.08)}
 /* ---------- danger: if he is on to us, get out of sight and hide ---------- */
 let evade=null,evT=0;const bad=new Set();
 function danger(){const d=hyp(E.x-P.x,E.z-P.z),v=ETM.los(E.x,E.z,P.x,P.z);
  if(P.hid)return false;
  if(ETM.LV==2&&E.st=='script'&&d<10&&v)return true;
  if(E.st=='chase'||(d<6.5&&v&&!['round','write','wait'].includes(E.st))||(E.st=='round'&&d<4&&v))return true;return false}
 function pickHide(){let b=null,bs=1e9;for(const h of ETM.hides){if(h.off||h.type=='inbed'||bad.has(h))continue;const p=ETM.near(P.x,P.z),q=ETM.near(h.fx,h.fz);if(!p||!q)continue;const pp=ETM.path(p[0],p[1],q[0],q[1]);if(!pp||pp.length>16)continue;const de=hyp(h.fx-E.x,h.fz-E.z);if(de<4)continue;const s=pp.length-de*.6+(h.n*3);if(s<bs)bs=s,b=h}return b}
 /* ---------- the plan, chosen from the current task every frame (so it survives checkpoints) ---------- */
 let sub={},lastTi=-1,waitT=0,solved=null;const noted=new Set();
 const S1=(k,v)=>{if(sub[k]==null)sub[k]=v;return sub[k]};
 function solve(){/* read the room list and the note from the screen and work out the room */const ps=G.notes;const l=ps['Room list: winter'],n=ps['A note pinned under the list'];if(!l||!n)return null;
  const sw=n.lines.map(x=>x[0]).join(' ').match(/ROSEN and ([A-Z]+) swap/);if(!sw)return null;const name=sw[1][0]+sw[1].slice(1).toLowerCase();
  const row=l.lines.map(x=>x[0]).find(x=>x.includes(name+','));const roomA=l.lines.map(x=>x[0]).find(x=>x.includes('Rosen, Dovid'));if(!row)return null;return{B:row.trim().split(/\s+/)[0],A:roomA&&roomA.trim().split(/\s+/)[0],name}}

 /* ---------- level 2 ---------- */
 const hideAt=(x,z)=>ETM.hides.find(h=>h.bx==x&&h.bz==z);
 function route(pts,o){/* walk a list of waypoints in order; true at the last one */let k=sub.wp||0;while(k<pts.length&&hyp(pts[k][0]-P.x,pts[k][1]-P.z)<.3)k++;if(k>=pts.length){sub.wp=0;return true}if(goTo(pts[k][0],pts[k][1],o)){sub.wp=k+1;if(k+1>=pts.length){sub.wp=0;return true}}else sub.wp=k;return false}
 function shot(n,x,y,z,light){if(G.bh){aimAt(x,y,z);return false}if(light!=null&&!!G.light!=!!light){setLight(light);sub.lt=0}if(aimAt(x,y,z)<.05&&(sub.lt=(sub.lt||0)+1)>12){sub.lt=0;shots.push({n,x,y,z});return true}return false}
 function hooksSolve(){const n=G.notes['Coat hooks, second seder'];if(!n)return null;const have=new Set(n.lines.map(l=>+l[0].match(/hook (\d+)/)[1]));for(let i=1;i<=17;i++)if(!have.has(i))return i;return null}
 const listening=()=>E.st=='bimah'&&E.bs==1;
 /* in the open beis medrash: crouch whenever he is anywhere near */
 const sneak=(o={})=>({light:0,crouch:hyp(E.x-P.x,E.z-P.z)<12&&E.st!='lured'?1:0,...o});
 function plan2(ti){const d=hyp(E.x-P.x,E.z-P.z),door=id=>ETM.doors.find(q=>q.r==id);
  switch(ti){
  case 0:{/* cross to the electric room with the light off, then read the fuse box */if(P.hid){leaveHide();return}
   if(S1('a',-1)==-1){if(goTo(3.4,13.2,sneak()))sub.a=-2;return}
   if(sub.a==-2){if(shot('learner-close',4.4,1.25,11.45,0))sub.a=0;return}
   if(sub.a==0){if(goTo(4.5,21.9,sneak()))sub.a=1;return}
   if(sub.a==1){if(door('b1').ang<1.45)return;if(shot('doorway-fusebox',4.5,1.5,27.6,1))sub.a=2;return}
   if(sub.a==2){if(goTo(4.5,26.3,{light:1}))sub.a=3;return}
   useIt(c=>c.id=='boxr',4.5,1.5,27.6,{hold:1,name:'fuse box',done:()=>G.note||G.f.boxRead});return}
  case 1:{/* the bimah fuse: wait in the dark, go while he walks the far side, freeze while he listens */if(P.hid){leaveHide();return}
   if(S1('a',0)==0){if(goTo(4.5,20.6,{light:0}))sub.a=1;return}
   if(sub.a==1){if(route([[8.5,16.5],[12.5,16.5]],sneak()))sub.a=2;return}
   if(sub.a==2){if(shot('hall-bimah-fuse',20.4,1.16,15,0))sub.a=3;return}
   if(sub.a==3){releaseAll();if(E.st=='bimah'&&E.bs==0&&E.x>24.4&&!G.f.f1)sub.a=4;return}
   sub.noEvade=d>4.5;if(listening()&&d<9){releaseAll();return}
   if(sub.a==4){if(goTo(18.7,15,{light:0,crouch:1}))sub.a=5;return}
   setCrouch(1);useIt(c=>c.id=='fuse1',20.4,1.16,15,{hold:1,name:'bimah fuse',while:()=>!(listening()&&d<9),done:()=>G.f.f1});return}
  case 2:{/* the seforim room: doorway, close the door behind you, light on, take the fuse */if(P.hid){leaveHide();return}
   if(S1('a',0)==0){if(sub.back==null&&hyp(P.x-12.5,P.z-16.5)<6&&!route([[12.5,16.5]],{light:0}))return;sub.back=1;if(route([[9.5,16.5],[9.5,12.5],[13.5,9.6]],sneak()))sub.a=1;return}
   if(sub.a==1){if(goTo(13.5,8.4,{light:0}))sub.a=2;return}
   if(sub.a==2){if(door('a2').ang<1.45)return;if(shot('doorway-seforim-fuse',12.9,.83,2.6,1))sub.a=3;return}
   if(sub.a==3){setLight(0);if(goTo(13.5,7.05))sub.a=4;return}
   if(sub.a==4){const D=door('a2');if(!D.open&&D.ang<.05){sub.a=5;return}if(aimAt(D.cx,1.1,D.cz)<.1&&ETM.cand&&ETM.cand.d==D&&D.open)tap('KeyE');return}
   if(sub.a==5){if(goTo(13.3,3.7,{light:1}))sub.a=6;return}
   useIt(c=>c.id=='fuse2',12.9,.83,2.6,{hold:1,name:'seforim fuse',done:()=>G.f.f2});return}
  case 3:{/* fit both fuses and throw the switch; it bangs; walk out to the entry closet */
   if(!G.f.bang){if(P.hid){leaveHide();return}setLight(0);if(S1('a',0)==0){if(route([[13.5,7.05],[13.5,9.6],[2.5,9.6],[1.5,15.5],[2.5,20.4],[4.5,26.3]],sneak()))sub.a=1;return}
    sub.noEvade=d>5;useIt(c=>c.id=='box',4.5,1.5,27.6,{hold:1,name:'fit fuses',done:()=>G.f.bang});return}
   const h=hideAt(1.5,7.5);if(P.hid){sub.noEvade=true;return}sub.noEvade=E.st!='chase';
   if(hyp(h.fx-P.x,h.fz-P.z)>.5){route([[4.5,22.5],[1.5,20.5],[1.5,10.5],[2.5,9.6],h.fx==2.5?[2.5,7.5]:[h.fx,h.fz]],{light:0})}else hideIn(h);return}
  case 4:{/* his coat: around the far side to the coat room, read the hooks, find the hook nobody signed for */
   if(P.hid){if(E.st=='guard'&&E.atG&&d>8){tap('KeyE');L('out: he is at the electric room door')}return}
   if(!G.f.readHooks||!P.spare){if(S1('a',0)==0){if(ETM.roomAt(P.x,P.z)?.id=='c4'){sub.a=2;return}if(route([[2.5,9.6],[14.5,9.6],[14.5,12.5],[17.5,13.5],[17.5,16.5],[14.5,17.5],[14.5,19.8]],{light:0}))sub.a=1;return}
    if(sub.a==1){if(!(E.st=='guard'&&E.atG)||E.x>6.5){releaseAll();return}if(goTo(13.5,22.0,{light:0}))sub.a=2;return}
    if(sub.a==2){if(door('c4').ang<1.45&&ETM.roomAt(P.x,P.z)?.id!='c4')return;if(shot('doorway-hooks',13.5,2.62,27.95,1))sub.a=3;return}
    if(sub.a==3){if(shot('doorway-his-coat',G.hk.x,1.35,G.hk.z,1))sub.a=4;return}
    if(!G.f.readHooks){if(sub.a==4){if(goTo(13.5,25.9,{light:1}))sub.a=5;return}useIt(c=>c.id=='hooks',13.5,2.62,27.85,{hold:1,name:'hook list',done:()=>G.note||G.f.readHooks});return}
    const n=sub.n??(sub.n=hooksSolve());if(n==null){L('could not solve the hooks');return}if(!sub.said){sub.said=1;L('hooks: nobody signed for hook '+n)}
    const c=ETM.coats.find(q=>q.num==n);if(S1('c',0)==0){if(goTo(c.x,26.6,{light:1}))sub.c=1;return}
    useIt(q=>q.coat&&q.coat.num==n,c.x,1.3,c.z,{hold:1,name:'his coat',done:()=>P.spare});return}
   return}
  case 5:{/* he walks to the basement door: let him pass, then the tea room phone */
   setLight(0);const ch=hideAt(17.5,24.5);
   if(!G.f.dialed){if(!sub.passed){if(E.x>26||E.st=='guard'&&E.atG)sub.passed=1;else{if(P.hid==ch){sub.noEvade=true;return}sub.noEvade=true;if(hyp(ch.fx-P.x,ch.fz-P.z)>.5)goTo(ch.fx,ch.fz,{light:0});else hideIn(ch);return}}
    if(P.hid){if(d>9)tap('KeyE');return}
    if(S1('a',0)==0){if(route([[13.5,20.4],[23.5,20.4],[23.5,21.9]],{light:0}))sub.a=1;return}
    if(sub.a==1){if(door('b3').ang<1.45)return;if(shot('doorway-wallphone',24.5,1.45,27.9,0))sub.a=2;return}
    if(sub.a==2){if(goTo(24.5,26.6,{light:0}))sub.a=3;return}
    useIt(c=>c.id=='wphone',24.5,1.45,27.8,{hold:1,name:'wall phone',done:()=>G.f.dialed});return}
   const th=hideAt(27.5,22.5);sub.noEvade=true;if(P.hid==th)return;if(P.hid){leaveHide();return}if(hyp(th.fx-P.x,th.fz-P.z)>.5)goTo(th.fx,th.fz,{light:0});else hideIn(th);return}
  case 6:{/* the choice */const way=window.BOTCHOICE||'force',sd=door('s3');sub.noEvade=E.st!='chase'&&!(d<6&&ETM.los(E.x,E.z,P.x,P.z));
   if(P.hid){if(E.st=='lured'||d>10&&!['chase','search','investigate'].includes(E.st))tap('KeyE');return}
   if(!sd.locked){if(!sub.down){sub.down=1;L('door open; going down')}goTo(40.5,24.2,{run:1});return}
   if(way=='force'){if(!P.bar){if(S1('a',0)==0){if(route([[23.5,20.4],[26.5,17.5],[26.5,9.6],[32.5,9.6],[32.5,8.4]],{light:0}))sub.a=1;return}
     if(sub.a==1){if(door('n6').ang<1.45)return;if(shot('doorway-iron-bar',32.9,.62,3.2,1))sub.a=2;return}
     if(sub.a==2){if(goTo(32.9,4.5,{light:1}))sub.a=3;return}useIt(c=>c.id=='bar',32.9,.62,3.2,{name:'iron bar'});return}
    setLight(0);if(S1('b',0)==0){if(route([[32.5,9.6],[26.5,9.6],[26.5,17.5],[33.5,20.4],[40.5,20.3]],{light:0}))sub.b=1;return}
    useIt(c=>c.id=='pry',40.5,1.1,21.1,{hold:1,name:'force door',done:()=>G.f.forced});return}
   /* power */
   if(!G.f.power){if(S1('a',0)==0){if(route([[23.5,20.4],[8.5,20.4],[4.5,21.9],[4.5,26.3]],{light:0}))sub.a=1;return}
    useIt(c=>c.id=='box2',4.5,1.5,27.6,{hold:1,name:'spare fuse',done:()=>G.f.power});return}
   if(!sub.pshot){sub.pshot=1;shots.push({n:'power-on'})}
   setLight(0);if(S1('b',0)==0){if(route([[4.5,21.9],[8.5,20.4],[33.5,20.4],[40.5,20.3]],{light:0,run:P.sta>.3}))sub.b=1;return}
   useIt(c=>c.d==sd,40.5,1.1,21.5,{hold:1,name:'unlock basement',done:()=>!sd.locked});return}}}
 function plan(){const ti=G.ti;if(ti!=lastTi){lastTi=ti;sub={};L('task '+(ti+1)+': '+$('ot').textContent);path=null;goal=null}
  breathe();
  /* a note left open (no screenshot pending) is closed with E, as a player would */
  if(G.note){releaseAll();const t=document.querySelector('#notebox h3').textContent;if(!noted.has(t)){noted.add(t);shots.push({n:'note-'+t.replace(/\W+/g,'-')})}else tap('KeyE');return}
  /* evading takes priority over the task, except in the jobs that need standing still near him */
  if(evade){if(evade=='wait'){if(!P.hid){evade=null;return}if(E.st=='chase'&&ETM.E.saw==P.hid){/* he saw us go in: nothing to do but wait */}if((hyp(E.x-P.x,E.z-P.z)>11||ETM.LV==2&&E.st=='bimah'&&E.bs==0&&hyp(E.x-P.x,E.z-P.z)>5.5&&!ETM.los(E.x,E.z,P.x,P.z))&&!['chase','search','investigate'].includes(E.st)){if((waitT+=DT)>3){waitT=0;evade=null;tap('KeyE');L('left hiding place')}}else waitT=0;return}
   if(hideIn(evade)){L('hid in '+evade.type+' at '+evade.bx+','+evade.bz+' (he is '+E.st+')');evade='wait';evT=0}else if(++evT>240){L('could not get into that hiding place; trying another');bad.add(evade);evade=null;evT=0}return}
  if(sub.noEvade!==true&&danger()){const h=pickHide();if(h){releaseAll();evade=h;L('evading: '+E.st+' at '+hyp(E.x-P.x,E.z-P.z).toFixed(1)+' m')}}
  if(ETM.LV==2)return plan2(ti);
  switch(ti){
  case 0:{/* get into bed for the count */if(P.hid==G.inbed)return;sub.noEvade=true;if(S1('at',0)==0){if(goTo(2.5,3.4,{light:0}))sub.at=1;return}if(useIt(c=>c.h==G.inbed,1.5,.78,2.6,{name:'get into bed'}))L('in bed');return}
  case 1:{/* the noticeboard: light on to read, then off */if(P.hid){leaveHide();return}
   if(!G.f.readList||!G.f.readNote){if(S1('st',0)==0){if(goTo(16.1,10.4,{light:0}))sub.st=1;return}
    setLight(1);if(!G.f.readList){if(useIt(c=>c.id=='list',15.85,1.55,9.25,{hold:1,name:'room list',done:()=>G.note||G.f.readList}))return}
    else if(useIt(c=>c.id=='note',16.6,1.22,9.25,{hold:1,name:'note',done:()=>G.note||G.f.readNote}))return;return}
   setLight(0);if(!solved){solved=solve();L('puzzle: '+JSON.stringify(solved))}const r=ETM.rooms.find(q=>q.n==solved.B),d=ETM.doors.find(q=>q.r==r.id);
   if(S1('door',0)==0){if(goTo(d.cx,d.cz-d.d*1.1,{light:0}))sub.door=1;return}goTo(d.cx,d.cz+d.d*1.6,{crouch:1});return}
  case 2:{/* shoes from under Dovi's bed, crouched */const b=G.pz.bed,fz=b.dir>0?b.bz+1.08:b.bz-1.08,o=ETM.items.find(q=>q.id=='dshoes');sub.noEvade=hyp(E.x-P.x,E.z-P.z)>5;
   if(S1('doorShot',0)==0){const d=ETM.doors.find(q=>q.r==G.pz.B.id);if(goTo(d.cx,d.cz+d.d*.6,{crouch:1})){sub.doorShot=1}return}
   if(sub.doorShot==1){if(aimAt(o.x,.12,o.z)<.05){shots.push({n:'doorway-shoes',x:o.x,y:.12,z:o.z,m:o.m});sub.doorShot=2}return}
   if(S1('near',0)==0){if(goTo(b.bx+.22,fz+(b.dir>0?.75:-.75),{crouch:1}))sub.near=1;return}
   useIt(c=>c.id=='dshoes',o.x,.12,o.z,{hold:1,name:'shoes',done:()=>P.shoes});return}
  case 3:{/* pillow, then stuff the bed in two holds, then hide in the closet in room 1 */
   if(!P.pillow&&!(G.f.stuff>=1)){if(S1('ld',0)==0){if(goTo(8.5,12.6,{light:0}))sub.ld=1;return}if(sub.ld==1){if(aimAt(8.5,.15,15.3)<.05){shots.push({n:'doorway-pillow',x:8.5,y:.15,z:15.3});sub.ld=2}return}
    if(S1('lin',0)==0){if(goTo(8.5,14.4))sub.lin=1;return}useIt(c=>c.id=='pillow',8.5,.15,15.3,{name:'pillow'});return}
   if((G.f.stuff||0)<2){if(S1('bd',0)==0){if(goTo(2.5,3.9,{light:0}))sub.bd=1;return}const o=ETM.items.find(q=>q.id=='stuff');useIt(c=>c.id=='stuff',o.x,o.y,o.z,{hold:1,name:'stuff bed',done:()=>(G.f.stuff||0)>=2});return}
   if(!sub.shotBed){sub.shotBed=1;shots.push({n:'stuffed-bed'})}const h=ETM.rooms.find(q=>q.id=='n1').cl[1];if(P.hid!=h)hideIn(h);sub.noEvade=true;return}
  case 4:{/* the key, behind him while he writes: move only while the pen scratches */
   const pen=E.pen,scr=E.st=='write'&&E.seated&&pen&&pen.s=='scr';setLight(0);if(!S.mute&&!P.hid){tap('KeyM');L('chat off (M) before going in')}
   if(!(E.st=='write'&&E.seated)){/* wait, hidden or still, until he sits down */if(P.hid||hyp(E.x-P.x,E.z-P.z)<14){releaseAll();return}if(S1('w',0)==0){if(goTo(33.5,10.5))sub.w=1}else key('KeyW',0);return}
   if(S1('od',0)==0){if(goTo(37.5,11.6,{crouch:1}))sub.od=1;return}
   if(sub.od==1){/* the office door is shut while he writes: open it while the pen scratches, then look in */const D=ETM.doors.find(q=>q.r=='c5');if(D.ang<1.45){if(!D.open&&scr&&aimAt(D.cx,1.1,D.cz)<.12&&ETM.cand&&ETM.cand.d==D)tap('KeyE');return}if(aimAt(37.34,1.4,16.7)<.05){shots.push({n:'doorway-key',x:37.34,y:1.4,z:16.75});sub.od=2}return}
   sub.noEvade=true;if(!scr){releaseAll();return}
   if(!P.key){if(S1('kn',0)==0){if(goTo(37.4,15.9,{crouch:1}))sub.kn=1;return}useIt(c=>c.id=='key',37.34,1.4,16.7,{hold:1,name:'key',while:()=>E.pen&&E.pen.s=='scr'&&E.pen.t>1.7,done:()=>P.key});return}
   return}
  case 5:{/* out of the office the same way, then the stairwell lock; it jams; hide in the store-room closet */
   if(S.mute&&ETM.roomAt(P.x,P.z)?.id!='c5'){tap('KeyM');L('chat on again (M)')}
   if(!G.f.jam){if(P.key&&ETM.roomAt(P.x,P.z)?.id=='c5'){sub.noEvade=true;const pen=E.pen;if(E.st=='write'&&!(pen&&pen.s=='scr')){releaseAll();return}goTo(37.5,11.3,{crouch:1});return}
    if(S1('ld',0)==0){if(goTo(42.5,19.9,{light:0}))sub.ld=1;return}if(sub.ld==1){if(aimAt(42.9,1.05,20.95)<.05){shots.push({n:'lock',x:42.9,y:1.05,z:20.98});sub.ld=2}return}
    sub.noEvade=true;useIt(c=>c.id=='lock',42.9,1.05,20.95,{hold:1,name:'lock',done:()=>G.f.jam});return}
   /* already hidden (the checkpoint starts you in a closet): stay and listen. Otherwise the store-room closet, or the nearest free one if he locked the store */
   if(P.hid){sub.noEvade=true;return}let h=ETM.rooms.find(q=>q.id=='s6').cl[0];if(h.off||ETM.doors.find(q=>q.r=='s6').locked)h=pickHide()||h;sub.noEvade=false;if(hyp(h.fx-P.x,h.fz-P.z)>.5)goTo(h.fx,h.fz,{run:hyp(E.x-P.x,E.z-P.z)>7});else hideIn(h);return}
  case 6:{/* the urn: switch it on, then wait in room 9 */
   if(!G.f.urnOn&&E.st!='lured'){if(P.hid){if(hyp(E.x-P.x,E.z-P.z)>9||E.st=='guard'&&E.atG){tap('KeyE')}return}
    if(S1('td',0)==0){if(goTo(16.5,18.4,{light:0}))sub.td=1;return}if(sub.td==1){if(goTo(16.5,17.8))sub.td=2;return}
    if(sub.td==2){if(ETM.doors.find(q=>q.x==16&&q.z==17).ang<1.45)return;if(aimAt(15.45,1.05,14.5)<.05){shots.push({n:'doorway-urn',x:15.45,y:1.1,z:14.5});sub.td=3}return}
    if(S1('un',0)==0){if(goTo(15.5,15.6))sub.un=1;return}useIt(c=>c.id=='urn',15.45,1.05,14.5,{name:'urn'});return}
   const h=ETM.rooms.find(q=>q.id=='s4').cl[0];sub.noEvade=!!P.hid;if(P.hid!=h){if(hyp(h.fx-P.x,h.fz-P.z)>.5)goTo(h.fx,h.fz,{light:0});else hideIn(h)}return}
  case 7:{/* he is at the urn: get out, run to the stairs, finish the key, go down */
   sub.noEvade=true;if(P.hid){if(E.st=='lured'&&E.ls>=1){tap('KeyE');L('he is at the urn; going')}return}
   if((G.f.lockP||0)<4){if(S1('lk',0)==0){if(goTo(42.5,19.9,{run:hyp(E.x-P.x,E.z-P.z)>8,light:0}))sub.lk=1;return}useIt(c=>c.id=='lock',42.9,1.05,20.95,{hold:1,name:'finish lock',done:()=>(G.f.lockP||0)>=4});return}
   goTo(42.5,24.2,{});return}}}
 function frame(){ETM.step(DT);frames++;if(!G.on||G.busy)wasOff=1;else if(wasOff){wasOff=0;drag=0;if(TT)lift();lastLook=null;sub={};path=null;goal=null;evade=null;evT=0;L('back at checkpoint: task '+(G.ti+1))}if(G.on&&!G.busy&&!G.paused)plan();else releaseAll()}
 return{setTouch(v){TT=v?1:0},get tfail(){return tfail.splice(0)},run(n,stopOn){for(let i=0;i<n;i++){frame();if(shots.length||(!G.on&&!G.win)||(stopOn&&stopOn()))break}const o={log:log.splice(0),shots:shots.splice(0),t:G.t,ti:G.ti,on:G.on,win:G.win};return o},
  render(){/* the real game updates the lights every frame: settle them before a screenshot */for(let i=0;i<10;i++)ETM.lights(1/30);ETM.post(1/30);ETM.camera(0);ETM.draw()},
  vis(x,y,z){ETM.camera(0);ETM.scene.updateMatrixWorld(true);ETM.cam.updateMatrixWorld(true);const c=ETM.cam.position,ray=new THREE.Raycaster(),to=new THREE.Vector3(x,y,z),dir=to.clone().sub(c),d=dir.length();ray.set(c.clone(),dir.normalize());ray.camera=ETM.cam;ray.far=d+1;const skip=new Set();for(const o of[ETM.him,ETM.ghost])o.traverse(q=>skip.add(q));const hits=ray.intersectObjects(ETM.scene.children,true).filter(h=>!skip.has(h.object)&&!h.object.isSprite&&!h.object.isPoints&&h.object.visible!==false&&!(h.object.material&&h.object.material.transparent));const f=hits[0];return{dist:+d.toFixed(2),firstHit:f?+f.distance.toFixed(2):null,clear:!f||f.distance>d-.25||f.point.distanceTo(to)<.6,cand:ETM.cand?(ETM.cand.id||ETM.cand.label()):null}},
  state(){return{t:+G.t.toFixed(1),ti:G.ti,fl:[G.on,G.busy,G.paused,G.note?1:0,G.dead].join(""),P:[+P.x.toFixed(2),+P.z.toFixed(2)],hid:P.hid?P.hid.type:null,E:[E.st,+E.x.toFixed(1),+E.z.toFixed(1)],strikes:G.strikes,nz:Math.round(G.nz),calm:+G.calm.toFixed(1),cd:G.cdEnd?+(G.cdEnd-G.t).toFixed(1):0}},releaseAll,probe2(){const n0=aimN;frame();return{n:aimN-n0,lastAim,yaw:P.yaw,pitch:P.pitch,sub:JSON.stringify(sub)}},probe(){const y0=P.yaw;window.dispatchEvent(new MouseEvent('mousemove',{movementX:10,movementY:0,bubbles:true}));const y1=P.yaw;return{y0,y1,lock:!!document.pointerLockElement,drag,lastLook,kf:kf(),busy:G.busy,on:G.on,paused:G.paused,ti:G.ti,sub,urnOn:G.f.urnOn,Est:E.st,aim:(()=>{const c=ETM.cam.position,dx=19.5-c.x,dz=16.5-c.z;return[Math.atan2(-dx,-dz),Math.atan2(1.05-c.y,hyp(dx,dz)),c.x,c.y,c.z]})()}},dbg(){const c=ETM.cand;return{path:path&&path.slice(pi,pi+4),pi,goal,evade:evade&&(evade=='wait'?'wait':[evade.type,evade.bx,evade.bz]),sub,cand:c&&(c.id||c.label()),yaw:+P.yaw.toFixed(2),pitch:+P.pitch.toFixed(2),down:Object.keys(down).filter(k=>down[k]),doors:ETM.doors.filter(d=>hyp(d.cx-P.x,d.cz-P.z)<3).map(d=>({x:d.x,z:d.z,open:d.open,ang:+d.ang.toFixed(2),locked:d.locked}))}}}})();
