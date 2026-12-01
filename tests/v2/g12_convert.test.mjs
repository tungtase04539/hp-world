import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fromInterim,normalizeSchedule} from '../../js/shared/v2/npc80/convert.js';
import {validateNpc} from '../../js/shared/v2/npc.js';
const rows=JSON.parse(fs.readFileSync(new URL('../../content/v2/npc_index.json',import.meta.url))).rows;
const profiles=rows.map(r=>JSON.parse(fs.readFileSync(new URL('../../'+r.interimFile,import.meta.url))));
export {rows,profiles};
test('G12 converts all 80 exact joins, preserves semantic G0 records and never duplicates authored lines',()=>{
 assert.equal(rows.length,80);
 for(let i=0;i<80;i++){
  const p=profiles[i],r=rows[i],before=JSON.stringify(p),record=fromInterim(p,r);
  assert.equal(record.error,undefined,p.id+': '+JSON.stringify(record));
  assert.equal(validateNpc(record),true);assert.equal(record.id,'npc.'+p.id);
  assert.deepEqual(record.legacyIds,r.legacyIds);assert.deepEqual(record.legacyRefs,r.legacyRefs);
  assert.deepEqual(record.homeAnchor,r.homeAnchor);assert.deepEqual(record.workAnchor,r.workAnchor);
  assert.equal(record.lookKitId,null);assert.equal(record.lines,undefined);assert.equal(record.relLines,undefined);assert.equal(record.giftLines,undefined);
  assert.equal(record.text.file,r.interimFile);assert.equal(record.text.lineIds.length,p.meta.lineCount);
  assert.ok(Object.isFrozen(record.schedule[0].place));assert.equal(JSON.stringify(p),before);
  assert.equal(record.schedule[0].from,0);assert.equal(record.schedule.at(-1).to,24);
  assert.equal(record.scheduleFills.length,0);
  for(let b=1;b<record.schedule.length;b++)assert.equal(record.schedule[b-1].to,record.schedule[b].from);
 }
});
test('G12 converter rejects row/id mismatch, unknown jobs and malformed fields without mutation',()=>{
 for(const patch of [{row:2},{id:'n01_fake'},{jobLink:'unknown'},{gender:'?'},{likes:null},{schedule:[]},{name:{vi:'',en:'a'}}])assert.ok(fromInterim({...profiles[0],...patch},rows[0]).error,JSON.stringify(patch));
 assert.ok(fromInterim(profiles[0],{...rows[0],row:0}).error);
 const voice=rows.find(r=>r.legacyRefs.some(x=>x.kind==='voice_role'));
 assert.ok(voice);assert.deepEqual(fromInterim(profiles[voice.row-1],voice).legacyRefs,voice.legacyRefs);
});
test('G12 malformed relationship references cannot escape conversion as nested rule errors',()=>{
 for(const patch of [{unknownField:true},{knows:null},{knows:[{npc:'invalid',vi:'Bạn',en:'Friend'}]},{knows:[{npc:'n02_chi_thao',vi:'',en:'Friend'}]}]){
  const profile={...profiles[0],...patch},before=JSON.stringify(profile);
  assert.ok(fromInterim(profile,rows[0]).error,JSON.stringify(patch));
  assert.equal(JSON.stringify(profile),before);
 }
});
test('G12 midnight splitting and genuine gap fills use nearest authored home; overlaps fail',()=>{
 const home={activity:'home',place:{kind:'home',zone:'K1',label:{vi:'Nhà',en:'Home'}}};
 const b=normalizeSchedule([{...home,from:22,to:6},{activity:'work',from:7,to:22,place:home.place}]);
 assert.equal(b.error,undefined);assert.deepEqual(b.fills.map(x=>[x.from,x.to]),[[6,7]]);
 assert.deepEqual(b.blocks.map(x=>[x.from,x.to]),[[0,6],[6,7],[7,22],[22,24]]);
 assert.ok(normalizeSchedule([{...home,from:0,to:20},{...home,from:19,to:24}]).error);
 assert.ok(normalizeSchedule([{...home,place:{...home.place,kind:'work'},from:1,to:24}]).error);
 for(const id of ['n34_tien','n45_anh_dat','n46_chi_hue','n52_bac_bay','n54_chi_trang','n60_sang','n72_hoang']){
  const p=profiles.find(x=>x.id===id);assert.deepEqual(fromInterim(p,rows[p.row-1]).schedule,p.schedule);
 }
});
