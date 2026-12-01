import test from 'node:test';
import assert from 'node:assert/strict';
import { createVoice, voicePolicy, createRealtimeProvider, loadRealtimeCredentials } from '../src/game/voice.js';

function fixture(n=2,provider=createRealtimeProvider(null),enabled=true) {
  let clock=100000, friendsOn=true, isBlocked=false;
  const players=Array.from({length:n},(_,i)=>({accountId:`a${i}`,netId:i+1,kind:'full',state:'active',ageBand:'18+',trust:{level:2},lastSanctionMs:0,
    entity:{x:i,z:0,y:2,channel:1},out:[],conn:{send(bytes){players[i].out.push(JSON.parse(new TextDecoder().decode(bytes)));}}}));
  const friends={fnoOf:()=>friendsOn?1:0,byFno:(a,f)=>f===1?{friendId:a==='a0'?'a1':'a0'}:null,prefsOf:()=>({showOnline:true})};
  const svc=createVoice({sessions:{active:players},social:{blocked:()=>isBlocked,sessionOf:a=>players.find(p=>p.accountId===a)},friends,provider,enabled,now:()=>clock});
  return {players,svc,advance:n=>clock+=n,block:()=>isBlocked=true,unfriend:()=>friendsOn=false,config:async()=>{for(const p of players)await svc.handle(p,{type:'voice.config',proximity:true,microphone:true});},last:(s,t)=>s.out.filter(m=>m.type===t).at(-1)};
}

test('adult nearby default is granted only by eligible server policy; minors remain opt-in',()=>{
 const s=fixture().players[0];
 assert.equal(voicePolicy(s).defaultProximity,true);
 s.ageBand='16-17';assert.equal(voicePolicy(s).defaultProximity,false);assert.equal(voicePolicy(s).proximity,true);
 s.ageBand='18+';s.trust.level=1;assert.equal(voicePolicy(s).defaultProximity,false);
 s.trust.level=2;s.state='closed';assert.equal(voicePolicy(s).defaultProximity,false);
});

test('deployment switch closes eligible adults without ICE, signaling or SFU calls',async()=>{
 let upstream=0;const f=fixture(2,{mode:'cloudflare',ice:async()=>{upstream++;return [];},sfu:async()=>{upstream++;}},false);
 assert.ok(f.players.every(p=>voicePolicy(p).enabled));await f.config();
 for(const p of f.players){
  assert.equal(f.last(p,'voice.policy').available,false);assert.equal(f.last(p,'voice.policy').enabled,false);
  assert.deepEqual(f.last(p,'voice.roster').peers,[]);
  await f.svc.handle(p,{type:'voice.call',action:'invite',target:1});
  await f.svc.handle(p,{type:'voice.signal',to:p===f.players[0]?2:1,description:{type:'offer',sdp:'private-host'}});
  await f.svc.handle(p,{type:'voice.sfu',reqId:'1',slot:'publish',operation:'create'});
 }
 f.svc.sweep();assert.equal(upstream,0);
 assert.ok(f.players.every(p=>p.out.every(m=>['voice.policy','voice.roster'].includes(m.type))));
});
test('voice age and trust fail closed; guests and missing data cannot capture',()=>{
  const {players:[s]}=fixture();assert.equal(voicePolicy(s).enabled,true);
  for(const band of [null,'u12','12-13','14-15','invalid'])assert.equal(voicePolicy({...s,ageBand:band}).enabled,false);
  assert.equal(voicePolicy({...s,kind:'guest'}).enabled,false);
  assert.equal(voicePolicy({...s,kind:undefined}).enabled,false);
  assert.equal(voicePolicy({...s,trust:null}).enabled,false);
  assert.equal(voicePolicy({...s,trust:{level:1}}).proximity,false);
});
test('nearest max six, distance, channels and blocks authorize every signal',async()=>{
  const f=fixture(9);await f.config();const a=f.players[0];
  assert.ok(f.svc.peers(a).length>0 && f.svc.peers(a).length<=6);
  await f.svc.handle(a,{type:'voice.signal',to:9,description:{type:'offer',sdp:'x'}});
  assert.equal(f.players[8].out.some(m=>m.type==='voice.signal'),false);
  await f.svc.handle(a,{type:'voice.signal',to:2,description:{type:'offer',sdp:'x'}});
  assert.equal(f.last(f.players[1],'voice.signal').from,1);
  f.players[1].entity.channel=2;assert.equal(f.svc.peers(a).some(p=>p.s===f.players[1]),false);
  for(const p of f.players.slice(1))p.entity.x=26;assert.equal(f.svc.peers(a).length,0);
  f.players[1].entity.x=2;f.players[1].entity.channel=1;f.block();assert.equal(f.svc.peers(a).length,0);
});
test('friend call invitation, answer, busy, revocation and spoof rejection',async()=>{
  const f=fixture(3);await f.config();const [a,b,c]=f.players;
  await f.svc.handle(a,{type:'voice.call',action:'invite',target:1});const call=f.last(b,'voice.call');assert.equal(call.action,'incoming');
  await f.svc.handle(c,{type:'voice.call',action:'accept',callId:call.callId});assert.equal(f.svc.peers(a).some(p=>p.kind==='call'),false);
  await f.svc.handle(b,{type:'voice.call',action:'accept',callId:call.callId});assert.equal(f.svc.peers(a)[0].kind,'call');
  f.unfriend();f.svc.sweep();assert.equal(f.last(a,'voice.call').action,'ended');
});
test('DND and invitation limits; unknown target does not disclose existence',async()=>{
  const f=fixture();await f.config();const [a,b]=f.players;
  await f.svc.handle(b,{type:'voice.config',dnd:true});
  for(let i=0;i<4;i++)await f.svc.handle(a,{type:'voice.call',action:'invite',target:1});
  assert.equal(f.last(a,'voice.call').action,'denied');assert.equal(b.out.some(m=>m.type==='voice.call'),false);
  await f.svc.handle(b,{type:'voice.config',dnd:false});await f.svc.handle(a,{type:'voice.call',action:'invite',target:1});assert.equal(f.last(a,'voice.call').action,'denied');
  f.advance(61000);await f.svc.handle(a,{type:'voice.call',action:'invite',target:1});assert.equal(f.last(a,'voice.call').action,'ringing');
  f.advance(31000);f.svc.sweep();assert.equal(f.last(a,'voice.call').action,'missed');
});
test('provider keeps secrets backend-only, short TURN credentials and correct API methods',async()=>{
  assert.equal(loadRealtimeCredentials('missing-voice-credentials.json'),null);assert.deepEqual(await createRealtimeProvider(null).ice(),[]);
  const requests=[];const p=createRealtimeProvider({appId:'app',appSecret:'secret',turnKeyId:'key',turnKeyToken:'token'},async(url,opts)=>{requests.push({url,opts});return {ok:true,json:async()=>({iceServers:[{urls:'turn:example.test',credential:'ephemeral'}]})};});
  assert.equal((await p.ice())[0].credential,'ephemeral');assert.equal(JSON.parse(requests[0].opts.body).ttl,300);
  await p.sfu('owned','tracks/close',{});assert.equal(requests[1].opts.method,'PUT');assert.equal(requests[1].opts.headers.Authorization,'Bearer secret');
  await assert.rejects(p.sfu('owned','arbitrary',{}));
});
test('SFU session ownership, authorized tracks and server revocation',async()=>{
  let seq=0;const requests=[];
  const provider={mode:'cloudflare',ice:async()=>[],sfu:async(sessionId,operation,body)=>{
    requests.push({sessionId,operation,body});
    if(operation==='sessions/new')return {sessionId:`owned-${++seq}`,appSecret:'must-not-leak'};
    return {tracks:(body.tracks||[]).map(t=>({...t,mid:'0'})),sessionDescription:{type:'answer',sdp:'test'}};
  }};
  const f=fixture(2,provider);await f.config();const [a,b]=f.players;
  const request=(s,operation,slot,rest={})=>f.svc.handle(s,{type:'voice.sfu',reqId:String(requests.length),operation,slot,...rest});
  await request(a,'create','publish');await request(a,'publish','publish',{description:{type:'offer',sdp:'x'},mid:'0',sessionId:'foreign'});
  assert.equal(requests[1].sessionId,'owned-1');
  await request(b,'create',1);await request(b,'subscribe',1,{sessionId:'foreign',trackName:'foreign'});
  assert.equal(requests[3].body.tracks[0].sessionId,'owned-1');assert.equal(requests[3].body.tracks[0].trackName,'voice');
  await request(a,'create',999);assert.equal(f.last(a,'voice.sfu').error,'denied');
  assert.equal(JSON.stringify(a.out).includes('must-not-leak'),false);
  f.block();f.svc.sweep();await Promise.resolve();assert.ok(requests.some(r=>r.operation==='tracks/close'&&r.sessionId==='owned-2'));
});
test('cross adult/minor voice is closed even for friends; age revocation ends live calls',async()=>{
  const f=fixture();await f.config();const [a,b]=f.players;
  b.ageBand='16-17';assert.equal(f.svc.peers(a).length,0);
  await f.svc.handle(a,{type:'voice.call',action:'invite',target:1});assert.equal(f.last(a,'voice.call').action,'denied');
  b.ageBand='18+';await f.svc.handle(a,{type:'voice.call',action:'invite',target:1});const c=f.last(b,'voice.call');
  await f.svc.handle(b,{type:'voice.call',action:'accept',callId:c.callId});b.ageBand='14-15';f.svc.sweep();assert.equal(f.last(a,'voice.call').action,'ended');
});
test('SFU revocation racing publication closes tracks returned after revoke',async()=>{
  let finish;const requests=[];
  const provider={mode:'cloudflare',ice:async()=>[],sfu:async(sessionId,operation,body)=>{
    requests.push({sessionId,operation,body});
    if(operation==='sessions/new')return {sessionId:'racing'};
    if(operation==='tracks/new')return new Promise(resolve=>{finish=()=>resolve({tracks:[{mid:'0'}]});});
    return {};
  }};
  const f=fixture(2,provider);await f.config();const a=f.players[0];
  await f.svc.handle(a,{type:'voice.sfu',reqId:'new',operation:'create',slot:'publish'});
  const pending=f.svc.handle(a,{type:'voice.sfu',reqId:'pub',operation:'publish',slot:'publish',description:{type:'offer',sdp:'x'},mid:'0'});
  await Promise.resolve();
  await f.svc.handle(a,{type:'voice.config',proximity:false,microphone:false});f.svc.sweep();
  finish();await pending;await new Promise(resolve=>setImmediate(resolve));
  const close=requests.find(r=>r.operation==='tracks/close');assert.deepEqual(close.body.tracks,[{mid:'0'}]);
  assert.equal(f.last(a,'voice.sfu').error,'denied');
});

test('Cloudflare calls always relay and redact every forwarded player address',async()=>{
 const f=fixture(2,{mode:'cloudflare',ice:async()=>[]});await f.config();const [a,b]=f.players;
 await f.svc.handle(a,{type:'voice.call',action:'invite',target:1});await f.svc.handle(b,{type:'voice.call',action:'accept',callId:f.last(b,'voice.call').callId});
 assert.equal(f.last(a,'voice.roster').peers[0].relay,true);
 for(const type of ['host','srflx'])await f.svc.handle(a,{type:'voice.signal',to:2,candidate:{candidate:`candidate:1 1 udp 1 192.168.1.4 123 typ ${type}`}});
 assert.equal(f.last(b,'voice.signal'),undefined);
 const relay='candidate:2 1 udp 1 203.0.113.1 123 typ relay raddr 198.51.100.2 rport 345';
 await f.svc.handle(a,{type:'voice.signal',to:2,candidate:{candidate:relay,address:'198.51.100.2'}});
 assert.doesNotMatch(JSON.stringify(f.last(b,'voice.signal')),/198\.51\.100\.2/);
 await f.svc.handle(a,{type:'voice.signal',to:2,description:{type:'offer',sdp:'o=- 1 1 IN IP4 192.168.1.4\r\nc=IN IP4 198.51.100.2\r\na=candidate:1 1 udp 1 192.168.1.4 123 typ host\r\na='+relay+'\r\n'}});
 assert.doesNotMatch(JSON.stringify(f.last(b,'voice.signal')),/192\.168\.1\.4|198\.51\.100\.2|typ host|typ srflx/);
});

test('C2 club voice is SFU-only, isolates rooms, and revokes membership',async()=>{
  let allowed=true;
  const players=Array.from({length:3},(_,i)=>({accountId:'c'+i,netId:i+1,kind:'full',state:'active',ageBand:'18+',trust:{level:2},entity:{x:i*100,z:0,y:0,channel:1},conn:{send(){}}}));
  const options={sessions:{active:players},social:{blocked:()=>false},friends:{},provider:{mode:'cloudflare',ice:async()=>[]},authorizeClub:async()=>allowed};
  const svc=createVoice(options);
  for(const p of players)await svc.handle(p,{type:'voice.config',microphone:true});
  await svc.joinClub(players[0],'club:a');await svc.joinClub(players[1],'club:a');await svc.joinClub(players[2],'club:b');
  assert.deepEqual(svc.peers(players[0]).map(p=>[p.s.netId,p.kind]),[[2,'club']]);
  allowed=false;await svc.refreshClubs();assert.deepEqual(svc.peers(players[0]),[]);
  await assert.rejects(svc.joinClub(players[0],'club:a'));
  await assert.rejects(createVoice({...options,provider:{mode:'local-direct'}}).joinClub(players[0],'club:a'));
});
