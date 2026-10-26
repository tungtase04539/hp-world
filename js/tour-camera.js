import { tx } from './i18n.js';
const catalog = fetch(new URL('../content/tour/intros.json', import.meta.url)).then(r => r.ok ? r.json() : {}).catch(() => ({}));

export function introFrames(shot, reduced) {
  return reduced ? [shot.frames[0], shot.frames[0]] : shot.frames;
}

export function initTourCamera({ cine, camera, renderer, scene, tier, releaseKeys, account = () => 'device' }) {
  let active = null, destroyed = false, queue = Promise.resolve();
  // Reuse the city's already loaded meshes/textures; compile shot views before use.
  const ready = catalog.then(async shots => {
    if (renderer?.compileAsync) {
      const preview = camera.clone();
      for (const shot of Object.values(shots)) {
        if (destroyed) break;
        preview.position.fromArray(shot.frames[0].pos); preview.lookAt(...shot.frames[0].look);
        try { await renderer.compileAsync(scene, preview); } catch {}
      }
    }
    return shots;
  });
  const style = document.createElement('style');
  style.textContent = 'body.tour-camera > :not(#scene):not(#tour-camera):not(script):not(style):not(link){visibility:hidden!important}#tour-camera{position:fixed;inset:0;z-index:2147483000;display:grid;align-content:end;justify-items:center;padding:24px 16px max(24px,env(safe-area-inset-bottom));box-sizing:border-box}#tour-camera[hidden]{display:none}#tour-camera button{min-height:52px;background:var(--pc-color-deep,#092a2e);color:#fff3db;border:2px solid #ffd178;border-radius:24px;padding:12px 24px;font:600 16px sans-serif}';
  document.head.append(style);
  const root = document.createElement('div'); root.id = 'tour-camera'; root.className = 'pc-kit'; root.hidden = true;
  const skip = document.createElement('button'); skip.type = 'button'; root.append(skip); document.body.append(root);
  const emit = (id, skipped) => window.dispatchEvent(new CustomEvent('hp3d:landmark-intro-done', { detail: { id, skipped } }));
  function finish(skipped) {
    if (!active) return;
    const a = active; active = null; clearTimeout(a.timer);
    cine.stop(); camera.position.copy(a.pos); camera.quaternion.copy(a.quat);
    root.hidden = true; document.body.classList.remove('tour-camera'); releaseKeys?.();
    try { localStorage.setItem(a.key, '1'); } catch {}
    a.focus?.focus?.({ preventScroll: true }); emit(a.id, skipped); a.resolve();
  }
  function key(e) {
    if (!active) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (['Escape', 'Space', 'Enter'].includes(e.code)) finish(true);
  }
  skip.onclick = () => finish(true);
  window.addEventListener('keydown', key, true);
  const request = e => {
    const { id, force = false, shot: variant } = e.detail || {};
    if (typeof id !== 'string' || id.length > 64) return;
    const owner = String(account() || 'device');
    queue = queue.then(async () => {
      const shots = await ready;
      if (destroyed) return;
      const shot = shots[variant==='finale'?`${id}#finale`:id]??shots[id], key = `hp3d.tour.intro.v1:${encodeURIComponent(owner)}:${id}`;
      let seen = false; try { seen = localStorage.getItem(key) === '1'; } catch {}
      if (!shot || (seen && !force) || cine.active) { emit(id, true); return; }
      await new Promise(resolve => {
        active = { id, key, resolve, pos: camera.position.clone(), quat: camera.quaternion.clone(), focus: document.activeElement };
        releaseKeys?.(); document.body.classList.add('tour-camera'); root.hidden = false;
        skip.textContent = tx({ vi: 'Bỏ qua · Esc', en: 'Skip · Esc' }); skip.focus({ preventScroll: true });
        const reduced = tier <= 1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        cine.play(introFrames(shot, reduced), shot.seconds, () => finish(false)); cine.update(0);
        active.timer = setTimeout(() => finish(false), shot.seconds * 1000 + 150);
      });
    }).catch(() => { if (active) finish(true); else emit(id, true); });
  };
  window.addEventListener('hp3d:landmark-intro', request);
  return { get active() { return !!active; }, destroy() { destroyed = true; finish(true); window.removeEventListener('hp3d:landmark-intro', request); window.removeEventListener('keydown', key, true); root.remove(); style.remove(); } };
}
