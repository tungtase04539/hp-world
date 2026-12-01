// Functional Chromium checks for J13aG. Run separately from node --test; no timing/perf claims.
// PW_PATH and CHROME_PATH may point to the host's installed browser tools.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const arg=(name,fallback)=>{const i=process.argv.indexOf('--'+name);return i<0?fallback:process.argv[i+1];};
const root=path.resolve(arg('root',fileURLToPath(new URL('../',import.meta.url)))),out=arg('out','/work/evidence/j13aG'),mode=arg('mode','dom');
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(pathname==='/__j13ag_dom.html')return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><html lang="vi" data-theme="day"><head><link rel="stylesheet" href="/css/ui3/tokens.css"><link rel="stylesheet" href="/css/ui3/board3d.css"><link rel="stylesheet" href="/css/ui3/apps4.css"></head><body></body></html>');
  const filename=path.resolve(root,'.'+pathname);if(!filename.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.stat(filename,(err,stat)=>{if(err||!stat.isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(filename).pipe(res);});
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio'],timeout:180000});
const summary={mode,root,checks:[],pageerrors:[],requests:[],pass:false};
const save=()=>fs.writeFileSync(path.join(out,mode+'-summary.json'),JSON.stringify(summary,null,2)+'\n');
try{
  const context=await browser.newContext({viewport:{width:844,height:390},serviceWorkers:'block'}),page=await context.newPage();
  page.on('pageerror',e=>summary.pageerrors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))summary.requests.push({url:r.url(),status:r.status()});});
  await page.goto(origin+'/__j13ag_dom.html');
  await page.evaluate(async()=>{
    const {createBoardHUD}=await import('/js/act3d/board-hud.js');
    const hud=createBoardHUD({isTouch:()=>true,onOption(){},onResign(){window.resigned=true;}});
    hud.gameChanged({id:'xiangqi',nearSide:'red',farSide:'black',labels:{near:{vi:'Bạn'},far:{vi:'Ông cụ'}},options:[
      {key:'npc',label:{vi:'Đối thủ'},values:[[true,{vi:'Ông cụ'}],[false,{vi:'Người chơi'}]]},
      {key:'level',label:{vi:'Trình độ'},values:[[1,{vi:'Mới chơi'}],[2,{vi:'Vừa sức'}],[3,{vi:'Lão luyện'}]]},
      {key:'clock',label:{vi:'Đồng hồ'},values:[[0,{vi:'Không giới hạn'}],[180000,{vi:'3 phút'}],[300000,{vi:'5 phút'}]]}
    ]});document.querySelector('.b3-options').hidden=false;
  });
  const options=await page.evaluate(()=>{
    const sheet=document.querySelector('.b3-options');sheet.scrollTop=sheet.scrollHeight;const button=sheet.querySelector('.b3-sheet-actions button'),s=sheet.getBoundingClientRect(),b=button.getBoundingClientRect();
    return {top:s.top,bottom:s.bottom,height:s.height,maxHeight:getComputedStyle(sheet).maxHeight,overflowY:getComputedStyle(sheet).overflowY,grid:getComputedStyle(sheet.querySelector('.b3-option')).gridTemplateColumns,scrollTop:sheet.scrollTop,scrollHeight:sheet.scrollHeight,clientHeight:sheet.clientHeight,resign:{top:b.top,bottom:b.bottom,text:button.textContent,visible:b.top>=s.top&&b.bottom<=s.bottom}};
  });summary.checks.push({options});save();
  assert.equal(options.top,12);assert.equal(options.maxHeight,'366px');assert.equal(options.overflowY,'auto');assert.ok(options.grid.startsWith('76px '));assert.ok(options.resign.visible);assert.ok(options.bottom<=378);
  await page.locator('.b3-sheet-actions button').first().click();assert.equal(await page.evaluate(()=>window.resigned),true);
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(async()=>{
    document.body.replaceChildren();const {mountBoardDirectory}=await import('/js/ui3/board-directory.js');const phone=document.createElement('div');phone.id='phone';const host=document.createElement('div');host.className='u3-apps4';host.style.cssText='width:366px;margin:0 auto';phone.append(host);document.body.append(phone);
    mountBoardDirectory(host,{lang:'vi',openApp(){}},{tables:[{id:'chess-opera',vi:'Bàn đá vườn hoa Nhà hát',en:'Opera',x:0,z:0}],dist:()=>2,routeOrSit(){},setDestination(){},api:{states:new Map(),boards:{get:()=>null}}});
  });
  const directory=await page.evaluate(()=>{
    const row=document.querySelector('.a4-board-row'),name=row.querySelector('strong'),sub=row.querySelector('small'),button=row.querySelector('button'),distance=row.querySelector('.a4-board-distance');
    const checkLine=e=>{const s=getComputedStyle(e);return {height:e.getBoundingClientRect().height,lineHeight:parseFloat(s.lineHeight),whiteSpace:s.whiteSpace,overflow:s.overflow,textOverflow:s.textOverflow};};const b=button.getBoundingClientRect(),s=getComputedStyle(button),d=getComputedStyle(distance);
    return {name:checkLine(name),sub:checkLine(sub),button:{width:b.width,height:b.height,label:button.getAttribute('aria-label'),color:s.color,background:s.backgroundColor},distance:{weight:d.fontWeight,size:d.fontSize},overflow:document.documentElement.scrollWidth>innerWidth};
  });summary.checks.push({directory});save();
  for(const text of [directory.name,directory.sub]){assert.equal(text.whiteSpace,'nowrap');assert.ok(text.height<=text.lineHeight+.1);assert.equal(text.textOverflow,'ellipsis');}
  assert.equal(directory.button.width,44);assert.equal(directory.button.height,32);assert.equal(directory.button.label,'Chỉ đường tới Bàn đá vườn hoa Nhà hát');assert.equal(directory.distance.weight,'700');assert.equal(directory.distance.size,'18px');assert.equal(directory.overflow,false);
  assert.deepEqual(summary.pageerrors,[]);assert.deepEqual(summary.requests,[]);summary.pass=true;
}catch(error){summary.error=error.stack;process.exitCode=1;}finally{save();await browser.close();await new Promise(r=>server.close(r));}
console.log(JSON.stringify(summary));
