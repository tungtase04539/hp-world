// Hidden landing/loading nodes must not own decoded bitmaps during 3D play.
// Browser caches may retain compressed resources; eviction is browser-owned.
export function releaseEntryArt(root) {
  if (!root) return;
  // The hidden day/night card also owns the hero through a CSS background.
  // Override it on this screen only; a later admission queue keeps its own art.
  root.style.setProperty('--out-hero', 'none');
  root.style.setProperty('--out-wall', 'none');
  for (const source of root.querySelectorAll('source')) source.removeAttribute('srcset');
  for (const image of root.querySelectorAll('img')) {
    image.removeAttribute('srcset');
    image.removeAttribute('src');
    image.remove();
  }
}
