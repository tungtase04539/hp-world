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

test('XB8c1 stopping a batch joins all workers and preserves atomically written cells for resume',async()=>{
  const {runCellQueue,atomicJson,fingerprintMatches}=await load(),dir=fs.mkdtempSync(path.join(os.tmpdir(),'xb8c1-resume-'));
  const done=new Map(),closed=[],fingerprints={input:'licensed-csv',tool:'geometry-v1'};let stop=false;
  const workers=Array.from({length:3},(_,i)=>({async run(key){await new Promise(r=>setTimeout(r,2));return {key,fingerprints};},async close(){closed.push(i);}}));
  try{
    const first=await runCellQueue(['a','b','c','d','e','f'],workers,r=>{done.set(r.key,r);atomicJson(path.join(dir,'ledger.json'),[...done.values()]);stop=true;},{shouldStop:()=>stop});
    assert.equal(first.length,3);assert.equal(closed.length,3);
    const saved=JSON.parse(fs.readFileSync(path.join(dir,'ledger.json')));assert.equal(saved.length,3);
    const skipped=saved.filter(r=>fingerprintMatches(r.fingerprints,fingerprints));
    assert.deepEqual(skipped.map(r=>r.key).sort(),['a','b','c']);
    assert.equal(saved.filter(r=>fingerprintMatches(r.fingerprints,{...fingerprints,input:'changed-csv'})).length,0);
    assert.equal(fs.existsSync(path.join(dir,'ledger.json.tmp')),false);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('XB8c1 bake resume rejects stale inputs, selected keys and damaged baked maps',async()=>{
  const {verifiedBakeResume}=await import('../tools/qa/gfx/xb8c1_probe.mjs'),{sourceFingerprints}=await import('../tools/gfx/ring_budget.mjs'),{createHash}=await import('node:crypto');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xb8c1-bake-resume-')),fingerprints=sourceFingerprints(),selectedKeys=['fixture-card'],bytes=Buffer.from('synthetic deterministic baked map');
  const hash=b=>createHash('sha256').update(b).digest('hex'),sources=Object.fromEntries(Object.entries({bake:'tools/gfx/bake_kit_cards.mjs',surfaces:'js/gfx/kits/cards.js',cardDetails:'js/gfx/kits/card_details.js',bakePage:'tools/qa/gfx/xb2b_probe.html',bakeRunner:'tools/qa/gfx/xb2b_probe.mjs',cardEncoder:'tools/qa/gfx/xb2b_encode.mjs',renderConstants:'js/gfx/kits/render_consts.js'}).map(([k,f])=>[k,hash(fs.readFileSync(new URL('../'+f,import.meta.url)))]));
  try{
    fs.mkdirSync(path.join(dir,'bake'));fs.writeFileSync(path.join(dir,'bake/map.png'),bytes);
    fs.writeFileSync(path.join(dir,'probe.json'),JSON.stringify({fingerprints,selectedKeys,bake:{pass:true,cards:1,pngDeterminism:true,ktxDeterminism:true}}));
    fs.writeFileSync(path.join(dir,'bake/catalog.json'),JSON.stringify({sources,bake:{records:[{key:selectedKeys[0],maps:{albedoA:{file:'map.png',sha256:hash(bytes)}}}],files:[],encode:[{pass:true,deterministic:true}]}}));
    assert.equal(verifiedBakeResume(dir,{fingerprints,selectedKeys}).reuseValidated,true);
    assert.throws(()=>verifiedBakeResume(dir,{fingerprints:{...fingerprints,geometry:'stale'},selectedKeys}),/stale bake resume fingerprint/);
    assert.throws(()=>verifiedBakeResume(dir,{fingerprints,selectedKeys:['another-key']}),/selected keys differ/);
    fs.appendFileSync(path.join(dir,'bake/map.png'),'corrupt');
    assert.throws(()=>verifiedBakeResume(dir,{fingerprints,selectedKeys}),/PNG hash mismatch/);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('XB8c1 stream resume requires every selected payload and its checkpoint hash',async()=>{
  const {verifiedStreamResume,representativeRows}=await import('../tools/qa/gfx/xb8c1_probe.mjs'),{createHash}=await import('node:crypto');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xb8c1-stream-resume-')),hash=b=>createHash('sha256').update(b).digest('hex'),ringCells=[],rows=[];
  try{
    for(let i=0;i<10;i++){const key=`${i},9`,file=path.join(dir,i+'.gz'),bytes=Buffer.from('synthetic wire hash fixture '+i),sha256=hash(bytes);fs.writeFileSync(file,bytes);ringCells.push({key,records:i+1,payloadSha256:sha256});rows.push({id:'ring_'+i,kind:'ring',key,records:i+1,file,sha256});}
    const base=new URL('../content/cityx/',import.meta.url),legacy=JSON.parse(fs.readFileSync(new URL('manifest.json',base))).tiles;
    for(const [i,row]of representativeRows(legacy.map(r=>({...r,records:r.buildings}))).entries())rows.push({id:'legacy_'+i,kind:'legacy',key:row.key,records:row.records,file:new URL(row.file,base).pathname,sha256:row.sha256});
    const file=path.join(dir,'inputs.json'),save=()=>fs.writeFileSync(file,JSON.stringify({rows}));save();
    assert.equal(verifiedStreamResume(file,{ringCells}).rows.length,20);
    const stale=structuredClone(ringCells);stale[0].payloadSha256='0'.repeat(64);
    assert.throws(()=>verifiedStreamResume(file,{ringCells:stale}),/checkpoint hash mismatch/);
    fs.appendFileSync(rows[0].file,'corrupt');assert.throws(()=>verifiedStreamResume(file,{ringCells}),/payload hash mismatch/);
    rows.pop();save();assert.throws(()=>verifiedStreamResume(file,{ringCells}),/20 payloads/);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
