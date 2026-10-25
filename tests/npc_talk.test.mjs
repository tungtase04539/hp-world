import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TALK_ROLES, STORY_ROLES, YOUNG_TALK } from '../js/npc_talk_data.js';
import { createTalkSelector, vietnamPeriod, talkWeather, matchesTalk } from '../js/npc_talk.js';

const at = hour => Date.UTC(2026, 9, 25, hour - 7);
test('all 40 N4 roles, all story bindings and six extra roles have >=25 bilingual lines', () => {
  const catalog = JSON.parse(fs.readFileSync('content/npc4/expand.json', 'utf8'));
  for (const role of catalog.roles) assert.ok(TALK_ROLES[role.id]?.length >= 25, role.id);
  assert.deepEqual(STORY_ROLES, catalog.storyRole);
  for (const role of ['chess_elder','angler','shop_clerk','mall_clerk','restaurant_server','exerciser']) assert.ok(TALK_ROLES[role].length >= 25);
  for (const [role, lines] of Object.entries(TALK_ROLES)) {
    assert.equal(new Set(lines.map(l => l.id)).size, lines.length, role);
    assert.equal(new Set(lines.map(l => l.vi)).size, lines.length, role);
    assert.ok(lines.every(l => l.vi && l.en && Object.isFrozen(l)));
  }
});
test('Vietnam periods cross UTC day boundary and do not use machine local timezone', () => {
  for (const [h, period] of [[0,'late'],[4,'late'],[5,'morning'],[10,'morning'],[11,'noon'],[13,'noon'],[14,'afternoon'],[17,'afternoon'],[18,'evening'],[21,'evening'],[22,'late'],[23,'late']]) assert.equal(vietnamPeriod(at(h)), period);
});
test('weather respects rain priority, wind and daylight', () => {
  assert.equal(talkWeather({state:'showers',wind:.9},'noon'),'rain');
  assert.equal(talkWeather({state:'cloudy',wind:.6},'morning'),'wind');
  assert.equal(talkWeather({state:'clear'},'late'),undefined);
  assert.equal(talkWeather({state:'clear'},'noon'),'sunny');
  assert.equal(talkWeather('cold','morning'),'wind');
  assert.equal(talkWeather(undefined,'morning'),undefined);
});
test('all facts must match, missing facts cannot claim acquaintance or an active quest', () => {
  assert.equal(matchesTalk({when:{sameCohort:true}},{}),false);
  assert.equal(matchesTalk({when:{newOutfit:true,riding:true}},{newOutfit:true}),false);
  assert.equal(matchesTalk({when:{quest:'active'}},{quest:true}),false);
  assert.equal(matchesTalk({when:{quest:'active'}},{quest:'story.1.1'}),true);
  assert.equal(matchesTalk({when:{quest:'flowers'}},{quest:'photo'}),false);
});
test('selection only returns conditions that hold across roles, hours, weather and context', () => {
  let seed = 123;
  const random = () => ((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 2**32);
  const choose = createTalkSelector({random});
  for (const role of Object.keys(TALK_ROLES)) for (const h of [2,8,12,16,20]) for (const state of ['clear','showers','cold','cloudy']) {
    const context = {now:at(h),weather:{state},quest:'flowers',newPlayer:true,riding:true,newOutfit:true,sameCohort:true};
    const line = choose(role, role, context);
    assert.ok(matchesTalk(line,{...context,period:vietnamPeriod(at(h)),weather:talkWeather(context.weather,vietnamPeriod(at(h)))}),line.id);
    assert.equal(line.textOnly,true);
    assert.equal(line.clip,undefined);
  }
});
test('no adjacent repeats with constant randomness, changing roles/conditions and bounded history', () => {
  const choose = createTalkSelector({random:() => 0,maxSpeakers:2});
  let previous;
  for (let i=0;i<500;i++) {
    const line = choose(i%2 ? '01':'35',`npc:${i%5}`,{now:at(i%24),weather:'rain'});
    assert.notEqual(line.vi,previous); previous=line.vi;
  }
  const stable = createTalkSelector({random:()=>0});
  let last;
  for (let i=0;i<100;i++) { const line=stable('guide','guide',{now:at(8)});assert.notEqual(line.id,last);last=line.id; }
});
test('context-specific quest text is reachable and unrelated quest text excluded', () => {
  for (const quest of ['flowers','photo','cooking','explore']) {
    let seed=47;
    const choose = createTalkSelector({random:()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)});
    let found=false;
    for(let i=0;i<100;i++) { const line=choose('31','guide',{now:at(8),quest}); if(line.when.quest===quest)found=true; }
    assert.ok(found, quest);
  }
});
test('young slang requires explicit age, allowed role, enabled flag and casual scene; expires at review', () => {
  const context={now:at(16),npcAge:21,slangEnabled:true};
  const collect = (role, overrides={}) => {
    const choose=createTalkSelector({random:()=> .999});
    return Array.from({length:200},()=>choose(role,'young',{...context,...overrides}));
  };
  assert.ok(collect('35').some(l=>l.slang));
  for(const overrides of [{npcAge:undefined},{npcAge:14},{slangEnabled:false},{important:true},{newPlayer:true},{quest:'flowers'},{riding:true},{now:Date.UTC(2027,3,24)}]) assert.ok(collect('35',overrides).every(l=>!l.slang));
  for(const role of ['33','31','01','chess_elder']) assert.ok(collect(role).every(l=>!l.slang));
});
test('unknown role falls back safely and bad random values stay in bounds', () => {
  for(const value of [NaN,Infinity,-1,1,10]) for(const role of ['unknown','__proto__','toString']) {
    const line=createTalkSelector({random:()=>value})(role,'npc',{now:at(8)});
    assert.ok(line.vi && line.en);
  }
});
test('Vietnamese accent lint: NFC, no mojibake, controls, replacement chars or long lines', () => {
  const lines=[...Object.values(TALK_ROLES).flat(),...YOUNG_TALK];
  for(const line of lines) for(const key of ['vi','en','standardVi','standardEn']) {
    const text=line[key]; if(!text)continue;
    assert.equal(text,text.normalize('NFC'),`${line.id} ${key}: NFC`);
    assert.ok(!/[\uFFFD\u0000-\u001f]|Ã|Â|Ä|á»|áº/.test(text),`${line.id} ${key}: corrupt text`);
    assert.ok(text.length<=120,`${line.id} ${key}: too long`);
    if(key==='vi'||key==='standardVi') assert.match(text,/[ăâđêôơưàáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵấầẩẫậắằẳẵặếềểễệốồổỗộớờởỡợứừửữự]/iu);
  }
});
