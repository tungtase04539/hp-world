import { gitHas } from './helpers/env_gate.mjs';
// SHIP 19/11 (tests/e10_hermetic_census): tệp này đọc đối tượng Git ghim; thiếu đối tượng thì báo ENV rõ ràng thay vì lỗi khó hiểu.
for (const spec of [process.env.NQTAIL1_BASE, process.env.NQLOW1_BASE, 'ad62ae94255d295e187ccbab5164aedc54665a65'].filter(Boolean)) if (!gitHas(spec + '^{commit}')) throw new Error('ENV: thiếu đối tượng Git ' + spec);
await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {gunzipSync}=await import('node:zlib');
const {transform}=await import('../tools/qa/node_modules/esbuild/lib/main.js');
const root=new URL('../',import.meta.url),base=process.env.NQLOW1_BASE;
const read=file=>base?execFileSync('git',['show',base+':'+file],{cwd:fileURLToPath(root),encoding:'utf8',timeout:10000}):fs.readFileSync(new URL(file,root),'utf8');
function moduleURL(file,source=read(file)){
  const origin=new URL(file,root);
  source=source.replace(/(from\s*|import\s*\()(['"])(\.\.?\/[^'"]+)\2/g,(_all,prefix,quote,relative)=>{
    const url=new URL(relative,origin),child=fileURLToPath(url).slice(fileURLToPath(root).length);
    return prefix+JSON.stringify(base&&child==='js/gfx/kits/cards_data.js'?moduleURL(child):url.href);
  }).replaceAll('import.meta.url',JSON.stringify(origin.href));
  return 'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
}
let serial=0;
const runtime=()=>import(moduleURL('js/gfx/kits/runtime.js',read('js/gfx/kits/runtime.js')+'\n// case '+serial++));
const plan=(await import('../js/gfx/kits/plan_core_data.js')).default;
const fetchRelease=async url=>{
  let source=fs.readFileSync(fileURLToPath(url),'utf8');
  if(String(url).endsWith('.js'))source=(await transform(source,{minify:true,format:'esm',target:'es2022'})).code;
  return new Response(source);
};
test('L1 packaged plan is accepted after JS minification, including headless without D',async()=>{
  const r=await runtime();assert.equal(await r.prepareKits({search:'?gfx2=kits',headless:true,fetch:fetchRelease}),true,r.kitsState().source);
  assert.equal(r.kitsState().on,true);
});
test('L1 default stays inert and loads no catalogue',async()=>{
  const r=await runtime();assert.equal(await r.prepareKits({search:'',fetch:()=>assert.fail('default must not fetch')}),false);
  assert.equal(r.kitsState().source,'flag');assert.equal(r.kitsSkip(0),false);
});
test('L1 semantic tampering still fails closed',async()=>{
  const r=await runtime();assert.equal(await r.prepareKits({search:'?gfx2=kits',headless:true,plan:{...plan,count:plan.count+1},fetch:fetchRelease}),false);
  assert.match(r.kitsState().source,/SHA mismatch/);
});
test('L1 canonical plan ignores object key order, retains array order and values',async()=>{
  const r=await runtime();assert.equal(typeof r.canonicalKitPlan,'function');
  assert.equal(r.canonicalKitPlan({b:[3,{z:1,a:2}],a:0}),r.canonicalKitPlan({a:0,b:[3,{a:2,z:1}]}));
  assert.notEqual(r.canonicalKitPlan({b:[1,2]}),r.canonicalKitPlan({b:[2,1]}));
});
test('L1 catalogue migration preserves every previous baked value (pinned hotfix provenance)',()=>{
  const decode=source=>JSON.parse(gunzipSync(Buffer.from(JSON.parse(source.match(/expandCardCatalog\(("[^"]+")\)/)[1]),'base64')));
  const before=decode(execFileSync('git',['show','ad62ae94255d295e187ccbab5164aedc54665a65:js/gfx/kits/cards_data.js'],{cwd:fileURLToPath(root),encoding:'utf8',timeout:10000})),after=decode(read('js/gfx/kits/cards_data.js'));
  assert.match(after.catalog.sources.planData??'',/^[a-f0-9]{64}$/);delete after.catalog.sources.planData;
  assert.deepEqual(after,before,'only the canonical plan digest may be added; no rebake');
});
