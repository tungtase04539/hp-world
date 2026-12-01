// Explicit inputs only; can inspect a coordinator checkout without copying package code.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {branches} from './model.mjs';

export function auditCatalog(nodes) {
  assert.equal(nodes.length,40);
  assert.equal(new Set(nodes.map(n=>n.id)).size,40);
  for(const branch of branches)for(let tier=1;tier<=5;tier++) {
    const n=nodes.find(n=>n.id===`${branch}.t${tier}`);
    assert.ok(n);assert.equal(n.branchId,branch);assert.equal(n.tier,tier);
    assert.equal(n.cost,[1,2,2,2,3][tier-1]);assert.equal(n.minLevel,[1,3,5,8,10][tier-1]);
    assert.deepEqual(n.requires,tier===1?[]:[`${branch}.t${tier-1}`]);
    for(const e of n.effects) {
      assert.ok(!/wage|salary|money|price|payout|daily_cap/.test(e.key));
      if(e.op==='add_pct')assert.ok(Math.abs(e.value)<=30);
    }
    for(const lang of ['vi','en'])assert.ok(n.name[lang]?.length && n.description[lang]?.length);
  }
  return true;
}
export async function inspectPackages(rootA,rootB) {
  const inputs=[rootA,rootB].map((root,i)=>{
    const file=path.join(root,`js/shared/talent/branches-${i===0?'a':'b'}.js`);
    return {file,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex')};
  });
  const a=await import(pathToFileURL(path.join(rootA,'js/shared/talent/branches-a.js')));
  const b=await import(pathToFileURL(path.join(rootB,'js/shared/talent/branches-b.js')));
  auditCatalog([...a.nodesA,...b.nodesB]);
  const results=[];
  for(const [pack,nodes,apply] of [['A',a.nodesA,a.applyA],['B',b.nodesB,b.applyB]]) {
    for(const node of nodes)for(const effect of node.effects) {
      if(effect.op!=='add_pct')continue;
      const base={catalogVersion:'talent-1',version:'tal-bal-probe-1',values:{[effect.key]:1000},[effect.key]:1000};
      const input={nodes:[node.id,node.id],context:{activity:effect.scope,catalogVersion:'talent-1'},base};
      const output=apply(input);
      assert.deepEqual(output,apply({...input,nodes:[node.id]}),'duplicate nodes must not stack');
      results.push({package:pack,nodeId:node.id,key:effect.key,baseline:1000,catalogDeltaPct:effect.value,
        modifier:output.modifiers[effect.key]});
    }
  }
  return {testOnly:true,at:new Date().toISOString(),inputs,scope:'Pure shared modules only; not merged gameplay acceptance',catalogNodes:40,results};
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const [rootA,rootB,out]=process.argv.slice(2);
  if(!rootA||!rootB||!out)throw Error('Usage: catalog-audit.mjs <rootA> <rootB> <output.json>');
  const result=await inspectPackages(rootA,rootB);
  fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));
}
