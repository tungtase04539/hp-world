---
title: Natural everyday male N1 walk
type: chore
created: 2026-10-24
status: done
baseline_commit: 2a14c86
---

## Intent

Replace the exaggerated everyday male walk after the owner's “Đổi đi” instruction.
Compare catalog Casual Walk #30 and the supplied prime prompt on the existing
male rig; choose using rendered poses and contrast with Walking Woman #1.
Keep the old performance as WalkHappy, labelled “Đi vui vẻ”.

## Boundaries

Maximum 40 new credits; read the key only through the existing Meshy client.
No rigging, female changes, push, or binary commits. Preserve current male
full/lite GLBs and video as `_v2` before replacing. User explicitly authorized
implementation, validation, video rendering and local commit in this turn.

## Code Map

- `walk.mjs`: resumable API trials, receipts and candidate assembly.
- `merge.mjs`: existing skeleton compatibility and root translation handling.
- `export.py`, `validate.mjs`: expected ten male clips and web tiers.
- `render_anim.py`, `make_videos.sh`: comparison frames and Nam-only video.
- `WALK_V3.md`, `../../../KNOWLEDGE.md`: selection and result record.

## Tasks & Acceptance

- [x] Compare both retargeted candidates and the female reference visually.
- [x] Preserve v2 files, export chosen male full/lite and validate.
- [x] Render only Nam under the requested nested GPU locks; inspect decoded frames.
- [x] Record costs, rationale and checks; commit scripts and notes locally.

Given both candidates, when selecting Walk, then document observed differences.
Given existing male files, when replacing them, then v2 copies remain intact.
Given updated web GLBs, when validating, then both have zero errors and ten clips.
Given Nam-only invocation, when rendering, then the female video stays unchanged.

## Verification

Run existing Meshy and merge tests, Khronos validator for male, inspect comparison
and MP4 frames, compare female hashes, and check `git diff --check`.

## Result

Prime selected; 16/40 credits. Both male tiers validate 0 errors / 0 warnings.
Nam-only MP4 69.7 seconds; six decoded samples inspected. Female files unchanged.

## Suggested Review Order

- Compare paid candidates and select after visual review.
  [walk.mjs:1](walk.mjs#L1)
- Preserve the additional male clip during export and validation.
  [export.py:1](export.py#L1), [validate.mjs:1](validate.mjs#L1)
- Render Nam alone with Vietnamese labels; sample candidates on CPU.
  [make_videos.sh:1](make_videos.sh#L1), [render_anim.py:1](render_anim.py#L1)
