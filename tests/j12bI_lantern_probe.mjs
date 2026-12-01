// Real WebGL material pixels through direct and HDR+bloom+FinalPass pipelines.
// Supply J12BI_MATERIAL_BASE for a comparison against a saved input snapshot.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {browserFixture} from './helpers/j12bH_browser.mjs';
const dest=process.env.J12BI_OUT||'/work/evidence/j12bI';fs.mkdirSync(dest,{recursive:true});
const f=await browserFixture({width:384,height:384}),base=process.env.J12BI_MATERIAL_BASE;
try{
  if(base){
    const source=fs.readFileSync(base,'utf8').replace("'./kite_design.js'","'/js/hobby/kite_design.js'");
    await f.page.route('**/j12bi-before-kite.js',route=>route.fulfill({contentType:'text/javascript',body:source}));
  }
  // Declare an empty favicon in the probe document; Chromium's browser-level
  // implicit favicon request bypasses page routing and would add unrelated 404s.
  await f.page.route('**/j12bh-probe',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><body style="margin:0"></body>'}));
  await f.page.goto(f.origin+'/j12bh-probe');
  const data=await f.page.evaluate(async hasBase=>{
    const T=await import('/lib/three.module.js'),{installToneMapping,FinalPass,SceneAOPass}=await import('/js/post.js');
    const {EffectComposer}=await import('/lib/jsm/postprocessing/EffectComposer.js'),{UnrealBloomPass}=await import('/lib/jsm/postprocessing/UnrealBloomPass.js');
    const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setSize(384,384);installToneMapping(renderer);renderer.toneMappingExposure=4;document.body.append(renderer.domElement);
    const scene=new T.Scene();scene.background=new T.Color('#14263a');scene.add(new T.AmbientLight(0xffffff,.16));
    const camera=new T.PerspectiveCamera(60,1,.1,100);camera.position.set(0,-.23,2.4);camera.lookAt(0,-.23,0);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=8;const c=canvas.getContext('2d');c.fillStyle='#f5e7c6';c.fillRect(0,0,8,8);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const results=[],dayPixels=new Map(),dayChanges=[];
    for(const label of hasBase?['before','after']:['after']){
      const m=await import(label==='before'?'/j12bi-before-kite.js':'/js/hobby/kite_mesh.js');
      for(const tier of [0,1,2,3])for(const night of [0,1]){
        const geometry=m.kiteGeometry('life2_kite_phuong',tier),mat=m.kiteMaterial(map,tier),kite=new T.Mesh(geometry.geometry,mat.material);mat.night.value=night;scene.add(kite);
        let composer;
        if(tier>=2){composer=new EffectComposer(renderer);composer.addPass(new SceneAOPass(scene,camera,{samples:0,ao:false}));composer.addPass(new UnrealBloomPass(new T.Vector2(384,384),.6,.5,1.06/4));composer.addPass(new FinalPass());}
        if(composer)composer.render();else renderer.render(scene,camera);
        const gl=renderer.getContext(),pixels=new Uint8Array(384*384*4);gl.readPixels(0,0,384,384,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        const at=(x,y)=>Array.from(pixels.slice((y*384+x)*4,(y*384+x)*4+3)),core=at(192,192),paper=at(225,221),matches=x=>at(x,192).every((v,i)=>Math.abs(v-core[i])<=10);
        let left=192,right=192;while(left>150&&matches(left-1))left--;while(right<234&&matches(right+1))right++;
        let white=0;for(let y=160;y<224;y++)for(let x=160;x<224;x++)if(at(x,y).every(v=>v>235))white++;
        if(!night){if(label==='before')dayPixels.set(tier,pixels);else if(dayPixels.has(tier)){const old=dayPixels.get(tier);let changed=0;for(let i=0;i<pixels.length;i++)if(pixels[i]!==old[i])changed++;dayChanges.push({tier,changed});}}
        results.push({label,tier,night,core,paper,ratio:core[1]/core[0],coreWidth:right-left+1,white,exposure:4,bloom:!!composer,scan:Array.from({length:85},(_,i)=>at(150+i,192)),image:night?renderer.domElement.toDataURL():null});
        scene.remove(kite);geometry.geometry.dispose();mat.material.dispose();if(composer){for(const pass of composer.passes)pass.dispose?.();composer.dispose();}
      }
    }
    map.dispose();renderer.dispose();return {results,dayChanges};
  },!!base);
  for(const r of data.results){if(r.image)fs.writeFileSync(`${dest}/lantern-${r.label}-tier${r.tier}.png`,Buffer.from(r.image.split(',')[1],'base64'));delete r.image;}
  fs.writeFileSync(dest+'/lantern-pixels.json',JSON.stringify({...data,errors:f.errors},null,2));
  for(const r of data.results.filter(r=>r.night))console.log(JSON.stringify({label:r.label,tier:r.tier,core:r.core,paper:r.paper,coreWidth:r.coreWidth,white:r.white}));
  for(const r of data.results.filter(r=>r.night&&r.label==='after')){
    assert.ok(r.core[0]>=r.core[1]&&r.core[1]>=r.core[2]&&r.ratio<=.75,`tier ${r.tier} core amber`);
    assert.equal(r.white,0,`tier ${r.tier} no white bloom`);
    assert.ok(Math.max(...r.paper)<=204&&r.paper[1]/r.paper[0]<.86&&r.paper[2]/r.paper[0]<.65,`tier ${r.tier} paper amber`);
    const old=data.results.find(x=>x.label==='before'&&x.tier===r.tier&&x.night);
    if(old&&r.tier>0)assert.ok(r.coreWidth/old.coreWidth>=1.45&&r.coreWidth/old.coreWidth<=1.8,`tier ${r.tier} radius ratio ${r.coreWidth/old.coreWidth}`);
  }
  for(const r of data.dayChanges)assert.equal(r.changed,0,`tier ${r.tier} daytime pixels unchanged`);
  assert.equal(f.errors.page.length,0);assert.equal(f.errors.console.length,0);
}finally{await f.close();}
