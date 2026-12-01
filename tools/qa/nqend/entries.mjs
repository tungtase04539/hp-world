// NQEND1: NQENTER1 proof adapted to the existing NQHUD1 context button. Local packaged-dist proof. GPU lease, ephemeral port, real E/touch/Escape.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {PW_URL} from '../pw.mjs';
import {acquireGpu,gpuChromeArgs} from '../gpulock.mjs';
import {releaseText} from '../../build_pages.mjs';
const ROOT=fileURLToPath(new URL('../../../',import.meta.url)),argv=process.argv.slice(2);
const arg=(key,fallback)=>{const i=argv.indexOf('--'+key);return i<0?fallback:argv[i+1];};
const dist=path.resolve(arg('dist',path.join(ROOT,'E/dist'))),out=path.resolve(arg('out','/Users/macstudio/hp-world-work/jobs-out/NQEND_SHARED/entries-final'));
const base=arg('base',null),tiers=arg('tiers','3,1').split(',').map(Number),all=JSON.parse(base?execFileSync('git',['show',base+':content/nq/entries.json'],{cwd:ROOT,encoding:'utf8',timeout:30000}):fs.readFileSync(path.join(ROOT,'content/nq/entries.json'))).rooms;
const selected=['P1','P28','P6','P24','P12','P17','P32','A2-1','gym','D4-1'];
const tag=arg('tag',base?'before':'final'),wanted=arg('rooms','D4-4,D4-5,D4-6,gym,P24,P25,P26,P27,A2-1,A2-2').split(',').filter(Boolean),clock=arg('time','10:00');
const result={tag,base,dist,version:JSON.parse(fs.readFileSync(path.join(dist,'version.json'))),runs:[],pageErrors:[],consoleErrors:[],failures:[]},overrides=new Map();
fs.mkdirSync(out,{recursive:true});
if(base)for(const name of execFileSync('git',['diff','--name-only',base,'HEAD','--','js/nq','content/nq'],{cwd:ROOT,encoding:'utf8',timeout:30000}).trim().split('\n').filter(Boolean)){
  try{const source=execFileSync('git',['show',base+':'+name],{cwd:ROOT,timeout:30000,stdio:['ignore','pipe','ignore']});overrides.set('/'+name,Buffer.from(releaseText(name,source.toString('utf8')).out));}catch{overrides.set('/'+name,null);}
}
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),f=path.resolve(dist,'.'+(name==='/'?'/index.html':name));
  if(!f.startsWith(dist+path.sep)||name.split('/').some(p=>p.startsWith('.'))){res.writeHead(403).end();return;}
  if(name==='/favicon.ico'){res.writeHead(204).end();return;}
  const data=overrides.has(name)?overrides.get(name):fs.existsSync(f)&&fs.statSync(f).isFile()?fs.readFileSync(f):null;
  if(!data){res.writeHead(404).end();return;}
  res.setHeader('Content-Type',mime[path.extname(f)]??'application/octet-stream');res.setHeader('Cache-Control','no-store');res.end(data);
});
const save=()=>fs.writeFileSync(path.join(out,tag+'.json'),JSON.stringify(result,null,2)+'\n');
let browser,release,deadline;
try{
  release=await acquireGpu('NQEND1 packaged E and touch doors',1200000);
  const {chromium}=await import(PW_URL);await new Promise(r=>server.listen(0,'127.0.0.1',r));
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:90000,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs(),'--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  deadline=setTimeout(()=>{result.failures.push('deadline');void browser?.close();},1200000);
  for(const tier of tiers){
    const phone=tier===1,context=await browser.newContext({viewport:phone?{width:430,height:932}:{width:1280,height:720},hasTouch:phone,isMobile:phone,deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage();
    // The default 250-entry buffer drops the later NQ requests; measure the full boot.
    await page.addInitScript(()=>performance.setResourceTimingBufferSize(12000));
    page.setDefaultTimeout(60000);page.on('pageerror',e=>result.pageErrors.push({tier,message:e.message}));page.on('console',m=>{if(m.type()==='error')result.consoleErrors.push({tier,message:m.text().slice(0,240)});});
    await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
    const run={tier,phone,entries:[],transfer:{}};result.runs.push(run);
    await page.goto(`http://127.0.0.1:${server.address().port}/?qa=1&qaTier=${tier}&server=off&nq2011=1&nq2011sync=0&memtour=0&time=${clock}&timefreeze=1&weather=clear`,{waitUntil:'domcontentloaded',timeout:180000});
    await page.waitForFunction(()=>window.__hp?.teleport&&window.__hp?.nq,null,{timeout:240000});await page.evaluate(()=>window.__hp.nq.ready);
    await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:180000});
    await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('mpSolo')?.click();document.getElementById('startBtn')?.click();window.__hp.pinQuality(true);});
    await page.waitForTimeout(1800);
    if(await page.locator('#rotateDismiss').isVisible().catch(()=>false))await page.locator('#rotateDismiss').click();
    await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
    const transfer=()=>page.evaluate(()=>{const r=performance.getEntriesByType('resource'),nq=r.filter(r=>/\/(?:js|content)\/nq\//.test(r.name));return {bytes:r.reduce((s,r)=>s+r.transferSize,0),encoded:r.reduce((s,r)=>s+r.encodedBodySize,0),requests:r.length,nqEncoded:nq.reduce((s,r)=>s+r.encodedBodySize,0),nqFiles:nq.map(r=>({path:new URL(r.name).pathname,bytes:r.encodedBodySize})),roomModules:r.map(r=>new URL(r.name).pathname).filter(p=>p.startsWith('/js/nq/rooms/')&&p.endsWith('.js'))};});
    run.transfer.firstPage=await transfer();
    await page.evaluate(async()=>{const {SITE}=await import('/js/nq/site.js');window.__hp.teleport(SITE.yard.centre.x,SITE.yard.centre.z,0,.3,8);});await page.waitForTimeout(8000);
    run.transfer.school=await transfer();
    Object.assign(run,await page.evaluate(()=>{const h=window.__hp,g=h.renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return {actualTier:h.tier,gpu:h.gpu,renderer:g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER),touch:document.body.classList.contains('touch')};}));
    if(/swiftshader|llvmpipe|software/i.test(run.renderer))throw new Error('Real GPU required: '+run.renderer);
    const memory=()=>page.evaluate(()=>({renderer:{...window.__hp.renderer.info.memory},heap:performance.memory?.usedJSHeapSize??null,rooms:window.__hp.nq.state().rooms}));
    run.memoryStart=await memory();
    for(const entry of all.filter(e=>wanted.length?wanted.includes(e.id):!base||['P1','P12','P32'].includes(e.id))){
      const row={id:entry.id,block:entry.block,floor:entry.floor,placement:entry.placement};run.entries.push(row);
      row.attempt=await page.evaluate(async e=>{
        const h=window.__hp,{surfaceY}=await import('/js/world.js'),a=e.door,r=a.yaw*Math.PI/180,x=a.x+Math.sin(r)*1.05,z=a.z+Math.cos(r)*1.05;
        h.teleport(x,z,r,.12,2.6);h.pState.pos.y=surfaceY(x,z,a.y);h.pState.vy=0;h.pState.yaw=r+Math.PI;
        return {x,y:h.pState.pos.y,z,expectedY:a.y};
      },entry);
      await page.waitForTimeout(650);
      // Real keyboard approach, then E; touch uses the live context action button.
      if(!phone){await page.keyboard.down('KeyW');await page.waitForTimeout(60);await page.keyboard.up('KeyW');}
      const state=()=>page.evaluate(async()=>{const h=window.__hp,p=document.querySelector('[data-nq-context]'),b=p,n=h.nq.state(),{nearestCampusDoor}=await import('/js/nq/world/interactions.js'),visible=e=>!!e&&!e.hidden&&!e.classList.contains('hidden')&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden'&&e.getBoundingClientRect().width>0;return {prompt:p?.textContent?.trim(),promptVisible:visible(p),touchLabel:b?.textContent?.trim(),touchVisible:visible(b),pos:{...h.pState.pos},nearestEntryId:nearestCampusDoor?.(h.pState.pos,h.pState.yaw)?.id,indoor:n.indoor,cell:n.cell,entryId:n.room?.entryId,actions:n.actions,room:n.room};});
      row.prompt=await state();row.thumbnail=`${tag}_t${tier}_${entry.id}_prompt.png`;
      // D1 halls share a generic label. Check the actual nearest entry as well,
      // otherwise physics can move the approach into the neighbouring hall.
      const hinted=p=>(base||p.nearestEntryId===entry.id)&&(p.promptVisible&&p.prompt?.includes(entry.label.vi)||p.touchVisible&&(p.touchLabel?.includes(entry.label.vi)||entry.type==='namesake classroom'&&p.touchLabel?.includes(entry.number)));
      if(argv.includes('--approaches')){
        row.approaches=[{attempt:row.attempt,prompt:row.prompt}];
        for(const side of [-1.2,1.2,-.65,.65]){
          if(hinted(row.prompt))break;
          const attempt=await page.evaluate(async({e,side})=>{
            const h=window.__hp,{surfaceY}=await import('/js/world.js'),a=e.door,r=a.yaw*Math.PI/180,x=a.x+Math.sin(r)*.75+Math.cos(r)*side,z=a.z+Math.cos(r)*.75-Math.sin(r)*side;
            h.teleport(x,z,r,.12,2.6);h.pState.pos.y=surfaceY(x,z,a.y);h.pState.vy=0;h.pState.yaw=Math.atan2(a.x-x,a.z-z);return {x,y:h.pState.pos.y,z,expectedY:a.y};
          },{e:entry,side});await page.waitForTimeout(900);row.prompt=await state();row.approaches.push({attempt,prompt:row.prompt});
        }
      }
      await page.screenshot({path:path.join(out,row.thumbnail),timeout:30000});
      const full=selected.includes(entry.id)||base||wanted.length;
      if(full){
        row.input=phone?'touch context button':'keyboard E';
        if(phone){if(!base||await page.locator('[data-nq-context]').isVisible())await page.locator('[data-nq-context]').tap();else row.input='no available touch action';}else await page.keyboard.press('KeyE');
        await page.waitForTimeout(1700);row.inside=await state();row.memoryInside=await memory();
        await page.screenshot({path:path.join(out,`${tag}_t${tier}_${entry.id}_inside.png`),timeout:30000});
        if(row.inside.indoor){
          // A's offices spawn beside their exit: prove the same real E/tap action.
          // The inherited seated classrooms spawn away from the exit; use their existing leave control.
          const contextExit=/^D4-[456]$/.test(entry.id)||row.inside.prompt?.includes('Rời phòng');
          row.exitInput=contextExit?(phone?'touch leave context':'keyboard E leave'):(phone?'touch hub leave':'keyboard Escape');
          if(contextExit){if(phone)await page.locator('[data-nq-context]').tap();else await page.keyboard.press('KeyE');}
          else if(phone){await page.locator('[data-nq-hub-button]').tap();await page.locator('[data-nq-hub-action=leave]').tap();}
          else await page.keyboard.press('Escape');
          await page.waitForTimeout(650);
        }
        row.back=await state();row.back.supportY=await page.evaluate(async()=>{const {surfaceY}=await import('/js/world.js'),p=window.__hp.pState.pos;return surfaceY(p.x,p.z,p.y);});row.memoryBack=await memory();
        await page.screenshot({path:path.join(out,`${tag}_t${tier}_${entry.id}_back.png`),timeout:30000});
        if(!base&&(!row.inside.indoor||row.inside.entryId!==entry.id||row.back.indoor))result.failures.push(`t${tier} ${entry.id}: entry/exit failed`);
      }
      if(!base&&row.back&&Math.abs(row.back.pos.y-(/^D4-[456]$/.test(entry.id)?entry.door.y:row.back.supportY))>.1)result.failures.push(`t${tier} ${entry.id}: exit lost the supported floor`);
      if(!base&&!hinted(row.prompt))result.failures.push(`t${tier} ${entry.id}: prompt missing`);
      save();console.log(tag+' t'+tier+' '+entry.id+' '+(row.inside?JSON.stringify({indoor:row.inside.indoor,id:row.inside.entryId}):'prompt'));
    }
    run.memoryEnd=await memory();run.transfer.end=await transfer();save();await context.close();
  }
}catch(error){result.failures.push(error.stack);save();process.exitCode=1;}
finally{clearTimeout(deadline);await browser?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));release?.();save();}
console.log('NQEND1_ENTRIES_GPU '+JSON.stringify({tag,pageErrors:result.pageErrors.length,failures:result.failures.length}));
// All owned browser, HTTP and lease handles are closed above. Imported build/QA
// helpers can retain background handles; do not leave this finished job alive.
process.exit(process.exitCode??(result.failures.length?1:0));
