import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {optionalHealthAsset,classifyHealthErrors,healthDeadline,installHealthFrames,renderHealthFrames} from '../tools/qa/gfx/xb2chfu_health.mjs';

test('absent manifest horizon inputs use the optional 404 contract without hiding required resources',()=>{
 const urls=['/assets_lite/horizon/land.png','/assets/horizon/classes.png','/assets_lite/horizon/core.bin.gz',
  '/assets_lite/N1_Nam.glb','/assets/audio/ambience/ambience-street.ogg','/assets_lite/audio/ambience/ambience-street.ogg',
  '/assets_lite/horizon/typo.png','/assets/gfx/kit-atlas.png','/js/main.js'];
 const httpErrors=urls.map(p=>({url:'http://localhost'+p+'?v=pin',status:404}));
 const optionalPaths=new Set(urls.filter(optionalHealthAsset));
 const consoleDetails=httpErrors.map(row=>({url:row.url,text:'Failed to load resource: 404'}));
 const result=classifyHealthErrors({httpErrors,failed:[],consoleDetails},optionalPaths);
 assert.deepEqual(result.optionalAssetErrors,httpErrors.slice(0,6));
 assert.deepEqual(result.unexpectedHttpErrors,httpErrors.slice(6));
 assert.deepEqual(result.unexpectedConsoleErrors,consoleDetails.slice(6));
});

test('present but broken optional inputs, non-404 failures and unrelated errors still fail health',()=>{
 const absent='/assets_lite/horizon/land.png',present='/assets_lite/N1_Nam.glb';
 const httpErrors=[{url:'http://localhost'+absent,status:503},{url:'http://localhost'+present,status:404}];
 const failed=[{url:'http://localhost'+absent,error:'net::ERR_CONNECTION_RESET'}];
 const consoleDetails=[{url:httpErrors[0].url,text:'Failed to load resource: 503'},
  {url:'http://localhost/js/main.js',text:'Cannot decode geometry'}];
 const result=classifyHealthErrors({httpErrors,failed,consoleDetails},new Set([absent]));
 assert.deepEqual(result.optionalAssetErrors,[]);
 assert.deepEqual(result.unexpectedHttpErrors,httpErrors);
 assert.deepEqual(result.resourceFailures,failed);
 assert.deepEqual(result.unexpectedConsoleErrors,consoleDetails);
});

test('a lost renderer callback fails within a Node deadline instead of hanging the test',async()=>{
 await assert.rejects(healthDeadline(()=>new Promise(()=>{}),20,'T3/reload/six-renders'),/health deadline: T3\/reload\/six-renders/);
 assert.equal(await healthDeadline(()=>42,1000,'done'),42);
 await assert.rejects(healthDeadline(()=>{throw Error('renderer failed');},1000,'error'),/renderer failed/);
});

test('boot-ready holds queued frames and the sixth world render holds again without losing callbacks',async()=>{
 let serial=0;const nativeFrames=new Map(),events=new EventTarget();
 const scene={onAfterRender(){scene.previousCalls++;},previousCalls:0};
 const context=vm.createContext({requestAnimationFrame:callback=>{nativeFrames.set(++serial,callback);return serial;},
  cancelAnimationFrame:id=>nativeFrames.delete(id),addEventListener:events.addEventListener.bind(events),__hp:{scene}});
 vm.runInContext('('+installHealthFrames.toString()+')()',context);
 const nextFrame=()=>{const batch=[...nativeFrames];nativeFrames.clear();for(const [,callback]of batch)callback(0);};
 let renders=0;
 const draw=()=>{renders++;context.requestAnimationFrame(draw);scene.onAfterRender();};
 context.requestAnimationFrame(draw);
 events.dispatchEvent(new Event('hp3d:boot-ready'));
 nextFrame();assert.equal(renders,0,'boot must hold before any title-world draw');
 const finished=vm.runInContext('('+renderHealthFrames.toString()+')()',context);
 for(let i=0;i<5;i++)nextFrame();
 assert.equal(renders,5);assert.equal(context.__xb2chfuFrames.held,false,'five renders are insufficient');
 nextFrame();assert.equal(await finished,6);assert.equal(renders,6);assert.equal(scene.previousCalls,6);
 nextFrame();assert.equal(renders,6,'no seventh draw while collecting the snapshot or reloading');
 assert.equal(context.__xb2chfuFrames.held,true);
 context.__xb2chfuFrames.resume();nextFrame();assert.equal(renders,7,'held callback survives resume');
});
