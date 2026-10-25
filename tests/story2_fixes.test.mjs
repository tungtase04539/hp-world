import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../lib/three.module.js';
import {createStory2Staging} from '../js/ui/story2_staging.js';
import {createStory2Actions} from '../js/ui/story2_actions.js';
import {emit} from '../js/gamehooks.js';

const object=(x,z)=>({position:new Vector3(x,1,z),scale:new Vector3(1,1,1),visible:true});
for(const npc4 of [false,true])test(`scene lease restores public job NPCs, labels, boards and homes (NPC4=${npc4})`,()=>{
  const npcs=['linh_sang','phuc_anh','thao_hoa','truc_so','sau_bien3'].map(id=>({data:{id,x:-208,z:190,active:true},rig:{group:object(-208,190)},sprite:object(-208,190),board:object(-208,190)}));
  const actors=npcs.map(namedRef=>({namedRef,x:-208,y:1,z:190,home:{x:-208,z:190}}));
  const ctx={npcs,npc4:npc4?{actors}:null,surfaceY:()=>2},staging=createStory2Staging(ctx);
  const original=JSON.stringify({npcs,actors});
  for(const id of ['story.1.1','story.2.2','story.6.3']){
    staging.apply(id);
    if(npc4)for(const a of actors)if(a.namedRef.data.storyAnchor){const p=a.namedRef.data.storyAnchor;Object.assign(a,{x:p.x,z:p.z,y:2,home:{...p}});}
    for(const n of npcs){n.data.active=!n.data.storySceneHidden;n.sprite.scale.set(3.6,.9,1);n.board.visible=!n.data.active;}
    staging.restore();staging.restore();
    assert.equal(JSON.stringify({npcs,actors}),original,id+' returns to public authority coordinates');
  }
  staging.apply('story.2.2');staging.apply('story.6.3');staging.restore();
  assert.equal(JSON.stringify({npcs,actors}),original,'rerenders and scene switches retain the original snapshot');
});

test('final meal never ACKs from waiting or reopening; only the real meal event unlocks it',()=>{
  const oldDocument=globalThis.document,oldNow=Date.now;
  globalThis.document={addEventListener(){},removeEventListener(){}};
  let time=0,renders=0;Date.now=()=>time;
  const q={id:'story.6.3',version:32},node={id:'meal',ack:'food:eaten'};
  const actions=createStory2Actions({ctx:{pState:{pos:{x:17,z:70},sit:true}},progress:()=>[],render:()=>renders++,button(){},append(){},lang:()=> 'vi'});
  try{
    assert.equal(actions.bind(q,{},node).ready,false);
    time=60000;actions.tick();assert.equal(renders,0);
    actions.clear();time=120000;actions.tick();
    assert.equal(actions.bind(q,{},node).ready,false);
    emit('resident:signal','seat:sat');assert.equal(renders,0);
    emit('resident:signal','food:eaten');assert.equal(actions.bind(q,{},node).ready,true);
  }finally{actions.destroy();Date.now=oldNow;globalThis.document=oldDocument;}
});
