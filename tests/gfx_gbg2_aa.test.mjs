import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateAA} from '../tools/qa/gfx/gbg2_aa.mjs';

function fixture(){
 const views=Array.from({length:16},(_,offset)=>{
  const index=Math.floor(offset/2),night=offset%2,target=10000000+1000000*offset;
  const reset={ms:target,timestamp:target,held:true,stepMs:1000/30,visualPhase:60200+10000*index+5000*night,budget:0,rng:314159+offset};
  let end=target;for(let i=0;i<8;i++)end+=1000/30;
  return {id:'C'+(index+1)+'_'+(night?'night':'day'),prepared:{ready:true},drawSettle:{ready:true},settle:{ready:true},pixels:{std:10},
   samples:Array.from({length:8},()=>({steps:1})),aa:{reset,after:{...reset,ms:end,timestamp:end},rendered:8,settings:{exposure:1}}};
 });
 const report={pass:true,base:'pinned-base',renderer:{tier:3,gpu:'ANGLE NVIDIA Direct3D11'},protocol:{seed:314159},sourceHashes:{source:'same'},
  browserAudit:{status:'PASS',observedBrowserProcesses:1,maxConcurrent:1,allBrowsersClosed:true},views};
 const comparison={pass:true,comparisonMode:'strict',views:views.map(v=>({id:v.id,pass:true,identical:true,diffPixels:0,rendererNoise:null}))};
 return {reports:Array.from({length:3},()=>structuredClone(report)),comparisons:Array.from({length:3},()=>structuredClone(comparison))};
}

test('A/A needs three complete fixed-final boots and every strict pair before progression',()=>{
 const {reports,comparisons}=fixture();assert.equal(evaluateAA(reports,comparisons).status,'PASS');
 assert.equal(evaluateAA(reports.slice(0,2),comparisons).status,'FAIL');
 assert.equal(evaluateAA(reports,comparisons.slice(0,2)).status,'FAIL');
 reports[1].views.splice(4,1);assert.equal(evaluateAA(reports,comparisons).status,'FAIL');
});

test('pixel equality cannot excuse capture audit failure, software or noise permission',()=>{
 for(const mutate of [
  ({reports})=>{reports[1].browserAudit.status='FAIL';},
  ({reports})=>{reports[1].renderer.gpu='SwiftShader';},
  ({comparisons})=>{comparisons[0].views[2].diffPixels=1;},
  ({comparisons})=>{comparisons[0].comparisonMode='--allow-swiftshader-c4-noise';},
 ]){const f=fixture();mutate(f);assert.equal(evaluateAA(f.reports,f.comparisons).status,'FAIL');}
});

test('fixed-final checks formula as well as repeat equality',()=>{
 for(const key of ['ms','timestamp','rng','visualPhase']){
  const f=fixture();for(const r of f.reports)r.views[9].aa.reset[key]++;
  assert.equal(evaluateAA(f.reports,f.comparisons).status,'FAIL',key);
 }
 for(const mutate of [
  v=>{v.aa.rendered=7;},v=>{v.samples[2].steps=2;},v=>{v.aa.after.held=false;},
  v=>{v.aa.after.rng++;},v=>{v.aa.settings.exposure=1.01;},v=>{v.prepared.ready=false;},
 ]){const f=fixture();mutate(f.reports[1].views[9]);assert.equal(evaluateAA(f.reports,f.comparisons).status,'FAIL');}
});
