// Offline, deterministic, licensed data only. Never rewrites mapdata or RB01.
// node tools/gen_cityx.mjs --csv <existing fetch_overture.py CSV>
import fs from 'node:fs';
import path from 'node:path';
import {register} from 'node:module';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {CITYX_TILE as T,CITYX_CORE,CITYX_BOUNDS,cityxInBounds} from '../js/cityx_policy.js';
import {ROADS_DT,MEDIANS,PARKS,BRIDGE_WAYS,CITYX_ROADS} from '../js/mapdata.js';
import {groundHeightNoDeck,groundHeight,isWater,ELEVATED_RI,BRIDGES,waterSD} from '../js/terrain.js';
import {buildRoadNet} from '../js/roadnet.js';
import {trimRoadEnds} from '../js/roadgraph.js';
import {SIDEWALK_BY_ROAD,SIDEWALK_DEFAULT} from '../js/sidewalks.js';
import * as marks from '../js/roadmarks.js';
import {decodeRB,heightOf,WALL_PALETTE,ROOF_PALETTE,FLAG} from '../js/buildings_data.js';
import {RB_B64} from '../js/buildings_real.js';
import {buildFacadeAtlas,MOD} from '../js/facade_atlas.js';
import {centroid,absArea,outward,Grid,overlapArea,bbox,clipHalf,segDist,pointInPoly} from './bgeom.mjs';
register('./cityx_node_loader.mjs',import.meta.url);
const THREE=await import('three');
buildFacadeAtlas(64,{layoutOnly:true});
const {makeDeckIndex}=await import('../js/bridges.js');
const sha=b=>createHash('sha256').update(b).digest('hex');
const round=v=>Math.round(v*100)/100;
function query(grid,bb,pad=0){const ids=[];grid.query([bb[0]-pad,bb[1]-pad,bb[2]+pad,bb[3]+pad],id=>ids.push(id));return ids;}
export function csvLine(s){const out=[];let value='',quoted=false;for(let i=0;i<s.length;i++){const c=s[i];if(c==='"'){if(quoted&&s[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){out.push(value);value='';}else value+=c;}out.push(value);return out;}
function buffer(){return {position:[],normal:[],uv:[],color:[],aFac:[],aFp:[],index:[]};}
function vertex(g,p,n,uv,color,fac){const i=g.position.length/3;g.position.push(...p);g.normal.push(...n);g.uv.push(...uv);g.color.push(...color);g.aFac.push(...fac);g.aFp.push(255,255,255,255);return i;}
const linear=hex=>new THREE.Color(hex).toArray().map(x=>Math.round(x*255));
function extrude(g,b){
  const [P,h,style,wall,roof,seed]=b,base=2,top=base+h,fl=Math.max(1,Math.round((h-3.9)/3.3+1));
  const wc=linear(wall),rc=linear(roof),f=[seed&255,9,style,fl];
  for(let i=0;i<P.length;i++){
    const a=P[i],b=P[(i+1)%P.length],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<.05)continue;
    const n=[-dz/L,0,dx/L],q=g.position.length/3;
    vertex(g,[a[0],base,a[1]],n,[0,0],wc,f);vertex(g,[b[0],base,b[1]],n,[L/4,0],wc,f);
    vertex(g,[b[0],top,b[1]],n,[L/4,h],wc,f);vertex(g,[a[0],top,a[1]],n,[0,h],wc,f);
    g.index.push(q,q+1,q+2,q,q+2,q+3);
  }
  const q=g.position.length/3;
  for(const p of P)vertex(g,[p[0],top,p[1]],[0,1,0],[p[0]/4,p[1]/4],rc,[seed&255,4,style===5?MOD.R_TON:MOD.R_CONC,fl]);
  for(const tri of THREE.ShapeUtils.triangulateShape(P.map(p=>new THREE.Vector2(...p)),[])){
    // Three's 2D triangulation is CCW in XY; XZ needs the reverse winding.
    g.index.push(q+tri[0],q+tri[2],q+tri[1]);
  }
}
const types={position:['Float32Array',3],normal:['Int8Array',3],uv:['Float32Array',2],color:['Uint8Array',3],aFac:['Uint8Array',4],aFp:['Uint8Array',4],aSurf:['Float32Array',4],aZeb:['Float32Array',2],index:['Uint32Array',1]};
function pack(g){const out={};for(const [k,a]of Object.entries(g)){if(!a.length)continue;const [type,size]=types[k];const A=new globalThis[type](k==='normal'?Array.from(a,x=>round(x*127)):a);out[k]={type,size,data:Buffer.from(A.buffer).toString('base64')};}return out;}
function cost(g){let bytes=0;for(const [k,a]of Object.entries(g))bytes+=a.length*globalThis[types[k][0]].BYTES_PER_ELEMENT;return {triangles:g.index.length/3,bytes};}
export function triangleKey(g,k){return [0,1,2].map(j=>{const i=g.index[k+j]*3;return `${g.position[i]},${g.position[i+1]},${g.position[i+2]}`;}).sort().join('|');}
export function roadDeps(extended=false){
  const decks=makeDeckIndex(BRIDGE_WAYS),dr=new Set(BRIDGE_WAYS.filter(b=>b.kind==='deck').flatMap(b=>b.ri));
  const roads=trimRoadEnds(ROADS_DT,(x,z)=>{const t=decks.topAt(x,z,.6),h=groundHeight(x,z);return t>h+.5&&t-h<5.5;},ri=>ELEVATED_RI.has(ri)).roads;
  const gap=(ri,x,z)=>BRIDGE_WAYS.some(b=>b.kind==='deck'&&b.ri.includes(ri)&&b.pts.some((a,i)=>{
    if(i<(b.i0??0)||i>=(b.i1??b.pts.length-1))return false;const q=b.pts[i+1],dx=q[0]-a[0],dz=q[1]-a[1],l=dx*dx+dz*dz,t=((x-a[0])*dx+(z-a[1])*dz)/l;
    return t>=0&&t<=1&&Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)<4;
  }));
  return {roads:extended?[...roads,...CITYX_ROADS]:roads,deps:{groundHeightNoDeck,groundHeight,isWater,LAND_H:2,R:CITYX_CORE,T,MEDIANS,bridges:BRIDGES.slice(1),
    skipWay:ri=>ELEVATED_RI.has(ri)&&!dr.has(ri),deckGapAt:gap,swTypeOf:ri=>SIDEWALK_BY_ROAD[ri]||SIDEWALK_DEFAULT,
    MARKS:marks.ROAD_MARK_EVIDENCE,LABELS:marks.ROAD_MARK_LABELS,OSM_SIGNALS:marks.OSM_SIGNALS,OSM_CROSSINGS:marks.OSM_CROSSINGS,PAVE:marks.ROAD_PAVE_EVIDENCE,MARK_DEFAULT:marks.ROAD_MARK_DEFAULT,PARKS}};
}
export async function generate(csvFile,outDir){
  const started=performance.now(),tiles=new Map(),buildings=[],coreHash=sha(fs.readFileSync(new URL('../js/mapdata.js',import.meta.url),'utf8').replace(/\r\n/g,'\n'));
  const tile=(x,z)=>{const key=`${x},${z}`;if(!tiles.has(key))tiles.set(key,{key,x,z,buildings:[],props:[],junctions:[],meshes:{}});return tiles.get(key);};
  const {roads,deps}=roadDeps();console.log('CITYX roadnet core/extension...');
  const core=buildRoadNet(roads,deps),baseFull=buildRoadNet(roads,{...deps,emitRadius:5100}),full=buildRoadNet(roadDeps(true).roads,{...deps,emitRadius:5100});
  const coreTotal=[...core.tiles.values()].reduce((s,t)=>s+(t.roads?.index.length||0)/3+(t.sidewalk?.index.length||0)/3,0);
  let maxCoreRoadRadius=0;
  for(const t of core.tiles.values())for(const kind of ['roads','sidewalk']){const g=t[kind];if(g)for(let i=0;i<g.position.length;i+=3)maxCoreRoadRadius=Math.max(maxCoreRoadRadius,Math.hypot(g.position[i],g.position[i+2]));}
  const roadSeam=Math.ceil(maxCoreRoadRadius+2);
  let removed=0,extra=0,missing=0,compared=0;
  // The old network owns the entire outer edge of its last primitive. Beyond
  // that boundary the extended junction graph takes over. No old cap/turn is
  // removed or overdrawn when a new continuation changes the outer graph.
  for(const network of [{net:baseFull,band:true},{net:full,band:false}])for(const [key,t]of network.net.tiles){
    const [x,z]=key.split(',').map(Number);if(!cityxInBounds((x+.5)*T,(z+.5)*T))continue;
    for(const kind of ['roads','sidewalk']){
      const g=t[kind];if(!g)continue;const old=core.tiles.get(key)?.[kind],seen=new Set();
      if(old)for(let k=0;k<old.index.length;k+=3)seen.add(triangleKey(old,k));
      if(network.band)compared+=(old?.index.length||0)/3;const remaining=new Set(seen);
      const B={position:[],normal:[],uv:[],aSurf:[],aZeb:[],index:[]},remap=new Map();
      for(let k=0;k<g.index.length;k+=3){const s=triangleKey(g,k);if(seen.has(s)){remaining.delete(s);removed++;continue;}
        const radii=[0,1,2].map(j=>{const i=g.index[k+j]*3;return Math.hypot(g.position[i],g.position[i+2]);});
        if(network.band?Math.min(...radii)>roadSeam:Math.max(...radii)<=roadSeam)continue;
        extra++;for(let j=0;j<3;j++){const i=g.index[k+j];if(!remap.has(i)){remap.set(i,B.position.length/3);for(const a of ['position','normal','uv','aSurf','aZeb']){const n=types[a][1];B[a].push(...g[a].subarray(i*n,(i+1)*n));}}B.index.push(remap.get(i));}
      }
      if(network.band)missing+=remaining.size;if(B.index.length)tile(x,z).meshes[kind+(network.band?'Band':'')]=B;
    }
  }
  if(missing)throw Error(`CITYX would change ${missing} core road triangles`);
  const segGrid=new Grid(60),segments=[];
  roadDeps(true).roads.forEach(r=>{let start=0;r.pts.slice(1).forEach((b,i)=>{const a=r.pts[i];const id=segments.length;segments.push({a,b,r,start});start+=Math.hypot(b[0]-a[0],b[1]-a[1]);segGrid.insert(id,[Math.min(a[0],b[0])-20,Math.min(a[1],b[1])-20,Math.max(a[0],b[0])+20,Math.max(a[1],b[1])+20]);});});
  const D=decodeRB(RB_B64); // exact existing band; never touch the shared runtime D.dead.
  for(let b=0;b<D.nB;b++){
    const P=[];for(let v=D.vStart[b];v<D.vStart[b+1];v++)P.push([round(D.x[v]),round(D.z[v])]);
    const [x,z]=centroid(P),r=Math.hypot(x,z);if(r<=1600||r>1750||!cityxInBounds(x,z)||isWater(x,z))continue;
    buildings.push([outward(P),heightOf(D.floors[b]),D.style[b],WALL_PALETTE[D.wall[b]%WALL_PALETTE.length],ROOF_PALETTE[(D.roof[b]>>4)%ROOF_PALETTE.length],D.seed[b]]);
  }
  const raw=fs.readFileSync(csvFile),lines=raw.toString('utf8').split(/\r?\n/),hdr=csvLine(lines[0]),ix=k=>hdr.indexOf(k),occupancy=new Grid(32),polys=[];
  let sourceCount=0,clipped=0;const mall=[];
  const ux=111320*Math.cos(20.85750*Math.PI/180);
  // Large OSM retail footprint wins over the lower-priority ML roof fragments.
  // Public data contains no source business names: this UUID is geometry identity only.
  const retailId='8a915d1a-881d-43a3-8b96-dfe6e931709e';
  const sourceLines=lines.slice(1).sort((a,b)=>Number(b.startsWith(retailId))-Number(a.startsWith(retailId)));
  for(const line of sourceLines){
    if(!line)continue;const F=csvLine(line),wkt=F[ix('wkt')],m=wkt.match(/\(\(([^()]*)\)/);if(!m)continue;
    let P=m[1].split(',').map(s=>s.trim().split(/\s+/).map(Number)).map(([lo,la])=>[round((lo-106.68182)*ux),round(-(la-20.85750)*110574)]);P.pop();
    if(P.length<3)continue;let [x,z]=centroid(P);if(Math.hypot(x,z)<=1750||!cityxInBounds(x,z)||waterSD(x,z)<5||groundHeightNoDeck(x,z)<1)continue;
    const BB=bbox(P),near=query(segGrid,BB,20);let changed=false;
    for(const i of near){const {a,b,r}=segments[i];if(segDist(x,z,...a,...b)>100)continue;const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<1)continue;
      const nx=-dz/L,nz=dx/L,side=(x-a[0])*nx+(z-a[1])*nz>=0?1:-1;
      // Clip only segments whose projection overlaps the footprint, never the infinite continuation of a remote street.
      const ts=P.map(p=>((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(L*L));if(Math.max(...ts)<0||Math.min(...ts)>1)continue;
      const hw=(r.w>0?r.w/2:({p:6.5,s:5,t:4,r:2.75,w:1.75,h:1.5}[r.c]||2.75)),sw=r.sw??({p:3.64,s:3.5,t:3,r:2,w:0,h:0}[r.c]||0),off=hw+sw+.35;
      if(P.some(p=>((p[0]-a[0])*nx+(p[1]-a[1])*nz)*side<off)){
        const pieces=clipHalf(P,nx*side,nz*side,(a[0]*nx+a[1]*nz)*side+off);
        P=pieces.sort((a,b)=>absArea(b)-absArea(a))[0]||[];changed=true;if(P.length<3)break;
      }
    }
    if(P.length<3||absArea(P)<6)continue;[x,z]=centroid(P);const bounds=bbox(P);
    if(query(occupancy,bounds).some(i=>overlapArea(P,polys[i])>absArea(P)*.5))continue;
    const index=polys.length;polys.push(P);occupancy.insert(index,bounds);sourceCount++;if(changed)clipped++;
    const isRetail=F[ix('id')]===retailId;
    const cls=(F[ix('class')]+' '+F[ix('subtype')]+(isRetail?' retail':'')).toLowerCase(),area=absArea(P),seed=parseInt(sha(F[ix('id')]).slice(0,8),16)>>>0;
    let style=/industrial|warehouse|manufactur|shed/.test(cls)?5:/commercial|office|retail/.test(cls)?3:/education|medical|civic|hospital/.test(cls)?6:/apartments/.test(cls)?2:area>350?4:0;
    const floors=Math.max(1,Math.min(30,Number(F[ix('num_floors')])||(/industrial/.test(cls)?1:2+seed%3)));
    const height=Math.min(120,Math.max(3.9,Number(F[ix('height')])||(isRetail?18:heightOf(floors))));
    if(isRetail)style=7;
    const wall=isRetail?0xe5e1d7:WALL_PALETTE[seed%WALL_PALETTE.length],roof=isRetail?0x89969b:ROOF_PALETTE[(seed>>>8)%ROOF_PALETTE.length];
    const b=[outward(P.map(p=>p.map(round))),round(height),style,wall,roof,seed&65535];buildings.push(b);
    if(area>12000&&/retail|commercial/.test(cls))mall.push({x:round(x),z:round(z),area:round(area),label:'Trung tâm thương mại'});
  }
  for(const b of buildings){const bb=bbox(b[0]);for(let x=Math.floor(bb[0]/T);x<=Math.floor(bb[2]/T);x++)for(let z=Math.floor(bb[1]/T);z<=Math.floor(bb[3]/T);z++)if(cityxInBounds((x+.5)*T,(z+.5)*T))tile(x,z).buildings.push(b);}
  for(const j of full.junctions)if(Math.hypot(j.x,j.z)>1600&&cityxInBounds(j.x,j.z))tile(Math.floor(j.x/T),Math.floor(j.z/T)).junctions.push(j);
  // Deterministic paired tree/lamp sites, checked against road junctions and footprints.
  for(const {a,b,r,start}of segments){if(!'pstr'.includes(r.c))continue;const L=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/L,nz=(b[0]-a[0])/L;
    const hw=r.w>0?r.w/2:({p:6.5,s:5,t:4,r:2.75}[r.c]),sw=r.sw??({p:3.64,s:3.5,t:3,r:2}[r.c]);if(sw<1.4)continue;
    for(let s=((16-start)%28+28)%28;s<L;s+=28)for(const side of [-1,1]){
      const x=round(a[0]+(b[0]-a[0])*s/L+nx*side*(hw+.75)),z=round(a[1]+(b[1]-a[1])*s/L+nz*side*(hw+.75));
      if(Math.hypot(x,z)<1840||!cityxInBounds(x,z)||isWater(x,z)||full.nearJunction(x,z,8))continue;
      const t=tile(Math.floor(x/T),Math.floor(z/T));if(t.buildings.some(b=>pointInPoly(b[0],x,z)))continue;
      t.props.push([x,z,(Math.round((start+s)/28)&1),round(Math.atan2(nx*side,nz*side))]);
    }
  }
  fs.mkdirSync(outDir,{recursive:true});const manifest={version:1,tileSize:T,bounds:CITYX_BOUNDS,coreRadius:1600,
    sources:{csvSha256:sha(raw),mapdataSha256:coreHash,rbSha256:sha(RB_B64)},roadAudit:{coreTrianglesRetained:coreTotal,coreTrianglesCompared:compared,coreOutsideExtension:coreTotal-compared,extraTriangles:extra,missingCoreTriangles:missing,coreRadius:1600,signallingRadius:1600,outerOSMPieces:CITYX_ROADS.length,roadSeam},
    buildings:{bandAndExtension:buildings.length,rawAccepted:sourceCount,clipped},mall,tiles:[]};
  for(const t of [...tiles.values()].sort((a,b)=>a.x-b.x||a.z-b.z)){
    if(Math.hypot((t.x+.5)*T,(t.z+.5)*T)+T*.71<1600)continue;
    if(t.buildings.length){for(const b of t.buildings){const name=b[2]===7?'mall':'buildings';t.meshes[name]||=buffer();extrude(t.meshes[name],b);}}
    const ground=buffer();for(let x=t.x*T;x<(t.x+1)*T;x+=15)for(let z=t.z*T;z<(t.z+1)*T;z+=15){
      const P=[[x,z],[x,z+15],[x+15,z+15],[x+15,z]],q=ground.position.length/3;
      for(const [px,pz]of P){const h=groundHeightNoDeck(px,pz),c=h<1?[83,102,90]:[102,108,96];vertex(ground,[px,h+.015,pz],[0,1,0],[px/15,pz/15],c,[0,0,0,0]);}
      ground.index.push(q,q+1,q+2,q,q+2,q+3);
    }t.meshes.ground=ground;
    let triangles=0,bytes=0,calls=0;for(const [k,g]of Object.entries(t.meshes)){const c=cost(g);triangles+=c.triangles;bytes+=c.bytes;calls++;t.meshes[k]=pack(g);}
    // Instance geometries/matrices included conservatively (four meshes, shared geometry counted per cell).
    const propTriangles=t.props.length*120;triangles+=propTriangles;bytes+=t.props.length*5*64+16384;calls+=t.props.length?5:0;
    const content=gzipSync(JSON.stringify(t),{level:9}),file=`${t.x}_${t.z}.json.gz`;fs.writeFileSync(path.join(outDir,file),content);
    manifest.tiles.push({key:t.key,x:t.x,z:t.z,file,triangles,bytes,calls,downloadBytes:content.length,sha256:sha(content),buildings:t.buildings.length,props:t.props.length});
  }
  fs.writeFileSync(path.join(outDir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  console.log(JSON.stringify({tiles:manifest.tiles.length,buildings:manifest.buildings,mall,roads:manifest.roadAudit,downloadMiB:manifest.tiles.reduce((s,t)=>s+t.downloadBytes,0)/1048576,ms:Math.round(performance.now()-started)},null,2));return manifest;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const i=process.argv.indexOf('--csv');if(i<0)throw Error('Pass --csv with the existing licensed Overture CSV');
  await generate(process.argv[i+1],fileURLToPath(new URL('../content/cityx/',import.meta.url)));
}
