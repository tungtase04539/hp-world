import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {frontageInput,allFamilies} from './fixtures/gfx_xb5b2/frontages.mjs';
import {prepareStreetInput} from '../js/gfx/street/input.js';
import {createDressingState,finishDressingPlan} from '../js/gfx/street/context.js';
import {reservePlacement,trimDressing} from '../js/gfx/street/layout.js';
import {STREET_RULES as R,STREET_SIGN_SYSTEM as S,STREET_KIT as K} from '../js/gfx/street/street_data.js';
import {rng} from '../js/gfx/street/seed.js';
import {scanBrandText} from '../tools/ci_brand_grep.mjs';
import {poles} from '../js/gfx/street/poles.js';
import {wires} from '../js/gfx/street/wires.js';

// Resolve the browser import map with the repository's existing Node loader.
// Dynamic imports let the documented plain `node --test` command work as well.
await import('./net/register.mjs');
const {buildItemGeometry}=await import('../js/gfx/street/parts.js');
const {Matrix4,Euler,Vector3,Quaternion}=await import('three');

const root=new URL('../',import.meta.url),file=new URL('js/gfx/street/facade.js',root);
const available=fs.existsSync(file)&&/export const facadePass\b/.test(fs.readFileSync(file,'utf8'));
const facadePass=available?(await import(file)).facadePass:null;
const need=()=>assert.ok(facadePass&&typeof facadePass.run==='function','Missing callable facadePass on dispatch base');
const sha=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const rows=s=>[...s.facades,...s.items].filter(r=>r.pass===3).sort((a,b)=>a.id.localeCompare(b.id,'en'));
const compare=(a,b)=>a<b?-1:a>b?1:0;
const diagnostics=s=>s.stats.facade?.diagnostics??[];
function run(options={},cells=null){
 need();const {input,...fixture}=frontageInput(options),state=createDressingState(input);
 if(cells)state.bays=state.bays.filter(b=>cells.includes(b.cell));
 const proposals=facadePass.run(state);return {state,proposals,plan:finishDressingPlan(state,'T3'),input,...fixture};
}
function finite(v){if(typeof v==='number')assert.ok(Number.isFinite(v));else if(v&&typeof v==='object'){assert.ok(!(v instanceof Map)&&!(v instanceof Set));Object.values(v).forEach(finite);}else assert.notEqual(typeof v,'function');}
function matrix(row){return new Matrix4().compose(new Vector3(row.pose.x,row.pose.y,row.pose.z),new Quaternion().setFromEuler(new Euler(row.pose.pitch??0,row.pose.yaw??0,row.pose.roll??0,'YXZ')),new Vector3(...row.scale));}
function vertices(row,lod=0){const g=buildItemGeometry(row.item,lod);try{const a=g.attributes.position,M=matrix(row);return Array.from({length:a.count},(_,i)=>new Vector3().fromBufferAttribute(a,i).applyMatrix4(M).toArray());}finally{g.dispose();}}

// Test-local ownership: a result is usable only after a clean worker exit.
async function workerParts(options,chunks,signal){
 signal.throwIfAborted();
 const owned=[];let timer,abort;
 const cancellation=new Promise((_,reject)=>{
  abort=()=>reject(signal.reason??Error('contract worker group cancelled'));
  if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true});
  timer=setTimeout(()=>reject(Error('contract worker group deadline')),60000);
 });
 try{
  const jobs=chunks.map(cells=>new Promise((resolve,reject)=>{
   const w=new Worker(new URL(import.meta.url),{workerData:{options,cells},execArgv:[]});
   const entry={w,exited:false,closed:null};owned.push(entry);
   let result,received=false;
   entry.closed=new Promise(done=>w.once('exit',()=>{entry.exited=true;done();}));
   w.on('message',value=>{if(received)reject(Error('duplicate worker result'));received=true;result=value;});
   w.once('error',reject);
   w.once('exit',code=>{
    if(code!==0)reject(Error('worker exit '+code));
    else if(!received)reject(Error('worker exited without result'));
    else resolve(result);
   });
  }));
  return await Promise.race([Promise.all(jobs),cancellation]);
 }finally{
  clearTimeout(timer);signal.removeEventListener('abort',abort);
  let teardownTimer;
  try{
   await Promise.race([
    Promise.all(owned.map(async entry=>{if(!entry.exited)await entry.w.terminate();await entry.closed;})),
    new Promise((_,reject)=>{teardownTimer=setTimeout(()=>reject(Error('contract worker teardown deadline')),5000);})
   ]);
  }finally{clearTimeout(teardownTimer);}
 }
}

if(!isMainThread){
 const {state,proposals}=run(workerData.options,workerData.cells);
 parentPort.postMessage({proposals,signDescriptors:state.signDescriptors,ownership:state.ownership,diagnostics:diagnostics(state)});
}else{
 test('XB5b2 imported facadePass is callable, behavioural and registry remains inert',()=>{
  need();assert.equal(facadePass.id,3);assert.equal(facadePass.name,'facade');
  const {state}=run();assert.ok(rows(state).length>0);assert.ok(rows(state).every(r=>r.pass===3&&!Object.hasOwn(r,'seq')));
  assert.match(fs.readFileSync(new URL('js/gfx/street/place.js',root),'utf8'),/PASSES=Object.freeze\(\[poles,wires,facadePass,kerbPass,seatingPass,parkedPass,clutterPass,decalsPass\]\)/);
  for(const name of ['facade','signs','awnings']){
   const p=new URL('js/gfx/street/'+name+'.js',root);if(!fs.existsSync(p))continue;
   const src=fs.readFileSync(p,'utf8');assert.doesNotMatch(src,/sign_atlas|sign_render|Math\.random|\bfetch\s*\(/);
   assert.doesNotMatch(src,/from\s+['"].*(?:kerb|seating|parked|clutter|decals)\.js['"]/);
  }
 });
 test('source-seeded wide and tight RB FRONT walls yield signs, awnings and upper pieces without caller mutation',()=>{
  need();for(const sw of [5,1.4]){
   const f=frontageInput({sw,count:100}),before=sha({raw:f.raw,D:f.D}),s=createDressingState(f.input);
   assert.ok(f.input.frontages.every(F=>F.source==='RB'&&F.edge===2));facadePass.run(s);
   assert.ok(s.signs.length>0);assert.ok(rows(s).some(r=>r.kind==='awning'));assert.ok(rows(s).some(r=>r.kind==='facade_clutter'));
   assert.equal(before,sha({raw:f.raw,D:f.D}));finite(finishDressingPlan(s));
   const once=sha(finishDressingPlan(s));facadePass.run(s);assert.equal(sha(finishDressingPlan(s)),once,'same state is not duplicated');
  }
 });
 test('all six source awnings and every source-positive family/type pair are reachable',()=>{
  need();const found=new Set();for(const family of allFamilies){
   const {state}=run({family,use:'residential',count:160,pitch:5});
   const types=new Set(rows(state).filter(r=>r.kind==='awning').map(r=>r.item));
   for(const [id,w] of Object.entries(R.families[family].awning_types))if(w>0)assert.ok(types.has(id),family+'/'+id);
   types.forEach(id=>found.add(id));
  }
  assert.deepEqual([...found].sort(),K.items.filter(i=>i.cat==='awning').map(i=>i.id).sort());
 });
 test('COMMON exact frozen sign descriptor, authored joins and replacement ownership',()=>{
  const {state,plan}=run({count:160,frame:'band'});assert.ok(plan.signs.length>0);
  for(const sign of state.signs){
   assert.deepEqual(Object.keys(sign),['id','bayId','groupId','cell','shopType','frame','palette','substrate','age','words','blade','size','pose','lit']);
   for(const obj of [sign,sign.words,sign.size,sign.pose])assert.ok(Object.isFrozen(obj));
   const shop=S.shop_types[sign.shopType],F=S.frames[sign.frame];assert.ok([...shop.words,...shop.alt].includes(sign.words.primary));
   assert.ok(sign.words.secondary===null||shop.sub.includes(sign.words.secondary));assert.ok(shop.pal[sign.palette]>0);
   assert.ok(F.substrate.includes(sign.substrate));assert.deepEqual(scanBrandText('content/gfx/sign_system.json',JSON.stringify(sign.words)).hits,[]);
   const row=rows(state).find(r=>r.sign?.id===sign.id);assert.ok(row);assert.equal(row.replacementId,row.id);
   const owner=state.ownership.find(o=>o.id===row.id);assert.equal(owner.signId,sign.id);assert.equal(owner.replacementId,row.id);assert.equal(owner.ready,false,'planning cannot certify painted faces');
  }
  assert.ok(state.signs.some(s=>s.words.secondary===null)&&state.signs.some(s=>s.words.secondary!==null));
  const joined=run({count:20,frame:'band',mutate:({bay,x,z,ground})=>bay.upperAnchors.push({id:bay.id+'/legacy-face',kind:'sign_face',frame:'band',legacyIds:[7,'source-row',7,-1],pose:{x,y:ground+3.2,z,yaw:Math.PI}})});
  for(const claim of joined.plan.ownership){assert.deepEqual(claim.legacyIds,[7,'source-row']);assert.equal(claim.ready,false);assert.ok(joined.plan.signs.some(s=>s.id===claim.signId));}
 });
 test('canonical neighbourhood decisions, use probabilities and class/family/overlay differences',()=>{
  const a=run({count:120,pitch:3,use:'retail',frame:'band'}),b=run({count:120,pitch:3,use:'retail',frame:'band',className:'h'});
  const signs=[...a.state.signDescriptors].sort((x,y)=>x.pose.x-y.pose.x);
  for(let i=1;i<signs.length;i++){
   const A=signs[i-1],B=signs[i];if(Math.abs(B.pose.x-A.pose.x)<=3.2){assert.notEqual(A.shopType,B.shopType);assert.notEqual(A.palette,B.palette);}
  }
  assert.ok(a.state.signs.length>b.state.signs.length);
  const port=run({count:120,use:'retail',frame:'band',overlays:['PORT']});assert.ok(port.state.signs.length<a.state.signs.length);
  for(const use of ['residential','gated','market'])assert.equal(run({count:30,use}).state.signs.length,0,use);
  const zero=run({count:30,use:'gated'});assert.equal(rows(zero.state).filter(r=>r.kind==='awning').length,0);
  const vacant=run({count:12,use:'vacant'});assert.equal(vacant.state.signs.length,0);assert.ok(!diagnostics(vacant.state).some(d=>d.reason==='sign-word-join-unavailable'));
 });
 test('XB5b2BFU vacant source-rate blank bands have no words and retain reservations/ownership',t=>{
  const options={use:'vacant',count:240,anchors:false},f=frontageInput(options),before=sha({raw:f.raw,D:f.D}),state=createDressingState(f.input);
  const proposals=facadePass.run(state),sides=new Map(state.input.sides.map(s=>[s.id,s]));
  const expected=state.bays.filter(B=>{
   const C=state.choices[B.id],S=sides.get(B.side);
   return C.allowSigns&&rng(B.side,B.id+':sign',3)()<Math.min(1,R.ground_uses.vacant.sign*R.classes[S.c.toUpperCase()].signs*(C.multipliers.signs??1));
  }).map(B=>B.id).sort(compare);
  const bands=proposals.filter(r=>r.renderRole==='blank-sign');assert.ok(expected.length>0&&expected.length<state.bays.length);
  assert.deepEqual(bands.map(r=>r.bayId).sort(compare),expected);
  assert.equal(state.signs.length,0);assert.equal(state.signDescriptors.length,0);
  assert.ok(!diagnostics(state).some(d=>d.reason==='sign-word-join-unavailable'));
  for(const row of bands){
   assert.equal(row.kind,'sign');assert.equal(row.item,'sign_band');assert.equal(row.bucket,'signs');assert.equal(row.wallAttachment,true);
   assert.equal(Object.hasOwn(row,'sign'),false);assert.equal(Object.hasOwn(row,'words'),false);assert.ok(Object.isFrozen(row));
   const B=state.bays.find(b=>b.id===row.bayId),pts=vertices(row),width=pts.map(p=>p[0]);
   assert.ok(Math.abs(Math.max(...width)-Math.min(...width)-(B.width-.1))<.001);
   assert.ok(state.privateOccupancy.has(row.id));assert.deepEqual(row.legacyIds,[]);
   const claim=state.ownership.find(o=>o.id===row.id);assert.ok(claim);assert.equal(Object.hasOwn(claim,'signId'),false);assert.equal(claim.replacementId,row.id);assert.equal(claim.ready,false);
  }
  assert.equal(sha({raw:f.raw,D:f.D}),before);const plan=finishDressingPlan(state),once=sha(plan);
  facadePass.run(state);assert.equal(sha(finishDressingPlan(state)),once);finite(plan);
  for(const profile of ['T2','T2M','T1','T0'])for(const row of rows(finishDressingPlan(state,profile)))assert.deepEqual(row,rows(plan).find(r=>r.id===row.id));
  const joined=run({...options,count:80,mutate:({bay,x,z,ground})=>bay.upperAnchors.push({id:bay.id+'/blank-face',kind:'sign_face',frame:'band',legacyIds:[7,'blank-legacy'],pose:{x,y:ground+3.1,z,yaw:Math.PI}})});
  for(const claim of joined.plan.ownership)assert.deepEqual(claim.legacyIds,[7,'blank-legacy']);
  t.diagnostic(JSON.stringify({vacantBays:state.bays.length,blankBands:bands.length,sourceRate:R.ground_uses.vacant.sign}));
 });
 test('XB5b2BFU vacant blank bands obey family/overlay and geometric clearance gates',()=>{
  for(const overlays of [['WATERFRONT'],['PARK_EDGE']])assert.equal(rows(run({use:'vacant',count:80,overlays,anchors:false}).state).length,0);
  for(const family of ['pagoda','french_villa','warehouse','civic'])assert.equal(rows(run({use:'vacant',family,count:80,anchors:false}).state).length,0);
  const french=run({use:'vacant',family:'french_shophouse',count:160});assert.ok(rows(french.state).some(r=>r.renderRole==='blank-sign'));
  for(const row of rows(french.state).filter(r=>r.renderRole==='blank-sign')){
   const B=french.state.bays.find(b=>b.id===row.bayId),ys=vertices(row).map(p=>p[1]);
   assert.ok(Math.max(...ys)<=B.pose.y+B.archImpost-.1+.001);assert.ok(Math.min(...ys)>=B.pose.y+2.6-.001);
  }
  assert.ok(!rows(run({use:'vacant',family:'french_shophouse',count:80,archImpost:null}).state).some(r=>r.renderRole==='blank-sign'));
  const blocked=run({use:'vacant',count:80,callbacks:{groundY:()=>NaN}});assert.ok(blocked.proposals.some(r=>r.renderRole==='blank-sign'));
  assert.ok(!rows(blocked.state).some(r=>r.renderRole==='blank-sign'));assert.ok(blocked.state.rejections.some(r=>r.reason==='nonfinite-surface'));
  const landmark=run({use:'vacant',count:80,overlays:['LANDMARK'],callbacks:{nearPano:()=>true}});
  assert.ok(!rows(landmark.state).some(r=>r.renderRole==='blank-sign'));assert.ok(diagnostics(landmark.state).some(d=>d.reason==='landmark-view'));
 });
 test('XB5b2BFUFU missing owner awning tables retain seeded diagnostic-only fallbacks',t=>{
  const source=JSON.parse(fs.readFileSync(new URL('content/gfx/street_rules.json',root)));
  for(const [family,use,count] of [['highrise','residential',160],['kiosk_temp','residential',160],['market_hall','market',80]]){
   assert.deepEqual(R.families[family],source.families[family]);
   assert.equal(Object.hasOwn(R.families[family],'awning_types'),false);
   const {state,proposals}=run({family,use,count,anchors:false}),expected=[],tarps=[],sides=new Map(state.input.sides.map(s=>[s.id,s]));
   for(const B of state.bays){
    const C=state.choices[B.id],r=rng(B.side,B.id+':awning',3),S=sides.get(B.side);
    if(!C.allowAwning||r()>=Math.min(1,R.ground_uses[C.groundUse].awning*R.classes[S.c.toUpperCase()].awnings*(C.multipliers.awnings??1)))continue;
    (C.overlays.includes('MARKET')&&r()<R.overlays.MARKET.tarp_tied?tarps:expected).push(B.id);
   }
   assert.ok(expected.length>0);assert.deepEqual(diagnostics(state).filter(d=>d.reason==='awning-types-unavailable').map(d=>d.id).sort(compare),expected.sort(compare));
   const awnings=proposals.filter(r=>r.kind==='awning');assert.deepEqual(awnings.map(r=>r.bayId).sort(compare),tarps.sort(compare));
   assert.ok(awnings.every(r=>r.item==='awn_tarp_tied'));
   const missing=new Set(expected);
   assert.ok(!proposals.some(r=>missing.has(r.bayId)&&['awning','facade_support'].includes(r.kind)));
   const missingGroups=new Set(expected.map(id=>id+'/awning'));
   assert.ok(![...state.privateOccupancy.values()].some(r=>missingGroups.has(r.groupId)));
   if(family==='market_hall'){assert.equal(expected.length,21);assert.equal(tarps.length,27);}
   t.diagnostic(JSON.stringify({family,sourceTable:null,diagnosed:expected.length,tarps:tarps.length}));
  }
 });
 test('XB5b2BFUFU unassigned vlxd uses the generic source fallback; sap_cho remains unsigned',()=>{
  const source=JSON.parse(fs.readFileSync(new URL('content/gfx/street_rules.json',root))),types=Object.keys(S.shop_types);
  assert.equal(types.length,52);assert.deepEqual(R.ground_uses,source.ground_uses);
  const assigned=new Set(Object.values(R.ground_uses).flatMap(u=>u.shop_types));
  assert.deepEqual(types.filter(id=>!assigned.has(id)),['vlxd']);assert.equal(assigned.size,51);
  assert.equal(R.ground_uses.market.sign,0);assert.equal(S.shop_types.sap_cho.words.length,0);
  assert.deepEqual([...new Set(Object.values(R.ground_uses).filter(u=>u.sign>0).flatMap(u=>u.shop_types))].length,50);
  const supplied=run({use:'retail',count:80,mutate:({bay})=>{bay.shopType='vlxd';}}),generic=run({use:'retail',count:80});
  assert.equal(supplied.state.decisionDiagnostics['incompatible-shop-type'],80);
  assert.ok(supplied.state.signs.length>0);
  for(const C of Object.values(supplied.state.choices)){
   assert.equal(C.groundUse,'retail');assert.ok(R.ground_uses.retail.shop_types.includes(C.shopType));
  }
  assert.deepEqual(supplied.state.choices,generic.state.choices);
  assert.deepEqual(supplied.proposals,generic.proposals);
  assert.ok(supplied.state.signs.every(s=>s.shopType!=='vlxd'));
 });
 test('source-conditioned automatic shop/frame reachability and sign/awning probabilities',t=>{
  const found=new Set(),frames=new Set();for(const [use,U] of Object.entries(R.ground_uses)){
   if(!U.shop_types.length||!U.sign)continue;
   const {state,proposals}=run({count:180,use,anchors:false});
   for(const sign of state.signs){found.add(sign.shopType);frames.add(sign.frame);assert.ok(S.shop_types[sign.shopType].frames[sign.frame]>0);}
   for(const B of state.bays){
    const C=state.choices[B.id],sign=proposals.find(r=>r.bayId===B.id&&r.kind==='sign');
    if(sign)assert.ok(rng(B.side,B.id+':sign',3)()<Math.min(1,U.sign*(C.multipliers.signs??1)));
   }
  }
  const reachable=[...new Set(Object.values(R.ground_uses).filter(u=>u.sign>0).flatMap(u=>u.shop_types))].filter(id=>S.shop_types[id].words.length);
  assert.deepEqual([...found].sort(),reachable.sort());assert.ok(frames.has('band')&&frames.has('blade')&&frames.has('lightbox'));
  t.diagnostic(JSON.stringify({sourceReachableTypes:found.size,frames:[...frames].sort(),noSignType:'sap_cho',unmappedType:'vlxd'}));
  for(const family of allFamilies){const {state,proposals}=run({family,use:'residential',count:80,anchors:false});
   const expected=state.bays.filter(B=>rng(B.side,B.id+':awning',3)()<Math.min(1,R.ground_uses.residential.awning*(R.families[family].mult.awnings??1))).map(B=>B.id).sort(compare);
   assert.deepEqual(proposals.filter(r=>r.kind==='awning').map(r=>r.bayId).sort(compare),expected);
  }
 });
 test('source probabilities are applied per canonical bay/upper slot before geometric rejection',()=>{
  const {state}=run({count:160,sw:5,use:'gated',family:'collective'}),rates={ac_unit:['ac',.35],laundry_line:['laundry',.25],balcony_plants:['plants',.30],bird_cage:['cages',.06]};
  for(const [item,[key,p]] of Object.entries(rates)){
   const expected=state.bays.flatMap(B=>B.upperAnchors.filter(A=>A.item===item&&rng(B.side,A.id+':'+item,3)()<Math.min(1,p*(R.families[B.family].mult[key]??1))).map(A=>A.id));
   const actual=rows(state).filter(r=>r.item===item).map(r=>r.anchorId).sort(compare);
   assert.deepEqual(actual,expected.sort(compare),item);assert.ok(actual.length>0);
  }
 });
 test('family gate rules, French arch, WATERFRONT/PARK_EDGE/pagoda and landmark camera clearance',()=>{
  for(const family of ['french_villa','warehouse','civic']){
   const closed=run({family,use:'office',count:80});assert.equal(closed.state.signs.length,0);assert.equal(rows(closed.state).filter(r=>r.kind==='awning').length,0);
   const gates=run({family,use:'office',gate:true,count:160,frame:'blade'});assert.ok(gates.state.signs.length>0,family);
   for(const s of gates.state.signs){assert.equal(s.frame,'band');if(family==='civic')assert.ok(['white_blue','navy_white'].includes(s.palette));}
  }
  const french=run({family:'french_shophouse',count:80,frame:'band'});
  for(const s of french.state.signs){const B=french.state.bays.find(b=>b.id===s.bayId);assert.ok(s.pose.y+s.size[1]/2<=B.pose.y+B.archImpost-.1+1e-8);}
  assert.equal(run({family:'french_shophouse',frame:'band',archImpost:null,count:40}).state.signs.length,0);
  for(const overlays of [['WATERFRONT'],['PARK_EDGE']]){const {state}=run({overlays,count:30});assert.equal(state.signs.length,0);assert.equal(rows(state).filter(r=>r.kind==='awning').length,0);}
  assert.equal(run({family:'pagoda',count:40}).state.signs.length,0);
  const landmark=run({overlays:['LANDMARK'],count:30,callbacks:{nearPano:()=>true,featured:()=>true}});assert.equal(rows(landmark.state).length,0);
  const edge=run({overlays:['LANDMARK'],count:30,callbacks:{nearPano:x=>Math.abs(x%6-4.3)<.15}});assert.equal(edge.state.signs.length,0);assert.ok(diagnostics(edge.state).some(d=>d.reason==='landmark-view'));
  const market=run({family:'market_hall',use:'market',count:60});assert.ok(rows(market.state).some(r=>r.item==='awn_tarp_tied'));assert.equal(market.state.signs.length,0);
  for(const family of ['highrise','kiosk_temp']){const unknown=run({family,count:80});assert.ok(diagnostics(unknown.state).some(d=>d.reason==='awning-types-unavailable'));}
 });
 test('blade faces are perpendicular, banners respect 40 m across cells, cart/kiosk faces never duplicate owners',()=>{
  const blade=run({frame:'blade',use:'tech',count:60});assert.ok(blade.state.signs.length>0);
  for(const s of blade.state.signs){const B=blade.state.bays.find(b=>b.id===s.bayId);assert.ok(Math.abs(Math.cos(s.pose.yaw-B.pose.yaw))<1e-8);assert.ok(s.pose.y-s.size[1]/2>=B.pose.y+2.8-1e-8);}
  const banners=run({frame:'banner',use:'food',count:160,pitch:3,width:3});assert.ok(banners.state.signs.length>=2);
  const along=banners.state.signs.map(s=>banners.state.bays.find(b=>b.id===s.bayId).along).sort((a,b)=>a-b);
  for(let i=1;i<along.length;i++)assert.ok(along[i]-along[i-1]>=40);
  for(const frame of ['cart','kiosk']){
   const opts={frame,count:60,use:'food',mutate:({bay,x,z,ground})=>bay.upperAnchors.push(
    {id:bay.id+'/owner-face',kind:'sign_face',frame,ownerId:bay.id+'/existing-owner',legacyIds:['owner-legacy'],pose:{x,y:ground+1.6,z:z-.5,yaw:Math.PI}},
    {id:bay.id+'/z-other-face',kind:'sign_face',frame,ownerId:bay.id+'/other-owner',legacyIds:['other-legacy'],pose:{x,y:ground+1.6,z:z-.8,yaw:Math.PI}})};
   const {state}=run(opts);assert.ok(state.signs.length>0,frame);
   for(const r of rows(state).filter(r=>r.kind==='sign')){assert.equal(r.ownerId,r.bayId+'/existing-owner');assert.equal(r.renderRole,'sign-face');assert.equal(r.item,undefined);assert.deepEqual(r.legacyIds,['owner-legacy']);}
   const missing=run({frame,count:40,use:'food'});assert.equal(missing.state.signs.length,0);assert.ok(diagnostics(missing.state).some(d=>d.reason==='sign-owner-anchor-unavailable'));
  }
  assert.equal(run({frame:'plate',count:40}).state.signs.length,0);
 });
 test('only explicit holiday/roof anchors produce flag/tank; missing facts and anchors are diagnosed',()=>{
  const mutate=({bay,x,z,ground})=>bay.upperAnchors.push(
   {id:bay.id+'/flag',item:'flag_holder',eventId:'holiday-fact',pose:{x,y:ground+12,z}},
   {id:bay.id+'/tank',item:'inox_tank',kind:'roof',pose:{x,y:ground+14,z:z+2}});
  const active=run({count:8,use:'gated',mutate,events:[{id:'holiday-fact',active:true,kind:'holiday'}]});
  assert.equal(rows(active.state).filter(r=>r.item==='flag_holder').length,8);assert.equal(rows(active.state).filter(r=>r.item==='inox_tank').length,8);
  const none=run({count:8,use:'gated',mutate,events:null});assert.equal(rows(none.state).filter(r=>r.item==='flag_holder').length,0);
  assert.ok(diagnostics(none.state).some(d=>d.reason==='holiday-event-unavailable'));
  const missing=run({count:3,anchors:false,events:[{id:'holiday-fact',active:true,kind:'holiday'}]});
  for(const reason of ['upper-anchor-unavailable','holiday-anchor-unavailable','roof-anchor-unavailable'])assert.ok(diagnostics(missing.state).some(d=>d.reason===reason),reason);
  const invalid=run({count:3,mutate:({bay,x,z,ground})=>bay.upperAnchors.push(null,{id:bay.id+'/bad-tank',item:'inox_tank',pose:{x,y:ground+3,z}},{id:bay.id+'/bad-flag',item:'flag_holder',eventId:'inactive',pose:{x,y:ground+3,z}}),events:[{id:'inactive',kind:'holiday',active:false}]});
  assert.ok(!rows(invalid.state).some(r=>['flag_holder','inox_tank'].includes(r.item)));assert.ok(diagnostics(invalid.state).some(d=>d.reason==='invalid-upper-anchor'));
 });
 test('banner separation continues across real road-segment IDs at a 300 m cell boundary',()=>{
  need();const f=frontageInput({count:30,pitch:20,use:'food',frame:'banner',anchors:false}),S=f.raw.sides[0];
  f.raw.sides=[{...S,L:300,n:100,ok:Array(100).fill(1)},{...S,si:1,ax:300,L:306,n:102,ok:Array(102).fill(1)}];
  const s=createDressingState(prepareStreetInput(f.raw,{footprints:f.footprints}));facadePass.run(s);
  assert.ok(new Set(s.bays.map(b=>b.side)).size===2);assert.ok(s.signs.length>3);
  for(let i=0;i<s.signs.length;i++)for(let j=i+1;j<s.signs.length;j++)assert.ok(Math.hypot(s.signs[i].pose.x-s.signs[j].pose.x,s.signs[i].pose.z-s.signs[j].pose.z)>=40);
 });
 test('night lighting and mobile sign faces follow explicit hours; permanent signs do not reroll',()=>{
  const day=run({frame:'lightbox',count:50,hour:10}),night=run({frame:'lightbox',count:50,hour:21}),unknown=run({frame:'lightbox',count:50,hour:null});
  assert.deepEqual(day.state.signs.map(s=>s.id),night.state.signs.map(s=>s.id));assert.ok(day.state.signs.every(s=>!s.lit));assert.ok(night.state.signs.every(s=>s.lit));assert.ok(unknown.state.signs.every(s=>!s.lit));
  for(let i=0;i<day.state.signs.length;i++)assert.deepEqual({...day.state.signs[i],lit:true},night.state.signs[i]);
  const mutate=({bay,x,z,ground})=>{bay.shopType='banh_mi';bay.upperAnchors.push({id:bay.id+'/face',kind:'sign_face',frame:'cart',ownerId:bay.id+'/cart-owner',pose:{x,y:ground+1.6,z:z-.5,yaw:Math.PI}});};
  const mobileDay=run({count:80,use:'food',frame:'cart',mutate,hour:8}),mobileNight=run({count:80,use:'food',frame:'cart',mutate,hour:2}),mobileUnknown=run({count:80,use:'food',frame:'cart',mutate,hour:null});
  assert.ok(mobileDay.state.signs.length>mobileNight.state.signs.length);assert.equal(mobileUnknown.state.signs.length,0);assert.ok(diagnostics(mobileUnknown.state).some(d=>d.reason==='sign-owner-clock-unavailable'));
 });
 test('actual item transforms fit canopy bounds, scale width/depth, keep fabric >=2.6 m and supports grounded',()=>{
  const seen=new Set();for(const family of allFamilies){const {state,input}=run({count:70,use:'residential',family,sw:5});
   for(const row of rows(state).filter(r=>r.kind==='awning')){
    const B=state.bays.find(b=>b.id===row.bayId),pts=vertices(row);seen.add(row.item);
    const N=B.normal,T=[Math.cos(B.pose.yaw),0,-Math.sin(B.pose.yaw)],width=pts.map(v=>v[0]*T[0]+v[2]*T[2]);
    assert.ok(Math.abs(Math.max(...width)-Math.min(...width)-(B.width-.1))<.06,row.item+' actual width');
    const depth=pts.map(v=>(v[0]-B.pose.x)*N[0]+(v[2]-B.pose.z)*N[2]);assert.ok(Math.max(...depth)<=Math.min(2.4,5-.6)+.1);
    const bounds=[...state.privateOccupancy.values()].filter(v=>v.groupId===row.groupId).flatMap(v=>v.bounds);assert.ok(bounds.length);
    for(const lod of [0,1])for(const p of vertices(row,lod))assert.ok(bounds.some(b=>p.every((v,i)=>v>=b[i]-.001&&v<=b[i+3]+.001)),row.item+' LOD'+lod+' transformed envelope');
    const fabric=buildItemGeometry({...K.items.find(i=>i.id===row.item),parts:K.items.find(i=>i.id===row.item).parts.filter(p=>['fabric','tarp','translucent','metal_rust'].includes(p.m))},0);
    try{const a=fabric.attributes.position,M=matrix(row);for(let i=0;i<a.count;i++){const p=new Vector3().fromBufferAttribute(a,i).applyMatrix4(M);assert.ok(p.y>=input.groundY(p.x,p.z)+2.6-.001,row.item+' low canopy');}}finally{fabric.dispose();}
    if(row.item==='awn_tarp_tied'){assert.ok(Math.abs(Math.min(...pts.map(p=>p[1]))-B.pose.y)<.001);for(const p of pts.filter(p=>p[1]<B.pose.y+2.6)){assert.equal(input.onCarriage(p[0],p[2]),false);}}
   }
  }assert.equal(seen.size,6);
 });
 test('clearance rejects transformed carriageway, non-shop door, obstacle and pano footprints',()=>{
  for(const [reason,callbacks] of [['carriageway',{onCarriage:()=>true}],['ground-obstacle',{obstHit:()=>true}],['pano',{nearPano:()=>true}]]){
   const {state}=run({frame:'standee',count:80,anchors:false,callbacks});assert.equal(state.signs.length,0,reason);assert.ok(state.rejections.some(r=>r.reason===reason),reason);
  }
  const f=frontageInput({frame:'standee',count:60,mutate:({front,bay})=>front.doors=[{id:bay.id+'/door',x:bay.x,z:bay.z,width:1.2,isShop:false,normal:[0,0,-1],depth:5}]});
  const s=createDressingState(f.input);need();facadePass.run(s);assert.equal(s.signs.length,0);assert.ok(s.rejections.some(r=>r.reason==='non-shop-door'));
 });
 test('caps, nested profiles, stable finish-only sequence and unchanged planning occupancy',t=>{
  const {state}=run({count:160,pitch:1.8,width:1.6,use:'gated',family:'collective',mutate:({bay})=>{
   bay.upperAnchors.push(...bay.upperAnchors.map(a=>({...a,id:a.id+'/floor',pose:{...a.pose,y:a.pose.y+10}})));
  }}),occupancy=sha([...state.privateOccupancy]);
  const plans=['T3','T2','T2M','T1','T0'].map(p=>finishDressingPlan(state,p));
  assert.ok(plans[0].facades.length>250);assert.equal(plans[3].facades.length,250);for(let i=1;i<plans.length;i++){
   const above=new Map(rows(plans[i-1]).map(r=>[r.id,r]));for(const r of rows(plans[i]))assert.deepEqual(r,above.get(r.id));
  }
  for(const p of plans){const counts=new Map();for(const r of rows(p)){const key=r.cell+'|'+r.bucket;counts.set(key,(counts.get(key)??0)+(r.count??1));}
   for(const [key,n] of counts){const cap=R.caps.instances[p.profile][key.split('|')[1]];if(typeof cap==='number')assert.ok(n<=cap);}}
  assert.equal(plans.at(-1).facades.filter(r=>r.kind==='facade_clutter').length,0);assert.equal(sha([...state.privateOccupancy]),occupancy);
  assert.ok(rows(state).every(r=>!Object.hasOwn(r,'seq')));assert.deepEqual(rows(plans[0]).map(r=>r.seq).sort((a,b)=>a-b),rows(plans[0]).map((r,i)=>i));
  assert.equal(typeof trimDressing,'function');
  t.diagnostic(JSON.stringify({profiles:plans.map(p=>({profile:p.profile,facades:p.facades.length,capReasons:p.capReasons.length}))}));
 });
 test('canonical cell shuffle and real worker_threads 1/2/4 produce identical finished plans',async t=>{
  for(const options of [{count:320,pitch:3,use:'retail',frame:'band'},
   {count:320,pitch:3,use:'food',frame:'banner',sw:1.4},
   {count:320,pitch:3,use:'vacant',anchors:false}]){
  const main=run(options),cells=[...new Set(main.state.bays.map(b=>b.cell))];assert.ok(cells.length>=4);
  const shuffled=createDressingState(main.input),all=shuffled.bays;
  for(const c of [...cells].reverse()){shuffled.bays=all.filter(b=>b.cell===c);facadePass.run(shuffled);}
  assert.equal(sha(finishDressingPlan(shuffled)),sha(main.plan));
  if(options.frame)assert.equal(sha(main.plan),options.frame==='band'?'3f82fbeca176065c56ea9395ff226d365c802cb1729cc3b033baad0529a2038b':'9f9b0e5c2c0fb959ac25b44e574406370ef005d1308d067990819119bddf5bd6');
  t.diagnostic(JSON.stringify({fixture:options,canonicalCells:cells.length,mainHash:sha(main.plan),shuffledHash:sha(finishDressingPlan(shuffled))}));
  for(const count of [1,2,4]){
   const chunks=Array.from({length:count},()=>[]);[...cells].reverse().forEach((c,i)=>chunks[i%count].push(c));
   const parts=await workerParts(options,chunks,t.signal);
   const merged=createDressingState(main.input);merged.signDescriptors=parts[0].signDescriptors;
   for(const r of parts.flatMap(p=>p.proposals).sort((a,b)=>compare(a.id,b.id)))reservePlacement(merged,r);
   merged.ownership=parts.flatMap(p=>p.ownership).sort((a,b)=>compare(a.id,b.id));
   merged.stats.facade={diagnostics:parts.flatMap(p=>p.diagnostics).sort((a,b)=>compare(a.id,b.id)||compare(a.reason,b.reason))};
   assert.equal(sha(finishDressingPlan(merged)),sha(main.plan),'workers='+count);
   t.diagnostic(JSON.stringify({frame:options.frame,workers:count,planHash:sha(finishDressingPlan(merged))}));
  }
  }
 });
 test('pass 1/2 stream and colliders remain byte-identical after pass 3',()=>{
  need();const {input}=frontageInput({count:16}),S=input.sides[0],a={S,x:3,y:2,z:6,heading:0,kind:0},b={S,x:42,y:2,z:6,heading:0,kind:1};
  const s=createDressingState(Object.freeze({...input,poleI:[a,b],spans:[[a,b]]}));poles.run(s);wires.run(s);
  const take=()=>({items:s.items,wires:s.wires,anchors:s.anchors,colliders:s.colliders,seq:s.seq,stats:Object.fromEntries(Object.entries(s.stats).filter(([k])=>k!=='facade'))});
  const before=sha(take());assert.ok(s.items.length>0&&s.wires.length>0);facadePass.run(s);assert.equal(sha(take()),before);
 });
 test('live RB/core-plan road, immutable source pins and no invented upper slots',()=>{
  need();const input=prepareStreetInput({roadIndices:[0],hour:10,panoSpots:[]}),s=createDressingState(input);assert.equal(input.completeness.complete,true);facadePass.run(s);
  assert.ok(s.signs.length>0);assert.ok(rows(s).some(r=>r.kind==='awning'));assert.equal(rows(s).filter(r=>r.kind==='facade_clutter').length,0);assert.ok(diagnostics(s).some(d=>d.reason==='upper-anchor-unavailable'));
  for(const [name,pin] of Object.entries({street_kit:'cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d',street_rules:'60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7',sign_system:'464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b'}))assert.equal(sha(fs.readFileSync(new URL('content/gfx/'+name+'.json',root))),pin);
 });
}
