// Explicit mixed-role mount. G3g/G3h inject the wire transport; no boot registration.
import * as THREE from 'three';
import { PORT_DESIGN as D } from '../../shared/v2/jobs/port/design.js';
import { createRecorder } from '../../shared/v2/jobs/port/common.js';
import { createCraneCueProvider } from '../../shared/v2/jobs/port/crane_physics.js';
import { createPortFrame } from './frame.js';
import { mountCrane } from './crane.js';
import { createCraneProps } from './crane_props.js';
import { createStevedoreProps } from './stevedore_props.js';
import { createShipTruck, mountPortTruck } from './truck.js';
import { createTruckProps } from './truck_props.js';

const styles = new WeakMap(), noop = () => {};
const disabled = Object.freeze({ root: null, update: noop, resize: noop, dispose: noop, snapshot: () => null });
const labels = Object.freeze({ lai_cau: 'Lái cẩu', ra_hieu: 'Ra hiệu', chang_buoc: 'Chằng buộc', xe_tai: 'Xe tải' });
const signalWords = Object.freeze({ nang: 'Nâng', ha: 'Hạ', dung: 'Dừng', sang_trai: 'Sang trái', sang_phai: 'Sang phải' });
// Supplied D5 path-only vocabulary; no sprite mutation, text, external art or asset copy.
const signalPaths = Object.freeze({
  nang: ['M12 8.5L8 6M12 8.5l4-6', 'M17.5 2.5l-1.5 1.3M17.5 2.5l-.2 2'],
  ha: ['M12 8.5L8 6M12 8.5l4 4.5', 'M17.5 14.5l-1.5-.3M17.5 14.5l-.2-1.6'],
  dung: ['M12 8.5H4.5M12 8.5h7.5'],
  sang_trai: ['M12 8.5H5M12 8.5l3 4', 'M5 8.5l1.6-1.4M5 8.5l1.6 1.4'],
  sang_phai: ['M12 8.5h7M12 8.5l-3 4', 'M19 8.5l-1.6-1.4M19 8.5l-1.6 1.4']
});
function css(doc) {
  let item = styles.get(doc);
  if (!item) { const link = doc.createElement('link'); link.rel = 'stylesheet'; link.href = new URL('../../../css/v2/port/ship_shift.css', import.meta.url).href;
    link.dataset.portCss = 'ship-shift'; doc.head.append(link); item = { link, count: 0 }; styles.set(doc, item); }
  item.count++; return () => { if (--item.count === 0) { item.link.remove(); styles.delete(doc); } };
}
function signalIcon(doc, name) {
  const ns = 'http://www.w3.org/2000/svg', svg = doc.createElementNS(ns, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.75', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  const head = doc.createElementNS(ns, 'circle'); head.setAttribute('cx', '12'); head.setAttribute('cy', '4.5'); head.setAttribute('r', '1.8'); svg.append(head);
  for (const d of ['M12 6.5v8M12 14.5l-2.5 6M12 14.5l2.5 6', ...signalPaths[name]]) { const path = doc.createElementNS(ns, 'path'); path.setAttribute('d', d); svg.append(path); }
  return svg;
}
const countsOf = root => {
  const out = { calls: 0, tris: 0, texMiB: 0, particles: 0, lights: 0 }, textures = new Set();
  root.traverseVisible(object => {
    if (object.isLight) out.lights++;
    if (object.isPoints) out.particles += object.geometry?.attributes.position?.count ?? 0;
    if (!object.isMesh && !object.isLine) return;
    out.calls += Array.isArray(object.material) ? object.geometry.groups.length || object.material.length : 1;
    if (object.isMesh) out.tris += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3 * (object.isInstancedMesh ? object.count : 1);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
  });
  for (const texture of textures) { const image = texture.image; out.texMiB += (image?.width ?? 0) * (image?.height ?? 0) * 4 * 4 / 3 / 1048576; }
  return out;
};
// G3c batches the near rail's legs, bogies and sills into the crane frame.
// A working-view cutaway reuses its owned index buffer, without another mesh,
// material or draw call. Restore the full support for the tall overview.
function craneSupportView(root, dims) {
  const geometry = root.getObjectByName('crane-frame')?.geometry, index = geometry?.index;
  if (!index || !dims.railGaugeM) return noop;
  const full = index.array.slice(), working = [], position = geometry.attributes.position;
  for (let i = 0; i < full.length; i += 3) {
    const triangle = [full[i], full[i + 1], full[i + 2]];
    if (!triangle.every(v => position.getX(v) < dims.railGaugeM / 2 && position.getY(v) <= dims.legClearanceM + 1)) working.push(...triangle);
  }
  let cut = false;
  return active => {
    if (active === cut) return; cut = active;
    index.array.set(active ? working : full); index.needsUpdate = true;
    geometry.setDrawRange(0, active ? working.length : full.length);
  };
}

export const mountShipShift = Object.freeze((options = {}) => {
  if (!options.enabled || options.signal?.aborted) return disabled;
  const { transport, accountId, clock, scene, camera, host = {}, profile = 'T1' } = options;
  let state = options.state, disposed = false, cancelled = false, local, frame, dropCss, unsubscribe, pendingPoll = false, nextPollMs = 0, serial = 0;
  let crane, truck, markings, helpers, helperBatch, recorder, seenMilestones = 0, lastRemoteKey = '', lastSignalKey = '', failedRequest, errorText = '';
  let queue = Promise.resolve(), pendingMutations = 0, epoch = 0, remotePose, remoteAnimation, supportView = noop;
  const ownedRoot = new THREE.Group(); ownedRoot.name = 'ca-tau-scene';
  const removers = [], ownNodes = [];
  if (!state || state.kind !== 'ca_tau' || !state.task || typeof clock?.nowMs !== 'function' ||
    !['action', 'state', 'submit', 'cancel'].every(k => typeof transport?.[k] === 'function')) throw TypeError('ship_wire_required');
  const member = state.members.find(m => m.accountId === accountId && !m.npc), task = state.task;
  if (!member || member.role !== task.role) throw TypeError('local_role_required');
  const role = member.role, startedAt = clock.nowMs();
  const now = () => clock.nowMs();
  const requestId = () => options.requestId?.() ?? host.requestId?.() ?? (options.root ?? options.frame?.root)?.ownerDocument.defaultView.crypto.randomUUID();
  const submitTemplate = () => ({ shiftId: state.shiftId, round: state.round, revision: state.revision, reqId: requestId() });
  const makeRecorder = submit => createRecorder({ task, submit, ...(role === 'lai_cau' ? { cueProvider: createCraneCueProvider(task) } : {}),
    isCaughtUp: () => { const snap = local?.snapshot?.()?.replay; return !snap || snap.caughtUp && snap.queued === 0; } });
  recorder = makeRecorder(submitTemplate());
  const facade = Object.freeze({ record: raw => {
    // Guard local intent as well as authoritative action order. Only accepted events simulate.
    if (disposed || cancelled) return { ok: false, code: 'disposed' };
    const current = state.containers.find(c => c.stage !== 'truck_left');
    if (role === 'lai_cau' && raw.kind === 'tap' && raw.payload.c === 'lock' &&
      !local?.snapshot()?.state?.locked && (!current || !['lash_released', 'crane_locked', 'crane_lifted', 'crane_placed'].includes(current.stage))) return { ok: false, code: 'await_unlash' };
    if (role === 'xe_tai' && raw.kind === 'tap' && raw.payload.c === 'depart' && current?.stage !== 'crane_placed') return { ok: false, code: 'await_placement' };
    const result = recorder.record(raw);
    if (result.code === 'overflow') { errorText = 'Nhật ký đầy · vòng chưa hoàn tất'; cancel('overflow'); }
    return result;
  }, snapshot: () => recorder.snapshot(), releaseAll: atMs => recorder.releaseAll(atMs), body: () => recorder.body() });
  function release(reason) {
    if (role === 'xe_tai' && local?.release) local.release();
    else if (role === 'lai_cau' && local?.record) for (const h of recorder.snapshot().held) local.record({ atMs: now(), kind: h.kind, payload: h.payload });
    else recorder.releaseAll(now());
    host.actor?.releaseHolds?.(reason);
  }
  function dispose() {
    if (disposed) return;
    release('dispose'); disposed = true; epoch++;
    for (const f of removers.splice(0).reverse()) f();
    try { unsubscribe?.(); } finally {
      try { local?.dispose(); } finally {
        helperBatch?.dispose(); helpers?.dispose(); crane?.dispose(); truck?.dispose(); markings?.dispose(); ownedRoot.removeFromParent(); ownedRoot.clear();
        for (const node of ownNodes) node.remove();
        try { frame?.dispose(); } finally { dropCss?.(); }
      }
    }
  }
  function cancel(reason) {
    if (disposed || cancelled) return; cancelled = true; release(reason);
    const body = { shiftId: state.shiftId, revision: state.revision, reqId: requestId() };
    Promise.resolve().then(() => transport.cancel(body)).catch(error => host.onError?.(error));
    try { host.cancel?.(reason); } finally { dispose(); }
  }
  const receive = response => {
    if (disposed) return false;
    if (response?.error) { errorText = response.error; return false; }
    const incoming = response?.state;
    if (!incoming || incoming.kind !== 'ca_tau' || incoming.shiftId !== state.shiftId || incoming.revision < state.revision) return false;
    if (incoming.round !== state.round || incoming.status !== 'running' || !incoming.task) {
      state = incoming; host.onRound?.(incoming); dispose(); return true;
    }
    state = incoming; return true;
  };
  async function send(method, payload, attempt = false, staleRetries = 0) {
    if (disposed) return;
    const body = attempt ? payload : { ...submitTemplate(), ...payload };
    if (method === 'cancel') delete body.round;
    if (method === 'submit') {
      if (recorder.snapshot().incomplete) throw Error('incomplete');
      // Rebind only metadata, re-derive the unchanged recorded stream and byte reserve.
      const events = recorder.snapshot().events, replacement = makeRecorder(Object.fromEntries(Object.entries(body).filter(([key]) => key !== 'events')));
      for (const event of events) {
        const r = replacement.record({ atMs: event.atMs, kind: event.kind, payload: event.payload });
        if (!r.ok || JSON.stringify(r.event) !== JSON.stringify(event)) throw Error('recorder_rebind');
      }
      const ready = replacement.body(); if (!ready.ok) throw Error(ready.code);
      recorder = replacement; body.events = ready.body.events;
    }
    const token = epoch;
    try {
      const response = await transport[method](body);
      if (disposed || token !== epoch) return;
      if (response?.error === 'stale_revision' && !attempt && staleRetries < 1) {
        const fresh = await transport.state({ shiftId: state.shiftId }); receive(fresh);
        if (!disposed) return send(method, payload, false, staleRetries + 1);
      }
      if (response?.error) { errorText = response.error; host.onError?.(response); return; }
      failedRequest = null; errorText = ''; receive(response);
    } catch (error) {
      if (!disposed) { failedRequest = { method, body }; release('connection_lost'); errorText = 'Mất kết nối · Thử lại'; host.onError?.(error); }
    }
  }
  function enqueue(method, payload) {
    pendingMutations++;
    queue = queue.then(() => send(method, payload)).catch(error => { errorText = String(error.message ?? error); host.onError?.(error); }).finally(() => pendingMutations--);
    return queue;
  }
  const milestone = m => enqueue('action', { action: { kind: m.kind, role, containerId: m.containerId, atMs: m.atMs } });
  const submit = () => enqueue('submit', { events: recorder.snapshot().events });
  try {
    frame = options.frame ?? createPortFrame({ ...options, onEvent: e => { if (e.type === 'release_holds') release(e.reason); }, onCancel: cancel });
    const root = frame.root, doc = root.ownerDocument, win = doc.defaultView, slot = name => root.querySelector(`[data-port-slot="${name}"]`);
    dropCss = css(doc); root.classList.add('pc-ship-shift'); root.dataset.shipRole = role;
    const listen = (el, type, fn) => { el?.addEventListener(type, fn); removers.push(() => el?.removeEventListener(type, fn)); };
    const make = (tag, cls, text = '') => { const el = doc.createElement(tag); el.className = cls; el.textContent = text; return el; };
    const strip = make('div', 'pc-ship-strip'), chips = new Map(); strip.setAttribute('aria-label', 'Bốn vai trong ca tàu');
    for (const [r, word] of Object.entries(labels)) {
      const b = make('button', 'pc-ship-role'); b.type = 'button'; b.dataset.role = r; b.setAttribute('aria-label', word);
      b.append(make('span', 'pc-ship-role-chip', word)); chips.set(r, b); strip.append(b);
      listen(b, 'click', () => { frame.update({ hint: labels[r] + (state.members.find(m => m.role === r)?.npc ? ' · NPC' : ' · Người chơi') }); });
    }
    const progress = make('span', 'pc-ship-progress'); strip.append(progress); slot('body').append(strip); ownNodes.push(strip);
    const establish = make('div', 'pc-ship-establish'), skip = make('button', '', 'Bỏ qua toàn cảnh'); skip.type = 'button'; establish.append(skip); slot('stage').append(establish); ownNodes.push(establish);
    listen(skip, 'click', () => { establish.hidden = true; root.dataset.establish = 'false'; });
    const status = make('p', 'pc-ship-status'), retry = make('button', '', 'Thử lại'); retry.type = 'button';
    const notice = make('div', 'pc-ship-notice'); notice.append(status, retry); slot('body').append(notice); ownNodes.push(notice);
    listen(retry, 'click', () => { if (failedRequest) { const request = failedRequest; queue = queue.then(() => send(request.method, request.body, true)); } });
    truck = createShipTruck({ profile }); ownedRoot.add(truck.root);
    markings = createTruckProps({ profile, bays: state.scene.containers.map(c => c.bay), materialFactory: options.materialFactory }); ownedRoot.add(markings.root);
    if (role === 'lai_cau') {
      local = mountCrane({ ...options, frame, task, host: { ...host, recorder: facade, cancel, result: submit,
        onEvent: event => host.onEvent?.(event) } });
    } else {
      const renderTask = { ...state.scene, crane: state.scene.crane, cellGuides: true, windTrack: [], orders: state.scene.containers.map(c => ({ id: c.id, size: c.size, from: c.from, to: c.to, yaw: 0, targetYaw: 0 })) };
      crane = createCraneProps({ profile, task: renderTask, materialFactory: options.materialFactory, canvasFactory: options.canvasFactory }); ownedRoot.add(crane.root);
      if (role === 'xe_tai' || role === 'chang_buoc') supportView = craneSupportView(crane.root, D.props.props[state.scene.crane.kind].dims);
      if (role === 'xe_tai') local = mountPortTruck({ enabled: true, frame, task, recorder: facade, clock, props: truck, onEvent: host.onEvent, onMilestone: milestone, onSubmit: submit, onCancel: cancel });
      else {
        const controls = slot('controls'), buttons = [];
        const tap = (c, operation) => {
          if (!operation) return;
          const r = facade.record({ atMs: now(), kind: 'tap', payload: { c, id: operation.id } });
          if (!r.ok) { errorText = r.code; return; }
          host.onEvent?.(r.event);
          enqueue('action', { action: { kind: role === 'ra_hieu' ? 'signal' : 'corner', role, containerId: operation.containerId, atMs: r.event.atMs,
            ...(role === 'ra_hieu' ? { signal: c, signalId: operation.id } : { corner: operation.index }) } });
        };
        const operation = () => {
          const consumed = recorder.snapshot().events.filter(e => e.kind === 'tap' && (role === 'ra_hieu' ? Object.hasOwn(signalWords, e.payload.c) : e.payload.c === 'corner')).length;
          return (role === 'ra_hieu' ? task.signals : task.corners)[consumed];
        };
        if (role === 'ra_hieu') for (const name of D.groupTasks.ca_tau.signals.set) {
          const b = make('button', 'pc-ship-signal', signalWords[name]); b.type = 'button'; b.dataset.signal = name; b.setAttribute('aria-label', signalWords[name]); b.prepend(signalIcon(doc, name)); controls.append(b); buttons.push(b); listen(b, 'click', () => tap(name, operation()));
        } else for (let i = 1; i <= 4; i++) {
          const b = make('button', 'pc-ship-corner', `Chốt ${i}`); b.type = 'button'; b.dataset.corner = String(i); controls.append(b); buttons.push(b);
          listen(b, 'click', () => { const op = operation(); if (op?.index === i) tap('corner', op); });
        }
        const finish = make('button', '', 'Nộp vòng'); finish.type = 'button'; controls.append(finish); listen(finish, 'click', submit);
        listen(win, 'keydown', e => { if (!e.repeat && !/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName ?? '') && /^Digit[1-5]$/.test(e.code)) { e.preventDefault(); buttons[Number(e.code.at(-1)) - 1]?.click(); } });
        local = { update() { const op = operation(); buttons.forEach((b, i) => { b.disabled = !op || role === 'chang_buoc' && (op.index !== i + 1 || state.containers.find(c => c.containerId === op.containerId)?.stage !== 'truck_parked'); });
          frame.update({ hint: op ? role === 'ra_hieu' ? `Tín hiệu ${op.sequence} · ${op.containerId}` : `Tháo chốt ${op.index}/4 · ${op.containerId}` : 'Đã xong thao tác · Nộp vòng' }); }, resize: noop,
          dispose() { controls.replaceChildren(); }, snapshot: () => ({ recorder: recorder.snapshot() }) };
      }
    }
    // Reuse G3b's owned hand-truck geometry in ONE batch for both remote helpers.
    // Decorative pallets/cargo stay detached; no second props allowance or input mount.
    helpers = createStevedoreProps({ profile, task: { forklift: false, pieces: [], bounds: [-8, -8, 8, 12], pallet: { x: 0, z: 0 } },
      withContainers: false, alreadyPresentQuay: true, materialFactory: options.materialFactory });
    const helper = helpers.root.getObjectByName('hand-truck');
    if (helper) { helperBatch = new THREE.InstancedMesh(helper.geometry, helper.material, 2); helperBatch.name = 'ship-helper-tools'; helperBatch.frustumCulled = false; ownedRoot.add(helperBatch); }
    scene?.add?.(ownedRoot);
    listen(win, 'blur', () => release('blur')); listen(root, 'pointercancel', () => release('pointercancel'));
    listen(options.signal, 'abort', () => cancel('abort')); listen(host.disconnectSignal, 'abort', () => cancel('disconnect'));
    if (typeof transport.subscribe === 'function') unsubscribe = transport.subscribe(receive);
    function update({ nowMs = now(), reducedMotion, ...rest } = {}) {
      if (disposed) return;
      const snapshot = local?.snapshot?.();
      local?.update?.({ nowMs, reducedMotion, ...rest });
      if (role === 'lai_cau') {
        const replay = local.snapshot().state;
        const milestones = replay.milestones.filter(m => ['crane_locked', 'crane_lifted', 'crane_placed'].includes(m.kind));
        for (const m of milestones.slice(seenMilestones)) milestone(m); seenMilestones = milestones.length;
      }
      const current = state.containers.find(c => c.stage !== 'truck_left') ?? state.containers.at(-1), container = state.scene.containers.find(c => c.id === current.containerId);
      const remoteKey = state.round + ':' + state.milestones.length;
      if (remoteKey !== lastRemoteKey) {
        lastRemoteKey = remoteKey;
        for (const m of state.milestones) if (m.kind.startsWith('crane_')) {
          const c = state.scene.containers.find(c => c.id === m.containerId), floor = m.kind === 'crane_placed' ? c.to : c.from;
          crane?.update({ ...m, position: [floor[0], floor[1] + D.props.iso[c.size].H + (m.kind === 'crane_lifted' ? 1 : 0), floor[2]], floor });
        }
        const latest = state.milestones.filter(m => m.kind.startsWith('crane_')).at(-1);
        if (latest && crane) {
          const c = state.scene.containers.find(c => c.id === latest.containerId), floor = latest.kind === 'crane_placed' ? c.to : c.from;
          const target = { x: floor[0], y: floor[1] + D.props.iso[c.size].H + (latest.kind === 'crane_lifted' ? c.to[1] + 1 : 0), z: floor[2] };
          remoteAnimation = { from: remotePose ?? target, target, atMs: nowMs, milestone: latest };
        }
        for (const remote of state.members.filter(m => m.role !== role)) host.actor?.updateRemote?.({ ...remote, milestone: state.milestones.filter(m => m.role === remote.role).at(-1) ?? null });
        if (helperBatch) {
          const matrix = new THREE.Matrix4();
          ['ra_hieu', 'chang_buoc'].forEach((r, i) => { helpers.update({ actor: { x: container.from[0] + (i ? -2 : 2), z: container.from[2], yawDeg: current.corner * 90 }, pieces: [] });
            const object = helpers.root.getObjectByName('stevedore-hand-truck'); object.updateMatrix(); helperBatch.setMatrixAt(i, matrix.copy(object.matrix)); });
          helperBatch.instanceMatrix.needsUpdate = true;
        }
      }
      if (remoteAnimation && crane) {
        const a = remoteAnimation, f = reducedMotion || root.dataset.motion === 'reduced' ? 1 : Math.max(0, Math.min(1, (nowMs - a.atMs) / D.tuning.shipShift.npcOperationMs));
        remotePose = Object.fromEntries(['x', 'y', 'z'].map(k => [k, a.from[k] + (a.target[k] - a.from[k]) * f]));
        const c = state.scene.containers.find(c => c.id === a.milestone.containerId), locked = ['crane_locked', 'crane_lifted'].includes(a.milestone.kind);
        crane.update({ ...remotePose, trolleyX: remotePose.x, gantryZ: remotePose.z, yaw: 0, atMs: nowMs, locked,
          boxes: state.scene.containers.map(box => ({ id: box.id, yaw: 0, position: box.id === c.id && locked ? [remotePose.x, remotePose.y - D.props.iso[box.size].H, remotePose.z]
            : state.containers.find(p => p.containerId === box.id)?.stage === 'crane_placed' || state.containers.find(p => p.containerId === box.id)?.stage === 'truck_left' ? box.to : box.from })) });
      }
      if (role !== 'xe_tai') {
        const parked = current.stage !== 'waiting', z = container.bay.z + (current.stage === 'truck_left' ? D.tuning.tasks.approachDistanceM[0] : parked ? 0 : -D.tuning.tasks.approachDistanceM[0]);
        const hitch = D.vehicles.vehicles.container_tractor.hitch.fifthWheel;
        truck.update({ tractor: { x: container.bay.x, z: z - hitch[2], heading: 0 }, trailer: { x: container.bay.x, z, heading: 0 } });
      }
      const signal = state.milestones.filter(m => m.kind === 'signal').at(-1), signalKey = signal ? signal.atMs + ':' + signal.signal : '';
      if (role === 'lai_cau' && signal && signalKey !== lastSignalKey) { local.showSignal({ kind: signal.signal, atMs: signal.atMs }); lastSignalKey = signalKey; }
      for (const [r, b] of chips) { const m = state.members.find(m => m.role === r); b.dataset.npc = String(m.npc); b.setAttribute('aria-pressed', String(r === role)); b.title = labels[r] + (m.npc ? ' · NPC' : ' · Người chơi'); }
      const complete = state.containers.filter(c => c.stage === 'truck_left').length;
      progress.textContent = `Container ${Math.min(state.totalContainers, (state.round - 1) * state.containersPerRound + complete + 1)}/${state.totalContainers} · Ước tính ${state.qualityEstimate.toFixed(2)}`;
      status.textContent = errorText; notice.hidden = !errorText; retry.hidden = !failedRequest;
      if (nowMs - startedAt >= 1500) establish.hidden = true;
      root.dataset.establish = String(!establish.hidden);
      if (!establish.hidden || role !== 'lai_cau') {
        const bounds = slot('stage').getBoundingClientRect(), aspect = bounds.width / Math.max(1, bounds.height);
        // Fit the active truck/bay on wide stages. Portrait retains the tall
        // overview; derive the blend from the STAGE, not the viewport/layout.
        const wide = Math.max(0, Math.min(1, (aspect - 1.2) / .6));
        const blend = (a, b) => a + (b - a) * wide, z = container.bay.z;
        supportView(establish.hidden && wide === 1);
        camera?.setView?.({ mode: establish.hidden ? role : 'establish',
          position: establish.hidden ? [blend(24, 24), blend(22, 15), z + blend(36, 22)] : [56, 42, z + 64],
          target: establish.hidden ? [blend(-2, -4), blend(10, 3), z + blend(5, -2)] : [-2, 18, z + 5],
          fov: establish.hidden ? blend(48, 32) : 48, reducedMotion });
      }
      const roundDurationMs = state.deadlines.playUntilMs - state.deadlines.roundStartedAtMs;
      frame.update({ title: `Ca tàu · ${labels[role]}`, remainingS: Math.max(0, (roundDurationMs - nowMs) / 1000), quality: state.qualityEstimate,
        step: `Vòng ${state.round}/${state.roundCount}`, nowMs, gameHour: state.gameHour, reducedMotion });
      const caps = D.budgets.classes.outdoor, counts = sceneCounts();
      if (Object.keys(counts).some(k => counts[k] > caps[k][profile])) { errorText = 'scene_budget'; host.onError?.(new Error(errorText)); }
      if (!transport.subscribe && !pendingPoll && nowMs >= nextPollMs) {
        pendingPoll = true; nextPollMs = nowMs + D.tuning.lobby.runningPollMs; const token = epoch;
        Promise.resolve().then(() => transport.state({ shiftId: state.shiftId })).then(response => { if (token === epoch) receive(response); }).catch(() => { if (!disposed) { release('connection_lost'); errorText = 'Mất kết nối'; } }).finally(() => pendingPoll = false);
      }
    }
    const sceneCounts = () => {
      const own = countsOf(ownedRoot), c = role === 'lai_cau' ? local?.snapshot()?.props : null;
      if (c) for (const key of Object.keys(own)) own[key] += c[key];
      return own;
    };
    update();
    return Object.freeze({ root, update, resize: size => { if (!disposed) { frame.resize(size); local?.resize?.(size); } }, dispose,
      submit, idle: () => queue, snapshot: () => ({ state, local: local?.snapshot?.(), recorder: recorder.snapshot(), counts: sceneCounts(),
        disposed, pendingMutations, activeLocalRecorders: disposed ? 0 : 1, role, error: errorText }) });
  } catch (error) { dispose(); throw error; }
});
