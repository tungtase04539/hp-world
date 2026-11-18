await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
// Owner NQSYNC1 items 1–2: only the reviewed ceremony layer and dispatch.
// Undo those exact blocks to recover the pinned live-hotfix base, including
// every byte of the NQCROWD1 sole path. Its older provenance check then chains on.
const reviewed = [
  [
    "  const oldClip = rig.playClip.bind(rig); // NQSYNC1\n",
    ""
  ],
  [
    "  // NQSYNC1: ceremony poses are baked once per loaded skeleton, then blended\n  // over its normal mixer. No per-frame IK, allocations, or work on idle crowds.\n  let ceremonyKind = 0, ceremonyTime = 0, ceremonyWeight = 0, ceremonyPose = null;\n  function bakeCeremonyPose() {\n    if (!riderArms) return null;\n    const rows = rideRest.filter(([b]) => /^(Hips|Spine|Spine01|Spine02|neck|Head|(?:Left|Right)(?:Shoulder|Arm|ForeArm|Hand|UpLeg|Leg|Foot|ToeBase))$/.test(b.name));\n    const before = rows.map(([b]) => b.quaternion.clone()), saved = rideRest.map(([b]) => [b.position.clone(), b.quaternion.clone()]);\n    const hipsBefore = riderHips?.position.clone(), hipsRest = rideRest.find(([b]) => b === riderHips)?.[1];\n    const isArm = rows.map(([b]) => /Shoulder|Arm|Hand/.test(b.name));\n    const reset = () => { for (const [b, p, q] of rideRest) { b.position.copy(p); b.quaternion.copy(q); } root.updateMatrixWorld(true); };\n    const capture = () => rows.map(([b]) => b.quaternion.clone());\n    reset();\n    const shoulders = riderArms.map(([arm]) => rig.group.worldToLocal(arm.getWorldPosition(new THREE.Vector3())));\n    const h = (shoulders[0].y + shoulders[1].y) / 2, size = Math.max(.5, h / 1.4);\n    // Attention: both arm segments point down beside the body, never to the brow.\n    for (let i = 0; i < riderArms.length; i++) {\n      const [arm, fore, palm, side] = riderArms[i], p = shoulders[i];\n      rig.group.localToWorld(target.set(p.x + side * .025 * size, p.y - .4 * size, p.z));\n      aim(arm, fore, target);\n      fore.getWorldPosition(target); target.y -= .4 * size;\n      aim(fore, palm, target);\n    }\n    const attention = capture(), clap = [];\n    for (const spread of [.18, .04]) {\n      reset();\n      solve(riderArms, [spread * size, h - .23 * size, .32 * size], [.8, -.7, 0]);\n      for (const [, , palm, side] of riderArms) {\n        rig.group.getWorldQuaternion(turn);\n        turn.multiply(localTurn.setFromAxisAngle(axis.set(0, 1, 0), -side * Math.PI / 2));\n        palm.parent.getWorldQuaternion(parentQ); palm.quaternion.copy(parentQ.invert().multiply(turn));\n      }\n      clap.push(capture());\n    }\n    for (let i = 0; i < rideRest.length; i++) { const b = rideRest[i][0]; b.position.copy(saved[i][0]); b.quaternion.copy(saved[i][1]); }\n    let applied = false;\n    return {\n      restore() { if (applied) { for (let i = 0; i < rows.length; i++) rows[i][0].quaternion.copy(before[i]); if (hipsBefore) riderHips.position.copy(hipsBefore); applied = false; } },\n      apply(kind, time, weight) {\n        const beat = (1 - Math.cos(Math.max(0, time - .25) * Math.PI * 4)) / 2;\n        for (let i = 0; i < rows.length; i++) {\n          const b = rows[i][0]; before[i].copy(b.quaternion);\n          if (kind === -1) b.quaternion.slerp(attention[i], weight);\n          else if (isArm[i]) b.quaternion.slerp(localTurn.copy(clap[0][i]).slerp(clap[1][i], beat), weight);\n        }\n        if (hipsBefore) { hipsBefore.copy(riderHips.position); if (kind === -1) riderHips.position.lerp(hipsRest, weight); }\n        applied = true;\n      },\n    };\n  }\n  function poseCeremony(dt, procedural) {\n    if (!ceremonyKind && !ceremonyWeight) return;\n    ceremonyTime += dt;\n    const active = !!ceremonyKind && !procedural && !riding && !phone && !held && !hold && rig.emoteId() === ceremonyKind && (ceremonyKind !== 3 || ceremonyTime < 2.4);\n    ceremonyWeight = Math.max(0, Math.min(1, ceremonyWeight + (active ? 1 : -1) * dt / .22));\n    if (!ceremonyWeight) { ceremonyKind = 0; return; }\n    ceremonyPose ??= bakeCeremonyPose();\n    if (!procedural) ceremonyPose?.apply(ceremonyKind, ceremonyTime, ceremonyWeight * ceremonyWeight * (3 - 2 * ceremonyWeight));\n  }\n  // NQSYNC1 end: alignSoles and its remote optimization below remain exact.\n",
    ""
  ],
  [
    "  const compatibility = () => !!((rig.outfitId() && !costume && !liveOverride()) || rig.propId() || (rig.emoteId() && rig.emoteId() !== 1 && rig.emoteId() !== 3 && !(rig.emoteId() === -1 && ceremonyKind === -1))); // NQSYNC1\n",
    "  const compatibility = () => !!((rig.outfitId() && !costume && !liveOverride()) || rig.propId() || (rig.emoteId() && rig.emoteId() !== 1));\n"
  ],
  [
    "    ceremonyPose?.restore(); ceremonyPose = null; // NQSYNC1: rebuild for gender/LOD swaps.\n",
    ""
  ],
  [
    "  rig.playEmote = (id) => { const ok = oldPlay(id); if (ok && id === 1) waveLeft = 2; if (ok) { ceremonyKind = id === 3 ? 3 : 0; ceremonyTime = 0; if (ceremonyKind) waveLeft = 0; } return ok; }; // NQSYNC1\n  rig.playClip = c => { const ok = oldClip(c); if (ok) { ceremonyKind = c.nqAttention === true ? -1 : 0; ceremonyTime = 0; if (ceremonyKind) waveLeft = 0; } return ok; }; // NQSYNC1\n",
    "  rig.playEmote = (id) => { const ok = oldPlay(id); if (ok && id === 1) waveLeft = 2; return ok; };\n"
  ],
  [
    "    ceremonyPose?.restore(); // NQSYNC1: restore before the next mixer/idle layer, including low cadence ticks.\n",
    ""
  ],
  [
    "    poseCeremony(dt, useProcedural); // NQSYNC1: clap only touches the upper body.\n    // Attention also uncrosses the female Idle legs; ground that result with the exact existing solver.\n    if (ceremonyKind === -1 && ceremonyWeight && !useProcedural) { root.position.y = rootBaseY; alignSoles(); }\n",
    ""
  ]
];
const sha=s=>createHash('sha256').update(s).digest('hex');
export function undoNqSync1(source) {
  for(const [added,prior] of reviewed){assert.equal(source.split(added).length,2,'reviewed NQSYNC1 block occurs exactly once');source=source.replace(added,()=>prior);}
  assert.equal(sha(source),'36c09173fcdcf9eb0684b46a2046c288518d70da59ce184d85b28c2b0150810f','all other approved N1 bytes, including alignSoles, stay exact');
  return source;
}
test('NQSYNC1 repin: exact current hash and approved base plus only reviewed gesture blocks',async()=>{
  const read=f=>readFileSync(new URL('../../'+f,import.meta.url),'utf8'),source=read('js/n1_character.js');
  for(const file of ['tests/npcidle3.test.mjs','tests/npcidle4.test.mjs'])assert.equal(read(file).match(/file === 'js\/n1_character\.js' \? '([0-9a-f]{64})'/)?.[1],sha(source),file);
  undoNqSync1((await import('./fbsalute_repin.test.mjs')).undoFbSalute(source)); // FBSALUTE: later reviewed layer, undone first.
});
