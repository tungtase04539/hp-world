# NQOC

Offline export and bundle tools for the six school/alumni outfits. Assets and
previews belong in the caller's output directory; this directory contains code.
No command downloads assets, changes refs, publishes, or edits the game pin.

1. `node build.mjs stage --input <nqoc_in> --prompts <routeM_prompts.json> --logo <owner.jpg> --permission <LOGO_PERMISSION.md> --gltfpack <library.js> --out <output>` verifies every input hash, the action IDs, P2 `_r1`, logo and encoder hashes, and both pinned reference skeletons. Optional `--references <file;file>` adds reference hashes to provenance.
2. Run Blender with `--background --factory-startup --threads 2 --python-exit-code 1 --python export.py -- --anim <anim.glb> --rig <rig.glb> --tag <tag> --sex male|female --drape none|gown|aodai --out <output>/export/<tag>`. Use `--reserve-tris 2` when a sleeve-logo quad is required. The two supported drape parameter sets are `--drape-set 1` and `2`; compare the measured results and retain the better set. The exporter uses the source 30 Hz grid and moves the imported NLA start from frame 1 to frame 0, preserving the original duration without an added hold frame. Post checks all eight durations against anim.glb and rejects any mismatch. The export JSON records FPS, strip ranges and the chosen set. After generating and measuring set 2 in a separate directory per P3/P4/P6, `post --out <output> --select-drape <alternatives>` compares the two receipts and retains the smallest worst gate violation across both tiers.
3. `node build.mjs post --out <output>` restores the eight clip names, freezes locomotion X/Z, corrects textures, applies permitted sleeve logos and the female name tag, packs geometry with an isolated 16 MiB JS stack, and records structural/motion/colour/drape evidence in `metrics.json`. It processes every file even when an acceptance metric fails. `--tag P1` and `--export <directory>` support a targeted repeat.
4. `node build.mjs pack --out <output> [--dest <fresh directory>]` regenerates manifest facts and writes canonical ustar bytes. `node build.mjs verify --tar <bundle.tar>` independently checks hashes, names, structure and map dimensions. Verification does not instantiate an image encoder or load gltfpack.
5. `node preview.mjs --out <output>` acquires one GPU lease and renders the two tiers, every clip, both views and the 2 m decal crops using the game's lighting, tone mapping and FOV. Originals and the contact sheets stay in `<output>/preview`.
6. `node build.mjs dry --out <output>` requires the job's `deadline.mjs`, writes dangling objects and a private temporary index, then runs the existing asset checker in a detached base worktree. It removes only its own symlinks/worktree and leaves every ref unchanged.

Use a command deadline around each invocation. `post` finishing is not a GO:
run `node audit.mjs --out <output>` and check its nonzero exit, `metrics.json.failures`, drape results, the visual review, regression logs,
and the final report. A drape failure is recorded for the downstream body-only
decision; other failed required gates prevent GO. The colour correction applies
the specified bounded Lab lightness ratio once and reports an out-of-tolerance
median instead of relaxing that bound. Source motion is retained apart from the
specified in-place correction, so source seam/foot-slide failures remain visible.
