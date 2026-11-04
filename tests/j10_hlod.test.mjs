import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {register} from 'node:module';
register('../tools/cityx_node_loader.mjs',import.meta.url);
const {createCityxHandoff,CITYX_MASK}=await import('../js/cityx_handoff.js');
const index=(x,z)=>((z-CITYX_MASK.z)*CITYX_MASK.width+x-CITYX_MASK.x)*4;
const byte=(h,x=0,z=4)=>h.uniform.value.image.data[index(x,z)];

test('TIER 2 transfers ownership over 500..700 m instead of exposing a whole cell at selection',()=>{
  const h=createCityxHandoff();
  try{
    assert.equal(typeof h.setView,'function','handoff needs the actual rendered camera');
    h.setView({x:225,z:1000},2);h.add('0,4');h.update(.45);
    for(const [d,expected] of [[800,0],[725,0],[700,0],[675,11],[650,40],[625,81],[600,128],[575,174],[550,215],[525,244],[500,255],[0,255]]){
      h.setView({x:225,z:1800-d},2);h.update(0);
      assert.equal(byte(h),expected,`distance ${d} m; camera movement must update an already settled cell`);
    }
    for(const d of [500,525,550,575,600,625,650,675,700,725]){
      h.setView({x:225,z:1800-d},2);h.update(0);const away=byte(h);
      h.setView({x:225,z:1800-d},2);h.update(0);assert.equal(byte(h),away,'no direction-dependent pop or clock-driven drift');
    }
  }finally{h.dispose();}
});

test('diagonal and negative cells use distance to cell bounds, not the centre or world origin',()=>{
  const h=createCityxHandoff();
  try{
    h.add('-2,-1');h.setView({x:30,z:360},2);h.update(.45);
    // (-450,0) is the nearest corner: sqrt(480^2 + 360^2) = 600 m.
    assert.equal(byte(h,-2,-1),128);
    h.setView({x:-600,z:-200},2);h.update(0);assert.equal(byte(h,-2,-1),255);
  }finally{h.dispose();}
});

test('distance coverage multiplies the existing publish/retire fade without delaying resource disposal',()=>{
  const h=createCityxHandoff();let removed=0;
  try{
    h.setView({x:225,z:1200},2);h.add('0,4');h.update(.225);assert.equal(byte(h),64);
    h.update(.225);assert.equal(byte(h),128);
    h.remove('0,4',()=>{assert.equal(byte(h),0,'HLOD ownership is restored before removal');removed++;});
    h.update(.225);assert.equal(byte(h),64);assert.equal(removed,0);
    h.add('0,4');h.update(.225);assert.equal(byte(h),128);assert.equal(removed,0);
    h.remove('0,4',()=>removed++);h.update(.45);assert.equal(byte(h),0);assert.equal(removed,1);
    assert.equal(h.stats().cells,0);
  }finally{h.dispose();}
});

test('a cell hidden by distance still completes retirement and reverses without a stale callback',()=>{
  const h=createCityxHandoff();let removed=0;
  try{
    h.setView({x:225,z:1000},2);h.add('0,4');h.update(.45);assert.equal(byte(h),0);
    h.remove('0,4',()=>removed++);h.update(.225);h.add('0,4');h.update(.225);
    assert.equal(removed,0);assert.equal(byte(h),0);
    h.setView({x:225,z:1300},2);h.update(0);assert.equal(byte(h),255);
    h.setView({x:225,z:1000},2);h.remove('0,4',()=>removed++);h.update(.45);
    assert.equal(removed,1);assert.equal(h.stats().cells,0);assert.equal(byte(h),0);
  }finally{h.dispose();}
});

test('other tiers and handoffs without a view keep their established ownership and allocation',()=>{
  for(const tier of [null,0,1,3]){
    const h=createCityxHandoff();
    try{
      const texture=h.uniform.value,data=texture.image.data;
      if(tier!==null)h.setView({x:225,z:1000},tier);
      h.add('0,4');h.update(.225);assert.equal(byte(h),128);
      h.update(.225);assert.equal(byte(h),255);
      assert.equal(data.byteLength,15*11*4);assert.equal(h.uniform.value,texture);
      h.forget('0,4');assert.equal(byte(h),0);
    }finally{h.dispose();}
  }
});

test('HLOD supplies the render camera but keeps detail fully visible until its proxy is ready, without importing CITYX',async()=>{
  const base=new URL('../js/horizon_city.js',import.meta.url);
  let source=await fs.readFile(base,'utf8');
  assert.doesNotMatch(source,/import[^\n]*from ['"]\.\/cityx/,'flag-off must not gain a CITYX import');
  source=source.replace("import { TIER } from './device.js';",'const TIER=2;')
    .replace("import { ASSET_SRC, ASSETS_SHA } from './assets.js';","const ASSET_SRC='local', ASSETS_SHA='test';")
    .replaceAll("from 'three'",`from '${new URL('../lib/three.module.js',import.meta.url).href}'`)
    .replaceAll("from './horizon_policy.js'",`from '${new URL('../js/horizon_policy.js',import.meta.url).href}'`)
    .replaceAll("from './horizon_silhouette.js'",`from '${new URL('../js/horizon_silhouette.js',import.meta.url).href}'`)
    .replaceAll('import.meta.url',JSON.stringify(base.href));
  const {createHorizonCity}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  const {Scene}=await import('../lib/three.module.js');
  const city=createHorizonCity(new Scene(),{}),seen=[],position={x:400,y:3.6,z:1200};
  city.setCityxHandoff({setView:(p,tier)=>seen.push({p,tier})});city.update({position});
  assert.deepEqual(seen,[{p:position,tier:-1}],'no proxy yet (startup or failed start): detail must not fade to nothing');
  city.setCityxHandoff(null);city.update({position});assert.equal(seen.length,1);
  const previous=globalThis.location;
  try{
    globalThis.location={search:'?hlod=0'};
    const {createHorizonCity:disabled}=await import('data:text/javascript;base64,'+Buffer.from(source+'\n// disabled fixture').toString('base64'));
    const noHlod=disabled(new Scene(),{}),handoff=createCityxHandoff();
    try{
      noHlod.setCityxHandoff(handoff);noHlod.update({position:{x:225,y:3.6,z:1000}});
      handoff.add('0,4');handoff.update(.45);assert.equal(byte(handoff),255,'hlod=0 must not fade detail into missing proxies');
    }finally{handoff.dispose();}
  }finally{if(previous===undefined)delete globalThis.location;else globalThis.location=previous;}
});
