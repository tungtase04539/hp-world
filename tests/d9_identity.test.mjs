import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reminderState,economicMilestone,saveCharacter} from '../js/ui/save-character.js';
import {entryName} from '../js/shared/entry-name.js';
test('D9 reminder: ten minutes, first economy event, snooze and linked suppression',()=>{
  const s={elapsed:599,milestone:false,linked:false}; assert.equal(reminderState(s,0),false);
  assert.equal(reminderState({...s,elapsed:600},0),true);
  assert.equal(reminderState({...s,milestone:true},0),true);
  assert.equal(reminderState({...s,milestone:true,snoozeUntil:600000},1),false);
  assert.equal(reminderState({...s,milestone:true,snoozeUntil:600000},600000),true);
  assert.equal(reminderState({...s,elapsed:900,linked:true},900000),false);
  assert.equal(economicMilestone({wallet:{balance_version:0}}),false);
  assert.equal(economicMilestone({wallet:{balance_version:1}}),false); // initial start_money is not a wage
  assert.equal(economicMilestone({wallet:{balance_version:2}}),true);
  assert.equal(economicMilestone({jobs:[{level:1,xp:1}]}),true);
  assert.equal(economicMilestone({jobs:[{level:2}]}),true);
});
test('D9 name moderation includes famous-name impersonation and existing filter',()=>{
  for(const name of ['Sơn Tùng MTP','HoChiMinh','Lionel Messi','admin','a'])assert.equal(entryName(name).ok,false,name);
  assert.equal(entryName('KhachBien').ok,true);
});

test('rendered guest reminder waits for its trigger and respects snooze',async()=>{
  const prior=Object.getOwnPropertyDescriptor(globalThis,'document');
  const node=()=>({children:[],hidden:false,style:{},classList:{add(){},remove(){}},setAttribute(){},append(...items){this.children.push(...items);},remove(){}});
  const body=node();
  Object.defineProperty(globalThis,'document',{configurable:true,value:{body,documentElement:{lang:'vi'},createElement:node,createElementNS:node}});
  let reminder;
  try{
    reminder=saveCharacter({identityOptions:async()=>({ok:true,body:{enabled:true}}),exchangeIdentity:async()=>({ok:true,googleLinked:false})},{getClient:async()=>({auth:{getSession:async()=>({data:{session:{access_token:'fixture'}}})}})});
    const root=body.children[0];
    reminder.tick(1);await new Promise(setImmediate);reminder.tick(0);
    assert.equal(root.hidden,true,'a fresh guest must keep the play area clear');
    for(let i=1;i<600;i++)reminder.tick(1);
    assert.equal(root.hidden,false,'ten minutes exposes the reminder');
    root.children[2].onclick();reminder.tick(1);
    assert.equal(root.hidden,true,'snooze survives the next frame');
    reminder.destroy();
    reminder=saveCharacter({identityOptions:async()=>({ok:true,body:{enabled:true}}),exchangeIdentity:async()=>({ok:true,googleLinked:false})},{getClient:async()=>({auth:{getSession:async()=>({data:{session:{access_token:'fixture'}}})}})});
    reminder.tick(0);await new Promise(setImmediate);reminder.milestone();reminder.tick(0);
    assert.equal(body.children[1].hidden,false,'the first economy milestone is also a valid trigger');
  }finally{reminder?.destroy();if(prior)Object.defineProperty(globalThis,'document',prior);else delete globalThis.document;}
});
