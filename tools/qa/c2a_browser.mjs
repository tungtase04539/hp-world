import fs from 'node:fs';
import {spawn} from 'node:child_process';
const out='C:/Users/Admin/hp-world-work/phaseD/c2/c2a-evidence';
fs.mkdirSync(out,{recursive:true});
const jobs=[
 ['diag-lite','tools/diag.mjs',['--port','10200','--quality','lite']],
 ['diag-full','tools/diag.mjs',['--port','10200','--quality','full']],
 ['phone','tools/qa/pre_c2a_phone.mjs',[]],
 ['map-route','tools/qa/c2a_map.mjs',[]],
 ['tut-ui','tools/qa/tut_browser.mjs',[]],
 ['tut-features','tools/qa/tut_b_browser.mjs',[]],
 ['tut-online','tools/qa/tut_online.mjs',[]],
 ['tut-two-client','tools/qa/tut_b_online.mjs',[]],
 ['tut-food','tools/qa/tut_food.mjs',[]],
 ['talent','tools/qa/tal_core_world.mjs',[]],
 ['story-fixes','tools/qa/story2_fixes.mjs',[]],
 ['tour','tools/tour.mjs',['--port','10200','--out',out+'/tour']],
];
const selected=process.env.C2A_JOBS?.split(',');
const fd=fs.openSync(out+'/http.log','a');
const server=spawn('python',['tools/qa/pre_c2a_server.py','10200'],{windowsHide:true,stdio:['ignore',fd,fd]});
let child;const results=[];
try{
 for(let i=0;i<50;i++){if(server.exitCode!==null)throw Error('http exited');try{if((await fetch('http://127.0.0.1:10200/')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 for(const [name,file,args] of jobs){
  if(selected&&!selected.includes(name))continue;
  const folder=out+'/'+name;fs.mkdirSync(folder,{recursive:true});
  let target=file;
  if(file.startsWith('tools/qa/')){
   let source=fs.readFileSync(file,'utf8').replaceAll('10130','10200').replaceAll('10131','10201').replaceAll('10132','10202').replaceAll('10138','10200');
   source=source.replace(/new URL\('\.\.\/\.\.\/phaseD\/tut\/review(?:_b)?\/',import.meta.url\)/g,`new URL('file:///${folder}/')`);
   source=source.replaceAll('C:/Users/Admin/hp-world-work/phaseD/c2/pre-c2a-evidence',folder);
   target=`tools/qa/.c2a-${name}.mjs`;fs.writeFileSync(target,source);
  }
  const log=fs.openSync(out+'/'+name+'.log','w');
  try{
   console.log('START',name);
   const code=await new Promise((resolve,reject)=>{child=spawn(process.execPath,[target,...args],{windowsHide:true,env:{...process.env,HPW_FUNCTIONAL_ONLY:'1',HPW_PHONE_FUNCTIONAL:'1',HPW_PHONE_PORT:'10200',HPW_PHONE_OUT:folder,HPW_TAL_CORE_PORT:'10200',HPW_TAL_CORE_OUT:folder,HPW_TAL_INTEGRATE:'1',HPW_TUT_FOOD_OUT:folder+'/food.json',HPW_STORY2_PORT:'10200'},stdio:['ignore',log,log]});child.on('error',reject);child.on('close',resolve);});
   results.push({name,exit:code});fs.writeFileSync(out+'/'+name+'.exit',String(code));console.log('END',name,code);
   fs.writeFileSync(out+'/browser-jobs.json',JSON.stringify(results,null,2));
  }finally{fs.closeSync(log);if(target!==file)fs.unlinkSync(target);child=null;}
 }
}finally{child?.kill();server.kill();fs.closeSync(fd);}
if(results.some(r=>r.exit!==0))process.exitCode=1;
