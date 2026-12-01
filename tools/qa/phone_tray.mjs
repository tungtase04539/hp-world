// PHONE-TRAY: real Chrome via openGame/gpulock, exact baseline archive, owned ports.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {openGame} from './launch.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const out=path.resolve(process.env.PHONE_TRAY_OUT||'C:/Users/Admin/hp-world-work/phone-tray-out');
const BASE='a4824d3a',port=Number(process.env.PHONE_TRAY_PORT||17880),argv=process.argv.slice(2);
assert.ok(Number.isInteger(port)&&((port>=17880&&port<=17918)||(port>=17920&&port<=17958)));fs.mkdirSync(out,{recursive:true});
const git=(...args)=>execFileSync('git',args,{cwd:root,maxBuffer:256*1024*1024,windowsHide:true});
const baseline=path.join(out,'baseline-'+BASE);
if(!fs.existsSync(path.join(baseline,'.complete'))){
  fs.mkdirSync(baseline,{recursive:true});const archive=path.join(out,'baseline-'+BASE+'.tar');
  git('archive','--format=tar','--output='+archive,BASE);execFileSync('tar',['-xf',path.basename(archive),'-C',path.basename(baseline)],{cwd:out,windowsHide:true});fs.writeFileSync(path.join(baseline,'.complete'),git('rev-parse',BASE));
}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.wasm':'application/wasm'};
async function serve(source,listen){
  const sha=/ASSETS_SHA = '([^']+)'/.exec(fs.readFileSync(path.join(source,'js/assets.js'),'utf8'))[1];
  const audio=JSON.parse(fs.readFileSync(path.join(source,'content/audio/manifest.json'),'utf8')).storageSha,cache=new Map();
  const server=http.createServer((req,res)=>{
    try{
      const url=new URL(req.url,'http://localhost'),name=decodeURIComponent(url.pathname).slice(1)||'index.html';
      const file=path.resolve(source,name);if(!file.startsWith(source+path.sep)||name.startsWith('server/')||name.split(/[\\/]/).some(p=>p.startsWith('.')))throw Error('path');
      let bytes;if(fs.existsSync(file)&&fs.statSync(file).isFile())bytes=fs.readFileSync(file);
      else if(/^(assets|assets_lite)\//.test(name)){
        const part=name.match(/\.part(\d+)$/),original=part?name.slice(0,part.index):name,key=(name.includes('/audio/')?audio:sha)+':'+original;
        if(!cache.has(key))cache.set(key,git('show',key));bytes=cache.get(key);
        if(part){const size=Number(url.searchParams.get('p'))||24*1024*1024,index=Number(part[1]);if(size<=0||size>25*1024*1024||index*size>=bytes.length)throw Error('part');bytes=bytes.subarray(index*size,Math.min((index+1)*size,bytes.length));}
      }else throw Error('missing');
      res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(req.method==='HEAD'?undefined:bytes);
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen({port:listen,host:'127.0.0.1',exclusive:true},resolve);});return server;
}
const servers=[await serve(root,port),await serve(baseline,port+1)];
if(argv.includes('--serve')){console.log('PHONE-TRAY hosts '+port+' current, '+(port+1)+' baseline');await new Promise(()=>{});}
const devices=[
  {id:'390x844',width:390,height:844,touch:true,dpr:3,safe:{top:59,bottom:34,left:0,right:0}},
  {id:'430x932',width:430,height:932,touch:true,dpr:3,safe:{top:59,bottom:34,left:0,right:0}},
  {id:'844x390',width:844,height:390,touch:true,dpr:3,safe:{top:0,bottom:21,left:59,right:59}},
  {id:'932x430',width:932,height:430,touch:true,dpr:3,safe:{top:0,bottom:21,left:59,right:59}},
  {id:'820x1180',width:820,height:1180,touch:true,dpr:2,safe:{top:24,bottom:20,left:0,right:0}},
  {id:'1180x820',width:1180,height:820,touch:true,dpr:2,safe:{top:24,bottom:20,left:0,right:0}},
  {id:'pc1280x720',width:1280,height:720,touch:false,dpr:1,safe:{top:0,bottom:0,left:0,right:0}},
];
const apps=[['home',null],['map','maps'],['quests','quests'],['messages','messages'],['settings','settings'],['wallet','wallet']];
const pilot=argv.includes('--pilot'),perf=argv.includes('--perf'),requested=argv.find(v=>v.startsWith('--variant='))?.split('=')[1];
const variants=requested?[requested]:['before','after'];assert.ok(variants.every(v=>['before','after'].includes(v)));
const report={base:git('rev-parse',BASE).toString().trim(),revision:git('rev-parse','HEAD').toString().trim(),method:'Chrome/ANGLE via gpulock; full baseline Git archive. Day/night clock QA entry point only. Insets through CDP (or labelled CSS env substitute if unsupported); no invented progress, balance, weather or player position. Touch movement through CDP. Quick FPS is descriptive, not statistical acceptance.',hashes:Object.fromEntries(['css/phone.css','css/touch.css','js/phone/registry.js','js/phone/home.js','js/phone/tray.js'].map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')])),runs:[]};
const dest=path.join(out,perf?'perf':pilot?'pilot':'matrix');fs.mkdirSync(dest,{recursive:true});
const save=()=>fs.writeFileSync(path.join(dest,'results'+(requested?'-'+requested:'')+'.json'),JSON.stringify(report,null,2));
async function dismiss(p){await p.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();document.querySelector('[data-coach="resident.later"]')?.click();const ui=await import('/js/ui.js');ui.closeDialogue();});}
async function open(p,id){await p.evaluate(async id=>(await import('/js/phone/registry.js')).openPhone(id),id);await p.waitForTimeout(200);}
async function audit(){
  const host=document.querySelector('#phone'),r=host.getBoundingClientRect(),shell=host.querySelector('.phoneShell'),css=getComputedStyle(shell),rect=e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height,bottom:b.bottom,right:b.right};};
  // Compact map keeps an accessible title in a 1px clipped heading while the
  // visible status row carries the map chrome. Treat that deliberate clip as
  // non-rendered; still audit every element that can paint visible text.
  const visible=e=>{if(!e.checkVisibility?.()||!e.getClientRects().length)return false;for(let n=e;n&&n!==host;n=n.parentElement){const ns=getComputedStyle(n);if(ns.visibility==='hidden'||ns.clipPath!=='none')return false;}return true;};
  const header=host.querySelector('.phoneAtHome')||host.querySelector('.phoneAppHeader');
  const clipped=[...host.querySelectorAll('#phoneTitle,.phoneTile,.a4-settings-copy,.u3-toggle-text')].filter(visible).filter(e=>{const s=getComputedStyle(e),lh=parseFloat(s.lineHeight);const horizontal=e.scrollWidth>e.clientWidth+2;const vertical=e.scrollHeight>e.clientHeight+2&&(!Number.isFinite(lh)||e.clientHeight<lh*.85);return (s.overflowX==='hidden'||s.overflowY==='hidden'||s.overflow==='clip')&&(horizontal||vertical);}).map(e=>({text:e.textContent,rect:rect(e),scrollWidth:e.scrollWidth,clientWidth:e.clientWidth}));
  const small=[...host.querySelectorAll('button')].filter(visible).filter(e=>{const b=e.getBoundingClientRect();return b.height<43.9||b.width<43.9;}).map(e=>({id:e.id,text:e.textContent,rect:rect(e)}));
  const launchers=[...host.querySelectorAll('#phoneHome [data-app],#phoneDock [data-app]')].filter(visible).map(e=>e.dataset.app);
  const point=__hp.THREE&&__hp.camera?new __hp.THREE.Vector3().copy(__hp.pState.pos).project(__hp.camera):null; // Actual character projection, without moving it.
  return {layout:host.dataset.phoneLayout||'legacy',detent:host.dataset.detent||'legacy',rect:rect(host),padding:{top:css.paddingTop,right:css.paddingRight,bottom:css.paddingBottom,left:css.paddingLeft},ariaModal:host.getAttribute('aria-modal'),blocked:(await import('/js/ui.js')).isAnyModalOpen(),joystick:rect(document.querySelector('#joystick')),joystickVisibility:getComputedStyle(document.querySelector('#joystick')).visibility,cityPixels:host.classList.contains('phoneNative')?(innerWidth>innerHeight?r.x:r.y):0,mapSheetExpanded:!!document.querySelector('#map2Sheet.expanded'),clipped,small,launchers,duplicates:launchers.filter((id,i)=>launchers.indexOf(id)!==i),phoneScrollOverflow:host.scrollWidth>host.clientWidth+1,screenOverflow:document.querySelector('#phoneScreen').scrollWidth>document.querySelector('#phoneScreen').clientWidth+2,playerProjection:point?{x:(point.x+1)*innerWidth/2,y:(1-point.y)*innerHeight/2}:null,dpr:devicePixelRatio};
}
try{
  for(const variant of variants)for(const device of devices.filter(d=>pilot||perf?d.id==='390x844':!process.env.PHONE_TRAY_DEVICE||d.id===process.env.PHONE_TRAY_DEVICE)){
    const run={variant,device:device.id,safe:device.safe,shots:[],checks:[]};report.runs.push(run);save();
    let cdp;
    console.log('PHONE-TRAY launch '+variant+' '+device.id);
    const g=await openGame({port:variant==='before'?port+1:port,quality:perf?'auto':'lite',mobile:device.touch,deviceScaleFactor:device.dpr,viewport:{width:device.width,height:device.height},seed:314159,extra:'&assetsrc=pages&time=12&timefreeze=1',blockServiceWorkers:true,captureNetwork:true,
      beforeNavigate:async p=>{
        cdp=await p.context().newCDPSession(p);
        try{await cdp.send('Emulation.setSafeAreaInsets',{insets:device.safe});run.safeMethod='CDP Emulation.setSafeAreaInsets';}
        catch{run.safeMethod='CSS safe-area variables (CDP unsupported), explicit QA fixture';await p.addInitScript(safe=>{document.addEventListener('DOMContentLoaded',()=>{const style=document.createElement('style');style.textContent=`#phone{--phone-safe-top:${safe.top}px;--phone-safe-right:${safe.right}px;--phone-safe-bottom:${safe.bottom}px;--phone-safe-left:${safe.left}px}`;document.head.append(style);});},device.safe);}
      }});
    try{
      assert.ok(g.hpReadyMs&&g.startReadyMs,'game starts: '+g.errors.join(' | '));run.tier=g.tier;run.gpu=g.gpu;const p=g.pg;
      await dismiss(p);await p.waitForTimeout(1200);await dismiss(p);
      if(perf){
        await open(p,'maps');await p.waitForTimeout(8000);
        run.sample=await p.evaluate(()=>new Promise(resolve=>{const values=[];let prev=performance.now();const start=prev;function tick(now){values.push(now-prev);prev=now;if(now-start<8000)return requestAnimationFrame(tick);values.sort((a,b)=>a-b);resolve({frames:values.length,seconds:(now-start)/1000,fps:values.length*1000/(now-start),p50:values[Math.floor(values.length*.5)],p95:values[Math.floor(values.length*.95)],tier:__hp.tier,gpu:__hp.gpu});}requestAnimationFrame(tick);}));
        run.state=await p.evaluate(audit);run.errors=g.errors;save();continue;
      }
      for(const [theme,hour] of [['day',12],['night',22]]){
        await p.evaluate(hour=>{__hp.setTime(hour/24);hp3dTheme.setMode('auto');},hour);await p.waitForTimeout(800);
        for(const [app,id] of apps){
          await open(p,id);await dismiss(p);await p.evaluate(()=>document.fonts.ready);
          for(const scale of [1,1.5]){
            await p.evaluate(value=>document.documentElement.style.setProperty('--pc-size-text-scale',value),scale);await p.waitForTimeout(200);
            const state=await p.evaluate(audit),file=`${variant}-${device.id}-${theme}-${app}-${scale===1?'100':'150'}.png`;
            await p.screenshot({path:path.join(dest,file)});run.shots.push({file,app,theme,scale,...state});save();
            if(variant==='after'){
              assert.deepEqual(state.clipped,[],file+' clipped text');assert.equal(state.phoneScrollOverflow,false,file+' phone overflow');assert.equal(state.screenOverflow,false,file+' content overflow');
              if(state.layout==='portrait'||state.layout==='landscape'){
                assert.equal(state.detent,['settings','wallet'].includes(app)?'full':'half',file+' opening detent');
                assert.deepEqual(state.duplicates,[],file+' duplicate launchers');
                assert.equal(state.ariaModal,state.detent==='full'?'true':'false');
                if(state.detent==='half'){assert.ok(state.cityPixels>Math.min(device.width,device.height)*.3,'city visible');assert.equal(state.joystickVisibility,'visible');}
                if(app==='map'&&state.detent==='half')assert.equal(state.mapSheetExpanded,false,file+' map detail sheet starts collapsed');
                assert.ok(parseFloat(state.padding.bottom)>=device.safe.bottom,'home indicator');assert.ok(parseFloat(state.padding.right)>=device.safe.right,'side safe inset');
                if(state.layout==='portrait'&&state.detent==='full')assert.ok(state.rect.y>=device.safe.top-1,'top safe inset');
              }
            }
          }
          await p.evaluate(()=>document.documentElement.style.setProperty('--pc-size-text-scale',1));
        }
      }
      if(variant==='after'&&device.touch&&Math.min(device.width,device.height)<600){
        await open(p,'maps');await dismiss(p);
        const before=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
        const joy=await p.evaluate(()=>{const r=document.querySelector('#joystick').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
        const touch=(type,dy=0)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:joy.x,y:joy.y+dy,id:1}]});
        await touch('touchStart');await touch('touchMove',-42);await p.waitForTimeout(700);await touch('touchEnd');
        const movement=await p.evaluate(before=>Math.hypot(__hp.pState.pos.x-before.x,__hp.pState.pos.z-before.z),before);assert.ok(movement>.3,'real joystick moves player while map is half/narrow');
        run.checks.push({joystickMovementMetres:movement,from:before,gesture:joy});
        // Actual touch on detent controls, not a state fixture.
        await p.locator('[data-detent="full"]').tap();await p.waitForTimeout(100);
        const blocked=await p.evaluate(async()=>({modal:(await import('/js/ui.js')).isAnyModalOpen(),busy:__hp.pState.phoneOpen,aria:document.querySelector('#phone').getAttribute('aria-modal')}));
        assert.equal(blocked.modal,true);assert.equal(blocked.busy,true);run.checks.push({full:blocked});
        const header=await p.locator('#phoneTitle').innerText();
        const handle=await p.locator('#phoneTrayHandle').boundingBox(),x=handle.x+handle.width/2,y=handle.y+handle.height/2;
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:2}]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(device.width>device.height?65:0),y:y+(device.width>device.height?0:65),id:2}]});
        await p.waitForTimeout(250);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        assert.equal(await p.locator('#phone').getAttribute('data-detent'),'half');assert.equal(await p.locator('#phoneTitle').innerText(),header,'drag never means Back');
        run.checks.push({drag:'full to half without route navigation'});
      }
      run.errors=g.errors;run.failedResponses=g.failedResponses;assert.deepEqual(run.errors,[],'zero JS/console errors');save();
    }catch(error){run.failure=error.stack;run.errors=g.errors;run.failedResponses=g.failedResponses;save();throw error;}finally{await g.close();}
  }
}finally{for(const server of servers){server.closeAllConnections();await new Promise(r=>server.close(r));}save();}
console.log('PHONE-TRAY complete '+dest);
