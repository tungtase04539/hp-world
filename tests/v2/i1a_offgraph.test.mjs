import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import * as shopSim from '../../js/shared/v2/shop_sim.js';
import {SHOP4_TEMPLATES,createShop4Scene} from '../../js/interior/shop4.js';
import {getV2Enabled} from '../../js/v2/registry.js';

const {SHOP_TYPE_META}=shopSim;
const text=path=>fs.readFileSync(new URL('../../'+path,import.meta.url),'utf8').replaceAll('\r\n','\n');
// Pin only exported definitions in I1a's shop_sim boundary. Function.toString
// would see ruleFunction's wrapper instead of the exported rule's body.
// Interior templates/geometry belong to other jobs and must remain free to evolve.
test('I1a R1 shop_sim exports preserve the off graph except the wage-cap constants',t=>{
 const capConstants=new Set(['JOB_DAILY_CAP_SOURCES','JOB_DAILY_CAP_QUEST_KEY']);
 const exports=text('js/shared/v2/shop_sim.js').split(/(?=^(?:export const |const |\/\/|\/\*\*))/m)
  .filter(part=>part.startsWith('export const ')).map(part=>[part.match(/^export const (\w+)/)[1],part.trim()])
  .filter(([name])=>!capConstants.has(name)).sort(([a],[b])=>a.localeCompare(b));
 assert.deepEqual(exports.map(([name])=>name),Object.keys(shopSim).filter(name=>!capConstants.has(name)).sort((a,b)=>a.localeCompare(b)));
 const sha=createHash('sha256').update(JSON.stringify(exports)).digest('hex');
 t.diagnostic('R1 owned shop_sim exports sha256='+sha);
 assert.equal(sha,'54c840ebe039798937f26b6f7689a7b80664bac0147d75bc100769eb3d911af6');
});
test('I1a R1 default interior shop consumer smoke: templates, counts, update, render and dispose',()=>{
 assert.match(text('js/interior/index.js'),/import \{createShop4Scene\} from '\.\/shop4\.js'/);
 assert.match(text('js/interior/shop4.js'),/import \{SHOP_TYPE_META\} from '\.\.\/shared\/v2\/shop_sim\.js'/);
 assert.equal(getV2Enabled(),false);
 for(const {template}of Object.values(SHOP_TYPE_META))assert.ok(SHOP4_TEMPLATES[template]);
 assert.ok(SHOP4_TEMPLATES.market,'fallback template');
 for(const shopType of [...Object.keys(SHOP_TYPE_META),'unknown',undefined])for(const tier of [0,1,2,3])for(const hour of [0,6,12,18]){
  const place={shopType,name:{vi:'Cửa hàng thử',en:'Test shop'},gameHour:()=>hour},view=createShop4Scene(place,tier);
  assert.ok(view.counts.calls>0&&view.counts.calls<=view.budget.calls);
  assert.ok(view.counts.triangles>0&&view.counts.triangles<=view.budget.triangles);
  view.update({people:Array.from({length:20},(_,i)=>({x:i,z:i%5})),place:{...place,sign:'Biển mới'}});
  assert.equal(view.scene.children.at(-1).count,48);
  assert.equal(view.scene.getObjectByName('shop4-sign').userData.text,'Biển mới');
  for(const [w,h]of [[360,640],[640,360],[960,300]]){
   let renders=0;view.render({getSize:v=>v.set(w,h),setRenderTarget:target=>assert.equal(target,null),render:(scene,camera)=>{renders++;assert.equal(scene,view.scene);assert.equal(camera,view.camera);}});
   assert.equal(renders,1);assert.equal(view.camera.aspect,w/h);
  }
  view.dispose();view.dispose();view.update({people:[{x:0,z:0}]});assert.equal(view.scene.children.length,0);
  view.render({render(){assert.fail('render after disposal');}});
 }
});
