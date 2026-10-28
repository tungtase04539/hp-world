import test from 'node:test';
import assert from 'node:assert/strict';
import {createShellScope} from '../js/phone/chrome.js';
import {phoneGameClock} from '../js/phone/home.js';
import {readPhoneSummary} from '../js/phone/summary.js';

test('home summary uses read-only snapshots and never invents values on errors',async()=>{
  const args=[];
  const summary=await readPhoneSummary({
    economy(...a){args.push(a);return {ok:true,data:{balance:1234}};},
    social:{http:{friends(...a){args.push(a);return {ok:true,friends:[{online:true},{online:false},{online:true}]};}}},
    tourStamps(...a){args.push(a);return {ok:true,data:{stamps:['a','a','b']}};},
  });
  assert.deepEqual(args,[[],[],[]]);assert.deepEqual(summary,{balance:1234,friends:2,stamps:2});
  assert.deepEqual(await readPhoneSummary({economy:()=>Promise.reject(Error('offline'))}),{});
});

test('shell extracts game time without legacy weather emoji or NaN greeting',()=>{
  assert.equal(phoneGameClock({dayNight:{clockString:'☀️ 12:00'}}),'12:00');
  assert.equal(phoneGameClock({dayNight:{clockString:'🌙 22:36'}}),'22:36');
  assert.equal(phoneGameClock({}),'08:00');
});

test('an unmounted app cannot replace the next app header, tabs or back handler',()=>{
  const calls=[];let current=true;
  const scope=createShellScope(Object.fromEntries(['header','tabs','back'].map(key=>[key,value=>calls.push([key,value])])),()=>current);
  scope.api.setHeader({title:'Ví'});scope.api.setAction(null);scope.api.setTabs({active:'shop'});
  const handler=()=>true;scope.api.setBackHandler(handler);
  assert.deepEqual(calls,[['header',{title:'Ví'}],['header',{action:null}],['tabs',{active:'shop'}],['back',handler]]);
  current=false;scope.api.setHeader({title:'stale'});assert.equal(calls.length,4);
  current=true;scope.dispose();scope.api.setTabs(null);scope.api.setBackHandler(handler);assert.equal(calls.length,4);
});
