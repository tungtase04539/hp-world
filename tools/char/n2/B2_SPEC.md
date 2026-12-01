---
title: B2 — 8 bộ trang phục N2 theo cách B
type: feature
created: 2026-10-24
status: done
baseline_commit: 9a776d7b
review_loop_iteration: 0
---

<frozen-after-approval reason="User authorized B2 implementation and one self-review/fix pass">

## Intent

Produce all eight approved outfit concepts for both N1 sexes using method B: transplant Retexture PBR onto the exact N1 mesh and restore original head/neck/hand PBR. Rebuild Phượng Đỏ as the primary B version using its paid A3 textures. Preserve N1 identity, proportions, skeleton and ten sex-specific clips. Supply cosmetic wardrobe data for B1/N3 without implementing wardrobe UI or enabling production.

## Boundaries & Constraints

Always preserve pinned A3 N1 source geometry and effective skin weights, original skeleton and animation samples. No new garment geometry. Preserve every N1 triangle; only split material assignments for protected identity. Use approved original concept pixels, no brands, games or real people. Full and lite versions must validate without errors. New assets belong only on local assets-storage, never the code branch. Keep C free space above 45 GiB, spend below 300 Meshy credits including the 23-credit pilot and $4 images, and at most three owned Meshy tasks concurrently. GPU work and Chrome run through gpulock from .sh files. Close owned browser and server processes. Do not use ports 9100–9101, push, deploy, or enable production. Keys may only be read from files and never printed.

Seven new retexture pairs are Hải Đăng, Long Vân, Ánh Trăng Biển, Phố Cảng, Công Sở, Tết, Trung Thu. Eight-set evidence also includes Phượng Đỏ. Each set has male and female, front/three-quarter/side/back and face views, plus an actual animation MP4. Cosmetics grant no gameplay statistics and use in-game currency only. Reuse existing N3 rarity definitions if found; otherwise explicitly leave rarity awaiting N3 rather than inventing economy.

## I/O & Edge-Case Matrix

| State | Expected behavior |
|---|---|
| Valid approved concept + pinned N1 | Distinct PBR patterns/colors/materials on unchanged N1 shape and identity/rig/clips |
| Missing source or concept | Fail before writing an incomplete asset |
| C free space <=45 GiB | Fail before generating or archiving assets |
| Unexpected identity/skin/clip differences | Reject artifact and report mismatch |
| Browser or rendering exception | Close browser and owned server in finally |
| Unspecified N3 rarity | No assumed wheel odds, price or gameplay effects |

</frozen-after-approval>

## Code Map

- `tools/char/n2/glb.py` — existing lossless GLB utilities.
- `tools/char/n2/layers.py`, `assemble.py`, `RESULT.md` — A3 construction and known limitations.
- `tools/char/n2/b2_build.py` — production PBR transfer, identity restoration and full/lite export.
- `tools/char/n2/b2_preview.html`, `b2_preview.mjs`, `b2_serve.py` — isolated evidence and runtime checks.
- `tools/char/n2/b2_validate.mjs` — Khronos validation and catalog verification.
- `tools/char/n2/wardrobe.json` — B1/N3 cosmetic contract.

## Tasks & Acceptance

- [x] Build distinct full/lite retextured N1 outfits for 8 sets × 2 sexes; retain sources and measured provenance outside Git.
- [x] Validate 32 GLBs; verify identity, original rig and all ten animation data arrays.
- [x] Record catalog IDs, themes, economy constraints and N3 rarity provenance; document integration proposal.
- [x] Produce contact sheet and 8 actual animation MP4s; inspect full/dGPU and lite/iGPU evidence.
- [x] Run syntax, pages, wave7, package test, check_assets and full/lite game diagnostics; record tier/GPU and limitations.
- [x] Complete one review and fix pass, archive assets on assets-storage locally, update KNOWLEDGE §10 and make one B2 code commit.

Acceptance: Given a finished outfit, when loaded at either tier, both sexes render with unchanged N1 identity, 24 joints and ten original sex-specific clips, without validator or JavaScript errors. Given the catalog, B1/N3 can identify both tier URLs without granting statistics, premium purchases, assumed prices or unapproved wheel odds. Given the contact sheet and videos, a reviewer can inspect all eight sets, both sexes, four body angles and face, plus several real motions per set.

## Design Notes

Retexture cannot change silhouette. Transfer only materials after checking original UV triangle mapping; restore identity using A3 head/neck/hand joint mask. Preserve exact N1 attributes, bones and every animation array. Repack live buffer views without changing accessor values. Shape differences (long hems, capes, collars, sleeves) are proposals only. Lite may resize images while retaining geometry, face silhouette, skeleton and clips; report this honestly as texture LOD. Any unresolved drape, clipping or concept discrepancy remains a material limitation, not a validator success.

## Verification

`node --check` for changed JS; `node --test tests/pages/*.test.mjs tests/wave7*.test.mjs tests/char/n2_b2.test.mjs`; `node tools/char/n2/b2_validate.mjs`; `node tools/check_assets.mjs`; full and lite `tools/diag.mjs` under gpulock. Rendered evidence must be opened and inspected, and every MP4 decoded. Reports include `__hp.tier`, `__hp.gpu`, timings, file hashes and process teardown.

## Spec Change Log

- 2026-10-24: Owner supersedes prior C approval: method B only, all eight pairs including rebuilt Phượng Đỏ, 300-credit cap. Existing uncommitted spec rewritten under this explicit authorization.

- Final evidence: B2_EVIDENCE.json; full RTX4060/T3 and lite Radeon890M/T1 visual review; game diag full/T3 and lite/T1 on Radeon890M, both exit 0 / 0 JS errors. 106 tests pass with no skips.
