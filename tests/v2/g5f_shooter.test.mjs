import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { selectLauncher, resolvePlaywright, openLocalSession } from '../../tools/qa/g5f_shots.mjs';

function temporary(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'g5f shooter '));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));return root;
}

test('G5f shooter: auto falls back locally without the box helper; an explicit missing helper fails', t=>{
  const helper=path.join(temporary(t),'game-shot.mjs');
  assert.equal(selectLauncher('auto',helper),'local');
  assert.throws(()=>selectLauncher('box',helper),/unavailable/);
  fs.writeFileSync(helper,'// helper availability fixture\n');
  assert.equal(selectLauncher('auto',helper),'box');
  assert.equal(selectLauncher('local',helper),'local');
  assert.throws(()=>selectLauncher('typo',helper),/--launcher/);
});

test('G5f shooter: PW_PATH accepts a local module path with spaces or a file URL without a global install', async t=>{
  const file=path.join(temporary(t),'playwright fixture.mjs');
  fs.writeFileSync(file,'export const chromium = { marker: "local PW_PATH" };\n');
  const url=pathToFileURL(file).href;
  for(const value of [file,url]) {
    const resolved=resolvePlaywright({PW_PATH:value});assert.equal(resolved,url);
    assert.equal((await import(resolved)).chromium.marker,'local PW_PATH');
  }
});

test('G5f shooter: host browser holds the GPU lock through close and serves local JS, SVG and fonts', async t=>{
  const root=temporary(t),events=[];let held=false,launchOptions,contextOptions;
  fs.writeFileSync(path.join(root,'index.html'),'<!doctype html><title>QA fixture</title>');
  fs.writeFileSync(path.join(root,'module.mjs'),'export const ok=true;');
  fs.writeFileSync(path.join(root,'eye.svg'),'<svg xmlns="http://www.w3.org/2000/svg"/>');
  fs.writeFileSync(path.join(root,'font.woff2'),'QA MIME fixture, not a font');
  const context={};
  const local=await openLocalSession({root,
    acquireGpu:async()=>{held=true;events.push('reserve');return ()=>{held=false;events.push('release');};},
    gpuChromeArgs:()=>['--hpw-slot=test'],
    chromium:{async launch(options){
      assert.equal(held,true);events.push('launch');launchOptions=options;
      return {async newContext(options){contextOptions=options;return context;},async close(){assert.equal(held,true);events.push('close');}};
    }}});
  t.after(()=>local.close());assert.equal(local.context,context);
  assert.equal(contextOptions.serviceWorkers,'block');assert.equal(contextOptions.deviceScaleFactor,1);
  assert.ok(launchOptions.args.includes('--hpw-slot=test'));
  assert.ok(!launchOptions.args.includes('--use-angle=swiftshader'));
  const origin='http://127.0.0.1:'+local.port;
  for(const [file,mime] of [['module.mjs','text/javascript'],['eye.svg','image/svg+xml'],['font.woff2','font/woff2']]) {
    const response=await fetch(origin+'/'+file);assert.equal(response.status,200);
    assert.ok(response.headers.get('content-type').startsWith(mime));await response.arrayBuffer();
  }
  assert.equal((await fetch(origin+'/',{method:'HEAD'})).status,200);
  assert.equal((await fetch(origin+'/missing.glb')).status,404);
  assert.equal((await fetch(origin+'/%2e%2e%2foutside')).status,403);
  await local.close();await local.close();assert.equal(held,false);
  assert.deepEqual(events,['reserve','launch','close','release']);
});

test('G5f shooter: launch/context failures release the GPU lock and close any owned browser', async t=>{
  const root=temporary(t);
  for(const phase of ['launch','context']) {
    const events=[];
    await assert.rejects(openLocalSession({root,
      acquireGpu:async()=>{events.push('reserve');return ()=>events.push('release');},gpuChromeArgs:()=>[],
      chromium:{async launch(){
        if(phase==='launch')throw Error('launch fixture failed');
        return {async newContext(){throw Error('context fixture failed');},async close(){events.push('close');}};
      }}}),new RegExp(phase+' fixture failed'));
    assert.deepEqual(events,phase==='launch'?['reserve','release']:['reserve','close','release']);
  }
});
