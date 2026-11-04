import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import * as K from '../js/lm/kit.js';

async function chuaHash(){
  const {makeCtx,TARGETS}=await import('../js/lm/index.js');
  const terrain=await import('../js/terrain.js');
  const world={lmMasses:[],facadeMats:[],roadNet:null},scene={add(){}};
  const {k,pend}=makeCtx('chuahang',TARGETS.chuahang,{world,LAND_H:2,groundHeightNoDeck:terrain.groundHeightNoDeck,colliders:[],addCollider(){},lmSolid(){},lmSolids:[]},scene);
  await(await import('../js/lm/chuahang.js')).default.build(k);
  const hash=createHash('sha256');
  for(const B of pend.builders)for(const [key,b] of B.bufs){hash.update(key);for(const field of ['p','n','c','u','i','e'])hash.update(JSON.stringify(b[field]??[]));}
  return hash.digest('hex');
}

// Rasterize the union, not a sum of overlapping projected triangles.
function silhouette(B,axis){
  const triangles=[];let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
  for(const b of B.bufs.values())for(let j=0;j<b.i.length;j+=3){
    const t=b.i.slice(j,j+3).map(v=>[b.p[v*3+axis],b.p[v*3+1]]);triangles.push(t);
    for(const [x,y] of t){xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);}
  }
  const ppm=100,w=Math.ceil((xmax-xmin)*ppm)+2,h=Math.ceil((ymax-ymin)*ppm)+2,pixels=new Uint8Array(w*h);
  for(const tri of triangles){
    const t=tri.map(([x,y])=>[(x-xmin)*ppm,(y-ymin)*ppm]);
    const edge=(a,b,x,y)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);
    if(Math.abs(edge(t[0],t[1],...t[2]))<1e-8)continue;
    const x0=Math.floor(Math.min(...t.map(p=>p[0]))),x1=Math.ceil(Math.max(...t.map(p=>p[0])));
    const y0=Math.floor(Math.min(...t.map(p=>p[1]))),y1=Math.ceil(Math.max(...t.map(p=>p[1])));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const e=t.map((p,i)=>edge(p,t[(i+1)%3],x+.5,y+.5));
      if(e.every(v=>v>=0)||e.every(v=>v<=0))pixels[y*w+x]=1;
    }
  }
  return pixels.reduce((a,b)=>a+b,0)/ppm**2;
}

if(process.env.WORLD1_RIDGE_PROBE==='chua')console.log(await chuaHash());
else if(process.env.WORLD1_RIDGE_PROBE){
  const roof={R0:[-8,10,0],R1:[8,10,0],yr:10},B=new K.Builder(undefined,{night:{wash:.16,height:12}});
  if(K.ridgeDragonsSolid){K.ridgeDragonsSolid(B,roof,{width:3.6,height:1.8,y:.8});K.ridgeMoon(B,roof);}
  else K.ridgeDragons(B,roof,K.templeAtlas('WORLD1'),{width:3.6,height:1.8,y:.8});
  let triangles=0,lateral=0;for(const b of B.bufs.values()){triangles+=b.i.length/3;for(let i=2;i<b.p.length;i+=3)lateral=Math.max(lateral,Math.abs(b.p[i]));}
  console.log(JSON.stringify({triangles,lateral,front:silhouette(B,0),along:silhouette(B,2),buckets:[...B.bufs.keys()],chua:await chuaHash()}));
}else{
  test('solid ridge stays visible along its axis, inside the ridge, and within both tier budgets',()=>{
    const expectedChua={1:'c96449526bf51c8c609b9d23408097c23549d01d86c3665efaaacf1125ca2442',3:'2a161b5f4d3a9d7bfbf162a702e5664927d308a0ebd0a4c6a529413d52abccbb'};
    for(const tier of [1,3]){
      const row=JSON.parse(execFileSync(process.execPath,['--import','./tests/net/register.mjs','tests/world1_ridge_dragons.test.mjs'],{
        env:{...process.env,HP_TIER:String(tier),WORLD1_RIDGE_PROBE:'motif'},encoding:'utf8'}));
      assert.ok(row.front>0);assert.ok(row.along>=row.front*.25,JSON.stringify({tier,...row}));
      assert.ok(row.lateral<=.31+.15+1e-6);assert.ok(row.triangles<=(tier===3?2400:700));
      assert.deepEqual(row.buckets,['stucco|core'],'reuse the existing night material bucket');
      assert.equal(row.chua,expectedChua[tier],'all Chua Du Hang builder buffers remain identical');
    }
  });
}
