// Destructive actions are restricted to an ephemeral, uniquely named test project. No tunnels / live secrets.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { ensureEnvFile, parseEnv, SECRET_KEYS, OPTIONAL_SECRET_KEYS } from '../src/config.js';
import { publishedPort } from './helpers/published_port.mjs';
import { run, backup, probe, decrypt, restoreTrial, isolateTestEnvironment, assertTestEnvFile } from '../ops/reliable.mjs';
const dir=path.resolve('server/data/d3-test'); await fs.mkdir(dir,{recursive:true});
const envFile=path.join(dir,'test.env'), project='hp-d3-test-'+process.pid;
ensureEnvFile(envFile,{env:{}});
await fs.appendFile(envFile,`\nHPMP_ENV_FILE=${envFile.replaceAll('\\','/')}\nHPMP_GAME_PORT=0\nHPMP_ADMIN_PORT=0\nHPMP_IMAGE=${project}:local\nHPMP_HOSTLINK_SUBNET=172.29.180.0/24\nHPMP_HOSTLINK_GATEWAY=172.29.180.1\nHPMP_ADMINLINK_SUBNET=172.29.181.0/24\nHPMP_PORTAL_IP=172.29.181.10\nHPMP_EDGE_SUBNET=172.29.182.0/24\nHPMP_BACKEND_SUBNET=172.29.183.0/24\nTELEGRAM_BOT_TOKEN=\nTELEGRAM_CHAT_ID=\nTUNNEL_TOKEN=\n`);
const compose=['compose','--env-file',envFile,'-p',project,'-f',path.resolve('server/docker-compose.yml')];
const config={project,envFile,test:true,intervalMs:1000,enabledFile:path.join(dir,'enabled'),backup:{destination:path.join(dir,'off-machine-simulation'),keyFile:path.join(dir,'backup.key')}};
await fs.writeFile(config.backup.keyFile,crypto.randomBytes(32).toString('base64'));
const configPath=path.join(dir,'config.json');
// Gate before ANY Docker command: the guard's non-port checks (project not
// hpworld, env file not server/.env incl. realpath, size). Ports are 0 here.
await assertTestEnvFile(config);
// Publish port 0 first, then validate the actual ports with the full ops
// guard. Startup must use only this fixture's settings, never inherited secrets
// or Docker endpoint overrides; the watchdog receives the resolved ports below.
const startupEnv={...process.env};
for(const key of Object.keys(startupEnv))if(key.startsWith('HPMP_')||key.startsWith('TURNSTILE_')||key.startsWith('TELEGRAM_')||[...SECRET_KEYS,...OPTIONAL_SECRET_KEYS,'CAPACITY','DOCKER_HOST','DOCKER_TLS_VERIFY','DOCKER_CERT_PATH'].includes(key))delete startupEnv[key];
Object.assign(startupEnv,parseEnv(await fs.readFile(envFile,'utf8')),{DOCKER_CONTEXT:process.platform==='win32'?'desktop-linux':'default',CAPACITY:'500'});
function startup(args,timeout=120000){
 return new Promise((resolve,reject)=>{
  const child=spawn('docker',[...compose,...args],{env:startupEnv,windowsHide:true,stdio:['ignore','pipe','pipe']});let output='';
  const timer=setTimeout(()=>{child.kill();reject(new Error('test Docker startup timeout'));},timeout);
  child.stdout.on('data',b=>output+=b);child.stderr.resume();
  child.on('error',e=>{clearTimeout(timer);reject(e);});
  child.on('close',code=>{clearTimeout(timer);code===0?resolve(output):reject(new Error(`test Docker startup failed (${code})`));});
 });
}
let watch;
function startWatch() {
  const child=spawn(process.execPath,['server/ops/reliable.mjs','watch',configPath],{windowsHide:true,stdio:['ignore','ignore','pipe']});
  child.stderr.on('data',b=>{fs.appendFile(path.join(dir,'watchdog.stderr.log'),b).catch(()=>{});});
  return child;
}
async function stopWatch(child) {
  if(!child || child.exitCode!==null || child.signalCode!==null)return;
  const stopped=new Promise(resolve=>child.once('exit',resolve)); child.kill(); await stopped;
}
async function waitHealth(){for(let i=0;i<120;i++){try{await probe(config.baseUrl);return;}catch{await new Promise(r=>setTimeout(r,1000));}}throw new Error('Game failed to become healthy');}
try{
  await startup(['up','-d','--build','db','game','portal'],600000);
  const gamePort=publishedPort(await startup(['port','portal','9100'])),adminPort=publishedPort(await startup(['port','portal','9101']));
  await fs.appendFile(envFile,`\nHPMP_GAME_PORT=${gamePort}\nHPMP_ADMIN_PORT=${adminPort}\n`);
  config.baseUrl=`http://127.0.0.1:${gamePort}`;
  await isolateTestEnvironment(config);
  await fs.writeFile(configPath,JSON.stringify(config));
  await waitHealth();
  const id=(await run([...compose,'ps','-q','game'])).toString().trim();
  const info=JSON.parse((await run(['inspect',id])).toString())[0];
  if(info.Config.User!=='node'||!info.HostConfig.ReadonlyRootfs||info.HostConfig.Privileged||!info.HostConfig.CapDrop.includes('ALL'))throw new Error('Container isolation failed');
  if(info.HostConfig.NanoCpus!==4000000000||info.HostConfig.Memory!==2*1024**3||info.HostConfig.PidsLimit!==512||!info.HostConfig.SecurityOpt.includes('no-new-privileges:true'))throw new Error('Game resource/security limits failed');
  if(info.Mounts.some(m=>m.Type==='bind'))throw new Error('Game must not mount host directories');
  const portal=(await run([...compose,'ps','-q','portal'])).toString().trim();
  const ports=JSON.parse((await run(['inspect',portal])).toString())[0].HostConfig.PortBindings;
  if(Object.values(ports).flat().some(p=>p.HostIp!=='127.0.0.1'))throw new Error('Non-loopback publish');
  console.log('PASS non-root/read-only/cap-drop/loopback/resource isolation');
  await run(['exec', id, 'node', '-e', "const fs=require('fs');for(const p of fs.readFileSync('/proc/1/task/1/children','utf8').trim().split(/\\s+/))if(+p&&+p!==process.pid)process.kill(+p,'SIGKILL')"]); await waitHealth();
  console.log('PASS SIGKILL -> restart policy -> HTTP + WS healthy');
  const result=await backup(config); console.log('PASS encrypted backup + automatic isolated restore',result);
  const key=Buffer.from((await fs.readFile(config.backup.keyFile,'utf8')).trim(),'base64');
  console.log('PASS restore encrypted on-disk artifact; tables=',await restoreTrial(decrypt(await fs.readFile(path.join(config.backup.destination,result.name)),key)));
  await fs.writeFile(config.enabledFile,'enabled');
  watch=startWatch();
  await run(['exec', id, 'node', '-e', "const fs=require('fs');for(const p of fs.readFileSync('/proc/1/task/1/children','utf8').trim().split(/\\s+/))if(+p&&+p!==process.pid)process.kill(+p,'SIGSTOP')"]);
  await new Promise(r=>setTimeout(r,30000));
  await waitHealth(); console.log('PASS SIGSTOP hang -> watchdog -> HTTP + WS healthy');
  await stopWatch(watch);
  const dbId=(await run([...compose,'ps','-q','db'])).toString().trim();
  await run(['pause',dbId]); // Freeze every DB thread, rather than relying on PID 1 signal semantics.
  await new Promise(r=>setTimeout(r,1500));
  let dbDown=false;
  try { await probe(config.baseUrl); } catch { dbDown=true; }
  if(!dbDown) throw new Error('DB hang injection did not interrupt HTTP health');
  watch=startWatch();
  await new Promise(r=>setTimeout(r,30000));
  await waitHealth(); console.log('PASS DB paused -> watchdog -> DB + game healthy');
  for(let i=0;i<40;i++) {
    if(!(await fs.stat(config.enabledFile+'.action.lock').then(()=>true,()=>false))) break;
    await new Promise(r=>setTimeout(r,250));
  }
  await stopWatch(watch);
  config.minFreeBytes=Number.MAX_SAFE_INTEGER; // Simulate the reserve threshold, never fill the host disk.
  await fs.writeFile(configPath,JSON.stringify(config));
  watch=startWatch();
  let safetyStopped=false;
  for(let i=0;i<30;i++) {
    const state=JSON.parse((await run(['inspect',id])).toString())[0].State;
    if(!state.Running && !(await fs.stat(config.enabledFile).then(()=>true,()=>false))){safetyStopped=true;break;}
    await new Promise(r=>setTimeout(r,1000));
  }
  if(!safetyStopped)throw new Error('Critical disk reserve did not stop the game');
  console.log('PASS critical disk reserve -> game stopped, supervisor disabled');
}finally{
  await fs.unlink(config.enabledFile).catch(()=>{}); watch?.kill();
  await startup(['down','--volumes','--remove-orphans']);
}
