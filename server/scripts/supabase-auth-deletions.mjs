// Run separately as an administrative worker; game runtime need not hold service_role.
import fs from 'node:fs';
import {createDb} from '../src/db/db.js';
import {drainAuthDeletions} from '../src/api/auth_deletions.js';
const {url}=JSON.parse(fs.readFileSync(process.env.SUPABASE_CONFIG_FILE,'utf8'));
const key=fs.readFileSync(process.env.SUPABASE_SERVICE_ROLE_FILE,'utf8').trim();
const db=await createDb({driver:'pg',schema:'game',urlFile:process.env.DB_URL_FILE,caFile:process.env.DB_CA_FILE,poolMax:1,backgroundOnly:true});
try {
 const result=await drainAuthDeletions(db,{url,key});
 console.log(JSON.stringify(result));if(result.failed)process.exitCode=1;
} finally {await db.close();}
