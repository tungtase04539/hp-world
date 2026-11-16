// Small registry keeps the actor independent of landmark preloads in assets.js.
let resolve = null, costumeResolve = null, splitResolve = null, sharedResolve = null, fetchBuffer = null;
export function configureN1Assets(files, fullURL, liteURL, bufferLoader) {
  fetchBuffer = bufferLoader;
  costumeResolve = (key, gender, lite) => lite ? liteURL(`assets/n2/${key}_${gender}.glb`) : fullURL(`assets/n2/${key}_${gender}.glb`, true);
  splitResolve = (key, gender, lite) => lite ? liteURL(`assets/n2s/${key}_${gender}.glb`) : fullURL(`assets/n2s/${key}_${gender}.glb`, true);
  // The shared profiles are authored against these canonical N1 files. A caller
  // supplying a custom actor keeps its own loader/rig contract and legacy n2.
  sharedResolve = (gender, lite) => files[gender] === (gender === 'female' ? 'assets/N1_Nu.glb' : 'assets/N1_Nam.glb')
    ? splitResolve('N1_body', gender, lite) : null;
  resolve = (gender, lite) => lite ? liteURL(files[gender]) : fullURL(files[gender], true);
}
export function n1AssetURL(gender, lite) {
  if (!resolve) throw new Error('N1 asset source is not initialized');
  return resolve(gender, lite);
}

export function n2AssetURL(key, gender, lite) {
  if (!costumeResolve) throw new Error("N2 asset source is not initialized");
  return costumeResolve(key, gender, lite);
}

// New namespace lets old asset pins keep serving complete n2 actors on 404.
export function n2OutfitURL(key, gender, lite) {
  if (!splitResolve) throw new Error('N2 asset source is not initialized');
  return splitResolve(key, gender, lite);
}

// Canonical N1 geometry and budgeted maps: one shared body for every outfit.
// The old N1 paths remain available to clients on older asset pins.
export function n2SharedBodyURL(gender, lite) {
  if (!sharedResolve) throw new Error('N2 asset source is not initialized');
  return sharedResolve(gender, lite);
}

const femaleIdlePrepared = new WeakSet();
async function closeFemaleIdle(gltf, url) {
  const female = /(?:^|\/)(?:N1_Nu|[^/]*_female)\.glb(?:[?#]|$)/i.test(url)
    || gltf.scene?.userData?.n2SharedBody?.gender === 'female';
  if (!female || !gltf.animations?.length || femaleIdlePrepared.has(gltf)) return gltf;
  const { Quaternion } = await import('three');
  gltf.animations = gltf.animations.map(original => {
    if (!/^idle$/i.test(original.name)) return original;
    const clip = original.clone(), duration = clip.duration;
    for (const track of clip.tracks) {
      const width = track.getValueSize(), first = Array.from(track.createInterpolant().evaluate(0));
      const q = new Quaternion(), start = new Quaternion().fromArray(first);
      for (let k = 0; k < track.times.length; k++) {
        const t = Math.max(0, Math.min(1, (track.times[k] - (duration - .3)) / .3)), mix = t * t * (3 - 2 * t);
        if (!mix) continue;
        if (track.ValueTypeName === 'quaternion') q.fromArray(track.values, k * width).slerp(start, mix).normalize().toArray(track.values, k * width);
        else for (let c = 0; c < width; c++) track.values[k * width + c] += (first[c] - track.values[k * width + c]) * mix;
      }
      // Some exporters end individual tracks before the overall clip. Give
      // every animated property the exact same closing frame as time zero.
      if (track.times.at(-1) < duration) {
        track.times = new Float32Array([...track.times, duration]);
        track.values = new Float32Array([...track.values, ...first]);
      }
    }
    return clip;
  });
  femaleIdlePrepared.add(gltf);
  return gltf;
}
export async function loadN1Asset(loader, url) {
  const gltf = !fetchBuffer ? await loader.loadAsync(url)
    : await loader.parseAsync(await fetchBuffer(url), url.slice(0, url.lastIndexOf("/") + 1));
  return closeFemaleIdle(gltf, url);
}
