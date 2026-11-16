import fs from 'node:fs';
import path from 'node:path';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';
const E=path.resolve(process.argv[2]),{server}=await import('./serve.mjs'),{chromium}=await import(PW_URL);let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[...gpuChromeArgs(),'--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:1086,height:1448},deviceScaleFactor:1});
  await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  await page.goto(`http://127.0.0.1:${server.address().port}/tools/qa/trong1/view.html?quality=full`);await page.waitForFunction(()=>window.trong1?.ready,null,{timeout:120000});
  await page.evaluate(cam=>{trong1.setCamera(cam);trong1.detailOnly(true);},JSON.parse(fs.readFileSync(path.join(E,'fits.json'))).photos.N081);
  const result=await page.evaluate(async()=>{
    const T=await import('three'),{paintDrumCells}=await import('/js/lm/thptnq_r1.js'),lights=[];__hp.scene.traverse(o=>{if(o.isLight)lights.push({type:o.type,intensity:o.intensity,colour:o.color.toArray(),position:o.position.toArray()});});
    const sun=__hp.scene.children.find(o=>o.isDirectionalLight),sunDirection=sun.position.clone().sub(sun.target.position).normalize();
    const ray=new T.Raycaster(),samples=[];let graniteMap;
    for(const [region,x,y]of [['stand',749,1080],['white_ring',683,507],['S9_tread',160,1129],['S9_riser',160,1180],['S9_granite',294,1101]]){
      ray.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),__hp.camera);const hit=ray.intersectObjects(__hp.scene.children,true).find(h=>h.object.isMesh&&!h.object.material.isShaderMaterial);
      const g=hit.object.geometry,attr=g.getAttribute('color'),m=hit.object.material,colour=attr?[attr.getX(hit.face.a),attr.getY(hit.face.a),attr.getZ(hit.face.a)]:null;
      let texture=null;if(m.map?.image?.getContext){const image=m.map.image;texture=[...image.getContext('2d').getImageData(Math.round(hit.uv.x*image.width),Math.round((1-hit.uv.y)*image.height),1,1).data];}
      const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld),towardSun=new T.Raycaster(hit.point.clone().addScaledVector(normal,.04),sunDirection,.001,1000),occluder=towardSun.intersectObjects(__hp.scene.children,true).find(h=>h.object.isMesh&&h.object.castShadow);
      samples.push({region,mesh:hit.object.name,normal:normal.toArray(),sunCosine:normal.dot(sunDirection),sunOccluder:occluder?.object.name??null,vertexColourLinear:colour,textureRGBA:texture,flatShading:m.flatShading??false});
      if(region==='S9_granite')graniteMap=m.map;
    }
    const cv=document.createElement('canvas');cv.width=1024;cv.height=3072;const g=cv.getContext('2d'),times=[];
    for(let i=0;i<80;i++){const t=performance.now();paintDrumCells(g,1024);times.push(performance.now()-t);}times.sort((a,b)=>a-b);
    // Evidence-only upper bound: an entirely white granite island, then restore.
    const image=graniteMap.image,context=image.getContext('2d'),rect=[.83,1.94,.15,.03].map(v=>v*image.width),saved=context.getImageData(Math.floor(rect[0]),Math.floor(rect[1]),Math.ceil(rect[2])+1,Math.ceil(rect[3])+1);
    context.fillStyle='#FFFFFF';context.fillRect(...rect);graniteMap.needsUpdate=true;trong1.render();
    await new Promise(resolve=>requestAnimationFrame(()=>{trong1.render();resolve();}));
    const gl=__hp.renderer.getContext(),pixels=new Uint8Array(7*7*4);gl.finish();gl.readPixels(294-3,innerHeight-1101-4,7,7,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    const whiteAlbedoRGB=[0,1,2].map(c=>Array.from({length:49},(_,i)=>pixels[i*4+c]).sort((a,b)=>a-b)[24]);
    context.putImageData(saved,Math.floor(rect[0]),Math.floor(rect[1]));graniteMap.needsUpdate=true;trong1.render();
    return {tier:__hp.tier,gpu:__hp.gpu,shadowMapEnabled:__hp.renderer.shadowMap.enabled,lights,samples,graniteWhiteAlbedoUpperBoundRGB:whiteAlbedoRGB,painter:{medianMs:times[40],p95Ms:times[76],maxMs:times[79]}};
  });
  fs.writeFileSync(path.join(E,'qa/material-probe.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
