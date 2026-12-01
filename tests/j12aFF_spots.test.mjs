import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {FISHING_SPOTS as spots} from '../js/shared/fish_spots.js';
import {shortSuffix} from '../tools/gen_fish_spots.mjs';
test('G1 restores at least three Hồ Sen banks while keeping the verified lamp, hidden float and parked stands excluded',()=>{
 assert.ok(spots.filter(s=>s.water==='Hồ Sen').length>=3);
 for(const id of ['fish_ho_sen_m431_9784','fish_ho_sen_m279_10610','fish_ho_sen_m598_8879','fish_ho_sen_m234_8536'])assert.ok(!spots.some(s=>s.id===id),id);
 const ex=JSON.parse(fs.readFileSync(new URL('../tools/data/fish_spots_exclude.json',import.meta.url)));for(const d of [[-44.1,885,1.5],[-22.3,869.5,1.5],[-38.3,916.5,1.5],[-24.5,991.3,1.5]])assert.ok(ex.some(e=>Array.isArray(e)&&e.every((x,i)=>x===d[i])));
});
test('G11 names are unique within a water, at most 30 VI code points and at least 70 percent named',()=>{
 const used=new Set();let named=0;for(const s of spots){assert.ok([...s.vi].length<=30,s.vi);const k=s.water+'|'+s.vi;assert.ok(!used.has(k),k);used.add(k);if(!/ · \d+( · \d+)*$/.test(s.vi)||!/^[^·]+ · \d/.test(s.vi))named++;}assert.ok(named/spots.length>=.7);console.log('G11 descriptive labels',named,'/',spots.length);
 for(const [name,limit] of [['Đường Trần Nguyên Hãn',18],['Đường đi bộ quanh hồ Tiên Nga',13],['UBND thành phố Hải Phòng',16],['Ngân hàng Nhà nước',10]]){const s=shortSuffix(name,limit);assert.ok([...s].length<=limit,s);assert.ok(!s.endsWith('…'));}
});
test('G15 Tam Bạc stand centres clear the plinth by 0.5–0.7 m without changing other lake offsets',async()=>{const {waterSD}=await import('../js/terrain.js');for(const s of spots.filter(s=>s.water==='Sông Tam Bạc')){const clearance=waterSD(s.x,s.z)-.17;assert.ok(clearance>=.5&&clearance<=.7,s.id+' '+clearance);}for(const s of spots.filter(s=>s.water.startsWith('Hồ')))assert.ok(Math.abs(waterSD(s.x,s.z)-2)<.1,s.id);});
