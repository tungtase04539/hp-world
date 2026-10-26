import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {createDb} from '../../server/src/db/db.js';
import {migrate} from '../../server/src/db/migrate.js';
import {groupLockProbe} from './g3_group_lock_probe.mjs';

const name='hp-g3-group-lock-'+process.pid;
const docker=(...args)=>{const r=spawnSync('docker',args,{encoding:'utf8',windowsHide:true,timeout:60000});if(r.status!==0)throw Error(r.error?.message||r.stderr);return r.stdout.trim();};
let db,started=false;
try{
 docker('run','-d','--rm','--name',name,'-p','127.0.0.1:11804:5432','-e','POSTGRES_HOST_AUTH_METHOD=trust','-e','POSTGRES_DB=hp','postgres:17');started=true;
 db=await createDb({driver:'pg',url:'postgres://postgres@127.0.0.1:11804/hp',schema:'game',poolMax:4,backgroundOnly:true});
 for(let i=0;;i++){try{await db.one('SELECT 1');break;}catch(e){if(i===59)throw e;await new Promise(resolve=>setTimeout(resolve,500));}}
 await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game LOGIN; CREATE SCHEMA game; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);');
 await migrate(db);
 const ids=[];for(let i=0;i<4;i++){
  const id=randomUUID();await db.query('INSERT INTO auth.users(id) VALUES($1)',[id]);
  await db.query('INSERT INTO accounts(id) VALUES($1)',[id]);ids.push(id);
 }
 const result=await groupLockProbe(db,ids);
 fs.writeFileSync('C:/Users/Admin/hp-world-work/phaseD/c2/g3-group-evidence/pg-lock-final.json',JSON.stringify(result,null,2));
 console.log(result);
}finally{await db?.close();if(started)docker('stop',name);}
