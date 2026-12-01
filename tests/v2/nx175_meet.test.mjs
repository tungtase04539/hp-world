import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fromInterim} from '../../js/shared/v2/npc80/convert.js';
import {npcStateAt} from '../../js/shared/v2/npc_schedule.js';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS,gameTime,gameHourFloat,realMsUntilGameHour} from '../../js/shared/v2/clock.js';
import {npcContacts} from '../../js/npc80/contacts.js';
import {emit} from '../../js/gamehooks.js';
import {withTestDOM,turn,deferred} from '../../tools/qa/i1d_test_support.mjs';
import {controlled} from './fixtures/nx45/snapshots.mjs';

// Keep the new module inside each test: base-red names the missing feature,
// while all existing JSON, conversion, clock and DOM fixtures still load.
const loadMeet=()=>import('../../js/v2/npc_meet.js');
const read=file=>JSON.parse(fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8'));
const atHour=(hour,day=2)=>V2_CLOCK_EPOCH_MS+(day+hour/24)*GAME_DAY_S*1000;
const time=at=>({...gameTime(at),hourFloat:gameHourFloat(at)});
const settle=async()=>{await turn();await turn();};
const key=(host,id)=>host.querySelector(`[data-i1-key="${id}"]`);
const click=async el=>{assert.ok(el,'control exists');assert.equal(el.disabled,false);el.click();await settle();};
function fresh(){
 const rows=read('content/v2/npc_index.json').rows,profiles=rows.map(row=>read(row.interimFile));
 return {profiles,records:profiles.map((profile,i)=>fromInterim(profile,rows[i])),
  anchors:read('content/v2/npc80/anchors.json'),paths:read('content/v2/npc80/paths.json')};
}
function snapshot(data,points=140,at=atHour(6)){
 const record=data.records[0],relationship={npcs:{[record.id]:{points,talkDays:{[gameTime(at).day]:true},purchaseDays:{},giftDays:{}}},completions:{}};
 return {status:'ready',relationshipStatus:'ready',records:data.records,profiles:data.profiles,relationship,
  contacts:npcContacts(data.records,relationship,data.profiles)};
}
function contentFetch(data,requests=[]){
 return async(url,options={})=>{
  requests.push({url:String(url),signal:options.signal});
  const path=new URL(url).pathname;
  const value=path.endsWith('/content/v2/npc80/anchors.json')?data.anchors:
   path.endsWith('/content/v2/npc80/paths.json')?data.paths:null;
  assert.ok(value,'only the two existing schedule URLs may be fetched');
  return {ok:true,json:async()=>structuredClone(value)};
 };
}
async function harness({at=atHour(6),raining=false,...ports}={}){
 const data=fresh(),s=snapshot(data,140,at),clock={at},notices=[],waypoints=[],requests=[];
 const {createNpcMeet}=await loadMeet();
 const meet=createNpcMeet({fetch:contentFetch(data,requests),now:()=>clock.at,raining:()=>raining,
  notify:notice=>notices.push(notice),setDestination:point=>{waypoints.push(point);return true;},...ports});
 return {data,s,clock,notices,waypoints,requests,meet,record:data.records[0],profile:data.profiles[0],contact:s.contacts[0]};
}

test('NX175 A1d loading, planning and using meetings leave every NPC’s schedule outputs byte-identical',async()=>{
 const data=fresh(),instants=[atHour(0),atHour(6.5),atHour(8),atHour(21.5),atHour(23.5)],before=JSON.stringify(data);
 const states=()=>JSON.stringify(instants.flatMap(at=>[false,true].flatMap(raining=>data.records.map(record=>npcStateAt(record,data.anchors,data.paths,time(at),{raining})))));
 const original=states(),{planMeeting,createNpcMeet}=await loadMeet();
 for(const record of data.records)planMeeting(record,data.anchors,data.paths,atHour(8));
 const meet=createNpcMeet({fetch:contentFetch(data),now:()=>atHour(8),notify:()=>{},setDestination:()=>true});
 try{await meet.arm(snapshot(data).contacts[0],data.records[0],data.profiles[0]);meet.tick({x:0,z:0});}
 finally{meet.dispose();}
 assert.equal(states(),original,'80 NPCs × five instants × dry/wet retain the same G12 output');
 assert.equal(JSON.stringify(data),before,'no schedule, anchor, path or authored profile writes');
});

test('NX175 Provides patterns and the phone meet key exist in production',async()=>{
 const {planMeeting,meetGreeting,createNpcMeet}=await loadMeet();
 const source=fs.readFileSync(new URL('../../js/v2/npc_meet.js',import.meta.url),'utf8');
 for(const name of ['planMeeting','meetGreeting','createNpcMeet'])assert.match(source,new RegExp('export (?:const|function) '+name+'\\b'));
 for(const value of [planMeeting,meetGreeting,createNpcMeet])assert.equal(typeof value,'function');
 assert.match(fs.readFileSync(new URL('../../js/phone/npc_contacts.js',import.meta.url),'utf8'),/key:\s*'meet'/);
});

test('NX175 A1a independent JSON clients agree byte for byte on Linh’s authored public window',async()=>{
 const a=fresh(),b=fresh(),before=JSON.stringify(a),{planMeeting}=await loadMeet(),at=atHour(5);
 const first=planMeeting(a.records[0],a.anchors,a.paths,at),second=planMeeting(b.records[0],b.anchors,b.paths,at);
 assert.equal(JSON.stringify(first),JSON.stringify(second));assert.equal(first.npcId,'npc.n01_linh');
 const block=a.records[0].schedule[first.blockIndex],anchor=a.anchors.points[first.anchorId];
 assert.ok(!['sleep','commute'].includes(block.activity));assert.notEqual(anchor.kind,'home');
 assert.equal(first.fromHour,block.from);assert.equal(first.toHour,block.to);
 assert.deepEqual(first.label,anchor.label);assert.equal(first.x,anchor.x);assert.equal(first.z,anchor.z);
 assert.equal(first.startsInMs,realMsUntilGameHour(at,block.from));
 assert.equal(first.endsInMs,realMsUntilGameHour(at,block.to));assert.equal(first.now,false);
 assert.ok(Object.isFrozen(first));assert.ok(Object.isFrozen(first.label));
 assert.equal(JSON.stringify(a),before);assert.equal(Object.isFrozen(anchor.label),false,'return freezing must not freeze input labels');
});

test('NX175 planning uses current half-open windows, wraps once and selects the wet G12 anchor',async()=>{
 const {planMeeting}=await loadMeet(),{records,anchors,paths}=fresh(),record=records[0];
 for(const [hour,now]of [[7,true],[8,true],[21,false],[23,false]]){
  const at=atHour(hour)+(hour===7?1:0),plan=planMeeting(record,anchors,paths,at,{raining:true});
  assert.equal(plan.now,now);assert.equal(plan.fromHour,7);assert.equal(plan.toHour,21);
  assert.equal(plan.anchorId,anchors.npcs[record.id].blocks[plan.blockIndex].wet);
  assert.equal(plan.startsInMs,now?0:realMsUntilGameHour(at,7));assert.ok(plan.endsInMs>plan.startsInMs);
  assert.equal(plan.endsInMs,realMsUntilGameHour(at,21)+(hour===21?GAME_DAY_S*1000:0));
 }
});

test('NX175 midnight endpoints keep the full authored window without fabricated hours',async()=>{
 const {planMeeting}=await loadMeet(),data=fresh(),record=structuredClone(data.records[0]);
 record.schedule=[{from:0,to:22,activity:'sleep'},{from:22,to:24,activity:'work'}];
 const blocks=data.anchors.npcs[record.id].blocks;
 data.anchors.npcs[record.id].blocks=[blocks[0],blocks[2]];
 for(const weather of ['dry','wet']){
  const routes=data.paths.npcBlocks[record.id][weather];
  data.paths.npcBlocks[record.id][weather]=[routes[0],routes[2]];
 }
 for(const hour of [0,22,23]){
  const at=atHour(hour)+(hour===22?1:0),plan=planMeeting(record,data.anchors,data.paths,at);
  assert.equal(plan.fromHour,22);assert.equal(plan.toHour,24);assert.equal(plan.now,hour>=22);
  assert.equal(plan.endsInMs,realMsUntilGameHour(at,0)||(GAME_DAY_S*1000));
 }
});

test('NX175 invalid clocks, absent routes and home-only schedules return frozen failures',async()=>{
 const {planMeeting}=await loadMeet(),data=fresh(),record=data.records[0];
 const failed=value=>{assert.equal(value.ok,false);assert.equal(typeof value.code,'string');assert.ok(Object.isFrozen(value));};
 for(const at of [NaN,Infinity,undefined])failed(planMeeting(record,data.anchors,data.paths,at));
 failed(planMeeting(null,data.anchors,data.paths,atHour(8)));
 failed(planMeeting(record,data.anchors,{},atHour(8)));
 failed(planMeeting(record,data.anchors,data.paths,atHour(8),{raining:'yes'}));
 for(const point of Object.values(data.anchors.points))point.kind='home';
 failed(planMeeting(record,data.anchors,data.paths,atHour(8)));
});

test('NX175 authored Thân greetings rotate only by game day, including days before the epoch',async()=>{
 const {meetGreeting}=await loadMeet(),profile=fresh().profiles[0],lines=profile.relLines.than;
 for(const day of [-1,0,1,2,3]){
  const expected=lines[((day%lines.length)+lines.length)%lines.length],line=meetGreeting(profile,atHour(8,day));
  assert.deepEqual(line,{id:expected.id,vi:expected.vi,en:expected.en});
  assert.deepEqual(meetGreeting(profile,atHour(20,day)),line);assert.ok(Object.isFrozen(line));
 }
 for(const profile of [null,{}, {relLines:{than:[]}}])assert.equal(meetGreeting(profile,atHour(8)),null);
 assert.equal(meetGreeting(profile,NaN),null);
});

test('NX175 meetingFor requires the exact published boolean and keeps contact row keys unchanged',async()=>{
 await loadMeet();const {meetingFor}=await import('../../js/npc80/contacts.js');
 for(const value of [undefined,null,false,1,'true'])assert.equal(meetingFor({unlocks:{meetings:value}}),false);
 assert.equal(meetingFor(null),false);assert.equal(meetingFor({unlocks:{meetings:true}}),true);
 const data=fresh();
 for(const [points,expected]of [[20,false],[60,false],[139,false],[140,true],[260,true]]){
  const row=snapshot(data,points).contacts[0];assert.equal(meetingFor(row),expected);
  assert.deepEqual(Object.keys(row),['id','name','role','points','level','unlocks','messages','stories']);
 }
});

test('NX175 A1b lazy arming and arrival notify once each without changing points or talkDays',async()=>{
 const h=await harness(),before=JSON.stringify(h.s.relationship);
 try{
  assert.equal(h.requests.length,0);const plan=await h.meet.arm(h.contact,h.record,h.profile);
  assert.equal(h.requests.length,2);assert.equal(h.waypoints.length,1);
  assert.deepEqual(h.waypoints[0],{id:'meet_'+h.record.id,kind:'npc_meet',label:plan.label.vi,x:plan.x,z:plan.z});
  h.meet.tick({x:plan.x,z:plan.z});assert.equal(h.notices.length,0,'no early arrival or reminder');
  h.clock.at+=plan.startsInMs+1;
  const actual=npcStateAt(h.record,h.data.anchors,h.data.paths,time(h.clock.at));
  h.meet.tick({x:actual.x+4.01,z:actual.z});assert.equal(h.notices.length,1,'window reminder opens exactly once');
  h.meet.tick({x:actual.x+4,z:actual.z});
  for(let i=0;i<8;i++)h.meet.tick(actual);
  const greetings=h.notices.filter(notice=>notice.line);
  assert.equal(h.notices.length,2);assert.equal(greetings.length,1);
  assert.ok(h.profile.relLines.than.some(line=>line.id===greetings[0].line.id));
  assert.equal(greetings[0].body,greetings[0].line.vi);assert.equal(JSON.stringify(h.s.relationship),before);
  assert.ok(h.notices.every(notice=>notice.app==='npc-contacts'));
 }finally{h.meet.dispose();}
});

test('NX175 arrival follows a moving NPC’s actual G12 position, including rain',async()=>{
 const data=fresh(),{planMeeting,createNpcMeet}=await loadMeet();let chosen;
 for(const record of data.records)for(const block of record.schedule){
  if(['sleep','commute'].includes(block.activity))continue;
  const at=atHour(block.from+.001),plan=planMeeting(record,data.anchors,data.paths,at,{raining:true});
  const actual=npcStateAt(record,data.anchors,data.paths,time(at),{raining:true});
  if(plan.now&&actual.moving&&Math.hypot(actual.x-plan.x,actual.z-plan.z)>4){chosen={record,at,plan,actual};break;}
 }
 assert.ok(chosen,'authored moving public window exists');
 const {record,at,plan,actual}=chosen,notices=[];
 const contact=npcContacts([record],{npcs:{[record.id]:{points:140}}},data.profiles)[0];
 const meet=createNpcMeet({fetch:contentFetch(data),now:()=>at,raining:()=>true,notify:n=>notices.push(n),setDestination:()=>true});
 try{
  await meet.arm(contact,record,data.profiles.find(p=>p.id===record.interimId));
  meet.tick(plan);assert.equal(notices.filter(n=>n.line).length,0,'the anchor is not a nearby moving NPC');
  meet.tick(actual);meet.tick(actual);assert.equal(notices.filter(n=>n.line).length,1);
 }finally{meet.dispose();}
});

test('NX175 locked contacts do no I/O; rearming replaces the reminder and disposal cancels it',async()=>{
 const h=await harness();
 assert.equal((await h.meet.arm({...h.contact,unlocks:{meetings:false}},h.record,h.profile)).ok,false);
 assert.equal(h.requests.length,0);assert.equal(h.waypoints.length,0);
 const first=await h.meet.arm(h.contact,h.record,h.profile),second=h.data.records[1];
 const contact=npcContacts([second],{npcs:{[second.id]:{points:140}}},h.data.profiles)[0];
 const plan=await h.meet.arm(contact,second,h.data.profiles[1]);assert.equal(h.requests.length,2,'one shared content load');
 h.clock.at+=plan.startsInMs+1;
 const actual=npcStateAt(second,h.data.anchors,h.data.paths,time(h.clock.at));h.meet.tick(actual);h.meet.tick(actual);
 assert.ok(h.notices.length>0);assert.ok(h.notices.every(n=>n.npcId===second.id));
 assert.notEqual(first.npcId,plan.npcId);h.meet.dispose();h.meet.tick(actual);
 assert.equal((await h.meet.arm(contact,second,h.data.profiles[1])).ok,false);
});

test('NX175 expired windows never alert the next day and disposal defeats a late content response',async()=>{
 const h=await harness(),plan=await h.meet.arm(h.contact,h.record,h.profile);
 h.clock.at+=plan.endsInMs+1;h.meet.tick(plan);h.clock.at+=GAME_DAY_S*1000;h.meet.tick(plan);
 assert.equal(h.notices.length,0);h.meet.dispose();
 const gate=deferred(),data=fresh(),{createNpcMeet}=await loadMeet(),waypoints=[],requests=[];
 const meet=createNpcMeet({fetch:async(...args)=>{await gate.promise;return contentFetch(data,requests)(...args);},
  now:()=>atHour(6),notify:()=>assert.fail('disposed notification'),setDestination:p=>waypoints.push(p)});
 const pending=meet.arm(snapshot(data).contacts[0],data.records[0],data.profiles[0]);meet.dispose();gate.resolve();
 assert.equal((await pending).ok,false);assert.equal(waypoints.length,0);
 assert.ok(requests.every(request=>request.signal.aborted));
});

test('NX175 simultaneous arms keep only the last intent after one lazy content load',async()=>{
 const gate=deferred(),data=fresh(),{createNpcMeet}=await loadMeet(),requests=[],waypoints=[],notices=[],at=atHour(8);
 const meet=createNpcMeet({fetch:async(...args)=>{await gate.promise;return contentFetch(data,requests)(...args);},now:()=>at,
  notify:n=>notices.push(n),setDestination:p=>{waypoints.push(p);return true;}});
 try{
  const first=meet.arm(snapshot(data).contacts[0],data.records[0],data.profiles[0]);
  const record=data.records[1],contact=npcContacts([record],{npcs:{[record.id]:{points:140}}},data.profiles)[0];
  const last=meet.arm(contact,record,data.profiles[1]);gate.resolve();
  assert.equal((await first).ok,false);assert.equal((await last).npcId,record.id);
  assert.equal(requests.length,2);assert.deepEqual(waypoints.map(p=>p.id),['meet_'+record.id]);
  meet.tick(npcStateAt(record,data.anchors,data.paths,time(at)));
  assert.ok(notices.every(n=>n.npcId===record.id));
 }finally{meet.dispose();}
});

test('NX175 disposal clears an armed reminder and content failures allow a later retry',async()=>{
 const h=await harness(),plan=await h.meet.arm(h.contact,h.record,h.profile);
 h.meet.dispose();h.clock.at+=plan.startsInMs+1;
 assert.equal(h.meet.tick(plan),false);assert.equal(h.notices.length,0);
 const data=fresh(),{createNpcMeet}=await loadMeet();let failing=true;
 const meet=createNpcMeet({fetch:async(...args)=>failing?{ok:false}:contentFetch(data)(...args),
  now:()=>atHour(8),notify:()=>{},setDestination:()=>true});
 try{
  assert.equal((await meet.plan(data.records[0])).ok,false);failing=false;
  assert.equal((await meet.arm(snapshot(data).contacts[0],data.records[0],data.profiles[0])).npcId,data.records[0].id);
 }finally{meet.dispose();}
});

for(const lang of ['vi','en'])for(const online of [false,true])test(`NX175 A1c ${lang} ${online?'online':'solo'} detail gates Quen/Thân and arms the shared meeting path`,()=>withTestDOM(async({host})=>{
 const {mount}=await import('../../js/phone/npc_contacts.js');
 const data=fresh(),at=atHour(6),clock={at},requests=[],notices=[],waypoints=[],controller=new AbortController();
 const f=controlled(snapshot(data,60,at)),game={pState:{pos:{x:0,z:0}},i1Client:{signal:controller.signal},
  net:{online,weatherClock:()=>({now:clock.at}),economyAccountId:()=>online?'nx175-player':null},
  v2:{getV2Enabled:()=>true,whenV2Ready:async()=>({enabled:true})}};
 if(!online)game.v2.solo=name=>name==='npc'?f.service:null;
 for(const method of ['talk','gain','gift','request'])f.service[method]=()=>assert.fail('meeting must not call '+method);
 const previousNow=Date.now;Date.now=()=>clock.at;
 const stop=mount(host,{game,lang},{service:f.service,meetPorts:{fetch:contentFetch(data,requests),notify:n=>notices.push(n),
  setDestination:p=>{waypoints.push(p);return true;}}});
 try{
  await stop.ready;await click(key(host,'contact:'+data.records[0].id));
  assert.equal(key(host,'meet'),null);assert.equal(requests.length,0);
  assert.ok(!host.textContent.includes(lang==='en'?'Arrange a meeting':'Hẹn gặp'));
  f.publish(snapshot(data,140,at));await settle();
  assert.equal(host.querySelectorAll('[data-i1-key="meet"]').length,1);
  const {planMeeting}=await loadMeet(),plan=planMeeting(data.records[0],data.anchors,data.paths,at);
  const button=key(host,'meet');assert.equal(button.textContent,lang==='en'?'Set meeting point':'Đặt điểm hẹn');
  assert.doesNotMatch(button.textContent,/\d/u,'the action label contains no schedule digits');
  const section=button.closest('section'),[heading,place,window,actions]=section.children;
  assert.deepEqual(section.children.map(el=>el.tagName.toLowerCase()),['h3','p','p','div']);
  assert.equal(heading.textContent,lang==='en'?'Arrange a meeting':'Hẹn gặp');
  assert.equal(place.textContent,plan.label[lang]);
  assert.equal(window.childNodes[0].textContent,(lang==='en'?'Game hours':'Giờ trong game')+': ');
  const range=window.querySelector('span');assert.ok(range,'the entire range has its own text node');
  assert.equal(range.textContent,'07:00\u2060\u2013\u206021:00');
  assert.equal(range.childNodes.length,1);assert.equal(range.childNodes[0].nodeType,3);
  assert.equal(range.style.whiteSpace,'nowrap','even a narrow phone cannot split either endpoint');
  for(const name of ['i1-phone-actions','nx45-actions'])assert.ok(actions.classList.contains(name));
  assert.equal(button.parentElement,actions);assert.equal(actions.style.marginBlockStart,'var(--space-2)');
  assert.ok(button.classList.contains('u3-button-primary'));assert.ok(!button.classList.contains('u3-button-secondary'));
  assert.ok(host.textContent.includes(plan.label[lang]));assert.match(host.textContent,/07:00⁠–⁠21:00/);
  f.publish();await settle();assert.equal(key(host,'meet'),button,'schedule ticks preserve the control');
  assert.equal(requests.length,2);const before=JSON.stringify(f.value.relationship);
  await click(button);assert.equal(waypoints.length,1);assert.equal(waypoints[0].label,plan.label[lang]);
  assert.match(host.textContent,lang==='en'?/Meeting waypoint set/:/Đã đặt điểm hẹn/);
  const confirmation=host.querySelector('.i1-phone-status [role="status"]');
  assert.equal(confirmation.childNodes[0].textContent,(lang==='en'?'Meeting waypoint set: ':'Đã đặt điểm hẹn: ')+plan.label[lang]);
  const confirmedWindow=confirmation.querySelector('span');assert.ok(confirmedWindow);
  assert.equal(confirmedWindow.style.display,'block','the confirmation puts game hours on a second line');
  assert.equal(confirmedWindow.textContent,window.textContent);
  const confirmedRange=confirmedWindow.querySelector('span');assert.ok(confirmedRange);
  assert.equal(confirmedRange.textContent,range.textContent);assert.equal(confirmedRange.style.whiteSpace,'nowrap');
  assert.equal(confirmedRange.childNodes.length,1);assert.equal(confirmedRange.childNodes[0].nodeType,3);
  stop();assert.equal(f.counts.listeners,0,'phone disposal releases its borrowed subscription');
  clock.at+=plan.startsInMs+1;game.pState.pos=npcStateAt(data.records[0],data.anchors,data.paths,time(clock.at));
  emit('frame',0,0,game);emit('frame',0,0,game);
  assert.equal(notices.length,2,'armed reminder survives closing the phone');
  assert.equal(notices.filter(n=>n.line).length,1);assert.equal(notices[1].body,notices[1].line[lang]);
  assert.equal(JSON.stringify(f.value.relationship),before);assert.equal(f.counts.disposals,0);
 }finally{stop();controller.abort();Date.now=previousNow;}
}));

for(const change of ['account','online','flag','abort'])test(`NX175 ${change} changes cancel an armed game-session reminder`,()=>withTestDOM(async({host})=>{
 const {planMeeting}=await loadMeet(),{mount}=await import('../../js/phone/npc_contacts.js'),data=fresh(),clock={at:atHour(6)};
 const f=controlled(snapshot(data,140,clock.at)),notices=[],controller=new AbortController();let account='nx175-owner',enabled=true;
 const game={pState:{pos:{x:0,z:0}},i1Client:{signal:controller.signal},
  net:{online:true,cfg:{v2:true},economyAccountId:()=>account,weatherClock:()=>({now:clock.at})},
  v2:{getV2Enabled:()=>enabled,whenV2Ready:async()=>({enabled:true})}};
 const stop=mount(host,{game},{service:f.service,meetPorts:{fetch:contentFetch(data),notify:n=>notices.push(n),setDestination:()=>true}});
 try{
  await stop.ready;await click(key(host,'contact:'+data.records[0].id));await click(key(host,'meet'));stop();
  if(change==='account')account='nx175-next-owner';else if(change==='online')game.net.online=false;
  else if(change==='flag')enabled=false;else controller.abort();
  const plan=planMeeting(data.records[0],data.anchors,data.paths,clock.at);clock.at+=plan.startsInMs+1;
  game.pState.pos=npcStateAt(data.records[0],data.anchors,data.paths,time(clock.at));emit('frame',0,0,game);
  assert.equal(notices.length,0);assert.equal(f.counts.listeners,0);assert.equal(f.counts.disposals,0);
 }finally{stop();controller.abort();}
}));

for(const lang of ['vi','en'])test(`NX175FU ${lang} keeps the meeting action disabled while loading or unavailable and recovers`,()=>withTestDOM(async({host})=>{
 const {mount}=await import('../../js/phone/npc_contacts.js'),data=fresh(),at=atHour(6),gate=deferred(),controller=new AbortController();
 const f=controlled(snapshot(data,140,at)),game={i1Client:{signal:controller.signal},
  v2:{getV2Enabled:()=>true,whenV2Ready:async()=>({enabled:true})}};
 let failing=true;
 const stop=mount(host,{game,lang},{service:f.service,meetPorts:{now:()=>at,
  fetch:async(...args)=>{await gate.promise;return failing?{ok:false}:contentFetch(data)(...args);},
  setDestination:()=>assert.fail('a disabled action cannot set a waypoint')}});
 try{
  await stop.ready;await click(key(host,'contact:'+data.records[0].id));
  const button=key(host,'meet'),section=button.closest('section');
  assert.equal(button.disabled,true);assert.equal(section.querySelector('p').textContent,lang==='en'?'Finding a meeting window…':'Đang tìm giờ gặp…');
  gate.resolve();await settle();
  assert.equal(button.disabled,true);assert.equal(section.querySelector('p').textContent,lang==='en'?'No public meeting window is available right now.':'Hiện chưa tìm được giờ gặp ở nơi công cộng.');
  assert.equal(section.querySelectorAll('p')[1].textContent,'');assert.equal(section.querySelector('span'),null);
  button.click();await settle();assert.equal(host.querySelector('.i1-phone-status [role="status"]'),null);
  failing=false;f.publish();await settle();
  assert.equal(key(host,'meet'),button);assert.equal(button.disabled,false);
  assert.equal(section.querySelector('span').textContent,'07:00\u2060\u2013\u206021:00');
  assert.equal(section.querySelector('span').style.whiteSpace,'nowrap');assert.doesNotMatch(button.textContent,/\d/u);
 }finally{gate.resolve();stop();controller.abort();}
}));
