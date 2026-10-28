// Local preparation/validation only. Never print file contents, keys or URLs.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseEnv,SECRET_KEYS} from '../../src/config.js';
export function paths(dir,repo){return {
  HP_RUNTIME_ENV:dir+'/runtime.env',HP_GAME_DB_FILE:dir+'/phocang_game_role.txt',
  HP_DB_CA_FILE:dir+'/prod-ca-2021.crt',HP_SUPABASE_CONFIG_FILE:dir+'/phocang.json',
  HP_STORAGE_KEY_FILE:dir+'/phocang_service_role.txt',HP_VAPID_KEY_FILE:dir+'/platform-vapid.json',
  HP_VOICE_KEY_FILE:dir+'/realtime.json',HP_TUNNEL_TOKEN_FILE:dir+'/tunnel_token.txt',
  DB_ADMIN_URL_FILE:dir+'/phocang_db_url.txt',DB_ROLE_URL_FILE:dir+'/phocang_game_role.txt',
  DB_CA_FILE:dir+'/prod-ca-2021.crt',BACKUP_DB_URL_FILE:dir+'/phocang_db_url.txt',
  BACKUP_KEY_FILE:dir+'/phocang_backup_key.bin',SUPABASE_CONFIG_FILE:dir+'/phocang.json',
  SUPABASE_SERVICE_ROLE_FILE:dir+'/phocang_service_role.txt',SUPABASE_PRIVATE_BUCKET:'game-private',
  HP_PROD_TOOLS_DIR:repo+'/server/ops',HP_OPS_ALERT_DIR:'/srv/phocang/ops-alerts',HP_BACKUP_DIR:'/var/backups/phocang',
};}
export function check(dir,repo){
  const expected=paths(dir,repo), c=parseEnv(fs.readFileSync(dir+'/compose.env','utf8'));
  if(JSON.stringify(c)!==JSON.stringify(expected))throw Error('Path configuration mismatch');
  for(const file of new Set([dir+'/compose.env',...Object.entries(c).filter(([k])=>k.endsWith('_FILE')||k==='HP_RUNTIME_ENV').map(([,v])=>v)])){
    const s=fs.lstatSync(file);
    if(!s.isFile()||s.size===0)throw Error('Required file missing/empty');
    if(process.platform==='linux'&&(s.uid!==1000||(s.mode&0o777)!==0o600))throw Error('Expected UID1000 and mode0600');
  }
  for(const k of ['HP_PROD_TOOLS_DIR','HP_OPS_ALERT_DIR','HP_BACKUP_DIR'])if(!fs.statSync(c[k]).isDirectory())throw Error('Required directory missing');
  const r=parseEnv(fs.readFileSync(c.HP_RUNTIME_ENV,'utf8'));
  if(SECRET_KEYS.some(k=>!r[k])||(r.ADMIN_TOKEN||'').length<24)throw Error('Runtime keys incomplete');
  if(crypto.createPrivateKey({key:Buffer.from(r.JWT_PRIVATE_KEY,'base64'),type:'pkcs8',format:'der'}).asymmetricKeyType!=='ed25519')throw Error('Signing key invalid');
  for(const k of ['TICKET_HMAC_KEY','RECOVERY_PEPPER'])if(Buffer.from(r[k],'base64url').length<32)throw Error('Short key');
  for(const [k,v] of Object.entries({NODE_ENV:'production',DB_DRIVER:'pg',DB_SCHEMA:'game',DB_MIGRATE:'false',DB_POOL_MAX:'8',CAPACITY:'100',INVITE_REQUIRED:'false',HP_VOICE_ENABLED:'true',HP_VOICE_LOCAL_TEST:'false',PUBLIC_WS_URL:'wss://play.phocang.app/play',PUBLIC_HTTP_URL:'https://play.phocang.app',GAME_PORT:'9100',ADMIN_PORT:'9101'}))if(r[k]!==v)throw Error('Runtime policy mismatch');
  const origins=(r.ALLOWED_ORIGINS||'').split(',').sort();
  if(origins.join(',')!==['https://phocang.app','https://phocang.legendarytvst-d1d.workers.dev'].sort().join(','))throw Error('Origins mismatch');
  if(r.DB_URL||r.TUNNEL_TOKEN||r.TELEGRAM_BOT_TOKEN||r.TELEGRAM_CHAT_ID||Object.keys(r).some(k=>/ADMIN_URL|BACKUP_DB/.test(k)))throw Error('Unexpected runtime credential');
  const read=file=>fs.readFileSync(file,'utf8').trim();
  const admin=new URL(read(c.DB_ADMIN_URL_FILE)),game=new URL(read(c.HP_GAME_DB_FILE));
  if(!decodeURIComponent(game.username).startsWith('hp_game.')||decodeURIComponent(admin.username).split('.').slice(1).join('.')!==decodeURIComponent(game.username).slice(8)||admin.hostname!==game.hostname||admin.pathname!==game.pathname||admin.port!=='5432'||game.port!=='5432')throw Error('DB role/pool mismatch');
  new crypto.X509Certificate(read(c.HP_DB_CA_FILE));
  if(fs.readFileSync(c.BACKUP_KEY_FILE).length!==32)throw Error('Backup key length');
  const sb=JSON.parse(read(c.HP_SUPABASE_CONFIG_FILE));if(!sb.url?.startsWith('https://')||!sb.anonKey)throw Error('Supabase config');
  const voice=JSON.parse(read(c.HP_VOICE_KEY_FILE));if(!['appId','appSecret','turnKeyId','turnKeyToken'].every(k=>voice[k]))throw Error('Voice config');
  const v=JSON.parse(read(c.HP_VAPID_KEY_FILE)),ec=crypto.createECDH('prime256v1');ec.setPrivateKey(Buffer.from(v.privateKey,'base64url'));
  if(ec.getPublicKey().toString('base64url')!==v.publicKey)throw Error('VAPID mismatch');
  const t=JSON.parse(Buffer.from(read(c.HP_TUNNEL_TOKEN_FILE),'base64').toString());
  if(t.t!=='08558516-4edf-40e2-92ad-848085071008'||!t.a||!t.s)throw Error('Wrong tunnel');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const [action,dir='/etc/phocang',repo='/srv/phocang/repo']=process.argv.slice(2);
    if(![dir,repo].every(p=>/^\/[a-zA-Z0-9/_.-]+$/.test(p)))throw Error();
    if(action==='prepare')fs.writeFileSync(dir+'/compose.env',Object.entries(paths(dir,repo)).map(([k,v])=>`${k}='${v}'`).join('\n')+'\n',{flag:'wx',mode:0o600});
    else if(action==='check')check(dir,repo);else throw Error();
    console.log('Linux path/config check OK');
  }catch{console.error('Linux configuration failed; verify private files, policies and permissions locally');process.exitCode=1;}
}
