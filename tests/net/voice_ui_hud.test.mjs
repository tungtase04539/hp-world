import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDocument} from './dom_stub.mjs';
import {createVoiceUI} from '../../js/ui/voice.js';
test('V holds only local voice, G does not talk; HUD ring follows local speaking changes',()=>{
  globalThis.document=makeDocument();globalThis.window=new EventTarget();
  const holds=[],signals=[],initial={policy:{enabled:true,proximity:true,calls:true},microphone:true,peers:[],speaking:false};
  document.addEventListener('hp:hud-mic',e=>signals.push(e.detail));
  const ui=createVoiceUI({snapshot:()=>initial,hold:on=>holds.push(on)},{friends:async()=>[],nameOf:()=>''});
  const key=(type,code)=>{const e=new Event(type);Object.defineProperties(e,{code:{value:code},target:{value:{tagName:'BODY'}}});window.dispatchEvent(e);};
  key('keydown','KeyV');key('keyup','KeyV');key('keydown','KeyG');assert.deepEqual(holds,[true,false]);
  ui.update({...initial,speaking:true});ui.update({...initial,speaking:true});ui.update({...initial,speaking:false});assert.deepEqual(signals,[false,true,false]);
});
