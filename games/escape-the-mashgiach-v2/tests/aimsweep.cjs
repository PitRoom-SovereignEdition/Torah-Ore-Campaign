// For every usable thing: stand around it, aim exactly at it, and check the game's own aim picks it.
const {open}=require('./lib.cjs');
(async()=>{const {b,p}=await open();await p.click('#go');await p.waitForFunction(()=>ETM.G.on==1);
 const r=await p.evaluate(()=>{const {G,P,inter,cam,solid,furn,I,los}=ETM;G.dev=1;const bad=[];let n=0;
  const av=o=>!o.avail||o.avail();const seen=new Set();for(const ti of [0,1,2,3,4,5,6,7]){G.ti=ti;P.pillow=ti==3?1:0;P.key=ti>=5?1:0;for(const o of inter){const nm=o.id||o.label();if(o.d||!av(o))continue;const key=nm+'@'+o.x+','+o.z;if(seen.has(key))continue;seen.add(key);
   for(let k=0;k<8;k++){const a=k*Math.PI/4;for(const R of [.9,1.25]){const x=o.x+Math.sin(a)*R,z=o.z+Math.cos(a)*R;if(x<0||z<0)continue;if(solid[I(x,z)]||furn[I(x,z)]||!los(x,z,o.x,o.z))continue;
     P.x=x;P.z=z;P.h=1.62;P.crouch=0;ETM.camera(0);const c=cam.position,dx=o.x-c.x,dz=o.z-c.z;P.yaw=Math.atan2(-dx,-dz);P.pitch=Math.atan2(o.y-c.y,Math.hypot(dx,dz));ETM.camera(0);ETM.findCand();n++;
     if(ETM.cand!==o)bad.push({want:nm,at:[+x.toFixed(2),+z.toFixed(2)],got:ETM.cand?(ETM.cand.id||ETM.cand.label()):null,ti})}}}}
  return{n,bad}});
 console.log('checks',r.n,'failures',r.bad.length);const g={};for(const f of r.bad){const k=f.want+' <- '+f.got;(g[k]=g[k]||[]).push(f.at)}for(const k in g)console.log(k,JSON.stringify(g[k]));await b.close()})();
