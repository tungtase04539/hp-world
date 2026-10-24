import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { calendarEligible, CONTENT4_COSMETICS, hasStoryDeskNotes } from '../js/shared/content4.js';
import { eligible, validateQuest, REWARD_ENTITLEMENTS, STARTER_ITEMS } from '../js/shared/quest3.js';
import { storyIntent, storyPlayable } from '../js/shared/story3.js';
import { createQuest3Solo } from '../js/quest3_solo.js';
const read = n => JSON.parse(fs.readFileSync(new URL(`../content/dot3q/${n}.json`,import.meta.url),'utf8'));
const live = q => ({ ...structuredClone(q), status:'live' });
const start = read('season').event.startAt;

test('D4 story menu routes supported content while preserving the existing job/legacy adapters',()=>{
  assert.ok(read('main').quests.every(storyPlayable));assert.ok(read('daily').quests.every(storyPlayable));
  assert.equal(storyPlayable(read('jobs').quests[0]),false);
  assert.equal(storyPlayable(read('collections').quests.find(q=>q.id==='collection.paper_lamps')),false);
});

test('D4 catalog has original reviewed scenes, neighborhood stories and two routes per daily',()=>{
  const main=read('main').quests, side=read('side').quests, daily=read('daily').quests, weekly=read('weekly').quests;
  assert.equal(main.length,18);assert.ok(side.length>=12);assert.ok(daily.length>=30);assert.ok(weekly.length>=8);
  const neighborhoods=read('d4').neighborhoods;
  assert.equal(new Set(neighborhoods.map(n=>n.name)).size,12);
  for(const n of neighborhoods) assert.ok(side.some(q=>q.neighborhood===n.name));
  for(const q of [...main,...side,...daily,...weekly,...read('season').quests,...read('collections').quests]){assert.equal(q.status,'reviewed');assert.deepEqual(validateQuest(q).errors,[],q.id);}
  for(const q of daily){assert.ok(q.pacing.maxMinutes<=8);assert.ok(q.steps.some(s=>new Set(s.anyOf?.map(b=>b.kind)).size>=2));}
  assert.equal(new Set(daily.map(q=>q.title.vi.split(' · ')[0])).size,30,'thirty distinct errands, not renamed copies of a few templates');
  assert.equal(read('collections').quests.filter(q=>q.kind==='achievement').length,30);
  assert.equal(read('collections').quests.filter(q=>q.id.startsWith('checkin.')).length,7);
  assert.equal(STARTER_ITEMS.length,4,'cosmetics must not leak into skipAll starter grant');
  assert.ok(CONTENT4_COSMETICS.every(id=>REWARD_ENTITLEMENTS.includes(id)));
});

test('D4 all thirty daily errands support both board visits and an actual desk conversation',()=>{
  const dialogues=read('dialogues').dialogues;
  for(const raw of read('daily').quests)for(const kind of ['goto','talk']){
    const q=live(raw),solo=createQuest3Solo({now:()=>start});
    const ctx={gameHour:2,position:{x:0,z:0},npcOpen:()=>false,presence:{verify:()=>true},dialogues};
    assert.equal(solo.startQuest(q,ctx).ok,true,q.id);
    assert.equal(solo.performStory(q,{kind,optionId:kind==='goto'?'branch.walk':'branch.ask'},ctx).ok,true,q.id);
    if(kind==='talk'){
      assert.equal(Object.values(solo.state.quests)[0].status,'active','asking must present the NPC answer before finishing');
      assert.equal(solo.performStory(q,{kind:'choice',optionId:'thanks'},ctx).ok,true,q.id);
    }
    assert.equal(Object.values(solo.state.quests)[0].status,'done',q.id);
    assert.equal(solo.claimQuest(q).ok,true);assert.equal(solo.state.wallet,151500);
    assert.equal(solo.claimQuest(q).ok,false);assert.equal(solo.state.wallet,151500);
  }
});

test('D4 event is open from the first instant through fourteen days, never after end',()=>{
  const q=live(read('season').quests[0]);
  for(const offset of [0,1,13*86400000,14*86400000-1]) assert.equal(eligible(q,{age:18},{gameHour:3,utcMs:start+offset}),true);
  for(const t of [start-1,start+14*86400000]) assert.equal(eligible(q,{age:18},{gameHour:3,utcMs:t}),false);
  assert.equal(calendarEligible(q.calendar,undefined),false,'no client-supplied clock fallback');
  const days=read('collections').quests.filter(q=>q.id.startsWith('checkin.'));
  for(let d=0;d<21;d++) assert.deepEqual(days.filter(q=>calendarEligible(q.calendar,start+d*86400000)).map(q=>q.calendar.dayIndex),[d%7]);
  assert.equal(calendarEligible(days[0].calendar,start+86400000-1),true);
  assert.equal(calendarEligible(days[0].calendar,start+86400000),false,'reset at VN midnight');
});

test('D4 wait cap uses saved step-entry authority time and survives reload',()=>{
  const raw=live(read('main').quests.find(q=>q.id==='story.3.2'));
  const wait=raw.steps.find(s=>s.kind==='wait');
  const q={...raw,requires:{},steps:[wait]};
  const p={questId:q.id,stepId:wait.id,status:'active',choices:{stepStartedAt:start}};
  const context=t=>({state:{age:18},now:{gameHour:10,utcMs:t},serverAt:t});
  assert.equal(storyIntent(q,p,{kind:'wait'},[],context(start+119999)),null);
  assert.equal(storyIntent(q,JSON.parse(JSON.stringify(p)),{kind:'wait'},[],context(start+120000)).boundedWait,true);
  assert.equal(storyIntent(q,p,{kind:'wait',optionId:'skip_wait'},[],context(start)).skipWait,true);
  assert.equal(validateQuest({...q,steps:[{...wait,maxWaitS:181}]}).ok,false);
});

test('R4 pinned snapshots keep desk notes and a three minute clock-only wait cap',()=>{
  const q=live(read('main').quests.find(q=>q.id==='story.3.2'));
  q.version=1;delete q.deskFallback;q.requires={};
  const wait=q.steps.find(s=>s.kind==='wait');delete wait.maxWaitS;wait.skippable=false;
  q.steps=[wait];
  const p={questId:q.id,stepId:wait.id,status:'active',choices:{},updatedAt:new Date(start).toISOString()};
  const context=t=>({state:{age:12,features:{}},now:{gameHour:10,utcMs:t},serverAt:t});
  assert.equal(hasStoryDeskNotes(q),true);
  assert.equal(hasStoryDeskNotes({...q,dialogueId:undefined}),false);
  assert.equal(storyIntent(q,p,{kind:'wait'},[],context(start+179999)),null);
  assert.equal(storyIntent(q,p,{kind:'wait'},[],context(start+180000)).boundedWait,true);
  wait.when={...wait.when,ageGate:16};
  assert.equal(storyIntent(q,p,{kind:'wait'},[],context(start+180000)),null,'clock cap cannot bypass an age gate');
  const opening=live(read('main').quests[0]);opening.version=1;delete opening.deskFallback;opening.requires={};
  const solo=createQuest3Solo({now:()=>start});
  const ctx={gameHour:2,position:{x:0,z:0},npcOpen:()=>false,presence:{verify:()=>true},dialogues:read('dialogues').dialogues};
  assert.equal(solo.startQuest(opening,ctx).ok,true);
  assert.equal(solo.performStory(opening,{kind:'talk'},ctx).ok,true);
  assert.equal(Object.values(solo.state.quests)[0].choices.definition.deskFallback,undefined,'retain the pinned definition');
});

test('D4 solo calendar, distance evidence, claim once and cosmetic persist together',()=>{
  let time=start;const storage=new Map();const make=()=>createQuest3Solo({now:()=>time,storage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}});
  let solo=make();const q=live(read('season').quests[0]);
  const ctx={gameHour:2,position:{x:0,z:0},npcOpen:()=>false,presence:{verify:()=>true}};
  assert.equal(solo.startQuest(q,ctx).ok,true);
  assert.equal(solo.performStory(q,{kind:'photo',optionId:'read_board'},{...ctx,presence:{verify:()=>false}}).ok,false);
  assert.equal(solo.performStory(q,{kind:'photo',optionId:'read_board'},ctx).ok,true);
  solo=make();assert.equal(solo.performStory(q,{kind:'talk'},ctx).ok,true,'written desk note works outside shift');
  assert.equal(solo.claimQuest(q).ok,true);assert.equal(solo.claimQuest(q).ok,false);
  assert.deepEqual(make().state.entitlements,['d4_frame_leaf']);
  const next=live(read('season').quests[1]);time=start+14*86400000;
  assert.equal(make().startQuest(next,ctx).ok,false);
});
