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
    const ray=new T.Raycaster(),samples=[];
    for(const [region,x,y]of [['stand',749,1080],['white_ring',683,507]]){
      ray.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),__hp.camera);const hit=ray.intersectObjects(__hp.scene.children,true).find(h=>h.object.isMesh&&!h.object.material.isShaderMaterial);
      const g=hit.object.geometry,attr=g.getAttribute('color'),m=hit.object.material,colour=attr?[attr.getX(hit.face.a),attr.getY(hit.face.a),attr.getZ(hit.face.a)]:null;
      let texture=null;if(m.map?.image?.getContext){const image=m.map.image;texture=[...image.getContext('2d').getImageData(Math.round(hit.uv.x*image.width),Math.round((1-hit.uv.y)*image.height),1,1).data];}
      samples.push({region,mesh:hit.object.name,normal:hit.face.normal.toArray(),vertexColourLinear:colour,textureRGBA:texture,flatShading:m.flatShading??false});
    }
    const cv=document.createElement('canvas');cv.width=1024;cv.height=3072;const g=cv.getContext('2d'),times=[];
    for(let i=0;i<80;i++){const t=performance.now();paintDrumCells(g,1024);times.push(performance.now()-t);}times.sort((a,b)=>a-b);
    return {tier:__hp.tier,gpu:__hp.gpu,lights,samples,painter:{medianMs:times[40],p95Ms:times[76],maxMs:times[79]}};
  });
  fs.writeFileSync(path.join(E,'qa/material-probe.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
