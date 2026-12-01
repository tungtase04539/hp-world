// Count the ORIGINAL runner-mapped lease; never acquire an additional lease.
import { acquireGpu as original, gpuChromeArgs } from '../../../../tools/qa/gpulock.mjs';
export { gpuChromeArgs };
export const gpuLease = { acquisitions: 0, releases: 0, active: 0 };
export async function acquireGpu(...args) {
  const release = await original(...args); gpuLease.acquisitions++; gpuLease.active++;
  let released = false;
  return () => {
    if (released) return; released = true;
    try { return release(); } finally { gpuLease.releases++; gpuLease.active--; }
  };
}
