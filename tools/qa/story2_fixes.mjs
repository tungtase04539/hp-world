import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';

const g=await openGame({port:Number(process.env.HPW_STORY2_PORT??10600),quality:'lite',extra:'&npc4=1'});
try{
  const checks=await g.pg.evaluate(async()=>{
    const h=window.__hp;
    const {createStoryUI}=await import('/js/ui/story3.js');
    const [main,dialogues,npcs]=await Promise.all(['main','dialogues','npcs'].map(n=>fetch(`/content/dot3q/${n}.json`).then(r=>r.json())));
    const named=h.npc4.actors.filter(a=>a.namedRef).map(a=>a.namedRef);
    const ctx={...h,npcs:named,signs:[],surfaceY:(x,z)=>h.world.footSurfaceY(x,z,h.world.groundHeight(x,z)),quest3Content:{dialogues,npcs}};
    const progress=main.quests.map(q=>({questId:q.id,status:'claimed',choices:{definition:q}}));
    const host=document.createElement('div');document.body.append(host);
    const ui=createStoryUI({ctx,host,solo:{},catalog:()=>main.quests,progress:()=>progress,receive(){},refresh(){},lang:()=> 'vi'});
    const snapshot=()=>JSON.stringify(named.map(n=>({id:n.data.id,x:n.data.x,z:n.data.z,hidden:n.data.storySceneHidden,anchor:n.data.storyAnchor,rig:n.rig.group.position.toArray(),sprite:n.sprite.position.toArray(),board:n.board?.position.toArray()})));
    const before=snapshot(),checks=[];
    for(const id of ['story.1.1','story.2.2','story.6.3']){
      for(const close of ['button','hide','reopen/hide']){
        ui.show(id);
        if(snapshot()===before)throw new Error(`${id}: staging was not applied`);
        if(close==='button')ui.element.querySelector('button').click();
        else if(close==='hide')ui.hide();
        else {ui.hide();ui.show(id);ui.hide();}
        if(snapshot()!==before)throw new Error(`${id}/${close}: public NPC state leaked`);
        checks.push(`${id}/${close}`);
      }
    }
    ui.show('story.6.3');ui.destroy();host.remove();
    if(snapshot()!==before)throw new Error('destroy: public NPC state leaked');
    checks.push('ending/destroy');return checks;
  });
  console.log(JSON.stringify({checks,tier:g.tier,gpu:g.gpu,errors:g.errors}));
  assert.equal(checks.length,10);assert.deepEqual(g.errors,[]);
}finally{await g.close();}
