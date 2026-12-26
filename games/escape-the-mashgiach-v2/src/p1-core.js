/* ---------- core: helpers, settings, renderer, post, textures, materials ---------- */
const $=i=>document.getElementById(i),T=THREE,PI=Math.PI,R=Math.random;
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,rr=(a,b)=>a+R()*(b-a),pick=a=>a[R()*a.length|0],hyp=Math.hypot;
const angd=(a,b)=>{let d=(b-a)%(2*PI);if(d>PI)d-=2*PI;if(d<-PI)d+=2*PI;return d};
const shuffle=a=>{for(let i=a.length;i>1;){const j=R()*i--|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const touch=matchMedia('(pointer:coarse)').matches||/[?&]touch=1/.test(location.search);
const SERIF='"Frank Ruhl Libre",Georgia,"Times New Roman",serif',SANS='Heebo,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
const S={v:.9,s:1,b:1.2,d:1,m:true,r:matchMedia('(prefers-reduced-motion:reduce)').matches};
try{Object.assign(S,JSON.parse(localStorage.getItem('etm-set')||'{}'))}catch(e){}
const saveS=()=>{try{localStorage.setItem('etm-set',JSON.stringify(S))}catch(e){}};

/* ---------- renderer ---------- */
const ren=new T.WebGLRenderer({canvas:$('c'),antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:/[?&]test=1/.test(location.search)});
ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene();scene.background=new T.Color(0x010202);scene.fog=new T.FogExp2(0x010202,.075);
const cam=new T.PerspectiveCamera(72,1,.04,60);cam.rotation.order='YXZ';scene.add(cam);
const rt=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:touch?2:4});
const PU={tx:{value:rt.texture},t:{value:0},ca:{value:0},ds:{value:0},br:{value:1},vg:{value:1},fl:{value:0}};
const pScene=new T.Scene(),pCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
pScene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:PU,depthTest:false,toneMapped:false,
vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
fragmentShader:`varying vec2 u;uniform sampler2D tx;uniform float t,ca,ds,br,vg,fl;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 p=u,c=u-.5;float r=dot(c,c);
p.x+=ds*.03*(h(vec2(floor(u.y*90.),floor(t*24.)))-.5)+ds*.012*sin(u.y*30.+t*40.);p-=c*r*ds*.35;
vec2 o=c*(.002+ca*.02);vec3 k=vec3(texture2D(tx,p+o).r,texture2D(tx,p).g,texture2D(tx,p-o).b);
k=aces(k*br*1.35);k=pow(k,vec3(1./2.2));float g=h(u*vec2(913.,717.)+fract(t)*7.);
k+=(g-.5)*(.05+.05*ds);k*=1.-r*1.5*vg;k+=fl;gl_FragColor=vec4(k,1.);}`})));
let pr=Math.min(devicePixelRatio||1,touch?1.15:1.5);
function size(){const w=innerWidth,h=innerHeight;ren.setPixelRatio(pr);ren.setSize(w,h,false);rt.setSize(w*pr|0,h*pr|0);cam.aspect=w/h;cam.fov=w<h?84:70;cam.updateProjectionMatrix()}
addEventListener('resize',size);
function draw(){ren.setRenderTarget(rt);ren.render(scene,cam);ren.setRenderTarget(null);ren.render(pScene,pCam)}

/* ---------- textures ---------- */
const cv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c};
const tex=(c,s=1)=>{const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;if(s)t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t};
function grime(g,w,h,n,col,a,mx){for(let i=0;i<n;i++){const x=R()*w,y=R()*h,r=rr(4,mx);for(const ox of[-w,0,w]){const q=g.createRadialGradient(x+ox,y,0,x+ox,y,r);q.addColorStop(0,`rgba(${col},${a*R()})`);q.addColorStop(1,`rgba(${col},0)`);g.fillStyle=q;g.fillRect(x+ox-r,y-r,2*r,2*r)}}}
function speck(g,w,h,n,a){for(let i=0;i<n;i++){g.fillStyle=`rgba(${R()<.5?'0,0,0':'255,255,240'},${R()*a})`;g.fillRect(R()*w,R()*h,rr(1,3),rr(1,3))}}
function blob(g,x,y,r){g.beginPath();const n=16;for(let i=0;i<n;i++){const a=i/n*2*PI,q=r*rr(.55,1.1);g.lineTo(x+Math.cos(a)*q*1.3,y+Math.sin(a)*q)}g.closePath()}
const peels=[];for(let i=0;i<17;i++)peels.push([rr(60,960),R()<.6?rr(430,740):rr(20,420),rr(14,70),R()]);
const wallC=cv(1024,742,(g,w,h)=>{g.fillStyle='#a9a38c';g.fillRect(0,0,w,h);g.fillStyle='#4e6259';g.fillRect(0,422,w,h);g.fillStyle='#2c3a34';g.fillRect(0,416,w,8);
 grime(g,w,h,130,'40,34,20',.28,150);speck(g,w,h,9000,.1);
 for(let i=0;i<34;i++){const x=R()*w,y=R()*300,l=rr(80,430);const q=g.createLinearGradient(0,y,0,y+l);q.addColorStop(0,'rgba(35,28,14,.3)');q.addColorStop(1,'rgba(35,28,14,0)');g.fillStyle=q;g.fillRect(x,y,rr(2,12),l)}
 for(const[x,y,r]of peels){blob(g,x,y,r);g.fillStyle='#8d7f66';g.fill();g.lineWidth=3;g.strokeStyle='rgba(225,218,195,.55)';g.stroke();g.save();g.clip();grime(g,w,h,60,'50,40,25',.5,50);g.restore()}
 g.strokeStyle='rgba(20,16,10,.6)';for(let i=0;i<8;i++){let x=R()*w,y=R()*h;g.lineWidth=rr(.6,2);g.beginPath();g.moveTo(x,y);for(let k=0;k<14;k++)g.lineTo(x+=rr(-16,16),y+=rr(2,22));g.stroke()}
 const q=g.createLinearGradient(0,h-90,0,h);q.addColorStop(0,'rgba(10,9,6,0)');q.addColorStop(1,'rgba(10,9,6,.75)');g.fillStyle=q;g.fillRect(0,h-90,w,90)});
const wallB=cv(512,371,(g,w,h)=>{g.fillStyle='#999';g.fillRect(0,0,w,h);speck(g,w,h,9000,.16);for(const[x,y,r]of peels){blob(g,x/2,y/2,r/2);g.fillStyle='#444';g.fill()}});
const floorC=cv(1024,1024,(g,w)=>{const n=8,s=w/n;for(let i=0;i<n;i++)for(let j=0;j<n;j++){const x=i*s,y=j*s;g.save();g.beginPath();g.rect(x,y,s,s);g.clip();
 g.fillStyle='#8a816c';g.fillRect(x,y,s,s);const cx=x+(i%2?0:s),cy=y+(j%2?0:s);
 for(const[r,c]of[[1,'#6d7067'],[.93,'#8a816c'],[.5,'#5f4a40'],[.43,'#8a816c'],[.2,'#55605b']]){g.fillStyle=c;g.beginPath();g.arc(cx,cy,s*r,0,7);g.fill()}
 g.fillStyle=`rgba(0,0,0,${R()*.3})`;g.fillRect(x,y,s,s);g.restore();g.strokeStyle='#1d1a14';g.lineWidth=3;g.strokeRect(x,y,s,s)}
 grime(g,w,w,120,'20,16,8',.45,130);speck(g,w,w,9000,.14)});
const floorR=cv(256,256,(g,w)=>{g.fillStyle='#8a8a8a';g.fillRect(0,0,w,w);grime(g,w,w,40,'30,30,30',.8,50);grime(g,w,w,20,'255,255,255',.5,30)});
const ceilC=cv(512,512,(g,w)=>{g.fillStyle='#7c7767';g.fillRect(0,0,w,w);grime(g,w,w,60,'45,34,14',.5,110);speck(g,w,w,4000,.12)});
const woodC=cv(512,1024,(g,w,h)=>{g.fillStyle='#4a3524';g.fillRect(0,0,w,h);for(let i=0;i<520;i++){g.fillStyle=`rgba(${R()<.5?'20,12,6':'120,86,54'},${R()*.22})`;g.fillRect(R()*w,0,rr(1,5),h)}
 for(const[y,l]of[[70,370],[520,430]])for(const x of[60,290]){g.strokeStyle='#1c120a';g.lineWidth=12;g.strokeRect(x,y,165,l);g.strokeStyle='rgba(150,112,74,.5)';g.lineWidth=3;g.strokeRect(x+8,y+8,149,l-16)}grime(g,w,h,50,'8,5,2',.5,120)});
const plankC=cv(256,256,(g,w)=>{g.fillStyle='#5a4430';g.fillRect(0,0,w,w);for(let i=0;i<300;i++){g.fillStyle=`rgba(${R()<.5?'20,12,6':'130,96,62'},${R()*.2})`;g.fillRect(0,R()*w,w,rr(1,4))}grime(g,w,w,20,'8,5,2',.4,70)});
const blankC=c=>cv(256,256,(g,w)=>{g.fillStyle=c;g.fillRect(0,0,w,w);g.fillStyle='rgba(225,220,200,.5)';for(const y of[30,42,200,212])g.fillRect(0,y,w,6);for(let i=0;i<5000;i++){g.fillStyle=`rgba(0,0,0,${R()*.2})`;g.fillRect(R()*w,R()*w,2,1)}grime(g,w,w,20,'0,0,0',.4,60)});
const clothC=cv(256,256,(g,w)=>{g.fillStyle='#0d0d0f';g.fillRect(0,0,w,w);for(let i=0;i<9000;i++){g.fillStyle=`rgba(${R()<.5?'0,0,0':'70,70,74'},${R()*.16})`;g.fillRect(R()*w,R()*w,1,3)}});
const skinC=cv(256,256,(g,w)=>{g.fillStyle='#ad9078';g.fillRect(0,0,w,w);grime(g,w,w,50,'120,70,55',.3,40);grime(g,w,w,30,'70,60,62',.25,30);speck(g,w,w,4000,.14)});
const winC=cv(256,320,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#2b3944');q.addColorStop(1,'#111a20');g.fillStyle=q;g.fillRect(0,0,w,h);for(let i=0;i<240;i++){g.fillStyle=`rgba(170,195,210,${R()*.3})`;g.fillRect(R()*w,R()*h,1.3,rr(5,36))}g.fillStyle='#0c0f0e';for(const x of[0,80,166,246])g.fillRect(x,0,9,h);for(const y of[0,152,311])g.fillRect(0,y,w,9)});
const bookC=cv(512,1024,(g,w,h)=>{g.fillStyle='#0c0805';g.fillRect(0,0,w,h);const n=6,sh=h/n;for(let j=0;j<n;j++){let x=6;while(x<w-12){const bw=rr(16,38),bh=sh*rr(.62,.84),y=(j+1)*sh-14-bh;g.fillStyle=pick(['#3a1714','#142036','#1b2a1e','#2e2014','#101012','#45301c','#2b1226']);g.fillRect(x,y,bw-2,bh);g.fillStyle='rgba(255,240,200,.08)';g.fillRect(x+2,y,3,bh);g.fillStyle='rgba(190,150,70,.55)';for(const q of[.12,.18,.7,.84])g.fillRect(x+3,y+bh*q,bw-8,2);x+=bw}g.fillStyle='#3c2a1b';g.fillRect(0,(j+1)*sh-14,w,14)}grime(g,w,h,40,'0,0,0',.5,120)});
const corkC=cv(256,160,(g,w,h)=>{g.fillStyle='#7b5a3a';g.fillRect(0,0,w,h);speck(g,w,h,5000,.25);g.strokeStyle='#3b2a18';g.lineWidth=8;g.strokeRect(0,0,w,h)});
const listC=cv(256,330,(g,w,h)=>{g.fillStyle='#d9d2b8';g.fillRect(0,0,w,h);g.fillStyle='#22231f';g.font=`900 24px ${SERIF}`;g.textAlign='center';g.fillText('ROOM LIST',w/2,34);g.font=`13px ${SANS}`;g.textAlign='left';for(let i=0;i<9;i++){g.fillText((i+1)+'',16,70+i*28);g.fillStyle='rgba(30,30,28,.55)';g.fillRect(40,62+i*28,rr(120,190),5);g.fillStyle='#22231f'}grime(g,w,h,20,'60,45,20',.25,60)});
const noteC=cv(160,120,(g,w,h)=>{g.fillStyle='#e6dfa9';g.fillRect(0,0,w,h);g.strokeStyle='rgba(40,40,90,.75)';g.lineWidth=2;for(let i=0;i<4;i++){g.beginPath();let x=12;g.moveTo(x,30+i*22);while(x<w-20){g.lineTo(x+=rr(6,14),30+i*22+rr(-3,3))}g.stroke()}grime(g,w,h,8,'60,45,20',.3,40)});
const std=(o)=>new T.MeshStandardMaterial(Object.assign({roughness:.9},o));
const M={wall:std({map:tex(wallC),bumpMap:tex(wallB,0),bumpScale:2.5,roughness:.85}),floor:std({map:tex(floorC),roughnessMap:tex(floorR,0),roughness:.75}),ceil:std({map:tex(ceilC)}),
 door:std({map:tex(woodC),roughness:.6}),plank:std({map:tex(plankC),roughness:.7}),metal:std({color:0x5c635f,roughness:.45,metalness:.6}),white:std({color:0x9a9684}),matt:std({color:0x8f897a}),
 b0:std({map:tex(blankC('#2f3f58'))}),b1:std({map:tex(blankC('#5a2d2a'))}),b2:std({map:tex(blankC('#4b4b3a'))}),cloth:std({map:tex(clothC),roughness:1,side:T.DoubleSide}),hat:std({color:0x08080a,roughness:.75}),
 skin:std({map:tex(skinC),roughness:.62,vertexColors:true}),plain:std({color:0x83705e}),hair:std({color:0x0d0a08}),shirt:std({color:0xb9b7ac}),black:new T.MeshBasicMaterial({color:0}),
 win:new T.MeshBasicMaterial({map:tex(winC),color:0x555555}),lamp:new T.MeshBasicMaterial({color:0xb8d6b0}),lampOff:std({color:0x1a1f1a}),books:std({map:tex(bookC),roughness:.8}),tile:std({color:0x8d968f,roughness:.35}),shoe:std({color:0x0b0a0a,roughness:.3}),brass:std({color:0xb08d3c,roughness:.3,metalness:.8}),paper:std({color:0xc9c2a6}),cupm:std({color:0x9aa3a5,roughness:.25,metalness:.8}),
 eye:std({color:0x22211f,roughness:.12}),cork:std({map:tex(corkC)}),list:std({map:tex(listC),roughness:.9}),note:std({map:tex(noteC),roughness:.9}),
 eyeG:new T.MeshBasicMaterial({color:0xaab8b0,transparent:true,opacity:.5,depthWrite:false}),warm:new T.MeshBasicMaterial({color:0xffd79a})};
