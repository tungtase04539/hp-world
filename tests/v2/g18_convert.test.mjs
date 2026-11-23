import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadTables } from './harness.mjs';
import { convertChapter, convertSide, convertTasks, talkTargets, contentVersion } from '../../js/shared/v2/story/convert.js';
import { NEAR_LANDMARKS } from '../../js/shared/v2/story/places.js';
import { chapterQuestId, sideQuestId, taskQuestId, storyId, assertInjectiveIds } from '../../js/shared/v2/story/ids.js';
import { setV2StoryFlag, v2StoryFlags, V2_FLAG_CHOICES } from '../../js/shared/v2/story/flags.js';
import { LEGACY_SIDE_ARC, chapterClaims } from '../../js/shared/v2/story/side_arcs.js';
import { PASSPORT_IDS, NPC_IDS } from '../../js/shared/quest3_catalog.js';
import { validateQuest, chooseDialogue, dialogueNodeAllowed, advance } from '../../js/shared/quest3.js';
import { pinStoryDialogues, storyIntent } from '../../js/shared/story3.js';
import { createQuest3Engine, loadQuest3Content } from '../../server/src/game/quest3_engine.js';

const root = new URL('../../', import.meta.url);
const read = path => JSON.parse(fs.readFileSync(new URL(path, root), 'utf8'));
const manifest = read('content/v2/origin/story_files.json');
const tables = { ...loadTables(), npc_index: read('content/v2/npc_index.json'), origins: read('content/v2/origin/origins.json') };
const chapters = manifest.chapters.map(read), sides = manifest.sides.map(read), tasks = manifest.tasks.map(read);
const conversions = [...chapters.map(file => [file,convertChapter]),...sides.map(file => [file,convertSide]),...tasks.map(file => [file,convertTasks])]
  .map(([file,convert])=>({file,convert,...convert(file,tables)}));
const quests = conversions.flatMap(c=>c.quests), dialogues = conversions.flatMap(c=>c.dialogues);
function* objects(value) {
  if(Array.isArray(value)) { for(const item of value) yield* objects(item); }
  else if(value && typeof value==='object') { yield value; for(const item of Object.values(value)) yield* objects(item); }
}
const rawLines = file => [...objects(file)].filter(row=>row.id && typeof row.vi==='string' && typeof row.en==='string');
const allSteps = q => q.steps.flatMap(step=>[step,...(step.anyOf??[])]);
const closed = q => q.steps.flatMap(step=>{
  const reasons=[];
  const branches=step.anyOf??[step];
  if(branches.every(branch=>branch.target?.npcId && !NPC_IDS.includes(branch.target.npcId))) reasons.push('G12 NPC point');
  if(branches.some(branch=>branch.target?.serviceId?.startsWith('v2.unmapped.'))) reasons.push('G12/D7 named place');
  if(step.kind==='choice' && !NPC_IDS.includes(q.giver.npcId)) reasons.push('G12 giver point');
  if(step.kind==='photo') reasons.push('G16 photo evidence');
  if(step.kind==='own' && !['rented_room','shop_helper'].includes(step.fact.what)) reasons.push(step.fact.what==='room'?'G7 room':'G8 ownership');
  if(step.kind==='job' && step.fact.players) reasons.push('G2/G3 group evidence');
  if(step.kind==='v2_bus') reasons.push(step.fact.bus==='none'?({fish:'G6 fishing',ride:'G5/G15 ride',gift:'G12 gift',event:'G15 street help'}[step.fact.from]):'G16 confirmation');
  return reasons.length?[{quest:q.id,step:step.id,kind:step.kind,reasons}]:[];
});

test('all 12 chapters, 40 sides and 8 task files validate and reload in the real quest3 engine', async () => {
  assert.equal(chapters.length,12);assert.equal(sides.length,40);assert.equal(tasks.length,8);
  assert.equal(tasks.flatMap(file=>file.templates).length,60);
  for(const q of quests) {
    assert.deepEqual(validateQuest(q),{ok:true,errors:[]},q.id);
    assert.ok(q.steps.reduce((n,s)=>n+(s.count??1),0)<=512,q.id);
  }
  const content=await loadQuest3Content();
  for(const kind of ['main','side','daily']) content[kind].quests.push(...quests.filter(q=>q.kind===kind));
  content.dialogues.dialogues.push(...dialogues);
  assert.doesNotThrow(()=>createQuest3Engine({store:{},content}));
  for(const c of conversions.filter(c=>c.file.chapter!==undefined)) {
    const blockers=c.quests.flatMap(closed);
    console.log(`${c.file.id}: ${blockers.length} fail-closed steps`);
  }
});
test('every authored line and reply occurs exactly once, preserving both languages and order on every branch', () => {
  for(const c of conversions) {
    const expected=rawLines(c.file), nodes=c.dialogues.flatMap(d=>d.nodes);
    for(const line of expected) {
      const matches=nodes.filter(node=>node.id===line.id.toLowerCase());
      assert.equal(matches.length,1,line.id);
      assert.deepEqual(matches[0].text,{vi:line.vi,en:line.en},line.id);
    }
  }
  function authored(beats,origin,flags,pick) {
    return beats.flatMap(beat=>{
      if(beat.type==='line')return [beat.line.id.toLowerCase()];
      if(beat.type==='choice') {
        const option=beat.options[pick%beat.options.length];
        for(const effect of option.effects??[])if(effect.kind==='flag')Object.assign(flags,setV2StoryFlag(flags,effect.id));
        return option.reply?[option.reply.id.toLowerCase()]:[];
      }
      if(beat.type==='if')return authored(flags[beat.flag]===true?beat.then:beat.else??[],origin,flags,pick);
      if(beat.type==='by_origin')return authored(beat.variants[origin]??[],origin,flags,pick);
      return [];
    });
  }
  for(const origin of tables.economy.origins.map(row=>row.id)) for(const pick of [0,1]) {
    let flags={};
    for(const c of conversions.filter(c=>c.file.scenes && (!c.file.origin||c.file.origin===origin))) {
      const authoredFlags={...flags};
      const expected=c.file.scenes.flatMap(scene=>authored(scene.beats,origin,authoredFlags,pick));
      const lineIds=new Set(rawLines(c.file).map(line=>line.id.toLowerCase())),seen=[];
      for(const q of c.quests)for(const step of q.steps.filter(s=>s.dialogueId)) {
        const d=c.dialogues.find(d=>d.id===step.dialogueId);let id=d.entry,visits=0;
        while(id) {
          assert.ok(++visits<=d.nodes.length+1,'acyclic dialogue');
          const node=d.nodes.find(n=>n.id===id),ctx={state:{v2Origin:origin,flags}};
          if(!dialogueNodeAllowed(node,ctx.state)){id=node.options[0]?.next??null;continue;}
          if(lineIds.has(id))seen.push(id);
          const choice=node.options[node.options.length>1?pick%node.options.length:0];
          const result=chooseDialogue(d,id,choice.id,ctx);assert.ok(result);
          if(result.effect?.type==='setLocalFlag')flags=setV2StoryFlag(flags,result.effect.value,[d]);
          id=result.next;
        }
      }
      assert.deepEqual(seen,expected,`${c.file.id}:${origin}:${pick}`);
    }
  }
});
test('all flags set by their authored option; exclusive flags merge only from v2 story and side progress', () => {
  const index=read('content/v2/story/story_index.json');
  const grouped={};
  for(const flag of index.flags) {
    const option=dialogues.flatMap(d=>d.nodes.flatMap(n=>n.options)).find(option=>option.id===flag.setIn.toLowerCase());
    assert.deepEqual(option.effect,{type:'setLocalFlag',value:flag.id});
    (grouped[flag.setIn.slice(0,flag.setIn.lastIndexOf('.'))]??=[]).push(flag.id);
  }
  assert.deepEqual(V2_FLAG_CHOICES,Object.values(grouped));
  for(const [first,second] of V2_FLAG_CHOICES) {
    assert.deepEqual(setV2StoryFlag({[first]:true},second),{[first]:false,[second]:true});
    const flags=v2StoryFlags([{questId:'v2story.first',choices:{flags:{[first]:true}}},{questId:'v2side.later',choices:{flags:{[second]:true}}},
      {questId:'story.1.1',choices:{flags:{legacy:true}}},{questId:'v2vp.vp_k1_01',choices:{flags:{daily:true}}}]);
    assert.deepEqual(flags,{[first]:false,[second]:true});
  }
  const d=dialogues.find(d=>d.nodes.some(n=>n.options.some(o=>o.effect?.type==='setLocalFlag')));
  const node=d.nodes.find(n=>n.options.length>1),[a,b]=node.options;
  assert.deepEqual(v2StoryFlags([{questId:'v2story.sample',choices:{flags:{[a.effect.value]:true,[b.effect.value]:true},
    dialogueDefinition:d,dialogue:{selected:[{nodeId:node.id,optionId:b.id}]}}}]),{[a.effect.value]:false,[b.effect.value]:true});
});
test('conversion is deterministic, immutable, injective after lowercase, and versions are UTF-8 FNV-1a', () => {
  const pattern=/^[a-z0-9_.]{1,96}$/;
  const ids=[...quests.flatMap(q=>[q.id,...allSteps(q).map(s=>s.id)]),...dialogues.flatMap(d=>[d.id,...d.nodes.flatMap(n=>[n.id,...n.options.map(o=>o.id)])])];
  assert.equal(new Set(ids).size,ids.length);for(const id of ids)assert.match(id,pattern);
  assert.equal(assertInjectiveIds(ids),true);
  assert.throws(()=>assertInjectiveIds(['vp_K1_01','vp_k1_01']),/duplicate_story_id/);
  assert.throws(()=>storyId('bad-id'),/invalid_story_id/);
  for(const c of conversions) {
    const before=JSON.stringify(c.file),again=c.convert(c.file,tables);
    assert.deepEqual(again,{quests:c.quests,dialogues:c.dialogues});assert.equal(JSON.stringify(c.file),before);
    assert.ok(Object.isFrozen(again.quests));
  }
  for(const value of [...quests,...dialogues]) {
    const {version,...body}=value;let hash=2166136261;
    for(const byte of Buffer.from(JSON.stringify(body),'utf8'))hash=Math.imul(hash^byte,16777619)>>>0;
    assert.equal(version,1+hash%999999);assert.equal(contentVersion(value),version);
  }
  const changed=structuredClone(chapters[0]);changed.scenes[0].title.vi+='!';
  assert.notEqual(convertChapter(changed,tables).quests[0].version,convertChapter(chapters[0],tables).quests[0].version);
});
test('targets use only real landmark names or closed semantic targets; NPC aliases honor legacyRefs.kind', () => {
  const near=[...new Set(conversions.flatMap(c=>[...objects(c.file)].filter(row=>row.near).map(row=>row.near)))].sort();
  assert.equal(near.length,25);assert.deepEqual(Object.keys(NEAR_LANDMARKS).sort(),near);
  const legacyRadii=new Set([...objects(read('content/dot3q/main.json'))].filter(row=>row.radiusM).map(row=>row.radiusM));
  for(const q of quests)for(const s of allSteps(q)) {
    if(s.target)assert.ok(legacyRadii.has(s.target.radiusM),'retain the existing story interaction distance');
    if(s.target?.landmarkId)assert.ok(PASSPORT_IDS.includes(s.target.landmarkId),s.id);
    if(s.kind==='talk')assert.ok(NPC_IDS.includes(s.target?.npcId)||/^npc\.n\d{2}_[a-z0-9_]+$/.test(s.target?.npcId)||s.anyOf,s.id);
    if(s.kind==='photo')assert.deepEqual(s.when,{v2Gate:'g18.evidence.photo'});
  }
  assert.deepEqual(talkTargets(tables,'n01_linh'),['linh_sang','linh_toi']);
  assert.deepEqual(talkTargets(tables,'n10_bac_tu'),['npc.n10_bac_tu']);
  assert.deepEqual(talkTargets(tables,'n40_ba_nam'),['npc.n40_ba_nam']);
  const npc=read('content/v2/npc/n08_minh.json');
  assert.deepEqual(talkTargets({npcs:[npc]},'n08_minh'),['tour_minh']);
  assert.deepEqual(talkTargets({},'n80_khoa'),['npc.n80_khoa']);
  for(const near of ['sông Tam Bạc','cổng cảng','Hoàng Văn Thụ','Cảng Hoàng Diệu'])assert.equal(NEAR_LANDMARKS[near],null);
});
test('chapter/side chains and task hours/metadata retain source semantics without granting money', () => {
  for(const c of conversions) {
    if(c.file.scenes)for(const [i,q]of c.quests.entries()) {
      const prefix=c.file.chapter!==undefined?chapterQuestId:sideQuestId;
      assert.equal(q.id,prefix(c.file.scenes[i].id));
      if(i)assert.deepEqual(q.requires,{questDone:c.quests[i-1].id});
      else assert.deepEqual(q.requires,c.file.origin?{all:[{v2Gate:c.file.id},{v2Origin:c.file.origin}]}:{v2Gate:c.file.id});
      assert.equal(q.repeat.mode,'once');
    }
    else for(const [i,q]of c.quests.entries()) {
      const task=c.file.templates[i];assert.equal(q.id,taskQuestId(task.id));
      assert.deepEqual(q.requires,{hourRange:[task.hours.from,task.hours.to]});
      assert.equal(q.repeat.mode,'daily');assert.equal(q.v2.pay.payMinutes,task.payMinutes);
      assert.equal(q.v2.pay.rel,task.rel);assert.equal(q.v2.pay.giver,task.giver);
    }
    for(const q of c.quests)assert.deepEqual(q.rewards,{});
    const stored=Object.assign({},...c.quests.map(q=>q.v2.effects));
    for(const choice of [...objects(c.file)].filter(row=>row.type==='choice'))for(const option of choice.options)
      if(option.effects?.length)assert.deepEqual(stored[option.id.toLowerCase()],option.effects);
    if(c.file.reward?.effects?.length)assert.ok(Object.values(c.quests.at(-1).v2.effects).some(effects=>JSON.stringify(effects)===JSON.stringify(c.file.reward.effects)));
  }
});
test('existing pinning and storyIntent resolve converted dialogue steps without repeating a segment', () => {
  const c=conversions[0],q=c.quests[0];
  assert.equal(Object.keys(pinStoryDialogues(q,c.dialogues)).length,new Set(q.steps.map(s=>s.dialogueId).filter(Boolean)).size);
  for(const step of q.steps.filter(s=>s.dialogueId)) {
    let p={questId:q.id,version:q.version,status:'active',stepId:step.id,choices:{dialogueDefinitions:pinStoryDialogues(q,c.dialogues)}};
    const ctx={state:{v2Origin:c.file.origin,flags:{}},serverAt:1000};
    const opened=storyIntent(q,p,{kind:step.kind},c.dialogues,ctx);assert.ok(opened?.dialogueOnly);
    p.choices=opened.choices;let visited=0;
    while(p.choices.dialogue.nodeId) {
      assert.ok(++visited<200);
      const d=p.choices.dialogueDefinition,n=d.nodes.find(n=>n.id===p.choices.dialogue.nodeId);
      const result=storyIntent(q,p,{kind:'choice',optionId:n.options[0].id},c.dialogues,{...ctx,state:{...ctx.state,flags:p.choices.flags}});
      assert.ok(result);p.choices=result.choices;
    }
  }
});
test('static file manifest matches G13 directories; legacy arc and talent claims preserve old milestones', () => {
  const list=(dir,pattern)=>fs.readdirSync(new URL(dir,root)).filter(name=>pattern.test(name)).map(name=>`${dir}${name}`).sort();
  assert.deepEqual(manifest.chapters,read('content/v2/story/story_index.json').chapters.map(row=>row.file));
  assert.deepEqual([...manifest.chapters].sort(),list('content/v2/story/',/^ch.*\.json$/));
  assert.deepEqual(manifest.sides,list('content/v2/side/',/^s_n\d.*\.json$/));
  assert.deepEqual(manifest.tasks,list('content/v2/tasks/',/^viec_pho_K\d\.json$/));
  assert.equal(LEGACY_SIDE_ARC.id,'s_tuan_dau_linh');
  assert.deepEqual(LEGACY_SIDE_ARC.quests,read('content/dot3q/main.json').quests.map(q=>q.id));
  for(const [i,claim]of chapterClaims(chapters).entries()) {
    const chapter=chapters[i];assert.equal(claim.lastQuestId,chapterQuestId(chapter.scenes.at(-1).id));
    assert.equal(claim.milestone,`${claim.lastQuestId}.claimed`);assert.deepEqual(claim.talentBranch,chapter.unlocks.talentBranch);
    assert.equal(claim.legacyMilestone,chapter.chapter?`story.${chapter.chapter}.3.claimed`:null);
  }
});
