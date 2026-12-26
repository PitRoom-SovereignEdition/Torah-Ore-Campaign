// Test helpers: the page is driven only through its real input handlers (keyboard and mouse events).
const {chromium}=require('playwright');const path=require('path');
const FILE='file://'+path.resolve(__dirname,'../dist/escape-the-mashgiach.html');
async function open({touch=false,w=1280,h=720,query=''}={}){
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
 const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:touch});
 const net=[];await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith('file:')||u.startsWith('data:')||u.startsWith('blob:'))return r.continue();net.push(u);return r.abort()});
 if(process.env.SEED)await ctx.addInitScript(s=>{let a=s>>>0;Math.random=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}},+process.env.SEED);
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e.stack||e)));p.on('console',m=>{if(m.type()=='error')errs.push('console: '+m.text())});
 await p.goto(FILE+'?test=1'+(touch?'&touch=1':'')+query);await p.waitForFunction(()=>window.ETM&&!document.getElementById('menu').classList.contains('hide'),null,{timeout:60000});
 return {b,p,errs,net}}
module.exports={open,FILE};
