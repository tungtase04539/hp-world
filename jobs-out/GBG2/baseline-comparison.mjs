import fs from 'node:fs';
const out='jobs-out/GBG2',read=p=>JSON.parse(fs.readFileSync(out+'/'+p));
const log=fs.readFileSync(out+'/test-select.log','utf8');
const candidateNames=new Set(log.split('\n').filter(s=>/^\s*✖ /.test(s)).map(s=>s.trim().slice(2).replace(/\s+\([\d.]+ms\)\s*$/,'')));
const baseline=read('baseline-failures.json');
const rows=baseline.results.map(r=>{
 const name='base-'+r.file.replace(/^tests\//,'').replaceAll('/','_').replace('.test.mjs','');
 const bound=read(name+'.tap.raw.command.json'),names=[...new Set(r.failureNames)];
 return {file:r.file,sameTestSource:r.sameTestSource,baseCode:r.code,timedOut:bound.timedOut,
  namedFailures:names,namesAlsoFailCandidate:names.filter(n=>candidateNames.has(n)),
  allNamesAlsoFailCandidate:names.length>0&&names.every(n=>candidateNames.has(n)),
  limitation:r.limitation??(bound.timedOut?'a deadline is not a completed assertion/timeout-cause equivalence certificate':null)};
});
const result={base:baseline.base,complete:baseline.results.length===baseline.files.length,files:baseline.files,rows,
 note:'Matching named assertion failures with identical test sources is supported only where names are present on both sides; a timeout is retained separately and never certifies its root cause or full-module equivalence.'};
fs.writeFileSync(out+'/baseline-comparison.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({complete:result.complete,rows:rows.map(r=>({file:r.file,baseCode:r.baseCode,matchingNamedFailures:r.allNamesAlsoFailCandidate,timedOut:r.timedOut}))}));
