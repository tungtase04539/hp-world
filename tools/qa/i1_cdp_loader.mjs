import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {captureI1Projection} from './i1_offparity.mjs';

let loaderConfig;
export function initialize(data){loaderConfig=data;}
// A Node loader redirects exactly the launcher imported by unchanged diag/tour.
export async function resolve(specifier,context,nextResolve){
  const result=await nextResolve(specifier,context);
  if(loaderConfig&&result.url===pathToFileURL(path.join(loaderConfig.root,'tools/qa/launch.mjs')).href){
    const url=new URL(import.meta.url);url.searchParams.set('i1cdp',JSON.stringify(loaderConfig));
    return {...result,url:url.href,shortCircuit:true};
  }
  return result;
}
const config=()=>JSON.parse(new URL(import.meta.url).searchParams.get('i1cdp')??'null');
export function args(argv=process.argv.slice(2)){
  return {get:(k,d)=>{const i=argv.indexOf('--'+k);return i>=0?argv[i+1]:d;},has:k=>argv.includes('--'+k)};
}
export const defaultOut=name=>path.join(os.tmpdir(),'hp-qa',name);

/** Attach to the runner's ONE browser/page. close releases only adapter hooks;
 * it never closes/disconnects the owner's browser, context or page. */
export async function openGame(options={},provided=config()){
  if(!provided?.endpoint)throw Error('i1_cdp_endpoint_required');
  const {port=8177,host='127.0.0.1',quality='full',start=true,pin=true,extra='',beforeLaunch,beforeNavigate}=options;
  const viewport=options.viewport??provided.viewport??{width:640,height:360};
  if(viewport.width>960||viewport.height>540)throw Error('i1_box_viewport_exceeds_960x540');
  await beforeLaunch?.();
  const chromium=provided.chromium??(await import(process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs')).chromium;
  const br=await chromium.connectOverCDP(provided.endpoint),pages=br.contexts().flatMap(c=>c.pages());
  const pg=pages.find(p=>p.url().startsWith(provided.baseURL??`http://${host}:${port}/`));
  if(!pg)throw Error('i1_shared_game_page_missing');
  pg.setDefaultTimeout?.(180000);pg.setDefaultNavigationTimeout?.(300000);
  const ctx=pg.context(),errors=[],networkRequests=[],networkFailures=[],webSockets=[],failedResponses=[];
  const onError=e=>errors.push('pageerror: '+e.message),onConsole=m=>{if(m.type()==='error')errors.push('console: '+m.text().slice(0,300));};
  pg.on('pageerror',onError);pg.on('console',onConsole);
  await pg.setViewportSize(viewport);await beforeNavigate?.(pg);
  const url=new URL(pg.url());
  if(!url.searchParams.has('v2'))throw Error('i1_shared_v2_mode_required: use v2=0 for off');
  if(url.searchParams.get('quality')!==quality)throw Error('i1_shared_quality_mismatch');
  if(extra){const wanted=new URLSearchParams(extra.replace(/^&/,''));for(const [k,v]of wanted)if(url.searchParams.get(k)!==v)throw Error('i1_shared_extra_mismatch:'+k);}
  const t0=Date.now();
  await pg.waitForFunction(()=>!!window.__hp?.teleport,null,{timeout:600000});
  const hpReadyMs=Math.max(1,Date.now()-t0);
  await pg.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:600000});
  if(start)await pg.evaluate(()=>{
    if(document.getElementById('titleScreen')?.classList.contains('hidden'))return;
    document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
    const ok=el=>el&&!el.disabled&&!el.classList.contains('hidden')&&getComputedStyle(el).display!=='none';
    const solo=document.getElementById('mpSolo'),play=document.getElementById('startBtn');if(ok(solo))solo.click();else if(ok(play))play.click();
  });
  if(start)await pg.waitForFunction(()=>!document.getElementById('titleScreen')||document.getElementById('titleScreen').classList.contains('hidden'),null,{timeout:600000});
  const startReadyMs=Math.max(1,Date.now()-t0);
  if(pin)await pg.evaluate(()=>window.__hp.pinQuality?.(true));
  // G18's first-hour picker is a div overlay, so launch.cleanUI's dialog
  // handling cannot dismiss it. Exercise its real Start/Close controls; never
  // hide the layer or call the origin authority directly. The owner recorded
  // I1 readiness before handing this page to the unchanged tour.
  if(start&&url.searchParams.get('v2')==='1'){
    const picker=pg.locator('.v2-origin-layer .v2-origin');
    if(await picker.count()&&await picker.isVisible()){
      const evidence=provided.out;
      if(evidence)await pg.screenshot({path:path.join(evidence,'before-origin.png'),timeout:180000});
      const choice=await picker.locator('.v2-origin-card[aria-checked="true"]').getAttribute('data-origin');
      await picker.locator('.v2-origin-footer > button').click({timeout:180000});
      await pg.waitForFunction(()=>!document.querySelector('.v2-origin-layer'),null,{timeout:180000});
      const story=pg.locator('#v2-story-scene');
      await story.waitFor({state:'visible',timeout:180000});
      if(evidence)await pg.screenshot({path:path.join(evidence,'after-origin-story.png'),timeout:180000});
      await story.getByRole('button',{name:/^(Đóng|Close)$/}).click({timeout:180000});
      await story.waitFor({state:'hidden',timeout:180000});
      if(evidence){
        await pg.screenshot({path:path.join(evidence,'after-origin-world.png'),timeout:180000});
        fs.writeFileSync(path.join(evidence,'origin-ui.json'),JSON.stringify({choice,used:'existing Start and story Close buttons',
          origin:await pg.evaluate(()=>window.__i1QAGame?.v2Origin?.state?.()),worldVisible:true},null,2));
      }
    }
  }
  const info=await pg.evaluate(()=>({tier:window.__hp.tier,gpu:window.__hp.gpu}));
  const screenshot=pg.screenshot.bind(pg);
  if(provided.snapshotDir)pg.screenshot=async options=>{
    if(url.searchParams.get('perfstatic')==='1'){
      // Existing host QA flag freezes actors; wait for its streaming work at
      // each unchanged tour camera as well. Keep ordinary/live tours untouched.
      await pg.evaluate(async()=>{const assets=await import('/js/assets.js');window.__i1QAAssetsBusy=assets.assetsBusy;await document.fonts.ready;});
      await pg.waitForFunction(()=>!window.__i1QAAssetsBusy(),null,{timeout:180000});
    }
    const result=await screenshot(options);
    const snapshot=await captureI1Projection(pg);
    fs.mkdirSync(provided.snapshotDir,{recursive:true});
    fs.writeFileSync(path.join(provided.snapshotDir,path.basename(options.path)+'.json'),JSON.stringify(snapshot));
    return result;
  };
  let closed=false;
  return {br,ctx,pg,errors,networkRequests,networkFailures,webSockets,failedResponses,t0,hpReadyMs,startReadyMs,...info,
    async cleanUI(){await pg.evaluate(()=>{
      for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
      const toolbar=document.getElementById('demoToolbar');if(toolbar)toolbar.hidden=true;
      for(const id of ['titleScreen','hud','dialogue','prompt','toast','banner','touchControls']){
        const el=document.getElementById(id);if(el)el.style.display='none';
      }
    }).catch(()=>{});},
    async close(){if(closed)return;closed=true;pg.off('pageerror',onError);pg.off('console',onConsole);pg.screenshot=screenshot;},
  };
}
