import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {SHOP_TYPE_META} from '../../js/shared/v2/shop_sim.js';
import {SHOP4_TEMPLATES,createShop4Scene} from '../../js/interior/shop4.js';
import {getV2Enabled} from '../../js/v2/registry.js';

// Opus R1: the default graph imports shop_sim only for SHOP_TYPE_META.
// Fixed BASE projection covers the entire scene consumer, including its
// fallback, language/sign update, people limit, mood, aspect and disposal.
test('I1a R1 default interior shop consumer is behavior-identical to dispatch BASE',t=>{
 const text=path=>fs.readFileSync(new URL('../../'+path,import.meta.url),'utf8');
 assert.match(text('js/interior/index.js'),/import \{createShop4Scene\} from '\.\/shop4\.js'/);
 assert.match(text('js/interior/shop4.js'),/import \{SHOP_TYPE_META\} from '\.\.\/shared\/v2\/shop_sim\.js'/);
 assert.equal(getV2Enabled(),false);
 const project=view=>({counts:view.counts,budget:view.budget,camera:[view.camera.aspect,...view.camera.position.toArray()],
  objects:view.scene.children.map(o=>({type:o.type,name:o.name,count:o.count??null,intensity:o.intensity??null,
   color:o.color?.toArray()??null,ground:o.groundColor?.toArray()??null,position:o.position.toArray(),scale:o.scale.toArray(),
   text:o.userData.text??null,matrix:o.instanceMatrix?Array.from(o.instanceMatrix.array):null,
   geometry:o.geometry?[o.geometry.attributes.position.count,o.geometry.index?.count??0]:null,
   material:o.material?{color:o.material.color?.toArray(),emissive:o.material.emissive?.toArray(),emissiveIntensity:o.material.emissiveIntensity,roughness:o.material.roughness}:null}))});
 const results={meta:SHOP_TYPE_META,templates:SHOP4_TEMPLATES,rows:[]};
 for(const shopType of [...Object.keys(SHOP_TYPE_META),'unknown',undefined])for(const tier of [0,1,2,3])for(const hour of [0,6,12,18]){
  const place={shopType,name:{vi:'Cửa hàng thử',en:'Test shop'},gameHour:()=>hour},view=createShop4Scene(place,tier);
  results.rows.push(project(view));
  view.update({people:Array.from({length:20},(_,i)=>({x:i,z:i%5})),place:{...place,sign:'Biển mới'}});
  assert.equal(view.scene.children.at(-1).count,48);
  for(const [w,h]of [[360,640],[640,360],[960,300]]){
   let renders=0;view.render({getSize:v=>v.set(w,h),setRenderTarget:target=>assert.equal(target,null),render:(scene,camera)=>{renders++;assert.equal(scene,view.scene);assert.equal(camera,view.camera);}});
   assert.equal(renders,1);results.rows.push(project(view));
  }
  view.dispose();view.dispose();view.update({people:[{x:0,z:0}]});assert.equal(view.scene.children.length,0);
  view.render({render(){assert.fail('render after disposal');}});
 }
 const sha=createHash('sha256').update(JSON.stringify(results)).digest('hex');t.diagnostic('R1 BASE consumer projection sha256='+sha);
 assert.equal(sha,'228895761f447376fac6ea8f34015e6711ccf24cca948282aeccec68a53530dd');
});
