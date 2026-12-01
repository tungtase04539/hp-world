// Local Compose A -> B -> immutable image A; isolated DB and volumes, no tunnel.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {generateSecrets} from '../src/config.js';
import {probe} from './reliable.mjs';
import {createDb} from '../src/db/db.js';
import WebSocket from 'ws';
const evidence=path.resolve(process.argv[2]||'phaseD/rel/ops-evidence');fs.mkdirSync(evidence,{recursive:true});
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'hp-opsdrill-compose-'));
const compose=path.join(scratch,'compose.json'),envFile=path.join(scratch,'fixture.env');
fs.writeFileSync(envFile,Object.entries(generateSecrets()).map(([k,v])=>`${k}=${v}`).join('\n'));
const result={started:new Date().toISOString(),scope:'Local Docker Compose / public DB schema / synthetic data; no tunnel or Supabase runtime certification'};
function docker(args){const r=spawnSync('docker',args,{encoding:'utf8',windowsHide:true,timeout:180000});if(r.error||r.status!==0)throw new Error(r.error?.message||r.stderr);return r.stdout.trim();}
const cmd=(...args)=>docker(['compose','-p','hp-opsdrill','-f',compose,...args]);
const image=t=>docker(['image','inspect',t,'--format','{{.Id}}']);
let db;
const spec={services:{db:{image:'postgres:17',environment:{POSTGRES_HOST_AUTH_METHOD:'trust',POSTGRES_DB:'hp'},ports:['127.0.0.1:10642:5432'],volumes:['dbdata:/var/lib/postgresql/data'],networks:['backend']},game:{image:'',env_file:[envFile],environment:{NODE_ENV:'production',GAME_HOST:'0.0.0.0',GAME_PORT:'9100',ADMIN_HOST:'127.0.0.1',ADMIN_PORT:'9101',DB_DRIVER:'pg',DB_SCHEMA:'public',DB_URL:'postgres://postgres@db:5432/hp',DATA_DIR:'/data',INVITE_REQUIRED:'false',TELEGRAM_BOT_TOKEN:'',TELEGRAM_CHAT_ID:'',TURNSTILE_SECRET:'',TUNNEL_TOKEN:''},ports:['127.0.0.1:10641:9100'],volumes:['gamedata:/data'],read_only:true,tmpfs:['/tmp'],cap_drop:['ALL'],security_opt:['no-new-privileges:true'],networks:['backend']}},networks:{backend:{internal:true}},volumes:{dbdata:{},gamedata:{}}};
function select(id){spec.services.game.image=id;fs.writeFileSync(compose,JSON.stringify(spec));}
async function healthy(build){let last;for(let i=0;i<120;i++){try{const r=await fetch('http://127.0.0.1:10641/healthz',{signal:AbortSignal.timeout(1000)});const h=await r.json();last=JSON.stringify(h);if(r.ok&&h.ok&&h.build===build){await probe('http://127.0.0.1:10641');return h;}}catch(e){last=e.message;}await new Promise(r=>setTimeout(r,500));}throw new Error('Application readiness timeout '+build+': '+last);}
async function snapshot(){const out={};for(const {tablename:t} of (await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows){const rows=(await db.query(`SELECT row_to_json(t)::text AS r FROM public."${t}" t`)).rows.map(x=>x.r).sort();out[t]={count:rows.length,sha256:crypto.createHash('sha256').update(rows.join('\n')).digest('hex')};}return out;}
async function unchangedData(before,after,expectedBoots,auditRows){
 const {filter_audit:oldAudit,...oldData}=before,{filter_audit:newAudit,...newData}=after;
 assert.deepEqual(newData,oldData);
 assert.equal(newAudit.count,oldAudit.count+expectedBoots,'one filter startup audit row per app boot');
 const rows=(await db.query('SELECT row_to_json(t)::text AS r FROM filter_audit t')).rows.map(x=>x.r);
 for(const row of auditRows)assert.ok(rows.includes(row),'existing audit record preserved');
}
try{
 // Desktop Windows cannot forward host loopback ports to an internal-only bridge.
 // Keep the rehearsal bridge ordinary, with every published port bound to 127.0.0.1.
 spec.networks.backend.internal=false;
 result.imageA=image('hp-opsdrill:a');result.imageB=image('hp-opsdrill:b');assert.notEqual(result.imageA,result.imageB);
 select(result.imageA);cmd('up','-d','db');
 for(let i=0;i<40;i++){try{cmd('exec','-T','db','pg_isready','-U','postgres');break;}catch{}await new Promise(r=>setTimeout(r,500));}
 cmd('up','-d','--no-build','--no-deps','game');result.healthA=await healthy('efb633de');
 db=await createDb({driver:'pg',url:'postgres://postgres@127.0.0.1:10642/hp',schema:'public',poolMax:1});
 await db.exec("INSERT INTO accounts(id) VALUES('00000000-0000-4000-8000-000000000001'); INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES('00000000-0000-4000-8000-000000000001','ops-rollback','test',125,125,1)");
 const before=await snapshot(),auditRows=(await db.query('SELECT row_to_json(t)::text AS r FROM filter_audit t')).rows.map(x=>x.r);
 select(result.imageB);const update=performance.now();cmd('up','-d','--no-deps','--no-build','game');result.healthB=await healthy('af14bcd6');result.updateMs=Math.round(performance.now()-update);
 await unchangedData(before,await snapshot(),1,auditRows);
 const oldClient=new WebSocket('ws://127.0.0.1:10641/probe');await new Promise((res,rej)=>{oldClient.once('open',res);oldClient.once('error',rej);});
 let disconnected=false;oldClient.on('close',()=>disconnected=true);
 select(result.imageA);const rollback=performance.now();cmd('up','-d','--no-deps','--no-build','game');result.healthAfterRollback=await healthy('efb633de');result.rollbackMs=Math.round(performance.now()-rollback);
 await new Promise(r=>setTimeout(r,100));assert.equal(disconnected,true);await probe('http://127.0.0.1:10641');result.clientDisconnectedAndReconnected=true;oldClient.terminate();
 const after=await snapshot();await unchangedData(before,after,2,auditRows);result.tables=Object.keys(before).length;result.businessCountsAndChecksumsMatch=true;result.expectedAuditRowsAdded=2;
 assert.equal(cmd('ps','-q','game').split('\n').length,1);
 const running=docker(['inspect',cmd('ps','-q','game'),'--format','{{.Config.Image}}']);assert.equal(running,result.imageA);result.runningImageAfterRollback=running;
 fs.writeFileSync(path.join(evidence,'rollback-checksums.json'),JSON.stringify({before,after},null,2));result.status='PASS';
}catch(e){result.status='FAIL';result.error=e.message;process.exitCode=1;try{fs.writeFileSync(path.join(evidence,'rollback-failure.log'),cmd('logs','--no-color','--tail','100','game'));}catch{}}
finally{await db?.close();try{cmd('down','--volumes','--remove-orphans');result.testContainersAndVolumesRemoved=true;}catch(e){result.cleanupError=e.message;process.exitCode=1;}
 assert.equal(path.dirname(scratch),os.tmpdir());fs.rmSync(scratch,{recursive:true,force:true});fs.writeFileSync(path.join(evidence,'rollback-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));}
