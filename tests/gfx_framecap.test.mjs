import test from 'node:test';
import assert from 'node:assert/strict';
import { frameCap, initGfx2 } from '../js/gfx/index.js';
import { loadGraphicsSettings } from '../js/graphics_settings.js';
test('X0d phone auto is 60; only battery/explicit 30 drops it',()=>{
 for(const id of ['T3','T2','T2M','T1','T0'])for(const isMobile of [false,true]){
  const ctx={isMobile,profile:id,refreshHz:144};assert.equal(frameCap({fps:'auto'},ctx),60);assert.equal(frameCap({fps:'30'},ctx),30);assert.equal(frameCap({fps:'120',battery:true},ctx),30);assert.equal(frameCap({fps:'120'},ctx),!isMobile&&['T3','T2'].includes(id)?120:60);
 }
});
test('X0d off is inert, and the base expression treats a saved 120 like 60',()=>{
 for(const search of ['', '?gfx2=0']){const g=initGfx2({params:new URLSearchParams(search)}),hp={gfx:{stats:{}}};g.install({hp});assert.equal(g.core,false);assert.deepEqual(Object.keys(hp.gfx),['stats']);const base={test:1};assert.equal(g.rendererOpts(base),base);assert.equal(g.canvasPixelRatio(1.25),1.25);g.frameBegin();g.frameEnd();}
 const prior=globalThis.localStorage;globalThis.localStorage={getItem:()=>JSON.stringify({fps:'120'})};try{const graphics=loadGraphicsSettings();assert.equal(graphics.fps,'120');for(const isMobile of [true,false])assert.equal(graphics.battery||graphics.fps==='30'||(graphics.fps==='auto'&&isMobile)?30:60,60);}finally{globalThis.localStorage=prior;}
});
test('X0d installs seven keys without replacing X0b; pool pin does not resize renderer',()=>{
 const prior={innerWidth:globalThis.innerWidth,innerHeight:globalThis.innerHeight,devicePixelRatio:globalThis.devicePixelRatio};Object.assign(globalThis,{innerWidth:640,innerHeight:360,devicePixelRatio:1});
 try {
  const g=initGfx2({params:new URLSearchParams('gfx2=core&qaProfile=T1&aq=0'),device:{TIER:1,IS_MOBILE:false,SOFTWARE_GL:true},graphics:{fps:'auto'}});
  let resizeCalls=0,ratio=1; const renderer={getPixelRatio:()=>ratio,setPixelRatio:r=>{ratio=r;resizeCalls++;},info:{programs:[]}};
  const composer={_pixelRatio:1,setPixelRatio(){resizeCalls++;},setSize(){resizeCalls++;}},stats={},hp={gfx:{stats}},original=hp.gfx;
  const pass=g.createFinalPass(),material={uniforms:{}};
  g.install({renderer,composer,scenePass:{aoEnabled:false,copyMat:material},finalPass:pass,hp});
  assert.equal(hp.gfx,original);assert.equal(hp.gfx.stats,stats);assert.deepEqual(Object.keys(hp.gfx).sort(),['dynres','flags','governor','lut','pipeline','profile','stats','warmup']);
  assert.equal(hp.gfx.profile.id,'T1');const before=resizeCalls;hp.gfx.dynres.pin(.6);assert.equal(resizeCalls,before);assert.equal(hp.gfx.dynres.scale,.6);
  assert.equal(hp.gfx.pipeline.describe().frameCap,60);hp.gfx.lut.dispose();pass.dispose();
 } finally {Object.assign(globalThis,prior);}
});
test('X0d inactive initialization never consumes recovery or storage',()=>{
 let recoveries=0;const g=initGfx2({params:new URLSearchParams('gfx2=0'),bootLite(){recoveries++;throw Error('must not recover');}});
 assert.equal(g.core,false);assert.equal(recoveries,0);
});
