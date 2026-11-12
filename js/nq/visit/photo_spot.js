export function createPhotoSpot({ x, z, radius = 4, events = globalThis, emit }) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius) || radius < 0) {
    throw new TypeError('invalid_photo_spot');
  }
  let disposed = false;
  const publish = emit ?? (detail => events?.dispatchEvent?.(new CustomEvent('hp3d:nq', { detail })));
  function shoot(position) {
    if (disposed || !Number.isFinite(position?.x) || !Number.isFinite(position?.z)) return false;
    if (Math.hypot(position.x - x, position.z - z) > radius) return false;
    publish(Object.freeze({ type: 'photo_taken', spot: 'nq_photo' }));
    return true;
  }
  const onShot = event => shoot(event?.detail?.position);
  events?.addEventListener?.('hp-photo-shot', onShot);
  return Object.freeze({
    shoot,
    dispose() {
      if (disposed) return;
      disposed = true;
      events?.removeEventListener?.('hp-photo-shot', onShot);
    },
  });
}
