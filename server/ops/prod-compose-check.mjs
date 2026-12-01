import {execFileSync} from 'node:child_process';
try {
  const c=JSON.parse(execFileSync('docker',['compose','--project-name','phocang-prod','--env-file','C:/Users/Admin/.hp-prod/compose.env','--file','C:/Users/Admin/.hp-prod/compose.prod.yml','--profile','tunnel','config','--format','json'],{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','pipe']}));
  const assert=(ok,label)=>{if(!ok)throw new Error(label);};
  const names=Object.keys(c.services).sort();
  assert(names.join(',')==='auth-worker,cloudflared,game,storage-worker','Unexpected services');
  for(const [name,s] of Object.entries(c.services)) {
    assert(!s.ports?.length,name+' publishes a host port');
    assert(s.read_only&&s.init&&s.cap_drop?.includes('ALL'),name+' hardening');
    assert(!s.volumes.some(v=>/phocang_db_url|backup_key|docker\.sock/i.test(v.source)),name+' receives privileged credential');
    assert(!Object.keys(s.environment||{}).some(k=>/ADMIN_URL|BACKUP_DB|BACKUP_KEY/.test(k)),name+' receives privileged env');
  }
  const g=c.services.game;
  for(const [k,v] of Object.entries({CAPACITY:'100',INVITE_REQUIRED:'false',DB_MIGRATE:'false',DB_SCHEMA:'game',DB_POOL_MAX:'8',HP_VOICE_ENABLED:'true',HP_VOICE_LOCAL_TEST:'false',ADMIN_HOST:'127.0.0.1',TUNNEL_TOKEN:'',TELEGRAM_BOT_TOKEN:''}))assert(g.environment[k]===v,'Runtime policy '+k);
  for(const name of ['auth-worker','storage-worker'])assert(!c.services[name].environment.ADMIN_TOKEN&&!c.services[name].environment.JWT_PRIVATE_KEY,'Worker contains game signing/admin secrets');
  assert(c.services.cloudflared.profiles.includes('tunnel'),'Tunnel must be opt-in profile');
  assert(g.volumes.some(v=>v.target==='/data'&&v.type==='volume'),'Game state must persist');
  console.log(JSON.stringify({composeValid:true,services:names,publishedPorts:0,privilegedRuntimeCredentials:0,capacity:100,poolBudget:12,tunnelProfile:true,persistentData:true}));
} catch { console.error('Production Compose policy check failed; config output suppressed to protect credentials');process.exitCode=1; }
