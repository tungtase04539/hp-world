await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const path=await import('node:path');
const {fileURLToPath}=await import('node:url');
const {parse,walk}=await import('../tools/gfx/patch_audit.mjs');
const {STREET_PLAN_SOURCE_PATHS,streetPlanKey,streetPlanFacts}=await import('../js/gfx/street_qa/plans.js');

const root=fileURLToPath(new URL('../',import.meta.url));
const roots=['js/world.js','js/gfx/street/index.js','js/gfx/street/place.js','js/clearance.js'];

test('street plan sources cover the bake world static closure',t=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const match=html.match(/<script\b[^>]*type=["']importmap["'][^>]*>([\s\S]*?)<\/script>/i);
 assert.ok(match,'the bake world import map must exist');
 const {imports}=JSON.parse(match[1]),seen=new Set(),parents=new Map();
 const resolve=(specifier,parent)=>{
  let base=path.posix.dirname(parent),mapped=specifier;
  if(!specifier.startsWith('.')){
   const key=Object.keys(imports).sort((a,b)=>b.length-a.length).find(k=>k===specifier||k.endsWith('/')&&specifier.startsWith(k));
   assert.ok(key,`unmapped static import ${specifier} in ${parent}`);
   mapped=imports[key]+specifier.slice(key.length);base='.';
  }
  const relative=path.posix.normalize(path.posix.join(base,mapped.split(/[?#]/)[0]));
  assert.ok(!relative.startsWith('../')&&!path.posix.isAbsolute(relative),`static import outside repo: ${relative}`);
  assert.ok(fs.statSync(path.join(root,relative)).isFile(),`missing static import ${relative} in ${parent}`);
  return relative;
 };
 const visit=file=>{
  if(seen.has(file))return;seen.add(file);
  if(!/\.[cm]?js$/.test(file))return;
  const ast=parse(fs.readFileSync(path.join(root,file),'utf8'));
  for(const node of ast.body){
   if(!['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration'].includes(node.type)||!node.source)continue;
   const child=resolve(node.source.value,file);if(!parents.has(child))parents.set(child,file);visit(child);
  }
 };
 roots.forEach(visit);
 const missing=[...seen].filter(file=>!STREET_PLAN_SOURCE_PATHS.includes(file)).sort();
 t.diagnostic(JSON.stringify({staticClosure:seen.size,missing:missing.map(file=>({file,importedBy:parents.get(file)}))}));
 assert.deepEqual(missing,[],'Undeclared bake world static sources: '+missing.join(', '));
});

test('browser bake accepts exact facts when the live owner coalesces same-hour dry updates',{timeout:60000},async t=>{
 // Execute the baker's actual page callback in Node. Only world assembly and
 // absolute browser import URLs are replaced; the street owner/planner stay real.
 const source=fs.readFileSync(path.join(root,'tools/gfx/street_bake.mjs'),'utf8'),callbacks=[];
 walk(parse(source),node=>{
  if(node.type==='CallExpression'&&node.callee.type==='MemberExpression'&&node.callee.object.name==='page'&&node.callee.property.name==='evaluate')callbacks.push(node.arguments[0]);
 });
 assert.equal(callbacks.length,1,'one browser bake callback');
 const callback=source.slice(callbacks[0].start,callbacks[0].end).replace(/\bimport\s*\(/g,'load(');
 const THREE=await import('three'),street=await import('../js/gfx/street/index.js');
 const {placeStreet}=await import('../js/gfx/street/place.js');
 const clearance=await import('../js/clearance.js'),{frontageInput}=await import('./fixtures/gfx_xb5b2/frontages.mjs');
 const plans=await import('../js/gfx/street_qa/plans.js'),{gunzipSync}=await import('node:zlib');
 const previousLocation=globalThis.location,previousSource=globalThis.__streetBakeSource;
 globalThis.location={...previousLocation,hostname:'localhost',search:'?qa=1&qaProfile=T1'};
 t.after(()=>{globalThis.location=previousLocation;globalThis.__streetBakeSource=previousSource;clearance.releaseClearance();});
 let owner;
 t.after(()=>owner?.dispose());
 const load=async specifier=>{
  if(specifier==='/lib/three.module.js')return THREE;
  if(specifier==='/js/clearance.js')return clearance;
  if(specifier==='/js/gfx/street_qa/plans.js')return plans;
  if(specifier==='/js/gfx/street/index.js')return {...street,buildStreetDressing:(...args)=>(owner=street.buildStreetDressing(...args))};
  if(specifier==='/js/world.js')return {buildWorld:async()=>{
   clearance.initClearance({ROADS_DT:[],surfaceAt:()=>.1});
   const {input}=frontageInput({count:260,events:null});
   globalThis.__streetBakeSource={input,ctx:{scene:new THREE.Scene()}};
   throw Error('STREET_BAKE_WORLD_CAPTURED');
  }};
  throw Error('Unexpected browser dependency '+specifier);
 };
 const bake=new Function('load','return ('+callback+');')(load);
 const origin={hour:17+20/60,date:{year:2026,month:11,day:12},weather:null,events:null,lunar:null};
 for(const hour of [origin.hour,17+40/60]){
  const facts={...origin,hour,weather:{state:'clear',wet:0}},task={profile:'T1',origin,facts,key:streetPlanKey('T1',facts,origin)};
  let result;
  try{result=await bake(task);}catch(error){
   t.diagnostic(JSON.stringify({expectedKey:task.key,actualKey:streetPlanKey('T1',owner.plan.input,origin),requested:streetPlanFacts(facts),actual:streetPlanFacts(owner.plan.input)}));throw error;
  }
  const plan=JSON.parse(gunzipSync(Buffer.from(result.base64,'base64')));
  assert.equal(streetPlanKey('T1',plan.input,origin),task.key);
  assert.deepEqual(streetPlanFacts(plan.input),streetPlanFacts(facts));
  assert.deepEqual(streetPlanFacts(owner.frameStats().planOriginFacts),streetPlanFacts(origin),'cold origin survives the refresh');
  const adapted=street.adaptInput(globalThis.__streetBakeSource.input,globalThis.__streetBakeSource.ctx);
  const legacyState=placeStreet(adapted,{profile:'T1',legacyOnly:true});
  const run=(facts,staticPlan=null)=>placeStreet({...adapted,preparedStreetInput:Object.freeze({...adapted.preparedStreetInput,...facts})},{profile:'T1',legacyState,staticPlan});
  const initial=run(owner.frameStats().planOriginFacts),expected=run(owner.frameStats().planFacts,initial);
  assert.equal(JSON.stringify(plan),JSON.stringify(expected),'bridge retains exact planner bytes and the untrimmed cold proposals');
 }
});
