await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {production}=await import('../tools/qa/centralstrip/fixture.mjs');
const {NQ_PLAN:P}=await production('js/lm/thptnq_plan.js');
const clear=await production('js/clearance.js');
const {gateClearanceAt}=await production('js/gate_clearance.js');
const {inPoly}=await import('../tools/qa/nqcampus/layout_probe.mjs');
const inside=[];for(let x=-291;x<-192;x+=1.7)for(let z=217;z<335;z+=1.7)if(inPoly([x,z],P.lot))inside.push([x,z]);
test('NQFENCE1 city prop supports and building footprints are excluded throughout the lot',()=>{
 clear.initClearance({ROADS_DT:[],surfaceAt:()=>0});
 for(const [x,z]of inside){assert.equal(clear.clearDisc(x,z,.1),false,'generic prop '+[x,z]);assert.equal(clear.clearPt(x,z,.1),false);assert.equal(clear.propFitsCarriageway([[0,0]],{x,z}),false);assert.ok(clear.evalShift({base:[x,z],body:[]},0,0,'bldg').bad,'building '+[x,z]);}
 assert.ok(inside.length>2900);assert.equal(clear.clearDisc(20000,20000,.3),true);
 clear.releaseClearance();
});
test('NQFENCE1 city trees are excluded while every surveyed campus tree is retained',()=>{
 for(const p of inside)assert.ok(gateClearanceAt(...p,.35,true),'city trunk '+p);
 for(const q of Object.values(P.elements).filter(q=>q.kind==='tree'&&q.include!==0))assert.equal(gateClearanceAt(...q.point,.35,true),null,'authored '+q.id);
});
test('NQFENCE1 reserve is local and procedural-off leaves distant placements unchanged',()=>{
 const old=globalThis.location.search;try{globalThis.location.search='?lmproc=off';assert.equal(clear.clearDisc(-240,290,.1),true);assert.equal(gateClearanceAt(-240,290,.1),null);}finally{globalThis.location.search=old;}
 for(const [x,z]of [[10000,10000],[-10000,-10000]])assert.equal(clear.clearDisc(x,z,.3),true);
});
