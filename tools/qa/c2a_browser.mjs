import fs from 'node:fs';
import {spawn} from 'node:child_process';
const out='C:/Users/Admin/hp-world-work/phaseD/c2/c2a-evidence';
const port=Number(process.env.C2A_PORT||10200);
if(!Number.isInteger(port)||port<10200||port>10217)throw Error('C2A port allocation');
fs.mkdirSync(out,{recursive:true});
const jobs=[
 ['diag-lite','tools/diag.mjs',['--port','10200','--quality','lite']],
 ['diag-full','tools/diag.mjs',['--port','10200','--quality','full']],
 ['phone','tools/qa/pre_c2a_phone.mjs',[]],
 ['map-route','tools/qa/c2a_map.mjs',[]],
 ['intro','tools/qa/c2a_intro.mjs',[]],
 ['tut-ui','tools/qa/tut_browser.mjs',[]],
 ['tut-features','tools/qa/tut_b_browser.mjs',[]],
 ['tut-online','tools/qa/tut_online.mjs',[]],
 ['tut-two-client','tools/qa/tut_b_online.mjs',[]],
 ['tut-food','tools/qa/tut_food.mjs',[]],
 ['talent','tools/qa/tal_core_world.mjs',[]],
 ['story-fixes','tools/qa/story2_fixes.mjs',[]],
 ['story-smoke','tools/qa/story2.mjs',[]],
 ['public-solo','tools/qa/pre_c2a_solo.mjs',[]],
 ['home-regression','tools/qa/home_review.mjs',[]],
 ['interior-regression','tools/qa/interior_review.mjs',[]],
 ['life-regression','tools/qa/life_online.mjs',[]],
 ['life-extra','tools/qa/life_online.mjs',[]],
 ['tour','tools/tour.mjs',['--port','10200','--out',out+'/tour']],
];
const selected=process.env.C2A_JOBS?.split(',');
const fd=fs.openSync(out+'/http.log','a');
const server=spawn('python',['tools/qa/pre_c2a_server.py',String(port)],{windowsHide:true,stdio:['ignore',fd,fd]});
let child;const results=[];
try{
 for(let i=0;i<50;i++){if(server.exitCode!==null)throw Error('http exited');try{if((await fetch(`http://127.0.0.1:${port}/`)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 for(const [name,file,args] of jobs){
  if(selected&&!selected.includes(name))continue;
  const folder=out+'/'+name;fs.mkdirSync(folder,{recursive:true});
  if(name==='phone')fs.mkdirSync(folder+'/phone',{recursive:true});
  let target=file;
  if(file.startsWith('tools/qa/')){
   let source=fs.readFileSync(file,'utf8').replaceAll('10130','10200').replaceAll('10131','10201').replaceAll('10132','10202').replaceAll('10138','10200');
   const oldPorts={'home-regression':[10010,10011,10012],'interior-regression':[10100,10101,10102],'life-regression':[10050,10051,10052],'life-extra':[10050,10051,10052]}[name];
   if(oldPorts){oldPorts.forEach((old,i)=>{source=source.replaceAll(String(old),String(10200+i));});source=source.replace(/const out='[^']+'/g,`const out='${folder}'`).replace(/,out='[^']+'/g,`,out='${folder}'`);}
   if(name==='life-extra')source=source.replace('  g=await openGame',`  for(const who of [a,b])await app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',500000,500000,1)",[who.account.id,crypto.randomUUID()]);\n  g=await openGame`)
    .replace('  result.errors=[...g.errors,...errors];',`  for(const p of [g.pg,pg]){const panel=p.locator('#story3-panel');if(await panel.isVisible())await panel.getByRole('button',{name:/^(Đóng|Close)$/}).click();}\n  await (await import('./pre_c2a_online_checks.mjs')).onlineChecks(g,pg,result);\n  result.errors=[...g.errors,...errors];`);
   source=source.replace(/new URL\('\.\.\/\.\.\/phaseD\/tut\/review(?:_b)?\/',import.meta.url\)/g,`new URL('file:///${folder}/')`);
   source=source.replaceAll('C:/Users/Admin/hp-world-work/phaseD/c2/pre-c2a-evidence',folder);
   if(name==='phone')source=source.replace('  const apps=await',`  await g.pg.waitForFunction(()=>window.__hp?.resident);\n  await g.pg.evaluate(()=>document.querySelector('[data-coach="resident.later"]')?.click());\n  const apps=await`).replace("  await g.pg.locator('#phoneLauncher').tap();",`  const story=g.pg.locator('#story3-panel');if(await story.isVisible())await story.getByRole('button',{name:'Close',exact:true}).click();\n  await g.pg.locator('#phoneLauncher').tap();`);
   if(name==='phone')source=source.replace('  const coachTarget=async',`  await g.pg.waitForTimeout(1200);\n  await g.pg.evaluate(async()=>{const ui=await import('/js/ui.js');for(let i=0;i<8&&ui.isAnyModalOpen();i++)ui.closeTopModal();(await import('/js/phone/registry.js')).openPhone('activities');});\n  const coachTarget=async`).replace('}finally{fs.writeFileSync',`}finally{await g.pg.screenshot({path:out+'/phone-last.png'});fs.writeFileSync(out+'/phone-dom.json',JSON.stringify(await g.pg.evaluate(()=>({dialogue:document.getElementById('dialogue')?.getBoundingClientRect().toJSON(),enabled:localStorage.getItem('hp3d.coach.enabled'),phoneHidden:document.getElementById('phone')?.hidden,targets:[...document.querySelectorAll('[data-coach]')].filter(e=>e.getBoundingClientRect().width).map(e=>e.dataset.coach)})),null,2));fs.writeFileSync`);
   if(name==='tut-two-client')source=source.replace('await pb.waitForFunction(()=>window.__hp?.resident','await pb.waitForFunction(()=>window.__hp?.teleport')
    .replace('try{',`const dismissStory=async p=>{const panel=p.locator('#story3-panel');if(await panel.isVisible())await panel.getByRole('button',{name:/^(Đóng|Close)$/}).click();};\ntry{`)
    .replace('await settleConsent(pa);','await settleConsent(pa);await dismissStory(pa);').replace('await settleConsent(pb);','await settleConsent(pb);await dismissStory(pb);');
   if(name==='public-solo')source=source.replace(`const out='${folder}'`,`const out='${out}'`).replaceAll('.pre_c2a_solo_public.mjs','.c2a-solo-public.mjs');
   if(name==='story-smoke')source=source.replaceAll('10601','10201').replaceAll('10602','10202').replace("new URL('../../../story2/',import.meta.url)",`new URL('file:///${folder}/')`);
   for(const [old,next] of [['10200',port],['10201',port+1],['10202',port+2]])source=source.replaceAll(old,String(next));
   target=`tools/qa/.c2a-${name}.mjs`;fs.writeFileSync(target,source);
  }
  const log=fs.openSync(out+'/'+name+'.log','w');
  try{
   console.log('START',name);
   const code=await new Promise((resolve,reject)=>{child=spawn(process.execPath,[target,...args.map(v=>v==='10200'?String(port):v)],{windowsHide:true,env:{...process.env,HPW_FUNCTIONAL_ONLY:'1',HPW_PHONE_FUNCTIONAL:'1',HPW_PHONE_PORT:String(port),HPW_PHONE_OUT:folder,HPW_TAL_CORE_PORT:String(port),HPW_TAL_CORE_OUT:folder,HPW_TAL_INTEGRATE:'1',HPW_TUT_FOOD_OUT:folder+'/food.json',HPW_STORY2_PORT:String(port),HPW_STORY2_SMOKE:'1',PRE_C2A_OUT:folder},stdio:['ignore',log,log]});child.on('error',reject);child.on('close',resolve);});
   results.push({name,exit:code});fs.writeFileSync(out+'/'+name+'.exit',String(code));console.log('END',name,code);
   fs.writeFileSync(out+`/browser-jobs-${process.pid}.json`,JSON.stringify(results,null,2));
  }finally{fs.closeSync(log);if(target!==file)fs.unlinkSync(target);child=null;}
 }
}finally{child?.kill();server.kill();fs.closeSync(fd);}
if(results.some(r=>r.exit!==0))process.exitCode=1;
