import fs from 'node:fs';
import path from 'node:path';
import { groundHeightNoDeck, isWater, WORLD_BOUNDS as WORLD } from '../../../js/terrain.js';
import { CITYX_ROADS,CITYX_ALLEYS,CITYX_AREAS } from '../cityx_osm.mjs';
import { CITYX_BOUNDS } from '../../../js/cityx_policy.js';
import { writePNG } from '../../debugmask.mjs';
import { R,TILE,round1,readRing,writeJSON,cityxKey,lineLength } from '../ring_common.mjs';
import { SQUARE } from '../ring_sectors.mjs';
import { waterRaster,pointInPolygon } from '../ring_water.mjs';
import { loadRoadsDT,extractPieces } from '../ring_roads.mjs';
import { readFamily,projectGeometry } from './osm.mjs';
import { pointSegment,contains,boundsOf,gridSegments,distance,polylineWithin } from './geometry.mjs';
const SUM=a=>a.reduce((s,v)=>s+v,0);
const isMotor=e=>['p','s','t','r'].includes(e.c);
const keySort=(a,b)=>{const [ax,az]=a.split(',').map(Number),[bx,bz]=b.split(',').map(Number);return az-bz||ax-bx;};
const summarizeCounts=r=>({...r,osmShare:r.cells?r.osm/r.cells:0,terrainShare:r.cells?r.terrain/r.cells:0,iou:r.osm+r.terrain-r.both?r.both/(r.osm+r.terrain-r.both):1,osmOnlyM2:(r.osm-r.both)*400,terrainOnlyM2:(r.terrain-r.both)*400});
export function agreement(sectors,polygons,evidence) {
  const raster=waterRaster(polygons,20,SQUARE),sm=new Map(sectors.map(s=>[s.key,s])),rows=new Map(sectors.map(s=>[s.key,{key:s.key,ring:s.ring,cells:0,osm:0,terrain:0,both:0}]));
  const rgb=Buffer.alloc(raster.data.length*3);let outside=0,missOutside=0;
  for(let j=0;j<raster.height;j++)for(let i=0;i<raster.width;i++){
    const id=j*raster.width+i,x=SQUARE.minX+(i+.5)*20,z=SQUARE.minZ+(j+.5)*20,key=cityxKey(x,z),row=rows.get(key);
    if(!row)continue;const osm=raster.data[id],terrain=+isWater(x,z);row.cells++;row.osm+=osm;row.terrain+=terrain;row.both+=osm&&terrain;
    if(!contains(WORLD,x,z)){outside+=osm;missOutside+=osm&&!terrain;}
    const color=osm&&terrain?[35,105,220]:osm?[240,205,40]:terrain?[220,55,45]:[120,120,120];rgb.set(color,id*3);
  }
  const perSector=[...rows.values()].map(summarizeCounts),perRing={};
  for(const ring of ['A','B']){const rs=perSector.filter(s=>s.ring===ring);perRing[ring]=summarizeCounts({cells:SUM(rs.map(r=>r.cells)),osm:SUM(rs.map(r=>r.osm)),terrain:SUM(rs.map(r=>r.terrain)),both:SUM(rs.map(r=>r.both))});}
  if(evidence)writePNG(path.join(evidence,'water_agreement.png'),raster.width,raster.height,rgb);
  return {step:20,width:raster.width,height:raster.height,perRing,perSector,worst20:perSector.slice().sort((a,b)=>(b.osmOnlyM2+b.terrainOnlyM2)-(a.osmOnlyM2+a.terrainOnlyM2)||keySort(a.key,b.key)).slice(0,20),osmWaterOutsideWorldKm2:outside*400/1e6,terrainMissOutsideWorldKm2:missOutside*400/1e6};
}
function verticesNear(pts,lines,threshold) {
  return pts.every(p=>lines.some(line=>line.slice(1).some((q,i)=>pointSegment(p,line[i],q).distance<=threshold)));
}
function pieceGroup(road,alley){return alley?'h'+road.kind:road.c;}
export function cityxDiff(roads) {
  const newByHighway={},rows=new Map(),add=(c,state,len)=>{const key=c+':'+state;if(!rows.has(key))rows.set(key,{class:c,state,count:0,length:0});const r=rows.get(key);r.count++;r.length+=len;};
  for(const [old,fresh,alley] of [[CITYX_ROADS,roads.roads,false],[CITYX_ALLEYS,roads.alleys,true]]){
    const byId=new Map();for(const p of fresh){if(!byId.has(p.id))byId.set(p.id,[]);byId.get(p.id).push(p.pts);}
    const oldIds=new Set(old.map(p=>p.id));
    for(const p of old){const lines=byId.get(p.id),state=!lines?'missing':verticesNear(p.pts,lines,1)?'same':'moved';add(pieceGroup(p,alley),state,lineLength(p.pts));}
    for(const p of fresh){if(oldIds.has(p.id))continue;let length=0;for(let i=1;i<p.pts.length;i++){
      // Exact length within the rectangle, independent of the piece's first vertex.
      const a=p.pts[i-1],b=p.pts[i],dx=b[0]-a[0],dz=b[1]-a[1];let lo=0,hi=1;
      for(const [q,r] of [[-dx,a[0]-CITYX_BOUNDS.minX],[dx,CITYX_BOUNDS.maxX-a[0]],[-dz,a[1]-CITYX_BOUNDS.minZ],[dz,CITYX_BOUNDS.maxZ-a[1]]]){if(!q){if(r<0){hi=-1;break;}}else if(q<0)lo=Math.max(lo,r/q);else hi=Math.min(hi,r/q);}
      if(hi>lo)length+=(hi-lo)*Math.hypot(dx,dz);
    }if(length>0){add(pieceGroup(p,alley),'new',length);if(p.hw){if(!newByHighway[p.hw])newByHighway[p.hw]={count:0,length:0};newByHighway[p.hw].count++;newByHighway[p.hw].length+=length;}}}
  }
  for(const r of Object.values(newByHighway))r.length=round1(r.length);
  return {thresholdM:1,newByHighway,rows:[...rows.values()].sort((a,b)=>a.class.localeCompare(b.class)||a.state.localeCompare(b.state)).map(r=>({...r,length:round1(r.length)}))};
}
export function floodComponents(data,width,height,seed) {
  const labels=new Int32Array(data.length);labels.fill(-1);const queue=new Int32Array(data.length),components=[];
  for(let start=0;start<data.length;start++){
    if(!data[start]||labels[start]>=0)continue;const id=components.length;let head=0,tail=0;queue[tail++]=start;labels[start]=id;
    let minX=width,maxX=0,minZ=height,maxZ=0;
    while(head<tail){const i=queue[head++],x=i%width,z=Math.floor(i/width);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const nx=x+dx,nz=z+dz;if(nx<0||nx>=width||nz<0||nz>=height)continue;const n=nz*width+nx;if(data[n]&&labels[n]<0){labels[n]=id;queue[tail++]=n;}}
    }
    components.push({id,cells:tail,minX,maxX,minZ,maxZ});
  }
  return {labels,components,seedComponent:seed>=0&&seed<data.length?labels[seed]:-1};
}
export function waterBfs(sectors,polygons,evidence) {
  const step=40,width=Math.ceil((SQUARE.maxX-SQUARE.minX)/step),height=width,osm=waterRaster(polygons,step,SQUARE).data,terrain=new Uint8Array(osm.length),sm=new Map(sectors.map(s=>[s.key,s]));
  const position=id=>[SQUARE.minX+(id%width+.5)*step,SQUARE.minZ+(Math.floor(id/width)+.5)*step];
  const seedIndex=Math.floor((-1300-SQUARE.minZ)/step)*width+Math.floor((500-SQUARE.minX)/step);
  for(let i=0;i<terrain.length;i++)terrain[i]=+(groundHeightNoDeck(...position(i))<-.8);
  const result={},preview=Buffer.alloc(width*height*2*3),named={};
  for(const name of ['Sông Cấm','Sông Lạch Tray'])named[name]=waterRaster(polygons.filter(p=>p.name===name),step,SQUARE).data;
  for(const [name,data] of [['terrain',terrain],['osm',osm]]){
    let seed=seedIndex,shifted=false;
    if(name==='osm'&&!data[seed]){let best=200;seed=-1;for(let i=0;i<data.length;i++)if(data[i]){const p=position(i),d=Math.hypot(p[0]-500,p[1]+1300);if(d<=best){seed=i;best=d;}}shifted=seed>=0;}
    const flooded=floodComponents(data,width,height,seed),reachId=flooded.seedComponent,components=flooded.components,ringRows={A:{wet:0,reached:0},B:{wet:0,reached:0}};let reached=0,reachesOuter=false;
    const riverRows=Object.fromEntries(Object.keys(named).map(n=>[n,{cells:0,reached:0}]));
    for(let i=0;i<data.length;i++){
      const p=position(i),hit=reachId>=0&&flooded.labels[i]===reachId;
      if(hit){reached++;if(Math.hypot(...p)>9800)reachesOuter=true;}
      const ring=sm.get(cityxKey(...p))?.ring;if(ring){ringRows[ring].wet+=data[i];ringRows[ring].reached+=+hit;}
      for(const n of Object.keys(named))if(named[n][i]){riverRows[n].cells++;riverRows[n].reached+=+hit;}
      const rgb=hit?[35,105,220]:data[i]?[220,55,45]:[100,100,100],x=i%width+(name==='osm'?width:0),z=Math.floor(i/width);preview.set(rgb,(z*width*2+x)*3);
    }
    const large=components.filter(c=>c.cells*step*step>=10000).sort((a,b)=>b.cells-a.cells||a.id-b.id);
    for(const r of Object.values(ringRows))r.reachedShare=r.wet?r.reached/r.wet:0;
    for(const r of Object.values(riverRows))r.allReached=r.cells>0&&r.reached===r.cells;
    result[name]={step,width,height,seedIndex:seed,seed:seed>=0?position(seed):null,shifted,seedWet:seed>=0&&!!data[seed],wetCells:SUM(components.map(c=>c.cells)),reachedCells:reached,componentsAtLeastHa:large.length,largest10:large.slice(0,10).map(c=>({cells:c.cells,areaM2:c.cells*step*step,bbox:{minX:SQUARE.minX+c.minX*step,maxX:SQUARE.minX+(c.maxX+1)*step,minZ:SQUARE.minZ+c.minZ*step,maxZ:SQUARE.minZ+(c.maxZ+1)*step}})),perRing:ringRows,namedRivers:riverRows,reachesOuter};
  }
  if(evidence)writePNG(path.join(evidence,'water_bfs.png'),width*2,height,preview);
  return result;
}
export function worldSeam() {
  const result={};
  for(const [label,axis,edge] of [['west',0,WORLD.minX],['north',1,WORLD.minZ]]){
    const reach=Math.sqrt(Math.max(0,R.OUTER**2-edge**2));let samples=0,flips=0,max=0,at=null;
    for(let s=Math.ceil(-reach/20)*20;s<=reach;s+=20){const p=axis===0?[edge,s]:[s,edge],a=p.slice(),b=p.slice();a[axis]-=20;b[axis]+=20;const ha=groundHeightNoDeck(...a),hb=groundHeightNoDeck(...b),delta=hb-ha;samples++;flips+=+((ha<.25)!==(hb<.25));if(Math.abs(delta)>max){max=Math.abs(delta);at={point:p,delta};}}
    result[label]={edge,samples,maxAbsDeltaHeight:max,wetnessFlips:flips,maxAt:at};
  }
  const source=fs.readFileSync(new URL('../../../js/mapdata.js',import.meta.url),'utf8'),rivers=JSON.parse(source.match(/export const RIVERS = (.*);/)[1]);
  result.riverWestEnds=rivers.map((r,i)=>({index:i,width:r.w,minX:Math.min(...r.pts.map(p=>p[0])),nearestWestEndpoint:[r.pts[0],r.pts.at(-1)].sort((a,b)=>a[0]-b[0])[0]})).filter(r=>r.minX<0);
  return result;
}
function polyDistance(pts,lines) {let max=0;for(const p of pts){let best=Infinity;for(const line of lines)for(let i=1;i<line.length;i++)best=Math.min(best,pointSegment(p,line[i-1],line[i]).distance);max=Math.max(max,best);}return max;}
function hausdorffWithin(a,b,r){return polylineWithin(a,b,r)&&polylineWithin(b,a,r);}
function radialCross(a,b,r) {const dx=b[0]-a[0],dz=b[1]-a[1],A=dx*dx+dz*dz,B=2*(a[0]*dx+a[1]*dz),C=a[0]**2+a[1]**2-r*r,D=B*B-4*A*C;if(!A||D<=0)return false;const q=Math.sqrt(D);return [(-B-q)/(2*A),(-B+q)/(2*A)].some(t=>t>0&&t<1);}
export function seams(roads,graph,sourceElements) {
  const byId=new Map(sourceElements.filter(e=>e.type==='way'&&e.geometry).map(e=>[String(e.id),projectGeometry(e.geometry)])),core=loadRoadsDT(),rows={};
  for(const r of core){if(!r.pts.some(p=>{const d=Math.hypot(...p);return d>=1500&&d<=1900;}))continue;const original=byId.get(String(r.id).split(':')[0]),state=!original?'missing':hausdorffWithin(r.pts,original,5)?'unchanged':'moved';if(!rows[r.c])rows[r.c]={unchanged:0,moved:0,missing:0};rows[r.c][state]++;}
  const gaps={};
  const segments=[];for(const r of [...core,...roads.roads])for(let i=1;i<r.pts.length;i++)segments.push({record:r,a:r.pts[i-1],b:r.pts[i]});
  const buckets=new Map();for(const s of segments){const box=boundsOf([s.a,s.b]);for(let z=Math.floor((box.minZ-5)/100);z<=Math.floor((box.maxZ+5)/100);z++)for(let x=Math.floor((box.minX-5)/100);x<=Math.floor((box.maxX+5)/100);x++){const k=x+','+z;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(s);}}
  for(const r of roads.roads){const p=r.pts[0];if(Math.abs(Math.hypot(...p)-1850)>15)continue;if(!gaps[r.c])gaps[r.c]={starts:0,gaps:0};gaps[r.c].starts++;const nearby=buckets.get(Math.floor(p[0]/100)+','+Math.floor(p[1]/100))||[];if(!nearby.some(s=>s.record!==r&&pointSegment(p,s.a,s.b).distance<=5))gaps[r.c].gaps++;}
  const edgeDefs=[['west',0,CITYX_BOUNDS.minX,-1],['east',0,CITYX_BOUNDS.maxX,1],['north',1,CITYX_BOUNDS.minZ,-1],['south',1,CITYX_BOUNDS.maxZ,1]],bounds={};
  for(const [label,axis,limit,sign] of edgeDefs){let endpoints=0,continued=0;for(const [old,fresh] of [[CITYX_ROADS,roads.roads],[CITYX_ALLEYS,roads.alleys]]){const candidates=new Map();for(const r of fresh){if(!candidates.has(r.id))candidates.set(r.id,[]);candidates.get(r.id).push(r);}for(const p of old)for(const end of [p.pts[0],p.pts.at(-1)])if(Math.abs(end[axis]-limit)<=1){endpoints++;if((candidates.get(p.id)||[]).some(r=>r.pts.some(q=>(q[axis]-limit)*sign>1)&&polyDistance([end],[r.pts])<=5))continued++;}}
    bounds[label]={endpoints,continued};
  }
  const degree=new Map();for(const e of graph.edges.filter(isMotor)){degree.set(e.a,(degree.get(e.a)||0)+1);degree.set(e.b,(degree.get(e.b)||0)+1);}const circles={};
  for(const radius of [6000,10000]){const classes={};for(const e of graph.edges.filter(isMotor))if(e.pts.slice(1).some((q,i)=>radialCross(e.pts[i],q,radius)))classes[e.c]=(classes[e.c]||0)+1;circles[radius]={crossingMotorEdges:classes,degreeOneNodesWithin450:graph.nodes.filter(n=>degree.get(n.id)===1&&Math.abs(Math.hypot(n.x,n.z)-radius)<=450).length};}
  return {coreByClass:rows,seamGapsByClass:gaps,cityxBounds:bounds,circles,hausdorffMethod:'continuous segment capsule coverage in both directions, threshold 5 m'};
}
export function directedConnectivity(graph,evidence) {
  const edges=graph.edges.filter(isMotor),adj=new Map(),reverse=new Map(),undirected=new Map();
  const add=(m,a,b)=>{if(!m.has(a))m.set(a,[]);m.get(a).push(b);};
  for(const e of edges){for(const m of [adj,reverse,undirected]){if(!m.has(e.a))m.set(e.a,[]);if(!m.has(e.b))m.set(e.b,[]);}add(undirected,e.a,e.b);add(undirected,e.b,e.a);if(e.ow!==2){add(adj,e.a,e.b);add(reverse,e.b,e.a);}if(e.ow!==1){add(adj,e.b,e.a);add(reverse,e.a,e.b);}}
  const components=[],member=new Map();for(const start of [...undirected.keys()].sort((a,b)=>a-b)){if(member.has(start))continue;const nodes=[],stack=[start],id=components.length;member.set(start,id);while(stack.length){const a=stack.pop();nodes.push(a);for(const b of undirected.get(a))if(!member.has(b)){member.set(b,id);stack.push(b);}}components.push({id,nodes,length:0,minId:Math.min(...nodes)});}
  for(const e of edges)components[member.get(e.a)].length+=e.len;
  components.sort((a,b)=>b.length-a.length||a.minId-b.minId);const largest=components[0];if(!largest)return {nodes:0,largestSccNodes:0,share:0};const allowed=new Set(largest.nodes),seen=new Set(),order=[];
  // Iterative DFS avoids call-stack limits on the real OSM graph.
  for(const start of largest.nodes){if(seen.has(start))continue;seen.add(start);const stack=[[start,0]];while(stack.length){const frame=stack.at(-1),next=adj.get(frame[0]);if(frame[1]<next.length){const b=next[frame[1]++];if(allowed.has(b)&&!seen.has(b)){seen.add(b);stack.push([b,0]);}}else{order.push(frame[0]);stack.pop();}}}
  seen.clear();let largestScc=0,sccCount=0;for(const start of order.reverse()){if(seen.has(start))continue;let count=0,stack=[start];seen.add(start);while(stack.length){const a=stack.pop();count++;for(const b of reverse.get(a))if(allowed.has(b)&&!seen.has(b)){seen.add(b);stack.push(b);}}largestScc=Math.max(largestScc,count);sccCount++;}
  if(evidence){const width=1035,height=1035,rgb=Buffer.alloc(width*height*3);for(const e of edges){const owner=member.get(e.a),color=owner===largest.id?[245,245,245]:[55+(owner*71)%190,55+(owner*137)%190,55+(owner*41)%190];for(let i=1;i<e.pts.length;i++){const a=e.pts[i-1],b=e.pts[i],n=Math.max(1,Math.ceil(distance(a,b)/10));for(let j=0;j<=n;j++){const x=Math.floor((a[0]+(b[0]-a[0])*j/n-SQUARE.minX)/20),z=Math.floor((a[1]+(b[1]-a[1])*j/n-SQUARE.minZ)/20);if(x>=0&&x<width&&z>=0&&z<height)rgb.set(color,(z*width+x)*3);}}}writePNG(path.join(evidence,'road_components.png'),width,height,rgb);}
  return {componentMinNodeId:largest.minId,nodes:largest.nodes.length,strongComponents:sccCount,largestSccNodes:largestScc,share:largestScc/largest.nodes.length};
}
export function analyze(out,attach,evidence) {
  const sectors=readRing(out,'sectors').sectors,roads=readRing(out,'roads'),graph=readRing(out,'graph'),water=readRing(out,'water');
  const hw=readFamily(attach,'hw').elements,poi=readFamily(attach,'poi').elements.filter(e=>e.type==='way');
  const fresh=extractPieces([...hw,...poi],loadRoadsDT(),{mode:'cityx'}),diff=cityxDiff(roads);
  diff.cityxModeReextract={snapshotRows:{roads:fresh.roads.length,alleys:fresh.alleys.length,areas:fresh.areas.length},shippedRows:{roads:CITYX_ROADS.length,alleys:CITYX_ALLEYS.length,areas:CITYX_AREAS.length},comparison:cityxDiff(fresh)};
  const result={schema:'hp.ring.analysis/1',agreement:agreement(sectors,water.polygons,evidence),cityxDiff:diff,bfs:waterBfs(sectors,water.polygons,evidence),seams:seams(roads,graph,hw),worldSeam:worldSeam(),directed:directedConnectivity(graph,evidence)};
  writeJSON(path.join(out,'analysis_osm.json'),result);return result;
}
