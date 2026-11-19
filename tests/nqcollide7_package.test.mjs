await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:path}=await import('node:path');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const root=path.resolve(process.env.TEST_TARGET_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const M=await import(pathToFileURL(path.join(root,'tools/qa/nqcampus/collision_manifest.mjs')));

test('NQCOLLIDE7 a packaged receipt must bind every served seam to the audited sources',()=>{
  assert.equal(typeof M.packagedReceiptMatches,'function');
  const hashes=Object.fromEntries(M.MERGE_RUNTIME_FILES.map(file=>[file,'a'.repeat(64)]));
  const r={packaged:{pass:true,sha:'c'.repeat(40),files:M.MERGE_RUNTIME_FILES.map(file=>({file,sourceHash:hashes[file],servedHash:'b'.repeat(64),pass:true}))}};
  assert.equal(M.packagedReceiptMatches(r,hashes),true);
  assert.equal(M.packagedReceiptMatches(r,{}),false,'missing audited sources cannot certify a package');
  const partial={...hashes};delete partial[M.MERGE_RUNTIME_FILES.at(-1)];
  assert.equal(M.packagedReceiptMatches(r,partial),false,'every auxiliary runtime seam must be audited');
  for(const mutate of [
    p=>p.files.pop(),p=>p.files.push({...p.files[0]}),p=>p.files[0].sourceHash='d'.repeat(64),
    p=>delete p.files[0].servedHash,p=>p.files[0].pass=false,p=>p.pass=false,p=>p.sha='HEAD',
  ]){const stale=structuredClone(r);mutate(stale.packaged);assert.equal(M.packagedReceiptMatches(stale,hashes),false);}
  assert.equal(M.packagedReceiptMatches({},hashes),false);
});
