import path from 'node:path';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {cli,OUT,save,health,frames} from './act1_common.mjs';
const revision=cli.get('revision','final'),runs=[];
for(const tier of [0,1,2,3]){
  let g;
  try{
    g=await openGame({port:+cli.get('port','18280'),quality:tier>=2?'full':'lite',viewport:{width:1280,height:720},extra:`&qaTier=${tier}&time=21&timefreeze=1&weather=clear&server=off`,blockServiceWorkers:true});
    assert.equal(process.env.HPW_GPU,'dgpu');assert.equal(process.env.HPW_GPU_SLOTS,'1');assert.match(g.gpu,/RTX 4060/);assert.equal(g.tier,tier);
    await g.pg.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'));await g.pg.evaluate(async()=>{await __hp.board3d.sit('chess-lake',{game:'chess'});});await g.pg.evaluate(()=>document.querySelector('.board3d-hud [data-coach="life.chess.join"]').click());await frames(g.pg,120);
    const stats=await g.pg.evaluate(()=>{
      const total=__hp.board3d.stats(),group=__hp.scene.getObjectByName('Bộ cờ vua gỗ');
      const rest=[];__hp.scene.traverse(o=>{if(o.visible&&o!==group&&!group.children.includes(o)&&o.isMesh){rest.push(o);o.visible=false;}});
      const renderer=__hp.renderer,auto=renderer.info.autoReset;renderer.info.autoReset=false;renderer.info.reset();renderer.render(__hp.scene,__hp.camera);const pieces={...renderer.info.render};for(const o of rest)o.visible=true;renderer.info.autoReset=auto;
      return {total,pieces};
    });runs.push({tier,...health(g),stats});console.log(JSON.stringify(runs.at(-1)));
  }finally{if(g)await g.close();save(path.join(OUT,'evidence',revision+'-cost.json'),{revision,runs});}
}
