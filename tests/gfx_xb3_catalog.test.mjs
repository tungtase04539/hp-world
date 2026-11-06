import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {buildMaterials} from '../tools/gfx/build_materials.mjs';
import {brandHits} from '../tools/ci_brand_grep.mjs';
const read=async p=>JSON.parse(await fs.readFile(new URL(p,import.meta.url),'utf8'));
const forbidden=new Set(['desc','meaning','label','note']);
function checkKeys(x){if(x&&typeof x==='object')for(const [k,v] of Object.entries(x)){assert.ok(!forbidden.has(k),k);checkKeys(v);}}
test('XB3 catalogue: committed rows, provenance, referenced classes and safe text',async()=>{
 const c=await read('../content/gfx/materials.json'),p=await read('../content/gfx/provenance.json');
 assert.equal(c.schema,'hp.gfx.materials/1');assert.equal(c.tokens.length,51);
 assert.equal(c.materials.filter(r=>r.pkg==='XD5').length,234);assert.equal(c.decals.filter(r=>r.pkg==='XD5').length,115);
 assert.equal(new Set([...c.materials,...c.decals].map(r=>r.uid)).size,c.materials.length+c.decals.length);
 assert.equal(p.rows.length,c.materials.length+c.decals.length);
 for(const r of p.rows){assert.equal(r.sourceKind,'ai');assert.equal(r.visualTextCheck.result,'pass');assert.ok(r.visualTextCheck.by&&r.visualTextCheck.at&&r.promptRef&&r.model&&r.date);}
 for(const r of c.materials){assert.ok(c.tokens.some(t=>t.id===r.tok),r.uid);assert.ok(c.classMap[r.class],r.class);assert.ok(r.srcW&&r.srcH);}
 assert.deepEqual(c.unmapped.classes,[]);
 assert.deepEqual(c.materials.filter(r=>r.metalOverride!=null).map(r=>[r.id,r.metalOverride]).sort(),[['door_steel_panel',.5],['roof_fibrocement_a',0],['roof_fibrocement_b',0]]);
 for(const x of [c,p]){checkKeys(x);assert.deepEqual(brandHits(JSON.stringify(x)),[]);}
 assert.ok(c.exclusions.filter(r=>r.reason==='NO_VISUAL_CHECK').length>0);
});
test('XB3 build: fixture is deterministic and refuses absent visual check',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'xb3-build-'));
 try{
 const seed=await read('./fixtures/gfx_xb3/design.json');
 const write=async(p,x)=>{await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,JSON.stringify(x));};
 const design=path.join(dir,'design'),xd6=path.join(dir,'XD6'),kits=path.join(dir,'kits');
 await write(path.join(design,'XD1/data/materials_tk.json'),{materials:[seed.token],guards:{}});
 await write(path.join(design,'XD5/data/tk.json'),{classes:{'wall.plaster':{metal:0}}});
 await write(path.join(design,'XD5/data/materials.json'),{materials:[seed.material]});
 await write(path.join(xd6,'data/xd6_look.json'),{wet:{classes:[seed.wet]}});await write(path.join(kits,'index.json'),{kits:[]});
 for(const pkg of ['XD5','XD2-f123','XD2-f456','xd2-f789','XD2-F10-12']){
  const is5=pkg==='XD5',id=seed.material.id,file='img/fixture.png';
  await write(path.join(design,pkg,['XD2-f123','XD2-F10-12'].includes(pkg)?'img/index.json':'index.json'),{generated:'2026-11-05',items:is5?{[id]:{file,kind:'material',qc:'pass'}}:{}});
  await write(path.join(design,pkg,'listing.json'),{files:is5?[{file,w:64,h:64,colorType:2,bitDepth:8,sha256:'0'.repeat(64)}]:[]});
 }
 const a=path.join(dir,'a'),b=path.join(dir,'b');await buildMaterials({design,xd6,out:a,kitDir:kits});await buildMaterials({design,xd6,out:b,kitDir:kits});
 for(const f of ['materials.json','provenance.json'])assert.equal(await fs.readFile(path.join(a,f),'utf8'),await fs.readFile(path.join(b,f),'utf8'));
 const ix=path.join(design,'XD5/index.json'),x=JSON.parse(await fs.readFile(ix));delete x.items[seed.material.id].qc;await write(ix,x);
 await buildMaterials({design,xd6,out:b,kitDir:kits});const refused=JSON.parse(await fs.readFile(path.join(b,'materials.json')));assert.equal(refused.materials.length,0);assert.ok(refused.exclusions.some(e=>e.reason==='NO_VISUAL_CHECK'));
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
