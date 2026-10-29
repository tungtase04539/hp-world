// Real-game P-SHELL evidence; one owned Chrome, loopback 15100-15101.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {openGame} from './launch.mjs';
import {PW_URL} from './pw.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const out=process.argv[2]||'C:/Users/Admin/hp-world-work/phaseD/ui3/p-shell';
const fallback=process.env.PSHELL_PAGES||'C:/Users/Admin/hp-world-work/phaseD/ui3/c-tokens/pages';
const design='C:/Users/Admin/hp-world-work/design/v3';
fs.mkdirSync(out,{recursive:true});
const report={revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),sourceHashes:Object.fromEntries(['css/phone.css',...['registry','home','chrome','routes','summary'].map(n=>'js/phone/'+n+'.js')].map(name=>[name,createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex')])),screens:[],checks:[],errors:[]};
const tier=Number(process.env.PSHELL_TIER||1);
const port=Number(process.env.PSHELL_PORT||15100);
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.glb':'model/gltf-binary'};
const blobs={'171743c52d0161ca24e857f9787992e9':'wallA.jpg','9c804c54595eb9dea64b834a3f4fbc8e':'wallB.jpg','48399c4df96a2e251572f5d36397e344':'logoF2.webp','dc4d7e49603545320eaa1db05d16eae6':'logoF3.webp'};
const server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
  try{
    if(name.startsWith('reference/')){
      let html=fs.readFileSync(path.join(design,'canvas',path.basename(name)),'utf8');
      html=html.replace(/<script src=".\/support.js"><\/script>/,'<meta name="viewport" content="width=device-width,initial-scale=1">').replace(/<link[^>]+fonts.googleapis.com[^>]+>/,'<link rel="stylesheet" href="/css/ui3/fonts.css">');
      res.writeHead(200,{'Content-Type':types['.html']}).end(html);return;
    }
    let file;
    if(name.startsWith('_blob/')&&blobs[name.slice(6)])file=path.join(design,'img',blobs[name.slice(6)]);
    else{file=path.resolve(root,name);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}}
    let bytes;
    if(fs.existsSync(file))bytes=fs.readFileSync(file);
    else{file=path.resolve(fallback,name);if(!file.startsWith(path.resolve(fallback)+path.sep))throw Error('path');bytes=fs.existsSync(file)?fs.readFileSync(file):gunzipSync(fs.readFileSync(file+'.gz'));}
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(bytes);
  }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(port,'127.0.0.1',r));
try{
  if(process.env.PSHELL_REFERENCES_ONLY==='1'){
    // Static approved HTML only; no WebGL or hardware GPU is opened.
    const {chromium}=await import(PW_URL);
    const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu','--disable-webgl']});
    try{
      const page=await browser.newPage({viewport:{width:390,height:844}});
      for(const theme of ['Day','Night']){
        await page.goto('http://127.0.0.1:'+port+'/reference/Phone-Home-'+theme+'.dc.html');await page.evaluate(()=>document.fonts.ready);
        await page.screenshot({path:path.join(out,'reference-'+theme.toLowerCase()+'.png')});
      }
    }finally{await browser.close();}
  }else{
  for(const [width,height,mobile] of [[1280,720,false],[390,844,true]].filter(([w])=>!process.env.PSHELL_ONLY_WIDTH||Number(process.env.PSHELL_ONLY_WIDTH)===w)){
    const g=await openGame({port,quality:tier===1?'lite':'full',viewport:{width,height},mobile,seed:1828,extra:'&qaTier='+tier+'&time=12&timefreeze=1&assetsrc=pages',captureNetwork:true,blockServiceWorkers:true,
      beforeNavigate:async pg=>{const cdp=await pg.context().newCDPSession(pg);await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'no-preference'},{name:'prefers-reduced-motion',value:'no-preference'}]});}});
    try{
      assert.ok(g.hpReadyMs&&g.startReadyMs,'real game starts');
      const pg=g.pg;
      if(await pg.locator('#rotateDismiss').isVisible())await pg.locator('#rotateDismiss').click();
      await pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
      if(await pg.locator('#dialogue').isVisible())await pg.keyboard.press('Escape');
      // Only existing public UI/QA entry points; no progress/position mutations.
      for(const [theme,hour] of [['day',12],['night',22]]){
        await pg.evaluate(async hour=>{__hp.setTime(hour/24);hp3dTheme.setMode('auto');(await import('./js/phone/registry.js')).openPhone();},hour);
        await pg.waitForTimeout(1600);await pg.evaluate(()=>document.fonts.ready);
        if(await pg.locator('#rotateDismiss').isVisible())await pg.locator('#rotateDismiss').click();
        const state=await pg.evaluate(()=>{
          const phone=document.querySelector('#phone'),r=phone.getBoundingClientRect();
          return {theme:document.documentElement.dataset.theme,tier:__hp.tier,gpu:__hp.gpu,glass:document.documentElement.dataset.glass,rect:{x:r.x,y:r.y,width:r.width,height:r.height},
            overflow:phone.scrollWidth>phone.clientWidth,grid:getComputedStyle(document.querySelector('.phoneGrid')).gridTemplateColumns,
            small:[...phone.querySelectorAll('button')].filter(b=>b.getClientRects().length).filter(b=>b.getBoundingClientRect().height<44||b.getBoundingClientRect().width<44).map(b=>b.getAttribute('aria-label')||b.textContent),
            blur:getComputedStyle(document.querySelector('.phoneGreeting')).backdropFilter,reducedTransparency:matchMedia('(prefers-reduced-transparency: reduce)').matches};
        });
        assert.equal(state.theme,theme);assert.equal(state.overflow,false);assert.deepEqual(state.small,[]);
        assert.equal(state.blur==='none',state.glass==='solid');
        if(tier===3)assert.equal(state.glass,'blur');
        const stem=theme+'-'+width;
        await pg.screenshot({path:path.join(out,'game-'+stem+'.png')});
        await pg.locator('#phone').screenshot({path:path.join(out,'phone-'+stem+'.png')});
        report.screens.push({stem,...state});
      }
      const api=await pg.evaluate(async()=>{
        const p=await import('./js/phone/registry.js');let saved,current,calls=[];
        const dispose=p.registerPhoneApp({id:'qa-shell',solo:true,title:{vi:'Kiểm vỏ',en:'Shell test'},icon:'guide',mount(host,ctx){
          saved=current=ctx.shell;host.textContent='Mounted';
          ctx.shell.setHeader({title:'Chi tiết',subtitle:'Phụ đề',action:{label:'Lưu',icon:'check',onClick:()=>calls.push('action')},onBack:()=>{calls.push('back');return true;}});
          ctx.shell.setTabs({tabs:[{id:'a',label:'Một'},{id:'b',label:'Hai'}],active:'a',onChange:id=>{calls.push(id);ctx.shell.setTabs({tabs:[{id:'a',label:'Một'},{id:'b',label:'Hai'}],active:id,onChange:()=>{}});}});
        }});
        p.openPhone('qa-shell');document.querySelector('#phoneHeaderAction').click();p.backPhone();
        const header=document.querySelector('#phoneTitle').textContent;
        document.querySelector('#phoneTabs button').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
        const selected=document.querySelector('#phoneTabs [aria-selected=true]').textContent;
        p.openPhone('settings');saved.setHeader({title:'STALE'});saved.setTabs(null);
        const safe=document.querySelector('#phoneTitle').textContent!=='STALE';
        p.openPhone();dispose();return {header,selected,safe,calls};
      });
      assert.deepEqual(api,{header:'Chi tiết',selected:'Hai',safe:true,calls:['action','back','b']});
      report.checks.push({width,api});
      const dockBadge=await pg.evaluate(async()=>{const p=await import('./js/phone/registry.js');p.notify({app:'maps',title:'QA notification'});return !!document.querySelector('#phone.phoneNative .phoneGrid [data-app="maps"] .phoneBadge,#phone:not(.phoneNative) #phoneDock [data-app="maps"] .phoneBadge');});
      assert.ok(dockBadge);report.checks.push({width,dockBadge});
      const cdp=await g.ctx.newCDPSession(pg);
      await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'},{name:'prefers-reduced-motion',value:'reduce'}]});
      await pg.evaluate(async()=>{(await import('./js/phone/registry.js')).openPhone();});
      const reduced=await pg.locator('.phoneGreeting').evaluate(el=>({blur:getComputedStyle(el).backdropFilter,transition:getComputedStyle(el).transitionDuration}));
      assert.equal(reduced.blur,'none');assert.equal(reduced.transition,'0s');report.checks.push({width,reduced});
      await cdp.send('Emulation.setEmulatedMedia',{features:[]});
      // Exercise every allowed real app mount without changing app data.
      const ids=await pg.evaluate(async()=>(await import('./js/phone/registry.js')).visiblePhoneApps().map(a=>a.id));
      for(const id of ids){
        const opened=await pg.evaluate(async id=>(await import('./js/phone/registry.js')).openPhone(id),id);
        assert.ok(opened,id);await pg.waitForTimeout(150);
        if(id==='photo'&&await pg.locator('#phone').isHidden()){
          // Camera is a real full-screen surface: opening it intentionally
          // closes the tray, so exercise its own Escape/close path.
          await pg.locator('.u3-photo4:not([hidden])').waitFor({state:'visible'});
          await pg.keyboard.press('Escape');
          await pg.locator('.u3-photo4:not([hidden])').waitFor({state:'hidden'});
        }else{
          // Camera teardown can finish one task after its tray close. Re-open
          // the requested app once if that close raced the next route.
          if(await pg.locator('#phone').isHidden()){
            await pg.evaluate(async id=>(await import('./js/phone/registry.js')).openPhone(id),id);
            await pg.waitForTimeout(500);
          }
          await pg.locator('#phoneBack').click();assert.ok(await pg.locator('#phoneHome').isVisible(),id+' returns home');
        }
      }
      await pg.evaluate(async()=>{const p=await import('./js/phone/registry.js');p.openPhone('resident-guide');});
      assert.ok(await pg.locator('#phoneScreen').isVisible());
      for(let i=0;i<3&&!await pg.locator('#phoneHome').isVisible();i++)await pg.locator('#phoneBack').click();
      assert.ok(await pg.locator('#phoneHome').isVisible());
      await pg.keyboard.press('Escape');assert.ok(await pg.locator('#phone').isHidden());
      report.checks.push({width,realMounts:ids,escape:'pass'});
      const reference=await g.ctx.newPage();await reference.setViewportSize({width:390,height:844});
      for(const theme of ['Day','Night']){
        await reference.goto('http://127.0.0.1:'+port+'/reference/Phone-Home-'+theme+'.dc.html');
        await reference.evaluate(()=>document.fonts.ready);await reference.screenshot({path:path.join(out,'reference-'+theme.toLowerCase()+'.png')});
      }
      await reference.close();report.errors.push(...g.errors);
      report.checks.push({width,httpErrors:g.failedResponses.filter(r=>/phone|ui3/.test(r.path))});
    }finally{await g.close();}
  }
  assert.deepEqual(report.errors,[]);
  }
}finally{server.closeAllConnections();await new Promise(r=>server.close(r));if(process.env.PSHELL_REFERENCES_ONLY!=='1')fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));}
console.log(JSON.stringify(report));
