await import('../net/register.mjs');
const {default:test} = await import('node:test');
const {default:assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {createHash} = await import('node:crypto');
const {execFileSync} = await import('node:child_process');
const {envSkip, gitHas} = await import('../helpers/env_gate.mjs');
process.env.GIT_NO_LAZY_FETCH='1';
const {CELL_IDS} = await import('../../js/nq/contract.js');
const {NQ_PHASES} = await import('../../js/nq/shared/ceremony.js');
const {ROOM_BUDGETS} = await import('../../js/shared/interior.js');
const {decodePng} = await import('../../tools/qa/gfx/png.mjs');
const target = new URL('../../tools/qa/nq/tour_lib.mjs', import.meta.url);
const lib = await import(target.href).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === target.href) return {};
  throw error;
});

test('NQ14R goldens recorded on clean boots with exact assets', () => {
  const source=readFileSync(new URL('../../js/assets.js',import.meta.url),'utf8');
  const assetsSha=source.match(/^export const ASSETS_SHA = '([a-f0-9]{40})';$/m)?.[1];
  assert.ok(assetsSha,'the exact asset revision must be declared');
  const manifest=JSON.parse(readFileSync(new URL('./goldens/manifest.json',import.meta.url),'utf8'));
  assert.equal(manifest.length,48);
  for(const entry of manifest) {
    assert.equal(entry.assetsSha,'0120be106238e95d8db230ce960061a1defa15ec',`${entry.variant}/${entry.scene} frozen golden asset revision`);
    assert.equal(entry.bootErrors,0,`${entry.variant}/${entry.scene} clean boot`);
  }
  // Historical image metadata stays frozen. The separate storage guard below
  // checks the reviewed NQ and city cast additions between that pin and the live pin.
  const liveManifest=manifest.map(entry=>({...entry,assetsSha}));
  assert.deepEqual(lib.manifestCheck(liveManifest).errors, []);
  for(const patch of [{bootErrors:1},{assetsSha:'0'.repeat(40)}]) {
    assert.equal(lib.manifestCheck(liveManifest.map((entry,i)=>({...entry,...(i?{}:patch)}))).pass,false);
  }
});

const goldenPin='0120be106238e95d8db230ce960061a1defa15ec';
const livePin=readFileSync(new URL('../../js/assets.js',import.meta.url),'utf8').match(/^export const ASSETS_SHA = '([a-f0-9]{40})';$/m)?.[1];
test('NQ14 live pin descends from the golden pin with only NQ and reviewed city cast additions', {
  skip:envSkip('NQOE3F-golden-storage', {missing:[goldenPin,livePin].filter(pin=>!gitHas(pin)),
    owner:'NQOE3F',hint:'provide the local golden and live asset-storage objects; no network fetch'})
}, () => {
  const cwd=new URL('../../',import.meta.url);
  execFileSync('git',['merge-base','--is-ancestor',goldenPin,livePin],{cwd,stdio:'pipe',timeout:30000});
  const diff=execFileSync('git',['diff','--name-status',goldenPin,livePin,'--','assets','assets_lite'],{cwd,encoding:'utf8',timeout:30000}).trim();
  const castNames=['npc4_cast_atlas.glb',...Array.from({length:7},(_,i)=>`npc4_P${i+9}_l0_f0.glb`)];
  const castRows=new Set(['assets','assets_lite'].flatMap(folder=>castNames.map(name=>'A\t'+folder+'/'+name)));
  for(const row of diff ? diff.split('\n') : []) {
    if(!castRows.delete(row))assert.match(row,/^A\tassets(?:_lite)?\/n2\/nq_[^/]+\.glb$/, 'unexpected change outside the reviewed additions');
  }
  assert.deepEqual([...castRows],[], 'both qualities of all seven bodies and their atlas must ship together');
});

test('NQ14 tour covers every nq cell and yard phase', () => {
  const plan = lib.planTour?.() ?? [];
  const want = [...Object.values(CELL_IDS), ...['gather','flag','show','confetti'].map(p => 'yard_' + p)];
  const missing = want.filter(id => !plan.some(s => s.id === id));
  assert.deepEqual(missing, [], 'NQ14 tour misses ' + missing.join(','));
});

test('NQ14F scene measurements explicitly disable sync and preserve a default audit', () => {
  assert.equal(typeof lib.tourQuery,'function');
  const query=sync=>new URLSearchParams(lib.tourQuery(2,'flag',true,sync).replace(/^&/,''));
  assert.equal(query(undefined).get('nq2011sync'),'0');
  assert.equal(query('1').get('nq2011sync'),'1');
  assert.equal(query('default').has('nq2011sync'),false);
  assert.equal(query('0').get('nq2011'),'1');
  assert.equal(new URLSearchParams(lib.tourQuery(2,'confetti',false).replace(/^&/,'')).has('nq2011'),false);
  assert.throws(()=>lib.tourQuery(2,'flag',true,'invalid'),/sync/);
});

test('NQ14 frozen plan has twelve scenes across four explicit tiers and viewports', () => {
  const plan = lib.planTour();
  assert.equal(plan.length, 12);
  assert.equal(new Set(plan.map(s => s.id)).size, 12);
  assert.ok(Object.isFrozen(plan));
  for (const scene of plan) {
    assert.ok(Object.isFrozen(scene));
    assert.ok(['room','outdoor','animated'].includes(scene.class));
    assert.ok(['flag','gather','show','confetti'].includes(scene.boot));
    if (scene.phase) assert.ok(NQ_PHASES.includes(scene.phase));
  }
  assert.deepEqual(lib.VARIANTS.map(v => [v.id,v.tier,v.viewport.width,v.viewport.height,!!v.mobile]), [
    ['t1',1,1280,720,false], ['t2',2,1280,720,false], ['t3',3,1280,720,false], ['m1',1,375,812,true]
  ]);
  assert.equal(plan.length * lib.VARIANTS.length, 48);
  assert.deepEqual(lib.THRESHOLDS, {room:.92,outdoor:.85,animated:.80});
});

function image(w=32,h=24,shift=0,blank=false) {
  const data = new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
    const at=(y*w+x)*4, v=blank?0:(((x+shift)*37+y*71+((x+shift)^y)*53)%256);
    data[at]=v;data[at+1]=v;data[at+2]=v;data[at+3]=255;
  }
  return {width:w,height:h,data};
}

test('NQ14 SSIM detects identical, shifted, blank and mismatched raster evidence', () => {
  assert.equal(lib.ssim(image(),image()),1);
  assert.ok(lib.ssim(image(),image(32,24,2)) < .92);
  assert.ok(lib.ssim(image(),image(32,24,0,true)) < .5);
  assert.throws(()=>lib.ssim(image(),image(33,24)),/size|dimension/i);
  assert.throws(()=>lib.ssim({width:8,height:8,data:[]},image(8,8)),/data|size/i);
});

test('NQ14 SSIM uses Rec.601 luma and overlapping 8 by 8 windows', () => {
  const a=image(12,12), b=image(12,12);
  for(let i=0;i<a.data.length;i+=4){a.data[i]=255;a.data[i+1]=a.data[i+2]=0;b.data[i]=b.data[i+2]=0;b.data[i+1]=255;}
  const x=.299*255,y=.587*255,C1=(.01*255)**2;
  assert.ok(Math.abs(lib.ssim(a,b)-(2*x*y+C1)/(x*x+y*y+C1)) < 1e-10);
  const c=image(12,12);c.data[0]^=255;
  assert.ok(lib.ssim(image(12,12),c)<1);
});

test('NQ14 room budgets have zero margin and forbid shadow draws', () => {
  for(const tier of [1,2,3]) {
    const b=ROOM_BUDGETS[tier], stats={calls:{main:b.calls-1,other:1,shadow:0},tris:{main:b.triangles,other:0,shadow:0}};
    assert.equal(lib.roomVerdict(tier,stats).pass,true);
    assert.equal(lib.roomVerdict(tier,{...stats,calls:{...stats.calls,other:2}}).pass,false);
    assert.equal(lib.roomVerdict(tier,{...stats,tris:{...stats.tris,other:1}}).pass,false);
    assert.equal(lib.roomVerdict(tier,{...stats,calls:{...stats.calls,shadow:1}}).pass,false);
  }
  assert.equal(lib.roomVerdict(1,{calls:NaN,tris:1}).pass,false);
});

test('NQ14 yard draw deltas and FPS boundary follow the design', () => {
  assert.deepEqual([1,2,3].map(lib.yardLimit),[23,47,63]);
  assert.equal(lib.fpsVerdict(20,19).pass,true);
  assert.equal(lib.fpsVerdict(20,18.999).pass,false);
  assert.equal(lib.fpsVerdict(0,20).pass,false);
  assert.equal(lib.fpsVerdict(NaN,20).pass,false);
});

test('NQ14 committed goldens cover all 48 shots and match their PNG bytes', () => {
  const root = new URL('./goldens/',import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('manifest.json',root),'utf8'));
  assert.deepEqual(lib.manifestCheck(manifest,lib.planTour()).errors,lib.TOUR_ASSETS_SHA===manifest[0].assetsSha?[]:manifest.map(entry=>`assetsSha ${entry.variant}/${entry.scene}`));
  assert.equal(manifest.length,48);
  let total=0;
  for(const entry of manifest) {
    const bytes=readFileSync(new URL(`${entry.variant}/${entry.scene}.png`,root));
    const png=decodePng(bytes);
    assert.equal(png.width,entry.w);assert.equal(png.height,entry.h);
    assert.equal(Math.max(png.width,png.height),192);
    assert.equal(bytes.length,entry.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);
    assert.ok(bytes.length<=64*1024);total+=bytes.length;
  }
  assert.ok(total<=3*1024*1024);
  const text=JSON.stringify(manifest);
  for(const forbidden of ['/'+'Users'+'/', '/'+'home'+'/', '[A-Za-z]'+':'+String.raw`[\\/]`]) assert.doesNotMatch(text,new RegExp(forbidden));
  assert.equal(lib.manifestCheck(manifest.slice(1),lib.planTour()).pass,false);
  assert.equal(lib.manifestCheck([...manifest,manifest[0]],lib.planTour()).pass,false);
  assert.equal(lib.manifestCheck(manifest.map((e,i)=>i?e:{...e,sha256:'bad'}),lib.planTour()).pass,false);
});

test('NQ14 manifest rejects mismatched class, dimensions, oversized bytes and extra host metadata', () => {
  const entries=lib.VARIANTS.flatMap(v=>lib.planTour().map(scene=>{
    const scale=192/Math.max(v.viewport.width,v.viewport.height);
    return {scene:scene.id,variant:v.id,class:scene.class,w:Math.round(v.viewport.width*scale),h:Math.round(v.viewport.height*scale),sha256:'a'.repeat(64),bytes:100,assetsSha:lib.TOUR_ASSETS_SHA,bootErrors:0};
  }));
  assert.deepEqual(lib.manifestCheck(entries),{pass:true,errors:[]});
  for(const patch of [{class:'wrong'},{w:191},{bytes:65537},{bytes:0},{path:'local-output'},{variant:'other'},{sha256:'A'.repeat(64)},{assetsSha:undefined},{bootErrors:null},{bootErrors:'0'}]) {
    assert.equal(lib.manifestCheck(entries.map((e,i)=>i?e:{...e,...patch})).pass,false,JSON.stringify(patch));
  }
});

test('NQ14 runner import is inert and rejects an invalid invocation before native boot', async () => {
  const {main}=await import('../../tools/qa/nq/tour_nq.mjs');
  await assert.rejects(main([]),/usage/);
  await assert.rejects(main(['--check','--variants','unknown']),/variant/);
  await assert.rejects(main(['--check','--scenes','missing']),/scene/);
  await assert.rejects(main(['--perf','--pairs','0']),/pairs/);
  await assert.rejects(main(['--record','--viewport','390x844']),/viewport/);
  await assert.rejects(main(['--capture','--variants','m1','--viewport','0x844']),/viewport/);
  await assert.rejects(main(['--capture','--sync','invalid']),/sync/);
});
