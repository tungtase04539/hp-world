import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initGfx2 } from '../js/gfx/index.js';

test('absent/zero gfx2 hooks are inert before device, recovery or storage access', async t => {
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('storage read while off');}});
  t.after(()=>{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage;});
  const device=new Proxy({}, {get(){throw Error('device read while off');}});
  for(const search of ['', 'gfx2=0']) {
    const g=initGfx2({params:new URLSearchParams(search),device,graphics:device,bootLite:()=>{throw Error('recovery read while off');}});
    assert.equal(g.core,false);assert.equal(g.profile,null);
    const base={untouched:true};
    for(const name of ['rendererOpts','sceneOpts','createFinalPass','canvasPixelRatio'])assert.equal(g[name](base),base);
    assert.equal(g.frameCap({},144,60),60);
    const hp={gfx:{owner:'X0b'}};
    g.install({hp});g.resize();g.frameBegin(0);g.look({},{});g.frameEnd();await g.warm();
    assert.deepEqual(hp,{gfx:{owner:'X0b'}});
  }
});
test('the main hook inventory is explicit and FPS120 is offered only by eligible core install', () => {
  const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
  assert.deepEqual([...new Set([...main.matchAll(/_gfx\.([A-Za-z]+)/g)].map(m=>m[1]))].sort(),
    ['core','canvasPixelRatio','sceneOpts','profile','createFinalPass','resize','frameCap','frameBegin','look','frameEnd','install','warm'].sort());
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const select=html.match(/<select[^>]*data-graphics="fps"[^>]*>([\s\S]*?)<\/select>/)[1];
  assert.deepEqual([...select.matchAll(/value="([^"]+)"/g)].map(m=>m[1]),['auto','30','60']);
});
