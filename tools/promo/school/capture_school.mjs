#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {PW_URL} from '../../qa/pw.mjs';
import {installPromoClock, nextMark} from '../clock.mjs';
import {chromeArgs} from '../capture.mjs';
import {detectBuild, mimeOf, resolveRequest} from '../server.mjs';
import {buildFfmpegArgs, openEncoder, pngSize} from '../ffmpeg.mjs';
import {shotStorage, validateFilm} from '../shots.mjs';
import {startSchoolServer, delay} from './local_server.mjs';
import {schoolShots, SEED} from './scene.mjs';
import {loadRise,warmRise,captureRise} from './rise.mjs';
import {schoolRoster,captureAvatarSource,captureCharacterSource,captureFlagSource} from './crowd.mjs';
import {gateStills} from './gate_stills.mjs';
import {finalSchoolShot} from './v3.mjs';
import {clapTiming} from '../../../js/nq/shared/gesture_clap.js';
import {filmGripVertex} from './grip.mjs';
import {openingProfile} from './opening.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const HERE = fileURLToPath(new URL('./', import.meta.url));
process.env.TMPDIR=process.env.TMPDIR||'/Users/macstudio/hp-world-work/tmp/FLAGFILM';
fs.mkdirSync(process.env.TMPDIR,{recursive:true});
const argv = process.argv.slice(2), arg = (key, fallback) => argv.includes(key) ? argv[argv.indexOf(key) + 1] : fallback;
const size = arg('--size', '810x1080').split('x').map(Number);
const out = path.resolve(arg('--out', 'E/owner/v1-shots'));
const buildRoot = path.resolve(arg('--build', 'E/dist'));
const teacherFile=arg('--teacher',null);
const gestureBuild=arg('--gesture-build',null);
const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/promo/film_tri_an_30s.json'), 'utf8'));
const valid = validateFilm(doc);
if (!valid.ok) throw new Error(valid.errors.join('\n'));
const allShots = schoolShots(doc), only = arg('--only', '').split(',').filter(Boolean);
const shots = (only.length ? allShots.filter(s => only.includes(s.id)) : allShots).map(finalSchoolShot);
const probeOnly = argv.includes('--probe'), samplesOnly = argv.includes('--samples'), version = arg('--version', 'v1');
const rise=loadRise(arg('--continue-rise',null));
if (size.length !== 2 || size.some(n => !Number.isInteger(n) || n < 320 || n > 4096) || size[0] / size[1] !== .75) throw new Error('Expected portrait 3:4 size');
fs.mkdirSync(out, {recursive: true});
const build = detectBuild(buildRoot), roster = schoolRoster(doc.film.rosters.yard);
const ffmpeg = path.resolve(arg('--ffmpeg', process.env.FFMPEG_PATH || 'E/ffmpeg'));
let local, host, browser, release, activeShotId;
let stopped = false;
process.on('SIGTERM', () => {stopped = true;});process.on('SIGINT', () => {stopped = true;});
const progress = message => {
  const time = new Date().toLocaleString('sv-SE', {timeZone: 'Asia/Ho_Chi_Minh'});
  fs.appendFileSync(path.join(ROOT, 'E/PROGRESS.txt'), `${time} +07 | ${message}\n`);
  console.log(time, message);
};

function serve() {
  const source=fs.readFileSync(path.join(buildRoot,'js/main.js'),'utf8'),needle=/if\s*\(!perfStatic\)\s*time\s*\+=\s*dt;/;
  if(!needle.test(source))throw new Error('School clock hook no longer matches packaged main');
  const schoolMain=source.replace(needle,'if (!perfStatic) time = window.__schoolSimTime ?? (time + dt);');
  const schoolAvatars=captureAvatarSource(fs.readFileSync(path.join(buildRoot,'js/net/remote_avatars.js'),'utf8'));
  const schoolCharacter=captureCharacterSource(fs.readFileSync(path.join(buildRoot,'js/n1_character.js'),'utf8'));
  const flagSource=captureFlagSource(fs.readFileSync(path.join(buildRoot,'js/nq/yard/flag.js'),'utf8'));
  const drumPackaged=fs.readFileSync(path.join(buildRoot,'js/nq/world/drum.js'),'utf8'),drumHook=/return\s+Object\.freeze\(\{\s*open\s*,/;
  if(!drumHook.test(drumPackaged)||!drumPackaged.includes('createGripDriver'))throw Error('Packaged GRIP1 drum hook changed');
  const drumSource=drumPackaged.replace(drumHook,'return Object.freeze({filmGrip:grip,open,');
  const gripPackaged=fs.readFileSync(path.join(buildRoot,'js/nq/shared/grip.js'),'utf8'),shapeHook=/const curled\s*=\s*gripVertex\(/;
  if(!shapeHook.test(gripPackaged))throw Error('Packaged GRIP1 shape hook changed');
  const gripSource=gripPackaged.replace(shapeHook,'const curled=filmGripVertex(')+'\n'+filmGripVertex.toString();
  const gestureSources=new Map(gestureBuild?['gesture_clap','gesture_wave','gesture_rig'].map(name=>['/js/nq/shared/'+name+'.js',fs.readFileSync(path.resolve(gestureBuild,'js/nq/shared',name+'.js'),'utf8')]):[]);
  const flowersPackaged=fs.readFileSync(path.join(buildRoot,'js/nq/shared/gesture_flowers.js'),'utf8');
  const flowerLeft=/centre\[0\]\s*\+\s*\.035/g,flowerRight=/centre\[0\]\s*-\s*\.035/g;
  if(!flowerLeft.test(flowersPackaged)||!flowerRight.test(flowersPackaged))throw Error('Packaged flower grip hook changed');
  const flowersSource=flowersPackaged.replace(flowerLeft,'centre[0]+.055').replace(flowerRight,'centre[0]-.055');
  const gatePackaged=fs.readFileSync(path.join(buildRoot,'js/lm/thptnq_campus_materials.js'),'utf8');
  const gateHook=/GATE_OPEN_DEG\s*=\s*65\b/;
  if(!gateHook.test(gatePackaged))throw Error('Packaged gate angle hook changed');
  const gateSource=gatePackaged.replace(gateHook,'GATE_OPEN_DEG=90');
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if(url.pathname==='/__promo/teacher.glb'&&teacherFile){res.writeHead(200,{'content-type':'model/gltf-binary','cache-control':'no-store'});fs.createReadStream(teacherFile).on('error',()=>res.destroy()).pipe(res);return;}
    const special = /^\/__promo\/school\/(scene|runtime|tags|props|board|gestures|grip|teacher|flowers|opening)\.mjs$/.exec(url.pathname);
    const file = special ? path.join(HERE, special[1] + '.mjs') : resolveRequest(buildRoot, path.resolve(HERE, '..'), url.pathname);
    if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) {res.writeHead(404);res.end();return;}
    res.writeHead(200, {'content-type': mimeOf(file), 'cache-control': 'no-store'});
    if(url.pathname==='/js/main.js') {
      // Online spawn correction needs a live dt; only the film's world phase is overridden.
      res.end(schoolMain);
    } else if(url.pathname==='/js/net/remote_avatars.js') res.end(schoolAvatars);
    else if(url.pathname==='/js/nq/yard/flag.js')res.end(flagSource);
    else if(url.pathname==='/js/n1_character.js')res.end(schoolCharacter);
    else if(url.pathname==='/js/nq/shared/gesture_flowers.js')res.end(flowersSource);
    else if(url.pathname==='/js/nq/world/drum.js')res.end(drumSource);
    else if(url.pathname==='/js/nq/shared/grip.js')res.end(gripSource);
    else if(url.pathname==='/js/lm/thptnq_campus_materials.js'&&activeShotId==='f01_cong_mo')res.end(gateSource);
    else if(gestureSources.has(url.pathname))res.end(gestureSources.get(url.pathname));
    else fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({origin: 'http://127.0.0.1:' + server.address().port,
    close: () => new Promise(done => {server.closeAllConnections();server.close(done);})})));
}

async function captureShot(shot) {
  activeShotId=shot.id;
  if(shot.id==='f05_tang_hoa'&&teacherFile)shot.teacherUrl='/__promo/teacher.glb';
  const sidePath = path.join(out, shot.id + '.json'), file = path.join(out, shot.id + '.mp4');
  const side = {id: shot.id, version, status: 'failed', file: path.basename(file), size, canvas: size, fps: 60,
    filmFrames: shot.frames, expectedFrames: shot.frames[1] - shot.frames[0], recorded: 0, build,
    seed: SEED, started: new Date().toISOString(), samples: [], errors: [],gestureBuild:gestureBuild?detectBuild(path.resolve(gestureBuild)):null};
  side.flagPose=argv.includes('--ceremony-flag')?'ceremony clock':'masthead; cloth only, ceremony clock unchanged';
  if(shot.id==='f01_cong_mo'){side.motion=openingProfile();side.gateOpenDegrees=90;side.motion.gateLeavesClearFrame=side.motion.rows.find(r=>r.pos[0]<-201).frame;}
  let context, encoder, bootWatch;
  try {
    const anchor = shot.subject?.at ?? shot.anchor;
    const poses = local.stage(shot.id), auth = await local.viewer({x: anchor[0], z: anchor[1], y: 2.08, yaw: (shot.subject?.yawDeg ?? 0) * Math.PI / 180}, shot.subject?.gender === 'female' ? 'f' : 'm');
    if(shot.id==='f06_anh_lop')side.classPhoto=await local.classPhoto();
    context = await browser.newContext({viewport: {width: size[0], height: size[1]}, deviceScaleFactor: 1, serviceWorkers: 'block', locale: 'vi-VN'});
    await context.addInitScript(raised=>{globalThis.__filmRaisedFlag=raised;},!argv.includes('--ceremony-flag'));
    await context.addInitScript(installPromoClock, {epochMs: null, seed: SEED, timers: true, forceVisible: true, cssAnimations: false});
    await context.addInitScript(({server, refreshToken, account, storage}) => {
      localStorage.setItem('hp3d.server', server);
      localStorage.setItem('hp3d.mp.v1', JSON.stringify({[server]: {refreshToken, account}}));
      for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
    }, {server: local.server.game, refreshToken: auth.refreshToken, account: auth.account, storage: shotStorage(shot, Date.now())});
    const page = await context.newPage();page.setDefaultTimeout(180000);
    page.on('pageerror', e => side.errors.push(String(e.message).slice(0, 300)));
    bootWatch = setInterval(() => page.evaluate(() => ({conn:window.__hp?.net?.status()?.conn,nq:!!window.__hp?.nq,avatars:window.__hp?.net?.avatars()?.stats().count,
      position:window.__hp?.pState?.pos?.toArray(),title:document.getElementById('titleScreen')?.className,
      appearance:document.getElementById('appearanceChoice')?.className})).then(state=>console.log('SCHOOL_WAIT',shot.id,JSON.stringify(state))).catch(()=>{}),10000);
    bootWatch.unref();
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      return ['localhost', '127.0.0.1'].includes(url.hostname) || ['blob:', 'data:'].includes(url.protocol) ? route.continue() : route.abort();
    });
    const query = new URLSearchParams({qa:'1', quality:'full', qaTier:'3', aq:'0', dynres:'off', weather:'clear',
      assetsrc:'pages', server:local.server.ws, nq2011:'1', nq2011id:'1', nq2011sync:'1', nq2011date:'2026-11-20T08:30',
      nq2011ceremony:shot.flags.nq2011ceremony, time:'10.6', timefreeze:'1'});
    progress(`${version} ${shot.id}: boot packaged game ${size.join('x')}`);
    await page.goto(host.origin + '/index.html?' + query, {waitUntil:'domcontentloaded', timeout:180000});
    await page.waitForFunction(() => window.__hp?.teleport && !document.getElementById('startBtn')?.classList.contains('loading'), null, {timeout:300000});
    console.log('SCHOOL_BOOT',shot.id,'ready');
    await page.evaluate(gender => {
      for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
      document.getElementById('rotateDismiss')?.click();
      document.querySelector('#appearanceChoice [data-gender="'+gender+'"]')?.click();
      document.getElementById('startBtn')?.click();
    },shot.subject?.gender ?? 'male');
    await page.waitForFunction(() => window.__hp?.net?.status().conn === 'live', null, {timeout:120000});
    console.log('SCHOOL_BOOT',shot.id,'multiplayer live');
    local.placeViewer(auth, {x:anchor[0], z:anchor[1]});
    await page.evaluate(anchor=>window.__hp.teleport(anchor[0],anchor[1],0,.3,14),anchor);
    await page.waitForFunction(()=>!!window.__hp.nq,null,{timeout:60000});
    await page.evaluate(async ({shot, size}) => {
      const hp = window.__hp; await hp.nq.ready;
      await import('/__promo/runtime.mjs').then(m => m.install(window));
      const liveShot=shot.id==='f03_trong'?{...shot,events:[]}:shot;
      window.__schoolBegin = await window.__promo.begin(liveShot, {pixelRatio:1, seed:20261120, fps:60, expectCanvas:size, duration:shot.duration, maxQuality:true});
    }, {shot, size});
    console.log('SCHOOL_BOOT',shot.id,'promo begun');
    await page.waitForFunction(ids => ids.every(id=>window.__hp.net.avatars()?.debug(id)), poses.map(p=>p.netId), {timeout:60000});
    let selfIdentity=null;
    if(shot.subject){const row={kind:'s',given:shot.id==='f05_tang_hoa'?'Hà':'Bình',khoa:'2024–2027'};
      const posted=await local.request(auth,'/v1/nq/id','POST',row);if(posted.data.pending)throw new Error('Hero identity held');
      selfIdentity={...row,netId:local.selfId(auth)};}
    const identities = (await local.request(auth, '/v1/nq/id')).data.ids.filter(r => poses.some(p => p.netId === r.netId));
    side.network = {identities:identities.length, bots:poses.length, mode:local.evidence.mode, source:local.evidence.transport};
    const looks = (await local.request(auth, '/v1/nq/look')).data.looks;
    side.network.looks = looks.length;
    side.setup = await page.evaluate(async ({shot, roster, identities, poses, looks, selfIdentity}) => {
      const hp=window.__hp, keep=new Set(poses.map(p=>p.netId));
      for (const p of hp.net.players()) if (!keep.has(p.netId)) hp.net.avatars().hide(p.netId,true);
      hp.net.avatars().nqLooks(looks);
      return (await import('/__promo/school/runtime.mjs')).installSchool(shot, roster, identities, poses, looks, selfIdentity);
    }, {shot, roster, identities, poses, looks, selfIdentity});
    if(shot.id==='f04_bang_tri_an')side.boardLayout=await page.evaluate(async entries=>
      (await import('/__promo/school/board.mjs')).createReadableBoard(window.__hp,entries),
      local.evidence.board.map((r,i)=>({kind:'tpl',tpl:r.tpl,sig:i%2?'alumni':'student',at:i})));
    console.log('SCHOOL_BOOT',shot.id,'school installed');
    clearInterval(bootWatch);
    side.begin = await page.evaluate(() => window.__schoolBegin);
    side.tier = side.begin.info.tier;side.gpu = side.begin.info.gpu;side.quality = side.begin.info.quality;
    if (side.tier !== 3 || !side.quality.antialias || /SwiftShader|llvmpipe|software/i.test(side.gpu || '')) throw new Error('Real TIER 3 GPU with antialiasing is required');
    if (!side.begin.canvasOk || side.begin.failed) throw new Error('Canvas or shot setup failed');
    side.clearance = await page.evaluate(() => window.__promo.precheck());
    await page.evaluate(() => window.__promo.engage(60));
    const frame = async (kind, i, capture = false, t = null) => {
      const r = await page.evaluate(args => window.__school.frame(...args), [kind, i, capture, t]);
      if (r.lost || !r.rendered || r.cw !== size[0] || r.ch !== size[1]) throw new Error('Frame missing, context lost or resolution changed at ' + i);
      if(kind==='record'&&r.rigCounts?.n1!==r.rigCounts?.drawn)throw new Error('Visible actor lost its full rig at '+i+': '+JSON.stringify(r.rigCounts));
      return r;
    };
    const settleAt = Date.now();let settled = false;
    for (let pass=0; pass<12; pass++) {
      for (let k=0;k<30;k++) await frame('warm',pass*30+k,false,pass%2?shot.duration*.9:0);
      const probe=await page.evaluate(async()=>({assets:await window.__promo.probe(),school:await window.__school.warmReady()}));
      side.settle=probe;
      if (!probe.assets.busy && !probe.assets.lmPending && probe.school.n1>=roster.length && pass>=2) {settled=true;break;}
      await delay(200);
    }
    side.settleMs = Date.now()-settleAt;side.settled=settled;
    if(!settled)throw new Error('School assets or foreground rigs did not settle');
    if(argv.includes('--gatesign-stills')) {
      side.gatesign=await gateStills(page,shot,size,out,side);
      side.status='done';return side;
    }
    if (argv.includes('--survey-drum')) {
      await page.evaluate(() => window.__hp.hooks.on('frame', () => {
        const p=window.__surveyPose;if(!p)return;
        const c=window.__hp.camera;c.position.set(...p);c.lookAt(-208.54,3.45,307.45);c.fov=60;c.updateProjectionMatrix();c.updateMatrixWorld(true);
      }));
      for (let k=0;k<16;k++) {
        const angle=k*Math.PI/8,p=[-208.54+Math.sin(angle)*2.7,3.65,307.45+Math.cos(angle)*2.7];
        await page.evaluate(p=>{window.__surveyPose=p;},p);
        const r=await frame('warm',k,true);
        fs.writeFileSync(path.join(out,`survey-${String(k).padStart(2,'0')}.png`),Buffer.from(r.png,'base64'));
      }
      side.status='done';return side;
    }
    if(rise&&shot.id==='f06b_san_hoang_hon')await warmRise(page,rise,shot,size);
    const st=await page.evaluate(()=>window.__promoClock.state());
    await page.evaluate(mark=>window.__promo.rebase({perfMs:mark},20261120),nextMark(st.perf,3600000));
    await page.evaluate(()=>window.__school.reset());
    for(let i=0;i<90;i++)await frame('warm',i);
    if(argv.includes('--grip-closeups')&&shot.id==='f03_trong') {
      side.detail='right-hand grip: same pose clock, close camera';
      await page.evaluate(()=>{
        const hp=window.__hp,T=hp.THREE,hand=hp.player.group.getObjectByName('RightHand'),centre=new T.Vector3();
        const offset=hp.camera.position.clone().sub(hand.getWorldPosition(centre)).normalize().multiplyScalar(.6);
        hp.hooks.on('frame',()=>{hand.getWorldPosition(centre);hp.camera.position.copy(centre).add(offset);hp.camera.lookAt(centre);hp.camera.fov=32;hp.camera.near=.02;hp.camera.updateProjectionMatrix();hp.camera.updateMatrixWorld(true);});
      });
    }
    const total=side.expectedFrames, sampleFrames=new Set(Array.from({length:probeOnly?3:6},(_,i)=>Math.round(i*(total-1)/((probeOnly?3:6)-1))));
    if(shot.id==='f01_cong_mo')for(let i=0;i<300;i+=12)sampleFrames.add(i);
    if(shot.id==='f02_chao_co')sampleFrames.add(75);
    if(shot.id==='f06_anh_lop')sampleFrames.add(90);
    if(shot.id==='f05_tang_hoa'){
      const {rate,phase}=clapTiming('film-classmate-2'),contact=(Math.ceil(1.5*rate+phase)-phase)/rate;
      sampleFrames.add(Math.round(contact*60));sampleFrames.add(Math.round((contact+.5/rate)*60));
    }
    if(shot.id==='f03_trong')for(const i of [0,20,30,60,69,90,120,129,143,149])sampleFrames.add(i);
    if(shot.id==='f03_trong'&&argv.includes('--stroke-strip')){for(let i=48;i<=76;i+=2)sampleFrames.add(i);for(let i=0;i<150;i+=10)sampleFrames.add(i);sampleFrames.add(53);}
    if(shot.id==='f03_trong'&&argv.includes('--grip-closeups'))for(const i of [9,39])sampleFrames.add(i);
    if(!probeOnly&&!samplesOnly) encoder=openEncoder(buildFfmpegArgs({fps:60,width:size[0],height:size[1],codec:'h264',crf:Number(arg('--crf',size[0]>=1620?'12':'16')),preset:'fast',out:file}),{bin:ffmpeg});
    const recordAt=Date.now();let capturedMs=0,captured=0;
    for(let i=0;i<total;i++) {
      if(stopped)throw new Error('Capture interrupted');
      const capture=!!encoder||sampleFrames.has(i)||(samplesOnly&&i<30),stamp=Date.now();
      const r=await frame('record',i,capture);
      if(shot.id==='f03_trong'&&r.school?.gesture)(side.strokeFrames??=[]).push(r.school.gesture);
      if(shot.id==='f01_cong_mo') {
        const expected=side.motion.rows[i];expected.actual=r.actualCamera;
        if(Math.hypot(...r.actualCamera.pos.map((v,k)=>v-expected.pos[k]))>1e-7)throw Error('Rendered camera diverged at '+i);
      }
      if(shot.id==='f01_cong_mo'&&r.tags)(side.tagFrames??=[]).push({frame:i,...r.tags});
      side.minFullRigs=Math.min(side.minFullRigs??Infinity,r.rigCounts.n1);
      if(r.tags&&['f02_chao_co','f06b_san_hoang_hon'].includes(shot.id)) {
        side.minHeroTags=Math.min(side.minHeroTags??Infinity,r.tags.hero);
        side.minTallAvatars=Math.min(side.minTallAvatars??Infinity,r.tags.tallAvatars);
      }
      if(capture){capturedMs+=Date.now()-stamp;captured++;}
      if(i===0||i===total-1){side[i===0?'first':'last']={...r};delete side[i===0?'first':'last'].png;}
      if(i%30===0)side.school=r.school;
      if(!capture)continue;
      const png=Buffer.from(r.png,'base64');
      const dim=pngSize(png);if(dim.width!==size[0]||dim.height!==size[1])throw new Error('Wrong PNG dimensions');
      if(sampleFrames.has(i)) {
        const name=shot.id+'.'+String(i).padStart(5,'0')+'.png';fs.writeFileSync(path.join(out,name),png);side.samples.push(name);
        if(r.school?.gesture)(side.gestures??=[]).push(r.school.gesture);
        if(r.school?.claps?.length)(side.clapSamples??=[]).push({frame:i,actors:r.school.claps});
      }
      if(encoder){await encoder.write(png);side.recorded++;}
      if(i%60===0)console.log('SCHOOL_FRAME',shot.id,i+'/'+total,Math.round((Date.now()-recordAt)/(i+1))+'ms');
    }
    if(encoder){await encoder.finish();encoder=null;}
    side.recordMs=Date.now()-recordAt;side.capturedFrames=captured;side.captureMsPerFrame=capturedMs/captured;
    side.clockErrors=await page.evaluate(()=>window.__promoClock.errors.slice());
    side.finalSchool=await page.evaluate(()=>window.__school.stats());
    if(shot.id==='f03_trong')side.gripDebug=await page.evaluate(()=>{
      const hp=window.__hp,T=hp.THREE,rows=[],p=new T.Vector3();hp.player.group.updateMatrixWorld(true);
      hp.player.group.traverse(m=>{if(!m.visible||!m.isSkinnedMesh)return;const index=m.skeleton.bones.findIndex(b=>b.name==='RightHand');if(index<0)return;
        const hand=m.skeleton.bones[index],origin=hand.getWorldPosition(new T.Vector3()),si=m.geometry.attributes.skinIndex,sw=m.geometry.attributes.skinWeight;
        const bind=m.skeleton.boneInverses[index].clone().multiply(m.bindMatrix),scale=hand.getWorldScale(new T.Vector3());
        let count=0,max=0;const weights={},points=[];
        for(let i=0;i<si.count;i++){let w=0;for(let k=0;k<4;k++)if(si.getComponent(i,k)===index)w+=sw.getComponent(i,k);if(w<.01)continue;weights[w.toFixed(2)]=(weights[w.toFixed(2)]??0)+1;count++;
          m.getVertexPosition(i,p);m.localToWorld(p);const radius=p.distanceTo(origin);if(w>=.5)max=Math.max(max,radius);if(w>=.5)points.push({i,weight:w,point:hand.worldToLocal(p.clone()).multiply(scale).toArray(),base:new T.Vector3().fromBufferAttribute(m.geometry.attributes.position,i).applyMatrix4(bind).multiply(scale).toArray()});}
        rows.push({name:m.name,vertices:m.geometry.attributes.position.count,handVertices:count,maxRadius:max,weights,points,morphs:m.morphTargetInfluences,slot:m.userData.rideGripMorph});
      });return rows;
    });
    if(side.minHeroTags!==undefined&&side.minHeroTags<12)throw new Error('Hero crowd needs twelve readable plates in every captured frame');
    if(shot.id==='f01_cong_mo'&&(side.finalSchool.tags.fixedIds?.length??0)<12)throw new Error('The opening needs twelve fixed identities');
    side.lighting=shot.expect.night.map((range,index)=>({value:(index?side.last:side.first).night,range,pass:(index?side.last:side.first).night>=range[0]&&(index?side.last:side.first).night<=range[1]}));
    if(side.lighting.some(r=>!r.pass))throw new Error('Lighting outside the authored shot interval');
    side.finalPoses=await page.evaluate(()=>window.__school.poses());
    side.status=side.errors.length||side.clockErrors.length?'degraded':'done';
    if(shot.id==='f06b_san_hoang_hon') {
      const handover=await page.evaluate(()=>({camera:{position:window.__hp.camera.position.toArray(),lookAt:window.__hp.camera.getWorldDirection(new window.__hp.THREE.Vector3()).multiplyScalar(20).add(window.__hp.camera.position).toArray(),fov:window.__hp.camera.fov},clock:{dayFraction:window.__hp.dayNight.t,night:window.__hp.dayNight.night},crowd:window.__school.poses()}));
      const shared='/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED',old=JSON.parse(fs.readFileSync(path.join(shared,'handover.json')));
      fs.writeFileSync(path.join(out,'handover.json'),JSON.stringify({rev:old.rev+1,status:'rendered frame 1199',owner:'PROMOE',frame:1199,fps:60,...handover},null,2)+'\n');
      const actors=local.bots.map((b,index)=>({netId:b.netId,appearance:Array.from(b.appearance),look:b.dress.look,outfit:b.dress.outfit,
        identity:identities.find(row=>row.netId===b.netId),pose:handover.crowd[index],
        motion:schoolShots(doc).at(-1).id===shot.id?{emote:index%3===0?3:0,emoteStartedFrame:index%3===0?1075:null,phaseSeconds:index%3===0?124/60:0}:null}));
      fs.writeFileSync(path.join(out,'school_crowd.json'),JSON.stringify({roster,identities,poses:handover.crowd,actors},null,2)+'\n');
    }
    progress(`${version} ${shot.id}: ${side.status}, ${side.recorded || side.samples.length} ${side.recorded?'frames':'samples'}, ${side.captureMsPerFrame.toFixed(1)} ms/captured frame`);
    if(rise&&shot.id==='f06b_san_hoang_hon'&&!probeOnly)await captureRise({page,rise,school:shot,size,out,ffmpeg,
      crf:Number(arg('--crf',size[0]>=1620?'12':'16')),side,progress,stopped:()=>stopped,samplesOnly});
  } catch(error) {
    side.status='failed';
    side.error=String(error.stack||error).slice(0,3000);console.error('SCHOOL_ERROR',shot.id,side.error);
    if(encoder)await encoder.finish().catch(()=>{});
  } finally {
    clearInterval(bootWatch);
    side.finished=new Date().toISOString();fs.writeFileSync(sidePath,JSON.stringify(side,null,2)+'\n');
    await context?.close().catch(()=>{});
  }
  return side;
}

const results=[];
try {
  local=await startSchoolServer(roster,{tempRoot:process.env.TMPDIR});
  fs.writeFileSync(path.join(out,'multiplayer.json'),JSON.stringify(local.evidence,null,2)+'\n');
  host=await serve();
  if(argv.includes('--measure')){const {acquireGpu}=await import('../../qa/gpulock.mjs');release=await acquireGpu('PROMOD master 30-frame timing');}
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({channel:'chrome',headless:true,timeout:180000,args:chromeArgs(process.platform,{width:size[0],height:size[1]})});
  for(const shot of shots){if(stopped)break;results.push(await captureShot(shot));}
} finally {
  await browser?.close().catch(()=>{});await host?.close();await local?.close();release?.();
}
fs.writeFileSync(path.join(out,'school-summary.json'),JSON.stringify({version,size,fps:60,results:results.map(r=>({id:r.id,status:r.status,recorded:r.recorded,error:r.error})),git:execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,timeout:10000,encoding:'utf8'}).trim()},null,2)+'\n');
// The fixture is closed above; explicitly leave the CLI despite library idle timers.
process.exit(results.length!==shots.length||results.some(r=>r.status!=='done')?1:0);
