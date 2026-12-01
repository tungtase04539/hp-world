import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = new URL('../../', import.meta.url);
const schema = 'npcm-bodies/1';
const phase1 = ['guide', 'thao_hoa', 'coba', 'tour_minh', 'tour_nu', 'tour_hong', 'dieu_bt', 'loc_ho', 'captain', 'tour_lam', 'hue_nhanghi', 'sau_bien3'];
const levels = ['hero_t3', 'hero_t2', 'hero_lite', 'l0', 'l1', 'tile256', 'tile128'];
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const hashString = s => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
const ensure = (ok, code) => { if (!ok) throw Error(code); };
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
function sources() {
  return { looks: read(new URL('content/v2/npc_looks.json', root)).npcs,
    bindings: read(new URL('content/v2/npc5/source_contract.json', root)).bindings };
}
export function clipClass(sex, band) {
  ensure(['M', 'F'].includes(sex) && ['Y', 'A', 'M', 'E'].includes(band), 'NPCM_CLIP_CLASS');
  return sex === 'M' ? ['Y', 'A'].includes(band) ? 'm_y' : 'm_e' : ['Y', 'A'].includes(band) ? 'f_y' : 'f_me';
}
const empty = () => ({ status: 'pending-export', files: null, crown: null, sockets: null, restWorld: null, tint: null });

/** Join approved choices to D4 by row, then to canonical bindings. No art is read. */
export function build({ choices, rigged } = {}) {
  const { looks, bindings } = sources(), selected = choices?.choices ?? choices, pins = rigged?.bodies ?? rigged;
  ensure(selected && pins && Object.keys(selected).length === 12 && phase1.every(id => Object.hasOwn(selected, id)), 'NPCM_PHASE1_CHOICES');
  const bodies = looks.filter(look => phase1.includes(look.id)).sort((a, b) => a.n - b.n).map(look => {
    const binding = bindings.find(b => b.row === look.n);
    ensure(binding?.d4Id === look.id && binding.sex === look.sex, 'NPCM_BINDING');
    const rigSha256 = pins[look.id]?.sha256 ?? pins[look.id];
    ensure(hashString(rigSha256) && [1, 2, 3].includes(selected[look.id]), 'NPCM_PHASE1_PIN');
    return { id: look.id, canonicalId: binding.canonicalId, row: look.n, named: true, sex: look.sex, age: look.age,
      band: look.band, zone: binding.zone, heightM: look.heightM, clipClass: clipClass(look.sex, look.band),
      concept: { option: selected[look.id], regenerated: look.id === 'thao_hoa' }, rigSha256, ...empty() };
  });
  for (const sex of ['m', 'f']) {
    const manifest = read(new URL(`tests/npcm/fixtures/export/trial_${sex}/manifest.json`, root));
    bodies.push({ id: 'x_trial_' + sex, canonicalId: null, row: null, named: false, sex: sex.toUpperCase(), age: 24,
      band: 'Y', zone: null, heightM: manifest.heightM, clipClass: clipClass(sex.toUpperCase(), 'Y'), concept: null,
      rigSha256: manifest.sourceSha256, ...empty() });
  }
  const result = { schema, phase: 1, rule: 'One unique body per named identity; pending exports keep the existing humanoid. Trial bases are unnamed extras only.', bodies };
  check(result); return result;
}

function descriptor(file) {
  return file && typeof file.path === 'string' && file.path.length > 0 && Number.isSafeInteger(file.bytes) && file.bytes > 0 && hashString(file.sha256)
    && Array.isArray(file.textures) && file.textures.every(t => Number.isSafeInteger(t.gpuBytes) && t.gpuBytes >= 0
      && Number.isSafeInteger(t.w) && t.w > 0 && Number.isSafeInteger(t.h) && t.h > 0);
}
export function check(value) {
  ensure(value?.schema === schema && value.phase === 1 && typeof value.rule === 'string' && Array.isArray(value.bodies), 'NPCM_BODIES_SCHEMA');
  const { looks, bindings } = sources(), ids = new Set(), canonical = new Set(), rows = new Set(); let named = 0;
  ensure(value.bodies.length === 14, 'NPCM_BODY_COUNT');
  for (const body of value.bodies) {
    ensure(body && typeof body.id === 'string' && !ids.has(body.id), 'NPCM_DUPLICATE_ID'); ids.add(body.id);
    ensure(body.clipClass === clipClass(body.sex, body.band), 'NPCM_CLIP_CLASS');
    ensure(hashString(body.rigSha256) && Number.isFinite(body.heightM) && body.heightM > 0 && Number.isFinite(body.age), 'NPCM_BODY_FIELDS');
    if (body.named === true) {
      named++; const look = looks.find(l => l.n === body.row), binding = bindings.find(b => b.row === body.row);
      ensure(phase1.includes(body.id) && look?.id === body.id && binding?.d4Id === body.id && binding.canonicalId === body.canonicalId
        && binding.zone === body.zone && binding.sex === body.sex && look.sex === body.sex && look.age === body.age && look.band === body.band
        && look.heightM === body.heightM && !canonical.has(body.canonicalId) && !rows.has(body.row), 'NPCM_BINDING');
      canonical.add(body.canonicalId); rows.add(body.row);
      ensure([1, 2, 3].includes(body.concept?.option) && body.concept.regenerated === (body.id === 'thao_hoa'), 'NPCM_CONCEPT');
    } else {
      ensure(body.named === false && ['x_trial_m', 'x_trial_f'].includes(body.id) && body.canonicalId === null && body.row === null && body.zone === null, 'NPCM_EXTRA');
      const trial = read(new URL(`tests/npcm/fixtures/export/trial_${body.sex.toLowerCase()}/manifest.json`, root));
      ensure(body.id === 'x_trial_' + body.sex.toLowerCase() && body.rigSha256 === trial.sourceSha256, 'NPCM_EXTRA_PIN');
    }
    ensure(['ready', 'pending-export'].includes(body.status), 'NPCM_BODY_STATUS');
    if (body.status === 'pending-export') for (const key of ['files', 'crown', 'sockets', 'restWorld', 'tint']) ensure(body[key] === null, 'NPCM_PENDING_FIELDS');
    else {
      ensure(levels.every(level => descriptor(body.files?.[level])) && Object.values(body.files).every(descriptor)
        && levels.filter(level => !level.startsWith('tile')).every(level => Number.isSafeInteger(body.files[level].tris) && body.files[level].tris > 0)
        && body.crown > 0 && Number.isFinite(body.crown) && Array.isArray(body.sockets) && body.sockets.length === 12
        && new Set(body.sockets.map(s => s[0])).size === 12 && body.sockets.every(s => s.length === 4 && typeof s[0] === 'string' && typeof s[1] === 'string'
          && Array.isArray(s[2]) && s[2].length === 3 && s[2].every(Number.isFinite) && typeof s[3] === 'boolean')
        && body.restWorld?.hipsY > 0 && Number.isFinite(body.restWorld.hipsY) && body.restWorld.quaternions?.length === 24
        && body.restWorld.quaternions.every(q => Array.isArray(q) && q.length === 4 && q.every(Number.isFinite) && Math.abs(Math.hypot(...q) - 1) < .001)
        && ['top', 'bottom', 'skin'].every(key => /^#[a-f0-9]{6}$/i.test(body.tint?.[key])), 'NPCM_READY_FIELDS');
      if (body.sourceOverride !== undefined) ensure(hashString(body.sourceOverride), 'NPCM_SOURCE_OVERRIDE');
    }
  }
  ensure(named === 12 && phase1.every(id => ids.has(id)) && ids.has('x_trial_m') && ids.has('x_trial_f'), 'NPCM_NAMED_COUNT');
  return { schema, named, extras: value.bodies.length - named, ready: value.bodies.filter(b => b.status === 'ready').length };
}

function containedFile(directory, relative) {
  ensure(typeof relative === 'string' && relative.length > 0 && !path.isAbsolute(relative) && !relative.includes('\\')
    && !relative.split('/').some(p => p === '..' || p === '.' || !p), 'NPCM_FILE_PATH');
  const base = fs.realpathSync(directory); let file = base;
  for (const part of relative.split('/')) { file = path.join(file, part); ensure(!fs.lstatSync(file).isSymbolicLink(), 'NPCM_FILE_PATH'); }
  ensure(fs.statSync(file).isFile() && fs.realpathSync(file).startsWith(base + path.sep), 'NPCM_FILE_PATH');
  return file;
}
/** Verify the complete export before producing a new document; never mutate input. */
export function pin({ bodies, id, body, base = '', sourceSha } = {}) {
  check(bodies); const manifest = read(containedFile(body, 'manifest.json'));
  ensure(manifest.schema === 'npcm-body/1' && hashString(manifest.sourceSha256), 'NPCM_BODY_MANIFEST');
  const result = structuredClone(bodies), row = result.bodies.find(r => r.id === id);
  ensure(row, 'NPCM_BODY_UNKNOWN');
  if (sourceSha !== undefined) ensure(hashString(sourceSha) && sourceSha === manifest.sourceSha256, 'NPCM_SOURCE_OVERRIDE');
  ensure(row.rigSha256 === manifest.sourceSha256 || sourceSha === manifest.sourceSha256, 'NPCM_SOURCE_SHA');
  ensure(levels.every(level => descriptor(manifest.files?.[level])), 'NPCM_FILE_DESCRIPTOR');
  const files = {};
  for (const [level, declared] of Object.entries(manifest.files)) {
    ensure(descriptor(declared), 'NPCM_FILE_DESCRIPTOR'); const bytes = fs.readFileSync(containedFile(body, declared.path));
    ensure(bytes.length === declared.bytes, 'NPCM_FILE_BYTES'); ensure(sha(bytes) === declared.sha256, 'NPCM_FILE_HASH');
    files[level] = { ...structuredClone(declared), path: base ? base.replace(/\/+$/, '') + '/' + declared.path : declared.path };
  }
  Object.assign(row, { files, crown: manifest.crown, heightM: manifest.heightM, sockets: manifest.sockets,
    restWorld: manifest.restWorld, tint: manifest.tint, status: 'ready' });
  delete row.sourceOverride; if (sourceSha !== undefined) row.sourceOverride = sourceSha;
  check(result); return result;
}

export function main(args = process.argv.slice(2)) {
  const [command, ...rest] = args, options = {};
  if (command === 'check') { ensure(rest.length === 1, 'usage: check <file>'); console.log(JSON.stringify(check(read(rest[0])))); return; }
  for (let i = 0; i < rest.length; i += 2) { ensure(rest[i]?.startsWith('--') && rest[i + 1] !== undefined, 'NPCM_ARGUMENT'); options[rest[i].slice(2)] = rest[i + 1]; }
  let result;
  if (command === 'build') {
    ensure(options.choices && (options['rigged-sha'] || options.rigged), 'usage: build --choices <file> --rigged-sha <file> --out <file>');
    result = build({ choices: read(options.choices), rigged: read(options['rigged-sha'] || options.rigged) });
  } else if (command === 'pin') {
    ensure(options.bodies && options.id && options.body && options.base !== undefined, 'usage: pin --bodies <file> --id <id> --body <dir> --base <prefix> --out <file>');
    result = pin({ bodies: read(options.bodies), id: options.id, body: options.body, base: options.base, sourceSha: options['source-sha'] });
  } else throw Error('usage: bodies.mjs build|pin|check');
  ensure(options.out, 'NPCM_OUT_REQUIRED');
  fs.mkdirSync(path.dirname(path.resolve(options.out)), { recursive: true });
  fs.writeFileSync(options.out, JSON.stringify(result, null, 2) + '\n'); console.log(JSON.stringify(check(result)));
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
