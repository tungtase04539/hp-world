import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const shots = JSON.parse(fs.readFileSync(new URL('../content/tour/intros.json', import.meta.url)));
const source = fs.readFileSync(new URL('../js/tour-camera.js', import.meta.url), 'utf8');
test('catalog covers every tour landmark with finite 3–5 second paths', () => {
  assert.deepEqual(Object.keys(shots).sort(), ['opera','quanhoa','lechan','lake','market','port','opera#finale'].sort());
  for (const shot of Object.values(shots)) {
    assert.ok(shot.seconds >= 3 && shot.seconds <= 5);
    assert.ok(shot.frames.length >= 2);
    for (const f of shot.frames) for (const key of ['pos','look']) {
      assert.equal(f[key].length, 3); assert.ok(f[key].every(Number.isFinite));
    }
  }
});
test('queue, account isolation, force, skip, cleanup and camera restoration', async () => {
  const events = new EventTarget(), stored = new Map(), classes = new Set(), done = [];
  const element = () => ({ hidden:false, append(){}, remove(){}, focus(){}, className:'' });
  globalThis.document = { createElement:element, head:{append(){}}, body:{append(){},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)}},activeElement:element() };
  globalThis.window = events; window.matchMedia = () => ({matches:false});
  globalThis.localStorage = {getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v)};
  globalThis.fetch = async () => ({ok:true,json:async()=>shots});
  globalThis.CustomEvent = class extends Event { constructor(type, init){super(type);this.detail=init.detail;} };
  // Replace only the translation import to keep this lifecycle test independent of the game DOM.
  const isolated = source.replaceAll('import.meta.url', JSON.stringify(new URL('../js/tour-camera.js', import.meta.url).href)).replace("import { tx } from './i18n.js';",'const tx = o => o.en;');
  const {initTourCamera} = await import('data:text/javascript;base64,'+Buffer.from(isolated).toString('base64'));
  let owner='a', releases=0, callback, played;
  const vec = {clone:()=>({saved:true}),copy(v){assert.equal(v.saved,true);}};
  const cine = {active:false,play(frames,seconds,cb){this.active=true;played=frames;callback=cb;},update(){},stop(){this.active=false;}};
  const camera={position:vec,quaternion:vec};
  const api=initTourCamera({cine,camera,tier:1,releaseKeys:()=>releases++,account:()=>owner});
  events.addEventListener('hp3d:landmark-intro-done',e=>done.push(e.detail));
  const request=(id,force=false)=>events.dispatchEvent(new CustomEvent('hp3d:landmark-intro',{detail:{id,force}}));
  const tick=()=>new Promise(r=>setImmediate(r));
  request('opera');request('quanhoa');await tick();
  assert.equal(api.active,true);assert.equal(played[0],played[1]);assert.ok(classes.has('tour-camera'));
  callback();await tick();assert.equal(done[0].skipped,false);assert.equal(api.active,true);
  const skip=new Event('keydown',{cancelable:true});skip.code='Escape';events.dispatchEvent(skip);await tick();
  assert.deepEqual(done[1],{id:'quanhoa',skipped:true});assert.equal(api.active,false);assert.equal(classes.size,0);
  request('opera');await tick();assert.equal(api.active,false);assert.equal(done.at(-1).skipped,true);
  request('opera',true);await tick();assert.equal(api.active,true);callback();await tick();
  owner='b';request('opera');await tick();assert.equal(api.active,true);
  api.destroy();assert.equal(cine.active,false);assert.equal(classes.size,0);assert.ok(releases>=8);
});
