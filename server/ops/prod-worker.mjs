// Separate Auth/Storage maintenance. No administrator DB URL or game signing keys.
import fs from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {createDb} from '../src/db/db.js';
import {drainAuthDeletions} from '../src/api/auth_deletions.js';
import {privateImages} from '../src/api/private_images.js';
import {privateStorage} from '../src/api/private_storage.js';

const kind = process.argv[2];
if (!['auth','storage'].includes(kind)) throw new Error('Expected auth or storage');
const db = await createDb({driver:'pg',schema:'game',urlFile:process.env.DB_URL_FILE,caFile:process.env.DB_CA_FILE,poolMax:1,backgroundOnly:true});
const {url} = JSON.parse(fs.readFileSync(process.env.SUPABASE_CONFIG_FILE,'utf8'));
const key = fs.readFileSync(process.env.SUPABASE_SERVICE_ROLE_FILE,'utf8').trim();
// Reuse the game's idempotent cleanup, without registering another timer here.
const images = kind === 'storage' ? privateImages({db,timers:{every(){}}},privateStorage({configFile:process.env.SUPABASE_CONFIG_FILE,keyFile:process.env.SUPABASE_SERVICE_ROLE_FILE,bucket:'game-private'})) : null;
let stopping = false;
process.on('SIGTERM',()=>{stopping=true;});
process.on('SIGINT',()=>{stopping=true;});
try {
  while (!stopping) {
    try {
      const result = kind === 'auth' ? await drainAuthDeletions(db,{url,key}) : await images.sweep();
      if (result?.failed) throw new Error('Jobs remain failed');
      fs.writeFileSync('/tmp/worker-ok',String(Date.now()));
    } catch { console.error(JSON.stringify({worker:kind,status:'retry_required'})); }
    // Short sleeps let SIGTERM drain and close the DB promptly.
    for (let i=0; i<(kind==='auth'?60:5) && !stopping; i++) await delay(1000);
  }
} finally { await db.close(); }
