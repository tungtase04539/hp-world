export const MEDIA_WARMUP = 'data:audio/wav;base64,UklGRgQCAABXQVZFZm10IBAAAAABAAEAgLsAAAB3AQACABAAZGF0YeABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

// Keep this import-free: these calls must run in the original user activation.
export function primeAudio() {
  try {
    const ctx = window.__hpAudioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    void ctx.resume()?.catch(() => {});
  } catch {}
  try {
    const pool = window.__hpPrimedMedia ||= [];
    while (pool.length < 2) {
      const el = new Audio(); el.src = MEDIA_WARMUP; pool.push(el);
      void el.play()?.then(() => el.pause()).catch(() => {});
    }
  } catch {}
}
let listening = false;
export function resumeOnNextGesture() {
  if (listening) return;
  listening = true;
  const resume = () => {
    primeAudio();
    window.removeEventListener('pointerdown', resume, true);
    window.removeEventListener('keydown', resume, true);
    listening = false;
  };
  window.addEventListener('pointerdown', resume, { capture: true });
  window.addEventListener('keydown', resume, { capture: true });
}
