// E3: capture real generator exports and roadnet output before any runtime edit.
// si is observed immediately after its production assignment; no geometry changes.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {objectHash} from '../cd10/geometry_hash.mjs';
export const sha = x => createHash('sha256').update(x).digest('hex');
export function tileHashes(net){
 const out={};
 for(const [key,tile] of net.tiles){
  const h=createHash('sha256');h.update(key);
  for(const kind of ['roads','sidewalk']){h.update(kind);const m=tile[kind];if(!m)continue;
   for(const [name,a] of Object.entries(m)){h.update(name);h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}
  }out[key]=h.digest('hex');
 }return out;
}
export function controlTables(graph,jc){
 const out={};
 for(const [ref,c] of jc.controls){
  const e=graph.edges[ref>>1],a=c.a,d=a?.d||[a?.dx||0,a?.dz||0];
  const heading=Math.round(Math.atan2(d[1],d[0])*1e6)/1e6;
  const key=[c.j.x.toFixed(1),c.j.z.toFixed(1),heading,String(e.osmId)].join('|');
  (out[key]??=[]).push({ref,s:c.stop,ri:e.ri,osmId:e.osmId,dir:ref&1,junction:[c.j.x,c.j.z],heading,
   points:Array.from(e.xs,(x,i)=>[x,e.zs[i]])});
 }
 return out;
}
export async function capture(root=path.resolve('.')){
 const mod=async name=>import(pathToFileURL(path.join(root,name)));
 const data=await mod('js/mapdata.js'),marks=await mod('js/roadmarks.js');
 const {buildRoadGraph}=await mod('js/roadgraph.js'),{separateCarriageways}=await mod('js/traffic_lanes.js');
 const {createJunctionControl}=await mod('js/traffic_control.js');
 const source=fs.readFileSync(path.join(root,'js/roadnet.js'),'utf8');
 const marker='const si = nAll++;';
 if(source.split(marker).length!==2)throw Error('roadnet si assignment changed; review capture');
 const instrumented=source.replace(marker,marker+' deps.__waySeeds[ri] = si;')
  .replace(/from\s+(['"])(\.\.?\/[^'"]+)\1/g,(_,q,s)=>`from ${q}${pathToFileURL(path.resolve(root,'js',s))}${q}`);
 const {buildRoadNet}=await import('data:text/javascript;base64,'+Buffer.from(instrumented).toString('base64'));
 const si=Array(data.ROADS_DT.length).fill(null);
 const net=buildRoadNet(data.ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,
  // E3's historical road-scope proof predates TRSIG's three Opera signals.
  // Keep its evidence inputs fixed while exercising the current road builder.
  OWNER_SIGNALS:[],
  OSM_SIGNALS:marks.OSM_SIGNALS,OSM_CROSSINGS:marks.OSM_CROSSINGS,MARKS:marks.ROAD_MARK_EVIDENCE,
  LABELS:marks.ROAD_MARK_LABELS,MARK_DEFAULT:marks.ROAD_MARK_DEFAULT,__waySeeds:si});
 const graph=buildRoadGraph(data.ROADS_DT,{radius:1588,margin:60,groundLevel:2.11,junctions:net.junctions});
 separateCarriageways(graph);const jc=createJunctionControl(graph,net);
 const exports={},entries={};for(const [name,value] of Object.entries(data))exports[name]=sha(JSON.stringify(value));
 for(const name of ['ROADS_DT','BRIDGE_WAYS','STREETS','INTERSECTIONS','MEDIANS']){
  const v=data[name];entries[name]=Array.isArray(v)?v.map(x=>sha(JSON.stringify(x))):Object.fromEntries(Object.entries(v).map(([k,x])=>[k,sha(JSON.stringify(x))]));
 }
 const edges=graph.edges.map((e,id)=>({id,ri:e.ri,osmId:e.osmId,L:e.L,hw:e.hw,oneway:e.oneway,a:e.a,b:e.b,points:Array.from(e.xs,(x,i)=>[x,e.zs[i]])}));
 const tables={schema:1,mapdataFileSHA256:sha(fs.readFileSync(path.join(root,'js/mapdata.js'))),exports,entries,
  buildingsFileSHA256:sha(Buffer.from(fs.readFileSync(path.join(root,'js/buildings_real.js'),'latin1').split('\r\n').join('\n'),'latin1')),tiles:tileHashes(net),
  signalLines:objectHash(net.signalLines),poles:objectHash(net.signals),si,stops:controlTables(graph,jc),edges};
 return {tables,net,graph,jc,data};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const i=process.argv.indexOf('--root'),root=i<0?path.resolve('.'):path.resolve(process.argv[i+1]);
 const j=process.argv.indexOf('--out'),out=j<0?'tests/net/traffic_cd12c_base_tables.json':process.argv[j+1];
 const {tables}=await capture(root);fs.writeFileSync(out,JSON.stringify(tables)+'\n');
 console.log(JSON.stringify({out,exports:Object.keys(tables.exports).length,roads:tables.si.length,tiles:Object.keys(tables.tiles).length,controls:Object.values(tables.stops).flat().length}));
}
