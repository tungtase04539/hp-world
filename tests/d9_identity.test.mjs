import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reminderState,economicMilestone} from '../js/ui/save-character.js';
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
