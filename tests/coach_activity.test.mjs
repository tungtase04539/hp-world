import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createCoach} from '../js/coach/index.js';
const source=fs.readFileSync(new URL('../js/coach/index.js',import.meta.url),'utf8');
test('check-in coach resolves an unfinished route tile before its tab, then resolves collect at the destination',()=>{
 const route={id:'route'},tab={id:'tab'},stamp={id:'stamp'},targets=new Map([['life.checkin.route',route],['life.checkin.tab',tab]]);
 const resolve=new Function('lookup','doc','visible',source.slice(source.indexOf('  function resolve('),source.indexOf('  function unmark('))+';return resolve;')(key=>targets.get(key),{getElementById:()=>null,querySelectorAll:()=>[]},()=>false);
 assert.equal(resolve('life.checkin'),route);targets.set('life.checkin',stamp);assert.equal(resolve('life.checkin'),stamp);
});
test('coach uses a transparent manual top-layer popover, raises after activity open and cleans up',()=>{
 const nodes=new Map(),events=new Map();let shown=0,hidden=0,open=false;
 const node=()=>({style:{},append(){},classList:{add(){},remove(){},toggle(){}},setAttribute(k,v){this[k]=v;},getAttribute(){},closest:()=>null,getBoundingClientRect:()=>({left:10,top:100,bottom:144,width:120,height:44}),remove(){}});
 const root=node();root.querySelector=sel=>{if(!nodes.has(sel))nodes.set(sel,node());return nodes.get(sel);};root.matches=()=>open;root.showPopover=()=>{open=true;shown++;};root.hidePopover=()=>{open=false;hidden++;};
 const target=node();target.dataset={coach:'life.cafe.drink'};
 const doc={documentElement:{lang:'vi'},body:{append(){}},createElement:()=>root,getElementById:()=>null,querySelectorAll:()=>[target],addEventListener:(key,fn)=>events.set(key,fn),removeEventListener:key=>events.delete(key)};
 const win={performance:{now:()=>1000},localStorage:{getItem:()=>null},requestAnimationFrame:()=>1,cancelAnimationFrame(){},innerWidth:390,innerHeight:844,getComputedStyle:()=>({visibility:'visible'})};
 const coach=createCoach({document:doc,window:win,isTouch:()=>true});coach.point('life.cafe.drink',{text:'Chọn nước'});
 assert.equal(root.hidden,false);assert.equal(root.popover,'manual');assert.equal(root.style.background,'transparent');assert.equal(shown,1);
 events.get('hp3d:activity-open')();assert.equal(shown,2);assert.equal(open,true);coach.clear();assert.equal(open,false);assert.ok(hidden>=2);coach.destroy();assert.equal(events.size,0);
});

test('a coach created after activity-open suppresses world targets and keeps in-panel targets',()=>{
 const activity={open:true},nodes=new Map(),target={dataset:{coach:'life.cafe.drink'},closest:s=>s==='#activityOverlay'?activity:null,getBoundingClientRect:()=>({left:20,top:120,bottom:164,width:100,height:44}),getAttribute(){},classList:{add(){},remove(){}}};
 const node=()=>({style:{},hidden:true,append(){},classList:{add(){},remove(){},toggle(){}},setAttribute(){},remove(){}});
 const root=node();let popover=false;
 root.querySelector=s=>{if(!nodes.has(s))nodes.set(s,node());return nodes.get(s);};root.matches=()=>popover;root.showPopover=()=>popover=true;root.hidePopover=()=>popover=false;
 const doc={documentElement:{lang:'vi'},body:{append(){}},createElement:()=>root,getElementById:id=>id==='activityOverlay'?activity:null,querySelectorAll:()=>[target],addEventListener(){},removeEventListener(){}};
 let time=1000;const win={performance:{now:()=>time},localStorage:{getItem:()=>null},requestAnimationFrame:()=>1,cancelAnimationFrame(){},innerWidth:390,innerHeight:844,getComputedStyle:()=>({visibility:'visible'})};
 const coach=createCoach({document:doc,window:win,world:{project:()=>({x:0,y:0,z:0})},isTouch:()=>true});
 coach.point({x:0,z:0},{world:true});assert.equal(root.hidden,true);assert.equal(popover,false);
 time+=120;coach.point('life.cafe.drink');assert.equal(root.hidden,false);assert.equal(popover,true);
 activity.open=false;time+=120;coach.point({x:0,z:0},{world:true});assert.equal(root.hidden,false,'world hints resume after closing');coach.destroy();
});
