import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {assertFoodBoxes} from './g4b_shots.mjs';

const arg=(args,key,fallback)=>{const i=args.indexOf(key);return i<0?fallback:args[i+1];};
const need=(ok,message)=>{if(!ok)throw Error(message);};
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const hash=value=>createHash('sha256').update(value).digest('hex');
async function freePort(){const server=net.createServer();await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port;}
function d5Layout(snapshot,d5){
 const job=d5.jobs.find(row=>row.id==='banh_mi_que'),layout=d5.frame.layouts['T-WORK'];need(job&&layout,'D5 job/layout missing');
 const mode=snapshot.expectedLayout.mode,ref=d5.frame.hud.ref[mode];need(Array.isArray(ref),'D5 viewport reference missing');
 const rect=value=>{need(Array.isArray(value)&&value.length===4,'D5 rectangle missing');return {x:(value[0]==='center'?(ref[0]-value[2])/2:value[0])*snapshot.width/ref[0],y:value[1]*snapshot.height/ref[1],w:value[2]*snapshot.width/ref[0],h:value[3]*snapshot.height/ref[1]};};
 for(const [selector,field,key]of [['.food-rail','stepFood','rail'],['.food-gauges','gaugeSide','gauges']]){
  const expected=mode==='pc'?snapshot.expectedLayout[key]:rect(layout.hud[field][mode]),actual=snapshot.boxes.find(box=>box.selector===selector);need(actual,'D5 '+selector+' absent');
  if(mode!=='pc'&&key==='gauges'&&snapshot.state.accessibility.leftHanded)expected.x=snapshot.width-expected.x-expected.w;
  for(const key of ['x','y','w','h'])need(Math.abs(actual[key]-expected[key])<.2,'D5 '+selector+' '+key+' differs');
 }
}
async function main(){
 const args=process.argv.slice(2);
 if(args.includes('--help')){console.log('node tools/qa/g4f_shots.mjs --out <evidence> --helper /opt/box/game-shot.mjs [--input /work/attach/G4f-in] [--resume <browser-session.json>] [--review-file <path>]');return;}
 const out=path.resolve(arg(args,'--out','/work/evidence/g4f')),helper=path.resolve(arg(args,'--helper','/opt/box/game-shot.mjs')),input=path.resolve(arg(args,'--input','/work/attach/G4f-in'));
 const root=process.cwd(),resume=arg(args,'--resume',null),review=arg(args,'--review-file',null),saved=resume?JSON.parse(fs.readFileSync(resume,'utf8')):null;
 fs.mkdirSync(path.join(out,'shots'),{recursive:true});
 const source=fs.readFileSync(helper,'utf8');need(source.includes('--chrome-arg')&&source.includes('--start on|off'),'installed helper CLI contract differs');
 const d5Source=fs.readFileSync(path.join(input,'D5/data/minigames.json')),budgetSource=fs.readFileSync(path.join(input,'D5/data/budgets.json'));
 const d5=JSON.parse(d5Source),budgets=JSON.parse(budgetSource),budget=budgets.jobs.banh_mi_que;need(budget?.limitCalls&&budget.limitTris,'D5 budgets missing');
 const port=saved?null:await freePort(),cdpURL=saved?.cdpURL||'http://127.0.0.1:'+port,helperViewport={width:960,height:540};
 const helperArgs=[helper,'--root',root,'--out',path.join(out,'helper'),'--name','g4f','--path','/tools/qa/g4f_stage.html','--start','off','--title-shot','off','--shots','1','--frames','0','--settle-s','0','--w','960','--h','540','--ready-timeout-s','5400','--timeout-s','7200','--chrome-arg','--remote-debugging-port='+port];
 let child=null,helperExit=null,done=null;
 if(!saved){
  const log=fs.createWriteStream(path.join(out,'helper-command.log'));log.write('COMMAND '+JSON.stringify([process.execPath,...helperArgs])+'\n');
  child=spawn(process.execPath,helperArgs,{stdio:['ignore','pipe','pipe'],env:process.env});child.stdout.pipe(log,{end:false});child.stderr.pipe(log,{end:false});
  done=new Promise(resolve=>child.once('exit',(code,signal)=>{helperExit={code,signal};log.end('\nEXIT '+JSON.stringify(helperExit)+'\n');resolve(helperExit);}));
  fs.writeFileSync(path.join(out,'browser-session.json'),JSON.stringify({cdpURL,helperPid:child.pid,helperCommand:[process.execPath,...helperArgs]},null,2)+'\n');
 }
 const result={browserSessions:1,resumed:!!saved,helperHash:hash(source),sourceHashes:{d5:hash(d5Source),budgets:hash(budgetSource),stage:hash(fs.readFileSync(path.join(root,'tools/qa/g4f_stage.html')))},captures:[],runs:[],profiles:[],checks:[],errors:[],httpErrors:[],failedRequests:[],pass:false,
  note:'CPU SwiftShader: functional integration, layout and structural D5 budgets only. No FPS, GPU timing or hardware performance claim.'};
 const file=path.join(out,'browser.json');if(fs.existsSync(file))fs.copyFileSync(file,path.join(out,'browser-previous.json'));
 const save=()=>fs.writeFileSync(file,JSON.stringify(result,null,2)+'\n');save();let browser,page;
 try{
  for(let i=0;i<240;i++){need(!helperExit,'helper exited before CDP');try{if((await fetch(cdpURL+'/json/version')).ok)break;}catch{}if(i===239)throw Error('CDP timeout');await pause(500);}
  const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');browser=await chromium.connectOverCDP(cdpURL,{timeout:120000});result.chromium=browser.version();
  for(let i=0;i<120;i++){page=browser.contexts()[0].pages().find(p=>p.url().includes('/g4f_stage.html'));if(page)break;await pause(250);}need(page,'helper stage page absent');
  page.on('pageerror',error=>{result.errors.push(String(error));save();});page.on('console',message=>{if(message.type()==='error'){result.errors.push(message.text());save();}});
  page.on('response',response=>{if(response.status()>=400){result.httpErrors.push({status:response.status(),url:response.url()});save();}});
  page.on('requestfailed',request=>{result.failedRequests.push({url:request.url(),failure:request.failure()});save();});
  if(saved)await page.reload({waitUntil:'domcontentloaded',timeout:180000});
  await page.waitForFunction(()=>!!window.g4fStage,null,{timeout:300000});await page.evaluate(()=>document.fonts.ready);
  result.baseline=await page.evaluate(()=>g4fStage.baseline);save();
  async function settle(){
   await page.waitForFunction(()=>[...document.querySelectorAll('link[rel="stylesheet"]')].every(link=>link.sheet));
   await page.waitForFunction(()=>!document.querySelector('#hud').getAnimations({subtree:true}).some(animation=>animation.playState==='running'&&Number.isFinite(animation.effect?.getComputedTiming().endTime)));
  }
  async function run(profile,size,options={},capture=true){
   await page.setViewportSize(size);await page.emulateMedia({reducedMotion:options.reducedMotion?'reduce':'no-preference'});
   await page.evaluate(({profile,options})=>g4fStage.begin(profile,options),{profile,options});await page.evaluate(()=>document.fonts.ready);await settle();
   const snapshot=await page.evaluate(()=>{g4fStage.draw();return g4fStage.snapshot();});
   let layoutPass=true;try{assertFoodBoxes(snapshot,size.width,size.height);d5Layout(snapshot,d5);}catch(error){layoutPass=false;result.checks.push({profile,size,code:'layout',message:String(error.message)});}
   need(snapshot.workPixels.std>=4,'blank work area');
   need(Number.isInteger(snapshot.diagnostics.tier)&&snapshot.diagnostics.gpu,'missing actual tier/GPU');need(snapshot.diagnostics.weather==='clear'&&snapshot.diagnostics.time===21,'unpinned environment');
   need(!options.reducedMotion||snapshot.reducedMotion&&snapshot.state.accessibility.reducedMotion,'reduced motion missing');
   need(snapshot.diagnostics.calls<=budget.limitCalls[profile]&&snapshot.diagnostics.triangles<=budget.limitTris[profile],'D5 scene budget exceeded');
   const name=profile+'-'+size.width+'x'+size.height+(options.reducedMotion?'-reduced':'')+(options.leftHanded?'-left':'');
   fs.writeFileSync(path.join(out,'shots',name+'.json'),JSON.stringify(snapshot,null,2)+'\n');
   if(capture){await page.screenshot({path:path.join(out,'shots',name+'.png'),timeout:180000});result.captures.push({name,...size,profile,options,layoutPass});}
   result.profiles.push({name,diagnostics:snapshot.diagnostics,budget:snapshot.budget});save();
   const finished=await page.evaluate(()=>g4fStage.finish());
   need(finished.result.finished&&finished.result.valid&&finished.result.quality>=1.22&&finished.taskUnchanged,'runner outcome invalid');
   need(finished.outgoing.filter(x=>x.method==='finish').length===1,'finish request count');
   const sent=finished.outgoing.find(x=>x.method==='finish').body;need(JSON.stringify(Object.keys(sent).sort())===JSON.stringify(['events','reqId','taskId']),'score/money crossed transport boundary');
   need(JSON.stringify(sent.events)===JSON.stringify(finished.events),'runner envelope lost fields');need(finished.outcome.includes('Hoàn thành'),'outcome not displayed');
   need(finished.workload.actual.calls<=budget.limitCalls[profile]&&finished.workload.actual.triangles<=budget.limitTris[profile],'D5 workload budget exceeded');
   for(const resources of [finished.disposal,finished.afterDispose])need(resources.children===0&&resources.owned===0&&JSON.stringify(resources.memory)===JSON.stringify(result.baseline.memory)&&resources.programs===result.baseline.programs,'disposal leaked owned resources');
   const log='run-'+name+'.json';fs.writeFileSync(path.join(out,log),JSON.stringify(finished,null,2)+'\n');result.runs.push({name,file:log,quality:finished.result.quality,events:finished.events.length,finishBytes:Buffer.byteLength(JSON.stringify(sent)),workload:finished.workload,disposal:finished.afterDispose});save();
   if(result.runs.length===1){await page.screenshot({path:path.join(out,'shots','runner-outcome.png'),timeout:180000});result.outcomeCapture='shots/runner-outcome.png';}
   console.log((layoutPass?'PASS ':'FAIL layout ')+name+' events='+finished.events.length+' quality='+finished.result.quality);
  }
  for(const size of [{width:960,height:540},{width:390,height:540},{width:844,height:390}])await run('T1',size);
  await run('T0',{width:390,height:540},{reducedMotion:true});
  await run('T1',{width:844,height:390},{reducedMotion:true,leftHanded:true});
  for(const profile of ['T3','T2','T2M','T0'])await run(profile,{width:960,height:540},{reducedMotion:true},false);
  const tiles=result.captures.map(capture=>({name:capture.name,data:'data:image/png;base64,'+fs.readFileSync(path.join(out,'shots',capture.name+'.png')).toString('base64')}));
  const sheet=await page.evaluate(async tiles=>{const canvas=document.createElement('canvas');canvas.width=960;canvas.height=720;const context=canvas.getContext('2d');context.fillStyle='#fff8ee';context.fillRect(0,0,960,720);context.font='12px sans-serif';for(const [i,tile]of tiles.entries()){const image=new Image();image.src=tile.data;await image.decode();const x=(i%3)*320,y=Math.floor(i/3)*360,scale=Math.min(312/image.width,330/image.height);context.drawImage(image,x+4+(312-image.width*scale)/2,y+4,image.width*scale,image.height*scale);context.fillStyle='#2a1b17';context.fillText(tile.name,x+4,y+351,312);}return canvas.toDataURL('image/png').split(',')[1];},tiles);
  fs.writeFileSync(path.join(out,'shots','contact.png'),Buffer.from(sheet,'base64'));
  need(!result.errors.length&&!result.httpErrors.length&&!result.failedRequests.length,'browser errors');save();
  if(review){fs.writeFileSync(review+'.ready','captures ready\n');console.log('CAPTURES READY '+review);while(!fs.existsSync(review)){need(!helperExit,'helper exited during QA review');await pause(500);}need(fs.readFileSync(review,'utf8').trim()==='pass','same-session QA review requested retry');}
  // Return this one session to the launching helper with a live nonblank scene.
  await page.setViewportSize(helperViewport);await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>g4fStage.begin('T0',{reducedMotion:true}));await settle();
  result.helperFinal=await page.evaluate(()=>{g4fStage.draw();return g4fStage.snapshot();});assertFoodBoxes(result.helperFinal,960,540);d5Layout(result.helperFinal,d5);save();
  await page.evaluate(()=>g4fStage.publish());
  if(done)result.helperExit=await done;
  else for(let i=0;i<180;i++){const summary=path.join(out,'helper/g4f/summary.json');if(fs.existsSync(summary)){const data=JSON.parse(fs.readFileSync(summary,'utf8'));if(data.phase==='done'||data.fatal){result.helperExit={code:data.pass?0:1};break;}}await pause(1000);}
  need(result.helperExit?.code===0,'helper failed');result.pass=result.checks.length===0;save();need(result.pass,'G4f layout gates failed: '+JSON.stringify(result.checks));console.log('PASS G4f one-session runner/kit integration');
 }catch(error){
  result.failure=String(error.stack||error);save();console.error(result.failure);if(helperExit||result.helperExit)console.error('Helper session finished; failed QA remains in '+file);
  else console.error('Retained the same session; resume with --resume '+path.join(out,'browser-session.json'));process.exitCode=1;
  // A failure retains this session for source fixes and a CDP resume. The
  // helper still enforces its own bounded lifetime; no second browser starts.
  if(done)await done;
 }finally{if(browser)await browser.close().catch(()=>{});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)await main();
