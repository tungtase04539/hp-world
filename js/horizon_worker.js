// D13b: decoding and terrain preparation never run in the gameplay thread.
import { groundHeightNoDeck } from './terrain.js';
import { simplifyHorizonGroup } from './horizon_simplify.js';

// Decoded tile payloads stay in the worker between merges. The main thread only
// receives the compact merged buffers, so a camera move never briefly exposes
// a half-built set of individual meshes.
const tileCache=new Map();
export async function decodeHorizonTile(m) {
  const r=await fetch(m.url);if(!r.ok)throw Error(`HLOD ${r.status}`);
  const packed=await r.arrayBuffer(),magic=new Uint8Array(packed,0,Math.min(2,packed.byteLength));
  // Some static hosts attach Content-Encoding to .gz; fetch has already
  // decoded those responses. Accept either transport representation.
  const b=magic[0]===31&&magic[1]===139?await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():packed;
  if(b.byteLength<4)throw Error('Invalid HLOD buffer');
  const n=new DataView(b).getUint32(0,true);
  if(b.byteLength!==4+n*18||n>2000000)throw Error('Invalid HLOD buffer');
  const position=new Float32Array(b,4,n*3),cache=new Map(),landmark=new Uint8Array(n);
  // The baked height is relative to the ground. Mark complete triangles before
  // terrain elevation is added; hills must not turn ordinary roofs into towers.
  for(let i=0;i+2<n;i+=3)if(Math.max(position[i*3+1],position[(i+1)*3+1],position[(i+2)*3+1])>=80)landmark.fill(1,i,i+3);
  for(let i=0;i<n;i++) {
    const x=position[i*3]+m.x*1000,z=position[i*3+2]+m.z*1000,key=`${Math.round(x)},${Math.round(z)}`;
    let y=cache.get(key);if(y===undefined){y=Math.max(2,groundHeightNoDeck(x,z));cache.set(key,y);}
    position[i*3+1]+=y;
  }
  if(m.mode==='gfx2'){const [{remapHorizonColours},{HLOD_DATA}]=await Promise.all([import('./gfx/lod/horizon_buffers.js'),import('./gfx/lod/horizon_data.js')]);remapHorizonColours(position,new Int8Array(b,4+n*12,n*3),new Uint8Array(b,4+n*15,n*3),HLOD_DATA);}
  const tile={b,n,x:m.x,z:m.z,landmark};tileCache.set(m.mode==='gfx2'?`gfx2:${m.key}`:m.key,tile);
  return tile;
}
export async function ensureHorizonTile(m){return tileCache.get(m.mode==='gfx2'?`gfx2:${m.key}`:m.key)||await decodeHorizonTile(m);}
export function clearHorizonTileCache(){tileCache.clear();}
export function mergeHorizonBuffers(entries){
  const total=entries.reduce((sum,t)=>sum+(t.landmarksOnly?t.landmark?.reduce((n,v)=>n+(v?1:0),0)||0:t.n),0),b=new ArrayBuffer(4+total*18),view=new DataView(b);
  view.setUint32(0,total,true);
  const pos=new Float32Array(b,4,total*3),sourceNormalOffset=4+total*12,sourceColorOffset=4+total*15;
  const core=new Uint8Array(total);
  let cursor=0;
  for(const tile of entries){
    const srcPos=new Float32Array(tile.b,4,tile.n*3),srcNormal=new Int8Array(tile.b,4+tile.n*12,tile.n*3),srcColor=new Uint8Array(tile.b,4+tile.n*15,tile.n*3);
    const normal=new Int8Array(b,sourceNormalOffset,total*3),color=new Uint8Array(b,sourceColorOffset,total*3);
    for(let i=0;i<tile.n;i++){
      if(tile.landmarksOnly&&!tile.landmark?.[i])continue;
      pos[cursor*3]=srcPos[i*3]+tile.x*1000;pos[cursor*3+1]=srcPos[i*3+1];pos[cursor*3+2]=srcPos[i*3+2]+tile.z*1000;
      for(let k=0;k<3;k++){normal[cursor*3+k]=srcNormal[i*3+k];color[cursor*3+k]=srcColor[i*3+k];}
      core[cursor]=tile.core||tile.landmark?.[i]?1:0;cursor++;
    }
  }
  return {n:total,b,core};
}

async function onMessage({data:m}) {
  try {
    if(m.kind==='merge') {
      const entries=m.entries||[],needed=new Set(entries.map(t=>m.mode==='gfx2'?`gfx2:${t.key}`:t.key));
      for(const key of tileCache.keys())if(!needed.has(key))tileCache.delete(key);
      const decoded=[];
      for(const entry of entries)decoded.push({...entry,...await ensureHorizonTile(m.mode==='gfx2'?{...entry,mode:'gfx2'}:entry)});
      const buckets=new Map();
      for(const tile of decoded){const key=tile.group||`r${tile.ring}s${tile.sector}`;let group=buckets.get(key);if(!group)buckets.set(key,group=[]);group.push(tile);}
      const groups=[],transfer=[];
      const simplifyRings=Array.isArray(m.simplify?.rings)?m.simplify.rings:[];
      for(const [key,group] of buckets){
        const ring=group[0].ring,source=mergeHorizonBuffers(group),merged=simplifyRings.includes(ring)?simplifyHorizonGroup(source,{ring}):source;
        groups.push({key,ring,sector:group[0].sector,n:merged.n,b:merged.b,core:merged.core,...(merged.bounds?{bounds:merged.bounds}:{})});transfer.push(merged.b,merged.core.buffer);
      }
      self.postMessage({id:m.id,kind:'merged',groups,tiles:entries.map(t=>t.key)},transfer);
    } else if(m.kind==='tile') {
      // Keep the old single-tile worker contract for diagnostics and external
      // callers; the runtime uses `merge` above.
      const {b,n,x,z}=await ensureHorizonTile(m),out=b.slice(0);
      self.postMessage({id:m.id,kind:m.kind,x,z,b:out,n},[out]);
    } else {
      const r=await fetch(m.url);if(!r.ok)throw Error(`Cover ${r.status}`);
      const im=await createImageBitmap(await r.blob()),canvas=new OffscreenCanvas(im.width,im.height),ctx=canvas.getContext('2d');
      ctx.drawImage(im,0,0);const rgba=ctx.getImageData(0,0,im.width,im.height).data;
      const [x0,z0,x1,z1]=m.bounds,step=m.step,nx=Math.ceil((x1-x0)/step)+2,nz=Math.ceil((z1-z0)/step)+2;
      const pos=new Float32Array((nx+1)*(nz+1)*3),uv=new Float32Array((nx+1)*(nz+1)*2),ix=[];
      for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++) {
        // An outer skirt continues the edge below atmospheric visibility. It
        // avoids a finite plane edge, including north where the source ends at 21N.
        const k=j*(nx+1)+i,x=i===0?x0-30000:i===nx?x1+30000:x0+(x1-x0)*(i-1)/(nx-2),z=j===0?z0-30000:j===nz?z1+30000:z0+(z1-z0)*(j-1)/(nz-2);
        const u=(x-x0)/(x1-x0),v=(z-z0)/(z1-z0);
        const cls=rgba[(Math.max(0,Math.min(im.height-1,Math.floor(v*im.height)))*im.width+Math.max(0,Math.min(im.width-1,Math.floor(u*im.width))))*4];
        const h=groundHeightNoDeck(x,z),r=Math.hypot(x,z),t=Math.max(0,Math.min(1,(r-1950)/650));
        // Water is cut by the 20 m alpha mask, not by the 200/400 m grid.
        // Keep all far vertices above sea level so thin dry peninsulas survive.
        pos.set([x,Math.max(2,h)+(cls===10?5:0)*t+.035,z],k*3);uv.set([u,1-v],k*2);
        if(i<nx&&j<nz){const a=k,b=k+1,c=k+nx+1,d=c+1;ix.push(a,c,b,b,c,d);}
      }
      const index=new Uint32Array(ix);
      self.postMessage({id:m.id,kind:m.kind,pos,uv,index},[pos.buffer,uv.buffer,index.buffer]);
      im.close();
    }
  }catch(e){self.postMessage({id:m.id,key:m.kind==='merge'?(m.entries?.find(entry=>entry.key===m.key)?.key||m.key):m.key,error:e.message});}
}
if(typeof self!=='undefined') self.onmessage=onMessage;
