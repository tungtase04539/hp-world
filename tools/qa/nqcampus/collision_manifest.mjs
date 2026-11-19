// NQCOLLIDE4: shared source manifests must load independently of either CLI.
export const COLLISION_RUNTIME_FILES=Object.freeze([
  'js/lm/thptnq_campus.js','js/lm/thptnq_geometry.js','js/lm/thptnq_detail.js',
  'js/main.js','js/footprints.js','js/clearance.js','js/world.js','js/nq/interior/controller.js',
]);
export const MERGE_RUNTIME_FILES=Object.freeze([...COLLISION_RUNTIME_FILES,
  'js/cam_volumes.js','js/lm/place_signs.js','js/lm/place_sign_face.js',
  'js/nq/world/door_signs.js','js/nq/yard/acts.js','js/nq/site.js',
  'js/n1_character.js','js/shared/nq_attention.js','js/nq/glue/install.js',
]);
