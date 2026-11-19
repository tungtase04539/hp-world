// HVTLAMP1R: independent geometry survey; runnable against TEST_TARGET_ROOT.
await import('../../../tests/net/register.mjs');
const {production}=await import('../centralstrip/fixture.mjs');
export const {BRIDGE_WAYS,ROADS_DT}=await production('js/mapdata.js');
export const T=await production('lib/three.module.js');
const terrain=await production('js/terrain.js');
const xs=await production('js/xsection.js');
export function nearest(p,w) {
 let best=null,along=0;
 const pts=w.kind==='flat'?ROADS_DT[w.ri[0]].pts.map(p=>[...p,2]):w.pts;
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
  const t=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/(len*len||1)));
  const x=a[0]+dx*t,z=a[1]+dz*t,d=Math.hypot(p.x-x,p.z-z),y=a[2]+(b[2]-a[2])*t;
  const half=w.kind==='span'||w.kind==='ramp'?(w.w/2-.42)*(1-10/256):w.kind==='deck'?Math.min(xs.roadHW(w.c),w.w/2-1.5)*(1-10/256):xs.roadHW(ROADS_DT[w.ri[0]]);
  if(!best||d<best.d)best={way:w.id,kind:w.kind,d,y,s:along+t*len,edge:d-half,parapet:d-(w.kind==='flat'?xs.roadHW(ROADS_DT[w.ri[0]])+xs.sidewalkW(ROADS_DT[w.ri[0]]):w.w/2-.21)};
  along+=len;
 }
 return best;
}
export function hits(p,margin=.3){return BRIDGE_WAYS.map(w=>nearest(p,w)).filter(h=>h.edge<margin&&p.y<=h.y+2.5&&p.y+(p.height||9)>=h.y+.1);}
export async function bridgeScene(){
 const {buildBridges}=await production('js/bridges.js');const scene=new T.Scene(),colliders=[];
 const result=buildBridges(scene,{ways:BRIDGE_WAYS,ROADS_DT,groundHeightNoDeck:terrain.groundHeightNoDeck,isWater:terrain.isWater,hw:xs.roadHW,sw:xs.sidewalkW,arch:{z0:-1018,z1:-1200,h:40},lift:{x:-33.5,z:-995},addCollider:(x,z,r)=>colliders.push({x,z,r})});
 const attr=scene.getObjectByName('bridge_group_lamps').geometry.attributes.position,lamps=[];
 // Six cylinder quads then two five-face boxes, independent of placement code.
 for(let i=0;i<attr.count;i+=64){let x=0,z=0,y=Infinity,top=-Infinity;for(let j=0;j<24;j++){x+=attr.getX(i+j);z+=attr.getZ(i+j);y=Math.min(y,attr.getY(i+j));top=Math.max(top,attr.getY(i+j));}
  const p={id:'bridge:'+lamps.length,system:'buildBridges',x:x/24,z:z/24,y,height:top-y,collider:false};
  p.nearest=BRIDGE_WAYS.map(w=>nearest(p,w)).sort((a,b)=>a.d-b.d)[0];p.hits=hits(p);lamps.push(p);
 }
 return {scene,result,lamps,colliders};
}
export async function survey(full=false){
 const bridge=await bridgeScene(),posts=[...bridge.lamps],other=[];
 let signals=[];
 if(full){
  const add=T.Scene.prototype.add;T.Scene.prototype.add=function(...objects){
   for(const o of objects)o.traverse?.(m=>{const g=m.geometry;if(!g||g.type!=='CylinderGeometry')return;const a=g.parameters;if(a.height<2||a.radiusBottom>.4)return;m.updateWorldMatrix(true,false);if(Math.abs(new T.Vector3(0,1,0).transformDirection(m.matrixWorld).y)<.99)return;const v=m.getWorldPosition(new T.Vector3());other.push({id:m.name||'handmade-cylinder',system:'world/landmark',x:v.x,z:v.z,y:v.y-a.height/2,height:a.height,collider:null});});
   return add.apply(this,objects);
  };
  const {fullWorld}=await import('../centralstrip/world_fixture.mjs');let f;try{f=await fullWorld();}finally{T.Scene.prototype.add=add;}
  for(const name of ['cobraI','ornI','poleI','poleLampI','trafoI'])for(const r of globalThis.__hpProps?.lists?.[name]||[])posts.push({id:name+':'+posts.length,system:'props:'+name,x:r.x,z:r.z,y:r.y??terrain.groundHeightNoDeck(r.x,r.z),height:name==='ornI'?4.5:9,collider:f.world.colliders.some(c=>Math.hypot(c.x-r.x,c.z-r.z)<.05)});
  signals=f.world.roadNet.signals.map((s,i)=>({id:'signal:'+i,system:'roadnet:signal',x:s.x,z:s.z,y:terrain.groundHeightNoDeck(s.x,s.z),height:5,collider:f.world.colliders.some(c=>Math.hypot(c.x-s.x,c.z-s.z)<.05)}));
  for(const p of other)p.collider=f.world.colliders.some(c=>Math.hypot(c.x-p.x,c.z-p.z)<.05);
  posts.push(...signals,...other);
 }
 const rows=posts.filter(p=>BRIDGE_WAYS.some(w=>nearest(p,w).d<Math.max(12,w.w/2+5)||[w.pts[0],w.pts.at(-1)].some(q=>Math.hypot(p.x-q[0],p.z-q[1])<150))).map(p=>({...p,nearest:BRIDGE_WAYS.map(w=>nearest(p,w)).sort((a,b)=>a.d-b.d)[0],hits:hits(p)}));
 return {ways:BRIDGE_WAYS.map(w=>({...w,pts:w.pts})),rows,bridgeCount:bridge.lamps.length,violations:rows.filter(p=>p.hits.length),stats:bridge.result.stats};
}
if(process.argv[1]?.endsWith('/audit.mjs')){
 const fs=await import('node:fs');const r=await survey(process.argv.includes('--full'));fs.writeFileSync(process.argv[2],JSON.stringify(r,null,2));console.log('HVTLAMP_INVENTORY '+JSON.stringify({rows:r.rows.length,bridgeCount:r.bridgeCount,violations:r.violations}));
}
