// DACAU2A Task 5 authorizes exactly this additive method. Keep the historical
// character bytes, including playEmote/tickEmote, pinned everywhere else.
export const SHUTTLE_PLAY_CLIP = `    playClip(clip) {
      if (!clip || !Array.isArray(clip.keys) || !clip.keys.length || clip.keys.some(k => !Number.isFinite(k.t) || !k.bones)) return false;
      restEm();
      const bones = new Set();
      for (const k of clip.keys) for (const n in k.bones) if (B[n]) bones.add(n);
      const base = {};
      for (const n of bones) base[n] = [B[n].rotation.x, B[n].rotation.y, B[n].rotation.z];
      em = { id: -1, clip, t: 0, dur: Math.max(0.001, clip.keys[clip.keys.length - 1].t), base, bones, fade: 0, stopping: false,
        legs: bones.has('legL') || bones.has('legR'), hipY: B.hips.position.y };
      return true;
    },
`;

export function withShuttlePlayClip(dispatch) {
  const anchor = '    stopEmote() {';
  if (dispatch.includes('    playClip(') || dispatch.split(anchor).length !== 2)
    throw Error('Expected the historical character with one stopEmote and no playClip');
  return dispatch.replace(anchor, SHUTTLE_PLAY_CLIP + anchor);
}
