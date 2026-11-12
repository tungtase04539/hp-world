import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {LM_BUDGETS} from '../../js/lm/registry.js';

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const SELF=fileURLToPath(import.meta.url);
const PITCHED=new Set([1019670890,1390922496,1019670900,1019670901,1390922501,1019670899]);
const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');

function inside(x,z,ring){
  let yes=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }
  return yes;
}
function edgeAt(x,z,ring){
  let best={distance:Infinity};
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    if(len<1e-6)continue;
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(len*len)));
    const distance=Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
    let nx=-dz/len,nz=dx/len;
    if(!inside((a[0]+b[0])/2+nx*.05,(a[1]+b[1])/2+nz*.05,ring)){nx=-nx;nz=-nz;}
    if(distance<best.distance)best={distance,nx,nz};
  }
  return best;
}
function area(ring){return Math.abs(ring.reduce((sum,a,i)=>{const b=ring[(i+1)%ring.length];return sum+a[0]*b[1]-b[0]*a[1];},0)/2);}

async function probe(){
  // Same Node loader and real context/Builder as NX126, with only the world
  // queues needed by this producer. No dependency on the NX126 test itself.
  await import('../net/register.mjs');
  const THREE=await import('three');
  const {makeCtx}=await import('../../js/lm/index.js');
  const {groundHeightNoDeck}=await import('../../js/terrain.js');
  const mod=await import('../../js/lm/bvviettiep.js');
  const tier=Number(process.env.HP_TIER);
  function run(){
    const world={lmMasses:[],facadeMats:[],roadNet:null};
    const {k,pend}=makeCtx('bvviettiep',{key:'bvviettiep',title:'BV Hữu nghị Việt Tiệp'},
      {world,LAND_H:2,groundHeightNoDeck},null);
    const info=mod.build(k);
    return {k,pend,info};
  }
  const a=run(),b=run(),buffers=a.pend.builders.flatMap(B=>[...B.bufs]);
  const geometry=r=>r.pend.builders.flatMap(B=>[...B.bufs]);
  const triangles=[];
  let tris=0,calls=0;
  for(const [,buf] of buffers){
    if(!buf.i.length)continue;
    calls++;tris+=buf.i.length/3;
    for(let i=0;i<buf.i.length;i+=3){
      const vertices=buf.i.slice(i,i+3).map(index=>new THREE.Vector3(...buf.p.slice(index*3,index*3+3)));
      const normal=new THREE.Vector3().subVectors(vertices[1],vertices[0]).cross(new THREE.Vector3().subVectors(vertices[2],vertices[0])).normalize();
      triangles.push({vertices,normal});
    }
  }
  const site=a.k.poly,cx=(Math.min(...site.map(p=>p[0]))+Math.max(...site.map(p=>p[0])))/2,
    cz=(Math.min(...site.map(p=>p[1]))+Math.max(...site.map(p=>p[1])))/2;
  const elevation=35*Math.PI/180,yaw=1.15,distance=110;
  const camera=new THREE.Vector3(cx+Math.sin(yaw)*distance*Math.cos(elevation),2+distance*Math.sin(elevation),cz+Math.cos(yaw)*distance*Math.cos(elevation));
  const ray=new THREE.Ray(),target=new THREE.Vector3(),hit=new THREE.Vector3();
  const parts=[];
  for(const part of a.info.parts){
    if(PITCHED.has(part.id)||area(part.ring)<400)continue;
    const ring=part.ring,roof=a.k.baseAt(ring)+part.h,bands=new Map();
    let capHits=0,innerHits=0,rays=0,frontHits=0;
    const xmin=Math.min(...ring.map(p=>p[0])),xmax=Math.max(...ring.map(p=>p[0])),zmin=Math.min(...ring.map(p=>p[1])),zmax=Math.max(...ring.map(p=>p[1]));
    // A world-aligned 2 m plan grid projected from the same 110 m / 35 degree
    // camera. Keep only the nearest front-facing triangle in the WHOLE site,
    // then classify that hit in this part; other buildings cannot add bands.
    for(let x=Math.ceil(xmin/2)*2;x<=xmax;x+=2)for(let z=Math.ceil(zmin/2)*2;z<=zmax;z+=2){
      if(!inside(x,z,ring))continue;
      rays++;ray.set(camera,target.set(x,roof,z).sub(camera).normalize());
      let nearest=Infinity,point=null,normal=null;
      for(const tri of triangles){
        if(tri.normal.dot(ray.direction)>=-1e-8)continue;
        if(!ray.intersectTriangle(...tri.vertices,true,hit))continue;
        const d=hit.distanceToSquared(camera);
        if(d<nearest){nearest=d;point=hit.clone();normal=tri.normal;}
      }
      if(!point||!inside(point.x,point.z,ring))continue;
      frontHits++;
      const edge=edgeAt(point.x,point.z,ring),delta=point.y-roof;
      if(normal.y>.9&&edge.distance>=1.5&&delta>=-.1&&delta<=3.3){
        const band=Math.round(delta/.5);bands.set(band,(bands.get(band)||0)+1);
      }
      if(edge.distance<=1&&Math.abs(delta-.8)<=.15&&normal.y>.9)capHits++;
      if(edge.distance<=1&&delta>.05&&delta<.85&&Math.abs(normal.y)<.1&&normal.x*edge.nx+normal.z*edge.nz>.9)innerHits++;
    }
    parts.push({id:part.id,area:area(ring),roof,rays,frontHits,bands:[...bands].sort((a,b)=>a[0]-b[0]),capHits,innerHits});
  }
  console.log('NX209_PROBE '+JSON.stringify({tier,tris,calls,blocks:a.info.blocks,
    counted:a.info.trisBlocks+a.info.trisExtra,hash:sha(geometry(a)),secondHash:sha(geometry(b)),
    camera:camera.toArray(),distance,elevation:35,grid:2,parts}));
}

if(process.argv.includes('--probe'))await probe();
else{
  const results=new Map();
  function result(tier){
    if(!results.has(tier)){
      const r=spawnSync(process.execPath,[SELF,'--probe'],{cwd:ROOT,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:60000,maxBuffer:4<<20});
      assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
      const line=r.stdout.split('\n').find(s=>s.startsWith('NX209_PROBE '));
      assert.ok(line,'geometry probe completed');console.log(line);
      results.set(tier,JSON.parse(line.slice('NX209_PROBE '.length)));
    }
    return results.get(tier);
  }
  for(const tier of [3,1]){
    test(`NX209 T${tier}: front-facing 110 m roof rays see box and parapet in a large flat part`,()=>{
      const r=result(tier);
      assert.ok(r.parts.length>0,'large flat parts sampled');
      const layered=r.parts.filter(p=>p.bands.some(([b])=>b===0)&&p.bands.some(([b])=>b>=5&&b<=6));
      assert.ok(layered.length>0,'a single flat part must show roof and rooftop-box top in separate 0.5 m bands');
      assert.ok(layered.some(p=>p.capHits+p.innerHits>0),'the same part must show an up-facing roof+0.8 m cap or an inward parapet face');
    });
    test(`NX209 T${tier}: actual buffers fit the immutable NYAf triangles/calls`,()=>{
      const r=result(tier),budget=LM_BUDGETS.bvviettiep;
      assert.equal(r.tris,r.counted,'all new triangles pass through the producer counters');
      assert.ok(r.tris<=Math.min(budget[tier],5029),`${r.tris} exceeds T${tier} budget`);
      assert.ok(r.calls<=budget.calls,`${r.calls} exceeds mesh-call budget`);
    });
    test(`NX209 T${tier}: 25 blocks and byte-deterministic geometry`,()=>{
      const r=result(tier);assert.equal(r.blocks,25);assert.equal(r.hash,r.secondHash);
    });
  }
}
