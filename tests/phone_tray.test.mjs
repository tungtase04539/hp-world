import test from 'node:test';
import assert from 'node:assert/strict';
import {phoneLayout,appDetent,normalizeDetent,stepDetent,settleDetent,phoneInputBlocked,traySize,trayCameraOffset} from '../js/phone/tray-state.js';

test('touch phones use both orientations; tablets and every non-touch size keep panels',()=>{
  for(const [width,height,expected] of [[390,844,'portrait'],[430,932,'portrait'],[844,390,'landscape'],[932,430,'landscape'],[820,1180,'tablet'],[1180,820,'tablet'],[600,800,'tablet']]){
    assert.equal(phoneLayout({touch:true,width,height}),expected);
    assert.equal(phoneLayout({touch:false,width,height}),'desktop');
  }
});
test('every moving app opens half/narrow and every management app full/wide',()=>{
  for(const id of [null,'maps','quests','messages','friends','activities','moto','chat'])assert.equal(appDetent(id),'half',id);
  for(const id of ['settings','wallet','talents','club','home','quan','tour-stamps','guide','wardrobe'])assert.equal(appDetent(id),'full',id);
});
test('swipe down reduces detents then closes; it never changes the app route',()=>{
  assert.equal(stepDetent('full',-1,'portrait'),'half');assert.equal(stepDetent('half',-1,'portrait'),'peek');assert.equal(stepDetent('peek',-1,'portrait'),'closed');
  assert.equal(stepDetent('half',1,'portrait'),'full');assert.equal(stepDetent('full',1,'portrait'),'full');
  assert.equal(stepDetent('full',-1,'landscape'),'half');assert.equal(stepDetent('half',-1,'landscape'),'closed');
  assert.equal(normalizeDetent('peek','landscape'),'half');
  const gesture={layout:'portrait',detent:'half',width:390,height:844};
  assert.equal(settleDetent({...gesture,delta:-50}),'peek');assert.equal(settleDetent({...gesture,delta:2}),'half');
  assert.equal(settleDetent({...gesture,delta:-600}),'closed');assert.equal(settleDetent({...gesture,delta:400}),'full');
  assert.equal(settleDetent({...gesture,delta:15,velocity:.8}),'full');
});
test('only full/wide touch phone blocks movement; desktop and tablet behaviour stays unchanged',()=>{
  for(const layout of ['portrait','landscape','tablet','desktop'])for(const detent of ['closed','peek','half','full'])assert.equal(phoneInputBlocked(layout,detent),['portrait','landscape'].includes(layout)&&detent==='full');
});
test('tray geometry respects top safe area and leaves city visible; projection centres in the visible city',()=>{
  assert.equal(traySize('portrait','full',430,932,{top:59,bottom:34}),873);
  assert.equal(traySize('portrait','half',390,844),464.20000000000005);
  assert.ok(traySize('landscape','half',844,390,{right:59})<844*.6);
  assert.deepEqual(trayCameraOffset('portrait','half',464),{x:0,y:232});
  assert.deepEqual(trayCameraOffset('landscape','half',440),{x:220,y:0});
  assert.deepEqual(trayCameraOffset('desktop','half',440),{x:0,y:0});
  assert.deepEqual(trayCameraOffset('portrait','full',873),{x:0,y:0});
});
