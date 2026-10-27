import test from 'node:test';
import assert from 'node:assert/strict';
import {certifyTour} from '../tools/qa/ov7a_acceptance.mjs';
function evidence(device='pc'){
 const ids=Array.from({length:18},(_,i)=>`story.${Math.floor(i/3)+1}.${i%3+1}`);
 const actor={connected:true,mobile:device==='phone',errors:[],midTourRestart:{questId:'story.3.1',reloaded:true},reconnected:true,reloadOnline:true};
 return {device,compose:{status:'PASS',cleaned:true,capacity:100,checks:{connected100:true,person101Queued:{position:1},person101Admitted:true,accountsSurviveRestart:101}},tour:{complete:true,online:true,fixture:false,fast:false,mobile:device==='phone',input:device==='phone'?'touch':'keyboard',seconds:1980,errors:[],chapters:ids.map(id=>({id})),postcardSaved:true},progress:{readOnly:true,complete:true,quests:ids.map(quest_id=>({quest_id,status:'claimed'})),stamps:['stamp.opera','stamp.breakfast','stamp.quanhoa','stamp.lechan','stamp.tambac','stamp.chosat','stamp.port']},browser:device==='pc'?[actor]:[{connected:true,mobile:false,errors:[]},{connected:true,mobile:false,errors:[]},actor,{connected:true,mobile:true,errors:[],rotatedResponseDropped:true}]};
}
test('certification accepts complete keyboard/touch evidence with no minimum timing',()=>{
 for(const device of ['pc','phone'])for(const seconds of [0,1500,1980])for(const fast of [false,true]){const e=evidence(device);e.tour.seconds=seconds;e.tour.fast=fast;assert.equal(certifyTour(e).status,'PASS');}
});
test('certification refuses incomplete durable progress, padded/invalid timing and failed cleanup',()=>{
 const changes=[e=>e.progress.stamps.pop(),e=>e.progress.quests[17].status='active',e=>e.tour.chapters.reverse(),e=>e.tour.postcardSaved=false,e=>e.compose.cleaned=false,e=>e.compose.checks.person101Admitted=false,e=>e.tour.fixture=true,e=>e.browser[0].errors.push('uncaught'),e=>e.tour.seconds=1980.001,e=>e.tour.seconds=NaN];
 for(const change of changes){const e=evidence();change(e);assert.throws(()=>certifyTour(e));}
 const phone=evidence('phone');phone.browser.pop();assert.throws(()=>certifyTour(phone));
});
