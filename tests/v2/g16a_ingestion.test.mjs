import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import {spawnSync,execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const root=new URL('../../',import.meta.url);const read=p=>JSON.parse(fs.readFileSync(new URL(p,root)));const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const g16Feature=p=>(p=p.replace(/^\.\//,''))==='js/phone/so.js'||p==='js/phone/album.js'||p==='js/v2/solo/so.js'||/^js\/v2\/so_[^/]*\.js$/.test(p)||/^server\/(?:src\/game\/so(?:_album)?|test\/so_v2\.test)\.js$/.test(p);
function assertExistingImportGraph(all,base=root){
 const tracked=all.filter(p=>p.endsWith('.js')&&!p.startsWith('js/shared/v2/so16/')&&!g16Feature(p)&&p.replace(/^\.\//,'')!=='js/shared/v2/jobs/service/photo_geom.js');
 for(const p of tracked){const src=fs.readFileSync(new URL(p,base),'utf8');assert.doesNotMatch(src,/(?:from\s*|import\s*\()\s*['"][^'"]*(?:so16\/|d2-icons\.svg)/,p);}
}
test('G16a generator: all182 exact outputs reproducible from committed source fixture without attachments',async()=>{
 const {generate}=await import('../../tools/v2/gen_so16.mjs');const f=read('tests/v2/fixtures/g16a_sources.json');const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'g16a-source-'));
 const write=(p,b)=>{fs.mkdirSync(path.dirname(path.join(tmp,p)),{recursive:true});fs.writeFileSync(path.join(tmp,p),b);};
 try{
  for(const [p,s]of Object.entries(f.rawJson)){assert.equal(sha(s),f.inputs[p]);write(p,s);}
  for(const p of Object.keys(f.svgs))write('D6/'+p,fs.readFileSync(new URL(p.replace('assets/','assets/v2/d6/'),root)));
  for(const [p,s]of Object.entries(f.d5Vectors))write(p,s);write('D2/assets/d2-icons.svg',f.d2Sprite);
  const a=generate(tmp),b=generate(tmp);assert.equal(a.size,182);assert.deepEqual([...a.keys()],[...b.keys()]);for(const [p,bytes]of a){assert.ok(bytes.equals(b.get(p)),p);assert.ok(bytes.equals(fs.readFileSync(new URL(p,root))),p);}
  const bad='D5/assets/icons_d2_gap/dish-mien-ga.svg';write(bad,'<svg><text>bad</text></svg>');assert.throws(()=>generate(tmp),/Design unsafe SVG/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
test('G16a purity and flag off: frozen exports, parsed-only data and unchanged existing import graph',async()=>{
 const names=['catalog','missions','legacy','rewards','api','places'];for(const name of names){const src=fs.readFileSync(new URL(`js/shared/v2/so16/${name}.js`,root),'utf8');assert.doesNotMatch(src,/\b(?:fetch|localStorage|sessionStorage|document|window)\b|node:|Date\s*\.|Math\s*\.\s*random|readFile/);const mod=await import(new URL(`js/shared/v2/so16/${name}.js`,root));for(const v of Object.values(mod))assert.ok(Object.isFrozen(v));}
 const walk=(d,o=[])=>{for(const e of fs.readdirSync(new URL(d,root),{withFileTypes:true})){if(e.name==='node_modules'||e.name==='.git')continue;const q=d+e.name;e.isDirectory()?walk(q+'/',o):o.push(q);}return o;};
 let all;try{all=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).split('\0');}catch{all=walk('./');}
 assertExistingImportGraph(all);
});
test('G16a purity negative: a non-feature file importing so16/ or d2-icons.svg must fail',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'g16a-import-')),file='js/existing.js';
 const base=pathToFileURL(tmp+path.sep);
 try{
  fs.mkdirSync(path.join(tmp,'js'));
  for(const source of ["import {buildSoCatalog} from './shared/v2/so16/catalog.js';", "import sprite from '../assets/v2/d2-icons.svg';"]){
   fs.writeFileSync(path.join(tmp,file),source);
   assert.throws(()=>assertExistingImportGraph([file],base),error=>error.code==='ERR_ASSERTION'&&error.message.includes(file),source);
  }
  fs.writeFileSync(path.join(tmp,file),"import {vnDay} from './shared/v2/clock.js';");
  assert.doesNotThrow(()=>assertExistingImportGraph([file],base));
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
