import test from 'node:test';
import assert from 'node:assert/strict';
import * as kit from '../../js/ui/v2kit.js';
import {loadTables} from './harness.mjs';
import {V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
const tables=loadTables();
const cases=[
 ['fmtMoney',[0],'0 đ'],['fmtMoney',[-15000],'−15.000 đ'],['fmtMoney',[999],'999 đ'],['fmtMoney',[1000],'1.000 đ'],['fmtMoney',[1500000],'1.500.000 đ'],['fmtMoney',[128500],'128.500 đ'],['fmtMoney',[NaN],'—'],['fmtMoney',[null],'—'],['fmtMoney',[Infinity],'—'],
 ['fmtDecimal',[1.18],'1,18'],['fmtDecimal',[1.5,1],'1,5'],['fmtDecimal',[-1.18],'−1,18'],['fmtDecimal',[0],'0,00'],['fmtDecimal',[NaN],'—'],
 ['fmtPct',[.15,{signed:true}],'+15 %'],['fmtPct',[-.15,{signed:true}],'−15 %'],['fmtPct',[0,{signed:true}],'0 %'],['fmtPct',[1],'100 %'],
 ['fmtTimer',[200000],'03:20'],['fmtTimer',[3800000],'1:03:20'],['fmtTimer',[0],'00:00'],['fmtTimer',[-1],'—'],['fmtTimer',[999],'00:01'],
 ['fmtRealLeft',[223200000],'2 ngày 14 giờ thật'],['fmtRealLeft',[64800000],'18 giờ thật'],['fmtRealLeft',[720000],'12 phút thật'],['fmtRealLeft',[0],'0 phút thật'],
 ['fmtGameClock',[{hour:14,minute:5}],'14:05'],['fmtGameClock',[{hour:14,minute:5},{first:true}],'14:05 giờ phố'],['fmtGameClock',[{hour:24,minute:0}],'—'],
 ['gameClockAt',[V2_CLOCK_EPOCH_MS,{first:true}],'00:00 giờ phố'],['fmtRange',[21200,32900],'≈ 21.000–33.000 đ'],['fmtRange',[9,0],'—']
];
for(const [i,[fn,args,expected]]of cases.entries())test(`${i+1}: ${fn} ${JSON.stringify(args)}`,()=>assert.equal(kit[fn](...args),expected));
test('signed changes encode direction without an alert cost',()=>{
 assert.deepEqual(kit.fmtSignedMoney(38000),{text:'+38.000 đ',tone:'gain',arrow:'up'});
 assert.deepEqual(kit.fmtSignedMoney(-15000),{text:'−15.000 đ',tone:'cost',arrow:'down'});
 assert.deepEqual(kit.fmtSignedMoney(0),{text:'0 đ',tone:'zero',arrow:null});
});
test('quality bands use display boundaries and supplied economy limits',()=>{
 for(const [q,word]of [[.899,'Tạm được'],[.90,'Ổn'],[1.049,'Ổn'],[1.05,'Khéo'],[1.149,'Khéo'],[1.15,'Rất khéo'],[.79,'—'],[1.26,'—']])assert.equal(kit.qualityBand(q,tables.economy).word,word);
 assert.equal(kit.qualityBand(1,{quality:{min:1.1,max:1.2}}).word,'—');
});
test('rank labels come from caller tables, with fixed glyph identities',()=>{
 const ranks=structuredClone(tables.ranks);ranks.rows[0].name.vi='Nhãn đã đổi';
 assert.equal(kit.rankInfo(ranks,0).label,'Nhãn đã đổi');assert.equal(kit.rankInfo(ranks,'hoc_viec').glyph,'d1-rank-hoc-viec');
 assert.equal(kit.rankInfo(ranks,3).chevrons,4);assert.equal(kit.rankInfo(ranks,'bad').label,'—');
});
test('all G0 weather keys have words; modifier cap follows a cloned table',()=>{
 const keys=new Set(tables.jobs.rows.flatMap(r=>Object.keys(r.weatherModifiers)));
 for(const kind of keys)assert.notEqual(kit.modifierChips([{kind,frac:.1}],tables.economy)[0].text,'—');
 const economy={...tables.economy,modifierCap:.5};assert.equal(kit.modifierChips([{kind:'rain',frac:.6}],economy).at(-1).text,'Tối đa +50 %');
});
test('all exported functions and copy are frozen, and English is available',()=>{
 for(const value of Object.values(kit))assert.ok(Object.isFrozen(value));
 assert.equal(kit.KIT_COPY.en.soloTitle,'Play with friends online');assert.match(kit.fmtRealLeft(720000,'en'),/real minutes/);
});
