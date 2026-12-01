// Offline layout evidence for real rep/cups and G14. No world or GPU claims.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../../../',import.meta.url)),args=process.argv.slice(2);
const outIndex=args.indexOf('--out'),out=path.resolve(outIndex<0?'/work/evidence/nxkb/viewport':args[outIndex+1]);
fs.mkdirSync(out,{recursive:true});
const summary={kind:'CPU Chromium functional/layout fixture; no world, GPU performance or visual parity certification',
  browserSessions:0,frames:[],errors:[],consoleErrors:[],failedRequests:[],pass:false};
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
save();
const html=`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/css/ui3/tokens.css"><link rel="stylesheet" href="/css/ui3/fonts.css"><link rel="stylesheet" href="/css/ui3/components.css">
<link rel="stylesheet" href="/css/v2/rep.css"><link rel="stylesheet" href="/css/v2/cups.css">
<style>html,body{margin:0;min-width:0;background:var(--bg);color:var(--ink);font-family:var(--font-ui)}#phone{box-sizing:border-box;width:min(100%,680px);margin:auto;min-width:0}#samples{display:flex;flex-direction:column;align-items:flex-start;gap:12px;padding:16px;min-width:0;box-sizing:border-box}</style>
<script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><main id="phone"><div id="screen"></div><div id="samples"></div></main></html>`;
const types={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;res.setHeader('Cache-Control','no-store');
  if(pathname==='/'){res.writeHead(200,{'content-type':'text/html;charset=utf-8'}).end(html);return;}
  if(pathname==='/favicon.ico'){res.writeHead(204).end();return;}
  try{
    const file=path.resolve(root,'.'+decodeURIComponent(pathname));if(!file.startsWith(root))throw Error('outside_fixture_root');
    res.writeHead(200,{'content-type':types[path.extname(file)]??'application/octet-stream'}).end(fs.readFileSync(file));
  }catch{res.writeHead(404).end();}
});

async function boot(){
  const [{mount},{createCupsTab},{createV2Kit},data]=await Promise.all([
    import('/js/phone/rep.js'),import('/js/v2/cups_tab.js'),import('/js/ui/v2kit.js'),import('/tests/v2/fixtures/nx56/data.mjs')]);
  let dispose=()=>{};
  window.nx56={async mount(options){
    dispose();document.getElementById('screen').replaceChildren();document.getElementById('samples').replaceChildren();
    const {app,lang,theme,glass,motion}=options;Object.assign(document.documentElement.dataset,{theme,glass,motion});document.documentElement.lang=lang;
    const f=data.sessionFixture({lang}),host=document.getElementById('screen');
    if(app==='rep'){const stop=mount(host,f.ctx);dispose=stop;await stop.ready;}
    else{const cups=createCupsTab(f.ctx);dispose=()=>cups.dispose();cups.show(host,app==='ranking'?'ranking':'cups');await cups.refresh();}
    const kit=createV2Kit({doc:document,lang,tier:1}),samples=document.getElementById('samples');
    const division={id:'long_title',title:{vi:'Những người chơi có tên rất dài tại thành phố Hải Phòng và khu vực bến cảng cùng các vùng lân cận',en:'Players with deliberately long names from the city and the harbour district and the surrounding areas'}};
    samples.append(kit.render.CupDivisionBadge({division}),kit.render.OrdinalRankBadge({position:Number.MAX_SAFE_INTEGER}),
      kit.render.OrdinalRankBadge({position:1,podium:true}),kit.render.OrdinalRankBadge({position:0}));
    // Updates must keep the same semantics and the full title at each size.
    kit.update(samples.firstElementChild,{division});
    await document.fonts.ready;await Promise.all([...document.querySelectorAll('link[rel="stylesheet"]')].map(link=>link.sheet?Promise.resolve():new Promise((resolve,reject)=>{link.addEventListener('load',resolve,{once:true});link.addEventListener('error',reject,{once:true});})));
    return {readyCalls:f.readyCalls,calls:f.calls.map(c=>({path:c.path,method:c.method}))};
  },dispose:()=>dispose()};
}

function measure(){
  const rect=el=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
  const failures=[],badges=[...document.querySelectorAll('.v2k-ordinal-rank-badge,.v2k-cup-division-badge')].map(el=>{
    const bounds=rect(el),s=getComputedStyle(el),clipped=[];
    for(let p=el.parentElement;p;p=p.parentElement){const cs=getComputedStyle(p),r=rect(p);
      if(['hidden','clip','auto','scroll'].includes(cs.overflowX)&&(bounds.left<r.left-1||bounds.right>r.right+1))clipped.push({axis:'x',tag:p.tagName,bounds:r});
      if(['hidden','clip'].includes(cs.overflowY)&&(bounds.top<r.top-1||bounds.bottom>r.bottom+1))clipped.push({axis:'y',tag:p.tagName,bounds:r});
    }
    const content=[...el.querySelectorAll('span,svg')].map(child=>{
      const r=rect(child),cs=getComputedStyle(child);let textBounds=null;
      if(child.textContent){const range=document.createRange();range.selectNodeContents(child);textBounds={rects:[...range.getClientRects()].map(r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom}))};}
      return {tag:child.tagName,text:child.textContent,...r,clientWidth:child.clientWidth,scrollWidth:child.scrollWidth,fontSize:cs.fontSize,lineHeight:cs.lineHeight,textBounds};
    });
    const item={name:el.getAttribute('aria-label'),role:el.getAttribute('role'),title:el.title,value:el.textContent,...bounds,display:s.display,
      clientWidth:el.clientWidth,scrollWidth:el.scrollWidth,tier:el.dataset.tier,tone:el.dataset.tone,clipped,content};
    if(item.role!=='img'||!item.name||item.title!==item.name||item.width<=0||item.height<=0||item.left<-1||item.right>innerWidth+1||clipped.length)failures.push({kind:'badge-bounds-or-semantics',item});
    if(item.scrollWidth>item.clientWidth+1)failures.push({kind:'badge-overflow',item});
    if(el.querySelector('button,a,input,[role="button"],[aria-label]'))failures.push({kind:'badge-interactive-or-duplicate-name',name:item.name});
    for(const child of content){
      if(child.left<bounds.left-1||child.right>bounds.right+1||child.top<bounds.top-1||child.bottom>bounds.bottom+1||child.scrollWidth>child.clientWidth+1)failures.push({kind:'badge-child-clipped',name:item.name,child,bounds});
      for(const r of child.textBounds?.rects??[])if(r.left<bounds.left-1||r.right>bounds.right+1||r.top<bounds.top-2||r.bottom>bounds.bottom+2)failures.push({kind:'badge-text-clipped',name:item.name,rect:r,bounds});
    }
    return item;
  });
  const controls=[...document.querySelectorAll('button,select')].map(el=>({name:el.getAttribute('aria-label')||el.textContent,disabled:el.disabled,...rect(el)}));
  for(const c of controls)if(c.width<44||c.height<44)failures.push({kind:'control-size',control:c});
  const rankings=[...document.querySelectorAll('.v2-cups-ranking li')].map(el=>{const value=el.querySelector('.v2-cups-value');return {display:getComputedStyle(el).display,row:rect(el),value:rect(value),rank:el.querySelector('.v2-cups-rank').textContent};});
  for(const r of rankings)if(r.display!=='flex'||r.rank.includes('.')||Math.abs(r.row.right-r.value.right)>1)failures.push({kind:'ranking-alignment',row:r});
  const repValues=[...document.querySelectorAll('.v2-rep-rows li')].map(el=>({row:rect(el),value:rect(el.querySelector('.v2k-standing-value')),paddingRight:parseFloat(getComputedStyle(el).paddingRight)}));
  for(const r of repValues)if(Math.abs(r.row.right-r.value.right-r.paddingRight)>1)failures.push({kind:'rep-value-alignment',row:r});
  const position=document.querySelector('.v2-cups-position'),positionInfo=position?{tag:position.tagName,text:position.textContent,fontSize:parseFloat(getComputedStyle(position).fontSize)}:null;
  if(positionInfo&&(positionInfo.tag!=='P'||positionInfo.fontSize<22))failures.push({kind:'position-contract',positionInfo});
  const chips=[...document.querySelectorAll('.v2-cups-chip')].map(el=>({tag:el.tagName,border:getComputedStyle(el).borderWidth,...rect(el)}));
  for(const chip of chips)if(chip.tag!=='SPAN'||chip.border!=='0px'||chip.height>=44)failures.push({kind:'chip-contract',chip});
  const viewport={width:innerWidth,height:innerHeight,clientWidth:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,bodyScrollWidth:document.body.scrollWidth};
  if(viewport.scrollWidth>viewport.width)failures.push({kind:'horizontal-overflow',viewport});
  return {viewport,badges,controls,rankings,repValues,position:positionInfo,chips,failures};
}

let browser;
try{
  const chrome=process.env.CHROME_PATH||'/usr/bin/chromium';fs.accessSync(chrome,fs.constants.X_OK);summary.executable=chrome;
  const {chromium}=await import('/usr/local/lib/node_modules/playwright-core/index.mjs');
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  browser=await chromium.launch({executablePath:chrome,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});summary.browserSessions++;save();
  const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(20000);
  page.on('pageerror',e=>{summary.errors.push(e.message);save();});page.on('console',m=>{if(m.type()==='error'){summary.consoleErrors.push(m.text());save();}});
  page.on('requestfailed',r=>summary.failedRequests.push({url:r.url(),error:r.failure()?.errorText}));page.on('response',r=>{if(r.status()>=400)summary.failedRequests.push({url:r.url(),status:r.status()});});
  await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.evaluate(boot);
  for(const [width,height]of [[390,844],[844,390],[1280,900]])for(const [theme,lang,glass,motion]of [['day','vi','blur','full'],['night','en','solid','reduced']]){
    await page.setViewportSize({width,height});await page.emulateMedia({reducedMotion:motion==='reduced'?'reduce':'no-preference'});
    for(const app of ['rep','cups','ranking']){
      const options={app,width,height,theme,lang,glass,motion},ready=await page.evaluate(o=>nx56.mount(o),options),result=await page.evaluate(measure);
      const frame={...options,ready,...result};summary.frames.push(frame);save();
      assert.ok(ready.readyCalls>0);assert.ok(result.badges.length>4);assert.equal(result.failures.length,0,JSON.stringify({options,failures:result.failures}));
      const accessibleName=app==='cups'?(lang==='vi'?'Bảng Tân binh':'Division Rookie'):(lang==='vi'?'Hạng 214':'Rank 214');
      frame.accessibleImages={name:accessibleName,count:await page.getByRole('img',{name:accessibleName,exact:true}).count()};
      assert.ok(frame.accessibleImages.count>=2,'real consumer badges are exposed with the exact accessible name');
      // Full-page captures include the largest ordinal and long-title samples below the actual view.
      const file=`${app}-${width}x${height}-${theme}-${lang}.png`;await page.screenshot({path:path.join(out,file),fullPage:true,timeout:30000});frame.screenshot=file;save();
    }
  }
  await page.evaluate(()=>nx56.dispose());assert.deepEqual(summary.errors,[]);assert.deepEqual(summary.consoleErrors,[]);assert.deepEqual(summary.failedRequests,[]);
  summary.pass=true;
}catch(error){summary.error=error.stack;console.error(error);process.exitCode=1;}
finally{await browser?.close();if(server.listening)await new Promise(resolve=>server.close(resolve));save();}
console.log(JSON.stringify({pass:summary.pass,browserSessions:summary.browserSessions,frames:summary.frames.length,failures:summary.frames.flatMap(f=>f.failures).length,errors:summary.errors.length,consoleErrors:summary.consoleErrors.length,failedRequests:summary.failedRequests.length}));
