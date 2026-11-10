// A dry pass reads queue assignments as data and never sources shell code.
import fs from 'node:fs';
import path from 'node:path';
import { HPW_PD, resolveAccount } from './env.mjs';
import { metadata } from './ops2_lane.mjs';
const queue=path.join(HPW_PD,'jobs/queue'),log=path.join(HPW_PD,'final_gate.log');
for(const file of fs.readdirSync(queue).filter(name=>/\.(job|running)$/.test(name)).sort()) {
  const job=metadata(fs.readFileSync(path.join(queue,file),'utf8'));
  if(!job.ID||!/^[A-Za-z0-9_.-]+$/.test(job.ID))throw new Error(`Invalid dry job ID: ${file}`);
  const account=resolveAccount(job.CODEX||'mac',{log:line=>fs.appendFileSync(log,line+'\n')});
  fs.appendFileSync(log,`HOSTQ_DRY ${job.ID} CODEX=${account.lane} GPU=${job.GPU||0}\n`);
}
console.log('HOSTQ_DRY complete (no source, claim, worktree, dispatch or SSH)');
