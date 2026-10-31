import {insideBox} from '../../js/traffic_boxes.js';
import {safetyStep,conflictingGreenSeconds,metricMovement} from './traffic_safety_metrics.mjs';
import {createMovementConflicts} from '../../js/traffic_movements.js';
import {junctionMetrics} from './traffic_junction_metrics.mjs';
// Pure-CPU acceptance on the real road network. Dependencies: npm ci --prefix server / tools/qa.
// node --import ./tests/net/register.mjs tools/qa/traffic_jam_metrics.mjs
//   --minutes 15 --centers "-5,72;150,-455;260,450" --instr --assert --out <external.json>
// HP_TIER=1|2|3; ROOT optionally points to a detached baseline checkout.
// stdout is JSON. --assert enforces measured FIX_SPEC gates; short runs cannot certify long-run flow.
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
// Reserve stdout for the machine-readable result.
console.log=console.info=(...args)=>console.error(...args);
const ROOT = (process.env.ROOT || process.cwd()).replace(/\\/g, '/').replace(/\/$/, '') + '/';
const U = (p) => pathToFileURL(ROOT + p).href;
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const MINUTES = +opt('minutes', 10), ASSERT = !!opt('assert', false);
const SEED = +opt('seed', 1);
if (!Number.isSafeInteger(SEED) || SEED < 0) throw Error('invalid seed');
const OUT=opt('out',path.join(os.tmpdir(),`traffic-r2c-tier${process.env.HP_TIER||3}.json`));

const { Scene, PerspectiveCamera } = await import('three');
// --instr: import a scratch copy of the LIVE js/traffic.js whose only change is a hook call where the body-overlap
// rollback fires (traffic.js `collision=true;break;`), so a vehicle frozen by rollback can be attributed. Regenerated
// from the checkout on every run; without --instr the untouched module is used.
const INSTR = !!opt('instr', false);
const lastHit = new Map(); globalThis.__tdCollide = (a, b) => lastHit.set(a, { b, t: globalThis.__tdNow });
let trafficUrl = U('js/traffic.js');
{
  const src = fs.readFileSync(ROOT + 'js/traffic.js', 'utf8').replace(/from '\.\/([^']+)'/g, (m, f) => `from '${U('js/' + f)}'`);
  if (INSTR && !src.includes('collision=true;break;')) throw new Error('rollback site not found in js/traffic.js');
  const out=pathToFileURL(path.join(fs.mkdtempSync(path.join(os.tmpdir(),'traffic-metrics-')),'traffic_instr.mjs'));
  process.on('exit',()=>{fs.rmSync(out,{force:true});fs.rmdirSync(path.dirname(fileURLToPath(out)));});
  const seeded=src+'\nexport function reseed(seed) { _seed = seed >>> 0; }\n';
  fs.writeFileSync(out, INSTR ? seeded.replace('collision=true;break;', 'if(globalThis.__tdCollide)globalThis.__tdCollide(a,b);collision=true;break;') : seeded);
  trafficUrl = out.href;
}
const { createTraffic, reseed } = await import(trafficUrl);
const { buildRoadNet } = await import(U('js/roadnet.js'));
const { ROADS_DT } = await import(U('js/mapdata.js'));
const { OSM_SIGNALS, OSM_CROSSINGS, ROAD_MARK_EVIDENCE } = await import(U('js/roadmarks.js'));
const rules = await import(U('js/traffic_rules.js'));
const { setTrafficClock, signalPhase, poleAspects, yieldsTo, vehicleHalfLength, followingSpeed, directionAllowed } = rules;
const signalState = rules.signalState || ((s,t) => { const p=signalPhase(s,t); return {...p, walk:p.pedestrian}; });
const { edgePoint } = await import(U('js/roadgraph.js'));
const pathGeometry=await import(U('js/traffic_path.js'));
const lanePoint=pathGeometry.lanePoint||((e,dir,s,lat,out)=>{edgePoint(e,dir,s,out);out.x-=out.tz*lat;out.z+=out.tx*lat;return out;});

const net = buildRoadNet(ROADS_DT, { groundHeightNoDeck: () => 2, isWater: () => false, R: 1600, OSM_SIGNALS, OSM_CROSSINGS, MARKS: ROAD_MARK_EVIDENCE });
const SIGJ = net.junctions.filter((j) => j.signal);

// ---------- pole heads (replicates js/world.js:21921-21930 setPhase + 21934 phaseOf + 21952 ped) ----------
function poleHeads() {
  let total = 0, disagree = 0, upperGreenLowerRed = 0, upperRedLowerGreen = 0, upperAmberLowerRed = 0;
  const step = 0.05;
  for (const s of net.signals) for (let t = 0; t < 102; t += step) {
    const ph = poleAspects ? poleAspects(s,t) : {hi:signalPhase(s,t).vehicle,lo:signalPhase(s,t).pedestrian?2:0};
    const hi = ph.hi;
    const lo = ph.lo;
    total += step;
    if (hi !== lo) { disagree += step; if (hi === 2) upperGreenLowerRed += step; else if (hi === 0) upperRedLowerGreen += step; else upperAmberLowerRed += step; }
  }
  const n = net.signals.length;
  return { poles: n, disagreeFrac: +(disagree / total).toFixed(3), perCycleSeconds: { disagree: +(disagree / n).toFixed(2), upperGreenLowerRed: +(upperGreenLowerRed / n).toFixed(2), upperAmberLowerRed: +(upperAmberLowerRed / n).toFixed(2), upperRedLowerGreen: +(upperRedLowerGreen / n).toFixed(2) } };
}

// ---------- centres ----------
function autoCenters() {
  const left = SIGJ.slice(), out = [];
  while (left.length) {
    // pick the junction with most other signal junctions within 200 m
    let best = null, bn = -1;
    for (const j of left) { const n = left.filter((k) => Math.hypot(k.x - j.x, k.z - j.z) < 200).length; if (n > bn) { bn = n; best = j; } }
    const grp = left.filter((k) => Math.hypot(k.x - best.x, k.z - best.z) < 200);
    const cx = grp.reduce((s, k) => s + k.x, 0) / grp.length, cz = grp.reduce((s, k) => s + k.z, 0) / grp.length;
    out.push([+cx.toFixed(1), +cz.toFixed(1)]);
    for (const k of grp) left.splice(left.indexOf(k), 1);
  }
  return out;
}
const cArg = opt('centers', 'test');
const CENTERS = cArg === 'auto' ? autoCenters() : cArg === 'test' ? [[-5, 72]] : String(cArg).split(';').map((p) => p.split(',').map(Number));

const q = (arr, p) => { if (!arr.length) return 0; const s = arr.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const r1 = (v) => Math.round(v * 10) / 10;

function runCenter(CX, CZ) {
  reseed(SEED); lastHit.clear();
  let now = 0; setTrafficClock(() => { globalThis.__tdNow = now; return now * 1000; });
  const scene = new Scene();
  const traffic = createTraffic(scene, { groundHeight: () => 2, footSurfaceY: () => 2, roadNet: net });
  const camera = new PerspectiveCamera(55, 16 / 9, 0.1, 2000); camera.position.set(CX, 8.5, CZ + 12); camera.lookAt(CX, 4, CZ);
  const jc = traffic.junctionControl, edges = traffic.graph.edges, controls = jc.controls, state = jc.state;
  const detail=opt('junctions',false)?junctionMetrics({graph:traffic.graph,net,control:jc,center:[CX,CZ]}):null;
  // The same geometric conflict definition is used for live and R4, independently
  // of either tree's admission policy. Include every legal trajectory of a green phase.
  const metricConflicts=createMovementConflicts(traffic.graph,controls,{lanePoint,laneTurnPoint:pathGeometry.laneTurnPoint}),phaseMovements=new Map();
  for(const [ref,c] of controls){if(!c.j.signal)continue;const e=edges[ref>>1],node=traffic.graph.nodes[ref&1?e.a:e.b],moves=[];
    for(const next of node.out)if((next>>1)!==(ref>>1)&&directionAllowed(edges[next>>1],next&1)){
      const m={approach:ref,e:ref>>1,dir:ref&1,next,nextE:next>>1,nextDir:next&1};
      function extend(chain,seen){const last=chain.at(-1).ref,ee=edges[last>>1],far=traffic.graph.nodes[last&1?ee.a:ee.b];
        if(!insideBox(c.j,far.x,far.z)||chain.length>=8){moves.push({...m,chain});return;}
        let added=false;for(const nr of far.out)if(!seen.has(nr>>1)&&directionAllowed(edges[nr>>1],nr&1)){
          added=true;extend([...chain,{ref:nr,lane:0}],new Set([...seen,nr>>1]));}
        if(!added)moves.push({...m,chain});
      }
      extend([{ref:next,lane:0}],new Set([ref>>1,next>>1]));
    }
    if(!phaseMovements.has(c.j))phaseMovements.set(c.j,[]);phaseMovements.get(c.j).push([c,moves]);
  }
  // replicate followLimit (js/traffic.js:522-553) read-only: which agent caps this vehicle's speed, and how
  const blockerRaw = (a) => {
    const fx = Math.sin(a.h), fz = Math.cos(a.h), look = Math.min(23, 7 + a.v * 1.5), halfW = a.type === 'car' ? 1.5 : 0.75;
    let lim = a.vmax, who = null, kind = 'none';
    for (const b of traffic.agents) {
      if (b === a || b.kill || b.type === 'walk') continue;
      if (b.e === a.e && b.dir === a.dir && b.s <= a.s) continue;
      const dx = b.x - a.x, dz = b.z - a.z; if (Math.abs(dx) > 24 || Math.abs(dz) > 24) continue;
      const ahead = dx * fx + dz * fz; if (ahead <= 0.3 || ahead > look) continue;
      const side = Math.abs(dx * fz - dz * fx), wb = b.type === 'car' ? 1 : 0.4; if (side > halfW + wb) continue;
      const same = fx * Math.sin(b.h) + fz * Math.cos(b.h), len = vehicleHalfLength(a) + vehicleHalfLength(b);
      let l = Infinity, k = null;
      if (same > 0.4 && b.e === a.e && b.dir === a.dir) { const gap = ahead - len; l = gap <= 0 ? 0 : followingSpeed(a.v, a.vmax, b.v, gap); k = 'sameEdgeLeader'; }
      else if (ahead < len + 1.5 || ahead < 16 && !a.movement?.active && yieldsTo(a, b, edges[a.e], edges[b.e])) { l = Math.max(0, (ahead - len - 1) * 0.7); k = ahead < len + 1.5 ? 'otherEdgeTooClose' : 'yieldsTo'; }
      if (l < lim) { lim = l; who = b; kind = k; }
    }
    return { lim, who, kind };
  };
  const blocker = (a) => {
    const { lim, who, kind } = blockerRaw(a);
    if (!who) return { kind: lim < 0.1 ? 'walkerOrPlayer' : 'none' };
    const bc = controls.get(who.e * 2 + who.dir);
    const mutual = (() => { // does `who` in turn see `a` as its blocker? (deadlock pair)
      const fx2 = Math.sin(who.h), fz2 = Math.cos(who.h), dx = a.x - who.x, dz = a.z - who.z, ah = dx * fx2 + dz * fz2;
      return ah > 0.3 && ah < vehicleHalfLength(a) + vehicleHalfLength(who) + 1.5 && Math.abs(dx * fz2 - dz * fx2) < (who.type === 'car' ? 1.5 : 0.75) + (a.type === 'car' ? 1 : 0.4);
    })();
    return { kind, mutual, who: { id: who.audioId, type: who.type, v: r1(who.v), signalWaiting: !!who.signalWaiting, uncontrolledApproach: UNC.has(who.e * 2 + who.dir),
      onSignalApproach: !!(bc && bc.j.signal), stopLineAhead: bc ? r1(bc.stop - who.s) : null } };
  };
  // follow "who holds whom" to the head of the chain and say why the head does not move
  const chainHead = (a) => {
    const seen = new Set(); let x = a, uncontrolledInChain = false, viaBox = false;
    for (let k = 0; k < 12; k++) {
      if (seen.has(x)) return { head: (viaBox ? 'viaStoppedBoxOwner>' : '') + 'cycle(otherEdgeTooClose)', depth: k, uncontrolledInChain };
      seen.add(x); if (UNC.has(x.e * 2 + x.dir)) uncontrolledInChain = true;
      const fl = blockerRaw(x);
      if (fl.who) { x = fl.who; continue; }
      const h = lastHit.get(x);
      if (INSTR && h && now - h.t < 0.3) {
        const rel = h.b.e === x.e && h.b.dir === x.dir ? 'sameEdge(side-by-side)' : 'otherEdge';
        return { head: (viaBox ? 'viaStoppedBoxOwner>' : '') + 'rollbackOverlap:' + rel + (seen.has(h.b) ? ':withOwnFollower' : ''), depth: k, uncontrolledInChain };
      }
      const w = why.get(x);
      if (x.signalWaiting && w && w.stoppedOwner && !seen.has(w.stoppedOwner)) { viaBox = true; x = w.stoppedOwner; continue; }
      if (x.signalWaiting && w) { const c = controls.get(x.e * 2 + x.dir); return { head: (viaBox ? 'viaStoppedBoxOwner>' : '') + 'heldByControl@' + (c?.j.signal ? 'signal' : 'unsignalised') + ':' + w.flags.filter((f) => f !== 'yield?').join('+'), depth: k, uncontrolledInChain }; }
      if (x.next?.blocked) return { head: (viaBox ? 'viaStoppedBoxOwner>' : '') + 'noLegalExit', depth: k, uncontrolledInChain };
      return { head: (viaBox ? 'viaStoppedBoxOwner>' : '') + (INSTR ? 'unknown' : 'notFollowLimited(run --instr)'), depth: k, uncontrolledInChain };
    }
    return { head: 'chain>12', depth: 12, uncontrolledInChain };
  };
  // incoming directed edges ending inside a signalised junction WITHOUT a stop-line control (traffic_control.js:38 d>3)
  const UNC = new Map(), _p = {}, _q = {};
  for (const J of state.keys()) { if (!J.signal) continue;
    for (let ei = 0; ei < edges.length; ei++) for (let dir = 0; dir < 2; dir++) { const e = edges[ei]; if (!directionAllowed(e, dir) || controls.has(ei * 2 + dir)) continue;
      edgePoint(e, dir, e.L, _p); const d = Math.hypot(_p.x - J.x, _p.z - J.z); if (d > J.rad) continue; edgePoint(e, dir, 0, _q); if (Math.hypot(_q.x - J.x, _q.z - J.z) <= d) continue;
      UNC.set(ei * 2 + dir, J); } }
  if (jc.uncontrolledApproaches) { UNC.clear(); for (const bad of jc.uncontrolledApproaches()) UNC.set(bad.ei * 2 + bad.dir, bad.j); }
  const uncEntries = new Map();
  // ----- wrap prepare: rebuild the same `queues` map traffic_control.js:119-126 keeps private -----
  const myQueues = new Map();
  const origPrepare = jc.prepare;
  jc.prepare = (agents) => {
    origPrepare(agents); myQueues.clear();
    for (const a of agents) { if (a.type === 'walk') continue; const k = a.e * 2 + a.dir, f = myQueues.get(k); if (!f || a.s > f.s) myQueues.set(k, a); }
  };
  // ----- wrap limit: after the real call, derive the hold reasons (same conditions, read-only) -----
  const why = new Map();      // agent -> {t, flags:[...], info}
  const origLimit = jc.limit;
  jc.limit = (a, seconds) => {
    const r = origLimit(a, seconds);
    if (a.type === 'walk') return r;
    const sec = seconds ?? now;
    const c = controls.get(a.e * 2 + a.dir);
    if (!c || !a.signalWaiting) { why.delete(a); return r; }
    const flags=[a.holdReason||'legacy'],info={},stoppedOwner=null;
    if(a.next){const tail=jc.tails?.get(a.next.e*2+a.next.dir);info.exitRearS=tail?.s??edges[a.next.e].L;}
    why.set(a,{t:sec,flags,info,stoppedOwner});
    return r;
  };

  // ----- per-approach bookkeeping (only signalised junction approaches) -----
  const appr = new Map();   // key -> stats
  const jStat = new Map();  // junction -> stats
  for (const [key, c] of controls) {
    if (!c.j.signal) continue;
    const ang = Math.atan2(c.a.d[1], c.a.d[0]) * 180 / Math.PI;
    appr.set(key, { key, j: c.j, c, ang: r1(ang), phase: c.phase, runs: { 0: [], 1: [], 2: [] }, cur: null, curStart: 0,
      crossings: { 0: 0, 1: 0, 2: 0 }, crossByMin: Array(MINUTES).fill(0), queueSamples: 0, queueSum: 0, queueMax: 0, queueMaxByMin: Array(MINUTES).fill(0),
      greenT: 0, greenFrontAtLine: 0, greenFrontMoving: 0, greenHeld: 0, greenHeldFlags: {}, greenStillNotHeld: 0, greenEmpty: 0,
      perGreen: [], curGreenCount: 0, spill: 0 });
    if (!jStat.has(c.j)) jStat.set(c.j, { j: c.j, approaches: [], boxStopT: 0, boxStopMax: 0, boxEpisodes10: 0, pedHoldGreenT: 0, conflictGreenT: 0 });
    jStat.get(c.j).approaches.push(key);
  }
  // agent bookkeeping
  const ag = new Map();   // agent -> {key, waitStart, stillSince, stillFlags:{}, boxStill}
  const waits = [], waitsByJ = new Map(), stuck = [], boxEpisodes = [], kills = [];
  let crossTotal = 0, edgeTransitions = 0, redEntries=0,overlapMax=0,wrongWayMax=0,safetySamples=0,boxStopVehSAll=0,boxConflictVehS=0;
  const crossingMinutes=Array(MINUTES).fill(0),stoppedByMinute=Array(MINUTES).fill(0);
  const safetyMemory={},overlapExamples=[];let overlapContinuous=0,wrongWayContinuous=0,overlapSteps=0,wrongWaySteps=0,boxConflictVehSProxy=0;
  const DT = 0.05, FR = Math.round(MINUTES * 60 / DT);
  const player = { x: CX, z: CZ, y: 100 };
  const t0 = Date.now();
  for (let frame = 0; frame < FR; frame++) {
    now = frame * DT;
    const before = new Set(traffic.agents);
    traffic.update(DT, now, player, camera.position, camera);
    detail?.step(traffic.agents,now,DT);
    const safety=safetyStep(safetyMemory,traffic.agents,edges,rules);
    overlapMax=Math.max(overlapMax,safety.overlap);wrongWayMax=Math.max(wrongWayMax,safety.wrongWay);safetySamples++;
    overlapContinuous+=safety.events;wrongWayContinuous+=safety.wrongEvents;
    overlapSteps+=Number(safety.overlap>0);wrongWaySteps+=Number(safety.wrongWay>0);
    if(safety.events&&overlapExamples.length<20)overlapExamples.push({time:now,pairs:safety.pairs,vehicles:traffic.agents.filter(a=>safety.pairs.some(k=>k.split(':').map(Number).includes(a.audioId))).map(a=>({id:a.audioId,e:a.e,dir:a.dir,s:a.s,x:a.x,z:a.z,h:a.h,v:a.v,next:a.next}))});
    const nowSet = new Set(traffic.agents);
    const minute = Math.min(MINUTES - 1, Math.floor(now / 60));
    if(frame%20===0){stoppedByMinute[minute]=traffic.agents.filter(a=>a.type!=='walk'&&a.stationary>60).length;}
    // removed agents
    for (const a of before) if (!nowSet.has(a) && a.type !== 'walk') {
      const st = ag.get(a);
      if (st && st.stillSince != null && now - st.stillSince > 60) stuck.push({ ...st.ep, dur: r1(now - st.stillSince), end: 'removed', killed: !!a.kill && a.stationary > 145 });
      if (a.kill && (a.stationary || 0) > 145) {const c=controls.get(a.e*2+a.dir);kills.push({ x: r1(a.x), z: r1(a.z), stationary: r1(a.stationary), why: why.get(a)?.flags,controlJ:c&&[c.j.x,c.j.z] });}
      ag.delete(a); why.delete(a);
    }
    // phase runs per approach
    for (const A of appr.values()) {
      const col = signalPhase(A.c, now).vehicle;
      if (A.cur !== col) {
        if (A.cur != null && frame > 0) {
          A.runs[A.cur].push(r1(now - A.curStart));
          if (A.cur === 2) { A.perGreen.push(A.curGreenCount); }
        }
        if (col === 2) A.curGreenCount = 0;
        A.cur = col; A.curStart = now;
      }
    }
    // conflicting simultaneous greens (perpendicular approaches of the same junction green at the same time)
    for (const J of jStat.values()) {
      const green = J.approaches.map((k) => appr.get(k)).filter((A) => A.cur === 2);
      let conflict = false;
      for (let i = 0; i < green.length && !conflict; i++) for (let k = i + 1; k < green.length; k++) {
        const d1 = green[i].c.a.d, d2 = green[k].c.a.d; if (Math.abs(d1[0] * d2[0] + d1[1] * d2[1]) < 0.6) { conflict = true; break; }
      }
      if (conflict) J.conflictGreenT += DT;
      if (green.length && state.get(J.j).pedestrians.size) J.pedHoldGreenT += DT;
    }
    // agents
    const front = new Map();
    for (const a of traffic.agents) {
      if (a.type === 'walk') continue;
      let st = ag.get(a); if (!st) ag.set(a, st = { key: a.e * 2 + a.dir, waitStart: null, stillSince: null, ep: null, flagT: {}, boxSince: null });
      const key = a.e * 2 + a.dir, A = appr.get(key), c = A?.c;
      // edge change: did it come off a signal approach?
      if (key !== st.key) {
        edgeTransitions++;
        const UJ = UNC.get(st.key); if (UJ) { const k = `J(${r1(UJ.x)},${r1(UJ.z)})`; uncEntries.set(k, (uncEntries.get(k) || 0) + 1); }
        const P = appr.get(st.key);
        if (P && !st.crossedHere) { // left the approach without us seeing controlPassed (fast)
          const col = signalPhase(P.c, now).vehicle; P.crossings[col]++; P.crossByMin[minute]++; crossTotal++; crossingMinutes[minute]++;if(col===0&&a.amberStop!==false)redEntries++; if (col === 2 || col === 1) P.curGreenCount++;
          if (st.waitStart != null) { const w = now - st.waitStart; waits.push(w); (waitsByJ.get(P.j) || waitsByJ.set(P.j, []).get(P.j)).push(w); }
        }
        st.key = key; st.waitStart = null; st.crossedHere = false;
      }
      // crossing the stop line
      if (A && a.controlPassed === c && !st.crossedHere) {
        st.crossedHere = true;
        const col = signalPhase(c, now).vehicle; A.crossings[col]++; A.crossByMin[minute]++; crossTotal++; crossingMinutes[minute]++;if(col===0&&a.amberStop!==false)redEntries++; if (col === 2 || col === 1) A.curGreenCount++;
        if (st.waitStart != null) { const w = now - st.waitStart; waits.push(w); (waitsByJ.get(A.j) || waitsByJ.set(A.j, []).get(A.j)).push(w); st.waitStart = null; }
      }
      const before = A && a.controlPassed !== c && c.stop - a.s > -1;
      if (before && a.v < 0.5 && c.stop - a.s < 120 && st.waitStart == null) st.waitStart = now;
      if (before) { const f = front.get(key); if (!f || a.s > f.s) front.set(key, a); }
      // still tracking (v<0.1)
      if (a.v < 0.1) {
        if (st.stillSince == null) {
          st.stillSince = now; st.flagT = {};
          let nj = null, nd = Infinity; for (const j of SIGJ) { const d = Math.hypot(j.x - a.x, j.z - a.z); if (d < nd) { nd = d; nj = j; } }
          const cc = controls.get(key);
          st.ep = { id: a.audioId, type: a.type, start: r1(now), x: r1(a.x), z: r1(a.z), nearSignal: [r1(nj.x), r1(nj.z)], dSignal: r1(nd),
            onSignalApproach: !!A, toLine: cc ? r1(cc.stop - a.s) : null, junctionSignal: cc ? !!cc.j.signal : null,ref:key,controlJ:cc&&[cc.j.x,cc.j.z] };
        }
        if (!st.ep.blocker && now - st.stillSince >= 5) { st.ep.blocker = blocker(a); }
        if (!st.ep.chain && now - st.stillSince >= 60) st.ep.chain = chainHead(a);
        const w = why.get(a); const fl = w && now - w.t < 0.3 ? w.flags.join('+') : (a.leader ? 'leader' : 'none');
        st.flagT[fl] = (st.flagT[fl] || 0) + DT;
      } else if (st.stillSince != null) {
        const dur = now - st.stillSince;
        if (dur > 60) stuck.push({ ...st.ep, dur: r1(dur), end: 'moved', flags: Object.fromEntries(Object.entries(st.flagT).map(([k, v]) => [k, r1(v)])) });
        st.stillSince = null;
      }
      // inside a signalised junction box: passed the stop line on this approach, or in the turn curve just after the node
      let boxJ = null;
      if(a.movement?.active&&a.movement.junction?.signal&&insideBox(a.movement.junction,a.x,a.z))boxJ=a.movement.junction;
      else if (A && a.controlPassed === c) boxJ = c.j;
      else if (a.prev && a.s < (a.prevRb || 0)) { const pc = controls.get(a.prev.e * 2 + a.prev.dir); if (pc?.j.signal) boxJ = pc.j; }
      if (boxJ && a.v < 0.1) {
        const J = jStat.get(boxJ); if (J) J.boxStopT += DT;boxStopVehSAll+=DT;
        if (st.boxSince == null) st.boxSince = now;
        const d = now - st.boxSince;
        const origin=controls.get(a.movement?.approach) || c || (a.prev&&controls.get(a.prev.e*2+a.prev.dir));
        if(d>2&&J&&origin&&J.approaches.some(k=>{const other=appr.get(k);return Math.abs(origin.a.d[0]*other.c.a.d[0]+origin.a.d[1]*other.c.a.d[1])<.6&&signalPhase(other.c,now).vehicle===2;}))boxConflictVehSProxy+=DT;
        const movementOrigin=A&&a.controlPassed===c?key:a.prev?a.prev.e*2+a.prev.dir:key;
        const exact=conflictingGreenSeconds({duration:d,dt:DT,movement:metricMovement(a,movementOrigin),phaseMovements:phaseMovements.get(boxJ)||[],conflict:(a,b)=>metricConflicts.conflict(a,b),green:c=>signalPhase(c,now).vehicle===2});
        boxConflictVehS+=exact;
        detail?.addBox(boxJ,{dt:DT,exact,proxy:d>2&&J&&origin&&J.approaches.some(k=>{const other=appr.get(k);return Math.abs(origin.a.d[0]*other.c.a.d[0]+origin.a.d[1]*other.c.a.d[1])<.6&&signalPhase(other.c,now).vehicle===2;})?DT:0,episode:d>=10&&!st.boxLogged});
        if (J && d > J.boxStopMax) J.boxStopMax = d;
        if (d >= 10 && !st.boxLogged) { st.boxLogged = true; if (J) J.boxEpisodes10++; boxEpisodes.push({ id: a.audioId, type: a.type, j: [r1(boxJ.x), r1(boxJ.z)], t: r1(now), x: r1(a.x), z: r1(a.z), lim: r1(a.lim ?? 0), owner: [...state.get(boxJ).owners].includes(a), blocker: blocker(a), chain: chainHead(a) }); }
      } else { st.boxSince = null; st.boxLogged = false; }
    }
    // per-approach queue + green utilisation (every 5 frames = 0.25 s)
    if (frame % 5 === 0) {
      const W = DT * 5;
      const byKey = new Map();
      for (const a of traffic.agents) if (a.type !== 'walk') { const k = a.e * 2 + a.dir; let l = byKey.get(k); if (!l) byKey.set(k, l = []); l.push(a); }
      for (const A of appr.values()) {
        let n = 0, spill = false;
        for (const a of byKey.get(A.key) || []) if (a.controlPassed !== A.c && a.v < 0.5 && A.c.stop - a.s < 120 && A.c.stop - a.s > -1) { n++; if (a.s < 5) spill = true; }
        A.queueSamples++; A.queueSum += n; if (n > A.queueMax) A.queueMax = n; if (n > A.queueMaxByMin[minute]) A.queueMaxByMin[minute] = n; if (spill) A.spill += W;
        if (A.cur === 2) {
          A.greenT += W;
          const f = front.get(A.key);
          const dist = f ? A.c.stop - vehicleHalfLength(f) - 0.7 - f.s : Infinity;
          if (!f || dist > 3) { A.greenEmpty += W; continue; }
          A.greenFrontAtLine += W;
          if (f.v > 0.5) { A.greenFrontMoving += W; continue; }
          const w = why.get(f);
          if (w) { A.greenHeld += W; const k = w.flags.join('+') || 'none'; A.greenHeldFlags[k] = (A.greenHeldFlags[k] || 0) + W; if (w.flags.includes('exit')) { A.exitHeld = (A.exitHeld || 0) + W; if (w.info.exitRearS > (f.type === 'car' ? 9 : 5)) A.exitHeldWithRoom = (A.exitHeldWithRoom || 0) + W; A.exitInfo = A.exitInfo || []; if (A.exitInfo.length < 5) A.exitInfo.push(w.info); } if (w.flags.some((x) => x.startsWith('box:opposite'))) { A.oppInfo = A.oppInfo || w.info; } }
          else A.greenStillNotHeld += W;
        }
      }
    }
  }
  // close still episodes
  for (const [a, st] of ag) if (st.stillSince != null && now - st.stillSince > 60) stuck.push({ ...st.ep, dur: r1(now - st.stillSince), end: 'simEnd', flags: Object.fromEntries(Object.entries(st.flagT).map(([k, v]) => [k, r1(v)])) });
  const wall = (Date.now() - t0) / 1000;
  // summarise
  const visible = [...jStat.values()].filter((J) => Math.hypot(J.j.x - CX, J.j.z - CZ) < 200);
  const apprOut = (A) => ({
    ang: A.ang, phase: A.phase,
    observed: { green: [...new Set(A.runs[2])], amber: [...new Set(A.runs[1])], red: [...new Set(A.runs[0])] },
    crossings: A.crossings, crossingsByMinute:A.crossByMin, crossedPerGreen: { mean: r1(A.perGreen.reduce((s, v) => s + v, 0) / Math.max(1, A.perGreen.length)), max: Math.max(0, ...A.perGreen), n: A.perGreen.length },
    queue: { mean: r1(A.queueSum / Math.max(1, A.queueSamples)), max: A.queueMax, maxByMin: A.queueMaxByMin }, spillbackS: r1(A.spill),
    green: { T: r1(A.greenT), empty: r1(A.greenEmpty), frontAtLine: r1(A.greenFrontAtLine), frontMoving: r1(A.greenFrontMoving), heldWhileGreen: r1(A.greenHeld), stillNotHeld: r1(A.greenStillNotHeld),
      heldFrac: +(A.greenHeld / Math.max(1e-9, A.greenT)).toFixed(3), heldFlags: Object.fromEntries(Object.entries(A.greenHeldFlags).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, r1(v)])), exitHeld: r1(A.exitHeld || 0), exitHeldWithRoom: r1(A.exitHeldWithRoom || 0), exitInfo: A.exitInfo, oppInfo: A.oppInfo },
  });
  const junctions = visible.map((J) => {
    const as = J.approaches.map((k) => appr.get(k));
    const w = waitsByJ.get(J.j) || [];
    const qsum = as.reduce((s, A) => s + A.queueSum / Math.max(1, A.queueSamples), 0);
    return { id: `J(${r1(J.j.x)},${r1(J.j.z)})`, x: r1(J.j.x), z: r1(J.j.z), dCenter: r1(Math.hypot(J.j.x - CX, J.j.z - CZ)), nApproaches: as.length,
      phasesUsed: [...new Set(as.map((A) => A.phase))], conflictingGreenS: r1(J.conflictGreenT), pedHoldDuringGreenS: r1(J.pedHoldGreenT),
      throughput: as.reduce((s, A) => s + A.crossings[0] + A.crossings[1] + A.crossings[2], 0), crossOnRed: as.reduce((s, A) => s + A.crossings[0], 0),
      queueMeanSum: r1(qsum), queueMax: Math.max(0, ...as.map((A) => A.queueMax)),
      waitAtLight: { n: w.length, mean: r1(w.reduce((s, v) => s + v, 0) / Math.max(1, w.length)), p50: r1(q(w, 0.5)), p90: r1(q(w, 0.9)), max: r1(Math.max(0, ...w)) },
      greenHeldFrac: +(as.reduce((s, A) => s + A.greenHeld, 0) / Math.max(1e-9, as.reduce((s, A) => s + A.greenT, 0))).toFixed(3),
      greenFrontAtLineFrac: +(as.reduce((s, A) => s + A.greenFrontAtLine, 0) / Math.max(1e-9, as.reduce((s, A) => s + A.greenT, 0))).toFixed(3),
      boxStopVehS: r1(J.boxStopT), boxStopMaxS: r1(J.boxStopMax), boxEpisodes10s: J.boxEpisodes10,
      approaches: as.map(apprOut) };
  });
  const signalStuck = stuck.filter((s) => s.onSignalApproach && s.toLine != null && s.toLine < 60);
  const res = {
    globalMetrics:{conflictingGreenS:r1([...jStat.values()].reduce((s,j)=>s+j.conflictGreenT,0)),boxStopVehSAll:r1(boxStopVehSAll),boxConflictVehS:r1(boxConflictVehS),boxConflictVehSProxy:r1(boxConflictVehSProxy),overlapContinuous,wrongWayContinuous,overlapSteps,wrongWaySteps,overlapExamples,crossingMinutes,stoppedByMinute,redEntries,overlapMax,wrongWayMax,safetySamples,
      greenT:r1([...appr.values()].reduce((s,a)=>s+a.greenT,0)),greenHeldT:r1([...appr.values()].reduce((s,a)=>s+a.greenHeld+a.greenStillNotHeld,0))},
    center: [CX, CZ], minutes: MINUTES, wallS: r1(wall), tier: +(process.env.HP_TIER || 3),
    stoppedDiagnostics: traffic.agents.filter(a=>a.type!=='walk'&&a.stationary>15).map(a=>({id:a.audioId,e:a.e,dir:a.dir,s:a.s,L:edges[a.e].L,v:a.v,lim:a.lim,stationary:a.stationary,lat:a.latCur,routeLane:a.routeLane,lane:a.lane,laneCarry:a.laneCarry,curveStopAt:a.curveStopAt,next:a.next,hold:a.holdReason,passed:!!a.controlPassed,frozen:a.frozenAt,leader:a.leader?.audioId,movement:a.movement&&{e:a.movement.e,next:a.movement.next,active:a.movement.active,j:[a.movement.junction?.x,a.movement.junction?.z]}})),
    stationaryOver60AtEnd:traffic.agents.filter(a=>a.type!=='walk'&&a.stationary>60).length,
    fleet: traffic.stats(), check: traffic.check(), crossTotal, edgeTransitions, recoveredKills: traffic.stats().recovered, kills: kills.slice(0, 20),
    waitAtLightAll: { n: waits.length, mean: r1(waits.reduce((s, v) => s + v, 0) / Math.max(1, waits.length)), p50: r1(q(waits, 0.5)), p90: r1(q(waits, 0.9)), p99: r1(q(waits, 0.99)), max: r1(Math.max(0, ...waits)) },
    stuck60: { total: stuck.length, atSignalApproach: signalStuck.length, over102AtSignal: signalStuck.filter((s) => s.dur > 102).length, over150: stuck.filter((s) => s.dur > 150).length,
      notAtSignal: stuck.length - signalStuck.length, worst: stuck.sort((a, b) => b.dur - a.dur).slice(0, 12) },
    boxEpisodes10: boxEpisodes.length, boxEpisodeSamples: boxEpisodes.slice(0, 10),
    boxBlockerKinds: boxEpisodes.reduce((m, e) => { const k = e.blocker.kind + (e.blocker.mutual ? ':mutual' : '') + (e.blocker.who?.uncontrolledApproach ? ':byUncontrolledApproach' : '') + (e.owner ? ':isOwner' : ''); m[k] = (m[k] || 0) + 1; return m; }, {}),
    stuckBlockerKinds: stuck.reduce((m, e) => { const b = e.blocker || { kind: '?' }; const k = b.kind + (b.mutual ? ':mutual' : '') + (b.who?.uncontrolledApproach ? ':byUncontrolledApproach' : '') + (b.who?.signalWaiting ? ':whoSignalWaiting' : ''); m[k] = (m[k] || 0) + 1; return m; }, {}),
    boxChainHeads: boxEpisodes.reduce((m, e) => { const k = e.chain.head + (e.chain.uncontrolledInChain ? ' [uncontrolled approach in chain]' : ''); m[k] = (m[k] || 0) + 1; return m; }, {}),
    stuckChainHeads: stuck.filter((e) => e.chain).reduce((m, e) => { const k = e.chain.head + (e.chain.uncontrolledInChain ? ' [uncontrolled approach in chain]' : ''); m[k] = (m[k] || 0) + 1; return m; }, {}),
    uncontrolledApproaches: [...UNC.entries()].map(([k, J]) => ({ key: k, edge: k >> 1, dir: k & 1, J: `J(${r1(J.x)},${r1(J.z)})` })), uncontrolledEntries: Object.fromEntries(uncEntries),
    junctions,
    junctionDetail:detail?.finish({junctions:new Map([...jStat].map(([j,J])=>[j,{...J,approaches:J.approaches.map(k=>appr.get(k))}])),waitsByJ,stuck,kills}),
  };
  jc.limit = origLimit; jc.prepare = origPrepare;
  return res;
}

const heads = poleHeads();
console.log('poles', JSON.stringify(heads));
console.log('centres', JSON.stringify(CENTERS));
const results = [];
for (const [cx, cz] of CENTERS) {
  const r = runCenter(cx, cz);
  results.push(r);
  console.log(`centre ${cx},${cz}: wall ${r.wallS}s fleet ${r.fleet.bikes}b/${r.fleet.cars}c crossings ${r.crossTotal} wait mean ${r.waitAtLightAll.mean}s p90 ${r.waitAtLightAll.p90}s max ${r.waitAtLightAll.max}s stuck>60 ${r.stuck60.total} (signal ${r.stuck60.atSignalApproach}, >102 ${r.stuck60.over102AtSignal}) box>=10s ${r.boxEpisodes10} kills ${r.recoveredKills}`);
}
// worst junctions across all runs (each junction taken from the run whose centre is nearest)
const best = new Map();
for (const r of results) for (const J of r.junctions) { const o = best.get(J.id); if (!o || J.dCenter < o.dCenter) best.set(J.id, { ...J, center: r.center }); }
const all = [...best.values()];
const score = (J) => J.queueMeanSum * 2 + J.waitAtLight.p90 / 10 + J.boxStopVehS / 60 + J.greenHeldFrac * 20;
const worst = all.slice().sort((a, b) => score(b) - score(a)).slice(0, 5);
const summary = { heads, centres: CENTERS, perCentre: results.map((r) => ({ center: r.center, fleet: { bikes: r.fleet.bikes, cars: r.fleet.cars }, crossTotal: r.crossTotal, edgeTransitions: r.edgeTransitions, waitAtLightAll: r.waitAtLightAll, stuck60: { ...r.stuck60, worst: undefined }, stuckBlockerKinds: r.stuckBlockerKinds, boxEpisodes10: r.boxEpisodes10, boxBlockerKinds: r.boxBlockerKinds, boxChainHeads: r.boxChainHeads, stuckChainHeads: r.stuckChainHeads, uncontrolledEntries: r.uncontrolledEntries, recoveredKills: r.recoveredKills, check: { overlap: r.check.overlap, wrongWay: r.check.wrongWay } })),
  worst5: worst.map((J) => ({ id: J.id, center: J.center, queueMeanSum: J.queueMeanSum, queueMax: J.queueMax, waitAtLight: J.waitAtLight, greenHeldFrac: J.greenHeldFrac, boxStopVehS: J.boxStopVehS, boxStopMaxS: J.boxStopMaxS, throughput: J.throughput, phasesUsed: J.phasesUsed, conflictingGreenS: J.conflictingGreenS })) };
const failures=[];
if(heads.disagreeFrac)failures.push('S4 heads disagree');
for(const r of results){
  const id=r.center.join(',');
  if(r.uncontrolledApproaches.length)failures.push(`S2 ${id}: ${r.uncontrolledApproaches.length} uncontrolled signal inbound edges`);
  if(r.stuck60.total)failures.push(`D2 ${id}: ${r.stuck60.total} stopped episodes >60s`);
  if(r.boxEpisodes10)failures.push(`D3 ${id}: ${r.boxEpisodes10} box stops >=10s`);
  if(r.recoveredKills>Math.floor(MINUTES/10))failures.push(`D8 ${id}: ${r.recoveredKills} recoveries`);
  if(r.waitAtLightAll.mean>35||r.waitAtLightAll.p90>70||r.waitAtLightAll.max>120)failures.push(`D5 ${id}: wait bound exceeded`);
  if(r.check.overlap||r.check.wrongWay||r.globalMetrics.overlapMax||r.globalMetrics.wrongWayMax||r.globalMetrics.redEntries||Object.values(r.uncontrolledEntries).some(Boolean))failures.push(`D9 ${id}: overlap/wrong-way`);
  for(const J of r.junctions){
    if(J.conflictingGreenS)failures.push(`S1 ${J.id}: conflicting green`);
    for(const A of J.approaches){
      if(Math.max(0,...A.observed.red)>55.05)failures.push(`D1 ${J.id}: red >55s`);
      if(A.green.T>60&&(A.green.heldWhileGreen+A.green.stillNotHeld)/A.green.T>.4)failures.push(`D4 ${J.id}/${A.ang}: held >40%`);
    }
  }
}
const sourceHashes=Object.fromEntries(['traffic.js','traffic_control.js','traffic_rules.js','signal_plan.js','traffic_path.js','roadgraph.js','roadnet.js','traffic_movements.js','traffic_boxes.js','traffic_lanes.js','signal_corridors.js','xsection.js','mapdata.js','roadmarks.js'].filter(f=>fs.existsSync(ROOT+'js/'+f)).map(f=>[f,createHash('sha256').update(fs.readFileSync(ROOT+'js/'+f)).digest('hex')]));
const observerRoot=fileURLToPath(new URL('../../',import.meta.url));
const harnessHashes=Object.fromEntries(['tools/qa/traffic_jam_metrics.mjs','tools/qa/traffic_safety_metrics.mjs','tools/qa/traffic_junction_metrics.mjs','js/traffic_movements.js','js/traffic_path.js','js/traffic_boxes.js','js/traffic_lanes.js','js/traffic_rules.js','js/roadgraph.js','js/xsection.js'].map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(observerRoot,f))).digest('hex')]));
const report={measurementVersion:5,seed:SEED,root:ROOT,revision:execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim(),harnessHashes,sourceHashes,summary,results,acceptance:{pass:!failures.length,failures}};
fs.mkdirSync(path.dirname(OUT),{recursive:true});fs.writeFileSync(OUT,JSON.stringify(report,null,1));
process.stdout.write(JSON.stringify(report)+'\n');
if(ASSERT&&failures.length)process.exitCode=1;
