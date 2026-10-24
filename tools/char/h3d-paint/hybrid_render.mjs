// Render under the machine-wide GPU lock; spawn directly so Windows paths retain spaces.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { acquireGpu } from '../../qa/gpulock.mjs';
const release = await acquireGpu('hybrid Blender review', 180000, 'dgpu');
try {
  const child = spawn('C:/Program Files/Blender Foundation/Blender 5.2/blender.exe',
    ['--background', '--python', fileURLToPath(new URL('hybrid_render.py', import.meta.url))],
    { windowsHide: true, stdio: 'inherit' });
  const code = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', resolve);
  });
  if (code !== 0) throw new Error(`Blender exited ${code}`);
} finally { release(); }
