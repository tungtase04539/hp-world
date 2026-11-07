import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { decodePng, comparePng } from './png.mjs';
import { srgbToLinear, rgbLab, deltaE2000, comparePixels } from './xb7_compare.mjs';

const json = file => JSON.parse(fs.readFileSync(file));
const png = file => decodePng(fs.readFileSync(file));
const y = rgb => rgb.reduce((s, v, c) => s + [.2126, .7152, .0722][c] * srgbToLinear(v / 255), 0);
const rgb = (img, i) => Array.from(img.data.slice(i * 4, i * 4 + 3));
const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
function maskPixels(img, id) {
  const xs = [], w = img.width, h = img.height;
  // One-pixel erosion keeps silhouettes out of all colour/normal statistics.
  for (let yy = 1; yy < h - 1; yy++) for (let x = 1; x < w - 1; x++) {
    const i = yy * w + x;
    if ([-w, -1, 0, 1, w].every(d => img.data[(i + d) * 4] === id)) xs.push(i);
  }
  return xs;
}
export function surfaceWetness(ny, wet = .6) { return wet * (ny >= 0 ? .55 + .45 * ny : .55 + .35 * ny); }
export function meanColour(img, rect) {
  const [x, yy, w, h] = rect, sum = [0, 0, 0]; let pixels = 0;
  for (let py = Math.max(0, Math.ceil(yy)); py < Math.min(img.height, Math.floor(yy + h)); py++) for (let px = Math.max(0, Math.ceil(x)); px < Math.min(img.width, Math.floor(x + w)); px++) {
    rgb(img, py * img.width + px).forEach((v, c) => sum[c] += v); pixels++;
  }
  if (!pixels) throw Error('Empty mean-colour ROI');
  const colour = sum.map(v => v / pixels);
  return { pixels, sRGB: colour, Lab: rgbLab(colour) };
}
export function glassContrastPass({ pixels, albedoDEToDark, albedoY, beautyY }) {
  return pixels >= 100 && albedoDEToDark <= 1.5 && albedoY <= .0079 && beautyY >= .015 && beautyY <= .020;
}
export function analyseBench(file, baselineFile = null) {
  const data = json(file), dir = path.dirname(file), load = (r, key) => png(path.join(dir, r.images[key]));
  const result = { file, errors: data.errors, wet: [], glass: [], darkCloth: [], tierParity: [], offIdentity: [], validInputs: data.rows.every(r => r.inputs.every(i => i.aKitNonzero > 0 && i.vertexColourNonzero > 0 && i.instanceColour.every(v => v > 0) && i.shirt.every(v => v > 0))) };
  result.targets = { source: 'XD1 veh.glass / source PAL.bot[0]', glass: ['#101616', '#1A2222', '#2A3434'].map(hex => {
    const value = parseInt(hex.slice(1), 16), colour = [value >>> 16, value >>> 8 & 255, value & 255];
    return { hex, linearY: y(colour), Lab: rgbLab(colour) };
  }), navy: { hex: '#1f2a3e', Lab: rgbLab([31, 42, 62]), linearY: y([31, 42, 62]) }, glassBeautyLinearY: [.015, .020] };
  const row = (active, profile, kind, wet) => data.rows.find(r => r.config.active === active && r.config.profile === profile && r.config.kind === kind && r.config.wet === wet);
  for (const active of [false, true]) for (const profile of ['T1', 'T3']) {
    const dry = row(active, profile, 'cloth', 0), wet = row(active, profile, 'cloth', .6);
    const ids = maskPixels(load(dry, 'class'), 3), normal = load(dry, 'normal');
    const c = comparePixels(load(dry, 'beauty'), load(wet, 'beauty'), ids);
    const meanWSurf = mean(ids.map(i => surfaceWetness(normal.data[i * 4 + 1] / 255 * 2 - 1)));
    const predicted = active ? 1 - .3 * meanWSurf : 1, ratio = c.luminanceB / c.luminanceA;
    result.wet.push({ active, profile, ...c, meanWSurf, predicted, ratio, error: Math.abs(ratio - predicted), pass: ids.length >= 500 && Math.abs(ratio - predicted) <= .06 });
    const glass = row(active, profile, 'glass', 0), mask = load(glass, 'class'), beauty = load(glass, 'beauty'), albedo = load(glass, 'albedo'), spec = load(glass, 'ambientSpecular');
    for (const [column, type] of ['hatch', 'van', 'truck'].entries()) {
      const ids = maskPixels(mask, 4).filter(i => Math.floor((i % mask.width) * 3 / mask.width) === column);
      const beautyY = mean(ids.map(i => y(rgb(beauty, i)))), albedoY = mean(ids.map(i => y(rgb(albedo, i)))), ambientSpecularY = mean(ids.map(i => y(rgb(spec, i))));
      const albedoRGB = [0, 1, 2].map(c => mean(ids.map(i => albedo.data[i * 4 + c])));
      const beautyRGB = [0, 1, 2].map(c => mean(ids.map(i => beauty.data[i * 4 + c])));
      const albedoDEToDark = deltaE2000(rgbLab(albedoRGB), rgbLab([16, 22, 22]));
      result.glass.push({ active, profile, type, pixels: ids.length, beautyY, albedoY, albedoRGB, albedoLab: rgbLab(albedoRGB), albedoDEToDark, beautyLab: rgbLab(beautyRGB), ambientSpecularY, tokenTypY: .0148, delta: Math.abs(beautyY - .0148), pass: glassContrastPass({ pixels: ids.length, albedoDEToDark, albedoY, beautyY }) });
    }
    const skyDry = row(active, profile, 'clothSky', 0), skyWet = row(active, profile, 'clothSky', .6);
    const navy = maskPixels(load(skyDry, 'part'), 2);
    const cc = comparePixels(load(skyDry, 'beauty'), load(skyWet, 'beauty'), navy);
    const skySpec = load(skyDry, 'ambientSpecular');
    result.darkCloth.push({ active, profile, ...cc, ratio: cc.luminanceB / cc.luminanceA, ambientSpecularY: mean(navy.map(i => y(rgb(skySpec, i)))), pass: navy.length >= 100 && cc.luminanceB <= cc.luminanceA });
  }
  for (const kind of ['cloth', 'glass', 'clothSky']) {
    const a = row(true, 'T1', kind, 0), b = row(true, 'T3', kind, 0);
    const ids = Array.from({ length: 640 * 360 }, (_, i) => i);
    const comparison = comparePixels(load(a, 'beauty'), load(b, 'beauty'), ids);
    result.tierParity.push({ kind, ...comparison, pass: comparison.mean === 0 && comparison.p95 === 0 });
  }
  if (baselineFile) {
    const base = json(baselineFile), baseDir = path.dirname(baselineFile);
    for (const r of data.rows.filter(r => !r.config.active)) {
      const old = base.rows.find(x => x.config.id === r.config.id);
      for (const [mode, file] of Object.entries(r.images)) {
        const diff = comparePng(fs.readFileSync(path.join(baseDir, old.images[mode])), fs.readFileSync(path.join(dir, file)));
        result.offIdentity.push({ id: r.config.id, mode, ...diff });
      }
    }
  }
  result.gates = { validInputs: result.validInputs, errors: data.errors.length === 0, wet: result.wet.every(r => r.pass), glass: result.glass.filter(r => r.active).every(r => r.pass), darkCloth: result.darkCloth.filter(r => r.active).every(r => r.pass), tierParity: result.tierParity.every(r => r.pass), offIdentity: result.offIdentity.length > 0 && result.offIdentity.every(r => r.identical) };
  result.pass = Object.values(result.gates).every(Boolean);
  return result;
}
export function analyseRuns(baseDir, finalDir, controlDir = null) {
  const result = { programs: [], N1: [], offIdentity: [], offPrograms: [], offProgramControls: [], C5: [] };
  for (const render of ['pc', 'phone']) {
    const runs = {};
    for (const [phase, root, label] of [['base', baseDir, 'before'], ['final', finalDir, 'new']]) for (const flag of ['core', 'core,actors']) {
      const dir = path.join(root, flag, label + '-' + render);
      runs[phase + ':' + flag] = { dir, data: json(path.join(dir, 'xb7fu.json')), manifest: json(path.join(dir, 'manifest.json')) };
    }
    for (const phase of ['base', 'final']) {
      const a = runs[phase + ':core'], b = runs[phase + ':core,actors'];
      const inventory = JSON.parse(gunzipSync(fs.readFileSync(path.join(b.dir, 'programs.json.gz'))));
      const normalized = new Map();
      for (const p of inventory.programs) {
        const key = p.key.replace(/\|xb7:[^,|]*:T(?:2M|[0-3])(?=,|\||$)/g, '|xb7:profile');
        const rows = normalized.get(key) ?? []; rows.push({ id: p.id, name: p.name }); normalized.set(key, rows);
      }
      result.programs.push({ phase, render, tier: b.manifest.tier, gpu: b.manifest.gpu, profile: b.data.profile.id, core: a.data.programs, actors: b.data.programs, delta: b.data.programs - a.data.programs, duplicates: [...normalized.values()].filter(xs => xs.length > 1), views: b.data.views.map((v, i) => ({ scene: v.scene, core: a.data.views[i].programs, actors: v.programs, delta: v.programs - a.data.views[i].programs })), errors: [a, b].map(r => ({ failures: r.manifest.failures, page: r.manifest.pageErrors, console: r.manifest.consoleErrors, requests: r.manifest.requestFailures })) });
    }
    const inventory = key => JSON.parse(gunzipSync(fs.readFileSync(path.join(runs[key].dir, 'programs.json.gz')))).programs;
    const oldPrograms = inventory('base:core'), newPrograms = inventory('final:core');
    const oldKeys = new Set(oldPrograms.map(p => p.key)), newKeys = new Set(newPrograms.map(p => p.key));
    const missing = oldPrograms.filter(p => !newKeys.has(p.key)), added = newPrograms.filter(p => !oldKeys.has(p.key));
    result.offPrograms.push({ render, base: oldPrograms.length, final: newPrograms.length, identical: missing.length === 0 && added.length === 0, missing, added });
    if (controlDir) {
      const dir = path.join(controlDir, 'core', 'before-' + render), file = path.join(dir, 'programs.json.gz');
      if (fs.existsSync(file)) {
        const control = JSON.parse(gunzipSync(fs.readFileSync(file))).programs, keys = new Set(control.map(p => p.key));
        const missing = control.filter(p => !newKeys.has(p.key)), added = newPrograms.filter(p => !keys.has(p.key));
        const baselineExtra = oldPrograms.filter(p => !keys.has(p.key)), controlExtra = control.filter(p => !oldKeys.has(p.key));
        const manifest = json(path.join(dir, 'manifest.json'));
        const images = manifest.images.map(s => {
          const f = runs['final:core'].manifest.images.find(f => f.scene === s.scene && f.cond === s.cond && f.cam === s.cam);
          return { scene: s.scene, condition: s.cond, ...comparePng(fs.readFileSync(path.join(dir, s.file)), fs.readFileSync(path.join(runs['final:core'].dir, f.file))) };
        });
        result.offProgramControls.push({ render, directory: dir, baselineFirst: oldPrograms.length, baselineControl: control.length, final: newPrograms.length, identical: missing.length === 0 && added.length === 0, missing, added, baselineExtra, controlExtra, images, failures: manifest.failures, page: manifest.pageErrors, console: manifest.consoleErrors, requests: manifest.requestFailures });
      }
    }
    const c5File = path.join(runs['final:core,actors'].dir, 'C5_coloured_ped.json');
    if (fs.existsSync(c5File)) result.C5.push({ render, file: c5File, ...json(c5File) });
    for (const shot of runs['base:core'].manifest.images) {
      const candidate = runs['final:core'].manifest.images.find(s => s.scene === shot.scene && s.cond === shot.cond && s.cam === shot.cam);
      result.offIdentity.push({ render, scene: shot.scene, condition: shot.cond, ...comparePng(fs.readFileSync(path.join(runs['base:core'].dir, shot.file)), fs.readFileSync(path.join(runs['final:core'].dir, candidate.file))) });
    }
  }
  for (const phase of ['base', 'final']) for (const flag of ['core', 'core,actors']) for (const name of ['noon', 'night', 'rain']) {
    const root = phase === 'base' ? baseDir : finalDir, label = phase === 'base' ? 'before' : 'new', colours = {};
    for (const render of ['pc', 'phone']) {
      const dir = path.join(root, flag, label + '-' + render), record = json(path.join(dir, 'xb7fu.json')).closeups.find(r => r.name === name);
      colours[render] = meanColour(png(path.join(dir, record.file)), record.roi);
    }
    result.N1.push({ phase, flag, name, ...colours, dE2000: deltaE2000(colours.pc.Lab, colours.phone.Lab) });
  }
  const finalPrograms = result.programs.filter(r => r.phase === 'final');
  // Keep cancellations in the evidence, separately from page/transport failures.
  const validErrors = e => [e.failures, e.page, e.console].every(xs => xs.length === 0) && e.requests.every(q => q.error === 'net::ERR_ABORTED');
  result.gates = {
    programs: finalPrograms.length === 2 && finalPrograms.every(r => r.delta <= 1 && r.views.length === 2 && r.views.every(v => v.delta <= 1)),
    profileDuplicates: finalPrograms.every(r => r.duplicates.length === 0),
    offPrograms: result.offPrograms.every(r => r.identical || result.offProgramControls.some(c => c.render === r.render && c.identical && validErrors(c) && c.images.length === 4 && c.images.every(i => i.identical))),
    offPixels: result.offIdentity.length === 8 && result.offIdentity.every(r => r.identical),
    errors: result.programs.every(r => r.errors.every(validErrors)) && result.offProgramControls.every(validErrors),
    C5: result.C5.length === 2 && result.C5.every(r => r.measurement.pass),
  };
  result.pass = Object.values(result.gates).every(Boolean);
  return result;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const get = k => process.argv[process.argv.indexOf(k) + 1];
  const result = process.argv.includes('--bench') ? analyseBench(get('--bench'), process.argv.includes('--baseline') ? get('--baseline') : null) : analyseRuns(get('--base'), get('--final'), process.argv.includes('--control') ? get('--control') : null);
  fs.writeFileSync(get('--out'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result.gates ?? { programs: result.programs.map(({phase,render,core,actors,delta}) => ({phase,render,core,actors,delta})), N1: result.N1.map(({phase,flag,name,dE2000}) => ({phase,flag,name,dE2000})), offIdentity: result.offIdentity.every(r => r.identical) }, null, 2));
  if (!result.pass) process.exitCode = 1;
}
