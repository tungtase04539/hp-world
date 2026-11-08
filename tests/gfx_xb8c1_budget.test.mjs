import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {BUDGET,SHARES,PROFILES} from '../js/gfx/budget.js';

const load=()=>import('../tools/gfx/ring_budget.mjs');
const fixture=()=>({schema:'hp.gfx.xb8c1-ledger/1',coverage:{complete:true,expectedCells:100,completedCells:100,records:100,expectedEligibleRecords:100,inputComplete:true,geometryComplete:true,cardsComplete:true,probeSourcesCurrent:true},profiles:Object.fromEntries(PROFILES.map(p=>[p,{environment:{complete:true,allocationComplete:true,frames:[{water:{calls:1,tris:10},sky:{calls:2,tris:20},hlod:{calls:1,tris:10}}],allocatedBytes:1048576},cell:{calls:2,tris:1000,geometryBytes:1048576},cards:{plannedBytes:1048576,fallbackBytes:327680},stream:{complete:true,ringMs:[1,2,3,4,5,6,7,8,9,10],legacyMs:[1,2,3,4,5,6,7,8,9,10]}}]))});

test('XB8c1 budget subtracts synchronized frame sums, applies T0 fractions and shares textures once',async()=>{
  const {deriveRows,synchronizedP95}=await load();
  const frames=Array.from({length:20},(_,i)=>({water:{calls:i===0?20:0,tris:10},sky:{calls:i===1?20:0,tris:20},hlod:{calls:0,tris:30}}));
  assert.equal(synchronizedP95(frames).calls,20);
  const l=fixture(),rows=deriveRows(l);
  assert.equal(rows.T0.calls,SHARES.T1.callsTotal.water_sky_hlod_cityx*BUDGET.T0.callsTotal-4);
  assert.equal(rows.T0.tris,SHARES.T1.trisTotal.water_sky_hlod_cityx*BUDGET.T0.trisTotal-40);
  assert.equal(rows.T3.source.memoryBytes,1048576+rows.T3.residentCells*1048576);
  assert.ok(rows.T3.fits);
  l.profiles.T3.cards.plannedBytes=200*1048576;
  assert.equal(deriveRows(l).T3.fits,false);
});

test('XB8c1 budget fails closed for absent, nonfinite, incomplete and nonpositive measurements',async()=>{
  const {deriveRows,validateLedger}=await load();
  for(const change of [l=>delete l.profiles.T1.environment,l=>l.profiles.T1.cell.calls=NaN,l=>l.coverage.geometryComplete=false,l=>l.profiles.T1.stream.legacyMs=[],l=>l.profiles.T1.environment.allocationComplete=false,l=>delete l.profiles.T1.environment.allocationComplete,l=>delete l.profiles.T1.environment.complete,l=>delete l.profiles.T1.stream.complete,l=>l.coverage.records--,l=>delete l.coverage.probeSourcesCurrent]){
    const l=fixture();change(l);const row=deriveRows(l).T1;
    assert.equal(row.fits,false);assert.ok(row.source.errors.length);
    assert.ok(['residentCells','calls','tris','residentMiB','streamInMsPerCell','needCells'].every(k=>Number.isFinite(row[k])));
    assert.equal(validateLedger(l,{checkSources:false}).ok,false);
  }
  const l=fixture();l.profiles.T0.environment.frames[0].water.calls=100;
  const row=deriveRows(l).T0;assert.equal(row.residentCells,0);assert.equal(row.fits,false);assert.ok(row.calls<0);
  l.profiles.T0.stream.ringMs=Array(10).fill(12);assert.equal(deriveRows(l).T0.source.streamPass,false);
});

test('XB8c1 fingerprints detect stale source, BUDGET, SHARES, kit data and LOD radii',async()=>{
  const {sourceFingerprints,validateLedger}=await load();
  const l=fixture();l.fingerprints=await sourceFingerprints();
  assert.equal(validateLedger(l).ok,true);
  for(const k of ['sources','upstream','environment','budget','shares','radii','lod']){
    const other=structuredClone(l);other.fingerprints[k]='0'.repeat(64);
    assert.equal(validateLedger(other).ok,false,k);
  }
});

test('XB8c1 literal budget appendix reproduces ledger while preserving the whole base prefix',async()=>{
  const {deriveRows,appendixText,BUDGET_MARKER}=await load();
  // Immutable dispatch prefix; works in the box's one-commit snapshot and in
  // the host's full history, without assuming a local branch/object exists.
  const base={length:4762,sha256:'8d66cddb6c54faa1eef59f1e1d2142c36dd75a846bcdaac2c86a566f5e7035ed'};
  const now=fs.readFileSync(new URL('../js/gfx/budget.js',import.meta.url));
  assert.equal(createHash('sha256').update(now.subarray(0,base.length)).digest('hex'),base.sha256);
  assert.equal(now.toString().indexOf(BUDGET_MARKER),base.length);
  const ledger=fs.readFileSync(new URL('../docs/gfx/xb8c1_ledger.json',import.meta.url));
  assert.ok(ledger.length<=65536,'summary ledger exceeds the 64 KiB contract');
  const l=JSON.parse(ledger);
  const api=await import('../js/gfx/budget.js');
  assert.deepEqual(api.RING_BUDGET,deriveRows(l));
  assert.equal(now.toString().slice(base.length),appendixText(deriveRows(l)));
  assert.equal(api.ringBudgetFor('T1'),api.RING_BUDGET.T1);
  assert.throws(()=>api.ringBudgetFor('invalid'),RangeError);
  assert.ok(Object.isFrozen(api.RING_BUDGET.T1.source));
});
