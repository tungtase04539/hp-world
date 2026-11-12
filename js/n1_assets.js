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

export async function loadN1Asset(loader, url) {
  if (!fetchBuffer) return loader.loadAsync(url);
  const buffer = await fetchBuffer(url);
  return loader.parseAsync(buffer, url.slice(0, url.lastIndexOf("/") + 1));
}
