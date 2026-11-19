import COPY from '../../content/traffic/hvt_turnaround.json' with { type: 'json' };
import { contentTable, contentText, drawUiText, setUiText } from '../shared/ui_text.js';

import { hvtRailRuns } from '../hvt_turnaround.js';
import { BRIDGE_WAYS } from '../mapdata.js'; // HVTTURN2: read-only surveyed endpoints of the two span/ramp joins.

const copy = contentTable(COPY, 'content/traffic/hvt_turnaround.json');
// HVTTURN2: bridges also load on the server; only the client adapter registers hooks.
const sceneFrames = new WeakMap();
export function hvtSceneFrame(dt, time, ctx) { sceneFrames.get(ctx?.scene)?.(dt, time, ctx); }

// Keep the deck index importable through the server's existing bridge aliases.
export function buildHvtTurnaround(scene, plan, roadMaterial, { THREE, mergeGeometries }) {
  if (!plan) return { triangles: 0, meshes: 0 };
  plan=hvtCollisionPlan(plan); // HVTTURN2: share exact visible edges with client barriers.
  const groups = new Map(), materials = {
    road: roadMaterial, concrete: new THREE.MeshLambertMaterial({ color: 0xbab6ac }),
    white: new THREE.MeshLambertMaterial({ color: 0xf4edd8, emissive: 0x605a42, emissiveIntensity: .12 }),
    red: new THREE.MeshLambertMaterial({ color: 0xc33a2c, emissive: 0x703019, emissiveIntensity: .1 }),
    steel: new THREE.MeshLambertMaterial({ color: 0x657079 }),
    amber: new THREE.MeshBasicMaterial({ color: 0xffb526 }),
  };
  materials.paint = materials.white;
  const add = (kind, geometry) => { if (!groups.has(kind)) groups.set(kind, []); groups.get(kind).push(geometry.index ? geometry.toNonIndexed() : geometry); };
  const box = (kind, x, y, z, w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); add(kind, g); };
  function strip(kind, corners) {
    const g = new THREE.BufferGeometry(), indices = corners.length===3?[0,2,1]:[0, 2, 1, 0, 3, 2];
    g.setAttribute('position', new THREE.Float32BufferAttribute(indices.flatMap(i => corners[i]), 3));
    // HVTTURN2: sample unmarked asphalt, rather than shrinking two white edge lines into the slab.
    const uv=[0,0,1,1,1,0,0,0,0,1,1,1].slice(0,indices.length*2);
    if(kind==='road')for(let i=0;i<uv.length;i+=2){uv[i]=.1+uv[i]*.25;uv[i+1]=(corners[indices[i/2]][2]-plan.north)/12;}
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));g.computeVertexNormals();add(kind, g);
  }
  for (let z = plan.north; z < plan.south; z++) {
    const a = plan.section(z), b = plan.section(z + 1);
    strip('road', [[a.slabLeft,a.slabLeftY,z],[a.slabRight,a.slabRightY,z],[b.slabRight,b.slabRightY,z+1],[b.slabLeft,b.slabLeftY,z+1]]);
    box('concrete', (a.slabLeft+a.slabRight)/2, a.y-.45, z+.5, a.slabRight-a.slabLeft, .85, 1.02);
  }
  // HVTTURN2: fill only the uncovered wedges at the skew span/ramp joins.
  for(const t of plan.joinTriangles)strip('road',t);
  for(const w of plan.joinWalls){const dx=w.b.x-w.a.x,dz=w.b.z-w.a.z,len=Math.hypot(dx,dz),angle=Math.atan2(dx,dz),x=(w.a.x+w.b.x)/2,z=(w.a.z+w.b.z)/2,y=(w.a.y+w.b.y)/2;for(const [kind,width,height,up] of [['concrete',.42,.95,.475],['steel',.1,.08,1.37]]){const g=new THREE.BoxGeometry(width,height,len+.42);g.rotateY(angle);g.translate(x,y+up,z);add(kind,g);}}
  // A transverse crossing joins both outer pedestrian margins before the barrier.
  const walk = plan.section(plan.crossing);
  for (let x = walk.left + .7; x < walk.right - .7; x += 1.3) {
    const z0=plan.crossing-1.35,z1=plan.crossing+1.35;
    strip('paint',[[x,plan.section(z0).y+.035,z0],[x+.65,plan.section(z0).y+.035,z0],[x+.65,plan.section(z1).y+.035,z1],[x,plan.section(z1).y+.035,z1]]);
  }
  // Self-drawn U-turn guide, wide enough to read from either carriageway.
  const turn = plan.section(plan.turn), cx = (turn.east + turn.west) / 2, radius = 8.6 // HVTTURN2: car minimum radius (2.6/tan(.41)) + 1 m, with body clearance
  ;
  for (let i = 0; i < 32; i++) {
    if (i%4===3) continue; // HVTTURN2: dashed guide through the turn.
    const a = Math.PI*i/32, b = Math.PI*(i+1)/32;
    const p = (angle,r) => {const x=cx+r*Math.cos(angle),z=plan.turn-r*Math.sin(angle);return [x,plan.section(z).y+.04,z];};
    strip('paint',[p(a,radius+.13),p(a,radius-.13),p(b,radius-.13),p(b,radius+.13)]);
  }
  strip('paint',[[cx-radius-1.1,plan.section(plan.turn-.8).y+.05,plan.turn-.8],[cx-radius+1.1,plan.section(plan.turn-.8).y+.05,plan.turn-.8],[cx-radius,plan.section(plan.turn+1.8).y+.05,plan.turn+1.8]]);
  // Dashed 3.2 m pockets guide the single-lane merge before the return curve.
  for (let z = plan.turn + 3; z < -1525; z += 4) {
    const a=plan.section(z),b=plan.section(z+2);
    for (const lane of ['east','west']) for (const side of [-1,1]) {
      const x=a[lane]+side*1.6,q=b[lane]+side*1.6;
      strip('paint',[[x-.07,a.y+.035,z],[x+.07,a.y+.035,z],[q+.07,b.y+.035,z+2],[q-.07,b.y+.035,z+2]]);
    }
  }
  const boundary = plan.section(plan.barrier);
  for (let x = boundary.left; x < boundary.right; x += 1.2) {
    const w=Math.min(1.2,boundary.right-x),color=Math.round((x-boundary.left)/1.2)%2?'white':'red';
    box(color,x+w/2,boundary.y+.75,plan.barrier,w,1.5,.6);
    box('amber',x+w/2,boundary.y+1.65,plan.barrier+.34,.18,.18,.05);
  }
  for (const z of [plan.south, plan.north]) {
    const s=plan.section(z);
    for (const x of [s.gapLeft+.2,s.gapRight-.2]) {
      box('white',x,s.y+.48,z,.42,.96,.4);box('amber',x,s.y+1.1,z,.18,.25,.08);
    }
  }
  // HVTTURN2: two lamps on the parapets, outside all carriageway clearances.
  const lights=[];
  for(const side of ['left','right']){
    const z=plan.turn+4,s=plan.section(z),x=s[side]+(side==='left'?.21:-.21);
    box('steel',x,s.y+2.5,z,.1,5,.1);box('steel',x,s.y+5,z,.65,.14,.4);
    box('amber',x,s.y+4.9,z,.5,.05,.3);
    const light=new THREE.PointLight(0xffe0a2,0,23,2);light.position.set(x,s.y+4.65,z);light.name='hvtturn2_lamp_'+side;light.visible=false;scene.add(light);lights.push(light);
  }
  // Closed median ends are the rounded ends of the same visible concrete rail.
  for(const z of [plan.south,plan.north]){const s=plan.section(z),w=s.gapRight-s.gapLeft+.84,x=(s.gapLeft+s.gapRight)/2;box('concrete',x,s.y+.48,z,w,.96,.5);box('steel',x,s.y+1.34,z,w,.08,.1);}
  const tip=plan.section(plan.south);
  for(const x of [tip.gapLeft-.21,tip.gapRight+.21]){box('concrete',x,tip.y+.48,plan.south,.42,.96,.42);box('steel',x,tip.y+1.34,plan.south,.42,.08,.42);}
  // Original chevrons, on the outer parapets and across the far edge of the curve.
  for(const x of [boundary.left+.6,(boundary.left+boundary.right)/2,boundary.right-.6]){
    box('steel',x,boundary.y+2.3,plan.barrier,.08,1.5,.08);box('amber',x,boundary.y+2.55,plan.barrier+.1,1.1,.65,.08);
    for(const sign of [-1,1]){const g=new THREE.BoxGeometry(.1,.42,.02);g.rotateZ(-sign*Math.PI/4);g.translate(x,boundary.y+2.55+sign*.14,plan.barrier+.16);add('steel',g);}
  }
  const advance=document.createElement('canvas');advance.width=768;advance.height=256;
  const ac=advance.getContext('2d');ac.fillStyle='#183c4b';ac.fillRect(0,0,768,256);ac.fillStyle='#f7eed4';ac.textAlign='center';ac.textBaseline='middle';
  ac.font='700 62px "Be Vietnam Pro", sans-serif';drawUiText(ac,contentText(copy,'advance','vi'),384,82,730);
  ac.font='700 42px "Be Vietnam Pro", sans-serif';drawUiText(ac,contentText(copy,'advance','en'),384,175,730);
  const advanceTex=new THREE.CanvasTexture(advance);advanceTex.colorSpace=THREE.SRGBColorSpace;
  const advanceMat=new THREE.MeshLambertMaterial({map:advanceTex,emissiveMap:advanceTex,emissive:0xffffff,emissiveIntensity:.15,side:THREE.DoubleSide});
  const advanceSign=new THREE.Mesh(new THREE.PlaneGeometry(3.6,1.2),advanceMat),az=plan.south+80,as=plan.section(az);
  advanceSign.name='hvtturn2_advance_sign';advanceSign.position.set(as.right-.1,as.y+3,az);scene.add(advanceSign);box('steel',as.right-.1,as.y+1.8,az,.1,3.6,.1);
  sceneFrames.set(scene,(_dt,_time,ctx)=>{
    if(ctx.scene!==scene)return;
    const h=ctx.dayNight?.hours??12,night=h<6||h>=18;
    const near=!ctx.pState||Math.hypot(ctx.pState.pos.x-cx,ctx.pState.pos.z-plan.turn)<100;
    for(const light of lights){light.intensity=night?28:0;light.visible=night&&near;}
    if(hvtRescueFrame(ctx.world?.decks?.hvtEnd,ctx)){
      // Use the existing rescue/status surface, with audited content text.
      const notice=document.getElementById('toast');
      if(notice){setUiText(notice,contentText(copy,'rescue',document.documentElement.lang==='en'?'en':'vi'));notice.setAttribute('role','status');notice.classList.remove('hidden');setTimeout(()=>notice.classList.add('hidden'),3200);}
    }
  });
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#183c4b';ctx.fillRect(0,0,1024,512);
  ctx.strokeStyle='#f7eed4';ctx.lineWidth=15;ctx.strokeRect(12,12,1000,488);ctx.fillStyle='#f7eed4';ctx.textAlign='center';ctx.textBaseline='middle';
  for (const [key,lang,y,size] of [['works','vi',100,57],['works','en',171,40],['turn','vi',310,80],['turn','en',402,52]]) {
    ctx.font='700 '+size+'px "Be Vietnam Pro", sans-serif';drawUiText(ctx,contentText(copy,key,lang),512,y,950);
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const signMat=new THREE.MeshLambertMaterial({map:texture,emissiveMap:texture,emissive:0xffffff,emissiveIntensity:.3,side:THREE.DoubleSide});
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(6,3),signMat);
  sign.name='hvt1_turnaround_sign';sign.position.set((boundary.left+boundary.right)/2,boundary.y+3.4,plan.barrier+.38);scene.add(sign);
  for (const x of [sign.position.x-2,sign.position.x+2]) box('steel',x,boundary.y+2.2,plan.barrier,.12,4.4,.12);
  let triangles=4,meshes=2;
  for (const [kind,geometries] of groups) {
    const merged=mergeGeometries(geometries);for(const g of geometries)g.dispose();
    const mesh=new THREE.Mesh(merged,materials[kind]);mesh.name='hvt1_turnaround_'+kind;mesh.castShadow=!['road','white','paint'].includes(kind);mesh.receiveShadow=true;scene.add(mesh);
    triangles+=merged.attributes.position.count/3;meshes++;
  }
  return {triangles,meshes,opening:[plan.north,plan.south],boundary:plan.barrier,crossing:plan.crossing};
}

// HVTTURN2: client-only geometry/collision view; surveyed support and NPC inputs stay pinned.
export function hvtCollisionPlan(plan){
  if(!plan||plan.wallGrid)return plan;
  const {east,west}=plan;
  const profiles=new WeakMap();
  const at = (w,z) => {
    let pts=profiles.get(w);if(!pts){pts=w.pts.slice().sort((a,b)=>a[1]-b[1]);profiles.set(w,pts);}
    if(z<pts[0][1]||z>pts.at(-1)[1])return null;
    let lo=0,hi=pts.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(pts[m][1]<=z)lo=m;else hi=m;}
    const a=pts[lo],b=pts[hi],t=(z-a[1])/(b[1]-a[1]||1);
    return {x:a[0]+(b[0]-a[0])*t,y:a[2]+(b[2]-a[2])*t+.02};
  };
  // HVTTURN2: exact edges of the rendered ribbons; no overlapping asphalt.
  const edge=(way,side,inset=0)=>({pts:hvtFrames(way).map(f=>[f.x+f.nx*side*(way.w/2-inset),f.z+f.nz*side*(way.w/2-inset),f.y])});
  const el=edge(east,-1),er=edge(east,1),wl=edge(west,1),wr=edge(west,-1);
  const asphaltLeft=edge(west,-1,.42),asphaltRight=edge(east,-1,.42); // removed kerb footprint belongs to the new slab
  const section = z => {
    const e = at(east, z), w = at(west, z);
    if (!e || !w) return null; // HVTTURN2: guard endpoints outside the surveyed span.
    const l=at(wl,z),r=at(er,z),gl=at(wr,z),gr=at(el,z),sl=at(asphaltLeft,z),sr=at(asphaltRight,z);
    return { east:e.x,west:w.x,y:(e.y+w.y)/2,left:l?.x??w.x-west.w/2,right:r?.x??e.x+east.w/2,
      gapLeft:gl?.x??w.x+west.w/2,gapRight:gr?.x??e.x-east.w/2,gapLeftY:gl?.y??w.y,gapRightY:gr?.y??e.y,
      slabLeft:sl?.x??w.x+west.w/2-.42,slabRight:sr?.x??e.x-east.w/2+.42,slabLeftY:sl?.y??w.y,slabRightY:sr?.y??e.y };
  };
  plan.section=section;hvtJoins(plan);hvtWalls(plan);hvtFloors(plan);return plan;
}
const guardedDecks=new WeakSet();
export function hvtGuardDecks(decks){
  const plan=hvtCollisionPlan(decks?.hvtEnd);
  if(!plan||guardedDecks.has(decks))return;
  const original=decks.crossesParapet.bind(decks);
  decks.crossesParapet=(...args)=>hvtSweep(plan,...args)||original(...args);
  const height=decks.yAt.bind(decks);
  decks.yAt=(x,z,ref)=>Math.max(height(x,z,ref),hvtSurface(plan,x,z,ref)); // actual rendered triangles close curved segment seams
  plan.supportAt=decks.yAt;
  guardedDecks.add(decks);
}

// HVTTURN2: the centre-line distance index can miss wedges at curved segment
// joins. Use exactly the rendered asphalt triangles as the local fallback.
function hvtFloors(plan){
  const grid=new Map();
  const tri=(a,b,c)=>{const t={a,b,c};for(let x=Math.floor(Math.min(a[0],b[0],c[0])/16);x<=Math.floor(Math.max(a[0],b[0],c[0])/16);x++)for(let z=Math.floor(Math.min(a[2],b[2],c[2])/16);z<=Math.floor(Math.max(a[2],b[2],c[2])/16);z++){const k=x+','+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(t);}};
  const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
  for(const way of [plan.east,plan.west,...plan.joinRamps]){const frames=hvtFrames(way),half=way.w/2-.42,p=(f,side)=>[f.x+f.nx*half*side,f.y+.02,f.z+f.nz*half*side];for(let i=1;i<frames.length;i++){const a=frames[i-1],b=frames[i];if(way.kind==='ramp'&&!plan.joinCentres.some(c=>Math.min(Math.hypot(a.x-c.x,a.z-c.z),Math.hypot(b.x-c.x,b.z-c.z))<12))continue;quad(p(a,-1),p(a,1),p(b,1),p(b,-1));}}
  for(const t of plan.joinTriangles)tri(...t);
  for(let z=plan.north;z<plan.south;z++){const a=plan.section(z),b=plan.section(z+1);quad([a.slabLeft,a.slabLeftY,z],[a.slabRight,a.slabRightY,z],[b.slabRight,b.slabRightY,z+1],[b.slabLeft,b.slabLeftY,z+1]);}
  plan.floorGrid=grid;
}

// The two surveyed centre lines meet, but their independently framed ribbon
// ends leave a triangular void. Subtract the existing asphalt in plan view,
// so each emitted fill triangle has one surface and no z-fighting.
function hvtJoins(plan){
  const cross=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
  const clip=(poly,a,b,inside)=>{const out=[];for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],dp=cross(a,b,p),dq=cross(a,b,q),ip=inside?dp>=-1e-9:dp<=1e-9,iq=inside?dq>=-1e-9:dq<=1e-9;if(ip)out.push(p);if(ip!==iq){const t=dp/(dp-dq);out.push(p.map((v,k)=>v+(q[k]-v)*t));}}return out;};
  const subtract=(poly,tri)=>{if(cross(...tri)<0)tri=[tri[0],tri[2],tri[1]];let rest=poly;const pieces=[];for(let i=0;i<3&&rest.length>=3;i++){const a=tri[i],b=tri[(i+1)%3],outside=clip(rest,a,b,false);if(outside.length>=3)pieces.push(outside);rest=clip(rest,a,b,true);}return pieces;};
  const point=(f,half,side)=>[f.x+f.nx*half*side,f.y+.02,f.z+f.nz*half*side];
  const triangles=[],walls=[],ramps=[],centres=[];
  for(const way of [plan.east,plan.west])for(const index of [0,way.pts.length-1]){
    const f=hvtFrames(way)[index];if(f.z<plan.barrier)continue;
    for(const ramp of BRIDGE_WAYS.filter(w=>w.kind==='ramp'))for(const ri of [0,ramp.pts.length-1]){
      const g=hvtFrames(ramp)[ri];if(Math.hypot(f.x-g.x,f.z-g.z,f.y-g.y)>.01)continue;
      ramps.push(ramp);centres.push(f);const match=f.nx*g.nx+f.nz*g.nz>=0?1:-1;
      const pts=[point(f,way.w/2-.42,-1),point(f,way.w/2-.42,1),point(g,ramp.w/2-.42,-1),point(g,ramp.w/2-.42,1)].sort((a,b)=>a[0]-b[0]||a[2]-b[2]);
      const half=p=>{const out=[];for(const q of p){while(out.length>1&&cross(out.at(-2),out.at(-1),q)<=0)out.pop();out.push(q);}return out;};
      const lo=half(pts),hi=half(pts.slice().reverse()),hull=[...lo.slice(0,-1),...hi.slice(0,-1)];let polygons=[hull];
      for(const source of [way,ramp]){const frames=hvtFrames(source);for(let i=1;i<frames.length;i++){if(Math.min(Math.hypot(frames[i].x-f.x,frames[i].z-f.z),Math.hypot(frames[i-1].x-f.x,frames[i-1].z-f.z))>15)continue;const a=point(frames[i-1],source.w/2-.42,-1),b=point(frames[i-1],source.w/2-.42,1),c=point(frames[i],source.w/2-.42,1),d=point(frames[i],source.w/2-.42,-1);for(const t of [[a,b,c],[a,c,d]])polygons=polygons.flatMap(p=>subtract(p,t));}}
      for(const poly of polygons)for(let i=1;i<poly.length-1;i++)if(Math.abs(cross(poly[0],poly[i],poly[i+1]))>1e-7)triangles.push([poly[0],poly[i],poly[i+1]]);
      for(const side of [-1,1]){const a=point(f,way.w/2-.21,side),b=point(g,ramp.w/2-.21,side*match);walls.push({a:{x:a[0],y:a[1],z:a[2]},b:{x:b[0],y:b[1],z:b[2]},half:.21,kind:'join'});}
    }
  }
  plan.joinTriangles=triangles;plan.joinWalls=walls;plan.joinRamps=ramps;plan.joinCentres=centres;
}
export function hvtSurface(plan,x,z,ref){
  let best=-Infinity;
  for(const {a,b,c} of plan?.floorGrid?.get(Math.floor(x/16)+','+Math.floor(z/16))??[]){
    const bx=b[0]-a[0],bz=b[2]-a[2],cx=c[0]-a[0],cz=c[2]-a[2],den=bx*cz-bz*cx;if(Math.abs(den)<1e-10)continue;
    const dx=x-a[0],dz=z-a[2],u=(dx*cz-dz*cx)/den,v=(bx*dz-bz*dx)/den;
    if(u< -1e-7||v< -1e-7||u+v>1+1e-7)continue;
    const y=a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);if(y<=ref+1.2&&y>best)best=y;
  }
  return best;
}

// HVTTURN2: colliders use the SAME sampled ribbon frames as the visible parapets.
// The 42 cm concrete foot and rail form a continuous capsule, including end caps.
export function hvtFrames(way) {
  return way.pts.map((p,i)=>{const a=way.pts[Math.max(0,i-1)],b=way.pts[Math.min(way.pts.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;return {x:p[0],z:p[1],y:p[2],nx:-dz/l,nz:dx/l};});
}
function wallPoint(w,x,z){const dx=w.b.x-w.a.x,dz=w.b.z-w.a.z,t=Math.max(0,Math.min(1,((x-w.a.x)*dx+(z-w.a.z)*dz)/(dx*dx+dz*dz||1)));return {x:w.a.x+dx*t,z:w.a.z+dz*t,y:w.a.y+(w.b.y-w.a.y)*t};}
function wallDistance(w,x,z){const q=wallPoint(w,x,z);return Math.hypot(x-q.x,z-q.z);}
function candidates(plan,x0,z0,x1=x0,z1=z0,r=3){
  if(!plan?.wallGrid)return [];
  const out=new Set();for(let x=Math.floor((Math.min(x0,x1)-r)/16);x<=Math.floor((Math.max(x0,x1)+r)/16);x++)for(let z=Math.floor((Math.min(z0,z1)-r)/16);z<=Math.floor((Math.max(z0,z1)+r)/16);z++)for(const w of plan.wallGrid.get(x+','+z)??[])out.add(w);return out;
}
function sameLevel(w,x,z,y){const q=wallPoint(w,x,z);return Number.isFinite(y)&&y>=q.y-1.2&&y<=q.y+1.5;}
export function hvtWalls(plan){
  const walls=[...plan.joinWalls],grid=new Map();
  for(const way of [plan.east,plan.west,...plan.joinRamps])for(const side of [-1,1]){
    const frames=hvtFrames(way),runs=side===-1&&way.kind==='span'?hvtRailRuns(frames,plan):[frames];
    for(const run of runs)for(let i=1;i<run.length;i++){
      if(way.kind==='ramp'&&!plan.joinCentres.some(c=>Math.min(Math.hypot(run[i].x-c.x,run[i].z-c.z),Math.hypot(run[i-1].x-c.x,run[i-1].z-c.z))<12))continue;
      const point=f=>({x:f.x+f.nx*side*(way.w/2-.21),z:f.z+f.nz*side*(way.w/2-.21),y:f.y+.02});
      walls.push({a:point(run[i-1]),b:point(run[i]),half:.21,kind:side===-1&&way.kind==='span'?'median':'outer'});
    }
  }
  for(const z of [plan.south,plan.north]){const s=plan.section(z);walls.push({a:{x:s.gapLeft,z,y:s.y},b:{x:s.gapRight,z,y:s.y},half:.25,kind:'median-tip'});}
  const s=plan.section(plan.barrier);
  walls.push({a:{x:s.left-.25,z:plan.barrier,y:s.y},b:{x:s.right+.25,z:plan.barrier,y:s.y},half:.3,kind:'end'});
  for(const w of walls)for(let x=Math.floor((Math.min(w.a.x,w.b.x)-.4)/16);x<=Math.floor((Math.max(w.a.x,w.b.x)+.4)/16);x++)for(let z=Math.floor((Math.min(w.a.z,w.b.z)-.4)/16);z<=Math.floor((Math.max(w.a.z,w.b.z)+.4)/16);z++){const k=x+','+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(w);}
  plan.walls=walls;plan.wallGrid=grid;
}
export function hvtSweep(plan,x0,z0,x1,z1,y,r=0){
  for(const w of candidates(plan,x0,z0,x1,z1)){
    if(!sameLevel(w,x0,z0,y))continue;
    const d0=wallDistance(w,x0,z0),d1=wallDistance(w,x1,z1),limit=w.half+r;
    if(d1<limit-1e-7&&d1<d0-1e-7)return true; // allow a body already touching a rail to back away
    const dx=x1-x0,dz=z1-z0,ex=w.b.x-w.a.x,ez=w.b.z-w.a.z,den=dx*ez-dz*ex;
    if(Math.abs(den)>1e-10){const ax=w.a.x-x0,az=w.a.z-z0,t=(ax*ez-az*ex)/den,u=(ax*dz-az*dx)/den;if(t>=0&&t<=1&&u>=0&&u<=1)return true;}
    const move={a:{x:x0,z:z0,y},b:{x:x1,z:z1,y}};
    if(d0>=limit&&Math.min(wallDistance(move,w.a.x,w.a.z),wallDistance(move,w.b.x,w.b.z))<limit-1e-7)return true;
  }
  return false;
}
export function hvtPushOut(plan,p,r=.45){
  // The car's 2.6 m wheelbase and body corners must stay inside the visible rail.
  const radius=r>=1.2?2.35:r;let moved=false;
  for(let pass=0;pass<3;pass++)for(const w of candidates(plan,p.x,p.z)){
    if(!sameLevel(w,p.x,p.z,p.y))continue;
    const q=wallPoint(w,p.x,p.z),dx=p.x-q.x,dz=p.z-q.z,d=Math.hypot(dx,dz),limit=w.half+radius+.002;
    if(d>=limit)continue;
    let nx=dx/(d||1),nz=dz/(d||1);
    if(d<1e-7){const s=plan.section(p.z);nx=p.x<(s.east+s.west)/2?1:-1;nz=0;if(w.kind==='end'||w.kind==='median-tip'){nx=0;nz=w.kind==='median-tip'&&w.a.z===plan.south?-1:1;}}
    p.x=q.x+nx*limit;p.z=q.z+nz*limit;moved=true;
  }
  return moved;
}

// HVTTURN2: remember deck membership per body, never lift ground-road users.
const deckStates=new WeakMap();
export function hvtRemember(plan,p){
  if(!plan||!Number.isFinite(p.y))return;
  const y=hvtSurface(plan,p.x,p.z,p.y);
  if(p.z>=plan.barrier&&Number.isFinite(y)&&Math.abs(p.y-y)<.35)deckStates.set(p,{x:p.x,z:p.z,y:p.y});
}
export function hvtRecoverBody(plan,p){
  const last=deckStates.get(p);if(!last||!plan)return false;
  if(Math.hypot(p.x-last.x,p.z-last.z)>12){deckStates.delete(p);return false;}
  const y=plan.supportAt?.(p.x,p.z,last.y)??hvtSurface(plan,p.x,p.z,last.y);
  if(Number.isFinite(y)&&y>=last.y-1.2&&p.y>=y-.6&&p.z>=plan.barrier-.4)return false;
  const z=plan.south-5,q=plan.section(z);Object.assign(p,{x:q.west,z,y:q.y});deckStates.delete(p);return true;
}

export function hvtRescueFrame(plan,ctx){
  const state=ctx?.pState;if(!state)return false;
  const v=state.mounted,p=v?.pos??state.pos;
  const rescued=hvtRecoverBody(plan,p);
  if(rescued){
    state.pos.copy?state.pos.copy(p):Object.assign(state.pos,p);state.yaw=0;state.vy=0;state.onGround=true;
    if(v){v.heading=0;v.vel=0;v.heave=0;v.pitch=0;v.lean=0;for(const k of ['heave','heaveVel','pitch','pitchVel','lean','leanVel','yawRate','roll','slip','bump','_hF','_hR','_plane'])if(v.feel)v.feel[k]=0;if(v.feel){v.feel._hasRoad=false;v.feel._hasPlane=false;}v.mesh?.position.copy(p);v.mesh?.rotation.set(0,0,0);}
    ctx.player?.group.position.copy(p);if(ctx.cam){ctx.cam.yaw=Math.PI;ctx.cam.snap=true;}
  }
  hvtRemember(plan,p);return rescued;
}
