await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {SHUTTLE_LEVELS:L,SHUTTLE_STAGES:S,THIGH_BEAT2,FREE_SOLO,levelGate,totalStars,unlockedKinds}=await import('../../js/shared/shuttle_levels.js');
const {starBits,unionBits}=await import('../../js/shared/shuttle_score.js');
test('approved ten-level table, independent stars, ramps and one skill per level',()=>{
 assert.equal(L.length,10);assert.deepEqual(S.map(s=>s.levels),[[1,2],[3,4,5],[6,7,8],[9,10]]);
 assert.deepEqual(L.map(l=>[l.flightMs,l.win.ok,l.win.good,l.win.perfect,l.lives,l.goal]),[[2400,450,250,150,null,5],[2200,380,220,130,null,10],[2000,320,190,110,3,10],[1900,300,180,100,3,6],[1800,280,170,95,3,12],[1700,260,160,90,3,16],[1600,240,150,85,3,20],[1333,220,130,80,3,24],[1500,230,140,80,3,7],[1400,220,130,75,3,11]]);
 for(const l of L){assert.ok(Object.isFrozen(l.win));assert.equal(l.newSkill.length,1);assert.equal(l.starLabels.length,3);assert.ok(l.name.vi&&l.name.en);if(l.id>1&&l.id!==9)assert.ok(l.win.ok<=L[l.id-2].win.ok);}
 assert.equal(new Set(L.flatMap(l=>l.newSkill)).size,10);assert.equal(totalStars(L.map(l=>({level:l.id,bits:7}))),30);
 assert.deepEqual(THIGH_BEAT2.win,{ok:260,good:160,perfect:90});assert.equal(FREE_SOLO.lostToEnd,3);assert.equal(L[1].ramp.okFloor,320);assert.equal(L[7].ramp.pigeons.join(','),'10,18');
});
test('the three achievement bits are independent and unfinished training awards none',()=>{
 assert.equal(starBits(3,{passed:false,misses:3,outsidePerfect:4}),4);
 assert.equal(starBits(3,{passed:true,misses:2,outsidePerfect:0}),1);
 assert.equal(unionBits(4,1),5);assert.equal(starBits(1,{passed:false,incomplete:true,perfect:3,misses:0}),0);
 assert.equal(starBits(7,{passed:false,correctTargets:0,targetAttempts:3}),0);
});
test('stages use 9/16 gates and progression inside a stage accepts any earned star',()=>{
 assert.equal(levelGate(4,[{level:2,bits:1},{level:3,bits:4}]).open,true);
 assert.equal(levelGate(3,[{level:2,bits:2}]).open,false,'stage 2 still requires the L2 clear');
 assert.deepEqual(unlockedKinds([{level:1,bits:7},{level:2,bits:7},{level:3,bits:7}]),['inside','outside','thigh','high']);
 assert.equal(levelGate(1).open,true);assert.equal(levelGate(2).open,false);assert.equal(levelGate(3,[{level:2,bits:1}]).open,true);
 assert.equal(levelGate(6,[{level:1,bits:7},{level:2,bits:7},{level:3,bits:3}]).open,false);
 assert.equal(levelGate(6,[{level:1,bits:7},{level:2,bits:7},{level:3,bits:7}]).open,true);
 assert.equal(levelGate(9,L.slice(0,5).map(l=>({level:l.id,bits:7}))).open,false);
 assert.equal(levelGate(9,L.slice(0,6).map(l=>({level:l.id,bits:7}))).open,true);
});
