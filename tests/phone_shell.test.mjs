import test from 'node:test';
import assert from 'node:assert/strict';
import {createShellScope} from '../js/phone/chrome.js';

test('an unmounted app cannot replace the next app header, tabs or back handler',()=>{
  const calls=[];let current=true;
  const scope=createShellScope(Object.fromEntries(['header','tabs','back'].map(key=>[key,value=>calls.push([key,value])])),()=>current);
  scope.api.setHeader({title:'Ví'});scope.api.setAction(null);scope.api.setTabs({active:'shop'});
  const handler=()=>true;scope.api.setBackHandler(handler);
  assert.deepEqual(calls,[['header',{title:'Ví'}],['header',{action:null}],['tabs',{active:'shop'}],['back',handler]]);
  current=false;scope.api.setHeader({title:'stale'});assert.equal(calls.length,4);
  current=true;scope.dispose();scope.api.setTabs(null);scope.api.setBackHandler(handler);assert.equal(calls.length,4);
});
