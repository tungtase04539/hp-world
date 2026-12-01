import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadPrompts } from '../../tools/ai/oa_image_batch.mjs';
import { cost, ceiling } from '../../tools/ai/oa_image_budget.mjs';
test('pricing uses actual token usage at correct processing rates',()=>{
 assert.equal(cost({input_tokens:200,output_tokens:1000},true),.0155);
 assert.equal(cost({input_tokens:200,output_tokens:1000}),.031);
 assert.throws(()=>cost(null));
 assert.throws(()=>ceiling({model:'unknown'}));
});
test('batch rejects banned prompts, unsafe IDs and duplicate output IDs before upload',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hp-image-test-')),file=path.join(dir,'in.jsonl');
 const row={id:'facade',prompt:'Original cream plaster facade',size:'1024x1024',quality:'medium',model:'gpt-image-2.5-sunburst'};
 try{
  const write=rows=>fs.writeFileSync(file,rows.map(r=>JSON.stringify(r)).join('\n'));
  write([row]);assert.equal(loadPrompts(file).length,1);
  write([{...row,background:'transparent'}]);assert.equal(loadPrompts(file)[0].background,'transparent');
  write([{...row,background:'fake-alpha'}]);assert.throws(()=>loadPrompts(file),/background/);
  write([row,row]);assert.throws(()=>loadPrompts(file),/duplicate/);
  write([{...row,id:'../escape'}]);assert.throws(()=>loadPrompts(file),/id/);
  write([{...row,prompt:'starbucks storefront'}]);assert.throws(()=>loadPrompts(file),/banned/);
 }finally{fs.rmSync(dir,{recursive:true});}
});
