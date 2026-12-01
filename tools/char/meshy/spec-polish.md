---
title: A1 N1 Meshy polish
type: bugfix
created: 2026-10-24
status: done
baseline_commit: 88b1af2
review_loop_iteration: 0
---

<frozen-after-approval reason="User authorized comprehensive work 24/10">
## Intent
Improve N1 close-up faces, waving underarms, coarse hands and female hair. Deliver reproducible local assets, matched before/after evidence and rebuilt male/female videos.
## Boundaries & Constraints
Preserve 29,900/14,900 triangles, 2048/1024 PNGs, 24 bones and all existing sex-specific motions. Reach ten unique clips per sex; female baseline actually contains nine. Meshy <=100 credits, images <=$2, at most three concurrent own Meshy tasks. Keys only from designated files. GPU through gpulock commands saved in .sh, no ports9100–9101, no push/release. Keep old videos as *_v3.mp4, free disk >45GB before large downloads. Stop owned browsers/servers.
</frozen-after-approval>

## Code Map
- `polish_common.py`: CPU GLB packing, accessors, UV raster helpers.
- `polish.py`: localized edits, registered concept face bake and reports.
- `polish_render.py`: matched camera comparison crops.
- `polish_motion.mjs`: one resumable female catalog clip, preserve nine originals.
- `polish_commands.sh`: locked rendering/export/video commands.
- `polish_validate.py`: nonvisual invariants and preservation.

## Tasks & Acceptance
- [x] Preserve originals and supplement female WalkHappy with catalog female performance.
- [x] Edit both web tiers with face registration, seam-consistent underarm skin smoothing, hand shaping and hair cleanup.
- [x] Render matched crops and inspect results; generate requested comparison JPEG.
- [x] Validate four GLBs and rebuild both MP4s; inspect decoded frames.
- [x] Record evidence, costs, limitations and KNOWLEDGE §10; commit.

Acceptance: Given original GLBs, when polishing runs, then topology, skin size, PBR map dimensions and original clip accessors stay unchanged. Given concept close-up, face front/q34 images show aligned eyes, nose and lips without projection onto hair/back. Given Wave, localized correction does not introduce tearing. Given before/after assets, comparison cameras/lighting/frame agree. Given video commands, two H.264 720×1080/30fps videos contain ten distinct actions with Vietnamese labels.

## Design Notes
Use CPU edits to preserve animation bytes. Register close-up landmark positions in metres, with surface visibility, front normal and skin masks. Hair and finger changes are limited by existing topology and lack of finger joints. Do not claim new finger articulation. Supplemental female motion is a distinct catalog clip, not a renamed duplicate.

## Verification
Khronos validator zero errors; exact tiers and joint/clip counts; unchanged original animation accessor bytes; finite normalized weights; matched close-ups plus wide Wave; decoded MP4 metadata and frame contact sheet. All generated binaries and receipts remain outside Git.

## Review findings resolved

Independent correctness and edge reviews identified stale selection writes after API waits, uncertain image resubmission, incomplete ponytail framing and lateral temple mask overlap. Re-read selection at write, retain pending image markers, widen hair cameras and exclude front ear/temple geometry. Khronos warnings from zero-weight joint slots resolved by zeroing negligible weights before canonical joint IDs. All four exports now validate with zero errors/warnings.

Final decoded video QA: Nam69.7s, Nu59.933333s; ten segments each, H.264720×1080/30fps. Raised-arm clips use all-frame camera fitting; reviewed previously clipped frames and final20-frame contact sheet. Cost3Meshy credits and estimated$0.12862 images. No owned Chrome/server opened; rendering exited and released both GPU slots.

## Suggested Review Order
1. [Method, provenance and limits](POLISH.md)
2. [Geometry/texture edits](polish.py), [preservation checks](polish_validate.py)
3. [Clip camera fitting](render_anim.py), [video QA](polish_video_qa.py)
4. [Resumable paid motion](polish_motion.mjs), [merge regression test](merge.test.mjs)
