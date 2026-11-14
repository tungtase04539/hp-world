// Real fr_shop geometry supplies two bitmap sets and depth-offset windows,
// materials and displays. One-bank admission splits its original face domain.
export function splitMetadataFixture(lod1,input,{profile,catalog,cards}){
 const full=lod1.buildLod1Chunks(input,{profile,catalog,cards,banks:4}),split=lod1.buildLod1Chunks(input,{profile,catalog,cards,banks:1});
 const fullFaces=full.chunks.filter(c=>c.kind==='card').flatMap(c=>c.cardFaces),pairs=[];
 for(const chunk of split.chunks.filter(c=>c.kind==='card'))for(const [index,face]of chunk.cardFaces.entries()){
  const key=face.cells[0]?.key;if(!key)continue;
  const original=fullFaces.find(candidate=>candidate.cells.some(cell=>cell.key===key));if(!original)throw Error('Split fixture lost its original face');
  const uv=[];for(let v=0;v<chunk.cardMetric.length/4;v++)if(chunk.cardMetric[v*4]===-index-1)uv.push([chunk.cardUV[v*2],chunk.cardUV[v*2+1]]);
  const bounds=[Math.min(...uv.map(p=>p[0])),Math.min(...uv.map(p=>p[1])),Math.max(...uv.map(p=>p[0])),Math.max(...uv.map(p=>p[1]))];
  if(bounds[0]>1e-6||bounds[1]>1e-6||bounds[2]<1-1e-6||bounds[3]<1-1e-6)pairs.push({face,original,bounds});
 }
 return pairs;
}
export function splitRayWitness({original,bounds}){
 const [x0,y0,x1,y1]=bounds,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 for(const cell of original.cells){
  const rect=cell.fullRect??cell.rect,depth=(cell.depth??0)-(original.depth??0);
  if(Math.abs(depth)<1e-5||cell.glow[0]>2.5)continue;
  if(rect[0]<x1-1e-6&&rect[0]+rect[2]>x0+1e-6&&rect[1]<y1-1e-6&&rect[1]+rect[3]>y0+1e-6)continue;
  const hit=[rect[0]+rect[2]/2,rect[1]+rect[3]/2],sample=[clamp(hit[0],x0+1e-5,x1-1e-5),clamp(hit[1],y0+1e-5,y1-1e-5)];
  return {cell,sample,depth,rayUV:hit.map((v,i)=>(v-sample[i])/depth)};
 }
 return null;
}
export function cellContains(cell,uv){const r=cell.fullRect??cell.rect;return uv[0]>=r[0]&&uv[0]<r[0]+r[2]&&uv[1]>=r[1]&&uv[1]<r[1]+r[3];}
