/* ---------- map ---------- */
let WH=2.9,LV=1,pts=[];const WR=new T.Group();scene.add(WR);const W=46,H=29,solid=new Uint8Array(W*H).fill(1),furn=new Uint8Array(W*H),opq=new Uint8Array(W*H),pit=new Uint8Array(W*H);
const I=(x,z)=>(z|0)*W+(x|0),carve=(a,b,c,d)=>{for(let z=b;z<=d;z++)for(let x=a;x<=c;x++)solid[I(x,z)]=0};
const rooms=[],doors=[];
const addRooms=l=>l.forEach(([id,x0,z0,x1,z1,n])=>{carve(x0,z0,x1,z1);rooms.push({id,x0,z0,x1,z1,n})});
const addDoors=(l,lock={})=>l.forEach(([x,z,d,r])=>{solid[I(x,z)]=0;doors.push({x,z,d,r,open:0,ang:0,need:lock[r],need0:lock[r],lock0:!!lock[r],locked:!!lock[r],cx:x+.5,cz:z+.5,fire:r[0]=='f'})});
const rm=id=>rooms.find(r=>r.id==id),roomAt=(x,z)=>rooms.find(r=>x>=r.x0&&x<r.x1+1&&z>=r.z0&&z<r.z1+1);
const doorAt=(x,z)=>doors.find(d=>d.x==(x|0)&&d.z==(z|0));
const inb=(x,z)=>x>=0&&z>=0&&x<W&&z<H;
const opaque=(x,z)=>{if(!inb(x,z))return 1;const i=I(x,z);if(solid[i]||opq[i])return 1;const d=doorAt(x,z);return d&&d.ang<.5};
const blocked=(x,z)=>{if(!inb(x,z))return 1;const i=I(x,z);if(solid[i]||furn[i])return 1;const d=doorAt(x,z);return d&&d.ang<.9};
function los(ax,az,bx,bz){const d=hyp(bx-ax,bz-az),n=Math.ceil(d/.15);for(let i=1;i<n;i++){const t=i/n;if(opaque(ax+(bx-ax)*t,az+(bz-az)*t))return false}return true}
/* breadth-first path on the grid; en=1 is him: he carries keys, so locked doors do not stop him */
function path(ax,az,bx,bz,en){const s=I(ax,az),g=I(bx,bz),pv=new Int32Array(W*H).fill(-1),q=[s];pv[s]=s;for(let k=0;k<q.length;k++){const c=q[k];if(c==g)break;for(const d of[1,-1,W,-W]){const n=c+d;if(n<0||n>=W*H||pv[n]>=0||solid[n]||furn[n]||pit[n])continue;if(!en){const D=doors.find(o=>o.locked&&I(o.x,o.z)==n);if(D)continue}pv[n]=c;q.push(n)}}
 if(pv[g]<0)return null;const o=[];for(let c=g;c!=s;c=pv[c])o.push([c%W+.5,(c/W|0)+.5]);return o.reverse()}

/* ---------- geometry bag ---------- */
const bag={},m4=new T.Matrix4(),e3=new T.Euler(),q4=new T.Quaternion();
function add(geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){const g=geo.index?geo.toNonIndexed():geo.clone();m4.compose(new T.Vector3(x,y,z),q4.setFromEuler(e3.set(rx,ry,rz)),new T.Vector3(sx,sy,sz));g.applyMatrix4(m4);const k=mat+'|'+(x/12|0)+'|'+(z/14|0);(bag[k]=bag[k]||[]).push(g)}
const box=(w,h,d)=>new T.BoxGeometry(w,h,d),cyl=(a,b,h,n=10)=>new T.CylinderGeometry(a,b,h,n);
const bx=(mat,x,y,z,w,h,d,ry=0)=>add(box(w,h,d),mat,x,y,z,0,ry,0);
function merge(list){let n=0;for(const g of list)n+=g.attributes.position.count;const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2);let o=0;for(const g of list){P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);U.set(g.attributes.uv.array,o*2);o+=g.attributes.position.count}const r=new T.BufferGeometry();r.setAttribute('position',new T.BufferAttribute(P,3));r.setAttribute('normal',new T.BufferAttribute(N,3));r.setAttribute('uv',new T.BufferAttribute(U,2));return r}
function quad(mat,p,n,uv,cx,cz){const g=new T.BufferGeometry(),ix=[0,1,2,0,2,3];g.setAttribute('position',new T.Float32BufferAttribute(ix.flatMap(i=>p[i]),3));g.setAttribute('normal',new T.Float32BufferAttribute(ix.flatMap(()=>n),3));g.setAttribute('uv',new T.Float32BufferAttribute(ix.flatMap(i=>uv[i]),2));const k=mat+'|'+(cx/12|0)+'|'+(cz/14|0);(bag[k]=bag[k]||[]).push(g)}

/* ---------- props ---------- */
const inter=[],hides=[],sleepers=[],wins=[],coats=[];
const ss=new T.SphereGeometry(1,14,10);
function lump(w,h,d,sd){const g=new T.BoxGeometry(w,h,d,10,4,20),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const t=cl(y/h+.5,0,1),b=Math.cos(x/w*PI*.9);p.setY(i,y+t*h*(.45*b+.16*Math.sin(z*7+sd)*b+.08*Math.sin(x*19+z*11+sd)));p.setX(i,x+.02*Math.sin(z*13+sd)+(1-t)*Math.sign(x)*.03)}g.computeVertexNormals();return g}
function bed(x,zh,dir,kind,n){const cx=x+.5,zf=zh+dir,cz=(zh+zf+1)/2;furn[I(x,zh)]=furn[I(x,zf)]=1;
 for(const a of[-.42,.42])for(const b of[-.95,.95])add(cyl(.02,.02,b*dir<0?1:.75,6),'metal',cx+a,(b*dir<0?1:.75)/2,cz+b);
 for(const b of[-.95,.95]){const h=b*dir<0?.98:.73;add(cyl(.018,.018,.84,6),'metal',cx,h,cz+b,0,0,PI/2);for(const a of[-.21,0,.21])add(cyl(.01,.01,h-.4,5),'metal',cx+a,(h+.4)/2,cz+b)}
 bx('metal',cx-.42,.42,cz,.03,.05,1.9);bx('metal',cx+.42,.42,cz,.03,.05,1.9);bx('matt',cx,.52,cz,.86,.16,1.86);
 add(lump(.6,.1,.36,n),'white',cx,.65,cz-dir*.72);const bl='b'+n%3;let sl=null;
 if(kind=='sleep'){const g=new T.Group(),b=new T.Mesh(lump(.8,.26,1.36,n*3.1),M[bl]);b.position.y=.72;b.castShadow=b.receiveShadow=true;g.add(b);const h=new T.Mesh(ss,M.hair);h.scale.set(.1,.11,.12);h.position.set(.04,.79,-dir*.7);const f=new T.Mesh(ss,M.plain);f.scale.set(.088,.1,.1);f.position.set(.075,.79,-dir*.7);h.castShadow=f.castShadow=true;g.add(h,f);g.position.set(cx,0,cz);WR.add(g);sl={x:cx,z:cz,g,b,h,f,w:0,t:R()*9,up:0,dir};sleepers.push(sl)}
 else if(kind=='mess')add(lump(.78,.12,.9,n*2),bl,cx+.03,.66,cz+dir*.4,0,.12);
 const hd={type:'bed',x:cx,z:zf+.5+dir*.12,y:.24,yaw:dir>0?PI:0,fx:cx,fz:zf+dir+.5,r:1.6,n:0,bx:cx,bz:cz,kind,dir,sl};hides.push(hd);return hd}
function closet(x,z,dx,dz){furn[I(x,z)]=opq[I(x,z)]=1;const cx=x+.5,cz=z+.5,ry=Math.atan2(dx,dz);bx('plank',cx,1.05,cz,.96,2.1,.96);
 for(const s of[-.235,.235]){const px=cx+dx*.49+dz*s,pz=cz+dz*.49+dx*s;bx('door',px,1.05,pz,.45,2,.03,ry);for(let i=0;i<7;i++)bx('plank',px+dx*.02,1.35+i*.08,pz+dz*.02,.34,.02,.03,ry)}
 add(ss,'brass',cx+dx*.53+dz*.04,1,cz+dz*.53+dx*.04,0,0,0,.02,.02,.02);
 const hd={type:'closet',x:cx+dx*.5,z:cz+dz*.5,y:1.5,yaw:Math.atan2(-dx,-dz),fx:cx+dx,fz:cz+dz,r:1.7,n:0,bx:cx,bz:cz,dx,dz};hides.push(hd);return hd}
function desk(x,z,w=1){for(let i=0;i<w;i++)furn[I(x+i,z)]=1;const cx=x+w/2;bx('plank',cx,.76,z+.5,w-.06,.05,.72);for(const a of[-1,1])for(const b of[-.3,.3])bx('plank',cx+a*(w/2-.09),.37,z+.5+b,.05,.74,.05)}
const bookG=['b0','b1','b2','hat','plank'];
function books(x,y,z,len,ax){let p=0;while(p<len){const w=rr(.03,.06),h=rr(.2,.29);ax?bx(pick(bookG),x,y+h/2,z+p+w/2,.18,h,w*.92):bx(pick(bookG),x+p+w/2,y+h/2,z,w*.92,h,.18);p+=w;if(R()<.06)p+=.08}}
function shelf(x,z,ax){/* wall shelf of seforim: scenery only */ax?bx('plank',x,1.5,z+.6,.24,.03,1.25):bx('plank',x+.6,1.5,z,1.25,.03,.24);books(x,1.52,z,1.15,ax)}
function windowAt(x,z,dir){const g=new T.PlaneGeometry(.95,1.2);add(g,'win',x,1.65,z,0,dir>0?0:PI,0);for(const a of[-.5,.5])bx('plank',x+a,1.65,z,.07,1.32,.1);for(const b of[-.63,.63])bx('plank',x,1.65+b,z,1.07,.07,.14);wins.push({x,z:z+dir*.1,dir})}
function radiator(x,z){for(let i=0;i<8;i++)bx('white',x-.28+i*.08,.38,z,.05,.56,.12)}
const mesh=(g,m,x,y,z,c=1)=>{const o=new T.Mesh(g,M[m]);o.position.set(x,y,z);o.castShadow=!!c;o.receiveShadow=true;WR.add(o);return o};
const cupsW=[];
function cup(x,z){add(cyl(.17,.12,.1,14),'tile',x,.05,z);const g=new T.Group();const c=new T.Mesh(cyl(.06,.05,.13,12),M.cupm);g.add(c);for(const s of[-1,1]){const h=new T.Mesh(new T.TorusGeometry(.035,.007,5,10),M.cupm);h.position.x=s*.07;g.add(h)}g.position.set(x,.16,z);WR.add(g);cupsW.push({g,x,z})}
let bn=0;function dorm(id,cols,kinds){const r=rm(id),N=r.z0<10,far=N?r.z0:r.z1,d=N?1:-1,wz=N?r.z0:r.z1+1;r.beds=cols.map((c,i)=>bed(r.x0+c,far,d,kinds[i],bn++));
 r.cl=[closet(r.x0,N?r.z1:r.z0,1,0),closet(r.x1,N?r.z1:r.z0,-1,0)];desk(r.x1,far+d*3);const gaps=[...Array(r.x1-r.x0+1).keys()].filter(c=>!cols.includes(c));
 windowAt(r.x0+gaps[0]+.5,wz+d*.03,d);windowAt(r.x0+gaps[gaps.length-1]+.5,wz+d*.03,d);radiator(r.x0+gaps[0]+.5,wz+d*.1);
 shelf(r.x0+.13,far+d*2+(N?.4:-.8),1);r.gap=[r.x0+gaps[gaps.length-1]+.5,far+d*.8+.5];r.deskp=[r.x1+.5,.8,far+d*3+.5];cup(r.x0+gaps[0]+.5,far+d*1.2+.5)}
const store=id=>{const r=rm(id),N=r.z0<10,zz=N?r.z0:r.z1;for(let x=r.x0;x<r.x1;x++){furn[I(x,zz)]=1;for(const y of[.1,.7,1.3,1.9])bx('metal',x+.5,y,zz+.5,1,.03,.6);for(let k=0;k<5;k++)bx(pick(['plank','b1','b2','white']),x+rr(.2,.8),.12+(k%4)*.6+.13,zz+.5,rr(.2,.4),.26,.4)}r.cl=[closet(r.x0,N?r.z1:r.z0,1,0)];r.deskp=[r.x1+.5,.02,zz+.5]};
/* corridor dressing */
const lamps=[];
function addLamps(l,on=1){for(const q of l){const[x,z]=q,o=q[2]??on,y=q[3];let m;if(y){m=mesh(new T.CylinderGeometry(.05,.11,.12,10,1,true),'warm',x,y+.05,z,0)}else{m=mesh(new T.CapsuleGeometry(.06,.2,4,8),'lamp',x,WH-.12,z,0);m.rotation.z=PI/2;add(cyl(.11,.13,.05),'metal',x,WH-.02,z)}lamps.push({x,z,y,m,on:o,on0:o,k:o,f:R()*9,bad:!y&&R()<.35,desk:!!y})}}
const sign=(txt,w,h,fs,bg='#cfc8ad',fg='#1b1d19')=>{const m=std({map:tex(cv(512,512*h/w|0,(g,a,b)=>{g.fillStyle=bg;g.fillRect(0,0,a,b);grime(g,a,b,16,'40,30,10',.3,100);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';txt.forEach((l,i)=>{g.font=`900 ${(l[1]||1)*fs}px ${SERIF}`;g.fillText(l[0],a/2,b*(i+.5)/txt.length)})}))});return new T.Mesh(new T.PlaneGeometry(w,h),m)};
function addSign(m,x,y,z,ry){m.position.set(x,y,z);m.rotation.y=ry;m.receiveShadow=true;WR.add(m);return m}

/* ---------- figures ---------- */
/* He is never shown in close detail: the face stays in shadow and only two faint reflections show where the eyes are. */
M.skinD=std({color:0x161311,roughness:.7});M.be0=std({color:0x3a3936});M.be1=std({color:0x2a2927});M.be2=std({color:0x1a1918});M.rim=std({color:0x17120e,roughness:.3,metalness:.4});M.lens=new T.MeshBasicMaterial({color:0xb9c8c4,transparent:true,opacity:.12,depthWrite:false});M.cloth.color.set(0x3c3c40);M.hat.color.set(0x050506);
function headGeo(){const g=new T.SphereGeometry(1,40,32),p=g.attributes.position;const G=(a,b,s)=>Math.exp(-(a*a+b*b)/s);
 for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const f=z>0?1:0,ax=Math.abs(x);
  const eye=f*G(ax-.36,(y-.14)*1.25,.026),chk=f*G(ax-.58,y+.3,.05),br=f*G((ax-.33)*.6,(y-.36)*1.5,.02);
  const nl=f*cl((.2-y)/.36,0,1)*(y<-.24?Math.max(0,1-(-.24-y)/.07):1)*(y>.2?0:1),ns=nl*Math.exp(-(x*x)/(.006+.012*nl));
  z-=eye*.2;z-=chk*.1;z+=br*.06;z+=ns*.2;x*=1-.2*cl(-y,0,1);p.setXYZ(i,x*.105,y*.15,z*.122)}
 g.computeVertexNormals();return g}
/* beard, moustache and brows: merged strands in three greys */
function hairGeo(){const L=[[],[],[]],up=new T.Vector3(0,-1,0),d=new T.Vector3();
 const st=(x,y,z,dx,dy,dz,len,w)=>{const g=new T.ConeGeometry(w,len,4,1).toNonIndexed();g.rotateX(PI);g.translate(0,-len/2,0);d.set(dx,dy,dz).normalize();g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,d));g.translate(x,y,z);L[R()<.5?0:R()<.65?1:2].push(g)};
 for(let i=0;i<600;i++){const a=rr(-1.5,1.5),c=Math.cos(a),t=R(),sd=Math.abs(a)/1.5;const y0=lerp(-.1,-.005,Math.pow(sd,1.3)),y=y0-t*.075*(1-sd*.4),q=1-t*.22;
  st(Math.sin(a)*.09*q,y,c*.082*q+.016,Math.sin(a)*.22+rr(-.12,.12),-1,c*.16+rr(-.06,.12),lerp(.15,.06,sd)*rr(.75,1.25),rr(.0025,.005))}
 for(let i=0;i<120;i++){const u=rr(-1,1),q=Math.abs(u);st(u*.036,-.048-q*.01+rr(-.004,.004),.121-q*q*.02,u*1.1+rr(-.1,.1),-.75,.08,rr(.02,.034),.0021)}
 for(const s2 of[-1,1])for(let i=0;i<50;i++){const u=R();st(s2*(.014+u*.044),.042+Math.sin(u*2.6)*.006+rr(-.003,.003),.119-u*u*.02,s2*1.1,rr(-.35,.3),.2,rr(.009,.014),.0015)}
 return L.map(merge)}
const HG=headGeo(),BG=hairGeo();
function makeHead(gl){const g=new T.Group(),f=new T.Mesh(HG,M.skinD);f.castShadow=true;g.add(f);
 const put=(geo,m,x,y,z,a,b,c)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);if(a)o.scale.set(a,b,c);g.add(o);return o};
 BG.forEach((q,i)=>{const o=put(q,M['be'+i],0,0,0);o.castShadow=i<2});
 put(ss,M.be2,0,-.125,.035,.07,.085,.052);g.glints=[];
 for(const s of[-1,1]){put(ss,f.material,s*.104,.005,-.005,.012,.032,.02);
  put(ss,M.eye,s*.038,.021,.0835,.0155,.0135,.0135);const l=put(ss,f.material,s*.038,.0275,.0838,.0175,.0105,.0145);l.rotation.x=.25;
  const r0=put(new T.TorusGeometry(.0235,.0018,8,28),M.rim,s*.0385,.017,.1165,1.12,.88,1);r0.rotation.y=s*.12;const le=put(new T.CircleGeometry(.0235,24),M.lens,s*.0385,.017,.1165,1.12,.88,1);le.rotation.y=s*.12;
  const tp=put(box(.002,.003,.122),M.rim,s*.087,.021,.056);tp.rotation.y=s*-.37;
  if(gl)g.glints.push(put(ss,M.eyeG,s*.036,.02,.12,.0065,.005,.002))}
 const bg=put(new T.TorusGeometry(.0125,.0017,6,12,PI),M.rim,0,.018,.121);bg.scale.y=.6;
 const h=new T.Group(),brim=new T.Mesh(new T.RingGeometry(.1,.195,40,5),M.hat),bp=brim.geometry.attributes.position;M.hat.side=T.DoubleSide;
 for(let i=0;i<bp.count;i++){const x=bp.getX(i),z=bp.getY(i),q=(hyp(x,z)-.1)/.095;bp.setXYZ(i,x*.93,q*q*(Math.abs(x)/.195*.032-(z>0?z/.195*.022:-.008)),z*1.06)}brim.geometry.computeVertexNormals();
 const c2=new T.CylinderGeometry(.094,.117,.135,36,6),cp=c2.attributes.position;for(let i=0;i<cp.count;i++){let x=cp.getX(i),y=cp.getY(i),z=cp.getZ(i);const t=cl(y/.135+.5,0,1);const pinch=t*Math.exp(-((z-.06)**2)/.0016);x*=1-pinch*.3;if(y>.066){y-=.028*Math.exp(-(x*x)/.0012)}z*=1.12;y-=t*(z>0?z*.14:0);cp.setXYZ(i,x,y,z)}c2.computeVertexNormals();
 const cr=new T.Mesh(c2,M.hat),bd=new T.Mesh(cyl(.116,.1195,.03,36),M.band);bd.scale.z=1.12;cr.position.y=.067;bd.position.y=.016;brim.castShadow=cr.castShadow=true;const bow=new T.Mesh(box(.004,.026,.04),M.band);bow.position.set(-.119,.017,0);h.add(brim,cr,bd,bow);h.position.set(0,.073,-.008);h.rotation.x=.05;g.add(h);g.hat=h;return g}
M.band=std({color:0x1b1b1f,roughness:.35});
function coatGeo(){const P=[[.305,.52],[.3,.72],[.28,.95],[.24,1.2],[.23,1.4],[.25,1.65],[.255,1.82],[.19,1.93],[.085,1.99],[.07,2.06]].map(a=>new T.Vector2(a[0],a[1])),g=new T.LatheGeometry(P,40),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(x,z),t=cl(1-y/1.6,0,1),k=1+.09*t*Math.sin(a*7+y)+.03*t*Math.sin(a*15);const w=y>1.55&&y<1.97?1.12:1;p.setXYZ(i,x*k*w,y,z*k*.72)}g.computeVertexNormals();return g}
const CG=coatGeo(),CS=CG.clone();{const p=CS.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)<1.5)p.setY(i,1.5)}
/* seated pose for any figure: coat shortened, legs hidden; arms forward for writing */
function sitF(f,v,write){f.b.children[0].geometry=v?CS:CG;f.feet.forEach(q=>q.visible=!v);f.legs.forEach(q=>q.visible=!v);f.seated=v;f.write=v&&write;f.arms.forEach(a=>{a.l.visible=!v||write})}
const sit=v=>sitF(ghost,v);
/* shirt, tie, lapels, buttons follow the chest of the coat */
function dress(b){const pz=y=>{const K=[[.52,.305],[.95,.28],[1.2,.24],[1.4,.23],[1.65,.25],[1.82,.255],[1.93,.19],[1.99,.085],[2.06,.07]];let i=0;while(i<K.length-2&&y>K[i+1][0])i++;const t=cl((y-K[i][0])/(K[i+1][0]-K[i][0]),0,1);return lerp(K[i][1],K[i+1][1],t)*.72*(y>1.55&&y<1.97?1.03:1)};
 const strip=(m,y0,y1,l,rr2,o)=>{const n=14,P=[],U=[];for(let i=0;i<n;i++){const a=lerp(y0,y1,i/n),c=lerp(y0,y1,(i+1)/n);const v=(y,x)=>[x,y,pz(y)*Math.sqrt(Math.max(.2,1-(x/.3)**2))+o+.012];const A=v(a,l(a)),B=v(a,rr2(a)),C=v(c,rr2(c)),D=v(c,l(c));P.push(...A,...B,...C,...A,...C,...D);for(let k=0;k<6;k++)U.push(0,0)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));const N=[];for(let i=0;i<P.length;i+=3){const q=new T.Vector3(P[i]*3.5,.1,1).normalize();N.push(q.x,q.y,q.z)}g.setAttribute('normal',new T.Float32BufferAttribute(N,3));const q=new T.Mesh(g,m);b.add(q);return q};
 const w=y=>.085*cl((y-1.42)/.4,0,1);
 strip(M.shirt2,1.42,2.0,y=>-w(y),w,0);strip(M.tie,1.42,1.97,y=>-Math.min(w(y),.024-.01*cl((y-1.8)/.15,0,1)),y=>Math.min(w(y),.024-.01*cl((y-1.8)/.15,0,1)),.005);
 for(const s of[-1,1]){const a=y=>s*(w(y)-.004),c=y=>s*(w(y)+.055*Math.sin(cl((y-1.42)/.5,0,1)*PI*.86));strip(M.lapel,1.42,1.93,s>0?a:c,s>0?c:a,.007)}
 for(let i=0;i<3;i++){const q=new T.Mesh(ss,M.hat);q.scale.set(.012,.012,.006);q.position.set(.035,1.36-i*.13,pz(1.36-i*.13)+.012);b.add(q)}
 const cl2=new T.Mesh(cyl(.066,.074,.05,20),M.shirt2);cl2.position.set(0,2.03,.004);b.add(cl2)}
M.shirt2=std({color:0x4a4945});M.tie=std({color:0x14141c,roughness:.5,side:T.DoubleSide});M.lapel=std({color:0x060608,roughness:.6,side:T.DoubleSide});M.trouser=std({color:0x0b0b0d});M.shirt2.side=T.DoubleSide;M.skin0=std({color:0x3e342c,roughness:.7});
function makeFig(gl){const g=new T.Group(),b=new T.Group();g.add(b);const c=new T.Mesh(CG,M.cloth);c.castShadow=true;b.add(c);dress(b);
 g.arms=[-1,1].map(s=>{const a=new T.Group();a.position.set(s*.262,1.81,0);const u=new T.Mesh(cyl(.062,.052,.62,10),M.cloth);u.position.y=-.3;const l=new T.Group();l.position.y=-.6;const f=new T.Mesh(cyl(.052,.046,.58,10),M.cloth);f.position.y=-.27;const h=new T.Group();h.position.y=-.6;const pm=new T.Mesh(ss,M.skin0);pm.scale.set(.02,.05,.035);h.add(pm);for(let i=0;i<5;i++){const L=i==4?.055:.085,q=new T.Mesh(cyl(.0085,.0065,L,6),M.skin0);q.position.set(0,-.04-L/2,(i-1.5)*.017);q.rotation.x=(i-1.5)*-.07;if(i==4){q.position.set(0,-.04,.045);q.rotation.x=-.7}h.add(q)}
  const sh=new T.Mesh(ss,M.cloth);sh.position.set(-s*.012,-.004,0);sh.scale.set(.07,.06,.075);a.add(sh);l.add(f,h);a.add(u,l);a.l=l;a.rotation.z=s*.07;a.traverse(o=>o.castShadow=true);b.add(a);return a});
 g.feet=[-1,1].map(s=>{const f=new T.Mesh(ss,M.shoe);f.scale.set(.052,.045,.15);f.position.set(s*.1,.05,.08);f.castShadow=true;g.add(f);return f});
 g.legs=[-1,1].map(s=>{const l=new T.Group(),c=new T.Mesh(cyl(.085,.062,.9,12),M.trouser);c.position.y=-.45;c.castShadow=true;l.add(c);l.position.set(s*.1,.97,0);g.add(l);return l});g.scale.setScalar(.88);
 const h=makeHead(gl);h.position.set(0,2.17,.03);h.scale.setScalar(1.12);b.add(h);g.head=h;g.b=b;g.ph=0;scene.add(g);return g}
const him=makeFig(1),ghost=makeFig(1);ghost.visible=false;
/* coat room uses the same coat and hat */
function coatRows(x0,n,rows){const r=[];for(const[z,ry,skip]of rows)for(let i=0;i<n;i++){const x=x0+.5+i;if(i!=skip){const g=new T.Group(),c=new T.Mesh(CG,M.cloth);c.scale.set(.82,.82,.6);c.castShadow=true;const h=makeHead(0).hat;h.position.set(0,1.83,0);g.add(c,h);g.position.set(x+rr(-.1,.1),.12,z);g.rotation.y=ry+rr(-.2,.2);WR.add(g);coats.push({g,x,z,y0:ry})}else r.push({x,z,ry});bx('plank',x,1.93,ry?z+.44:z-.39,1,.1,.05)}return r}
const bochur=new T.Group();{const a=new T.Mesh(new T.CapsuleGeometry(.19,.5,4,12),M.shirt);a.position.y=1.15;a.scale.z=.65;const l=new T.Mesh(new T.CapsuleGeometry(.15,.6,4,10),M.hat);l.position.y=.48;const h=new T.Mesh(ss,M.hair);h.scale.set(.1,.13,.115);h.position.y=1.64;const k=new T.Mesh(ss,M.hat);k.scale.set(.088,.05,.09);k.position.set(0,1.735,.02);bochur.add(a,l,h,k);bochur.visible=false;scene.add(bochur)}

/* ---------- lights ---------- */
const hemi=new T.HemisphereLight(0x8fa6b8,0x29251c,.05);scene.add(hemi);
const spot=new T.SpotLight(0xe9f0ff,0,24,.62,1,1.7);spot.castShadow=true;spot.shadow.mapSize.set(touch?768:1024,touch?768:1024);spot.shadow.camera.near=.12;spot.shadow.camera.far=18;spot.shadow.bias=-.0006;spot.shadow.normalBias=.02;scene.add(spot,spot.target);
const spill=new T.PointLight(0xdfe8ff,0,5,2);scene.add(spill);
const pool=[0,1,2].map(()=>{const l=new T.PointLight(0xa9cfa0,0,9,1.8);scene.add(l);return l});
const sl=new T.PointLight(0xdfe6e0,0,3,1.6);scene.add(sl);
/* phone in hand */
const phC=cv(128,256,()=>{}),phT=tex(phC),ph=new T.Group();{const b=new T.Mesh(box(.078,.16,.009),new T.MeshBasicMaterial({color:0x050606,fog:false}));const s=new T.Mesh(new T.PlaneGeometry(.072,.152),new T.MeshBasicMaterial({map:phT,fog:false,color:0x8a8a8a}));s.position.z=.0052;const t=new T.Mesh(ss,new T.MeshBasicMaterial({color:0x1c1713,fog:false}));t.scale.set(.014,.035,.014);t.position.set(.04,-.035,.006);t.rotation.z=.5;ph.add(b,s,t)}ph.position.set(.13,-.16,-.34);ph.rotation.set(-.25,-.25,.05);cam.add(ph);
/* dust */
const dust=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([...Array(270)].map((_,i)=>i%3==2?-rr(.5,3.5):rr(-1,1)),3)),new T.PointsMaterial({color:0x8f9488,size:.007,transparent:true,opacity:.35,fog:false}));cam.add(dust);dust.frustumCulled=false;
