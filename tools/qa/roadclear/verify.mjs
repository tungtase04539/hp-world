// Serial, bounded gates; never invokes the full suite.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const out=path.resolve('E/roadclear-tests');fs.mkdirSync(out,{recursive:true});
const files=[
 'tests/roadclear1_surfaces.test.mjs','tests/roadclear1_provenance.test.mjs',
 'tests/hvt1_gate_clearance.test.mjs','tests/hvt1_bridge_clearance.test.mjs','tests/hvt1_turnaround.test.mjs',
 'tests/hvt1_world_provenance.test.mjs','tests/hvt1_tree_provenance.test.mjs','tests/hvt1_props_provenance.test.mjs',
 'tests/centralstrip_geometry.test.mjs','tests/centralstrip_integration.test.mjs',
 'tests/centralstripf_regression.test.mjs','tests/centralstripffu_regression.test.mjs','tests/centralstripffufu_regression.test.mjs',
 'tests/park1_world.test.mjs','tests/thcsnq1_world.test.mjs','tests/thcsnq1_provenance.test.mjs','tests/gfxn3_props_identity.test.mjs',
 'tests/kehoe_paving.test.mjs','tests/gfx_xb4c_sources.test.mjs',
];
const baseOnly=process.argv.includes('--base-failures');
const finalPass=process.argv.includes('--final');
const rows=baseOnly||finalPass?JSON.parse(fs.readFileSync(path.join(out,'results.json'),'utf8')):[];
function run(file,tier,mode,base=false){
 const args=[...(base?['--import','./tools/qa/roadclear/base_register.mjs']:[]),...(mode==='preload'?['--import','./tests/net/register.mjs']:[]),'--test',file];
 const name=path.basename(file)+'.t'+tier+'.'+mode+(base?'.base':'');
 const fd=fs.openSync(path.join(out,name+'.log'),'w'),start=Date.now();
 const env={...process.env,HP_TIER:String(tier)};
 // Propagate the pinned runtime into tests which spawn their own tier fixtures.
 if(base)env.NODE_OPTIONS=(env.NODE_OPTIONS||'')+' --import='+path.resolve('tools/qa/roadclear/base_register.mjs');
 const r=spawnSync(process.execPath,args,{cwd:process.cwd(),env,stdio:['ignore',fd,fd],timeout:300000});fs.closeSync(fd);
 const row={file,tier,mode,base,status:r.status,signal:r.signal,error:r.error?.code,ms:Date.now()-start,log:path.join(out,name+'.log')};rows.push(row);
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));console.log('ROADCLEAR1_TEST '+JSON.stringify(row));return row;
}
if(baseOnly){
 const failed=rows.filter(r=>!r.base&&r.status!==0);
 for(const r of failed)run(r.file,r.tier,r.mode,true);
}else{
for(const file of finalPass?files.filter(f=>/roadclear1_|park1_world/.test(f)):files)for(const mode of ['plain','preload']){
 const row=run(file,3,mode);if(row.status!==0)run(file,3,mode,true);
}
for(const tier of [1,3])for(const mode of ['plain','preload']){
 if(tier===1)run(files[0],tier,mode);
 run(files[0],tier,mode,true);
}
}
