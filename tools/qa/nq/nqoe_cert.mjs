// Native NQO acceptance. Explicit CLI only; imports never start a fixture/browser.
await import('../../../tests/net/register.mjs');
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const rules=await import('./nqoe_lib.mjs');
const {n1Clip}=await import('../../../js/n1_motion.js');
const LOADED_SOURCE_SHA=hashSource();
function hashSource(){return createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex');}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const write=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
const hash=b=>createHash('sha256').update(b).digest('hex');
const CONFIG={
  '1':{tier:1,profile:'T1',viewport:{width:430,height:932},dsf:3,touch:true,cpu:4},
  '2m':{tier:2,profile:'T2M',viewport:{width:390,height:844},dsf:1,touch:true,cpu:1},
  '3':{tier:3,profile:'T3',viewport:{width:1280,height:720},dsf:1,touch:false,cpu:1}
};
const SAFARI='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const VIEWS=[{id:'square',x:-6,z:49},{id:'nq_yard',x:-233,z:273},{id:'far_row',x:-6,z:49,far:true}];
const LOOKS=['hs','hsw','cn','le'].flatMap(look=>['male','female'].map(gender=>({look,gender,key:'nq_'+look})));
export function parseOptions(argv){
  const get=(k,d)=>{const i=argv.indexOf('--'+k);return i<0?d:argv[i+1];};
  const mode=get('mode'),tier=get('tier','3'),root=path.resolve(get('root','.')),out=get('out');
  if(!['perf','anim','wear','drape'].includes(mode)||!CONFIG[tier]||!out)throw Error('Usage: --mode perf|anim|wear|drape --root DIR --tier 1|2m|3 --out DIR [--pairs 5] [--base-root DIR] [--probe] [--view VIEW] [--phone-sheets-only] [--local-scope-only]');
  const pairs=Number(get('pairs','5'));if(!Number.isInteger(pairs)||pairs<5)throw Error('--pairs must be >=5');
  if(argv.includes('--phone-sheets-only')&&mode!=='anim'||argv.includes('--local-scope-only')&&mode!=='wear')throw Error('partial capture option requires its matching mode');
  const view=get('view',null);if(view&&!VIEWS.some(v=>v.id===view))throw Error('--view must be square|nq_yard|far_row');
  return {mode,...CONFIG[tier],root,out:path.resolve(out),pairs,view,probe:argv.includes('--probe'),phoneSheetsOnly:argv.includes('--phone-sheets-only'),localScopeOnly:argv.includes('--local-scope-only'),baseRoot:path.resolve(get('base-root',root)),review:get('review',null)};
}
async function hostLoad(){
  const started=Date.now();
  while(os.loadavg()[0]>1.5*os.cpus().length){if(Date.now()-started>15*60*1000)throw Error('host load admission timed out');await sleep(1000);}
  return {load:os.loadavg(),ncpu:os.cpus().length,at:new Date().toISOString()};
}
function sourcePin(root){const match=/^export const ASSETS_SHA = '([0-9a-f]{40})';$/m.exec(fs.readFileSync(path.join(root,'js/assets.js'),'utf8'));if(!match)throw Error('root has no static asset pin');return match[1];}
export async function runCertificate(options){
  const o=options;fs.mkdirSync(o.out,{recursive:true});
  const result={schema:'hp.nqoe-certificate/1',mode:o.mode,sourceSha256:LOADED_SOURCE_SHA,profile:o.profile,tier:o.tier,viewport:o.viewport,dsf:o.dsf,touch:o.touch,cpuThrottle:o.cpu,S:sourcePin(o.root),started:new Date().toISOString(),probeOnly:o.probe,phoneSheetsOnly:o.phoneSheetsOnly===true,localScopeOnly:o.localScopeOnly===true,rows:[],boots:[],errors:[],findings:[],pass:false};
  const save=()=>write(path.join(o.out,o.mode+'.json'),result);
  const {staticServer}=await import('../gfx/perf_gate_lib.mjs');
  const {openGame}=await import('../launch.mjs');
  const servers={B:await staticServer(o.root),A:await staticServer(o.baseRoot)};
  let game,fixture,browserAuth,actors=[],pulse;
  const requests=new Set();
  const closeGame=async()=>{if(game){await game.close();game=null;}if(fixture&&browserAuth){const sessions=fixture.app.get('sessions'),session=sessions.byAccount.get(browserAuth.account.id);if(session)sessions.end(session,'nqoe-browser-fixture-close');browserAuth=null;}};
  const errorSummary=g=>({pageConsole:[...g.errors],http:g.failedResponses.map(r=>({path:r.path,status:r.status})),nqErrors:[...g.errors,...g.failedResponses.filter(r=>/^\/(?:(?:js|content)\/nq(?:\/|$)|css\/nq(?:[\/._-]|$)|assets(?:_lite)?\/n2\/nq_)/.test(r.path))]});
  async function boot(side='B',{online=false,gender='male',look='none',view=VIEWS[0],_retry=false}={}){
    await closeGame();
    console.log('NQOE3_BOOT_WAIT '+JSON.stringify({side,profile:o.profile,online,gender,look}));
    const storage={'hp3d.appearance.v1':JSON.stringify({gender}),'hp3d.nq.uniform.v1':JSON.stringify({on:look!=='none',look:look==='none'?'hs':look}),'hp3d.nq.role.v1':JSON.stringify({role:'alumni',name:'Khách Kiểm Thử',khoa:'1990–1993',share:false,at:Date.now()})};
    if(online){const auth=await makeAccount(gender,view.x,view.z);browserAuth=auth;storage['hp3d.server']=fixture.game;storage['hp3d.mp.v1']=JSON.stringify({[fixture.game]:{refreshToken:auth.refreshToken,account:auth.account}});}
    let early;
    try{
      game=await openGame({port:servers[side].port,start:false,quality:o.tier===1?'lite':'full',seed:201114,viewport:o.viewport,mobile:o.touch,deviceScaleFactor:o.dsf,initialStorage:storage,blockServiceWorkers:true,captureNetwork:true,
        extra:`&qaTier=${o.tier}&qaProfile=${o.profile}&nq2011=1&time=10&timefreeze=1&weather=clear&traffic=off&aq=0${online?'&server='+encodeURIComponent(fixture.game):''}`,
        chromeArgs:['--use-angle=metal','--disable-gpu-vsync','--disable-frame-rate-limit'],beforeLaunch:async()=>{result.admission=await hostLoad();},
        beforeNavigate:async pg=>{
          early=pg.context().browser();pg.on('request',r=>requests.add(new URL(r.url()).pathname));
          await pg.addLocatorHandler(pg.locator('dialog[open]').first(),async dialog=>{const close=dialog.getByRole('button',{name:/^(Đóng|Close|Bỏ qua|Skip|Để sau|Later)$/}).first();if(await close.isVisible())await close.click();});
          await pg.context().route('**/*',route=>{const url=new URL(route.request().url());return /^https?:$/.test(url.protocol)&&!['127.0.0.1','localhost'].includes(url.hostname)?route.abort():route.continue();});
          const cdp=await pg.context().newCDPSession(pg);if(o.tier===1)await cdp.send('Emulation.setUserAgentOverride',{userAgent:SAFARI,platform:'iPhone'});if(o.cpu!==1)await cdp.send('Emulation.setCPUThrottlingRate',{rate:o.cpu});
        }});
      const pg=game.pg;pg.setDefaultTimeout(30000);
      if(!game.hpReadyMs)throw Error('world did not boot');
      await pg.evaluate(({online,gender})=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector(`#appearanceChoice [data-gender="${gender}"]`)?.click();const solo=document.querySelector('#mpSolo');if(!online&&solo&&!solo.disabled&&getComputedStyle(solo).display!=='none')solo.click();else document.querySelector('#startBtn')?.click();},{online,gender});
      await pg.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:60000});
      const rotate=pg.locator('#rotateDismiss');if(await rotate.isVisible())await rotate.click();
      await pg.addLocatorHandler(pg.locator('#rotateDismiss'),async button=>{await button.click();});
      if(online){
        await pg.waitForFunction(()=>window.__hp?.net?.status()?.conn==='live',null,{timeout:60000});
        const session=fixture.app.get('sessions').byAccount.get(browserAuth.account.id);
        fixture.app.get('platformTeleport').move(session,{entity:{x:view.x-1.5,z:view.z}});
        await pg.waitForFunction(v=>Math.hypot(window.__hp.pState.pos.x-v.x,window.__hp.pState.pos.z-v.z)<.2,view,{timeout:10000});
      }
      await pg.waitForFunction(()=>!!window.__hp?.nq,null,{timeout:30000});await pg.evaluate(()=>window.__hp.nq.ready);
      await pg.evaluate(async()=>{const hp=window.__hp;hp.pinQuality(true);hp.traffic?.setEnabled?.(false);hp.gfx.stats.start();for(const d of document.querySelectorAll('dialog[open]'))d.close();});
      const identity=await pg.evaluate(async()=>{const hp=window.__hp,gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info'),{resolveProfile}=await import('/js/gfx/bench.js');return {tier:hp.tier,gpu:hp.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),...resolveProfile(hp,new URLSearchParams(location.search).get('qaProfile')),ua:navigator.userAgent,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio};});
      result.boots.push({side,gender,look,identity,admission:result.admission,hpReadyMs:game.hpReadyMs});save();
      const apple=/Apple/i.test(identity.gpu+' '+identity.renderer)&&/Metal/i.test(identity.renderer)&&!/SwiftShader|llvmpipe|software/i.test(identity.renderer);
      if(!apple&&!_retry){(result.retries??=[]).push({reason:'non-Apple GPU',identity});await closeGame();return boot(side,{online,gender,look,view,_retry:true});}
      if(identity.tier!==o.tier||identity.profile!==o.profile||!apple)throw Error('Apple Metal/tier/profile identity failed');
      game.identity=identity;return game;
    }catch(error){if(game){result.errors.push(errorSummary(game));await game.pg.screenshot({path:path.join(o.out,'boot-failure.png')}).catch(()=>{});}await closeGame();if(!game)await early?.close();throw error;}
  }
  let helpers;
  async function ensureFixture(){
    if(fixture)return;
    const {bootTestServer}=await import('../../../server/test/helpers/client.mjs');helpers=await import('../../../server/test/core_util.mjs');
    console.log('NQOE3_FIXTURE_START');
    fixture=await bootTestServer({INVITE_REQUIRED:'false',NQ_LOOK_ENABLED:'true',ALLOWED_ORIGINS:'http://127.0.0.1:*',QUEST3_ENABLED:'false'});
  }
  async function makeAccount(gender,x,z){
    const {withN1Gender}=await import('../../../js/shared/n1.js');const appearance=Buffer.from(withN1Gender(null,gender));
    const auth=await helpers.guest(fixture,'KhachPho',{appearance:appearance.toString('hex')});
    await fixture.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0,appearance=$3,n1_gender=$4 WHERE account_id=$5',[x,z,appearance,gender==='female'?1:0,auth.account.id]);return auth;
  }
  async function closeActors(){clearInterval(pulse);pulse=null;for(const a of actors){await a.client.c.close();fixture.app.get('sessions').end(a.session,'nqoe-node-fixture-close');}actors=[];}
  async function grid(view,side){
    await ensureFixture();const {S2C}=await import('../../../js/shared/protocol.js');const {MODE}=await import('../../../js/shared/constants.js');
    if(actors.length===8){
      for(const [i,a]of actors.entries()){a.x=view.x+(i%4-1.5)*1.2;a.z=view.z+(Math.floor(i/4)-.5)*1.2-(view.far?(view.offset??34):0);a.mode=MODE.WALK;fixture.app.get('platformTeleport').move(a.session,{entity:{x:a.x-1.5,z:a.z}});}
      await setLooks(side);return;
    }
    for(const [i,l]of LOOKS.entries()){
      const x=view.x+(i%4-1.5)*1.2,z=view.z+(Math.floor(i/4)-.5)*1.2-(view.far?(view.offset??34):0),auth=await makeAccount(l.gender,x,z),client=await helpers.connectPlayer(fixture,'KhachPho',{auth});
      await client.c.op(S2C.SNAPSHOT,5000);
      const session=fixture.app.get('sessions').byAccount.get(auth.account.id);
      // chooseSpawn relocates saved points inside the historical school footprint.
      // Position this disposable fixture through the existing server-authoritative
      // movement service; CORRECT and its epoch are retained, never disabled.
      fixture.app.get('platformTeleport').move(session,{entity:{x:x-1.5,z}});
      actors.push({...l,x,z,auth,client,session,mode:MODE.WALK});
    }
    pulse=setInterval(()=>{for(const a of actors)a.client.c.state({clientMs:helpers.clk(),x:a.x,z:a.z,y:a.session.entity.y,corrEpoch:a.session.corrEpoch,yaw:0,state:a.mode,vx:0,vz:0});},100);
    await setLooks(side);
  }
  async function setLooks(side){
    for(const a of actors){
      const postLook=()=>helpers.post(fixture,'/v1/nq/look',{look:side==='A'?'none':a.look},{authorization:'Bearer '+a.auth.accessToken});let response=await postLook();
      if(response.status===401){const refreshed=await helpers.post(fixture,'/v1/auth/refresh',{refreshToken:a.auth.refreshToken});if(refreshed.status!==200)throw Error('local fixture refresh status '+refreshed.status);a.auth={...a.auth,...refreshed.body};response=await postLook();}
      if(response.status!==200)throw Error('look POST status '+response.status);
    }
    if(!game)return;
    await game.pg.waitForFunction(({ids,looks})=>{const ra=window.__hp.net?.avatars?.();return ids.every((id,i)=>ra?.nqOf(id)?.look===looks[i]);},{ids:actors.map(a=>a.client.welcome.netId),looks:actors.map(a=>side==='A'?'none':a.look)},{timeout:30000});
  }
  async function settle(view,side){
    const pg=game.pg;
    await pg.evaluate(v=>{const hp=window.__hp;hp.aerialOff();hp.camOcclusion(false);hp.teleport(v.x,v.z,0,.08,6);hp.traffic?.setEnabled?.(false);},view);
    await setLooks(side);
    if(!view.far)await pg.waitForFunction(({ids,side})=>{const ra=window.__hp.net?.avatars?.();return ids.every(id=>{const r=ra?.nqOf(id);return r?.clip==='Idle'&&(side==='A'||r.dressed);});},{ids:actors.map(a=>a.client.welcome.netId),side},{timeout:60000});
    let previous,flat=Date.now();const until=Date.now()+90000;
    while(Date.now()<until){const n=await pg.evaluate(()=>window.__hp.npc4?.stats?.().modelLoads??0);if(n!==previous){previous=n;flat=Date.now();}if(Date.now()-flat>=3000)break;await sleep(200);}
    if(Date.now()>=until)throw Error('modelLoads not flat for 3 seconds');await pg.waitForTimeout(1800);
    const position=await pg.evaluate(()=>window.__hp.pState.pos.toArray());if(Math.hypot(position[0]-view.x,position[2]-view.z)>.5)throw Error('observer left requested view');
    if(actors.some(a=>a.client.c.closed||Math.hypot(a.session.entity.x-a.x,a.session.entity.z-a.z)>.2))throw Error('remote grid position/correction mismatch');
  }
  async function counters(label,extra={}){
    const pg=game.pg,startErrors=game.errors.length;
    const measured=await pg.evaluate(async()=>{
      const hp=window.__hp,s=hp.gfx.stats,start=performance.now();let b=s.bytes();const poll=setInterval(()=>{b=s.bytes();},20);
      try{await new Promise((resolve,reject)=>{let n=0;const timer=setTimeout(()=>{off();reject(Error('60 frames timeout'));},60000);const off=hp.hooks.on('rendered',()=>{if(++n>=60){off();clearTimeout(timer);resolve();}});});
        const w=s.window(performance.now()-start);
        while(b.pending){for(let i=0;i<64&&b.pending;i++)b=s.bytes();if(b.pending)await new Promise(r=>setTimeout(r,0));}
        return {w,bytes:b,programs:hp.renderer.info.programs.length,textures:hp.renderer.info.memory.textures,modelLoads:hp.npc4.stats().modelLoads,positions:hp.net?.avatars?.()?.positions?.()??[]};
      }finally{clearInterval(poll);}
    });
    const w=measured.w,row={...extra,label,at:new Date().toISOString(),gpu:game.identity.renderer,tier:game.identity.tier,profile:game.identity.profile,viewport:`${o.viewport.width}x${o.viewport.height}@${o.dsf}`,S:result.S,frames:w.n,valid:w.n>=60&&!measured.bytes.pending&&measured.positions.length===8&&actors.every(a=>measured.positions.some(p=>p.netId===a.client.welcome.netId)),errors:game.errors.length-startErrors,distinctTemplates:8,gpuMemMiB:measured.bytes.texMiB+measured.bytes.geoMiB+measured.bytes.rtMiB,calls:w.callsP95.total,tris:w.trisP95.total,programs:measured.programs,textures:measured.textures,frame_p95:w.frameP95,window:w,bytes:measured.bytes,modelLoads:measured.modelLoads,remotePositions:measured.positions};
    result.rows.push(row);save();console.log('NQOE3_SAMPLE '+JSON.stringify({mode:o.mode,profile:o.profile,label,calls:row.calls,tris:row.tris,MiB:row.gpuMemMiB,frame_p95:row.frame_p95}));return row;
  }
  async function localLook(key,gender){
    await game.pg.evaluate(async({key,gender})=>{const hp=window.__hp;if(hp.player.gender!==gender)hp.player.setGender(gender);const {outfitControl}=await import('/js/nq/role/outfit.js');const control=outfitControl();if(!control)throw Error('D2 outfit selector absent');control.setLook(key);control.wear();await hp.player.ready;},{key,gender});
    try{await game.pg.waitForFunction(key=>{const s=window.__hp.player.n1Status();return s.override.active&&s.override.key==='nq_'+key&&s.loaded&&!s.loading&&!s.fallback;},key,{timeout:30000});}
    catch(error){result.localFailure=await game.pg.evaluate(async()=>{const {outfitControl}=await import('/js/nq/role/outfit.js');return {status:window.__hp.player.n1Status(),control:outfitControl()?.state(),role:window.__hp.nq.state().role,uniform:localStorage.getItem('hp3d.nq.uniform.v1')};});write(path.join(o.out,'local-failure.json'),result.localFailure);throw error;}
  }
  async function perf(){
    await ensureFixture();
    if(o.probe){
      await grid(VIEWS[0],'B');await boot('B',{online:true,look:'hs'});await settle(VIEWS[0],'B');await localLook('hs','male');
      const probe=await game.pg.evaluate(ids=>({identity:{tier:window.__hp.tier,gpu:window.__hp.gpu},local:window.__hp.player.n1Status(),role:window.__hp.nq.state().role,remoteApi:'__hp.net.avatars().nqOf(netId)',remotes:ids.map(id=>({id,...window.__hp.net.avatars().nqOf(id)}))}),actors.map(a=>a.client.welcome.netId));
      await game.pg.screenshot({path:path.join(o.out,'probe.png')});write(path.join(o.out,'probe.json'),probe);result.probe=probe;result.pass=probe.remotes.length===8&&probe.remotes.every(r=>r.dressed)&&probe.local.override.active;return;
    }
    // Fresh independent boots in AB/BA order; one Chrome exists at a time.
    if(!o.view)for(const [run,side]of ['A','B','B','A'].entries()){
      const view=VIEWS[0];await grid(view,side);await boot(side,{online:true,view});await settle(view,side);await counters('fresh-'+run+'-'+view.id,{phase:'fresh',side,run,view:view.id});
      result.errors.push(errorSummary(game));await closeGame();
    }
    for(const view of VIEWS.filter(v=>!o.view||v.id===o.view)){
      await grid(view,'A');await boot('B',{online:true,view});
      for(let pair=0;pair<o.pairs;pair++)for(const [order,side]of ['A','B','B','A'].entries()){
        await settle(view,side);await counters(`${view.id}-${pair}-${order}-${side}`,{phase:'abba',pair,order,side,view:view.id});
      }
      await game.pg.screenshot({path:path.join(o.out,view.id+'.png')});
      result.errors.push(errorSummary(game));await closeGame();
    }
    result.verdict=rules.perfVerdict(result.rows,o.profile);
    result.durationMs=Date.now()-Date.parse(result.started);if(!o.view&&result.durationMs<400000)await sleep(400000-result.durationMs);
    result.durationMs=Date.now()-Date.parse(result.started);
    result.coverage={fresh:result.rows.filter(r=>r.phase==='fresh').length,abba:result.rows.filter(r=>r.phase==='abba').length,views:[...new Set(result.rows.filter(r=>r.phase==='abba').map(r=>r.view))],partialView:o.view};
    result.pass=!o.view&&result.coverage.fresh===4&&result.coverage.abba===o.pairs*12&&result.coverage.views.length===3&&result.verdict.pass&&result.durationMs>=400000;
    if(!result.verdict.pass)result.findings.push({package:'NQOD4R',source:'js/net/remote_avatars.js:671',repro:`--mode perf --tier ${o.tier} --pairs ${o.pairs}`,failures:result.verdict.failures});
    const fields=['phase','profile','tier','gpu','viewport','S','view','side','pair','order','frames','gpuMemMiB','calls','tris','programs','textures','frame_p95','valid','errors'];
    const csv=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;};
    fs.writeFileSync(path.join(o.out,'perf.csv'),fields.join(',')+'\n'+result.rows.map(r=>fields.map(k=>csv(r[k])).join(',')).join('\n')+'\n');
  }
  async function inspectOffline(){
    const rows=[];
    for(const p of rules.NQ_PATHS){const bytes=fs.readFileSync(path.join(o.root,p)),facts=rules.glbFacts(bytes),tier=p.startsWith('assets_lite/')?'lite':'full';rows.push({path:p,sha256:hash(bytes),...facts,verdict:rules.glbVerdict(facts,tier)});}
    write(path.join(o.out,'glb_facts.json'),rows);return rows;
  }
  async function observeMotion(){
    await game.pg.evaluate(async names=>{
      const {footSurfaceY}=await import('/js/world.js');
      const hp=window.__hp,THREE=hp.THREE,mixers=new Set(),original=THREE.AnimationMixer.prototype.update;
      window.__nqoeFrames=[];window.__nqoeCapture=false;window.__nqoeMixers=mixers;
      THREE.AnimationMixer.prototype.update=function(dt){const r=original.call(this,dt);mixers.add(this);return r;};
      const point=new THREE.Vector3(),quaternion=new THREE.Quaternion(),soleCache=new WeakMap();
      const sampleFrame=()=>{
        if(!window.__nqoeCapture||window.__nqoeFrames.length>=20000)return;
        const indoor=hp.nq.state().indoor,group=indoor?window.__nqoeIndoorScene?.getObjectByName('nq-player'):hp.player.group;
        if(!group)return;group.updateMatrixWorld(true);
        let mixer;for(const m of mixers){const root=m.getRoot();if(group===root||group.getObjectById(root.id)){mixer=m;break;}}
        const actions=(mixer?._actions||[]).filter(a=>a.isRunning()&&a.getEffectiveWeight()>.001).map(a=>({name:a.getClip().name,time:a.time,duration:a.getClip().duration,weight:a.getEffectiveWeight()}));
        const bones={};for(const name of names){const bone=group.getObjectByName(name);if(bone)bones[name]={position:bone.getWorldPosition(point).toArray(),quaternion:bone.quaternion.toArray(),worldQuaternion:bone.getWorldQuaternion(quaternion).toArray()};}
        const floor=indoor?0:footSurfaceY(group.position.x,group.position.z,hp.pState.pos.y);
        const feet={Left:Infinity,Right:Infinity};
        group.traverseVisible(mesh=>{
          if(!mesh.isSkinnedMesh||mesh.userData.n2OriginalGeometry)return;
          let chosen=soleCache.get(mesh.geometry);
          if(!chosen){chosen=[];const p=mesh.geometry.attributes.position,si=mesh.geometry.attributes.skinIndex,sw=mesh.geometry.attributes.skinWeight;
            if(!p||!si||!sw)return;for(let i=0;i<p.count;i++){if(p.getY(i)>.35)continue;let left=0,right=0;for(let k=0;k<4;k++){const name=mesh.skeleton.bones[si.array[i*4+k]]?.name||'',w=sw.array[i*4+k];if(/Left(Foot|Toe)/.test(name))left+=w;if(/Right(Foot|Toe)/.test(name))right+=w;}if(left>.5||right>.5)chosen.push([i,left>right?'Left':'Right']);}soleCache.set(mesh.geometry,chosen);}
          for(const [i,side]of chosen){point.fromBufferAttribute(mesh.geometry.attributes.position,i);mesh.applyBoneTransform(i,point);mesh.localToWorld(point);feet[side]=Math.min(feet[side],point.y-floor);}
        });
        window.__nqoeFrames.push({at:performance.now(),indoor,group:group.position.toArray(),floor,feet,actions,bones,phoneOpen:hp.pState.phoneOpen,phoneHidden:document.getElementById('phone')?.hidden,status:indoor?null:hp.player.n1Status()});
      };
      hp.hooks.on('rendered',sampleFrame);
      const renderer=hp.renderer,render=renderer.render;
      renderer.render=function(scene,camera,...rest){const indoor=scene.children.some(x=>x.name==='nq-player');if(indoor)window.__nqoeIndoorScene=scene;const value=render.call(this,scene,camera,...rest);if(indoor)sampleFrame();return value;};
    },rules.NPC5_JOINTS);
  }
  async function capture(label,ms,action){
    await game.pg.evaluate(()=>{window.__nqoeFrames=[];window.__nqoeCapture=true;});
    try{if(action)await action();await game.pg.waitForTimeout(ms);return await game.pg.evaluate(()=>window.__nqoeFrames);}
    finally{await game.pg.evaluate(()=>{window.__nqoeCapture=false;});}
  }
  function runtimeVerdict(frames,expected){
    const policy=n1Clip({speed:expected==='Run'?7:expected==='Walk'?3:0,seated:expected==='Sit',phone:expected==='Phone',wave:expected==='Wave',previous:expected});
    const failures=[],stable=frames.filter(f=>f.actions.some(a=>a.name===expected&&a.weight>.98));
    if(policy!==expected||!stable.length)failures.push('active n1Clip/mixer: '+expected);
    if(stable.some(f=>rules.NPC5_JOINTS.some(n=>!f.bones[n]||!f.bones[n].position.every(Number.isFinite))))failures.push('24 world joints');
    const ground=rules.groundGapVerdict(stable.map(f=>Math.min(f.feet.Left,f.feet.Right)));
    const pops=[];for(let i=1;i<frames.length;i++)for(const name of rules.NPC5_JOINTS){const a=frames[i-1],b=frames[i];if(a.bones[name]&&b.bones[name])pops.push({from:a.bones[name].quaternion,to:b.bones[name].quaternion,dt:(b.at-a.at)/1000,crossfade:a.actions.length>1||b.actions.length>1});}
    const pop=rules.popVerdict(pops);if(!pop.pass)failures.push(...pop.failures);
    const slide={};if(['Walk','Run'].includes(expected))for(const side of ['Left','Right']){
      slide[side]=rules.slideVerdict(stable.map(f=>({position:f.bones[side+'Foot']?.position??[],planted:f.feet[side]>=-.02&&f.feet[side]<=.03})),expected);if(!slide[side].pass)failures.push(side+': '+slide[side].failures.join(','));
    }
    if(!['Sit','SitDown','Stand'].includes(expected)&&!ground.pass)failures.push(...ground.failures);
    let gesture;if(['Wave','Phone'].includes(expected)){
      gesture=rules.gestureVerdict(expected,stable.filter(f=>f.bones.LeftHand&&f.bones.RightHand&&f.bones.Head).map(f=>{const head=f.bones.Head.position,hands=[f.bones.LeftHand.position,f.bones.RightHand.position];hands.sort((a,b)=>expected==='Wave'?b[1]-a[1]:Math.hypot(...a.map((v,i)=>v-head[i]))-Math.hypot(...b.map((v,i)=>v-head[i])));return {hand:hands[0],head};}));if(!gesture.pass)failures.push(...gesture.failures);
    }
    return {pass:failures.length===0,failures,policy,frames:frames.length,stableFrames:stable.length,ground,pop,slide,gesture};
  }
  async function nativeSheet(l){
    // Native rasterisation of the immutable GLB, isolated from the runtime actor.
    const png=await game.pg.evaluate(async({l,tier,clips})=>{
      const hp=window.__hp,T=hp.THREE,{GLTFLoader}=await import('/lib/jsm/loaders/GLTFLoader.js'),{MeshoptDecoder}=await import('/lib/jsm/libs/meshopt_decoder.module.js');
      const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/${tier===1?'assets_lite':'assets'}/n2/${l.key}_${l.gender}.glb`),model=gltf.scene,mixer=new T.AnimationMixer(model),scene=new T.Scene();scene.background=new T.Color('#BFC3C7');scene.add(model);scene.add(new T.AmbientLight(0xffffff,2));const sun=new T.DirectionalLight(0xffffff,3);sun.position.set(2,4,3);scene.add(sun);
      const w=160,h=220,width=w*8,height=h*6,rgba=new Uint8Array(width*height*4),target=new T.WebGLRenderTarget(w,h),renderer=hp.renderer,previous=renderer.getRenderTarget(),viewport=renderer.getViewport(new T.Vector4()),scissor=renderer.getScissor(new T.Vector4()),scissorTest=renderer.getScissorTest(),camera=new T.OrthographicCamera(-.75,.75,1.05,-1.05,.01,20);
      try{
        for(let c=0;c<clips.length;c++){
          const clip=gltf.animations.find(x=>x.name===clips[c]);if(!clip)throw Error('sheet missing clip '+clips[c]);
          for(let phase=0;phase<3;phase++)for(let side=0;side<2;side++){
            mixer.stopAllAction();const action=mixer.clipAction(clip);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();mixer.setTime(clip.duration*[0,.5,1][phase]);model.updateMatrixWorld(true);
            camera.position.set(side?3:0,.9,side?0:3);camera.lookAt(0,.9,0);renderer.setRenderTarget(target);renderer.setViewport(0,0,w,h);renderer.setScissorTest(false);renderer.clear();renderer.render(scene,camera);const tile=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(target,0,0,w,h,tile);
            const row=phase*2+side;for(let y=0;y<h;y++)rgba.set(tile.subarray((h-1-y)*w*4,(h-y)*w*4),((row*h+y)*width+c*w)*4);
          }
        }
        const canvas=new OffscreenCanvas(width,height);canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer),width,height),0,0);const blob=await canvas.convertToBlob({type:'image/png'}),bytes=new Uint8Array(await blob.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));return {width,height,png:btoa(binary),clips,phases:[0,.5,1],views:['front','side'],asset:`${l.key}_${l.gender}`,method:'native immutable GLB contact sheet; runtime input observations are separate'};
      }finally{renderer.setRenderTarget(previous);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);target.dispose();mixer.stopAllAction();model.traverse(x=>{x.geometry?.dispose();x.skeleton?.dispose();for(const m of Array.isArray(x.material)?x.material:x.material?[x.material]:[]){for(const t of Object.values(m))if(t?.isTexture)t.dispose();m.dispose();}});}
    },{l,tier:o.tier,clips:rules.CLIPS});
    const file=`${l.key}_${l.gender}_${o.profile}.png`;fs.writeFileSync(path.join(o.out,file),Buffer.from(png.png,'base64'));delete png.png;write(path.join(o.out,file+'.json'),png);return file;
  }
  async function offlineMotion(l){
    const {readGlb}=await import('../../lib/glb_io.mjs'),{motionMetrics}=await import('../../char/nqo/motion.mjs'),{runtimeMotionMetrics}=await import('../../char/nqo/runtime_motion.mjs');
    const file=path.join(o.root,o.tier===1?'assets_lite':'assets','n2',`${l.key}_${l.gender}.glb`),bytes=fs.readFileSync(file),glb=readGlb(bytes),raw=await motionMetrics(bytes,glb),runtime=await runtimeMotionMetrics(glb),failures=[];
    for(const name of rules.CLIPS){const a=raw.motion[name],b=runtime.motion[name];if(!a||!b){failures.push(name+': missing');continue;}if(!a.finite||!b.finite)failures.push(name+': nonfinite');
      if(['Walk','Run'].includes(name)){if(a.footSlideMm>(name==='Walk'?30:40))failures.push(name+': slide '+a.footSlideMm+' mm');if(b.hipsHorizontalDriftM>.02)failures.push(name+': hips drift '+b.hipsHorizontalDriftM);}
      if(['Idle','Walk','Run','Sit','Phone'].includes(name)&&b.loopSeamDeg>3)failures.push(name+': seam '+b.loopSeamDeg);
      if(['Idle','Walk','Run','Wave','Phone'].includes(name)&&b.minFeetSurfaceM<-.02)failures.push(name+': foot gap '+b.minFeetSurfaceM);
    }
    const {inspectGLB}=await import('../../npcm/validate.mjs'),model=inspectGLB(bytes),clipFingerprints=Object.fromEntries(glb.json.animations.map(animation=>[animation.name,hash(JSON.stringify(animation.channels.map(channel=>{const sampler=animation.samplers[channel.sampler];return {bone:glb.json.nodes[channel.target.node].name,path:channel.target.path,interpolation:sampler.interpolation??'LINEAR',times:Array.from(model.accessor(sampler.input)),values:Array.from(model.accessor(sampler.output))};})))]));
    const row={...l,path:path.relative(o.root,file),sha256:hash(bytes),clipFingerprints,raw,runtime,pass:failures.length===0,failures};write(path.join(o.out,`${l.key}_${l.gender}_offline.json`),row);return row;
  }
  async function animation(){
    await boot('B',{look:'hs'});await observeMotion();if(o.phoneSheetsOnly){for(const l of LOOKS){await localLook(l.look,l.gender);await game.pg.evaluate(()=>window.__hp.teleport(-6,49,0,.08,6));const phone=await phoneFrames();const row={...l,phone:runtimeVerdict(phone,'Phone'),sheet:await nativeSheet(l),pass:false,partial:'Phone and sheets only; other runtime observations are separate'};write(path.join(o.out,`${l.key}_${l.gender}_Phone_frames.json`),phone);result.rows.push(row);save();}return;}
    for(const l of LOOKS){
      const row={...l,stages:[],offline:await offlineMotion(l),pass:false};result.rows.push(row);save();
      try{
        await localLook(l.look,l.gender);await game.pg.evaluate(()=>window.__hp.teleport(-6,49,0,.08,6));
        for(const [name,ms,action]of [
          ['Idle',3000,null],
          ['Walk',4000,()=>game.pg.keyboard.down('w')],
          ['Run',4000,()=>game.pg.keyboard.down('Shift')]
        ]){const frames=await capture(name,ms,action);const v=runtimeVerdict(frames,name);row.stages.push({name,verdict:v});write(path.join(o.out,`${l.key}_${l.gender}_${name}_frames.json`),frames);}
        await game.pg.keyboard.up('Shift');await game.pg.keyboard.up('w');await game.pg.waitForTimeout(500);
        const wave=await capture('Wave',2200,async()=>{await game.pg.keyboard.press('g');const wave=game.pg.locator('#wheel [data-emote="1"]');if(!await wave.isVisible()){const quick=game.pg.getByRole('button',{name:/^(Vẫy tay|Wave)$/});if(await quick.isVisible()){await quick.click();return;}await game.pg.locator('#wheelAll').click();await game.pg.locator('#wheel .wheelSec').filter({hasText:/Cử chỉ|Gestures/}).click();}await wave.click();});row.stages.push({name:'Wave',input:'keyboard G then visible gesture wheel Wave button',verdict:runtimeVerdict(wave,'Wave')});write(path.join(o.out,`${l.key}_${l.gender}_Wave_frames.json`),wave);
        const phone=await phoneFrames();row.stages.push({name:'Phone',input:'phone launcher, full tray detent on touch',verdict:runtimeVerdict(phone,'Phone')});write(path.join(o.out,`${l.key}_${l.gender}_Phone_frames.json`),phone);
        await classroom(row,l);await cityBench(row,l);row.sheet=await nativeSheet(l);
        row.pass=row.offline.pass&&row.stages.every(s=>s.verdict.pass);console.log('NQOE3_ANIM '+l.key+' '+l.gender+' '+row.pass);
      }catch(error){row.error=error.message;await game.pg.keyboard.up('w').catch(()=>{});await game.pg.keyboard.up('Shift').catch(()=>{});await game.pg.evaluate(()=>window.__hp.nq.qa.leave()).catch(()=>{});}
      save();
    }
    result.genderSets=['hs','hsw','cn','le'].map(look=>{const pair=result.rows.filter(r=>r.look===look);return {look,pass:pair.length===2&&JSON.stringify(pair[0].offline.clipFingerprints)!==JSON.stringify(pair[1].offline.clipFingerprints)};});
    result.pass=result.offline.every(r=>r.verdict.pass)&&result.rows.length===8&&result.rows.every(r=>r.pass)&&result.genderSets.every(r=>r.pass);
    if(!result.pass)result.findings.push({package:'NQOCQ2R/NQOD3R',source:'js/nq/interior/actor.js:3',reason:'inspect per-outfit offline and real input observations; no motion or seating fixes in certificate'});
  }
  async function phoneFrames(){
    const pg=game.pg;
    const frames=await capture('Phone',10500,async()=>{const launcher=pg.locator('#phoneLauncher');await launcher.click();const full=pg.locator('#phoneDetents [data-detent="full"]');if(await full.isVisible())await full.click();await pg.waitForFunction(()=>window.__hp.pState.phoneOpen===true,null,{timeout:10000});});
    const close=pg.locator('#phoneClose');if(await close.isVisible())await close.click();else{await pg.keyboard.press('Escape');if(await pg.evaluate(()=>!document.getElementById('phone').hidden))await pg.keyboard.press('Escape');}return frames;
  }
  async function classroom(row,l){
    const pg=game.pg;
    await pg.evaluate(()=>window.__hp.nq.qa.enter('nq_lop_hoc'));await pg.waitForTimeout(500);
    const inherited=await pg.evaluate(()=>{const a=window.__nqoeIndoorScene?.getObjectByName('nq-player');return {gender:window.__hp.player.gender,key:window.__hp.player.costumeOverride(),actor:!!a,rootY:a?.position.y};});
    if(!inherited.actor||inherited.key!==l.key)throw Error('D3 same-look classroom actor absent');
    await pg.evaluate(()=>window.__hp.nq.qa.walkTo('sit:seat_01'));
    const down=await capture('SitDown',5500,()=>pg.evaluate(()=>window.__hp.nq.qa.act('sit:seat_01'))),sit=await capture('Sit',3500),stand=await capture('Stand',7500,()=>pg.evaluate(()=>window.__hp.nq.qa.act('stand')));
    const frames=[...down,...sit,...stand];write(path.join(o.out,`${l.key}_${l.gender}_classroom_frames.json`),frames);
    const sequence=frames.flatMap(f=>f.actions.filter(a=>a.weight>.5).map(a=>a.name)).filter((v,i,a)=>i===0||v!==a[i-1]);
    const sitFrames=sit.filter(f=>f.actions.some(a=>a.name==='Sit'&&a.weight>.98));
    const room=JSON.parse(fs.readFileSync(path.join(o.root,'content/nq/rooms/lop_hoc.json'),'utf8')),seat=room.seats.find(s=>s.id==='seat_01'),seatY=seat.y??seat.h??.45;
    const contact=rules.sitGapVerdict(sitFrames.map(f=>({hipsY:f.bones.Hips?.position[1],seatY,footGap:Math.min(f.feet.Left,f.feet.Right)})));
    const runtime=runtimeVerdict(frames,'Sit'),failures=[...runtime.failures];for(const clip of ['SitDown','Sit','Stand','Idle'])if(!sequence.includes(clip))failures.push('sequence missing '+clip);if(!contact.pass)failures.push(...contact.failures);
    row.stages.push({name:'classroom',inherited,seat,sequence,contact,runtime,verdict:{pass:!failures.length,failures}});await pg.screenshot({path:path.join(o.out,`${l.key}_${l.gender}_classroom.png`)});await pg.evaluate(()=>window.__hp.nq.qa.leave());
  }
  async function cityBench(row,l){
    const pg=game.pg;const ok=await pg.evaluate(()=>window.__hp.seatQA.sit(0));if(!ok)throw Error('city bench unavailable');
    const frames=await capture('city-bench',6500);write(path.join(o.out,`${l.key}_${l.gender}_citybench_frames.json`),frames);
    const v=runtimeVerdict(frames,'Sit'),contact=rules.sitGapVerdict(frames.filter(f=>f.actions.some(a=>a.name==='Sit'&&a.weight>.98)).map(f=>({hipsY:f.bones.Hips?.position[1],seatY:f.floor+.42,footGap:Math.min(f.feet.Left,f.feet.Right)})));if(!contact.pass){v.pass=false;v.failures.push(...contact.failures);}row.stages.push({name:'city-bench',input:'shipped js/ui/bench.js through seatQA',seatSurface:'opera-tea stool .42m above local floor',contact,verdict:v});await pg.screenshot({path:path.join(o.out,`${l.key}_${l.gender}_citybench.png`)});const rise=await capture('city-stand',7500,()=>pg.evaluate(()=>window.__hp.seatQA.sit(null)));write(path.join(o.out,`${l.key}_${l.gender}_citybench_stand_frames.json`),rise);const sequence=[...frames,...rise].flatMap(f=>f.actions.filter(a=>a.weight>.5).map(a=>a.name)).filter((name,i,a)=>i===0||name!==a[i-1]);for(const name of ['SitDown','Sit','Stand','Idle'])if(!sequence.includes(name)){v.pass=false;v.failures.push('sequence missing '+name);}row.stages.at(-1).sequence=sequence;
  }
  async function runtimeCrop(file,viewAngle=Math.PI/4){
    const data=await game.pg.evaluate(async viewAngle=>{
      const hp=window.__hp,T=hp.THREE,renderer=hp.renderer,width=640,height=1024,target=new T.WebGLRenderTarget(width,height),previous=renderer.getRenderTarget(),viewport=renderer.getViewport(new T.Vector4()),scissor=renderer.getScissor(new T.Vector4()),test=renderer.getScissorTest();
      const camera=hp.camera.clone(),centre=hp.player.group.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.9,0)),yaw=hp.player.group.rotation.y+viewAngle;
      camera.aspect=width/height;camera.fov=45;camera.position.copy(centre).add(new T.Vector3(Math.sin(yaw)*3,0,Math.cos(yaw)*3));camera.lookAt(centre);camera.updateProjectionMatrix();hp.scene.updateMatrixWorld(true);
      try{renderer.setRenderTarget(target);renderer.setViewport(0,0,width,height);renderer.setScissorTest(false);renderer.clear();renderer.render(hp.scene,camera);const raw=new Uint8Array(width*height*4),rgba=new Uint8ClampedArray(raw.length);renderer.readRenderTargetPixels(target,0,0,width,height,raw);for(let y=0;y<height;y++)rgba.set(raw.subarray((height-1-y)*width*4,(height-y)*width*4),y*width*4);const canvas=new OffscreenCanvas(width,height);canvas.getContext('2d').putImageData(new ImageData(rgba,width,height),0,0);const bytes=new Uint8Array(await(await canvas.convertToBlob({type:'image/png'})).arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));return {png:btoa(binary),width,height,distanceM:camera.position.distanceTo(centre),target:centre.toArray(),camera:camera.position.toArray(),viewAngleRad:viewAngle,status:hp.player.n1Status(),method:'native current runtime scene at 2x 320x512 crop; 3m view relative to avatar, no UI/compositor colour claim'};}
      finally{renderer.setRenderTarget(previous);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(test);target.dispose();}
    },viewAngle);
    fs.writeFileSync(path.join(o.out,file),Buffer.from(data.png,'base64'));delete data.png;write(path.join(o.out,file+'.json'),data);return file;
  }
  async function drape(){
    await boot('B',{look:'cn'});
    const {readGlb}=await import('../../lib/glb_io.mjs'),{motionMetrics}=await import('../../char/nqo/motion.mjs');
    for(const l of LOOKS.filter(l=>l.look==='cn'||l.look==='le'&&l.gender==='female')){
      const file=path.join(o.root,o.tier===1?'assets_lite':'assets','n2',`${l.key}_${l.gender}.glb`),bytes=fs.readFileSync(file),m=await motionMetrics(bytes,readGlb(bytes),{drape:l.look==='cn'?'gown':'aodai',only:['Walk','Run','Sit']});
      const gate=rules.stretchVerdict(m.drape.samples.map(s=>({bind:1,skinned:s.max}))),row={...l,source:hash(bytes),drape:m.drape,gate,crops:[],pass:false};result.rows.push(row);
      await localLook(l.look,l.gender);await game.pg.evaluate(()=>window.__hp.teleport(-6,49,0,.08,3));
      for(const clip of ['Walk','Run','Sit']){
        if(clip==='Sit')await game.pg.evaluate(()=>window.__hp.seatQA.sit(0));else{await game.pg.keyboard.down('w');if(clip==='Run')await game.pg.keyboard.down('Shift');}
        await game.pg.waitForTimeout(1000);const png=`${l.key}_${l.gender}_${clip}_2x.png`;await runtimeCrop(png);row.crops.push(png);
        await game.pg.keyboard.up('w');await game.pg.keyboard.up('Shift');if(clip==='Sit')await game.pg.evaluate(()=>window.__hp.seatQA.sit(null));
      }
      row.pass=gate.pass;save();
    }
    result.drape=result.rows.every(r=>r.pass)?'FULL':'BODY_ONLY_NEEDED '+result.rows.filter(r=>!r.pass).map(r=>r.key+'_'+r.gender).join(' ');
    // Pixel inspection must be supplied explicitly for a drape pass; screenshots alone do not assert absence of penetration.
    const review=o.review?JSON.parse(fs.readFileSync(o.review,'utf8')):null;
    result.penetrationReview=review?.drape??null;result.pass=result.rows.every(r=>r.pass)&&review?.drape?.pass===true;
    if(!result.pass)result.findings.push({package:'NQOCQ2R',source:'tools/char/nqo/motion.mjs:12',reason:'shipped hem/flap fails stretch or leg-through-cloth review missing; body-only not substituted'});
  }
  async function remoteDraws(){
    await game.pg.evaluate(()=>{
      const ra=window.__hp.net.avatars();window.__nqoeRemoteDraws=[];
      for(const mesh of ra.meshes){const old=mesh.onBeforeRender;mesh.onBeforeRender=function(...args){old?.apply(this,args);const shirt=this.geometry?.attributes.aShirt,matrix=this.instanceMatrix;if(!shirt||!matrix)return;const instances=[];for(let i=0;i<this.count;i++){const data=matrix.data?.array??matrix.array,offset=(matrix.offset??0)+i*(matrix.data?.stride??16);instances.push({x:data[offset+12],z:data[offset+14],shirt:[shirt.getX(i),shirt.getY(i),shirt.getZ(i)]});}window.__nqoeRemoteDraws.push({frame:window.__hp.renderer.info.render.frame,mesh:this.id,count:this.count,instances});if(window.__nqoeRemoteDraws.length>64)window.__nqoeRemoteDraws.shift();};}
    });
  }
  async function wear(){
    await boot('B',{look:'hs'});
    const review=o.review?JSON.parse(fs.readFileSync(o.review,'utf8')):null;
    result.street=await game.pg.evaluate(async()=>{const {PANO_CAM}=await import('/js/panoclear.js'),hp=window.__hp;const free=(x,z)=>!hp.footprints.blocked(x,z)&&hp.gh(x,z)>.5;const candidates=PANO_CAM.filter(([x,z])=>Math.hypot(x+233,z-273)>=300).sort((a,b)=>Math.hypot(a[0]-550,a[1]-49)-Math.hypot(b[0]-550,b[1]-49));const p=candidates.find(([x,z])=>Array.from({length:24},(_,i)=>{const a=i*Math.PI/4,r=i<8?2:i<16?3:4;return free(x+Math.sin(a)*r,z+Math.cos(a)*r);}).every(Boolean)&&free(x,z));if(!p)throw Error('no clear off-site street camera location');return {id:'street',x:p[0],z:p[1],from:'PANO_CAM',distanceToNq:Math.hypot(p[0]+233,p[1]-273),cameraClearanceM:4};});
    for(const l of LOOKS){
      const row={...l,shots:[],locations:[],pass:false};result.rows.push(row);
      await localLook(l.look,l.gender);
      for(const v of [result.street,{id:'yard',x:-233,z:273}]){
        await game.pg.evaluate(v=>window.__hp.teleport(v.x,v.z,0,.08,3),v);await game.pg.waitForTimeout(600);
        const status=await game.pg.evaluate(()=>({status:window.__hp.player.n1Status(),override:window.__hp.player.costumeOverride(),pos:window.__hp.pState.pos.toArray()}));row.locations.push({id:v.id,...status});
        for(const [label,yaw]of [['front',0],['left',-Math.PI/2],['right',Math.PI/2],['back',Math.PI]]){
          await game.pg.evaluate(({v,yaw})=>window.__hp.teleport(v.x,v.z,yaw,.03,3),{v,yaw});await game.pg.waitForTimeout(350);const name=`${l.key}_${l.gender}_${v.id}_${label}.png`;if(o.localScopeOnly)await runtimeCrop(name,yaw);else await game.pg.screenshot({path:path.join(o.out,name)});row.shots.push(name);
        }
      }
      if(o.localScopeOnly){row.scope=rules.scopeVerdict(review?.looks?.find(r=>r.key===l.look&&r.gender===l.gender));row.partial='local street/yard scope only; ride/room/remotes are separate observations';save();continue;}
      await game.pg.evaluate(()=>window.__hp.nq.qa.enter('nq_lop_hoc'));await game.pg.waitForTimeout(600);const roomShot=`${l.key}_${l.gender}_room.png`;await game.pg.screenshot({path:path.join(o.out,roomShot)});row.shots.push(roomShot);row.room=await game.pg.evaluate(()=>window.__hp.nq.state().room);await game.pg.evaluate(()=>window.__hp.nq.qa.leave());
      const bike=await game.pg.evaluate(()=>{const hp=window.__hp,bike=hp.vehicles.find(v=>v.type==='motorbike');if(!bike)return null;hp.teleport(bike.pos.x+1,bike.pos.z,0,.08,4);return {pos:bike.pos.toArray()};});
      if(bike){await game.pg.keyboard.press('e');await game.pg.waitForTimeout(1000);row.mounted=await game.pg.evaluate(()=>({mounted:!!window.__hp.pState.mounted,key:window.__hp.player.costumeOverride(),status:window.__hp.player.n1Status()}));const name=`${l.key}_${l.gender}_mounted.png`;await game.pg.screenshot({path:path.join(o.out,name)});row.shots.push(name);await game.pg.keyboard.press('e');await game.pg.waitForTimeout(500);row.dismounted=await game.pg.evaluate(()=>({mounted:!!window.__hp.pState.mounted,key:window.__hp.player.costumeOverride()}));}
      row.scope=rules.scopeVerdict(review?.looks?.find(r=>r.key===l.look&&r.gender===l.gender));row.pass=row.locations.every(r=>r.status.override.active&&r.override===l.key)&&row.mounted?.mounted===true&&row.dismounted?.mounted===false&&row.scope.pass;save();
    }
    if(o.localScopeOnly){result.partial=true;return;}result.localPass=result.rows.length===8&&result.rows.every(r=>r.pass);await closeGame();
    await ensureFixture();
    for(const view of [...VIEWS,{id:'far_instanced',x:-6,z:49,far:true,offset:54},{id:'mounted',x:-6,z:49,mounted:true}]){
      await grid(view,'B');if(view.mounted){const {MODE}=await import('../../../js/shared/constants.js');for(const actor of actors)actor.mode=MODE.MOTO;}
      await boot('B',{online:true,view});await remoteDraws();if(view.mounted){await game.pg.waitForTimeout(3000);await setLooks('B');}else await settle(view,'B');
      const probe=await game.pg.evaluate(async roster=>{const hp=window.__hp,{nqLookFar}=await import('/js/shared/nq_look_wire.js'),draws=window.__nqoeRemoteDraws??[],instances=draws.flatMap(d=>d.instances);return {remotes:roster.map(a=>({id:a.id,...hp.net.avatars().nqOf(a.id)})),positions:hp.net.avatars().positions(),stats:hp.net.avatars().stats(),draws,shirtByLook:roster.map(a=>{const wanted=new hp.THREE.Color(nqLookFar(a.look,a.gender)).toArray(),matches=instances.filter(p=>Math.hypot(p.x-a.x,p.z-a.z)<.3);return {id:a.id,look:a.look,gender:a.gender,wanted,matches,pass:matches.some(p=>p.shirt.every((v,i)=>Math.abs(v-wanted[i])<.001))};})};},actors.map(a=>({id:a.client.welcome.netId,look:a.look,gender:a.gender,x:a.x,z:a.z})));
      const shot='remote_'+view.id+'.png';await game.pg.screenshot({path:path.join(o.out,shot)});const pass=probe.remotes.length===8&&probe.remotes.every(p=>p.look!=='none')&&(view.far||view.mounted?probe.shirtByLook.every(p=>p.pass)||probe.remotes.every(p=>p.dressed):probe.remotes.every(p=>p.dressed));(result.remote??=[]).push({view:view.id,...probe,shot,pass});result.errors.push(errorSummary(game));await closeGame();
    }
    result.pass=result.localPass&&result.remote.length===5&&result.remote.every(r=>r.pass);
    if(!result.pass)result.findings.push({package:'NQOD2R/NQOD3R/NQOD4R/NQOD5R/NQOCQ2R',reason:'per-location snapshots, ride state and explicit visual scope review must all pass'});
  }
  async function stage(){if(o.mode==='anim')await animation();else if(o.mode==='drape')await drape();else await wear();}
  try{
    save();if(o.mode==='perf')await perf();else{result.offline=await inspectOffline();await stage();}
  }catch(error){
    if(game)result.failureState=await game.pg.evaluate(()=>({net:window.__hp?.net?.status?.(),ra:window.__hp?.net?.avatars?.()?.stats(),positions:window.__hp?.net?.avatars?.()?.positions(),role:window.__hp?.nq?.state?.()?.role,local:window.__hp?.player?.n1Status?.(),pos:window.__hp?.pState?.pos?.toArray(),rotate:document.getElementById('rotateDismiss')?.checkVisibility()})).catch(()=>null);
    result.fatal={message:error.message,stack:error.stack};result.pass=false;console.error('NQOE3_CERT_FAIL '+error.message);
  }
  finally{
    if(game){result.errors.push(errorSummary(game));await game.pg.screenshot({path:path.join(o.out,'last.png')}).catch(()=>{});}await closeActors();await closeGame();if(fixture)await fixture.app.stop();await servers.A.close();await servers.B.close();
    result.requests=[...requests].sort();result.fullNqRequests=result.requests.filter(p=>/^\/assets\/n2\/nq_/.test(p));result.finished=new Date().toISOString();
    if(result.errors.some(e=>e.nqErrors.length)||(o.tier===1&&result.fullNqRequests.length))result.pass=false;save();
  }
  return result;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{const result=await runCertificate(parseOptions(process.argv.slice(2)));console.log('NQOE3_CERT '+JSON.stringify({mode:result.mode,profile:result.profile,pass:result.pass,rows:result.rows.length,fatal:result.fatal?.message}));process.exitCode=result.pass?0:1;}catch(error){console.error(error.message);process.exitCode=1;}
}
