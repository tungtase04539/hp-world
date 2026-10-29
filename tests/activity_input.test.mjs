import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../js/ui3/activity-overlay.js',import.meta.url),'utf8');
const bind=new Function(source.slice(source.indexOf('export function bindActivityInput'),source.indexOf('let current=null')).replace('export function','function')+';return bindActivityInput;')();
const ev=(extra={})=>({button:0,pointerType:'touch',pointerId:1,clientX:10,clientY:10,preventDefault(){},...extra});
function fixture(options){let calls=0,held=false;const b={style:{},focus(){},setPointerCapture(){}};bind(b,()=>{calls++;held=true;},options==='hold'?{release:()=>held=false}:options);return {b,get calls(){return calls;},get held(){return held;}};}
test('ordinary buttons preserve touch/pen scroll, cancellation, disabled checks and single taps',()=>{
 for(const pointerType of ['touch','pen']){
  const f=fixture(),b=f.b;
  b.onpointerdown(ev({pointerType}));assert.equal(f.calls,0);
  b.onpointermove(ev({clientY:19}));b.onpointermove(ev());b.onpointerup(ev());b.onclick({detail:1});assert.equal(f.calls,0,'excursion beyond 8px remains a swipe even if pointer returns');
  b.onpointerdown(ev());b.onpointercancel(ev());b.onpointerup(ev());assert.equal(f.calls,0);
  b.onpointerdown(ev());b.onpointerup(ev({clientX:17}));b.onclick({detail:1});assert.equal(f.calls,1);
  b.onpointerdown(ev());b.disabled=true;b.onpointerup(ev());b.onclick({detail:0});assert.equal(f.calls,1);
  b.onpointerdown(ev());b.disabled=false;b.onpointerup(ev());assert.equal(f.calls,1,'disabled down cannot arm a later release');
 }
});
test('mouse responds immediately only to left button; keyboard/AT click still activates',()=>{
 const f=fixture(),b=f.b;
 for(const button of [1,2]){b.onpointerdown(ev({pointerType:'mouse',button}));b.onclick({detail:1});}assert.equal(f.calls,0);
 b.onpointerdown(ev({pointerType:'mouse'}));assert.equal(f.calls,1);b.onpointerup(ev());b.onclick({detail:1});assert.equal(f.calls,1);
 b.onclick({detail:0});assert.equal(f.calls,2);b.disabled=true;b.onpointerdown(ev({pointerType:'mouse'}));assert.equal(f.calls,2);
});
test('real-time controls explicitly activate touch on down',()=>{const f=fixture({immediate:true});f.b.onpointerdown(ev());assert.equal(f.calls,1);f.b.onpointerup(ev());f.b.onclick({detail:1});assert.equal(f.calls,1);});
test('holding kite/reel never restarts on a pointer click after long release, and keyboard releases on up/blur',async()=>{
 for(const delay of [90,510,1000]){
  const f=fixture('hold'),b=f.b;b.onpointerdown(ev());assert.equal(f.held,true);await new Promise(r=>setTimeout(r,delay));b.onpointerup(ev());b.onclick({detail:1});b.onclick({detail:0});assert.equal(f.held,false);assert.equal(f.calls,1);
  for(const key of [' ','Enter']){b.onkeydown(ev({key}));assert.equal(f.held,true);b.onkeydown(ev({key,repeat:true}));b.onkeyup(ev({key}));assert.equal(f.held,false);}
  b.onkeydown(ev({key:' '}));b.onblur();assert.equal(f.held,false);
  b.onpointerdown(ev());b.onpointercancel(ev());assert.equal(f.held,false);
 }
});
