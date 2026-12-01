import path from 'node:path';
import assert from 'node:assert/strict';
import {cli,OUT,game,frames,save,health} from './act1_common.mjs';
import {probeChessDetail} from './act1_chess_metrics.mjs';
const revision=cli.get('revision','final'),rows=[];
for(const tier of [1,2,3]){
  let g;
  try{
    const profile=tier===1?'portrait':'pc';
    g=await game(profile,10,{quality:tier>=2?'full':'lite',expectedTier:tier,extra:`&qaTier=${tier}&time=10&timefreeze=1&weather=clear&server=off`});
    await g.pg.evaluate(async()=>{await __hp.board3d.sit('chess-lake',{game:'chess'});document.querySelector('.board3d-hud [data-coach="life.chess.join"]').click();});
    await g.pg.waitForFunction(()=>__hp.board3d.state().phase==='playing');
    await g.pg.evaluate(()=>__hp.board3d.loadPosition({fen:'7k/8/8/8/2n2N2/8/8/K7 w - - 0 1'}));
    await g.pg.waitForTimeout(2500);
    for(const pitch of [68,71]){
      await g.pg.evaluate(pitch=>{__hp.board3d.state().camera.pitch=pitch*Math.PI/180;},pitch);await frames(g.pg,4);
      const file=path.join(OUT,'raw',`${revision}-knights-t${tier}-pitch${pitch}.png`),png=await g.pg.screenshot({path:file});
      const detail=await g.pg.evaluate(probeChessDetail,png.toString('base64'));
      const actualPitch=await g.pg.evaluate(()=>Math.asin(-__hp.camera.getWorldDirection(new __hp.THREE.Vector3()).y)*180/Math.PI);
      assert.ok(Math.abs(actualPitch-pitch)<.01,'requested seat pitch rendered');
      rows.push({tier,pitch,actualPitch,file,...health(g),pieces:detail.pieces.filter(p=>p.kind==='n')});
    }
  }finally{if(g)await g.close();save(path.join(OUT,'evidence',revision+'-knights.json'),{revision,rows});}
}
