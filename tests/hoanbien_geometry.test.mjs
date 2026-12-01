import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

export const ROOT = path.resolve(process.env.HOANBIEN_ROOT || fileURLToPath(new URL('../',import.meta.url)));
export const production = name => import(pathToFileURL(path.join(ROOT,name)).href);
await production('tests/net/register.mjs');
export const close = (a,b,e=.00002) => Math.abs(a-b)<=e;
export function edgeDistance(p,ring) {
  return Math.min(...ring.map((a,i)=>{const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz);}));
}
export function roadDistance(p,line) {
  return Math.min(...line.slice(1).map((b,i)=>edgeDistance(p,[line[i],b])));
}
export function inRing(p,P) {let yes=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[j],b=P[i];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
function crosses(a,b,c,d) {
  const side=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  return side(a,b,c)*side(a,b,d)<-1e-9&&side(c,d,a)*side(c,d,b)<-1e-9;
}
export function recorder() {return {image:null,createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),putImageData(image){this.image=image;}};}
let pendingFixture;
export function fixture() {return pendingFixture ||= (async()=>{
  const [THREE,index,kit,terrain,bridges,registry,map] = await Promise.all(['lib/three.module.js','js/lm/index.js','js/lm/kit.js','js/terrain.js','js/bridges.js','js/lm/registry.js','js/mapdata.js'].map(production));
  const scene=new THREE.Scene(),world={lmMasses:[],facadeMats:[],roadNet:null,decks:bridges.makeDeckIndex([])},colliders=[],solids=[];
  const deps={world,LAND_H:2,groundHeightNoDeck:terrain.groundHeightNoDeck,colliders,lmSolids:solids,
    lmSolid(ring,key){solids.push({ring,key});},addCollider(x,z,r){colliders.push({x,z,r});},veg:{plant(){}}};
  kit.initKit(world);
  if(!registry.lmActiveList().some(([name])=>name==='hoanbien')) {
    // Probe the *existing* BASE publication and its real WLAKE ground. There is
    // no empty stand-in builder, missing-file import, skip or import-error red.
    const log=console.info;console.info=()=>{};let state;
    try{state=await index.buildProcLandmarks(scene,deps);state.releaseIdle?.();await state.done;}finally{console.info=log;}
    // Execute the existing WLAKE geometry source exactly as CIFIX83 does. A
    // browser import of daynight/assets would start Meshopt workers in Node.
    const bindings={THREE,...terrain,NIGHT_U:{value:0},TIER:+process.env.HP_TIER||3,document};
    const waterSource=fs.readFileSync(path.join(ROOT,'js/water.js'),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/\bexport /g,'');
    const makeLakeBandGeometry=Function(...Object.keys(bindings),waterSource+'\nreturn makeLakeBandGeometry;')(...Object.values(bindings));
    // Use the same overlapping-lake groups as world.js: clipping to An Bien
    // alone can cut a neighbouring fullLakeSD contour at the patch boundary.
    const groups=[];
    for(const lake of [...terrain.WATER_MP,...terrain.WATER_LAKE_IDX.map(i=>terrain.WATER[i])]) {
      let g={lakes:[lake],box:lake.pts.reduce((b,[x,z])=>[Math.min(b[0],x-18),Math.max(b[1],x+18),Math.min(b[2],z-18),Math.max(b[3],z+18)],[Infinity,-Infinity,Infinity,-Infinity])};
      for(let i=0;i<groups.length;){const other=groups[i],a=g.box,b=other.box;if(a[0]>b[1]||b[0]>a[1]||a[2]>b[3]||b[2]>a[3]){i++;continue;}g={lakes:[...g.lakes,...other.lakes],box:[Math.min(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.max(a[3],b[3])]};groups.splice(i,1);i=0;}groups.push(g);
    }
    const group=groups.find(g=>g.lakes.some(w=>w.id==='r18133682'));
    scene.add(new THREE.Mesh(makeLakeBandGeometry(group.lakes),new THREE.MeshLambertMaterial()));
    return {THREE,index,kit,terrain,bridges,registry,map,scene,world,state,existing:true};
  }
  const module=await production('js/lm/'+registry.LM_MODULES.hoanbien),site=await production('js/lm/hoanbien_site.js');
  const context=index.makeCtx('hoanbien',index.TARGETS.hoanbien,deps,scene),saved=new Map();
  for(const name of ['setTimeout','setInterval','requestAnimationFrame','requestIdleCallback']){saved.set(name,globalThis[name]);globalThis[name]=()=>{throw Error('per-frame work in promenade '+name);};}
  let info;try{info=module.default.build(context.k);}finally{for(const [name,value]of saved)globalThis[name]=value;}
  for(const t of context.pend.terraces)world.decks.addTerrace(t);
  for(const B of context.pend.builders){const saved=new Map([...B.bufs].map(([key,b])=>[key,{...b}]));B.flush(scene,'lmp_hoanbien');B.bufs=saved;}
  const foot=await production('js/foot_surface.js');
  return {THREE,index,kit,terrain,bridges,registry,map,scene,world,...context,info,module,site,foot,plan:site.planHoanbien()};
})();}
export function requirePromenade(c) {
  assert.ok(c.scene.children.some(o=>o.name.startsWith('lmp_hoanbien_')),'existing world must publish a Ho An Bien promenade, not just WLAKE ground');
  return c;
}
export const buffers=c=>c.pend.builders.flatMap(B=>[...B.bufs.values()].filter(b=>b.i.length));
export function partVertices(c,id) {
  const part=c.info.parts.find(p=>p.id===id);assert.ok(part,'published feature '+id);
  const B=c.pend.builders[0],out=[];
  for(const r of part.ranges){const b=B.bufs.get(r.key);for(const i of new Set(b.i.slice(r.from,r.to)))out.push({p:b.p.slice(i*3,i*3+3),n:b.n.slice(i*3,i*3+3),c:b.c.slice(i*3,i*3+3),uv:b.u.slice(i*2,i*2+2)});}
  return out;
}
export function checkRaster(image) {
  let granite=0,brick=0,dark=0;const colors=new Set(),{data,width,height}=image;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=(y*width+x)*4,r=data[i],g=data[i+1],b=data[i+2];assert.equal(data[i+3],255);
    if(x<width/2){if(Math.abs(r-g)<8&&Math.abs(g-b)<8&&r>155)granite++;if(r<120)dark++;}else if(r>g*1.3&&g>b*1.15)brick++;
    colors.add(r+','+g+','+b);
  }
  assert.ok(granite>width*height*.2,'granite checker pixels');assert.ok(dark>width*height*.05,'dark granite rectangular insets');
  assert.ok(brick>width*height*.3,'red/brown brick pixels');assert.ok(colors.size>80,'seeded grain, not uniform painted quads');
}
export function checkUmbrella(vertices,center) {
  const crown=vertices.filter(v=>v.p[1]>=4.0999),radius=Math.max(...crown.map(v=>Math.hypot(v.p[0]-center[0],v.p[2]-center[1])));
  const lo=Math.min(...crown.map(v=>v.p[1])),hi=Math.max(...crown.map(v=>v.p[1]));
  assert.ok(2*radius/(hi-lo)>=2,'umbrella crown is wide and shallow');
  const underside=crown.filter(v=>v.n[1]<-.7);assert.ok(underside.length>=6,'actual flat underside geometry');
  assert.ok(underside.filter(v=>Math.abs(v.p[1]-4.1)<.1).length/underside.length>=.6,'umbrella underside must be flat, not stacked balls');
}
export function checkGlobe(vertices) {
  const white=vertices.filter(v=>v.c.every(x=>x>.6));
  assert.ok(white.length>=24,'one white globe per dark post');
  const min=Math.min(...white.map(v=>v.p[1])),max=Math.max(...white.map(v=>v.p[1]));
  assert.ok(Math.abs(max-min-.42)<.02,'globe diameter .42m');assert.ok(Math.abs(max-5.70)<.02,'pole and globe height 3.35m above paving');
}
export function checkBicycle(vertices) {
  assert.ok(vertices.length>=40,'recognizable bicycle geometry, including both wheels');
  assert.ok(vertices.every(v=>Math.abs(v.p[1]-2.127)<.00002),'paint has actual ranked road support + .009m');
}
export function checkWalk(c) {
  const height=[];let samples=0;
  for(const cell of c.plan.cells) {
    const a=cell.ring[0],b=cell.ring[1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),landA=cell.ring[3],landB=cell.ring[2];
    for(let s=0;s<=L+.00001;s+=.25){const t=Math.min(1,s/L),edge=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],land=[landA[0]+(landB[0]-landA[0])*t,landA[1]+(landB[1]-landA[1])*t],w=Math.hypot(land[0]-edge[0],land[1]-edge[1]);
      assert.ok(w>=1.5+.4,'at least 1.5m clear along every bay');
      for(const d of [.65,1.25,1.85]){
        const p=[edge[0]+(land[0]-edge[0])*d/w,edge[1]+(land[1]-edge[1])*d/w],y=c.world.decks.yAt(...p,2.35);
        assert.ok(Number.isFinite(y),'installed terrace supports every approach');
        const ground=c.terrain.groundHeightNoDeck(...p),foot=c.foot.footSurfaceLevel({ground,deck:y,terrain:ground});
        assert.ok(Math.abs(foot-y)<=.02,'actual foot query matches the visible paving within .02m');
        assert.ok(c.terrain.fullLakeSD(...p)>0,'no water intrusion');
        for(const q of c.pend.solids)assert.ok(!inRing(p,q.ring)&&edgeDistance(p,q.ring)>=.35-.0001,'capsule passes every bay without a full-site blocker');
        for(const [x,z,r]of c.pend.colliders)assert.ok(Math.hypot(x-p[0],z-p[1])>=r+.35,'capsule avoids posts and trunks');
        if(d===1.25)height.push(y);samples++;
      }
    }
  }
  assert.ok(height.slice(1).every((y,i)=>Math.abs(y-height[i])<=.20),'no unsupported step over .20m');
  assert.ok(samples>2500,'all bays sampled at .25m');return samples;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  if(!process.env.HOANBIEN_TIER_CHILD) {
    for(const tier of [0,1,2,3])test('Ho An Bien geometry/pixels/support T'+tier,()=>{
      const env={...process.env,HP_TIER:String(tier),HOANBIEN_TIER_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
      const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{cwd:ROOT,env,encoding:'utf8',timeout:60000,maxBuffer:4<<20});assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
    });
  } else {
    test('lake/island identity and serializable narrow preclaim exclude water and roads',async()=>{
      const c=requirePromenade(await fixture()),lake=c.map.WATER_MP.find(w=>w.id==='r18133682');
      assert.equal(createHash('sha256').update(JSON.stringify(lake)).digest('hex'),'36ad40f3f9c2ad05db65416bbf463043786402474c03d6f39388b1f1f52e4f13');
      assert.deepEqual(c.site.HOANBIEN_SITE,c.index.TARGETS.hoanbien.site);assert.deepEqual(c.plan,JSON.parse(JSON.stringify(c.plan)));
      assert.ok(c.plan.site.length>20,'follows shoreline, not a bounding box');
      const P=c.plan.site;for(let i=0;i<P.length;i++)for(let j=i+2;j<P.length;j++)if(!(i===0&&j===P.length-1))assert.ok(!crosses(P[i],P[(i+1)%P.length],P[j],P[(j+1)%P.length]),'simple preclaim has no crossing edges');
      for(const cell of c.plan.cells)for(let u=0;u<=1;u+=.1)for(let v=0;v<=1;v+=.1){const [a,b,d,e]=cell.ring,p=[(a[0]*(1-u)+b[0]*u)*(1-v)+(e[0]*(1-u)+d[0]*u)*v,(a[1]*(1-u)+b[1]*u)*(1-v)+(e[1]*(1-u)+d[1]*u)*v];
        assert.ok(c.terrain.fullLakeSD(...p)>=0,'entire site dry');
        for(const road of c.map.ROADS_DT.filter(r=>[1006038361,1006038362].includes(r.id)))assert.ok(roadDistance(p,road.pts)>=2.75,'no road intrusion');
      }
    });
    test('published buffers have valid indices, unit normals, six calls and no duplicate faces',async()=>{
      const c=requirePromenade(await fixture()),seen=new Set();let tris=0;
      for(const b of buffers(c)){tris+=b.i.length/3;for(const a of [b.p,b.n,b.c,b.u])assert.ok(a.every(Number.isFinite));
        for(let i=0;i<b.n.length;i+=3)assert.ok(Math.abs(Math.hypot(...b.n.slice(i,i+3))-1)<.0001);
        for(const i of b.i)assert.ok(Number.isInteger(i)&&i>=0&&i<b.p.length/3);
        for(let i=0;i<b.i.length;i+=3){const key=b.i.slice(i,i+3).map(j=>b.p.slice(j*3,j*3+3).map(x=>x.toFixed(4)).join(',')).sort().join('|');assert.ok(!seen.has(key),'no coincident triangle faces');seen.add(key);}
      }
      assert.ok(tris<=(+process.env.HP_TIER<=1?5000:14000));assert.ok(tris>3000);assert.equal(buffers(c).length,6);assert.equal(c.pend.plants.length,0,'all installed plants charged as merged geometry');
    });
    test('cream piers, continuous volumetric top rail and open nested arches retain measured scale',async()=>{
      const c=requirePromenade(await fixture());assert.equal(c.plan.bays.length,96);assert.equal(c.plan.piers.length,97);assert.ok(Math.abs(c.plan.pitch-2.8)<.28);
      for(const pier of c.plan.piers){const v=partVertices(c,pier.id),ys=v.map(v=>v.p[1]);assert.ok(Math.abs(Math.max(...ys)-Math.min(...ys)-1.15)<.001);}
      const {drawHoanbienRail}=await production('js/lm/hoanbien_materials.js'),g=recorder();drawHoanbienRail(g,512,256);
      const open=g.image.data.filter((_,i)=>i%4===3).filter(v=>v===0).length/(512*256);assert.ok(open>=.6,'water remains visible through rail');
      const rail=c.pend.builders[0].custom.get('hoanbien_rail').m;assert.equal(rail.transparent,false);assert.equal(rail.depthWrite,true);assert.ok(rail.alphaTest>=.5);
      assert.ok(partVertices(c,'top_and_lower_rail').some(v=>v.n[1]>.9),'top rail is a volume');
      for(const bay of c.plan.bays){const a=bay.path[0],b=bay.path[1],p=[(a[0]+b[0])/2,(a[1]+b[1])/2];assert.ok(c.pend.solids.some(q=>inRing(p,q.ring)||edgeDistance(p,q.ring)<.0001),'thin rail solids block crossing into the lake');}
    });
    test('actual paving pixels contain granite/insets and brick, seeded grain and metre UVs',async()=>{
      const c=requirePromenade(await fixture()),{drawHoanbienPaving}=await production('js/lm/hoanbien_materials.js'),a=recorder(),b=recorder(),d=recorder();
      drawHoanbienPaving(a,512,256,1411);drawHoanbienPaving(b,512,256,1411);drawHoanbienPaving(d,512,256,1412);checkRaster(a.image);assert.deepEqual(a.image.data,b.image.data);assert.notDeepEqual(a.image.data,d.image.data);
      for(const [name,scale]of [['hoanbien_granite',3.2],['hoanbien_brick',2.88]]){const b=buffers(c).find(b=>b.mk===name);assert.ok(b?.i.length>100);for(let i=0;i<b.p.length/3;i++){assert.ok(close(b.u[i*2],b.p[i*3]/scale));assert.ok(close(b.u[i*2+1],-b.p[i*3+2]/scale));}}
      const textures=new Set([...c.pend.builders[0].custom.values()].map(o=>o.m.map)),bytes=[...textures].reduce((n,t)=>n+t.image.width*t.image.height*4*4/3,0);
      assert.ok([...textures].every(t=>t.colorSpace===c.THREE.SRGBColorSpace));assert.ok(bytes<=(+process.env.HP_TIER<=1?4:12)*1024*1024);
      assert.ok(c.plan.cells.some(c=>c.brick&&c.lawn));assert.ok(c.plan.cells.some(c=>c.crossing&&!c.lawn));
      assert.ok(c.plan.treePits.length>=1,'granite has actual cut-out tree pits');
      for(const pit of c.plan.treePits){
        assert.ok(partVertices(c,pit.id).length>12);
        const cell=c.info.parts.find(p=>p.id===pit.cell);
        for(const r of cell.ranges){const b=c.pend.builders[0].bufs.get(r.key);if(b.mk!=='hoanbien_granite')continue;
          assert.ok(r.to>r.from,'pit surrounds a published granite face');
          for(let i=r.from;i<r.to;i+=3){const ps=b.i.slice(i,i+3).map(j=>b.p.slice(j*3,j*3+3)),center=[ps.reduce((n,p)=>n+p[0]/3,0),ps.reduce((n,p)=>n+p[2]/3,0)];assert.ok(!inRing(center,pit.outer),'no coplanar granite under soil pit');}
        }
      }
    });
    test('flat umbrella crowns, staked young trees, shrubs and pink oleander survive every tier',async()=>{
      const c=requirePromenade(await fixture());for(const kind of ['umbrella','young','shrub','oleander'])assert.ok(c.plan.plants.some(p=>p.kind===kind));
      for(const p of c.plan.plants){const v=partVertices(c,p.id);assert.ok(v.length>20);if(p.kind==='umbrella')checkUmbrella(v,p.point);
        if(p.kind==='young'){assert.equal(p.stakes,3);assert.ok(v.some(v=>v.p[1]>7.3),'tall tree form');}
        if(p.kind==='oleander'){assert.ok(v.some(v=>v.c[0]>v.c[1]*1.7&&v.c[2]>v.c[1]*1.1),'pink flowers in actual geometry');
          const leaves=v.filter(v=>v.c[1]>v.c[0]*1.6&&v.c[1]>v.c[2]*1.5);assert.ok(leaves.length>=16,'long narrow green leaves');
          for(let i=0;i<leaves.length;i+=4){const q=leaves.slice(i,i+4).map(v=>v.p);assert.equal(q.length,4);const long=Math.hypot(...q[2].map((x,j)=>x-q[0][j])),short=Math.hypot(...q[3].map((x,j)=>x-q[1][j]));assert.ok(long/short>=4,'actual oleander leaf length/width >= 4');}}
        for(const old of c.plan.retainedTrees)assert.ok(Math.hypot(p.point[0]-old[0],p.point[1]-old[1])>=5,'new trunks outside retained crowns');
      }
    });
    test('one white globe per fluted post; taller silver lamps; original bicycle and arrow on supported road',async()=>{
      const c=requirePromenade(await fixture());for(const p of c.plan.lamps)checkGlobe(partVertices(c,p.id));
      for(const p of c.plan.roadLamps)assert.ok(Math.max(...partVertices(c,p.id).map(v=>v.p[1]))>9,'road lamp taller than globe post');
      checkBicycle(partVertices(c,'paint_bicycle'));assert.ok(partVertices(c,'paint_arrow').length>=7);
      for(const mark of c.plan.markings){assert.ok(mark.direction[1]>.99,'existing southbound lane direction');for(const v of partVertices(c,'paint_'+mark.id))assert.ok(roadDistance([v.p[0],v.p[2]],c.map.ROADS_DT.find(r=>r.id===1006038361).pts)<=2.75);}
      let lights=0;c.scene.traverse(o=>{if(o.isLight)lights++;});assert.equal(lights,0);assert.deepEqual(c.world.facadeMats,[c.pend.builders[0].custom.get('hoanbien_brick').m],'ART 6(c): only brick uses the existing day/night material controller');
    });
    test('every bay and both approaches have terrace support and .35m capsule clearance',async()=>{const c=requirePromenade(await fixture());console.log('HOANBIEN_WALK samples='+checkWalk(c));});
  }
}
