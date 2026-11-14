await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {buildRoadGraph}=await import('../../js/roadgraph.js');
const road=(pts,extra={})=>({c:'r',traffic:{oneway:0,explicit:false,roundabout:false},pts,...extra});
const connected=(g,point)=>g.nodes.find(n=>Math.hypot(n.x-point[0],n.z-point[1])<.01);

test('TRJAMD endpoint joins include near-vertex and quantization boundaries',()=>{
  for(const shift of [0,.74,.76,17.31]){
    const p=([x,z])=>[x+shift,z+shift];
    const g=buildRoadGraph([road([p([0,0]),p([100,0]),p([200,0])]),road([p([99.5,-30]),p([99.5,0])])]);
    const n=connected(g,p([99.5,0]));
    assert.ok(n&&n.out.length>=3,'a T at 99.5% of a segment must join both through branches');
  }
});

test('TRJAMD connected duplicate corridors share storage and preserve branches',()=>{
  for(const [tx,tz]of [[0,0],[.74,.76],[318,-142]]){
    const p=([x,z])=>[x+tx,z+tz];
    const g=buildRoadGraph([
      road([[0,0],[100,0]].map(p),{id:1,name:'Corridor'}),
      road([[20,0],[50,3],[80,0]].map(p),{id:2,name:'Corridor'}),
      road([[50,3],[50,30]].map(p),{id:3,name:'Branch'})
    ]);
    const length=g.edges.filter(e=>e.osmId!==3).reduce((s,e)=>s+e.L,0);
    assert.ok(length<=101,'the connected duplicate must not remain a second physical corridor');
    assert.ok(connected(g,p([50,0]))?.out.length>=3,'the branch joins the retained corridor');
    assert.ok(g.edges.some(e=>e.provenance?.some(s=>s.osmId===2)),'retained edges identify the removed source');
  }
});

test('TRJAMD a shared named tail merges before its overlapping storage',()=>{
  const g=buildRoadGraph([
    road([[-100,0],[0,0]],{id:1,name:'Corridor',traffic:{oneway:0,lanes:1}}),
    road([[-40,8],[0,0]],{id:2,name:'Corridor',traffic:{oneway:0,lanes:2}})
  ]);
  assert.ok(g.edges.reduce((s,e)=>s+e.L,0)<133,'the common tail is represented once');
  assert.ok(g.nodes.some(n=>n.x< -8&&n.x> -25&&Math.abs(n.z)<.01&&n.out.length>=3),'both approaches join the common stem');
});

test('TRJAMD parallel, divided, elevated and trimmed roads retain their legal identity',()=>{
  const cases=[
    [road([[0,0],[100,0]],{id:1,name:'A'}),road([[20,0],[50,3],[80,0]],{id:2,name:'B'})],
    [road([[0,0],[100,0]],{id:1,name:'A',traffic:{oneway:1,explicit:true}}),road([[100,0],[50,3],[0,0]],{id:2,name:'A',traffic:{oneway:1,explicit:true}})],
    [road([[0,0,2.11],[100,0,2.11]],{id:1,name:'A'}),road([[20,0,4.11],[50,3,4.11],[80,0,4.11]],{id:2,name:'A',kind:'deck'})],
    [road([[0,0],[100,0]],{id:1,name:'A'}),road([[20,0],[50,3],[80,0]],{id:2,name:'A',cut:[true,true]})]
  ];
  for(const roads of cases){
    const g=buildRoadGraph(roads);
    assert.ok(g.edges.some(e=>e.osmId===1)&&g.edges.some(e=>e.osmId===2));
    for(const e of g.edges)if(e.traffic?.oneway)assert.equal(e.oneway,e.traffic.oneway);
  }
});

test('TRJAMD graph normalization is repeatable without mutating road inputs',()=>{
  const roads=[road([[0,0],[100,0]],{id:1,name:'A'}),road([[20,0],[50,3],[80,0]],{id:2,name:'A'})];
  const original=JSON.stringify(roads),clean=g=>JSON.stringify({...g,ms:0});
  assert.equal(clean(buildRoadGraph(roads)),clean(buildRoadGraph(roads)));
  assert.equal(JSON.stringify(roads),original);
});
