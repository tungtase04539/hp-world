// Static runtime asset literals complement the ESM/HTML import graph. Inputs are
// released text (comments removed), so examples in source comments are ignored.
export function checkReleaseAssetRefs(text, paths, { ipRemoved = new Set(), internalAudio = false } = {}) {
  const checked = new Set(), deferred = new Set(), missing = [];
  for (const [file, source] of text) {
    if (!/\.(?:js|json|html|css)$/.test(file)) continue;
    for (const match of source.matchAll(/(?:^|["'`(\s=])(?:\.{1,2}\/)*\/?((?:assets(?:_lite)?|content)\/[A-Za-z0-9_./-]+\.(?:glb|png|jpe?g|webp|svg|json|ogg|mp3|wav|woff2?|bin\.gz))(?=["'`)\s?#]|$)/g)) {
      const asset = match[1];
      // These models are explicitly blocked by the runtime and release builder.
      if (ipRemoved.has(asset.replace(/^assets_lite\//, 'assets/'))) continue;
      if (internalAudio && ['js/audio_catalog.js', 'content/audio/manifest.json'].includes(file) && /^(?:assets|assets_lite)\/audio\//.test(asset)) {
        deferred.add(asset); continue;
      }
      checked.add(asset);
      // Full oversized GLBs are served as byte-preserving parts by fetchBuffer.
      if (!paths.has(asset) && !(asset.endsWith('.glb') && paths.has(asset + '.part0'))) {
        missing.push(`${file} → ${asset} không có trong bản dựng`);
      }
    }
  }
  return { checked: [...checked].sort(), deferred: [...deferred].sort(), missing };
}
