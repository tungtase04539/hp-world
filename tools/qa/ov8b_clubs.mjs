// Reuse the FIN journeys against the complete release Pages tree, on OV8-B ports.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const mode=process.argv[2]||'hq';
if(!['hq','bracket','relay','disband','hoi'].includes(mode))throw Error('Unknown journey');
const prefix=mode==='hoi'?'hoi':`fin_${mode==='relay'?'bracket':mode}`;
const old=mode==='hq'?12320:mode==='disband'?12360:mode==='hoi'?12140:12340;
const base=13283, ports=[base,13285,13287], out=path.resolve(process.env.OV8B_CLUB_OUT||`phaseD/qa/ov8b/${mode}`).replaceAll('\\','/');
const dist=path.resolve(process.env.OV8B_DIST||'C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-ov8b').replaceAll('\\','/');
if(!fs.existsSync(path.join(dist,'js/main.js')))throw Error('Complete phocang Pages build required');
const assetsSha=/export const ASSETS_SHA = '([a-f0-9]{40})'/.exec(fs.readFileSync('js/assets.js','utf8'))[1];
fs.mkdirSync(out,{recursive:true});
// The original bracket static fixture appends `/relay` when FIN_BRACKET_MODE=relay.
// Keep that manifest location available while the outer evidence directory remains
// the stable OV7-B `relay/` path.
if(mode==='relay') fs.mkdirSync(path.join(out,'relay'),{recursive:true});
const names=[`${prefix}_compose.mjs`,`${prefix}_browser.mjs`,...(mode==='relay'?['fin_bracket_relay_browser.mjs']:[]),mode==='disband'?'hoi_static.mjs':`${prefix}_static.mjs`];
const copies=new Map(names.map(n=>[n,`.ov8b-${process.pid}-${n}`]));
const files=[];
for(const name of names){
 let code=fs.readFileSync('tools/qa/'+name,'utf8');
 for(const [from,to]of copies)code=code.replaceAll(from,to);
 for(let offset=0;offset<3;offset++)code=code.replaceAll(String(old+offset),String(ports[offset]));
 const original=mode==='hoi'?'hoi-qa':`fin-${mode==='relay'?'bracket':mode}`;
 code=code.replaceAll('C:/Users/Admin/hp-world-work/phaseD/qa/'+original,out);
 // Relay's existing harness appends its own relay evidence directory.
 if(mode==='relay')code=code.replace("+(relay?'/relay':'')",'');
 code=code.replaceAll(`hp-${original}:local`,'hp-ov8b:local');
 if(name.endsWith('_static.mjs')){
  code=code.replace(
   "const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');",
   'const root=path.resolve('+JSON.stringify(dist)+');');
  // Pages minifies this export; the existing static fixture's source-only
  // regular expression cannot read the emitted module. Keep the known pin.
  code=code.replace(/^const sha=.*;$/m,'const sha='+JSON.stringify(assetsSha)+';');
 }
 if(name.endsWith('_browser.mjs'))code=code.replaceAll('?quality=lite&qa=1&lang=','?quality=lite&qa=1&assetsrc=pages&lang=');
 if(mode==='hoi'&&name==='hoi_browser.mjs'){
  const needle='const after=await snapshot();';
  if(!code.includes(needle))throw Error('HOI restart audit insertion point missing');
  code="import {auditClubOutcomes} from './ov8b_hoi_outcomes.mjs';\n"+code.replace(needle,needle+'await auditClubOutcomes({db,out});');
 }
 if(mode==='hq'&&name==='fin_hq_browser.mjs'){
  const needle='await enter(3,true,403);';
  if(!code.includes(needle))throw Error('HQ disconnect insertion point missing');
  code=code.replace(needle,`
 const sharedRoomBeforeDrop=(await snap(0)).roomId;
 result.phase='offline-fixture';
 await pages[2].context().setOffline(true);
 await pages[2].evaluate(()=>__hp.net.drop());
 await pages[2].waitForFunction(()=>__hp.net.status().conn!=='live');
 await sleep(1800);
 await pages[2].context().setOffline(false);
 await boot(2,true);await enter(2,true);await sleep(1800);
 assert.equal((await snap(2)).roomId,sharedRoomBeforeDrop);
 for(const i of [0,1,2])assert.equal((await snap(i)).people.length,3);
 await shot(2,'shared-room-after-network-loss');
 result.phase='flow';
 check('touch guest loses network and socket, reloads and rejoins the same shared HQ with three people');
 `+needle);
  code=code.replace('result.unexpectedConsoleErrors=result.consoleErrors.filter(e=>',
   `result.expectedOfflineTransport=result.consoleErrors.filter(e=>e.phase==='offline-fixture'&&[${JSON.stringify('http://127.0.0.1:'+ports[0])},${JSON.stringify('http://127.0.0.1:'+ports[1])}].includes(new URL(e.url).origin)&&/net::ERR_INTERNET_DISCONNECTED/.test(e.error));
 result.unexpectedConsoleErrors=result.consoleErrors.filter(e=>!result.expectedOfflineTransport.includes(e)&&`);
  code=code.replace('auth\\/refresh|clubs)$','auth\\/refresh|clubs|interiors)$');
 }
 // The integrated tree assigned distinct migration numbers to HQ/tournaments.
 code=code.replaceAll('206_club_tournaments.sql','207_club_tournaments.sql');
 const file='tools/qa/'+copies.get(name);fs.writeFileSync(file,code);files.push(file);
}
const env={...process.env,LD_CLOCK_PORT:String(base),HOI_QA_OUT:out,...(mode==='relay'?{FIN_BRACKET_MODE:'relay'}:{})};
const run=(file,log)=>new Promise((resolve,reject)=>{const fd=fs.openSync(path.join(out,log),'w');const p=spawn(process.execPath,[file],{env,stdio:['ignore',fd,fd],windowsHide:true});p.once('error',reject);p.once('exit',code=>{fs.closeSync(fd);resolve(code);});});
let host;
try{
 const fd=fs.openSync(path.join(out,'static.log'),'w');
 host=spawn(process.execPath,['tools/qa/'+copies.get(mode==='disband'?'hoi_static.mjs':`${prefix}_static.mjs`)],{env,stdio:['ignore',fd,fd],windowsHide:true});fs.closeSync(fd);
 let ready=false;
 for(let n=0;n<60;n++){
  if(host.exitCode!==null)throw Error('Pages fixture static host exited; see static.log');
  try{const r=await fetch(`http://127.0.0.1:${base}/`);if(r.ok){ready=true;break;}}catch{}
  await new Promise(r=>setTimeout(r,500));
 }
 if(!ready)throw Error('Pages fixture static host readiness timeout');
 if(process.env.OV8B_STATIC_ONLY==='1'){
  const checks=[];
  for(const name of ['/','/js/main.js','/js/server-config.js','/css/style.css']){
   const response=await fetch(`http://127.0.0.1:${base}${name}`);
   checks.push({path:name,status:response.status});
   if(!response.ok)throw Error(`Pages fixture ${name}: HTTP ${response.status}`);
   await response.arrayBuffer();
  }
  fs.writeFileSync(path.join(out,'static-result.json'),JSON.stringify({observedAt:new Date().toISOString(),dist,checks,status:'PASS'},null,2));
  console.log('PASS: complete minified Pages fixture serves HTML, JS and CSS on loopback');
 }else{
  const code=await run('tools/qa/'+copies.get(`${prefix}_compose.mjs`),'run.log');
  process.exitCode=code===0?0:1;
  console.log(mode,'exit',code,'evidence',out);
 }
}finally{
 try{await fetch(`http://127.0.0.1:${base}/${mode==='hq'?'__fin_hq_close':'__hoi_qa_close'}`,{method:'POST'});}catch{}
 if(host)await Promise.race([new Promise(r=>host.once('exit',r)),new Promise(r=>setTimeout(r,3000))]);
 try{host?.kill();}catch{}
 for(const file of files)fs.rmSync(file,{force:true});
}
