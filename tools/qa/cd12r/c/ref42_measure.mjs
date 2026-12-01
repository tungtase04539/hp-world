// Read-only adaptation of cd12c/ref42_measure and capture/controlTables.
// Numeric geometry is retained exactly; only source-text CRLF is normalised.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {capture} from '../../cd12c/base_tables.mjs';

const sha=value=>createHash('sha256').update(value).digest('hex');
export function canonical(value){
  const seen=new Map();
  function visit(v){
    if(typeof v==='number'&&(!Number.isFinite(v)||Object.is(v,-0)))return {$number:String(v),negativeZero:Object.is(v,-0)};
    if(v===undefined)return {$undefined:true};
    if(v===null||typeof v!=='object')return v;
    if(seen.has(v))return {$ref:seen.get(v)};
    const id=seen.size;seen.set(v,id);
    if(Array.isArray(v)||ArrayBuffer.isView(v))return {$id:id,values:Array.from(v,visit)};
    return {$id:id,fields:Object.fromEntries(Object.keys(v).sort().map(k=>[k,visit(v[k])]))};
  }
  return visit(value);
}
export const canonicalHash=value=>sha(JSON.stringify(canonical(value)));

export function findEntry(graph,jc){
  const entries=[...jc.controls].filter(([ref])=>{
    const e=graph.edges[ref>>1],n=e.xs.length-1;
    if(e.osmId!==37859884||(ref&1)!==0)return false;
    const dx=e.xs[n]-e.xs[n-1],dz=e.zs[n]-e.zs[n-1],len=Math.hypot(dx,dz);
    return Math.hypot(e.xs[n]+47.159729,e.zs[n]-168.312805)<1&&
      (dx*.974035034-dz*.226397332)/len>.999;
  });
  if(entries.length!==1)throw Error(`OSM/direction/endpoint/heading matched ${entries.length} entries`);
  return entries[0];
}

export function projectMouth(e,dir,a){
  const mouth={x:a.O[0]+a.d[0]*a.spec.trim,z:a.O[1]+a.d[1]*a.spec.trim};
  let distance=Infinity,along=0,acc=0,projection;
  for(let i=0;i<e.xs.length-1;i++){
    const dx=e.xs[i+1]-e.xs[i],dz=e.zs[i+1]-e.zs[i],len=Math.hypot(dx,dz);
    if(!len)continue;
    const t=Math.max(0,Math.min(1,((mouth.x-e.xs[i])*dx+(mouth.z-e.zs[i])*dz)/(len*len)));
    const x=e.xs[i]+t*dx,z=e.zs[i]+t*dz,d=Math.hypot(mouth.x-x,mouth.z-z);
    if(d<distance){distance=d;along=acc+t*len;projection={x,z,segment:i,t};}
    acc+=len;
  }
  if(!projection)throw Error('Cannot project mouth onto an empty incoming edge');
  return {mouth,projection,projectionError:distance,mouthS:dir?acc-along:along,projectedEdgeLength:acc};
}

export function stripeRecord(net,line,MK){
  const vertices=[],triangles=[],groups=[];
  for(const [tile,data]of net.tiles){
    const m=data.roads;if(!m)continue;
    const selected=new Map();let previous=-2,group;
    for(let i=0;i<m.aSurf.length/4;i++){
      if(!(m.aSurf[i*4+1]&(MK.STOP0|MK.STOP1)))continue;
      const dx=m.position[i*3]-line.x,dz=m.position[i*3+2]-line.z;
      const along=dx*line.tx+dz*line.tz,lat=-dx*line.tz+dz*line.tx;
      if(!(along>-.01&&along<.41&&Math.abs(lat)<line.hw+.5))continue;
      if(i!==previous+1){group={tile,vertices:[]};groups.push(group);}previous=i;
      const vertex={tile,position:Array.from(m.position.slice(i*3,i*3+3)),
        normal:Array.from(m.normal.slice(i*3,i*3+3)),uv:Array.from(m.uv.slice(i*2,i*2+2)),
        aSurf:Array.from(m.aSurf.slice(i*4,i*4+4)),aZeb:Array.from(m.aZeb.slice(i*2,i*2+2))};
      selected.set(i,vertices.length);group.vertices.push(vertices.length);vertices.push(vertex);
    }
    if(selected.size)for(let k=0;k<m.index.length;k+=3){
      const ids=Array.from(m.index.slice(k,k+3));
      if(ids.every(i=>selected.has(i)))triangles.push(ids.map(i=>selected.get(i)));
    }
  }
  return {stripes:groups.length,vertices,groups,triangles};
}

function geometryKey(e,dir,j){
  return JSON.stringify({osmId:e.osmId,dir,junction:[j.x,j.z],points:Array.from(e.xs,(x,i)=>[x,e.zs[i]])});
}
export function measureCaptured({net,graph,jc,tables},edgePoint,MK){
  const [ref,c]=findEntry(graph,jc),e=graph.edges[ref>>1],point={};edgePoint(e,ref&1,c.stop,point);
  const lines=net.signalLines.filter(l=>l.ref===ref);
  if(lines.length!==1)throw Error(`Target has ${lines.length} signal entry records`);
  const line=lines[0],mouth=projectMouth(e,ref&1,c.a),stripe=stripeRecord(net,line,MK);
  const entries=net.signalLines.map(l=>{
    const control=jc.controls.get(l.ref);if(!control)throw Error(`Missing control for signal ${l.ref}`);
    const edge=graph.edges[l.ref>>1],key=geometryKey(edge,l.ref&1,control.j);
    const raw={line:l,stripe:stripeRecord(net,l,MK),poles:net.signals.filter(s=>s.entry===l.ref)};
    return {key,ref:l.ref,sha256:canonicalHash(raw),records:canonical(raw)};
  }).sort((a,b)=>a.key.localeCompare(b.key,'en'));
  if(new Set(entries.map(r=>r.key)).size!==entries.length)throw Error('Duplicate signal geometry key');
  const otherEntries=entries.filter(r=>r.ref!==ref);
  const stops=Object.entries(tables.stops).flatMap(([tableKey,rows])=>rows.map(row=>({tableKey,...row})))
    .filter(row=>row.ref!==ref).map(row=>{
      const edge=graph.edges[row.ref>>1],control=jc.controls.get(row.ref);
      const {ref:label,...geometry}=row;
      return {key:geometryKey(edge,label&1,control.j),ref:label,stopS:row.s,sha256:canonicalHash(geometry)};
    }).sort((a,b)=>a.key.localeCompare(b.key,'en'));
  return {target:{identity:{ref,osmId:e.osmId,dir:ref&1,endpoint:[e.xs.at(-1),e.zs.at(-1)],
      heading:[point.tx,point.tz]},arm:{O:c.a.O,d:c.a.d,trim:c.a.spec.trim},compoundCentre:[c.j.x,c.j.z],
      ...mouth,stopS:c.stop,stopCoordinates:{x:point.x,z:point.z},gap:mouth.mouthS-c.stop,
      centreDistance:Math.hypot(point.x-c.j.x,point.z-c.j.z),
      stripePosition:{x:line.x,z:line.z},stripeStopDifference:Math.hypot(point.x-line.x,point.z-line.z),stripe},
    signalEntryCount:entries.length,otherSignalEntryCount:otherEntries.length,
    other75SHA256:canonicalHash(otherEntries.map(({key,sha256})=>({key,sha256}))),otherEntries,
    otherControlStopsSHA256:canonicalHash(stops.map(({key,sha256})=>({key,sha256}))),otherStops:stops};
}

function changedRecords(before,after){
  const old=new Map(before.map(r=>[r.key,r])),now=new Map(after.map(r=>[r.key,r]));
  return [...new Set([...old.keys(),...now.keys()])].sort().flatMap(key=>
    old.get(key)?.sha256===now.get(key)?.sha256?[]:[{key,before:old.get(key)??null,after:now.get(key)??null}]);
}
export function compareMeasurements(before,after){
  const signalChanges=changedRecords(before.otherEntries,after.otherEntries);
  const stopChanges=changedRecords(before.otherStops,after.otherStops);
  return {other75Identical:before.otherSignalEntryCount===75&&after.otherSignalEntryCount===75&&!signalChanges.length,
    otherControlStopsIdentical:!stopChanges.length,signalChanges,stopChanges,
    mouthRequirementPassed:after.target.gap>=0&&after.target.gap<=3,
    stripeRequirementPassed:after.target.stripeStopDifference<=.3&&after.target.stripe.stripes===1&&
      after.target.stripe.vertices.length===4&&after.target.stripe.triangles.length===2};
}

function sourceHashes(root){
  return Object.fromEntries(['traffic_control.js','traffic.js','traffic_movements.js','traffic_lanes.js',
    'traffic_rules.js','signal_display.js','roadnet.js','roadgraph.js','mapdata.js','roadmarks.js'].map(name=>{
    const bytes=fs.readFileSync(path.join(root,'js',name));
    return ['js/'+name,{exactSHA256:sha(bytes),textCRLFSHA256:sha(Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1'))}];
  }));
}
async function main(){
  const args=process.argv.slice(2),options={};
  for(let i=0;i<args.length;i+=2){
    if(!['--before','--after','--out'].includes(args[i])||!args[i+1]||options[args[i]])throw Error('Expected --before ROOT --after ROOT --out FILE');
    options[args[i]]=path.resolve(args[i+1]);
  }
  if(Object.keys(options).length!==3)throw Error('Expected --before ROOT --after ROOT --out FILE');
  const result={schema:'cd12rc-ref42/1',roots:{before:options['--before'],after:options['--after']},
    numericPolicy:'No geometry rounding or numeric normalisation; source text hashes normalise CRLF only.',
    sourceHashes:{}};
  for(const name of ['before','after']){
    const root=options['--'+name],{edgePoint}=await import(pathToFileURL(path.join(root,'js/roadgraph.js'))),
      {MK}=await import(pathToFileURL(path.join(root,'js/roadnet.js')));
    result[name]=measureCaptured(await capture(root),edgePoint,MK);result.sourceHashes[name]=sourceHashes(root);
  }
  result.comparison=compareMeasurements(result.before,result.after);
  fs.mkdirSync(path.dirname(options['--out']),{recursive:true});
  fs.writeFileSync(options['--out'],JSON.stringify(result,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify({out:options['--out'],beforeGap:result.before.target.gap,afterGap:result.after.target.gap,...result.comparison}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
