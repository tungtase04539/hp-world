// Raster lower bound (Chebyshev, ± one texel) on the gap between UV charts.
import fs from 'node:fs';
import path from 'node:path';
import {loadGLB} from './glbload.mjs';
const out=path.resolve(process.argv[2]||'E'),rows=[];
for(const model of JSON.parse(fs.readFileSync(path.join(out,'selected.json'))))for(const tier of ['assets','assets_lite']){
  const rel=tier+'/'+model,g=await loadGLB(path.join(out,'candidate',rel)),p=g.json.meshes[0].primitives[0];
  const pos=g.accessor(p.attributes.POSITION),uv=g.accessor(p.attributes.TEXCOORD_0),idx=g.accessor(p.indices),n=pos.length/3,d=Uint32Array.from({length:n},(_,i)=>i),keys=new Map();
  const root=i=>{while(d[i]!==i){d[i]=d[d[i]];i=d[i];}return i;},join=(a,b)=>d[root(b)]=root(a);
  for(let i=0;i<n;i++){
    const key=[...pos.subarray(i*3,i*3+3),...uv.subarray(i*2,i*2+2)].map(x=>Math.round(x*1e6)).join(',');
    if(keys.has(key))join(i,keys.get(key));else keys.set(key,i);
  }
  for(let c=0;c<idx.length;c+=3){join(idx[c],idx[c+1]);join(idx[c],idx[c+2]);}
  const roots=[...new Set(Array.from(idx,i=>root(i)))],labels=new Map(roots.map((r,i)=>[r,i+1])),W=tier==='assets'?2048:1024,grid=new Int32Array(W*W);
  let overlaps=0;
  for(let c=0;c<idx.length;c+=3){
    const ids=[idx[c],idx[c+1],idx[c+2]],P=ids.map(i=>[uv[i*2]*W,uv[i*2+1]*W]),label=labels.get(root(ids[0]));
    const [[ax,ay],[bx,by],[cx,cy]]=P,area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);if(Math.abs(area)<1e-12)continue;
    const xmin=Math.max(0,Math.floor(Math.min(ax,bx,cx))),xmax=Math.min(W-1,Math.ceil(Math.max(ax,bx,cx))),ymin=Math.max(0,Math.floor(Math.min(ay,by,cy))),ymax=Math.min(W-1,Math.ceil(Math.max(ay,by,cy)));
    for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){
      const w0=((bx-x-.5)*(cy-y-.5)-(cx-x-.5)*(by-y-.5))/area,w1=((cx-x-.5)*(ay-y-.5)-(ax-x-.5)*(cy-y-.5))/area,w2=1-w0-w1;
      if(Math.min(w0,w1,w2)<-1e-8)continue;const i=y*W+x;if(grid[i]&&grid[i]!==label)overlaps++;grid[i]=label;
    }
  }
  const dist=new Uint16Array(W*W),q=new Uint32Array(W*W);let head=0,tail=0,minDistance=Infinity;
  for(let i=0;i<grid.length;i++)if(grid[i])q[tail++]=i;
  while(head<tail){
    const i=q[head++],x=i%W,y=(i/W)|0;if(dist[i]>=32)continue;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if(!dx&&!dy||x+dx<0||x+dx>=W||y+dy<0||y+dy>=W)continue;const j=i+dy*W+dx;
      if(!grid[j]){grid[j]=grid[i];dist[j]=dist[i]+1;q[tail++]=j;}
      else if(grid[j]!==grid[i])minDistance=Math.min(minDistance,dist[i]+dist[j]+1);
    }
  }
  rows.push({path:rel,colourResolution:W,charts:roots.length,overlapRasterHits:overlaps,minForeignCentreDistance:minDistance,emptyTexelsBetween:Math.max(0,minDistance-1),uncertaintyTexels:1});
  console.log(rel,rows.at(-1));
}
fs.writeFileSync(path.join(out,'margins.json'),JSON.stringify(rows,null,2)+'\n');
