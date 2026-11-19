await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
// FBSALUTE (flag ceremony seen by other players): js/n1_character.js gains only the grounded-height
// reuse for a REMOTE rig holding the attention pose. alignSoles itself, the NQCROWD1 remote sole path,
// the NQSYNC1 ceremony layer and the local/preview path keep every byte. Undo exactly these blocks to
// recover the previous pin; the older NQSYNC1 -> NQCROWD1 provenance checks then chain on.
const reviewed = [
  [
    "  let ceremonyGroundFor = null, ceremonyGroundY = 0, ceremonyGroundScale = 1, ceremonyGroundAge = 0; // FBSALUTE\n",
    ""
  ],
  [
    "      } else {\n        maleIdleRootY = null;\n        // FBSALUTE: while a remote rig holds attention the ceremony layer below sets the height (cached or solved).\n        if (!(ceremonyGroundFor && ceremonyKind === -1 && !useProcedural && !riding && !phone && !held && !hold && rig.emoteId() === -1)) alignSoles();\n      }\n",
    "      } else { maleIdleRootY = null; alignSoles(); }\n"
  ],
  [
    "    // FBSALUTE: a fully blended attention pose is constant, so a remote crowd standing at attention reuses\n    // its solved height (same solver, solved again at least once a second) instead of solving every frame.\n    if (ceremonyKind === -1 && ceremonyWeight && !useProcedural) {\n      const steady = remoteSoleMatrices && ceremonyWeight === 1 ? ceremonyPose : null;\n      if (steady && ceremonyGroundFor === steady && ceremonyGroundScale === rig.group.scale.y && (ceremonyGroundAge += dt) < 1) root.position.y = ceremonyGroundY;\n      else { root.position.y = rootBaseY; alignSoles(); ceremonyGroundFor = steady; ceremonyGroundY = root.position.y; ceremonyGroundScale = rig.group.scale.y; ceremonyGroundAge = 0; }\n    } else ceremonyGroundFor = null;\n",
    "    if (ceremonyKind === -1 && ceremonyWeight && !useProcedural) { root.position.y = rootBaseY; alignSoles(); }\n"
  ]
];
const {undoGrip1}=await import('../nq/grip1_repin.test.mjs');
const sha=s=>createHash('sha256').update(s).digest('hex');
export function undoFbSalute(source) {
  source = undoGrip1(source); // GRIP1: reviewed normalized-weight correction.
  // GESTURE1: undo the reviewed opt-in layer without registering nested asynchronous tests.
  for(const block of ["// GESTURE1: opt-in post-animation layers; no campus import in the city rig.\nconst postAnimationLayers = new Set();\nexport function addN1PostAnimation(layer) { postAnimationLayers.add(layer); return () => postAnimationLayers.delete(layer); }\n\n", "    for (const layer of postAnimationLayers) layer(rig, dt); // GESTURE1\n"]){assert.equal(source.split(block).length,2,'reviewed GESTURE1 block occurs exactly once');source=source.replace(block,'');}
  assert.equal(sha(source),'dd020455f8a494212cb31ff09c0cbdf339463ec86a9fb2c0462660cf3a549045','GESTURE1 recovers the exact prior hotfix pin');
  for(const [added,prior] of reviewed){assert.equal(source.split(added).length,2,'reviewed FBSALUTE block occurs exactly once');source=source.replace(added,()=>prior);}
  assert.equal(sha(source),'370d5c0e26e19b1ee87c0c9018095a4312e3d04127c305ccb0f85bcf0cf55542','all other approved N1 bytes, including alignSoles and the NQSYNC1 layer, stay exact');
  return source;
}
test('FBSALUTE repin: exact current hash and the previous pin plus only the reviewed attention-ground blocks',async()=>{
  const read=f=>readFileSync(new URL('../../'+f,import.meta.url),'utf8'),source=read('js/n1_character.js');
  for(const file of ['tests/npcidle3.test.mjs','tests/npcidle4.test.mjs'])assert.equal(read(file).match(/file === 'js\/n1_character\.js' \? '([0-9a-f]{64})'/)?.[1],sha(source),file);
  const previous=undoFbSalute(source);
  // The solver and its remote optimisation are byte-identical: the new code only decides WHEN to call it.
  const solver=s=>s.slice(s.indexOf('  function alignSoles() {'),s.indexOf('  const shoulder = new THREE.Vector3(), elbow'));
  assert.ok(solver(source).length>1500);assert.equal(solver(source),solver(previous));
  // Only a rig created with remoteSoles can take the reuse path; the local player and previews never do.
  assert.equal(source.split('const steady = remoteSoleMatrices && ceremonyWeight === 1 ? ceremonyPose : null;').length,2);
  assert.equal(source.split('ceremonyGroundFor = ').length,4,'set only at its declaration, by `steady`, and cleared');
  (await import('./nqsync1_repin.test.mjs')).undoNqSync1(previous);
});
