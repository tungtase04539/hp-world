import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {publicationDecision,selectPublication,REPAIRS,halfOffsetCoordinate} from '../tools/gfx/x0es2_rebuild.mjs';
import {applyMaterialRepairs} from '../tools/gfx/build_materials.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url))),rules=read('tools/gfx/tex_rules.json');
function valid(){
 const row={uid:'xd2-f789/gfx_xd2_civ_brick_red_paver_yard',w:2048,provenance:{seamlessRepair:{operations:{method:'quilt'},appearance:{mean:1,p95:4},ghosting:{ratio:.9}}}};
 const metrics={};for(const v of ['full','lite']){metrics[v]={};for(const map of ['albedo','nrao'])metrics[v][map]={pass:true,deterministic:true,metrics:[0,2].map(level=>({layer:0,level,pass:true,lumaPsnr:33,normalMean:1,normalP99:3,roughPsnr:40,aoPsnr:40}))};}
 const nodeComparisons=['T3','T2','T2M','T1','T0'].flatMap(profile=>['albedo','nrao'].map(map=>({uid:row.uid,profile,map,rgbaPsnr:50,pass:true})));
 return {row,qc:{status:'ok',seam:{final:{ratio:0}},albedoExposure:1,metrics},probe:{pass:true,cases:structuredClone(nodeComparisons),nodeComparisons,pageErrors:[],requests:[]}};
}
test('publication refuses each strict gate, missing coverage and falsely green stored verdicts',()=>{
 const decide=x=>publicationDecision(x.row,x.qc,rules,x.probe);
 assert.equal(decide(valid()).status,'ok');
 for(const mutate of [
  x=>x.qc.seam.final.ratio=.0001278568003835704,
  x=>x.qc.albedoExposure=2.001,
  x=>x.row.provenance.seamlessRepair.appearance.mean=2.001,
  x=>x.row.provenance.seamlessRepair.appearance.p95=6.001,
  x=>x.row.provenance.seamlessRepair.ghosting.ratio=.84999,
  x=>x.row.provenance.seamlessRepair.ghosting.ratio=NaN,
  x=>x.qc.metrics.full.albedo.metrics[1].lumaPsnr=31.999,
  x=>x.qc.metrics.lite.albedo.metrics.pop(),
  x=>x.qc.metrics.full.nrao.metrics[0].normalP99=12.01,
  x=>x.qc.metrics.lite.nrao.metrics[1].aoPsnr=35.99,
  x=>x.qc.metrics.full.albedo.deterministic=false,
  x=>x.probe.nodeComparisons[0].rgbaPsnr=44.999,
  x=>x.probe.nodeComparisons[0].profile='T2',
  x=>x.probe.cases[0].pass=false,
  x=>x.probe.requests.push({status:404}),
  x=>x.probe=undefined,
 ]){const x=valid();mutate(x);assert.equal(decide(x).status,'rejected');}
});
test('drain coordinates are explicit: original 355.5 maps to half-offset 1379.5',()=>{
 assert.equal(halfOffsetCoordinate(355.5,2048),1379.5);
 const recipe=REPAIRS.find(r=>r.method==='rigid-drain');assert.equal(recipe.originalCenter,355.5);
 const x=valid(),r=x.row.provenance.seamlessRepair;r.operations=recipe;r.straightness={center:1379.5,detected:true,maxDeviation:.5};
 assert.equal(publicationDecision(x.row,x.qc,rules,x.probe).status,'ok');
 r.straightness.center=355.5;assert.ok(publicationDecision(x.row,x.qc,rules,x.probe).reasons.includes('drain_straightness'));
 r.straightness.center=1379.5;r.straightness.maxDeviation=2.001;assert.ok(publicationDecision(x.row,x.qc,rules,x.probe).reasons.includes('drain_straightness'));
});
test('stone publication requires the new grid gate even when every historical gate passes',()=>{
 const x=valid();x.row.uid='xd2-f789/gfx_xd2_civ_washed_stone_beige';
 for(const list of [x.probe.cases,x.probe.nodeComparisons])for(const c of list)c.uid=x.row.uid;
 assert.ok(publicationDecision(x.row,x.qc,rules,x.probe).reasons.includes('grout_grid'));
 // Missing measurements cannot masquerade as an optional non-grid motif.
 x.row.provenance.seamlessRepair.grout={required:false,applicable:false,pass:null};
 assert.ok(publicationDecision(x.row,x.qc,rules,x.probe).reasons.includes('grout_grid'));
});
test('failed repairs are removed from rows, files, aliases and provenance, with exclusions restored',()=>{
 const ids=REPAIRS.map(r=>'xd2-f789/gfx_xd2_'+r.name),rows=ids.map(uid=>({uid,maps:{albedo:{full:uid+'.af',lite:uid+'.al'},nrao:{full:uid+'.nf',lite:uid+'.nl'}}})),files=rows.flatMap(r=>Object.values(r.maps).flatMap(m=>[m.full,m.lite].map(path=>({path}))));
 const other={uid:'other',maps:{albedo:{full:'other.f',lite:'other.l'}}},base={rows:[other,...rows],files:[{path:'other.f'},{path:'other.l'},...files]},decisions=ids.map((uid,i)=>({uid,status:i===0?'ok':'rejected',reasons:i===0?[]:['ghosting']}));
 const result=selectPublication(base,{rows,files},decisions);assert.deepEqual(result.subset.rows,[rows[0]]);assert.equal(result.subset.files.length,4);assert.equal(result.merged.rows.length,2);assert.equal(result.merged.files.length,6);
 const rejected={uid:'p/a',pkg:'p',id:'a',reasons:['ghosting']},c={tokens:[],materials:[{uid:'p/a'}],textureAliases:{a:'p/a',b:'other'},exclusions:[]},p={rows:[{uid:'p/a'},{uid:'other'}]},overlay={schema:'hp.gfx.material-repairs/1',rows:[],textureAliases:{},rejected:[rejected]};
 const fixed=applyMaterialRepairs(c,p,overlay);assert.deepEqual(fixed.catalog.materials,[]);assert.deepEqual(fixed.catalog.textureAliases,{b:'other'});assert.deepEqual(fixed.provenance.rows,[{uid:'other'}]);assert.deepEqual(fixed.catalog.exclusions,[{pkg:'p',file:'img/a.png',reason:'VISUAL_CHECK_FAIL',refused:true}]);assert.deepEqual(applyMaterialRepairs(fixed.catalog,fixed.provenance,overlay),fixed);
});
test('staged KTX2 checksums and catalogue references include exactly the passing rows',()=>{
 const out='docs/X0eS2_out/',decisions=read(out+'publication-decisions.json'),subset=read(out+'textures_manifest.json'),catalog=read('content/gfx/materials.json'),manifest=read('content/gfx/textures.json'),repairs=read('content/gfx/material_repairs.json'),provenance=read('content/gfx/provenance.json');
 const good=decisions.decisions.filter(d=>d.status==='ok').map(d=>d.uid);assert.ok(good.length>=1);assert.equal(subset.files.length,good.length*4);assert.deepEqual(subset.rows.map(r=>r.uid).sort(),good.sort());
 for(const d of decisions.decisions){
  const expected=d.status==='ok';for(const rows of [catalog.materials,manifest.rows,provenance.rows])assert.equal(rows.some(r=>r.uid===d.uid),expected,d.uid);
  assert.equal(Object.values(catalog.textureAliases).includes(d.uid),expected);assert.equal(repairs.rows.some(r=>r.material.uid===d.uid),expected);
  const id=d.uid.split('/')[1];assert.equal(catalog.exclusions.some(r=>r.file==='img/'+id+'.png'&&r.reason==='VISUAL_CHECK_FAIL'),!expected);
  if(expected){assert.deepEqual(d.reasons,[]);assert.ok(d.ghosting.ratio>=.85);assert.ok(d.appearance.mean<=2&&d.appearance.p95<=6);assert.ok(d.rgbaMinPsnr>=45);assert.ok(d.albedoMinPsnr>=32);assert.equal(d.probeCases,10);}
  else{assert.ok(d.reasons.length);assert.ok(!manifest.files.some(f=>f.path.includes('/'+id+'.')));}
 }
 const sums=fs.readFileSync(new URL('../'+out+'SHA256SUMS',import.meta.url),'utf8').trim().split('\n');assert.equal(sums.length,subset.files.length);
 for(const f of subset.files){const u=new URL('../'+out+'ktx2/'+f.path,import.meta.url);assert.ok(sums.includes(f.sha256+'  ktx2/'+f.path));if(!fs.existsSync(u))continue;/* 09/11: tệp đạt đã chuyển vào commit kho ghim (0120be10), không giữ nhị phân trong docs/ */const b=fs.readFileSync(u);assert.equal(createHash('sha256').update(b).digest('hex'),f.sha256);assert.equal(b.length,f.bytes);assert.ok(sums.includes(f.sha256+'  ktx2/'+f.path));assert.equal(b.subarray(1,7).toString(),'KTX 20');}
});
