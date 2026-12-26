/* ---------- building a level: floor, ceiling, walls, door frames, then the dressing ---------- */
function shell(){const q=rm('s3');for(let z=0;z<H;z++)for(let x=0;x<W;x++){if(solid[I(x,z)])continue;const u=x/2,v=z/2,D=doorAt(x,z);
 if(!pit[I(x,z)])quad('floor',[[x,0,z],[x,0,z+1],[x+1,0,z+1],[x+1,0,z]],[0,1,0],[[u,v],[u,v+.5],[u+.5,v+.5],[u+.5,v]],x,z);
 const t=D?2.2:WH;quad('ceil',[[x,t,z],[x+1,t,z],[x+1,t,z+1],[x,t,z+1]],[0,-1,0],[[u,v],[u+.5,v],[u+.5,v+.5],[u,v+.5]],x,z);
 const s=(a,b,c,d,n,k,y0=0,y1=WH)=>quad('wall',[[a,y0,b],[c,y0,d],[c,y1,d],[a,y1,b]],n,[[k/4,y0/WH],[(k+1)/4,y0/WH],[(k+1)/4,y1/WH],[k/4,y1/WH]],x,z);
 const y0=pit[I(x,z)]?-2.9:0;
 if(solid[I(x,z-1)])s(x,z,x+1,z,[0,0,1],x,y0);if(solid[I(x,z+1)])s(x+1,z+1,x,z+1,[0,0,-1],-x,y0);
 if(solid[I(x-1,z)])s(x,z+1,x,z,[1,0,0],-z,y0);if(solid[I(x+1,z)])s(x+1,z,x+1,z+1,[-1,0,0],z,y0);
 if(D){s(x+1,z,x,z,[0,0,-1],-x,2.2,WH);s(x,z+1,x+1,z+1,[0,0,1],x,2.2,WH);for(const o of[-.52,.52]){bx('plank',x+.03,1.1,z+.5+o,.1,2.2,.06);bx('plank',x+.97,1.1,z+.5+o,.1,2.2,.06);bx('plank',x+.5,2.2,z+.5+o,1.04,.1,.06)}}}
 for(let i=0;i<12;i++)bx('tile',(q.x0+q.x1+1)/2,-.12-i*.22,24.15+i*.3,q.x1-q.x0+1,.24,.32)}
function flush(){for(const k in bag)delete bag[k]}
function build(n){if(items.length)clearItems();LV=n;WR.traverse(o=>{if(o.isMesh&&o.userData.lv)o.geometry.dispose()});WR.clear();for(const a of[rooms,doors,inter,hides,sleepers,wins,coats,cupsW,lamps,learners,items])a.length=0;solid.fill(1);for(const a of[furn,opq,pit])a.fill(0);bn=0;G.dummy=null;G.inbed=null;G.extraHat=null;
 MAP[n]();const q=rm('s3');for(let z=24;z<=27;z++)for(let x=q.x0;x<=q.x1;x++)pit[I(x,z)]=1;
 shell();DRESS[n]();for(const d of doors){const r=rm(d.r);if(!r)continue;const cor=-d.d;addSign(sign([[r.n]],r.n.length>2?.46:.22,.2,r.n.length>2?110:330,'#26332e','#d9d3ba'),d.cx+.82,1.65,d.cz+cor*.515,cor>0?0:PI)}
 for(const k in bag){const nm=k.split('|')[0],m=new T.Mesh(merge(bag[k]),M[nm]);m.castShadow=nm!='floor'&&nm!='ceil'&&nm!='win';m.receiveShadow=true;m.userData.lv=1;WR.add(m)}
 for(const d of doors){const g=new T.Group(),lf=new T.Group(),p=new T.Mesh(box(.96,2.16,.055),d.fire?M.metal:M.door);g.add(lf);p.position.set(.48,1.09,0);p.castShadow=p.receiveShadow=true;lf.add(p);if(d.fire){const w=new T.Mesh(box(.3,.4,.06),M.win);w.position.set(.48,1.55,0);lf.add(w)}for(const s of[-1,1]){const k=new T.Mesh(ss,M.brass);k.scale.set(.03,.03,.04);k.position.set(.87,1.02,s*.05);lf.add(k)}g.position.set(d.x+.02,0,d.cz);WR.add(g);d.m=g;d.lf=lf;d.hr=0}
 flush();wire();pts=[...rooms.filter(r=>r.id!='s3').map(r=>{const d=doors.find(d=>d.r==r.id);return[d.cx,d.cz+d.d*2,r.id]}),...(PTS[n]||[])]}
const PTS={1:[[2.5,10.5],[12.5,10.5],[25.5,10.5],[38.5,10.5],[43.5,13.5],[2.5,16.5],[8.5,19.5],[20.5,19.5],[32.5,19.5],[43.5,17.5]]};
/* which side a door hangs on. An open door stands out into the room on its hinge side, so hang it away from what you need to see from the doorway */
function hinge(d,right){d.hr=right?1:0;d.m.position.x=d.x+(right?.98:.02);d.lf.scale.x=right?-1:1}
function hingeAway(d,tx){if(d)hinge(d,tx<d.cx)}
const learners=[];
