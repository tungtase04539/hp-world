import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {brandHits} from '../../tools/ci_brand_grep.mjs';
const root=new URL('../../',import.meta.url);
const own=['js/shared/v2/jobs/food/phu_bep.js','js/shared/v2/jobs/food/tra_da.js','js/jobs4/food/phu_bep.js','js/jobs4/food/tra_da.js'];
const walk=p=>fs.readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(p,e.name)):[path.join(p,e.name)]);
test('G4c isolation: both plugins and mounts exist and import with no registration, timer or listener',async()=>{
 for(const p of own)assert.ok(fs.existsSync(new URL(p,root)),p);
 let effects=0;const originals=[globalThis.setTimeout,globalThis.setInterval,globalThis.requestAnimationFrame];
 try{globalThis.setTimeout=globalThis.setInterval=globalThis.requestAnimationFrame=()=>{effects++;};for(const p of own)await import(new URL(p,root));}finally{[globalThis.setTimeout,globalThis.setInterval,globalThis.requestAnimationFrame]=originals;}
 assert.equal(effects,0);
});
test('G4c isolation: flag-off boot has no external import of these plugins or mounts',()=>{
 const hits=[];for(const folder of ['js','server/src'])for(const f of walk(new URL(folder,root).pathname)){const rel=path.relative(root.pathname,f).replaceAll('\\','/');if(rel.startsWith('js/jobs4/food/')||rel.startsWith('js/shared/v2/jobs/food/'))continue;if(!/\.(?:js|mjs|html)$/.test(f))continue;const s=fs.readFileSync(f,'utf8');if(/(?:import|from|import\()[^;\n]*(?:jobs\/food|jobs4\/food)\/(?:phu_bep|tra_da)/.test(s))hits.push(rel);}assert.deepEqual(hits,[]);
 assert.doesNotMatch(fs.readFileSync(new URL('index.html',root),'utf8'),/food\/(?:phu_bep|tra_da)/);
});
test('G4c isolation: pure rules, lazy mounts, no payments, brands, emoji or SVG copy',()=>{
 for(const p of own){const s=fs.readFileSync(new URL(p,root),'utf8');assert.deepEqual(brandHits(s),[],p);assert.doesNotMatch(s,/\p{Extended_Pictographic}|<(?:text|tspan)\b/u,p);assert.doesNotMatch(s,/\bfetch\s*\(|localStorage|sessionStorage|requestAnimationFrame|setInterval|wallet|ledger|shiftPay|jobXp/,p);if(p.startsWith('js/shared/'))assert.doesNotMatch(s,/\b(?:document|window|navigator)\b|node:|Date\.now|Math\.random|performance\.now/,p);}
});
