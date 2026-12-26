const {open}=require('./lib.cjs');
(async()=>{const {b,p,errs,net}=await open();
 await p.click('#go');await p.waitForFunction(()=>ETM.G.on==1,null,{timeout:30000});
 const r=await p.evaluate(()=>{const {G,P,E}=ETM;G.dev=1;const out=[];for(let i=0;i<60*40;i++){ETM.step(1/60);if(i%30==0){ETM.lights(1/30);ETM.post(1/30)}if(i%600==0)out.push([G.t.toFixed(1),E.st,E.x.toFixed(1),E.z.toFixed(1),G.ti,ETM.clock()].join(' '))}ETM.lights(.016);ETM.post(.016);ETM.draw();return out.concat(['obj: '+document.getElementById('ot').textContent+' | '+document.getElementById('os').textContent+' | '+document.getElementById('ow').textContent,'msgs: '+[...document.querySelectorAll('#msgs .m')].map(m=>m.textContent).join(' / ')])});
 console.log(r.join('\n'));await p.screenshot({path:'/tmp/claude-0/s/295103137687/scratchpad/shots/v2-smoke.png'});
 console.log('errors',errs.slice(0,8));console.log('blocked network',net);await b.close()})();
