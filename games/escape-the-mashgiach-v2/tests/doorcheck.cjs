// Every task item in a room must be visible from outside each door of that room (door open, standing in the hall).
const {open}=require('./lib.cjs');const fs=require('fs');const path=require('path');
const out='/tmp/claude-0/s/295103137687/scratchpad/shots/doors';fs.mkdirSync(out,{recursive:true});
const L2=process.argv.includes('l2');
(async()=>{let fails=0;for(const seed of (process.argv[2]||'1,2,3,4,5,6').split(',')){process.env.SEED=seed;
 const {b,p}=await open();await p.click(L2?'#go2':'#go');await p.waitForFunction(()=>ETM.G.on==1);await p.addScriptTag({path:path.join(__dirname,'bot.js')});
 const ids=L2?['boxr','fuse2','hooks','hiscoat','wphone','bar']:['dshoes','pillow','stuff','key','urn'],rnd=L2?'hiscoat':'dshoes';
 const jobs=await p.evaluate(ids=>{const {G,items,doors,roomAt}=ETM;G.dev=1;const j=[];const it=id=>id=='hiscoat'?items.find(q=>q.coat&&q.coat.his):items.find(q=>q.id==id);for(const id of ids){const o=it(id);const r=roomAt(o.x,o.z);for(const d of doors.filter(d=>d.r==r.id))j.push({id,room:r.n,door:[d.x,d.z],o:[o.x,o.y,o.z]})}return j},ids);
 for(const jb of jobs){if(seed!='1'&&jb.id!=rnd)continue;
  const r=await p.evaluate(jb=>{const {G,P,doors,items,E}=ETM;G.ti={dshoes:2,pillow:3,stuff:3,key:4,urn:6,boxr:0,fuse2:2,hooks:4,hiscoat:4,wphone:5,bar:6}[jb.id];if(ETM.LV==2){G.f.boxRead=jb.id!='boxr';P.spare=0;P.bar=0}if(jb.id=='stuff'){P.pillow=1;G.f.stuff=0}G.light=1;const d=doors.find(q=>q.x==jb.door[0]&&q.z==jb.door[1]);d.open=1;d.ang=1.52;E.x=2;E.z=27;/* him out of the way */
   const o=jb.id=='hiscoat'?items.find(q=>q.coat&&q.coat.his):items.find(q=>q.id==jb.id);if(o.m)o.m.visible=true;const res=[];
   for(const [crouch,back] of [[0,1.15],[1,1.15],[0,.45],[1,.45],[0,0],[1,0]]){P.crouch=crouch;P.h=crouch?1.0:1.62;P.x=d.cx;P.z=d.cz-d.d*back;P.hid=null;ETM.world(0);const c0=ETM.camera(0);const c=ETM.cam.position,dx=jb.o[0]-c.x,dz=jb.o[2]-c.z;P.yaw=Math.atan2(-dx,-dz);P.pitch=Math.atan2(jb.o[1]-c.y,Math.hypot(dx,dz));ETM.camera(0);const v=BOT.vis(jb.o[0],jb.o[1],jb.o[2]);res.push({at:back==0?'in-door':back==.45?'doorway':'hall',crouch,clear:v.clear,hit:v.firstHit});if(v.clear)break}
   return res},jb);
  const ok=r.some(x=>x.clear);if(!ok)fails++;
  await p.evaluate(()=>{for(let i=0;i<12;i++){ETM.lights(1/30);ETM.hud(1/30)}BOT.render()});const f=path.join(out,`s${seed}-${jb.id}-room${jb.room}-door${jb.door.join('_')}.png`);await p.screenshot({path:f});
  console.log(ok?'OK  ':'FAIL',jb.id,'room',jb.room,'door',jb.door.join(','),JSON.stringify(r),path.basename(f))}
 await b.close()}console.log('failures',fails)})();
