import {ROOM_LOADERS,NAMED_CLASSROOM_IDS} from '../rooms/registry.js';
import NAMES_IMPORT from '../../../content/nq/namesakes.json' with {type:'json'};
import A2_IMPORT from '../../../content/nq/rooms/hanh_lang_a2.json' with {type:'json'};
import * as THREE from 'three';
import { assertCell, L, emit as emitEvent } from '../contract.js';
import { SITE } from '../site.js';
import { createWalkGrid, entryPoint, seatApproach } from './layout.js';
import { createInteriorCamera } from './camera.js';
import { mountPanel } from './panel.js';
import { boardRect, createWriteGesture, writingSpot } from './write_gesture.js';
import INTERIOR from '../../../content/nq/interior.json' with { type: 'json' };
import HALL from '../../../content/nq/rooms/hanh_lang.json' with { type: 'json' };
import CLASSROOM from '../../../content/nq/rooms/lop_hoc.json' with { type: 'json' };
import TRADITION from '../../../content/nq/rooms/truyen_thong.json' with { type: 'json' };
import ASSEMBLY from '../../../content/nq/rooms/hoi_truong.json' with { type: 'json' };
import INTEGRATION from '../../../content/nq/integration.json' with { type: 'json' };
import { contentTable, contentText, uiPlain } from '../../shared/ui_text.js';
import UNIFORM from '../../../content/nq/uniform.json' with { type: 'json' };
import { createIndoorActor, waitIndoorReady } from './actor.js';
import { readSavedNqLook } from '../../shared/nq_looks.js';

const interiorCopy = contentTable(INTERIOR, 'content/nq/interior.json');
const integrationCopy = contentTable(INTEGRATION, 'content/nq/integration.json');
const uniformCopy = contentTable(UNIFORM, 'content/nq/uniform.json');
const namesakeCopy=contentTable(NAMES_IMPORT,'content/nq/namesakes.json');
const classroomCopy=contentTable(CLASSROOM,'content/nq/rooms/lop_hoc.json');
const sameCopy=table=>({title:table,points:table});
const roomCopy=Object.freeze({
  nq_hanh_lang:sameCopy(contentTable(HALL,'content/nq/rooms/hanh_lang.json')),
  nq_lop_hoc:sameCopy(classroomCopy),
  nq_truyen_thong:sameCopy(contentTable(TRADITION,'content/nq/rooms/truyen_thong.json')),
  nq_hoi_truong:sameCopy(contentTable(ASSEMBLY,'content/nq/rooms/hoi_truong.json')),
  nq_hanh_lang_a2:sameCopy(contentTable(A2_IMPORT,'content/nq/rooms/hanh_lang_a2.json')),
  ...Object.fromEntries(NAMED_CLASSROOM_IDS.map(id=>[id,{title:namesakeCopy.namesakes.find(p=>p.room.cellId===id).room,points:classroomCopy}]))
});

const DEG = Math.PI / 180, RANGE = 1.2, SPEED = 1.6;
async function defaultLoadRoom(id) {
  if (!Object.hasOwn(ROOM_LOADERS, id)) throw new TypeError('nq_unknown_room');
  return ROOM_LOADERS[id]();
}
async function proceduralActor() {
  const { makeHumanoid } = await import('../../character.js');
  const actor = makeHumanoid({ shirt: 0x287f78, shorts: 0x34507a, backpack: 0 });
  // The street rig shares its skin/depth materials. This interior owns clones.
  const materials = new Map();
  const copy = material => { if (!materials.has(material)) materials.set(material, material.clone()); return materials.get(material); };
  actor.group.traverse(mesh => {
    if (mesh.isSkinnedMesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(copy) : copy(mesh.material);
    if (mesh.customDepthMaterial) mesh.customDepthMaterial = copy(mesh.customDepthMaterial);
  });
  return actor;
}
function disposeActor(actor) {
  if (!actor) return;
  if (typeof actor.dispose === 'function') { actor.dispose(); return; }
  if (typeof actor.disposeN1 === 'function') { actor.disposeN1(); return; }
  const resources = new Set();
  actor.disposeHelmet?.();
  actor.group?.traverse(mesh => {
    if (mesh.geometry) resources.add(mesh.geometry);
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) if (material) resources.add(material);
    if (mesh.customDepthMaterial) resources.add(mesh.customDepthMaterial);
    if (mesh.skeleton) resources.add(mesh.skeleton);
  });
  for (const resource of resources) resource.dispose?.();
  actor.group?.clear();
}
function cellLights(cell) {
  const config = cell.lights.day, hemi = config.hemi ?? ['#ffffff', '#43514a', 1], sun = config.sun ?? ['#ffffff', .8];
  const ambient = new THREE.HemisphereLight(...hemi), direct = new THREE.DirectionalLight(...sun.slice(0, 2));
  direct.position.set(...(config.sunPosition ?? [3, 12, 8])); direct.castShadow = false;
  return [ambient, direct];
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function seatYaw(seat) {
  const yaw = seat.yaw ?? 0;
  return Math.abs(yaw) <= Math.PI * 2 && !Number.isInteger(yaw) ? yaw : yaw * DEG;
}
const keyName = event => ({ w: 'ArrowUp', a: 'ArrowLeft', s: 'ArrowDown', d: 'ArrowRight' })[event.key?.toLowerCase()]
  ?? ({ KeyW: 'ArrowUp', KeyA: 'ArrowLeft', KeyS: 'ArrowDown', KeyD: 'ArrowRight' })[event.code] ?? event.key;

function focusClusters(cell) {
  const groups = new Map();
  for (const rect of cell.rects) {
    const key = rect.key ?? rect.prop;
    let name, height;
    if (key === 'blackboard') { name = key; height = 2.6; }
    else if (rect.prop === 'stage_platform' || rect.prop === 'backdrop') { name = 'stage'; height = Math.min(cell.H, 5); }
    else if (rect.prop === 'exhibit') { name = key; height = 3; }
    else if (rect.prop === 'slot') { name = rect.id; height = 2.6; }
    else continue;
    let bounds = groups.get(name);
    if (!bounds) { bounds = new THREE.Box3(); groups.set(name, bounds); }
    const angle = (rect.o?.rot ?? 0) * DEG, c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
    const x = rect.x + rect.w / 2, z = rect.z + rect.d / 2, w = (rect.w * c + rect.d * s) / 2, d = (rect.w * s + rect.d * c) / 2;
    bounds.min.x = Math.min(bounds.min.x, x - w); bounds.max.x = Math.max(bounds.max.x, x + w);
    bounds.min.z = Math.min(bounds.min.z, z - d); bounds.max.z = Math.max(bounds.max.z, z + d);
    bounds.min.y = 0; bounds.max.y = height;
  }
  return [...groups.values()];
}
function nearestFocus(s) {
  const p = s.player;
  // The assembly room's authored action yaw is in radians; walking uses degrees.
  const yaw = p.yaw * (s.cell.id === 'nq_hoi_truong' && Math.abs(p.yaw) <= Math.PI * 2 ? 1 : DEG);
  let nearest = null, best = 4 * 4 + 1e-8;
  for (const bounds of s.clusters) {
    const dx = Math.max(bounds.min.x - p.x, 0, p.x - bounds.max.x), dz = Math.max(bounds.min.z - p.z, 0, p.z - bounds.max.z);
    const dy = Math.max(bounds.min.y - p.y, 0, p.y - bounds.max.y), d = dx * dx + dy * dy + dz * dz;
    const x = (bounds.min.x + bounds.max.x) / 2 - p.x, z = (bounds.min.z + bounds.max.z) / 2 - p.z;
    const facing = x * Math.sin(yaw) + z * Math.cos(yaw), length = Math.hypot(x, z);
    // Keep the current cluster until the wider drop boundary is crossed.
    // Another, briefly nearer cluster cannot steal focus while turning.
    if (bounds === s.focus && d <= 4.6 * 4.6 + 1e-8 && facing >= -Math.SQRT1_2 * length - 1e-8) return bounds;
    if (d < best && facing >= -.5 * length - 1e-8) { nearest = bounds; best = d; }
  }
  return nearest;
}

export function createNqInterior(game, {
  rooms = {}, loadRoom = defaultLoadRoom, roomOpts = {}, strings, handlers = {}, now = Date.now,
  emit, doc = globalThis.document, win = globalThis.window, makeActor, outfitControl = null, exitTo = SITE.d1,
  preferredSeat = () => null
} = {}) {
  if (typeof game?.interior?.transition !== 'function' || typeof game.interior.adopt !== 'function' || typeof now !== 'function') throw new TypeError('nq_invalid_host');
  async function defaultActor() {
    if (typeof game.player?.n1Status !== 'function') return proceduralActor();
    const [{ makeN1Player }, { applyNqUniform }, { uniformBadgeCanvas }] = await Promise.all([
      import('../../n1_character.js'), import('../role/uniform.js'), import('../tex/uniform_badge.js')
    ]);
    let saved, rawSaved, modernState, stateLook, stateColors;
    const look = { look: 'none', colors: uniformCopy.colors, modern: false };
    const lookState = () => {
      modernState = outfitControl?.()?.state?.();
      if (modernState) {
        stateLook = modernState.look; stateColors = uniformCopy.looks?.[stateLook === 'hsw' ? 'hs' : stateLook]?.colors ?? uniformCopy.colors;
        look.look = stateLook; look.colors = stateColors; look.modern = true;
      } else {
        let raw = null; try { raw = globalThis.localStorage?.getItem('hp3d.nq.uniform.v1') ?? null; } catch {}
        if (!saved || raw !== rawSaved) { saved = readSavedNqLook(); rawSaved = raw; }
        look.look = saved.look; look.colors = uniformCopy.colors; look.modern = false;
      }
      return look;
    };
    const actor = createIndoorActor({ source: game.player, makeN1Player, applyUniform: applyNqUniform, lookState, THREE,
      makeTexture: ({ badge }) => {
        let canvas;
        if (badge) canvas = uniformBadgeCanvas(contentText(uniformCopy, 'badge', 'vi'));
        else { canvas = doc.createElement('canvas'); canvas.width = canvas.height = 1; }
        const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture;
      }
    });
    return waitIndoorReady(actor);
  }
  makeActor ??= defaultActor;
  let session = null, busy = false, dead = false, epoch = 0, leaving = null, disposal = null, labels = strings, showState = 'idle';
  const keyboard = new Set(), pointerKeys = new Set(), size = new THREE.Vector2(640, 360);
  const send = emit ?? ((type, detail) => emitEvent(type, detail, win));
  const text = label => L(label, doc?.documentElement?.lang);
  const language = () => doc?.documentElement?.lang === 'en' ? 'en' : 'vi';
  function uiLabel(label, cell, point) {
    const source = roomCopy[cell?.id], plain = text(label), lang = language();
    if (source) {
      if (!point) {
        const key = source.title.label ? 'label' : 'strings.title';
        const typed = contentText(source.title, key, lang); if (uiPlain(typed) === plain) return typed;
      } else {
        const i = source.points.pointsOut.findIndex(p => p.id === point.id);
        if (i >= 0 && source.points.pointsOut[i].o?.label) { const typed = contentText(source.points, ['pointsOut', i, 'o', 'label'], lang); if (uiPlain(typed) === plain) return typed; }
      }
    }
    for (const key of ['leave', 'sit', 'sitMine', 'stand', 'goTo']) {
      const typed = contentText(interiorCopy, key, lang); if (uiPlain(typed) === plain) return typed;
    }
    if (point?.act === 'wall') return contentText(integrationCopy, 'wall', lang);
    // Injected Node hosts may supply their own labels, preserving the old API.
    return undefined;
  }
  function panelTitle(cell) {
    const label = cell.label ?? cell.strings?.title ?? labels.goTo;
    return uiLabel(label, cell) ?? label;
  }
  const unavailable = () => game.ui?.toast?.(labels ? text(labels.unavailable) : '');
  // NQCAM2: a door entry carries its outdoor pose (enter(id, { exit })), so leaving puts the player back where they
  // walked in — same floor (place() spawns at grade), camera where it was — instead of always at the stage door.
  const exitPose = exit => {
    if (!exit || ![exit.x, exit.z].every(Number.isFinite)) return null;
    const pose = { x: exit.x, z: exit.z, yaw: Number.isFinite(exit.yaw) ? exit.yaw : exitTo.yaw };
    if (Number.isFinite(exit.y)) pose.y = exit.y;
    if (Number.isFinite(game.cam?.yaw)) pose.camYaw = game.cam.yaw;
    return pose;
  };
  const teleportOut = s => {
    const to = s?.exit ?? exitTo;
    if (typeof game.place === 'function') game.place(to.x, to.z, (to.yaw ?? 0) * DEG);
    else if (typeof game.teleport === 'function') game.teleport(to.x, to.z, to.yaw);
    else if (game.pState?.pos) { game.pState.pos.x = to.x; game.pState.pos.z = to.z; game.pState.yaw = (to.yaw ?? 0) * DEG; }
    if (to === exitTo) return;
    const pos = game.pState?.pos;
    if (pos && Number.isFinite(to.y)) { const y = game.surfaceY?.(to.x, to.z, to.y); pos.y = Number.isFinite(y) && Math.abs(y - to.y) <= 1.2 ? y : to.y; }
    if (game.cam && Number.isFinite(to.camYaw)) { game.cam.yaw = to.camYaw; game.cam.snap = true; }
    // NQCAM3: resolve against the restored upper-floor pose before the transition reveals the world.
    if (game.cam) { game.cam.snap = true; game.cam.refresh?.(0); }
  };
  // Another modal dialog (exhibit reader, teacher, board…) owns the keyboard while it is open.
  // The classroom's short notes (roll call, fan/light messages) close themselves on Esc and
  // never stopped the player from walking on, so they stay out of this.
  const dialogOpen = () => Array.from(doc?.querySelectorAll?.('[role="dialog"][aria-modal="true"]:not([data-nq-classroom])') ?? [])
    .some(el => !session?.panel?.el?.contains?.(el) && !el.hidden && (typeof el.getClientRects !== 'function' || el.getClientRects().length > 0));
  const valid = (token, s) => token === epoch && !dead && (!s || session === s);
  const clearKeys = () => { keyboard.clear(); pointerKeys.clear(); };
  const listen = (s, target, name, fn, capture = false) => { target?.addEventListener?.(name, fn, capture); s.listeners.push(() => target?.removeEventListener?.(name, fn, capture)); };
  async function roomData(id, entry) { // NQENTER1: client-only door context, never a protocol id.
    if (!labels) labels = interiorCopy;
    const room = (rooms instanceof Map ? rooms.get(id) : Object.hasOwn(rooms, id) ? rooms[id] : undefined) ?? await loadRoom(id,entry);
    if (typeof room?.cellData !== 'function' || typeof room.buildCell !== 'function') throw new TypeError('nq_invalid_room_module');
    const cell = assertCell(await room.cellData());
    if (cell.id !== id) throw new TypeError('nq_room_id_mismatch');
    return { room, cell, title:room.title, entryId:entry?.id??null, grid: createWalkGrid(cell), clusters: focusClusters(cell) };
  }
  async function build(prepared) {
    const built = await prepared.room.buildCell({ ...roomOpts[prepared.cell.id], tier: game.tier ?? 0 });
    try {
      if (!built?.group?.isObject3D || typeof built.dispose !== 'function' || typeof built.stats !== 'function') throw new TypeError('nq_invalid_built_room');
      return built;
    } catch (error) { built?.dispose?.(); throw error; }
  }
  function snapshot() {
    return session ? Object.freeze({ cell: session.cell.id, ...(session.entryId?{entryId:session.entryId}:{}), player: Object.freeze({ ...session.player }), seated: session.seat?.id ?? null, showState,
      gesture: session.gesture ? Object.freeze({ kind: session.gesture.kind, ...session.gesture.live.state() }) : null }) : null;
  }
  // BOARDWRITE1: chalk writing while the board form is open (ctx.gesture('write', isOpen) from the act handler).
  function startGesture(s, kind, active) {
    const board = kind === 'write' ? boardRect(s.cell) : null;
    if (!board || s.seat || !s.actor?.rig?.setHold || s.gesture) return false;
    const spot = writingSpot(board, s.player), y = s.grid.heightAt(spot);
    s.player = { ...s.player, x: spot.x, z: spot.z, y, yaw: spot.yaw / DEG }; s.restingRoot = null;
    s.gesture = { kind, active, live: createWriteGesture({ THREE, rig: s.actor.rig, board, spot, floorY: y, scene: s.scene }) };
    return true;
  }
  function writeTick(s, dt) {
    const g = s.gesture; if (!g) return;
    if (!g.live.tick(dt, !s.seat && !(s.speed > 0) && g.active())) s.gesture = null;
  }
  function updateActor(s, dt = 0) {
    const actor = s.actor, seated = !!s.seat;
    if (actor.rig?.n1Status && actor.placeStanding) {
      actor.syncLook();
      const rising = s.rising;
      if (rising && s.speed > 0) { s.rising = null; s.releasing = true; }
      if (s.restingRoot && s.speed > 0) { s.restingRoot = null; s.releasing = true; }
      if (seated) actor.placeSeated(s.seat, s.grid.heightAt(s.seat), seatYaw(s.seat));
      else if (s.restingRoot) actor.placeStanding(s.restingRoot.x, s.restingRoot.y, s.restingRoot.z, s.player.yaw * DEG);
      else if (!s.rising && !s.releasing) actor.placeStanding(s.player.x, s.player.y, s.player.z, s.player.yaw * DEG);
      actor.animate(dt, seated ? 0 : s.speed / SPEED, s.elapsed, seated ? 0 : s.speed);
      actor.tick(dt);
      if (seated) actor.placeSeated(s.seat, s.grid.heightAt(s.seat), seatYaw(s.seat));
      writeTick(s, dt);
      if (s.releasing && actor.approachStanding(s.player.x, s.player.y, s.player.z, s.player.yaw * DEG, dt)) s.releasing = false;
      if (s.rising) {
        actor.placeRising(s.rising.seat, s.rising.floor, s.rising.yaw);
        const clip = actor.rig.n1Status().clip;
        if (clip === 'Stand') s.rising.started = true;
        if (dt > 0 && clip !== 'Stand' && (s.rising.started || clip === 'Idle')) {
          // Stand already placed the root. Adopt that point for locomotion so
          // an idle actor never travels back to the pre-seat approach point.
          const root = actor.group.position;
          const point = s.grid.nearestWalkable(root, Math.hypot(s.cell.W, s.cell.D));
          if (point) Object.assign(s.player, point);
          // A blocked root uses the nearest cell for collision. Keep its visual
          // position until movement resumes, then use the bounded walking blend.
          s.restingRoot = { x: root.x, y: root.y, z: root.z };
          s.rising = null;
        }
      }
      return;
    }
    actor.animate?.(dt, seated ? 0 : s.speed / SPEED, s.elapsed, seated ? 0 : s.speed);
    actor.group.position.set(s.player.x, s.player.y, s.player.z);
    actor.group.rotation.y = s.player.yaw * DEG;
    if (actor.blob) actor.blob.visible = !seated;
  }
  function stand(s, paint = true) {
    if (!s.seat) return false;
    s.rising = { seat: s.seat, floor: s.grid.heightAt(s.seat), yaw: seatYaw(s.seat), started: false };
    s.actor.sit?.(false);
    s.player = { ...s.standing }; s.seat = null; s.standing = null;
    updateActor(s); if (paint) paintActions(); return true;
  }
  function cleanup(s) {
    if (!s || s.disposed) return;
    s.disposed = true;
    if (!session || session === s) clearKeys();
    // Finish every teardown even if an injected resource rejects disposal.
    let failure;
    const attempt = fn => { try { fn(); } catch (error) { failure ??= error; } };
    attempt(() => stand(s, false));
    for (const off of s.listeners.splice(0)) attempt(off);
    attempt(() => s.panel?.dispose()); attempt(() => s.camera?.dispose());
    attempt(() => s.gesture?.live.dispose()); s.gesture = null; // BOARDWRITE1
    attempt(() => s.built?.dispose()); attempt(() => disposeActor(s.actor));
    for (const light of s.lights ?? []) attempt(() => light.dispose?.());
    s.scene?.clear(); if (failure) throw failure;
  }
  function actions() {
    const s = session; if (!s || busy || dead) return [];
    if (s.seat) return [Object.freeze({ id: 'stand', act: 'stand', text: text(labels.stand), uiText: uiLabel(labels.stand), point: { ...s.player }, d: 0 })];
    const result = [];
    for (const p of s.cell.pointsOut) {
      let label;
      if (p.act === 'cell_link') label = p.o?.label ?? labels.goTo;
      else if (p.act === 'exit' || p.act === 'leave') label = labels.leave;
      else if (Object.hasOwn(handlers, p.act) && typeof handlers[p.act] === 'function') label = p.o?.label;
      if (!label) continue;
      result.push(Object.freeze({ id: p.id, act: p.act, text: text(label), uiText: uiLabel(label, s.cell, p), point: p, d: distance(s.player, p) }));
    }
    for (const seat of s.cell.seats) {
      if (seat.o?.occupied || seat.occupied || seat.o?.free === false) continue;
      const approach = seatApproach(seat); if (!s.grid.canWalk(approach)) continue;
      result.push(Object.freeze({ id: 'sit:' + seat.id, act: 'sit', text: text(labels.sit), uiText: uiLabel(labels.sit), point: approach, seatId: seat.id, d: distance(s.player, approach) }));
    }
    return result.sort((a, b) => a.d - b.d || a.id.localeCompare(b.id));
  }
  // Seats of one bench share an approach point: offer one "sit" per bench, and
  // the player's assigned seat (if it is on that bench) under its own label.
  function nearbyActions() {
    let mine = null; try { mine = preferredSeat?.() ?? null; } catch { mine = null; }
    const kept = [], benches = new Map();
    for (const action of actions()) {
      if (action.d > RANGE) continue;
      if (action.act !== 'sit') { kept.push(action); continue; }
      const key = action.point.x + ':' + action.point.z, at = benches.get(key);
      if (at === undefined) { benches.set(key, kept.length); kept.push(action); }
      else if (action.seatId === mine) kept[at] = action;
    }
    if (mine === null || !labels?.sitMine) return kept;
    return kept.map(action => action.act === 'sit' && action.seatId === mine
      ? Object.freeze({ ...action, text: text(labels.sitMine), uiText: uiLabel(labels.sitMine) }) : action);
  }
  function paintActions() {
    if (!session?.panel) return;
    const available = nearbyActions(), signature = JSON.stringify(available.map(action => [action.id, action.text]));
    if (signature === session.actionSignature) return;
    session.actionSignature = signature; session.panel.setActions(available);
  }
  async function act(id) {
    const s = session, nearby = id === undefined ? nearbyActions() : actions().filter(action => action.d <= RANGE);
    const action = id === undefined ? nearby.find(action => action.act !== 'exit' && action.act !== 'leave') ?? nearby[0] : nearby.find(action => action.id === id);
    if (!action || !s || s.acting) return false;
    if (action.act === 'cell_link') return changeCell(action.point.o.to, s.cell.id);
    if (action.act === 'exit' || action.act === 'leave') return leave();
    if (action.act === 'stand') return stand(s);
    if (action.act === 'sit') {
      const seat = s.cell.seats.find(seat => seat.id === action.seatId);
      if (!seat || seat.o?.occupied || seat.occupied || !s.grid.reachable(s.player, action.point)) return false;
      const yaw = seatYaw(seat) / DEG;
      s.standing = { ...action.point, y: s.grid.heightAt(action.point), yaw };
      s.seat = seat; s.rising = null; s.restingRoot = null; s.releasing = false; s.player = { x: seat.x, z: seat.z, y: seat.y ?? seat.o?.y ?? s.grid.heightAt(action.point), yaw };
      s.actor.sit?.(true);
      clearKeys(); s.speed = 0; updateActor(s); paintActions();
      send('seat', { cell: s.cell.id, seatId: seat.id }); return true;
    }
    s.acting = true;
    try {
      await handlers[action.act](action.point, Object.freeze({ game, cell: s.cell.id, player: { ...s.player }, snapshot: snapshot(), changeCell, leave, setShowState, gesture: (kind, active) => startGesture(s, kind, active) }));
      return true;
    } catch (error) { if (session === s) unavailable(); return false; }
    finally { s.acting = false; }
  }
  const stop = event => { event.preventDefault?.(); event.stopImmediatePropagation?.(); };
  function keydown(event) {
    if (!session || event.altKey || event.ctrlKey || event.metaKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target?.tagName?.toUpperCase()) || event.target?.isContentEditable) return;
    if (dialogOpen()) return;
    const key = keyName(event);
    // changeCell keeps this listener ahead of the new room's capture listener.
    if (key === 'Escape' && session.built.handlesEscape?.()) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key)) { stop(event); keyboard.add(key); }
    else if (key?.toLowerCase() === 'e') { stop(event); if (!event.repeat) void act(); }
    else if (key === 'Escape') { stop(event); void leave(); }
  }
  function keyup(event) { const key = keyName(event); if (keyboard.has(key)) { stop(event); keyboard.delete(key); } }
  function step(dt) {
    const s = session; if (!s || busy || dead) return false;
    const seconds = Math.max(0, Math.min(.05, Number.isFinite(dt) ? dt : 0)); s.elapsed += seconds; s.speed = 0;
    if (s.seat || !seconds) return false;
    const held = key => keyboard.has(key) || pointerKeys.has(key);
    let dx = Number(held('ArrowRight')) - Number(held('ArrowLeft')), dz = Number(held('ArrowDown')) - Number(held('ArrowUp'));
    const magnitude = Math.hypot(dx, dz); if (!magnitude) return false;
    dx *= SPEED * seconds / magnitude; dz *= SPEED * seconds / magnitude;
    const before = { ...s.player }, next = { ...s.player, x: s.player.x + dx };
    if (s.grid.canStep(s.player, next)) s.player.x = next.x;
    next.x = s.player.x; next.z = s.player.z + dz;
    if (s.grid.canStep(s.player, next)) s.player.z = next.z;
    s.player.y = s.grid.heightAt(s.player); s.speed = distance(before, s.player) / seconds;
    if (s.speed) s.player.yaw = Math.atan2(dx, dz) / DEG;
    paintActions(); return s.speed > 0;
  }
  function render(renderer) {
    const s = session; if (!s || busy || dead) return;
    const stamp = now(); if (!Number.isFinite(stamp)) throw new TypeError('nq_invalid_clock');
    const frameSeconds = s.lastFrame === null ? 0 : Math.max(0, (stamp - s.lastFrame) / 1000), dt = Math.min(.05, frameSeconds); s.lastFrame = stamp;
    step(dt); updateActor(s, dt); renderer.getSize?.(size);
    if (s.insets.width !== size.x || s.insets.height !== size.y) s.layoutDirty = true;
    if (s.layoutDirty) measureInsets(s);
    s.camera.camera.aspect = size.x / Math.max(1, size.y);
    s.focus = nearestFocus(s);
    s.followOptions.portrait = size.y > size.x; s.followOptions.aspect = s.camera.camera.aspect; s.followOptions.focus = s.focus; s.followOptions.dt = frameSeconds;
    // NQCAM3: the seated eye clears the local head, including its forward lean; keep the room's view direction.
    if (s.seat) {
      const eye=s.seatedEye||(s.seatedEye={}),yaw=s.player.yaw*DEG;
      eye.x=Math.max(.25,Math.min(s.cell.W-.25,s.player.x+Math.sin(yaw)*.45));
      eye.z=Math.max(.25,Math.min(s.cell.D-.25,s.player.z+Math.cos(yaw)*.45));
      eye.y=Math.min(s.player.y+.38,(s.cell.H??4)-1.4);eye.yaw=s.player.yaw;
      s.camera.seated(eye);
    } else s.camera.follow(s.player, s.cell, s.followOptions);
    s.camera.cutaway(s.built.group, s.player); s.built.tick?.(dt, s.lights); renderer.render(s.scene, s.camera.camera); paintActions();
  }
  function measureInsets(s) {
    const insets = s.insets, width = size.x, height = size.y;
    Object.assign(insets, { width, height, top: 0, bottom: 0, left: 0, right: 0 });
    const reserve = (el, move = false) => {
      if (!el || el.hidden) return;
      const rect = el.getBoundingClientRect?.(); if (!rect?.width || !rect.height) return;
      const style = win?.getComputedStyle?.(el); if (style?.display === 'none' || style?.visibility === 'hidden') return;
      let edge = move ? (height > width ? 'bottom' : 'left') : 'top', fraction = Infinity;
      if (!move) for (const key of ['top', 'bottom', 'left', 'right']) {
        const next = key === 'top' ? rect.bottom / height : key === 'bottom' ? (height - rect.top) / height : key === 'left' ? rect.right / width : (width - rect.left) / width;
        if (next < fraction) { edge = key; fraction = next; }
      }
      const pixels = edge === 'top' ? rect.bottom : edge === 'bottom' ? height - rect.top : edge === 'left' ? rect.right : width - rect.left;
      insets[edge] = Math.max(insets[edge], pixels + 8);
    };
    reserve(s.panel?.el.querySelector?.('.nqTitleChip')); reserve(s.panel?.el.querySelector?.('.nqCommandBar'));
    // Portrait arrows occupy one lower corner, not a full-width bottom band.
    // Centre the focus between the title chip and the real command bar.
    if (width >= height) reserve(s.panel?.el.querySelector?.('.nqMoveButtons'), true);
    reserve(doc?.querySelector?.('[data-nq-caption]'));
    s.layoutDirty = false;
  }
  async function enter(id, { exit, via, room } = {}) {
    if (dead || busy || session || game.interior.active) return false;
    busy = true; const token = ++epoch; let candidate; const pose = exitPose(exit);
    try {
      const prepared = await roomData(id,room); if (!valid(token) || game.interior.active) return false;
      await game.interior.transition(async () => {
        if (!valid(token) || game.interior.active) return;
        if (game.pState?.mounted) game.dismountNow?.(); game.releaseKeys?.();
        candidate = { ...prepared, listeners: [], disposed: false, adopted: false, lastFrame: null, elapsed: 0, speed: 0, seat: null, actionSignature: null, layoutDirty: true,
          insets: { width: 0, height: 0, top: 0, bottom: 0, left: 0, right: 0 }, followOptions: {}, exit: pose };
        candidate.followOptions.insets = candidate.insets;
        candidate.built = await build(prepared);
        if (!valid(token)) { cleanup(candidate); return; }
        candidate.actor = await makeActor();
        if (!valid(token)) { cleanup(candidate); return; }
        if (!candidate.actor?.group?.isObject3D) throw new TypeError('nq_invalid_actor');
        candidate.actor.group.name = 'nq-player';
        // NQQA1: a door may name the room it serves (`via`), so the player spawns at that room's corridor door.
        candidate.player = entryPoint(prepared.cell, typeof via === 'string' ? via : undefined); if (!candidate.player) throw new TypeError('nq_unwalkable_entry');
        candidate.scene = new THREE.Scene(); candidate.scene.background = new THREE.Color('#172c32');
        candidate.lights = cellLights(prepared.cell); candidate.camera = createInteriorCamera();
        candidate.built.setShowState?.(showState);
        if (!valid(token)) { cleanup(candidate); return; }
        candidate.scene.add(candidate.built.group, candidate.actor.group, ...candidate.lights);
        session = candidate; updateActor(candidate); game.interior.adopt({ render, leave }); candidate.adopted = true;
        candidate.panel = mountPanel({ doc, win, L, strings: labels, title: prepared.title??panelTitle(prepared.cell), onLayout: () => { candidate.layoutDirty = true; },
          onKey: (key, down) => { if (down) pointerKeys.add(key); else pointerKeys.delete(key); },
          onAction: id => { void act(id); }, onLeave: () => { void leave(); }
        });
        listen(candidate, win, 'keydown', keydown, true); listen(candidate, win, 'keyup', keyup, true); listen(candidate, win, 'blur', clearKeys);
        listen(candidate, win, 'resize', () => { candidate.layoutDirty = true; });
        listen(candidate, win, 'nq-layout', () => { candidate.layoutDirty = true; });
        // Dialogs are body children; their removal restores the panel after a
        // resize while it was hidden. Text updates inside the HUD are ignored.
        if (win?.MutationObserver) {
          const observer = new win.MutationObserver(() => { candidate.layoutDirty = true; });
          observer.observe(doc.body, { childList: true }); candidate.listeners.push(() => observer.disconnect());
        }
        if (win?.ResizeObserver) {
          const observer = new win.ResizeObserver(() => { candidate.layoutDirty = true; });
          for (const selector of ['.nqTitleChip', '.nqCommandBar', '.nqMoveButtons']) {
            const element = candidate.panel.el.querySelector?.(selector); if (element) observer.observe(element);
          }
          candidate.listeners.push(() => observer.disconnect());
        }
      });
      return valid(token) && session === candidate;
    } catch (error) {
      if (candidate) {
        if (session === candidate) session = null;
        if (candidate.adopted) { candidate.adopted = false; game.interior.adopt(null); }
        try { cleanup(candidate); } catch { /* All resource disposers already ran. */ }
      }
      if (token === epoch && !dead) unavailable(); return false;
    } finally { if (token === epoch) { busy = false; paintActions(); } }
  }
  async function changeCell(id, via) {
    const s = session; if (!s || busy || dead) return false; if (id === s.cell.id) return true;
    busy = true; const token = ++epoch; let created = null;
    try {
      const prepared = await roomData(id); if (!valid(token, s)) return false;
      await game.interior.transition(async () => {
        if (!valid(token, s)) return;
        clearKeys(); game.releaseKeys?.();
        created = await build(prepared);
        if (!valid(token, s)) { created.dispose(); created = null; return; }
        const player = entryPoint(prepared.cell, typeof via === 'string' ? via : s.cell.id);
        if (!player) throw new TypeError('nq_unwalkable_entry');
        const lights = cellLights(prepared.cell), previous = s.built;
        created.setShowState?.(showState);
        if (!valid(token, s)) { created.dispose(); created = null; return; }
        stand(s, false); s.camera.cutaway(null); s.scene.remove(previous.group, ...s.lights);
        for (const light of s.lights) light.dispose?.();
        Object.assign(s, prepared, { built: created, player, lights, lastFrame: null, speed: 0, rising: null, restingRoot: null, releasing: false, focus: null, actionSignature: null }); created = null;
        s.scene.add(s.built.group, ...lights); previous.dispose(); updateActor(s);
        s.panel.setTitle(panelTitle(s.cell)); s.layoutDirty = true;
      });
      return valid(token, s) && s.cell.id === id;
    } catch (error) {
      try { created?.dispose(); } finally { if (token === epoch && !dead) unavailable(); }
      return false;
    } finally { if (token === epoch) { busy = false; paintActions(); } }
  }
  function leave() {
    if (leaving) return leaving;
    const s = session, token = ++epoch; clearKeys();
    if (!s) { busy = false; return Promise.resolve(false); }
    busy = true;
    leaving = Promise.resolve().then(async () => {
      try {
        await game.interior.transition(() => {
          if (session !== s) return;
          stand(s, false); session = null;
          if (s.adopted) { s.adopted = false; game.interior.adopt(null); }
          try { cleanup(s); }
          finally { game.releaseKeys?.(); teleportOut(s); if (game.pState?.pos && game.world?.landmarkCollision?.rescue(game.pState.pos) && game.cam) game.cam.refresh?.(0, game.cam.snap = true); } // NQCOLLIDE3 (+INT-NIGHT: a rescue re-snaps the NQCAM3 camera to the rescued pose): atomic outdoor recovery after restoring the exit floor.
        });
        return true;
      } catch (error) {
        // A rejected fade still relinquishes this adapter and its resources.
        if (session === s) {
          session = null; if (s.adopted) { s.adopted = false; game.interior.adopt(null); }
          try { cleanup(s); } catch { /* Cleanup attempts all owned resources. */ }
        }
        if (!dead) unavailable(); return false;
      } finally { leaving = null; if (token === epoch) busy = false; }
    });
    return leaving;
  }
  function setShowState(state) {
    if (!['idle', 'preshow', 'show'].includes(state)) throw new TypeError('nq_invalid_show_state');
    showState = state; session?.built.setShowState?.(state);
  }
  function setPosition(p) {
    const s = session; if (!s || busy || dead) return false;
    if (!p || ![p.x, p.z].every(Number.isFinite) || p.yaw !== undefined && !Number.isFinite(p.yaw)) throw new TypeError('nq_invalid_position');
    if (!s.grid.canWalk(p)) return false;
    stand(s, false); s.rising = null; s.restingRoot = null; s.releasing = false; s.player = { x: p.x, z: p.z, y: s.grid.heightAt(p), yaw: p.yaw ?? s.player.yaw };
    updateActor(s); paintActions(); return true;
  }
  function dispose() { if (disposal) return disposal; dead = true; disposal = leave(); return disposal; }
  return Object.freeze({ enter, leave, changeCell, actions, act, step, setShowState, setPosition, dispose,
    get active() { return !!session; }, get cell() { return session?.cell.id ?? null; }, get snapshot() { return snapshot(); }
  });
}
