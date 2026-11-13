#!/usr/bin/env node
await import('../../tests/net/register.mjs');
const {readFile,writeFile,readdir}=await import('node:fs/promises');
const {createHash}=await import('node:crypto');
const root=new URL('../../',import.meta.url);
const read=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');

if(process.argv.includes('--places')){
 const {groundHeightNoDeck}=await import('../../js/terrain.js');
 const positions=[['hondau',12891,19586,22.7],['baodai',11601,18790,14.581],['tuonglong',9206,15833,37.14]];
 console.log(JSON.stringify(Object.fromEntries(positions.map(([id,x,z,h])=>[id,{x,z,h,ground:groundHeightNoDeck(x,z),y:Number((groundHeightNoDeck(x,z)+h/2).toFixed(3))}])),null,2));
}else{
 const [{loadSoContent},{soProgress},{soRewards},{entryPresentation}]=await Promise.all([import('../../js/v2/so_http.js'),import('../../js/shared/v2/so.js'),import('../../js/shared/v2/so16/rewards.js'),import('../../js/v2/so_view.js')]);
 const content=await loadSoContent({fetchJson:read}),{catalog}=content;
 const fixtures={};
 for(const file of (await readdir(new URL('tests/v2/fixtures/sod1/',root))).filter(f=>f.endsWith('.json')).sort()){
  const state=await read('tests/v2/fixtures/sod1/'+file),progress=soProgress(state,catalog),rewards=soRewards(progress,state,catalog);
  const presentation=Object.fromEntries(catalog.rows.filter(r=>r.page==='landmarks').map(r=>[r.id,['vi','en'].map(lang=>entryPresentation(r,state,catalog,lang,content.labels))]));
  fixtures[file]={progress:sha(progress),rewards:sha(rewards),entryPresentation:sha(presentation)};
 }
 const value={catalog:sha(catalog),fixtures};
 const output={sha256:sha(value),...value};
 const i=process.argv.indexOf('--json');
 if(i>=0){if(!process.argv[i+1])throw Error('--json requires a file');await writeFile(process.argv[i+1],JSON.stringify(output,null,2)+'\n');}
 else console.log(JSON.stringify(output,null,2));
}
