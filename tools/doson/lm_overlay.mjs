#!/usr/bin/env node
// A detached, disposable registration proposal. Never changes the caller's tree.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const root=fileURLToPath(new URL('../../',import.meta.url)),A=process.argv.slice(2),opts={};
for(let i=0;i<A.length;i+=2){if(!['--module','--key','--out'].includes(A[i])||!A[i+1])throw Error('usage: --module ds_hondau.js --key hondau --out DIR');opts[A[i].slice(2)]=A[i+1];}
if(opts.module!=='ds_hondau.js'||opts.key!=='hondau'||!opts.out)throw Error('this overlay owns only ds_hondau.js / hondau');
const out=path.resolve(opts.out);fs.mkdirSync(out,{recursive:true});
const parent=fs.mkdtempSync(path.join(out,'worktree-')),temporary=path.join(parent,'tree');
const runs=[];
function run(cmd,args,{cwd=root,seconds=180,log,allowFailure=false}={}) {
  const r=spawnSync(cmd,args,{cwd,env:process.env,encoding:'utf8',timeout:seconds*1000,maxBuffer:32*1024*1024});
  const record={cmd,args,cwd,exit:r.status,signal:r.signal,error:r.error?.message};runs.push(record);
  if(log)fs.writeFileSync(path.join(out,log),(r.stdout??'')+(r.stderr??''));
  if(r.error||(!allowFailure&&r.status!==0))throw Error('overlay command failed: '+cmd+' '+args.join(' ')+'\n'+r.error?.message+'\n'+r.stdout+'\n'+r.stderr);
  return r;
}
function insert(file,anchor,replacement) {
  const name=path.join(temporary,file),source=fs.readFileSync(name,'utf8');
  if(source.split(anchor).length!==2)throw Error('exact anchor must occur once: '+file+' '+anchor);
  fs.writeFileSync(name,source.replace(anchor,replacement));
}
let added=false,result;
try {
  run('git',['worktree','add','--detach',temporary,'HEAD'],{seconds:120,log:'worktree_add.log'});added=true;
  const files=['js/lm/ds_hondau.js','js/lm/ds_hondau_light.js','tools/doson/lm_view.html','tools/doson/lm_shot.mjs','tools/doson/lm_overlay.mjs','tests/lm/m2l1_hondau.test.mjs','tests/lm/fixtures/m2l1','docs/M2L1_REPORT.md'];
  for(const f of files)if(fs.existsSync(path.join(root,f))){fs.mkdirSync(path.dirname(path.join(temporary,f)),{recursive:true});fs.cpSync(path.join(root,f),path.join(temporary,f),{recursive:true});}
  const measured={};let targetRow;
  for(const tier of [3,1]){
    const script=`globalThis.__LM_WORKER=true;process.env.HP_TIER='${tier}';await import('./tests/net/register.mjs');const {makeCtx}=await import('./js/lm/index.js');const mod=await import('./js/lm/ds_hondau.js');const {groundHeightNoDeck}=await import('./js/terrain.js');const {k,pend}=makeCtx('hondau',mod.HONDAU_TARGET_ROW,{world:{lmMasses:[],facadeMats:[],roadNet:null},LAND_H:2,groundHeightNoDeck},null);const info=mod.default.build(k);let tris=0,calls=0;for(const B of pend.builders)for(const b of B.bufs.values())if(b.i.length){tris+=b.i.length/3;calls++;}console.log('OVERLAY_MEASURE '+JSON.stringify({tier:${tier},tris,calls,site:mod.HONDAU_SITE,budget:mod.HONDAU_BUDGET,info}));`;
    const r=run(process.execPath,['--input-type=module','-e',script],{cwd:temporary,log:'measure_t'+tier+'.log'});
    const row=JSON.parse(r.stdout.split('\n').find(s=>s.startsWith('OVERLAY_MEASURE ')).slice(16));measured[tier]=row;
    targetRow=row;
  }
  const budget={3:Math.min(25000,Math.ceil(measured[3].tris*1.05)),1:Math.min(9000,Math.ceil(measured[1].tris*1.05)),calls:Math.min(6,Math.ceil(Math.max(measured[3].calls,measured[1].calls)*1.05))};
  insert('js/lm/registry.js','export const LM_MODULES = {\n',"export const LM_MODULES = {\n  hondau: 'ds_hondau.js',\n");
  insert('js/lm/registry.js',"export const LM_OPT_IN = Object.freeze(['ubnd', 'rap78', 'thcsnq', 'thcstp', 'bvviettiep']);","export const LM_OPT_IN = Object.freeze(['ubnd', 'rap78', 'thcsnq', 'thcstp', 'bvviettiep', 'hondau']);");
  insert('js/lm/registry.js','export const LM_BUDGETS = Object.freeze({\n','export const LM_BUDGETS = Object.freeze({\n  hondau: '+JSON.stringify(budget)+',\n');
  insert('js/lm/index.js',"import * as THREE from 'three';", "import * as THREE from 'three';\nimport { HONDAU_TARGET_ROW } from './ds_hondau.js';");
  insert('js/lm/index.js',"import { TIER } from '../device.js';", "import { TIER, IS_MOBILE } from '../device.js';");
  // D9's official name is paired at the target boundary; no title is shipped by the builder.
  const design=JSON.parse(fs.readFileSync(path.join(root,'docs/v2/design/D9/data/landmarks.json'),'utf8')).landmarks.find(r=>r.id==='ds_lm_hondau');
  const title={vi:design.name.vi,en:design.name.en};
  insert('js/lm/index.js','export const TARGETS = {\n',`const hondauTitle = Object.freeze(${JSON.stringify(title)});\nexport const TARGETS = {\n  hondau: { ...HONDAU_TARGET_ROW, title: hondauTitle.vi },\n`);
  const hook=`      if(e.name==='hondau'&&!world.hondauLighting){
        const {createHonDauLight}=await import('./ds_hondau_light.js');
        const light=createHonDauLight({THREE,tier:TIER,mobile:IS_MOBILE,at:p.info.lantern});
        scene.add(light.group);world.hondauLighting=light;
        world.lighthouseLamp=light.lamp;world.lighthouseBeam=light.beam;
        world.updaters.push((dt,time)=>light.update(dt,time));
      }
`;
  const publish="      publishLandmark(scene,meshes,world,{late:!initial,reduced:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches||TIER===0});";
  insert('js/lm/index.js',publish,publish+'\n'+hook);
  const own=run(process.execPath,['tools/lm_check.mjs','hondau','--both','--json',path.join(out,'lm_check_hondau.json')],{cwd:temporary,seconds:240,log:'lm_check_hondau.log'});
  const all=run(process.execPath,['tools/lm_check.mjs','--both','--json',path.join(out,'lm_check_all.json')],{cwd:temporary,seconds:360,log:'lm_check_all.log',allowFailure:true});
  const allReport=JSON.parse(fs.readFileSync(path.join(out,'lm_check_all.json'),'utf8'));
  if(allReport.tiers.length!==2||allReport.tiers.some(t=>Object.values(t.modules).some(m=>!m.ok)||t.problems.some(p=>!p.startsWith('TOTAL '))))throw Error('overlay full landmark audit has a non-total failure');
  // The new test must also remain inert when its module is present in opt-in registry.
  run(process.execPath,['--test','--test-concurrency=1','tests/lm/m2l1_hondau.test.mjs'],{cwd:temporary,seconds:180,log:'inert_after_overlay.tap'});
  const diff=run('git',['diff','--','js/lm/index.js','js/lm/registry.js'],{cwd:temporary});
  fs.writeFileSync(path.join(out,'register_overlay.diff'),diff.stdout);
  result={base:run('git',['rev-parse','HEAD']).stdout.trim(),module:opts.module,key:opts.key,budget,measured,
    checks:{hondau:own.status,all:all.status},totals:allReport.tiers.map(t=>({tier:t.tier,total:t.total,limit:t.limit,headroom:t.limit-t.total})),lightHook:hook};
  fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(result,null,2)+'\n');
  console.log('LM_OVERLAY '+JSON.stringify({budget,totals:result.totals,allExit:all.status,diff:path.join(out,'register_overlay.diff')}));
}finally{
  try {if(added)run('git',['worktree','remove','--force',temporary],{seconds:120,log:'worktree_remove.log'});}finally{
    if(!fs.existsSync(temporary))fs.rmSync(parent,{recursive:true,force:true});
    fs.writeFileSync(path.join(out,'commands.json'),JSON.stringify(runs,null,2)+'\n');
    const list=run('git',['worktree','list','--porcelain']);fs.writeFileSync(path.join(out,'worktrees_after.txt'),list.stdout);
  }
}
