import fs from 'node:fs';
import path from 'node:path';
import {withFixturePage} from './page.mjs';
const out=process.env.NX08_CAPTURE_OUT;if(!out)throw Error('NX08_CAPTURE_OUT required');fs.mkdirSync(out,{recursive:true});
await withFixturePage(async(browser,base)=>{
 const context=await browser.newContext({viewport:{width:390,height:540},serviceWorkers:'block'});
 try{
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('requestfailed',r=>errors.push(r.url()));page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
  await page.goto(base+'/tools/qa/g9_phone.html?lang=vi&theme=day');await page.waitForFunction(()=>window.g9Phone);await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:path.join(out,'fleet-original-fixture-before.png')});
  const before=await page.locator('#phoneScreen').innerText();
  const diagnose=await page.evaluate(async()=>{const registry=await import('/js/v2/registry.js');return {resolvedFlag:registry.getV2Enabled(),screen:document.querySelector('#phoneScreen').textContent};});
  await page.evaluate(async()=>{const registry=await import('/js/v2/registry.js');registry.init({v2:{search:'?v2=1'}});const {mount}=await import('/js/phone/fleet.js');g9Phone.dispose();window.stopNx08=mount(document.querySelector('#phoneScreen'),{lang:'vi',solo:true,shell:{},game:{v2:{getV2Enabled:()=>registry.getV2Enabled()}}},{api:{account:'nx08-capture',current:()=>true,state:()=>({ok:true,data:g9Phone.fleet.state()})}});await stopNx08.ready;});
  await page.locator('[data-i1-key=licence]').waitFor();await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:path.join(out,'fleet-bound-mount-before.png')});
  fs.writeFileSync(path.join(out,'mount-diagnosis.json'),JSON.stringify({before,diagnose,bound:await page.locator('[data-app=fleet]').innerText(),errors},null,2)+'\n');
  await page.evaluate(()=>stopNx08());
 }finally{await context.close();}
});
