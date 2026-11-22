// Offscreen renders use the real skinned Meshy materials and the same shader as the guard.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {reviewHost} from '../qa/npcmeshy7/host.mjs';
import {PW_URL} from '../qa/pw.mjs';
import {gpuChromeArgs} from '../qa/gpulock.mjs';
import {align4,writeGlb} from '../lib/glb_io.mjs';
const sharp=createRequire(new URL('../../server/package.json',import.meta.url))('sharp');
const [output,tmpParent]=process.argv.slice(2),host=await reviewHost('after');
const temp=fs.mkdtempSync(path.join(tmpParent,'npcmeshy7-bake-'));process.env.TMPDIR=temp;
const {chromium}=await import(PW_URL);let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs()]});
 const pg=await browser.newPage();pg.on('pageerror',e=>console.error(e.message));
 await pg.goto(host.url+'/review.html?qa=1&qaTier=3');
 const data=await pg.evaluate(async()=>{
   const T=await import('/lib/three.module.js');
   const {castInstance}=await import('/js/cast/skin.js');
   const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
   const {attachRenderer}=await import('/js/assets.js');attachRenderer(r);
   r.setSize(128,256);r.setClearColor(0,0);r.outputColorSpace=T.SRGBColorSpace;
   const gl=r.getContext(),gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
   if(!/Apple|Metal/.test(gpu)||/SwiftShader/.test(gpu))throw Error(gpu);
   const atlas=document.createElement('canvas');atlas.width=24*64;atlas.height=8*128;
   const ink=atlas.getContext('2d');ink.imageSmoothingQuality='high';
   const scene=new T.Scene(),light=new T.DirectionalLight(0xfff2dc,2.1);scene.add(new T.HemisphereLight(0xffffff,0xa9a6a1,2.2),light);
   const cam=new T.OrthographicCamera(-.55,.55,1.00,-1.00,.01,20);
   for(let row=0;row<8;row++){
     const base='P'+(9+Math.min(row,6)),actor=await castInstance(base,3,{guard:row===7});scene.add(actor.group);
     for(const [pose,name] of ['Idle','Walk','Sit'].entries()){
       actor.play(name);actor.update(name==='Walk'?.25:.12);
       const hips=actor.group.getObjectByName('Hips');actor.group.position.set(0,0,0);scene.updateMatrixWorld(true);
       if(name==='Sit'&&[0,1,2,6,7].includes(row)){
         const h=hips.getWorldPosition(new T.Vector3());actor.group.position.set(-h.x,.47-h.y,-h.z);
       }
       for(let i=0;i<8;i++){
         const angle=i*Math.PI/4,dx=Math.sin(angle),dz=Math.cos(angle);
         cam.position.set(4*dx,1,4*dz);cam.lookAt(0,1,0);light.position.set(dx*2+dz,3,dz*2-dx);
         r.render(scene,cam);ink.drawImage(r.domElement,(pose*8+i)*64,row*128,64,128);
       }
     }
     actor.dispose();
   }
   r.dispose();return {gpu,png:atlas.toDataURL('image/png').split(',')[1]};
 });
 const full=Buffer.from(data.png,'base64');
 for(const [dir,width] of [['assets',1536],['assets_lite',768]]){
   const image=await sharp(full).resize({width}).png().toBuffer();
   // An image-only GLB travels through the same pin, URL inventory and lite build as the bodies.
   const json={asset:{version:'2.0',generator:'NPCMESHY7'},scenes:[{nodes:[]}],scene:0,buffers:[{byteLength:align4(image.length)}],
     bufferViews:[{buffer:0,byteOffset:0,byteLength:image.length}],images:[{bufferView:0,mimeType:'image/png'}],textures:[{source:0}]};
   const bin=Buffer.alloc(align4(image.length));image.copy(bin);
   fs.writeFileSync(path.join(output,dir,'npc4_cast_atlas.glb'),writeGlb({json,bin}));
 }
 console.log(data.gpu,'8 rows × 3 poses × 8 directions');
}finally{await browser?.close();await host.close();fs.rmSync(temp,{recursive:true,force:true});}
