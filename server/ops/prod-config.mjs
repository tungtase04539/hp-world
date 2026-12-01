// Local files only. Never prints configuration values or contacts production.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {parseEnv,SECRET_KEYS} from '../src/config.js';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const root = 'C:/Users/Admin/.hp-prod';
const privateRoot = 'C:/Users/Admin/.supabase';
const read = file => fs.readFileSync(file,'utf8').trim();
const json = file => JSON.parse(read(file));
const composeFile = path.join(root,'compose.env');
const runtimeFile = path.join(root,'runtime.env');
const mode = process.argv[2];
function fail(message) { throw new Error(message); }
function save(file, object) {
  const body=Object.entries(object).map(([k,v])=>{
    if (/[\r\n']/.test(String(v))) fail('Unsupported env value in '+k);
    return `${k}='${v}'`;
  }).join('\n')+'\n';
  fs.writeFileSync(file,body,{mode:0o600});
}
function acl(file,directory=false) {
  if(process.platform!=='win32')fail('This preparation targets the owner Windows host');
  execFileSync('icacls',[file,'/inheritance:r','/grant:r',`${process.env.USERDOMAIN}\\${process.env.USERNAME}:${directory?'(OI)(CI)':''}F`],{stdio:'ignore',windowsHide:true});
}
function check() {
  const c=parseEnv(read(composeFile)),r=parseEnv(read(runtimeFile));
  const errors=[];
  const required=['HP_RUNTIME_ENV','HP_GAME_DB_FILE','HP_DB_CA_FILE','HP_SUPABASE_CONFIG_FILE','HP_STORAGE_KEY_FILE','HP_VAPID_KEY_FILE','HP_VOICE_KEY_FILE','HP_TUNNEL_TOKEN_FILE','DB_ADMIN_URL_FILE','DB_ROLE_URL_FILE','DB_CA_FILE','BACKUP_DB_URL_FILE','BACKUP_KEY_FILE','HP_PROD_TOOLS_DIR','HP_OPS_ALERT_DIR','HP_BACKUP_DIR'];
  for(const k of required) if(!c[k]||!fs.existsSync(c[k]))errors.push('Missing file/directory: '+k);
  if(c.SUPABASE_CONFIG_FILE!==c.HP_SUPABASE_CONFIG_FILE||c.SUPABASE_SERVICE_ROLE_FILE!==c.HP_STORAGE_KEY_FILE||c.SUPABASE_PRIVATE_BUCKET!=='game-private')errors.push('Storage backup aliases missing or inconsistent');
  for(const k of SECRET_KEYS) if(!r[k])errors.push('Missing runtime variable: '+k);
  if((r.ADMIN_TOKEN||'').length<24)errors.push('ADMIN_TOKEN too short');
  try{if(crypto.createPrivateKey({key:Buffer.from(r.JWT_PRIVATE_KEY,'base64'),type:'pkcs8',format:'der'}).asymmetricKeyType!=='ed25519')errors.push('JWT key type');}catch{errors.push('Invalid JWT key');}
  for(const k of ['TICKET_HMAC_KEY','RECOVERY_PEPPER'])if(Buffer.from(r[k]||'','base64url').length<32)errors.push('Short key: '+k);
  for(const [k,v] of Object.entries({NODE_ENV:'production',DB_DRIVER:'pg',DB_SCHEMA:'game',DB_MIGRATE:'false',CAPACITY:'100',INVITE_REQUIRED:'false',HP_VOICE_ENABLED:'true',HP_VOICE_LOCAL_TEST:'false',DB_POOL_MAX:'8',PUBLIC_WS_URL:'wss://play.phocang.app/play',PUBLIC_HTTP_URL:'https://play.phocang.app'}))if(r[k]!==v)errors.push('Incorrect policy: '+k);
  const origins=(r.ALLOWED_ORIGINS||'').split(',');
  if(origins.length!==2||!['https://phocang.app','https://phocang.legendarytvst-d1d.workers.dev'].every(v=>origins.includes(v)))errors.push('ALLOWED_ORIGINS mismatch');
  if(r.DB_URL||r.TUNNEL_TOKEN||r.TELEGRAM_BOT_TOKEN||r.TELEGRAM_CHAT_ID||Object.keys(r).some(k=>/ADMIN_URL|BACKUP_DB/.test(k)))errors.push('Unexpected runtime credential');
  if(errors.length)fail(errors.join('; '));
  const admin=new URL(read(c.DB_ADMIN_URL_FILE)),game=new URL(read(c.HP_GAME_DB_FILE));
  if(!decodeURIComponent(game.username).startsWith('hp_game.')||decodeURIComponent(admin.username).split('.').slice(1).join('.')!==decodeURIComponent(game.username).slice(8)||admin.hostname!==game.hostname||admin.pathname!==game.pathname||admin.port!=='5432'||game.port!=='5432')errors.push('DB role/pooler mismatch');
  const sb=json(c.HP_SUPABASE_CONFIG_FILE);
  if(!sb.url?.startsWith('https://')||!sb.anonKey)errors.push('Supabase config incomplete');
  if(!read(c.HP_STORAGE_KEY_FILE)||!read(c.HP_TUNNEL_TOKEN_FILE))errors.push('Empty service/tunnel key');
  try {
    const token=JSON.parse(Buffer.from(read(c.HP_TUNNEL_TOKEN_FILE),'base64').toString('utf8'));
    if(token.t!=='08558516-4edf-40e2-92ad-848085071008'||!token.a||!token.s)errors.push('Tunnel token is not phocang-game');
  } catch {errors.push('Invalid tunnel token format');}
  const voice=json(c.HP_VOICE_KEY_FILE);
  if(!['appId','appSecret','turnKeyId','turnKeyToken'].every(k=>voice[k]))errors.push('Realtime incomplete');
  const vapid=json(c.HP_VAPID_KEY_FILE);
  if(!vapid.privateKey||!vapid.publicKey)errors.push('VAPID incomplete');
  else {
    const ec=crypto.createECDH('prime256v1');ec.setPrivateKey(Buffer.from(vapid.privateKey,'base64url'));
    if(ec.getPublicKey().toString('base64url')!==vapid.publicKey)errors.push('VAPID keypair mismatch');
  }
  if(fs.readFileSync(c.BACKUP_KEY_FILE).length!==32)errors.push('Backup key must be 32 bytes');
  new crypto.X509Certificate(read(c.HP_DB_CA_FILE));
  if(errors.length)fail(errors.join('; '));
  // Check the protected parent and config/tools, without traversing exported
  // node_modules or gigabytes of unrelated build evidence.
  const script="$items=@(Get-Item -LiteralPath 'C:/Users/Admin/.hp-prod')+@(Get-ChildItem -LiteralPath 'C:/Users/Admin/.hp-prod' -File)+@(Get-ChildItem -LiteralPath 'C:/Users/Admin/.hp-prod/tools' -File); $sid=[System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value; foreach($item in $items){ foreach($rule in (Get-Acl -LiteralPath $item.FullName).Access){ if($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value -ne $sid){throw 'Unexpected private ACL principal'} } }";
  execFileSync('powershell',['-NoProfile','-Command',script],{stdio:'pipe',windowsHide:true});
  console.log(JSON.stringify({ok:true,requiredPaths:required.length,runtimeSecrets:SECRET_KEYS.length,capacity:100,inviteRequired:false,voiceCredentialsComplete:true,acl:'current Admin only',productionNetworkRequests:0}));
}
try {
  if(mode==='prepare') {
    fs.mkdirSync(root,{recursive:true});acl(root,true);
    for(const d of ['tools','backups','ops-alerts','evidence','releases'])fs.mkdirSync(path.join(root,d),{recursive:true});
    const r=fs.existsSync(runtimeFile)?parseEnv(read(runtimeFile)):parseEnv(read('C:/Users/Admin/hp-world-work/phaseC/wt/server/.env'));
    const runtime=Object.fromEntries(SECRET_KEYS.map(k=>[k,r[k]||'']));
    Object.assign(runtime,{
      NODE_ENV:'production',IN_DOCKER:'true',DB_DRIVER:'pg',DB_SCHEMA:'game',DB_MIGRATE:'false',DB_POOL_MAX:'8',
      CAPACITY:'100',INVITE_REQUIRED:'false',PUBLIC_WS_URL:'wss://play.phocang.app/play',PUBLIC_HTTP_URL:'https://play.phocang.app',
      ALLOWED_ORIGINS:'https://phocang.app,https://phocang.legendarytvst-d1d.workers.dev',ALLOW_NO_ORIGIN:'true',
      HP_VOICE_ENABLED:'true',HP_VOICE_LOCAL_TEST:'false',GAME_PORT:'9100',ADMIN_PORT:'9101',LOG_LEVEL:'info',LOG_FORMAT:'json',
      ALERT_DURABLE_SPOOL:'true',ALERT_DB_MAX_BYTES:String(8*1024**3),ALERT_STORAGE_MAX_BYTES:String(10*1024**3),
      TURNSTILE_SITE_KEY:json('C:/Users/Admin/.cloudflare/turnstile.json').siteKey,
      TURNSTILE_SECRET:json('C:/Users/Admin/.cloudflare/turnstile.json').secret,
    });
    save(runtimeFile,runtime);acl(runtimeFile);
    const values={
      HP_RUNTIME_ENV:runtimeFile.replaceAll('\\','/'),HP_GAME_DB_FILE:privateRoot+'/phocang_game_role.txt',HP_DB_CA_FILE:privateRoot+'/prod-ca-2021.crt',
      HP_SUPABASE_CONFIG_FILE:privateRoot+'/phocang.json',HP_STORAGE_KEY_FILE:privateRoot+'/phocang_service_role.txt',
      HP_VAPID_KEY_FILE:'C:/Users/Admin/.hp-world/platform-vapid.json',HP_VOICE_KEY_FILE:'C:/Users/Admin/.cloudflare/realtime.json',HP_TUNNEL_TOKEN_FILE:'C:/Users/Admin/.cloudflare/tunnel_token.txt',
      DB_ADMIN_URL_FILE:privateRoot+'/phocang_db_url.txt',DB_ROLE_URL_FILE:privateRoot+'/phocang_game_role.txt',DB_CA_FILE:privateRoot+'/prod-ca-2021.crt',
      BACKUP_DB_URL_FILE:privateRoot+'/phocang_db_url.txt',BACKUP_KEY_FILE:privateRoot+'/phocang_backup_key.bin',
      SUPABASE_CONFIG_FILE:privateRoot+'/phocang.json',SUPABASE_SERVICE_ROLE_FILE:privateRoot+'/phocang_service_role.txt',SUPABASE_PRIVATE_BUCKET:'game-private',
      HP_PROD_TOOLS_DIR:root+'/tools',HP_OPS_ALERT_DIR:root+'/ops-alerts',HP_BACKUP_DIR:root+'/backups',
    };
    save(composeFile,values);acl(composeFile);
    fs.copyFileSync(path.join(repo,'server/ops/prod-worker.mjs'),root+'/tools/prod-worker.mjs');
    fs.copyFileSync(path.join(repo,'server/docker-compose.prod.yml'),root+'/compose.prod.yml');
    check();
  } else if(mode==='check')check();
  else fail('Usage: prod-config.mjs prepare|check');
} catch(e) { console.error('Production config check failed: '+(e.code||e.message?.replace(/postgres(?:ql)?:\/\/\S+/g,'[redacted]')||'invalid configuration'));process.exitCode=1; }
