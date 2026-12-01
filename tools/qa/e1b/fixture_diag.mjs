// The same synthetic trajectories validate classification on any sealed runtime.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {setup,traverse} from '../../../tests/net/traffic_e1b_replan_fixture.mjs';
import {observeReversals} from './reversal.mjs';
const [source,out]=process.argv.slice(2);
assert.ok(source&&out,'fixture_diag.mjs SOURCE RESULT');
const root=pathToFileURL(source+'/js/').href;
const runtime={...await import(root+'traffic.js'),...await import(root+'traffic_rules.js')};
const results=[];
for(const kind of ['passThrough','corner','fourWay','deadEnd']){
  const f=setup(kind,observeReversals,runtime);
  try{results.push({kind,...traverse(f)});}finally{f.close();}
}
// Force the first choice into the 100 ms prepare loop while an old walker is
// due for a retry. Rejected retries must not relabel this first-choice reversal.
{
  const f=setup('deadEnd',observeReversals,runtime);
  try{
    for(let i=0;i<3;i++){f.a.next=null;f.step();}
    results.push({kind:'prepareFirstChoice',...traverse(f)});
  }finally{f.close();}
}
fs.writeFileSync(out,JSON.stringify({source,results},null,2));
console.log(JSON.stringify(results));
