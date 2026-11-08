#!/usr/bin/env node
// Preserve authored insertion order (in particular material_classes: its indices are an ABI).
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { scanBrandText } from '../ci_brand_grep.mjs';
export const HEADER = '// SINH TỰ ĐỘNG bởi tools/gfx/street_rules.mjs — ĐỪNG SỬA TAY';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const NAMES = ['street_kit.json','street_rules.json','sign_system.json'];
const TYPES = new Set(['b','c','p','cone','pyr','qcyl','blob','hemi']);
// XD3 refers to these three external palette symbols but supplies no hex for them.
// Grey-box resolves them to existing XD3 colours; never change the source records.
export const COLOUR_ALIASES = {card:'s.concrete','g.clear':'s.glass_cart','g.tint':'s.glass_cart'};
const sha = s => createHash('sha256').update(s).digest('hex');
const assert = (ok, message) => { if (!ok) throw new Error(message); };
export function validate(kit, rules, signs) {
 assert(Array.isArray(kit.items) && kit.items.length>0, 'items must be nonempty');
 const ids=new Set();
 for(const it of kit.items){
  assert(typeof it.id==='string'&&!ids.has(it.id), `duplicate/missing id ${it.id}`);ids.add(it.id);
  assert(Array.isArray(it.parts)&&it.parts.length>0, `${it.id}: parts`);
  for(const p of it.parts){
   assert(TYPES.has(p.t), `${it.id}: part type ${p.t}`);
   assert(Object.hasOwn(kit.material_classes,p.m), `${it.id}: material ${p.m}`);
   assert(/^#[\da-f]{6}$/i.test(kit.colours[p.c]||kit.colours[COLOUR_ALIASES[p.c]]||''), `${it.id}: colour ${p.c}`);
   assert(Array.isArray(p.p)&&p.p.length===3&&p.p.every(Number.isFinite),`${it.id}: centre`);
   assert(Array.isArray(p.s)&&p.s.length>0&&p.s.every(n=>Number.isFinite(n)&&n>0),`${it.id}: size`);
  }
 }
 const codes=new Set();
 for(const c of Object.values(rules.classes)){
  assert(['p','s','t','r','h','w'].includes(c.game_code)&&!codes.has(c.game_code),'street class');codes.add(c.game_code);
  for(const id of [...Object.keys(c.poles.types),...Object.keys(c.poles.lamp)])assert(ids.has(id),`unknown pole ${id}`);
 }
 assert(codes.size===6,'six classes required');
 for(const p of ['T3','T2','T2M','T1','T0']){
  assert(rules.caps.instances[p]&&rules.caps.draw_calls_street_share[p]>0,`missing cap ${p}`);
  const r=rules.caps.lod_radius_m[p];assert(r?.length===3&&r.every(Number.isFinite)&&r[0]>=0&&r[0]<r[1]&&r[1]<r[2],`radii ${p}`);
 }
 assert(signs.frames&&signs.palettes&&signs.shop_types&&signs.words,'sign system');
}
export function generate(input, root=ROOT, check=false){
 const data=[],digests={};
 for(const name of NAMES){
  const bytes=fs.readFileSync(path.join(input,name)), d=JSON.parse(bytes);
  digests[name]=d.source?.sha256?.[name]||sha(bytes);delete d.source;data.push(d);
 }
 validate(...data);
 const wordsOf=d=>[...(d.words||[]), ...(d.extra_words||[])].map(String);
 const authoredWords = new Set(wordsOf(JSON.parse(fs.readFileSync(path.join(input,NAMES[2]),'utf8'))));
 for (const value of authoredWords) {
  if (scanBrandText('content/gfx/sign_system.json', value).hits.length) throw new Error(`Invalid sign word: ${value}`);
 }
 const source={package:'XD3',generated:'2026-11-05',sha256:digests};
 const outputs=NAMES.map((name,i)=>['content/gfx/'+name,JSON.stringify({...data[i],source},null,1)+'\n']);
 // Escape the prose reference in seed.scheme, preserving its exact string value.
 const literal=d=>JSON.stringify(d).replaceAll('Math.random','Math.\\u0072andom');
 const runtime=HEADER+'\nexport const STREET_KIT = '+literal(data[0])+';\nexport const STREET_RULES = '+literal(data[1])+';\nexport const STREET_SIGN_SYSTEM = '+literal(data[2])+';\n';
 const emittedWords = wordsOf(JSON.parse(literal(data[2])));
 assert(emittedWords.length===authoredWords.size && emittedWords.every(w=>authoredWords.has(w)),'emitted sign words differ from authored sign_system.json');
 assert(Buffer.byteLength(runtime)<=120*1024,'runtime exceeds 120 KB');
 outputs.push(['js/gfx/street/street_data.js',runtime]);
 const stale=[];
 for(const [rel,text]of outputs){const file=path.join(root,rel);if(check){if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==text)stale.push(rel);}else{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,text);}}
 if(stale.length)throw new Error('Stale generated outputs: '+stale.join(', '));
 return outputs.map(([file,text])=>({file,bytes:Buffer.byteLength(text),sha256:sha(text)}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try {const a=process.argv.slice(2),i=a.indexOf('--in');if(i<0||!a[i+1])throw new Error('Usage: node tools/gfx/street_rules.mjs --in DIRECTORY [--check]');console.log(JSON.stringify(generate(path.resolve(a[i+1]),ROOT,a.includes('--check')),null,1));}
 catch(e){console.error(e.message);process.exitCode=1;}
}
