import test from 'node:test';
import assert from 'node:assert/strict';
import * as kit from '../../js/ui/v2kit.js';
import {loadTables} from './harness.mjs';
import {REL_LEVELS} from '../../js/shared/v2/npc.js';
import {gameTime,realMsUntilGameHour,V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
const tables=loadTables(),ctx={tables,lang:'vi',tier:2};
function inspect(value){
 if(typeof value==='string')assert.doesNotMatch(value,/undefined|NaN/);
 if(value&&typeof value==='object'){assert.ok(Object.isFrozen(value));for(const v of Object.values(value))inspect(v);}
}
for(const entry of kit.KIT_COMPONENTS)for(const state of entry.states)test(`${entry.name}: ${state}`,()=>{
 const props={state,levels:REL_LEVELS,remainingMs:state==='urgent'?45000:200000};
 if(entry.name==='DailyCapStrip')Object.assign(props,{cap:100,earned:state==='full'?100:state==='near'?95:0,u18:state==='u18'||state==='out-of-time',minutesLeft:state==='out-of-time'?0:34});
 if(entry.name==='RelationMeter')props.points=REL_LEVELS.find(r=>r.id===state)?.min??84;
 const m=kit[entry.name+'Model'](props,ctx);assert.equal(m.state,state);inspect(m);assert.ok(m.stateWord.trim());assert.equal(m.provisional,entry.provisional);
 assert.ok(m.buttons.filter(b=>b.kind==='primary').length<=1);for(const b of m.buttons){assert.ok([44,48,56].includes(b.size));assert.ok(b.label);}
 for(const props of [null,NaN,{}, {value:NaN,cap:Infinity,points:-1}])inspect(kit[entry.name+'Model'](props,null));
});
test('offer facts and disabled/locked/full/expired states',()=>{
 const m=kit.OfferCardModel({title:'Bốc xếp · Bãi 3',rank:0,minutes:6,payMin:21000,payMax:33000,xp:15},ctx);
 assert.deepEqual(m.facts,['~6 phút thật','≈ 21.000–33.000 đ','+15 KN']);
 assert.equal(kit.OfferCardModel({rank:1,state:'locked'},ctx).stateWord,'Cần bậc Thợ');
 assert.equal(kit.OfferCardModel({state:'full'},ctx).stateWord,'Đã đủ người');assert.ok(kit.OfferCardModel({state:'expired'},ctx).faded);
});
test('daily cap and u18 copy contain caller numbers, XP continues at cap',()=>{
 const cap=tables.economy.dailyCaps.first;
 assert.equal(kit.DailyCapStripModel({earned:820000,cap},ctx).valueText,'820.000 / 1.500.000 đ');
 assert.equal(kit.DailyCapStripModel({earned:cap*.9,cap},ctx).stateWord,'Sắp chạm trần ngày');
 assert.equal(kit.DailyCapStripModel({earned:cap,cap},ctx).stateWord,'Đã đủ trần hôm nay · vẫn được kinh nghiệm');
 const m=kit.DailyCapStripModel({earned:0,cap,u18:true,minutesLeft:34,boostActive:true,boostMinutesLeft:12},ctx);
 assert.equal(m.lines[0],'Còn 34 phút chơi hôm nay');assert.equal(m.chips.at(-1).text,'Kinh nghiệm ×1,5 · còn 12 phút');assert.doesNotMatch(m.chips.at(-1).text,/đ/);
 assert.equal(kit.DailyCapStripModel({u18:true,minutesLeft:0},ctx).lines.at(-1),`Hôm nay bạn đã chơi đủ ${tables.economy.u18.dailyLimitMinutes} phút. Hẹn mai nhé.`);
});
test('till words and collect availability',()=>{
 assert.equal(kit.TillWidgetModel({state:'full',value:120000,cap:120000},ctx).stateWord,'Két đầy · ngừng tích');
 assert.equal(kit.TillWidgetModel({value:84000,cap:120000},ctx).state,'filling');
 const m=kit.TillWidgetModel({value:0},ctx);assert.equal(m.buttons[0].label,'Két trống');assert.ok(m.buttons[0].disabled);
});
test('price steps use the supplied band without computing price',()=>{
 const m=kit.PriceBandModel({factor:1.1,price:38500},ctx);assert.equal(m.steps.length,9);assert.equal(m.valueText,'38.500 đ');assert.equal(m.percent,'+10 %');
 const t=structuredClone(tables);t.shops.priceBand=[.9,1.1];assert.equal(kit.PriceBandModel({}, {...ctx,tables:t}).steps.length,5);
});
test('queue chooses the affordable primary action',()=>{
 for(const [wallet,action]of [[100,'buy'],[99,'rent']]){const m=kit.QueueCardModel({state:'offered',wallet,buyPrice:100,rentPrice:1},ctx);assert.equal(m.buttons.find(b=>b.kind==='primary').action,action);}
});
test('condition boundaries and custom bands',()=>{
 for(const [condition,word]of [[70,'Tốt'],[69,'Hao mòn'],[30,'Hao mòn'],[29,'Yếu'],[10,'Yếu'],[9,'Chết máy']])assert.equal(kit.VehicleCardModel({condition},ctx).conditionText,word);
 assert.equal(kit.VehicleCardModel({condition:70,bands:{good:80}},ctx).conditionText,'Hao mòn');
});
test('relationships follow injected G0 levels and compact pips',()=>{
 assert.equal(kit.RelationMeterModel({points:84,levels:REL_LEVELS,compact:true},ctx).state,'compact');
 let m=kit.RelationMeterModel({points:84,levels:REL_LEVELS},ctx);assert.equal(m.stateWord,'Quen');assert.equal(m.valueText,'84 / 140 điểm');assert.equal(m.pips.filter(Boolean).length,2);assert.deepEqual(m.segments.map(s=>s.weight),[20,40,80,120,60]);
 const levels=structuredClone(REL_LEVELS);levels[2].min=90;m=kit.RelationMeterModel({points:84,levels},ctx);assert.equal(m.stateWord,'Biết mặt');
});
test('day ring uses half-open job peaks and G0 night clock',()=>{
 const m=kit.DayRingModel({job:tables.jobs.rows.find(j=>j.id==='phu_bep')},ctx);
 assert.deepEqual(m.segments.filter(s=>s.peak).map(s=>s.hour),[10,11,12,17,18,19,20]);
 for(const s of m.segments)assert.equal(s.night,gameTime(V2_CLOCK_EPOCH_MS+realMsUntilGameHour(V2_CLOCK_EPOCH_MS,s.hour+.5)).nightShift);
});
test('service reasons and fine print, low-tier thumbnails, skeleton delay',()=>{
 for(const reason of ['limit','funds','busy','solo']){const m=kit.ServicePromptModel({state:'blocked',reason,price:38000},ctx);assert.ok(m.buttons[0].disabled);assert.equal(m.finePrint,kit.KIT_COPY.vi.finePrint);}
 assert.equal(kit.CollectionTileModel({state:'open',img96:'/small.png',img160:'/large.png'},{...ctx,tier:1}).image,'/small.png');
 assert.equal(kit.SkeletonRowsModel({elapsedMs:2999},ctx).showWords,false);assert.equal(kit.SkeletonRowsModel({elapsedMs:3000},ctx).showWords,true);
});

test('invalid glyph data never enters frozen models or freezes caller objects',()=>{
 const foreign={};foreign.self=foreign;const props={rows:[{label:'Dòng',value:'Giá trị',glyph:foreign}]};
 const m=kit.PayBreakdownModel(props,ctx);assert.equal(m.rows[0].glyph,null);assert.equal(Object.isFrozen(foreign),false);assert.equal(Object.isFrozen(props.rows),false);
 assert.equal(kit.CollectionTileModel({state:'open',img160:'/large.png'},{...ctx,tier:Symbol('invalid')}).image,'/large.png');
});
test('an invalid supplied price factor is disabled and cannot masquerade as a standard price',()=>{
 const m=kit.PriceBandModel({factor:NaN,price:38500},ctx);assert.equal(m.percent,'—');assert.equal(m.disabled,true);assert.equal(m.index,-1);
});
