// Actual release artifacts, both sites, real world/phone, no production services.
// node tools/qa/ui3_qgates_browser.mjs <online-pages> <solo-pages> <external-out>
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
import {PW_URL} from './pw.mjs';

const [online,solo,out]=process.argv.slice(2);
assert.ok(online&&solo&&out,'Pass both complete Pages directories and evidence directory');
fs.mkdirSync(out,{recursive:true});
let artifact=online;
const origin='http://127.0.0.1:16623',design='C:/Users/Admin/hp-world-work/design/v3';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
const blobs={'12842e44b8060882cd97b4720fda89b5':'heroDay.jpg','ddffca2619aa3209da32a9d4d0125b64':'heroNight.jpg','171743c52d0161ca24e857f9787992e9':'wallA.jpg','9c804c54595eb9dea64b834a3f4fbc8e':'wallB.jpg','48399c4df96a2e251572f5d36397e344':'logoF2.webp','dc4d7e49603545320eaa1db05d16eae6':'logoF3.webp','e268b8ebb2c5a4d71e621709130e0a44':'hudDay.jpg','ec0e2f6aff5f7b4d96afe035f23db954':'hudNight.jpg','c2ac607396db0668d8d78b35994998a6':'hudPhone.jpg'};
const report={sourceSha:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),sourceOverlay:false,method:'Complete release artifacts; real solo world and app mounts. Clock QA only for screenshots; no position/progress changes. Online transactions have separate evidence.',pages:[],screens:[],errors:[],httpErrors:[]};
const save=()=>fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));
const finish=()=>{
 report.auditFailures=[...report.pages,...report.screens].filter(row=>{
  const a=row.audit||{};
  return a.missing||a.overflow||['contrast','emoji','iconLabels','blur'].some(key=>a[key]?.length)||(row.device==='phone'&&a.targets?.length);
 }).map(({audit,...row})=>({...row,audit}));
 report.status=report.errors.length||report.httpErrors.length||report.auditFailures.length?'FAIL':'PASS';save();
 process.exitCode=report.status==='FAIL'?1:0;
};
const host=http.createServer((req,res)=>{
 try{
  const name=decodeURIComponent(new URL(req.url,origin).pathname);
  if(name.startsWith('/reference/')){
   let html=fs.readFileSync(path.join(design,'canvas',path.basename(name)),'utf8');
   html=html.replace(/<script[\s\S]*?<\/script>/g,'<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/assets/brand/favicon-32.png">').replace(/<link[^>]+fonts.googleapis.com[^>]+>/g,'<link rel="stylesheet" href="/css/ui3/fonts.css">');
   res.writeHead(200,{'Content-Type':mime['.html']}).end(html);return;
  }
  const base=path.resolve(name.startsWith('/_blob/')?path.join(design,'img'):artifact);
  const local=name.startsWith('/_blob/')?blobs[name.slice(7)]:name==='/'?'index.html':'.'+(name.endsWith('/')?name+'index.html':name);
  if(!local)throw Error('unmapped reference image');
  const file=path.resolve(base,local);
  if(!file.startsWith(base+path.sep))throw Error('path outside root');
  const bytes=fs.readFileSync(file);
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(bytes);
 }catch(error){console.error('QA HTTP 404',new URL(req.url,origin).pathname,error.code||error.message);res.writeHead(404).end();}
});

// This runs inside the page, measuring the actual cascade rather than tokens alone.
function audit(selector){
 const root=document.querySelector(selector);if(!root)return {missing:selector};
 const rgb=s=>(s.match(/[\d.]+/g)||[]).map(Number);
 const over=(a,b)=>a.slice(0,3).map((v,i)=>v*(a[3]??1)+b[i]*(1-(a[3]??1)));
 const lum=c=>c.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
 const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return !!el.getClientRects().length&&s.visibility!=='hidden'&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;};
 const contrast=[],emoji=[],targets=[],iconLabels=[],blur=[];
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 while(walker.nextNode()){
  const text=walker.currentNode,el=text.parentElement;if(!text.textContent.trim()||!visible(el)||el.closest('script,style'))continue;
  if(/[\p{Emoji_Presentation}\uFE0F]/u.test(text.textContent))emoji.push({text:text.textContent.trim().slice(0,100),tag:el.tagName,id:el.id,class:el.className});
  let bg=rgb(getComputedStyle(document.documentElement).backgroundColor);if(bg.length<3)bg=[255,255,255];
  const chain=[];for(let n=el;n;n=n.parentElement)chain.unshift(n);
  let image=false,opacity=1;
  for(const n of chain){const s=getComputedStyle(n);bg=over(rgb(s.backgroundColor),bg);if(s.backgroundImage!=='none')image=true;opacity*=Number(s.opacity);}
  if(opacity===0)continue;
  const fg=over(rgb(getComputedStyle(el).color),bg),a=lum(fg),b=lum(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  if(ratio<4.5)contrast.push({text:text.textContent.trim().slice(0,80),ratio:+ratio.toFixed(2),selector:el.id?'#'+el.id:el.tagName+'.'+String(el.className).replaceAll(' ','.'),imageBackdrop:image});
 }
 for(const el of root.querySelectorAll('button,summary,input,select,a')){
  if(!visible(el))continue;
  const s=getComputedStyle(el);if(el.tagName==='A'&&s.display==='inline')continue;
  const target=el.matches('[type=checkbox],[type=radio]')?el.closest('label')||el:el,r=target.getBoundingClientRect();
  if(r.width<43.9||r.height<43.9)targets.push({id:el.id,text:el.textContent.trim().slice(0,50),width:r.width,height:r.height});
  if(el.tagName==='BUTTON'&&!el.textContent.trim()&&!el.getAttribute('aria-label')&&!el.getAttribute('aria-labelledby')&&!el.getAttribute('title'))iconLabels.push({id:el.id,html:el.outerHTML.slice(0,160)});
 }
 if(document.documentElement.dataset.glass==='solid')for(const el of [root,...root.querySelectorAll('*')])if(visible(el)&&getComputedStyle(el).backdropFilter!=='none')blur.push({id:el.id,class:String(el.className)});
 return {contrast,emoji,targets,iconLabels,blur,overflow:root.scrollWidth>root.clientWidth+1,theme:document.documentElement.dataset.theme,glass:document.documentElement.dataset.glass};
}
async function compare(pg,stem,reference,width){
 await pg.evaluate(()=>document.fonts.ready);
 await pg.screenshot({path:path.join(out,stem+'.png'),scale:'css'});
 if(!reference)return;
 const ref=await pg.context().newPage();await ref.setViewportSize({width:reference.startsWith('HUD-PC')?1280:390,height:reference.startsWith('HUD-PC')?720:844});
 await ref.goto(`${origin}/reference/${reference}.dc.html`);await ref.evaluate(()=>document.fonts.ready);
 await ref.screenshot({path:path.join(out,stem+'-reference.png'),scale:'css'});
 const a=fs.readFileSync(path.join(out,stem+'.png')).toString('base64'),b=fs.readFileSync(path.join(out,stem+'-reference.png')).toString('base64');
 await ref.setViewportSize({width:width+(reference.startsWith('HUD-PC')?1280:390),height:890});
 await ref.setContent(`<body style="margin:0;display:flex"><figure style="margin:0"><figcaption>REAL GAME ${stem}</figcaption><img width="${width}" src="data:image/png;base64,${a}"></figure><figure style="margin:0"><figcaption>APPROVED ${reference}</figcaption><img src="data:image/png;base64,${b}"></figure>`);
 await ref.screenshot({path:path.join(out,stem+'-compare.png'),fullPage:true,scale:'css'});await ref.close();
}
await new Promise((resolve,reject)=>{host.once('error',reject);host.listen(16623,'127.0.0.1',resolve);});
try{
 // Static public pages do not open WebGL. The real game below uses openGame's
 // hardware GPU lock; this CPU-only sweep need not occupy a scarce GPU slot.
 if(!process.argv.includes('--game-only')){
  const {chromium}=await import(PW_URL),browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu','--disable-webgl']});
  try{
   for(const [site,dir]of [['phocang',online],['haiphong3d',solo]]){
    artifact=dir;
    for(const [device,viewport]of [['pc',{width:1280,height:720}],['phone',{width:390,height:844}]])for(const theme of ['day','night']){
     const ctx=await browser.newContext({viewport,isMobile:device==='phone',hasTouch:device==='phone',serviceWorkers:'block'});
     await ctx.addInitScript(theme=>localStorage.setItem('hp3d.ui3.theme',theme),theme);
     const pg=await ctx.newPage();pg.on('pageerror',e=>report.errors.push({site,device,theme,error:e.message}));pg.on('response',r=>{if(r.status()>=400)report.httpErrors.push({site,path:new URL(r.url()).pathname,status:r.status()});});
     for(const url of ['/','/terms.html','/privacy.html','/download.html','/cam-nang/','/404.html']){
      await pg.goto(origin+url,{waitUntil:'networkidle'});await pg.evaluate(theme=>window.hp3dTheme?.setMode(theme),theme);await pg.evaluate(()=>document.fonts.ready);
      const result=await pg.evaluate(audit,url==='/'?'#welcome':'body');
      report.pages.push({site,device,theme,url,audit:result});
      if(url==='/')await pg.screenshot({path:path.join(out,`${site}-${device}-${theme}-landing.png`)});
      save();
     }
     await ctx.close();
    }
   }
  }finally{await browser.close();}
 }
 artifact=solo;
 if(process.argv.includes('--pages-only'))finish();
 else{
 for(const [device,viewport,mobile]of [['pc',{width:1280,height:720},false],['phone',{width:390,height:844},true]]){
  const g=await openGame({port:16623,quality:'lite',viewport,mobile,extra:'&assetsrc=pages&time=12&timefreeze=1',initialStorage:{'hp3d.coach.enabled':'false'},blockServiceWorkers:true,captureNetwork:true});
  try{
   assert.ok(g.hpReadyMs&&g.startReadyMs,'actual artifact world starts');
   for(const label of ['Vẫn chơi màn hình dọc','Nhắc lại sau','Không đồng ý / Tắt','Làm sau']){const b=g.pg.getByRole('button',{name:label,exact:true});if(await b.isVisible())await b.click();}
   await g.pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
   for(const [theme,hour]of [['day',12],['night',22]]){
    await g.pg.evaluate(async({theme,hour})=>{__hp.setTime(hour/24);hp3dTheme.setMode('auto');(await import('/js/phone/registry.js')).closePhone();},{theme,hour});
    await g.pg.waitForTimeout(1000);
    await compare(g.pg,`${device}-${theme}-hud`,device==='pc'?`HUD-PC-${theme==='day'?'Day':'Night'}`:`HUD-Mobile-Portrait-${theme==='day'?'Day':'Night'}`,viewport.width);
    report.screens.push({device,theme,app:'hud',tier:g.tier,gpu:g.gpu,audit:await g.pg.evaluate(audit,'#hud')});save();
    for(const [app,reference]of [['launcher',`Phone-Home-${theme==='day'?'Day':'Night'}`],['maps',`Phone-Map-${theme==='day'?'Day':'Night'}`],['quests','Phone-Quests-Day'],['tour-stamps','Phone-Stamps-Day'],['messages','Phone-Messages-Day'],['friends','Phone-Friends-Day'],['home','Phone-House-Day'],['quan','Phone-Quan-Day'],['activities','Phone-Activities-Day'],['photo','Phone-Camera-Night'],['settings','Phone-Settings-Night'],['guide',null]]){
     try{
      const mounted=await g.pg.evaluate(async app=>(await import('/js/phone/registry.js')).openPhone(app==='launcher'?undefined:app),app);
      assert.equal(mounted,true,`app ${app} must actually mount`);
      await g.pg.waitForTimeout(650);
      await compare(g.pg,`${device}-${theme}-${app}`,reference,viewport.width);
      report.screens.push({device,theme,app,tier:g.tier,gpu:g.gpu,audit:await g.pg.evaluate(audit,'#phone')});save();
     }catch(error){report.errors.push({device,theme,app,error:error.message});save();}
    }
   }
   report.errors.push(...g.errors.map(error=>({device,error})));report.httpErrors.push(...g.failedResponses.map(error=>({device,...error})));save();
  }finally{await g.close();}
 }
 }
 finish();
}catch(error){report.error=error.stack;report.status='FAIL';save();throw error;}
finally{await new Promise(resolve=>host.close(resolve));}
