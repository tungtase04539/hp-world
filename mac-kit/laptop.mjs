import * as HPW from '../phaseD/env.mjs';
// Laptop-only provisioning. Sends committed Git objects and explicit kit files;
// never copies an auth home, .ssh directory, private key, or an untracked repo file.
import fs from 'node:fs';
import path from 'node:path';
import { checked, run, shellQuote } from './process.mjs';
import { safePath, plainFile } from './protocol.mjs';
import { KIT, loadConfig, SSHTransport } from './transport.mjs';

const FILES=['setup_mac.sh','sync_repo.mjs','process.mjs','protocol.mjs','mac_gpulock.mjs','mac_compat.mjs',
  'oa_codex_mac.mjs','remote_mac.mjs','smoke_mac.mjs','verify_mac.mjs',
  'OWNER_STEPS.md','CHECKLIST.md','INTEGRATION.md'];
async function main(){
  const i=process.argv.indexOf('--config'),config=loadConfig(i<0?undefined:process.argv[i+1]);
  if(process.argv[2]!=='setup')throw new Error('Usage: laptop.mjs setup --config <json> [--interactive]');
  const transport=new SSHTransport(config),dir=path.join(KIT,'bootstrap');fs.mkdirSync(dir,{recursive:true});
  const bare=path.join(dir,'repo.git'),bundle=path.join(dir,'bootstrap.bundle');
  if(!fs.existsSync(bare))await checked('git',['init','--bare',bare],{timeoutMs:30000});
  const refs=[];
  for(const name of ['noibo','tonghop','assets-storage']){
    const ref=`refs/heads/${name}`,exists=await run('git',['-C',config.repo,'show-ref','--verify','--quiet',ref],{timeoutMs:30000});
    if(exists.code!==0){if(name==='noibo')throw new Error('noibo branch is required');continue;}
    // Temporary refs are written only in mac-kit/bootstrap, never in the live repo.
    await checked('git',['-C',bare,'update-ref','-d',ref],{timeoutMs:30000});
    await checked('git',['-C',bare,'-c','core.hooksPath=/dev/null','fetch','--no-tags',config.repo,`${ref}:${ref}`],{timeoutMs:1800000});refs.push(ref);
  }
  fs.rmSync(bundle,{force:true});
  await checked('git',['-C',bare,'bundle','create',bundle,...refs],{timeoutMs:1800000});
  const preflight=transport.script(`test "$(uname -s)" = Darwin && test "$(uname -m)" = arm64 && test ! -L "${HPW.HPW_WORK}" && test ! -L "${HPW.HPW_KIT}" && test ! -L "${HPW.HPW_KIT}/incoming" && test ! -L "${HPW.HPW_KIT}/primer" && mkdir -p "${HPW.HPW_KIT}/incoming" && printf MAC_SSH_OK`);
  const ok=await checked('ssh',transport.args(preflight),{timeoutMs:30000});if(ok!=='MAC_SSH_OK')throw new Error('SSH startup output or non-native Mac refused');
  const maintenance=transport.script(`if test -f "${HPW.HPW_KIT}/mac.env"; then rm -f "${HPW.HPW_KIT}/ready.json"; source "${HPW.HPW_KIT}/mac.env"; node "${HPW.HPW_KIT}/remote_mac.mjs" status; else printf "{\\"running\\":[]}"; fi`);
  const existing=JSON.parse(await checked('ssh',transport.args(maintenance),{timeoutMs:30000}));
  if(existing.running.length)throw new Error('Mac jobs are running; readiness disabled for maintenance, wait for them to finish before setup');
  const send=async(file,relative)=>{
    plainFile(file);
    const command=transport.script(`set -e; dest="${HPW.HPW_KIT}"/${shellQuote(relative)}; mkdir -p "$(dirname "$dest")"; test ! -L "$dest"; test ! -L "$dest.part"; cat > "$dest.part"; mv "$dest.part" "$dest"`);
    await checked('ssh',transport.args(command),{input:fs.createReadStream(file),timeoutMs:1800000});
  };
  for(const name of FILES)await send(safePath(KIT,name),name);
  const primer=safePath(config.workRoot,'box-attach/primer/test_select.mjs');
  await send(primer,'primer/test_select.mjs');
  await send(bundle,'incoming/bootstrap.bundle');
  const interactive=process.argv.includes('--interactive');
  const script=`set -e; exec /bin/bash "${HPW.HPW_KIT}/setup_mac.sh" "${HPW.HPW_KIT}/incoming/bootstrap.bundle"`;
  const result=await run('ssh',transport.args(transport.script(script),interactive),{inherit:true,timeoutMs:7200000});
  if(result.code!==0||result.timedOut)throw new Error(`Mac setup did not complete (exit=${result.code}, timeout=${result.timedOut}); rerun is safe`);
  console.log('Laptop setup transfer complete. Follow OWNER_STEPS account login, then CHECKLIST.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
