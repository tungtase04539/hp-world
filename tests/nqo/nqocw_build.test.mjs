await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const url=new URL('../../tools/char/nqo/build.mjs',import.meta.url);
const m=await import(url.href).catch(error=>{
  if(error.code==='ERR_MODULE_NOT_FOUND'&&error.url===url.href)return{};
  throw error;
});
const paths=['assets','assets_lite'].flatMap(prefix=>['female','male'].map(gender=>`${prefix}/n2/nq_hsw_${gender}.glb`)).sort();
test('NQOCW profile lists the 4 winter paths',()=>{
  assert.equal(typeof m.bundleProfile,'function','NQOCW bundle profile must exist');
  assert.deepEqual(m.bundleProfile('nqocw').paths,paths);
  assert.equal(m.bundleProfile('nqocw').manifest,'NQOCW_MANIFEST.json');
  assert.equal(m.bundleProfile('nqocw').schema,'hp.nqocw-bundle/1');
});
const {existsSync}=await import('node:fs');
const {envSkip}=await import('../helpers/env_gate.mjs');
const {bundleModel}=await import('../fixtures/nqoc/synthetic.mjs');
const {writeGlb}=await import('../../tools/lib/glb_io.mjs');
const {packGeometry}=await import('../../tools/npc4_lite_geom.mjs');
const {rgbToLab}=await import('../../tools/npc4_lite_rebuild.mjs');
const packer=process.env.GLTFPACK_MODULE;
const packSkip=envSkip('NQOCW_GLTFPACK',{missing:packer&&existsSync(packer)&&existsSync(new URL('./library.wasm',new URL('file://'+packer)))?[]:['gltfpack library.js/WASM'],owner:'NQOCW',hint:'Set GLTFPACK_MODULE to the supplied offline encoder.'});
const need=name=>{assert.equal(typeof m[name],'function','NQOCW provides '+name);return m[name];};
test('NQOCW keeps the twelve default NQOC names and rejects unknown profiles',()=>{
  const expected=['assets','assets_lite'].flatMap(prefix=>['nq_hs','nq_cn','nq_le'].flatMap(key=>['male','female'].map(g=>`${prefix}/n2/${key}_${g}.glb`))).sort();
  assert.deepEqual(need('bundleProfile')().paths,expected);
  assert.equal(m.bundleProfile().manifest,'NQOC_MANIFEST.json');
  assert.equal(m.bundleProfile().schema,'hp.nqoc-bundle/1');
  assert.throws(()=>m.bundleProfile('unknown'),/profile/);
});
test('NQOCW P7/P8 shift striped albedo while preserving navy coverage and boundaries',()=>{
  const w=160,h=160,n=w*h,source=Buffer.alloc(n*4),a={width:w,height:h,heightM:1.7,floor:0,island:new Uint8Array(n).fill(1),x:new Float32Array(n),y:new Float32Array(n).fill(1.15),z:new Float32Array(n),skin:new Float32Array(n),neck:new Float32Array(n),arm:new Float32Array(n),chest:new Float32Array(n),right:new Float32Array(n),left:new Float32Array(n)};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)source.set(y%40<20?[220,223,218,255]:[28,35,70,255],(y*w+x)*4);
  // Face/hair seeds and the out-of-height sample must remain byte-identical.
  a.skin[0]=1;a.skin[1]=1;source.set([205,159,130,255],0);source.set([14,13,12,255],4);a.y[2]=2;
  const navy=bytes=>{const result=[];for(let i=0;i<n;i++)if(a.skin[i]<.25&&a.y[i]>.9)result.push(bytes[i*4+2]-bytes[i*4]>20&&bytes[i*4]<100);return result;};
  for(const id of ['P7','P8']){
    const regions=need('winterColourRegions')(source,a,id).regions;
    assert.deepEqual(regions.map(r=>r.name),['jacket-white','jacket-navy','trousers','sneakers']);
    assert.deepEqual(regions.map(r=>r.token),['#F4F5F2','#1F2A55','#1E2433','#F4F5F2']);
    let edited=Buffer.from(source);
    for(const region of regions){
      assert.equal(region.mask[0]+region.mask[1]+region.mask[2],0);
      for(let i=0;i<n;i++)if(region.mask[i])assert.ok(Math.hypot(...rgbToLab(...source.subarray(i*4,i*4+3)).map((v,k)=>v-region.lab[k]))<=20+1e-8);
      const result=need('shiftColourRegion')(edited,region.mask,region.target,{outfit:id,region:region.name});edited=result.rgba;
      if(!result.skipped)assert.ok(result.median.every((v,k)=>Math.abs(v-region.target[k])<=6),id+'/'+region.name);
    }
    const before=navy(source),after=navy(edited),fraction=x=>x.filter(Boolean).length/x.length;
    assert.ok(Math.abs(fraction(before)-fraction(after))<=.03);
    assert.deepEqual(after,before,'stripe boundaries remain at the original texels');
    assert.deepEqual(edited.subarray(0,12),source.subarray(0,12));
  }
});
test('NQOCW P7/P8 decal plans contain only the right sleeve logo',()=>{
  for(const id of ['P7','P8']){
    assert.deepEqual(m.WINTER_DECAL_PLAN?.[id],[{kind:'logo',joint:'RightArm',physicalM:[.07,.05],tRange:[.25,.55],minimumNormalDot:.5}]);
    const plan=m.WINTER_DECAL_PLAN[id];assert.equal(plan.length,1);assert.ok(!JSON.stringify(plan).includes('name-tag'));
    const source=Buffer.alloc(64*64*4,245),overlay=Buffer.alloc(source.length),footprint=new Uint8Array(4096),island=new Uint8Array(4096).fill(1);
    for(let y=20;y<26;y++)for(let x=45;x<53;x++){const i=y*64+x;footprint[i]=1;overlay.set([31,42,85,255],i*4);}
    const result=need('applyDecal')(source,64,64,overlay,footprint,8,island);
    for(let i=0;i<4096;i++)if(!footprint[i])assert.deepEqual(result.subarray(i*4,i*4+4),source.subarray(i*4,i*4+4),'no name tag or off-sleeve texels');
  }
});
let packed;
async function winterFiles(){
  packed??=Promise.all([packGeometry(bundleModel(2048)),packGeometry(bundleModel(1024))]);
  const models=await packed;return new Map(paths.map(name=>[name,writeGlb(models[Number(name.startsWith('assets_lite/'))]) ]));
}
const options={profile:'nqocw'},metadata={base:'7b0a9ffce026c19d9e98711dca8bd7bd0aedf922',inputs:{synthetic:true},generatorSha256:'a'.repeat(64),gltfpack:{version:'1.3.0',args:['-c','-noq','-kv','-kn','-km','-ke']}};
test('NQOCW produces byte-identical canonical four-file packs',{skip:packSkip},async()=>{
  const files=await winterFiles(),a=await need('packBundle')(files,metadata,{},options),b=await m.packBundle(new Map([...files].reverse()),metadata,{},options);
  assert.deepEqual(a.tar,b.tar);assert.equal(a.manifest.schema,'hp.nqocw-bundle/1');
  assert.deepEqual(a.manifest.files.map(r=>r.path),paths);assert.equal(need('verify')(a.tar,options).files.length,4);
  assert.deepEqual([...need('untar')(a.tar).keys()],['NQOCW_MANIFEST.json',...paths].sort());
  const {execFileSync}=await import('node:child_process');
  const output=execFileSync(process.execPath,[url.pathname,'verify','--profile','nqocw','--tar','/dev/stdin'],{input:a.tar,encoding:'utf8',timeout:30000});
  assert.match(output,/NQOCW_VERIFY files=4 OK/,'CLI resolves the winter profile without an import cycle');
});
test('NQOCW verifier rejects a tampered byte and extra/missing/misnamed members',{skip:packSkip},async()=>{
  const files=await winterFiles(),bundle=await need('packBundle')(files,metadata,{},options),bad=Buffer.from(bundle.tar),at=bad.indexOf(Buffer.from('glTF'));
  assert.ok(at>0);bad[at+60]^=1;assert.throws(()=>need('verify')(bad,options),/sha256|bytes|GLB|JSON/);
  for(const mode of ['missing','fifth','misnamed']){
    const members=need('untar')(bundle.tar),name=paths[0];
    if(mode==='missing')members.delete(name);
    if(mode==='fifth')members.set('assets/n2/nq_hsw_extra.glb',files.get(name));
    if(mode==='misnamed'){members.set(name.replace('_female','_f'),members.get(name));members.delete(name);}
    assert.throws(()=>m.verify(m.ustar(members),options),/inventory|four|4|names/);
  }
  await assert.rejects(m.packBundle(new Map([...files].slice(1)),metadata,{},options),/inventory|four|4/);
  await assert.rejects(m.packBundle(files,{...metadata,base:'0'.repeat(40)},{},options),/base/);
});
test('NQOCW rejects twelve-path NQOC bundles without changing the default',{skip:packSkip},async()=>{
  const winter=await winterFiles(),files=new Map(m.bundleProfile().paths.map(name=>[name,winter.get(name.startsWith('assets_lite/')?paths[2]:paths[0])]));
  const bundle=await need('packBundle')(files,{...metadata,base:'d156b2031efdfe7d00693f38be6599e83f59fa9c'});
  assert.equal(m.verify(bundle.tar).files.length,12);
  assert.throws(()=>m.verify(bundle.tar,options),/NQOCW|manifest|inventory/);
  await assert.rejects(m.packBundle(files,metadata,{},options),/inventory|four|4/);
});
test('NQOCWF default CLI pack and verify round-trip the same twelve NQOC files byte-identically',{skip:packSkip},async()=>{
  const fs=await import('node:fs/promises'),path=await import('node:path'),{execFileSync}=await import('node:child_process'),legacy=await import('../../tools/char/nqo/bundle.mjs'),{generatorDigest}=await import('../../tools/char/nqo/pipeline.mjs');
  const root=new URL('../../',import.meta.url).pathname,dir=await fs.mkdtemp(path.join(root,'tmp-nqocw-cli-'));
  try{
    const winter=await winterFiles(),files=new Map(legacy.PATHS.map(name=>[name,winter.get(name.startsWith('assets_lite/')?paths[2]:paths[0])])),stage={inputs:{synthetic:true},gltfpack:metadata.gltfpack};
    for(const [name,bytes]of files){await fs.mkdir(path.dirname(path.join(dir,'post',name)),{recursive:true});await fs.writeFile(path.join(dir,'post',name),bytes);}
    await fs.writeFile(path.join(dir,'stage.json'),JSON.stringify(stage));await fs.writeFile(path.join(dir,'metrics.json'),JSON.stringify({files:legacy.PATHS.map(path=>({path}))}));
    const expected=await legacy.packBundle(files,{base:legacy.BASE,...stage,generatorSha256:await generatorDigest()});
    for(const [label,profile]of [['default',[]],['explicit',['--profile','nqoc']]]){
      const dest=path.join(dir,label),run=args=>execFileSync(process.execPath,[url.pathname,...args],{cwd:root,timeout:30000,encoding:'utf8'});
      assert.match(run(['pack','--out',dir,'--dest',dest,...profile]),/NQOC_PACK sha256=[a-f0-9]{64} files=12/);
      const tar=await fs.readFile(path.join(dest,'nqoc_assets.tar'));assert.deepEqual(tar,expected.tar,'CLI preserves the unchanged NQOC packer byte-for-byte');
      assert.match(run(['verify','--tar',path.join(dest,'nqoc_assets.tar'),...profile]),/NQOC_VERIFY files=12 OK/);
      assert.deepEqual(legacy.verify(tar).manifest.files.map(row=>row.path),legacy.PATHS);
    }
  }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('NQOCWF verifies independent 512 px badges and rejects a badge larger than 7 by 5 cm',{skip:packSkip},async()=>{
  const {addSleeveQuad}=await import('../../tools/char/nqo/decal_geometry.mjs'),{solidPng}=await import('../fixtures/nqoc/synthetic.mjs'),{winterFileFacts}=await import('../../tools/char/nqo/winter_badge.mjs');
  const frame={start:[-.2,1.3,0],down:[0,-1,0],front:[0,0,1],lateral:[-1,0,0],length:.25},files=new Map();
  for(const [tier,size]of [['full',2048],['lite',1024]]){
    const model=addSleeveQuad(bundleModel(size),frame,solidPng(512),{widthM:.07,heightM:.05}).glb,packed=writeGlb(await packGeometry(model));
    for(const name of paths.filter(p=>p.startsWith(tier==='full'?'assets/':'assets_lite/')))files.set(name,packed);
    assert.equal(winterFileFacts(packed,paths.find(p=>p.startsWith(tier==='full'?'assets/':'assets_lite/'))).badge.width,512);
    const wide=addSleeveQuad(bundleModel(size),frame,solidPng(512),{widthM:.071,heightM:.05}).glb;
    assert.throws(()=>winterFileFacts(writeGlb(wide),'assets/n2/nq_hsw_male.glb'),/physical size/);
  }
  const bundle=await m.packBundle(files,metadata,{},options);assert.equal(m.verify(bundle.tar,options).files.length,4);
  for(const row of bundle.manifest.files){assert.equal(row.badge.joint,'RightArm');assert.equal(row.maps.length,3);assert.equal(row.badge.width,512);}
});
