// Isolate the existing FIN acceptance journeys on OV7-B's assigned listeners.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const mode=process.argv[2]||'hq';
if(!['hq','bracket','relay','disband','hoi'].includes(mode))throw Error('Unknown journey');
const prefix=mode==='hoi'?'hoi':`fin_${mode==='relay'?'bracket':mode}`;
const old=mode==='hq'?12320:mode==='disband'?12360:mode==='hoi'?12140:12340;
const base=mode==='relay'?12553:12550, out=path.resolve(process.env.OV7B_CLUB_OUT||`phaseD/qa/ov7b/${mode}`).replaceAll('\\','/');
fs.mkdirSync(out,{recursive:true});
// The original bracket static fixture appends `/relay` when FIN_BRACKET_MODE=relay.
// Keep that manifest location available while the outer evidence directory remains
// the stable OV7-B `relay/` path.
if(mode==='relay') fs.mkdirSync(path.join(out,'relay'),{recursive:true});
const names=[`${prefix}_compose.mjs`,`${prefix}_browser.mjs`,...(mode==='relay'?['fin_bracket_relay_browser.mjs']:[]),mode==='disband'?'hoi_static.mjs':`${prefix}_static.mjs`];
const copies=new Map(names.map(n=>[n,`.ov7b-${process.pid}-${n}`]));
const files=[];
for(const name of names){
 let code=fs.readFileSync('tools/qa/'+name,'utf8');
 for(const [from,to]of copies)code=code.replaceAll(from,to);
 for(let offset=0;offset<3;offset++)code=code.replaceAll(String(old+offset),String(base+offset));
 const original=mode==='hoi'?'hoi-qa':`fin-${mode==='relay'?'bracket':mode}`;
 code=code.replaceAll('C:/Users/Admin/hp-world-work/phaseD/qa/'+original,out);
 // Relay's existing harness appends its own relay evidence directory.
 if(mode==='relay')code=code.replace("+(relay?'/relay':'')",'');
 code=code.replaceAll(`hp-${original}:local`,'hp-ov7b:local');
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
 for(let n=0;n<60;n++){try{const r=await fetch(`http://127.0.0.1:${base}/`);if(r.ok)break;}catch{}await new Promise(r=>setTimeout(r,500));}
 const code=await run('tools/qa/'+copies.get(`${prefix}_compose.mjs`),'run.log');
 process.exitCode=code===0?0:1;
 console.log(mode,'exit',code,'evidence',out);
}finally{
 try{await fetch(`http://127.0.0.1:${base}/${mode==='hq'?'__fin_hq_close':'__hoi_qa_close'}`,{method:'POST'});}catch{}
 if(host)await Promise.race([new Promise(r=>host.once('exit',r)),new Promise(r=>setTimeout(r,3000))]);
 try{host?.kill();}catch{}
 for(const file of files)fs.rmSync(file,{force:true});
}
