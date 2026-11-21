// Paired ABBA, fixed camera, day, weather, seed and pixel ratio. Each load
// starts from a clean profile on an ephemeral local origin under the GPU lock.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {serve} from '../helmet/serve.mjs';
import {withCityBrowser,cityContext,enterCity,measureFrames,devices} from './city.mjs';

const [before,after,output]=process.argv.slice(2);
assert.ok(before&&after&&output,'perf.mjs BASE_DIST CANDIDATE_DIST OUTPUT.json');
const roots={before,after},servers={},runs=[];
const revisions=Object.fromEntries(Object.entries(roots).map(([side,p])=>[side,JSON.parse(fs.readFileSync(path.join(p,'version.json'))).sha]));
const report={revisions,order:['before','after','after','before'],sampleMs:4000,warmMs:5000,runs,summary:{}};
const save=()=>fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
const median=values=>{const n=values.length,a=values.toSorted((a,b)=>a-b);return (a[Math.floor((n-1)/2)]+a[Math.floor(n/2)])/2;};
try{
  for(const [side,p] of Object.entries(roots))servers[side]=await serve(p);
  await withCityBrowser('A/B',async browser=>{
    for(const [width,height] of devices){
      const device=width+'x'+height;
      for(const side of report.order){
        const context=await cityContext(browser,width,height),page=await context.newPage(),run={device,side,errors:[],samples:{}};
        try{
          const press=await enterCity(page,'http://127.0.0.1:'+servers[side].port,width,run,{seed:21112026});
          run.pose=await page.evaluate(()=>{const {x,z}=__hp.pState.pos;__hp.teleport(x,z,0,.32,12);return {x,z};});
          await press('#phoneLauncher');await page.waitForSelector('#phone:not([hidden])');await page.evaluate(()=>document.fonts.ready);
          for(const view of ['home','maps']){
            if(view==='maps'){await page.keyboard.press('m');await page.waitForSelector('#phoneScreen #map2:not([hidden])');}
            await page.waitForTimeout(report.warmMs);run.samples[view]=[];
            for(let i=0;i<3;i++)run.samples[view].push(await measureFrames(page,report.sampleMs));
          }
          assert.deepEqual(run.errors,[]);
        }finally{runs.push(run);save();await context.close();}
        console.log(device,side,...Object.values(run.samples).map(samples=>median(samples.map(s=>s.fps)).toFixed(2)));
      }
      const results=runs.filter(r=>r.device===device);
      assert.ok(results.every(r=>r.tier===results[0].tier&&r.gpu===results[0].gpu&&r.quality.pr===results[0].quality.pr));
      assert.ok(results.every(r=>r.pose.x===results[0].pose.x&&r.pose.z===results[0].pose.z));
      report.summary[device]={};
      for(const view of ['home','maps']){
        report.summary[device][view]=Object.fromEntries(Object.keys(roots).map(side=>[side,median(results.filter(r=>r.side===side).flatMap(r=>r.samples[view].map(s=>s.fps)))]));
      }
      save();
    }
  });
}finally{for(const server of Object.values(servers))await server.close();}
