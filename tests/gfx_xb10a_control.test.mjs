import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runProbe} from '../tools/qa/gfx/xb10_probe.mjs';
import {reset,trace} from './fixtures/gfx_xb10a/mock_probe.mjs';
test('XB10a runProbe reports two final-tree boots per profile and preserves exact/control failures separately',async t=>{
  t.mock.method(console,'log',()=>{});
  const saved=process.env.PW_PATH,dir=fs.mkdtempSync(path.join(os.tmpdir(),'xb10-control-'));
  process.env.PW_PATH=new URL('./fixtures/gfx_xb10a/mock_probe.mjs',import.meta.url).href;
  try{
    for(const scenario of ['exact','nondeterministic']){
      reset(scenario);const out=path.join(dir,scenario),result=await runProbe({mode:'parity',base:'.',final:'.',out,limit:1,smoke:true});
      assert.equal(result.fatal,null);assert.equal(result.closed,true);assert.equal(trace.length,6);assert.ok(trace.every(r=>r.closed&&r.views.length===24));
      assert.deepEqual(trace.map(r=>r.role),['base','control','final','base','control','final']);
      const disk=JSON.parse(fs.readFileSync(path.join(out,'parity/comparison.json')));
      assert.equal(disk.comparisons.length,48);assert.equal(disk.selfControl.comparisons.length,48);assert.equal(result.pass,scenario==='exact');
      const controls=result.sessions.filter(s=>s.role==='control'),finals=result.sessions.filter(s=>s.role==='final');
      controls.forEach((s,i)=>{assert.equal(s.tree,'final');assert.equal(s.url,finals[i].url);assert.deepEqual(s.sourceIdentity,finals[i].sourceIdentity);});
      if(scenario==='exact'){assert.equal(disk.selfControl.pass,true);assert.ok(disk.comparisons.every(r=>r.label==='PASS'&&r.deltaE===0&&r.selfControl.rgba.diffPixels===0));}
      else{
        assert.equal(disk.selfControl.pass,false);assert.deepEqual(disk.nondeterministicViews.map(r=>r.view),['pano_071_h180','game_8']);
        const pano=disk.comparisons.find(r=>r.profile==='T3'&&r.view==='pano_071_h180'),game=disk.comparisons.find(r=>r.profile==='T3'&&r.view==='game_8');
        assert.equal(pano.label,'NONDETERMINISTIC-CONTROL');assert.equal(pano.baseVsFinalPass,true);assert.equal(pano.pass,false);
        assert.equal(game.label,'NONDETERMINISTIC-CONTROL');assert.equal(game.baseVsFinalPass,false);assert.equal(game.pass,false);
        for(const row of [pano,game])for(const image of Object.values(row.images))assert.ok(fs.existsSync(path.join(out,'parity',image)));
      }
      assert.ok(!fs.readdirSync(path.join(out,'parity')).some(f=>/^\.(base|control)-/.test(f)));
    }
  }finally{if(saved===undefined)delete process.env.PW_PATH;else process.env.PW_PATH=saved;fs.rmSync(dir,{recursive:true,force:true});}
});
