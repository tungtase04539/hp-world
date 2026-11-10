#!/usr/bin/env node
// NK1d input gate. This is a preflight, not an asset-completion attestation.
// Imports perform no IO, tool launch, network request or GPU acquisition.
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { authoredStates, safePath } from './check_kit.mjs';
import { auditBody, parseBody } from './build_host.mjs';

export const PILOT_ROWS = Object.freeze([
  Object.freeze({ n: 5, id: 'coba' }), Object.freeze({ n: 8, id: 'tour_minh' }),
  Object.freeze({ n: 14, id: 'dieu_bt' }), Object.freeze({ n: 37, id: 'captain' }),
  Object.freeze({ n: 46, id: 'hue_nhanghi' }), Object.freeze({ n: 51, id: 'sau_bien3' }),
]);

// Minimum witness already established by NK1b; removing it is necessary but
// does not prove complete scalp quality, skin coverage or garment fit.
export const FEMALE_HAIR_WITNESS = Object.freeze({
  sourceSha256: '09249d7d3b5aa0217b463502075d81e42f8d1b3b2fd0ca98cfc6001127214cfb',
  sourceTriangle: 19733, vertices: Object.freeze([3111, 2533, 2537]),
});
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const requireValue = (condition, message) => { if (!condition) throw new Error(message); };

/** Preserve complete authored records; identity joins are by row, never name. */
export function planPilot({ kit, looks, contract }) {
  requireValue(contract?.schema === 'npc5-source/1', 'STALL npc5-source/1');
  requireValue(Array.isArray(looks?.npcs) && Array.isArray(kit?.hair), 'D4_INPUT_SHAPE');
  requireValue(contract.sockets?.length === 12 && new Set(contract.sockets.map(s => s.id)).size === 12,
    'D4_TWELVE_SOCKETS');
  const selected = PILOT_ROWS.map(({ n, id }) => {
    const rows = looks.npcs.filter(l => l.n === n);
    requireValue(rows.length === 1 && rows[0].id === id, `PILOT_ROW_ID: ${n}/${id}`);
    const look = rows[0], binding = contract.bindings?.find(b => b.row === n);
    requireValue(binding?.d4Id === id && binding.sex === look.sex && binding.zone === look.zone,
      `PILOT_BINDING: ${id}`);
    requireValue(contract.recognition?.find(r => r.row === n)?.authoredSignature === look.signature,
      `PILOT_SIGNATURE: ${id}`);
    const states = authoredStates(look, kit);
    requireValue(same(binding.authoredStates, states.map(s => s.key)), `PILOT_STATES: ${id}`);
    const tables = { face: 'faces', garment: 'garments', classB: 'garments', footwear: 'foot',
      hair: 'hair', overlay: 'overlays', headwear: 'head', faceAccessory: 'faceAcc', prop: 'props' };
    for (const state of states) for (const part of state.parts) {
      if (part.kind === 'body' || part.designId === 'helmet') continue;
      requireValue(kit[tables[part.kind]]?.some(p => p.id === part.designId),
        `PILOT_UNRESOLVED_PART: ${id}/${part.kind}/${part.designId}`);
    }
    requireValue(kit.faces.find(f => f.id === look.face)?.sex === look.sex ||
      look.face.startsWith(look.sex === 'F' ? 'FF' : 'FM'), `PILOT_FACE_SEX: ${id}`);
    requireValue(kit.hair.find(h => h.id === look.hair)?.sex === look.sex, `PILOT_HAIR_SEX: ${id}`);
    const props = [...new Set(states.flatMap(s => s.parts.filter(p => p.kind === 'prop').map(p => p.designId)))];
    const propBindings = props.map(prop => {
      const p = contract.propBindings?.find(p => p.id === prop);
      requireValue(p?.sockets?.length && p.sockets.every(s => contract.sockets.some(t => t.id === s)),
        `PILOT_PROP_SOCKET: ${prop}`);
      requireValue(!p.twoHanded || p.secondGrip === 'grip_L' && p.sockets.includes('S_RH') && p.sockets.includes('S_LH'),
        `PILOT_SECOND_GRIP: ${prop}`);
      return structuredClone(p);
    });
    return { look: structuredClone(look), canonicalId: binding.canonicalId, states, propBindings };
  });
  const work = selected.map(s => s.states.find(s => s.key === 'WORK').parts);
  requireValue(new Set(work.map(p => JSON.stringify(p))).size === 6, 'PILOT_DUPLICATED_INVENTORY');
  requireValue(work.filter(p => p.some(p => p.kind === 'classB')).length === 2 &&
    work.some(p => p.some(p => p.kind === 'classB' && p.designId === 'G13')) &&
    work.some(p => p.some(p => p.kind === 'classB' && p.designId === 'G15')), 'PILOT_BOTH_CLASS_B');
  return { schema: 'npc5-pilot-plan/1', scope: 'authored source plan only; no emitted assets or visual evidence',
    sockets: structuredClone(contract.sockets), selected };
}

/** Inspect actual rendered triangles, including winding changes and reindexing.
 * witness is injectable for tiny hermetic GLBs; the host always uses the pin.
 */
export function remainingHair(sourceBytes, bodyBytes, witness = FEMALE_HAIR_WITNESS) {
  requireValue(sha(sourceBytes) === witness.sourceSha256, 'HAIR_WITNESS_SOURCE_HASH');
  const source = parseBody(sourceBytes), body = parseBody(bodyBytes);
  const sp = source.json.meshes[0].primitives[0], si = source.data(sp.indices).values;
  const at = witness.sourceTriangle * 3;
  requireValue(Number.isSafeInteger(witness.sourceTriangle) && at >= 0 && at + 3 <= si.length &&
    same([...si.subarray(at, at + 3)], witness.vertices), 'HAIR_WITNESS_SOURCE_TOPOLOGY');
  const key = witness.vertices.slice().sort((a, b) => a - b).join(','), matches = [];
  for (const [mi, mesh] of body.json.meshes.entries()) for (const [pi, primitive] of mesh.primitives.entries()) {
    if (primitive.attributes._NPC5_SOURCE === undefined) continue;
    requireValue((primitive.mode ?? 4) === 4 && primitive.indices !== undefined, 'HAIR_TRIANGLE_LAYOUT');
    const mapping = body.data(primitive.attributes._NPC5_SOURCE), ids = body.data(primitive.indices).values;
    const count = body.data(primitive.attributes.POSITION).a.count;
    requireValue(mapping.width === 1 && mapping.a.count === count && mapping.values.every(v =>
      Number.isSafeInteger(v) && v >= 0 && v < source.data(sp.attributes.POSITION).a.count), 'HAIR_SOURCE_MAP');
    requireValue(ids.length % 3 === 0 && ids.every(i => Number.isSafeInteger(i) && i >= 0 && i < count), 'HAIR_TRIANGLE_INDICES');
    for (let i = 0; i < ids.length; i += 3) {
      const mapped = [...ids.subarray(i, i + 3)].map(v => mapping.values[v]).sort((a, b) => a - b).join(',');
      if (mapped === key) matches.push({ mesh: mi, primitive: pi, triangle: i / 3, sourceTriangle: witness.sourceTriangle });
    }
  }
  requireValue(body.json.meshes.some(m => m.primitives.some(p => p.attributes._NPC5_SOURCE !== undefined)), 'HAIR_SOURCE_MAP_MISSING');
  return matches;
}

function verifyFile(entry, files) {
  requireValue(safePath(entry?.path) && Number.isSafeInteger(entry.bytes) && entry.bytes > 0 &&
    /^[a-f0-9]{64}$/.test(entry.sha256 ?? ''), 'UPSTREAM_FILE_ENTRY');
  const bytes = files.get(entry.path);
  requireValue(bytes instanceof Uint8Array && bytes.length === entry.bytes && sha(bytes) === entry.sha256,
    `UPSTREAM_HASH: ${entry.path}`);
  return bytes;
}

/** Structural body audit and the minimum known visual witness remain separate. */
export function auditPilotBodies({ manifest, files, sources }) {
  requireValue(manifest?.schema === 'npc5-bundle/1' && manifest.family === 'body', 'UPSTREAM_BODY_SCHEMA');
  requireValue(manifest.parts?.length === 4 && Array.isArray(manifest.textures), 'UPSTREAM_BODY_TWINS');
  const expected = new Set(['M/full', 'M/lite', 'F/full', 'F/lite']);
  for (const part of manifest.parts) requireValue(expected.delete(`${part.sex}/${part.variant}`) &&
    part.lod === 'hero', 'UPSTREAM_BODY_TWINS');
  for (const texture of manifest.textures) verifyFile(texture.file, files);
  const records = [], blockers = [];
  for (const part of manifest.parts) {
    const body = verifyFile(part.file, files), audit = JSON.parse(Buffer.from(verifyFile(part.audit, files)).toString());
    const source = sources[part.sex]; requireValue(source instanceof Uint8Array, `UPSTREAM_SOURCE: ${part.sex}`);
    const structure = auditBody({ source, body, audit });
    const hair = part.sex === 'F' ? remainingHair(source, body) : [];
    records.push({ id: part.id, file: part.file, structure, remainingHair: hair });
    if (hair.length) blockers.push({ code: 'NK1B_VISIBLE_HAIR', partId: part.id,
      contract: 'NK1b verified v2 body outputs', sourceTriangle: FEMALE_HAIR_WITNESS.sourceTriangle,
      detail: 'Pinned visible female hair card is still rendered; body is not accepted for pilot ingestion.' });
  }
  return { ok: blockers.length === 0, scope: 'structural audit plus minimum hair witness; not complete scalp acceptance',
    records, blockers };
}

/** Read host inputs only when explicitly called. All evidence uses relative pins. */
export async function preflightPilot(options, adapters = {}) {
  const fs = adapters.fs ?? await import('node:fs/promises');
  const path = adapters.path ?? await import('node:path');
  const repo = options.repo ?? fileURLToPath(new URL('../../', import.meta.url));
  const read = adapters.read ?? (p => fs.readFile(p));
  requireValue(options.sources && options.d4 && options.upstream, 'PILOT_INPUT_OPTIONS');
  const contract = JSON.parse(await read(path.join(repo, 'content/v2/npc5/source_contract.json')));
  const bodyContract = JSON.parse(await read(path.join(repo, 'content/v2/npc5/body_contract.json')));
  requireValue(contract.schema === 'npc5-source/1' && bodyContract.schema === 'npc5-body/2', 'STALL NPC5 source/body schema');
  const inputs = [], sourceFiles = new Map();
  for (const pin of contract.sources) {
    requireValue(pin.path.startsWith('D4/') && safePath(pin.path), 'D4_SOURCE_PATH');
    const bytes = await read(path.join(options.d4, pin.path.slice(3)));
    requireValue(bytes.length === pin.bytes && sha(bytes) === pin.sha256, `D4_HASH: ${pin.path}`);
    sourceFiles.set(pin.path, bytes); inputs.push({ path: pin.path, bytes: bytes.length, sha256: sha(bytes) });
  }
  const sources = {};
  for (const pin of bodyContract.sources) {
    requireValue(safePath(pin.path), 'N1_SOURCE_PATH');
    const bytes = await read(path.join(options.sources, pin.path));
    requireValue(sha(bytes) === pin.sha256, `N1_HASH: ${pin.path}`);
    if (pin.path === 'assets/N1_Nam.glb') sources.M = bytes;
    if (pin.path === 'assets/N1_Nu.glb') sources.F = bytes;
    inputs.push({ path: `n1/${pin.path}`, bytes: bytes.length, sha256: sha(bytes) });
  }
  const plan = planPilot({ kit: JSON.parse(sourceFiles.get('D4/data/kit.json')),
    looks: JSON.parse(sourceFiles.get('D4/data/looks.json')), contract });
  const manifestBytes = await read(path.join(options.upstream, 'MANIFEST.json'));
  const manifest = JSON.parse(manifestBytes), files = new Map();
  requireValue(Array.isArray(manifest.parts) && Array.isArray(manifest.textures), 'UPSTREAM_MANIFEST_SHAPE');
  for (const entry of [...manifest.parts.flatMap(p => [p.file, p.audit]), ...manifest.textures.map(t => t.file)]) {
    requireValue(safePath(entry?.path), 'UPSTREAM_FILE_PATH');
    if (!files.has(entry.path)) files.set(entry.path, await read(path.join(options.upstream, entry.path)));
  }
  const bodyInputs = auditPilotBodies({ manifest, files, sources });
  return { schema: 'npc5-pilot-preflight/1', ok: bodyInputs.ok, status: bodyInputs.ok ? 'preflight-only' : 'blocked',
    ownerLook: 'pending', scope: 'input gate only; no asset build, masks, studio capture or agent look validation',
    inputs, upstreamManifestSha256: sha(manifestBytes), plan, bodyInputs };
}

export function parseArgs(args) {
  const options = {};
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    requireValue(['--build', '--preflight', '--capture', '--sources', '--d4', '--upstream', '--out'].includes(key) &&
      !Object.hasOwn(options, key.slice(2)), `PILOT_CLI_OPTION: ${key}`);
    if (['--build', '--preflight'].includes(key)) options[key.slice(2)] = true;
    else { requireValue(args[i + 1] && !args[i + 1].startsWith('--'), `PILOT_CLI_VALUE: ${key}`); options[key.slice(2)] = args[++i]; }
  }
  requireValue([options.build, options.preflight, options.capture].filter(Boolean).length === 1 && options.out &&
    (options.capture || options.sources && options.d4 && options.upstream), 'Usage: --preflight|--build --sources <root> --d4 <root> --upstream <root> --out <new-dir> | --capture <pilot-dir> --out <new-dir>');
  return options;
}

export async function runPilot(options, adapters = {}) {
  // Refuse a capture request before any browser/GPU launch. This partial job
  // deliberately supplies no studio or placeholder render of the rejected body.
  if (options.capture) throw new Error('STALL NK1d capture: actual six-look assets and the capture studio are not available');
  const result = await preflightPilot(options, adapters);
  const fs = adapters.fs ?? await import('node:fs/promises'), path = adapters.path ?? await import('node:path');
  const out = path.resolve(options.out), repo = options.repo ?? fileURLToPath(new URL('../../', import.meta.url));
  const inside = (a, b) => { const p = path.relative(path.resolve(a), b); return p === '' || p !== '..' && !p.startsWith(`..${path.sep}`) && !path.isAbsolute(p); };
  requireValue(!inside(repo, out) && [options.sources, options.d4, options.upstream].every(p =>
    !inside(p, out) && !inside(out, path.resolve(p))), 'PILOT_OUTPUT_EXTERNAL_AND_DISJOINT');
  await fs.mkdir(out, { recursive: false });
  await fs.writeFile(path.join(out, 'PREFLIGHT.json'), JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
  requireValue(result.ok, 'STALL NK1b verified v2 body outputs: pinned visible female hair triangle 19733 remains rendered');
  requireValue(!options.build, 'STALL NK1d tools/npc5/blender/pilot.py :: actual six-look build_family exporter is not delivered');
  return result;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try { const r = await runPilot(parseArgs(process.argv.slice(2))); console.log(`NPC5_PILOT_PREFLIGHT rows=${r.plan.selected.length} status=${r.status}`); }
  catch (error) { console.error(error.stack); process.exitCode = 1; }
}
