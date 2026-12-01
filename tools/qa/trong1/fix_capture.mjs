// Local-only follow-up: the same production lighting, camera and unmodified pixels.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';
const E=path.resolve(process.argv[2]),stage=process.argv[3]??'after';
const {server}=await import('./serve.mjs');
const port=server.address().port,shots=path.join(E,'evidence',stage);
fs.mkdirSync(shots,{recursive:true});
const fits=JSON.parse(fs.readFileSync(path.join(E,'fits.json'))),result={stage,errors:[],tiers:[]};
const {chromium}=await import(PW_URL);let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[...gpuChromeArgs(),'--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
  for(const tier of [3,1]){
    const context=await browser.newContext({viewport:{width:1086,height:1448},deviceScaleFactor:1,serviceWorkers:'block'});
    await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
    const page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));
    await page.goto(`http://127.0.0.1:${port}/tools/qa/trong1/view.html?quality=${tier===3?'full':'lite'}${stage==='before'?'&baseline=1':''}`);
    await page.waitForFunction(()=>window.trong1?.ready,null,{timeout:120000});
    const info=await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,shadows:__hp.renderer.shadowMap.enabled,materials:[...new Set(__hp.scene.children.filter(m=>m.isMesh).map(m=>m.material))].map(m=>({name:m.name,flatShading:m.flatShading??false,type:m.type})),renderer:__hp.renderer.getContext().getParameter(__hp.renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}));
    assert.equal(info.tier,tier);assert.match(info.renderer,/Apple|Metal/);assert.doesNotMatch(info.renderer,/SwiftShader/i);result.tiers.push(info);
    const shoot=async name=>{await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{trong1.render();requestAnimationFrame(()=>{trong1.render();__hp.renderer.getContext().finish();resolve();});})));await page.screenshot({path:path.join(shots,name+'.png')});};
    for(const [id,cam]of Object.entries(fits.photos)){
      await page.setViewportSize({width:cam.width,height:cam.height});await page.evaluate(q=>{trong1.detailOnly(false);trong1.setCamera(q);},cam);await shoot(`${id}_full_T${tier}`);
      await page.evaluate(()=>trong1.detailOnly(true));await shoot(`${id}_T${tier}`);
    }
    await page.setViewportSize({width:1100,height:1100});await page.evaluate(()=>{const p=trong1.pose.local;trong1.localCamera([p.u,1.45,p.frontN-2.5],[p.u,1.45,p.frontN],34);});await shoot(`head_T${tier}`);
    await page.setViewportSize({width:1280,height:900});await page.evaluate(()=>{trong1.detailOnly(false);const p=trong1.pose.local;trong1.localCamera([p.u,1.75,p.frontN-3],[p.u,1.3,p.n],48);trong1.night(true);});
    if(tier===3)result.nightPoints=await page.evaluate(async()=>{const T=await import('three'),p=trong1.pose,{NQ_PLAN}=await import('/js/lm/thptnq_plan.js');return Object.fromEntries([['head_centre',0],['white_ring',.77],['rim',.98]].map(([key,r])=>{const v=new T.Vector3(p.frontHead.x,NQ_PLAN.Y0+p.axisY+r*.51,p.frontHead.z).project(__hp.camera);return [key,[Math.round((v.x+1)*innerWidth/2),Math.round((1-v.y)*innerHeight/2)]];}));});
    await shoot(`night_T${tier}`);
    if(tier===1){await page.setViewportSize({width:390,height:844});await page.evaluate(()=>{trong1.night(false);document.body.classList.add('touch');trong1.show('lane','ba_hoi');});
      await page.evaluate(()=>document.fonts.ready);
      result.phone=await page.evaluate(()=>({width:innerWidth,font:getComputedStyle(document.querySelector('.nqDrum')).fontFamily,lane:document.querySelector('.nqDrumLane').getBoundingClientRect().width,bodyFont:getComputedStyle(document.body).fontFamily,vietnameseFontReady:document.fonts.check('16px "Be Vietnam Pro"','Đánh trống'),patterns:Object.values(trong1.patterns).map(pattern=>{trong1.show('lane',pattern.id);const dots=[...document.querySelectorAll('.nqDrumDot')],hidden=dots.map(e=>e.hidden);dots.forEach(e=>e.hidden=false);const rects=dots.map(e=>e.getBoundingClientRect());let minimum=Infinity;for(let i=1;i<rects.length;i++)minimum=Math.min(minimum,rects[i].left-rects[i-1].right);dots.forEach((e,i)=>e.hidden=hidden[i]);return {id:pattern.id,minimumGapPx:minimum,matDiameterPx:rects[pattern.notes.findIndex(n=>n.surface==='mat')].width,tangDiameterPx:rects[pattern.notes.findIndex(n=>n.surface==='tang')].width};})}));
      if(stage!=='before')assert.ok(result.phone.patterns.every(p=>p.minimumGapPx>0));await page.evaluate(()=>trong1.show('lane','ba_hoi'));await shoot('phone');
    }
    await context.close();
  }
  assert.deepEqual(result.errors,[]);
} finally {
  fs.writeFileSync(path.join(E,'qa',`capture-${stage}.json`),JSON.stringify(result,null,2)+'\n');
  await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
}
console.log('TRONG1F_CAPTURE '+JSON.stringify(result));
