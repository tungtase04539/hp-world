import fs from 'node:fs';
import assert from 'node:assert/strict';
import {parseV2BotLine} from '../../server/bots/v2_scenarios.mjs';

// Read-only evidence audit. Every captured line must pass the unchanged v1
// parser; action counts describe actual responses, including refused actions.
for(const prefix of process.argv.slice(2)){
  const result=JSON.parse(fs.readFileSync(prefix+'.stdout','utf8').trim());
  const rows=fs.readFileSync(prefix+'.jsonl','utf8').trim().split('\n').map(parseV2BotLine);
  const actions={},statuses={},delivery={available:0,refusals:{}};
  let tickMax=0;
  for(const row of rows){
    if(row.kind==='tick')tickMax=Math.max(tickMax,row.detail.tick.max??0);
    if(row.kind!=='action')continue;
    actions[row.action]=(actions[row.action]??0)+1;
    const status=row.action+'/'+row.detail.status;statuses[status]=(statuses[status]??0)+1;
    for(const job of row.detail.jobs??[])if(job.job==='giao_hang'){
      if(job.available)delivery.available++;
      else delivery.refusals[job.reason]=(delivery.refusals[job.reason]??0)+1;
    }
  }
  assert.equal(result.ok,true);assert.equal(result.aborted,false);assert.equal(result.reconciliation.ok,true);
  for(const field of ['serverErrors','botErrors','decodeErrors','connectFailures','timersAfterStop'])assert.equal(result[field],0,field);
  assert.equal(rows.at(-1).kind,'stop');assert.equal(rows.at(-1).detail.aborted,false);
  const summary={pass:true,parsedLines:rows.length,result,actions,statuses,giao_hang:delivery,tickMaxMs:tickMax};
  fs.writeFileSync(prefix+'.summary.json',JSON.stringify(summary,null,2)+'\n',{flag:'wx'});
  process.stdout.write(JSON.stringify({prefix,actorsConnected:result.actorsConnected,parsedLines:rows.length,actions,giao_hang:delivery,tickMaxMs:tickMax})+'\n');
}
