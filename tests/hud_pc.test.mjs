import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Run the actual dialogue controller with deterministic audio/DOM adapters.
function controller() {
  const nodes=new Map(),handlers=new Map(),audioCalls=[],bodyClasses=new Set();
  const element=id=>{if(!nodes.has(id)){const classes=new Set(id==='dialogue'?['hidden']:[]);nodes.set(id,{textContent:'',classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)},addEventListener:(name,fn)=>handlers.set(id+':'+name,fn),focus(){},setAttribute(){},prepend(){},replaceChildren(){}});}return nodes.get(id);};
  const document={createElement:()=>({setAttribute(){}}),getElementById:element,querySelector:selector=>selector.includes('langPick')?element('langPick'):null,querySelectorAll:()=>[],activeElement:{focus(){}},body:{classList:{add:x=>bodyClasses.add(x),remove:x=>bodyClasses.delete(x)}},addEventListener:(name,fn)=>handlers.set(name,fn)};
  element('dialogue');
  const source=fs.readFileSync('js/ui.js','utf8').replace(/^import .*;\r?\n/gm,'').replace(/export /g,'');
  const context={document,window:{addEventListener(){},dispatchEvent(){}},navigator:{maxTouchPoints:0},lang:'vi',t:()=>'',tx:x=>typeof x==='string'?x:x.vi,setLang(){},emit(){},cdeImage:()=>null,everydayTalk:()=>({vi:'Lời chào',en:'Hello'}),icon:()=>({}),CustomEvent:class{},audio:{setDucking:(...args)=>audioCalls.push(args),stopSpeech:()=>audioCalls.push(['stop']),sfx(){},isMuted:()=>false},performance,console};
  vm.createContext(context);vm.runInContext(source+'; globalThis.api={startDialogue,advanceDialogue,closeDialogue,isDialogueOpen,initUI,hudText};',context);
  context.api.initUI();
  return {...context.api,nodes,handlers,audioCalls,bodyClasses};
}
const npc={data:{id:'test',name:{vi:'Người hàng xóm'},lines:[{vi:'Lời tiếp'}]}};
test('dialogue continuation preserves authored order and completes exactly once',()=>{
  const c=controller();let ended=0;c.startDialogue(npc,()=>ended++);
  assert.equal(c.nodes.get('dlgProgress').textContent,'1/2');assert.equal(c.nodes.get('dlgText').textContent,'Lời chào');
  c.advanceDialogue();assert.equal(c.nodes.get('dlgProgress').textContent,'2/2');assert.equal(c.nodes.get('dlgText').textContent,'Lời tiếp');
  c.advanceDialogue();c.advanceDialogue();assert.equal(ended,1);assert.equal(c.isDialogueOpen(),false);assert.ok(c.audioCalls.some(x=>x[0]===false));
});
test('numbered Leave cancels without completion; Space cannot also jump or double advance',()=>{
  const c=controller();let ended=0;c.startDialogue(npc,()=>ended++);
  const event=code=>({code,target:{closest:()=>null},preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;}});
  const space=event('Space');c.handlers.get('keydown')(space);assert.equal(c.nodes.get('dlgProgress').textContent,'2/2');assert.ok(space.prevented&&space.stopped);
  const leave=event('Digit2');c.handlers.get('keydown')(leave);assert.equal(ended,0);assert.equal(c.isDialogueOpen(),false);assert.equal(c.bodyClasses.has('u3-dialogue-open'),false);
});
test('dialogue buttons stop bubbling and repeated keys do not advance',()=>{
  const c=controller();c.startDialogue(npc);let stopped=false;c.handlers.get('dlgContinue:click')({stopPropagation(){stopped=true;}});
  assert.equal(stopped,true);assert.equal(c.nodes.get('dlgProgress').textContent,'2/2');
  c.handlers.get('keydown')({code:'Space',repeat:true,target:{closest:()=>null}});assert.equal(c.isDialogueOpen(),true);
});
test('legacy HUD emoji are removed while Vietnamese names, numbers and key markup survive',()=>{
  const c=controller();assert.equal(c.hudText('🏍️ <b>E</b> — Đến Quán Hoa · 120 m'),'<b>E</b> — Đến Quán Hoa · 120 m');
});

function hints({desktop=true,blocked=false,safety=false}={}){
  const source=fs.readFileSync('js/ui/game-hud.js','utf8');
  const nodes=new Map(['toast','resident-coach','prompt','map2Turn'].map(id=>{const classes=new Set();return [id,{id,hidden:false,textContent:id,dataset:{hudPriority:id==='toast'&&safety?'100':'20'},classList:{contains:x=>classes.has(x),toggle(x,value){value?classes.add(x):classes.delete(x);}}}];}));
  const c={hintNodes:nodes,matchMedia:()=>({matches:desktop}),document:{getElementById:id=>id==='phone'?{hidden:true}:{classList:{contains:()=>true}},querySelector:()=>blocked,body:{classList:{contains:()=>false}}}};
  vm.createContext(c);vm.runInContext('let hintPending=false;'+source.slice(source.indexOf('  function selectHint(){'),source.indexOf('  function queueHint()'))+';selectHint();',c);
  return [...nodes.values()].filter(n=>!n.inert).map(n=>n.id).sort();
}
test('PC guidance and contextual coach coexist; safety preempts navigation without erasing context',()=>{
  assert.deepEqual(hints(),['map2Turn','resident-coach']);
  assert.deepEqual(hints({safety:true}),['resident-coach','toast']);
  assert.deepEqual(hints({blocked:true,safety:true}),['toast']);
  assert.deepEqual(hints({blocked:true}),[]);
});
test('touch retains one contextual surface and safety priority',()=>{
  assert.deepEqual(hints({desktop:false}),['resident-coach']);
  assert.deepEqual(hints({desktop:false,safety:true}),['toast']);
});
