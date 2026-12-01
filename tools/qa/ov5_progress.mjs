// Read-only observer of disposable OV5 databases; never connects to Supabase.
import fs from 'node:fs';
import path from 'node:path';
import {createDb} from '../../server/src/db/db.js';
const root=process.env.ONLINE_VERIFY_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/ov5';
const targets=JSON.parse(process.env.ONLINE_VERIFY_PROGRESS_TARGETS||'null')||[{name:'journey',port:10922,account:'00000000-0000-4000-8000-000000000003'},{name:'pc',port:10928,account:'00000000-0000-4000-8000-000000000001'}];
await Promise.all(targets.map(async target=>{
 const db=await createDb({driver:'pg',url:`postgres://postgres@127.0.0.1:${target.port}/hp`,schema:'game',backgroundOnly:true,poolMax:1});
 const file=path.join(root,target.name,'progress-db.json');let previous='',finished=false;
 const end=Date.now()+40*60*1000;
 try{
  while(Date.now()<end){
   try{
    fs.mkdirSync(path.dirname(file),{recursive:true});
    const quests=(await db.query("SELECT quest_id,status,step_id FROM quest_progress WHERE account_id=$1 AND quest_id LIKE 'story.%' ORDER BY quest_id",[target.account])).rows;
    const stamps=(await db.query('SELECT stamp_id FROM tour_stamps WHERE account_id=$1 ORDER BY stamp_id',[target.account])).rows.map(r=>r.stamp_id);
    const key=JSON.stringify({quests,stamps});
    if(key!==previous){previous=key;finished=quests.filter(q=>q.status==='claimed').length===18&&stamps.length===7;fs.writeFileSync(file,JSON.stringify({readOnly:true,source:'Disposable Compose PostgreSQL on loopback',account:target.account,observedAt:new Date().toISOString(),quests,stamps,complete:finished},null,2));}
    if(finished){console.log(target.name,'18 claimed, 7 server stamps');break;}
   }catch(error){if(fs.existsSync(path.join(root,target.name,'compose-result.json')))break;}
   await new Promise(resolve=>setTimeout(resolve,250));
  }
 }finally{await db.close();}
 if(!finished)process.exitCode=1;
}));
