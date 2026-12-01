// NXJd: real talent mount + real phone registry, controlled transport, native GPU.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
const fixture='/tests/v2/fixtures/nxjd/browser.mjs';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const expectedCases=['free','paid','paid-zero','unavailable-flag','unavailable-fee','unavailable-missing','soloV2','soloLegacy','legacy','legacy-unavailable'];
const expectedViewports=[{width:640,height:360},{width:390,height:844},{width:1280,height:800}];

export function evaluateCoverage(rows){
 const expected=expectedViewports.flatMap(viewport=>['vi','en'].flatMap(language=>expectedCases.map(id=>`${viewport.width}x${viewport.height}-${language}-${id}`)));
 const ids=rows.map(row=>row.id),missing=expected.filter(id=>!ids.includes(id)),unexpected=ids.filter(id=>!expected.includes(id));
 const duplicates=ids.filter((id,index)=>ids.indexOf(id)!==index);
 return {pass:rows.length===expected.length&&!missing.length&&!unexpected.length&&!duplicates.length&&rows.every(row=>row.pass),
  expected:expected.length,actual:rows.length,missing,unexpected,duplicates};
}

/** Evaluate observations from getBoundingClientRect, visualViewport and elementFromPoint.
 * Disabled controls may be reachable, but cannot be actionable. Missing/invalid data fails closed.
 */
export function evaluateReachability(measurement){
 const fail=reason=>({reachable:false,actionable:false,fullyVisible:false,reasons:[reason]});
 if(!measurement||measurement.missing)return fail('missing element');
 const {rect,viewport,clips,hitTests}=measurement;
 const finite=values=>values.every(Number.isFinite);
 if(!rect||!viewport||!Array.isArray(clips)||!Array.isArray(hitTests)||hitTests.length<5||
  !finite([rect.left,rect.right,rect.top,rect.bottom,rect.width,rect.height,
   viewport.offsetLeft,viewport.offsetTop,viewport.width,viewport.height,viewport.scale])||
  rect.width<=0||rect.height<=0||viewport.width<=0||viewport.height<=0||viewport.scale<=0||
  Math.abs(rect.right-rect.left-rect.width)>.5||Math.abs(rect.bottom-rect.top-rect.height)>.5)return fail('invalid measurements');
 const visible={left:viewport.offsetLeft,top:viewport.offsetTop,right:viewport.offsetLeft+viewport.width,bottom:viewport.offsetTop+viewport.height};
 for(const clip of clips){
  if(!clip.rect||!finite([clip.rect.left,clip.rect.right,clip.rect.top,clip.rect.bottom]))return fail('invalid clipping bounds');
  if(clip.clipX){visible.left=Math.max(visible.left,clip.rect.left);visible.right=Math.min(visible.right,clip.rect.right);}
  if(clip.clipY){visible.top=Math.max(visible.top,clip.rect.top);visible.bottom=Math.min(visible.bottom,clip.rect.bottom);}
 }
 const fullyVisible=rect.left>=visible.left-.5&&rect.top>=visible.top-.5&&rect.right<=visible.right+.5&&rect.bottom<=visible.bottom+.5;
 const hits=hitTests.every(hit=>finite([hit.x,hit.y])&&hit.within===true&&
  hit.x>=rect.left&&hit.x<=rect.right&&hit.y>=rect.top&&hit.y<=rect.bottom);
 const reasons=[];
 if(measurement.rendered!==true)reasons.push('not rendered');
 if(!fullyVisible)reasons.push('covered or clipped bounds');
 if(!hits)reasons.push('hit test failed');
 const reachable=reasons.length===0;
 return {reachable,actionable:reachable&&measurement.disabled===false,fullyVisible,hitPass:hits,visible,reasons};
}

async function main(){
 const args=process.argv.slice(2),index=args.indexOf('--out');
 if(index<0||!args[index+1])throw Error('usage: nxj_talent_viewports.mjs --out DIR');
 const out=path.resolve(args[index+1]);
 if(out===path.resolve(root)||out.startsWith(path.resolve(root)+path.sep))throw Error('--out must be outside the repository');
 fs.mkdirSync(out,{recursive:true});fs.mkdirSync(path.join(out,'images'),{recursive:true});
 const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:8e6}).trim();
 const dispatch=path.join(out,'dispatch.json');
 const base=fs.existsSync(dispatch)?JSON.parse(fs.readFileSync(dispatch)).BASE:git('rev-parse','HEAD');
 const htmlSource=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const stylesheetTags=[...htmlSource.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/g)].map(match=>match[0]);
 const styles=stylesheetTags.map(tag=>/href="([^"]+)"/.exec(tag)[1]);
 // Game CSS is enabled at game entry. Preserve every link's original order.
 const html=`<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">`+
  stylesheetTags.map(tag=>tag.replace(/\sdisabled\b/g,'')).join('\n')+
  `<script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script></head><body></body></html>`;
 const sourceFiles=[...new Set(['index.html','js/talent/ui/index.js','js/talent/ui/model.js','js/talent/ui/solo_snapshot.js',
  'js/talent/ui/strings.js','js/talent/ui/effects.js','js/shared/talent/v2.js','js/shared/talent/core.js',
  'js/phone/registry.js','js/phone/chrome.js','js/phone/tray.js','js/phone/tray-state.js','js/device.js',
  'server/src/game/talent/core.js','server/src/game/talent/store.js','phaseD/talent/impl/UI/catalog.fixture.json',
  'tools/qa/gpulock.mjs','tools/qa/nxj_talent_viewports.mjs',fixture.slice(1),'tests/v2/fixtures/nxjd/reachability.test.mjs','css/ui3/apps3.css','css/phone-quests.css',...styles])];
 const result={schema:'hp.qa.nxjd/1',base,head:git('rev-parse','HEAD'),startedAt:new Date().toISOString(),
  producerMerge:git('log','-1','--format=%H %s','--grep=merge(NXJb)'),
  sourceHashes:Object.fromEntries(sourceFiles.map(file=>[file,sha(fs.readFileSync(path.join(root,file)))])),
  styles,scope:'Rendered phone acceptance with mock adapter transport; no world/performance/account or owner approval claim.',
  browserSessions:0,contexts:0,rows:[],transitions:[],console:[],pageErrors:[],requestErrors:[],fontErrors:[],network:[],pass:false};
 const save=()=>{
  fs.writeFileSync(path.join(out,'matrix.json'),JSON.stringify(result,null,2)+'\n');
  for(const [name,value] of Object.entries({'console.json':result.console,'request-log.json':result.network,'request-errors.json':result.requestErrors,
   'font-errors.json':result.fontErrors,'command-trace.json':[...result.rows,...result.transitions].map(row=>({id:row.id,trace:row.adapter?.trace??[]}))}))
   fs.writeFileSync(path.join(out,name),JSON.stringify(value,null,2)+'\n');
 };
 const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml',
  '.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
 const server=http.createServer((req,res)=>{
  try{
   const pathname=new URL(req.url,'http://localhost').pathname;
   if(pathname==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}).end(html);return;}
   if(pathname==='/favicon.ico'){res.writeHead(204).end();return;}
   const file=path.resolve(root,'.'+decodeURIComponent(pathname));
   if(!file.startsWith(path.resolve(root)+path.sep)||!/^\/(?:css|js|lib|assets|content|phaseD\/talent\/impl\/UI|tests\/v2\/fixtures\/nxjd)\//.test(pathname))throw Error('route outside fixture allowlist');
   const bytes=fs.readFileSync(file);result.resourceHashes??={};result.resourceHashes[pathname.slice(1)]=sha(bytes);
   res.writeHead(200,{'content-type':mime[path.extname(file)]??'application/octet-stream','cache-control':'no-store'}).end(bytes);
  }catch(error){res.writeHead(404,{'content-type':'text/plain'}).end(error.code??error.message);}
 });
 let browser,release;
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const address=`http://127.0.0.1:${server.address().port}`;
 let activeId='setup';
 const registerPage=page=>{
  page.setDefaultTimeout(5000);
  page.on('console',message=>result.console.push({id:activeId,type:message.type(),text:message.text()}));
  page.on('pageerror',error=>result.pageErrors.push({id:activeId,message:error.message}));
  page.on('requestfailed',request=>result.requestErrors.push({id:activeId,path:new URL(request.url()).pathname,error:request.failure()?.errorText}));
  page.on('response',response=>{
   const item={id:activeId,path:new URL(response.url()).pathname,status:response.status(),contentType:response.headers()['content-type']};
   result.network.push(item);if(response.status()>=400)result.requestErrors.push(item);
  });
 };
 const browserCall=(page,name,arg)=>page.evaluate(async({fixture,name,arg})=>(await import(fixture))[name](arg),{fixture,name,arg});
 const check=(row,name,pass,evidence)=>{row.assertions.push({name,pass:!!pass,...(evidence===undefined?{}:{evidence})});return !!pass;};
 const frames=page=>page.evaluate(async()=>{
  // Observe settled production geometry, including the real shell entrance.
  // No animation/style suppression: wait for finite animations to finish.
  await Promise.all(document.getAnimations().filter(animation=>Number.isFinite(animation.effect?.getTiming().iterations??1)).map(animation=>animation.finished.catch(()=>{})));
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 });
 async function measure(page,row,selector,name,reveal=true){
  if(reveal)await page.locator(selector).evaluate(element=>element.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
  await frames(page);
  const data=await browserCall(page,'measurement',selector),evaluation=evaluateReachability(data);
  row.geometry.push({name,...data,evaluation});
  check(row,name+' reachable',evaluation.reachable,evaluation);return data;
 }
 async function keyboardFocus(page,row,selector){
  const steps=[];
  for(let i=0;i<100;i++){
   const focus=await page.evaluate(selector=>({matched:document.activeElement?.matches(selector),
    active:document.activeElement?.id||document.activeElement?.dataset.focus||document.activeElement?.tagName}),selector);
   steps.push(focus.active);if(focus.matched){row.keyboard.push({selector,steps});return;}
   await page.keyboard.press('Tab');
  }
  row.keyboard.push({selector,steps,failed:true});throw Error('keyboard cannot reach '+selector);
 }
 async function activate(page,row,selector,key='Enter'){
  await keyboardFocus(page,row,selector);const m=await measure(page,row,selector,'keyboard '+selector);
  check(row,'keyboard target enabled '+selector,m.disabled===false);
  await page.keyboard.press(key);await frames(page);
 }
 const byText=value=>`.talent-app button[data-focus="${encodeURIComponent(value)}"]`;
 const focus=value=>`.talent-app [data-focus="${value}"]`;
 const consent=focus('consent'),learn=focus('confirm');
 async function screenshot(page,row,name){
  const header=[];
  for(const selector of ['#phoneBack','#phoneHeaderAction','#phoneClose']){
   const data=await browserCall(page,'measurement',selector),evaluation=evaluateReachability(data);
   header.push({...data,evaluation});row.geometry.push({name:`${name} header ${selector}`,...data,evaluation});
   check(row,`${name} header ${selector} reachable`,evaluation.reachable,evaluation);
  }
  const file=`images/${row.id}-${name}.png`;await page.screenshot({path:path.join(out,file),timeout:30000});
  const bytes=fs.readFileSync(path.join(out,file));row.screenshots.push({file,sha256:sha(bytes),bytes:bytes.length,header,
   viewport:page.viewportSize(),state:await page.evaluate(()=>({active:document.activeElement?.dataset.focus||document.activeElement?.id,
    phoneRect:(()=>{const r=document.querySelector('#phone').getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};})(),
    phone:document.querySelector('#phone')?.dataset.phoneLayout,detent:document.querySelector('#phone')?.dataset.detent,
    enabled:[...document.querySelectorAll('.talent-app button,.talent-app input')].map(element=>{
     const r=element.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2),style=getComputedStyle(element),range=document.createRange();range.selectNodeContents(element);const text=range.getBoundingClientRect();
     return {label:element.textContent||element.dataset.focus,enabled:!element.disabled,
      rect:{x:r.x,y:r.y,width:r.width,height:r.height},centerHit:hit===element||element.contains(hit),
      textRect:{x:text.x,y:text.y,width:text.width,height:text.height},scrollTop:element.scrollTop,scrollLeft:element.scrollLeft,
      font:style.font,color:style.color,overflow:style.overflow,clientHeight:element.clientHeight,scrollHeight:element.scrollHeight};
    })}))});
 }
 async function reviewSheets(context,rows){
  const shots=rows.flatMap(row=>row.screenshots),page=await context.newPage();
  await page.setContent('<!doctype html><canvas></canvas>');
  for(let offset=0;offset<shots.length;offset+=6){
   const batch=shots.slice(offset,offset+6),width=Math.ceil(Math.max(...batch.map(shot=>shot.state.phoneRect.width))),
    height=Math.ceil(Math.max(...batch.map(shot=>shot.state.phoneRect.height)))+24;
   const data=batch.map(shot=>({file:shot.file,rect:shot.state.phoneRect,url:'data:image/png;base64,'+fs.readFileSync(path.join(out,shot.file)).toString('base64')}));
   const encoded=await page.evaluate(async({data,width,height})=>{
    const canvas=document.querySelector('canvas');canvas.width=width*3;canvas.height=height*Math.ceil(data.length/3);
    const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
    for(let i=0;i<data.length;i++){
     const image=new Image();image.src=data[i].url;await image.decode();
     const x=i%3*width,y=Math.floor(i/3)*height,r=data[i].rect;
     ctx.fillStyle='black';ctx.font='12px sans-serif';ctx.fillText(data[i].file.replace('images/',''),x+2,y+16);
     // Native scale, cropped only for review. Full viewport PNG remains the primary evidence.
     ctx.drawImage(image,r.x,r.y,r.width,r.height,x,y+24,r.width,r.height);
    }
    return canvas.toDataURL('image/png').split(',')[1];
   },{data,width,height});
   const file=`review-${rows[0].viewport.width}-${String(offset/6+1).padStart(2,'0')}.png`,bytes=Buffer.from(encoded,'base64');
   fs.writeFileSync(path.join(out,file),bytes);result.reviewSheets??=[];result.reviewSheets.push({file,sha256:sha(bytes),images:batch.map(shot=>shot.file)});
  }
  await page.close();
 }
 async function prepare(page,row){
  activeId=row.id;await page.goto(address,{waitUntil:'networkidle',timeout:30000});
  row.mount=await browserCall(page,'boot',{id:row.case,lang:row.language,touch:row.viewport.width<1000});
  row.mode=row.mount.row.solo?(row.mount.row.v2?'soloV2':'soloLegacy'):(row.mount.row.v2?'onlineV2':'legacy');
  await frames(page);row.copy=await page.evaluate(()=>Object.fromEntries(['respec','preview','apply','reload','retry','saved','refresh','account_changed','respecFree','confirmFree','respecPaid','confirmPaid','respecUnavailable','respecLocal','local'].map(key=>[key,nxjd.text(key)])));
 }
 async function openPreview(page,row){
  await activate(page,row,byText(row.copy.respec));
  check(row,'apply disabled before preview',await page.locator(byText(row.copy.apply)).isDisabled());
  await activate(page,row,byText(row.copy.preview));
  check(row,'apply disabled without consent',await page.locator(byText(row.copy.apply)).isDisabled());
 }
 async function allocate(page,row){
  for(const id of ['trade.t1','trade.t2']){
   await activate(page,row,focus(id));await activate(page,row,learn);
  }
 }
 async function confirm(page,row){await activate(page,row,consent,'Space');}
 async function read(page,row,selector,name){
  const data=await browserCall(page,'readParagraph',selector);row.readability.push({name,...data});
  check(row,name+' readable by scrolling',data.pass,{characters:data.characters,failures:data.failures});return data;
 }
 async function verifyDetail(page,row){
  const data=await browserCall(page,'detail');row.details.push(data);check(row,'detail '+data.id,data.pass,data);
  for(const [selector,name] of [['.talent-detail h3','node name'],['.talent-tier','node tier'],['.talent-detail p:first-of-type','effect paragraph'],['.talent-detail p:nth-of-type(2)','gate line']])await read(page,row,selector,name);
  await measure(page,row,learn,'learn/preview action');
 }
 async function allDetails(page,row){
  const ids=await page.evaluate(()=>nxjd.catalog.nodes.map(node=>node.id));
  for(const id of ids){
   await page.locator(focus('branch-'+id.split('.')[0])).click();await page.locator(focus(id)).click();
   const data=await browserCall(page,'detail');row.details.push(data);check(row,'all-node detail '+id,data.pass,data);
   await read(page,row,'.talent-detail p:first-of-type','effect '+id);
  }
  const longest=await page.evaluate(async()=>{
   const {v2EffectText}=await import('/js/shared/talent/v2.js');return [...nxjd.catalog.nodes].sort((a,b)=>v2EffectText(b.id,nxjd.lang).length-v2EffectText(a.id,nxjd.lang).length)[0].id;
  });
  await page.locator(focus('branch-'+longest.split('.')[0])).click();await page.locator(focus(longest)).click();
  await read(page,row,'.talent-detail p:first-of-type','longest effect '+longest);
  await measure(page,row,learn,'longest-effect action');await screenshot(page,row,'longest-detail');
  await page.locator(focus('branch-trade')).click();await page.locator(focus('trade.t1')).click();
 }
 async function runRow(page,row){
  await prepare(page,row);
  row.resources=await browserCall(page,'resources');
  check(row,'local fonts loaded',row.resources.fonts.every(font=>font.loaded)&&row.resources.fontFaces.every(font=>font.status!=='error'),row.resources.fonts);
  check(row,'sprite symbols loaded',row.resources.spriteUses>0&&row.resources.spriteErrors.length===0,row.resources.spriteErrors);
  check(row,'approved images loaded',row.resources.images.every(image=>image.loaded));
  check(row,'100 percent visual viewport',await page.evaluate(()=>visualViewport.scale===1));
  check(row,'ordered index styles',JSON.stringify(row.resources.styles.filter(url=>styles.some(style=>url.endsWith('/'+style))).map(url=>new URL(url).pathname.slice(1)))===JSON.stringify(styles));
  await measure(page,row,'#phone','real phone shell');
  for(const selector of ['#phoneBack','#phoneHeaderAction','#phoneClose'])await measure(page,row,selector,'initial header '+selector,false);
  await verifyDetail(page,row);await screenshot(page,row,'detail');
  if(row.case==='free')await allDetails(page,row);
  await openPreview(page,row);
  const quote=await page.evaluate(()=>({text:document.querySelector('.talent-app').textContent,consent:document.querySelector('[data-focus="consent"]').parentElement.textContent,
   checked:document.querySelector('[data-focus="consent"]').checked,disabled:document.querySelector('[data-focus="consent"]').disabled,row:nxjd.row}));
  row.quote=quote;
  if(quote.row.quote==='free'){
   check(row,'one free change wording',quote.text.includes(row.copy.respecFree));
   check(row,'free consent has no amount',quote.consent===row.copy.confirmFree&&!/\d|\bđ\b/.test(quote.consent));
   check(row,'free copy omits paid fee',!/30[.,]000/.test(quote.text));
  }else if(quote.row.quote==='paid'){
   const fee=new Intl.NumberFormat(row.language==='vi'?'vi-VN':'en-US').format(quote.row.fee)+'\u00a0đ';
   check(row,'exact paid fee and NBSP',quote.consent===row.copy.confirmPaid.replace('{fee}',fee)&&quote.text.includes(row.copy.respecPaid.replace('{fee}',fee)),{fee,consent:quote.consent});
  }else if(quote.row.quote==='unavailable')check(row,'unavailable copy and disabled consent',quote.text.includes(row.copy.respecUnavailable)&&quote.disabled);
  else check(row,'solo local copy',quote.text.includes(row.copy.respecLocal)&&quote.text.includes(row.copy.local)&&!/30[.,]000/.test(quote.text));
  await allocate(page,row);
  check(row,'preview sends no command',await page.evaluate(()=>nxjd.inspect().commands.length===0));
  check(row,'preview allocation visible',await page.evaluate(()=>document.querySelector('.talent-tree-heading').textContent.includes('2/5')));
  await read(page,row,'.talent-app label:has([data-focus="consent"])','consent text');
  await measure(page,row,consent,'consent checkbox');
  await measure(page,row,'.talent-app label:has([data-focus="consent"])','consent label');
  if(!quote.disabled)await confirm(page,row);
  await screenshot(page,row,'consent');
  const canApply=quote.row.quote==='free'||quote.row.quote==='paid';
  check(row,'apply enabled matches quote/mode',await page.locator(byText(row.copy.apply)).isEnabled()===canApply);
  await measure(page,row,byText(row.copy.apply),'apply control');await screenshot(page,row,'apply');
  if(canApply){
   await activate(page,row,byText(row.copy.apply));
   await page.waitForFunction(()=>nxjd.inspect().commands.length===1);
   await page.keyboard.press('Enter');await page.keyboard.press('Space');await page.keyboard.press('Enter');
   const command=await page.evaluate(()=>{const h=nxjd.inspect(),body=h.commands[0].body;return {count:h.commands.length,body,expected:nxjd.expectedCommand(body)};});
   check(row,'one pending command on repeated keyboard activation',command.count===1,command);
   check(row,'unchanged commandBody shape',JSON.stringify(command.body)===JSON.stringify(command.expected)&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(command.body.reqId),command);
   check(row,'apply and consent disabled while pending',await page.locator(byText(row.copy.apply)).isDisabled()&&await page.locator(consent).isDisabled());
   await page.evaluate(()=>nxjd.reply('success'));await page.waitForFunction(()=>document.querySelector('.talent-status')?.textContent===nxjd.text('saved'));
   check(row,'confirmed result displayed',true);
  }else{
   check(row,'unavailable/solo sends no respec_apply',await page.evaluate(()=>nxjd.inspect().commands.length===0));
   if(quote.row.solo)check(row,'solo preview does not write or publish changed snapshot',await page.evaluate(()=>nxjd.writes.length===0&&nxjd.events.length===1));
  }
  const calls=await page.evaluate(()=>nxjd.overrides.length);
  check(row,'legacy describeEffect override preserved',row.mount.row.v2?calls===0:calls>0,{calls});
 }
 async function runTransitions(page,row){
  await prepare(page,row);await openPreview(page,row);await allocate(page,row);await confirm(page,row);
  await page.evaluate(()=>nxjd.update({revision:8}));await activate(page,row,byText(row.copy.reload));await page.evaluate(()=>nxjd.settle());
  check(row,'revision change clears consent',!await page.locator(consent).isChecked()&&await page.locator(byText(row.copy.apply)).isDisabled());
  await confirm(page,row);await page.evaluate(()=>nxjd.update({freeRespecAvailable:false,respec:{fee:12345}}));
  await activate(page,row,byText(row.copy.reload));await page.evaluate(()=>nxjd.settle());
  check(row,'quote kind change clears consent',!await page.locator(consent).isChecked());
  await confirm(page,row);await page.evaluate(()=>nxjd.update({respec:{fee:98765}}));
  await activate(page,row,byText(row.copy.reload));await page.evaluate(()=>nxjd.settle());
  check(row,'same revision fee change clears consent',!await page.locator(consent).isChecked()&&await page.locator(byText(row.copy.apply)).isDisabled());
  await confirm(page,row);await activate(page,row,byText(row.copy.apply));
  const before=await page.evaluate(()=>nxjd.trace.filter(item=>item.op==='state').length);
  await page.evaluate(()=>{nxjd.update({revision:9});nxjd.reply('revision_conflict');});
  await page.waitForFunction(()=>document.querySelector('.talent-status')?.textContent===nxjd.text('refresh'));
  check(row,'conflict refreshes and clears consent',await page.evaluate(before=>nxjd.trace.filter(item=>item.op==='state').length>before,before)&&!await page.locator(consent).isChecked());
  await confirm(page,row);await activate(page,row,byText(row.copy.apply));await page.evaluate(()=>nxjd.reply('service_unavailable'));
  await page.waitForFunction(()=>!!document.querySelector('[data-focus="retry"]'));
  const first=await page.evaluate(()=>nxjd.inspect().commands.at(-1).body);
  await activate(page,row,focus('retry'));
  const retry=await page.evaluate(()=>nxjd.inspect().commands.at(-1));
  check(row,'uncertain retry preserves exact command and object',JSON.stringify(first)===JSON.stringify(retry.body)&&retry.sameObjectAs===1,{first,retry});
  await page.evaluate(()=>nxjd.reply('success'));await page.waitForFunction(()=>document.querySelector('.talent-status')?.textContent===nxjd.text('saved'));
  await screenshot(page,row,'retry-success');
 }
 async function runStale(page,row,owner){
  await prepare(page,row);await openPreview(page,row);await allocate(page,row);await confirm(page,row);await activate(page,row,byText(row.copy.apply));
  if(owner){
   await page.evaluate(()=>{nxjd.game.net.hudIdentity=()=>({playerId:'qa-other-local-fixture'});});
   await page.waitForFunction(()=>nxjd.trace.filter(item=>item.op==='state').length>=2,{},{timeout:5000});
  }else{await activate(page,row,'#phoneClose');await page.evaluate(()=>nxjd.open());}
  await page.evaluate(()=>nxjd.settle());await page.evaluate(()=>nxjd.reply('success'));await frames(page);
  check(row,owner?'account switch discards old success':'dispose/reopen discards old success',await page.evaluate(()=>nxjd.inspect().status!==nxjd.text('saved')&&!!document.querySelector('.talent-summary')));
  await screenshot(page,row,owner?'account-change':'reopened');
 }
 const newRow=(id,caseId,viewport,language)=>({id,case:caseId,viewport,language,assertions:[],geometry:[],keyboard:[],details:[],readability:[],screenshots:[]});
 async function finishRow(page,row,run){
  try{await run();}catch(error){row.error=error.stack;check(row,'row completes',false,{error:error.message});try{await screenshot(page,row,'failure');}catch{}}
  finally{
   try{row.adapter=await page.evaluate(()=>window.nxjd?.inspect());await page.evaluate(()=>window.nxjd?.dispose());}catch(error){row.disposeError=String(error);}
   row.pass=!row.error&&row.assertions.length>0&&row.assertions.every(assertion=>assertion.pass);save();
   console.log(JSON.stringify({id:row.id,pass:row.pass,assertions:row.assertions.length,failed:row.assertions.filter(assertion=>!assertion.pass).map(assertion=>assertion.name),error:row.error?.split('\n')[0]}));
  }
 }
 try{
  const [{acquireGpu,gpuChromeArgs},{PW_URL}]=await Promise.all([import('./gpulock.mjs'),import('./pw.mjs')]);
  release=await acquireGpu('NXJd real talent phone matrix');
  const {chromium}=await import(PW_URL);
  result.browserSessions++;
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/chromium'),
   headless:true,args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='darwin'?['--use-angle=metal']:[]),...gpuChromeArgs()]});
  const cdp=await browser.newBrowserCDPSession();result.browserVersion=await cdp.send('Browser.getVersion');
  result.systemGpu=(await cdp.send('SystemInfo.getInfo')).gpu;
  for(const viewport of expectedViewports){
   const context=await browser.newContext({viewport,deviceScaleFactor:1,hasTouch:viewport.width<1000,isMobile:viewport.width<1000,serviceWorkers:'block'});result.contexts++;
   const page=await context.newPage();registerPage(page);
   await page.goto(address);result.renderer=await page.evaluate(async()=>{
    const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{powerPreference:'high-performance'});
    if(!gl)throw Error('native WebGL2 unavailable');const info=gl.getExtension('WEBGL_debug_renderer_info');
    const renderer=gl.getParameter(info?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),vendor=gl.getParameter(info?.UNMASKED_VENDOR_WEBGL??gl.VENDOR);
    gl.getExtension('WEBGL_lose_context')?.loseContext();const device=await import('/js/device.js');return {renderer,vendor,tier:device.TIER,gpu:device.GPU_NAME};
   });
   if(/swiftshader|software|llvmpipe|basic render|offscreen|swangle/i.test(result.renderer.renderer)||!result.renderer.renderer||result.renderer.tier===0)throw Error('software renderer rejected');
   const cases=await page.evaluate(async fixture=>(await import(fixture)).rows.map(row=>row.id),fixture);
   if(JSON.stringify(cases)!==JSON.stringify(expectedCases))throw Error('fixture cases differ from required inventory');
   for(const language of ['vi','en'])for(const caseId of cases){
    const row=newRow(`${viewport.width}x${viewport.height}-${language}-${caseId}`,caseId,viewport,language);
    row.renderer={...result.renderer};result.rows.push(row);await finishRow(page,row,()=>runRow(page,row));
   }
   if(viewport.width===390)for(const language of ['vi','en'])for(const scenario of ['transitions','dispose','account']){
    const row=newRow(`${viewport.width}x${viewport.height}-${language}-${scenario}`,'free',viewport,language);result.transitions.push(row);
    await finishRow(page,row,()=>scenario==='transitions'?runTransitions(page,row):runStale(page,row,scenario==='account'));
   }
   await reviewSheets(context,[...result.rows,...result.transitions].filter(row=>row.viewport.width===viewport.width));
   await context.close();
  }
  const groups=['free','paid','unavailable','solo','legacy'];
  result.requiredCoverage=[];
  for(const viewport of ['640x360','390x844','1280x800'])for(const language of ['vi','en'])for(const group of groups){
   const matching=result.rows.filter(row=>`${row.viewport.width}x${row.viewport.height}`===viewport&&row.language===language&&row.mount?.row.group===group);
   result.requiredCoverage.push({viewport,language,group,ids:matching.map(row=>row.id),pass:matching.length>0&&matching.every(row=>row.pass)});
  }
  result.fontErrors=result.rows.flatMap(row=>(row.resources?.fontFaces??[]).filter(font=>font.status==='error').map(font=>({id:row.id,...font})));
  result.coverage=evaluateCoverage(result.rows);
  result.pass=result.browserSessions===1&&result.requiredCoverage.length===30&&result.requiredCoverage.every(row=>row.pass)&&
   result.coverage.pass&&result.transitions.length===6&&result.transitions.every(row=>row.pass)&&
   !result.pageErrors.length&&!result.requestErrors.length&&!result.fontErrors.length&&!result.console.some(item=>item.type==='error');
 }catch(error){result.error=error.stack;console.error(error.stack);}
 finally{await browser?.close();release?.();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));result.finishedAt=new Date().toISOString();save();}
 console.log(JSON.stringify({pass:result.pass,rows:result.rows.length,required:result.requiredCoverage?.length,browserSessions:result.browserSessions,
  errors:result.pageErrors.length,requestErrors:result.requestErrors.length}));
 if(!result.pass)process.exitCode=1;
}

if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)await main();
