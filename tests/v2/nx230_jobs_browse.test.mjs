import test from 'node:test';
import assert from 'node:assert/strict';
import {TEXT as BOARD_TEXT} from '../../js/jobs4/board.js';
import {offer,cards,taskIds,click,filter,withPhone} from './fixtures/nx230/phone.mjs';

test('NX230 Food chip removes port cards and leaves exactly the food task in the actual phone',()=>withPhone([
  offer('port','boc_xep'),offer('food','banh_mi_que'),offer('grouped_port','lai_cau',{groupId:'crew_1'}),
],async f=>{
  assert.deepEqual(taskIds(f.host),['port','food','grouped_port']);
  const food=f.host.querySelectorAll('button').find(button=>button.textContent==='Food');
  assert.ok(food,'the mounted offer board has a Food filter button');
  await click(food);
  assert.deepEqual(taskIds(f.host),['food'],'Food removes both port cards and retains the original food task');
  assert.equal(f.calls.length,1,'filter clicks use the existing producer response');
}));

for(const lang of ['vi','en'])test(`NX230 every ${lang} chip uses table families, actual group IDs and native button semantics`,()=>withPhone([
  offer('port','boc_xep'),offer('food_1','banh_mi_que'),offer('food_2','banh_da_cua'),
  offer('transport','xe_om'),offer('service','nghe_si'),
  offer('grouped','lai_cau',{groupId:'crew_2'}),
  offer('unknown','unknown_food',{group:'food',roles:['cook','serve'],groupId:''}),
  offer('unknown_grouped','unknown_group',{group:'port',groupId:'crew_3'}),
],async f=>{
  const labels=lang==='vi'?['Tất cả','Cảng','Ẩm thực','Vận tải','Dịch vụ','Việc nhóm']:['All','Port','Food','Transport','Service','Group'];
  const buttons=f.host.querySelectorAll('[data-job-filter]');
  assert.deepEqual(buttons.map(button=>button.textContent),labels);
  const expected={all:['port','food_1','food_2','transport','service','grouped','unknown','unknown_grouped'],
    port:['port','grouped'],food:['food_1','food_2'],transport:['transport'],service:['service'],group:['grouped','unknown_grouped']};
  for(const [id,ids]of Object.entries(expected)){
    const button=await filter(f.host,id);
    assert.deepEqual(taskIds(f.host),ids,id);
    assert.equal(button.getAttribute('aria-pressed'),'true');
    assert.equal(button.getAttribute('tabindex'),null,'native button remains in the keyboard tab order');
    for(const other of buttons)assert.equal(other.getAttribute('aria-pressed'),String(other===button));
  }
  assert.equal(f.calls.length,1,'no offers, accept or group request for any filter click');
},{lang}));

test('NX230 distance order is finite, ascending and stable, with absent/non-numeric distances last',()=>{
  const jobs=[offer('missing','banh_mi_que'),offer('tie_1','banh_mi_que',{distance:40}),
    offer('string','banh_mi_que',{distance:'1'}),offer('zero','banh_mi_que',{distance:0}),
    offer('near','banh_da_cua',{distance:12.5}),offer('tie_2','banh_mi_que',{distance:40}),
    offer('infinite','banh_mi_que',{distance:Infinity}),offer('nan','banh_mi_que',{distance:NaN}),
    offer('null','banh_mi_que',{distance:null}),offer('far_port','boc_xep',{distance:100})];
  const before=structuredClone(jobs);
  return withPhone(jobs,async f=>{
    const food=['zero','near','tie_1','tie_2','missing','string','infinite','nan','null'];
    assert.deepEqual(taskIds(f.host),['zero','near','tie_1','tie_2','far_port','missing','string','infinite','nan','null']);
    await filter(f.host,'food');assert.deepEqual(taskIds(f.host),food);
    await filter(f.host,'all');await filter(f.host,'food');assert.deepEqual(taskIds(f.host),food);
    assert.deepEqual(jobs,before,'browsing leaves producer rows and order intact');
    assert.equal(f.calls.length,1);
  });
});

test('NX230 sorted same-job accept keeps the exact source task and producer facts',()=>{
  const jobs=[offer('far','banh_mi_que',{distance:800,task:{target:'far'}}),
    offer('chosen','banh_mi_que',{distance:20,minDurationS:90,task:{target:'chosen',detail:{seed:23}},
      payMin:1234,payMax:5678,jobXp:9,place:{vi:'Bãi thử',en:'Test yard'},expires:1000}),
    offer('near_port','boc_xep',{distance:1})];
  return withPhone(jobs,async f=>{
    await filter(f.host,'food');assert.deepEqual(taskIds(f.host),['chosen','far']);
    const card=cards(f.host)[0];
    assert.equal(card.querySelector('.v2k-place').textContent,'Test yard20 m');
    assert.deepEqual(card.querySelectorAll('.v2k-fact').map(el=>el.textContent),['~1 real minutes','≈ 1.000–6.000\u00a0đ','+9 XP']);
    await click(card.querySelector('[data-action="accept"]'));
    assert.deepEqual(f.calls.filter(row=>row.kind==='accept'),[{kind:'accept',body:{taskId:'chosen',reqId:0}}]);
    assert.equal(f.mounted.length,1);assert.deepEqual(f.mounted[0].offer,jobs[1]);
    assert.deepEqual(f.mounted[0].task,jobs[1].task);
  });
});

for(const lang of ['vi','en'])test(`NX230 ${lang} producer lock reasons are specific, safe and have no accept action`,()=>{
  const reasons=['sea_closed','shift_closed','plugin_unavailable','unknown_code',null,'__proto__'];
  return withPhone(reasons.map((reason,i)=>offer(`locked_${i}`,'banh_mi_que',{available:false,reason})),async f=>{
    for(const [i,card]of cards(f.host).entries()){
      const expected=BOARD_TEXT[reasons[i]]?.[lang]??(lang==='en'?'This job is unavailable':'Nghề này chưa khả dụng');
      assert.equal(card.querySelector('.v2k-state').textContent,expected);
      assert.equal(card.querySelectorAll('.v2k-rank').length,1);
      assert.equal(card.querySelector('button,.v2k-actions,.v2k-facts,.v2k-place,.v2k-expiry'),null);
      assert.equal(card.textContent,card.querySelector('.v2k-title').textContent+card.querySelector('.v2k-rank').textContent+expected);
      assert.doesNotMatch(card.textContent,/\b(?:XP|KN)\b/);
    }
    await filter(f.host,'food');
    assert.equal(cards(f.host).length,reasons.length);assert.deepEqual(f.calls,[{kind:'offers'}]);
  },{lang});
});

test('NX230 retained accept handlers cannot accept a refreshed locked or removed task',()=>withPhone([
  offer('was_available','banh_mi_que'),offer('removed','banh_da_cua'),
],async f=>{
  const stale=cards(f.host).map(card=>card.querySelector('[data-action="accept"]'));
  f.setJobs([offer('was_available','banh_mi_que',{available:false,reason:'shift_closed'})]);
  await click(f.host.querySelector('[data-i1-key="refresh"]'));
  for(const button of stale)await click(button);
  assert.equal(f.calls.filter(row=>row.kind==='accept').length,0);
  assert.equal(f.stats.mounts,0);assert.equal(f.host.querySelector('[data-action="accept"]'),null);
}));

for(const lang of ['vi','en'])test(`NX230 ${lang} empty filter differs from empty producer and has an All recovery`,()=>withPhone([
  offer('port','boc_xep'),
],async f=>{
  await filter(f.host,'food');assert.deepEqual(taskIds(f.host),[]);
  const empty=f.host.querySelector('.v2k-empty-state');assert.ok(empty);
  assert.equal(empty.querySelector('.v2k-title').textContent,lang==='en'?'No offers match this filter':'Chưa có việc phù hợp với bộ lọc này');
  const all=empty.querySelector('button');assert.ok(all);
  assert.equal(all.textContent,lang==='en'?'Show all':'Xem tất cả');
  await click(all);assert.deepEqual(taskIds(f.host),['port']);
  assert.equal(f.host.querySelector('[data-job-filter="all"]').getAttribute('aria-pressed'),'true');
  assert.equal(f.calls.length,1);
  await filter(f.host,'group');f.setJobs([]);
  await click(f.host.querySelector('[data-i1-key="refresh"]'));
  assert.equal(f.host.querySelector('.v2k-empty-state .v2k-title').textContent,lang==='en'?'No work nearby':'Chưa có việc quanh đây');
  assert.equal(f.host.querySelector('[data-job-filter="group"]').getAttribute('aria-pressed'),'true');
  assert.equal(f.calls.length,2);
},{lang}));

test('NX230 filter survives refresh and result repaint while the excluded task keeps HUD and input',()=>withPhone([
  offer('port','boc_xep'),offer('food','banh_mi_que'),
],async f=>{
  await click(f.host.querySelector('[data-task-id="port"] [data-action="accept"]'));
  const hud=f.host.querySelector('.v2k-running-task-card'),minigame=f.host.querySelector('.i1-phone-minigame');
  const input=minigame.querySelector('button'),finish=f.host.querySelector('[data-i1-key="finish"]');
  assert.ok(hud);assert.ok(input);assert.ok(finish);
  await filter(f.host,'food');assert.deepEqual(taskIds(f.host),['food']);
  assert.equal(f.host.querySelector('.v2k-running-task-card'),hud);assert.equal(minigame.querySelector('button'),input);
  assert.equal(f.host.querySelector('[data-i1-key="finish"]'),finish);
  assert.equal(minigame.parentNode.children.indexOf(hud.parentNode)+1,minigame.parentNode.children.indexOf(minigame),'HUD retains its position immediately before the minigame');
  assert.equal(input.onclick(),true);assert.equal(f.stats.inputs,1);
  f.setJobs([offer('new_port','lai_cau'),offer('new_food','banh_da_cua',{distance:3})]);
  await click(f.host.querySelector('[data-i1-key="refresh"]'));
  assert.deepEqual(taskIds(f.host),['new_food']);
  assert.equal(f.host.querySelector('[data-job-filter="food"]').getAttribute('aria-pressed'),'true');
  assert.equal(f.host.querySelector('.v2k-running-task-card'),hud);assert.equal(f.stats.disposals,0);
  await click(finish);
  assert.ok(f.host.querySelector('.v2k-pay-breakdown'));assert.equal(f.host.querySelector('.v2k-running-task-card'),null);
  assert.deepEqual(taskIds(f.host),['new_food']);assert.equal(f.host.querySelector('[data-job-filter="food"]').getAttribute('aria-pressed'),'true');
  assert.equal(f.calls.find(row=>row.kind==='finish').body.taskId,'port');
  assert.deepEqual(f.calls.find(row=>row.kind==='finish').body.events,[{kind:'hit',reactionMs:180,value:'port',atMs:0}]);
  assert.equal(f.stats.disposals,1);assert.equal(f.intervals.size,0);
  await click(f.host.querySelector('[data-action="accept"]'));
  assert.deepEqual(f.calls.filter(row=>row.kind==='accept').map(row=>row.body.taskId),['port','new_food']);
}));

test('NX230 missing producer facts and multi-role metadata never invent pay, distance, expiry or occupancy',()=>withPhone([
  offer('sparse','boc_xep',{minDurationS:undefined}),offer('grouped','lai_cau',{groupId:'crew_4',minDurationS:undefined}),
],async f=>{
  for(const card of cards(f.host)){
    assert.deepEqual(card.querySelectorAll('.v2k-fact').map(el=>el.textContent),['~— real minutes','—','— XP']);
    assert.equal(card.querySelector('.v2k-place').textContent,'——');
    assert.equal(card.querySelector('.v2k-expiry').textContent,'ends at —');
    assert.equal(card.querySelector('.v2k-chips'),null,'no group occupancy is inferred');
  }
  await filter(f.host,'group');assert.deepEqual(taskIds(f.host),['grouped']);
}));

test('NX230 dispose and account change release the runner and start a fresh mount at All',()=>withPhone([
  offer('port','boc_xep'),offer('food','banh_mi_que'),
],async f=>{
  await filter(f.host,'food');const oldFilter=f.host.querySelector('[data-job-filter="food"]');
  await click(f.host.querySelector('[data-action="accept"]'));assert.equal(f.intervals.size,1);
  f.setAccount('browse_b');await click(oldFilter);
  assert.equal(f.host.querySelector('.i1-phone'),null);assert.equal(f.stats.disposals,1);assert.equal(f.intervals.size,0);
  const stop=await f.open();assert.deepEqual(taskIds(f.host),['port','food']);
  assert.equal(f.host.querySelector('[data-job-filter="all"]').getAttribute('aria-pressed'),'true');
  await filter(f.host,'port');stop();stop();
  const calls=f.calls.length;await click(oldFilter);assert.equal(f.calls.length,calls);
  await f.open();assert.equal(f.host.querySelector('[data-job-filter="all"]').getAttribute('aria-pressed'),'true');
}));

test('NX230 existing group create, join, start refresh and leave keep their request bodies',()=>withPhone([
  offer('port','boc_xep'),offer('food','banh_mi_que'),
],async f=>{
  await filter(f.host,'food');
  const get=label=>f.host.querySelectorAll('button').find(button=>button.textContent===label);
  await click(get('Create group shift'));await click(get('Join group shift'));
  await click(get('Start group'));await click(get('Leave group'));
  assert.deepEqual(f.groupCalls,[
    {kind:'create',body:{jobId:'boc_xep',role:'lift',reqId:0}},
    {kind:'join',body:{groupId:'group_created',role:'lift',reqId:1}},
    {kind:'start',body:{groupId:'group_created',reqId:2}},
    {kind:'leave',body:{groupId:'group_created',reqId:3}},
  ]);
  assert.deepEqual(taskIds(f.host),['food']);assert.equal(f.calls.filter(row=>row.kind==='offers').length,2);
},{groups:true}));
