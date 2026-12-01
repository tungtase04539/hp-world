await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {beforeLOWEND2}=await import('../tools/qa/lowend2/oracles.mjs'); // LOWEND2: replay the reviewed paving edits before the historic pin.
const {beforeROADCLEAR4,ROADCLEAR4_HUNKS}=await import('../tools/qa/roadclear/roadclear4_provenance.mjs');
const hash=s=>createHash('sha256').update(s).digest('hex');
for(const row of ROADCLEAR4_HUNKS)test('ROADCLEAR4: exact hotfix undo, missing/duplicate guards and LF/CRLF: '+row.file,()=>{
 const source=beforeLOWEND2(readFileSync(new URL('../'+row.file,import.meta.url),'utf8'),row.file);
 assert.equal(hash(beforeROADCLEAR4(source,row.file)),row.baseSha256);
 assert.equal(hash(beforeROADCLEAR4(source.replace(/\r?\n/g,'\r\n'),row.file)),row.baseSha256);
 for(const h of row.hunks){assert.throws(()=>beforeROADCLEAR4(source.replace(h.after,''),row.file));assert.throws(()=>beforeROADCLEAR4(source.replace(h.after,h.after+h.after),row.file));}
 assert.notEqual(hash(beforeROADCLEAR4(source+'\n// unrelated mutation\n',row.file)),row.baseSha256);
});
