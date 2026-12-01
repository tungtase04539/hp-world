// Load configuration and secret files in the production image, without starting
// the game and with --network none. Values stay in memory / child environment.
import {execFileSync} from 'node:child_process';
try {
  const c=JSON.parse(execFileSync('docker',['compose','--project-name','phocang-prod','--env-file','C:/Users/Admin/.hp-prod/compose.env','--file','C:/Users/Admin/.hp-prod/compose.prod.yml','--profile','tunnel','config','--format','json'],{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','pipe']}));
  const g=c.services.game;
  const args=['run','--rm','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges:true','--entrypoint','node'];
  for(const name of Object.keys(g.environment))args.push('-e',name);
  for(const v of g.volumes.filter(v=>v.target.startsWith('/run/secrets/')))args.push('--mount',`type=bind,source=${v.source},target=${v.target},readonly`);
  args.push(g.image,'--input-type=module','-e',`
    import fs from 'node:fs';
    import {loadConfig} from './src/config.js';
    import {loadRealtimeCredentials} from './src/game/voice.js';
    const c=loadConfig({envFile:null});
    const voice=loadRealtimeCredentials(c.voice.credentialsFile);
    const vapid=JSON.parse(fs.readFileSync(process.env.HP_PLATFORM_VAPID_FILE,'utf8'));
    const sb=JSON.parse(fs.readFileSync(process.env.SUPABASE_CONFIG_FILE,'utf8'));
    const service=fs.readFileSync(process.env.SUPABASE_SERVICE_ROLE_FILE,'utf8').trim();
    fs.readFileSync(process.env.DB_CA_FILE);
    if(c.env!=='production'||c.capacity!==100||c.inviteRequired!==false||!voice||!vapid.privateKey||!vapid.publicKey||!sb.anonKey||!service)throw new Error('Runtime secret check failed');
    console.log(JSON.stringify({runtimeConfigLoaded:true,secretFilesReadableAsUid:process.getuid(),network:'none',gameStarted:false,voiceCredentialsComplete:true,vapidPreserved:true}));
  `);
  const output=execFileSync('docker',args,{env:{...process.env,...g.environment},encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','pipe']});
  process.stdout.write(output);
  const token=c.services.cloudflared.volumes.find(v=>v.target==='/run/secrets/tunnel_token');
  const tokenOutput=execFileSync('docker',['run','--rm','--network','none','--read-only','--cap-drop','ALL','--user','65532:65532','--entrypoint','node','--mount',`type=bind,source=${token.source},target=/run/secrets/tunnel_token,readonly`,g.image,'-e',"const f=require('fs');const t=JSON.parse(Buffer.from(f.readFileSync('/run/secrets/tunnel_token','utf8').trim(),'base64').toString());if(t.t!=='08558516-4edf-40e2-92ad-848085071008'||!t.s)process.exit(1);console.log(JSON.stringify({tunnelTokenReadableAsUid:process.getuid(),correctTunnel:true,network:'none',tunnelStarted:false}))"],{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','pipe']});
  process.stdout.write(tokenOutput);
} catch { console.error('Network-isolated production secret/config check failed; child output suppressed');process.exitCode=1; }
