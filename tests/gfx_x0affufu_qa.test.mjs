// QA contract fixtures only; these synthetic Git trees are never measurements.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync,spawnSync} from 'node:child_process';
import {conditions} from '../tools/qa/gfx/x0a_compare.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const pairs=path.join(root,'tools/qa/gfx/x0a_pairs.mjs');

test('QA baseline uses the real first parent and rejects a root or unrelated candidate',t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'x0affufu-qa-'));t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const repo=path.join(temp,'repo');fs.mkdirSync(repo);
 const env={...process.env,GIT_AUTHOR_NAME:'QA fixture',GIT_AUTHOR_EMAIL:'qa@localhost',GIT_COMMITTER_NAME:'QA fixture',GIT_COMMITTER_EMAIL:'qa@localhost'};
 const git=(...argv)=>execFileSync('git',argv,{cwd:repo,env,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 git('init','--initial-branch=base');fs.mkdirSync(path.join(repo,'lib'));
 fs.writeFileSync(path.join(repo,'lib/three.module.js'),"export const REVISION = '160';\n");
 git('add','.');git('commit','-m','QA fixture r160');const initial=git('rev-parse','HEAD');
 git('checkout','-b','x0a-fixture');fs.writeFileSync(path.join(repo,'lib/three.module.js'),"export const REVISION = '186';\n");
 git('add','.');git('commit','-m','QA fixture X0a');const side=git('rev-parse','HEAD');
 git('checkout','base');fs.writeFileSync(path.join(repo,'first-parent.txt'),'QA fixture\n');
 git('add','.');git('commit','-m','QA fixture first parent');const before=git('rev-parse','HEAD');
 git('merge','--no-ff','x0a-fixture','-m','QA fixture X0a merge');const merge=git('rev-parse','HEAD');
 const run=(name,...argv)=>spawnSync(process.execPath,[pairs,'--repo',repo,'--out',path.join(temp,name),...argv],{cwd:root,env,encoding:'utf8'});
 const ok=run('valid','--merge',merge,'--candidate',merge,'--plan');assert.equal(ok.status,0,ok.stderr);
 const plan=JSON.parse(ok.stdout);assert.equal(plan.baseline,before);assert.deepEqual(plan.parents,[before,side]);
 assert.equal(plan.status,'PLANNED');assert.equal(plan.expectedPairs,96);assert.equal(plan.assetMode,'exact');
 assert.equal(fs.existsSync(path.join(temp,'valid/baseline-tree')),false);
 const flat=run('flat','--merge',initial,'--plan');assert.notEqual(flat.status,0);assert.match(flat.stderr,/flattened history is insufficient/);
 const unrelated=run('unrelated','--merge',merge,'--candidate',initial,'--plan');assert.notEqual(unrelated.status,0);
 assert.equal(fs.existsSync(path.join(temp,'unrelated/plan.json')),false);
 delete env.HPWORLD_GPU_LOCK;delete env.HPWORLD_GPU_LOCK_DGPU;
 const unlocked=run('unlocked','--merge',merge,'--run');assert.notEqual(unlocked.status,0);assert.match(unlocked.stderr,/Wrap --run/);
 assert.equal(fs.existsSync(path.join(temp,'unlocked/baseline-tree')),false);
});

function sample(){
 const matrix=Array.from({length:16},(_,i)=>i%5===0?1:0);
 return {stable:true,hour:10,boot:{protocol:'X0aFFUFU-3',tier:1,seed:160,complete:true,compileClean:true,rendererMode:'software',assetMode:'lite-alias',cameraPose:'teleport',hideNPCs:false,gpu:'SwiftShader',glRenderer:'SwiftShader',toolSHA256:'fixture',renderSetup:{width:640,height:360,pixelRatio:1,canvasAntialias:false,sceneSamples:0}},snapshot:{captureSupport:{status:'available',missing:[]},hour:10,exposure:1,tone:4,output:'srgb',camera:matrix,projection:[...matrix],weather:{state:'clear',cloud:0,precipitation:0,wetness:0,wind:0,fog:0}}};
}

test('QA comparison rejects moving camera, depth projection and missing/nonfinite matrix evidence',()=>{
 const a=sample();assert.deepEqual(conditions(a,structuredClone(a)),[]);
 for(const [key,index]of [['camera',13],['projection',14]]){
  const b=structuredClone(a);b.snapshot[key][index]+=.05;assert.ok(conditions(a,b).some(e=>e.startsWith(key+' differs')));
  b.snapshot[key][index]=NaN;assert.ok(conditions(a,b).some(e=>e.startsWith(key+' differs')));
 }
 const b=structuredClone(a);delete b.snapshot.projection;assert.ok(conditions(a,b).some(e=>e.startsWith('projection differs')));
 delete a.snapshot.projection;assert.ok(conditions(a,b).some(e=>e.startsWith('projection differs')));
 a.boot.protocol=b.boot.protocol='X0aF-2';assert.deepEqual(conditions(a,b),[]);
});

test('QA comparison keeps capture protocol, NPC visibility and adapter lanes separate',()=>{
 for(const key of ['protocol','tier','seed','rendererMode','assetMode','cameraPose','hideNPCs','gpu','glRenderer','toolSHA256']){
  const a=sample(),b=structuredClone(a);b.boot[key]=String(a.boot[key])+':changed';assert.ok(conditions(a,b).includes(key+' differs'),key);
 }
});

test('QA capture refuses software tier2, GPU lite alias and resumed/overwritten evidence before launch',t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'x0affufu-preflight-'));t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const shot=path.join(root,'tools/qa/gfx/x0a_shots.mjs');
 for(const [argv,message]of [[['--tier','2'],/software tiers/],[['--renderer','gpu','--tier','2','--asset-mode','lite-alias'],/requires exact assets/],[['--resume'],/Fresh boots required/]]){
  const r=spawnSync(process.execPath,[shot,'--out',temp,...argv],{cwd:root,encoding:'utf8'});assert.notEqual(r.status,0);assert.match(r.stderr,message);
 }
 fs.writeFileSync(path.join(temp,'boot.json'),'{}');
 const r=spawnSync(process.execPath,[shot,'--out',temp],{cwd:root,encoding:'utf8'});assert.notEqual(r.status,0);assert.match(r.stderr,/preserve each attempt/);
});
