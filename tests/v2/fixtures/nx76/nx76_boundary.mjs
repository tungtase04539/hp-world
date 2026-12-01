// Controlled scheduling at a real acquisition/child readiness boundary.
import fs from 'node:fs';
import path from 'node:path';
import {until} from './nx76_processes.mjs';
export async function checkpoint(stage,detail){
 const dir=process.env.NX76_BOUNDARY_DIR;if(!dir)return;
 fs.mkdirSync(dir,{recursive:true});
 try{fs.writeFileSync(path.join(dir,'ready.json'),JSON.stringify({stage,detail,pid:process.pid,seed:process.env.NX76_SEED,at:Date.now()})+'\n',{flag:'wx'});}catch(error){if(error.code==='EEXIST')return;throw error;}
 await until(()=>fs.existsSync(path.join(dir,'release.json')),15000,'NX76 scheduling release');
 fs.writeFileSync(path.join(dir,'ack.json'),JSON.stringify({pid:process.pid,at:Date.now()})+'\n');
}
