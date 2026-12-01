import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../../'+p,import.meta.url)));
const camera={x:0,y:0,z:0,qx:0,qy:0,qz:0,qw:1,fov:60};const target={x:0,y:0,z:-100,subjectRadiusM:20,waiting:false};const shot={width:400,height:400,camera};
const mission={size:'medium',level:true,hours:'any',weather:'any'};
const load=async()=>({...(await import('../../js/shared/v2/so16/missions.js')),rules:read('content/v2/so16/layout.json').rules});
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} vs ${b}`);
test('G16a geometry golden: distance, fill, off-axis, yaw invariant roll',async()=>{
 const {shotGeometry:g}=await load();assert.ok(Object.isFrozen(g));for(const f of read('tests/v2/fixtures/g16a_geometry.json').cases){const result=g(f.shot,f.target,{aspect:f.aspect});for(const k of Object.keys(f.expected))approx(result[k],f.expected[k]);}let v=g(shot,target,{aspect:1});approx(v.distance,100);approx(v.fill,2*Math.atan(.2)/(Math.PI/3));approx(v.rollDeg,0);approx(v.offAxisH,0);approx(v.offAxisV,0);
 v=g(shot,{...target,x:100},{aspect:1});approx(v.offAxisH,45);approx(v.distance,Math.sqrt(20000));
 const q={...camera,qy:Math.sin(Math.PI/4),qw:Math.cos(Math.PI/4)};v=g({...shot,camera:q},{...target,x:-100,z:0},{aspect:1});approx(v.rollDeg,0);approx(v.offAxisH,0);
 for(const deg of [1.5,1.5001,45,180]){const c={...camera,qz:Math.sin(deg*Math.PI/360),qw:Math.cos(deg*Math.PI/360)};approx(g({...shot,camera:c},target,{aspect:1}).rollDeg,deg);}
});
test('G16a geometry invalid: quaternion, FOV, aspect, horizon, nonfinite, behind',async()=>{
 const {shotGeometry:g,scoreMissionShot:s,rules}=await load();
 for(const [sh,ta,opt] of [[{...shot,camera:{...camera,qw:0}},target,{aspect:1}],[{...shot,camera:{...camera,fov:180}},target,{aspect:1}],[shot,target,{aspect:0}],[shot,{...target,z:100},{aspect:1}],[shot,{...target,x:Infinity},{aspect:1}],[{...shot,camera:{...camera,fov:Number.MIN_VALUE}},target,{aspect:1}]])assert.deepEqual(g(sh,ta,opt),{ok:false,code:'invalid_shot_geometry'});
 const vertical={...camera,qx:Math.SQRT1_2,qw:Math.SQRT1_2};assert.equal(g({...shot,camera:vertical},{...target,y:100,z:0},{aspect:1}).code,'invalid_shot_geometry');
 const v=s(mission,{...shot,camera:{...camera,qw:0}},{target,hour:12,precipitation:0,rules});assert.equal(v.pass,false);assert.ok(v.reasons.length<=2);
});
test('G16a scorer table: yaw, distance, size, roll, waiting and missing trusted policy',async()=>{
 const {scoreMissionShot:s,rules}=await load();const world={target,hour:12,precipitation:0,rules};assert.equal(s(mission,shot,world).pass,true);
 for(const [sh,w,key] of [[{...shot,camera:{...camera,qy:1,qw:0}},world,'inFrame'],[shot,{...world,target:{...target,z:-301}},'distance'],[shot,{...world,target:{...target,z:-5}},'size'],[{...shot,camera:{...camera,qz:Math.sin(1.5001*Math.PI/360),qw:Math.cos(1.5001*Math.PI/360)}},world,'level'],[shot,{...world,target:{...target,waiting:true}},'inFrame']]){const v=s(mission,sh,w);assert.equal(v.checks[key],false);assert.equal(v.pass,false);assert.ok(v.reasons.length<=2);}
 assert.equal(s(mission,shot,{...world,rules:undefined}).pass,false);assert.equal(s(mission,{...shot,width:-1,height:-1},world).pass,false);assert.equal(s(mission,shot,{...world,target:{...target,z:-300}}).checks.distance,true);assert.equal(s(mission,shot,{...world,hour:undefined}).pass,false);
 const injected=structuredClone(rules);injected.sizeBands.medium=[.9,1];assert.equal(s(mission,shot,{...world,rules:injected}).checks.size,false);
 assert.equal(s(mission,{...shot,camera:{...camera,qz:Math.sin(1.5*Math.PI/360),qw:Math.cos(1.5*Math.PI/360)}},world).checks.level,true);
 for(const size of ['small','medium','large'])for(const fill of rules.sizeBands[size]) {const r=100*Math.tan(fill*Math.PI/6);assert.equal(s({...mission,size},shot,{...world,target:{...target,subjectRadiusM:r}}).checks.size,true);}
});
test('G16a scorer hours and rain: half-open intervals and golden boundaries',async()=>{
 const {scoreMissionShot:s,rules}=await load();
 for(const [hours,h,ok] of [['day',5+59/60,false],['day',6,true],['day',17+59/60,true],['day',18,false],['night',5+59/60,true],['night',6,false],['night',18,true],['golden_am',6,true],['golden_am',7,false],['golden_pm',17,true],['golden_pm',18,false]])assert.equal(s({...mission,hours},shot,{target,hour:h,precipitation:0,rules}).checks.hour,ok,`${hours} ${h}`);
 for(const [weather,p,ok] of [['mua',.15,false],['mua',.16,true],['kho',.15,true],['kho',.16,false]])assert.equal(s({...mission,weather},shot,{target,hour:12,precipitation:p,rules}).checks.weather,ok);
 const v=s({...mission,hours:'night',weather:'mua'},shot,{target:{...target,z:-1},hour:12,precipitation:0,rules});assert.deepEqual(v.reasons.map(r=>r.code),['size','hour']);for(const r of v.reasons)assert.ok(r.vi&&r.en);
});
