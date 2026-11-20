await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {beforeHUDFIX3}=await import('./hudfix3_oracles.mjs');
const proof=JSON.parse(readFileSync(new URL('../tools/qa/hudfix3/source_hunks.json',import.meta.url)));
for(const row of proof.files)test('HUDFIX3 exact undo authenticates '+row.file,()=>{
  const source=readFileSync(new URL('../'+row.file,import.meta.url),'utf8');
  assert.equal(createHash('sha256').update(beforeHUDFIX3(source,row.file)).digest('hex'),row.baseSha256);
  const h=row.blocks[0];assert.throws(()=>beforeHUDFIX3(source.replace(h.after,h.after.replace(/\S/,'!')),row.file));
  if(row.file==='js/main.js')assert.equal(source.split('\n').length-1,1798);
});
