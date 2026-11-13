await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const moduleURL=new URL('../tools/gfx/decal_gen.mjs',import.meta.url);
const gen=await import(moduleURL.href).catch(error=>{
  if(error.code==='ERR_MODULE_NOT_FOUND'&&(error.url===moduleURL.href||error.message.startsWith(`Cannot find module '${fileURLToPath(moduleURL)}'`)))return {};
  throw error;
});
const {STREET_RULES}=await import('../js/gfx/street/street_data.js');
const {BRAND_WATCH}=await import('../js/brands.js');
const {readImage,writeImage,readRules}=await import('../tools/gfx/texproc.mjs');
const {encodeKtx2}=await import('../tools/gfx/ktx2_pack.mjs');
const fixture=fileURLToPath(new URL('./fixtures/gfx_gbdc/',import.meta.url));
const realManifest=fileURLToPath(new URL('../content/gfx/textures.json',import.meta.url));
function unpublishedManifest(){
  const value=JSON.parse(fs.readFileSync(realManifest,'utf8'));
  value.rows=value.rows.filter(row=>!row.uid.startsWith('XD3D/'));
  value.files=value.files.filter(file=>!/^assets(?:_lite)?\/gfx\/tex\/xd3d\//.test(file.path));
  return value;
}
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const json=value=>JSON.stringify(value,null,2)+'\n';
const decalRows=new Set(Object.values(STREET_RULES.ground_uses).flatMap(v=>Object.keys(v.decals??{})).concat(['xd3_d_pole_base','xd3_d_quan_spill','xd3_d_wet_wash','xd3_d_market_litter','xd3_d_oil_drips']));
function temporary(t){const dir=fs.mkdtempSync(path.join(fixture,'.tmp-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;}
function copySources(dir){fs.cpSync(path.join(fixture,'sources'),dir,{recursive:true});}
function updateLedger(dir){
  const files=fs.readdirSync(dir).filter(name=>name.endsWith('.png')||name==='prompts.jsonl').sort();
  fs.writeFileSync(path.join(dir,'SHA256SUMS'),files.map(name=>hash(fs.readFileSync(path.join(dir,name)))+' *'+name).join('\n')+'\n');
}
let payloads;
async function bundleInput(t){
  assert.equal(typeof gen.packBundle,'function');
  const dir=temporary(t),published=JSON.parse(fs.readFileSync(realManifest,'utf8'));
  if(!payloads){
    const image=await readImage(path.join(fixture,'sources/xd3_d_oil_drips.png'));
    const rules=await readRules();
    payloads=await Promise.all([64,32].map(async size=>{
      const data=new Uint8Array(size*size*4);for(let i=0;i<size*size;i++)data.set([36,30,22,i%size<size/2?200:0],i*4);
      return Buffer.from(await encodeKtx2([{...image,w:size,h:size,data,hasAlpha:true}],'albedo',rules,{tiling:false,premultipliedAlpha:true}));
    }));
  }
  const files=[],rows=[];
  for(const row of gen.ROWS){
    const maps={albedo:{w:64,h:64,levels:7,layers:1}};
    for(const [i,variant]of ['full','lite'].entries()){
      const rel=`${variant==='full'?'assets':'assets_lite'}/gfx/tex/xd3d/${row.id}.albedo.ktx2`;
      fs.mkdirSync(path.dirname(path.join(dir,rel)),{recursive:true});fs.writeFileSync(path.join(dir,rel),payloads[i]);
      files.push({path:rel,bytes:payloads[i].length,sha256:hash(payloads[i])});maps.albedo[variant]=rel;
    }
    const source=await gen.loadSource(row.id,path.join(fixture,'sources'));
    rows.push({uid:row.uid,kind:'decal',class:'fabric.canvas',tiling:false,tileM:2,hero:false,lite:256,alphaMeaning:'coverage',maps,provenance:{...source.provenance,visualTextCheck:{by:'GBDC fixture review',at:'2026-11-13',result:'pass'}}});
  }
  const fragment={version:1,rulesHash:published.rulesHash,encoder:published.encoder,files:files.sort((a,b)=>a.path.localeCompare(b.path)),rows:rows.sort((a,b)=>a.uid.localeCompare(b.uid))};
  fs.writeFileSync(path.join(dir,'textures_fragment.json'),json(fragment));return {dir,fragment};
}
function alteredTar(t,tar,change){const entries=gen.readTar(fs.readFileSync(tar));change(entries);const file=path.join(temporary(t),'changed.tar');fs.writeFileSync(file,gen.createTar(entries));return file;}

test('GBDC rows equal the street decal rows',()=>{
  assert.deepEqual([...(gen.ROWS??[])].map(r=>r.id).sort(),[...decalRows].sort(),'GBDC rows '+JSON.stringify((gen.ROWS??[]).map(r=>r.id)));
});

test('GBDC contract rows and palettes are deeply frozen',()=>{
  assert.equal(gen.PKG,'XD3D');assert.ok(Object.isFrozen(gen.ROWS));
  for(const row of gen.ROWS){assert.ok(Object.isFrozen(row));assert.equal(row.uid,'XD3D/'+row.id);assert.ok(Object.isFrozen(row.palette));assert.ok(row.palette.every(c=>Object.isFrozen(c)));assert.ok(row.roughnessHint>=0&&row.roughnessHint<=1);}
});

test('GBDC source loading is deterministic, preserves straight alpha, and records both hashes',async()=>{
  assert.equal(typeof gen.loadSource,'function');
  for(const row of gen.ROWS){
    const a=await gen.loadSource(row.id,path.join(fixture,'sources')),b=await gen.loadSource(row.id,path.join(fixture,'sources'));
    const original=await readImage(path.join(fixture,'sources',row.id+'.png'));
    assert.equal(hash(a.data),hash(b.data));assert.deepEqual(a.data,new Uint8Array(original.data));assert.equal(a.w,64);assert.equal(a.h,64);
    assert.equal(a.provenance.source,'gpt-image-2.5-sunburst medium 2048 transparent');assert.equal(a.provenance.ledgerTag,'bulk:'+row.id);
    assert.equal(a.provenance.sourceSha256,hash(fs.readFileSync(path.join(fixture,'sources',row.id+'.png'))));
    const prompt=fs.readFileSync(path.join(fixture,'sources/prompts.jsonl'),'utf8').trim().split('\n').map(JSON.parse).find(p=>p.id===row.id).prompt;
    assert.equal(a.provenance.promptSha256,hash(prompt));
  }
});

test('GBDC fixture alpha has a clear border, bounded coverage, and distinct colours',async()=>{
  assert.equal(typeof gen.loadSource,'function');const means=[];
  for(const row of gen.ROWS){
    const image=await gen.loadSource(row.id,path.join(fixture,'sources'));let covered=0;const sums=[0,0,0];
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){
      const i=(y*64+x)*4,a=image.data[i+3];if(x<2||x>=62||y<2||y>=62)assert.equal(a,0);
      if(a>=128){covered++;for(let c=0;c<3;c++)sums[c]+=image.data[i+c];}
    }
    assert.ok(covered/4096>=.05&&covered/4096<=.6);means.push(sums.map(v=>Math.round(v/covered)).join(','));
  }
  assert.equal(new Set(means).size,6);
});

test('GBDC LITE preparation preserves RGB and the litter coverage contour',async()=>{
  assert.equal(typeof gen.prepareLite,'function');
  for(const row of gen.ROWS){
    const image=await gen.loadSource(row.id,path.join(fixture,'sources')),before=hash(image.data),lite=await gen.prepareLite(row.id,image);
    assert.equal(lite.w,64);assert.equal(lite.h,64);assert.equal(hash(image.data),before);
    for(let i=0;i<image.data.length;i+=4){
      assert.deepEqual(lite.data.subarray(i,i+3),image.data.subarray(i,i+3));
      assert.equal(lite.data[i+3]>=128,image.data[i+3]>=128);
      if(row.id!=='xd3_d_market_litter')assert.equal(lite.data[i+3],image.data[i+3]);
    }
    if(row.id==='xd3_d_market_litter')assert.notEqual(hash(lite.data),before);
  }
});

test('GBDC one 2048 source retains its byte hash across repeated reads',async t=>{
  assert.equal(typeof gen.loadSource,'function');const dir=temporary(t);copySources(dir);
  const small=await readImage(path.join(dir,'xd3_d_oil_drips.png')),data=new Uint8Array(2048*2048*4);
  for(let y=0;y<2048;y++)for(let x=0;x<2048;x++){const source=((y>>5)*64+(x>>5))*4;data.set(small.data.subarray(source,source+4),(y*2048+x)*4);}
  await writeImage({w:2048,h:2048,data},path.join(dir,'xd3_d_oil_drips.png'));updateLedger(dir);
  const a=await gen.loadSource('xd3_d_oil_drips',dir),b=await gen.loadSource('xd3_d_oil_drips',dir);
  assert.equal(a.w,2048);assert.equal(a.h,2048);assert.equal(hash(a.data),hash(data));assert.equal(hash(a.data),hash(b.data));
});

test('GBDC validates every checksum before decoding any source',async t=>{
  assert.equal(typeof gen.loadSource,'function');const dir=temporary(t);copySources(dir);
  fs.appendFileSync(path.join(dir,'xd3_d_wet_wash.png'),'tamper');
  await assert.rejects(async()=>gen.loadSource('xd3_d_oil_drips',dir),/SHA256.*xd3_d_wet_wash/);
  await assert.rejects(async()=>gen.loadSource('../escape',dir),/Unknown.*id/);
});

test('GBDC refuses malformed ledgers, prompts, and non-RGBA sources',async t=>{
  assert.equal(typeof gen.loadSource,'function');const dir=temporary(t);copySources(dir);
  fs.appendFileSync(path.join(dir,'SHA256SUMS'),fs.readFileSync(path.join(dir,'SHA256SUMS'),'utf8').split('\n')[0]+'\n');
  await assert.rejects(async()=>gen.loadSource('xd3_d_oil_drips',dir),/Duplicate.*checksum/);
  updateLedger(dir);const promptFile=path.join(dir,'prompts.jsonl'),original=fs.readFileSync(promptFile);
  fs.appendFileSync(promptFile,original.toString().split('\n')[0]+'\n');updateLedger(dir);
  await assert.rejects(async()=>gen.loadSource('xd3_d_oil_drips',dir),/Duplicate.*prompt/);
  fs.writeFileSync(promptFile,original);
  const png=fs.readFileSync(path.join(dir,'xd3_d_oil_drips.png'));png[25]=2;fs.writeFileSync(path.join(dir,'xd3_d_oil_drips.png'),png);updateLedger(dir);
  await assert.rejects(async()=>gen.loadSource('xd3_d_oil_drips',dir),/RGBA/);
});

test('GBDC generator uses only approved imports and has no glyph or brand drawing code',()=>{
  const source=fs.readFileSync(moduleURL,'utf8');
  assert.doesNotMatch(source,/Math\.random|\bDate\b|\bperformance\b|fillText|strokeText|[À-ỹ]/u);
  for(const brand of BRAND_WATCH){const escaped=brand.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');assert.doesNotMatch(source,new RegExp('(^|[^a-z0-9])'+escaped+'(?=[^a-z0-9]|$)','i'));}
  const imports=[...source.matchAll(/\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/g)].map(m=>m[1]??m[2]);
  assert.ok(imports.every(p=>p.startsWith('node:')||['./texproc.mjs','./ingest.mjs','./ktx2_verify.mjs','./ktx2_assets.mjs'].includes(p)),imports.join(','));
});

test('GBDC pack is byte deterministic and verifies twelve KTX2 files through Git',async t=>{
  const {dir}=await bundleInput(t),first=path.join(dir,'one.tar'),second=path.join(dir,'two.tar');
  await gen.packBundle(dir,first);await gen.packBundle(dir,second);assert.equal(hash(fs.readFileSync(first)),hash(fs.readFileSync(second)));
  const result=await gen.verifyBundle(first,{gitCheck:true});assert.equal(result.files,12);assert.equal(result.rows,6);assert.equal(result.git.files,12);
  const entries=gen.readTar(fs.readFileSync(first));assert.equal(entries.size,14);assert.deepEqual([...entries.keys()],[...entries.keys()].sort((a,b)=>a.localeCompare(b)));
  const manifest=JSON.parse(entries.get('GBDC_MANIFEST.json'));assert.equal(manifest.schema,'hp.gfx.gbdc-bundle/1');assert.equal(manifest.fragmentSha256,hash(entries.get('textures_fragment.json')));
  assert.equal(manifest.generatorSha256,hash(fs.readFileSync(moduleURL)));assert.equal(manifest.files.length,12);assert.doesNotMatch(json(manifest),/\/Users\/|\.tmp-/);
});

test('GBDC verify rejects a tampered byte, extra file, unsafe path, and missing twin',async t=>{
  const {dir}=await bundleInput(t),tar=path.join(dir,'valid.tar');await gen.packBundle(dir,tar);
  const changes=[
    [entries=>{const key=[...entries.keys()].find(k=>k.endsWith('.ktx2'));const b=Buffer.from(entries.get(key));b[b.length-1]^=1;entries.set(key,b);},/SHA256|mismatch/],
    [entries=>entries.set('extra.txt',Buffer.from('extra')),/extra|Unexpected/],
    [entries=>{const key=[...entries.keys()].find(k=>k.endsWith('.ktx2'));entries.set('../bad.ktx2',entries.get(key));},/Unsafe|path/],
    [entries=>entries.delete([...entries.keys()].find(k=>k.startsWith('assets_lite/'))),/Missing|twin|entries/],
    [entries=>{const m=JSON.parse(entries.get('GBDC_MANIFEST.json'));m.rows[0]='XD3D/unknown';entries.set('GBDC_MANIFEST.json',Buffer.from(json(m)));},/rows|uid/],
    [entries=>{const f=JSON.parse(entries.get('textures_fragment.json'));f.rulesHash='0'.repeat(64);entries.set('textures_fragment.json',Buffer.from(json(f)));},/rulesHash|fragment/],
  ];
  for(const [change,pattern]of changes)await assert.rejects(async()=>gen.verifyBundle(alteredTar(t,tar,change)),pattern);
  const broken=Buffer.from(fs.readFileSync(tar));broken[10]^=1;const file=path.join(dir,'header.tar');fs.writeFileSync(file,broken);
  await assert.rejects(async()=>gen.verifyBundle(file),/checksum/);
});

test('GBDC pack refuses corrupt payloads and non-contract fragments',async t=>{
  const {dir,fragment}=await bundleInput(t),tar=path.join(dir,'bad.tar'),file=path.join(dir,fragment.files[0].path);
  const original=fs.readFileSync(file);fs.appendFileSync(file,'corrupt');await assert.rejects(async()=>gen.packBundle(dir,tar),/bytes|SHA256|mismatch/);fs.writeFileSync(file,original);
  fragment.files[0].path='assets/gfx/tex/other/unrelated.albedo.ktx2';fs.writeFileSync(path.join(dir,'textures_fragment.json'),json(fragment));
  await assert.rejects(async()=>gen.packBundle(dir,tar),/contract|path/);
});

test('GBDC merge is sorted and idempotent, and removing additions restores original bytes',async t=>{
  const {dir,fragment}=await bundleInput(t),target=path.join(dir,'textures.json'),source=json(unpublishedManifest());fs.writeFileSync(target,source);
  await gen.mergeFragment(path.join(dir,'textures_fragment.json'),target);const merged=fs.readFileSync(target,'utf8'),value=JSON.parse(merged);
  assert.deepEqual(value.rows.map(r=>r.uid),value.rows.map(r=>r.uid).sort((a,b)=>a.localeCompare(b)));
  assert.deepEqual(value.files.map(f=>f.path),value.files.map(f=>f.path).sort((a,b)=>a.localeCompare(b)));
  await gen.mergeFragment(path.join(dir,'textures_fragment.json'),target);assert.equal(fs.readFileSync(target,'utf8'),merged);
  value.rows=value.rows.filter(r=>!fragment.rows.some(f=>f.uid===r.uid));value.files=value.files.filter(r=>!fragment.files.some(f=>f.path===r.path));assert.equal(json(value),source);
});

test('GBDC merge refuses duplicate uid/path, partial overlap, policy mismatch, and non-contract paths',async t=>{
  const {dir,fragment}=await bundleInput(t),target=path.join(dir,'target.json'),input=path.join(dir,'fragment.json'),original=json(unpublishedManifest());
  for(const [change,pattern]of [
    [f=>f.rows.push(f.rows[0]),/Duplicate.*uid|rows/],
    [f=>f.files.push(f.files[0]),/Duplicate.*path|files/],
    [f=>{f.rulesHash='0'.repeat(64);},/rulesHash/],
    [f=>{f.encoder.tag='mismatch';},/encoder/],
    [f=>{f.files[0].path='assets/gfx/tex/xd3d/other.albedo.ktx2';},/contract|path/],
    [f=>{f.rows[0].maps.albedo.full=f.rows[1].maps.albedo.full;},/map|path/],
  ]){
    const value=structuredClone(fragment);change(value);fs.writeFileSync(input,json(value));fs.writeFileSync(target,original);
    await assert.rejects(async()=>gen.mergeFragment(input,target),pattern);assert.equal(fs.readFileSync(target,'utf8'),original);
  }
  const partial=JSON.parse(original);partial.rows.push(fragment.rows[0]);fs.writeFileSync(target,json(partial));fs.writeFileSync(input,json(fragment));
  await assert.rejects(async()=>gen.mergeFragment(input,target),/overlap|Duplicate/);
});

test('GBDC CLI refuses unknown options, jobs above two, missing source, and non-2048 production PNGs',t=>{
  assert.equal(typeof gen.loadSource,'function');const dir=temporary(t);
  for(const [args,pattern]of [
    [['build','--out',dir],/--src/],
    [['build','--src',path.join(fixture,'sources'),'--out',dir,'--jobs','3'],/jobs/],
    [['build','--src',path.join(fixture,'sources'),'--out',dir,'--unknown'],/Unknown.*option/],
    [['encode','--src',path.join(fixture,'sources'),'--out',dir],/2048/],
  ]){const result=spawnSync(process.execPath,[fileURLToPath(moduleURL),...args],{encoding:'utf8',timeout:30000});assert.equal(result.error,undefined);assert.notEqual(result.status,0);assert.match(result.stdout+result.stderr,pattern);}
});
