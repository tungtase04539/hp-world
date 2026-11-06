import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import * as tea from '../../js/jobs4/food/tra_da.js';
import {mountPhuBep} from '../../js/jobs4/food/phu_bep.js';
import {createFoodPresentation} from '../../js/jobs4/food/presentation.js';
import {foodEnvironment} from './g4b_hud.test.mjs';
import {createFoodCatalog} from '../../js/shared/v2/jobs/food/catalog.js';
import {loadTables} from './harness.mjs';

const read=p=>JSON.parse(fs.readFileSync(new URL('../../'+p,import.meta.url)));
const look=read('content/v2/jobs_food_look.json'),tuning=read('content/v2/jobs_food.json');
const tables=loadTables(undefined,['economy','jobs','foods','recipes','shops']);
const catalog=createFoodCatalog({...tables,details:tuning,soFood:read('content/v2/so/am_thuc.json')});

test('G4c tea counter: upright cup is clear of props, framed in T-WORK, within every budget and fully disposed',()=>{
 assert.equal(typeof tea.createTraDaPresentation,'function');
 const unchanged=JSON.stringify(look);
 for(const profile of ['T3','T2','T2M','T1','T0'])for(const [width,height] of [[1280,720],[390,844],[844,390]]){
  const e=foodEnvironment(width,height),original=e.camera.position.clone();
  const p=tea.createTraDaPresentation({...e,look,profile});assert.equal(p.ok,true);
  p.setState({jobId:'tra_da',stationId:'rot_tra',accessibility:{reducedMotion:true}});
  p.setStation('rot_tra');const serving=p.addServing('tra_da','on');assert.notEqual(serving.ok,false);p.update(0);
  e.scene.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(0,2,0),new THREE.Vector3(0,-1,0));
  const hits=ray.intersectObject(p.object,true);assert.ok(hits.length);
  assert.equal(hits[0].object.userData.foodId,'tra_da','the cup must be above the counter and clear of the kettle/tub');
  let calls=0,triangles=0,disposals=0;const owned=new Set();
  p.object.traverse(o=>{if(o.isMesh){calls++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;owned.add(o.geometry);owned.add(o.material);}});
  assert.equal(p.budget.delta.calls,calls);assert.equal(p.budget.delta.triangles,triangles);assert.equal(p.budget.ok,true);
  for(const r of owned)r.addEventListener('dispose',()=>disposals++);
  const bounds=new THREE.Box3().setFromObject(hits[0].object),work=p.layout.work;
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
   const v=new THREE.Vector3(x,y,z).project(e.camera),px=(v.x+1)*width/2,py=(1-v.y)*height/2;
   assert.ok(px>=work.x&&px<=work.x+work.w&&py>=work.y&&py<=work.y+work.h,'cup fits the gesture region');
  }
  p.dispose();p.dispose();assert.equal(disposals,owned.size);assert.equal(e.scene.children.length,0);assert.deepEqual(e.camera.position,original);
  e.cleanup();assert.equal(e.counts.listeners,0);
 }
 assert.equal(JSON.stringify(look),unchanged,'the injected G4b look stays immutable');
 const e=foodEnvironment();e.renderer.info.render.calls=Math.floor(look.budgets.room.T0.calls*look.budgets.roomDesignTarget)-2;
 const rejected=tea.createTraDaPresentation({...e,look,profile:'T0'});
 assert.equal(rejected.ok,false,'the counter must also preserve the host room reserve');
 assert.equal(rejected.code,'food_budget_exceeded');assert.equal(e.scene.children.length,0);assert.equal(e.root.children.length,0);e.cleanup();assert.equal(e.counts.listeners,0);
});

test('G4c tea reply button opens the choices without choosing or emitting a fabricated reply',()=>{
 const e=foodEnvironment(),f=read('tests/v2/fixtures/g4c_tra_da.json').cases.find(c=>c.name==='perfect'),events=[];
 const p=createFoodPresentation({...e,look,profile:'T1'}),m=tea.mountTraDa({root:e.root,task:f.task,catalog,presentation:p,clock:e.clock,emit:v=>events.push(v)});
 const reply=f.events.find(v=>v.kind==='reply');
 for(const ev of f.events){if(ev===reply)break;e.setTime(ev.atMs);m.update(ev.atMs);e.onAction({kind:ev.kind,...ev.payload});}
 e.setTime(reply.atMs);m.update(reply.atMs);
 const button=e.root.querySelector('[data-food-control="R1"]');assert.equal(button.disabled,false);
 const count=events.length;button.click();assert.equal(e.doc.activeElement,e.root.querySelector('[data-food-reply]'));assert.equal(events.length,count);
 e.setTime(reply.atMs+1);m.update(reply.atMs+1);
 assert.equal(e.doc.activeElement===e.root.querySelector('[data-food-reply]'),true,'reply focus survives the next HUD update');assert.equal(events.length,count);
 const click=new Event('click');Object.defineProperty(click,'target',{value:e.doc.activeElement});e.root.dispatchEvent(click);
 assert.equal(events.at(-1).kind,'reply');assert.equal(e.doc.activeElement===e.root,true,'choosing a reply returns keyboard focus to the work surface');
 m.dispose();e.cleanup();assert.equal(e.counts.listeners,0);
});

test('G4c cooking gauge gives flame glyphs a short visible text label',()=>{
 const e=foodEnvironment(),f=read('tests/v2/fixtures/g4c_phu_bep.json').cases.find(c=>c.name==='perfect');
 const p=createFoodPresentation({...e,look,profile:'T1'}),m=mountPhuBep({root:e.root,task:f.task,catalog,presentation:p,clock:e.clock,emit:()=>{}});
 for(const ev of f.events){e.setTime(ev.atMs);m.update(ev.atMs);e.onAction({kind:ev.kind,...ev.payload});if(ev.kind==='heat')break;}
 assert.match(e.root.querySelector('.food-gauge-icons').textContent,/Lửa (nhỏ|vừa|to)/);
 m.dispose();e.cleanup();assert.equal(e.counts.listeners,0);
});
