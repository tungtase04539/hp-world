import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import {spawnSync,execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const root=new URL('../../',import.meta.url);const read=p=>JSON.parse(fs.readFileSync(new URL(p,root)));const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const g16Feature=p=>(p=p.replace(/^\.\//,''))==='js/phone/so.js'||p==='js/phone/album.js'||p==='js/v2/solo/so.js'||/^js\/v2\/so_[^/]*\.js$/.test(p)||/^server\/(?:src\/game\/so(?:_album)?|test\/so_v2\.test)\.js$/.test(p);
function assertExistingImportGraph(all,base=root){
 const tracked=all.filter(p=>p.endsWith('.js')&&!p.startsWith('js/shared/v2/so16/')&&!g16Feature(p)&&p.replace(/^\.\//,'')!=='js/shared/v2/jobs/service/photo_geom.js');
 for(const p of tracked){const src=fs.readFileSync(new URL(p,base),'utf8');assert.doesNotMatch(src,/(?:from\s*|import\s*\()\s*['"][^'"]*(?:so16\/|d2-icons\.svg)/,p);}
}
test('G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps',async()=>{
 const {generate}=await import('../../tools/v2/gen_so16.mjs');const f=read('tests/v2/fixtures/g16a_sources.json');const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'g16a-source-'));
 const write=(p,b)=>{fs.mkdirSync(path.dirname(path.join(tmp,p)),{recursive:true});fs.writeFileSync(path.join(tmp,p),b);};
 try{
  for(const [p,s]of Object.entries(f.rawJson)){assert.equal(sha(s),f.inputs[p]);write(p,s);}
  for(const p of Object.keys(f.svgs))write('D6/'+p,fs.readFileSync(new URL(p.replace('assets/','assets/v2/d6/'),root)));
  for(const [p,s]of Object.entries({...f.d5Vectors,...f.icn1Vectors})){assert.equal(sha(s),f.inputs[p],p);write(p,s);}write('D2/assets/d2-icons.svg',f.d2Sprite);
  const a=generate(tmp),b=generate(tmp);assert.equal(a.size,182);assert.deepEqual([...a.keys()],[...b.keys()]);for(const [p,bytes]of a){assert.ok(bytes.equals(b.get(p)),p);assert.ok(bytes.equals(fs.readFileSync(new URL(p,root))),p);}
  const sprite=a.get('assets/v2/d2-icons.svg').toString(),manifest=JSON.parse(a.get('assets/v2/d2-icons.json')),art=JSON.parse(a.get('content/v2/so16/art.json'));
  assert.equal([...sprite.matchAll(/<symbol\b/g)].length,196);assert.equal(manifest.icons.length,198);assert.deepEqual(art.iconGaps,[]);
  assert.deepEqual(Object.entries(art.authoredMeta).filter(([id,row])=>id.startsWith('so.dieu.')&&row.legacy).map(([id,row])=>[id,row.legacy]),[
   ['so.dieu.dk01','life2_kite_song'],['so.dieu.dk02','life2_kite_phuong'],['so.dieu.dk03','life2_kite_sao'],
   ['so.dieu.dk04','life2_kite_dk04'],['so.dieu.dk05','life2_kite_dk05'],['so.dieu.dk06','life2_kite_dk06'],
   ['so.dieu.dk07','life2_kite_dk07'],['so.dieu.dk08','life2_kite_dk08'],
  ]);
  for(const p of ['js/shared/life2.js','content/v2/so/dieu.json'])assert.equal(art.provenance.repoAnchors[p],sha(fs.readFileSync(new URL(p,root))),p);
  assert.equal(Object.keys(f.icn1Vectors).length,13);assert.equal(f.icn1Art.rows.length,13);assert.deepEqual(f.icn1Art.iconGaps,[]);
  for(const row of f.icn1Art.rows){assert.equal(row.art.iconMatch,'exact');assert.equal(Object.hasOwn(row,'fallbackIcon'),false);assert.ok(f.icn1Manifest.icons.some(icon=>icon.id===row.art.icon));}
  for(const [p,s]of Object.entries(f.rawJson).filter(([p])=>p.startsWith('ICN1/')))assert.equal(manifest.ingestion.sourceHashes[p],sha(s),p);
  for(const [p,s]of Object.entries(f.icn1Vectors))assert.equal(manifest.ingestion.sourceHashes[p],sha(s),p);
  // A stale or incomplete ICN1 source must fail before the CLI can overwrite outputs.
  const rareVector=Object.keys(f.icn1Vectors)[0];write(rareVector,'<svg><text>bad</text></svg>');assert.throws(()=>generate(tmp),/Design unsafe SVG/);write(rareVector,f.icn1Vectors[rareVector]);
  const rareArt='ICN1/data/so_art.json';write(rareArt,JSON.stringify({...f.icn1Art,rows:f.icn1Art.rows.slice(1)}));assert.throws(()=>generate(tmp),/ICN1/);write(rareArt,f.rawJson[rareArt]);
  fs.unlinkSync(path.join(tmp,rareVector));assert.throws(()=>generate(tmp),/ENOENT/);write(rareVector,f.icn1Vectors[rareVector]);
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
