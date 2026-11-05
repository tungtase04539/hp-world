import path from 'node:path';
import { writeGz, toXZ, round1, roundPts, absArea } from './ring_common.mjs';
import { readFamily, filterName, projectGeometry } from './ring_lib/osm.mjs';
import { boundsOf, contains, clipLine } from './ring_lib/geometry.mjs';
import { SQUARE } from './ring_sectors.mjs';

// Port of the iterative Douglas–Peucker function in process_osm.mjs.
export function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Array(pts.length).fill(false);
  keep[0] = keep[pts.length - 1] = true;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let maxD = 0, idx = -1;
    const [x1, z1] = pts[a], [x2, z2] = pts[b];
    const dx = x2 - x1, dz = z2 - z1, len2 = dx * dx + dz * dz;
    for (let i = a + 1; i < b; i++) {
      const [px, pz] = pts[i]; let d;
      if (len2 === 0) d = Math.hypot(px - x1, pz - z1);
      else {
        const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / len2));
        d = Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz));
      }
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > tol) { keep[idx] = true; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
export const sameGeo = (a,b) => a&&b&&Math.abs(a.lat-b.lat)<1e-7&&Math.abs(a.lon-b.lon)<1e-7;
export const closedGeo = g => g?.length>=4&&sameGeo(g[0],g.at(-1));
export function pointInRing(x,z,ring) {
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const a=ring[i],b=ring[j];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
}
export function pointInPolygon(x,z,outer,holes=[]) {
  return pointInRing(x,z,outer)&&!holes.some(h=>pointInRing(x,z,h));
}
function stitchPool(pool) {
  const rest=pool.map(x=>x.slice()),rings=[];let open=0;
  // Same pop/append/reverse-append order and angular tolerance as the source.
  while(rest.length){
    let ring=rest.pop(),grew=true;
    while(grew&&!sameGeo(ring[0],ring.at(-1))){
      grew=false;
      for(let i=0;i<rest.length;i++){
        const s=rest[i],end=ring.at(-1);
        if(sameGeo(s[0],end)){ring=ring.concat(s.slice(1));rest.splice(i,1);grew=true;break;}
        if(sameGeo(s.at(-1),end)){ring=ring.concat(s.slice(0,-1).reverse());rest.splice(i,1);grew=true;break;}
      }
    }
    if(closedGeo(ring))rings.push(ring);else open++;
  }
  return {rings,open};
}
export function stitchRelations(relations, log=[]) {
  const result=[];
  for(const relation of relations){
    const members=relation.members||[];
    const role=r=>members.filter(m=>m.type==='way'&&m.role===r&&m.geometry?.length).map(m=>m.geometry);
    const outer=stitchPool(role('outer')),inner=stitchPool(role('inner'));
    const items=outer.rings.map(ring=>({relation,outer:ring,holes:[]}));
    const projected=items.map(item=>projectGeometry(item.outer));
    let orphanHoles=0;
    for(const h of inner.rings){
      const [x,z]=toXZ(h[0].lon,h[0].lat);
      const owners=projected.map((p,i)=>({i,area:absArea(p),inside:pointInRing(x,z,p)})).filter(p=>p.inside).sort((a,b)=>a.area-b.area||a.i-b.i);
      if(owners.length)items[owners[0].i].holes.push(h);else orphanHoles++;
    }
    if(outer.open||inner.open||orphanHoles)log.push({id:relation.id,outerOpen:outer.open,innerOpen:inner.open,orphanHoles});
    result.push(...items);
  }
  return result;
}
function clipEdge(poly,axis,value,greater){
  const out=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],ia=greater?a[axis]>=value:a[axis]<=value,ib=greater?b[axis]>=value:b[axis]<=value;
    if(ia)out.push(a);
    if(ia!==ib){const t=(value-a[axis])/(b[axis]-a[axis]);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
  }
  return out;
}
export function clipRing(poly,minX=SQUARE.minX,maxX=SQUARE.maxX,minZ=SQUARE.minZ,maxZ=SQUARE.maxZ){
  let p=poly.slice();
  for(const [a,v,k] of [[0,minX,true],[0,maxX,false],[1,minZ,true],[1,maxZ,false]]){if(p.length<3)return[];p=clipEdge(p,a,v,k);}
  p=p.filter((q,i)=>i===0||q[0]!==p[i-1][0]||q[1]!==p[i-1][1]);
  if(p.length>1&&p[0][0]===p.at(-1)[0]&&p[0][1]===p.at(-1)[1])p.pop();
  return p;
}
export function polygonGeometry(outerGeo,holeGeos=[],options={}) {
  const norm=g=>simplify(projectGeometry(g),options.tolerance??1.5).slice(0,-1);
  let outer=norm(outerGeo),holes=holeGeos.map(norm).filter(h=>h.length>=3);
  if(outer.length<3)return null;
  const sourceArea=absArea(outer)-holes.reduce((n,h)=>n+absArea(h),0);
  if(options.clip!==false){outer=clipRing(roundPts(outer));holes=holes.map(h=>clipRing(roundPts(h))).filter(h=>h.length>=3&&absArea(h)>=1);}
  outer=roundPts(outer);holes=holes.map(roundPts).filter(h=>h.length>=3&&absArea(h)>=1);
  if(outer.length<3||absArea(outer)<1)return null;
  return {outer,holes,area:round1(absArea(outer)-holes.reduce((n,h)=>n+absArea(h),0)),sourceArea};
}
export function waterKind(t,area=0) {
  const w=t.water||'',lu=t.landuse||'',name=t.name||'';
  if(t.natural==='wetland')return'wetland';
  if(['river','oxbow'].includes(w)||t.waterway==='riverbank'||/^Sông\s/.test(name))return'river';
  if(['canal','ditch','drain'].includes(w)||/^Kênh\s/.test(name))return'canal';
  if(w==='dock'||t.waterway==='dock')return'dock';
  if(w==='reservoir'||lu==='reservoir')return'reservoir';
  if(w==='basin'||lu==='basin')return'basin';
  if(lu==='aquaculture'||w==='fish_pond')return'aquaculture';
  if(lu==='salt_pond'||w==='salt_pond')return'salt_pond';
  if(w==='lake'||t.natural==='water'&&area>=20000)return'lake';
  return'pond';
}
export const waterPolygonTag = t => t.natural==='water'||t.natural==='wetland'||t.water!==undefined||t.waterway==='riverbank'||['reservoir','basin','aquaculture','salt_pond'].includes(t.landuse);
export function polygonIndex(polygons) {
  const buckets=new Map(),tile=450;
  for(const p of polygons){const b=boundsOf(p.outer);for(let z=Math.floor(b.minZ/tile);z<=Math.floor(b.maxZ/tile);z++)for(let x=Math.floor(b.minX/tile);x<=Math.floor(b.maxX/tile);x++){const k=`${x},${z}`;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push({p,b});}}
  const query=(x,z)=>(buckets.get(`${Math.floor(x/tile)},${Math.floor(z/tile)}`)||[]).filter(({b})=>contains(b,x,z)).map(({p})=>p);
  return {query,wet:(x,z)=>query(x,z).some(p=>p.kind!=='wetland'&&pointInPolygon(x,z,p.outer,p.holes||[]))};
}
// Per polygon even-odd intervals (outer plus assigned holes), then union polygons.
export function waterRaster(polygons,step=20,bounds=SQUARE) {
  const width=Math.ceil((bounds.maxX-bounds.minX)/step),height=Math.ceil((bounds.maxZ-bounds.minZ)/step),data=new Uint8Array(width*height);
  for(const p of polygons){
    if(p.kind==='wetland'||p.outer.length<3)continue;
    const b=boundsOf(p.outer),j0=Math.max(0,Math.ceil((b.minZ-bounds.minZ)/step-.5)),j1=Math.min(height,Math.ceil((b.maxZ-bounds.minZ)/step-.5));
    for(let j=j0;j<j1;j++){
      const z=bounds.minZ+(j+.5)*step,xs=[];
      for(const ring of [p.outer,...p.holes||[]])for(let i=0,k=ring.length-1;i<ring.length;k=i++){
        const a=ring[i],b=ring[k];if((a[1]>z)!==(b[1]>z))xs.push(a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]));
      }
      xs.sort((a,b)=>a-b);
      for(let k=0;k+1<xs.length;k+=2){const i0=Math.max(0,Math.ceil((xs[k]-bounds.minX)/step-.5)),i1=Math.min(width,Math.ceil((xs[k+1]-bounds.minX)/step-.5));if(i1>i0)data.fill(1,j*width+i0,j*width+i1);}
    }
  }
  return {width,height,step,bounds,data};
}
export function buildWater(inputDir,outDir='tools/data/ring') {
  const fam=readFamily(inputDir,'water'),unclosable=[],source=[],names={kept:0,dropped:0};
  for(const e of fam.elements){if(e.type!=='way'||!waterPolygonTag(e.tags||{}))continue;if(closedGeo(e.geometry))source.push({id:'w'+e.id,tags:e.tags,outer:e.geometry,holes:[]});else unclosable.push({id:e.id,type:'way',outerOpen:1,innerOpen:0});}
  const relations=fam.elements.filter(e=>e.type==='relation'&&waterPolygonTag(e.tags||{}));
  for(const x of stitchRelations(relations,unclosable))source.push({id:'r'+x.relation.id,tags:x.relation.tags,outer:x.outer,holes:x.holes});
  const polygons=[],dropped=[];
  for(const s of source){
    const original=polygonGeometry(s.outer,s.holes,{clip:false});if(!original)continue;
    const kind=waterKind(s.tags,original.sourceArea);
    if(original.sourceArea<200){dropped.push({id:s.id,kind,area:original.sourceArea,outer:original.outer,holes:original.holes});continue;}
    const g=polygonGeometry(s.outer,s.holes);if(!g||g.area<1)continue;
    polygons.push({id:s.id,kind,name:filterName(s.tags.name,names),outer:g.outer,holes:g.holes,area:g.area});
  }
  const lines=[],coast=[];
  for(const e of fam.elements){
    if(e.type!=='way'||e.geometry?.length<2)continue;const t=e.tags||{};
    if(!['river','canal','stream','drain','ditch'].includes(t.waterway)&&t.natural!=='coastline')continue;
    for(const pts of clipLine(projectGeometry(e.geometry),SQUARE)){
      if(t.natural==='coastline')coast.push({id:e.id,pts:roundPts(pts)});
      if(['river','canal','stream','drain','ditch'].includes(t.waterway))lines.push({id:e.id,kind:t.waterway,name:filterName(t.name,names),pts:roundPts(pts)});
    }
  }
  polygons.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);lines.sort((a,b)=>a.id-b.id);coast.sort((a,b)=>a.id-b.id);
  const result={schema:'hp.ring.water/1',polygons},waterways={schema:'hp.ring.waterways/1',lines,coast};
  if(outDir){writeGz(path.join(outDir,'water.json.gz'),result);writeGz(path.join(outDir,'waterways.json.gz'),waterways);}
  return {result,waterways,duplicate:fam.duplicate,dropped,unclosable,names};
}
if(import.meta.url===`file://${process.argv[1]}`)buildWater(process.argv[2],process.argv[3]);
