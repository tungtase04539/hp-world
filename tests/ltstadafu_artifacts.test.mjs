await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {gunzipSync}=await import('node:zlib');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const read=file=>readFileSync(new URL('../'+file,import.meta.url));

test('LTSTADaFU CITYX refresh pins actual sources without changing any traffic payload',async()=>{
  const data=JSON.parse(gunzipSync(read('content/cityx/traffic.json.gz')));
  const {provenance,...payload}=data;
  assert.equal(sha(JSON.stringify(payload)),'476a195a646be671bea0c2b7d5d6933618950a45666582b0d2caa27a8d7dc7b5');
  assert.ok(provenance.sources.some(row=>row.file==='js/bridges.js'));
  for(const row of provenance.sources)assert.equal(row.sha256,sha(read(row.file).toString().replace(/\r\n?/g,'\n')),row.file);
  const {validateCityxTraffic}=await import('../tools/gen_cityx_traffic.mjs');
  assert.equal(validateCityxTraffic(data),data);
});

test('LTSTADaFU both ring descriptors retain and validate the affected source inventory',()=>{
  for(const quadrant of ['ne','sw']){
    const index=JSON.parse(read('content/cityx/ring_a/'+quadrant+'/sector.json'));
    for(const file of ['js/bridges.js','js/roadmarks.js','js/roadnet.js'])assert.ok(index.sources.toolShas[file],quadrant+': missing '+file);
    for(const [file,pin]of Object.entries(index.sources.toolShas).filter(([f])=>['js/bridges.js','js/roadmarks.js','js/roadnet.js'].includes(f)))assert.equal(pin,sha(read(file).toString().replace(/\r\n?/g,'\n')),quadrant+': '+file);
  }
});

test('LTSTADaFU art preserves every terrace, seat, zone and suppression descriptor',async()=>{
  const m=await import('../js/lm/svd_lachtray.js');
  const descriptors={zones:m.default.zones,seats:m.seats,terraces:m.terraces,suppress:m.suppress};
  assert.equal(sha(JSON.stringify(descriptors,(k,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v)),'210745fd2d03ddf66e0649936ba91be5a87a1dd042168c7c6608f68f150bc03b');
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
    for(const key of ['stadium_seats','stadium_concrete','stadium_lamps']){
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
