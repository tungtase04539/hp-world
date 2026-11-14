// One real Metal browser/lease. Reuse the NQOC studio without editing it.
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { acquireGpu } from '../../qa/gpulock.mjs';
import { PW_URL } from '../../qa/pw.mjs';
import { getSharp } from '../../npc4_lite_rebuild.mjs';
import { verify } from './winter_profile.mjs';
import { sha256,jsonBytes } from './bundle.mjs';
import { brightPixelGate } from './winter_atlas.mjs';
const root=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const samples=[['Idle',0],['Walk',.25],['Walk',.75],['Run',.25],['Run',.75],['Wave',.5],['Phone',.5],['SitDown',.5],['Sit',.5],['Stand',.5]];
export async function winterPreview({out}){
  out=path.resolve(out);const bundle=verify(await fs.readFile(path.join(out,'nqocw_assets.tar')),{profile:'nqocw'}),assets=new Map(bundle.files.map(f=>[f.path,f.bytes])),sharp=getSharp(),dir=path.join(out,'preview'),errors=[],served=[],shots=[],crops=[];
  await fs.mkdir(path.join(dir,'shots'),{recursive:true});const index={schema:'hp.nqocwf-preview/1',tarSha256:sha256(await fs.readFile(path.join(out,'nqocw_assets.tar'))),browserCount:1,angleBackend:'metal',viewport:[1280,720],dayHours:10,shots,crops,served,errors};
  let html=await fs.readFile(new URL('./preview.html',import.meta.url),'utf8');
  const anchor="  camera.updateMatrixWorld(true);scene.fog=studioFog;";if(!html.includes(anchor))throw Error('NQOCWF studio camera anchor changed');
  html=html.replace(anchor,`  if(crop==='trousers'||crop==='lowerjacket'){target.copy(current.getObjectByName('Hips').getWorldPosition(new THREE.Vector3()));target.y+=crop==='trousers'?-.36:.08;camera.position.copy(target).add(new THREE.Vector3(0,0,distanceM));camera.lookAt(target);}\n${anchor}`);
  const maskScript=`
window.nqoc.mask=async function(url){
 const texture=await new THREE.TextureLoader().loadAsync(url);texture.flipY=false;texture.colorSpace=THREE.SRGBColorSpace;texture.minFilter=THREE.NearestFilter;texture.magFilter=THREE.NearestFilter;
 const saved=[],background=scene.background;current.traverse(o=>{if(o.isMesh){saved.push([o,o.material]);o.material=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,toneMapped:false});if(o.geometry.attributes.position.count===4)o.visible=false;}});floor.visible=false;scene.background=new THREE.Color(0);renderer.render(scene,camera);const png=renderer.domElement.toDataURL('image/png').split(',')[1];
 for(const[o,m]of saved){o.material.dispose();o.material=m;o.visible=true;}floor.visible=true;scene.background=background;texture.dispose();return png;
};\n`;
  html=html.replace('</script></body>',maskScript+'</script></body>');
  const server=http.createServer(async(req,res)=>{try{
    const name=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname.slice(1));
    if(assets.has(name)){const bytes=assets.get(name);served.push({path:name,sha256:sha256(bytes),bytes:bytes.length});res.writeHead(200,{'content-type':'model/gltf-binary','cache-control':'no-store'}).end(bytes);return;}
    if(name==='tools/char/nqo/preview.html'){res.writeHead(200,{'content-type':'text/html'}).end(html);return;}
    if(/^qa-mask\/P[78]_(full|lite)_(trousers|jacket-navy)_mask\.png$/.test(name)){res.writeHead(200,{'content-type':'image/png'}).end(await fs.readFile(path.join(out,'audit',name.slice(8))));return;}
    if(name==='favicon.ico'){res.writeHead(204).end();return;}
    const ancillary=name.match(/(?:^|\/)(assets(?:_lite)?)\/lechan\.glb$/);if(ancillary){const bytes=execFileSync('git',['show',bundle.manifest.inputs.sourcePin+':'+ancillary[1]+'/lechan.glb'],{cwd:root,timeout:30000,maxBuffer:64*1048576});res.writeHead(200,{'content-type':'model/gltf-binary'}).end(bytes);return;}
    if(!['lib','js','content','assets'].includes(name.split('/')[0])){res.writeHead(404).end();return;}
    const file=path.resolve(root,name);if(!file.startsWith(root+path.sep))throw Error('NQOCWF static path');const type={'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.woff2':'font/woff2','.png':'image/png'}[path.extname(file)]??'application/octet-stream';res.writeHead(200,{'content-type':type}).end(await fs.readFile(file));
  }catch(e){errors.push('server '+e.message);res.writeHead(500).end();}});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const origin=`http://127.0.0.1:${server.address().port}`;let context,release=()=>{};
  try{
    release=await acquireGpu('NQOCWF A6 winter previews',20*60*1000);const {chromium}=await import(PW_URL);
    context=await chromium.launchPersistentContext(path.join(dir,'browser-profile'),{headless:true,executablePath:process.env.CHROME_PATH??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
    const page=context.pages()[0]??await context.newPage();page.on('pageerror',e=>errors.push('pageerror '+e.message));page.on('console',m=>{if(m.type()==='error')errors.push('console '+m.text());});page.on('requestfailed',r=>errors.push('requestfailed '+r.url()));
    for(const tier of [1,3]){
      await page.goto(origin+`/tools/char/nqo/preview.html?qa=1&qaTier=${tier}&quality=${tier===1?'lite':'full'}&time=10&timefreeze=1`,{waitUntil:'networkidle',timeout:120000});await page.waitForFunction(()=>window.nqoc?.ready,null,{timeout:120000});
      const probe=await page.evaluate(()=>({tier:window.nqoc.tier,renderer:window.nqoc.renderer}));if(probe.tier!==tier||!/Metal/.test(probe.renderer)||/SwiftShader|software|llvmpipe/i.test(probe.renderer))throw Error('NQOCWF real Metal tier gate '+JSON.stringify(probe));index.renderer=probe.renderer;
      for(const entry of bundle.manifest.files.filter(f=>f.path.startsWith(tier===1?'assets_lite/':'assets/'))){
        const id=entry.path.includes('_female')?'P8':'P7',tag=`${id}_T${tier}`,tiles=[];
        for(let row=0;row<samples.length;row++)for(const [col,angle]of [0,45,-90,180].entries()){
          const [clip,fraction]=samples[row],meta=await page.evaluate(a=>window.nqoc.shot(a),{url:'/'+entry.path,clip,fraction,angle,fov:60});if(meta.sha256!==entry.sha256)throw Error('NQOCWF served SHA');const png=Buffer.from(await page.evaluate(()=>window.nqoc.png()),'base64'),name=`${tag}_${clip}_${fraction}_${angle}.png`;await fs.writeFile(path.join(dir,'shots',name),png);shots.push({file:'shots/'+name,...meta});tiles.push({input:await sharp(png).resize(480,270).png().toBuffer(),left:col*480,top:row*270});
        }
        await sharp({create:{width:1920,height:samples.length*270,channels:3,background:'#d9e0e5'}}).composite(tiles).png().toFile(path.join(dir,tag+'.png'));
        for(const [crop,distanceM]of [['sleeve',2],['sleeve',.7],['trousers',2],['lowerjacket',2]]){
          const meta=await page.evaluate(a=>window.nqoc.shot(a),{url:'/'+entry.path,clip:'Idle',fraction:0,angle:0,fov:60,crop,distanceM}),png=Buffer.from(await page.evaluate(()=>window.nqoc.png()),'base64'),name=`${tag}_${crop}_${distanceM}m.png`,rect={left:540,top:260,width:200,height:200};if(meta.sha256!==entry.sha256)throw Error('NQOCWF crop served SHA');
          await fs.writeFile(path.join(dir,name),png);await sharp(png).extract(rect).resize(600,600,{kernel:'nearest'}).png().toFile(path.join(dir,name.replace('.png','_crop.png')));const record={file:name,zoom:name.replace('.png','_crop.png'),sourceRect:Object.values(rect),...meta};
          if(['trousers','lowerjacket'].includes(crop)){
            const maskName=`${id}_${tier===1?'lite':'full'}_${crop==='trousers'?'trousers':'jacket-navy'}_mask.png`,maskPng=Buffer.from(await page.evaluate(url=>window.nqoc.mask(url),'/qa-mask/'+maskName),'base64'),maskData=await sharp(maskPng).extract(rect).removeAlpha().raw().toBuffer(),colourData=await sharp(png).extract(rect).ensureAlpha().raw().toBuffer(),mask=Uint8Array.from({length:200*200},(_,i)=>Number(maskData[i*3]>127));
            record.speckle=brightPixelGate(colourData,mask);record.maskSource=maskName;await sharp(maskPng).extract(rect).png().toFile(path.join(dir,name.replace('.png','_mask.png')));
          }crops.push(record);
        }
        console.log(`NQOCWF_PREVIEW ${tag} clips=8 shots=40 crops=4`);
      }
    }if(errors.length)throw Error('NQOCWF preview errors '+errors.join('; '));
  }catch(e){errors.push('runner '+(e.stack??String(e)));throw e;}finally{await context?.close();release();await new Promise(resolve=>server.close(resolve));await fs.writeFile(path.join(dir,'index.json'),jsonBytes(index));}
  return index;
}
