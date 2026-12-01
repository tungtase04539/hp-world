import test from 'node:test';
import assert from 'node:assert/strict';
import {compareHardwareIdentity,hardwareCaptureIssues} from '../tools/qa/gfx/gbg3_identity.mjs';

function fixture() {
 const digest='a'.repeat(64),sourceFiles=['js/main.js','js/world.js','js/citygen.js','js/npc4.js','js/gfx/kits/runtime.js','js/gfx/kits/worker.js','js/gfx/kits/cache.js','js/gfx/materials/kit_emit.js','js/gfx/materials/facade_card.js','js/gfx/kits/render_consts.js','content/gfx/material_residency.json'];
 const report={base:'pinned-base',pass:true,phase:'complete',url:'http://local/index.html',kits:false,tier:3,frames:8,settled:true,renderer:{tier:3,gpu:'ANGLE NVIDIA Direct3D11'},
  protocol:{aa:{version:'GBG3-AA/1',harness:digest,epoch:1791072000000,frames:8,dt:0,step:1/30},seed:314159,viewport:[384,216],msaa:0,stableFrames:6,drawSettleFrames:6,qaSources:Object.fromEntries(['xb2ch_probe','xb2ch_inspect','golden'].map(n=>['tools/qa/gfx/'+n+'.mjs',digest]))},
  sourceHashes:Object.fromEntries(sourceFiles.map(n=>[n,digest])),behavior:{data:{x:'ab12'},samples:'cd34',frontEdges:'ef56'},pageErrors:[],consoleErrors:[],missing:[],httpErrors:[],resourceFailures:[],assetFetch:{failed:[]},
  browserAudit:{status:'PASS',ownerPid:100,startedAt:'2026-11-10T00:00:00Z',finishedAt:'2026-11-10T00:01:00Z',processIds:[1],launchAttempts:1,blockedLaunchAttempts:0,observedBrowserProcesses:1,maxConcurrent:1,allBrowsersClosed:true}};
 report.views=Array.from({length:16},(_,offset)=>{
  const target=10000000+1000000*offset,reset={ms:target,timestamp:target,held:true,stepMs:1000/30,visualPhase:60200+10000*Math.floor(offset/2)+5000*(offset%2),budget:0,rng:314159+offset};
  let end=target;for(let i=0;i<8;i++)end+=1000/30;
  const after={...reset,ms:end,timestamp:end,rng:1};
  return {id:'C'+(1+Math.floor(offset/2))+'_'+(offset%2?'night':'day'),sha256:digest,aa:{reset,after,rendered:8,settings:{exposure:1,toneMapping:5,colorSpace:'srgb',ao:true,targets:Array.from({length:5},()=>({w:384,h:216,type:1016,samples:0,colorSpace:''})),passes:Array.from({length:2},()=>({type:'scene',enabled:true,needsSwap:true,clear:false,renderToScreen:false}))}},
   state:{camera:{eye:[1,2,3],matrix:Array(16).fill(1),projection:Array(16).fill(1),fov:60},dayNight:{t:.5},weather:{state:'clear',wetness:0,renderedWetness:0},trees:{doy:277,share:[.02,.02]},queues:{assets:false},clock:{...after},kits:null},
   prepared:{ready:true},drawSettle:{ready:true},settle:{ready:true},pixels:{std:10},samples:Array.from({length:8},()=>({calls:12,triangles:120,frameMs:10,steps:1}))};
 });
 const bases=Array.from({length:3},(_,i)=>{const r=structuredClone(report);r.browserAudit.ownerPid+=i;return r;});
 const candidate=structuredClone(report);candidate.browserAudit.ownerPid=200;
 const pixels=new Uint8Array(384*216*4);pixels.fill(20);
 const image=()=>({width:384,height:216,data:pixels});
 return {bases,candidate,image};
}

test('hardware calibration preserves exact deterministic gates and independent captures',()=>{
 const f=fixture(),r=compareHardwareIdentity(f.bases,f.candidate,f.image);
 assert.equal(r.pass,true);assert.equal(r.calibration.pairs.length,3);assert.equal(r.views.length,16);
 for(const mutation of [
  r=>{r.browserAudit.status='FAIL';},r=>{r.browserAudit.observedBrowserProcesses=2;},r=>{r.renderer.gpu='SwiftShader';},
  r=>{r.views[0].aa.after.rng++;},r=>{r.views[0].state.weather.state='rain';},r=>{r.behavior.data='changed';},
  r=>{r.views[0].aa.settings.exposure=2;},r=>{r.views[0].samples[0].frameMs=null;},
  r=>{r.views[0].samples[0].steps=2;},r=>{r.views.pop();},r=>{r.consoleErrors.push('shader');},
  r=>{r.assetFetch.failed.push('missing');},r=>{r.url+='?gfx2=0';},r=>{delete r.views[0].state.camera;},
  r=>{r.protocol={aa:{}};},r=>{r.behavior={};},r=>{r.sourceHashes={};},r=>{r.views[0].state.camera=null;},r=>{r.views[0].aa.settings={exposure:1};},
  r=>{r.pass='false';},r=>{r.settled='false';},r=>{r.renderer.tier=1;},r=>{r.browserAudit.allBrowsersClosed='false';},r=>{delete r.browserAudit.processIds;},
  r=>{r.browserAudit.finishedAt='2026-11-09T00:00:00Z';},r=>{r.browserAudit.ownerPid=Number.MAX_SAFE_INTEGER+1;},r=>{r.browserAudit.telemetryError='lost';},
  r=>{r.renderer.gpu=1;},
 ]){const g=fixture();mutation(g.bases[1]);assert.equal(compareHardwareIdentity(g.bases,g.candidate,g.image).pass,false);}
 const duplicate=fixture();duplicate.bases[1]=structuredClone(duplicate.bases[0]);
 assert.equal(compareHardwareIdentity(duplicate.bases,duplicate.candidate,duplicate.image).pass,false);
 const copied=fixture();copied.candidate=structuredClone(copied.bases[0]);assert.equal(compareHardwareIdentity(copied.bases,copied.candidate,copied.image).pass,false);
 const noBase=fixture();for(const r of noBase.bases)r.base=null;assert.equal(compareHardwareIdentity(noBase.bases,noBase.candidate,noBase.image).pass,false);
});

test('candidate images and each sample metric must fit the BASE-only envelope',()=>{
 const f=fixture();f.bases[1].views[0].samples[0].calls=14;f.bases[2].views[0].samples[0].calls=13;
 f.candidate.views[0].samples[0].calls=14;
 assert.equal(compareHardwareIdentity(f.bases,f.candidate,f.image).pass,true);
 f.candidate.views[0].samples[0].calls=14.000000001;
 const r=compareHardwareIdentity(f.bases,f.candidate,f.image);assert.equal(r.pass,false);
 assert.equal(r.calibration.rows[0].envelope.calls,2);
 const g=fixture();const changed=g.image().data.slice();changed[0]++;
 const image=r=>r===g.candidate?{width:384,height:216,data:changed}:g.image();
 assert.equal(compareHardwareIdentity(g.bases,g.candidate,image).pass,false);
 assert.deepEqual(hardwareCaptureIssues(g.candidate),[]);
 assert.throws(()=>compareHardwareIdentity(g.bases,g.candidate,()=>({width:1,height:1,data:Uint8Array.of(20,30,40,255)})),/dimensions/);
});

test('a candidate behavior mismatch retains BASE calibration but never admits numeric diagnostics as PASS',()=>{
 const f=fixture();f.candidate.behavior.samples='ffff';
 const r=compareHardwareIdentity(f.bases,f.candidate,f.image);
 assert.equal(r.calibration.baseRuns,3);assert.equal(r.comparisons.length,3);
 assert.equal(r.pass,false);assert.equal(r.deterministicPass,false);assert.equal(r.diagnosticOnly,true);
 assert.ok(r.views.every(v=>v.numericPass&&!v.pass));
});
