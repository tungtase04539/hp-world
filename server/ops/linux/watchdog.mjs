// Scheduled outside the game: no Telegram/email, only the existing admin-journal spool.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createOutageRecorder,checkHostHealth} from '../alert-watchdog.mjs';
import {prodComposeArgs} from '../prod-paths.mjs';
const dir=process.env.HP_PROD_ROOT||'/etc/phocang';
const file='/srv/phocang/ops-alerts/events.jsonl';
if(fs.existsSync(dir+'/monitor.enabled')){
  try{
    const s=JSON.parse(fs.readFileSync(dir+'/release-state.json','utf8'));
    const env={...process.env,HPMP_BUILD:s.releaseSha,HPMP_IMAGE:s.image};
    await checkHostHealth({baseUrl:'http://127.0.0.1',tunnelUrl:'https://play.phocang.app',alertLog:file,
      diskPath:'/srv/phocang',backup:{destination:'/var/backups/phocang'}},createOutageRecorder(file),{
      fetchFn:async url=>{
        if(new URL(url).hostname!=='127.0.0.1')return fetch(url,{redirect:'error',signal:AbortSignal.timeout(4000)});
        try{
          execFileSync('docker',[...prodComposeArgs,'exec','-T','game','node','/app/server/ops/healthcheck.mjs'],{env,stdio:'ignore',timeout:15000});
          return {ok:true,json:async()=>({ok:true})};
        }catch{return {ok:false,json:async()=>({ok:false})};}
      },
    });
  }catch{
    createOutageRecorder(file).observe('health',false);
    console.error('Host watchdog check failed; see local admin journal');process.exitCode=1;
  }
}
