// Plays a level start to finish through the real controls (see bot.js) and saves screenshots.
// node tests/play.cjs <difficulty 0-2> [outdir] [l2] [touch|portrait]   (CHOICE=power|force picks the Level 2 ending)
const {open}=require('./lib.cjs');const fs=require('fs');const path=require('path');
const diff=+(process.argv[2]??1),out=process.argv[3]||'/tmp/claude-0/s/295103137687/scratchpad/shots/run'+diff,touch=process.argv.includes('touch')||process.argv.includes('portrait'),portrait=process.argv.includes('portrait'),lv2=process.argv.includes('l2');
fs.mkdirSync(out,{recursive:true});
(async()=>{const {b,p,errs,net}=await open({touch,w:portrait?412:touch?915:1280,h:portrait?915:touch?412:720});const press=sel=>touch?p.tap(sel):p.click(sel);
 /* difficulty through the real settings screen */
 await press('#opt');await p.selectOption('#sD',String(diff));await press('#back');
 await press(lv2?'#go2':'#go');await p.waitForFunction(()=>ETM.G.on==1,null,{timeout:30000});if(process.env.CHOICE)await p.evaluate(c=>{window.BOTCHOICE=c},process.env.CHOICE);
 await p.evaluate(()=>{ETM.G.dev=1});await p.addScriptTag({path:path.join(__dirname,'bot.js')});if(touch)await p.evaluate(()=>BOT.setTouch(1));if(process.env.DBG)await p.evaluate(()=>{window.DBG=1});
 let n=0,caught=0;const t0=Date.now();
 const snap=async name=>{await p.evaluate(()=>BOT.render());const f=path.join(out,String(++n).padStart(2,'0')+'-'+name+'.png');await p.screenshot({path:f});return f};
 while(true){const r=await p.evaluate(()=>BOT.run(450));for(const l of r.log)console.log(l);if(touch){const tf=await p.evaluate(()=>BOT.tfail);if(tf.length)console.log('TOUCH FAIL',[...new Set(tf)].join('; '))}
  for(const s of r.shots){const v=s.x!=null?await p.evaluate(([x,y,z])=>BOT.vis(x,y,z),[s.x,s.y,s.z]):null;const f=await snap(s.n);console.log('SHOT',s.n,v?JSON.stringify(v):'',path.basename(f))}
  if(r.win){await p.evaluate(()=>{for(let i=0;i<300&&!document.querySelector('#caught:not(.hide)');i++)ETM.step(1/30)});await p.waitForTimeout(300);await p.screenshot({path:path.join(out,'zz-win.png')});console.log('WIN at',r.t.toFixed(0),'s game time');break}
  if(!r.on){await p.waitForSelector('#caught:not(.hide) #cont',{timeout:5000}).catch(()=>{});caught++;const why=await p.evaluate(()=>document.getElementById('sheet').innerText.replace(/\n+/g,' | '));console.log('CAUGHT',caught,why);await p.screenshot({path:path.join(out,'caught-'+caught+'.png')});await press('#cont');await p.evaluate(()=>{ETM.G.dev=1});if(caught>12)break;continue}
  const st=await p.evaluate(()=>window.DBG?{...BOT.state(),...BOT.dbg()}:BOT.state());if(n%1==0)console.log('  state',JSON.stringify(st));
  if(r.t>1500||Date.now()-t0>25*60e3){console.log('TIMEOUT');break}}
 console.log('errors',errs.slice(0,10));console.log('network',net.length);await b.close()})();
