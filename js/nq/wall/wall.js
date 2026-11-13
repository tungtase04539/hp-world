import json from '../../../content/nq/board_templates.json' with { type: 'json' };
import { contentTable } from '../../shared/ui_text.js';
import { vnDay } from '../../shared/v2/clock.js';
import { checkBoardText, composeTemplate } from '../board/rules.js';
import { drawWall, WALL_TEX } from '../tex/wall_tex.js';

const TPL = contentTable(json, 'content/nq/board_templates.json');
const clone = entry => ({ ...entry, ...(entry.tpl ? { tpl: { ...entry.tpl } } : {}) });
const refuse = reason => ({ ok: false, reason, reasons: [reason] });

export function parseKhoa(s, { nowMs = Date.now() } = {}) {
  if (typeof s !== 'string' || !Number.isFinite(nowMs)) return null;
  const match = /^(\d{4})\s*[\u2013-]\s*(\d{4})$/.exec(s);
  if (!match) return null;
  const start = Number(match[1]), end = Number(match[2]);
  const year = new Date(nowMs + 7 * 3600000).getUTCFullYear();
  if (!Number.isFinite(year) || start < 1920 || end - start < 2 || end - start > 4 || end > year) return null;
  return { start, end, label: start + '\u2013' + end };
}

// localStorage is resolved inside the guard: even its property getter may throw.
export function createWallStore({ storage, key = 'hp3d.nq.wall.v1', now = Date.now, max = 300 } = {}) {
  const capacity = Number.isSafeInteger(max) && max > 0 ? max : 300;
  let entries = [], backing, writable = false, serial = 0, counter = { day: '', count: 0 };
  function checked(input, at, id) {
    const khoa = parseKhoa(input?.khoa, { nowMs: at });
    const day = vnDay(at);
    if (!khoa || typeof day !== 'string' || !['tpl', 'free'].includes(input?.kind)) return null;
    const entry = { id, khoa: khoa.label, kind: input.kind, day, at };
    if (input.kind === 'tpl') {
      if (!input.tpl || typeof input.tpl !== 'object') return null;
      if (!composeTemplate(TPL, input.tpl, 'vi') || !composeTemplate(TPL, input.tpl, 'en')) return null;
      entry.tpl = { o: input.tpl.o, t: input.tpl.t, w: input.tpl.w };
    } else {
      if (typeof input.text !== 'string') return null;
      const verdict = checkBoardText(input.text, { freeSay: true, schoolNames: TPL.schoolNames });
      if (!verdict.ok || !verdict.text.trim()) return null;
      entry.text = verdict.text;
    }
    return entry;
  }
  try {
    backing = storage === undefined ? globalThis.localStorage : storage;
    if (backing) {
      const raw = backing.getItem(key);
      if (raw !== null && raw !== undefined) {
        const data = JSON.parse(raw);
        if (data?.version !== 1 || !Array.isArray(data.entries)) throw Error('nq_wall_data');
        const seen = new Set();
        for (const input of data.entries) {
          if (typeof input?.id !== 'string' || !input.id || input.id.length > 128 || seen.has(input.id)) continue;
          const entry = checked(input, input.at, input.id);
          if (entry) { entries.push(entry); seen.add(entry.id); }
        }
        if (typeof data.counter?.day === 'string' && Number.isSafeInteger(data.counter.count) && data.counter.count >= 0) {
          counter = { day: data.counter.day, count: Math.max(data.counter.count, entries.filter(e => e.day === data.counter.day).length) };
        }
        entries.sort((a, b) => a.at - b.at);
        entries = entries.slice(-capacity);
      }
      writable = true;
    }
  } catch { writable = false; }
  function today(at) {
    const day = vnDay(at);
    if (typeof day !== 'string') return null;
    if (counter.day !== day) counter = { day, count: entries.filter(e => e.day === day).length };
    return day;
  }
  function countToday() { try { return today(now()) ? counter.count : 0; } catch { return 0; } }
  function list() { return entries.slice().reverse().map(clone); }
  function post(input) {
    let entry;
    try {
      if (input?.role !== 'alumni') return refuse('role');
      const at = now();
      if (!parseKhoa(input.khoa, { nowMs: at })) return refuse('khoa');
      if (!today(at)) return refuse('invalid');
      if (counter.count >= 1) return refuse('daily');
      if (input.kind === 'free') {
        const verdict = checkBoardText(input.text, { freeSay: input.freeSay, schoolNames: TPL.schoolNames });
        if (!verdict.ok) return { ok: false, reason: verdict.reasons[0], reasons: verdict.reasons.slice() };
      }
      let id;
      do { id = 'wall-' + at.toString(36) + '-' + (++serial).toString(36); } while (entries.some(e => e.id === id));
      entry = checked(input, at, id);
      if (!entry) return refuse('invalid');
    } catch { return refuse('invalid'); }
    entries.push(entry); entries.sort((a, b) => a.at - b.at); entries = entries.slice(-capacity); counter.count++;
    let persisted = false;
    if (writable) {
      try { backing.setItem(key, JSON.stringify({ version: 1, entries, counter })); persisted = true; }
      catch { writable = false; }
    }
    return { ok: true, persisted, entry: clone(entry) };
  }
  return { list, post, countToday };
}

export function groupByKhoa(entries = [], seed = []) {
  const groups = new Map();
  const ordered = entries.slice().sort((a, b) => (b?.at ?? 0) - (a?.at ?? 0));
  for (const entry of [...ordered, ...seed]) {
    const khoa = parseKhoa(entry?.khoa, { nowMs: Number.isFinite(entry?.at) ? Math.max(Date.now(), entry.at) : Date.now() });
    if (!khoa) continue;
    if (!groups.has(khoa.label)) groups.set(khoa.label, { ...khoa, khoa: khoa.label, marks: [] });
    groups.get(khoa.label).marks.push(entry);
  }
  return [...groups.values()].sort((a, b) => a.start - b.start || a.end - b.end);
}

function frameGeometry(THREE) {
  const parts = [[0, 3.07, 12.28, .14], [0, -3.07, 12.28, .14], [-6.07, 0, .14, 6], [6.07, 0, .14, 6]];
  const geometries = [];
  try {
    for (const [x, y, w, h] of parts) {
      const box = new THREE.BoxGeometry(w, h, .22);
      const plain = box.toNonIndexed(); box.dispose(); plain.translate(x, y, 0); geometries.push(plain);
    }
    const merged = new THREE.BufferGeometry();
    for (const key of ['position', 'normal', 'uv']) {
      const data = new Float32Array(geometries.reduce((sum, g) => sum + g.attributes[key].array.length, 0)); let offset = 0;
      for (const g of geometries) { data.set(g.attributes[key].array, offset); offset += g.attributes[key].array.length; }
      merged.setAttribute(key, new THREE.BufferAttribute(data, geometries[0].attributes[key].itemSize));
    }
    merged.computeBoundingBox(); merged.computeBoundingSphere(); return merged;
  } finally { for (const geometry of geometries) geometry.dispose(); }
}

export function mountWall({ THREE, tier, at = { x: 0, y: 0, z: 0, yaw: 0 }, panels = [], lang = 'vi' }) {
  if (!Number.isInteger(tier) || !WALL_TEX[tier]) throw TypeError('nq_wall_tier');
  if (![at.x, at.y, at.z, at.yaw ?? 0].every(Number.isFinite)) throw TypeError('nq_wall_at');
  const group = new THREE.Group(), resources = new Set(); let disposed = false;
  const own = value => { resources.add(value); return value; };
  try {
    const [w, h] = WALL_TEX[tier], canvas = globalThis.document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d'); if (!ctx) throw Error('nq_wall_canvas');
    drawWall(ctx, { w, h, panels, lang, tier });
    const texture = own(new THREE.CanvasTexture(canvas)); texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false; texture.minFilter = THREE.LinearFilter; texture.magFilter = THREE.LinearFilter;
    const face = new THREE.Mesh(own(new THREE.PlaneGeometry(12, 6)), own(new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })));
    face.position.z = .12;
    const frame = new THREE.Mesh(own(frameGeometry(THREE)), own(new THREE.MeshBasicMaterial({ color: '#8a593b', toneMapped: false })));
    group.add(face, frame); group.position.set(at.x, at.y, at.z); group.rotation.y = (at.yaw ?? 0) * Math.PI / 180; group.updateMatrixWorld(true);
    return { group,
      update(next) { if (disposed) return; drawWall(ctx, { w, h, panels: next, lang, tier }); texture.needsUpdate = true; },
      dispose() { if (disposed) return; disposed = true; group.removeFromParent(); group.clear(); for (const resource of resources) resource.dispose(); resources.clear(); canvas.width = 0; canvas.height = 0; texture.image = null; }
    };
  } catch (error) { group.clear(); for (const resource of resources) resource.dispose(); throw error; }
}
