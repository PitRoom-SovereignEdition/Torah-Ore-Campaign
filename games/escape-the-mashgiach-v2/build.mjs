// Builds one offline HTML file: three.js and every game part are inlined.
import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs';
const src=new URL('./src/',import.meta.url),out=new URL('./dist/',import.meta.url);
const safe=s=>s.replace(/<\/script/gi,'<\\/script').replace(/<!--/g,'<\\!--');
const parts=readdirSync(src).filter(f=>/^p\d+.*\.js$/.test(f)).sort((a,b)=>parseInt(a.slice(1))-parseInt(b.slice(1)));
const game=parts.map(f=>`/* ==== ${f} ==== */\n`+readFileSync(new URL(f,src),'utf8')).join('\n');
const three=readFileSync(new URL('./node_modules/three/build/three.min.js',import.meta.url),'utf8');
const lv2=parts.some(f=>/level2/.test(f));
let html=readFileSync(new URL('index.html',src),'utf8');
html=html.replace('/*__GO2__*/',lv2?'<button class="main" id="go2">Level 2: the beis medrash</button>':'')
 .replace('/*__THREE__*/',()=>safe(three)).replace('/*__GAME__*/',()=>safe(game));
mkdirSync(out,{recursive:true});writeFileSync(new URL('escape-the-mashgiach.html',out),html);
console.log('built',parts.join(' '),(html.length/1024|0)+' KB');
