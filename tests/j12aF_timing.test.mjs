import test from 'node:test';
import assert from 'node:assert/strict';
import {FishSession} from '../js/hobby/fish_state.js';
import {FISHING_SPOTS} from '../js/shared/fish_spots.js';
const iso=n=>new Date(n).toISOString();
for(const reaction of [350,700])for(const runs of [0,1])for(const rtt of [0,150])test(`F4 reaction ${reaction} ms, seed runs ${runs}, RTT ${rtt} ms`,async()=>{
 let now=100000,castAt=100000;while(((castAt^Math.floor(castAt/65536))>>>0)%2!==runs)castAt++;
 const biteAt=castAt+4000,expiresAt=biteAt+2800,calls=[],events=[];let releaseAt=Infinity,pressAt=biteAt+reaction,pending=null;
 const s=new FishSession({now:()=>now,rtt:()=>rtt,command:action=>{calls.push({action,at:now});return new Promise(resolve=>pending={at:now+rtt,resolve,value:action==='cast'?{castAt:iso(castAt),biteAt:iso(biteAt),expiresAt:iso(expiresAt)}:{caught:now+rtt<expiresAt,fishId:'fish_ca_doi'}});},event:e=>{events.push({event:e,at:now});if(e==='run')releaseAt=now+reaction;if(e==='resume')pressAt=now+reaction;}});
 s.start(FISHING_SPOTS[0],FISHING_SPOTS[0],false,true);s.press();
 for(;now<=expiresAt+6000;now+=10){if(pending&&now>=pending.at){pending.resolve(pending.value);pending=null;await Promise.resolve();}if(now>=releaseAt){s.release();releaseAt=Infinity;}if(now>=pressAt){s.press();pressAt=Infinity;}s.step(.01,now);if(calls.some(c=>c.action==='reel'))break;}
 if(pending){pending.resolve(pending.value);await Promise.resolve();}
 const reel=calls.find(c=>c.action==='reel'),margin=reel?expiresAt-reel.at:null;
 console.log(JSON.stringify({reaction,runs,rtt,actualRuns:s.runs,margin,events:events.filter(e=>['run','resume','catch','miss'].includes(e.event))}));
 assert.ok(reel,'reel must be sent');assert.equal(s.runs,runs,'zero/one seed policy');assert.ok(margin>=(reaction===350?600:1),'margin before expiry: '+margin);assert.equal(calls.filter(c=>c.action==='reel').length,1);assert.equal(s.caught,true,'fake authority must receive the reel in time');
});
test('F4 holding at the deadline sends once even during a run and fills presentation immediately',async()=>{
 let now=100000;const calls=[];const s=new FishSession({now:()=>now,rtt:()=>150,command:async action=>{calls.push(action);return action==='cast'?{castAt:iso(now),biteAt:iso(now+4000),expiresAt:iso(now+6800)}:{caught:true,fishId:'fish_ca_doi'};}});
 s.start(FISHING_SPOTS[0],FISHING_SPOTS[0],false,true);s.press();s.step(.55,now);await Promise.resolve();s.step(.9,now);now=s.biteAt;s.step(0,now);s.press();s.step(.3,now);s.runLock=true;now=s.expiresAt-500;s.step(0,now);assert.equal(s.progress,1);assert.equal(calls.filter(c=>c==='reel').length,1);s.step(.01,now+10);assert.equal(calls.filter(c=>c==='reel').length,1);
});
