import {addN1PostAnimation} from '../../n1_character.js';
import {NQ_ATTENTION} from '../../shared/nq_attention.js';
import {createClapGesture} from './gesture_clap.js';
import {createWaveGesture} from './gesture_wave.js';
import {createFlowerExchange} from './gesture_flowers.js';
import {writeOnYardBoard as createYardWriter} from './gesture_yard_write.js';
import {pickBouquetDesign} from '../world/bouquet.js';

// FLOWER1: no new browser storage. The design walks on with the Viet Nam calendar day (one flower can be claimed
// per day) and with every bouquet handed over during this visit, starting from a per-player hash.
const vnDayNumber = ms => Math.floor((Number(ms) + 7 * 3600000) / 86400000) || 0;

// GESTURE1: the installer owns this layer and releases it with the campus.
export function createCampusGestures({THREE, game, now, inCampus, getPhase, makeHumanoid, canvas, tier}) {
  const claps = new Map(), waves = new Map(), bodies = new Set(), known = new Set(), ids = new WeakMap();
  let serial = 0, writing = null, exchange = null, lastFailure = null, gifts = 0;
  const releases = new Set(); // FLOWERGAME: cancelled gifts release the arms without retaining the button/flower.
  const worldPosition = new THREE.Vector3();
  function idFor(rig) {
    if (!ids.has(rig)) {
      let id = rig === game.player ? game.net?.social?.myNetId?.() ?? 'local' : null;
      if (id === null) {
        rig.group.getWorldPosition(worldPosition);
        const row = game.net?.ra?.()?.positions?.().find(p => Math.hypot(p.x - worldPosition.x, p.z - worldPosition.z) < .04);
        id = row?.netId ?? 'campus-' + serial++;
      }
      ids.set(rig, id);
    }
    return ids.get(rig);
  }
  function post(rig) {
    if (!rig?.group) return;
    known.add(rig);
    rig.group.getWorldPosition(worldPosition);
    const allowed = inCampus(worldPosition.x, worldPosition.z) && rig.group.visible &&
      rig !== writing?.rig && rig !== exchange?.giver && rig !== exchange?.receiver &&
      ![...releases].some(e => e.giver === rig || e.receiver === rig);
    const crowd = rig.group.parent?.name === 'nq_crowd';
    const active = allowed && (rig.emoteId?.() === 3 || crowd && ['show', 'flowers', 'confetti'].includes(getPhase()));
    const waving = allowed && rig.emoteId?.() === 1;
    if (active && waves.has(rig)) {waves.get(rig).dispose(); waves.delete(rig);}
    if (waving && claps.has(rig)) {claps.get(rig).dispose(); claps.delete(rig);}
    let clap = claps.get(rig);
    if (active && !clap) { clap = createClapGesture({THREE, rig, id: idFor(rig)}); claps.set(rig, clap); }
    if (clap) {
      const live = allowed && clap.update(now() / 1000, active);
      if (!allowed || !active && !live) { clap.dispose(); claps.delete(rig); }
    }
    let wave = waves.get(rig);
    if (waving && !wave) {wave = createWaveGesture({THREE, rig}); waves.set(rig, wave);}
    if (wave) {
      const live = allowed && wave.update(now() / 1000, waving);
      if (!allowed || !waving && !live) {wave.dispose(); waves.delete(rig);}
    }
  }
  const offN1 = addN1PostAnimation(post);
  function makeBody(scheme) { const rig = makeHumanoid(scheme); bodies.add(rig); idFor(rig); return rig; }
  function makeIndoorBody() {
    const rig = makeBody({shirt: 0x287f78, shorts: 0x34507a, backpack: 0}), materials = new Map();
    const copy = m => { if (!materials.has(m)) materials.set(m, m.clone()); return materials.get(m); };
    rig.group.traverse(mesh => {
      if (mesh.isSkinnedMesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(copy) : copy(mesh.material);
      if (mesh.customDepthMaterial) mesh.customDepthMaterial = copy(mesh.customDepthMaterial);
    });
    known.add(rig); return rig;
  }
  function player(scene) {
    if (scene === game.scene) return game.player;
    return [...known].find(rig => rig.group.name === 'nq-player' && rig.group.parent === scene) ?? null;
  }
  function stopWriting() { writing?.gesture.dispose(); writing = null; }
  function startWriting({origin, yaw, isOpen, place}) {
    if (exchange || writing || !game.player?.setHold) return false;
    const rig = game.player, gesture = createYardWriter({THREE, rig, scene: game.scene, origin, yaw});
    for (const e of releases) if (e.giver === rig || e.receiver === rig) {e.gesture.dispose(); releases.delete(e);}
    place(gesture.spot); rig.group.position.set(gesture.spot.x, gesture.spot.y, gesture.spot.z); rig.group.rotation.y = gesture.spot.yaw;
    rig.stopEmote?.(); claps.get(rig)?.dispose(); claps.delete(rig);
    writing = {rig, gesture, start: now(), isOpen, spot: gesture.spot}; return true;
  }
  function give({receiver, scene, commit, place, alive = () => true, onCancel = () => {}, restTarget, receiverGesture = () => null}) {
    const giver = player(scene);
    if (exchange || writing || !giver?.setHold || !receiver?.setHold) { lastFailure = giver ? 'gesture_busy' : 'missing_actor'; return false; }
    for (const e of releases) if ([e.giver, e.receiver].some(r => r === giver || r === receiver)) {e.gesture.dispose(); releases.delete(e);}
    // Stand on the teacher's front axis, close enough for both arms to reach.
    const yaw = receiver.group.rotation.y, pos = receiver.group.position;
    let spot = null;
    // Classroom furniture can block the front; try nearby points on the same reachable arc.
    for (const offset of [0, -.4, .4, -.8, .8, -1.2, 1.2, -1.6, 1.6]) {
      const angle = yaw + offset, candidate = {x: pos.x + Math.sin(angle) * .9, y: pos.y, z: pos.z + Math.cos(angle) * .9, yaw: angle + Math.PI};
      if (place(candidate) !== false) { spot = candidate; break; }
    }
    if (!spot) { lastFailure = 'blocked_spot'; return false; }
    lastFailure = null;
    giver.group.position.set(spot.x, spot.y, spot.z); giver.group.rotation.y = spot.yaw;
    giver.stopEmote?.(); claps.get(giver)?.dispose(); claps.delete(giver);
    let custom = null; // TEACHER1R: a model with its own receive clip; any failure keeps the standard receiver.
    try { custom = receiverGesture() ?? null; } catch { custom = null; }
    // FLOWER1: same player, next gift or next day: the next of the six designs (also for the ao dai teacher).
    const design = pickBouquetDesign(idFor(giver), vnDayNumber(now()) + gifts);
    const gesture = createFlowerExchange({THREE, giver, receiver, scene, canvas, restTarget, receiverGesture: custom, design, tier,
      onHandover: () => { const ok = commit()?.ok === true; if (ok) gifts++; return ok; }});
    exchange = {giver, receiver, gesture, start: now(), spot, alive, onCancel}; gesture.update(0); return true;
  }
  function tick() {
    if (!game.player?.tickN1) post(game.player);
    for (const rig of known) if (!rig.group.parent) { claps.get(rig)?.dispose(); claps.delete(rig); waves.get(rig)?.dispose(); waves.delete(rig); known.delete(rig); }
    for (const rig of bodies) {
      if (!rig.group.parent) { bodies.delete(rig); continue; }
      if (rig.group.parent.name === 'nq_crowd') {
        const attention = getPhase() === 'flag';
        if (attention && rig.emoteId?.() !== -1) rig.playClip?.(NQ_ATTENTION);
        else if (!attention && rig.emoteId?.() === -1) rig.stopEmote?.();
        rig.tickEmote?.(1 / 60);
      }
      post(rig);
    }
    if (writing) {
      const {rig, spot, gesture, start, isOpen} = writing, p = game.pState.pos;
      const active = isOpen() && !game.interior?.active && !game.pState.mounted && !game.pState.ride && Math.hypot(p.x - spot.x, p.z - spot.z) < .18;
      if (!gesture.update((now() - start) / 1000, active)) writing = null;
    }
    if (exchange?.giver.group.parent === game.scene) updateExchange();
    updateReleases(game.scene);
  }
  function updateReleases(scene) {
    for (const e of releases) {
      if (!e.giver.group.parent) {e.gesture.dispose(); releases.delete(e); continue;}
      if (e.giver.group.parent !== scene) continue;
      e.gesture.update((now() - e.start) / 1000);
      if (!e.gesture.releasing()) releases.delete(e);
    }
  }
  function updateExchange() {
    if (exchange) {
      const e = exchange, p = e.giver.group.position;
      if (!e.alive() || !e.receiver.group.parent || Math.hypot(p.x - e.spot.x, p.z - e.spot.z) > .25) {
        e.gesture.cancel((now() - e.start) / 1000); releases.add(e); exchange = null; e.onCancel();
      } else if (!e.gesture.update((now() - e.start) / 1000)) {
        if (e.gesture.releasing()) {releases.add(e); e.onCancel();}
        exchange = null;
      }
    }
  }
  function dispose() { offN1(); stopWriting(); exchange?.gesture.dispose(); exchange = null; for (const e of releases) e.gesture.dispose(); releases.clear(); for (const pose of [...claps.values(), ...waves.values()]) pose.dispose(); claps.clear(); waves.clear(); bodies.clear(); known.clear(); }
  return {makeBody, makeIndoorBody, player, give, startWriting, tick, dispose,
    beforeRender(scene) { if (exchange?.giver.group.parent === scene) updateExchange(); updateReleases(scene); },
    state: () => ({claps: claps.size, waves: waves.size, wavePose: waves.get(game.player)?.state() ?? null, writing: writing?.gesture.state() ?? null, flowers: exchange?.gesture.state() ?? null, lastFailure, gifts}),
    writing: () => !!writing, busy: () => !!writing || !!exchange};
}
