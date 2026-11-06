import test from 'node:test';
import assert from 'node:assert/strict';
import { frameCap, initGfx2 } from '../js/gfx/index.js';
import { loadGraphicsSettings } from '../js/graphics_settings.js';
import { SceneAOPass } from '../js/post.js';
import { Scene, PerspectiveCamera } from 'three';

test('core frame cap: battery/30 precede optional PC120; phone auto is 60', () => {
  for(const profile of ['T3','T2','T2M','T1','T0'])for(const isMobile of [false,true]) {
    const ctx={profile,isMobile,refreshHz:144};
    assert.equal(frameCap({fps:'120',battery:true},ctx),30);assert.equal(frameCap({fps:'30'},ctx),30);
    assert.equal(frameCap({fps:'auto'},ctx),60);assert.equal(frameCap({fps:'60'},ctx),60);
    assert.equal(frameCap({fps:'120'},ctx),!isMobile&&['T3','T2'].includes(profile)?120:60);
  }
});
test('off entry returns caller base objects untouched and saved 120 behaves like base60', () => {
  const params=new URLSearchParams('gfx2=0'),hp={gfx:{budget:'keep'}};
  const g=initGfx2({params,device:{},graphics:{}});assert.equal(g.core,false);assert.equal(g.grade,false);
  const base={};assert.equal(g.rendererOpts(base),base);assert.equal(g.canvasPixelRatio(1.25),1.25);assert.equal(g.sceneOpts(base),base);assert.equal(g.createFinalPass(base),base);
  g.install({hp});g.frameBegin(0);g.frameEnd();g.look({},{});assert.deepEqual(hp,{gfx:{budget:'keep'}});
  globalThis.localStorage={getItem:()=>JSON.stringify({fps:'120'})};
  const saved=loadGraphicsSettings();assert.equal(saved.fps,'120');
  for(const mobile of [true,false])assert.equal(saved.battery||saved.fps==='30'||(saved.fps==='auto'&&mobile)?30:60,60);
  delete globalThis.localStorage;
});

test('core install preserves X0b object/keys, output size and numeric scale', async t => {
  const saved={window:globalThis.window,document:globalThis.document,innerWidth:globalThis.innerWidth,innerHeight:globalThis.innerHeight,devicePixelRatio:globalThis.devicePixelRatio};
  Object.assign(globalThis,{document:{querySelector:()=>null},innerWidth:640,innerHeight:360,devicePixelRatio:2});
  globalThis.window={innerWidth:640,innerHeight:360,devicePixelRatio:2};
  t.after(()=>{Object.assign(globalThis,saved);if(saved.window===undefined)delete globalThis.window;});
  const device=Object.freeze({TIER:1,IS_MOBILE:false,IS_IOS:false,SOFTWARE_GL:false,GPU_NAME:'synthetic',GFX:{ao:false,aoSamples:8}});
  const g=initGfx2({params:new URLSearchParams('gfx2=core&qaProfile=T1&aq=0'),device,graphics:{fps:'auto'}});
  const scene=new Scene(),camera=new PerspectiveCamera(),scenePass=new SceneAOPass(scene,camera,g.sceneOpts()),finalPass=g.createFinalPass();
  let pr=1,target=null;
  const renderer={getPixelRatio:()=>pr,setPixelRatio:x=>{pr=x;},getRenderTarget:()=>target,setRenderTarget:x=>{target=x;},
    compileAsync:async()=>{},initTexture(){},info:{programs:[],memory:{textures:0,geometries:0}}};
  const composer={_pixelRatio:1,writeBuffer:{},setPixelRatio(x){this._pixelRatio=x;},setSize(w,h){scenePass.setSize(w*this._pixelRatio,h*this._pixelRatio);finalPass.setSize(w*this._pixelRatio,h*this._pixelRatio);}};
  const gfx={stats:{active:false},budget:{keep:true},bench:{keep:true},hud:{keep:true}},hp={gfx};
  g.install({renderer,scene,camera,scenePass,finalPass,composer,hp});
  const warmEntries=gfx.warmup.list().filter(x=>x.id.includes('.dynres.'));
  assert.equal(warmEntries.filter(x=>!x.profiles||x.profiles.includes('T1')).length,1);
  assert.equal(warmEntries.filter(x=>x.profiles?.includes('T3')).length,3);
  assert.equal(hp.gfx,gfx);assert.equal(gfx.budget.keep,true);
  assert.deepEqual(Object.keys(gfx).sort(),['stats','budget','bench','hud','flags','profile','dynres','pipeline','warmup','lut','governor'].sort());
  assert.equal(typeof gfx.dynres.scale,'number');assert.equal(gfx.profile.id,'T1');
  assert.equal(gfx.pipeline.describe().outputW,960);assert.equal(gfx.pipeline.describe().outputH,540);
  gfx.dynres.pin(.6);assert.equal(gfx.pipeline.describe().internalW,576);assert.equal(gfx.pipeline.describe().outputW,960);
  assert.equal(device.TIER,1);assert.equal(g.frameCap({fps:'auto'},120),60);
  await g.warm(renderer,camera,scenePass.sceneRT);
  for(const rt of gfx.pipeline.pool.targets)rt.dispose();for(const k of ['aoMat','blurMat','compMat','copyMat'])scenePass[k].dispose();
  finalPass.dispose();gfx.lut.driver.dispose();
});
