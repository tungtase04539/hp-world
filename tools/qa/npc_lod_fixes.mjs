// Functional LOD evidence, deliberately not a before/after FPS acceptance run.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';

const out='C:/Users/Admin/hp-world-work/phaseD/qa/npc-lod/f-npclod';
fs.mkdirSync(out,{recursive:true});
const result={head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  npc4Sha256:createHash('sha256').update(fs.readFileSync('js/npc4.js')).digest('hex'),acceptance:false,runs:[]};
for(const tier of [0,1,2,3]){
  const faults=[];
  const g=await openGame({port:12060,quality:tier<=1?'lite':'full',seed:26010,captureNetwork:true,
    extra:`&assetsrc=pages&qaTier=${tier}`,beforeNavigate:async page=>{
      page.on('console',message=>{const text=message.text();if(/\[npc4\].*(failed|failure|fault)|THREE.WebGLProgram: Shader Error/i.test(text))faults.push(text);});
    }});
  try{
    assert.ok(g.hpReadyMs,'game boot');assert.equal(g.tier,tier);
    await g.cleanUI();await g.pg.waitForTimeout(6000);
    const target=await g.pg.evaluate(()=>{
      const h=__hp,a=h.npc4?.actors.find(a=>a.id==='guide')??h.npc4?.actors.find(a=>a.namedRef);
      return a?{id:a.id,x:a.x,z:a.z}:null;
    });
    const boot=await g.pg.evaluate(()=>({npc:__hp.npc4?.stats(),named:__hp.npc4?.actors.filter(a=>a.namedRef).map(a=>({id:a.id,lod:a.lod,model:!!a.model,dist:a.camDist}))}));
    const run={tier:g.tier,gpu:g.gpu,target,boot,rows:[],errors:g.errors,faults};result.runs.push(run);
    assert.ok(target,'a real named Meshy actor registered');
    const farDistance=[60,85,100,100][tier];
    for(const [distance,tod] of [[5,.55],[[20,34,38,38][tier],.55],[farDistance,.55],[[20,34,38,38][tier],.55],[5,.55],[farDistance,.9]]){
      await g.pg.evaluate(({target,distance,tod})=>{
        const h=__hp;h.setTime(tod);h.weather.force('clear',true);h.camOcclusion(false);h.teleport(target.x,target.z,Math.PI,.05,distance);
      },{target,distance,tod});
      if(!run.rows.length)await g.pg.waitForFunction(id=>!!__hp.npc4?.actors.find(a=>a.id===id)?.model,target.id,{timeout:30000});
      await g.pg.waitForTimeout(1800);
      const row=await g.pg.evaluate(id=>{
        const h=__hp,a=h.npc4.actors.find(a=>a.id===id);
        return {stats:h.npc4.stats(),lod:a.lod,mesh:!!a.model,source:a.modelSourceKey,meshWeight:a.meshWeight,
          calls:h.renderer.info.render.calls,triangles:h.renderer.info.render.triangles};
      },target.id);
      row.distance=distance;row.tod=tod;row.file=`tier${tier}_${run.rows.length}_${row.lod}.png`;
      await g.pg.screenshot({path:path.join(out,row.file)});run.rows.push(row);
      assert.equal(row.stats.enabled,true);assert.equal(row.stats.runtimeFaults??0,0);
      assert.equal(row.stats.sessionMode,'meshy-single-source');
    }
    assert.deepEqual(g.errors,[]);assert.deepEqual(faults,[]);
    fs.writeFileSync(path.join(out,'functional.json'),JSON.stringify(result,null,2));
    console.log(JSON.stringify({tier:g.tier,gpu:g.gpu,sequence:run.rows.map(r=>({lod:r.lod,mesh:r.mesh,source:r.source})),errors:g.errors,faults}));
  } finally {await g.close();fs.writeFileSync(path.join(out,'functional.json'),JSON.stringify(result,null,2));}
}
const figures=result.runs.flatMap(r=>r.rows.map(s=>`<figure><img width="480" src="${s.file}"><figcaption>TIER ${r.tier} ${s.lod}, distance ${s.distance} m</figcaption></figure>`));
fs.writeFileSync(path.join(out,'index.html'),`<!doctype html><meta charset="utf-8"><title>F-NPCLOD functional evidence</title><p>Current code only; no FPS acceptance claim. See functional.json for source hash, GPU and actual LOD.</p>${figures.join('\n')}`);
