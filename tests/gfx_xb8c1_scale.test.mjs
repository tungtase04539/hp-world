import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const load=()=>import('../tools/gfx/ring_lib/stream.mjs');
test('XB8c1 partition writer bounds memory/spill, sorts keys and only loads 60m halos',async()=>{
  const {PartitionWriter,readHalo}=await load();const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xb8c1-'));
  try{
    const w=new PartitionWriter(dir,{maxBufferBytes:100,maxSpillBytes:10000});
    for(const [key,x]of [['4,0',1801],['5,0',2251],['5,0',2350],['3,0',1749]])w.add(key,{id:String(x),cx:x,cz:225,front:[x,225],footprint:[[x,220],[x+1,220],[x+1,221]]});
    w.close();assert.ok(w.peakBufferedBytes<=100);assert.deepEqual(w.keys(),['3,0','4,0','5,0']);
    const h=await readHalo(dir,'4,0');assert.deepEqual(h.map(r=>r.id).sort(),['1749','1801','2251']);
    const bad=new PartitionWriter(path.join(dir,'cap'),{maxSpillBytes:10});assert.throws(()=>bad.add('0,0',{text:'x'.repeat(50)}),/spill/);bad.close();
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('XB8c1 three-worker queue has one active cell per worker and deterministic completion/checkpoints',async()=>{
  const {runCellQueue,fingerprintMatches}=await load();
  const active=[0,0,0],peak=[0,0,0],ended=[];
  const workers=active.map((_,i)=>({async run(key){active[i]++;peak[i]=Math.max(peak[i],active[i]);await new Promise(r=>setTimeout(r,key==='a'?20:1));active[i]--;ended.push(key);return {key,hash:key};},async close(){ended.push('closed'+i);}}));
  const rows=await runCellQueue(['d','c','a','b'],workers);
  assert.deepEqual(rows.map(r=>r.key),['a','b','c','d']);assert.deepEqual(peak,[1,1,1]);assert.equal(ended.filter(x=>x.startsWith('closed')).length,3);
  assert.equal(fingerprintMatches({input:'a',tool:'b'},{input:'a',tool:'b'}),true);
  assert.equal(fingerprintMatches({input:'a',tool:'b'},{input:'a',tool:'c'}),false);
  await assert.rejects(()=>runCellQueue(['a'],workers.slice(0,2)),/three/);
});

test('XB8c1 b1 adapter builds actual LOD buffers with matching source geometry and finite costs',async()=>{
  const {measureFixture}=await import('../tools/gfx/ring_lib/cell.mjs');
  const out=await measureFixture();
  assert.ok(out.records>0);assert.equal(out.parity,true);
  assert.ok(out.profiles.T3.tris>0);assert.ok(out.profiles.T0.geometryBytes>0);
  assert.ok(out.mainGzipBytes>0);assert.ok(out.payloadSha256.length===64);
});
