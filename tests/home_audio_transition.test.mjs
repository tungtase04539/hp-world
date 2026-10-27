import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Keep the actual Home state machine; stub scene/DOM rendering so the fade can
// remain pending exactly as it does between real animation frames.
let source=fs.readFileSync(new URL('../js/home.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'');
source=`const lang='vi',registerPhoneApp=()=>{},closePhone=()=>{},FURNITURE=[],HOME_ACCESS=[],validLayout=()=>true,createHomeScene=()=>({update(){},dispose(){}}),addInteraction=()=>{},rbData=()=>({nB:0});\n`+source;
const {initHome}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('Home protects sparse indoor audio frames before the awaited fade and resets on failure',async()=>{
  const previousDocument=globalThis.document,previousStorage=globalThis.localStorage;
  globalThis.document={createElement:()=>({}),head:{append(){}},body:{classList:{remove(){}}}};
  globalThis.localStorage={getItem:()=>null};
  try{
    let indoor=false,release,atFade=false;
    const game={audio:{setInterior(v){indoor=v;}},ui:{toast(){}},interior:{active:false,adopt(){indoor=false;},transition:async()=>{atFade=true;await new Promise(r=>release=r);throw Error('scene_failed');}}};
    const home=initHome(game),enter=home.enter();
    assert.equal(home.active,true);assert.equal(atFade,true);
    assert.equal(indoor,true,'main renders sparse indoor frames while Home room exists');
    release();await enter;assert.equal(home.active,false);assert.equal(indoor,false);
  }finally{globalThis.document=previousDocument;globalThis.localStorage=previousStorage;}
});
