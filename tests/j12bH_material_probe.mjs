// Run explicitly; produces real WebGL pixels through the game's direct/composer paths.
import assert from 'node:assert/strict';import fs from 'node:fs';import {browserFixture} from './helpers/j12bH_browser.mjs';
const dest=process.env.J12BH_OUT||'/work/evidence/j12bH',label=process.argv[2]||'before';fs.mkdirSync(dest,{recursive:true});
const f=await browserFixture({width:256,height:256});
try{
 await f.page.goto(f.origin+'/j12bh-probe');
 const results=await f.page.evaluate(async label=>{
  const T=await import('/lib/three.module.js'),{installToneMapping,FinalPass,SceneAOPass}=await import('/js/post.js'),{EffectComposer}=await import('/lib/jsm/postprocessing/EffectComposer.js'),{UnrealBloomPass}=await import('/lib/jsm/postprocessing/UnrealBloomPass.js');
  const m=await import((label==='before'?'/before':'')+'/js/hobby/kite_mesh.js');
  const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setSize(256,256);document.body.append(renderer.domElement);installToneMapping(renderer);renderer.toneMappingExposure=4;
  const scene=new T.Scene();scene.background=new T.Color('#14263a');scene.add(new T.AmbientLight(0xffffff,.16));
  const camera=new T.PerspectiveCamera(60,1,.1,100);camera.position.set(0,-.23,2.4);camera.lookAt(0,-.23,0);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=8;const c=canvas.getContext('2d');c.fillStyle='#f5e7c6';c.fillRect(0,0,8,8);const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const out=[];
  for(const tier of [0,1,2,3]){
   const geometry=m.kiteGeometry('life2_kite_phuong',tier),mat=m.kiteMaterial(map,tier),kite=new T.Mesh(geometry.geometry,mat.material);mat.night.value=1;scene.add(kite);
   let composer,bloom;if(tier>=2){composer=new EffectComposer(renderer);composer.addPass(new SceneAOPass(scene,camera,{samples:0,ao:false}));bloom=new UnrealBloomPass(new T.Vector2(256,256),.6,.5,1.06/4);composer.addPass(bloom);composer.addPass(new FinalPass());}
   if(composer)composer.render();else renderer.render(scene,camera);
   const gl=renderer.getContext(),pixels=new Uint8Array(256*256*4);gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   const at=(x,y)=>Array.from(pixels.slice((y*256+x)*4,(y*256+x)*4+3)),core=at(128,128),paper=at(150,147);
   out.push({tier,core,paper,ratio:core[1]/core[0],exposure:renderer.toneMappingExposure,bloom:!!composer,image:renderer.domElement.toDataURL()});
   scene.remove(kite);geometry.geometry.dispose();mat.material.dispose();if(composer){for(const pass of composer.passes)pass.dispose?.();composer.dispose();}
  }
  renderer.dispose();return out;
 },label);
 for(const r of results){fs.writeFileSync(dest+'/'+label+'-lantern-tier'+r.tier+'.png',Buffer.from(r.image.split(',')[1],'base64'));delete r.image;}
 fs.writeFileSync(dest+'/'+label+'-lantern.json',JSON.stringify({results,errors:f.errors},null,2));console.log(JSON.stringify(results));
 if(label!=='before')for(const r of results){assert.ok(r.core[0]>=r.core[1]&&r.core[1]>=r.core[2]&&r.ratio<=.75);assert.ok(Math.max(...r.paper)<=204);}
}finally{await f.close();}
