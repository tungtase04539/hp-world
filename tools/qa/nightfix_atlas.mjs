// node tools/qa/nightfix_atlas.mjs --base /path/to/input-checkout --out /path/to/atlas.json
// Software rasterization/classification evidence; never a GPU screenshot claim.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {captureFacade, classificationPort, clamp} from './nightfix_shader.mjs';
const option = name => {
  const i = process.argv.indexOf(name), value = i >= 0 ? process.argv[i + 1] : null;
  if (!value || value.startsWith('--')) throw Error(`Required argument: ${name}`);
  return value;
};
const root = fileURLToPath(new URL('../../', import.meta.url));
const base = path.resolve(option('--base'));
const output = path.resolve(option('--out'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const normalize = text => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ').trim();
const variants = [], shaderProof = [];
for (const cityx of [false, true]) {
  const before = await captureFacade(base, cityx), after = await captureFacade(root, cityx);
  const detail = ['D_RAIL', 'D_DOOR'].map(k => `abs(m - ${after.MOD[k]}.0) < 0.5`).join(' || ');
  // Remove exactly the night-only edits, plus the extra membership fetch whose
  // result has no daytime consumer for D_* cells. Everything else must match.
  const day = after.shader.replace(` || ((${detail}) && emissive.r > 0.0)`, '').replace(` || ${detail}`, '').replace(/^  lit \*= [^;]+;\n/m, '')
    .replace(/^  float nightGlass = [^;]+;\n/m, '').replace('fabGlow += nightGlass * lit', 'fabGlow += (gW / sum) * lit');
  assert.equal(normalize(day), normalize(before.shader), 'only the declared night terms and their membership fetch may change');
  const label = cityx ? 'cityx' : 'core';
  shaderProof.push({variant: label, beforeHash: hash(normalize(before.shader)), normalizedAfterHash: hash(normalize(day)), identical: true});
  variants.push({label, before: classificationPort(before.shader, before), after: classificationPort(after.shader, after)});
}
const oldAtlas = await import(pathToFileURL(path.join(base, 'js/facade_atlas.js')).href);
const newAtlas = await import(pathToFileURL(path.join(root, 'js/facade_atlas.js')).href);
const {glassMembership} = await import('../../js/facade_image.js');
const sizes = [1024, 2048], phases = [.25, .75], rows = [], atlases = [];
const details = new Set(['D_RAIL', 'D_DOOR']), closed = new Set(['G_SHUT0', 'G_SHUT1', 'G_WARE']);
for (const size of sizes) {
  // The test loader's canvas is a DOM stub, not a rasterizer. Let the atlas
  // take its documented no-canvas path for both versions.
  const document = globalThis.document; delete globalThis.document;
  const original = oldAtlas.buildFacadeAtlas(size), atlas = newAtlas.buildFacadeAtlas(size);
  globalThis.document = document;
  assert.deepEqual(atlas.mods, original.mods);
  assert.equal(Buffer.compare(original.data, atlas.data), 0, 'atlas itself must be unchanged');
  const membership = glassMembership(atlas.data), C = size / newAtlas.ATLAS_N;
  atlases.push({size, height: atlas.height, cells: atlas.mods.length, beforeHash: hash(original.data), afterHash: hash(atlas.data)});
  for (let m = 0; m < atlas.mods.length; m++) {
    const name = atlas.mods[m], ox = m % newAtlas.ATLAS_N * C, oy = Math.floor(m / newAtlas.ATLAS_N) * C;
    let side = C, mask = new Uint8Array(C * C), glass = new Uint8Array(C * C);
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const i = (oy + y) * size + ox + x;
      mask[y * C + x] = atlas.data[i * 4 + 3]; glass[y * C + x] = membership[i];
    }
    // Integer mip levels through the last full mip below the shipping cap.
    // Box downsampling of the two UNORM channels stays separate, as on GPU.
    const maxMip = Math.floor(Math.log2(C) - 3.5);
    for (let mip = 0; mip <= maxMip; mip++) {
      const bilinear = (data, x, y) => {
        const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
        const at = (i, j) => data[clamp(j, 0, side - 1) * side + clamp(i, 0, side - 1)];
        return ((at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy)
          + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy) / 255;
      };
      const samples = side * side * phases.length ** 2;
      for (const variant of variants) {
        const a = new Float32Array(samples * 7), b = new Float32Array(a.length);
        const row = {size, mip, variant: variant.label, name, samples, falseBefore: 0, falseAfter: 0,
          falseEmittingBefore: 0, falseEmittingAfter: 0, litBefore: 0, litAfter: 0,
          closedSamples: 0, closedLitBefore: 0, closedLitAfter: 0, preservedSignSamples: 0, preservedGapSamples: 0,
          realGlassSamples: 0, realGlassLitAfter: 0, dayDifferent: 0};
        let pos = 0;
        for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) for (const dy of phases) for (const dx of phases) {
          const fy = (y + dy) / side, isG = Number(name.startsWith('G_'));
          const inset = Math.max(3, .5 * 2 ** mip + 1) / C;
          const sx = clamp((x + dx) / side, inset, 1 - inset) * side - .5;
          const sy = clamp(fy, inset, 1 - inset) * side - .5;
          const alpha = bilinear(mask, sx, sy), member = bilinear(glass, sx, sy);
          const wa = variant.before.weights(m, alpha, member), wb = variant.after.weights(m, alpha, member);
          const ga = variant.before.nightGlass(m, member, wa[1]), gb = variant.after.nightGlass(m, member, wb[1]);
          const la = variant.before.lit(m, isG, fy), lb = variant.after.lit(m, isG, fy);
          a.set([...wa, ga, la], pos); b.set([...wb, gb, lb], pos);
          for (let k = 0; k < wa.length; k++) if (a[pos + k] !== b[pos + k]) row.dayDifferent++;
          pos += 7;
          const fa = member === 0 && ga > 1e-6, fb = member === 0 && gb > 1e-6;
          row.falseBefore += +fa; row.falseAfter += +fb;
          row.falseEmittingBefore += +(fa && la > 0); row.falseEmittingAfter += +(fb && lb > 0);
          // Ground sign pixels are converted into KEEP by the real sign pass.
          const ea = la * (ga + isG * (wa[2] + wa[3] + wa[4]));
          const eb = lb * (gb + isG * (wb[2] + wb[3] + wb[4]));
          row.litBefore += +(ea > 1e-6); row.litAfter += +(eb > 1e-6);
          const inClosed = closed.has(name) && (name === 'G_WARE' || fy < 2.95 / 3.9 && (name !== 'G_SHUT1' || fy >= .6 / 3.9));
          if (inClosed) { row.closedSamples++; row.closedLitBefore += +(ea > 1e-6); row.closedLitAfter += +(eb > 1e-6); }
          if (closed.has(name) && name !== 'G_WARE' && fy >= 2.95 / 3.9) { assert.equal(eb, ea); row.preservedSignSamples++; }
          if (name === 'G_SHUT1' && fy < .6 / 3.9) { assert.equal(eb, ea); row.preservedGapSamples++; }
          if (details.has(name) && member > 1e-6) { row.realGlassSamples++; row.realGlassLitAfter += +(gb > 0 && lb > 0); }
        }
        row.beforeHash = hash(Buffer.from(a.buffer)); row.afterHash = hash(Buffer.from(b.buffer));
        row.identical = row.beforeHash === row.afterHash;
        assert.equal(row.dayDifferent, 0, name);
        if (!details.has(name) && !closed.has(name)) assert.equal(row.identical, true, name);
        if (details.has(name)) { assert.equal(row.falseAfter, 0, name); assert.equal(row.realGlassLitAfter, row.realGlassSamples, name); }
        if (closed.has(name)) assert.equal(row.closedLitAfter, 0, name);
        rows.push(row);
      }
      if (mip < maxMip) {
        const nextSide = side / 2, down = data => {
          const out = new Uint8Array(nextSide * nextSide);
          for (let y = 0; y < nextSide; y++) for (let x = 0; x < nextSide; x++) {
            const p = y * 2 * side + x * 2;
            out[y * nextSide + x] = Math.round((data[p] + data[p + 1] + data[p + side] + data[p + side + 1]) / 4);
          } return out;
        };
        mask = down(mask); glass = down(glass); side = nextSide;
      }
    }
  }
}
const result = {base, sizes, phases, shaderProof, atlases, rows,
  method: 'Procedural atlas; no canvas text or photo overlays. Shipping inset and UNORM box mips; bilinear quarter-pixel phases. A lit seed is forced (worst case). False glass means zero filtered genuine-glass membership but positive night-glass weight. The port evaluates gate and membership predicates extracted from the real compiled shader. Hashes are IEEE float32 day weights, night glass and lit gate for every sample, in raster order. GPU tone mapping, anisotropy and glyph rasterization require Chrome.'};
fs.mkdirSync(path.dirname(output), {recursive: true}); fs.writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({out: output, rows: rows.length, samples: rows.reduce((n, r) => n + r.samples, 0), pass: true}));
