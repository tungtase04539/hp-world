/** XB7FUFU: same N1 ROI math, full off inventories, strict glass/cloth evidence. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { analyseBench, meanColour } from './xb7_fu_compare.mjs';
import { deltaE2000 } from './xb7_compare.mjs';
import { decodePng, comparePng } from './png.mjs';

const json = file => JSON.parse(fs.readFileSync(file));
const png = file => decodePng(fs.readFileSync(file));
const programs = dir => JSON.parse(gunzipSync(fs.readFileSync(path.join(dir, 'programs.json.gz')))).programs;
export function n1LightingInputs(materials) {
  // The player group also retains an unmapped hp_humanoid fallback. Keep it in
  // raw diagnostics; map preservation applies to the source-mapped GLB input.
  const mapped = materials.filter(m => m.map);
  return mapped.length > 0 && mapped.every(m => m.type === 'MeshStandardMaterial' && m.normalMap && m.roughnessMap && m.receiveShadow === false);
}
export function analyseFollowup(root, { controls = true } = {}) {
  const result = { evidence: root, N1: [], offImages: [], offPrograms: [], offProgramControls: [], programs: [], errors: [], navy: [], framing: [] };
  const directory = (phase, flag, render) => path.join(root, phase, flag, (phase === 'base' ? 'before-' : 'new-') + render);
  const readRun = (phase, flag, render) => {
    const dir = directory(phase, flag, render), manifest = json(path.join(dir, 'manifest.json'));
    result.errors.push({ phase, flag, render, failures: manifest.failures, page: manifest.pageErrors, console: manifest.consoleErrors, requests: manifest.requestFailures, notFound: manifest.notFound });
    return { dir, manifest, capture: json(path.join(dir, 'xb7fu.json')) };
  };
  const runs = {};
  for (const phase of ['base', 'final']) for (const render of ['pc', 'phone']) {
    for (const flag of ['core', 'core,actors']) runs[`${phase}:${flag}:${render}`] = readRun(phase, flag, render);
    const core = runs[`${phase}:core:${render}`], actors = runs[`${phase}:core,actors:${render}`];
    result.programs.push({ phase, render, core: core.capture.programs, actors: actors.capture.programs, delta: actors.capture.programs - core.capture.programs });
  }
  for (const phase of ['base', 'final']) for (const name of ['noon', 'night', 'rain']) {
    const colours = {}, inputs = {};
    for (const render of ['pc', 'phone']) {
      const run = runs[`${phase}:core,actors:${render}`], record = run.capture.closeups.find(r => r.name === name);
      if (!record) throw Error(`Missing ${phase} ${render} N1 ${name}`);
      colours[render] = meanColour(png(path.join(run.dir, record.file)), record.roi);
      inputs[render] = { sourceHashes: json(path.join(run.dir, 'actor_source_hashes.json')), tier: run.manifest.tier, gpu: run.manifest.gpu, profile: run.manifest.profile, roi: record.roi, materials: record.materials };
    }
    result.N1.push({ phase, name, ...colours, inputs, dE2000: deltaE2000(colours.pc.Lab, colours.phone.Lab) });
  }
  for (const render of ['pc', 'phone']) {
    const a = runs[`base:core:${render}`], b = runs[`final:core:${render}`];
    for (const image of a.manifest.images) {
      const candidate = b.manifest.images.find(i => i.scene === image.scene && i.cond === image.cond && i.cam === image.cam);
      if (!candidate) throw Error('Missing off canonical ' + image.file);
      result.offImages.push({ render, scene: image.scene, condition: image.cond, ...comparePng(fs.readFileSync(path.join(a.dir, image.file)), fs.readFileSync(path.join(b.dir, candidate.file))) });
    }
    const oldPrograms = programs(a.dir), newPrograms = programs(b.dir), oldKeys = new Set(oldPrograms.map(p => p.key)), newKeys = new Set(newPrograms.map(p => p.key));
    const missing = oldPrograms.filter(p => !newKeys.has(p.key)), added = newPrograms.filter(p => !oldKeys.has(p.key));
    result.offPrograms.push({ render, baseline: oldPrograms.length, candidate: newPrograms.length, missing, added, identical: missing.length === 0 && added.length === 0 });
    const controlDir = path.join(root, 'control/core/before-' + render);
    if (controls && fs.existsSync(path.join(controlDir, 'programs.json.gz'))) {
      const controlPrograms = programs(controlDir), keys = new Set(controlPrograms.map(p => p.key));
      const missing = controlPrograms.filter(p => !newKeys.has(p.key)), added = newPrograms.filter(p => !keys.has(p.key));
      const manifest = json(path.join(controlDir, 'manifest.json'));
      const images = manifest.images.map(image => {
        const candidate = b.manifest.images.find(i => i.scene === image.scene && i.cond === image.cond && i.cam === image.cam);
        if (!candidate) throw Error('Missing control canonical ' + image.file);
        return { scene: image.scene, condition: image.cond, ...comparePng(fs.readFileSync(path.join(controlDir, image.file)), fs.readFileSync(path.join(b.dir, candidate.file))) };
      });
      result.offProgramControls.push({ render, directory: controlDir, count: controlPrograms.length, candidate: newPrograms.length, missing, added, identical: missing.length === 0 && added.length === 0, images, errors: { failures: manifest.failures, page: manifest.pageErrors, console: manifest.consoleErrors, requests: manifest.requestFailures } });
    }
    const dir = path.join(root, 'framing/core,actors/new-' + render), framing = json(path.join(dir, 'look_check.json')), manifest = json(path.join(dir, 'manifest.json'));
    result.framing.push({ render, directory: dir, frames: framing.frames, errors: { failures: manifest.failures, page: manifest.pageErrors, console: manifest.consoleErrors, requests: manifest.requestFailures }, renderer: 'SwiftShader; host GPU review still required' });
  }
  const benchDir = path.join(root, 'bench_final'), baseBenchDir = path.join(root, 'bench_base');
  result.bench = analyseBench(path.join(benchDir, 'bench.json'), path.join(baseBenchDir, 'bench.json'));
  for (const row of json(path.join(benchDir, 'bench.json')).rows.filter(r => r.config.active && r.config.kind !== 'glass')) for (const [mode, file] of Object.entries(row.images)) result.navy.push({ id: row.config.id, mode, ...comparePng(fs.readFileSync(path.join(baseBenchDir, file)), fs.readFileSync(path.join(benchDir, file))) });
  const value = (phase, name) => result.N1.find(r => r.phase === phase && r.name === name).dE2000;
  result.N1Acceptance = { referenceCoreNoon: 9.24, clearReductionFraction: .1, nightMaximum: 1.78 + .3, noonReduction: value('base', 'noon') - value('final', 'noon') };
  const validErrors = e => e.failures.length === 0 && e.page.length === 0 && e.console.length === 0 && e.requests.every(r => r.error === 'net::ERR_ABORTED');
  result.gates = {
    glassWetClothTierBench: result.bench.pass,
    navyUnchanged: result.navy.length === 48 && result.navy.every(r => r.identical),
    offPixels: result.offImages.length === 8 && result.offImages.every(r => r.identical),
    offPrograms: result.offPrograms.length === 2 && result.offPrograms.every(r => r.identical || result.offProgramControls.some(c => c.render === r.render && c.identical && c.images.length === 4 && c.images.every(i => i.identical) && validErrors(c.errors))),
    errors: result.errors.every(validErrors),
    noonReduction: value('final', 'noon') <= 9.24 || value('final', 'noon') <= value('base', 'noon') * .9,
    night: value('final', 'night') <= 1.78 + .3,
    N1Inputs: result.N1.filter(r => r.phase === 'final').every(r => ['pc', 'phone'].every(render => n1LightingInputs(r.inputs[render].materials))),
    framing: result.framing.every(r => r.frames.length === 2 && r.frames.every((f, i) => f.hour === [10, 21][i] && f.settle.settled) && validErrors(r.errors)),
  };
  result.pass = Object.values(result.gates).every(Boolean);
  result.hostGPUReview = 'PENDING: Claude must run the documented gpulock commands; no hardware look/cost claim from this box.';
  return result;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const get = key => process.argv[process.argv.indexOf(key) + 1];
  const result = analyseFollowup(path.resolve(get('--root')), { controls: !process.argv.includes('--no-control') });
  fs.writeFileSync(get('--out'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ gates: result.gates, N1: result.N1.map(({ phase, name, dE2000 }) => ({ phase, name, dE2000 })), hostGPUReview: result.hostGPUReview }, null, 2));
  if (!result.pass) process.exitCode = 1;
}
