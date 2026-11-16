#!/usr/bin/env node
// Deterministic numeric Idle candidates from the immutable male/female N1 assets.
// No texture decode, network, asset rewrite or resampling.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Quaternion } from '../../lib/three.core.js';
import { readGlb } from '../lib/glb_io.mjs';
import { accessorData } from '../npc4_lite_geom.mjs';

export const ASSET_PIN = '9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e';
export const SOURCE_PATH = 'assets/N1_Nam.glb';
const root = fileURLToPath(new URL('../../', import.meta.url));
export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export function pinnedAsset(file, pin = ASSET_PIN) {
  return execFileSync('git', ['-C', root, 'cat-file', 'blob', `${pin}:${file}`], {
    timeout: 30000, maxBuffer: 80 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
  });
}

// Also used by the regression's independent FK reconstruction. Keep the
// original node hierarchy and TRS, including unanimated endpoint bones.
export async function numericRig(bytes) {
  const glb = readGlb(bytes), j = glb.json;
  const joints = new Set((j.skins ?? []).flatMap(s => s.joints));
  const nodes = j.nodes.map((n, i) => ({ name: n.name ?? '', bone: joints.has(i),
    children: n.children ?? [], position: n.translation ?? [0, 0, 0],
    quaternion: n.rotation ?? [0, 0, 0, 1], scale: n.scale ?? [1, 1, 1],
    ...(n.matrix ? { matrix: n.matrix } : {}),
  }));
  const clips = await Promise.all((j.animations ?? []).map(async a => ({ name: a.name,
    tracks: await Promise.all(a.channels.map(async c => {
      const s = a.samplers[c.sampler];
      if (!['LINEAR', 'STEP'].includes(s.interpolation ?? 'LINEAR')) throw new Error('Unsupported interpolation');
      return { bone: j.nodes[c.target.node].name, path: c.target.path,
        interpolation: s.interpolation ?? 'LINEAR',
        times: Array.from(await accessorData(glb, s.input)),
        values: Array.from(await accessorData(glb, s.output)) };
    })),
  })));
  return { nodes, roots: j.scenes[j.scene ?? 0].nodes, clips };
}

async function extractClip(bytes, name) {
  const rig = await numericRig(bytes), idle = rig.clips.find(c => c.name === name);
  if (!idle) throw new Error(`N1 ${name} missing`);
  const tracks = idle.tracks.filter(t => t.path === 'rotation').map(t => ({ bone: t.bone,
    rest: rig.nodes.find(n => n.name === t.bone).quaternion,
    times: t.times, values: t.values, interpolation: t.interpolation,
  }));
  if (tracks.length !== 24 || new Set(tracks.map(t => t.bone)).size !== 24) throw new Error('Expected 24 male N1 rotation tracks');
  const duration = Math.max(...tracks.map(t => t.times.at(-1)));
  // Close the candidate copies over 0.3 seconds. The original male tracks
  // remain byte-identical to NPCIDLE1; the female copy uses its same seam fix.
  // The authored GLBs and female runtime path remain untouched.
  for (const track of tracks) {
    const first = new Quaternion().fromArray(track.values), q = new Quaternion();
    for (let k = 0; k < track.times.length; k++) {
      const t = Math.max(0, Math.min(1, (track.times[k] - (duration - .3)) / .3));
      if (t) q.fromArray(track.values, k * 4).slerp(first, t * t * (3 - 2 * t)).normalize().toArray(track.values, k * 4);
    }
  }
  return { name: 'Idle', duration, loopBlendSeconds: .3, tracks };
}

export async function extractIdle(bytes = pinnedAsset(SOURCE_PATH)) {
  const femalePath = 'assets/N1_Nu.glb', femaleBytes = pinnedAsset(femalePath);
  return { schema: 1, source: { pin: ASSET_PIN, path: SOURCE_PATH, sha256: hash(bytes) },
    ...await extractClip(bytes, 'Idle'),
    female: { source: { pin: ASSET_PIN, path: femalePath, sha256: hash(femaleBytes) },
      ...await extractClip(femaleBytes, 'Idle') } };
}
export const serializeIdle = data => JSON.stringify(data) + '\n';

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = process.argv[2] ?? fileURLToPath(new URL('../../content/npc4/idle_n1.json', import.meta.url));
  const bytes = serializeIdle(await extractIdle());
  fs.writeFileSync(output, bytes);
  console.log(JSON.stringify({ output, bytes: Buffer.byteLength(bytes), sha256: hash(bytes), source: SOURCE_PATH, pin: ASSET_PIN }));
}
