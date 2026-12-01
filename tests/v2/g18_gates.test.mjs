import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadTables } from './harness.mjs';
import { evalRequirement, chapterGates, requirementFact, factMet, stateEventForStep, busEventForStep, taskPay } from '../../js/shared/v2/story/gates.js';
import { originRow, bonusGroups, originBonusActive, starterItems, knownNpcs } from '../../js/shared/v2/story/origins.js';
import { validFact, factMatchesEvent, validateQuest, advance, eligible, dialogueNodeAllowed } from '../../js/shared/quest3.js';
import { STEP_KINDS } from '../../js/shared/quest3_catalog.js';
import { BUS_EVENTS, validateBusEvent } from '../../js/shared/v2/bus_events.js';
import { LEGACY_MAPS } from '../../js/shared/v2/ids.js';
import { shiftPay, dailyCap, jobXp, rankOf } from '../../js/shared/v2/econ.js';

const read = path => JSON.parse(fs.readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8'));
const tables = { ...loadTables(), origins: read('content/v2/origin/origins.json') };
const files = read('content/v2/origin/story_files.json');
const chapters = files.chapters.map(read), sides = files.sides.map(read);
const unknown = () => ({ origin: null, chaptersDone: null, ranks: null, relLevels: null, qualityShifts: null,
  owns: null, reputation: null, shopLevel: null });
const gates = facts => chapterGates(chapters, sides, facts, tables);
const quest = step => ({ id: 'g18.probe', version: 1, kind: 'main', status: 'live', phase: 'personal',
  title: { vi: 'Kiểm', en: 'Probe' }, summary: { vi: 'Kiểm', en: 'Probe' }, giver: { npcId: 'linh_sang' },
  requires: {}, repeat: { mode: 'once' }, rewards: {}, steps: [{ id: 'step', text: { vi: 'Kiểm', en: 'Probe' }, ...step }] });
const run = (step, event) => { const q = quest(step); return advance(q,
  { questId: q.id, version: q.version, status: 'active', stepId: q.steps[0].id }, { eventId: 'e1', serverAt: 1000, ...event }); };

test('GDD ch0/ch1: day-one availability, only the chosen ch0 counts', () => {
  for (const origin of tables.economy.origins) {
    const facts = { ...unknown(), origin: origin.id, chaptersDone: [`ch0_${origin.id}`] };
    assert.equal(gates(facts).ch1, true);
    assert.equal(gates({ ...facts, chaptersDone: ['ch0'] }).ch1, false);
    const other = tables.economy.origins.find(row => row.id !== origin.id).id;
    assert.equal(gates({ ...facts, chaptersDone: [`ch0_${other}`] }).ch1, false);
  }
  for (const chapter of chapters.filter(row => row.chapter === 0)) assert.equal(gates(unknown())[chapter.id], true);
  assert.equal(gates({ ...unknown(), chaptersDone: ['ch0_null'] }).ch1, false);
});
test('GDD ch2/ch4: rank in a job and EACH required group, including all seven alternatives', () => {
  assert.equal(gates({ ...unknown(), ranks: { boc_xep: 'hoc_viec' } }).ch2, false);
  assert.equal(gates({ ...unknown(), ranks: { boc_xep: 'tho' } }).ch2, true);
  assert.equal(gates({ ...unknown(), ranks: { invented: 'chu' } }).ch2, false);
  assert.equal(gates({ ...unknown(), ranks: { nghe_si: 'chu' } }).ch2, false);
  const ch4 = chapters.find(row => row.id === 'ch4');
  assert.equal(ch4.requires[0].of.length, 7);
  assert.equal(gates({ ...unknown(), ranks: { boc_xep: 'tho_ca' } }).ch4, true);
  assert.equal(gates({ ...unknown(), ranks: { boc_xep: 'tho', lai_cau: 'tho' } }).ch4, false);
  for (const req of ch4.requires[0].of.slice(1)) {
    const step = requirementFact(req);
    const jobs = step.fact.groups.map(group => tables.jobs.rows.find(row => row.group === group).id);
    const facts = { ...unknown(), ranks: Object.fromEntries(jobs.map(id => [id, 'tho'])) };
    assert.equal(evalRequirement(req, facts, tables), true);
    assert.equal(gates(facts).ch4, true);
    assert.equal(factMet(step.fact, facts, tables), true);
    facts.ranks[jobs[1]] = null;
    assert.equal(evalRequirement(req, facts, tables), false);
    assert.equal(gates(facts).ch4, false);
  }
});
test('GDD ch3: three canonical NPCs at Quen and ten valid quality shifts, not consecutive shifts', () => {
  const facts = { ...unknown(), relLevels: { 'npc.n01_linh': 'quen', 'npc.n08_minh': 'than', 'npc.n80_khoa': 'tri_ky' }, qualityShifts: 10 };
  assert.equal(gates(facts).ch3, true);
  assert.equal(gates({ ...facts, qualityShifts: 9 }).ch3, false);
  assert.equal(gates({ ...facts, qualityShifts: null }).ch3, false);
  assert.equal(gates({ ...facts, relLevels: { ...facts.relLevels, 'npc.n80_khoa': 'biet_mat' } }).ch3, false);
  assert.equal(gates({ ...facts, relLevels: { 'npc.n01_linh': 'quen', n01_linh: 'quen', n08_minh: 'quen' } }).ch3, false);
  assert.equal(evalRequirement({ kind: 'quality_shifts', min: 1.01, count: 10 }, facts, tables), false);
  assert.equal(evalRequirement({ kind: 'quality_shifts', min: 0.8, count: 10 }, facts, tables), false);
});
test('GDD ch5/ch6 and side relationships: exact thresholds and unknown facts', () => {
  const facts = { ...unknown(), ranks: { phu_bep: 'tho_ca' }, owns: { cart: true, stall: false }, reputation: 1000, shopLevel: 2 };
  assert.equal(gates(facts).ch5, true); assert.equal(gates(facts).ch6, true);
  assert.equal(gates({ ...facts, owns: { cart: false, stall: true } }).ch5, true);
  for (const owns of [null, {}, { front: true }, { cart: false, stall: false }]) assert.equal(gates({ ...facts, owns }).ch5, false);
  assert.equal(gates({ ...facts, ranks: { phu_bep: 'tho' } }).ch5, false);
  for (const reputation of [null, NaN, -1, 999]) assert.equal(gates({ ...facts, reputation }).ch6, false);
  for (const shopLevel of [null, NaN, 1]) assert.equal(gates({ ...facts, shopLevel }).ch6, false);
  for (const side of sides) {
    const req = side.requires[0];
    assert.equal(gates({ ...unknown(), relLevels: { [`npc.${req.npc}`]: 'than' } })[side.id], true);
    assert.equal(gates({ ...unknown(), relLevels: { [`npc.${req.npc}`]: 'quen' } })[side.id], false);
  }
  for (const row of [...chapters.filter(row => row.chapter > 0), ...sides]) assert.equal(gates(unknown())[row.id], false);
  for (const req of [null, {}, {kind:'unknown'}, {kind:'rank',rank:'unknown'}, {kind:'any',of:[]}, {kind:'any',of:[null]}])
    assert.equal(evalRequirement(req, unknown(), tables), false);
});
test('origins use only G0 money/groups/XP/window, with the exact ten-hour boundary', () => {
  assert.equal(tables.origins.rows.length, tables.economy.origins.length);
  for (const origin of tables.origins.rows) {
    const row = originRow(tables, origin.id), economic = tables.economy.origins.find(row => row.id === origin.id);
    assert.equal(row.startMoney, economic.startMoney);
    assert.deepEqual(bonusGroups(tables, origin.id), economic.groups);
    assert.deepEqual(starterItems(tables, origin.id), origin.items);
    assert.deepEqual(knownNpcs(tables, origin.id), origin.knownNpcs);
    assert.equal(origin.knownNpcs.length, 3);
    for (const key of ['groups', 'startMoney', 'xpBonus', 'firstPlayedHours']) assert.equal(Object.hasOwn(origin, key), false);
    const limit = tables.economy.origin.firstPlayedHours * 3600;
    for (const job of tables.jobs.rows) {
      const args = { origin: origin.id, jobId: job.id, playedSinceChoiceS: limit - 1 };
      assert.equal(originBonusActive(tables, args), economic.groups.includes(job.group));
      assert.equal(originBonusActive(tables, { ...args, playedSinceChoiceS: limit }), false);
      assert.equal(originBonusActive(tables, { ...args, playedSinceChoiceS: null }), false);
    }
  }
  assert.deepEqual(bonusGroups(tables, 'van_phong'), ['service', 'food']);
  assert.equal(originRow(tables, 'missing'), null);
  for (const seconds of [-1, NaN, Infinity, null, undefined]) assert.equal(originBonusActive(tables, { origin:'sinh_vien', jobId:'chup_anh', playedSinceChoiceS:seconds }), false);
  const altered = structuredClone(tables); altered.economy.origin.firstPlayedHours = 2;
  assert.equal(originBonusActive(altered, {origin:'sinh_vien',jobId:'chup_anh',playedSinceChoiceS:7200}), false);
  assert.equal(jobXp(tables.economy,{minutes:1,originBonus:true}), tables.economy.xpPerMinute * (1 + tables.economy.origin.xpBonus));
});
test('state fact observations are exact, immutable and never satisfy a paid job', () => {
  const facts = { ...unknown(), ranks: { phu_bep:'tho_ca' }, owns:{room:true}, qualityShifts:10, relLevels:{'npc.n01_linh':'than'} };
  for (const req of [{kind:'rank',rank:'tho'}, {kind:'owns',what:'room'}, {kind:'quality_shifts',min:1,count:10},
    {kind:'rel',npc:'n01_linh',level:'quen'}, {kind:'rel_count',count:1,level:'quen'}]) {
    const step = requirementFact(req), event = stateEventForStep(step, facts, tables);
    assert.ok(validFact(step.kind,step.fact)); assert.ok(event); assert.ok(Object.isFrozen(event.fact));
    assert.equal(run(step,event).progress.status,'done');
    assert.equal(run(step,{...event,fact:{...event.fact,extra:true}}).events.length,0);
    assert.equal(stateEventForStep(step,unknown(),tables),null);
  }
  const job = {kind:'job',fact:{anyJob:true,rank:'tho'}};
  assert.equal(stateEventForStep(job,facts,tables),null);
  assert.equal(run(job,{kind:'job',fact:job.fact}).events.length,0);
});
test('bus facts validate exact G0 payloads, normalize jobs3 IDs, and consume only evidenced kinds', () => {
  const job = {kind:'job',fact:{jobIds:['giao_hang'],rank:'tho'}};
  const facts = {...unknown(),ranks:{giao_hang:'tho_ca'}};
  const legacy = {...BUS_EVENTS['v2.legacy.jobs3.shift_paid'].sample,jobId:'shipper'};
  const current = {...BUS_EVENTS['v2.shift.done'].sample,jobId:'giao_hang',valid:true};
  for (const [kind,payload] of [['v2.legacy.jobs3.shift_paid',legacy],['v2.shift.done',current]]) {
    const event=busEventForStep(job,kind,payload,facts,tables);
    assert.equal(event.fact.jobId,'giao_hang');assert.equal(run(job,event).progress.status,'done');
    assert.equal(busEventForStep(job,kind,{...payload,extra:true},facts,tables),null);
    assert.equal(busEventForStep(job,kind,payload,unknown(),tables),null);
    assert.equal(busEventForStep({...job,fact:{...job.fact,players:2}},kind,payload,facts,tables),null);
  }
  assert.equal(busEventForStep(job,'v2.shift.done',{...current,valid:false},facts,tables),null);
  assert.equal(factMatchesEvent(job.fact,{kind:'job',fact:{bus:'v2.shift.done',jobId:'giao_hang',rank:'tho_ca',valid:false}}),false);
  assert.equal(factMatchesEvent(job.fact,{kind:'job',fact:{bus:'v2.shift.done',jobId:'giao_hang',rank:'tho_ca',valid:true}}),true);
  assert.equal(busEventForStep(job,'v2.legacy.jobs3.shift_paid',{...legacy,jobId:'guide'},facts,tables),null);
  const so={kind:'v2_bus',fact:{bus:'v2.so.confirmed',category:'dia_danh'}};
  const payload=BUS_EVENTS['v2.so.confirmed'].sample;
  assert.ok(busEventForStep(so,'v2.so.confirmed',payload,{},tables));
  assert.equal(busEventForStep(so,'v2.so.seen',payload,{},tables),null);
  assert.equal(busEventForStep(so,'v2.so.confirmed',{...payload,entryId:'so.stories.cc01'},{},tables),null);
  const buy={kind:'buy',fact:{what:'test_item'}};
  const purchase={...BUS_EVENTS['v2.legacy.economy.purchase'].sample,itemId:'test_item'};
  assert.ok(busEventForStep(buy,'v2.legacy.economy.purchase',purchase,{},tables));
  assert.equal(busEventForStep({...buy,fact:{what:'vehicle'}},'v2.legacy.economy.purchase',purchase,{},tables),null);
  for (const from of ['fish','ride','gift','event']) {
    const step={kind:'v2_bus',fact:{bus:'none',from}};
    assert.ok(validFact(step.kind,step.fact));
    assert.equal(factMatchesEvent(step.fact,{kind:'v2_bus',fact:step.fact}),false);
    for(const [kind,row] of Object.entries(BUS_EVENTS)) assert.equal(busEventForStep(step,kind,row.sample,facts,tables),null);
  }
});
test('G18c Sổ contract: derive fact.category from the confirmed entryId before quest3 advance', () => {
  // The wire payload has no category; these are G16 page namespaces, not labels.
  assert.deepEqual(BUS_EVENTS['v2.so.confirmed'].fields, {accountId:'account',entryId:'so'});
  const pages = [
    ['dia_danh','landmarks'], ['cong_trinh','cong_trinh'], ['chuyen_cu','stories'],
    ['am_thuc','am_thuc'], ['ca','ca'], ['dieu','dieu'], ['do_hiem','rare'], ['anh','photos'],
  ];
  for (const [category,page] of pages) {
    const step = {kind:'v2_bus',fact:{bus:'v2.so.confirmed',category}};
    const payload = {accountId:'account-a',entryId:`so.${page}.probe`};
    assert.equal(validateBusEvent('v2.so.confirmed',payload),true);
    const event = busEventForStep(step,'v2.so.confirmed',payload,{},tables);
    assert.deepEqual(event, {kind:'v2_bus',fact:{bus:'v2.so.confirmed',category,entryId:payload.entryId}});
    assert.equal(run(step,event).progress.status,'done',category);
    // Passing the bus payload straight through cannot prove the requested page.
    const raw = {kind:'v2_bus',fact:{bus:'v2.so.confirmed',...payload}};
    assert.equal(run(step,raw).events.length,0,category);
    const {category: omitted, ...withoutCategory} = event.fact;
    assert.equal(run(step,{...event,fact:withoutCategory}).events.length,0);
    const other = pages.find(([id]) => id !== category)[0];
    assert.equal(run(step,{...event,fact:{...event.fact,category:other}}).events.length,0);
    assert.equal(busEventForStep({...step,fact:{...step.fact,category:other}},'v2.so.confirmed',payload,{},tables),null);
    assert.equal(busEventForStep(step,'v2.so.seen',payload,{},tables),null);
    assert.equal(busEventForStep(step,'v2.so.confirmed',{...payload,entryId:`so.${page}_extra.probe`},{},tables),null);
  }
});
test('G18c jobs3 contract: normalize every LEGACY_MAPS.jobs ID and use the canonical trusted rank', () => {
  const bus = 'v2.legacy.jobs3.shift_paid';
  const rank = rankOf(4);
  assert.equal(rank,'tho');
  for (const [legacyId,jobId] of Object.entries(LEGACY_MAPS.jobs)) {
    const step = {kind:'job',fact:{jobIds:[jobId],rank}};
    const payload = {...BUS_EVENTS[bus].sample,jobId:legacyId};
    const facts = {...unknown(),ranks:{[jobId]:rank}};
    if (legacyId !== jobId) facts.ranks[legacyId] = 'hoc_viec';
    const event = busEventForStep(step,bus,payload,facts,tables);
    assert.deepEqual(event,{kind:'job',fact:{bus,jobId,rank}},legacyId);
    assert.equal(run(step,event).progress.status,'done',legacyId);
    assert.equal(run(step,{kind:'job',fact:{bus,jobId:legacyId}}).events.length,0);
    if (legacyId !== jobId) {
      assert.equal(run(step,{kind:'job',fact:{bus,jobId:legacyId,rank}}).events.length,0);
      assert.equal(busEventForStep(step,bus,payload,{ranks:{[legacyId]:rank}},tables),null);
    }
    assert.equal(busEventForStep(step,bus,payload,{ranks:{[jobId]:'hoc_viec'}},tables),null);
  }
  const anyJob = {kind:'job',fact:{anyJob:true}};
  // A canonical-only v2 ID is not a jobs3 alias, even if it exists in the job table.
  for (const jobId of ['boc_xep','invented'])
    assert.equal(busEventForStep(anyJob,bus,{...BUS_EVENTS[bus].sample,jobId},{},tables),null);
});
test('fact validation is additive, forbids tour fact keys, and checks anyOf branches', () => {
  assert.deepEqual(STEP_KINDS.slice(-6),['job_rank','own','buy','npc_level','quality_streak','v2_bus']);
  for(const kind of STEP_KINDS.filter(kind=>!['job','job_rank','own','buy','npc_level','quality_streak','v2_bus'].includes(kind)))
    assert.equal(validFact(kind,{what:'room'}),false);
  for(const fact of [null,{},[],{anyJob:false},{anyJob:true,jobIds:['giao_hang']},{jobIds:[]},{jobIds:['giao_hang','giao_hang']},{anyJob:true,rank:'bad'},{anyJob:true,players:NaN}])
    assert.equal(validFact('job',fact),false);
  const step={kind:'job',fact:{jobIds:['giao_hang']}};
  const branch={...step,id:'branch',text:{vi:'Việc',en:'Work'}};
  const any={kind:'job',anyOf:[branch,{...branch,id:'other',fact:{jobIds:['chup_anh']}}]};
  assert.equal(validateQuest(quest(any)).ok,true);
  assert.equal(run(any,{kind:'job',fact:{bus:'v2.shift.done',jobId:'taxi'}}).events.length,0);
  assert.equal(run(any,{kind:'job',fact:{bus:'v2.shift.done',jobId:'chup_anh'}}).progress.status,'done');
  assert.equal(run({...any,fact:{jobIds:['giao_hang']}},{kind:'job',fact:{bus:'v2.shift.done',jobId:'chup_anh'}}).events.length,0);
  assert.equal(validateQuest(quest({kind:'fact',eventId:'opera',fact:{what:'room'}})).ok,false);
});
test('v2 conditions require explicit true/origin and metadata rejects unsupported effects', () => {
  const q={...quest({kind:'wait'}),requires:{all:[{v2Gate:'ch0_sinh_vien'},{v2Origin:'sinh_vien'}]}};
  assert.equal(eligible(q,{}),false);
  assert.equal(eligible(q,{v2Origin:'sinh_vien',v2Gates:{ch0_sinh_vien:true}}),true);
  assert.equal(eligible(q,{v2Origin:'sinh_vien',v2Gates:{ch0_sinh_vien:1}}),false);
  assert.equal(dialogueNodeAllowed({when:{v2Origin:'dan_chai'}},{v2Origin:'sinh_vien'}),false);
  const v2={source:'G13b',chapter:'ch1',effects:{choice:[{kind:'rel',npc:'n01_linh',delta:10}]}};
  assert.equal(validateQuest({...q,v2}).ok,true);
  for(const bad of [{...v2,unknown:true},{...v2,side:'side'}, {...v2,effects:{choice:[{kind:'money',amount:100}]}},
    {...v2,effects:{choice:[{kind:'rel',npc:'n01_linh',delta:-1}]}}, {...v2,pay:{payMinutes:1,rel:1,giver:'n01_linh'}}])
    assert.equal(validateQuest({...q,v2:bad}).ok,false);
});
test('việc phố quotes use shiftPay and dailyCap with existing decay and no static reward', () => {
  const pay={payMinutes:6},args={rank:'tho',accountAgeMs:0,quality:1,minutesWorkedToday:240,earnedToday:tables.economy.dailyCaps.first};
  assert.equal(taskPay(tables,pay,args),shiftPay(tables.economy,{...args,seconds:360,dailyCap:dailyCap(tables.economy,args.accountAgeMs)}));
  assert.equal(taskPay(tables,{payMinutes:NaN},args),0);
  assert.equal(taskPay(tables,pay,{...args,accountAgeMs:null}),0);
});
test('all story modules remain pure and frozen; legacy quest modules import no v2 module', async () => {
  const dir=new URL('../../js/shared/v2/story/',import.meta.url);
  for(const file of fs.readdirSync(dir)) {
    assert.doesNotMatch(fs.readFileSync(new URL(file,dir),'utf8'),/\b(?:document|window|fetch|localStorage)\b|node:|Date\.now|Math\.random/);
    const api=await import(new URL(file,dir));
    for(const [name,value] of Object.entries(api)) if(value && ['object','function'].includes(typeof value)) assert.ok(Object.isFrozen(value),`${file}:${name}`);
  }
  for(const file of ['quest3.js','quest3_catalog.js']) assert.doesNotMatch(fs.readFileSync(new URL(`../../js/shared/${file}`,import.meta.url),'utf8'),/(?:from\s*|import\s*\(?\s*)['"][^'"]*v2\//);
});
