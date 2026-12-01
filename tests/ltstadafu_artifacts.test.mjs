await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {gunzipSync}=await import('node:zlib');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const read=file=>readFileSync(new URL('../'+file,import.meta.url));
const {beforeHvt1Bridges}=await import('./hvt1_oracles.mjs'); // HVT1: reviewed bridge-only source recovery.
const {beforeHvtlamp}=await import('./hvtlamp1_oracles.mjs'); // HVTLAMP1R: lamp-only changes cannot alter road data.
const {beforeRoadclear3}=await import('../tools/qa/roadclear/roadclear3_provenance.mjs'); // ROADCLEAR3 A: exact seam-source undo.

test('LTSTADaFU CITYX refresh pins actual sources without changing any traffic payload',async()=>{
  const {beforeHvtlamp}=await import('./hvtlamp1_oracles.mjs'); // Also used by CIFIX77's verbatim replay.
  const {beforeRoadclear3}=await import('../tools/qa/roadclear/roadclear3_provenance.mjs'); // ROADCLEAR3: included in that exact replay.
  const {beforeLOWEND2}=await import('../tools/qa/lowend2/oracles.mjs'); // LOWEND2 A3: pin the original terrain producer before validating the same traffic payload.
  const data=JSON.parse(gunzipSync(read('content/cityx/traffic.json.gz')));
  const {provenance,...payload}=data;
  assert.equal(sha(JSON.stringify(payload)),'eb9a01e1003330cb5e117aa8185313143555a8e52ddde420a5fe417033f50a5c');
  assert.ok(provenance.sources.some(row=>row.file==='js/bridges.js'));
  for(const row of provenance.sources){const source=beforeLOWEND2(read(row.file).toString().replace(/\r\n?/g,'\n'),row.file);assert.equal(row.sha256,sha(row.file==='js/bridges.js'?beforeHvtlamp(source):beforeRoadclear3(source,row.file)),row.file);}
  // HVTLAMP1R: after exact old-source recovery above, validate the unchanged
  // traffic payload against current bytes without editing generated road data.
  provenance.sources.find(row=>row.file==='js/bridges.js').sha256=sha(read('js/bridges.js'));
  provenance.sources.find(row=>row.file==='js/roadnet.js').sha256=sha(read('js/roadnet.js')); // ROADCLEAR3: old source is proven above; traffic payload remains byte-identical.
  provenance.sources.find(row=>row.file==='js/terrain.js').sha256=sha(read('js/terrain.js'));
  // ROADCLEAR3 A mandates new seam surfaces. Validate this immutable traffic
  // artifact against its exact old roadnet producer after proving source undo.
  const {legacyCityxTraffic}=await import('../tools/qa/roadclear/roadclear3_legacy_capture.mjs');
  const {validateCityxTraffic}=await legacyCityxTraffic();
  assert.equal(validateCityxTraffic(data),data);
});

test('LTSTADaFU both ring descriptors retain and validate the affected source inventory',()=>{
  for(const quadrant of ['ne','sw']){
    const index=JSON.parse(read('content/cityx/ring_a/'+quadrant+'/sector.json'));
    for(const file of ['js/bridges.js','js/roadmarks.js','js/roadnet.js'])assert.ok(index.sources.toolShas[file],quadrant+': missing '+file);
    for(const [file,pin]of Object.entries(index.sources.toolShas).filter(([f])=>['js/bridges.js','js/roadmarks.js','js/roadnet.js'].includes(f))){const source=read(file).toString().replace(/\r\n?/g,'\n');assert.equal(pin,sha(file==='js/bridges.js'?beforeHvt1Bridges(beforeHvtlamp(source)):beforeRoadclear3(source,file)),quadrant+': '+file);}
  }
});

test('LTSTADaFU art preserves every terrace, seat, zone and suppression descriptor',async()=>{
  const m=await import('../js/lm/svd_lachtray.js');
  const LT=(t,o)=>[478+.7586*t+.6518*o,624+.6518*t-.7586*o],th=Math.atan2(-.6518,.7586);
  const oldSuppression={names:['dl_svd_khandai150','dl_svd_khandai240'],circles:[150,240].flatMap(t=>{const[x,z]=LT(t+27,26);return [-18,0,18].map(d=>[x+d*Math.cos(th),z-d*Math.sin(th),10]);})};
  const descriptors={zones:m.default.zones,seats:m.seats,terraces:m.terraces,suppress:oldSuppression};
  const[x,z]=LT(188,9);
  assert.deepEqual({...m.suppress,circles:m.suppress.circles.slice(0,10)},{names:[...oldSuppression.names,'dl_svd_cong'],circles:[...oldSuppression.circles,...[-13,13,-19,19].map(d=>[x+d*Math.cos(th),z-d*Math.sin(th),Math.abs(d)===13?1.6:1.1])]});
  // Rounded x64 Windows and arm64 Mac descriptors share this pin.
  assert.equal(sha(JSON.stringify(descriptors,(k,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v)),'210745fd2d03ddf66e0649936ba91be5a87a1dd042168c7c6608f68f150bc03b');
});

test('LTSTADaFUFU finite imports include the stadium without exposing off integration',async()=>{
  const {fileURLToPath}=await import('node:url');
  const {offGraph,checkOffIsolation}=await import('../tools/qa/i1_offgraph.mjs');
  const {LM_MODULES}=await import('../js/lm/registry.js');
  const graph=offGraph(fileURLToPath(new URL('../',import.meta.url)));
  assert.deepEqual(graph.unknown,[]);assert.deepEqual(graph.missing,[]);
  assert.deepEqual(graph.gated.filter(row=>!row.ok),[]);
  // CVHFLAG1: finite reachability includes the QA ON branch as well as default OFF.
  const targets=[...new Set([...Object.values(LM_MODULES).filter(Boolean),'viettiep.js','cvhkhu.js','_dummy.js','_dummy2.js'])].map(f=>'js/lm/'+f).sort();
  const edges=graph.frozen.filter(row=>row.file==='js/lm/index.js'||row.file==='js/lm/idle_build.js');
  assert.equal(edges.length,3,'all reviewed landmark imports remain finite');
  assert.deepEqual([...edges.find(row=>row.file==='js/lm/index.js').targets].sort(),targets);
  assert.deepEqual([...edges.find(row=>row.expression.startsWith('await moduleURL')).targets].sort(),[...targets,'js/lm/index.js','js/lm/kit.js','js/terrain.js'].sort());
  assert.ok(graph.has('js/lm/svd_lachtray.js'));
  assert.equal(checkOffIsolation(graph,['js/v2/integration/boot.js']).ok,true);
  assert.equal(checkOffIsolation(graph,['js/main.js']).ok,false);
});

test('LTSTADaFUFU night fill stays on the tread edge and seats retain separate day/night controls',async()=>{
  const create=document.createElement,canvases=[];
  // Observe the actual canvas paint operations; the shared Node shim does not
  // rasterise and its getImageData buffer cannot certify an emissive mask.
  document.createElement=function(...args){
    const canvas=create.apply(this,args),get=canvas.getContext;
    if(args[0]==='canvas'){
      const fills=[];canvases.push({canvas,fills});
      canvas.getContext=function(...params){
        const context=get.apply(this,params);
        return new Proxy(context,{get(target,key){
          if(key==='fillRect')return (x,y,w,h)=>fills.push({colour:target.fillStyle,x,y,w,h});
          const value=Reflect.get(target,key);return typeof value==='function'?value.bind(target):value;
        },set(target,key,value){target[key]=value;return true;}});
      };
    }
    return canvas;
  };
  let built;
  try{
    const {default:stadium}=await import('../js/lm/svd_lachtray.js?edge-regression');
    const {makeCtx,TARGETS}=await import('../js/lm/index.js');
    const {groundHeightNoDeck}=await import('../js/terrain.js');
    built=makeCtx('svd_lachtray',TARGETS.svd_lachtray,{world:{lmMasses:[],facadeMats:[]},LAND_H:2,groundHeightNoDeck},null);
    stadium.build(built.k);
  }finally{document.createElement=create;}
  const custom=built.pend.builders[0].custom,seats=custom.get('stadium_seats').m;
  assert.ok(seats.emissive.r>0&&seats.emissive.r<=new built.k.THREE.Color(0x606060).r,'soft night seats');
  assert.equal(seats.color.getHex(),0xffffff,'daylight lift is baked in the palette, not in a >1 material colour');
  const lifted=canvases.flatMap(c=>c.fills||[]).map(f=>String(f.colour).toLowerCase());
  assert.ok(lifted.includes('#ff4439'),'seat palette lifted 15 %');
  const roof=custom.get('flat').m;
  assert.ok(roof.emissive.r>0&&roof.emissive.r<seats.emissive.r,'faint local roof fill');
  const edge=canvases.find(({canvas})=>canvas===custom.get('stadium_concrete').m.emissiveMap.image);
  assert.ok(edge,'concrete uses the authored emissive mask');
  const paintAt=y=>edge.fills.filter(r=>r.x<=8&&8<r.x+r.w&&r.y<=y&&y<r.y+r.h).at(-1)?.colour;
  for(let y=0;y<123;y++)assert.equal(new built.k.THREE.Color(paintAt(y)).getHex(),0,'unlit concrete at texel '+y);
  for(let y=123;y<128;y++)assert.notEqual(new built.k.THREE.Color(paintAt(y)).getHex(),0,'visible edge at texel '+y);
});

test('LTSTADaFU repeated builds register serializable night materials and keep lamps dark by day',async()=>{
  const {default:stadium}=await import('../js/lm/svd_lachtray.js');
  const {makeCtx,TARGETS}=await import('../js/lm/index.js');
  const {groundHeightNoDeck}=await import('../js/terrain.js');
  // Cached atlas materials must be registered for EACH world, including the
  // metadata-only worker plan followed by the actual geometry build.
  for(let run=0;run<2;run++){
    const world={lmMasses:[],facadeMats:[]};
    const {k,pend}=makeCtx('svd_lachtray',TARGETS.svd_lachtray,{world,LAND_H:2,groundHeightNoDeck},null);
    stadium.build(k);
    const custom=pend.builders[0].custom;
    for(const key of ['stadium_seats','stadium_concrete','stadium_lamps','flat']){
      const material=custom.get(key)?.m;assert.ok(material,key);
      assert.ok(world.facadeMats.includes(material),key+' missing night registration');
      assert.ok(material.emissive.getHex()>0,key+' has no night contribution');
      assert.equal(material.emissiveIntensity,0,key+' emits before the game night clock');
      const copy=material.clone();copy.map=null;copy.emissiveMap=null;
      const hydrated=new k.THREE.MaterialLoader().parse(copy.toJSON());
      assert.equal(hydrated.emissive.getHex(),material.emissive.getHex());
      assert.equal(hydrated.emissiveIntensity,0);copy.dispose();hydrated.dispose();
    }
    const lamps=custom.get('stadium_lamps').m;
    assert.equal(lamps.color.getHex(),0);
    assert.equal(lamps.blending,k.THREE.AdditiveBlending);
    assert.equal(lamps.depthWrite,false);
    assert.equal(pend.builders[0].bufs.get('stadium_lamps|core').i.length/3,24,'four lamp arrays plus crossed glow cards');
  }
});
