import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {startI1Client} from '../../js/v2/integration/boot.js';
import {installI1Materials} from '../../js/v2/integration/materials.js';
import {createV2Registry} from '../../js/v2/registry.js';

test('I1h rejected shared material fetch leaves the real v2 boot running',async()=>{
  const registry=createV2Registry();registry.init({v2:{buildFlag:true}});
  const game={v2:{search:'?v2=1&gfx2=materials'},tier:1,scene:{isScene:true},camera:{isCamera:true},renderer:{},
    pState:{pos:{x:0,z:0}},surfaceY:()=>0,net:{online:false},ui:{},soOptions:{setInterval:fn=>fn,clearInterval(){}}};
  const oldHp=globalThis.__hp,oldFetch=globalThis.fetch,warnings=[];
  globalThis.__hp={renderer:game.renderer,gfx:{profile:{id:'T1'}}};
  let fetches=0,worldStarts=0,client;
  globalThis.fetch=async()=>{fetches++;throw Error('I1h fixture rejected graphics fetch');};
  try{
    client=await startI1Client(game,{registry,storage:null,eventTarget:new EventTarget(),warn:(...args)=>warnings.push(args),
      fetch:async url=>new Response(await fs.readFile(new URL(url))),setInterval:fn=>fn,clearInterval(){},
      startWorld:async()=>{worldStarts++;return {dispose(){}};},
      installSpecial:()=>({setLotStates(){},dispose(){}}),mountNeeds:()=>({refresh(){},dispose(){}})});
    assert.ok(fetches>0);assert.equal(worldStarts,1);assert.equal(client.current(),true);
    assert.equal(game.i1Materials.library,null);assert.equal(game.i1Materials.availability,'unavailable');
    assert.equal(warnings.length,1);assert.equal(warnings[0][0],'[v2] materials unavailable');
    const handle=game.i1Materials;client.dispose();assert.equal(handle.snapshot().disposed,true);
    assert.equal(game.i1Materials,undefined);
    // A failed install is not cached forever: switching off materials can retry
    // even though XB9 itself retains its failed page-session input promise.
    game.v2.search='?v2=1&gfx2=core';
    const retry=await installI1Materials(game);
    assert.equal(retry.snapshot().availability,'materials_disabled');assert.equal(game.i1Materials,retry);retry.dispose();
  }finally{client?.dispose();globalThis.__hp=oldHp;globalThis.fetch=oldFetch;}
});
