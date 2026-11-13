import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {renderJobOffers} from '../../js/jobs4/board.js';
import {mountScenario} from './fixtures/nx128_food/mounts.mjs';

const read=url=>JSON.parse(fs.readFileSync(new URL(url,import.meta.url),'utf8'));
const food=read('../../content/v2/jobs_food.json');
const pairs=read('./fixtures/nx128_food/pairs.json').rows;
const baseline=read('./fixtures/nx128_food/base_models.json');
const get=(value,pointer)=>pointer.slice(1).split('/').reduce((v,key)=>v?.[key.replaceAll('~1','/').replaceAll('~0','~')],value);
const placeholders=s=>[...s.matchAll(/\{[^{}]+\}/g)].map(m=>m[0]).sort();
const digits=s=>s.match(/\d+(?:[.,]\d+)?/g)??[];
const withoutNames=s=>s.replaceAll('Bún chả','').replaceAll('Trà đá','');
const ordinaryVietnamese=/[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;

test('NX128 food inventory contains 61 distinct pointers',()=>{
  assert.equal(pairs.length,61);assert.equal(new Set(pairs.map(p=>p.pointer)).size,61);
});
for(const pair of pairs)test(`NX128 English pair ${pair.pointer}`,()=>{
  const row=get(food,pair.pointer);assert.ok(row,`missing ${pair.pointer}`);
  assert.equal(row.vi,pair.vi,`VI source ${pair.pointer}`);
  assert.equal(row.en,pair.en,`missing or incorrect EN ${pair.pointer}`);
  const keys=Object.keys(row);assert.equal(keys[keys.indexOf('vi')+1],'en',`EN follows VI ${pair.pointer}`);
  assert.deepEqual(placeholders(row.en),placeholders(row.vi),`placeholders ${pair.pointer}`);
  assert.deepEqual(digits(row.en),digits(row.vi),`numbers ${pair.pointer}`);
  assert.doesNotMatch(withoutNames(row.en),ordinaryVietnamese,`ordinary Vietnamese in EN ${pair.pointer}`);
});

for(const job of ['nem_cua_be','ca_phe','banh_da_cua']){
  for(const lang of [undefined,'vi'])test(`NX128 ${job} ${lang??'unset'} matches dispatch model byte for byte`,()=>{
    const s=mountScenario(job,lang);
    try{
      assert.equal(s.events.length,baseline[job].eventCount);
      assert.equal(JSON.stringify(s.model),JSON.stringify(baseline[job].model));
    }finally{s.api.dispose();}
  });
  test(`NX128 ${job} real mount renders generated EN label`,()=>{
    const s=mountScenario(job,'en-US');
    try{
      const restored=structuredClone(s.model),old=baseline[job].model;
      if(job==='banh_da_cua'){
        assert.ok(s.events.some(e=>e.kind==='heat_high'),'real action path reaches rieu');
        const index=s.task.params.rieu.stages.findIndex(row=>row.id===s.model.stageId);
        const row=s.task.params.rieu.stages[index],pair=pairs.find(p=>p.pointer===`/jobs/${job}/rieu/stages/${index}`);
        const gauge=s.model.gauges.find(g=>g.id==='rieu');assert.ok(gauge&&pair);
        assert.equal(gauge.word,pair.en,'rendered rieu EN label');
        assert.equal(gauge.word,row.en,'rendered rieu label comes from generated data');
        assert.notEqual(gauge.word,row.vi);assert.doesNotMatch(withoutNames(gauge.word),ordinaryVietnamese);
        restored.gauges.find(g=>g.id==='rieu').word=old.gauges.find(g=>g.id==='rieu').word;
      }else{
        const op=s.task.params.operations.find(o=>o.cueId===s.model.cueId),index=s.task.params.limits.loop.findIndex(row=>row.id===op.stageId);
        const row=s.task.params.limits.loop[index],pair=pairs.find(p=>p.pointer===`/jobs/${job}/loop/${index}`);
        const detail=s.model.detail[s.model.stationId],work=s.model.controls.find(c=>c.id==='work');assert.ok(row&&pair&&work);
        assert.equal(detail.next,pair.en,'rendered loop EN label');
        assert.equal(detail.next,row.en,'rendered loop label comes from generated data');
        assert.notEqual(detail.next,row.vi);assert.doesNotMatch(withoutNames(detail.next),ordinaryVietnamese);
        const priorWork=old.controls.find(c=>c.id==='work').label;
        assert.ok(priorWork.startsWith(row.vi+' · '));
        assert.equal(work.label,pair.en+priorWork.slice(row.vi.length),'work label retains measurement chrome');
        restored.detail[s.model.stationId].next=old.detail[s.model.stationId].next;
        restored.controls.find(c=>c.id==='work').label=priorWork;
      }
      assert.equal(JSON.stringify(restored),JSON.stringify(old),'remaining model and chrome match dispatch');
    }finally{s.api.dispose();}
  });
}

test('NX128 board keeps existing bilingual name selection',()=>{
  const jobs=read('../../content/v2/jobs.json'),name=jobs.rows.find(j=>j.id==='banh_da_cua').name;
  class Element {constructor(tag){this.tag=tag;this.children=[];}append(...children){this.children.push(...children);}replaceChildren(...children){this.children=children;}setAttribute(){}}
  const previous=globalThis.document;globalThis.document={createElement:tag=>new Element(tag)};
  try{const root=new Element('root');renderJobOffers(root,[{name,rank:'tho',level:1,xp:0,available:true}],{lang:'en'});assert.equal(root.children[0].children[0].textContent,name.en);}
  finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});

test('NX128 generator rejects duplicate, unused and changed source pointers',async()=>{
  // The dispatch data has no EN additions; its red witnesses are the pair and
  // mount assertions above. Once generated, absence of the guard is a failure.
  if(!food.jobs.phu_bep.loop[0].en)return;
  const {applyFoodTranslations}=await import('../../tools/v2/gen_g4_food.mjs');
  assert.equal(typeof applyFoodTranslations,'function');
  const source={jobs:{row:{vi:'Mẫu',keep:9}}},pair=['/jobs/row',{expectedVi:'Mẫu',en:'Sample'}];
  assert.deepEqual(applyFoodTranslations(source,[pair]),{jobs:{row:{vi:'Mẫu',en:'Sample',keep:9}}});
  assert.throws(()=>applyFoodTranslations(source,[pair,pair]),/duplicate/);
  assert.throws(()=>applyFoodTranslations(source,[['/jobs/missing',{expectedVi:'Mẫu',en:'Sample'}]]),/unused/);
  assert.throws(()=>applyFoodTranslations(source,[['/jobs/row',{expectedVi:'Khác',en:'Sample'}]]),/source drift/);
  assert.throws(()=>applyFoodTranslations({jobs:{row:{vi:'Mẫu',en:'Old'}}},[pair]),/source drift/);
});

for(const job of ['nem_cua_be','ca_phe','banh_da_cua'])test(`NX128 ${job} EN fallback preserves the complete VI model`,()=>{
  for(const [lang,options] of [['en',{omitEn:true}],['fr',{}]]){
    const s=mountScenario(job,lang,options);
    try{assert.equal(JSON.stringify(s.model),JSON.stringify(baseline[job].model));}finally{s.api.dispose();}
  }
});

test('NX128 real rieu action path renders all five generated stage words',()=>{
  const s=mountScenario('banh_da_cua','en');
  try{
    const heat=s.events.find(e=>e.kind==='heat_high');assert.ok(heat,'real action reached the pot');
    const {stageMs,windowMs,stages}=s.task.params.rieu,offsets=[0,stageMs+1,2*stageMs+1,3*stageMs+1,3*stageMs+windowMs+1];
    for(let i=0;i<offsets.length;i++){
      s.advance(heat.atMs+offsets[i]);const gauge=s.model.gauges.find(g=>g.id==='rieu');
      const pair=pairs.find(p=>p.pointer===`/jobs/banh_da_cua/rieu/stages/${i}`);
      assert.ok(gauge&&pair);assert.equal(s.model.stageId,stages[i].id);
      assert.equal(gauge.word,pair.en,`rendered rieu EN label ${stages[i].id}`);
      assert.equal(gauge.word,stages[i].en);
    }
  }finally{s.api.dispose();}
});
