// ds_sightline.mjs — Đợt 6 W6-A: DeepSeek-V4.1-Flash (vision) kiểm VẬT CHẮN GẦN của game với ảnh Street View thật.
// Đầu vào: blockers.json của tools/qa/pano_blockers.mjs (tia từ mắt 2,2 m, dải giữa ±20°, vật gần nhất < 8 m) + ảnh ghép
// tools/qa/pano_pair.py (REAL | GAME cùng vị trí/hướng/FOV). Với mỗi view bị chắn (lọc theo --kinds), gửi CẢ HAI khung + sự
// kiện đo được ("game: <loại> cách ~d m ở dải giữa") và hỏi: ở ẢNH THẬT dải giữa có gì, cách bao xa, vật chắn của game có
// thật không, camera đứng ở đâu (phố/ngõ/lối có mái/trong cổng/lô trống/ven sông/cầu). Chỉ lấy THUỘC TÍNH (không lấy texture).
// Mỗi view → <out>/<view>.json; tổng hợp <out>/_index.json. Chạy tiếp được (bỏ view đã có cùng băm đề). Trần song song 48.
//
// usage: node tools/ai/ds_sightline.mjs --blockers <blockers.json> --pairs <dir> --out <dir>
//          [--kinds fab,cellKept,obj] [--ids a,b] [--thinking] [--concurrency 32] [--limit N] [--force]
// Kết quả dùng ở tools/gen_sightline.mjs → tools/pano_loop/sightline_open.json → tools/process_buildings.mjs (bước 9e).
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { chat } from './ds_min.mjs';
import { parseArgs, pool, extractJson } from './ds_lib.mjs';
import { splitPair } from './ds_pano_compare.mjs';

const PROMPT = `You inspect ONE street view position. IMAGE 1 = REAL street-level photo. IMAGE 2 = GAME render from the SAME position,
compass heading and field of view (horizontal FOV ~99 deg; grey boxes = masked UI, ignore them).
A ray probe found that in the GAME the CENTRE BAND of the frame (the middle ~40 % of the width, +-20 deg around the view
direction, at eye level 2.2 m) is blocked by an object close to the camera. You are told what it is and how far.
Judge ONLY from IMAGE 1 what really is in that centre band, then compare.

Distances: a typical shop-house front is 4-5 m wide and a storey is ~3.3 m tall; use that to estimate metres. Parked
vehicles, people, poles, trees, cables and street furniture do NOT count as "blocking structure".

Reply with ONE JSON object:
{
 "realCentre": "open" | "building_near" | "wall_or_fence_near" | "building_mid" | "covered",
     // open: the line of sight in the centre band continues > 25 m (road, lane, yard, square, water, park, vacant land)
     // building_near: a building facade / shop front fills most of the centre band within ~10 m
     // wall_or_fence_near: a solid wall, gate, metal hoarding or fence within ~10 m fills most of the centre band
     // building_mid: the nearest building or wall in the centre band is roughly 10-25 m away
     // covered: the camera stands under a roof / covered passage / arcade
 "realNearDistM": number,          // estimated distance to the nearest blocking structure in the centre band (60 if open)
 "gameBlockerInReal": "yes" | "no" | "partly",   // does REAL have a structure at about the SAME place and distance as the GAME blocker?
 "place": "open_street" | "narrow_alley" | "covered_passage" | "inside_gate_or_yard" | "vacant_lot" | "riverside" | "bridge" | "square_or_park" | "junction",
     // where the CAMERA stands (narrow_alley = lane < 4 m wide between buildings)
 "lanesInCentre": "none" | "alley" | "street",    // a lane/alley (< 5 m) or a street opening is visible in the centre band of REAL
 "realOpenGround": "none" | "vacant_lot" | "yard" | "construction" | "parking" | "water" | "park",  // open land in the centre band of REAL
 "confidence": number,             // 0..1
 "note": "max 25 words: what REAL shows in the centre band"
}
Reply with the JSON object only.`;
const HASH = crypto.createHash('sha1').update(PROMPT).digest('hex').slice(0, 10);
const ENUMS = {
  realCentre: ['open', 'building_near', 'wall_or_fence_near', 'building_mid', 'covered'],
  gameBlockerInReal: ['yes', 'no', 'partly'],
  place: ['open_street', 'narrow_alley', 'covered_passage', 'inside_gate_or_yard', 'vacant_lot', 'riverside', 'bridge', 'square_or_park', 'junction'],
  lanesInCentre: ['none', 'alley', 'street'],
  realOpenGround: ['none', 'vacant_lot', 'yard', 'construction', 'parking', 'water', 'park'],
};
export function normalize(o) {
  const r = {};
  for (const [k, vals] of Object.entries(ENUMS)) { const v = String(o[k] ?? '').trim(); if (!vals.includes(v)) throw new Error(`${k}="${v}"`); r[k] = v; }
  r.realNearDistM = Math.max(0, Math.min(60, +o.realNearDistM || 0));
  r.confidence = Math.max(0, Math.min(1, +o.confidence || 0));
  r.note = String(o.note ?? '').slice(0, 240);
  return r;
}
const KIND_TXT = (n) => {
  if (n.kind === 'fab') return `a building block (map footprint source: ${n.flags || 'unknown'})`;
  if (n.kind === 'cellKept') return 'a hand-placed building';
  if (n.kind === 'prop') return `a street prop (${n.name})`;
  if (n.kind === 'tree') return 'a tree trunk';
  return `an object "${n.name}"`;
};

async function one(v, { pairsDir, thinking }) {
  const [realUrl, gameUrl] = await splitPair(path.join(pairsDir, v.id + '.jpg'), 1.75);
  const [pano, h] = v.id.split('_h');
  const fact = `View ${pano}, compass heading ${+h} deg. GAME centre band blocked by ${KIND_TXT(v.near)} at about ${v.near.d.toFixed(1)} m ` +
    `(${Math.round(v.f8h * 100)} % of horizontal rays in the band hit something within 8 m).`;
  const messages = [{ role: 'system', content: PROMPT }, { role: 'user', content: [
    { type: 'text', text: fact }, { type: 'text', text: 'IMAGE 1 (REAL):' }, { type: 'image_url', image_url: { url: realUrl } },
    { type: 'text', text: 'IMAGE 2 (GAME):' }, { type: 'image_url', image_url: { url: gameUrl } }] }];
  let usd = 0, last;
  for (let a = 0; a < 3; a++) {
    const r = await chat({ messages, json: true, thinking, maxTokens: thinking ? 32000 : 1500, tag: `sightline:${v.id}` });
    usd += r.usd;
    try { let o; try { o = JSON.parse(r.text); } catch { o = extractJson(r.text, 'realCentre'); } return { ...normalize(o), usd }; } catch (e) { last = e; }
  }
  throw new Error(`${v.id}: JSON hỏng (${last?.message})`);
}

async function main() {
  const a = parseArgs();
  if (!a.blockers || !a.pairs || !a.out) { console.error('usage: node tools/ai/ds_sightline.mjs --blockers f --pairs dir --out dir [--kinds fab,cellKept,obj] [--ids a,b] [--thinking]'); process.exitCode = 2; return; }
  const B = JSON.parse(fs.readFileSync(a.blockers, 'utf8'));
  const kinds = String(a.kinds || 'fab,cellKept,obj').split(',');
  let views = B.views.filter((v) => v.blocked && kinds.includes(v.near.kind));
  if (a.ids) { const s = new Set(String(a.ids).split(',')); views = B.views.filter((v) => s.has(v.id) && v.near); }
  const thinking = !!a.thinking, cfg = `${HASH}|t${thinking ? 1 : 0}`;
  const outDir = path.resolve(a.out); fs.mkdirSync(outDir, { recursive: true });
  const todo = views.filter((v) => {
    if (a.force) return true;
    try { return JSON.parse(fs.readFileSync(path.join(outDir, v.id + '.json'), 'utf8')).cfg !== cfg; } catch { return true; }
  }).filter((v) => fs.existsSync(path.join(a.pairs, v.id + '.jpg')));
  if (a.limit) todo.splice(+a.limit);
  let usd = 0, done = 0; const failed = [];
  await pool(todo, Math.min(48, +(a.concurrency || 32)), async (v) => {
    try {
      const r = await one(v, { pairsDir: a.pairs, thinking });
      usd += r.usd; done++;
      fs.writeFileSync(path.join(outDir, v.id + '.json'), JSON.stringify({ id: v.id, x: v.x, z: v.z, near: v.near, f8h: v.f8h, cfg, ...r }, null, 1));
    } catch (e) { failed.push({ id: v.id, error: String(e.message || e).slice(0, 200) }); }
  });
  const idx = fs.readdirSync(outDir).filter((f) => /^pano_\d+_h\d{3}\.json$/.test(f)).map((f) => {
    const j = JSON.parse(fs.readFileSync(path.join(outDir, f), 'utf8'));
    return { id: j.id, x: j.x, z: j.z, kind: j.near.kind, name: j.near.name, b: j.near.b >= 0 ? j.near.b : j.near.fpAt, flags: j.near.flags || j.near.fpAtFlags || '',
      d: j.near.d, f8h: j.f8h, realCentre: j.realCentre, realNearDistM: j.realNearDistM, gameBlockerInReal: j.gameBlockerInReal, place: j.place,
      lanesInCentre: j.lanesInCentre, realOpenGround: j.realOpenGround, confidence: j.confidence, note: j.note };
  }).sort((p, q) => (p.id < q.id ? -1 : 1));
  fs.writeFileSync(path.join(outDir, '_index.json'), JSON.stringify({ v: 1, prompt: HASH, note: 'tools/ai/ds_sightline.mjs — DeepSeek vision: vật chắn gần của game có thật trong ảnh Street View không', views: idx }, null, 0));
  if (failed.length) fs.writeFileSync(path.join(outDir, '_failed.json'), JSON.stringify(failed, null, 1));
  console.log(JSON.stringify({ ok: !failed.length, done, failed: failed.length, usd: +usd.toFixed(4), total: idx.length, out: outDir }));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
