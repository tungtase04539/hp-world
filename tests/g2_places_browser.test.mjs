import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {holdTransaction,transaction,chessMove} from '../tools/qa/g2_places_controls.mjs';

const source = fs.readFileSync(new URL('../tools/qa/g2_places_browser.mjs', import.meta.url), 'utf8');
const controls = fs.readFileSync(new URL('../tools/qa/g2_places_controls.mjs', import.meta.url), 'utf8');

test('G2 places browser harness targets the current activity and chess DOM', () => {
  for (const stale of ['.life-board button', 'Cần 1 · Mồi 5', 'Canh giật', 'Kéo dây']) {
    assert.doesNotMatch(source, new RegExp(stale.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  assert.match(controls, /\.xq-piece/);
  assert.match(controls, /\.xq-spot:not\(\[hidden\]\)/);
  assert.match(source, /\.a4-life-list \[data-coach="life\.checkin\.tab"\]/);
  assert.match(source, /data-coach="life\.fish\.cast"/);
  assert.match(controls, /closeActivity\(\)/);
  assert.match(controls, /closePhone\(\)/);
  assert.match(source, /name:'Bán',exact:true/);
  assert.match(source, /life_achievements.*garden_chess/);
  assert.match(source, /life2_receipts.*cast.*reel.*sell/);
  for(const contract of ['life2_rod_son','nearbyCasts','rod_id','gearshop','gear-hint'])assert.ok(source.includes(contract));
});

function fixture({status=200,timeout=false,downFails=false}={}) {
  const events=[];
  const response={url:()=>'/v1/life2',request:()=>({method:()=> 'POST',postDataJSON:()=>({action:'reel'})}),status:()=>status,json:async()=>({caught:true})};
  let resolve,reject;
  const pending=new Promise((yes,no)=>{resolve=yes;reject=no;});
  const page={
    waitForResponse(predicate){assert.equal(predicate(response),true);assert.equal(predicate({...response,request:()=>({method:()=> 'POST',postDataJSON:()=>({action:'poll'})})}),false);events.push('listen');return pending;},
    mouse:{move:async()=>events.push('move'),down:async()=>{events.push('down');setImmediate(()=>timeout?reject(new Error('timeout')):resolve(response));if(downFails)throw new Error('mouse down failed');},up:async()=>events.push('up')},
  };
  const locator={scrollIntoViewIfNeeded:async()=>{},boundingBox:async()=>({x:0,y:0,width:10,height:10}),click:async()=>{events.push('click');resolve(response);}};
  return {events,page,locator};
}
test('hold waits for the authoritative reel receipt before releasing the real mouse',async()=>{
  const f=fixture();assert.deepEqual(await holdTransaction(f.page,f.locator,'reel'),{caught:true});assert.deepEqual(f.events,['move','listen','down','up']);
});
for(const options of [{status:409},{timeout:true},{downFails:true}])test('hold releases mouse after '+JSON.stringify(options),async()=>{
  const f=fixture(options);await assert.rejects(holdTransaction(f.page,f.locator,'reel'));assert.equal(f.events.at(-1),'up');
});
test('click transaction arms receipt listener before activating the button',async()=>{
  const f=fixture();await transaction(f.page,f.locator,'reel');assert.deepEqual(f.events,['listen','click']);
});
test('chess move selects persistent piece and a visible legal destination',async()=>{
  const selectors=[];await chessMove({locator:s=>({click:async()=>selectors.push(s)})},54,45);assert.equal(selectors.length,2);assert.match(selectors[0],/data-square="54"/);assert.match(selectors[1],/xq-spot:not\(\[hidden\]\).*data-square="45".*:visible/);
});
