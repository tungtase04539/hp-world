// Independent payload audit: query triangle heights, including neighbouring
// cells, instead of trusting the generator's road/prop placement predicates.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {detailContext} from '../tools/cityx_detail.mjs';

const dir=process.env.CITYX_DATA_DIR||new URL('../content/cityx/',import.meta.url);
const manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',typeof dir==='string'?new URL(`file:///${dir.replaceAll('\\','/')}/`):dir)));
const read=file=>fs.readFileSync(typeof dir==='string'?`${dir}/${file}`:new URL(file,dir));
const unpack=g=>Object.fromEntries(Object.entries(g).map(([k,a])=>{
  const b=Uint8Array.from(Buffer.from(a.data,'base64'));return [k,new globalThis[a.type](b.buffer)];
}));
const payloads=manifest.tiles.map(t=>JSON.parse(gunzipSync(read(t.file))));

test('no shipped prop or horizontal kerb cap occupies a visible carriageway, including tile boundaries',()=>{
  const cells=new Map(),C=16,curbs=[],props=[];
  const height=(v,x,z)=>{
    const [a,b,c]=v,d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(d)<1e-10)return null;
    const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d,w=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d;
    return u>=-1e-7&&w>=-1e-7&&u+w<=1+1e-7?u*a[1]+w*b[1]+(1-u-w)*c[1]:null;
  };
  for(const t of payloads){
    props.push(...t.props);
    for(const [kind,encoded]of Object.entries(t.meshes)){
      if(!/^(roads|roadsBand|ground)$/.test(kind))continue;const g=unpack(encoded);
      for(let k=0;k<g.index.length;k+=3){
        const ids=Array.from(g.index.slice(k,k+3)),v=ids.map(i=>Array.from(g.position.slice(i*3,i*3+3)));
        const a=v[0],b=v[1],c=v[2],nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),nz=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
        if(Math.abs(ny)/Math.hypot(nx,ny,nz)<.95)continue;
        if(kind==='ground'){if(g.aFac[ids[0]*4+2]===6)curbs.push(v);continue;}
        const r={v,band:kind==='roadsBand'};
        for(let x=Math.floor(Math.min(...v.map(p=>p[0]))/C);x<=Math.floor(Math.max(...v.map(p=>p[0]))/C);x++)
          for(let z=Math.floor(Math.min(...v.map(p=>p[2]))/C);z<=Math.floor(Math.max(...v.map(p=>p[2]))/C);z++){
            const key=`${x},${z}`;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(r);
          }
      }
    }
  }
  const roadAt=(x,z)=>{
    for(const r of cells.get(`${Math.floor(x/C)},${Math.floor(z/C)}`)||[]){
      if(r.band?Math.hypot(x,z)>manifest.roadAudit.roadSeam:Math.hypot(x,z)<=manifest.roadAudit.roadSeam)continue;
      if(height(r.v,x,z)!==null)return true;
    }return false;
  };
  const badProps=props.filter(p=>roadAt(p[0],p[1]));
  assert.deepEqual(badProps.slice(0,8),[],`${badProps.length} props on carriageway`);
  let badCurbs=0;
  for(const v of curbs){
    // Test the interior and all three corners, not only the centroid.
    if([...v,[0,1,2].map(i=>v.reduce((s,p)=>s+p[i],0)/3)].some(p=>roadAt(p[0],p[2])))badCurbs++;
  }
  assert.equal(badCurbs,0);assert.ok(curbs.length>100,'retain safe kerbs');
});

test('actual widened and foreign carriageways block props and kerbs even outside OSM lumen',()=>{
  const ctx=detailContext({roads:[],alleys:[],buildings:[],height:()=>2,isWater:()=>false,nearJunction:()=>false,
    roadTriangles:[[[100,2,100],[120,2,100],[100,2,120]]]});
  assert.equal(ctx.blocked(105,105,.3),true);assert.equal(ctx.blocked(90,90,.3),false);
  assert.equal(ctx.carriagewayCrosses([90,105],[120,105],.13),true,'crossing with both endpoints outside');
  assert.equal(ctx.carriagewayCrosses([90,90],[120,90],.13),false);
});
