// NQIDQA1: loopback-only fixtures. All ephemeral authentication stays in memory.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {generateSecrets} from '../../../server/src/config.js';
import {FEATURES} from '../../../server/src/main.js';
import {bootTestServer} from '../../../server/test/helpers/client.mjs';
import {guest,connectPlayer} from '../../../server/test/core_util.mjs';
import {withN1Gender} from '../../../js/shared/n1.js';
import {S2C} from '../../../js/shared/protocol.js';

export const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
export const BASE='cebe77f81901141eff417876f2d059bac93a0ebd';
export const OUT='/Users/macstudio/hp-world-work/jobs-out/NQIDQA1';
const TMP='/Users/macstudio/hp-world-work/tmp/NQIDQA1';
export const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function save(name,data){fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,name),JSON.stringify(data,null,2)+'\n');}
const baseModules=new Map();
async function baseModule(file){
  if(baseModules.has(file))return baseModules.get(file);
  let source=execFileSync('git',['show',BASE+':'+file],{cwd:ROOT,timeout:10000,encoding:'utf8'});
  const origin=pathToFileURL(path.join(ROOT,file));
  // Only the two changed API modules are loaded from the pinned commit.
  if(file.endsWith('/nq_id.js')){
    const rules=await baseModule('server/src/api/nq_id_rules.js');
    source=source.replace("'./nq_id_rules.js'",JSON.stringify(rules));
  }
  source=source.replace(/(from\s*)'([^']+)'/g,(all,pre,rel)=>rel.startsWith('.')?pre+JSON.stringify(new URL(rel,origin).href):all)
    .replace(/new URL\('([^']+)',import.meta.url\)/g,(_all,rel)=>'new URL('+JSON.stringify(new URL(rel,origin).href)+')');
  const url='data:text/javascript;base64,'+Buffer.from(source).toString('base64');baseModules.set(file,url);return url;
}
export async function bootLocal({base=false,enabled=true}={}){
  const opts=base?{features:FEATURES.map(([key,module])=>[key,key==='api/nq-id'?null:module])}:{};
  if(base)opts.features=await Promise.all(opts.features.map(async([key,module])=>[key,module??await import(await baseModule('server/src/api/nq_id.js'))]));
  fs.mkdirSync(TMP,{recursive:true});
  const dataDir=fs.mkdtempSync(path.join(TMP,'nqidqa1-server-'));
  try{
  const server=await bootTestServer({...generateSecrets(),NODE_ENV:'production',INVITE_REQUIRED:'false',PGLITE_DIR:'memory',DATA_DIR:dataDir,
    NQ_ID_ENABLED:String(enabled),NQ_BOARD_ENABLED:'true',NQ_LOOK_ENABLED:'true',NQ_CLASSPHOTO_ENABLED:'true',
    ALERT_DURABLE_SPOOL:'false',HP_VOICE_ENABLED:'false',ALLOWED_ORIGINS:'http://127.0.0.1:*',QUEST3_ENABLED:'false'},opts);
  const stop=server.app.stop.bind(server.app);
  server.app.stop=async()=>{try{return await stop();}finally{fs.rmSync(dataDir,{recursive:true,force:true});}};
  return server;
  }catch(error){fs.rmSync(dataDir,{recursive:true,force:true});throw error;}
}
export async function account(server,{x=0,z=0,ageBand='18+'}={}){
  const auth=await guest(server,'KhachPho',{ageBand,appearance:Buffer.from(withN1Gender(null,'male')).toString('hex')});
  await server.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0 WHERE account_id=$3',[x,z,auth.account.id]);
  return auth;
}
export async function bot(server,position={}){
  const auth=await account(server,position),client=await connectPlayer(server,'KhachPho',{auth});
  await client.c.op(S2C.SNAPSHOT,15000);
  const timer=setInterval(()=>client.c.ping(Date.now()>>>0),10000);timer.unref();
  return {...client,auth,async close(){clearInterval(timer);await client.c.close();}};
}
export async function request(server,auth,method='GET',body,route='/v1/nq/id'){
  const started=performance.now(),payload=body===undefined?undefined:JSON.stringify(body);
  const response=await fetch(server.game+route,{method,signal:AbortSignal.timeout(10000),headers:{authorization:'Bearer '+auth.accessToken,
    ...(payload===undefined?{}:{'content-type':'application/json'})},...(payload===undefined?{}:{body:payload})});
  const text=await response.text();let data;try{data=JSON.parse(text);}catch{data=null;}
  return {status:response.status,data,requestBytes:payload?Buffer.byteLength(payload):0,responseBytes:Buffer.byteLength(text),ms:performance.now()-started};
}
