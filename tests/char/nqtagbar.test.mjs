await import('../net/register.mjs');
const {test,before}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const fs=await import('node:fs/promises');
const path=await import('node:path');
const {execFileSync}=await import('node:child_process');
const {ASSET_PARENT,SOURCE_HASHES,sha256,makePlain,albedo,replaceAlbedoExact}=await import('../../tools/char/nqtag/nqtagplain.mjs');
const {prepareBar,makeBar,auditBar,BAR_TARGET}=await import('../../tools/char/nqtag/nqtagbar.mjs');
const {facts16}=await import('../../tools/char/nqocq2/bundle.mjs');
const {getSharp}=await import('../../tools/npc4_lite_rebuild.mjs');
const {GLB_PART_BYTES,joinGlbParts}=await import('../../js/glbparts.js');
const rows=[];
before(async()=>{
  let frame;
  for(const[name,hash]of Object.entries(SOURCE_HASHES)){
    const source=execFileSync('git',['show',ASSET_PARENT+':'+name],{timeout:60000,maxBuffer:64*1048576});assert.equal(sha256(source),hash);
    const p=await prepareBar(source,{frame});frame??=p.frame;
    const candidate=process.env.NQTAGBAR_CANDIDATE_ROOT?await fs.readFile(path.join(process.env.NQTAGBAR_CANDIDATE_ROOT,name)):await makeBar(source,p);
    rows.push({name,source,p,candidate});
  }
});
for(const name of Object.keys(SOURCE_HASHES))test(name+': one measured horizontal bar, no old navy, immutable non-albedo',async()=>{
  const r=rows.find(r=>r.name===name),{report}=await auditBar(r.source,r.candidate,r.p);
  assert.equal(report.oldNavyRemaining,0);assert.equal(report.components.length,1);assert.equal(report.outsideMask,0);assert.equal(report.changedAlpha,0);
  assert(report.extraOldPixels>100,'must erase the underlying source patch fringe too');
  assert.equal(report.barMismatch,0);assert.equal(report.jsonBytesIdentical,true);assert.equal(report.allOtherBinBytesIdentical,true);
  assert.equal(report.bufferViews.filter(v=>v.identical).length,r.p.glb.json.bufferViews.length-1);
  const f=facts16(r.candidate,name);assert.equal(f.joints.length,24);assert.equal(f.actions.length,8);
  assert.deepEqual(report.navy,[70,72,98],'collar median, independently measured on both shipped tiers');
  assert.equal(report.aaTexels,1.5);
});
test('the shipped lettering AND the NQTAGPLAIN large plain patch fail the bar oracle in both tiers',async()=>{
  for(const r of rows){
    await assert.rejects(auditBar(r.source,r.source,r.p),/old navy patch remains outside the new bar/);
    const plain=await makePlain(r.source,r.p);
    await assert.rejects(auditBar(r.source,plain,r.p),/old navy patch remains outside the new bar/);
  }
});
test('full and lite use exactly the same physical frame and concept dimensions',()=>{
  assert.deepEqual(rows[0].p.frame,rows[1].p.frame);
  assert.deepEqual(BAR_TARGET,{widthM:.072,heightM:.0195,leftM:.073,belowLapelM:.032});
  for(const r of rows){
    const ids=[];for(let i=0;i<r.p.bar.length;i++)if(r.p.bar[i])ids.push(i);
    const ranges=['x','y'].map(k=>{const a=ids.map(i=>r.p.posed[k][i]);return[Math.min(...a),Math.max(...a)];});
    r.bounds=ranges;
    assert(Math.abs((ranges[0][0]+ranges[0][1])/2-r.p.frame.centre[0])<.002);
    assert(Math.abs((ranges[1][0]+ranges[1][1])/2-r.p.frame.centre[1])<.002);
  }
  for(let axis=0;axis<2;axis++)for(let edge=0;edge<2;edge++)assert(Math.abs(rows[0].bounds[axis][edge]-rows[1].bounds[axis][edge])<.002);
});
test('a second navy blob, old-patch residue, missing bar and outside edits are rejected',async()=>{
  const r=rows[1],{rgba:base}=await albedo(await makeBar(r.source,r.p));
  for(const kind of ['second','missing','outside']){
    const rgba=Buffer.from(base),i=kind==='outside'?r.p.mask.findIndex(v=>!v):kind==='missing'?r.p.bar.findIndex(Boolean):r.p.repair.findIndex((v,i)=>v&&!r.p.support[i]);
    if(kind==='outside')rgba[i*4]^=1;else rgba.set(kind==='missing'?[215,216,215]:r.p.navy,i*4);
    const png=await getSharp()(rgba,{raw:{width:r.p.width,height:r.p.height,channels:4}}).png({compressionLevel:6,adaptiveFiltering:false}).toBuffer();
    await assert.rejects(auditBar(r.source,replaceAlbedoExact(r.source,png),r.p),kind==='outside'?/outside repair\/bar masks/:kind==='missing'?/measured bar/:/old navy patch remains/);
  }
});
test('geometry and JSON mutation are rejected; deterministic PNGs and real part join preserve bytes',async()=>{
  for(const r of rows){
    const a=await makeBar(r.source,r.p),b=await makeBar(r.source,r.p);assert(a.equals(b));
    const parts=[];for(let i=0;i<a.length;i+=GLB_PART_BYTES)parts.push(Uint8Array.from(a.subarray(i,i+GLB_PART_BYTES)).buffer);
    assert(Buffer.from(joinGlbParts(parts)).equals(a));
    const ext=r.p.glb.json.bufferViews.find(v=>v.extensions?.EXT_meshopt_compression).extensions.EXT_meshopt_compression;
    const corrupt=Buffer.from(a);corrupt[20+a.readUInt32LE(12)+8+ext.byteOffset]^=1;
    await assert.rejects(auditBar(r.source,corrupt,r.p),/non-albedo GLB bytes changed/);
    const badJson=Buffer.from(a),offset=badJson.indexOf(Buffer.from('NQOCQ2'));assert(offset>20);badJson[offset]=88;
    await assert.rejects(auditBar(r.source,badJson,r.p),/non-albedo GLB bytes changed/);
  }
});
