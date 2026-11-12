import * as THREE from 'three';
import { createTransportFrame } from './frame.js';
import { createGateSlip } from './gate_slip.js';
import { createGateProps } from './gate_props.js';
import { transportMountTools } from './giao_hang.js';
import { makeXeTaiPlugin, truckRules } from '../../shared/v2/jobs/transport/xe_tai.js';
import { predictTrailerPath } from '../../shared/v2/jobs/transport/trailer.js';
import { buildVehicleGeometry } from '../../v2/vehicle_kit.js';
import { createPortProps } from '../port/props.js';
import { PORT_DESIGN } from '../../shared/v2/jobs/port/design.js';
import { freezeData } from '../../shared/v2/econ.js';

export const mountXeTai = Object.freeze((host, ports) => {
  if (ports?.task?.jobId !== 'xe_tai' || !ports.table || typeof ports.clock?.now !== 'function' || typeof ports.vehicle?.observe !== 'function' || typeof ports.emit !== 'function' || typeof ports.scene?.acquire !== 'function') throw Error('truck_ports_required');
  const task = freezeData(structuredClone(ports.task)), table = freezeData(structuredClone(ports.table)), plugin = makeXeTaiPlugin(table);
  const capture = transportMountTools.capture({ ...ports, table }, task, plugin), doc = host.ownerDocument, en = ports.lang === 'en';
  const cleanups = [], gauge = doc.createElement('div'); gauge.className = 'g5d-truck-gauge';
  let settings = { ...ports.settings }, disposed = false, frame, scene, slip, gate, common, localRoot, tractorMesh, trailerMesh, containerGroup;
  let phase = task.slip ? 'gate' : task.straps.length ? 'tie' : 'drive', stimulus = ports.clock.now(), gateStampMs, errorWord = '', loadDone = false;
  const answers = new Map(), ties = new Set(); let hitch = false, loading;
  const distance = transportMountTools.distance;
  const profile = ports.profile ?? 'T1';
  function near(target) { return distance(capture.pose, target) <= table.transportDetails.xe_tai.tolerances.craneStopM && capture.stopped(ports.clock.now()); }
  function answer(field, match) {
    if (phase !== 'gate' || !near(task.port.gate) || !capture.beat('slip', { field, match }, stimulus)) return false;
    answers.set(field, match); return true;
  }
  function stamp() {
    if (phase !== 'gate' || !near(task.port.gate) || task.slip && Object.keys(task.slip.truth).some(f => answers.get(f) !== (task.slip.truth[f] === task.slip.shown[f]))) { errorWord = en ? 'Review the five fields' : 'Kiểm lại năm trường'; return false; }
    if (!capture.beat('stamp', {}, stimulus)) return false;
    gateStampMs = ports.clock.now(); phase = 'hitch'; stimulus = gateStampMs; slip?.dispose(); slip = null; frame.element.dataset.g5dSheet = 'false'; errorWord = ''; return true;
  }
  function openSlip() {
    if (slip || phase !== 'gate' || !near(task.port.gate)) return false;
    frame.element.dataset.g5dSheet = 'true'; stimulus = ports.clock.now(); slip = createGateSlip(host, { task, lang: ports.lang, onAnswer: answer, onStamp: stamp, onClose: () => { slip?.dispose(); slip = null; frame.element.dataset.g5dSheet = 'false'; } }); return true;
  }
  function primary() {
    if (disposed || capture.state.error || capture.state.completed || settings.chatOpen || settings.modalOpen || settings.focused === false || ports.isInputBlocked?.()) return false;
    const r = capture.read(); if (!r) return false;
    if (phase === 'gate') return slip ? stamp() : openSlip();
    if (phase === 'hitch') {
      if (!near(task.port.gate) || !capture.beat('hitch', { action: 'attach' }, stimulus)) return false;
      hitch = true; phase = 'load'; stimulus = r.atMs; return true;
    }
    if (phase === 'tie') {
      const strapId = task.straps.find(s => !ties.has(s)); if (!strapId || !near(task.initialObservation) || !capture.beat('tie', { strapId, action: 'tighten' }, stimulus)) return false;
      ties.add(strapId); if (ties.size === task.straps.length) phase = 'drive'; stimulus = r.atMs; return true;
    }
    const pose = capture.pose, hitchZ = PORT_DESIGN.vehicles.vehicles.container_tractor.hitch.fifthWheel[2];
    const parkingPose = task.trailer ? { x: pose.x + hitchZ * Math.sin(pose.h), z: pose.z + hitchZ * Math.cos(pose.h) } : pose;
    if (phase === 'drive' && distance(parkingPose, task.parking) <= table.transportDetails.xe_tai.tolerances.craneStopM) return capture.finish();
    return false;
  }
  function models() {
    if (!scene.root?.isObject3D) return;
    localRoot = new THREE.Group(); localRoot.name = 'g5d-truck-task'; scene.root.add(localRoot); cleanups.push(() => localRoot.removeFromParent());
    if (ports.vehicle?.root?.isObject3D) tractorMesh = ports.vehicle.root;
    else {
      const geometry = buildVehicleGeometry(task.vehicleKind, { profile }), material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 });
      tractorMesh = new THREE.Mesh(geometry, material); localRoot.add(tractorMesh); cleanups.push(() => { geometry.dispose(); material.dispose(); });
    }
    if (!task.trailer) return;
    const geometry = buildVehicleGeometry('skeletal_trailer_40', { profile }), material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 });
    trailerMesh = new THREE.Mesh(geometry, material); localRoot.add(trailerMesh); cleanups.push(() => { geometry.dispose(); material.dispose(); });
    gate = createGateProps({ profile, design: PORT_DESIGN, materialFactory: ports.materialFactory });
    gate.root.position.set(task.port.gate.x, ports.groundY ?? 0, task.port.gate.z); gate.root.rotation.y = task.port.gate.h;
    gate.booth.position.x = -4; gate.barrier.position.x = -3; localRoot.add(gate.root); cleanups.push(() => gate.dispose());
    common = ports.portProps ?? createPortProps({ profile, design: PORT_DESIGN, materialFactory: ports.materialFactory, canvasFactory: ports.canvasFactory });
    if (!ports.portProps) { localRoot.add(common.root); cleanups.push(() => common.dispose()); }
    common.quay({ alreadyPresent: true });
    const slot = common.truckSlot(task.slip.truth.size === '20ft' ? '20ft_front' : '40ft');
    containerGroup = common.container({ size: slot.size, instances: [{ position: [...slot.floor] }] });
    trailerMesh.add(containerGroup); if (ports.portProps) cleanups.push(() => containerGroup.removeFromParent());
  }
  function display(atMs) {
    if (!frame || disposed) return;
    if (task.loading && hitch && !loadDone) {
      const h = capture.events.find(e => e.kind === 'hitch'); loading = truckRules.loadingEvidence(capture.events, task, h?.atMs ?? Infinity, table);
      if (loading.complete) { loadDone = true; phase = 'drive'; stimulus = atMs; }
    }
    const pose = capture.pose, h = pose.h, a = pose.a ?? 0, hitchZ = PORT_DESIGN.vehicles.vehicles.container_tractor.hitch.fifthWheel[2];
    let ribbon;
    if (task.trailer) {
      const state = { tractor: { x: pose.x, z: pose.z, heading: h }, trailer: { x: pose.x + hitchZ * Math.sin(h), z: pose.z + hitchZ * Math.cos(h), heading: h - a } };
      ribbon = predictTrailerPath(state, { speed: pose.v, turn: ports.vehicle.control?.()?.turn ?? 0 });
      if (trailerMesh) { trailerMesh.position.set(state.trailer.x, ports.groundY ?? 0, state.trailer.z); trailerMesh.rotation.y = state.trailer.heading; }
    }
    if (tractorMesh && tractorMesh !== ports.vehicle.root) { tractorMesh.position.set(pose.x, ports.groundY ?? 0, pose.z); tractorMesh.rotation.y = h; }
    if (containerGroup) containerGroup.visible = loadDone;
    gate?.update({ atMs, stampValid: gateStampMs !== undefined });
    gauge.replaceChildren();
    const word = doc.createElement('strong'), angle = Math.abs(a) * 180 / Math.PI;
    word.textContent = angle > 60 ? en ? 'Fold warning' : 'Gập góc!' : `${en ? 'Hitch' : 'Góc móc'} ${Math.round(angle)}°`; gauge.appendChild(word);
    const remaining = doc.createElement('span'); remaining.textContent = `${en ? 'Bay' : 'Còn'} ${distance(pose, task.parking).toFixed(1)} m · ${task.parking.width} m`; gauge.appendChild(remaining);
    const loadedCue = doc.createElement('span'); loadedCue.textContent = task.loaded && Math.abs(pose.v) > 0 ? en ? 'Loaded: take a wide turn' : 'Có tải: ôm cua rộng' : en ? 'Stopped' : 'Đã dừng'; gauge.appendChild(loadedCue);
    const label = phase === 'gate' ? en ? 'Gate slip' : 'Phiếu cổng' : phase === 'hitch' ? en ? 'Hitch' : 'Móc xe' : phase === 'tie' ? en ? 'Tie load' : 'Buộc hàng' : phase === 'load' ? en ? 'Loading' : 'Đang nhận' : en ? 'Confirm bay' : 'Xác nhận';
    const loadingS = loading?.startMs !== undefined ? Math.max(0, task.loading.durationS - (atMs - loading.startMs) / 1000) : task.loading?.durationS;
    frame.update({ rank: task.rank, remainingS: task.shiftSeconds[1] - atMs / 1000, quality: capture.score?.quality ?? 1,
      step: capture.state.completed ? en ? 'Complete' : 'Xong ca' : label,
      hint: capture.state.error ? en ? 'Recording invalid' : 'Log chưa hợp lệ' : errorWord || (phase === 'load' ? `${en ? 'Hold in lane' : 'Dừng trong ô'} · ${Math.ceil(loadingS)}s` : label),
      modalOpen: !!slip || !!settings.modalOpen, chatOpen: !!settings.chatOpen, focused: settings.focused !== false,
      reversing: pose.v < 0, distanceToBayM: distance(pose, task.parking), actions: { C1: { label, enabled: phase !== 'load' && !capture.state.error && !capture.state.completed }, C2: { label: en ? 'Camera' : 'Góc nhìn' } } });
    scene?.update(freezeData({ atMs, pose, phase, parking: task.parking, bays: task.port.bays, docks: task.port.docks,
      ribbon: ribbon?.ok ? ribbon : null, articulationDeg: angle, loaded: loadDone, loadingS: loadingS ?? null,
      gateAngleDeg: gate?.angleDeg ?? 0, gateStampMs: gateStampMs ?? null, freight: task.slip?.truth ?? null,
      complete: capture.state.completed, effects: structuredClone(ports.needs?.effects ?? null) }));
  }
  function update(patch = {}) { if (disposed) return; if (patch.settings) { settings = { ...settings, ...patch.settings }; frame.update({ settings }); } for (const k of ['chatOpen', 'modalOpen', 'focused']) if (k in patch) settings[k] = patch[k]; const r = capture.observe(); if (!r) return; display(r.atMs); }
  function dispose() { if (disposed) return; disposed = true; slip?.dispose(); slip = null; for (const f of cleanups.splice(0).reverse()) { try { f(); } catch { /* Release every independent resource. */ } } }
  try {
    cleanups.push(transportMountTools.cssLease(doc, 'xe_tai'));
    frame = createTransportFrame(host, { ...ports, table, jobId: 'xe_tai', actions: { C1: primary, C2() {} }, onLeave: () => { try { ports.onLeave?.(); } finally { dispose(); } } }); cleanups.push(() => frame.dispose()); frame.mount({ rank: task.rank }); frame.slot('gaugeSide', gauge);
    scene = ports.scene.acquire('xe_tai', { task, table }); if (typeof scene?.dispose === 'function') cleanups.push(() => scene.dispose()); if (typeof scene?.update !== 'function' || typeof scene?.dispose !== 'function') throw Error('truck_scene_contract');
    models(); update();
  } catch (e) { dispose(); throw e; }
  return Object.freeze({ update, primary, answer, stamp, openSlip, frame, dispose, resize: size => frame.resize(size),
    get events() { return capture.events; }, get score() { return capture.score; },
    get state() { return freezeData({ ...capture.state, phase, hitch, loadDone, gateAngleDeg: gate?.angleDeg ?? 0 }); },
    stats: () => ({ gate: gate?.stats() ?? null, common: common?.stats() ?? null }) });
});
