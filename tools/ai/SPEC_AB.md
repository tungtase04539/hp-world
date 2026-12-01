---
title: Production facade atlas and original wardrobe samples
type: feature
created: 2026-10-24
status: done
baseline_commit: 3542400
review_loop_iteration: 0
context: [CLAUDE.md, tools/ai/FACADE_PILOT.md]
---

<frozen-after-approval reason="User approved pilot and explicitly requested both deliverables together">

## Intent

Produce 96 original facade images, curate them into the existing street atlas, and produce eight original male/female wardrobe turnaround sheets. The project owner has reviewed the pilot and authorized production in this turn, including batch requests, replacements, local integration, verification and commit.

## Boundaries & Constraints

Always preserve the 112-cell atlas layout, existing materials and draw-call structure. Full remains 2048×3584, lite 1024×1792. Respect the cumulative $40 image ledger including outstanding reservations. Generate entirely original assets without photographic references. Signage must use generic shop categories only. Keep runtime signs procedural to preserve text and mask correctness. Use opaque RGB and separate opaque masks to avoid canvas premultiplied-alpha damage. Retain procedural fallback on loading failures. GPU captures use machine locks, ports 9800–9849 and record actual GPU and tier.

Never push or publish, expose keys, use business names, copy branding or alter map data. Wardrobe shoes/clothes have no brand-like stripes or marks. Phượng Đỏ depicts real red Delonix clusters; coastal motifs avoid Japanese wave art.

## I/O & Edge-Case Matrix

| Scenario | Input | Expected behavior | Error handling |
|---|---|---|---|
| Ready images | Successful terminal Batch | Download once, record usage, settle reservation | Preserve output provenance |
| Pending Batch | Nonterminal state | Persist ID, continue independent work | Never duplicate paid requests |
| Failed image | Error output or visual rejection | Record exclusion, generate replacement | Keep failed request trace |
| Atlas success | Valid RGB/mask/dimensions | Overlay approved cells into existing DataTexture | Stable names and indices |
| Atlas unavailable | HTTP/decode/schema error | Complete procedural atlas | No partial mutation |

</frozen-after-approval>

## Code Map

- `tools/ai/oa_image_batch.mjs`, `oa_image_budget.mjs`: resumable Batch and shared spending ledger.
- `tools/ai/prepare_ab.py`: reproducible original prompt sets outside repository.
- `tools/ai/pack_facades.py`: offline masks, tile seams, selection, full/lite outputs and contact sheets.
- `js/facade_image.js`, `facade_atlas_worker.js`, `citygen.js`: production loading and procedural fallback.
- `assets/facades/`: opaque RGB and exact semantic masks; raw generations stay outside repo.
- `tools/pages_manifest.json`: shipping allowlist.

## Tasks & Acceptance

- [x] Generate and visually inspect 96 A images and eight B sheets; replace failures.
- [x] Build selected floor modules with matching horizontal edges and WALL/GLASS/KEEP masks, retaining procedural signs.
- [x] Integrate into atlas with tier dimensions, no new material/mesh, reliable fallback.
- [x] Capture eight street angles before/after on both GPUs; measure performance and transferred bytes.
- [x] Produce A_contact.jpg, A_compare.jpg, B_contact.jpg and supplementary fourth sheet with module/mask verification.
- [x] Run syntax, pages and wave7 tests, full/lite diag, tour; inspect resulting imagery.
- [x] Update KNOWLEDGE §10 with actual evidence and commit local changes.

Given valid generated assets, when full/lite game boots, then selected facade modules load into the existing single texture and remain visible by day/night. Given unavailable assets, when loading fails, then the complete procedural atlas is retained. Given the requested themed wardrobes, when reviewing each sheet, then both genders have matching front/side/back designs with plain unbranded footwear.

## Design Notes

96 originals are an offline selection pool, not 96 additional materials. Replacement targets are matched by architecture; construction scaffolding, roofs, shop glyphs and special details stay procedural. Wall tint masks require bright neutralized wall RGB; glass masks require dark low-saturation glass, while shutters/rails retain original color. Separate mask PNG stores exact discrete values and is resized with nearest sampling.

## Verification

Node syntax for changed JavaScript; node --test tests/pages/*.test.mjs tests/wave7*.test.mjs tests/ai/*.test.mjs. Browser captures and diag use gpulock through existing launch/shoot tools; record GPU and tier. Check atlas dimensions and raw VRAM byte counts offline, transferred resources in browser, and matched camera framing before/after. Inspect contacts, repeats, masks, daytime/nighttime and tour images.

## Spec Change Log

User's explicit continuation supplies production approval; no additional intermediate approval required.

## Verification Results

96 accepted A sources, 8 accepted B sheets; 117 generated including 13 replacements.
29 upper-floor atlas cells selected. 79/79 required tests pass; syntax, water BFS and
asset SHA checks pass. Full/lite diag 0 JS errors; 54 tour images reviewed. Both GPUs
confirm image atlas applied. Exact costs, performance limits and source records are
in [FACADE_PRODUCTION.md](FACADE_PRODUCTION.md).

Review patches: add bounded optional image loading, reject late decoder mutation,
validate aliases/indices, match lite masks and RGB gutters at shader inset samples.
Independent runtime reviewers and offline root review found no unresolved new defect.

## Suggested Review Order

1. Image loading and fallback preserve the existing atlas.
   [facade_image.js:1](../../js/facade_image.js#L1)
2. Reviewed selection and semantic masks determine the shipped pixels.
   [select_facades.py:1](select_facades.py#L1), [pack_facades.py:1](pack_facades.py#L1)
3. Worker and sync paths share one integration.
   [citygen.js:451](../../js/citygen.js#L451), [facade_atlas_worker.js:4](../../js/facade_atlas_worker.js#L4)
4. Failure-path tests protect fallback and atomic replacement.
   [wave7_facade_images.test.mjs:1](../../tests/wave7_facade_images.test.mjs#L1)
5. Final provenance and measured evidence.
   [FACADE_PRODUCTION.md:1](FACADE_PRODUCTION.md#L1)
