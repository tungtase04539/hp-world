// Deterministic offline placement. Importing this module performs no IO.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const round = n => Math.round(n * 1000) / 1000 || 0;
const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
const mix = (a,b,t) => a+(b-a)*t;
const radius = Math.hypot(.2,.125);
function ordered(v) {
  if (typeof v === 'number') return round(v);
  if (Array.isArray(v)) return v.map(ordered);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map(k=>[k,ordered(v[k])]));
  return v;
}
export function postsBytes(data) {return JSON.stringify(ordered(data),null,2)+'\n';}
function array(attribute, Type = Float32Array) {
  if (Array.isArray(attribute)) return attribute;
  if (attribute?.array) return attribute.array;
  const b = Buffer.from(attribute?.data ?? attribute ?? '', 'base64');
  return new Type(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
}
function pathAt(points,s) {
  let i=1;while(i<points.length-1 && points[i][2]<s)i++;
  const a=points[i-1],b=points[i],f=(s-a[2])/(b[2]-a[2]);
  const before=points[Math.max(0,i-2)],after=points[Math.min(points.length-1,i+1)];
  const unit=(x,z)=>{const l=Math.hypot(x,z);if(!l)throw Error('degenerate path');return [x/l,z/l];};
  const ta=unit(b[0]-before[0],b[1]-before[1]),tb=unit(after[0]-a[0],after[1]-a[1]);
  const tangent=unit(mix(ta[0],tb[0],f),mix(ta[1],tb[1],f));
  return {pos:[mix(a[0],b[0],f),mix(a[1],b[1],f)],tangent,normal:[-tangent[1],tangent[0]]};
}
function axisAt(axis,s) {
  let i=1;while(i<axis.length-1 && axis[i].s<s)i++;
  const a=axis[i-1],b=axis[i],t=(s-a.s)/(b.s-a.s);
  const normal=a.normal.map((v,k)=>mix(v,b.normal[k],t)),len=Math.hypot(...normal);
  for(let k=0;k<2;k++)normal[k]/=len;
  return {pos:a.median.map((v,k)=>mix(v,b.median[k],t)),normal,tangent:[normal[1],-normal[0]]};
}
function ground(cell,x,z) {
  const g=cell.ground,n=g.values?g.n:g.n-1,center=g.values?0:.5;
  if(x<cell.x||z<cell.z||x>=cell.x+cell.size||z>=cell.z+cell.size)return null;
  const u=clamp((x-cell.x)/g.step-center,0,n),v=clamp((z-cell.z)/g.step-center,0,n);
  const i=Math.min(n-1,Math.floor(u)),j=Math.min(n-1,Math.floor(v)),a=u-i,b=v-j,k=j*(n+1)+i;
  const h=cell.heights,scale=g.values?1:.01;
  if([h[k],h[k+1],h[k+n+1],h[k+n+2]].some(v=>!Number.isFinite(v)||v===-32768))return null;
  return mix(mix(h[k],h[k+1],a),mix(h[k+n+1],h[k+n+2],a),b)*scale;
}
function segmentDistance(x,z,ax,az,bx,bz) {
  const dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz,t=l?clamp(((x-ax)*dx+(z-az)*dz)/l,0,1):0;
  return Math.hypot(x-ax-t*dx,z-az-t*dz);
}
function triangleHit(p,i,x,z) {
  const ax=p[i],az=p[i+2],bx=p[i+3],bz=p[i+5],cx=p[i+6],cz=p[i+8];
  const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
  if(Math.abs(det)<1e-9)return null;
  const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det,w=1-u-v;
  return u>=-1e-7&&v>=-1e-7&&w>=-1e-7?u*p[i+1]+v*p[i+4]+w*p[i+7]:null;
}
function triangleDistance(p,i,x,z) {
  if(triangleHit(p,i,x,z)!==null)return 0;
  return Math.min(segmentDistance(x,z,p[i],p[i+2],p[i+3],p[i+5]),segmentDistance(x,z,p[i+3],p[i+5],p[i+6],p[i+8]),segmentDistance(x,z,p[i+6],p[i+8],p[i],p[i+2]));
}
function polygonDistance(poly,x,z) {
  let inside=false,d=Infinity;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j],b=poly[i];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    d=Math.min(d,segmentDistance(x,z,...a,...b));
  }
  return inside?0:d;
}
function prepare(cells) {
  const grid=new Map(),terrainGrid=new Map(),buildingGrid=new Map(),width=24;
  const insert=(map,row,minX,minZ,maxX,maxZ)=>{for(let x=Math.floor(minX/width);x<=Math.floor(maxX/width);x++)for(let z=Math.floor(minZ/width);z<=Math.floor(maxZ/width);z++){const k=x+','+z;if(!map.has(k))map.set(k,[]);map.get(k).push(row);}};
  const decoded=cells.map(c=>({...c,heights:c.ground.values??array(c.ground.cm,Int16Array)}));
  for(const c of decoded){
    const p=array(c.meshes?.roads?.position);
    for(let i=0;i<p.length;i+=9)insert(grid,{p,i},Math.min(p[i],p[i+3],p[i+6]),Math.min(p[i+2],p[i+5],p[i+8]),Math.max(p[i],p[i+3],p[i+6]),Math.max(p[i+2],p[i+5],p[i+8]));
    const terrain=array(c.meshes?.ground?.position);
    for(let i=0;i<terrain.length;i+=9)insert(terrainGrid,{p:terrain,i},Math.min(terrain[i],terrain[i+3],terrain[i+6]),Math.min(terrain[i+2],terrain[i+5],terrain[i+8]),Math.max(terrain[i],terrain[i+3],terrain[i+6]),Math.max(terrain[i+2],terrain[i+5],terrain[i+8]));
    for(const b of c.buildings??[]){const poly=b[0];insert(buildingGrid,poly,Math.min(...poly.map(p=>p[0]))-1,Math.min(...poly.map(p=>p[1]))-1,Math.max(...poly.map(p=>p[0]))+1,Math.max(...poly.map(p=>p[1]))+1);}
  }
  const around=(map,x,z,r=0)=>{const set=new Set();for(let a=Math.floor((x-r)/width);a<=Math.floor((x+r)/width);a++)for(let b=Math.floor((z-r)/width);b<=Math.floor((z+r)/width);b++)for(const v of map.get(a+','+b)??[])set.add(v);return set;};
  return {
    at(x,z){
      const c=decoded.find(c=>x>=c.x&&x<c.x+c.size&&z>=c.z&&z<c.z+c.size);let groundY=null;
      if(c)for(const {p,i} of around(terrainGrid,x,z)){const y=triangleHit(p,i,x,z);if(y!==null){groundY=y;break;}}
      if(c&&!c.meshes?.ground)groundY=ground(c,x,z);
      return {cell:c?.key,groundY};
    },
    road(x,z,paved=false){for(const {p,i} of around(grid,x,z)){const y=triangleHit(p,i,x,z);if(y===null)continue;if(!paved)return true;const h=this.at(x,z).groundY;if(Number.isFinite(h)&&y-h>.025&&y-h<.1)return true;}return false;},
    roadDistance(x,z){let d=Infinity;for(const {p,i} of around(grid,x,z,2))d=Math.min(d,triangleDistance(p,i,x,z));return d-radius;},
    buildingDistance(x,z){let d=Infinity;for(const poly of around(buildingGrid,x,z,2))d=Math.min(d,polygonDistance(poly,x,z));return d-radius;},
  };
}
function bands(xs,id) {
  const v=xs.sections?.[id]?.bands;if(!v)throw Error('Missing cross section '+id);
  return v;
}
function dimensions(xs,s) {
  const a=bands(xs,'xs_dt353_dual'),b=bands(xs,'xs_town_dual'),f=clamp((s-7975)/50,0,1);
  const shoulder=(r)=>r.filter(v=>['median','marginal','lanes','shoulder','parking'].includes(v[0])).reduce((n,v)=>n+v[1],0);
  return {nominalM:mix(shoulder(a),shoulder(b),f)+.6,outerM:mix(a.reduce((n,v)=>n+v[1],0),b.reduce((n,v)=>n+v[1],0),f)};
}
function medianAt(corridor,index,s) {
  if(corridor.axis?.length>1)return axisAt(corridor.axis,s);
  const frame=pathAt(corridor.path50,s),runs=[];let previous=false;
  for(let j=-1000;j<=1000;j++){
    const d=j*.05,hit=index.road(frame.pos[0]+d*frame.normal[0],frame.pos[1]+d*frame.normal[1],true);
    if(hit&&!previous)runs.push([d,d]);if(hit)runs.at(-1)[1]=d;previous=hit;
  }
  const pairs=[];
  for(let i=0;i<runs.length;i++)for(let j=i+1;j<runs.length;j++){
    const a=(runs[i][0]+runs[i][1])/2,b=(runs[j][0]+runs[j][1])/2,gap=b-a;
    if(gap>=10-.05&&gap<=21.5+.05&&runs[i][1]-runs[i][0]>=5&&runs[j][1]-runs[j][0]>=5)pairs.push({d:(a+b)/2,score:Math.min(Math.abs(a),Math.abs(b))+Math.max(Math.abs(a),Math.abs(b))*.001});
  }
  pairs.sort((a,b)=>a.score-b.score||a.d-b.d);
  if(!pairs.length)throw Error('No dual road ribbons at s='+s);
  return {...frame,pos:frame.pos.map((v,k)=>v+frame.normal[k]*pairs[0].d)};
}
function candidate(corridor,xs,index,s) {
  const frame=medianAt(corridor,index,s),dim=dimensions(xs,s);
  // Scan the actual connected ribbon, including verge/ditch triangles. Other
  // road triangles still participate in the final footprint clearance check.
  let ribbonEdgeM=0,started=false;
  for(let j=0;j<=2000;j++){
    const d=j*.05,hit=index.road(frame.pos[0]+d*frame.normal[0],frame.pos[1]+d*frame.normal[1]);
    if(hit){ribbonEdgeM=d;started=true;}else if(started){
      let lo=ribbonEdgeM,hi=d;
      for(let i=0;i<18;i++){const mid=(lo+hi)/2;if(index.road(frame.pos[0]+mid*frame.normal[0],frame.pos[1]+mid*frame.normal[1]))lo=mid;else hi=mid;}
      ribbonEdgeM=lo;break;
    }
  }
  const offsetM=Math.max(dim.nominalM,ribbonEdgeM+.6),x=frame.pos[0]+frame.normal[0]*offsetM,z=frame.pos[1]+frame.normal[1]*offsetM;
  return {x,z,offsetM,yaw:Math.atan2(-frame.tangent[0],-frame.tangent[1]),...index.at(x,z),roadM:index.roadDistance(x,z),buildingM:index.buildingDistance(x,z),rightM:offsetM,nominalM:dim.nominalM,ribbonEdgeM,tangent:frame.tangent};
}
function chainageClear(corridor,s) {
  return [...(corridor.features??[]).filter(f=>f.kind==='bridge'||f.kind==='junction'),...(corridor.busStopsProposal??[])].every(f=>!Number.isFinite(f.s)||Math.abs(s-f.s)>=(f.kind==='bridge'?10+(f.lenM??0)/2:20));
}
export function placeKmPosts({corridor,xs,cells,anchor='dosonEnd'}) {
  if(!['dosonEnd','d9'].includes(anchor))throw TypeError('Unknown km anchor '+anchor);
  const index=prepare(cells),length=corridor.lengthM;
  const targets=anchor==='d9'?corridor.kmPosts.map(p=>({k:p.plateKm,s:p.s})):Array.from({length:Math.min(10,Math.floor((length-1)/1000))},(_,i)=>({k:i+1,s:length-1000*(i+1)}));
  const posts=targets.sort((a,b)=>a.k-b.k).map(({k,s:sNominal})=>{
    let found=null;
    for(let distance=0;distance<=60&&!found;distance++)for(const shiftM of distance?[-distance,distance]:[0]){
      const s=sNominal+shiftM;if(s<0||s>length||!chainageClear(corridor,s))continue;
      const p=candidate(corridor,xs,index,s);
      if(p.cell&&Number.isFinite(p.groundY)&&p.groundY>=.25&&p.roadM>=.3&&p.buildingM>=.5){found={k,s,sNominal,shiftM,x:p.x,z:p.z,yaw:p.yaw,cell:p.cell,offsetM:p.offsetM};break;}
    }
    if(!found)throw Error('No clear km post at s='+sNominal+' within 60 m');
    return found;
  });
  return ordered({schema:'hp.doson.kmposts/1',anchor,ref:{pos:corridor.end.pos,s:length},posts});
}
export function inspectPost({corridor,xs,cells},post) {
  const index=prepare(cells),p=candidate(corridor,xs,index,post.s);
  return {...p,...index.at(post.x,post.z),roadM:index.roadDistance(post.x,post.z),buildingM:index.buildingDistance(post.x,post.z)};
}
function readPlacementInput() {
  const read=f=>JSON.parse(fs.readFileSync(path.join(ROOT,f))),manifest=read('content/doson/manifest.json');
  return {corridor:{...read('docs/v2/design/D9/data/corridor.json'),axis:manifest.corridor.samples},xs:read('docs/v2/design/D9/data/cross_sections.json'),cells:manifest.cells.map(t=>JSON.parse(gunzipSync(fs.readFileSync(path.join(ROOT,'content/doson',t.file)))))};
}
function main(args) {
  const options=new Map();for(let i=0;i<args.length;i++){const key=args[i];if(!['--write','--check','--anchor','--out'].includes(key)||options.has(key))throw Error('Invalid arguments');if(key==='--check')options.set(key,true);else{if(!args[i+1]||args[i+1].startsWith('--'))throw Error('Missing '+key);options.set(key,args[++i]);}}
  const anchor=options.get('--anchor')??'dosonEnd';if(anchor==='d9'&&!options.has('--out'))throw Error('d9 is evidence only: use --out');
  const d=placeKmPosts({...readPlacementInput(),anchor}),bytes=postsBytes(d),file=options.get('--out')??options.get('--write')??'content/doson_km/posts.json';
  if(options.has('--check')){if(fs.readFileSync(path.resolve(file),'utf8')!==bytes)throw Error('Km posts differ: '+file);}
  else if(options.has('--write')||options.has('--out')){fs.mkdirSync(path.dirname(path.resolve(file)),{recursive:true});fs.writeFileSync(path.resolve(file),bytes);}else throw Error('Use --write file, --check or --anchor d9 --out file');
  console.log('KMP1_POSTS '+JSON.stringify({anchor,posts:d.posts.length,file}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))try{main(process.argv.slice(2));}catch(e){console.error(e.message);process.exitCode=1;}
