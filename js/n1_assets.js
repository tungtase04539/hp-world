// Small registry keeps the actor independent of landmark preloads in assets.js.
let resolve = null, costumeResolve = null;
export function configureN1Assets(files, fullURL, liteURL) {
  costumeResolve = (key, gender, lite) => lite ? liteURL(`assets/n2/${key}_${gender}.glb`) : fullURL(`assets/n2/${key}_${gender}.glb`, true);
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
