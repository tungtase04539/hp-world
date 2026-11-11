import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {occupiedLocations,checklistVerdict,installPageAudit} from '../tools/qa/gfx/xb2chfu_gateb.mjs';

// The row schema mirrors captureGateB's raw evidence. Four additive lanes form
// one checklist; a boolean/status supplied by a caller is never a substitute.
const clone=value=>structuredClone(value);
function fixture(){
 const rows=[];
 for(const tier of [3,1])for(const kits of [false,true]){
  const requested=tier===3?{tier,width:1280,height:720,dpr:1,phone:false}:{tier,width:390,height:844,dpr:3,phone:true};
  const profile='T'+tier,pose={eye:[0,3.6,202],yaw:.9,pitch:0,fov:62},settings={tier,profile,weather:{state:'clear'},date:{month:10,day:4},quality:{pinned:true},exposure:1,toneMapping:0};
  const common={lane:(tier===3?'pc':'phone')+'-'+(kits?'on':'off'),profile,tier,kits};
  const camera={eye:[...pose.eye],direction:[Math.sin(.9),0,Math.cos(.9)],fov:62,projection:Array.from({length:16},(_,i)=>i%5===0?1:0)};
  const renderer={tier,profile,viewport:{width:requested.width,height:requested.height},contextDpr:requested.dpr,rendererDpr:requested.dpr,drawingBuffer:{width:requested.width*requested.dpr,height:requested.height*requested.dpr}};
  const residentCells=Array.from({length:10},(_,i)=>({id:'lod0:'+i,lod:0,indices:[i]}));
  const snapshot={kitsState:{on:true,cells:{lod0:10}},residentCells,residentBuildings:[{index:1}],unchangedBudgets:true,budgetMatchesInitial:true,budget:{radius:[25,250],expectedRadius:[25,250],profileBudget:{kitLodRadiusM:[25,250]}},budgetSourceHashes:Object.fromEntries(['js/gfx/budget.js','js/gfx/kits/runtime.js','js/gfx/kits/render_consts.js'].map(file=>[file,'0'.repeat(64)]))};
  rows.push({item:1,...common,...renderer,chromeVersion:'157.0.8103.39',gpu:'ANGLE (hardware adapter Direct3D11 vs_5_0 ps_5_0, D3D11)',requested,assetFallbacks:[]});
  rows.push({item:2,...common,assetFallbacks:[],captures:['day','night'].map(condition=>({tier,kits,condition,time:condition==='day'?10/24:21/24,requested,pose,settings:{...settings,dayNightTime:condition==='day'?10/24:21/24},snapshot:{camera,renderer},png:profile+'-'+kits+'-'+condition+'.png',sha256:'a'.repeat(64),url:'http://127.0.0.1:1234/index.html?qa=1'+(kits?'&gfx2=kits':'')}))});
  rows.push({item:3,...common,snapshots:kits?[snapshot]:[]});
  rows.push({item:4,...common,installedBeforeWorld:true,audits:[{links:[{linked:true,attributes:[{name:'instanceMatrix',type:35676,size:1,location:2}]}],shaderErrors:[],glErrors:[]}],shaderConsoleErrors:[],programFallbacks:0,legacyFallbacks:0});
  rows.push({item:5,...common,status:'PASS',lookDecision:'PASS',evidence:['contact.html']});
  rows.push({item:6,...common,browserAudit:{status:'PASS'},pageErrors:[],consoleErrors:[],httpErrors:[],requestfailed:[],resourceFailures:[],glErrors:[],assetFallbacks:[],workerObservations:[{workerTimeouts:0,workerFallback:null,cache:{hits:0,misses:0,bytes:0,errors:0},kitsState:{error:null}}],reloads:[0,1].map(i=>({origin:'http://127.0.0.1:1234',profile,workerTimeouts:0,cache:{hits:i,misses:0,bytes:0,errors:0},kitsState:{cells:{lod0:1},error:null},workerFallback:null,cacheApplicable:kits}))});
 }
 return rows;
}
const status=(rows,item)=>checklistVerdict(rows).items.find(r=>r.item===item).status;

test('Gate B: instanceMatrix mat4 occupies four actual locations',()=>{
 assert.deepEqual(occupiedLocations([{name:'instanceMatrix',type:35676,size:1,location:5}]),{locations:[5,6,7,8],count:4,highest:8,valid:true,errors:[]});
});
test('Gate B: matrix arrays include every element and highest location',()=>{
 const result=occupiedLocations([{name:'bones[0]',type:'FLOAT_MAT3',size:2,location:3},{name:'weights[0]',type:35666,size:2,location:10}]);
 assert.deepEqual(result.locations,[3,4,5,6,7,8,10,11]);assert.equal(result.highest,11);assert.equal(result.count,8);assert.equal(result.valid,true);
 assert.deepEqual(occupiedLocations([{name:'matrix[0]',type:35690,size:2,location:0}]).locations,[0,1,2,3,4,5,6,7]);
});
test('Gate B: ES draw identifiers consume zero generic vertex slots',()=>{
 const builtins=[{name:'gl_VertexID',type:5124,size:1,location:-1},{name:'gl_InstanceID',type:5124,size:1,location:-1}];
 assert.deepEqual(occupiedLocations(builtins),{locations:[],count:0,highest:-1,valid:true,errors:[]});
 const mixed=occupiedLocations([...builtins,{name:'instanceMatrix',type:35676,size:1,location:4}]);
 assert.deepEqual(mixed.locations,[4,5,6,7]);assert.equal(mixed.count,4);assert.equal(mixed.highest,7);assert.equal(mixed.valid,true);
 const rows=fixture();rows.find(r=>r.item===4).audits[0].links[0].attributes=builtins;assert.equal(status(rows,4),'PASS');
});
test('Gate B: only exact observed ES draw identifier metadata avoids generic slots',()=>{
 const invalid=[
  {name:'position',type:5126,size:1,location:-1},{name:'gl_fake',type:5124,size:1,location:-1},
  {name:'gl_VertexID',type:5126,size:1,location:-1},{name:'gl_VertexID',type:5124,size:2,location:-1},
  {name:'gl_InstanceID',type:5124,size:1,location:0},{name:'gl_InstanceID',type:'INT',size:1,location:-1},
  {name:'gl_VertexID',type:5124,location:-1},{name:'gl_fake',type:5124,size:1,location:0}
 ];
 for(const attribute of invalid)assert.equal(occupiedLocations([attribute]).valid,false,JSON.stringify(attribute));
 assert.equal(occupiedLocations([{name:'gl_VertexID',type:5124,size:1,location:-1},{name:'position',type:5126,size:1,location:16}]).valid,false);
});
test('Gate B: sixteen names with an occupied index sixteen fail',()=>{
 const attributes=Array.from({length:16},(_,i)=>({name:'a'+i,type:35665,size:1,location:i===15?16:i}));
 assert.equal(attributes.length,16);assert.equal(occupiedLocations(attributes).highest,16);assert.equal(occupiedLocations(attributes).valid,false);
 const rows=fixture();rows.find(r=>r.item===4).audits[0].links[0].attributes=attributes;assert.equal(status(rows,4),'FAIL');
});
test('Gate B: invalid active locations and unbounded arrays fail closed',()=>{
 assert.equal(occupiedLocations([{name:'a',location:-1}]).valid,false);assert.equal(occupiedLocations(null).valid,false);
 assert.equal(occupiedLocations([{name:'a',location:0,size:Infinity}]).valid,false);
});
test('Gate B: complete measured checklist passes with separate owner decision',()=>{
 const verdict=checklistVerdict(fixture());assert.equal(verdict.status,'PASS');assert.deepEqual(verdict.items.map(r=>r.status),['PASS','PASS','PASS','PASS','PENDING-OWNER','PASS']);
});
test('Gate B: missing checklist row fails even if caller supplied PASS',()=>{
 const rows=fixture().filter(r=>r.item!==4);rows.push({item:7,status:'PASS'});assert.equal(status(rows,4),'FAIL');assert.equal(checklistVerdict(rows).status,'FAIL');
 assert.equal(checklistVerdict(undefined).status,'FAIL');
});
test('Gate B: software renderers are rejected',()=>{
 for(const gpu of ['ANGLE (SwiftShader Device, D3D11)','llvmpipe','ANGLE (WARP D3D11)']){const rows=fixture();rows.find(r=>r.item===1).gpu=gpu;assert.equal(status(rows,1),'FAIL',gpu);}
});
test('Gate B: nine resident LOD0 cells fail',()=>{
 const rows=fixture(),snapshot=rows.find(r=>r.item===3&&r.kits).snapshots[0];snapshot.kitsState.cells.lod0=9;snapshot.residentCells.pop();assert.equal(status(rows,3),'FAIL');
});
test('Gate B: context DPR alone cannot satisfy actual renderer DPR',()=>{
 const rows=fixture();rows.find(r=>r.item===1&&r.tier===1).rendererDpr=1.5;assert.equal(status(rows,1),'FAIL');
});
test('Gate B: requested identities, actual cameras, and budgets are measured',()=>{
 const missing=fixture();missing.find(r=>r.item===1).requested={};assert.equal(status(missing,1),'FAIL');
 const actual=fixture();actual.find(r=>r.item===2).captures[0].snapshot.camera={eye:[99,3.6,202],fov:62};assert.equal(status(actual,2),'FAIL');
 const budgets=fixture();delete budgets.find(r=>r.item===3&&r.kits).snapshots[0].budgetSourceHashes;assert.equal(status(budgets,3),'FAIL');
});
test('Gate B: FULL asset substitutions fail hardware checklist',()=>{
 for(const item of [1,2,6]){const rows=fixture();rows.find(r=>r.item===item).assetFallbacks=['assets/model.glb -> assets_lite/model.glb'];assert.equal(status(rows,item),'FAIL');}
});
test('Gate B: item five never becomes PASS, including an absent owner row',()=>{
 const rows=fixture();assert.equal(status(rows,5),'PENDING-OWNER');assert.equal(status(rows.filter(r=>r.item!==5),5),'PENDING-OWNER');assert.equal(checklistVerdict(rows).lookDecision,'PENDING-OWNER');
});
test('Gate B: missing OFF/ON partner or changed camera fails capture pairing',()=>{
 const rows=fixture(),changed=clone(rows);changed.find(r=>r.item===2).captures.pop();assert.equal(status(changed,2),'FAIL');
 const on=rows.find(r=>r.item===2&&r.captures[0].kits);on.captures[0].pose={eye:[1,3.6,202],yaw:.9,pitch:0,fov:62};assert.equal(status(rows,2),'FAIL');
});
test('Gate B: failed links, legacy fallbacks and shader errors fail',()=>{
 for(const change of [r=>r.audits[0].links[0].linked=false,r=>r.legacyFallbacks=1,r=>r.audits[0].shaderErrors.push('Shader Error'),r=>r.installedBeforeWorld=false]){const rows=fixture();change(rows.find(r=>r.item===4));assert.equal(status(rows,4),'FAIL');}
});
test('Gate B: reload needs a second hit, exact origin, and no timeout or HTTP error',()=>{
 for(const change of [r=>r.reloads[1].cache.hits=0,r=>r.reloads[1].workerTimeouts=1,r=>r.reloads[1].origin='http://127.0.0.1:9999',r=>delete r.reloads[1].kitsState.cells.lod0,r=>r.httpErrors.push({url:'http://127.0.0.1:1234/assets/a.glb',status:404,type:'fetch'})]){const rows=fixture();change(rows.find(r=>r.item===6&&r.kits));assert.equal(status(rows,6),'FAIL');}
});
test('Gate B: failed, unknown and missing one-browser audits fail item six',()=>{
 for(const audit of [{status:'FAIL'},{status:'UNKNOWN'},null]){const rows=fixture();rows.find(r=>r.item===6).browserAudit=audit;assert.equal(status(rows,6),'FAIL');}
});
test('Gate B: active attribute type and array size are required',()=>{
 for(const attribute of [{location:15,size:1},{location:15,type:5126},{location:15,size:1,type:99999},{location:15,size:1,type:'UNKNOWN'}])assert.equal(occupiedLocations([attribute]).valid,false);
 assert.equal(occupiedLocations([{location:15,size:1,type:'GL_FLOAT'}]).valid,true);
});
test('Gate B: null resident, worker and audit observations fail without throwing',()=>{
 const changes=[
  [3,r=>r.snapshots=[null]],[3,r=>r.snapshots[0].residentCells[0]=null],[3,r=>r.snapshots[0].residentBuildings[0]=null],
  [4,r=>r.audits=[null]],[4,r=>r.audits[0].links=[null]],[6,r=>r.workerObservations=[null]],[6,r=>r.reloads[1]=null]
 ];
 for(const [item,change]of changes){const rows=fixture();change(rows.find(r=>r.item===item&&r.kits));assert.doesNotThrow(()=>checklistVerdict(rows));assert.equal(status(rows,item),'FAIL');}
});
test('Gate B: every ON and OFF profile needs link and health evidence',()=>{
 for(const item of [4,6])for(const profile of ['T1','T3'])for(const kits of [false,true]){
  const rows=fixture().filter(r=>!(r.item===item&&r.profile===profile&&r.kits===kits));assert.equal(status(rows,item),'FAIL');
 }
 const rows=fixture();delete rows.find(r=>r.item===4).lane;assert.equal(status(rows,4),'FAIL');
});
test('Gate B: reload identity must match its enclosing lane',()=>{
 const rows=fixture(),row=rows.find(r=>r.item===6&&r.profile==='T1');for(const reload of row.reloads)reload.profile='T3';assert.equal(status(rows,6),'FAIL');
});
test('Gate B: raw failures and recorded worker fallback cannot be hidden',()=>{
 const failed=fixture();failed.find(r=>r.item===6).requestfailed.push({url:'http://127.0.0.1:1234/assets/a.glb',error:'net::ERR_FAILED'});assert.equal(status(failed,6),'FAIL');
 const unknown=fixture();delete unknown.find(r=>r.item===6&&r.kits).workerObservations[0].workerFallback;assert.equal(status(unknown,6),'FAIL');
});
test('Gate B: cache counters require finite nonnegative integers',()=>{
 for(const hits of ['1',Infinity,-1,.5,NaN]){const rows=fixture();rows.find(r=>r.item===6&&r.kits).reloads[1].cache.hits=hits;assert.equal(status(rows,6),'FAIL');}
 for(const key of ['misses','bytes','errors']){const rows=fixture();rows.find(r=>r.item===6&&r.kits).workerObservations[0].cache[key]=Infinity;assert.equal(status(rows,6),'FAIL');}
});
test('Gate B: every capture has actual DPR evidence and unique lane/time',()=>{
 const changed=fixture();changed.find(r=>r.item===2).captures[1].snapshot.renderer={rendererDpr:1};assert.equal(status(changed,2),'FAIL');
 const duplicate=fixture(),row=duplicate.find(r=>r.item===2);row.captures.push(clone(row.captures[0]));assert.equal(status(duplicate,2),'FAIL');
});
test('Gate B: PNG proof requires a path, digest and known capture condition',()=>{
 for(const sha256 of ['abc','A'.repeat(64),null,1]){const rows=fixture();rows.find(r=>r.item===2).captures[0].sha256=sha256;assert.equal(status(rows,2),'FAIL');}
 for(const png of ['',{},1,null]){const rows=fixture();rows.find(r=>r.item===2).captures[0].png=png;assert.equal(status(rows,2),'FAIL');}
 for(const condition of ['dawn',undefined]){const rows=fixture(),row=rows.find(r=>r.item===2);row.captures.push({...clone(row.captures[0]),condition});assert.equal(status(rows,2),'FAIL');}
});
test('Gate B: another consistently saved street pose remains valid',()=>{
 const rows=fixture();for(const row of rows.filter(r=>r.item===2))for(const capture of row.captures){capture.pose={eye:[10,4,222],yaw:.8,pitch:.1,fov:64};capture.snapshot.camera={...capture.snapshot.camera,eye:[10,4,222],direction:[Math.sin(.8)*Math.cos(.1),-Math.sin(.1),Math.cos(.8)*Math.cos(.1)],fov:64};}
 assert.equal(status(rows,2),'PASS');
});
test('Gate B: snapshot drain observes errors from an unwrapped GL call',()=>{
 class FakeGL{getError(){const error=this.error??0;this.error=0;return error;}drawArrays(){}unwrappedCall(){this.error=1282;}}
 const context={Math:Object.create(Math),performance:{now:()=>1},setInterval:()=>0,WebGL2RenderingContext:FakeGL};
 vm.runInNewContext('('+installPageAudit.toString()+')()',context);const gl=new FakeGL();gl.drawArrays();gl.unwrappedCall();
 assert.equal(context.__xb2chfuGateB.glErrors.length,0);context.__xb2chfuGateBDrain();
 assert.equal(context.__xb2chfuGateB.glErrors[0].method,'snapshotDrain');assert.equal(context.__xb2chfuGateB.glErrors[0].error,1282);assert.doesNotThrow(()=>JSON.stringify(context.__xb2chfuGateB));
});
