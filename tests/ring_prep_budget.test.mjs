import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readRing} from '../tools/data/ring_common.mjs';
import {nnls,proposalCaps,fitDiagnostics} from '../tools/data/ring_budget.mjs';
import {cityxTileCost,cityxBudget} from '../js/cityx_policy.js';
test('deterministic NNLS recovers positive and zero coefficients',()=>{
 const X=Array.from({length:50},(_,i)=>[i%7,(i*i)%11,(i*3)%13,(i*7)%17,1]),b=[2,0,4,1.5,7],y=X.map(r=>r.reduce((s,v,j)=>s+v*b[j],0));const a=nnls(X,y);a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<1e-7,`${i}: ${v}`));assert.deepEqual(nnls(X,y),a);const f=fitDiagnostics(X,y);assert.ok(f.r2>1-1e-12);assert.ok(f.loo.p90<1e-6);
});
test('proposal caps are live CITYX costs and resident policy, including tier-zero overrides',()=>{
 const m=JSON.parse(fs.readFileSync('content/cityx/manifest.json')),tiles=m.tiles,caps=proposalCaps(tiles);assert.equal(caps.length,4);
 for(let t=0;t<4;t++){const lim=cityxBudget(t),costs=tiles.map(x=>cityxTileCost(x,t));assert.deepEqual(caps[t].limits,lim);for(const key of ['triangles','bytes']){const vals=costs.map(x=>x[key]).sort((a,b)=>a-b),p50=vals[Math.floor((vals.length-1)*.5)];assert.equal(caps[t].A[key],Math.max(...vals));assert.equal(caps[t].B[key],Math.min(p50,lim[key]/lim.cells));}}
 assert.equal(caps[0].adjacentTriangles,cityxBudget(0).triangles);
});

test('published thinning ratio is cap over predicted p95, with a separate bounded keep factor',()=>{const b=readRing('tools/data/ring','budget_estimate');for(const r of b.proposal)for(const k of ['triangles','bytes']){assert.equal(r.thinning[k].factor,r.cap[k]/r.thinning[k].predictedP95);assert.equal(r.thinning[k].keepFactor,Math.min(1,r.thinning[k].factor));}});
