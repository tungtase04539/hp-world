import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { CITYX_TILE as TILE, CITYX_BOUNDS, cityxKey, cityxInBounds } from '../../js/cityx_policy.js';

export const LON0 = 106.68182;
export const LAT0 = 20.85750;
export const UX = 111320 * Math.cos(LAT0 * Math.PI / 180);
export const UZ = 110574;
export const R = Object.freeze({ CORE:1600, BAND:1750, ALLEY:1760, ROAD:1850, AB:6000, OUTER:10000 });
export { TILE, CITYX_BOUNDS, cityxKey, cityxInBounds };
export const sectorKey = cityxKey;
export const toXZ = (lon, lat) => [(lon - LON0) * UX, -(lat - LAT0) * UZ];
export const toGeo = (x, z) => ({ lon: LON0 + x / UX, lat: LAT0 - z / UZ });
export const round1 = v => Math.round(v * 10) / 10;
export const roundPts = pts => pts.map(p => [round1(p[0]), round1(p[1])]);
export const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
export const lf = b => Buffer.from(b).toString('utf8').replaceAll('\r\n','\n');
export function canonical(value) { return JSON.stringify(value) + '\n'; }
export function writeJSON(file, value) {
  const b = Buffer.from(canonical(value)); fs.mkdirSync(path.dirname(file), { recursive:true }); fs.writeFileSync(file, b); return sha256(b);
}
export function writeGz(file, valueOrBytes) {
  const raw = Buffer.isBuffer(valueOrBytes) || valueOrBytes instanceof Uint8Array ? Buffer.from(valueOrBytes) : Buffer.from(canonical(valueOrBytes));
  fs.mkdirSync(path.dirname(file), { recursive:true }); fs.writeFileSync(file, zlib.gzipSync(raw, { level:9, mtime:0 })); return sha256(raw);
}
export function contentBytes(file) {
  const b = fs.readFileSync(file);
  if (file.toLowerCase().endsWith('.gz')) return zlib.gunzipSync(b);
  if (file.toLowerCase().endsWith('.bin')) return b;
  return Buffer.from(b.toString('utf8').replaceAll('\r\n','\n'));
}
export const contentSha = file => sha256(contentBytes(file));
export function readJSONFile(file) { return JSON.parse(contentBytes(file).toString('utf8')); }
function mergePart(a, b) {
  if (Array.isArray(a) && Array.isArray(b)) return a.concat(b);
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const out = { ...a };
    for (const k of Object.keys(b)) {
      if (!(k in out)) out[k] = b[k];
      else if (Array.isArray(out[k]) && Array.isArray(b[k])) out[k] = out[k].concat(b[k]);
      else if (out[k] && typeof out[k] === 'object' && b[k] && typeof b[k] === 'object') out[k] = mergePart(out[k], b[k]);
      else out[k] = b[k];
    }
    if (Array.isArray(out.nodes)) { const m = new Map(); for (const n of out.nodes) m.set(String(n.id), n); out.nodes = [...m.values()]; }
    return out;
  }
  return b;
}
export function readRing(dir, logical) {
  const manifestPath = path.join(dir, 'MANIFEST.json');
  let entries = [];
  if (fs.existsSync(manifestPath)) {
    const m = JSON.parse(fs.readFileSync(manifestPath));
    entries = (m.files || []).filter(e => e.logical === logical);
  }
  if (!entries.length) {
    for (const ext of ['.json','.json.gz','.bin','.bin.gz']) {
      if(fs.existsSync(path.join(dir,logical+ext))){entries=[{path:logical+ext,part:null,location:'repo'}];break;}
    }
  }
  if (!entries.length) throw new Error(`ring logical file missing: ${logical}`);
  let result;
  for (const e of entries) {
    const root=e.location==='bundle'?process.env.R0A_BUNDLE:dir;
    if(!root)throw new Error(`ring bundle unavailable for ${logical}: set R0A_BUNDLE`);
    const p=path.join(root,e.path),binary=/\.bin(?:\.gz)?$/i.test(e.path);
    const v=binary?contentBytes(p):readJSONFile(p);
    result=result===undefined?v:binary?Buffer.concat([result,v]):mergePart(result,v);
  }
  return result;
}
export function area2(ring) { let a=0; for(let i=0;i<ring.length;i++){const q=ring[i],n=ring[(i+1)%ring.length];a+=q[0]*n[1]-n[0]*q[1];} return a/2; }
export const absArea = ring => Math.abs(area2(ring));
export const dist = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
export const lineLength = pts => { let n=0; for(let i=1;i<pts.length;i++) n+=dist(pts[i-1],pts[i]); return n; };
