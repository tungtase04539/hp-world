import { PW_URL } from './pw.mjs';
import path from 'node:path';
const {chromium}=await import(PW_URL);
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-sandbox','--disable-gpu']});
const out='C:/Users/Admin/AppData/Local/Temp/hp-d11-qa';
const port=Number(process.env.D11_PORT||9762);
try {
  for(const [name,viewport] of [['desktop',{width:1280,height:720}],['mobile',{width:390,height:844}]]){
    const context=await browser.newContext({viewport});const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.goto(`http://127.0.0.1:${port}/tools/qa/platform.html`,{waitUntil:'networkidle'});
    await page.locator('dialog').waitFor({state:'visible'});
    const sw=await page.evaluate(async()=>!!(await navigator.serviceWorker.ready));
    if(!sw)throw Error('service worker not ready on localhost');
    await page.screenshot({path:path.join(out,name+'-vi.png')});
    await page.evaluate(()=>document.getElementById('english').click());
    await page.waitForTimeout(150);
    await page.getByRole('button',{name:'Close',exact:true}).waitFor();
    await page.screenshot({path:path.join(out,name+'-en.png')});
    await page.getByRole('button',{name:'Push',exact:true}).click();
    await page.getByText('iPhone/iPad: open in Safari', {exact:false}).waitFor();
    await page.screenshot({path:path.join(out,name+'-push-en.png')});
    await page.getByRole('button',{name:'Enable notifications'}).scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(out,name+'-push-actions-en.png')});
    for(const label of ['Mail','Party','Gestures','News','Profile','Invite','Settings']){
      await page.locator('dialog .pc-platform-actions').first().getByRole('button',{name:label,exact:true}).click();
      await page.waitForTimeout(50);
      if(await page.locator('dialog .pc-error').count())throw Error(name+': '+label+' screen failed');
      if(label==='News')await page.getByText('Notice board',{exact:true}).waitFor();
      if(label==='Profile'){
        await page.getByLabel('Account ID to view').fill('222');
        await page.getByRole('button',{name:'View profile'}).click();
        await page.getByRole('button',{name:'Create friend code to share'}).click();
        await page.getByText('Share this code for your friend to enter in Friends: ABCD1234').waitFor();
      }
    }
    if(errors.length)throw Error(name+': '+errors.join(' | '));
    await context.close();
  }
} finally {await browser.close();}
