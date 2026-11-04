import path from 'node:path';
import {cli,OUT,game,frames,save,health} from './act1_common.mjs';
const output=path.join(OUT,'evidence','fps.json'),runs=[];
for(let pair=1;pair<=Number(cli.get('pairs','5'));pair++)for(const profile of ['portrait','pc'])for(const revision of pair%2?['base','final']:['final','base']){
  let g;const row={pair,profile,revision,start:new Date().toISOString()};runs.push(row);
  try{
    g=await game(profile,21,{port:revision==='base'?18281:18280,chromeArgs:['--disable-gpu-vsync','--disable-frame-rate-limit'],
      // Chrome's flags alone still leave main's 60 FPS fractional scheduler.
      // Use the same QA-only uncapped scheduler response for both revisions.
      beforeNavigate:async page=>page.route('**/js/frame_cap.js',route=>route.fulfill({status:200,contentType:'text/javascript',body:'export function frameDue(){return true;}\n'}))});
    Object.assign(row,health(g),{uncapped:'Chrome vsync/frame limits disabled; identical QA-only frameDue=true response on both revisions; no source file edits'});
    await g.pg.evaluate(async()=>{if(!await __hp.board3d.sit('chess-lake',{game:'chess'}))throw Error('Chess seat refused');});
    // sit resolves before the asynchronously mounted HUD is necessarily ready.
    await g.pg.locator('.board3d-hud [data-coach="life.chess.join"]').click({timeout:30000});
    await g.pg.waitForTimeout(10000);await frames(g.pg,180);
    row.stats=await g.pg.evaluate(()=>__hp.board3d.stats());
    row.sample=await g.pg.evaluate(async duration=>{const {on}=await import('/js/gamehooks.js');return new Promise(resolve=>{let last=performance.now(),start=last;const dt=[];const off=on('rendered',()=>{const now=performance.now();dt.push(now-last);last=now;if(now-start>=duration){off();const sorted=dt.slice().sort((a,b)=>a-b);resolve({fps:dt.length*1000/(now-start),p95:sorted[Math.ceil(dt.length*.95)-1],duration:now-start,frames:dt.length,dt});}});});},Number(cli.get('seconds','20'))*1000);
    Object.assign(row,health(g));console.log(JSON.stringify({...row,sample:{...row.sample,dt:undefined}}));
  }catch(error){row.failure=String(error);throw error;}
  finally{
    if(g)Object.assign(row,health(g));
    try{if(g)await g.close();}
    finally{row.end=new Date().toISOString();save(output,{runs});}
  }
}
