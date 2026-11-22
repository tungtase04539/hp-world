import { AnimationClip } from '../lib/three.module.js';
import { retargetMaleIdleClip } from './npc_idle_variant.js';

// The shop also spawns P4, whose only authored rest is seated. All three
// shopkeepers use the same planted N1 rotations as the street crowd.
export async function prepareRoomResident(gltf) {
  const { default: data } = await import('../content/npc4/idle_n1.json', { with: { type: 'json' } }).catch(() => ({}));
  const compatible = data?.tracks.every(track => gltf.scene.getObjectByName(track.bone)?.isBone);
  return { scene: gltf.scene, animations: compatible ? [retargetMaleIdleClip(gltf, data)] : [] };
}

const armTrack = track => /^(Left|Right)(Shoulder|Arm|ForeArm|Hand)\./.test(track.name);

// Keep the authored hand action and timing. The standing carrier supplies
// the feet, hips, spine, neck and head for one complete gesture cycle.
export function standingGesture(gesture, idle) {
  const body = idle.tracks.filter(track => !armTrack(track))
    .map(track => track.clone().scale(gesture.duration / idle.duration));
  return new AnimationClip(gesture.name, gesture.duration, [...body, ...gesture.tracks.filter(armTrack)]);
}

export function crowdStandingClips(source) {
  const idle = source.maleIdleClip ?? source.animations.find(clip => /^idle$/i.test(clip.name));
  if (!idle) return [];
  const clips = [idle];
  for (const clip of source.animations) {
    if (['Serve', 'Deliver', 'Carry', 'Exercise', 'Wave', 'Guitar'].includes(clip.name)) clips.push(standingGesture(clip, idle));
  }
  return clips;
}
