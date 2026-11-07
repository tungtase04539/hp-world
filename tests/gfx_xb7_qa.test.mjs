import test from 'node:test';
import assert from 'node:assert/strict';
import { shotPlan, resolvePlaywrightPath } from '../tools/qa/gfx/xb7_fu_shots.mjs';
import { glassContrastPass } from '../tools/qa/gfx/xb7_fu_compare.mjs';
import { n1LightingInputs } from '../tools/qa/gfx/xb7_fufu_compare.mjs';

test('XB7FUFU host ports preserve PC/phone dimensions, quality and URL port', async () => {
 for(const render of ['pc','phone'])for(const port of [18220,18239,18270,18279]){
  const {plan}=await shotPlan(['--env','host','--render',render,'--port',String(port),'--scenes','C1','--conds','main','--cams','walk']);
  const url=new URL(plan.url);assert.equal(url.port,String(port));assert.equal(plan.port,port);
  assert.deepEqual(plan.viewport,render==='pc'?{width:1280,height:720}:{width:390,height:844});
  assert.equal(plan.dpr,render==='pc'?1:3);assert.equal(plan.mobile,render==='phone');
  assert.equal(url.searchParams.get('qaTier'),render==='pc'?'3':'1');
 }
 for(const port of [18219,18240,18269,18280,18220.5])await assert.rejects(shotPlan(['--env','host','--port',String(port)]),/host port/);
});
test('XB7FUFU look-check requests only its two review frames; ordinary C1/C5 plan is retained',async()=>{
 const argv=['--env','host','--scenes','C1,C5','--conds','main,variant','--cams','walk'];
 const ordinary=await shotPlan(argv),review=await shotPlan([...argv,'--look-check']);
 assert.equal(ordinary.plan.shots.length,4);assert.equal(ordinary.lookCheck,false);
 assert.equal(review.plan.shots.length,0);assert.equal(review.lookCheck,true);
 assert.equal(review.plan.url,ordinary.plan.url);assert.equal(review.plan.dpr,ordinary.plan.dpr);
});
test('XB7FUFU Playwright honors PW_PATH and resolves a fresh snapshot without QA-local installation',async()=>{
 const saved=process.env.PW_PATH;
 try{
  process.env.PW_PATH='/qa-owned/playwright-core/index.mjs';assert.equal(await resolvePlaywrightPath(),process.env.PW_PATH);
  delete process.env.PW_PATH;
  const resolved=await resolvePlaywrightPath();assert.ok(resolved.endsWith('playwright-core/index.mjs'));
 }finally{if(saved===undefined)delete process.env.PW_PATH;else process.env.PW_PATH=saved;}
});
test('XB7FUFU glass gate rejects old bright beauty, invalid masks and wrong diffuse tint',()=>{
 const valid={pixels:150,albedoDEToDark:0,albedoY:.007419,beautyY:.018};
 for(const [beautyY,want]of [[.0149,false],[.015,true],[.018,true],[.020,true],[.0201,false],[.0289,false]])assert.equal(glassContrastPass({...valid,beautyY}),want);
 for(const invalid of [{pixels:99},{albedoDEToDark:1.51},{albedoY:.008},{beautyY:NaN}])assert.equal(glassContrastPass({...valid,...invalid}),false);
});
test('XB7FUFU N1 input gate checks source-mapped GLB beside the retained legacy fallback',()=>{
 const legacy={name:'hp_humanoid',type:'MeshLambertMaterial',map:false,receiveShadow:false};
 const glb={type:'MeshStandardMaterial',map:true,normalMap:true,roughnessMap:true,receiveShadow:false};
 assert.equal(n1LightingInputs([legacy,glb]),true);
 assert.equal(n1LightingInputs([legacy]),false);
 for(const invalid of [{normalMap:false},{roughnessMap:false},{receiveShadow:true},{type:'MeshLambertMaterial'}])assert.equal(n1LightingInputs([legacy,{...glb,...invalid}]),false);
});
