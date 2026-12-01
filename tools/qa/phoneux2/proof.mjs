// Run against a packaged dist. Both variants enter the same local solo city.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {withCityBrowser,cityContext,enterCity,devices} from './city.mjs';
import {serve} from '../helmet/serve.mjs';

const [variant,dist,output,only]=process.argv.slice(2);
assert.ok(['before','after','v2'].includes(variant)&&dist&&output,'proof.mjs before|after|v2 DIST OUTPUT [width]');
fs.mkdirSync(output,{recursive:true});
const server=await serve(dist),origin=`http://127.0.0.1:${server.port}`;
try{await withCityBrowser(variant,async browser=>{
  for(const [width,height] of devices.filter(([width])=>(variant!=='v2'||width!==1366)&&(!only||only===String(width)))){
    const touch=width!==1366,device=`${width}x${height}`,context=await cityContext(browser,width,height);
    const page=await context.newPage(),run={variant,device,revision:JSON.parse(fs.readFileSync(path.join(dist,'version.json'))).sha,errors:[],shots:[]};
    const save=()=>fs.writeFileSync(path.join(output,device+'.json'),JSON.stringify(run,null,2)+'\n');
    const shot=async name=>{const file=device+'-'+name+'.png';await page.screenshot({path:path.join(output,file)});run.shots.push(file);};
    try {
      console.log(variant,device,'boot');
      const press=await enterCity(page,origin,width,run,{seed:21112026,v2:variant==='v2'});
      run.pose=await page.evaluate(()=>{const {x,z}=__hp.pState.pos;__hp.teleport(x,z,0,.32,12);return {x,z};});
      await press('#phoneLauncher');await page.waitForSelector('#phone:not([hidden])');await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(500);
      await shot('home-day');
      const pcSnapshot=async name=>{
        const markup=await page.locator('#phone').evaluate(el=>el.outerHTML.replaceAll(location.origin,'LOCAL'));
        fs.writeFileSync(path.join(output,'pc-'+name+'.html'),markup+'\n');
      };
      if(!touch)await pcSnapshot('home');
      if(variant==='v2'){const {checkV2}=await import('./touch-proof.mjs');await checkV2({page,press,run});}
      else if(variant==='after'&&touch){const {checkTouch}=await import('./touch-proof.mjs');await checkTouch({page,press,run,shot,width,height,context});}
      else {
        await page.keyboard.press('m');await page.waitForSelector('#phoneScreen #map2:not([hidden])');await page.waitForTimeout(500);await shot('maps-day');
        if(!touch)await pcSnapshot('maps');
        await page.keyboard.press('Escape');await page.waitForSelector('#phoneHome:not([hidden])');
        await page.evaluate(()=>{__hp.setTime(22/24);hp3dTheme.setMode('night');});await page.waitForTimeout(450);await shot('home-night');
        await press('#phoneClose');await page.waitForSelector('#phone[hidden]',{state:'attached'});
      }
      assert.deepEqual(run.errors,[]);console.log(variant,device,'passed');
    } catch(error){run.failure=String(error);
      run.hitStack=await page.evaluate(()=>[.57,.72].map(f=>document.elementsFromPoint(innerWidth/2,innerHeight*f).map(e=>[e.tagName,e.id,e.getAttribute('class'),e.getBoundingClientRect().width,e.getBoundingClientRect().height])));
      await shot('failure').catch(()=>{});throw error;}
    finally{save();await context.close();}
  }
});}finally{await server.close();}
