await import('../../../tests/net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:fs}=await import('node:fs');
const {gunzipSync}=await import('node:zlib');
const {cityxTrafficJSON,validateCityxTraffic}=await import('../../gen_cityx_traffic.mjs');
const {roadDeps}=await import('../../gen_cityx.mjs');
const {buildRoadNet}=await import('../../../js/roadnet.js');
const {OWNER_SIGNALS}=await import('../../../js/roadmarks.js');
const THREE=await import('three');
const {headVisibility}=await import('./visibility.mjs');
const artifact=process.env.TRSIGFUFU_ARTIFACT||new URL('../../../content/cityx/traffic.json.gz',import.meta.url);
const read=()=>JSON.parse(gunzipSync(fs.readFileSync(artifact)));

test('TRSIGFUFU serializes the reported x64/ARM pair identically, preserving Float32 bytes and timing',()=>{
  const data=read();assert.equal(data.core.serialisation.version,2);
  const arm={rad:26.71043655769337},x64={rad:26.710436557693374};
  assert.equal(cityxTrafficJSON(arm),'{"rad":26.7104365577}');
  assert.equal(cityxTrafficJSON(x64),cityxTrafficJSON(arm));
  const array=Array.from(Float32Array.of(26.71043655769337,451.8864440917969));
  const graph={nodes:[{x:1/3}],edges:[{xs:array,sourceArclength:[arm.rad]}]};
  const plan={off:1/3,C:72,walk:[[.1,.2]],coordination:{distance:x64.rad}};
  const wire=JSON.parse(cityxTrafficJSON({graph,plan}));
  assert.deepEqual(wire.graph.nodes,graph.nodes);
  assert.deepEqual(Buffer.from(Float32Array.from(wire.graph.edges[0].xs).buffer),Buffer.from(Float32Array.from(array).buffer));
  assert.deepEqual(wire.plan,{...plan,coordination:{distance:26.7104365577}});
  assert.equal(JSON.stringify(data),cityxTrafficJSON(data));
  const changed=structuredClone(data);changed.core.junctions[0].rad+=.000000000001;
  assert.throws(()=>validateCityxTraffic(changed),/noncanonical float/);
});

test('TRSIGFUFU pins the cloned CITYX 26 / live 29 signal gap to the three owner junctions',()=>{
  const data=read(),{roads,deps}=roadDeps();
  const live=buildRoadNet(roads,{...deps,OWNER_SIGNALS});
  const frozen=data.core.junctions.filter(j=>j.signal),signals=live.junctions.filter(j=>j.signal);
  assert.equal(frozen.length,26);assert.equal(signals.length,29);
  const extra=signals.filter(j=>!frozen.some(q=>Math.hypot(j.x-q.x,j.z-q.z)<.001));
  assert.equal(extra.length,3);
  for(const [x,z]of OWNER_SIGNALS)assert.ok(extra.some(j=>Math.hypot(j.x-x,j.z-z)<.1));
  assert.equal(Object.getOwnPropertyDescriptor(deps.OSM_SIGNALS,'owner').enumerable,false);
  assert.equal(structuredClone(deps.OSM_SIGNALS).owner,undefined);
});

test('TRSIGFUFU environmental sightlines report an occluded upper head and a clear repeater',()=>{
  const scene=new THREE.Scene(),lamps=new THREE.InstancedMesh(new THREE.CircleGeometry(1),new THREE.MeshBasicMaterial(),38);
  lamps.name='traffic_signal_lamps';lamps.userData.signals=[{entry:42}];
  const matrix=new THREE.Matrix4().makeScale(0,0,1);
  for(let k=0;k<38;k++)lamps.setMatrixAt(k,matrix);
  for(const [slot,y]of [[2,5],[5,2.75]]){
    matrix.makeScale(.105,.105,.105);matrix.setPosition(0,y,0);lamps.setMatrixAt(slot,matrix);
  }
  scene.add(lamps);
  const saved=window.__hp;window.__hp={THREE,scene};
  try {
    const pose={eye:[0,1.5,-12],entry:42};
    assert.deepEqual(headVisibility(pose).map(h=>h.visible),[5,5]);
    const canopy=new THREE.Mesh(new THREE.BoxGeometry(2,1,1),new THREE.MeshBasicMaterial());
    canopy.position.set(0,3.25,-6);canopy.name='qa_canopy';scene.add(canopy);
    const blocked=headVisibility(pose);
    assert.deepEqual(blocked.map(h=>h.visible),[0,5]);
    assert.equal(blocked[0].samples[0].blocker.name,'qa_canopy');
    canopy.visible=false;
    assert.deepEqual(headVisibility(pose).map(h=>h.visible),[5,5]);
  } finally {window.__hp=saved;}
});
