import crypto from 'node:crypto';
import { httpError } from '../http/router.js';

export const DEFAULT_CONFIG = Object.freeze({ prices: {}, rates: {}, flags: {}, event: null });
export const SETTINGS = Object.freeze({ keys: {}, cameraSensitivity: 1, invertCamera: false, textScale: 1, largeSubtitles: false, subtitleBackdrop: true, colorVision: 'normal', reduceMotion: false, uiTheme: 'auto' });
const keyNames = new Set(['forward','back','left','right','jump','interact','emotes']);
const colors = new Set(['normal','red-green','blue-yellow']);
const DEFAULT_KEYS = Object.freeze({forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',jump:'Space',interact:'KeyE'});
export function validateSettings(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw httpError(400, 'bad_settings');
  const keys = v.keys ?? {};
  if (typeof keys !== 'object' || Array.isArray(keys) || Object.keys(keys).some(k => !keyNames.has(k) || typeof keys[k] !== 'string' || keys[k].length > 20)) throw httpError(400, 'bad_settings');
  const chosen=Object.values({...DEFAULT_KEYS,...keys});
  if(chosen.some(k=>!/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Enter)$/.test(k))||new Set(chosen).size!==chosen.length)throw httpError(400,'bad_settings');
  const out = { ...SETTINGS, ...v, keys };
  if (!['auto','day','night'].includes(out.uiTheme)) throw httpError(400, 'bad_settings');
  if (Object.keys(out).some(k => !Object.hasOwn(SETTINGS,k)) || !Number.isFinite(out.cameraSensitivity) || out.cameraSensitivity < .2 || out.cameraSensitivity > 3 || !Number.isFinite(out.textScale) || out.textScale < 1 || out.textScale > 1.5 || !colors.has(out.colorVision) || ['invertCamera','largeSubtitles','subtitleBackdrop','reduceMotion'].some(k => typeof out[k] !== 'boolean')) throw httpError(400, 'bad_settings');
  return out;
}
export function validateConfig(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).some(k => !Object.hasOwn(DEFAULT_CONFIG,k))) throw httpError(400, 'bad_config');
  const out = { ...DEFAULT_CONFIG, ...v };
  for (const k of ['prices','rates','flags']) if (!out[k] || typeof out[k] !== 'object' || Array.isArray(out[k]) || Object.keys(out[k]).length > 200 || Object.keys(out[k]).some(x => !/^[a-z][a-z0-9_.-]{0,60}$/.test(x))) throw httpError(400, 'bad_config');
  if (Object.values(out.prices).some(x => !Number.isInteger(x) || x < 0 || x > 1e9) || Object.values(out.rates).some(x => !Number.isFinite(x) || x < 0 || x > 100) || Object.values(out.flags).some(x => typeof x !== 'boolean') || (out.event !== null && (typeof out.event !== 'string' || out.event.length > 80))) throw httpError(400, 'bad_config');
  return out;
}
export function splitReward(amount, ids) {
  if (!Number.isSafeInteger(amount) || amount < 0 || !Array.isArray(ids) || ids.length < 2 || ids.length > 4 || new Set(ids).size !== ids.length) throw httpError(400, 'bad_reward');
  const sorted = [...ids].sort(), each = Math.floor(amount / sorted.length), extra = amount % sorted.length;
  return sorted.map((id,i) => ({ id, amount: each + (i < extra ? 1 : 0) }));
}
// All coordinates and clock values come from server accepted STATE, never a finish packet.
export class RaceGuard {
  constructor({ checkpoints, speedMps, minMs = 2000, now = Date.now }) {
    if (!Array.isArray(checkpoints) || !speedMps || typeof speedMps !== 'object' || Array.isArray(speedMps)) throw new TypeError('Invalid race configuration');
    const points = Array.from(checkpoints, point => {
      const { x, z, radius } = point ?? {};
      if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius) || radius < 0) throw new TypeError('Invalid race checkpoint');
      return { x, z, radius };
    });
    const speeds = { ...speedMps };
    if (!Number.isFinite(minMs) || minMs < 0 || Reflect.ownKeys(speeds).some(key => !Number.isFinite(speeds[key]) || speeds[key] < 0)) throw new TypeError('Invalid race limits');
    this.checkpoints = points; this.speedMps = speeds; this.minMs = minMs; this.now = now;
    this.state = new Map();
  }
  start(id) { this.state.delete(id); }
  sample(id, x, z, vehicle = 'walk') {
    const t = this.now(), old = this.state.get(id);
    if (!Number.isFinite(t) || !Number.isFinite(x) || !Number.isFinite(z)) return { ok: false, reason: 'bad_position' };
    const dt = old ? (t-old.t)/1000 : 0, d = old ? Math.hypot(x-old.x,z-old.z) : 0, elapsedMs = old ? t-old.started : 0;
    if (!Number.isFinite(dt) || !Number.isFinite(d) || !Number.isFinite(elapsedMs)) return { ok: false, reason: 'bad_position' };
    const cap = this.speedMps[vehicle];
    const limit = Number.isFinite(cap) ? cap * dt + 3 : NaN;
    if (!Number.isFinite(limit) || (old && (dt < 0 || t < (old.lastCheckpointAt ?? old.t) || (dt === 0 ? d > 0 : d > limit)))) return { ok: false, reason: d >= 100 ? 'position_jump' : 'speed', distance: Math.round(d) };
    const next = { x, z, t, checkpoint: old?.checkpoint ?? 0, started: old?.started ?? t, lastCheckpointAt: old?.lastCheckpointAt };
    this.state.set(id,next); return { ok: true };
  }
  checkpoint(id, index) {
    const s = this.state.get(id), point = this.checkpoints[index];
    const t=this.now();
    if (!Number.isFinite(t) || !s || !point || index !== s.checkpoint || t < s.t) return { ok: false, reason: 'checkpoint' };
    const d = Math.hypot(s.x-point.x,s.z-point.z), elapsedMs = t-s.started, sinceCheckpoint = t-(s.lastCheckpointAt??s.started);
    if (!Number.isFinite(d) || d > point.radius || !Number.isFinite(elapsedMs) || elapsedMs < 0 || !Number.isFinite(sinceCheckpoint) || sinceCheckpoint < this.minMs) return { ok: false, reason: 'checkpoint' };
    s.checkpoint++;s.lastCheckpointAt=t;return { ok: true, finished: s.checkpoint === this.checkpoints.length, elapsedMs };
  }
}
export function referralCode(secret, accountId) {
  return crypto.createHmac('sha256', secret).update('ref:' + accountId).digest('base64url').slice(0,20);
}
