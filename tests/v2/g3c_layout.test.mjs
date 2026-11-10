import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { visualCases, prepareCase, assertCraneLayout } from '../../tools/qa/g3c_shots.mjs';
import { sample, switchCamera, assertCab, assertContainerClear, assertTransientClear } from './fixtures/nx09/layout.mjs';

test('G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap', {timeout:180000}, async t=>{
  let chromium;
  try { ({chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs')); }
  catch { t.skip('Stage layout needs playwright-core (PW_PATH) and Chromium');return; }
  const session=process.env.G3C_SESSION?JSON.parse(fs.readFileSync(process.env.G3C_SESSION,'utf8')):null;
  const executablePath=process.env.CHROME_PATH||'/usr/bin/chromium';
  if(!session&&!fs.existsSync(executablePath)){t.skip('Stage layout needs Chromium (CHROME_PATH)');return;}
  let browser,server,page,context;
  const evidence=[],errors=[];
  try{
    let url=session?.stageURL;
    if(session)browser=await chromium.connectOverCDP(session.cdpURL);
    else{
      const root=fileURLToPath(new URL('../../',import.meta.url));
      const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css'};
      server=http.createServer((req,res)=>{
        const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
        if(!file.startsWith(root)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
        res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
      });
      await new Promise(r=>server.listen(0,'127.0.0.1',r));
      url=`http://127.0.0.1:${server.address().port}/tools/qa/g3c_stage.html`;
      browser=await chromium.launch({executablePath,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    }
    context=await browser.newContext({serviceWorkers:'block'});
    page=await context.newPage();
    const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
    await page.setViewportSize({width:1280,height:720});
    await page.goto(url,{waitUntil:'networkidle',timeout:90000});await page.waitForFunction(()=>!!window.g3cQA,null,{timeout:60000});
    const cases=[...visualCases,
      {...visualCases[0],name:'portrait-mid-lift',viewport:{width:390,height:844}},
      {...visualCases[2],name:'portrait-night',viewport:{width:390,height:844}},
      {...visualCases[1],name:'portrait-touchdown',viewport:{width:390,height:844}},
      {...visualCases[3],name:'pc-controls',viewport:{width:1280,height:720}},
      ...visualCases.slice(0,3).map(c=>({...c,name:'landscape-'+c.name,viewport:{width:844,height:390}}))
    ];
    for(const c of cases){
      const result=await prepareCase(page,c);evidence.push({name:c.name,...result,raw:(await sample(page)).raw});
      assertCraneLayout(result.layout,c.name);
      assertContainerClear(result.layout,c.name);
      assertTransientClear(result.layout,c.name);
      assert.equal(result.snapshot.buttons.every(b=>b.w>=44&&b.h>=44),true,c.name+' touch target sizes');
      if(result.snapshot.state.phase==='travel')assert.equal(result.layout.feedback.visible,false,c.name+' no travel success banner');
      const text=await page.locator('#app').innerText();assert.doesNotMatch(text,/\d\.\d/,c.name+' vi-VN decimals');
      const cab=await switchCamera(page,'cab');evidence.push({name:c.name+'-cab',...cab});assertCab(cab,c.name+'-cab');assertContainerClear(cab.layout,c.name+'-cab');assertTransientClear(cab.layout,c.name+'-cab');
      assert.ok(cab.snapshot.buttons.every(b=>b.w>=44&&b.h>=44),c.name+' cab touch target sizes');
      const outside=await switchCamera(page,'outside');evidence.push({name:c.name+'-return',...outside});assertCraneLayout(outside.layout,c.name+'-return');assertContainerClear(outside.layout,c.name+'-return');assertTransientClear(outside.layout,c.name+'-return');
    }
    for(const viewport of [{width:390,height:844},{width:844,height:390},{width:1280,height:720},{width:390,height:844}]){
      await page.setViewportSize(viewport);await page.evaluate(()=>g3cQA.resize());
      const result=await sample(page),name='rotation-'+viewport.width;evidence.push({name,...result});
      assert.equal(result.snapshot.camera,'outside',name+' retains chosen camera');assertCraneLayout(result.layout,name);
      assert.ok(result.snapshot.buttons.every(b=>b.w>=44&&b.h>=44),name+' touch target sizes');
    }
    assert.deepEqual(errors,[]);
  }finally{
    if(process.env.G3C_LAYOUT_OUT)fs.writeFileSync(process.env.G3C_LAYOUT_OUT,JSON.stringify({cases:evidence,errors},null,2)+'\n');
    if(page){await page.evaluate(()=>g3cQA.shutdown()).catch(()=>{});await page.close();}
    if(context)await context.close();
    // For connectOverCDP this closes only our transport, leaving the owner alive.
    if(browser)await browser.close();
    if(server)await new Promise(r=>server.close(r));
  }
});
