import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chooseDialogue,validateQuest} from '../js/shared/quest3.js';
import {migrateStory30} from '../js/shared/story30.js';
import {createTutorialSolo} from '../js/quest3_solo_tutorial.js';
const read=n=>JSON.parse(fs.readFileSync(new URL(`../content/dot3q/${n}.json`,import.meta.url),'utf8'));
const quests=read('main').quests,dialogues=read('dialogues').dialogues,npcs=read('npcs').npcs;
test('S30: six locations, stable receipts, no jobs or fetch chain',()=>{
  assert.equal(quests.length,18);
  assert.equal(new Set(quests.filter(q=>q.id.endsWith('.1')).map(q=>npcs.find(n=>n.id===q.giver.npcId).landmarkId)).size,6);
  quests.forEach((q,i)=>{
    assert.deepEqual(validateQuest(q).errors,[]);assert.equal(q.version,30);assert.equal(q.status,'live');
    assert.deepEqual(q.rewards,{});assert.ok(q.steps.every(s=>['talk','choice','photo','goto'].includes(s.kind)));
    assert.deepEqual(q.requires,i?{questDone:quests[i-1].id}:{});
    assert.equal(q.id,`story.${Math.floor(i/3)+1}.${i%3+1}`);
  });
});
test('S30: choices terminate, bilingual bubbles stay short',()=>{
  let total=0;
  for(let chapter=1;chapter<=6;chapter++){
    let chars=0;
    for(const q of quests.filter(q=>q.id.startsWith(`story.${chapter}.`))){
      const d=dialogues.find(d=>d.id===q.dialogueId);assert.ok(d);
      const visit=(id,seen=new Set())=>{
        assert.ok(!seen.has(id));const node=d.nodes.find(n=>n.id===id);assert.ok(node);
        assert.ok(node.options.length>=2&&node.options.length<=3);
        for(const l of ['vi','en']){assert.ok(node.text[l]);assert.ok(node.text[l].length<=200);assert.ok(node.text[l].split(/[.!?]+/).filter(x=>x.trim()).length<=2);}
        for(const o of node.options){assert.ok(o.text.vi&&o.text.en);const r=chooseDialogue(d,id,o.id);assert.ok(r);assert.equal(r.effect,null);if(r.next)visit(r.next,new Set([...seen,id]));}
      };visit(d.entry);
      chars+=d.nodes.reduce((n,x)=>n+x.text.vi.length+x.options.reduce((a,o)=>a+o.text.vi.length,0),0);
    }
    assert.ok(chars<=800,`${chapter}: ${chars}`);total+=chars;
  }
  assert.ok(total<=5000);
});
test('S30: reset unfinished chapter; preserve claimed chapter receipt and other quests',()=>{
  const rows={a:{questId:'story.2.1',version:3,status:'claimed'},b:{questId:'story.2.2',version:3,status:'active'},
    c:{questId:'story.1.3',version:3,status:'claimed'},d:{questId:'story.1.1',version:3,status:'claimed'},
    side:{questId:'daily.1',version:1,status:'active'}};
  const result=migrateStory30(rows);assert.deepEqual(Object.keys(result),['c','d','side']);
  assert.deepEqual(migrateStory30(result),result);assert.equal(Object.keys(rows).length,5);
});
test('S30: importing a legacy backup applies the same upgrade without altering money or starter receipts',()=>{
  const storage=()=>{const data=new Map();return{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};};
  const old=createTutorialSolo({storage:storage()});
  old.save({...old.state,entitlements:['starter_jacket'],quests:{
    complete:{questId:'story.1.3',version:3,status:'claimed'},partial:{questId:'story.2.2',version:3,status:'active'}
  }});
  const current=createTutorialSolo({storage:storage()});assert.equal(current.importSave(old.exportSave()).ok,true);
  assert.deepEqual(Object.keys(current.state.quests),['complete']);
  assert.equal(current.state.wallet,150000);assert.equal(current.state.entitlements.length,4);
  assert.equal(current.state.entitlements.filter(id=>id==='starter_jacket').length,1);assert.equal(current.state.onboarding.finished,true);
  current.importSave(old.exportSave());assert.equal(current.state.entitlements.length,4);
});
