import path from 'node:path';
import {cli,OUT,game,frames,save,health} from './act1_common.mjs';
import {probeChessDetail} from './act1_chess_metrics.mjs';
const profile=cli.get('profile','landscape'),rows=[];let g;
try{
  g=await game(profile,21);
  await g.pg.evaluate(async()=>{await __hp.board3d.sit('chess-lake',{game:'chess'});document.querySelector('.board3d-hud [data-coach="life.chess.join"]').click();});
  await g.pg.waitForFunction(()=>__hp.board3d.state().phase==='playing');
  await g.pg.evaluate(()=>__hp.board3d.loadPosition({fen:'8/8/8/8/1r1q1k2/2p1n1b1/8/7K w - - 0 1'}));await g.pg.waitForTimeout(2500);
  await g.pg.evaluate(()=>{const outline=__hp.scene.getObjectByName('outline-p'),mat=outline.material,compile=mat.onBeforeCompile;mat.onBeforeCompile=s=>{compile(s);window.__act1OutlinePixels=s.uniforms.outlinePixels;};mat.customProgramCacheKey=()=> 'act1-sweep';mat.needsUpdate=true;});await frames(g.pg,3);
  for(const pixels of [1.5,1.65,1.8,2,2.25])for(const gain of [1,1.3]){
    await g.pg.evaluate(({pixels,gain})=>{window.__act1OutlinePixels.value=pixels;const group=__hp.scene.getObjectByName('outline-p').parent;for(const m of group.children.filter(m=>m.userData.chessOutline))m.userData.outlinePixels=pixels;__hp.scene.getObjectByName('outline-p').material.color.setRGB(.22*gain,.15*gain,.09*gain);},{pixels,gain});await frames(g.pg,3);
    const png=await g.pg.screenshot({path:path.join(OUT,'raw',`outline-sweep-${profile}-${pixels}-${gain}.png`)}),detail=await g.pg.evaluate(probeChessDetail,png.toString('base64'));
    const pieces=detail.pieces.filter(p=>p.side==='dark'),row={pixels,gain,profile,minimum:Math.min(...pieces.map(p=>p.continuity)),gap:Math.max(...pieces.map(p=>p.longestGap)),pieces};rows.push(row);console.log(JSON.stringify({pixels,gain,minimum:row.minimum,gap:row.gap}));save(path.join(OUT,'evidence',`outline-sweep-${profile}.json`),{...health(g),rows});
  }
}finally{if(g)await g.close();}
