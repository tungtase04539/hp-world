import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {buildRoadGraph, deckRoads, edgePoint, edgeY} from '../js/roadgraph.js';
import {separateCarriageways} from '../js/traffic_lanes.js';
import {buildRoadNet} from '../js/roadnet.js';
import {BRIDGE_WAYS} from '../js/mapdata.js';
import {OSM_SIGNALS, OSM_CROSSINGS} from '../js/roadmarks.js';
import {signalState, signalPhase, directionAllowed, turnAllowed} from '../js/traffic_rules.js';
import {compileRules, selectFiles} from '../tools/build_pages.mjs';

const root = new URL('../', import.meta.url);
const generator = new URL('tools/gen_cityx_traffic.mjs', root);
const artifact = new URL('content/cityx/traffic.json.gz', root);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
// Independent wire expectation: compare exact serialized values, never an
// epsilon. Float32 storage and plan timing assertions below remain byte exact.
const wire = v => v===undefined?v:JSON.parse(JSON.stringify(v,(_k,q)=>typeof q==='number'&&Math.fround(q)!==q?+q.toFixed(10):q));
// Cache immutable JSON text, never the mutable validation object. Each case
// gets its own parse; negative cases additionally clone before every mutation.
let productionJSON;
const read = () => JSON.parse(productionJSON ??= gunzipSync(fs.readFileSync(artifact)).toString('utf8'));
const tool = () => import(generator);
const cloneDeps = deps => Object.fromEntries(Object.entries(deps).map(([k,v]) =>
  [k, Array.isArray(v) ? structuredClone(v) : v]));
let oraclePromise;
function oracle() {
  return oraclePromise ??= (async () => {
    const {roadDeps} = await import('../tools/gen_cityx.mjs');
    const {roads,deps} = roadDeps();
    const before = JSON.stringify([roads, deps.MARKS]);
    const trafficRoads = deckRoads(roads, BRIDGE_WAYS, {roadTop:.11});
    const net = buildRoadNet(roads, {...cloneDeps(deps), trafficRoads});
    const graph = buildRoadGraph(trafficRoads, {radius:1588, margin:60, groundLevel:2.11, junctions:net.junctions});
    separateCarriageways(graph);
    assert.equal(JSON.stringify([roads,deps.MARKS]), before, 'independent builds must not annotate imported evidence');
    // Only junctions participate in assertions. Do not retain mesh tiles,
    // query closures and signal buffers for the lifetime of all eleven cases.
    return {trafficRoads,net:{junctions:net.junctions},graph};
  })().catch(error => {
    oraclePromise = undefined;
    throw error;
  });
}
after(() => { productionJSON = undefined; oraclePromise = undefined; });
function typed(g) {
  return {nodes:g.nodes, edges:g.edges.map(e => ({...e,
    xs:Float32Array.from(e.xs), zs:Float32Array.from(e.zs), cum:Float32Array.from(e.cum),
    ys:e.ys === null ? null : Float32Array.from(e.ys)}))};
}
// Independent analytic segment/circle clipping, including tangencies and
// a segment with both endpoints outside a disc. No graph snapping lives here.
function bandRanges(e, inner=1588, outer=1849) {
  const ranges=[];
  for(let k=0;k<e.xs.length-1;k++) {
    const x=e.xs[k],z=e.zs[k],dx=e.xs[k+1]-x,dz=e.zs[k+1]-z;
    const A=dx*dx+dz*dz, B=2*(x*dx+z*dz), cuts=[0,1];
    for(const r of [inner,outer]) {
      const D=B*B-4*A*(x*x+z*z-r*r);
      if(D>=0)for(const t of [(-B-Math.sqrt(D))/(2*A),(-B+Math.sqrt(D))/(2*A)])if(t>0&&t<1)cuts.push(t);
    }
    cuts.sort((a,b)=>a-b);
    for(let n=1;n<cuts.length;n++) {
      const lo=cuts[n-1],hi=cuts[n],m=(lo+hi)/2,r=Math.hypot(x+m*dx,z+m*dz);
      if(r<inner-1e-8||r>outer+1e-8)continue;
      const from=e.cum[k]+lo*(e.cum[k+1]-e.cum[k]),to=e.cum[k]+hi*(e.cum[k+1]-e.cum[k]);
      if(ranges.length&&Math.abs(ranges.at(-1)[1]-from)<1e-6)ranges.at(-1)[1]=to;
      else ranges.push([from,to]);
    }
    for(const t of cuts) {
      const r=Math.hypot(x+t*dx,z+t*dz),s=e.cum[k]+t*(e.cum[k+1]-e.cum[k]);
      if(r>=inner-1e-8&&r<=outer+1e-8&&!ranges.some(([a,b])=>s>=a-1e-6&&s<=b+1e-6))ranges.push([s,s]);
    }
  }
  return ranges.sort((a,b)=>a[0]-b[0]);
}
function pos(e,dir,s) { const p=edgePoint(e,dir,s,{}); return [p.x,edgeY(e,dir,s)??2.11,p.z]; }
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const inside=(p,b)=>p[0]>=b.minX&&p[0]<b.maxX&&p[1]>=b.minZ&&p[1]<b.maxZ;
function projectXZ(e,x,z) {
  const choices=[];
  for(let k=1;k<e.cum.length;k++) {
    const ax=e.xs[k-1],az=e.zs[k-1],dx=e.xs[k]-ax,dz=e.zs[k]-az;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    choices.push({s:e.cum[k-1]+t*(e.cum[k]-e.cum[k-1]),d:Math.hypot(x-ax-t*dx,z-az-t*dz)});
  }
  return choices.sort((a,b)=>a.d-b.d||a.s-b.s)[0].s;
}
function independentBreakpoints(e,extended,dir) {
  const points=[];
  for(const f of extended.edges)if(f.ri===e.ri&&f.osmId===e.osmId&&directionAllowed(f,dir)&&f.kind===e.kind&&f.oneway===e.oneway&&f.hw===e.hw&&f.sw===e.sw&&f.c===e.c) {
    for(let k=0;k<f.cum.length;k++) {
      const forward=projectXZ(e,f.xs[k],f.zs[k]),s=dir?e.L-forward:forward;
      if(k!==0&&k!==f.cum.length-1&&!Array.from(e.cum).some(v=>Math.abs(v-forward)<1e-5))continue;
      if(distance(pos(e,dir,s),pos(f,0,f.cum[k]))<=.5+1e-9)points.push(s);
    }
    for(const s of [0,e.L]) {
      const p=pos(e,dir,s),forward=projectXZ(f,p[0],p[2]);
      if(distance(p,pos(f,0,forward))<=.5+1e-9)points.push(s);
    }
  }
  return points;
}

test('E5a ships the import-safe generator and the real gzip sidecar', async () => {
  assert.ok(fs.existsSync(generator) && fs.existsSync(artifact),
    'missing feature: tools/gen_cityx_traffic.mjs and/or content/cityx/traffic.json.gz');
  const mod = await import(generator);
  assert.equal(mod.CITYX_TRAFFIC_SCHEMA, 'hp.cityx.traffic/1');
  assert.equal(typeof mod.generateCityxTraffic, 'function');
  assert.equal(typeof mod.validateCityxTraffic, 'function');
  const data = read();
  assert.equal(data.schema, 'hp.cityx.traffic/1');
  assert.equal(mod.validateCityxTraffic(data), data);
  assert.ok(fs.statSync(artifact).size > 10000);
  assert.equal(sha(fs.readFileSync(artifact)).length, 64);
  const gzip=fs.readFileSync(artifact);
  assert.equal(gzip.readUInt32LE(4),0,'gzip MTIME=0');
  assert.equal(gzip[8],2,'gzip maximum compression');
  assert.equal(gzip[9],255,'gzip portable OS=255');
});

test('generator requires an explicit output and keeps scratch files outside the repository', async()=>{
  const {generateCityxTraffic}=await tool();
  const before=fs.existsSync(artifact);
  await assert.rejects(generateCityxTraffic(),/explicit --out/);
  await assert.rejects(generateCityxTraffic({out:fileURLToPath(new URL('content/cityx/scratch.json.gz',root))}),/scratch output must be outside/);
  assert.equal(fs.existsSync(artifact),before);
});

test('validator rejects missing schema and required fields before accepting data',async()=>{
  const {validateCityxTraffic}=await tool();
  assert.throws(()=>validateCityxTraffic(null),/schema/);
  assert.throws(()=>validateCityxTraffic({schema:'hp.cityx.traffic/0'}),/schema/);
  assert.throws(()=>validateCityxTraffic({schema:'hp.cityx.traffic/1'}),/required field provenance/);
});

test('real deck-aware core, Float32 round trip and ordered extension retain upstream semantics', async () => {
  const d=read(), {graph,net,trafficRoads}=await oracle(), rebuilt=typed(d.core.graph);
  assert.equal(rebuilt.nodes.length,graph.nodes.length);
  assert.equal(rebuilt.edges.length,graph.edges.length);
  assert.deepEqual(rebuilt.nodes.map(({id,...n})=>n),graph.nodes);
  let elevated=0;
  const fields=['a','b','L','c','hw','sw','mx','mz','ri','kind','lv','oneway','partner'];
  graph.edges.forEach((e,i)=>{
    const actual=rebuilt.edges[i];
    for(const k of fields)assert.equal(actual[k],e[k],`core edge ${i}.${k}`);
    assert.equal(actual.osmId,e.osmId==null?null:Number.parseInt(e.osmId));
    assert.equal(actual.osmPart,String(e.osmId??'').split(':')[1]??null);
    assert.equal(actual.vehicleLeft,e.vehicleLeft??null);
    assert.deepEqual(actual.traffic,JSON.parse(JSON.stringify(e.traffic??null)));
    for(const k of ['xs','zs','cum','ys']) {
      if(e[k]===null)assert.equal(actual[k],null);
      else {assert.ok(actual[k] instanceof Float32Array);assert.deepEqual(Buffer.from(actual[k].buffer),Buffer.from(e[k].buffer));}
    }
    if(e.ys){elevated++; for(const s of [0,e.L/2,e.L])assert.equal(edgeY(actual,0,s),edgeY(e,0,s));}
  });
  assert.ok(elevated>0,'bridge profile must be present, not a flat test double');
  assert.ok(graph.edges.some(e=>e.ys&&Math.max(...e.ys)>5),'retain the elevated bridge deck');
  const flat=buildRoadGraph((await import('../tools/gen_cityx.mjs')).roadDeps().roads,{radius:1588,margin:60,groundLevel:2.11,junctions:net.junctions});
  assert.notEqual(sha(JSON.stringify(flat.edges.map(e=>[e.ri,Array.from(e.xs),e.ys?Array.from(e.ys):null]))),
    sha(JSON.stringify(graph.edges.map(e=>[e.ri,Array.from(e.xs),e.ys?Array.from(e.ys):null]))),'flat roads cannot be the core seam oracle');
  assert.equal(d.core.junctions.length,net.junctions.length);
  net.junctions.forEach((j,i)=>{
    const q=d.core.junctions[i];
    for(const k of ['x','z','h','rad','signal','zebra'])assert.equal(q[k],wire(j[k]));
    for(const [a,n]of j.arms.map((a,n)=>[a,n]))for(const k of Object.keys(a))assert.deepEqual(q.arms[n][k],wire(a[k]));
    if(j.plan)for(const k of ['C','off','amber','allRed','walk'])assert.deepEqual(q.plan[k],j.plan[k]);
  });
  const {roadDeps}=await import('../tools/gen_cityx.mjs'), ext=roadDeps(true);
  const roads=deckRoads(ext.roads,BRIDGE_WAYS,{roadTop:.11});
  // HVT1 owner-mandated return appends after surveyed roads; their ri stays fixed.
  const isReturn=r=>['738297304:turnaround','738297304:pocket','930885732:pocket'].includes(r.id);
  const surveyed=rs=>rs.filter(r=>!isReturn(r)),authored=rs=>rs.filter(isReturn);
  assert.deepEqual(surveyed(roads).slice(0,surveyed(trafficRoads).length),surveyed(trafficRoads),'ordered ri and OSM IDs survive the deck overlay');
  assert.deepEqual(authored(roads),authored(trafficRoads),'same authored return in core and extended graphs');
  const full=buildRoadGraph(roads,{radius:d.parameters.extendedRadius,margin:60,groundLevel:2.11,junctions:d.junctions});
  separateCarriageways(full);
  assert.equal(d.graph.edges.length,full.edges.length);
  full.edges.forEach((e,i)=>{
    const q=d.graph.edges[i];
    for(const k of fields)assert.equal(q[k],e[k],`extension edge ${i}.${k}`);
    for(const k of ['xs','zs','cum','ys'])assert.deepEqual(q[k],e[k]?Array.from(e[k]):null);
    assert.equal(q.vehicleLeft,e.vehicleLeft??null);
    assert.deepEqual(q.traffic,JSON.parse(JSON.stringify(e.traffic??null)));
  });
});

test('every independently enumerated in-band port has continuous <=0.5 m coverage through the first shared breakpoint', async () => {
  const d=read(), {graph}=await oracle(), extended=typed(d.graph), expected=[];
  graph.edges.forEach((e,edge)=>{
    const band=bandRanges(e);
    if(band.length)for(const dir of [0,1])if(directionAllowed(e,dir))
      expected.push({edge,dir,band:(dir?band.toReversed():band).map(([a,b])=>({from:dir?e.L-b:a,to:dir?e.L-a:b}))});
  });
  assert.equal(new Set(d.seamPorts.map(p=>p.key)).size,d.seamPorts.length);
  assert.equal(d.seamPorts.length,expected.length);
  assert.ok(new Set(expected.map(p=>p.edge)).size>=80);
  let split=0,midpointMiss=0;
  for(const q of expected) {
    const p=d.seamPorts.find(p=>p.coreEdge===q.edge&&p.dir===q.dir);
    assert.ok(p,`missing band interval: core edge ${q.edge} dir ${q.dir}`);
    const e=graph.edges[q.edge]; assert.equal(p.ri,e.ri);assert.equal(p.osmId,e.osmId??null);
    assert.ok(p.key.includes(`ri:${e.ri}:`));
    assert.equal(p.band.length,q.band.length);
    q.band.forEach((r,i)=>{
      assert.ok(Math.abs(p.band[i].from-r.from)<1e-6&&Math.abs(p.band[i].to-r.to)<1e-6);
      assert.ok(p.from<=r.from+1e-7&&p.to>=r.to-1e-7,'entire analytic band range is covered');
    });
    const points=independentBreakpoints(e,extended,q.dir);
    assert.equal(p.handoffs.length,q.band.length);
    for(let i=0;i<q.band.length;i++) {
      const r=q.band[i],h=p.handoffs[i];
      for(const [end,s]of [['entry',Math.max(...points.filter(v=>v<=r.from+1e-7))],['exit',Math.min(...points.filter(v=>v>=r.to-1e-7))]]) {
        const b=h[end],f=extended.edges[b.edge];
        assert.ok(Math.abs(b.coreS-s)<1e-6,`${p.key}: first shared ${end} breakpoint`);
        assert.ok(distance(b.core,pos(e,q.dir,s))<1e-7);
        assert.ok(distance(b.extended,pos(f,q.dir,b.s))<1e-7);
        assert.ok(distance(b.core,b.extended)<=.5+1e-7);
        if(b.kind==='extendedNode') {
          assert.ok(b.node===f.a||b.node===f.b);
          assert.equal(b.s,b.node===(q.dir?f.b:f.a)?0:f.L);
        } else {
          assert.equal(b.kind,'sharedBreakpoint');
          assert.ok(Math.abs((q.dir?e.L-e.cum[b.coreVertex]:e.cum[b.coreVertex])-b.coreS)<1e-5);
        }
      }
    }
    assert.equal(p.from,p.handoffs[0].entry.coreS);assert.equal(p.to,p.handoffs.at(-1).exit.coreS);
    const mid=pos(e,0,e.L/2),r=Math.hypot(mid[0],mid[2]);if(r<1588||r>1849)midpointMiss++;
    let cursor=p.from;
    if(p.intervals.length>1)split++;
    for(const m of p.intervals) {
      const f=extended.edges[m.edge];assert.ok(f);assert.ok(directionAllowed(f,m.dir));
      assert.equal(m.dir,q.dir);assert.equal(f.ri,e.ri);assert.equal(f.oneway,e.oneway);
      for(const k of ['c','hw','sw','kind'])assert.equal(f[k],e[k]);
      assert.deepEqual(f.traffic,JSON.parse(JSON.stringify(e.traffic??null)));
      assert.ok(Math.abs(m.coreFrom-cursor)<1e-5);cursor=m.coreTo;
      const n=Math.max(1,Math.ceil((m.coreTo-m.coreFrom)/1.7)),ts=new Set(Array.from({length:n+1},(_,k)=>k/n));
      // On each piece between a breakpoint in either polyline, the 3D
      // difference is affine; its norm cannot exceed both endpoint norms.
      for(const v of e.cum){const s=q.dir?e.L-v:v;if(s>m.coreFrom&&s<m.coreTo)ts.add((s-m.coreFrom)/(m.coreTo-m.coreFrom));}
      for(const v of f.cum){const s=m.dir?f.L-v:v;if(s>m.from&&s<m.to)ts.add((s-m.from)/(m.to-m.from));}
      for(const t of ts) {
        const a=pos(e,q.dir,m.coreFrom+t*(m.coreTo-m.coreFrom)),b=pos(f,m.dir,m.from+t*(m.to-m.from));
        assert.ok(distance(a,b)<=.5+1e-7,`${p.key}: independent geometric error ${distance(a,b)}`);
      }
      for(const s of m.samples) {
        assert.ok(distance(s.core,pos(e,q.dir,s.coreS))<1e-7);
        assert.ok(distance(s.extended,pos(f,m.dir,s.s))<1e-7);
        assert.ok(distance(s.core,s.extended)<=.5+1e-7);
      }
    }
    assert.ok(Math.abs(cursor-p.to)<1e-5);
    assert.equal(p.breakpoints.length,p.intervals.length-1);
    p.breakpoints.forEach((b,i)=>{
      const l=p.intervals[i],r=p.intervals[i+1],a=extended.edges[l.edge],f=extended.edges[r.edge];
      assert.equal(q.dir?a.a:a.b,q.dir?f.b:f.a);assert.equal(b.node,q.dir?a.a:a.b);
      assert.equal(b.coreS,r.coreFrom);assert.equal(b.coreS,l.coreTo);
      assert.ok(distance(b.left.position,pos(a,q.dir,l.to))<1e-7);
      assert.ok(distance(b.right.position,pos(f,q.dir,r.from))<1e-7);
      assert.ok(distance(b.left.position,b.right.position)<=.5+1e-7);
    });
  }
  assert.ok(midpointMiss>0,'include long edges missed by midpoint-only seam selection');
  assert.ok(split>0,'exercise the split-edge continuation contract');
  assert.ok(d.audit.corridors.length>=3);
  for(const c of d.audit.corridors)for(const route of [c.outbound,c.inbound]) {
    assert.ok(route.length);
    for(let n=0;n<route.length;n++) {
      const ref=route[n],e=extended.edges[ref>>1],dir=ref&1;assert.ok(directionAllowed(e,dir));
      if(n){const prev=extended.edges[route[n-1]>>1],pd=route[n-1]&1;assert.equal(pd?prev.a:prev.b,dir?e.b:e.a);}
    }
    const start=pos(extended.edges[route[0]>>1],route[0]&1,0),end=pos(extended.edges[route.at(-1)>>1],route.at(-1)&1,extended.edges[route.at(-1)>>1].L);
    assert.ok(Math.min(Math.hypot(start[0],start[2]),Math.hypot(end[0],end[2]))<1600);
    assert.ok(Math.max(Math.hypot(start[0],start[2]),Math.hypot(end[0],end[2]))>1849);
  }
});

test('tailBeyondSeam accounts for every outer tail and documents OSM 203717132 at 0.607861 m',async()=>{
  const d=read(),{graph}=await oracle(),extended=typed(d.graph),expected=[];
  graph.edges.forEach((e,edge)=>{
    if(!bandRanges(e).length)return;
    const outside=bandRanges(e,1849,Infinity).filter(([a,b])=>b-a>1e-7);
    if(outside.length)for(const dir of [0,1])if(directionAllowed(e,dir))expected.push({edge,dir,outside});
  });
  const rows=d.audit.tailBeyondSeam;
  assert.equal(rows.length,expected.length);assert.equal(rows.length,20);
  assert.equal(d.audit.counts.tailBeyondSeam,rows.length);
  assert.deepEqual(rows.map(r=>r.key),rows.map(r=>r.key).toSorted());
  assert.equal(new Set(rows.map(r=>r.key)).size,rows.length);
  for(const q of expected) {
    const e=graph.edges[q.edge],r=rows.find(r=>r.coreEdge===q.edge&&r.dir===q.dir);
    assert.ok(r);assert.equal(r.kind,'tailBeyondSeam');assert.ok(r.note);
    assert.equal(r.osmId,e.osmId);assert.equal(r.ri,e.ri);
    assert.equal(r.port,d.seamPorts.find(p=>p.coreEdge===q.edge&&p.dir===q.dir).key);
    const ranges=(q.dir?q.outside.toReversed():q.outside).map(([a,b])=>({from:q.dir?e.L-b:a,to:q.dir?e.L-a:b}));
    assert.equal(r.ranges.length,ranges.length);
    let used=0;
    for(const [i,range]of ranges.entries()) {
      assert.ok(Math.abs(r.ranges[i].from-range.from)<1e-6&&Math.abs(r.ranges[i].to-range.to)<1e-6);
      const segments=r.segments.filter(s=>s.coreFrom>=range.from-1e-6&&s.coreTo<=range.to+1e-6);let cursor=range.from;
      for(const m of segments) {
        used++;assert.ok(Math.abs(m.coreFrom-cursor)<1e-6);cursor=m.coreTo;
        assert.ok(m.samples.length>=2);assert.ok(Math.abs(m.samples[0].coreS-m.coreFrom)<1e-7);assert.ok(Math.abs(m.samples.at(-1).coreS-m.coreTo)<1e-7);
        for(const s of m.samples) {
          const core=pos(e,q.dir,s.coreS),f=extended.edges[s.edge];
          assert.ok(Math.hypot(core[0],core[2])>=1849-1e-6,'tail may not excuse in-band geometry');
          assert.ok(distance(s.core,core)<1e-7);assert.equal(f.ri,e.ri);assert.equal(f.osmId,e.osmId);assert.ok(directionAllowed(f,s.dir));
          assert.equal(s.dir,q.dir);assert.ok(distance(s.extended,pos(f,s.dir,s.s))<1e-7);
          const nearest=Math.min(...extended.edges.filter(f=>f.ri===e.ri&&f.osmId===e.osmId&&directionAllowed(f,q.dir))
            .map(f=>distance(core,pos(f,0,projectXZ(f,core[0],core[2])))));
          assert.ok(Math.abs(nearest-s.distance)<1e-7);
        }
        assert.equal(m.maxDeviation,Math.max(...m.samples.map(s=>s.distance)));
      }
      assert.ok(Math.abs(cursor-range.to)<1e-6,'the entire outer tail is accounted');
    }
    assert.equal(used,r.segments.length);
    assert.equal(r.maxDeviation,Math.max(...r.segments.map(s=>s.maxDeviation)));
    assert.ok(r.segments.some(s=>s.key===r.key&&s.coreFrom===r.coreFrom&&s.coreTo===r.coreTo&&s.maxDeviation===r.maxDeviation));
  }
  const tail=rows.find(r=>r.osmId===203717132&&r.ri===68&&r.dir===0);
  assert.ok(tail);assert.ok(Math.abs(tail.coreFrom-451.27981449248637)<1e-9);
  assert.ok(Math.abs(tail.coreTo-451.8864440917969)<1e-9);
  assert.ok(Math.abs(tail.maxDeviation-.6078613874490706)<1e-9);assert.ok(tail.maxDeviation>.5);
  const port=d.seamPorts.find(p=>p.key===tail.port);
  assert.equal(port.handoffs.at(-1).exit.kind,'extendedNode');
  assert.ok(port.to>port.band.at(-1).to+90,'continue past the band edge to the real shared node');
  assert.equal(port.continuation.node,199);assert.equal(port.continuation.disposition,'continuesAtNode');
  assert.equal(d.seamPorts.filter(p=>p.coreEdge===tail.coreEdge).length,1,'one-way has no fabricated reverse port');
});

test('unresolved arms and unmatched surface probes are explicit, sourced and counted without invented matches',()=>{
  const d=read(),arms=d.audit.unresolvedArms,probes=d.audit.surface.unmatched;
  assert.equal(arms.length,5);assert.equal(d.audit.counts.unresolvedArms,arms.length);
  assert.equal(probes.length,2);assert.equal(d.audit.counts.unmatchedSurfaceProbes,probes.length);
  for(const [rows,kind]of [[arms,'unresolvedArm'],[probes,'unmatchedSurfaceProbe']]) {
    assert.deepEqual(rows.map(r=>r.key),rows.map(r=>r.key).toSorted());
    for(const r of rows) {
      assert.equal(r.kind,kind);assert.equal(r.sourceId,`arm:${r.arm}`);assert.ok(r.reason);
      assert.ok(r.source.length===2&&r.source.every(Number.isFinite));
      const j=d.junctions.find(j=>j.key===r.junction),a=j.arms.find(a=>a.id===r.arm);assert.ok(a);
      if(kind==='unresolvedArm') {
        assert.equal(a.ri,-1);assert.equal(a.association.disposition,'unmatched');assert.equal(j.plan,null);
        assert.deepEqual(r.source,[a.ox,a.oz]);
        const along=Math.max(8,Math.min(16,a.trim+5));assert.deepEqual(r.probe,wire([a.ox+a.dx*along,a.oz+a.dz*along]));
      } else {
        const s=d.audit.surface.samples.find(s=>s.junction===j.key&&s.arm===a.id);
        assert.deepEqual(s.hits,[]);assert.equal(s.disposition,'unmatched');assert.deepEqual(r.source,[s.x,s.z]);
        assert.deepEqual(r.source,wire([a.ox+a.dx*(a.trim+2.3),a.oz+a.dz*(a.trim+2.3)]));
      }
    }
  }
  assert.equal(d.audit.surface.samples.filter(s=>s.disposition==='unmatched').length,probes.length);
});

test('cell ownership splits full arclength at each grid/radius boundary, including negative cells',()=>{
  const d=read(),g=typed(d.graph),byRef=new Map();let negative=0,multicell=0;
  for(const [key,rows]of Object.entries(d.cellEdges))for(const row of rows) {
    const e=g.edges[row.edge];assert.ok(e);assert.ok(directionAllowed(e,row.dir));
    const ref=row.edge*2+row.dir;if(!byRef.has(ref))byRef.set(ref,[]);byRef.get(ref).push({...row,key});
    if(key.startsWith('-')||key.includes(',-'))negative++;
    for(const t of [.001,.2,.5,.8,.999]) {
      const p=pos(e,row.dir,row.from+t*(row.to-row.from));
      assert.equal(key,`${Math.floor(p[0]/450)},${Math.floor(p[2]/450)}`);
      const owner=!inside([p[0],p[2]],d.parameters.bounds)?'outOfBounds':Math.hypot(p[0],p[2])<=1600?'coreOnly':'cityx';
      assert.equal(row.owner,owner);
    }
  }
  g.edges.forEach((e,i)=>{for(const dir of [0,1])if(directionAllowed(e,dir)){
    const rows=byRef.get(i*2+dir).sort((a,b)=>a.from-b.from);let cursor=0;
    for(const r of rows){assert.ok(Math.abs(r.from-cursor)<1e-5);assert.ok(r.to>r.from);cursor=r.to;}
    assert.ok(Math.abs(cursor-e.L)<1e-5);
    if(new Set(rows.map(r=>r.key)).size>1)multicell++;
  }});
  assert.ok(negative>100&&multicell>50);
});

test('only OSM signals authorize CITYX plans; crossings keep every evidence row and spatial association',()=>{
  const d=read(),g=typed(d.graph),inArea=p=>inside(p,d.parameters.bounds)&&Math.hypot(...p)>1600;
  const evidence=d.signals.evidence;
  assert.equal(evidence.length,OSM_SIGNALS.length);assert.equal(OSM_SIGNALS.length,88);
  assert.equal(evidence.filter(s=>s.scope==='cityx').length,OSM_SIGNALS.filter(inArea).length);
  assert.equal(evidence.filter(s=>s.scope==='cityx').length,23);
  const authorized=new Set();
  for(const s of evidence) {
    assert.deepEqual(s.source,OSM_SIGNALS[s.sourceIndex]);
    if(s.scope!=='cityx')continue;
    const eligible=d.junctions.filter(j=>j.region!=='core'&&inArea([j.x,j.z])&&j.arms.filter(a=>['p','s','t','r'].includes(a.c)).length>=3)
      .map(j=>({j,d:Math.hypot(j.x-s.source[0],j.z-s.source[1])})).filter(q=>q.d<=q.j.rad+3)
      .sort((a,b)=>a.d-b.d||(a.j.key<b.j.key?-1:a.j.key>b.j.key?1:0));
    if(!eligible.length){assert.equal(s.disposition,'unmatched');assert.ok(s.reason);continue;}
    assert.equal(s.junction,eligible[0].j.key);assert.ok(Math.abs(s.distance-eligible[0].d)<1e-9);
    assert.equal(s.tolerance,eligible[0].j.rad+3);authorized.add(s.junction);
  }
  assert.ok(authorized.size>=3);
  for(const j of d.junctions.filter(j=>j.region!=='core'&&j.signal))assert.ok(authorized.has(j.key));
  for(const j of d.junctions.filter(j=>j.region!=='core'&&j.plan)) {
    assert.ok(j.authorization.length,'compound plans must carry OSM authorization');
    assert.ok(j.plan.phases.length>0);
    for(const a of j.arms) {
      const one=g.edges.find(e=>e.ri===a.ri)?.traffic?.oneway??0;
      if(!a.compoundInternal)assert.equal(a.inbound,!one||one===(a.dir>0?2:1));
      assert.ok(Number.isInteger(a.ph)&&a.ph>=0&&a.ph<j.plan.phases.length);
      const s={plan:j.plan,phase:a.ph};
      for(const t of [0,12,39,j.plan.C-.01]) {
        const st=signalState(s,t),ph=signalPhase(s,t);assert.equal(st.vehicle,ph.vehicle);assert.ok(Number.isFinite(st.remaining));
      }
    }
  }
  assert.equal(d.crossings.length,OSM_CROSSINGS.filter(inArea).length);assert.equal(d.crossings.length,139);
  assert.equal(new Set(d.crossings.map(c=>c.sourceIndex)).size,d.crossings.length);
  let associated=0;
  for(const c of d.crossings) {
    assert.deepEqual(c.source,OSM_CROSSINGS[c.sourceIndex]);assert.ok(['matched','ambiguous','unmatched'].includes(c.disposition));
    if(c.disposition!=='matched')assert.ok(c.reason);
    for(const m of c.locations) {
      const e=g.edges[m.edge];assert.ok(directionAllowed(e,m.dir));assert.ok(m.s>=0&&m.s<=e.L);
      const p=pos(e,m.dir,m.s);assert.ok(Math.abs(Math.hypot(p[0]-c.source[0],p[2]-c.source[1])-m.distance)<1e-6);
      assert.ok(m.distance<=m.tolerance);associated++;
    }
  }
  assert.ok(associated>100);
});

test('provenance hashes actual LF sources and original raw cells; release selection excludes the sidecar',()=>{
  const d=read();assert.match(d.provenance.attribution,/OpenStreetMap contributors/);assert.match(d.provenance.license,/ODbL/);
  assert.equal(d.provenance.generator.sha256,sha(fs.readFileSync(generator,'utf8').replace(/\r\n?/g,'\n')));
  for(const row of d.provenance.sources)assert.equal(row.sha256,sha(fs.readFileSync(new URL(row.file,root),'utf8').replace(/\r\n?/g,'\n')),row.file);
  for(const row of d.provenance.rawInputs)assert.equal(row.sha256,sha(fs.readFileSync(new URL(row.file,root))),row.file);
  const m=JSON.parse(fs.readFileSync(new URL('content/cityx/manifest.json',root)));
  assert.equal(m.tiles.length,104);
  for(const t of m.tiles)assert.equal(sha(fs.readFileSync(new URL(`content/cityx/${t.file}`,root))),t.sha256);
  assert.equal(d.provenance.rawInputs.filter(r=>/\/-?\d+_-?\d+\.json\.gz$/.test(r.file)).length,104);
  const rules=compileRules(JSON.parse(fs.readFileSync(new URL('tools/pages_manifest.json',root))));
  assert.deepEqual(selectFiles(['content/cityx/traffic.json.gz','tools/data/cityx_osm.mjs'],rules).files,[]);
  const json=gunzipSync(fs.readFileSync(artifact)).toString();
  assert.doesNotMatch(json,/"(?:name|operator|brand|timestamp|ms|rss|elapsed)"\s*:/);
  assert.doesNotMatch(json,/\/work\/|\/home\/|[A-Z]:\\\\/);
});

test('validator rejects missing ports, displaced geometry, forged evidence, corrupt hashes and midpoint-only residency',async t=>{
  const {validateCityxTraffic}=await tool(),source=read();
  const reject=(mutate,label)=>{
    const d=structuredClone(source);mutate(d);
    assert.throws(()=>validateCityxTraffic(d),error=>{assert.match(error.message,/^CITYX traffic:/);t.diagnostic(`${label}: ${error.message}`);return true;},label);
  };
  reject(d=>d.seamPorts.splice(0,1),'required port deletion');
  reject(d=>d.seamPorts.find(p=>p.intervals.length>1).intervals.splice(0,1),'required interval deletion');
  reject(d=>d.seamPorts.find(p=>p.breakpoints.length).breakpoints[0].coreS+=.75,'shift shared breakpoint >0.5 m');
  reject(d=>d.seamPorts.find(p=>p.coreEdge===140).handoffs[0].exit.extended[0]+=.75,'shift ownership breakpoint >0.5 m');
  reject(d=>d.seamPorts[0].intervals[0].samples[0].extended[0]+=2,'port mismatch >0.5 m');
  reject(d=>d.audit.tailBeyondSeam.splice(0,1),'required tailBeyondSeam row deletion');
  reject(d=>d.audit.tailBeyondSeam.reverse(),'tail rows must be sorted deterministically');
  reject(d=>d.audit.tailBeyondSeam[0].segments.splice(0,1),'required tail measurement deletion');
  reject(d=>d.audit.counts.tailBeyondSeam--,'every eligible outer tail must be counted');
  reject(d=>d.signals.evidence[0].sourceIndex=OSM_SIGNALS.length,'signal source index out of range');
  reject(d=>d.signals.renderers[0].edge=d.graph.edges.length,'signal renderer edge index out of range');
  reject(d=>d.crossings.find(c=>c.locations.length).locations[0].edge=d.graph.edges.length,'crossing edge index out of range');
  reject(d=>d.crossings[0].sourceIndex=OSM_CROSSINGS.length,'crossing source index out of range');
  reject(d=>d.schema='hp.cityx.traffic/2','wrong schema string on otherwise valid data');
  reject(d=>d.graph.edges[0].xs[0]=NaN,'NaN in a coordinate array');
  reject(d=>d.signals.evidence.find(s=>s.disposition==='matched').source[0]+=300,'forged OSM source');
  reject(d=>d.provenance.sources[0].sha256='0'.repeat(64),'corrupt source SHA');
  reject(d=>{for(const key of Object.keys(d.cellEdges))d.cellEdges[key]=d.cellEdges[key].filter(r=>{const e=d.graph.edges[r.edge],p=pos(e,r.dir,e.L/2);return key===`${Math.floor(p[0]/450)},${Math.floor(p[2]/450)}`;});},'midpoint-only cell index');
  reject(d=>d.graph.edges[0].xs[0]=Infinity,'nonfinite coordinate');
  reject(d=>d.graph.nodes[0].out.push(d.graph.edges.length*2),'invalid adjacency');
  reject(d=>{const j=d.junctions.find(j=>j.region!=='core'&&!j.signal);j.signal=true;},'unauthorized signal');
  reject(d=>d.audit.unresolvedArms.pop(),'unresolvedArm row deletion');
  reject(d=>d.audit.surface.unmatched.pop(),'unmatchedSurfaceProbe row deletion');
  reject(d=>d.audit.surface.samples.find(s=>s.disposition==='unmatched').hits.push({source:'core:0,0',y:2.11}),'invented legacy surface match');
});
