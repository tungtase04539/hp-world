import {test} from 'node:test';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {greetNearby,openJobExperience} from '../js/discover_actions.js';
import {nearestExperience} from '../js/map2/core.js';
const spots=JSON.parse(readFileSync(new URL('../content/discover/spots.json',import.meta.url)));
test('cluster taps choose the nearest visible experience, respecting filters',()=>{
 for(const kind of ['exercise','shuttle','chess']){const s=spots.find(s=>s.kind===kind);assert.equal(nearestExperience(spots,s,20),s);assert.equal(nearestExperience(spots,s,100,kind),s);}
 assert.equal(nearestExperience(spots,{x:9999,z:9999},20),null);
});
test('cooldown and disabled toasts preserve unannounced first visits',()=>{
 const greeted=new Set();let at=0,sent=0;
 const visit=(id,now,enabled=true)=>greetNearby({s:{id},distance:10,greeted,enabled,now,lastToast:at,send:()=>sent++,save:stamp=>at=stamp});
 visit('a',180000);visit('b',180000);visit('c',360000,false);
 assert.deepEqual([...greeted],['a']);visit('b',360000);visit('c',540000);
 assert.equal(sent,3);assert.deepEqual([...greeted],['a','b','c']);visit('a',720000);assert.equal(sent,3);
});
test('public online boot enables existing job service, content and hosts without QA flags',()=>{
 const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
 assert.match(main,/quest3: true/);assert.match(main,/const QUEST3_ON = !!net \|\|/);assert.match(main,/buildNPCs\(scene, world, PLAY_RADIUS, questEntries\)/);assert.doesNotMatch(main,/if \(!QUEST3_ON\) throw/);
 const expression=main.match(/const QUEST3_ON = (.*);/)[1];
 for(const online of [false,true])assert.equal(vm.runInNewContext(expression,{net:{online},qaAllowed:()=>false,params:new URLSearchParams()}),true);
 assert.equal(vm.runInNewContext(expression,{net:null,qaAllowed:()=>false,params:new URLSearchParams('quest3=1')}),false);
 let clicked=0,notice=0;openJobExperience({getElementById:()=>({click:()=>clicked++})},()=>notice++);
 openJobExperience({getElementById:()=>null},()=>notice++);assert.equal(clicked,1);assert.equal(notice,1);
});
