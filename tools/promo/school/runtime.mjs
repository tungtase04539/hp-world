import {shotPositions, SEED} from './scene.mjs';
import {createFilmTags} from './tags.mjs';
import {createBouquet,createPhotoFlash,raisePhotoBackdrop} from './props.mjs';
import {createFilmDrum,createYardWrite,DRUM_BEATS} from './gestures.mjs';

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
  const tags = await createFilmTags(hp, selfIdentity?[...identities,{...selfIdentity,self:true}]:identities);
  if (shot.subject?.outfit) {hp.player.setCostumeOverride(shot.subject.outfit);await hp.player.ready;}
  let time = 0, serial = 0, record = false, gifts = null, continuation = 0;
  const bouquet=shot.id==='f05_tang_hoa'?createBouquet(hp):null;
  const flash=shot.id==='f06_anh_lop'?createPhotoFlash(hp):null;
  const boardReach=shot.id==='f04_bang_tri_an'?createYardWrite(hp):null;
  const filmDrum=shot.id==='f03_trong'?createFilmDrum(hp):null;
  const events = [];
  const originalFrame = window.__promo.frame.bind(window.__promo);
  const phaseBase = 2000000000000;
  const style = document.createElement('style');
  style.textContent = 'body>*:not(canvas){visibility:hidden!important}';
  document.head.append(style);
  // No extra untagged ceremony extras in the film crowd.
  hp.scene.traverse(o => {if (['nq_crowd', 'nq_gate_roster', 'nq_yard_crowd'].includes(o.name)) o.visible = false;});
  const update = () => {
    const positions = shotPositions(shot.id, ids.length, time), now = phaseBase + serial * 1000 / 60;
    for (let i = 0; i < ids.length; i++) original.update(ids[i], positions[i], now);
    original.frame(1 / 60, now + 150, hp.camera.position);
    ra.tags.mesh.visible = false;
    if (shot.subject && hp.player?.group) hp.player.group.visible = true;
    bouquet?.update(record?time:0);flash?.update(record?time:0);
    boardReach?.update(record?time:0);
    filmDrum?.update(time,record);
    // The built-in real drum interaction owns its stick swing. Its session is opened after pre-roll.
  };
  hp.hooks.on('frame', update);
  if (shot.id === 'f05_tang_hoa') {
    const {createFlowers} = await import('/js/nq/teachers/flowers.js');
    gifts = createFlowers({events: window, teacherIds: ['nq_t01','nq_t02','nq_t03','nq_t04']});
    gifts.claim();
  }
  window.__school = {
    continueAt(seconds) {continuation=seconds;},
    reset() {events.length=0;for(const mixer of window.__schoolMixers??[])mixer.setTime(0);},
    async warmReady() {
      const active = ids.map(id => ra.nqOf(id));
      return {count: ra.stats().count, n1: ra.stats().n1, rigs: ra.stats().rigs, costumes: active.map((x,i)=>({netId:ids[i],...x})), stats: ra.stats()};
    },
    stats: () => ({avatars: ra.stats(), tags: tags.stats(), events, seed: SEED,
      player:{position:hp.pState.pos.toArray(),yaw:hp.pState.yaw,visible:hp.player.group.visible,n1:hp.player.n1Status()},
      genders:ra.positions().reduce((r,p)=>(r[p.gender]=(r[p.gender]??0)+1,r),{}),
      drum:shot.id==='f03_trong'?hp.nq.qa.drum.snapshot():null,
      gesture:filmDrum?.state()??boardReach?.state()??null}),
    poses: () => ids.map(netId => ({netId, ...ra.debug(netId)})),
    frame(kind, i, capture, tOverride = null) {
      time = kind === 'record' ? continuation + i / 60 : tOverride ?? 0; record = kind === 'record' && !continuation;serial++;
      window.__schoolSimTime=time;
      if (shot.subject?.kind === 'stand') {
        hp.pState.pos.set(shot.subject.at[0],2.08,shot.subject.at[1]);hp.pState.yaw=shot.subject.yawDeg*Math.PI/180;
      }
      boardReach?.place();filmDrum?.place();
      if (shot.id === 'f03_trong' && kind==='warm' && i===85) {
        hp.nq.qa.drum.stop(null);events.push({action:'drum.open',ok:hp.nq.qa.drum.open()});events.push({action:'drum.choose',ok:hp.nq.qa.drum.choose('vao_lop')});
      }
      if(record&&filmDrum&&DRUM_BEATS.includes(i)) {
        events.push({action:'drum-strike',inputFrame:i,impactFrame:i});
      }
      if (record && shot.id === 'f06_anh_lop' && i === 90) {for(const id of ids.slice(0,12))ra.emote(id,3);events.push({frame:i,action:'class-applause',count:12});}
      if (record && shot.id === 'f04_bang_tri_an' && i === 20) events.push({frame:i,action:'board-reach-ik'});
      if (record && shot.id === 'f05_tang_hoa' && i === 36) {const gift=gifts.give('nq_t04');hp.player.playEmote(3);events.push({frame:i,action:'flower-given',...gift});}
      if (record && shot.id === 'f06b_san_hoang_hon' && i === 25) {for(const id of ids.filter((_,j)=>j%3===0))ra.emote(id,3);events.push({frame:i,action:'applause'});}
      if(record&&((shot.id==='f01_cong_mo'&&i===210)||(shot.id==='f06b_san_hoang_hon'&&i===10))) {
        for(const j of [1,6,12,13])ra.emote(ids[j],1);
        events.push({frame:i,action:'foreground-greetings',actors:[1,6,12,13]});
      }
      if(record&&shot.id==='f01_cong_mo'&&i===180)for(const j of [40,42,45,47,49,52,54])ra.emote(ids[j],1);
      const result = originalFrame(kind, i, null, tOverride);
      const rigs=ra.stats();result.rigCounts={drawn:rigs.drawn,n1:rigs.n1,peds:rigs.peds};
      if (capture && result.rendered && !result.lost) result.png = tags.composite(ra, {shotId: shot.id,
        onlyIds:shot.id==='f06_anh_lop'?[0,1,2,9,4,5].map(j=>ids[j]):null,
        show:(shot.id!=='f06_anh_lop'||time>=1)&&(shot.id!=='f01_cong_mo'||time>=3),
        opacity:shot.id==='f01_cong_mo'?Math.max(0,Math.min(1,(time-3)/.4)):shot.id==='f06_anh_lop'?Math.max(0,Math.min(1,(time-1)/.3)):1});
      if(capture)result.tags=tags.stats();
      if (capture || i % 30 === 0) result.school = window.__school.stats();
      return result;
    }
  };
  return {count: ids.length, identities: identities.length, renderer: ra.stats(), mode: 'replicated actors, fixed-step replay'};
}
