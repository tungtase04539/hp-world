// Owner KF1b. Functional QA, one installed game-shot Chromium launch. All
// authority clock/position/inventory seeds and injected ports are QA ONLY.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {checkHerokit} from '../check_herokit.mjs';

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const json=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');

// These are the EXACT tools/diag.mjs predicates, evaluated on the same raw
// hp.diag/traffic/stats/npc4/boat observations, without its second browser boot.
export function diagProblems(r,hk,errors=[]){
  const problems=[...hk.problems];
  for(const p of r.diag)problems.push('diag: '+p);
  for(const [type,x,z,h,land]of r.boats){
    if(!land&&h>-.6)problems.push(`thuyền ${type} (${x},${z}) mắc cạn h=${h}`);
    if(land&&h<.3)problems.push(`xe ${type} (${x},${z}) dưới nước h=${h}`);
  }
  const t=r.traffic,tv=Math.max(1,t.vehicles),tw=Math.max(1,t.walkers),ex=JSON.stringify(t.examples);
  if(t.wrongSide>.01*tv)problems.push(`giao thông: ${t.wrongSide}/${t.vehicles} xe đi bên TRÁI phố 2 chiều ${ex}`);
  if(t.offRoad>.01*tv)problems.push(`giao thông: ${t.offRoad}/${t.vehicles} xe ra ngoài lòng đường ${ex}`);
  if(t.overlap>.01*tv)problems.push(`giao thông: ${t.overlap} cặp xe chồng lên nhau ${ex}`);
  if(t.wrongWay)problems.push(`giao thông: ${t.wrongWay} xe ngược chiều đường đôi`);
  if(t.walkInBuilding>.01*tw)problems.push(`giao thông: ${t.walkInBuilding}/${t.walkers} người đi bộ trong nhà ${ex}`);
  if(t.walkOnRoad>.03*tw)problems.push(`giao thông: ${t.walkOnRoad}/${t.walkers} người đi bộ giữa lòng đường (ngoài ngã tư) ${ex}`);
  if(t.outside)problems.push(`giao thông: ${t.outside} tác tử ngoài vùng chơi`);
  if(r.npc4&&(r.npc4.invalid.length||r.npc4.overCap))problems.push('NPC4: '+JSON.stringify(r.npc4));
  if(!r.stats.bikes||!r.stats.cars||!(r.stats.walkers||r.npc4?.active))problems.push('giao thông: thiếu xe máy/ô tô/người đi bộ '+JSON.stringify(r.stats));
  for(const e of errors)problems.push('JS: '+e);
  return problems;
}
function diagKeys(record){
  return record.diagProblems.flatMap(p=>{
    if(!p.startsWith('giao thông: thiếu xe máy/ô tô/người đi bộ '))return [p];
    // The exact predicate includes a raw stats dump with cpu ms and ambient
    // counts. Compare each missing class, not those changing diagnostic values.
    const r=record.diag;
    return [...(!r.stats.bikes?['missing bikes']:[]),...(!r.stats.cars?['missing cars']:[]),
      ...(!(r.stats.walkers||r.npc4?.active)?['missing walkers and npc4']:[])];
  });
}
async function rawDiag(pg){
  return pg.evaluate(()=>{
    const hp=window.__hp;
    const game=window.__kf1b?.game;
    const out={diag:hp.diag(),boats:[],traffic:hp.traffic.check(),stats:hp.traffic.stats(),npc4:hp.npc4?.check(),
      position:game?{...game.pState.pos}:null,hour:game?.dayNight?.hours,weather:hp.weather.current};
    for(const v of hp.vehicles)out.boats.push([v.type,Math.round(v.pos.x),Math.round(v.pos.z),+hp.gh(v.pos.x,v.pos.z).toFixed(2),v.land]);
    out.questText=[...document.querySelectorAll('#questList .qprog')].map(e=>e.textContent);
    return out;
  });
}
async function dismiss(pg,notes){
  for(let i=0;i<10;i++){
    const blocker=await pg.evaluate(()=>{
      const visible=el=>el&&!el.hidden&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';
      const rotate=document.getElementById('rotateDismiss');if(visible(rotate))return {selector:'#rotateDismiss'};
      const scene=document.getElementById('v2-story-scene');
      if(visible(scene)){const b=[...scene.querySelectorAll('button')].find(b=>/^(Đóng|Close)$/.test(b.textContent.trim()));if(b)return {text:b.textContent.trim()};}
      const origin=[...document.querySelectorAll('button')].find(b=>visible(b)&&/^(Bắt đầu với|Start with)/.test(b.textContent.trim()));if(origin)return {text:origin.textContent.trim()};
      const coach=document.querySelector('#resident-coach button');if(visible(coach))return {selector:'#resident-coach button'};
      const later=[...document.querySelectorAll('button')].find(b=>visible(b)&&/^(Làm sau|Để sau|Later|Skip)$/.test(b.textContent.trim()));return later?{text:later.textContent.trim()}:null;
    });
    if(!blocker)return;notes.push(blocker);
    if(blocker.selector)await pg.locator(blocker.selector).first().click({timeout:20000});
    else await pg.getByRole('button',{name:blocker.text,exact:true}).first().click({timeout:20000});
    await pg.waitForTimeout(300);
  }
}
function monitor(pg,origin,S,record){
  pg.on('pageerror',e=>{record.pageerrors.push(e.message);S.pageerrors.push(record.name+': '+e.message);});
  pg.on('console',m=>{if(m.type()==='error'){record.consoleErrors.push(m.text());S.consoleErrors.push(record.name+': '+m.text());}else if(m.type()==='warning')record.warnings++;});
  pg.on('requestfailed',r=>{const value={url:r.url().replace(origin,''),error:r.failure()?.errorText};record.requestfailed.push(value);
    if(r.url().startsWith(origin)&&!/ERR_ABORTED/.test(value.error??''))S.sameOriginFailed[/\.m?js(?:\?|$)/.test(r.url())?'js':/\.glb(?:\?|$)/.test(r.url())?'glb':'other'].push(value.url);});
  pg.on('response',r=>{if(r.status()>=400){const value={status:r.status(),url:r.url().replace(origin,'')};record.httpErrors.push(value);
    if(r.url().startsWith(origin))S.sameOriginFailed[/\.m?js(?:\?|$)/.test(r.url())?'js':/\.glb(?:\?|$)/.test(r.url())?'glb':'other'].push(value.url);}});
}
async function enter(pg,url,notes){
  await pg.goto(url,{waitUntil:'domcontentloaded',timeout:300000});
  await pg.waitForFunction(()=>window.__hp&&document.querySelector('#startBtn:not(.loading)'),null,{timeout:360000});
  await pg.evaluate(()=>{
    document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
    const b=document.getElementById('mpSolo');if(b&&!b.disabled&&getComputedStyle(b).display!=='none')b.click();else document.getElementById('startBtn')?.click();
  });
  await pg.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:300000});
  await dismiss(pg,notes);
  await pg.evaluate(()=>{__hp.pinQuality(true);__hp.setPR(.4);});
}
// Browser callbacks and the main loop must consume a control batch before a
// screenshot. Frame counters prove ordering only, never GPU performance.
async function rendered(pg,flight=false){
  return pg.evaluate(async flight=>{
    const before=__hp.renderer.info.render.frame,positions=[];
    let frames=0,stable=0;
    do{
      await new Promise(resolve=>requestAnimationFrame(resolve));frames++;
      if(flight){
        const p=__kf1b.game.player.group.position,s=__hp.kite.session.state,c=__hp.camera;
        const head=p.clone();head.y+=1;head.project(c);
        const sail=p.clone().set(s.x,s.y,s.z).project(c);
        const inside=v=>Math.abs(v.x)<.95&&Math.abs(v.y)<.95&&v.z>-1&&v.z<1;
        stable=inside(head)&&inside(sail)?stable+1:0;
        positions.push({frame:__hp.renderer.info.render.frame,head:head.toArray(),sail:sail.toArray()});
      }
    }while(frames<2||flight&&stable<3&&frames<90);
    await new Promise(resolve=>setTimeout(resolve,0));
    return {animationFrames:frames,eventLoopTick:true,before,after:__hp.renderer.info.render.frame,stable:!flight||stable>=3,positions};
  },flight);
}
async function setup(pg,mode,meta,broker,baseline){
  await pg.exposeFunction('__kf1bBroker',async(action,payload)=>{
    const response=await fetch(broker+'/'+action,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload??{})});
    return response.json();
  });
  return pg.evaluate(async({mode,meta,baseline})=>{
    const {on}=await import('/js/gamehooks.js'),game=await new Promise(resolve=>{const off=on('frame',(_dt,_time,ctx)=>{off();resolve(ctx);});});
    const {createLocalSoloStore}=await import('/js/v2/solo/store.js');
    const {startSo}=await import('/js/v2/so_boot.js'),{loadSoContent}=await import('/js/v2/so_http.js');
    const {createWeatherSchedule}=await import('/js/weather.js'),gameClock=await import('/js/shared/v2/clock.js');
    const {closePhone}=await import('/js/phone/registry.js');closePhone();
    const qa=window.__kf1b={game,mode,baseline,now:meta.t0,meta,partner:null,originalNow:Date.now,controls:[],notes:[]};
    Date.now=()=>qa.now;
    const owner=mode==='online'?meta.accountId:'solo-kf1b';
    const store=qa.store=createLocalSoloStore({storage:localStorage,key:'hp3d.kf1b.qa.store.'+mode});
    const content=await loadSoContent();
    const request=async(path,options)=>window.__kf1bBroker('request',{path,method:options.method,body:options.body,expectedIdentity:options.expectedIdentity});
    if(mode==='online'){
      await window.__kf1bBroker('advance',{now:meta.t0});
      qa.originalNet=game.net;
      game.net={online:true,weatherClock:()=>({now:qa.now}),life2:body=>request('/v1/life2',{method:body?'POST':'GET',body,expectedIdentity:owner})};
    }
    game.soOptions={store,content,identity:()=>owner,now:()=>qa.now,import:false,overlay:false,eventTarget:window,
      http:mode==='online'?{identity:()=>owner,request:options=>request(options.path,options)}:undefined};
    qa.so=startSo(game);await qa.so.ready;if(qa.so.status!=='ready')throw Error('active G16 unavailable '+qa.so.error);
    const policy=await (await fetch('/content/v2/collectibles/kite_policy.json')).json();
    const schedule=createWeatherSchedule({timeMode:'pho',gameClock});
    game.kiteFeatPorts={policy,catalog:content.catalog,store,so:()=>qa.so,identity:()=>owner,current:()=>true,events:window,now:()=>qa.now,
      position:()=>game.pState.pos,environment:t=>({hour:gameClock.gameHourFloat(t),weather:schedule.sample(t)}),owned:item=>game.life2.count(item),
      request:mode==='online'?request:undefined,partner:p=>qa.partner=p};
    __hp.weather.force('clear',true);__hp.setTime(meta.hour/24);__hp.teleport(meta.spot.x,meta.spot.z,0,.12,9);
    qa.albumBefore=await qa.so.backend.albumList();qa.framesBefore=structuredClone(qa.so.state.rewards.frames);
    return {owner,soStatus:qa.so.status,items:['life2_kite_song','life2_kite_phuong','life2_kite_sao'].map(id=>[id,game.life2.count(id)]),
      album:qa.albumBefore,frames:qa.framesBefore,renderWeather:__hp.weather.current,tier:__hp.tier,gpu:__hp.gpu};
  },{mode,meta,baseline});
}
async function launchUI(pg){
  await pg.evaluate(async()=>{const {openPhone}=await import('/js/phone/registry.js');openPhone('activities',{activity:'thu-vui'});});
  const launch=pg.locator('.a4-life-name[data-coach="life.kite.fly"]').first();await launch.waitFor({timeout:60000});await launch.click({timeout:30000});
  await pg.waitForFunction(()=>{if(!__hp.kite?.active())return false;__hp.kite.freeze(true);return true;},null,{timeout:90000});
  const baseline=await pg.evaluate(()=>__kf1b.baseline);
  if(!baseline){
    await pg.evaluate(async()=>{const {startKiteFeats}=await import('/js/v2/kite_feats.js');__kf1b.feats=startKiteFeats(__kf1b.game,__kf1b.game.kiteFeatPorts);await __kf1b.feats.ready;});
    await pg.waitForFunction(()=>__kf1b.feats.status==='recording',null,{timeout:30000});
  }
}
async function controls(pg,from,to){
  return pg.evaluate(async({from,to})=>{
    const qa=__kf1b,kite=__hp.kite;
    for(let i=from;i<to;i++){
      const steer=i>=430&&i<440?1:0,line=i<200?1:i>=650?-1:0;
      qa.now+=50;kite.session.update(.05,i*.05,steer,line);kite.cameraFrame(__hp.camera,null,.05);
      if(!kite.active())throw Error('legacy flight ended before control sample '+i+' mode='+kite.session.state.mode);
    }
    qa.controls.push({from,to,stepMs:50,payUntil:200,steer:[430,440],reelFrom:650});
    if(qa.mode==='online')await window.__kf1bBroker('advance',{now:qa.now});
    return {state:{...kite.session.state},sampleCount:qa.feats?.sampleCount,provisional:qa.feats?.provisional,partner:qa.partner,
      remoteCount:kite.remoteGroup.children.find(c=>c.name==='kite_remote_sails')?.count??null};
  },{from,to});
}
async function snapshot(pg,S,OUT,name){
  const frame=await rendered(pg,name.endsWith('-flight')),subjects=await pg.evaluate(()=>{
    const qa=__kf1b,kite=__hp.kite,camera=__hp.camera,p=qa.game.player.group.position;
    const project=(x,y,z)=>{const v=p.clone().set(x,y,z).project(camera);return {x:v.x,y:v.y,z:v.z};};
    return {position:{...qa.game.pState.pos},hour:qa.game.dayNight.hours,weather:__hp.weather.current,
      camera:{position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),fov:camera.fov,aspect:camera.aspect},
      player:{visible:qa.game.player.group.visible,feet:project(p.x,p.y,p.z),head:project(p.x,p.y+1.8,p.z)},
      kite:{visible:kite.group.visible,attached:!!kite.group.parent,point:project(kite.session.state.x,kite.session.state.y,kite.session.state.z)}};
  });
  const file=path.join(OUT,name+'.png');await pg.screenshot({path:file,timeout:180000});S.shots.push({file,frame,subjects});
}

export async function runProbe({pg:initial,browser,S,OUT,save,modes=['solo','online']}){
  const evidence=path.dirname(OUT),meta=JSON.parse(process.env.KF1B_QA_META),broker=process.env.KF1B_QA_BROKER,origin=new URL(S.url).origin;
  const hk=await checkHerokit(),baseSources=JSON.parse(fs.readFileSync(path.join(evidence,'browser-base-hooks.json')));
  const keep=name=>{const mode=/^(?:base-)?(solo|online)(?:-| )/.exec(name)?.[1];return mode&&!modes.includes(mode);};
  const previous=S.kf1b;
  S.shots=S.shots.filter(s=>keep(path.basename(s.file)));
  S.kf1b={pass:false,phase:'baseline',note:'QA ONLY: seeded inventory/accepted pose/clock and injected authenticated provider ports. No production I1 wiring, GPU/FPS/Safari claim.',
    assertions:previous?.assertions.filter(a=>keep(a.name))??[],contexts:previous?.contexts.filter(r=>!modes.includes(r.mode))??[],onboarding:previous?.onboarding??[],herokit:hk};save();
  const check=(name,value)=>{S.kf1b.assertions.push({name,pass:!!value});save();assert.ok(value,name);};
  await initial.context().close();
  let last;
  for(const mode of modes)for(const baseline of [true,false]){
    const name=(baseline?'base-':'')+mode;
    S.kf1b.phase=name;save();
    const context=await browser.newContext({viewport:{width:640,height:360},hasTouch:mode==='solo',deviceScaleFactor:1,serviceWorkers:'block'});
    await context.addInitScript(()=>{
      localStorage.setItem('hp3d.life2.solo.v1',JSON.stringify({items:{life2_kite_song:1,life2_kite_phuong:1,life2_kite_sao:1},stamps:[],progress:{},coins:0,daily:{day:'2026-11-06',earned:0}}));
    });
    const pg=await context.newPage(),record={name,mode,baseline,pageerrors:[],consoleErrors:[],requestfailed:[],httpErrors:[],warnings:0};
    S.kf1b.contexts.push(record);monitor(pg,origin,S,record);
    if(baseline)for(const [file,body]of Object.entries(baseSources))await pg.route('**/'+file,route=>route.fulfill({status:200,contentType:'text/javascript',body}));
    await enter(pg,S.url,S.kf1b.onboarding);
    record.setup=await setup(pg,mode,meta,broker,baseline);save();check(name+' uses active real G16',record.setup.soStatus==='ready');
    await pg.setViewportSize(mode==='solo'?{width:390,height:844}:{width:1366,height:768});
    if(mode==='solo')await pg.locator('#rotateDismiss').waitFor({state:'visible',timeout:30000}).catch(()=>{});
    await dismiss(pg,S.kf1b.onboarding);record.setupFrame=await rendered(pg);
    await launchUI(pg);record.stable=await controls(pg,0,600);save();
    if(!baseline){
      check(mode+' dt01 provisional from actual session controls',record.stable.provisional.includes('so.dieu.dt01'));
      check(mode+' practice partner uses existing remote slot',!!record.stable.partner&&record.stable.remoteCount>=1);
    }
    await snapshot(pg,S,OUT,name+'-flight');save();
    const shot=S.shots.at(-1);
    check(name+' rendered after control batch',shot.frame.after>shot.frame.before);
    check(name+' avatar and kite stay in view after settling',shot.frame.stable);
    record.stop=await controls(pg,600,866);check(name+' controlled line <=8m',record.stop.state.L<=8.000001);
    await rendered(pg);await pg.locator('.kite-exit').click({timeout:30000});
    if(!baseline){
      await pg.evaluate(async()=>{await __kf1b.feats.whenIdle();});
      record.result=await pg.evaluate(()=>__kf1b.feats.result);save();
      check(mode+' authoritative dt01 and own-stop dt09',record.result?.ok&&record.result.data.ids.includes('so.dieu.dt01')&&record.result.data.ids.includes('so.dieu.dt09'));
      record.verified=await pg.evaluate(async()=>{
        const qa=__kf1b;await qa.so.refresh();const album=await qa.so.backend.albumList();
        return {state:qa.so.state,album,albumBefore:qa.albumBefore,framesBefore:qa.framesBefore,partner:qa.partner,
          remoteCount:__hp.kite.remoteGroup.children.find(c=>c.name==='kite_remote_sails')?.count??null};
      });
      check(mode+' G16 confirmed evidence',record.verified.state.entries['so.dieu.dt01']?.state==='confirmed'&&record.verified.state.entries['so.dieu.dt09']?.state==='confirmed');
      check(mode+' Album and frames unchanged',JSON.stringify(record.verified.album.data)===JSON.stringify(record.verified.albumBefore.data)&&JSON.stringify(record.verified.framesBefore)===JSON.stringify(record.verified.state.rewards.frames));
      check(mode+' partner removed at end',record.verified.partner===null);
      await pg.evaluate(async()=>{const {openPhone}=await import('/js/phone/registry.js');openPhone('so',{page:'dieu'});});
      await pg.waitForSelector('.so16-entry',{timeout:60000});
      await pg.evaluate(()=>{const s=document.querySelector('.so16-scroll');if(s){s.scrollTop=s.scrollHeight;s.dispatchEvent(new Event('scroll'));}});
      await snapshot(pg,S,OUT,mode+'-so');save();
      await pg.evaluate(async()=>{const {openPhone}=await import('/js/phone/registry.js');openPhone('album');});
      await pg.waitForSelector('.so16-album-body',{timeout:60000});await snapshot(pg,S,OUT,mode+'-album');save();
    }
    await pg.evaluate(async()=>{
      const qa=__kf1b,{closePhone}=await import('/js/phone/registry.js');closePhone();
      await qa.feats?.dispose();qa.so.dispose();qa.game.kite.stop('teleport');
      qa.now=qa.meta.t0;__hp.setTime(qa.meta.hour/24);__hp.teleport(qa.meta.spot.x,qa.meta.spot.z,0,.12,9);
    });
    record.diagFrame=await rendered(pg);
    record.diag=await rawDiag(pg);record.diagProblems=diagProblems(record.diag,hk,record.pageerrors);
    json(path.join(evidence,'diag-'+name+'.json'),{raw:record.diag,herokit:hk,problems:record.diagProblems});
    record.assets=await pg.evaluate(()=>{
      const rows=__hp.assetFetchLog?.()??[],last=new Map();for(const r of rows)last.set(r.url,r);return {entries:rows.length,failed:[...last.values()].filter(r=>r.error)};
    });
    check(name+' no JS or same-origin JS/GLB request failures',!record.pageerrors.length&&!record.consoleErrors.length&&!record.httpErrors.some(r=>/\.(?:m?js|glb)(?:\?|$)/.test(r.url))&&!record.assets.failed.length);
    await pg.evaluate(()=>{Date.now=__kf1b.originalNow;});
    json(path.join(evidence,name+'-raw.json'),record);save();
    if(baseline||mode==='solo')await context.close();else last={pg,ctx:context};
  }
  const pairs=['solo','online'].map(mode=>{
    const base=S.kf1b.contexts.find(r=>r.name==='base-'+mode),final=S.kf1b.contexts.find(r=>r.name===mode);
    const pose=r=>({position:r.diag.position,hour:r.diag.hour,weather:r.diag.weather});
    const a=base.diag,b=final.diag,close=(x,y)=>Math.abs(x-y)<=1e-9;
    check(mode+' diag uses identical position/hour/weather',
      ['x','y','z'].every(k=>close(a.position[k],b.position[k]))&&close(a.hour,b.hour)&&a.weather.state===b.weather.state&&
      ['wind','precipitation'].every(k=>close(a.weather[k],b.weather[k]))&&['x','z'].every(k=>close(a.weather.windVector[k],b.weather.windVector[k])));
    const baseKeys=diagKeys(base),finalKeys=diagKeys(final);
    return {mode,base:base.diagProblems,final:final.diagProblems,baseKeys,finalKeys,newProblems:finalKeys.filter(p=>!baseKeys.includes(p)),
      baseline:{...pose(base),stats:base.diag.stats,npc4:base.diag.npc4},candidate:{...pose(final),stats:final.diag.stats,npc4:final.diag.npc4}};
  });
  json(path.join(evidence,'diag-comparison.json'),{pairs,note:'Exact tools/diag predicates, paired location/hour/weather, one browser. Software-render timing is not performance evidence.'});
  S.kf1b.pass=pairs.every(r=>r.newProblems.length===0);S.kf1b.phase='done';save();return last;
}

export async function startAuthority(){
  const {bootTestServer}=await import('../../server/test/helpers/client.mjs');
  const {guest,connectPlayer}=await import('../../server/test/core_util.mjs');
  const {FEATURES}=await import('../../server/src/main.js'),{register:registerV2}=await import('../../server/src/game/v2/registry.js');
  const kiteFeature=await import('../../server/src/game/v2/features/kite_feats.js'),{register:registerSo}=await import('../../server/src/api/so.js');
  const gameClock=await import('../../js/shared/v2/clock.js'),{createWeatherSchedule}=await import('../../js/weather.js');
  const {kiteSpotById}=await import('../../js/shared/kite_spots.js'),{replayKiteFlight,kiteEnvironment}=await import('../../js/shared/v2/collectibles/kite_feats.js');
  const policy=JSON.parse(fs.readFileSync(path.join(ROOT,'content/v2/collectibles/kite_policy.json'))),spot=kiteSpotById('bai_ven_song_cam_1');
  const schedule=createWeatherSchedule({timeMode:'pho',gameClock});let now=Date.UTC(2026,10,6),found=false;
  const inputs=new Int8Array(866*2);for(let i=0;i<866;i++){inputs[i*2]=i>=430&&i<440?100:0;inputs[i*2+1]=i<200?100:i>=650?-100:0;}
  for(let i=0;i<7*8640;i++,now+=10000){
    const hour=gameClock.gameHourFloat(now),weather=schedule.sample(now);
    if(hour<9||hour>11||weather.state!=='clear'||Math.abs(weather.wind-.1)>1e-9||weather.precipitation!==0)continue;
    try{const r=replayKiteFlight(policy,{t0:now,spotId:spot.id,modelId:'so.dieu.dk01',anchor:{x:spot.x,y:0,z:spot.z},environment:kiteEnvironment(hour,weather)},inputs);
      if(r.ids.includes('so.dieu.dt01')&&r.ids.includes('so.dieu.dt09')){found=true;break;}}catch{}
  }
  assert.ok(found,'dry clear practice flight QA time');
  const t0=now,rows=FEATURES.map(([name,mod])=>name==='game/v2'?['game/v2',{register:app=>registerV2(app,{enabled:true,features:[['kite_feats',kiteFeature]]})}]:[name,mod]);
  const server=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',TRANSPORT:'ws'},{features:rows});server.app.nowMs=()=>now;
  registerSo(server.app,{enabled:true,bus:server.app.get('v2bus')});
  const account=await guest(server,'NguoiTapDieu'),player=await connectPlayer(server,'NguoiTapDieu',{auth:account});
  let refreshing=null,refreshes=0;
  const refresh=()=>{
    refreshing??=(async()=>{
      const response=await fetch(server.game+'/v1/auth/refresh',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({refreshToken:account.refreshToken})});
      if(!response.ok)throw Error('QA credential refresh HTTP '+response.status);
      const next=await response.json();assert.equal(next.account.id,account.account.id,'QA refresh identity');
      Object.assign(account,next);refreshes++;
    })().finally(()=>{refreshing=null;});
    return refreshing;
  };
  const put=()=>{const s=server.app.get('sessions').byAccount.get(account.account.id);if(!s)return;s.entity.x=spot.x;s.entity.y=0;s.entity.z=spot.z;s.entity.mode=0;s.lastAcceptT=now;server.app.get('sessions').recordActivity(s,now);};put();
  for(const id of ['life2_kite_song','life2_kite_phuong','life2_kite_sao'])await server.app.db.query('INSERT INTO life2_items(account_id,item_id,quantity) VALUES($1,$2,1)',[account.account.id,id]);
  const acceptedPaths=/^\/v1\/(?:kite_feats(?:\/(?:begin|end))?|so(?:\/album)?|life2)$/;
  const broker=http.createServer(async(req,res)=>{
    try{
      let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>50000)throw Error('broker body cap');}const body=JSON.parse(raw||'{}');
      const action=req.url.split('/').at(-1);let value;
      if(action==='advance'){now=body.now;put();value={ok:true};}
      else if(action==='request'){
        if(body.expectedIdentity!==account.account.id||!acceptedPaths.test(body.path))throw Error('QA identity/path');put();
        const send=token=>fetch(server.game+body.path,{method:body.method,headers:{authorization:'Bearer '+token,'content-type':'application/json'},
          ...(body.body?{body:JSON.stringify(body.body)}:{})});
        const token=account.accessToken;let r=await send(token);
        if(r.status===401){await r.arrayBuffer();if(token===account.accessToken)await refresh();r=await send(account.accessToken);}
        const data=await r.json();value=r.ok?{ok:true,data}:{ok:false,error:data.error,status:r.status};
      }else throw Error('QA action');
      res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify(value));
    }catch(e){res.writeHead(400,{'content-type':'application/json'}).end(JSON.stringify({ok:false,error:e.message}));}
  });
  await new Promise(resolve=>broker.listen(0,'127.0.0.1',resolve));
  return {meta:{t0,hour:gameClock.gameHourFloat(t0),weather:schedule.sample(t0),spot,accountId:account.account.id},
    broker:'http://127.0.0.1:'+broker.address().port,refresh,get refreshes(){return refreshes;},
    async stop(){await new Promise(resolve=>broker.close(resolve));await server.app.stop('kf1b-qa');}};
}
async function main(){
  const args=process.argv.slice(2),arg=(name,fallback)=>{const i=args.indexOf('--'+name);return i<0?fallback:args[i+1];};
  const runner=arg('runner','/opt/box/game-shot.mjs'),out=path.resolve(arg('out','/work/evidence/kf1b'));fs.mkdirSync(out,{recursive:true});
  const base=arg('base',null),hooks=arg('base-hooks',null),hashes=arg('base-hashes',null);
  assert.ok(base||hooks,'Provide --base <noibo ref> or --base-hooks <reviewed JSON> --base-hashes <SHA256 JSON>; never silently compare HEAD with itself.');
  assert.ok(!hooks||hashes,'External baseline hooks require independent reviewed SHA256 hashes.');
  const files=['js/hobby/kite_install.js','js/hobby/kite_session.js'],baseSources=hooks?JSON.parse(fs.readFileSync(hooks)):{};
  if(!hooks)for(const file of files)baseSources[file]=execFileSync('git',['show',base+':'+file],{cwd:ROOT,encoding:'utf8'});
  assert.deepEqual(Object.keys(baseSources).sort(),files);
  const expected=hashes?JSON.parse(fs.readFileSync(hashes)):null,checked={};
  for(const file of files){
    checked[file]=createHash('sha256').update(baseSources[file]).digest('hex');
    if(expected)assert.equal(checked[file],expected[file],'Reviewed noibo bytes: '+file);
  }
  json(path.join(out,'browser-base-source.json'),{base,hooks,hashes,checked});
  json(path.join(out,'browser-base-hooks.json'),baseSources);
  const authority=await startAuthority();json(path.join(out,'qa-seeds.json'),{...authority.meta,note:'QA only local auth/accepted pose/clock/inventory. No production I1 handoff claimed.'});
  let source=fs.readFileSync(runner,'utf8');
  const hook="S.phase = 'settle'; save();",loop='for (let i = 0; i < SHOTS; i++) {';
  assert.equal(source.split(hook).length,2);assert.equal(source.split(loop).length,2);
  source=source.replace('const ctx = await browser.newContext','let ctx = await browser.newContext').replace('const pg = await ctx.newPage();','let pg = await ctx.newPage();');
  source=source.replace("S.phase = 'goto';",`for(const [file,body] of Object.entries(JSON.parse(fs.readFileSync(${JSON.stringify(path.join(out,'browser-base-hooks.json'))},'utf8'))))await pg.route('**/'+file,route=>route.fulfill({status:200,contentType:'text/javascript',body}));\n  S.phase = 'goto';`);
  source=source.replace(hook,["S.phase='kf1b';save();let active;",`try{const {runProbe}=await import(${JSON.stringify(import.meta.url)});active=await runProbe({pg,browser,S,OUT,ROOT,save});}`,
    "catch(e){S.kf1bFailure=String(e.stack||e);save();console.error(S.kf1bFailure);const deadline=Date.now()+900000,resume=path.join(path.dirname(OUT),'qa-resume.mjs');while(Date.now()<deadline&&!fs.existsSync(path.join(path.dirname(OUT),'qa-finish'))){if(fs.existsSync(resume)){try{const {resumeProbe}=await import('file://'+resume+'?t='+Date.now());active=await resumeProbe({pg,browser,S,OUT,ROOT,save});break;}catch(re){S.resumeFailure=String(re.stack||re);console.error(S.resumeFailure);save();fs.renameSync(resume,resume+'.failed');}}await sleep(1000);}if(!active)throw e;}",
    'pg=active.pg;ctx=active.ctx;',hook].join('\n'));
  source=source.replace(loop,'for (let i = 0; i < 0; i++) {').replace('S.pass = !S.fatal &&','S.pass = S.kf1b?.pass === true && !S.fatal &&');
  const adapted=path.join(out,'runner-adapted.mjs');fs.writeFileSync(adapted,source);
  try{
    const child=spawn(process.execPath,[adapted,'--root',ROOT,'--out',out,'--name','session','--path','/index.html?quality=lite&v2=1&aq=0&labels=0',
      '--shots','8','--title-shot','off','--frames','0','--settle-s','0','--time','10','--w','640','--h','360','--timeout-s','1750','--chrome-arg','--remote-debugging-port=9228'],
    {stdio:'inherit',env:{...process.env,KF1B_QA_META:JSON.stringify(authority.meta),KF1B_QA_BROKER:authority.broker}});
    process.exitCode=await new Promise(resolve=>child.on('exit',code=>resolve(code??1)));
  }finally{await authority.stop();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
