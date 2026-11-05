// tests/net/register.mjs — đăng ký loader.mjs + DOM tối thiểu (canvas 2D giả) cho test node của js/net.
import { register } from 'node:module';
register('./loader.mjs', import.meta.url);

// No rasterisation: callers still need correctly sized, independent RGBA buffers.
const imageData = (width, height) => ({ data: new Uint8ClampedArray(width * height * 4), width, height });
const ctx2d = new Proxy({}, {
  get(t, k) {
    if (k in t) return t[k];
    if (k === 'measureText') return (s) => ({ width: String(s).length * 14, actualBoundingBoxAscent: 26, actualBoundingBoxDescent: 7 });
    if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} });
    if (k === 'getImageData') return (_x, _y, width, height) => imageData(width, height);
    if (k === 'createImageData') return (width, height) => imageData(width, height);
    return () => {};
  },
  set(t, k, v) { t[k] = v; return true; },
});
globalThis.document = globalThis.document || {
  createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx2d, toDataURL: () => '' }),
};
// node 21+ đã có navigator (chỉ đọc) — không cần giả
if (!globalThis.document.addEventListener) globalThis.document.addEventListener = () => {};
if (!globalThis.document.removeEventListener) globalThis.document.removeEventListener = () => {};
globalThis.window = globalThis.window || globalThis;
globalThis.location = globalThis.location || { search: '', hostname: 'localhost', pathname: '/', href: 'http://localhost/', origin: 'http://localhost' };
