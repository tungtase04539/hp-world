await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {buildRoadGraph}=await import('../../js/roadgraph.js');
const {controlFor,baseRegion}=await import('./fixtures/trjame/harness.mjs');
const base=await controlFor(true),final=await controlFor(false);
function fixture(module,{length=10,radius=4,type='bike',rb=8}={}){
  const graph=buildRoadGraph([{c:'s',pts:[[-100,0],[0,0]]},{c:'s',pts:[[0,0],[length,0]]},{c:'s',pts:[[0,-100],[0,0]]}]);
  const arms=[{c:'s',d:[-1,0],O:[0,0],hw:6,spec:{trim:4}},{c:'s',d:[1,0],O:[0,0],hw:6,spec:{trim:4}},{c:'s',d:[0,-1],O:[0,0],hw:6,spec:{trim:4}}];
  const jc=module.createJunctionControl(graph,{junctions:[{x:0,z:0,rad:radius,nSt:3,signal:false,arms}]});
  const a={type,audioId:1,e:0,dir:0,s:80,x:-20,z:2,h:Math.PI/2,latCur:2,lat01:.5,lane:0,v:0,rb,next:{e:1,dir:0,cos:1}};
  jc.prepare([a],0);return {a,jc,graph};
}
test('TRJAME geometric clearance accepts an empty short final edge',()=>{
  const {a,jc,graph}=fixture(final);const result=jc.exitRoom(a);
  assert.equal(result.ok,true,'physically sufficient final storage');
  assert.ok(result.need<=graph.edges[1].L);assert.equal(jc.exitRoom.stats.granted,1);
});
test('TRJAME unusable geometry, lateral body and pending reservation stay blocked',()=>{
  const unusable=fixture(final,{radius:9});assert.equal(unusable.jc.exitRoom(unusable.a).ok,false);assert.ok((unusable.jc.exitRoom.stats?.unusable??0)>0,'unusable geometry counted');
  for(const pending of [false,true]){
    const {a,jc}=fixture(final),b={...a,audioId:2,e:1,s:9,next:null};
    if(pending){jc.pending.set(b,{next:2,lane:0,lat:2});jc.pendingByLane.set(16,new Set([b]));}
    else jc.prepare([a,b],0);
    assert.equal(jc.exitRoom(a).ok,false);assert.equal(jc.exitRoom.stats.granted,0);
  }
});
test('TRJAME census-negative exitRoom results remain deeply equal to carved BASE',()=>{
  for(const type of ['bike','car'])for(const rb of [4,6,8])for(const length of [30,60,100]){
    const a=fixture(base,{length,type,rb}),b=fixture(final,{length,type,rb});
    assert.deepEqual(b.jc.exitRoom(b.a),a.jc.exitRoom(a.a),JSON.stringify({type,rb,length}));
    assert.equal(b.jc.exitRoom.stats?.hits??0,0);
  }
});
test('TRJAME carved BASE reconstruction rejects missing anchors',()=>{
  assert.throws(()=>baseRegion('export const broken=true;','exitRoom'),/missing or duplicate/);
  assert.throws(()=>baseRegion('export const broken=true;','replan'),/missing or duplicate/);
});
