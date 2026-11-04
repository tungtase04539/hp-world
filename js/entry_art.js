const ART = 'assets/brand/ui3-out/';

// The synchronous head bootstrap owns initial URLs. Theme changes replace the
// complete picture candidate set before brand.js writes its legacy fallback src.
// A single candidate per media range prevents a DPR/cache upgrade on phones.
export function syncEntryArt(root = document) {
  const theme = window.hp3dTheme.getTheme() === 'night' ? 'night' : 'day';
  for (const image of root.querySelectorAll('[data-out-hero]')) {
    if (image.closest('[hidden],.hidden')) continue;
    const full = `${ART}hero-${theme}.webp`;
    const source = image.parentElement.querySelector('source');
    const phone = `${ART}hero-${theme}-720.webp`;
    if (source && source.getAttribute('srcset') !== phone) source.srcset = phone;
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
