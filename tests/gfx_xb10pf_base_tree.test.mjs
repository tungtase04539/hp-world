await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const SYMLINKS=(()=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'xb10pf-sl-'));try{fs.symlinkSync(d,path.join(d,'l'));return true}catch{return false}finally{fs.rmSync(d,{recursive:true,force:true})}})();
const SKIP=SYMLINKS?false:'symlink privilege missing (Windows EPERM); runs on Mac/CI';
const {buildBaseTree,allowRuntimeInputs}=await import('../tools/qa/gfx/xb10_base_tree.mjs');
const {startServer}=await import('../tools/qa/gfx/golden.mjs');
const cli=fileURLToPath(new URL('../tools/qa/gfx/xb10_base_tree.mjs',import.meta.url));
function fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gfx-xb10pf-tree-')),like=path.join(dir,'like'),out=path.join(dir,'base');
  const write=(rel,body='runtime')=>{const p=path.join(like,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,body);return p;};
  const git=(...args)=>execFileSync('git',args,{cwd:like,encoding:'utf8',timeout:30000}).trim();
  write('.gitignore','node_modules/\nassets/*.glb\nassets/extra/\nassets_lite/\n');
  write('js/assets.js',"export const N1_FILES = {male:'assets/actor.glb'};\n");write('js/world.js','');write('js/vehicles.js','');write('index.html','old');
  write('assets/tracked.txt','tracked-old');write('content/horizon/manifest.json',JSON.stringify({files:[{path:'assets/horizon/land.png'},{path:'assets_lite/horizon/land.png'}]}));
  git('init','-q');git('add','.');git('-c','user.name=QA','-c','user.email=qa@example.invalid','commit','-qm','fixture one');const older=git('rev-parse','HEAD');
  write('index.html','new');write('assets/tracked.txt','tracked-new');git('add','.');git('-c','user.name=QA','-c','user.email=qa@example.invalid','commit','-qm','fixture two');const newer=git('rev-parse','HEAD');
  for(const rel of ['assets/actor.glb','assets_lite/actor.glb','assets/horizon/land.png','assets_lite/horizon/land.png','assets/extra/nested.dat','node_modules/pkg/a.js','server/node_modules/pkg/b.js'])write(rel);
  const external=path.join(dir,'qa-dependencies');fs.mkdirSync(external);fs.writeFileSync(path.join(external,'module.mjs'),'dependency');fs.mkdirSync(path.join(like,'tools/qa'),{recursive:true});fs.symlinkSync(external,path.join(like,'tools/qa/node_modules'));
  const trackedTarget=write('assets/local-link.dat');git('add','assets/local-link.dat');git('-c','user.name=QA','-c','user.email=qa@example.invalid','commit','-qm','fixture tracked target');
  fs.unlinkSync(trackedTarget);fs.symlinkSync(path.join(like,'assets/actor.glb'),trackedTarget);
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return {dir,like,out,older,newer,write};
}
test('XB10PF base archive accepts an older reachable SHA and mirrors ignored, untracked and symlink runtime inputs',{skip:SKIP},async t=>{
  const f=fixture(t),layout=await buildBaseTree({sha:f.older,like:f.like,out:f.out});
  assert.equal(fs.readFileSync(path.join(f.out,'index.html'),'utf8'),'old');assert.equal(fs.readFileSync(path.join(f.out,'assets/tracked.txt'),'utf8'),'tracked-old');
  const disk=JSON.parse(fs.readFileSync(path.join(f.out,'base-layout.json'),'utf8'));assert.deepEqual(disk,layout);assert.equal(disk.sha,f.older);
  for(const rel of ['assets/actor.glb','assets/extra','assets/local-link.dat','assets_lite','node_modules','server/node_modules','tools/qa/node_modules']){
    assert.equal(fs.lstatSync(path.join(f.out,rel)).isSymbolicLink(),true,rel);assert.equal(fs.realpathSync(path.join(f.out,rel)),fs.realpathSync(path.join(f.like,rel)));
    const link=disk.links.find(row=>row.path===rel);assert.ok(link,rel);assert.equal(link.target,fs.realpathSync(path.join(f.like,rel)));assert.ok(link.fileCounts.like>0);assert.equal(link.fileCounts.like,link.fileCounts.out);
  }
  assert.ok(!disk.links.some(row=>row.path==='assets/tracked.txt'));assert.equal(fs.readFileSync(path.join(f.like,'index.html'),'utf8'),'new');
});
test('XB10PF base archive refuses nonempty output without overwriting it',{skip:SKIP},async t=>{
  const f=fixture(t);fs.mkdirSync(f.out);fs.writeFileSync(path.join(f.out,'.keep'),'unchanged');
  await assert.rejects(buildBaseTree({sha:f.newer,like:f.like,out:f.out}),/non-empty/i);assert.equal(fs.readFileSync(path.join(f.out,'.keep'),'utf8'),'unchanged');assert.deepEqual(fs.readdirSync(f.out),['.keep']);
});
for(const missing of ['assets/actor.glb','assets_lite/actor.glb','assets/horizon/land.png','assets_lite/horizon/land.png'])test(`XB10PF base archive refuses missing game input ${missing}`,async t=>{
  const f=fixture(t);fs.unlinkSync(path.join(f.like,missing));await assert.rejects(buildBaseTree({sha:f.older,like:f.like,out:f.out}),error=>/Missing runtime input/.test(error.message)&&error.message.includes(missing));
  assert.equal(fs.existsSync(path.join(f.out,'base-layout.json')),false);
});
test('XB10PF base archive refuses dangling runtime links and an invalid SHA',{skip:SKIP},async t=>{
  const f=fixture(t);fs.symlinkSync(path.join(f.dir,'absent'),path.join(f.like,'assets/broken.glb'));
  await assert.rejects(buildBaseTree({sha:f.newer,like:f.like,out:f.out}),/runtime input|dangling/i);
  await assert.rejects(buildBaseTree({sha:'missing-revision',like:f.like,out:path.join(f.dir,'invalid')}));assert.equal(fs.existsSync(path.join(f.dir,'invalid/base-layout.json')),false);
});
test('XB10PF base archive CLI emits its manifest and refuses a reused output',{skip:SKIP},t=>{
  const f=fixture(t),args=[cli,'--sha',f.newer,'--like',f.like,'--out',f.out];
  const output=execFileSync(process.execPath,args,{encoding:'utf8',timeout:30000});assert.equal(JSON.parse(output).sha,f.newer);
  assert.throws(()=>execFileSync(process.execPath,args,{encoding:'utf8',timeout:30000,stdio:'pipe'}),error=>error.status===1&&/non-empty/.test(error.stderr));
});
test('XB10PF mirrored runtime links serve original bytes while nested link escapes remain blocked',{skip:SKIP},async t=>{
  const f=fixture(t);await buildBaseTree({sha:f.older,like:f.like,out:f.out});
  const outside=path.join(f.dir,'outside.txt');fs.writeFileSync(outside,'private fixture');fs.symlinkSync(outside,path.join(f.like,'assets_lite/escape.txt'));
  const server=await startServer(f.out,0);t.after(()=>server.close());
  assert.equal(typeof allowRuntimeInputs,'function','probe must admit the runtime links that its base builder creates');allowRuntimeInputs(server,f.out);
  for(const rel of ['assets/actor.glb','assets_lite/actor.glb','assets/horizon/land.png','assets_lite/horizon/land.png']){
    const response=await fetch(`http://127.0.0.1:${server.port}/${rel}`);assert.equal(response.status,200,rel);assert.deepEqual(Buffer.from(await response.arrayBuffer()),fs.readFileSync(path.join(f.like,rel)));
  }
  const escaped=await fetch(`http://127.0.0.1:${server.port}/assets_lite/escape.txt`);assert.equal(escaped.status,404);
  const blocked=await fetch(`http://127.0.0.1:${server.port}/assets_lite/actor.glb`,{method:'POST'});assert.equal(blocked.status,405);
  assert.equal(fs.readFileSync(path.join(f.out,'index.html'),'utf8'),'old');
});
