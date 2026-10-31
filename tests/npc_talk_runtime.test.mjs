import test from 'node:test';
import assert from 'node:assert/strict';
import { on, emit } from '../js/gamehooks.js';
import { setNpcTalkContext, everydayTalk } from '../js/npc_talk_runtime.js';

test('runtime reads context only on speech events and wardrobe signal becomes a fact', () => {
  let calls=0;
  setNpcTalkContext(() => { calls++; return {weather:'rain'}; });
  assert.equal(calls,0);
  const line=everydayTalk('shop_clerk','shop:one');
  assert.equal(calls,1);
  assert.ok(line.vi && line.en);
  emit('npcTalkOutfitChanged');
  let seen=false;
  for(let i=0;i<500;i++) if(everydayTalk('mall_clerk','mall:one').when.newOutfit)seen=true;
  assert.ok(seen);
  emit('npcTalkOutfitChanged',false);
  for(let i=0;i<100;i++) assert.ok(!everydayTalk('mall_clerk','mall:one').when.newOutfit);
});

test('dialogue adds a social line, keeps original story lines, language and completion action', async () => {
  const elements=new Map();
  const element=()=>({
    childNodes:[],
    get children(){return this.childNodes.filter(n=>typeof n!=='string');},
    get textContent(){return this.childNodes.map(n=>typeof n==='string'?n:n.textContent).join('');},
    set textContent(value){this.childNodes=value==null||value===''?[]:[String(value)];},
    classList:{hidden:true,add(){this.hidden=true;},remove(){this.hidden=false;},contains(){return this.hidden;}},
    append(...nodes){this.childNodes.push(...nodes);},
    prepend(...nodes){this.childNodes.unshift(...nodes);},
    setAttribute(){},focus(){},
  });
  globalThis.document={
    body:element(),createElement:element,
    getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id);},
    querySelector:()=>null,querySelectorAll:()=>[],documentElement:{lang:'vi'},
  };
  globalThis.window={dispatchEvent(){}};
  globalThis.CustomEvent=class { constructor(type,init){this.type=type;Object.assign(this,init);} };
  const ui=await import('../js/ui.js');
  const {setLang}=await import('../js/i18n.js');
  const lines=[{vi:'Mời bạn xem món nhé.',en:'Please look at the menu.',clip:'test_story'}];
  const npc={data:{id:'coba',name:{vi:'Quán nhỏ',en:'Small stall'},lines,action:'minigame'},rig:{group:{position:{y:2}}}};
  let completed=null,voices=[];
  const off=on('npcVoice',detail=>voices.push(detail));
  ui.startDialogue(npc,n=>{completed=n;});
  assert.equal(ui.isDialogueOpen(),true);
  const progress=elements.get('dlgProgress');
  assert.equal(progress.textContent,'1/2');
  assert.equal(progress.children.length,1);
  assert.deepEqual(progress.children[0].children.map(dot=>dot.className),['is-current','']);
  assert.notEqual(elements.get('dlgText').textContent,lines[0].vi);
  assert.equal(voices.length,0,'unrecorded social line must never play an unrelated clip');
  assert.equal(npc.data.lines,lines);
  setLang('en');
  ui.advanceDialogue();
  assert.equal(progress.textContent,'2/2');
  assert.equal(progress.children.length,1,'updating text clears the previous progress dots');
  assert.deepEqual(progress.children[0].children.map(dot=>dot.className),['is-done','is-current']);
  assert.equal(elements.get('dlgText').textContent,lines[0].en);
  assert.equal(voices[0].line,0,'original story audio index is preserved');
  assert.equal(completed,null);
  ui.advanceDialogue();
  assert.equal(ui.isDialogueOpen(),false);
  assert.equal(completed,npc);
  assert.equal(npc.data.action,'minigame');
  off();setLang('vi');
});
