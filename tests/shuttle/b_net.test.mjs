await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {createNetRun,netTouch,netStars,netWindows,netFault,netAi}=await import('../../js/shared/shuttle_net.js');
const {createRun,replay,registerSimMode}=await import('../../js/shared/shuttle_sim.js');
registerSimMode('net',createNetRun);
function winning(level,seed=42){const run=createNetRun(level,{seed}),inputs=[];while(!run.result().ended&&inputs.length<600){const f=run.next(),i=[f.due,5,f.raised?0:1];inputs.push(i);run.press({t:i[0],aim:i[1],flags:i[2]});}return {run,inputs};}
test('net: singles/doubles touch limits and alternate doubles players',()=>{
 let s={side:0,player:-1,count:0};s=netTouch(s,{side:0,player:0,cross:false});s=netTouch(s,{side:0,player:0,cross:false});assert.equal(netTouch(s,{side:0,player:0,cross:false}).fault,'touch_limit');
 s={side:0,player:-1,count:0};s=netTouch(s,{side:0,player:0,doubles:true,cross:false});assert.equal(netTouch(s,{side:0,player:0,doubles:true,cross:false}).fault,'repeat_player');s=netTouch(s,{side:0,player:1,doubles:true,cross:false});s=netTouch(s,{side:0,player:0,doubles:true,cross:false});assert.equal(netTouch(s,{side:0,player:1,doubles:true,cross:false}).fault,'touch_limit');
 assert.equal(netTouch(s,{side:0,player:1,doubles:true,cross:true}).winner,1);
 const duo=createNetRun(10,{seed:42});let f=duo.next();duo.press({t:f.due,aim:5,flags:1});f=duo.next();assert.equal(duo.press({t:f.due,aim:5,flags:1}).cause,'touch_limit');assert.deepEqual(duo.result().score,[0,1]);
});
test('net: serve is wide, discrete out/net/ground faults, smash and distance narrow windows',()=>{
 const r=createNetRun(9,{seed:1}),f=r.next();assert.equal(f.windows.ok,300);assert.equal(r.press({t:f.due+299,aim:6,flags:0}).cause,'out');assert.deepEqual(r.result().score,[0,1]);
 const a={ok:230,good:140,perfect:80};assert.deepEqual(netWindows(a,{smash:true}),{ok:161,good:98,perfect:56});assert.deepEqual(netWindows(a,{far:true}),{ok:184,good:112,perfect:64});assert.equal(netWindows(a,{smash:true,far:true}).ok,129);
 for(const [aim,cause]of [[6,'out'],[7,'net']])assert.equal(netFault({aim,grade:'perfect'}),cause);assert.equal(netFault({aim:0,grade:'miss'}),'ground');
 assert.equal(netFault({aim:0,grade:'ok'}),'net');assert.equal(netFault({aim:5,grade:'ok'}),'out');assert.equal(netFault({aim:5,grade:'ok',lift:true}),null);assert.equal(netFault({aim:1,grade:'ok',kind:'smash'}),'net');
 let far=false;for(let seed=0;seed<50;seed++){const r=createNetRun(9,{seed});for(let i=0;i<20&&!r.result().ended;i++){const f=r.next();far||=f.far;r.press({t:f.due,aim:5,flags:0});}}assert.equal(far,true,'4m/s movement must expose unreachable corners');
});
test('net: seed AI, tightened close score and alternating corners are deterministic',()=>{
 assert.deepEqual(netAi(7,1,[2,1],9),netAi(7,1,[2,1],9));for(let seq=0;seq<12;seq++){assert.ok(netAi(7,seq,[2,1],9).aim>=3);assert.equal(netAi(7,seq,[6,0],10).aim,seq%2?3:5);}
 assert.notDeepEqual(netAi(7,1,[2,1],9),netAi(8,1,[2,1],9));
});
test('net: L9 and L10 stars, loss analysis, client simulation equals authoritative replay',()=>{
 for(const level of [9,10]){const {run,inputs}=winning(level);assert.equal(run.result().passed,true);assert.equal(run.result().bits,7);assert.deepEqual(replay(String(level),{seed:42},inputs),run.result());const altered=inputs.map(i=>[...i]);altered[0][1]=7;assert.notDeepEqual(replay(String(level),{seed:42},altered).score,run.result().score);}
 assert.equal(netStars(9,{score:[7,5],smashPoints:2}),5);assert.equal(netStars(10,{score:[11,9],liftSmashPoints:4,neverTrailed:false}),3);
 const loss=replay('10',{seed:2},[]);assert.equal(loss.passed,false);assert.equal(loss.analysis.tip,'liftSmash');assert.equal(loss.bits,0);
 assert.throws(()=>replay('9',{seed:1},[[2000,0,0],[1000,0,0]]),/bad_inputs/);
});
test('net and A decision paths never use exp/pow/sin/cos',()=>{
 const saved={};try{for(const k of ['exp','pow','sin','cos']){saved[k]=Math[k];Math[k]=()=>{throw Error('decision_transcendental_'+k);};}for(const level of [1,3,4,7,8,9,10]){const r=createRun(level,{seed:3});for(let i=0;i<30&&!r.result().ended;i++){const f=r.next();r.press({t:f.due,aim:f.calledReceiver,flags:0});}r.result();}}finally{Object.assign(Math,saved);}
});
