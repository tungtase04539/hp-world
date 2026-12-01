// A6: rasterise a single padded sign and its gamma-correct mip chain off-thread.
import { createSignPainter } from './shopsign_atlas.js';
let paint;
self.onmessage = event => {
  const job = event.data;
  if (job.type === 'init') { paint = createSignPainter(job.layout, job.signs, new OffscreenCanvas(1, 1)); return; }
  if (job.type !== 'draw') return;
  const start = performance.now(), mips = paint(job.id);
  self.postMessage({ cell: job.cell, id: job.id, version: job.version, mips, ms: performance.now() - start }, mips.map(m => m.buffer));
};
