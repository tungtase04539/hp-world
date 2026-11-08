// Runs only inside the one browser borrowed from unmodified tools/diag.mjs.
import * as THREE from 'three';
import {buildParkedRows} from '../../../js/gfx/street/parked_render.js';
import {KIT_U} from '../../../js/models_kit.js';
import {listWarm,warmAll} from '../../../js/gfx/warmup.js';
import {visualPlan} from './scene.mjs';

export async function probe(){
 const renderer=new THREE.WebGLRenderer({alpha:true,antialias:false,preserveDrawingBuffer:true});renderer.setSize(900,450);renderer.setPixelRatio(1);document.body.appendChild(renderer.domElement);
 renderer.setClearColor(0x73818b,1);renderer.info.autoReset=false;
 const scene=new THREE.Scene(),cam=new THREE.OrthographicCamera(-8,8,4,-4,.1,500);cam.position.set(36,7,39);cam.lookAt(36,2.6,30);cam.updateMatrixWorld();
 scene.add(new THREE.AmbientLight(0xffffff,1.4));const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(30,10,40);scene.add(sun);
 const plan=visualPlan('T3'),adapter=buildParkedRows(plan,{renderer,camera:{position:{x:36,y:4,z:30}}});await adapter.ready;
 for(const mesh of adapter.meshes)scene.add(mesh);
 await warmAll(renderer,cam,{profile:'T3',lightingScene:scene});
 const programs=()=>renderer.info.programs.map(p=>p.cacheKey).sort();
 const resident=()=>({...renderer.info.memory,programs:programs().length});
 const stats=[],draw=(name,position)=>{
  adapter.update({position});renderer.info.reset();renderer.render(scene,cam);
  const frame=adapter.frameStats();if(renderer.info.render.triangles!==frame.submittedTriangles||renderer.info.render.calls!==frame.calls)throw Error(name+' submitted counters disagree');
  stats.push({name,frame,renderer:{...renderer.info.render},memory:resident()});
 };
 draw('near',{x:36,y:4,z:30});const warmPrograms=programs();
 draw('mid',{x:36,y:4,z:-30});draw('far',{x:36,y:4,z:-150});
 const rt=renderer.getRenderTarget();renderer.info.reset();
 const card=adapter.meshes.find(m=>m.visible&&m.material.map),map=card?.material.map;
 if(!map)throw Error('No real baked row card texture');
 const atlasWidth=map.image.width,atlasHeight=map.image.height;
 // Inspect the actual render target texture using a temporary screen quad.
 const qg=new THREE.PlaneGeometry(2,2),qm=new THREE.MeshBasicMaterial({map,transparent:true}),qs=new THREE.Scene(),qc=new THREE.OrthographicCamera(-1,1,1,-1,0,2);qc.position.z=1;qs.add(new THREE.Mesh(qg,qm));
 const pixels=new Uint8Array(512*512*4),checkTarget=new THREE.WebGLRenderTarget(512,512,{depthBuffer:false});
 renderer.setRenderTarget(checkTarget);renderer.setClearColor(0,0);renderer.clear();renderer.render(qs,qc);renderer.readRenderTargetPixels(checkTarget,0,0,512,512,pixels);
 let alphaPixels=0,coloredPixels=0;for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]>0)alphaPixels++;if(pixels[i]+pixels[i+1]+pixels[i+2]>0)coloredPixels++;}
 renderer.setRenderTarget(rt);renderer.setClearColor(0x73818b,1);qg.dispose();qm.dispose();checkTarget.dispose();
 if(alphaPixels<25||coloredPixels<25)throw Error('Empty baked geometry atlas');
 const lampBefore=KIT_U.uNight.value;KIT_U.uNight.value=1;draw('night-near',{x:36,y:4,z:30});KIT_U.uNight.value=lampBefore;
 const latePrograms=programs().filter(p=>!warmPrograms.includes(p));if(latePrograms.length)throw Error('Late street program after registered warm paths');
 // The screen inspection quad above has a different transparent define and is released;
 // only street-owned programs are tested again below after all LODs have warmed.
 const allWarm=programs();draw('repeat-far',{x:36,y:4,z:-150});draw('repeat-near',{x:36,y:4,z:30});
 const newAfterWarm=programs().filter(p=>!allWarm.includes(p));if(newAfterWarm.length)throw Error('Late street shader program');
 const result={stats,atlas:{width:atlasWidth,height:atlasHeight,alphaPixels,coloredPixels},lateProgramsBeforeInspection:latePrograms.length,newAfterWarm:newAfterWarm.length,warmRegistrations:listWarm().length};
 // Leave near silhouettes on the canvas for a small QA screenshot.
 window.__xb5b4={renderer,adapter,scene,cam,result,far(){cam.position.set(36,3,-150);cam.lookAt(36,2.6,30);cam.updateMatrixWorld();adapter.update(cam);renderer.info.reset();renderer.render(scene,cam);return adapter.frameStats();},dispose(){adapter.dispose();renderer.render(scene,cam);result.disposed=adapter.frameStats();result.rendererAfterDispose=resident();renderer.dispose();return result;}};
 return result;
}
