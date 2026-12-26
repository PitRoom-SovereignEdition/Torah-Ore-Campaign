// Level 2 smoke test: starts it from the menu button, runs 60 s of game time, checks layout and errors.
const {open}=require('./lib.cjs');
(async()=>{const {b,p,errs,net}=await open();
 await p.click('#go2');await p.waitForFunction(()=>ETM.G.on==1&&ETM.LV==2,null,{timeout:30000});
 const r=await p.evaluate(()=>{const {G,P,E,I,solid,furn}=ETM;G.dev=1;const out=[];
  /* every patrol point and his walk round the bimah must be on free floor */
  const bad=ETM.pts.filter(q=>solid[I(q[0],q[1])]||furn[I(q[0],q[1])]);if(bad.length)out.push('BAD pts '+JSON.stringify(bad));
  for(const c of [[19.5,12.5],[25.5,12.5],[25.5,17.5],[19.5,17.5]])if(solid[I(c[0],c[1])]||furn[I(c[0],c[1])])out.push('BAD corner '+c);
  out.push('items '+ETM.items.map(o=>o.id||'x').join(','));out.push('coats '+ETM.coats.length+' learners? hides '+ETM.hides.length);
  for(let i=0;i<60*60;i++){ETM.step(1/60);if(i%30==0){ETM.lights(1/30);ETM.post(1/30)}if(i%600==0)out.push([G.t.toFixed(1),E.st,E.x.toFixed(1),E.z.toFixed(1),G.ti,ETM.clock()].join(' '))}
  ETM.lights(.016);ETM.post(.016);ETM.draw();return out.concat(['obj: '+document.getElementById('ot').textContent+' | '+document.getElementById('os').textContent+' | '+document.getElementById('ow').textContent,'msgs: '+[...document.querySelectorAll('#msgs .m')].map(m=>m.textContent).join(' / ')])});
 console.log(r.join('\n'));await p.screenshot({path:'/tmp/claude-0/s/295103137687/scratchpad/shots/l2-smoke.png'});
 console.log('errors',errs.slice(0,5));console.log('net',net.length);await b.close()})();
