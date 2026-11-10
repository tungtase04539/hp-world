// Materialize paths in a COPIED pending queue/spec/args tree. Historical logs and
// running/done files retain their byte offsets and provenance.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as E from './env.mjs';
export function rewriteLegacyPaths(text, env=E) {
  const mappings=[
    ['C:/Users/Admin/.ssh/hp_vps_ed25519',env.HPW_SSH_KEY],
    ['C:/Users/Admin/.codex-x20',env.HPW_CODEX_X20],['C:/Users/Admin/.codex-hp',env.HPW_CODEX_CX],
    ['C:/Users/Admin/.codex-mac',env.HPW_CODEX_HOME],['C:/Users/Admin/.claude',env.HPW_CLAUDE_HOME],
    ['C:/Users/Admin/hp-world-work',env.HPW_WORK],['/c/Users/Admin/hp-world-work',env.HPW_WORK],
    ['/Users/macstudio/hp-world-work',env.HPW_WORK],
    ['C:/Users/Admin/hp-world',env.HPW_REPO],['/c/Users/Admin/hp-world',env.HPW_REPO],
    ['%TEMP%',env.HPW_TMP],['$env:TEMP',env.HPW_TMP],
  ];
  for(const [from,to] of mappings)text=text.replaceAll(from,to);
  return text;
}
export function migrateCopy(root,{dry=false,env=E}={}) {
  root=fs.realpathSync(root);
  const forbidden=[env.HPW_WORK,path.join(osHome(),'hp-port'),env.HPW_REPO].map(p=>path.resolve(p));
  if(forbidden.includes(root))throw new Error('Only an isolated copied tree may be migrated');
  let checked=0,changed=0;
  const groups=[['advreview/args',/\.json$/],['phaseD/jobs',/\.md$/],['phaseD/jobs/phaseE',/\.draft$/],
    ...['jobs/queue','box/queue','box/queue2','box/queue-vps','box/queue-vps2'].map(d=>['phaseD/'+d,/\.job$/])];
  for(const [relative,pattern] of groups){
    const dir=path.join(root,relative);if(!fs.existsSync(dir))continue;
    for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
      if(!entry.isFile()||!pattern.test(entry.name))continue;
      const file=path.join(dir,entry.name),old=fs.readFileSync(file,'utf8'),body=rewriteLegacyPaths(old,env);checked++;
      if(body!==old){changed++;if(!dry){const tmp=file+'.migrate.tmp';fs.writeFileSync(tmp,body,{flag:'wx',mode:fs.statSync(file).mode});fs.renameSync(tmp,file);}}
    }
  }
  return {checked,changed,dry};
}
function osHome(){return process.env.HPW_USER_HOME||process.env.HOME;}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const index=process.argv.indexOf('--copy-root');if(index<0)throw new Error('Usage: migrate_paths.mjs --copy-root <isolated tree> [--dry]');
  console.log(JSON.stringify(migrateCopy(process.argv[index+1],{dry:process.argv.includes('--dry')})));
}
