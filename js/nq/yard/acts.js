// NQA5 — taking part in the 20/11 yard ceremony: stand to attention in the flag
// phase, applaud from the show to the closing, and one roster teacher by the
// stage while flowers are given. Client only, no new network messages.
// The detailed (N1) avatar leaves its outfit for the procedural body during any
// gesture except a wave, so a player shown in uniform keeps standing as they are;
// only an avatar already drawn procedurally plays the attention clip / clap emote.
import json from '../../../content/nq/yard_acts.json' with {type:'json'};
import {contentTable, contentText, setUiText, uiPlain} from '../../shared/ui_text.js';
import {emit as emitGame} from '../../gamehooks.js';
import {ceremonyStateAt} from '../shared/ceremony.js';
import {createTeacherRoster} from '../teachers/roster.js';

const TEXT = contentTable(json, 'content/nq/yard_acts.json');
const DAY_MS = 86400000, OFFSET_MS = 7 * 3600000;
export const YARD_ACT_KEY = 'KeyN';
export const YARD_TEACHER_ID = 'nq_t01';
export const SALUTE_PHASE = 'flag';
export const CLAP_PHASES = Object.freeze(['show', 'flowers', 'confetti']);
// The salute radius equals the student "flag" task radius (role/tasks.js).
export const SALUTE_RADIUS = 25, CLAP_RADIUS = 36, CLAP_GAP_MS = 3000, CLAP_EMOTE = 3;
export const TEACHER_LINGER_MS = 600000, TEACHER_REACH = 3, TEACHER_OFFSET = 3.2, SALUTE_BREAK = .5;
// Arms straight at the sides, chin raised towards the flag; a slow loop only breathes.
const ATTENTION = Object.freeze({loop: true, keys: Object.freeze([
  Object.freeze({t: 0, bones: Object.freeze({armL: [0, 0, .03], armR: [0, 0, -.03], foreL: [0, 0, 0], foreR: [0, 0, 0], torso: [-.03, 0, 0], head: [-.2, 0, 0]})}),
  Object.freeze({t: 2, bones: Object.freeze({armL: [0, 0, .03], armR: [0, 0, -.03], foreL: [0, 0, 0], foreR: [0, 0, 0], torso: [-.04, 0, 0], head: [-.22, 0, 0]})}),
  Object.freeze({t: 4, bones: Object.freeze({armL: [0, 0, .03], armR: [0, 0, -.03], foreL: [0, 0, 0], foreR: [0, 0, 0], torso: [-.03, 0, 0], head: [-.2, 0, 0]})}),
])});
const finitePoint = p => !!p && Number.isFinite(p.x) && Number.isFinite(p.z);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Which ceremony action the yard offers at this position: 'salute', 'clap' or null.
export function yardActFor(phase, pos, site) {
  if (!finitePoint(pos)) return null;
  if (phase === SALUTE_PHASE) return distance(pos, site.flagpole) <= SALUTE_RADIUS ? 'salute' : null;
  if (CLAP_PHASES.includes(phase)) return distance(pos, site.yard.centre) <= CLAP_RADIUS ? 'clap' : null;
  return null;
}

// The teacher stands by the stage through the flowers phase and ten minutes after it.
export function yardTeacherOn(nowMs, table, state) {
  if (state?.phase === 'flowers') return true;
  if (!Number.isFinite(nowMs) || !state?.ceremonyDay) return false;
  // A forced QA phase reports every day as the ceremony day: ask the calendar itself.
  if (state.session === 'qa' && !ceremonyStateAt(nowMs, table).ceremonyDay) return false;
  const flowers = table.phases.find(phase => phase.id === 'flowers');
  if (!flowers) return false;
  const midnight = Math.floor((nowMs + OFFSET_MS) / DAY_MS) * DAY_MS - OFFSET_MS;
  return table.sessions.some(session => {
    const start = midnight + session.startMs;
    return nowMs >= start + flowers.fromMs && nowMs < start + flowers.toMs + TEACHER_LINGER_MS;
  });
}

// On the ground in front of the stage edge that looks into the yard, facing the yard.
export function yardTeacherSpot(site, surfaceY) {
  const ring = site.stage.ring, centre = site.yard.centre;
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], mid = {x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2};
    const d = distance(mid, centre);
    if (!best || d < best.d) best = {d, mid, a, b};
  }
  const length = Math.hypot(best.b[0] - best.a[0], best.b[1] - best.a[1]);
  let nx = (best.b[1] - best.a[1]) / length, nz = -(best.b[0] - best.a[0]) / length;
  if (nx * (centre.x - best.mid.x) + nz * (centre.z - best.mid.z) < 0) { nx = -nx; nz = -nz; }
  const x = best.mid.x + nx * TEACHER_OFFSET, z = best.mid.z + nz * TEACHER_OFFSET, ground = surfaceY?.(x, z);
  return {x, y: Number.isFinite(ground) ? ground : site.groundY ?? 2, z, yaw: Math.atan2(nx, nz)};
}

// Four quick rings of small untextured quads around the shoulders, in step with the applause
// sound: the clapping is visible without a pose. One instanced mesh, no texture.
function createBurst(THREE, parent) {
  const COUNT = 24, PULSES = 4, GAP = .5, RING = .75, LIFE = GAP * (PULSES - 1) + RING;
  const geometry = new THREE.PlaneGeometry(.18, .18);
  const material = new THREE.MeshBasicMaterial({side: THREE.DoubleSide, transparent: true, opacity: .95, depthWrite: false});
  const mesh = new THREE.InstancedMesh(geometry, material, COUNT);
  mesh.name = 'nq_yard_clap'; mesh.frustumCulled = false; mesh.visible = false; mesh.count = 0;
  const colours = [0xffc93c, 0xe5484d, 0xfff3c4, 0xf08a24].map(hex => new THREE.Color(hex));
  for (let i = 0; i < COUNT; i++) mesh.setColorAt(i, colours[(i >> 2) % colours.length]);
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), rotation = new THREE.Quaternion(), scale = new THREE.Vector3();
  const euler = new THREE.Euler(), origin = {x: 0, y: 0, z: 0, rx: 1, rz: 0, yaw: 0};
  let age = LIFE;
  parent.add(mesh);
  return {
    spawn(pos, y, yaw) {
      const facing = Number.isFinite(yaw) ? yaw : 0, fx = Math.sin(facing), fz = Math.cos(facing);
      Object.assign(origin, {x: pos.x + fx * .32, y, z: pos.z + fz * .32, rx: fz, rz: -fx, yaw: facing}); age = 0;
    },
    update(dt) {
      if (age >= LIFE) { mesh.visible = false; mesh.count = 0; return; }
      age += dt;
      mesh.visible = true; mesh.count = COUNT;
      for (let i = 0; i < COUNT; i++) {
        const pulse = i % PULSES, t = (age - pulse * GAP) / RING, live = t >= 0 && t <= 1;
        const angle = (i / COUNT + pulse * .11) * Math.PI * 2, radius = .16 + t * .72, side = Math.cos(angle) * radius;
        position.set(origin.x + origin.rx * side, origin.y + Math.sin(angle) * radius, origin.z + origin.rz * side);
        rotation.setFromEuler(euler.set(0, origin.yaw, angle + t * 2));
        scale.setScalar(live ? 1 - t * t * .85 : 0);
        mesh.setMatrixAt(i, matrix.compose(position, rotation, scale));
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() { mesh.removeFromParent(); geometry.dispose(); material.dispose(); },
  };
}

export function createYardActs({doc, win, THREE, game, hooks, site, table, getState, now = Date.now, emit, sfx, lang = () => 'vi',
  makeHumanoid, teachers, talk, tasks, getRole = () => null, parent, prefix = '', surfaceY} = {}) {
  const language = () => (typeof lang === 'function' ? lang() : lang) === 'en' ? 'en' : 'vi';
  const teacher = teachers?.find(row => row.id === YARD_TEACHER_ID) ?? null;
  const spot = yardTeacherSpot(site, surfaceY);
  let dead = false, button = null, label = null, shownKey = null, act = null;
  let salute = null, salutedKey = null, lastClap = -Infinity, roster = null, burst = null, claps = 0;
  const onFoot = () => !game.interior?.active && !game.pState?.mounted && !game.pState?.ride;
  // True when the player is already drawn with the procedural body (no detailed avatar to lose).
  const proceduralBody = () => {
    try { const status = game.player?.n1Status?.(); return !status || !status.loaded || status.compatibility === true || !!status.fallback; }
    catch { return false; }
  };
  function modalVisible() {
    const nodes = doc?.querySelectorAll?.('[aria-modal="true"],dialog[open]') ?? [];
    return [...nodes].some(el => el && !el.hidden && (!el.getClientRects || el.getClientRects().length > 0));
  }
  function stopSalute() {
    if (!salute) return;
    const posed = salute.posed; salute = null;
    if (posed && game.player?.emoteId?.() === -1) game.player.stopEmote?.();
  }
  function startSalute(state, pos) {
    if (salute) return true;
    const flag = site.flagpole, yaw = Math.atan2(flag.x - pos.x, flag.z - pos.z);
    if (Number.isFinite(yaw)) {
      game.pState.yaw = yaw;
      if (game.player?.group?.rotation) game.player.group.rotation.y = yaw;
    }
    const posed = proceduralBody() && game.player?.playClip?.(ATTENTION) === true;
    salute = {x: pos.x, z: pos.z, posed};
    game.ui?.toast?.(uiPlain(contentText(TEXT, 'salute.done', language())));
    const key = state.day + '/' + state.session;
    if (salutedKey !== key) { salutedKey = key; emit?.('flag_visit', {flag: 'salute', phase: SALUTE_PHASE}); }
    return true;
  }
  function clap(pos) {
    const time = now();
    if (!Number.isFinite(time) || time - lastClap < CLAP_GAP_MS) return false;
    lastClap = time; claps++;
    sfx?.play?.('applause', {seconds: 2.4});
    if (proceduralBody()) {
      (hooks?.emit ?? emitGame)('emote', CLAP_EMOTE);
      try {
        const social = game.net?.social;
        if (social?.enabled?.() && typeof social.emote === 'function') social.emote(CLAP_EMOTE);
      } catch { /* The local applause never depends on the connection. */ }
    }
    if (THREE && parent) {
      burst ??= createBurst(THREE, parent);
      burst.spawn(pos, (Number.isFinite(pos.y) ? pos.y : site.groundY ?? 2) + 1.45, game.pState.yaw);
    }
    return true;
  }
  // The button and the N key share this entry; it answers only what is on offer.
  function trigger() {
    if (dead || !act) return false;
    const pos = game.pState.pos;
    return act === 'salute' ? startSalute(getState(), pos) : clap(pos);
  }
  // The game's own touch mode: a touch laptop driven by keyboard keeps the key hint.
  const touchMode = () => game.input ? game.input.isTouch === true
    : (win?.navigator?.maxTouchPoints ?? 0) > 0 || !!win?.matchMedia?.('(any-pointer: coarse)')?.matches;
  function render(cooling) {
    const key = act ? [act, act === 'salute' && !!salute, cooling, language(), touchMode()].join('/') : null;
    if (key === shownKey) return;
    shownKey = key;
    if (!act) { button?.remove(); button = label = null; return; }
    if (!button) {
      button = doc.createElement('button'); button.type = 'button'; button.dataset.nqYardact = act;
      const hint = doc.createElement('kbd'); hint.textContent = YARD_ACT_KEY.slice(3); hint.setAttribute('aria-hidden', 'true');
      label = doc.createElement('span'); button.append(hint, label);
      button.addEventListener('click', () => { trigger(); button?.blur?.(); });
      doc.body.append(button);
    }
    button.dataset.nqYardact = act; button.dataset.touch = touchMode() ? '1' : '0';
    const saluting = act === 'salute' && !!salute;
    button.dataset.state = saluting ? 'active' : cooling ? 'cooling' : 'ready';
    button.setAttribute('aria-pressed', String(saluting));
    button.setAttribute('aria-disabled', String(saluting || cooling));
    setUiText(label, contentText(TEXT, saluting ? 'salute.active' : act === 'salute' ? 'salute.prompt' : 'clap.prompt', language()));
  }
  function onKey(event) {
    if (dead || event.code !== YARD_ACT_KEY || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    if (act && trigger()) event.preventDefault?.();
  }
  doc?.addEventListener?.('keydown', onKey);
  const removeProvider = hooks?.addInteraction?.(pos => {
    if (dead || !roster || !onFoot() || !finitePoint(pos)) return [];
    const d = distance(pos, spot);
    if (d > TEACHER_REACH) return [];
    return [{kind: 'nq:yard-teacher', label: prefix + uiPlain(contentText(TEXT, 'teacher.prompt', language())), d, run: () => {
      if (dead || !roster) return;
      const role = getRole();
      talk.show({teacherId: YARD_TEACHER_ID, role, highlightGift: getState().phase === 'flowers',
        lines: TEXT.teacher[role === 'alumni' ? 'alumni' : 'greet']});
      tasks?.metTeacher?.(YARD_TEACHER_ID);
    }}];
  });
  function update(dt = 0) {
    if (dead) return;
    const state = getState(), pos = game.pState.pos, time = now(), step = Number.isFinite(dt) ? Math.max(0, Math.min(.1, dt)) : 0;
    const nearYard = finitePoint(pos) && distance(pos, site.yard.centre) <= 150;
    const wanted = !!teacher && !!makeHumanoid && nearYard && yardTeacherOn(time, table, state);
    if (wanted && !roster) roster = createTeacherRoster({makeHumanoid, teachers: [teacher], spots: {[YARD_TEACHER_ID]: spot}, parent});
    else if (!wanted && roster) { roster.dispose(); roster = null; }
    roster?.update(step, time / 1000);
    const offered = onFoot() ? yardActFor(state.phase, pos, site) : null;
    if (salute && (offered !== 'salute' || distance(pos, salute) > SALUTE_BREAK)) stopSalute();
    act = offered && !modalVisible() ? offered : null;
    burst?.update(step);
    render(act === 'clap' && time - lastClap < CLAP_GAP_MS);
  }
  function dispose() {
    if (dead) return;
    dead = true; stopSalute(); act = null; render(false);
    doc?.removeEventListener?.('keydown', onKey); removeProvider?.();
    roster?.dispose(); roster = null; burst?.dispose(); burst = null;
  }
  return Object.freeze({update, trigger, dispose,
    state: () => Object.freeze({act, saluting: !!salute, claps, teacher: !!roster, spot: {...spot}})});
}
