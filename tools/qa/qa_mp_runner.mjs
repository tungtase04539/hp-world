import fs from 'node:fs';
import {spawn} from 'node:child_process';
import net from 'node:net';
const out='C:/Users/Admin/hp-world-work/phaseD/qa/QA-MP';
fs.mkdirSync(out,{recursive:true});
const port=Number(process.env.QA_MP_PORT||10740), jobs=[['story','tools/qa/story2.mjs'],['multiplayer','tools/qa/qa_mp_clients.mjs'],['talent','tools/qa/tal_core_world.mjs'],['interior','tools/qa/interior_review.mjs'],['life','tools/qa/life_capture.mjs'],['life2','tools/qa/life2_capture.mjs'],['jobs','tools/qa/s30_jobs.mjs'],['survey','tools/qa/qa_mp_survey.mjs'],['diag-lite','tools/diag.mjs'],['diag-full','tools/diag.mjs']];
if(!Number.isInteger(port)||port<10740||port>10757)throw Error('QA-MP port allocation');
const selected=process.env.QA_MP_JOBS?.split(',');
for(const candidate of [port,port+1,port+2]){
 const occupied=await new Promise(resolve=>{const socket=net.connect(candidate,'127.0.0.1');socket.once('connect',()=>{socket.destroy();resolve(true);});socket.once('error',()=>resolve(false));});
 if(occupied)throw Error('QA-MP port already occupied: '+candidate);
}
const fd=fs.openSync(out+'/http.log','a'), server=spawn('python',['tools/qa/pre_c2a_server.py',String(port)],{windowsHide:true,stdio:['ignore',fd,fd]});
const results=[];let child;
try{
 for(let i=0;i<100;i++){try{if((await fetch(`http://127.0.0.1:${port}/`)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 for(const [name,file] of jobs){
  if(selected&&!selected.includes(name))continue;
  const folder=out+'/'+name;fs.mkdirSync(folder,{recursive:true});
  let target=file;
  if(!name.startsWith('diag')){
   let source=fs.readFileSync(file,'utf8');
   if(name==='survey')for(const [a,b] of [[10745,10740],[10746,10741],[10747,10742]])source=source.replaceAll(String(a),String(b));
   for(const [a,b] of [[10600,10740],[10601,10741],[10602,10742],[10100,10740],[10101,10741],[10102,10742],[10050,10740],[10051,10741],[10052,10742],[10060,10740]])source=source.replaceAll(String(a),String(b));
   source=source.replace("new URL('../../../story2/',import.meta.url)",`new URL('file:///${folder}/')`)
    .replace(/const out='[^']+'/g,`const out='${folder}'`).replace(/,out='[^']+'/g,`,out='${folder}'`);
   source=source.replace("path.resolve('phaseD/story30/jobs_review')",`path.resolve('${folder}')`);
   if(name==='jobs')source=source.replaceAll('if(!fast)await p.screenshot','await p.screenshot');
   if(name==='life2'){
    source=source.replace(/   await pg\.evaluate\(id=>\{const btn=.*\},id\);/,`   await pg.evaluate(async id=>{(await import('/js/phone/registry.js')).openPhone('activities',{activity:'thu-vui'});document.querySelector('[data-coach="'+(id==='photo'?'life.checkin.tab':'life.tab.'+id)+'"]')?.click();},id);`);
    source=source.replace(`await pg.evaluate(()=>{document.querySelector('#phoneLauncher')?.click();document.querySelector('#phoneHome button[aria-label="Thú vui"]')?.click();});`,`await pg.evaluate(async()=>{(await import('/js/phone/registry.js')).openPhone('activities',{activity:'thu-vui'});});`);
   }
   if(['life','life2','talent','jobs'].includes(name))source=source.replaceAll('await g.cleanUI();',`await g.pg.waitForTimeout(1300);await g.pg.evaluate(()=>{document.querySelector('[data-story-action="close"]')?.click();document.querySelector('[data-coach="resident.later"]')?.click();});await g.cleanUI();`);
   source=source.replace(/\b1074[012]\b/g,value=>String(port+Number(value)-10740));
   if(name==='story'){
    source=source.replace('results.push(run);save();',`results.push(run);save();\n  await p.addLocatorHandler(p.locator('#demoFeedbackDialog[open]'),async()=>{await p.screenshot({path:new URL('survey-interruption.png',out).pathname.replace(/^\\/([A-Za-z]:)/,'$1')});await p.locator('#demoFeedbackDialog').getByRole('button',{name:/^(Bỏ qua|Skip|Đóng|Close)$/}).click();run.surveyDismissed=true;save();});`);
    source=source.replace("await p.locator('[data-story-action=\"claim\"]').click();",`await p.screenshot({path:new URL(run.mode+'-'+q.id+'.png',out).pathname.replace(/^\\/([A-Za-z]:)/,'$1')});\n     await p.locator('[data-story-action="claim"]').click();`);
    source=source.replace("const option=p.locator('[data-story-action=\"choice\"]').first();",`if(node.ack)await p.screenshot({path:new URL(run.mode+'-'+q.id+'-'+node.ack.replaceAll(':','-')+'.png',out).pathname.replace(/^\\/([A-Za-z]:)/,'$1')});\n      const option=p.locator('[data-story-action="choice"]').first();`);
   }
   target=`tools/qa/.qa-mp-${name}.mjs`;fs.writeFileSync(target,source);
  }
  const log=fs.openSync(out+'/'+name+'.log','w');
  try{
   console.log('START',name,new Date().toISOString());
   const args=name.startsWith('diag')?['--port',String(port),'--quality',name.slice(5)]:[];
   const code=await new Promise((resolve,reject)=>{child=spawn(process.execPath,[target,...args],{windowsHide:true,env:{...process.env,HPW_STORY2_PORT:String(port),HPW_STORY2_ONLY:'online',HPW_TAL_CORE_PORT:String(port),HPW_TAL_CORE_OUT:folder,HPW_TAL_INTEGRATE:'1',HPW_LIFE2_OUT:folder,HPW_S30_PORT:String(port)},stdio:['ignore',log,log]});child.on('error',reject);child.on('close',resolve);});
   results.push({name,exit:code});fs.writeFileSync(out+`/jobs-${process.pid}.json`,JSON.stringify(results,null,2));console.log('END',name,code,new Date().toISOString());
  }finally{fs.closeSync(log);if(target!==file)fs.unlinkSync(target);child=null;}
 }
}finally{child?.kill();server.kill();fs.closeSync(fd);}
if(results.some(r=>r.exit!==0))process.exitCode=1;
