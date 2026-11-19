await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {beforeHvtlamp,hunks}=await import('./hvtlamp1_oracles.mjs');
const sha=s=>createHash('sha256').update(s).digest('hex');
for(const [file,record]of Object.entries(hunks))test('HVTLAMP1: exact pinned-base recovery of '+file,()=>{
 const s=readFileSync(new URL('../'+file,import.meta.url),'utf8');
 assert.equal(sha(beforeHvtlamp(s,file)),record.baseSha256);
 assert.notEqual(sha(beforeHvtlamp(s+'\n// unrelated edit\n',file)),record.baseSha256);
 for(const [added]of record.chunks){assert.throws(()=>beforeHvtlamp(s.replace(added,''),file));assert.throws(()=>beforeHvtlamp(s.replace(added,added+added),file));}
});
test('HVTLAMP1: all deck, ramp, parapet, arch, pier and turnaround geometry stays byte-identical',async()=>{
 const {bridgeScene}=await import('../tools/qa/hvtlamp/audit.mjs'),{scene}=await bridgeScene();
 const expected=JSON.parse(readFileSync(new URL('./hvtlamp1_geometry_base.json',import.meta.url))),actual={};
 for(const m of scene.children){
  if(m.name==='bridge_group_lamps')continue;
  const h=createHash('sha256');
  for(const [key,a]of Object.entries(m.geometry.attributes)){h.update(key);h.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));}
  const a=m.geometry.index?.array;if(a)h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));actual[m.name]=h.digest('hex');
 }
 assert.deepEqual(actual,expected,'geometry hashes recorded from pinned base 32ef7417');
});
