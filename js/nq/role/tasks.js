import json from '../../../content/nq/roles.json' with {type:'json'};
import {CELL_IDS, NQ_EVENT, L} from '../contract.js';
import {SITE, inYard} from '../site.js'; // NQSYNC1
import {vnDay} from '../../shared/v2/clock.js';
import {contentTable, contentText, uiFormat} from '../../shared/ui_text.js';
import {NQ18_EVENT_TYPES, dispatchRoleEvent, parseKhoa} from './identity.js';

const ROLES = contentTable(json, 'content/nq/roles.json');
const KEY = 'hp3d.nq.roletasks.v1';
const byRole = Object.freeze({student:['flag','seat','duty','drum'],alumni:['visit','reunion','old_class'],guest:['tour','flowers']});
const taskIds = new Set([...byRole.student,...byRole.alumni,...byRole.guest]);
const teacherIds = new Set(['nq_t01','nq_t02','nq_t03','nq_t04']);
// NQ02 supplies the final classroom-local interaction point when wiring.
export const DEFAULT_ROLE_ANCHORS = Object.freeze({flagpole:SITE.flagpole,plant:SITE.plant,duty_board:Object.freeze({x:4,z:0.75,cell:CELL_IDS.LOP_HOC})});
const near = (pos, anchor, radius) => Number.isFinite(pos?.x) && Number.isFinite(pos?.z)
  && Number.isFinite(anchor?.x) && Number.isFinite(anchor?.z)
  && Math.hypot(pos.x-anchor.x,pos.z-anchor.z) <= radius;

export function createRoleTasks({identity, now = Date.now, emit, storage, getPos = () => null,
  anchors = {}, seats = [], events = globalThis.window, lang = 'vi',rules} = {}) {
  let store = storage;
  if (store === undefined) { try { store = globalThis.localStorage; } catch { store = null; } }
  const send = emit ?? (detail => dispatchRoleEvent(detail,events));
  const points = {...DEFAULT_ROLE_ANCHORS,...anchors};
  const seatIds = [...new Set(seats.map(seat => typeof seat === 'string' ? seat : seat?.id).filter(id => typeof id === 'string' && id))].sort();
  let running = false, day = null, done = new Set(), signature = null;
  let holds = {duty_board:0,duty_water:0};
  const resetHolds = () => { holds = {duty_board:0,duty_water:0}; };
  function persist() {
    if (!store) return;
    try { store.setItem(KEY,JSON.stringify({day,done:[...done]})); } catch { store = null; }
  }
  function readDay(next) {
    if (!store) return [];
    try {
      const saved = JSON.parse(store.getItem(KEY));
      if (!saved || Object.keys(saved).sort().join(',') !== 'day,done' || saved.day !== next || !Array.isArray(saved.done)
        || saved.done.some(id => !taskIds.has(id))) return [];
      return saved.done;
    } catch { return []; }
  }
  function sync() {
    const next = vnDay(now());
    if (typeof next !== 'string') return null;
    if (next !== day) {
      done = new Set(readDay(next)); day = next; resetHolds(); persist();
    }
    const record = identity.get();
    const nextSignature = record ? record.role + ':' + record.at + ':' + (record.khoa ?? '') : '';
    if (signature !== nextSignature) { signature = nextSignature; resetHolds(); }
    return record;
  }
  function complete(task, role) {
    const record = sync();
    if (!running || record?.role !== role || done.has(task)) return false;
    done.add(task); persist();
    send({type:NQ18_EVENT_TYPES.role_task,task,day});
    return true;
  }
  function assignedSeat(record) {
    if (record?.role !== 'student' || !seatIds.length) return null;
    let hash = 2166136261;
    for (const char of day + record.at) hash = Math.imul(hash ^ char.charCodeAt(0),16777619) >>> 0;
    return seatIds[hash % seatIds.length];
  }
  function onEvent(event) {
    const detail = event?.detail;
    if (!detail || !running) return;
    if (detail.type === NQ18_EVENT_TYPES.role_set) { signature = null; resetHolds(); }
    const record = sync();
    if (record?.role === 'student') {
      // NQSYNC1: ceremony participation covers the yard; ordinary flagpole visits keep their existing radius.
      const pos = getPos(), yard = (!pos?.cell || pos.cell === 'world') && inYard(pos?.x,pos?.z);
      if ((detail.type === 'ceremony_phase' || detail.type === 'flag_visit') && detail.phase === 'flag' && (yard || near(pos,points.flagpole,25))) complete('flag','student');
      if (detail.type === 'seat' && detail.cell === CELL_IDS.LOP_HOC && detail.seatId != null && detail.seatId === assignedSeat(record)) complete('seat','student');
    } else if (record?.role === 'alumni') {
      if (detail.type === 'badge_earned') complete('visit','alumni');
      if (detail.type === 'seat' && detail.cell === CELL_IDS.LOP_HOC) complete('old_class','alumni');
    } else if (record?.role === 'guest') {
      if (detail.type === 'flower_given') complete('flowers','guest');
    }
  }
  function start() {
    if (running) return;
    sync();
    events?.addEventListener(NQ_EVENT,onEvent);
    running = true;
  }
  function stop() {
    if (running) events?.removeEventListener(NQ_EVENT,onEvent);
    running = false;
    resetHolds();
  }
  function available() { return [...(byRole[sync()?.role] ?? [])]; }
  function progress() { const record = sync(); return {day,done:[...done],assignedSeat:assignedSeat(record),duty:{...holds}}; }
  // dt is seconds; positions are x/z metres, with a cell id for classroom-local coordinates.
  // Completed steps survive walking to the other anchor; leaving resets an unfinished hold.
  function dutyHold(stepId, dt, pos) {
    const record = sync();
    if (!running || record?.role !== 'student' || !Object.hasOwn(holds,stepId) || !Number.isFinite(dt) || dt < 0 || done.has('duty')) return false;
    const position = pos ?? getPos();
    const inside = stepId === 'duty_board' ? position?.cell === CELL_IDS.LOP_HOC
      : !position?.cell || position.cell === 'world';
    const anchor = stepId === 'duty_board' ? points.duty_board : points.plant;
    if (!inside || !near(position,anchor,2)) { if (holds[stepId] < 3) holds[stepId] = 0; return false; }
    holds[stepId] = Math.min(3,holds[stepId] + dt);
    if (holds.duty_board >= 3 && holds.duty_water >= 3) return complete('duty','student');
    return false;
  }
  function metTeacher(id) { return teacherIds.has(id) ? complete('reunion','alumni') : false; }
  function classroomWelcome() {
    const record = sync();
    if (record?.role !== 'alumni') return false;
    const khoa = parseKhoa(record.khoa,record.at ?? now(),'alumni',rules).khoa;
    const language = typeof lang === 'function' ? lang() : lang;
    return uiFormat(contentText(ROLES,khoa ? 'classroom.years' : 'classroom.noYears',language),khoa ? {khoa} : {});
  }
  function alumniLinesFor(id) {
    if (sync()?.role !== 'alumni' || !teacherIds.has(id)) return false;
    const language = typeof lang === 'function' ? lang() : lang;
    return ROLES.alumniLines[id].map(row => L(row,language));
  }
  function drumDone({pattern,accuracy}={}) {
    return ['vao_lop','ra_choi','ba_hoi'].includes(pattern)&&Number.isFinite(accuracy)&&accuracy>=.70&&accuracy<=1?complete('drum','student'):false;
  }
  // NQA12: the host reports each interior cell entry; a guest's tour is done on the first one.
  function roomEntered() { return complete('tour','guest'); }
  return {start,stop,available,progress,dutyHold,metTeacher,classroomWelcome,alumniLinesFor,drumDone,roomEntered};
}
