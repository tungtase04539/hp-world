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

test('XB8c1 checkpoint resume ignores interrupted, stale and corrupt cells; ledger survives interruption',async()=>{
  const {atomicJSON,readCheckpoint}=await import('../tools/gfx/ring_lib/checkpoint.mjs');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xb8c1-resume-'));
  try{
    const file=path.join(dir,'cell.json.gz'),ledger=path.join(dir,'ledger.json');
    const fingerprints={input:'licensed-input',tool:'tool-sha',profiles:['T3']};
    const cell={schema:'hp.gfx.ring-cell/1',key:'-5,0',records:2,payloadSha256:'a'.repeat(64),fingerprints};
    const first=atomicJSON(file,cell,{gzip:true});
    assert.equal(readCheckpoint(file,fingerprints,first.sha256).records,2);
    assert.equal(readCheckpoint(file,{...fingerprints,tool:'changed'}),null);
    assert.equal(readCheckpoint(file,fingerprints,'b'.repeat(64)),null);
    fs.writeFileSync(file+'.tmp','interrupted batch');
    assert.equal(readCheckpoint(file,fingerprints,first.sha256).key,'-5,0');
    atomicJSON(ledger,{cells:{'-5,0':{checkpointSha256:first.sha256}}});
    fs.writeFileSync(ledger+'.tmp','interrupted ledger');
    assert.equal(JSON.parse(fs.readFileSync(ledger)).cells['-5,0'].checkpointSha256,first.sha256);
    fs.writeFileSync(file,'broken gzip');assert.equal(readCheckpoint(file,fingerprints),null);
    assert.equal(readCheckpoint(path.join(dir,'missing'),fingerprints),null);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('XB8c1 sample selection covers both rings and density strata deterministically',async()=>{
  const {representativeKeys}=await import('../tools/gfx/ring_lib/checkpoint.mjs');
  const keys=Array.from({length:30},(_,i)=>i+',0'),p={keys,eligibleByCell:Object.fromEntries(keys.map((k,i)=>[k,i+1])),ringByCell:Object.fromEntries(keys.map((k,i)=>[k,i<15?'A':'B']))};
  const got=representativeKeys(p,10);
  assert.equal(got.length,10);assert.equal(new Set(got).size,10);
  assert.deepEqual(got,representativeKeys({...p,keys:[...keys].reverse()},10));
  for(const ring of ['A','B'])assert.equal(got.filter(k=>p.ringByCell[k]===ring).length,5);
});
