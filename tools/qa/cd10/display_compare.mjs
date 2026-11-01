// Static display change audit: compare controls independently from painted bars.
import {pathToFileURL} from 'node:url';
import {objectHash,displayHashes} from './geometry_hash.mjs';
import {writeGzip} from '../traffic_cd8_stream.mjs';
const [beforeRoot,afterRoot,out]=process.argv.slice(2);
async function read(root){
  const base=pathToFileURL(root+'/js/').href;
  const [{buildRoadNet},{ROADS_DT},marks,{buildRoadGraph},{separateCarriageways},{createJunctionControl}]=await Promise.all([
    import(base+'roadnet.js'),import(base+'mapdata.js'),import(base+'roadmarks.js'),import(base+'roadgraph.js'),
    import(base+'traffic_lanes.js'),import(base+'traffic_control.js')]);
  const net=buildRoadNet(ROADS_DT,{R:1600,isWater:()=>false,groundHeightNoDeck:()=>2,
    OSM_SIGNALS:marks.OSM_SIGNALS,OSM_CROSSINGS:marks.OSM_CROSSINGS,MARKS:marks.ROAD_MARK_EVIDENCE,
    LABELS:marks.ROAD_MARK_LABELS,MARK_DEFAULT:marks.ROAD_MARK_DEFAULT});
  const graph=buildRoadGraph(ROADS_DT,{radius:1588,margin:60,groundLevel:2.11,junctions:net.junctions});
  separateCarriageways(graph);const controls=createJunctionControl(graph,net);
  const coordinates=[...controls.controls].map(([ref,c])=>[ref,c.stop,c.phase,c.jx,c.jz,c.a.O,c.a.d]);
  const lines=net.signalLines.map(l=>({ref:l.ref,ri:l.ri,x:l.x,z:l.z,stop:l.stop,left:l.left,right:l.right,hw:l.hw,
    yellowCentre:!!l.yellowCentre,tag:ROADS_DT[l.ri]?.traffic?.oneway,graph:graph.edges[l.ref>>1].oneway}));
  let triangles=0;for(const t of net.tiles.values())for(const kind of ['roads','sidewalk'])triangles+=(t[kind]?.index.length||0)/3;
  return {root,hashes:{...displayHashes(net),controls:objectHash(coordinates)},coordinates,lines,triangles};
}
const before=await read(beforeRoot),after=await read(afterRoot);
const changed=before.lines.flatMap(a=>{
  const b=after.lines.find(b=>a.ref===b.ref);
  return objectHash(a)===objectHash(b)?[]:[{before:a,after:b}];
});
const result={before,after,changed,controlsEqual:before.hashes.controls===after.hashes.controls,
  polesEqual:before.hashes.poles===after.hashes.poles,trianglesEqual:before.triangles===after.triangles};
await writeGzip(out,result);
console.log(JSON.stringify({changed:changed.length,refs:changed.map(c=>c.before.ref),controlsEqual:result.controlsEqual,
  polesEqual:result.polesEqual,trianglesEqual:result.trianglesEqual}));
if(!result.controlsEqual||!result.polesEqual||!result.trianglesEqual)process.exitCode=1;
