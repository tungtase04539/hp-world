import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const out=process.env.GBG1_AA_OUT,base=process.env.GBG1_BASE_TREE,assets=process.env.GBG1_ASSET_TREE;
for(const p of [path.join(base,'index.html'),path.join(assets,'assets_lite')])assert.ok(fs.existsSync(p),p);
const probe=path.resolve('tools/qa/gfx/xb2ch_probe.mjs'),compare=path.resolve('tools/qa/gfx/xb2ch_compare.mjs');
const runs=[],dirs={base:[],candidate:[]};let failures=0;
function run(name,args){
  const fd=fs.openSync(path.join(out,name+'.log'),'wx');let r;
  try{r=spawnSync(process.execPath,args,{stdio:['ignore',fd,fd],timeout:2400000,
    env:{...process.env,GBG1_AA_HASH_FILE:path.join(out,name+'-qa-hashes.json')}});}finally{fs.closeSync(fd);}
  const row={name,args,status:r.status,signal:r.signal,error:r.error?.message};runs.push(row);
  fs.writeFileSync(path.join(out,'commands.json'),JSON.stringify(runs,null,2)+'\n');console.log(JSON.stringify(row));
  return r.status===0&&!r.error;
}
for(const side of ['base','candidate']){
  for(let repeat=1;repeat<=3;repeat++){
    const name=side+'-r'+repeat,dir=path.join(out,name);dirs[side].push(dir);
    failures+=Number(!run(name,['--import',pathToFileURL(path.join(out,'fixed-final.mjs')).href,probe,'--gpu','--asset-root',assets,
      '--tier','1','--atomic-camera','--settled','--stable-frames','6','--frames','8','--out',dir,...(side==='base'?['--base',base]:[])]));
  }
  for(const [a,b] of [[0,1],[0,2],[1,2]])failures+=Number(!run(side+'-aa-'+a+b,[compare,'identity',dirs[side][a],dirs[side][b],path.join(out,side+'-aa-'+a+b+'.json')]));
  try{
    const reports=dirs[side].map(d=>JSON.parse(fs.readFileSync(path.join(d,'result.json'))));
    for(const r of reports){assert.equal(r.pass,true);assert.equal(r.views.length,16);
      for(const v of r.views){assert.equal(v.aa.rendered,8);assert.equal(v.aa.after.held,true);assert.equal(v.samples.length,8);}}
    for(const r of reports.slice(1))for(let i=0;i<16;i++)for(const key of ['reset','after','rendered','settings'])
      assert.deepEqual(r.views[i].aa[key],reports[0].views[i].aa[key]);
  }catch(e){failures++;fs.writeFileSync(path.join(out,side+'-protocol-error.txt'),String(e.stack)+'\n');}
  if(failures)break;
}
if(!failures)for(let i=0;i<3;i++)failures+=Number(!run('identity-r'+(i+1),[compare,'identity',dirs.base[i],dirs.candidate[i],path.join(out,'identity-r'+(i+1)+'.json')]));
fs.writeFileSync(path.join(out,'aa-summary.json'),JSON.stringify({diagnosticOnly:true,repeats:3,failures,pass:failures===0},null,2)+'\n');
process.exitCode=failures?1:0;
