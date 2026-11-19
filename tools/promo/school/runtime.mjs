import {shotPositions, SEED} from './scene.mjs';
import {createFilmTags} from './tags.mjs';
import {createBouquet,createPhotoFlash,raisePhotoBackdrop} from './props.mjs';
import {createFilmDrum,createYardWrite,DRUM_BEATS} from './gestures.mjs';
import {createClapGesture} from '/js/nq/shared/gesture_clap.js';
import {createWaveGesture} from '/js/nq/shared/gesture_wave.js';
import {createFilmFlowers} from './flowers.mjs';

export async function installSchool(shot, roster, identities, poses, looks, selfIdentity) {
  const hp = window.__hp, ra = hp.net.avatars();
  window.__schoolMixers=new Set();
  const mixerUpdate=hp.THREE.AnimationMixer.prototype.update;
  hp.THREE.AnimationMixer.prototype.update=function(dt){window.__schoolMixers.add(this);return mixerUpdate.call(this,dt);};
  if (!ra || hp.net.status().conn !== 'live') throw new Error('The school requires live multiplayer');
  if (identities.length !== roster.length || identities.some(r => !r.given && !r.name)) throw new Error('Every actor needs an approved NQ identity');
  const ids = poses.map(p => p.netId), original = {frame: ra.frame, update: ra.update, enter: ra.enter, leave: ra.leave};
  if (ids.some(id => !ra.debug(id))) throw new Error('Not all server actors reached the renderer');
  ra.nqIds(identities);
  ra.nqLooks(looks);
  ra.nqLooks = () => {};
  ra.nqIds = () => {};
  // Hold replication only while the offline clock is stepped. Actors and identity originate
  // in real sessions; capture replays their authored motion at exactly 60 Hz, independent of HTTP latency.
  ra.update = () => {}; ra.enter = () => {}; ra.leave = () => {}; ra.frame = () => {};
  hp.net.preFrame = () => {}; hp.net.frame = () => {};
  hp.dayNight.setMode('fast');
  if(shot.id==='f06_anh_lop')raisePhotoBackdrop(hp);
  const tags = await createFilmTags(hp, selfIdentity?[...identities,{...selfIdentity,self:true}]:identities,
    shot.id==='f01_cong_mo'?shotPositions(shot.id,ids.length,299/60).map((p,i)=>({...p,netId:ids[i]})):null);
  if (shot.subject?.outfit) {hp.player.setCostumeOverride(shot.subject.outfit);await hp.player.ready;}
  let time = 0, serial = 0, record = false, gifts = null, continuation = 0, riseDuration = 0;
  const bouquet=shot.id==='f05_tang_hoa'&&!shot.teacherUrl?createBouquet(hp):null;
  let flowers=null;
  const flash=shot.id==='f06_anh_lop'?createPhotoFlash(hp):null;
  const boardReach=shot.id==='f04_bang_tri_an'?createYardWrite(hp):null;
  const filmDrum=shot.id==='f03_trong'?createFilmDrum(hp):null;
  const claps=new Map(),waves=new Map();
  const skies=[];hp.scene.traverse(o=>{if(o.isMesh&&/sky/i.test(o.name))skies.push(o);});
  let goldenFill=null;
  if(shot.id==='f06b_san_hoang_hon') {
    goldenFill=new hp.THREE.DirectionalLight(0xffe1ad,0);goldenFill.name='promo_golden_bounce';goldenFill.userData.dyn=true;
    goldenFill.position.set(-180,42,250);goldenFill.target.position.set(-245,3,284);hp.scene.add(goldenFill,goldenFill.target);
    const material=(hp.scene.getObjectByName('gfx2_sky_dome')??hp.scene.getObjectByName('sky_dome'))?.material;
    if(material){
      material.uniforms.uFilmGolden={value:1};
      material.fragmentShader='uniform float uFilmGolden;\n'+material.fragmentShader.replace('#include <colorspace_fragment>',`
        vec3 filmSky=mix(vec3(.88,.67,.44),vec3(.24,.43,.65),smoothstep(0.0,.25,v.y));
        filmSky=mix(filmSky,vec3(1.35,.85,.35),skySmooth(.99995,.999972,mu));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,filmSky,uFilmGolden);
        #include <colorspace_fragment>`);material.needsUpdate=true;
    }
  }
  const events = [];
  const originalFrame = window.__promo.frame.bind(window.__promo);
  const phaseBase = 2000000000000;
  const style = document.createElement('style');
  style.textContent = 'body>*:not(canvas){visibility:hidden!important}';
  document.head.append(style);
  // No extra untagged ceremony extras in the film crowd.
  hp.scene.traverse(o => {if (['nq_crowd', 'nq_gate_roster', 'nq_yard_crowd'].includes(o.name)) o.visible = false;});
  if(['f03_trong','f05_tang_hoa'].includes(shot.id)){const signs=hp.scene.getObjectByName('nq_door_signs');if(signs)signs.visible=false;}
  const update = () => {
    const positions = shotPositions(shot.id, ids.length, time), now = phaseBase + serial * 1000 / 60;
    for (let i = 0; i < ids.length; i++) original.update(ids[i], positions[i], now);
    original.frame(1 / 60, now + 150, hp.camera.position);
    ra.tags.mesh.visible = false;
    if (shot.subject && hp.player?.group) hp.player.group.visible = true;
    bouquet?.update(record?time:0);flash?.update(record?time:0);
    flowers?.update(record?time:0);
    boardReach?.update(record?time:0);
    filmDrum?.update(time,record);
    if(goldenFill){
      const u=riseDuration?Math.max(0,Math.min(1,(time-continuation)/riseDuration)):0,blend=1-u*u*(3-2*u);
      goldenFill.intensity=hp.dayNight.sun.intensity*.32*blend;
      const sky=(hp.scene.getObjectByName('gfx2_sky_dome')??hp.scene.getObjectByName('sky_dome'))?.material?.uniforms;
      if(sky){sky.uGain.value*=1-.24*blend;sky.uSat.value+=(.92-sky.uSat.value)*blend;sky.uHaze.value+=(.1-sky.uHaze.value)*blend;if(sky.uFilmGolden)sky.uFilmGolden.value=blend;}
    }
    const clapping=shot.id==='f06_anh_lop'?[1,4,9]:shot.id==='f05_tang_hoa'?[0,1,2,3]:shot.id==='f06b_san_hoang_hon'?ids.map((_,i)=>i).filter(i=>i%3===0&&![6,12,39].includes(i)&&!positions[i].spd):[];
    for(const i of clapping){
      const rig=ra.filmRig(ids[i]);if(!rig)continue;
      if(!claps.has(i))claps.set(i,createClapGesture({THREE:hp.THREE,rig,id:'film-classmate-'+i}));
      const active=shot.id==='f06_anh_lop'?time>=1.5:shot.id==='f05_tang_hoa'?time>=1:time>=25/60;
      claps.get(i).update(time,active);
    }
    if(shot.id==='f06b_san_hoang_hon')for(const i of [1,6,12,13]){
      const rig=ra.filmRig(ids[i]);if(!rig)continue;
      if(!waves.has(i))waves.set(i,createWaveGesture({THREE:hp.THREE,rig}));
      waves.get(i).update(time,time>=10/60&&time<1.5);
    }
    // The built-in real drum interaction owns its stick swing. Its session is opened after pre-roll.
  };
  hp.hooks.on('frame', update);
  if (shot.id === 'f05_tang_hoa') {
    const {createFlowers} = await import('/js/nq/teachers/flowers.js');
    gifts = createFlowers({events: window, teacherIds: ['nq_t01','nq_t02','nq_t03','nq_t04']});
    gifts.claim();
    if(shot.teacherUrl)flowers=await createFilmFlowers(hp,shot.teacherUrl,()=>{
      const gift=gifts.give('nq_t04');events.push({frame:60,action:'flower-given',...gift});return true;
    });
  }
  window.__school = {
    continueAt(seconds,duration=0) {continuation=seconds;riseDuration=duration;},
    reset() {events.length=0;for(const collection of [claps,waves]){for(const c of collection.values())c.dispose();collection.clear();}for(const mixer of window.__schoolMixers??[])mixer.setTime(0);},
    async warmReady() {
      const active = ids.map(id => ra.nqOf(id));
      return {count: ra.stats().count, n1: ra.stats().n1, rigs: ra.stats().rigs, costumes: active.map((x,i)=>({netId:ids[i],...x})), stats: ra.stats()};
    },
    stats: () => ({avatars: ra.stats(), tags: tags.stats(), events, seed: SEED,
      player:{position:hp.pState.pos.toArray(),yaw:hp.pState.yaw,visible:hp.player.group.visible,n1:hp.player.n1Status()},
      genders:ra.positions().reduce((r,p)=>(r[p.gender]=(r[p.gender]??0)+1,r),{}),
      drum:shot.id==='f03_trong'?hp.nq.qa.drum.snapshot():null,
      gesture:filmDrum?.state()??boardReach?.state()??flowers?.state()??null,
      claps:[...claps].map(([actor,c])=>({actor,...c.state()})),
      lighting:{exposure:hp.renderer.toneMappingExposure,fill:goldenFill?.intensity??0,sun:hp.dayNight.sun.intensity,hour:hp.dayNight.t*24,
        skies:skies.map(o=>({name:o.name,visible:o.visible,parent:o.parent?.name,type:o.material?.type,grade:o.material?.uniforms?.uFilmGolden?.value,patched:o.material?.fragmentShader?.includes('vec3 filmSky')}))}}),
    poses: () => ids.map(netId => ({netId, ...ra.debug(netId)})),
    frame(kind, i, capture, tOverride = null) {
      time = kind === 'record' ? continuation + i / 60 : tOverride ?? 0; record = kind === 'record' && !continuation;serial++;
      window.__schoolSimTime=time;
      if (shot.subject?.kind === 'stand') {
        hp.pState.pos.set(shot.subject.at[0],2.08,shot.subject.at[1]);hp.pState.yaw=shot.subject.yawDeg*Math.PI/180;
      }
      boardReach?.place();filmDrum?.place();
      flowers?.place(time);
      if (shot.id === 'f03_trong' && kind==='warm' && i===85) {
        hp.nq.qa.drum.stop(null);events.push({action:'drum.open',ok:hp.nq.qa.drum.open()});events.push({action:'drum.choose',ok:hp.nq.qa.drum.choose('vao_lop')});
      }
      if(record&&filmDrum&&DRUM_BEATS.includes(i)) {
        events.push({action:'drum-strike',inputFrame:i,impactFrame:i});
      }
      if (record && shot.id === 'f06_anh_lop' && i === 90) {events.push({frame:i,action:'class-applause',count:3});}
      if (record && shot.id === 'f04_bang_tri_an' && i === 20) events.push({frame:i,action:'board-reach-ik'});
      if (record && shot.id === 'f05_tang_hoa' && !flowers && i === 36) {const gift=gifts.give('nq_t04');events.push({frame:i,action:'flower-given',...gift});}
      if (record && shot.id === 'f06b_san_hoang_hon' && i === 25) {events.push({frame:i,action:'applause'});}
      if(record&&((shot.id==='f01_cong_mo'&&i===210)||(shot.id==='f06b_san_hoang_hon'&&i===10))) {
        if(shot.id==='f01_cong_mo')for(const j of [1,6,12,13])ra.emote(ids[j],1);
        events.push({frame:i,action:'foreground-greetings',actors:[1,6,12,13]});
      }
      if(record&&shot.id==='f01_cong_mo'&&i===180)for(const j of [40,42,45,47,49,52,54])ra.emote(ids[j],1);
      const result = originalFrame(kind, i, null, tOverride);
      if(shot.id==='f01_cong_mo')result.actualCamera={pos:hp.camera.position.toArray(),direction:hp.camera.getWorldDirection(new hp.THREE.Vector3()).toArray(),fov:hp.camera.fov};
      const rigs=ra.stats();result.rigCounts={drawn:rigs.drawn,n1:rigs.n1,peds:rigs.peds};
      if (capture && result.rendered && !result.lost) result.png = tags.composite(ra, {shotId: shot.id,frame:i,
        onlyIds:shot.id==='f06_anh_lop'?[0,1,2,9,4,5].map(j=>ids[j]):shot.id==='f05_tang_hoa'?[...ids.slice(0,4),selfIdentity?.netId]:null,
        show:(shot.id!=='f06_anh_lop'||time>=1),
        opacity:shot.id==='f01_cong_mo'?Math.max(0,Math.min(1,(i-170)/30)):shot.id==='f06_anh_lop'?Math.max(0,Math.min(1,(time-1)/.3)):1});
      if(capture)result.tags=tags.stats();
      if (capture || i % 30 === 0) result.school = window.__school.stats();
      return result;
    }
  };
  return {count: ids.length, identities: identities.length, renderer: ra.stats(), mode: 'replicated actors, fixed-step replay'};
}
