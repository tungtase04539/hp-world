// Deterministic certification policy. No filesystem, Git, browser or network I/O.
import { createHash } from 'node:crypto';

export const CLIPS = Object.freeze(['Idle', 'Walk', 'Run', 'Wave', 'Phone', 'SitDown', 'Sit', 'Stand']);
export const JOINTS = Object.freeze(['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'Spine02', 'Spine01', 'Spine', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'neck', 'Head', 'head_end', 'headfront', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand']);
export const NQ_PATHS = Object.freeze(['hs', 'hsw', 'cn', 'le'].flatMap(key => ['male', 'female'].map(gender => `assets/n2/nq_${key}_${gender}.glb`)));
export const ALL_PATHS = Object.freeze(NQ_PATHS.flatMap(p => [p, p.replace(/^assets\//, 'assets_lite/')]));
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export function baseColourImageIndex(json) {
  const images = new Set();
  for (const mesh of json.meshes ?? []) for (const primitive of mesh.primitives ?? []) {
    const texture = json.materials?.[primitive.material ?? 0]?.pbrMetallicRoughness?.baseColorTexture?.index;
    const source = json.textures?.[texture]?.source;
    if (!Number.isInteger(source) || !json.images?.[source]) throw Error('NQOE base-colour image missing');
    images.add(source);
  }
  if (images.size !== 1) throw Error('NQOE ambiguous base-colour images');
  return [...images][0];
}
const result = (errors, facts = {}) => ({ pass: errors.length === 0, errors, ...facts });
const finite = x => typeof x === 'number' && Number.isFinite(x);
const maximum = values => values.length && values.every(finite) ? Math.max(...values) : NaN;
const median = values => { const a = values.slice().sort((a, b) => a - b), n = a.length; return n ? (a[(n - 1) >> 1] + a[n >> 1]) / 2 : NaN; };
export const quaternionDegrees = (a, b) => {
  if (!a || !b || a.length !== 4 || b.length !== 4 || !a.every(finite) || !b.every(finite)) return NaN;
  const n = Math.hypot(...a) * Math.hypot(...b);
  return n > 0 ? 2 * Math.acos(Math.min(1, Math.abs(a.reduce((s, v, i) => s + v * b[i], 0) / n))) * 180 / Math.PI : NaN;
};

export function glbFacts(input, { lite = false, oversize = false } = {}) {
  const b = Buffer.from(input), errors = [];
  if (b.length < 20 || b.toString('ascii', 0, 4) !== 'glTF' || b.readUInt32LE(4) !== 2 || b.readUInt32LE(8) !== b.length) throw Error('NQOE invalid GLB header');
  let json, bin;
  for (let at = 12; at < b.length;) {
    if (at + 8 > b.length) throw Error('NQOE truncated GLB chunk');
    const length = b.readUInt32LE(at), type = b.readUInt32LE(at + 4), end = at + 8 + length;
    if (end > b.length || length % 4) throw Error('NQOE invalid GLB chunk');
    if (type === 0x4e4f534a) { if (json) throw Error('NQOE duplicate JSON'); json = JSON.parse(b.toString('utf8', at + 8, end).trim()); }
    if (type === 0x004e4942) bin = b.subarray(at + 8, end);
    at = end;
  }
  if (!json || !bin) throw Error('NQOE missing GLB JSON/BIN');
  let triangles = 0;
  for (const mesh of json.meshes ?? []) for (const primitive of mesh.primitives ?? []) {
    if ((primitive.mode ?? 4) !== 4) errors.push('non-triangle primitive');
    const count = json.accessors?.[primitive.indices ?? primitive.attributes?.POSITION]?.count;
    if (!Number.isInteger(count) || count % 3) errors.push('invalid triangle count'); else triangles += count / 3;
  }
  const clips = (json.animations ?? []).map(a => a.name);
  if (clips.length !== 8 || new Set(clips).size !== 8 || CLIPS.some(c => !clips.includes(c))) errors.push('eight exact clips required');
  const jointSets = (json.skins ?? []).map(s => s.joints.map(i => json.nodes[i]?.name));
  if (!jointSets.length || jointSets.some(s => s.length !== 24 || new Set(s).size !== 24 || JOINTS.some(j => !s.includes(j)))) errors.push('24 NPC5 joints required');
  if (!(triangles > 0 && triangles <= (lite ? 14900 : 29900))) errors.push('triangle cap');
  const images = (json.images ?? []).map(image => {
    const v = json.bufferViews?.[image.bufferView], data = v && bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
    if (!data || data.length < 24 || data.toString('ascii', 1, 4) !== 'PNG') { errors.push('unmeasured image dimensions'); return { width: null, height: null }; }
    return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
  });
  if (!images.length || images.some(i => !i.width || !i.height || Math.max(i.width, i.height) > (lite ? 1024 : 2048))) errors.push('map cap');
  const meshopt = (json.bufferViews ?? []).some(v => v.extensions?.EXT_meshopt_compression);
  if (lite && !meshopt) errors.push('lite meshopt required');
  if (!oversize && b.length > 25 * 1048576) errors.push('OVERSIZE_NEEDED');
  return result(errors, { bytes: b.length, sha256: sha256(b), triangles, clips, jointSets, images, meshopt,
    animationSha256: sha256(Buffer.concat((json.animations ?? []).flatMap(a => a.samplers.map(s => {
      const accessor = json.accessors[s.output], view = json.bufferViews[accessor.bufferView];
      const compressed = view.extensions?.EXT_meshopt_compression;
      return bin.subarray(compressed?.byteOffset ?? view.byteOffset ?? 0, (compressed?.byteOffset ?? view.byteOffset ?? 0) + (compressed?.byteLength ?? view.byteLength));
    })))) });
}

// Ancestry is established by the dispatch authority and the verified receipt;
// deliberately do not require commit parents/history on content-only hosts.
export function pinVerdict({ manifest, manifestSha256, published, approval, rows, diff, sourcePin, assetsSha }) {
  const errors = [], expected = new Set(ALL_PATHS), files = manifest?.files ?? [];
  if (manifest?.schema !== 'hp.nqocq2-bundle/1') errors.push('manifest schema');
  if (files.length !== 16 || new Set(files.map(r => r.path)).size !== 16 || files.some(r => !expected.has(r.path))) errors.push('canonical16');
  if (manifestSha256 !== published?.manifestSha256) errors.push('manifest hash');
  if (published?.schema !== 'hp.asset-bundle-published/1' || published?.files !== 16 || published?.assetsSha !== assetsSha || manifest?.expectedParent !== published?.parent) errors.push('receipt');
  if (approval?.schema !== 'hp.owner-visual-approval/1' || approval?.tag !== 'NQOCQ2F' || approval?.decision !== 'approved' || approval?.candidateTarSha256 !== published?.tarSha256) errors.push('owner approval');
  if (manifest?.sourcePin !== sourcePin) errors.push('source pin');
  if (!Array.isArray(rows) || rows.length !== 16 || new Set(rows.map(r => r.path)).size !== 16) errors.push('16 verified blobs required');
  for (const f of files) {
    const actual = rows?.find(r => r.path === f.path);
    if (!actual || !Number.isSafeInteger(f.bytes) || f.bytes <= 0 || !/^[a-f0-9]{64}$/.test(f.sha256) || actual.bytes !== f.bytes || actual.sha256 !== f.sha256) errors.push('blob ' + f.path);
  }
  if (!Array.isArray(diff)) errors.push('storage diff missing');
  for (const d of diff ?? []) {
    const f = files.find(f => f.path === d.path);
    if (!f || !['A', 'M'].includes(d.status)) errors.push('uncertified storage row ' + d.path);
    else if (d.status === 'M' && (!f.previousSha256 || !Number.isSafeInteger(f.previousBytes) || d.previousSha256 !== f.previousSha256 || d.previousBytes !== f.previousBytes)) errors.push('uncertified previous blob ' + d.path);
  }
  return result(errors, { assetsSha, sourcePin, certified: files.length });
}

const BUDGETS = Object.freeze({ T1: { gpuMem: 300, calls: 180, tris: 1e6, memDelta: 18, triDelta: 6400, frameRatio: 1.08 }, T2M: { gpuMem: 450, calls: 260, tris: 1.8e6, memDelta: 70, triDelta: 12000, frameRatio: 1.08 }, T3: { gpuMem: 1536, calls: 650, tris: 6e6, memDelta: 70, triDelta: 12000, frameRatio: 1.05 } });
export function perfVerdict(rows, profile, { pairs = 5, views = ['square', 'yard', 'far'] } = {}) {
  const budget = BUDGETS[profile]; if (!budget) throw Error('NQOE unknown profile');
  const errors = [], comparisons = [], groups = new Map();
  for (const r of rows) {
    if (r.hostLoad !== undefined && (!finite(r.hostLoad) || !finite(r.ncpu) || r.ncpu <= 0 || r.hostLoad > 1.5 * r.ncpu)) errors.push('host load ' + r.view + '/' + r.pair + '/' + r.order);
    if (r.profile !== profile || r.tier !== ({ T1: 1, T2M: 2, T3: 3 })[profile] || !r.gpu || r.gpu !== rows[0].gpu || !/Apple/.test(r.gpu) || /swiftshader|llvmpipe|software/i.test(r.gpu) || !Number.isInteger(r.frames) || r.frames < 60 || r.errors !== 0 || ![r.gpuMem, r.calls, r.tris, r.programs, r.frame_p95].every(x => finite(x) && x >= 0) || r.frame_p95 === 0 || !Number.isInteger(r.extraTemplates) || r.extraTemplates < 0 || r.extraTemplates > 8) errors.push('invalid measurement ' + r.view + '/' + r.pair + '/' + r.order);
    const key = r.view + '/' + r.pair;
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push(r);
  }
  for (const view of views) for (let pair = 0; pair < pairs; pair++) {
    const group = (groups.get(view + '/' + pair) ?? []).slice().sort((a, b) => a.order - b.order);
    if (group.length !== 4 || group.some((r, i) => r.order !== i || r.side !== 'ABBA'[i])) { errors.push('incomplete ABBA ' + view + '/' + pair); continue; }
    const a = group.filter(r => r.side === 'A'), b = group.filter(r => r.side === 'B'), c = { view, pair, inherited: [], delta: {} };
    for (const metric of ['gpuMem', 'calls', 'tris']) {
      const before = median(a.map(r => r[metric])), after = median(b.map(r => r[metric])); c.delta[metric] = after - before;
      if (before > budget[metric]) {
        c.inherited.push(metric);
        const limit = metric === 'gpuMem' ? budget.memDelta * Math.min(...b.map(r => r.extraTemplates)) : metric === 'calls' ? 16 : budget.triDelta;
        c.delta[metric + 'Limit'] = limit;
      }
    }
    c.delta.programs = median(b.map(r => r.programs)) - median(a.map(r => r.programs));
    c.frameRatio = median(b.map(r => r.frame_p95)) / median(a.map(r => r.frame_p95));
    comparisons.push(c);
  }
  if (rows.length !== views.length * pairs * 4 || groups.size !== views.length * pairs) errors.push('unexpected ABBA coverage');
  const byView = views.map(view => {
    const a = rows.filter(r => r.view === view && r.side === 'A'), b = rows.filter(r => r.view === view && r.side === 'B'), summary = { view, inherited: [], before: {}, after: {}, delta: {} };
    for (const metric of ['gpuMem', 'calls', 'tris']) {
      const before = median(a.map(r => r[metric])), after = median(b.map(r => r[metric])); summary.before[metric] = before; summary.after[metric] = after; summary.delta[metric] = after - before;
      if (before > budget[metric]) {
        summary.inherited.push(metric);
        const limit = metric === 'gpuMem' ? budget.memDelta * Math.min(...b.map(r => r.extraTemplates)) : metric === 'calls' ? 16 : budget.triDelta;
        if (!finite(limit) || limit < 0 || after - before > limit) errors.push(`${view} inherited ${metric} delta`);
      } else if (!finite(after) || after > budget[metric]) errors.push(`${view} ${metric} budget`);
    }
    summary.delta.programs = median(b.map(r => r.programs)) - median(a.map(r => r.programs));
    if (!finite(summary.delta.programs) || summary.delta.programs > 1) errors.push(`${view} programs +1`);
    summary.frameRatio = median(comparisons.filter(c => c.view === view).map(c => c.frameRatio));
    if (!finite(summary.frameRatio) || summary.frameRatio > budget.frameRatio) errors.push(`${view} frame_p95 ratio`);
    return summary;
  });
  return result(errors, { profile, budget, comparisons, byView, aggregation: 'median paired ABBA comparisons, five independent blocks per view' });
}

export function slideVerdict(samples, clip) {
  const limit = clip === 'Walk' ? .03 : clip === 'Run' ? .04 : NaN, segments = [];
  for (const side of ['left', 'right']) {
    let start;
    for (const s of samples) {
      const p = s[side];
      if (!p || !p.every(finite) || !finite(s.floor)) return result(['missing planted-foot sample']);
      if (p[1] - s.floor <= .03) { start ??= p; segments.push(Math.hypot(p[0] - start[0], p[2] - start[2])); } else start = null;
    }
  }
  const slideM = maximum(segments); return result(finite(slideM) && finite(limit) && slideM <= limit + 1e-9 ? [] : ['plant slide'], { slideM, limit });
}
export function groundGapVerdict(gaps) { const min = gaps.length ? Math.min(...gaps) : NaN, max = maximum(gaps); return result(finite(min) && finite(max) && min >= -.02 - 1e-9 && max <= .03 + 1e-9 ? [] : ['foot ground gap'], { min, max }); }
export function loopSeamVerdict(first, last) { const angles = Object.keys(first).map(k => quaternionDegrees(first[k], last[k])), maxDegrees = maximum(angles); return result(angles.length === 24 && finite(maxDegrees) && maxDegrees <= 3 + 1e-9 ? [] : ['loop seam'], { maxDegrees }); }
export function popVerdict(frames) {
  const angles = [];
  for (let i = 1; i < frames.length; i++) if (!frames[i].crossfade && frames[i].clip === frames[i - 1].clip) {
    const dt = finite(frames[i].at) && finite(frames[i - 1].at) ? frames[i].at - frames[i - 1].at : 1000 / 60;
    for (const k of Object.keys(frames[i].quaternions ?? {})) angles.push(dt > 0 ? quaternionDegrees(frames[i - 1].quaternions?.[k], frames[i].quaternions[k]) * (1000 / 60) / dt : NaN);
  }
  const maxDegrees = maximum(angles); return result(finite(maxDegrees) && maxDegrees <= 25 + 1e-9 ? [] : ['non-crossfade pop'], { maxDegrees, unit: 'degrees per 60 Hz frame, elapsed time normalized' });
}
export function sitGapVerdict({ hips, seat, feet }) {
  const gap = hips - seat; return result(finite(gap) && gap >= -1e-9 && gap <= .03 + 1e-9 && groundGapVerdict(feet).pass ? [] : ['sit hips/feet gap'], { gap });
}
export function stretchVerdict(bind, skinned) {
  if (!bind.length || bind.length !== skinned.length || bind.some(v => !finite(v) || v <= 0) || skinned.some(v => !finite(v) || v < 0)) return result(['missing cloth edges']);
  const maxRatio = maximum(skinned.map((v, i) => v / bind[i])); return result(maxRatio <= 1.5 + 1e-9 ? [] : ['cloth stretch'], { maxRatio });
}
export function scopeVerdict({ key, gender, logoSides, tag, navyChestPixels, cap, bow, deltaE00, stripesContinuous, pocketEdges }) {
  const errors = [], student = ['hs', 'hsw'].includes(key), expected = student ? ['right_upper_sleeve'] : [];
  if (!Array.isArray(logoSides) || JSON.stringify(logoSides.slice().sort()) !== JSON.stringify(expected)) errors.push('logo scope');
  if (key === 'hs' && gender === 'female' ? tag !== 'THPT NGÔ QUYỀN' : tag !== null) errors.push('name plate');
  if (key === 'hs' && gender === 'male' && (navyChestPixels !== 0 || pocketEdges !== true)) errors.push('male chest band/pockets');
  if (cap !== (key === 'cn') || bow !== (key === 'hs' && gender === 'female')) errors.push('extras scope');
  if (key === 'hsw' && stripesContinuous !== true) errors.push('winter stripes');
  if (!finite(deltaE00) || deltaE00 > 18) errors.push('approved-concept colour');
  return result(errors);
}
export function diagDelta(before, after) {
  const old = new Set(before), added = after.filter(x => !old.has(x)); return result(added.map(x => 'new diagnostic ' + x), { added });
}
export function errorVerdict({ errors, responses, requests, tier }) {
  const nq = /(?:js|content|css)\/nq(?:\/|\b)|assets(?:_lite)?\/n2\/nq_|\bnq(?:od\d|o|2011|_)\b/i;
  const findings = errors.slice(); // openGame retains only pageerror / console.error.
  for (const r of responses) if (r.status >= 400 && nq.test(r.path)) findings.push('HTTP ' + r.status + ' ' + r.path);
  const full = requests.filter(p => /\/?assets\/n2\/nq_/.test(p));
  if (tier === 1 && full.length) findings.push('T1 full NQ requests: ' + full.length);
  return result(findings, { fullNqRequests: full.length });
}
