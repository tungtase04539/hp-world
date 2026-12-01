const ART = 'assets/brand/ui3-out/';

// The synchronous head bootstrap owns initial URLs. Theme changes replace the
// complete picture candidate set before brand.js writes its legacy fallback src.
// A13F: both 720 candidates miss the quality/byte gate; phones use the full hero.
export function syncEntryArt(root = document) {
  const theme = window.hp3dTheme.getTheme() === 'night' ? 'night' : 'day';
  for (const image of root.querySelectorAll('[data-out-hero]')) {
    if (image.closest('[hidden],.hidden')) continue;
    const full = `${ART}hero-${theme}.webp`;
    if (image.getAttribute('srcset') !== full) image.srcset = full;
    if (image.getAttribute('src') !== full) image.src = full;
  }
}

if (typeof window !== 'undefined' && window.hp3dTheme) {
  window.addEventListener('hp3d:theme-change', syncEntryArt.bind(null, document));
}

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
