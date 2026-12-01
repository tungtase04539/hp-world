import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const root=new URL('../',import.meta.url);
test('XB4a all six sky modules import with browser globals guarded; import is inert',()=>{
  // Vendored Three performs its own optional devtools check. Load that read-only
  // dependency first, then guard every browser global for the XB4a module graph.
  const code=`import {register} from 'node:module';register('./tests/net/loader.mjs',import.meta.url);await import('three');for(const k of ['window','document','navigator','location'])Object.defineProperty(globalThis,k,{configurable:true,get(){throw Error('browser global during import: '+k)}});for(const n of ['tod','sky_data','clouds','cloud_shadow','sky2','index'])await import('./js/gfx/sky/'+n+'.js');`;
  const r=spawnSync(process.execPath,['--input-type=module','-e',code],{cwd:root,encoding:'utf8',timeout:15000});assert.equal(r.status,0,r.stderr);
});
test('XB4a runtime import allowlist, no new game imports, no network or obsolete renderer API',async()=>{
  const walk=async dir=>{let out=[];for(const e of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())out.push(...await walk(p));else if(p.endsWith('.js'))out.push(p);}return out;};
  const sky=path.join(root.pathname,'js/gfx/sky');for(const file of await walk(path.join(root.pathname,'js'))){const src=await fs.readFile(file,'utf8'),imports=[...src.matchAll(/\b(?:from\s*|import\s*(?:\(\s*)?)['"]([^'"]+)['"]/g)];if(!file.startsWith(sky+path.sep)){for(const match of imports)assert.ok(['js/daynight.js','js/weatherfx.js','js/gfx/index.js','js/gfx/xb4_install.js'].includes(path.relative(root.pathname,file))||!path.resolve(path.dirname(file),match[1]).startsWith(sky+path.sep),file+': '+match[1]);continue;}const code=src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'');assert.ok(!/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|isWebGL2|LuminanceFormat)\b|getContext\(['"]webgl['"]\)/.test(code),file);for(const match of imports){const spec=match[1];if(spec==='three'||spec.startsWith('three/addons/'))continue;const target=path.resolve(path.dirname(file),spec);assert.ok(target.includes('/js/gfx/')||target.endsWith('/js/skymodel.js')||target.endsWith('/js/weather.js'),spec);}}
});
test('XB4aFUFU preserves every snapshot export regex and public parameter list',async()=>{
  const contract=JSON.parse(await fs.readFile(new URL('tests/fixtures/gfx_xb4a/api_snapshot.json',root),'utf8'));
  assert.equal(contract.exports.length,25);
  for(const entry of contract.exports){
    const source=await fs.readFile(new URL(entry.file,root),'utf8'),match=new RegExp(entry.regex,'m').exec(source);assert.ok(match,entry.file+' :: '+entry.name);
    if(entry.parameters){let start=source.indexOf('(',match.index),end=start+1,depth=1;while(depth){if(source[end]==='(')depth++;else if(source[end]===')')depth--;end++;}assert.equal(source.slice(start,end),entry.parameters,entry.name+' signature');}
  }
  const sky=await fs.readFile(new URL('js/gfx/sky/sky2.js',root),'utf8');assert.ok(sky.includes('setFlash'+contract.setFlashParameters));
});
