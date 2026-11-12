#!/usr/bin/env node
// npcm-body/1: deterministic, offline Blender CPU -> gltfpack -> strict validator.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';
import { JOINTS, SOCKET_DEFAULTS, CAPS, inspectGLB, encodeGLB, bindReceipt, glbTextures, imageInfo, sha256, validateBody } from './validate.mjs';
import { extractRest, writeJson } from './feasibility/glb.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');

// Direct child handles only. On the shared Mac, check live parent + cwd before
// every signal; never kill a process group or discover victims by command text.
export function stopOwnedChild(child, signal, cwd = root) {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return false;
  if (process.platform === 'darwin') {
    try {
      const parent = Number(execFileSync('ps', ['-p', String(child.pid), '-o', 'ppid='], { encoding: 'utf8', timeout: 3000 }));
      const rows = execFileSync('/usr/sbin/lsof', ['-a', '-p', String(child.pid), '-d', 'cwd', '-Fn'], { encoding: 'utf8', timeout: 3000 });
      const actual = rows.split('\n').find(r => r.startsWith('n'))?.slice(1);
      if (parent !== process.pid || !actual || fs.realpathSync(actual) !== fs.realpathSync(cwd)) return false;
    } catch { return false; }
  }
  return child.kill(signal);
}
function compactNodes(g) {
  for (const node of g.nodes ?? []) {
    for (const key of ['translation', 'rotation', 'scale', 'matrix']) if (node[key]) node[key] = node[key].map(x => Math.round(x * 1e7) / 1e7);
    for (const [key, values] of [['translation', [0, 0, 0]], ['rotation', [0, 0, 0, 1]], ['scale', [1, 1, 1]]])
      if (node[key]?.every((x, i) => Math.abs(x - values[i]) <= 1e-7)) delete node[key];
  }
  // Optional glTF defaults add no information, particularly in the 24 KB L1.
  for (const a of g.accessors ?? []) if (a.byteOffset === 0) delete a.byteOffset;
  for (const v of g.bufferViews ?? []) { if (v.byteOffset === 0) delete v.byteOffset; delete v.target; }
  for (const s of g.skins ?? []) delete s.name;
  for (const m of g.meshes ?? []) delete m.name;
}
export function runCpuCommand(command, args, { timeout, log }) {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(log), child = spawn(command, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    let timedOut = false, interrupted = false, force;
    const kill = signal => { try { stopOwnedChild(child, signal); } catch {} };
    const timer = setTimeout(() => { timedOut = true; kill('SIGTERM'); force = setTimeout(() => kill('SIGKILL'), 2000); }, timeout);
    const stop = () => { interrupted = true; kill('SIGTERM'); force ??= setTimeout(() => kill('SIGKILL'), 1000); };
    process.once('SIGTERM', stop); process.once('SIGINT', stop);
    child.stdout.on('data', b => { output.write(b); process.stdout.write(b); });
    child.stderr.on('data', b => { output.write(b); process.stderr.write(b); });
    child.once('error', e => { clearTimeout(timer); clearTimeout(force); output.end(); process.removeListener('SIGTERM', stop); process.removeListener('SIGINT', stop); reject(e); });
    child.once('close', (code, signal) => {
      clearTimeout(timer); clearTimeout(force); process.removeListener('SIGTERM', stop); process.removeListener('SIGINT', stop);
      output.end(`\nEXIT ${code} SIGNAL ${signal ?? ''}\n`, () => {
        if (timedOut || interrupted || signal || code) reject(Error(`${path.basename(command)} ${timedOut ? 'deadline exceeded' : interrupted ? 'interrupted' : 'exit ' + code}`)); else resolve();
      });
    });
  });
}

export async function buildBody({ rigged, id, sex, height, out, blender = process.env.BLENDER_PATH,
  gltfpack = path.join(os.homedir(), '.local/bin/gltfpack'), timeoutMs = 2850000 } = {}) {
  if (!/^[a-z][a-z0-9_]{0,63}$/.test(id ?? '') || !['M', 'F'].includes(sex) || !Number.isFinite(height) || height <= 0 || !rigged || !out)
    throw Error('build requires --rigged <glb> --id <id> --sex M|F --height <m> --out <dir>');
  if (!blender) throw Error('BLENDER_PATH is required');
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw Error('positive build deadline required');
  const start = Date.now(), remaining = () => { const n = timeoutMs - (Date.now() - start); if (n <= 0) throw Error('build deadline exceeded'); return n; };
  rigged = path.resolve(rigged); out = path.resolve(out);
  const source = inspectGLB(rigged), rest = extractRest(source), g = source.json;
  if ((g.images ?? []).some(image => image.uri !== undefined || !Number.isInteger(image.bufferView)))
    throw Error('source images must be embedded bufferViews for offline export');
  if (g.skins?.length !== 1 || g.skins[0].joints.length !== 24 || !JOINTS.every(name => g.skins[0].joints.some(i => g.nodes[i].name === name)))
    throw Error('source must have the 24 canonical joints');
  const decision = JSON.parse(fs.readFileSync(path.join(here, '../../docs/npcm/NPCM0_DECISION.json'), 'utf8'));
  for (const level of [12000, 6000, 1500]) if (decision.skinnedDecimate?.[level]?.ok !== true)
    throw Error('NPCM0 skinnedDecimate ' + level + ' is not approved: ' + JSON.stringify(decision.skinnedDecimate?.[level]));
  fs.mkdirSync(out, { recursive: true });
  const dest = path.join(out, id);
  if (fs.existsSync(dest)) throw Error('body output already exists: ' + dest);
  const work = fs.mkdtempSync(path.join(out, '.npcm-' + id + '-'));
  writeJson(path.join(work, 'request.json'), { joints: JOINTS, sockets: SOCKET_DEFAULTS, sex });
  await runCpuCommand(blender, ['--background', '--factory-startup', '--disable-autoexec', '--threads', '4', '--python-exit-code', '1', '--python', path.join(here, 'export.py'), '--',
    '--rigged', rigged, '--out', work, '--request', path.join(work, 'request.json')], { timeout: remaining(), log: path.join(work, 'blender.log') });
  const report = JSON.parse(fs.readFileSync(path.join(work, 'export.json'), 'utf8'));
  if (report.complete !== true) throw Error('Blender export is incomplete');
  const crown = report.crown, ratio = height / crown, heightM = ratio < .9 || ratio > 1.06 ? Math.round(crown * 100) / 100 : height;
  const manifest = { schema: 'npcm-body/1', id, sex, heightM, crown, joints: [...JOINTS],
    restWorld: { quaternions: JOINTS.map(name => rest.joints[name].worldQuaternion), hipsY: rest.joints.Hips.worldPosition[1] },
    bind: bindReceipt(source), sockets: report.sockets, tint: report.tint, files: {},
    sourceSha256: sha256(source.bytes),
    measurements: { socketSpace: 'source joint local; includes ancestor scale; apply joint world matrix to recover metres',
      socketMethods: report.socketMethods, tintMethod: report.tintMethod, tintSamples: report.tintSamples, tiles: report.tiles, levels: report.levels,
      baseDownscale: report.baseDownscale, normalEncoding: report.normalEncoding },
    tools: { blender: report.blender, gltfpackVersion: '1.3', seed: report.seed, noSkinRebind: true, cpuOnly: true,
      decimation: 'NPCM0 independent COLLAPSE; 1e-7 local weld; split nonmanifold edges; top four weights renormalized',
      gltfpack: ['-cc', '-ce', 'ext', '-kn', '-km', '-ke', '-kv', '-vp', '14', '-vtf', '-vn', '8'],
      gltfpackT2: ['-vp', '11', '-vn', '6'], gltfpackL1: ['-vp', '10', '-vn', '6'] },
    heightOverride: heightM === height ? null : { requestedM: height, usedM: heightM, ratio, reason: 'requested height outside rig .9..1.06 clamp; use crown rounded to 1cm' } };
  const stage = path.join(work, 'body'); fs.mkdirSync(stage);
  for (const key of Object.keys(CAPS)) {
    const raw = path.join(work, key + '.raw.glb'), packed = path.join(work, key + '.packed.glb');
    const args = ['-i', raw, '-o', packed, ...manifest.tools.gltfpack,
      ...(key === 'l1' ? manifest.tools.gltfpackL1 : key === 'hero_t2' ? manifest.tools.gltfpackT2 : []), ...(CAPS[key].normal ? ['-gt'] : [])];
    await runCpuCommand(gltfpack, args, { timeout: Math.min(120000, remaining()), log: path.join(work, key + '.gltfpack.log') });
    const model = inspectGLB(packed);
    const level = key === 'l1' ? 1500 : key === 'l0' || key === 'hero_lite' ? 6000 : 12000;
    // -ke is required, but some gltfpack writers omit primitive extras. Patch
    // JSON only, after compression, preserving every byte of meshopt payload.
    for (const mesh of model.json.meshes) for (const p of mesh.primitives) p.extras = { ...p.extras, npc5Crown: report.levels[level].crown };
    for (const material of model.json.materials ?? []) { material.pbrMetallicRoughness.roughnessFactor = .8; material.pbrMetallicRoughness.metallicFactor = 0; }
    compactNodes(model.json);
    const bytes = encodeGLB(model.json, model.bin), file = path.join(stage, key + '.glb');
    fs.writeFileSync(file, bytes);
    const finalModel = inspectGLB(bytes), tris = finalModel.json.meshes.reduce((n, mesh) => n + mesh.primitives.reduce((n, p) => n + finalModel.json.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0), 0);
    manifest.files[key] = { path: key + '.glb', bytes: bytes.length, sha256: sha256(bytes), tris, textures: glbTextures(finalModel) };
  }
  for (const key of ['tile256', 'tile128']) {
    const bytes = fs.readFileSync(path.join(work, key + '.jpg')); fs.writeFileSync(path.join(stage, key + '.jpg'), bytes);
    manifest.files[key] = { path: key + '.jpg', bytes: bytes.length, sha256: sha256(bytes), textures: [imageInfo(bytes)] };
  }
  writeJson(path.join(stage, 'manifest.json'), manifest);
  const result = validateBody(stage, { strict: true }); writeJson(path.join(work, 'validation.json'), result);
  console.log(JSON.stringify({ id, output: dest, work, heightOverride: manifest.heightOverride, ...result }, null, 2));
  if (!result.ok) throw Error('strict body validation failed; see ' + path.join(work, 'validation.json'));
  fs.renameSync(stage, dest);
  return manifest;
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (command !== 'build' || args.length % 2) throw Error('usage: build.mjs build --rigged <glb> --id <id> --sex M|F --height <m> --out <dir>');
  const options = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i].slice(2); if (!['rigged', 'id', 'sex', 'height', 'out'].includes(key)) throw Error('unknown option ' + args[i]); options[key] = args[i + 1];
  }
  options.height = Number(options.height); await buildBody(options);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { await main(); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
