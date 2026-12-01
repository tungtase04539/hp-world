// CPU Chromium before/after review; never a GPU performance benchmark.
// node tools/qa/g23/fix_shots.mjs --phase before --base <commit>
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {execFileSync} from 'node:child_process';
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
const arg=(name,fallback)=>process.argv.includes('--'+name)?process.argv[process.argv.indexOf('--'+name)+1]:fallback;
const phase=arg('phase','after'),base=arg('base','f25cde7'),root=process.cwd(),out=path.resolve(arg('out','/work/evidence/g23f/'+phase));fs.mkdirSync(out,{recursive:true});
const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.svg':'image/svg+xml'};
const originals=new Map();if(phase==='before')for(const file of execFileSync('git',['ls-tree','-r','--name-only',base,'js/interior/special','css/v2/special.css'],{encoding:'utf8'}).trim().split('\n'))originals.set(file,execFileSync('git',['show',base+':'+file]));
const server=http.createServer((req,res)=>{const rel=decodeURIComponent(new URL(req.url,'http://x').pathname).replace(/^\/+/,''),file=path.resolve(root,rel);if(!file.startsWith(root+'/')){res.writeHead(403).end();return;}try{const data=originals.get(rel)??fs.readFileSync(file);res.writeHead(200,{'Content-Type':mime[path.extname(rel)]??'application/octet-stream','Cache-Control':'no-store'});res.end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const result={phase,base,renderer:'CPU SwiftShader; functional/visual evidence only',shots:[],errors:[],requests:[],checks:[]};
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(result,null,2));
try{
 for(const [device,width,height,touch] of [['pc',1280,720,false],['phone',390,844,true],['compact',640,360,true],['narrow-pc',390,844,false],['tablet',1280,720,true]]){
  if(!arg('devices','pc,phone,compact').split(',').includes(device))continue;
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,deviceScaleFactor:1,serviceWorkers:'block'});const page=await context.newPage();
  page.on('pageerror',e=>result.errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')result.errors.push(m.text());});page.on('response',r=>{if(r.status()>=400)result.requests.push({url:r.url(),status:r.status()});});
  await page.goto(`http://127.0.0.1:${server.address().port}/tools/qa/g23/fix_fixture.html?tier=${arg('tier','3')}`);await page.waitForFunction(()=>window.__ready,{},{timeout:120000});
  async function shot(name){await page.evaluate(async()=>{await document.fonts.ready;draw();});await page.screenshot({path:path.join(out,device+'_'+name+'.png'),timeout:120000});
   const meta=await page.evaluate(()=>{const visible=e=>!!e&&getComputedStyle(e).display!=='none'&&!!e.getClientRects().length;const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,scroll:e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1};};return {...__meta(),hud:[...document.querySelectorAll('.g23SpecialPanel button,.g23SpecialPanel h2,.g23Help')].filter(visible).map(e=>({text:e.textContent,...rect(e)})),stockVisible:visible(document.getElementById('touchControls'))};});
   result.shots.push({device,name,file:device+'_'+name+'.png',...meta});save();console.log('SHOT',device,name);
  }
  await page.evaluate(async()=>{await __g23.enter('nha_hat_lobby');await __g23.setCell('nhahat_khan_phong');__g23.setPosition({x:11,z:9.2});__g23.setShowStateOverride('show');draw();draw(3);});await shot('hall_show');
  if(device==='pc'){const luminance=await page.evaluate(()=>__luminance());result.checks.push({device,state:'show',luminance});save();if(phase!=='before'&&(luminance.seatContrast<3||luminance.carpetContrast<3))throw Error('show luminance '+JSON.stringify(luminance));}
  if(device==='pc'){await page.evaluate(()=>{__g23.setShowStateOverride('idle');draw(3);});await shot('hall_idle');const luminance=await page.evaluate(()=>__luminance());result.checks.push({device,state:'idle',luminance});save();if(phase!=='before'&&(luminance.seatContrast<3||luminance.carpetContrast<3))throw Error('idle luminance '+JSON.stringify(luminance));await page.evaluate(()=>{__g23.setPosition({x:11,z:3.7});__g23.setShowStateOverride('show');draw();draw(3);});await shot('stage_show');}
  await page.evaluate(async()=>{await __g23.leave();await __g23.enter('cho_sat_hall');__g23.setPosition({x:5.2,z:2.85});draw();});await shot('market_hud');
  if(phase==='after'){
   const check=await page.evaluate(()=>{
    const visible=e=>getComputedStyle(e).display!=='none'&&!!e.getClientRects().length;
    const buttons=[...document.querySelectorAll('.g23SpecialPanel button')].filter(visible),rects=buttons.map(e=>({e,r:e.getBoundingClientRect()}));
    const fit=rects.every(({e,r})=>r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&r.width>=48&&r.height>=48&&e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1);
    const overlap=rects.some((a,i)=>rects.slice(i+1).some(b=>a.r.x<b.r.right&&a.r.right>b.r.x&&a.r.y<b.r.bottom&&a.r.bottom>b.r.y));
    const dpad=[...document.querySelectorAll('.g23Move')].filter(visible).length;
    const occupied=[...document.querySelectorAll('.g23TopChip,.g23CommandBar,.g23MoveButtons')].filter(visible).reduce((n,e)=>{const r=e.getBoundingClientRect();return n+r.width*r.height;},0)/(innerWidth*innerHeight);
    const hint=document.querySelector('.g23Help'),hintFits=!visible(hint)||(hint.scrollHeight<=hint.clientHeight+1&&hint.scrollWidth<=hint.clientWidth+1);
    return {fit,overlap,dpad,occupied,hintFits,stockHidden:!visible(document.getElementById('touchControls')),primary:buttons.some(b=>b.textContent==='E · Thuê sạp')};
   });result.checks.push({device,...check});if(!check.fit||check.overlap||check.occupied>.25||!check.hintFits||!check.stockHidden||!check.primary||check.dpad!==(touch?4:0))throw Error('HUD check '+JSON.stringify(check));
   if(touch){
    const p=await page.locator('[data-direction=ArrowRight]').boundingBox(),before=await page.evaluate(()=>__g23.snapshot.player.x);
    await page.mouse.move(p.x+p.width/2,p.y+p.height/2);await page.mouse.down();const moved=await page.evaluate(()=>{draw(.1);return __g23.snapshot.player.x;});await page.mouse.up();const released=await page.evaluate(()=>{draw(.1);return __g23.snapshot.player.x;});
    if(!(moved>before)||released!==moved)throw Error('dpad hold/release');
   }
   await page.locator('.g23Primary').click();await page.waitForFunction(()=>window.__phone?.[0]==='shop4');
   result.checks.push({device,primaryTap:true,dpadHoldRelease:touch});
  }
  if(process.argv.includes('--market-tour')&&device==='pc'){
   await page.evaluate(async()=>{const {stallSlots}=await import('/js/interior/special/layout.js');__g23.setLotStates(Object.fromEntries(stallSlots().map(s=>[s.slotId,{holder:'other',open:true,level:3}])));});
   for(const cell of ['chosat_1A','chosat_1B','chosat_1C','chosat_2A','chosat_2B','chosat_2C']){await page.evaluate(async cell=>{await __g23.setCell(cell);__g23.setPosition({x:15,z:11.4});draw();},cell);await shot(cell);}
   await page.evaluate(async()=>{await __g23.setCell('chosat_1A');__g23.setPosition({x:6.8,z:2.85});draw();});await shot('truss_fade');
   await page.evaluate(()=>{__g23.setPosition({x:13,z:10.65});draw();});await shot('column_fade');
  }
  await page.evaluate(async()=>{await __g23.leave();draw();});const restored=await page.evaluate(()=>getComputedStyle(document.getElementById('touchControls')).display!=='none');result.checks.push({device,stockRestored:restored===touch});if(restored!==touch)throw Error('stock controls not restored');
  await context.close();
 }
 if(result.errors.length||result.requests.length)throw Error('browser errors');result.pass=true;
}catch(e){result.pass=false;result.failure=String(e.stack??e);process.exitCode=1;console.error(e);}finally{save();await browser.close();server.close();}
