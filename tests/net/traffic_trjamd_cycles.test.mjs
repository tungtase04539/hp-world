await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {buildRoadGraph,edgePoint}=await import('../../js/roadgraph.js');
const {createJunctionControl}=await import('../../js/traffic_control.js');
const {bodyOverlap}=await import('./fixtures/trjamd/harness.mjs');

function fixture(bend=false){
 const roads=[{c:'r',pts:[[-100,0],[0,0]]},{c:'r',pts:bend?[[0,0],[25,0],[25,40]]:[[0,0],[9.682467460632324,0]]},{c:'r',pts:[[0,-100],[0,0]]}];
 if(!bend)roads.push({c:'r',pts:[[9.682467460632324,0],[100,0]]});
 const graph=buildRoadGraph(roads),node=graph.nodes.find(n=>Math.abs(n.x)<.01&&Math.abs(n.z)<.01),point={};
 const arms=node.out.map(ref=>{const e=graph.edges[ref>>1];edgePoint(e,ref&1,0,point);return {c:'r',d:[point.tx,point.tz],O:[0,0],hw:e.hw,spec:{trim:3},ref};});
 const jc=createJunctionControl(graph,{junctions:[{x:0,z:0,rad:8.75,nSt:3,signal:false,arms}]}),approach=node.out.find(ref=>{const e=graph.edges[ref>>1];return graph.nodes[ref&1?e.a:e.b].x< -99;})^1;
 const first=node.out.find(ref=>{const e=graph.edges[ref>>1];return graph.nodes[ref&1?e.a:e.b].x>0;}),c=jc.controls.get(approach),p={};edgePoint(graph.edges[approach>>1],approach&1,c.stop-1.75,p);
 const a={type:'bike',kind:'scooter',audioId:1,e:approach>>1,dir:approach&1,s:c.stop-1.75,x:p.x,z:p.z+1.375,h:Math.PI/2,latCur:1.375,lat01:.5,lane:0,v:0,lim:8,rb:6.66,next:{e:first>>1,dir:first&1,cos:1}};
 return {graph,jc,a,first,c};
}

test('TRJAMD an occupied turning prefix blocks at the existing upstream line',()=>{
 const {graph,jc,a,first,c}=fixture(),b={type:'bike',kind:'scooter',audioId:2,e:first>>1,dir:first&1,s:6.1,x:6.1,z:1.375,h:Math.PI/2,latCur:1.375,lane:0,v:0,prevRb:6};
 assert.equal(bodyOverlap(a,b),false,'initial fixture bodies are disjoint');
 jc.prepare([a,b],0);assert.equal(jc.exitRoom(a).ok,true,'the existing scalar capacity test really accepts');
 assert.ok(Number.isFinite(jc.limit(a,0)),'physical prefix occupancy must prevent the grant');
 assert.equal(a.pathBlocker,b);assert.equal(jc.pending.has(a),false);assert.ok(a.stopAt<c.stop);
 b.s=graph.edges[b.e].L+10;b.e=jc.routeFor(a).at(-1).ref>>1;b.x=30;
 jc.prepare([a,b],1);assert.equal(jc.limit(a,1),Infinity,'clearing the body restores normal admission');
});

test('TRJAMD opposing future bend bands prevent the later entry',()=>{
 const {graph,jc,a,first}=fixture(true);a.type='car';a.kind='sedan';a.s-=1.2;
 const b={type:'car',kind:'sedan',audioId:2,e:first>>1,dir:(first&1)^1,s:10,latCur:1.375,lane:0,v:1,prevRb:6};
 const p={};edgePoint(graph.edges[b.e],b.dir,b.s,p);Object.assign(b,{x:p.x-p.tz*b.latCur,z:p.z+p.tx*b.latCur,h:Math.atan2(p.tx,p.tz)});
 assert.equal(bodyOverlap(a,b),false);jc.prepare([a,b],0);assert.equal(jc.exitRoom(a).ok,true);
 assert.ok(Number.isFinite(jc.limit(a,0)),'the opposing bend cannot be entered while its conflicting band is occupied');
 assert.equal(jc.pending.has(a),false);
});

test('TRJAMD opposing traffic past the bend is not serialized',()=>{
 const {graph,jc,a,first}=fixture(true);a.type='car';a.kind='sedan';a.s-=1.2;
 const e=graph.edges[first>>1],b={type:'car',kind:'sedan',audioId:2,e:first>>1,dir:(first&1)^1,s:e.L-5,latCur:1.375,lane:0,v:1,prevRb:6};
 const p={};edgePoint(e,b.dir,b.s,p);Object.assign(b,{x:p.x-p.tz*b.latCur,z:p.z+p.tx*b.latCur,h:Math.atan2(p.tx,p.tz)});
 jc.prepare([a,b],0);assert.equal(jc.limit(a,0),Infinity,'nonintersecting remaining bands keep the ordinary grant');
 assert.equal(a.holdReason,null);
});

const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
for(const [tier,bubble]of [[1,10],[1,25],[3,25],[3,26]])test('TRJAMD T'+tier+' b'+bubble+' real admissions clear before 900 s with absolute safety',()=>{
 const result=spawnSync(process.execPath,['--import',fileURLToPath(new URL('./register.mjs',import.meta.url)),fileURLToPath(new URL('./fixtures/trjamd/cycle_probe.mjs',import.meta.url)),String(tier),String(bubble)],{cwd:fileURLToPath(new URL('../../',import.meta.url)),encoding:'utf8',timeout:180000,maxBuffer:1024*1024});
 process.stdout.write(result.stdout||'');
 assert.equal(result.signal,null,'real cycle replay must complete without timeout');
 assert.equal(result.status,0,result.stderr||'cycle progress/safety assertion failed');
});
