import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {extract,checkTargets,webgl1Matches} from '../tools/gfx/patch_audit.mjs';
import * as three from '../lib/three.module.js';
const root=new URL('../',import.meta.url).pathname;
// XB2c's gated runtime and worker-safe token consumers are explicit XB3 clients.
// Keep the boundary narrow: no other caller gains a materials dependency.
const kitImports={runtime:['shared','kit_emit','facade_card'],batch:['kit_emit'],cards:['tokens'],card_details:['tokens'],dialects:['tokens'],lod0:['tokens','trim'],lod1:['tokens'],lod2:['tokens']};
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):e.name.endsWith('.js')?[path.join(dir,e.name)]:[]);}
test('XB3 is isolated, worker-safe helpers and checked r186 shader targets',()=>{
 const runtime=path.join(root,'js/gfx/materials/'),all=files(path.join(root,'js'));
 for(const file of all){const source=fs.readFileSync(file,'utf8');if(!file.startsWith(runtime)){let isolated=source;
  if(path.dirname(file)===path.join(root,'js/gfx/kits'))for(const name of kitImports[path.basename(file,'.js')]??[])isolated=isolated.replaceAll("import('../materials/"+name+".js')",'');
  assert.ok(!/(?:from\s*|import\s*\()['"][^'"]*(?:gfx\/materials\/|\.\/materials\/)/.test(isolated),file);continue;}
  assert.deepEqual(webgl1Matches(source),[],file);
  for(const m of source.matchAll(/(?:from\s*|import\s*\()['"]([^'"]+)['"]/g)){
   const id=m[1];assert.ok(id==='three'||id.startsWith('three/addons/')||id.startsWith('.')&&path.resolve(path.dirname(file),id).startsWith(path.join(root,'js/gfx/')),id);
   assert.ok(!/(?:warmup|\/profile|\/index)\.js$/.test(id),id);
  }
  assert.equal(checkTargets(extract(source,file),three).filter(t=>t.status==='missing').length,0,file);
  if(['tokens.js','wet.js','trim.js'].includes(path.basename(file)))assert.ok(!/\b(?:window|document|fetch|WebGLRenderer)\b|from ['"]three/.test(source.replace(/\/\*[^]*?\*\//g,'')),file);
 }
});
