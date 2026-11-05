import * as THREE from 'three';
const clamp = n => Math.max(0, Math.min(1, n));
const mix = (a, b, t) => a + (b - a) * t;
const luma = c => c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
const decode = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const encode = v => v <= .0031308 ? v * 12.92 : 1.055 * Math.max(0, v) ** (1 / 2.4) - .055;
export function identityGrade() { return { temp: 0, tint: 0, contrast: 1, sat: 1, lift: 0, splitShadow: [1, 1, 1], splitHigh: [1, 1, 1], splitAmt: 0, evBias: 0 }; }
export function blendGrades(a, b, t) {
  const left = { ...identityGrade(), ...a }, right = { ...identityGrade(), ...b }, out = {};
  t = clamp(t);
  if (t === 0 || t === 1) { for (const [key, value] of Object.entries(t === 0 ? left : right)) out[key] = Array.isArray(value) ? [...value] : value; return out; }
  for (const key of Object.keys(left)) out[key] = Array.isArray(left[key]) ? left[key].map((v, i) => mix(v, right[key][i], clamp(t))) : mix(left[key], right[key], clamp(t));
  return out;
}
export function weatherGrade(grade, delta = {}) {
  const out = { ...identityGrade(), ...grade };
  for (const key of ['contrast', 'sat']) out[key] *= delta[key] ?? 1;
  for (const key of ['temp', 'tint', 'lift', 'evBias']) out[key] += delta[key] ?? 0;
  return out;
}
// Planck radiance at representative primary wavelengths, normalised to unit Rec.709
// luma. XD6 specifies temperature/normalisation but no observer CMFs: this discrete
// spectral approximation is explicit, pending XB4a's reference blackbody convention.
function blackbody(kelvin) {
  const out = [610e-9, 550e-9, 460e-9].map(w => 1 / (w ** 5 * Math.expm1(.01438776877 / (w * kelvin))));
  const n = luma(out); return out.map(v => v / n);
}
const referenceWhite = blackbody(6500);
function transform(grade) {
  const g = { ...identityGrade(), ...grade }, white = blackbody(6500 * (1 - Math.max(-30, Math.min(30, g.temp)) / 100));
  const balance = white.map((v, i) => v / referenceWhite[i] * (i === 1 ? 1 - g.tint / 100 : 1) * 2 ** g.evBias);
  return (input, out = [0, 0, 0]) => {
    for (let i = 0; i < 3; i++) {
      let c = input[i] * balance[i]; c += g.lift * (1 - c);
      out[i] = g.contrast === 1 ? c : c <= 0 ? 0 : .18 * 2 ** (Math.log2(c / .18) * g.contrast);
    }
    const grey = luma(out);
    for (let i = 0; i < 3; i++) out[i] = mix(grey, out[i], g.sat);
    const t = clamp((luma(out) - .1) / .6), weight = t * t * (3 - 2 * t);
    for (let i = 0; i < 3; i++) out[i] *= mix(1, mix(g.splitShadow[i], g.splitHigh[i], weight), g.splitAmt);
    return out;
  };
}
export function gradeLinear(color, grade) { return transform(grade)(color); }
function bakeWriter(grade, size, data) {
  const apply = transform(grade), values = Array.from({ length: size }, (_, i) => decode(i / (size - 1))), input = [0, 0, 0], output = [0, 0, 0];
  return index => {
    input[0] = values[index % size]; input[1] = values[Math.floor(index / size) % size]; input[2] = values[Math.floor(index / (size * size))];
    apply(input, output);
    for (let c = 0; c < 3; c++) data[index * 4 + c] = Math.round(clamp(encode(output[c])) * 255);
    data[index * 4 + 3] = 255;
  };
}
export function bakeLut(grade, size = 32) {
  const data = new Uint8Array(size ** 3 * 4), write = bakeWriter(grade, size, data);
  for (let i = 0; i < size ** 3; i++) write(i);
  return data;
}
export function createLutBake(grade, size = 32, { now = () => performance.now() } = {}) {
  const data = new Uint8Array(size ** 3 * 4), write = bakeWriter(grade, size, data);
  let index = 0, slices = 0, maxSliceMs = 0;
  return { data, get z() { return Math.floor(index / (size * size)); }, get done() { return index === size ** 3; },
    get slices() { return slices; }, get maxSliceMs() { return maxSliceMs; },
    slice() {
      const began = now(), end = Math.min(size ** 3, (Math.floor(index / (size * size)) + 4) * size * size);
      // Check every eight voxels; the 0.5ms cooperative budget leaves room for bookkeeping.
      while (index < end) { write(index++); if (index % 8 === 0 && now() - began >= .5) break; }
      slices++; maxSliceMs = Math.max(maxSliceMs, now() - began); return index === size ** 3;
    },
  };
}
const hoursOf = clock => { const [h, m] = clock.split(':').map(Number); return h + m / 60; };
export function selectKeys(data, { hours, sunEl, eMax = 64.6425 } = {}) {
  const keys = data.keys, h = ((hours % 24) + 24) % 24, byId = id => keys.find(k => k.id === id);
  const pair = (a, b, t) => t >= 1 ? { a: b, b, t: 0 } : { a, b, t: clamp(t) };
  const clockPair = (list, time) => {
    for (let i = 0; i < list.length - 1; i++) if (time < list[i + 1][1]) return pair(list[i][0], list[i + 1][0], (time - list[i][1]) / (list[i + 1][1] - list[i][1]));
    return pair(list.at(-1)[0], list.at(-1)[0], 0);
  };
  if (!Number.isFinite(sunEl)) {
    const list = [...keys.map(k => [k, hoursOf(k.clock)]), [keys[0], hoursOf(keys[0].clock) + 24]];
    return { ...clockPair(list, h < 2 ? h + 24 : h), provisional: true };
  }
  if (h >= 2 && h < 12 && sunEl < -2) return pair(byId('K00'), byId('K01'), (sunEl + 12) / 10);
  if (h < 12 && sunEl >= -2 || h >= 12 && h < 19.5 && sunEl >= -8.6) {
    const am = h < 12, list = keys.filter(k => k.branch === (am ? 'am' : 'pm') || k.branch === 'noon');
    const elevation = k => k.anchor.el === 'eMax' ? eMax : k.id === 'K03' ? Math.min(36, eMax - 12) : k.id === 'K04' ? Math.min(54, eMax - 6) : k.anchor.el;
    if (!am) list.sort((a, b) => elevation(b) - elevation(a));
    if (sunEl >= eMax - 1e-4) return pair(byId('K05'), byId('K05'), 0);
    for (let i = 0; i < list.length - 1; i++) {
      const a = elevation(list[i]), b = elevation(list[i + 1]);
      if (am ? sunEl < b : sunEl > b) return pair(list[i], list[i + 1], (sunEl - a) / (b - a));
    }
    return pair(list.at(-1), list.at(-1), 0);
  }
  // The crossing clock for other date pins is absent from update(). Use XD6's
  // authored K10 clock until XB4a supplies the live date / elevation crossing.
  const night = ['K10', 'K11', 'K12', 'K13', 'K00'].map(id => { const k = byId(id); return [k, hoursOf(k.clock) + (id === 'K00' ? 24 : 0)]; });
  return { ...clockPair(night, h < 2 ? h + 24 : h), provisional: h >= 18.25 && h < 19.5 };
}
function makeTexture(data, size) {
  const t = new THREE.Data3DTexture(data, size, size, size);
  t.name = 'X0d:LUT'; t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; t.userData.gfx2 = true; return t;
}
// Interpolate already baked cubes without re-running the grade recipe. This is
// how the third PC tap follows both time keys and a continuous weather transition.
function blendCubes(cubes, weights, { now, size = 32 }) {
  const data = new Uint8Array(size ** 3 * 4); let index = 0, maxSliceMs = 0;
  return { data, get z() { return Math.floor(index / (size * size)); }, get maxSliceMs() { return maxSliceMs; },
    slice() {
      const start = now(), end = Math.min(size ** 3, (Math.floor(index / (size * size)) + 4) * size * size);
      while (index < end) {
        const offset = index++ * 4;
        for (let c = 0; c < 3; c++) { let value = 0; for (let k = 0; k < cubes.length; k++) value += cubes[k][offset + c] * weights[k]; data[offset + c] = Math.round(value); }
        data[offset + 3] = 255;
        if (index % 8 === 0 && now() - start >= .5) break;
      }
      maxSliceMs = Math.max(maxSliceMs, now() - start); return index === size ** 3;
    },
  };
}
/** One texture for phone profiles; three for PC. update never reads images or IO. */
export function createLutDriver({ data, taps = 1, identity = !data, now = () => performance.now(), schedule = fn => setTimeout(fn, 0) } = {}) {
  const size = 32, neutral = bakeLut(identityGrade(), size), textures = [makeTexture(neutral, size)];
  if (taps === 3) textures.push(makeTexture(neutral.slice(), size), makeTexture(neutral.slice(), size));
  let back = makeTexture(neutral.slice(), size), pending = null, disposed = false, queued = false, gameSeconds = Infinity;
  let latest, lastPair = '', lastWeather = 'clear', transitionStart = null, weatherWeight = 0, timeBlend = 0, identityOn = identity, lastBlend = '';
  let fromState = 'clear', fromIntensity = 0, targetIntensity = 0, fromCubes = null, toCubes = null;
  const stats = { bakes: 0, slices: 0, maxSliceMs: 0, maxLayers: 0, uploads: 0 };
  function queue() { if (!queued && pending && !disposed) { queued = true; schedule(() => { queued = false; slice(); queue(); }); } }
  function slice() {
    if (!pending || disposed) return;
    const before = pending.task.z, done = pending.task.slice(); stats.slices++; stats.maxLayers = Math.max(stats.maxLayers, pending.task.z - before); stats.maxSliceMs = Math.max(stats.maxSliceMs, pending.task.maxSliceMs);
    if (done) {
      back.image.data = pending.task.data; back.needsUpdate = true;
      const old = textures[pending.slot]; textures[pending.slot] = back; back = old;
      if (pending.slot === 2) weatherWeight = pending.weight;
      pending = null; stats.uploads++;
    }
  }
  function bakeWeather(selection, state) {
    if (state === 'clear') return [textures[0].image.data, textures[1].image.data];
    stats.bakes += 2;
    const delta = data.weather[state]?.grade || {};
    return [bakeLut(weatherGrade(selection.a.grade, delta)), bakeLut(weatherGrade(selection.b.grade, delta))];
  }
  function progress(at) { return transitionStart === null ? 1 : clamp((at - transitionStart) / 2000); }
  const driver = {
    taps, size, textures, stats, provisional: true,
    gaps: ['Live date/eMax and the K10 elevation-crossing clock are not supplied; default Oct eMax and authored K10 clock used.',
      'XD6 does not specify blackbody observer/normalisation; discrete Planck primaries normalised by Rec.709 are used.'],
    get pending() { return !!pending; }, get identity() { return identityOn; }, get timeBlend() { return timeBlend; }, get weatherWeight() { return weatherWeight; },
    get selection() { return latest; }, slice,
    setIdentity(value) {
      identityOn = !!value; lastPair = ''; lastWeather = fromState = 'clear'; fromIntensity = targetIntensity = 0; transitionStart = null; lastBlend = ''; gameSeconds = Infinity; pending = null;
      if (identityOn) { for (const t of textures) { t.image.data = neutral.slice(); t.needsUpdate = true; } weatherWeight = 0; }
    },
    update({ hours = 12, sunEl, weather = 'clear', weatherIntensity = 1, gameDtHours = 0 } = {}) {
      if (identityOn || !data) return;
      const at = now(), selection = selectKeys(data, { hours, sunEl }); latest = { a: selection.a.id, b: selection.b.id, t: selection.t };
      const pair = `${latest.a}/${latest.b}`, changedPair = pair !== lastPair, changedWeather = weather !== lastWeather;
      const target = weather === 'clear' ? 0 : clamp(weatherIntensity), oldProgress = progress(at);
      if (changedWeather) {
        const oldFromIntensity = fromIntensity, oldTargetIntensity = targetIntensity;
        fromState = lastWeather; fromIntensity = mix(fromIntensity, targetIntensity, oldProgress); transitionStart = at;
        // Preserve an interrupted PC fade at the key level; subsequent updates blend
        // its baked endpoints with the new state's endpoints, without a colour jump.
        if (taps === 3 && fromCubes && toCubes && oldProgress < 1 && !changedPair) {
          fromCubes = fromCubes.map((cube, i) => {
            const a = fromIntensity > 0 ? oldFromIntensity * (1 - oldProgress) / fromIntensity : 0;
            const b = fromIntensity > 0 ? oldTargetIntensity * oldProgress / fromIntensity : 1;
            const task = blendCubes([cube, toCubes[i]], [a, b], { now }); while (!task.slice()) {} return task.data;
          });
        } else fromCubes = toCubes;
      }
      targetIntensity = target; timeBlend = selection.t;
      const p = progress(at), weight = mix(fromIntensity, targetIntensity, p);
      const blended = blendGrades(selection.a.grade, selection.b.grade, selection.t);
      if (taps === 3) {
        if (changedPair) {
          textures[0].image.data = bakeLut(selection.a.grade); textures[1].image.data = bakeLut(selection.b.grade);
          textures[0].needsUpdate = textures[1].needsUpdate = true; stats.bakes += 2;
          fromCubes = bakeWeather(selection, fromState);
        }
        if (changedPair || changedWeather || !toCubes) toCubes = bakeWeather(selection, weather);
        if (!fromCubes) fromCubes = toCubes;
        if (changedPair || changedWeather) { pending = null; lastBlend = ''; }
        const signature = `${pair}/${weather}/${selection.t.toFixed(4)}/${p.toFixed(4)}/${weight.toFixed(4)}`;
        if (weight === 0) { weatherWeight = 0; pending = null; }
        else if (!pending && signature !== lastBlend) {
          const a = fromIntensity * (1 - p) / weight, b = targetIntensity * p / weight, t = selection.t;
          pending = { slot: 2, weight, task: blendCubes([...fromCubes, ...toCubes], [a * (1 - t), a * t, b * (1 - t), b * t], { now }) };
          lastBlend = signature; queue();
        }
      } else {
        weatherWeight = weight; gameSeconds += Math.max(0, gameDtHours) * 3600;
        if (!pending && gameSeconds >= 2) {
          const from = weatherGrade(blended, data.weather[fromState]?.grade), to = weatherGrade(blended, data.weather[weather]?.grade);
          const source = blendGrades(blended, from, fromIntensity), destination = blendGrades(blended, to, targetIntensity);
          pending = { slot: 0, task: createLutBake(blendGrades(source, destination, p), size, { now }) };
          gameSeconds = 0; stats.bakes++; queue();
        }
      }
      lastPair = pair; lastWeather = weather;
    },
    upload(renderer) { for (const texture of [...textures, back]) renderer.initTexture(texture); },
    dispose() { disposed = true; pending = null; for (const texture of new Set([...textures, back])) texture.dispose(); },
  };
  return driver;
}
