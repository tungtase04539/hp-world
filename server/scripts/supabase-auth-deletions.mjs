// Run separately as an administrative worker; game runtime need not hold service_role.
import fs from 'node:fs';
import {createDb} from '../src/db/db.js';
const {url}=JSON.parse(fs.readFileSync(process.env.SUPABASE_CONFIG_FILE,'utf8'));
const key=fs.readFileSync(process.env.SUPABASE_SERVICE_ROLE_FILE,'utf8').trim();
const db=await createDb({driver:'pg',schema:'game',urlFile:process.env.DB_URL_FILE,caFile:process.env.DB_CA_FILE,poolMax:1,backgroundOnly:true});
try {
 for(const {account_id} of (await db.query('SELECT account_id FROM auth_deletions ORDER BY created_at LIMIT 100')).rows){
  const response=await fetch(new URL('/auth/v1/admin/users/'+account_id,url),{method:'DELETE',signal:AbortSignal.timeout(15000),headers:{apikey:key,Authorization:'Bearer '+key}});
  if(response.ok || response.status===404)await db.query('DELETE FROM auth_deletions WHERE account_id=$1',[account_id]);
  else {await db.query('UPDATE auth_deletions SET attempts=attempts+1 WHERE account_id=$1',[account_id]);process.exitCode=1;}
 }
} finally {await db.close();}
