// Small registry keeps the actor independent of landmark preloads in assets.js.
let resolve = null;
export function configureN1Assets(files, fullURL, liteURL) {
  resolve = (gender, lite) => lite ? liteURL(files[gender]) : fullURL(files[gender], true);
}
export function n1AssetURL(gender, lite) {
  if (!resolve) throw new Error('N1 asset source is not initialized');
  return resolve(gender, lite);
}
