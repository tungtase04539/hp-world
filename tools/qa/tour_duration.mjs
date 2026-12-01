// Shared by real tour E2E drivers. Uses wall time, never a fast clock or a
// reading-time estimate. Focused fixtures cannot certify a full journey.
export async function recordTourDuration(page,{fixture=false}={}){
 await page.evaluate(()=>{
  const rows=[],start=performance.now();let previous='';
  const sample=()=>{
   const p=document.querySelector('#story3-panel');if(!p)return;
   const state={quest:p.dataset.questId,step:p.dataset.stepId,node:p.dataset.nodeId,status:p.dataset.status};
   const key=JSON.stringify(state);if(key===previous)return;previous=key;
   rows.push({...state,atMs:performance.now()-start,visible:!p.hidden});
  };
  const observer=new MutationObserver(sample);observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['data-quest-id','data-step-id','data-node-id','data-status','hidden']});
  sample();window.__tourDuration={rows,start,observer};
 });
 return {async finish(){return page.evaluate(fixture=>{
  const r=window.__tourDuration;r.observer.disconnect();
  const chapters=[...new Set(r.rows.filter(s=>/^story\.[1-6]\.3$/.test(s.quest??'')&&s.status==='claimed').map(s=>Number(s.quest.split('.')[1])))];
  const complete=!fixture&&chapters.length===6,elapsedMs=performance.now()-r.start;
  return {fixture,complete,chapters,elapsedMs,transitions:r.rows,targetMinutes:[0,33],withinTarget:complete&&Number.isFinite(elapsedMs)&&elapsedMs>=0&&elapsedMs<=33*60000};
 },fixture);}};
}

// A driver exports async run({game,page}) using real movement/interactions.
if(process.argv[1]?.replaceAll('\\','/').endsWith('/tour_duration.mjs')){
 const fs=await import('node:fs'),path=await import('node:path'),{pathToFileURL}=await import('node:url');
 const driver=process.argv[2];if(!driver)throw new Error('A real tour E2E driver module is required');
 const {openGame}=await import('./launch.mjs');
 const online=process.argv[3]==='online';let server,game,result;
 try{
  let initialStorage,extra='';
  if(online){
   const {bootTestServer}=await import('../../server/test/helpers/client.mjs'),{guest}=await import('../../server/test/core_util.mjs');
   server=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',LIFE_ENABLED:'true'},{ports:{game:11001,admin:11002}});
   const auth=await guest(server,'TourDuration');initialStorage={'hp3d.mp.v1':JSON.stringify({[server.game]:{refreshToken:auth.refreshToken,account:auth.account}})};extra='&server='+encodeURIComponent(server.game);
  }
  game=await openGame({port:11000,quality:'lite',extra,initialStorage,captureNetwork:true});
  const clock=await recordTourDuration(game.pg);
  try{await (await import(pathToFileURL(path.resolve(driver)))).run({game,page:game.pg});}
  finally{result={...await clock.finish(),mode:online?'online':'solo',tier:game.tier,gpu:game.gpu,errors:game.errors};fs.writeFileSync(new URL(`../../../tour/TOUR-ENGINE/duration-${result.mode}.json`,import.meta.url),JSON.stringify(result,null,2));}
  if(!result.complete||!result.withinTarget||result.errors.length)process.exitCode=1;
 }finally{await game?.close();await server?.app.stop();}
}
