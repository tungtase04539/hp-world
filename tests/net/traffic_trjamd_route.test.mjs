await import('./register.mjs');
process.env.HP_TIER='1';
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {Scene}=await import('three');
const {loadRuntime}=await import('./fixtures/trjamd/harness.mjs');
const {buildRoadGraph}=await import('../../js/roadgraph.js');
const {createJunctionControl}=await import('../../js/traffic_control.js');
const road=(pts,id,extra={})=>({c:'r',id,pts,traffic:{oneway:1,explicit:true},...extra});

async function initial(roads,radius=100){
 const {createTraffic}=await loadRuntime('initial');
 return createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,trafficRoads:()=>roads},{playRadius:radius});
}

test('TRJAMD boundary sinks propagate through existing legal terminal filters',async()=>{
 for(const shift of [0,.76]){
  const t=await initial([road([[-20+shift,0],[90+shift,0]],1),road([[90+shift,0],[160+shift,0]],2)]);
  const ei=t.graph.edges.findIndex(e=>e.osmId===1);
  assert.equal(t.trjamInspect.terminal[ei][0],true,'far-node rejection must make its one-way predecessor terminal');
  assert.equal(t.agents.some(a=>a.type!=='walk'&&a.e===ei),false);
 }
});

test('TRJAMD legal two-way return and elevated escape stay available',async()=>{
 const two=await initial([road([[-20,0],[90,0]],1,{traffic:{oneway:0}}),road([[90,0],[160,0]],2)]);
 assert.equal(two.trjamInspect.terminal[two.graph.edges.findIndex(e=>e.osmId===1)][0],false);
 const bridge=await initial([road([[-20,0],[90,0]],1),road([[90,0],[160,0]],2,{kind:'span'})]);
 assert.equal(bridge.trjamInspect.terminal[bridge.graph.edges.findIndex(e=>e.osmId===1)][0],false);
});

function routeFixture(lengths){
 let x=0;const roads=[road([[-80,0],[0,0]],1)];
 for(const [i,L]of lengths.entries()){roads.push(road([[x,0],[x+L,0]],i+2));x+=L;}
 const graph=buildRoadGraph(roads),jc=createJunctionControl(graph),approach=graph.edges.findIndex(e=>e.osmId===1),first=graph.edges.findIndex(e=>e.osmId===2);
 const a={e:approach,dir:0,type:'bike',kind:'scooter',audioId:1,s:60,rb:6.66,latCur:1.375,lat01:.5,lane:0,v:0,next:{e:first,dir:0,cos:1}};
 return {graph,jc,a};
}

test('TRJAMD both short-storage lengths extend to a real final edge',()=>{
 for(const length of [9.682467460632324,7.280109882354736]){
  const {graph,jc,a}=routeFixture([length,80]);
  const chain=jc.routeFor(a);assert.ok(chain&&chain.length===2,'an empty short edge cannot be the accepted final store');
  const final=graph.edges[chain.at(-1).ref>>1],release=Math.min(10,a.rb+2,.8*final.L);
  assert.ok(final.L>=release+3.6);assert.equal(jc.exitRoom(a).ok,true);
 }
});

test('TRJAMD exhausted or depth-limited storage returns null',()=>{
 for(const lengths of [[9.682467460632324],Array(20).fill(6)]){
  const {jc,a}=routeFixture(lengths);assert.equal(jc.routeFor(a),null,'a truncated route is not valid storage');
 }
});

test('TRJAMD route cache separates rb, body kind and request order',()=>{
 for(const reverse of [false,true]){
  const {jc,a}=routeFixture([9.682467460632324,80]);
  const small={...a,rb:2},large={...a,rb:10};
  for(const v of reverse?[large,small]:[small,large])assert.equal(jc.routeFor(v).length,v.rb===2?1:2);
  const cars=routeFixture([12.8,80]),sedan={...cars.a,type:'car',kind:'sedan',rb:2},van={...cars.a,type:'car',kind:'van',rb:2};
  for(const v of reverse?[van,sedan]:[sedan,van])assert.equal(cars.jc.routeFor(v).length,v.kind==='sedan'?1:2);
 }
});

const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
for(const tier of [1,3])test('TRJAMD T'+tier+' b14 t0 pins reach mapped e660 alive with absolute safety',()=>{
 const result=spawnSync(process.execPath,['--import',fileURLToPath(new URL('./register.mjs',import.meta.url)),fileURLToPath(new URL('./fixtures/trjamd/pin_probe.mjs',import.meta.url)),String(tier)],{cwd:fileURLToPath(new URL('../../',import.meta.url)),encoding:'utf8',timeout:180000,maxBuffer:1024*1024});
 process.stdout.write(result.stdout||'');
 assert.equal(result.signal,null,'pin replay must complete without a timeout');
 assert.equal(result.status,0,result.stderr||'pin safety/progress assertion failed');
});
