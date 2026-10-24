---
title: N1 version 3 concept match
created: 2026-10-24
status: done
baseline_commit: 178234a
context: []
---
<frozen-after-approval>
## Intent
Improve the approved N1 pair toward the sunburst concept: young Vietnamese semi-realistic stylized faces, natural skin and voluminous card hairstyles. The project owner explicitly authorized implementation, rendering, diagnostics and a local script/documentation commit in the task.
## Boundaries & Constraints
Always retain MakeHuman CC0 geometry/rig and document provenance; use the owner-requested oa_image CLI with its shared USD40 budget; preserve neck seam, web skinning and animation. Use ports 9520–9539 and gpulock for GPU work. Never commit generated heavy images, blends or GLBs or push remotely.
</frozen-after-approval>
## Code Map
- tools/char/mh/build_mh.py: existing CC0 pipeline, materials, retarget and render.
- tools/char/mh/classes.py: macro and region targets.
- tools/char/v3/: new face settings, skin projection, hair cards and build entry point.
- tools/char/preview.html, shoot_preview.mjs: Three.js validation and statistics.
- KNOWLEDGE.md section 10: reproducible commands, findings and limitations.
## Tasks & Acceptance
- [x] Build two revised faces with explicit Asian macro and region targets.
- [x] Generate front/profile skin references and hair atlas through owner CLI; preserve prompts and measured cost. Project references into original skin UV with feathered neck transition.
- [x] Script male messy short cards and female low ponytail with crown volume and bangs; alpha mask, stable depth writing, reduced lite geometry.
- [x] Render natural pose four views plus matching face closeups; create concept/v2/v3 comparison and sheet at requested external paths.
- [x] Extend v3 preview, capture full/dGPU and lite/iGPU with actual renderer and triangle/draw statistics; run full/lite diag.
- [x] Inspect images, apply one correction pass, document remaining gaps and commit source/docs only.
Acceptance: Given generated v3 models, when opened in preview, then both models load without JS errors and hair masks/rigs remain valid. Given render output, when inspected, then arms rest beside body and female hair has visible crown volume and a low ponytail. Given budget ledger, when generation finishes, then shared total remains below USD40 with new costs reported. Given git index, when committing, then only scripts and documentation are staged.
## Verification
Blender build and JSON logs; visual inspection of face, side, rear and web captures; full/lite diagnostics and git diff checks.
## Spec Change Log
## Design Notes
Keep version 2 runnable. Version 3 is an opt-in pipeline and preview mode. Generated AI output is original project-owned content dedicated CC0; no third-party image pixels are sampled from concept.

## Review findings and corrections
- Independent blind/edge reviews: v3 unnecessarily depended on v1 GLBs and missing portrait calibration defaults differed from this run. Both fixed; prepare_textures.py preserves measured JSON.
- Visual review: UV landmark registration removed duplicated eyes/lips; BVH hair placement removed scalp intersections; stray side-lock ribbons removed.
- Web review: clear nonbone memberships after DEC; keep skin undecimated in lite because reduced skin surfaces produced visible neck/arm artifacts. Latest lite web capture is clean, 0 errors.
- v2 smoke build passed, all four GLBs pass check_glb.py, full/lite diagnostics pass.
- Final RTX4060 full and Radeon890M lite previews each completed all 4 scenes with errors=[]; pair Idle21 draw calls, 50-person crowd501 calls. Full/lite game diagnostics both passed.

## Suggested Review Order

- Start with the opt-in entry point and preserved v2 path.
  [build_v3.py:1](build_v3.py#L1)
- Inspect facial shape and UV landmark registration.
  [face.py:1](face.py#L1), [skin.py:1](skin.py#L1)
- Inspect head-conforming cards and export cleanup.
  [hair.py:1](hair.py#L1), [build_mh.py:362](../mh/build_mh.py#L362)
- Review tier-specific web loading and asset provenance.
  [preview.html:92](../preview.html#L92), [ASSETS_USED.md:1](../ASSETS_USED.md#L1)
