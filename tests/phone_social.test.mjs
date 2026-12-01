import test from 'node:test';
import assert from 'node:assert/strict';
import { El, makeDocument } from './net/dom_stub.mjs';
import { registerMessages, storyMessages } from '../js/phone/messages.js';
import { registerFriends } from '../js/phone/friends.js';
import { configurePhoneCalls, rememberCall } from '../js/phone/call-history.js';

Object.defineProperty(El.prototype,'childNodes',{get(){return this.children;}});
Object.defineProperty(El.prototype,'isConnected',{get(){return this===document.body||this===document.head||!!this.parentNode?.isConnected;}});
El.prototype.focus=function(){document.activeElement=this;};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
function harness(kind='messages',overrides={}){
  globalThis.document=makeDocument();document.head=new El('head');
  const host=new El('main');document.body.append(host);
  let app,owner='account-1',free=true;const listeners=new Map(),sent=[],opens=[],reports=[],calls=[],signals=[];
  const social={http:{friends:async()=>({ok:true,friends:[{fno:9,displayName:'Thu',online:true,dm:'free'}]}),block:async()=>({ok:true}),...overrides.http},
    on(event,fn){listeners.set(event,fn);return ()=>listeners.delete(event);},
    dmOpen:overrides.dmOpen|| (async id=>{opens.push(id);return 0;}),
    trust:()=>({caps:{freeDm:free}}),sendDm:text=>{sent.push(text);return true;},report:(...args)=>reports.push(args)};
  const ctx={lang:'vi',solo:false,net:{online:true,hudIdentity:()=>({playerId:owner}),social,platform:overrides.platform|| (async()=>({ok:true,data:[]})),quest3:overrides.quest3},
    game:{questPhoneData:()=>({progress:[]}),resident:{signal:(...args)=>signals.push(args)}},openApp:(...args)=>calls.push(args),close(){},notify(){},shell:{setHeader(){},setTabs(){}}};
  const deps={entries:()=>({npcs:[{id:'tour_lam',label:'Lâm',kind:'npc',data:{name:{vi:'Lâm'}},x:1,z:2}],club:[]}),taskHint:()=> 'Việc đang chờ',callNearbyMoto(){signals.push(['moto']);},setDestination:p=>signals.push(['destination',p]),callScreen(){signals.push(['call']);}};
  if(kind==='messages')registerMessages(a=>{app=a;});else registerFriends(a=>{app=a;},deps);
  const buttons=()=>host.querySelectorAll('button');
  const button=text=>buttons().find(b=>b.textContent===text||b.getAttribute('aria-label')===text||b.querySelector('.social-copy')?.textContent===text);
  const event=(el,type,extra={})=>{for(const fn of el._listeners.get(type)||[])fn({preventDefault(){},...extra});};
  return {app,host,ctx,social,listeners,sent,opens,reports,calls,signals,button,event,setOwner:v=>{owner=v;},setFree:v=>{free=v;}};
}

test('solo suggestions retain keyboard tabs and hide unavailable add-friend header action',()=>{
  const h=harness('friends');h.ctx.solo=true;let header;
  h.ctx.shell.setHeader=value=>{header=value;};
  h.app.mount(h.host,h.ctx,{tab:'suggestions'});
  assert.equal(header.action,null);
  const navigation=h.host.querySelectorAll('button').filter(b=>b.getAttribute('role')==='tab');
  assert.equal(navigation.length,3);assert.equal(navigation.filter(b=>b.tabIndex===0).length,1);
  assert.match(h.host.textContent,/Kết nối trực tuyến/);
  h.button('Bạn bè').click();assert.match(h.host.textContent,/Đang chơi/);
  h.app.unmount();
});

test('friend detail clears add action and privacy footer reflects authoritative preference',async()=>{
  const h=harness('friends',{http:{friends:async()=>({ok:true,friends:[],prefs:{showArea:false}})}});let header;
  h.ctx.shell.setHeader=value=>{header=value;};h.app.mount(h.host,h.ctx,{});await tick();
  assert.match(h.host.textContent,/Khu bạn đang ở được ẩn/);
  h.app.onParams({who:{id:9,label:'Thu',kind:'player'}});
  assert.equal(header.action,null);assert.ok(h.button('Mời tới nhà'));
  h.app.unmount();
});
test('mail shows complete contents; claim is deduplicated, authoritative and ignores unmount',async()=>{
  const pending=deferred();let claims=0;
  const h=harness('messages',{platform:async(path)=>{
    if(path!=='mail'){claims++;return pending.promise;}
    return {ok:true,data:[{id:'gift/a',subjectVi:'Quà nhập phố',bodyVi:'Nội dung đầy đủ',attachments:[{kind:'money',amount:10}]}]};
  }});
  h.app.mount(h.host,h.ctx,{tab:'mail'});await tick();h.button('Quà nhập phốNội dung đầy đủ')?.click();
  assert.match(h.host.textContent,/Nội dung đầy đủ/);assert.match(h.host.textContent,/10 đ/);
  const claim=h.button('Nhận quà');assert.ok(claim);claim.click();claim.click();assert.equal(claims,1);assert.equal(claim.disabled,true);
  h.app.unmount();h.host.replaceChildren();pending.resolve({ok:true});await tick();assert.equal(h.host.textContent,'');
});
test('claim failure allows retry; expired and claimed mail cannot be claimed',async()=>{
  let claimCount=0;
  for(const mail of [{},{claimedAt:'2026-01-01'},{expiresAt:'2020-01-01'}]){
    const h=harness('messages',{platform:async path=>path==='mail'?{ok:true,data:[{id:1,subjectVi:'Quà',bodyVi:'Chi tiết',...mail}]}:(claimCount++,{ok:false,error:'Thử lại'})});
    h.app.mount(h.host,h.ctx,{tab:'mail'});await tick();h.button('QuàChi tiết').click();
    const b=h.button('Nhận quà');if(b){b.click();await tick();assert.equal(b.disabled,false);assert.match(h.host.textContent,/Thử lại/);}else assert.ok(h.button('Đã nhận')?.disabled||h.button('Đã hết hạn')?.disabled);h.app.unmount();
  }
  assert.equal(claimCount,1);
});
test('DM waits for open acknowledgement, uses canonical phrases, and displays only server echo',async()=>{
  const opening=deferred();const h=harness('messages',{dmOpen:()=>opening.promise});
  h.app.mount(h.host,h.ctx,{who:{id:9,kind:'player',label:'Thu',dm:'free'}});await tick();
  assert.equal(h.button('Xin chào!').disabled,true);h.button('Xin chào!').click();assert.deepEqual(h.sent,[]);
  opening.resolve(0);await tick();assert.equal(h.button('Xin chào!').disabled,false);h.button('Xin chào!').click();
  assert.deepEqual(h.sent,['Xin chào!']);assert.equal(h.host.querySelectorAll('.social-bubble').length,0);
  h.listeners.get('dm')({fno:9,mine:true,text:'Xin chào!',msgRef:42});assert.equal(h.host.querySelectorAll('.social-bubble').length,1);h.app.unmount();
});
test('DM switches serialize server selection and stale callbacks cannot unlock wrong thread',async()=>{
  const a=deferred(),b=deferred(),opened=[];const h=harness('messages',{dmOpen:id=>{opened.push(id);return id===9?a.promise:b.promise;}});
  h.app.mount(h.host,h.ctx,{who:{id:9,kind:'player',label:'A',dm:'free'}});await tick();
  h.app.onParams({who:{id:10,kind:'player',label:'B',dm:'free'}});await tick();assert.deepEqual(opened,[9]);
  a.resolve(0);await tick();assert.deepEqual(opened,[9,10]);assert.equal(h.button('Xin chào!').disabled,true);
  b.resolve(0);await tick();assert.equal(h.button('Xin chào!').disabled,false);h.app.unmount();
});
test('free typing requires both trust and friend permission; IME cannot send mid-composition',async()=>{
  const h=harness();h.setFree(false);h.app.mount(h.host,h.ctx,{who:{id:9,kind:'player',label:'Thu',dm:'free'}});await tick();
  let form=h.host.querySelector('form'),input=form.querySelector('input');assert.equal(input.disabled,true);input.value='Không gửi';h.event(form,'submit');assert.deepEqual(h.sent,[]);
  h.setFree(true);h.app.onParams({who:{id:9,kind:'player',label:'Thu',dm:'preset'}});await tick();assert.equal(h.host.querySelector('form').querySelector('input').disabled,true);
  h.app.onParams({who:{id:9,kind:'player',label:'Thu',dm:'free'}});await tick();form=h.host.querySelector('form');input=form.querySelector('input');input.value=' a\u0301   b ';h.event(input,'compositionstart');h.event(form,'submit');assert.deepEqual(h.sent,[]);h.event(input,'compositionend');h.event(form,'submit');assert.deepEqual(h.sent,['á b']);h.app.unmount();
});
test('DM reports use received message reference and reason, never friend number as netId',async()=>{
  const h=harness();h.app.mount(h.host,h.ctx,{who:{id:9,kind:'player',label:'Thu',dm:'free'}});await tick();
  h.listeners.get('dm')({fno:9,mine:false,text:'Tin nhận',msgRef:73});h.button('Tuỳ chọn cuộc trò chuyện').click();
  h.button('Báo cáo Thu').click();h.host.querySelector('select').value='3';h.button('Báo cáo tin nhắn gần nhất').click();assert.deepEqual(h.reports,[[0,3,73]]);h.app.unmount();
});
test('thread block requires explicit confirmation and cancel sends no request',async()=>{
  const blocked=[];const h=harness('messages',{http:{block:async id=>{blocked.push(id);return {ok:true};}}});h.app.mount(h.host,h.ctx,{who:{id:9,kind:'player',label:'Thu',dm:'free'}});await tick();h.button('Tuỳ chọn cuộc trò chuyện').click();h.button('Chặn người này').click();assert.deepEqual(blocked,[]);h.button('Huỷ').click();assert.deepEqual(blocked,[]);h.button('Chặn người này').click();h.button('Đồng ý chặn').click();await tick();assert.deepEqual(blocked,[9]);h.app.unmount();
});
test('account ownership invalidates mail responses',async()=>{
  const read=deferred();const h=harness('messages',{platform:()=>read.promise});h.app.mount(h.host,h.ctx,{});h.setOwner('other');read.resolve({ok:true,data:[{id:1,subjectVi:'Private',bodyVi:'Secret'}]});await tick();assert.doesNotMatch(h.host.textContent,/Private|Secret/);h.app.unmount();
});
test('session DMs received with the phone closed survive reopening and never cross accounts',async()=>{
  const h=harness();h.app.mount(h.host,h.ctx,{who:{id:9,kind:'player',label:'Thu',dm:'free'}});await tick();h.app.unmount();
  h.listeners.get('dm')({fno:9,mine:false,text:'Received while closed',msgRef:4});
  h.app.mount(h.host,h.ctx,{who:{id:9,kind:'player',label:'Thu',data:{dm:'free'}}});await tick();assert.match(h.host.textContent,/Received while closed/);assert.equal(h.host.querySelector('form').querySelector('input').disabled,false);
  h.app.unmount();h.setOwner('account-2');h.app.mount(h.host,h.ctx,{who:{id:9,kind:'player',label:'New friend',dm:'free'}});await tick();assert.doesNotMatch(h.host.textContent,/Received while closed/);h.app.unmount();
});
test('Linh history only exposes reached, allowed v32 message nodes',()=>{
  const node=(id,text)=>({id,message:true,text:{vi:text,en:text+' EN'}});
  const progress=[{status:'active',choices:{dialogue:{nodeId:'b'},dialogueDefinition:{version:32,nodes:[node('a','One'),node('b','Two'),node('c','Future')]}}},{status:'claimed',choices:{dialogueDefinition:{version:31,nodes:[node('old','Old')]}}}];
  assert.deepEqual(storyMessages(progress).map(m=>m.text),['One','Two']);assert.deepEqual(storyMessages(progress,'en').map(m=>m.text),['One EN','Two EN']);
});
test('old calls tab delegates actual call controller and history retains callable contact',()=>{
  const h=harness();configurePhoneCalls((node,ctx,person)=>{assert.equal(person.id,'npc');node.textContent='Ringing';});
  h.app.mount(h.host,h.ctx,{tab:'calls',who:{id:'npc'}});assert.equal(h.host.textContent,'Ringing');h.app.unmount();
  rememberCall({id:'npc',label:'Lâm',kind:'npc'},'Ended','12:00');h.app.mount(h.host,h.ctx,{});h.button('LâmEnded · 12:00').click();assert.deepEqual(h.calls[0],['calls',{who:{id:'npc',label:'Lâm',kind:'npc'}}]);h.app.unmount();
});
test('friends keeps NPC work, ride, directions and home actions reachable',async()=>{
  const h=harness('friends');h.app.mount(h.host,h.ctx,{tab:'contacts'});h.button('LâmCư dân trong phố').click();
  for(const text of ['Gọi','Nhắn','Chỉ đường','Hỏi việc','Gọi xe'])assert.ok(h.button(text),text);
  h.button('Chỉ đường').click();assert.equal(h.signals[0][0],'destination');assert.deepEqual(h.calls[0],['maps']);
  h.app.onParams({who:{id:9,label:'Thu',kind:'player',data:{dm:'free'}}});for(const text of ['Ghé nhà','Mời tới nhà','Huỷ kết bạn','Chặn'])assert.ok(h.button(text));h.app.unmount();
});
test('inline gifts share pending claim across detail navigation and update the active view only',async()=>{
  const pending=deferred();let claims=0;
  const h=harness('messages',{platform:async path=>path==='mail'?{ok:true,data:[{id:'inline/gift',subjectVi:'Quà',bodyVi:'Thư đầy đủ',attachments:[{kind:'money',amount:2000}]}]}:(claims++,pending.promise)});
  h.app.mount(h.host,h.ctx,{tab:'mail'});await tick();
  assert.match(h.host.querySelector('.social-mail-row').textContent,/2.000 đ/);
  h.button('Nhận quà').click();h.button('Nhận quà').click();assert.equal(claims,1);
  h.host.querySelector('.social-mail-row').querySelector('.social-row').click();
  assert.equal(h.button('Nhận quà').disabled,true);pending.resolve({ok:true});await tick();
  assert.equal(h.button('Đã nhận').disabled,true);assert.equal(claims,1);h.app.unmount();
});
test('friends party slots read server members, area IDs become place names, and NPC ride stays one tap away',async()=>{
  const h=harness('friends',{platform:async()=>({ok:true,data:{members:[{display_name:'Lan'},{display_name:'Thu'}]}}),http:{friends:async()=>({ok:true,friends:[{fno:9,displayName:'Thu',online:true,area:'opera'}]})}});
  h.app.mount(h.host,h.ctx,{});await tick();
  assert.equal(h.host.querySelector('.social-party-count').textContent,'2/4');
  assert.equal(h.host.querySelectorAll('.social-empty-slot').length,2);
  assert.match(h.host.querySelector('.social-friend').textContent,/Quảng trường Nhà hát lớn/);assert.doesNotMatch(h.host.textContent,/opera/);
  h.button('Gọi xe').click();assert.deepEqual(h.signals,[['moto']]);
  h.host.querySelector('.social-empty-slot').click();assert.match(h.host.textContent,/Quản lý nhóm & lời mời/);h.app.unmount();
});
test('late party snapshots cannot populate another account or view',async()=>{
  const pending=deferred(),h=harness('friends',{platform:()=>pending.promise});h.app.mount(h.host,h.ctx,{});await tick();h.setOwner('account-2');
  pending.resolve({ok:true,data:{members:[{display_name:'Private old party'}]}});await tick();assert.doesNotMatch(h.host.textContent,/Private old party/);h.app.unmount();
});
test('inbox utilities stay behind the header action; Back closes them and restores keyboard focus',()=>{
  const h=harness();let headerAction;h.ctx.shell.setHeader=v=>{if(v.action)headerAction=v.action;};h.app.mount(h.host,h.ctx,{});
  const trigger=new El('button');document.body.append(trigger);trigger.focus();const tools=h.host.querySelector('.social-inbox-tools');assert.equal(tools.hidden,true);
  headerAction.onClick();assert.equal(tools.hidden,false);assert.equal(document.activeElement,tools.querySelector('button'));
  assert.equal(h.app.onBack(),true);assert.equal(tools.hidden,true);assert.equal(document.activeElement,trigger);h.app.unmount();
});
test('friend code cross-age consent is never automatic; confirm is explicit',async()=>{
  const redeemed=[];const h=harness('friends',{http:{redeem:async(...args)=>{redeemed.push(args);return args.length===1?{ok:false,error:'friend_confirm'}:{ok:true};},makeCode:async()=>({ok:true,code:'ABCD'})}});
  h.app.mount(h.host,h.ctx,{});await tick();h.button('Thêm bạn & quyền riêng tư').click();const form=h.host.querySelector('form');form.querySelector('input').value='CODE';h.event(form,'submit');await tick();
  assert.deepEqual(redeemed,[['CODE']]);h.button('Huỷ').click();assert.equal(redeemed.length,1);
  h.event(form,'submit');await tick();h.button('Tôi đồng ý kết bạn').click();await tick();assert.deepEqual(redeemed,[['CODE'],['CODE'],['CODE',{confirm:true}]]);h.app.unmount();
});
test('cohort uses real authority; practice signals are only offered for server NPC fallback',async()=>{
  const h=harness('friends',{quest3:{residentCohort:async owner=>({ok:true,data:{npc:owner==='account-1'}})}});
  h.app.mount(h.host,h.ctx,{tab:'classmates'});h.button('Tìm bạn đồng khoá').click();await tick();h.button('Tập kết bạn với Linh · NPC').click();assert.ok(h.signals.some(s=>s[0]==='social:friend'&&s[1].npc===true));h.app.unmount();
});
test('groups use existing mission authority and do not fabricate members or XP bonuses',()=>{
  const h=harness('friends');h.app.mount(h.host,h.ctx,{tab:'groups'});
  h.button('Mở nhiệm vụ nhóm').click();
  assert.deepEqual(h.calls,[['talents',{tab:'group'}]]);
  assert.ok(h.button('Quản lý nhóm & lời mời'));
  assert.doesNotMatch(h.host.textContent,/20%|XP/);h.app.unmount();
});

test('call history keeps a selected, keyboard-reachable filter and undated story is labelled neutrally',async()=>{
 const h=harness();h.app.mount(h.host,h.ctx,{tab:'calls'});await tick();
 const tabs=h.host.querySelector('.social-tabs').querySelectorAll('button');
 assert.equal(tabs.filter(b=>b.getAttribute('aria-selected')==='true').length,1);
 assert.equal(tabs.filter(b=>b.tabIndex===0).length,1);
 h.app.onParams({});await tick();
 assert.ok(h.host.querySelectorAll('.social-label').some(n=>n.textContent==='Dẫn chuyện'));
 assert.equal(h.host.querySelectorAll('.social-label').some(n=>n.textContent==='Hôm nay'),false);
 h.app.unmount();
});

test('conversation menu overlays the existing log and Back closes one level, restoring the DM',async()=>{
 const h=harness();h.app.mount(h.host,h.ctx,{who:{id:9,kind:'player',label:'Thu',dm:'free'}});await tick();
 h.listeners.get('dm')({fno:9,mine:false,text:'Tin nhận',msgRef:73});
 h.button('Tuỳ chọn cuộc trò chuyện').click();assert.ok(h.host.querySelector('.social-menu'));
 assert.equal(h.host.querySelectorAll('.social-bubble').length,1,'opening menu preserves the conversation');
 assert.equal(h.app.onBack(),true);await tick();assert.equal(h.host.querySelector('.social-menu'),null);
 assert.equal(document.activeElement,h.button('Tuỳ chọn cuộc trò chuyện'),'closing menu restores keyboard focus');
 assert.equal(h.host.querySelectorAll('.social-bubble').length,1);assert.equal(h.button('Xin chào!').disabled,false);h.app.unmount();
});

test('friends keeps offline people outside the playing list while preserving message and detail actions',async()=>{
 const h=harness('friends',{http:{friends:async()=>({ok:true,friends:[{fno:9,displayName:'Thu',online:true,dm:'free'},{fno:10,displayName:'Minh',online:false,dm:'preset'}]})}});
 h.app.mount(h.host,h.ctx,{});await tick();
 const list=h.host.querySelector('.social-list'),offline=h.host.querySelector('.social-offline');
 assert.ok(list.textContent.includes('Thu'));assert.equal(list.textContent.includes('Minh'),false);
 assert.ok(offline.textContent.includes('1 bạn ngoại tuyến'));assert.ok(offline.textContent.includes('Minh'));
 assert.ok(h.button('Nhắn cho Minh'));assert.ok(h.button('Tuỳ chọn cho Minh'));
 assert.ok(h.host.querySelector('.social-tabs').textContent.includes('2'));
 h.app.unmount();
});
