// Static DOM/contrast probe. One browser; no game, theme clock, WebGL or perf claim.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {loadTables} from './harness.mjs';
import {REL_LEVELS} from '../../js/shared/v2/npc.js';
const root=path.resolve(new URL('../../',import.meta.url).pathname);
const arg=process.argv.indexOf('--out'),out=arg>=0?process.argv[arg+1]:'/work/evidence/g14';
fs.mkdirSync(out,{recursive:true});
const summary={frames:[],checks:{},failures:[],pageerrors:[],httpErrors:[],shots:[],pass:false};
const save=()=>fs.writeFileSync(path.join(out,'gallery.json'),JSON.stringify(summary,null,2)+'\n');
async function boot(){
 const k=await import('/js/ui/v2kit.js?g14=1');
 const {tables,levels}=window.probeInput;
 window.k=k;window.models=[];window.kits=[];
 const fixtures=(name,state)=>{
  const p={state,title:'Bốc xếp · Bãi 3',rank:0,jobGroup:'port',place:'Cảng Hoàng Diệu',distance:240,minutes:6,payMin:21000,payMax:33000,xp:15,expires:{hour:15,minute:0},mods:[{kind:'night',frac:.15},{kind:'rain',frac:.2},{kind:'peak',frac:.1}],group:{count:2,max:4},remainingMs:state==='urgent'?45000:200000,nextPlace:'12 Điện Biên Phủ · 180 m',value:1.18,cap:120000,pay:26000,hourRate:tables.economy.rates.hoc_viec,quality:1.18,talentXp:12,price:38500,factor:1.1,levels,points:84,zone:'Phố cổ Hoàng Văn Thụ',position:7,etaMs:9*86400000,wallet:31000000,buyPrice:30000000,rentPrice:80000,condition:64,fuel:2.1,fuelMax:4,rangeKm:63,fuelPrice:1600,repairPrice:24000,renter:'Hà',driverLine:'Chú Lâm lái · 30.000 đ/ngày chạy',kind:'eat',seller:'Tùng',limit:'Hôm nay còn 1 / 2 lần với quán này',facts:[{label:'Món ăn',value:'Bánh đa cua · 38.000 đ'},{label:'Bụng no',value:'+45'}],actionLabel:'Gọi món · 38.000 đ',lead:'Tàu vào cảng',hoursLeft:2,route:'02',stops:['Nhà hát','Chợ Sắt','Cảng'],current:1,nextStop:'Chợ Sắt',name:'Nhà hát lớn',today:2,img96:'/assets/v2/D1/icons/app-so-hai-phong.svg?size=96',img160:'/assets/v2/D1/icons/app-so-hai-phong.svg?size=160',zoneHint:'Ở Tam Bạc – Chợ Sắt',job:tables.jobs.rows.find(j=>j.id==='phu_bep')};
  if(name==='RunningTaskCard')p.title='Giao hàng · 3/5 điểm';
  if(name==='EmptyState')delete p.title;
  if(name==='RankBadge')p.rank=state==='small'?3:0;
  if(name==='PayBreakdown'){if(state==='decay')p.decay={job:'Bốc xếp',minutes:150,factor:.7};if(state==='cap')p.capLoss=4000;}
  if(name==='DailyCapStrip'){p.cap=tables.economy.dailyCaps.first;p.earned=state==='full'?p.cap:state==='near'?p.cap*.95:820000;p.u18=['u18','out-of-time'].includes(state);p.minutesLeft=state==='out-of-time'?0:34;p.boostActive=state==='u18';p.boostMinutesLeft=12;}
  if(name==='TillWidget'){p.value=state==='empty'?0:state==='full'?p.cap:84000;p.total=210000;p.totalCap=350000;p.level=2;p.collected=84000;}
  if(name==='RelationMeter'){p.points=levels.find(r=>r.id===state)?.min??84;if(state==='flash')p.gain=6;}
  if(name==='QueueCard'){p.remainingMs=223200000;p.title=state==='offered'?'Mặt tiền 07 · 24 Điện Biên Phủ':p.zone;}
  if(name==='VehicleCard'){p.title='Xe tải nhỏ';p.condition={self:70,npc:69,idle:29,rented:10,broken:9}[state];p.remainingMs=64800000;}
  if(name==='ServicePrompt'){p.title='Ăn ở quán của Tùng';p.reason='funds';}
  if(name==='SkeletonRows')p.elapsedMs=state==='delayed'?3000:2500;
  if(name==='ProgressRing'){p.value=state==='low'?12:70;p.max=100;p.label=state==='low'?'Đói':'Bụng no';p.low=state==='low';}
  return p;
 };
 window.fixtures=fixtures;
 window.mount=async({width,theme,glass,motion='full',tier=2,lang='vi',gray=false})=>{
  document.documentElement.dataset.theme=theme;document.documentElement.dataset.glass=glass;document.documentElement.dataset.motion=motion;document.documentElement.lang=lang;
  const main=document.getElementById('gallery');main.replaceChildren();main.className=width>=1280?'probe-desktop':'probe-phone';main.style.filter=gray?'grayscale(1)':'';
  window.models=[];window.kits=[];
  for(const layout of width>=1280?['F-PC','F-PCW']:['F-TP']){
   const kit=k.createV2Kit({tables,lang,tier});kit.ensureCss();kit.ensureCss();window.kits.push(kit);
   const panel=document.createElement('div');panel.className='probe-panel '+(layout==='F-PCW'?'probe-wide':'');panel.dataset.frame=layout;
   const grid=document.createElement('div');grid.className='probe-grid';panel.append(grid);main.append(panel);
   let cases=k.KIT_COMPONENTS.flatMap(entry=>entry.states.map(state=>({name:entry.name,state,props:fixtures(entry.name,state)})));
   cases.push(...[1,2,3].map(rank=>({name:'RankBadge',state:'rank-'+rank,props:{rank}})));
   cases.push(...['limit','busy','solo'].map(reason=>({name:'ServicePrompt',state:'blocked-'+reason,props:{...fixtures('ServicePrompt','blocked'),reason}})));
   cases.push({name:'QueueCard',state:'offered-rent',props:{...fixtures('QueueCard','offered'),wallet:0}});
   cases.push(...['01','03'].map(route=>({name:'RouteStrip',state:'riding-'+route,props:{...fixtures('RouteStrip','riding'),route}})));
   if(gray)cases=cases.filter(c=>['RankBadge','RelationMeter','QueueCard','VehicleCard','RouteStrip','OfferCard'].includes(c.name));
   for(const c of cases){
    c.props.wide=layout==='F-PCW';c.props.pc=layout!=='F-TP';
    const sample=document.createElement('article');sample.className='probe-sample';sample.dataset.case=c.name+'/'+c.state;
    const caption=document.createElement('p');caption.className='probe-caption';caption.textContent=c.name+' · '+c.state;sample.append(caption);
    const view=kit.render[c.name](c.props);sample.append(view);grid.append(sample);window.models.push({layout,name:c.name,state:c.state,props:c.props});
   }
  }
  await Promise.all(['Be Vietnam Pro','Baloo 2','Saira Condensed'].map(f=>document.fonts.load('700 16px "'+f+'"','ệ')));
  await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  return {models:window.models.length,links:document.querySelectorAll('link[data-v2kit]').length};
 };
 window.audit=()=>{
  const failures=[],checks={labels:0,contrast:0,targets:0,spacing:0,progressbars:0,states:0,spriteUses:0},round=n=>Math.round(n*1000)/1000;
  const identify=el=>({case:el.closest('.probe-sample')?.dataset.case,frame:el.closest('.probe-panel')?.dataset.frame,cls:el.getAttribute('class')||'',text:(el.textContent||'').trim().slice(0,120)});
  const fail=(kind,el,more={})=>failures.push({kind,...identify(el),...more});
  const rgba=value=>{
   const nums=value.match(/[\d.]+/g)?.map(Number);if(!nums||nums.length<3)return [0,0,0,0];const scale=value.startsWith('color(srgb')?255:1;return [nums[0]*scale,nums[1]*scale,nums[2]*scale,nums.length>3?nums[3]:1];
  };
  const over=(a,b)=>{const alpha=a[3]+b[3]*(1-a[3]);return alpha?[0,1,2].map(i=>(a[i]*a[3]+b[i]*b[3]*(1-a[3]))/alpha).concat(alpha):[0,0,0,0];};
  const swatch=document.createElement('div');swatch.style.background='var(--bg)';document.body.append(swatch);const base=rgba(getComputedStyle(swatch).backgroundColor);swatch.remove();
  const background=el=>{const chain=[];for(let n=el;n;n=n.parentElement)chain.unshift(n);let bg=base;for(const n of chain)bg=over(rgba(getComputedStyle(n).backgroundColor),bg);return bg;};
  const luminance=c=>c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  const roots=[...document.querySelectorAll('.v2k-root')];
  if(document.documentElement.scrollWidth>innerWidth+1)failures.push({kind:'viewport-overflow',scroll:document.documentElement.scrollWidth,width:innerWidth});
  for(const panel of document.querySelectorAll('.probe-panel'))if(panel.scrollWidth>panel.clientWidth+1)fail('panel-overflow',panel,{scroll:panel.scrollWidth,width:panel.clientWidth});
  for(const root of roots){checks.states++;if(!root.getAttribute('aria-label')?.trim())fail('missing-state-word',root);}
  for(const el of document.querySelectorAll('.v2k-root, .v2k-root *')){
   const style=getComputedStyle(el),box=el.getBoundingClientRect();
   if(el.getAttribute('role')==='progressbar'){checks.progressbars++;if(box.width<1||box.height<6)fail('invisible-progressbar',el,{width:box.width,height:box.height});for(const key of ['aria-valuenow','aria-valuemin','aria-valuemax','aria-valuetext'])if(!el.hasAttribute(key))fail('bar-aria',el,{key});}
   if(el.classList.contains('v2k-bar')){const fill=el.querySelector('.v2k-bar-fill'),min=Number(el.getAttribute('aria-valuemin')),max=Number(el.getAttribute('aria-valuemax')),now=Number(el.getAttribute('aria-valuenow')),expected=(now-min)/(max-min);if(Math.abs(fill.getBoundingClientRect().width-box.width*expected)>1)fail('bar-fill-geometry',el);}
   if(!box.width||!box.height||style.display==='none'||style.visibility==='hidden')continue;
   if(document.documentElement.dataset.glass==='solid'&&style.backdropFilter!=='none')fail('solid-blur',el,{filter:style.backdropFilter});
   if(el.namespaceURI==='http://www.w3.org/2000/svg')continue;
   const texts=[...el.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim());if(!texts.length)continue;
   checks.labels++;
   if(!el.hasAttribute('data-v2k-ellipsis')&&el.scrollWidth>el.clientWidth+1)fail('clipped-label',el,{scroll:el.scrollWidth,width:el.clientWidth});
   if(el.closest(':disabled,[data-v2k-faded="true"]'))continue;
   const bg=background(el),fg=over(rgba(style.color),bg),l1=luminance(fg),l2=luminance(bg),ratio=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05),size=parseFloat(style.fontSize),weight=parseFloat(style.fontWeight),minimum=size>=24||size>=18.66&&weight>=700?3:4.5;checks.contrast++;
   if(ratio+.005<minimum)fail('contrast',el,{ratio:round(ratio),minimum,color:style.color,background:bg.map(round)});
  }
  const controls=[...document.querySelectorAll('.v2k-root button,.v2k-root input[type="range"]')];
  for(const el of controls){const r=el.getBoundingClientRect();checks.targets++;if(!el.textContent.trim()&&!el.getAttribute('aria-label')?.trim())fail('unnamed-control',el);if(r.width<43.99||r.height<43.99)fail('small-target',el,{width:r.width,height:r.height});}
  // Audit all control pairs within each sample, including controls in separate rows.
  for(const sample of document.querySelectorAll('.probe-sample')){
   const els=[...sample.querySelectorAll('button,input[type="range"]')];
   for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){
    const a=els[i].getBoundingClientRect(),b=els[j].getBoundingClientRect(),dx=Math.max(0,a.left-b.right,b.left-a.right),dy=Math.max(0,a.top-b.bottom,b.top-a.bottom);checks.spacing++;
    if(Math.hypot(dx,dy)<7.99)fail('target-spacing',els[i],{other:els[j].textContent,gap:round(Math.hypot(dx,dy))});
   }
  }
  const fonts={};for(const family of ['Be Vietnam Pro','Baloo 2','Saira Condensed'])fonts[family]=document.fonts.check('700 16px "'+family+'"','ệ');
  for(const use of document.querySelectorAll('.v2k-glyph use')){checks.spriteUses++;try{const b=use.getBBox();if(b.width===0&&b.height===0)fail('empty-glyph',use,{href:use.getAttribute('href')});}catch(error){fail('glyph-error',use,{error:String(error)});}}
  if(document.querySelector('text,tspan'))failures.push({kind:'svg-text'});
  if(document.querySelectorAll('link[data-v2kit]').length!==1)failures.push({kind:'duplicate-css'});
  return {checks,failures,fonts};
 };
 window.ready=true;
}
const input={tables:loadTables(),levels:REL_LEVELS};
const pageCss=`body{margin:0;padding:16px;background:var(--bg);color:var(--ink);font-family:var(--font-ui)}*{box-sizing:border-box}.probe-desktop{display:flex;align-items:flex-start;gap:16px}.probe-panel{width:100%;min-width:0}.probe-desktop .probe-panel{width:390px;padding:16px;flex:none}.probe-desktop .probe-wide{width:740px}.probe-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}.probe-wide .probe-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.probe-sample{min-width:0;align-self:start}.probe-caption{font-size:12px;line-height:16px;color:var(--ink-2);margin:12px 0 8px}`;
const html='<!doctype html><html lang="vi" data-theme="day" data-glass="solid" data-motion="full"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/ui3/tokens.css"><link rel="stylesheet" href="/css/ui3/fonts.css"><link rel="stylesheet" href="/css/ui3/components.css"><style>'+pageCss+'</style></head><body><main id="gallery"></main><script>window.probeInput='+JSON.stringify(input).replaceAll('<','\\u003c')+';</script><script type="module">('+boot.toString()+')();</script></body></html>';
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{
 const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1);
 if(rel==='g14-gallery.html'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html);return;}
 if(rel==='favicon.ico'){res.writeHead(204).end();return;}
 const file=path.resolve(root,rel);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 fs.stat(file,(error,stat)=>{if(error||!stat.isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);});
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage'],timeout:120000});
 const context=await browser.newContext({serviceWorkers:'block',hasTouch:true,viewport:{width:390,height:844}}),page=await context.newPage();
 page.on('pageerror',error=>summary.pageerrors.push(error.message));page.on('response',r=>{if(r.status()>=400)summary.httpErrors.push({url:r.url(),status:r.status()});});page.on('requestfailed',r=>summary.httpErrors.push({url:r.url(),error:r.failure()}));
 await page.goto(`http://127.0.0.1:${server.address().port}/g14-gallery.html`);await page.waitForFunction(()=>window.ready);
 for(const [width,height]of [[390,844],[1280,800]])for(const theme of ['day','night'])for(const glass of ['blur','solid']){
  await page.setViewportSize({width,height});const mounted=await page.evaluate(args=>window.mount(args),{width,theme,glass});
  await page.waitForTimeout(700);const result=await page.evaluate(()=>window.audit());
  const fonts=await page.evaluate(async()=>Object.fromEntries(await Promise.all(['Be Vietnam Pro','Baloo 2','Saira Condensed'].map(async f=>[f,(await document.fonts.load('700 16px "'+f+'"','ệ')).length]))));
  for(const [family,count]of Object.entries(fonts))if(count<1)result.failures.push({kind:'font-missing',family});
  const frame={width,height,theme,glass,motion:'full',...mounted,...result,fontFaces:fonts};summary.frames.push(frame);summary.failures.push(...result.failures.map(f=>({width,theme,glass,...f})));
  const shot=`gallery-${width}-${theme}-${glass}.png`;await page.screenshot({path:path.join(out,shot),fullPage:true,timeout:120000});summary.shots.push(shot);save();
 }
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.evaluate(()=>window.mount({width:390,theme:'night',glass:'solid',motion:'reduced',tier:1}));
 const reduced=await page.evaluate(()=>{
  const kit=window.kits[0],el=kit.render.TillWidget({...window.fixtures('TillWidget','collecting'),collected:84000});document.getElementById('gallery').append(el);
  const instant=el.querySelector('.v2k-receipt').textContent==='Đã thu 84.000 đ';el.remove();
  const changes=[];const test=kit.render.OfferCard(window.fixtures('OfferCard','default'));document.getElementById('gallery').append(test);test.addEventListener('click',e=>changes.push(e.target.dataset.action));test.querySelector('button').click();kit.update(test,{state:'best',title:'Thẻ đã đổi'});test.querySelector('button').click();
  const update=test.textContent.includes('Thẻ đã đổi')&&changes.join(',')==='accept,accept';test.remove();
  let unknown=false;try{kit.glyph('d1-unknown');}catch{unknown=true;}
  const h=document.createElement('span');h.textContent='Nội dung của caller';const custom=kit.render.MiniGameFrame({...window.fixtures('MiniGameFrame','running'),bodyElement:h});const slot=custom.contains(h);
  let invalidSafe=true;for(const c of window.k.KIT_COMPONENTS)for(const p of [null,{value:NaN,cap:Infinity,points:-1}]){try{const v=kit.render[c.name](p);if(/NaN|undefined/.test(v.textContent))invalidSafe=false;}catch{invalidSafe=false;}}
  const badges=[kit.render.RankBadge({rank:0}),kit.render.RankBadge({rank:0,small:true})];for(const badge of badges)document.getElementById('gallery').append(badge);const badgeSizes=Math.abs(badges[0].getBoundingClientRect().height-32)<1&&Math.abs(badges[1].getBoundingClientRect().height-24)<1;for(const badge of badges)badge.remove();
  const rel=kit.render.RelationMeter({points:84,levels:window.probeInput.levels,compact:true});document.getElementById('gallery').append(rel);const compact=rel.dataset.state==='compact'&&rel.querySelectorAll('.v2k-pip').length===5&&rel.getBoundingClientRect().height<=25&&rel.getBoundingClientRect().width<200;rel.remove();
  const safe=kit.render.OfferCard({title:'<img src=x onerror=alert(1)>'});const literal=safe.textContent.includes('<img')&&!safe.querySelector('img');
  return {instant,update,unknown,slot,literal,invalidSafe,badgeSizes,compact,thumbnails:[...document.querySelectorAll('.v2k-thumbnail')].every(img=>img.getAttribute('width')==='96'),animations:[...document.querySelectorAll('.v2k-root,.v2k-button')].every(el=>getComputedStyle(el).animationName==='none'),...window.audit()};
 });
 for(const key of ['instant','update','unknown','slot','literal','invalidSafe','badgeSizes','compact','thumbnails','animations'])if(!reduced[key])reduced.failures.push({kind:'behavior',key});
 summary.frames.push({width:390,height:844,theme:'night',glass:'solid',motion:'reduced',tier:1,...reduced});summary.failures.push(...reduced.failures);save();
 await page.emulateMedia({reducedMotion:'no-preference'});
 for(const theme of ['day','night']){await page.evaluate(theme=>window.mount({width:390,theme,glass:'solid',gray:true}),theme);const shot=`gallery-gray-${theme}.png`;await page.screenshot({path:path.join(out,shot),fullPage:true,timeout:120000});summary.shots.push(shot);}
 await page.setViewportSize({width:360,height:780});await page.evaluate(()=>window.mount({width:360,theme:'day',glass:'solid'}));summary.reportOnly360=await page.evaluate(()=>window.audit());
 for(const frame of summary.frames)for(const [k,v]of Object.entries(frame.checks||{}))summary.checks[k]=(summary.checks[k]||0)+v;
 summary.pass=summary.failures.length===0&&summary.pageerrors.length===0&&summary.httpErrors.length===0;if(!summary.pass)process.exitCode=1;
}catch(error){summary.error=error.stack;process.exitCode=1;}finally{save();if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
console.log(JSON.stringify({frames:summary.frames.length,checks:summary.checks,failures:summary.failures.length,pageerrors:summary.pageerrors.length,httpErrors:summary.httpErrors.length,shots:summary.shots.length,reportOnly360:summary.reportOnly360?.failures.length,pass:summary.pass,error:summary.error}));
