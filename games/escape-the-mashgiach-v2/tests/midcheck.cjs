// Jam the lock, get caught, come back: you should start hidden, and not be caught while he sweeps.
const {open}=require('./lib.cjs');
(async()=>{const out=[];for(const d of [0,1,2]){const {b,p,errs}=await open();await p.click('#opt');await p.selectOption('#sD',String(d));await p.click('#back');await p.click('#go');await p.waitForFunction(()=>ETM.G.on==1);
 await p.evaluate(()=>{const {G,P,TASKS}=ETM;G.dev=1;G.ti=5;P.key=1;P.shoes=1;G.f.lockP=2.05;ETM.checkpoint();P.x=42.5;P.z=20.3;});
 /* jam via the game's own lock tick: call the hold path once */
 const r=await p.evaluate(()=>{const {G,P,E,items}=ETM;const o=items.find(q=>q.id=='lock');o.setP(2.1);ETM.step(1/30);return{jam:G.f.jam,cp:!!(G.cp&&G.cp.mid)}});
 await p.evaluate(()=>{for(let i=0;i<60;i++)ETM.step(1/30);ETM.caught('hall','test');for(let i=0;i<120;i++)ETM.step(1/30)});
 await p.waitForSelector('#caught:not(.hide) #cont');await p.click('#cont');
 const s=await p.evaluate(()=>{const {G,P,E}=ETM;G.dev=1;const hid=P.hid&&P.hid.type;let caughtAt=null,minD=99;for(let i=0;i<30*60;i++){ETM.step(1/30);minD=Math.min(minD,Math.hypot(E.x-P.x,E.z-P.z));if(!G.on||G.busy){caughtAt=G.t;break}if(G.f.guard)break}return{hid,at:[+P.x.toFixed(1),+P.z.toFixed(1)],caughtAt,guard:G.f.guard,minD:+minD.toFixed(1),E:E.st}});
 out.push({d,...r,...s,errs:errs.length});await b.close()}console.log(out.map(o=>JSON.stringify(o)).join('\n'))})();
