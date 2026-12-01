// Serial Blender review through the machine-wide dGPU lock.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { acquireGpu } from '../../qa/gpulock.mjs';
const release = await acquireGpu('Meshy Blender review', 180000, 'dgpu');
try {
  const child = spawn('C:/Program Files/Blender Foundation/Blender 5.2/blender.exe',
    ['--background', '--python-exit-code', '1', '--python', fileURLToPath(new URL('render.py', import.meta.url)), '--', ...process.argv.slice(2)],
    { windowsHide: true, stdio: 'inherit' });
  const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('exit', resolve); });
  if (code !== 0) throw new Error(`Blender exited ${code}`);
} finally { release(); }
