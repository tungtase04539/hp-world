# XB8b1F — CITYX GFX2 fix round

**STATUS: PARTIAL.** F1 triangulation and F2 traffic provenance are repaired.
The implementation now emits and measures actual kit geometry, but the literal
all-edge relief and network-wide 20–30 mm avenue gap gates are not satisfied.
No GFX2 dataset is committed or approved for publication. E6/E7 remain folded.

This report uses the one-commit dispatch snapshot, file hashes and the saved
initial Git index; it does not compare against another branch or an ancestor.
Evidence is under `/work/evidence/xb8b1f/`. The final command ledger is
`self_review.md` there. Node only; no browser, network, installation or push.

## Preconditions and protected scope

The initial assembler SHA-256 is
`dab51884000d922ad35c85300ebfc0d5e0501f1a06299ecb61f79a473f5851ff`.
The initial generator LF SHA-256 is
`0a0ada572469639a94257d402f1178e4bac661b70bfbca57a18b855c8bffc89b`.
CITYX_TYPES and the existing XB8b1 report were present; the handoff had exactly
one `cancelled_folded` disposition. `verify_attach.log` and
`contracts-requires.log` retain the initial input/API checks.

`start-hashes.json`, `end-hashes.json` and `protected-scope.json` compare every
recorded js/content file and the flag-off oracle. The only changed protected
paths are `js/gfx/kits/assemble.js` and `content/cityx/traffic.json.gz`.
All 104 committed legacy cells, existing XB2 building/LOD fixtures and
`tools/qa/cityx_flagoff_expected.json` remain byte-identical. There is no
`content/cityx/gfx2/` output. The complete changed-path proof includes the two
new files separately from the snapshot-index diff: this report and
`tests/gfx_xb8b1_schema.test.mjs`.

## F1: failure-only triangulation repair

The raw 7-vertex polygon triangulates into five triangles. Rear-step clipping
creates an 8-vertex weakly simple ring: signed area -68.10094720169967 m²,
clockwise, no duplicate vertices. Its cut-plane boundary overlaps. Vertices
2,3,5,6 lie at z=-14, with a 0.0135 m excursion at vertex 4. The strict-inside
ear test clips a diagonal through a touching boundary vertex and leaves a
reversed residual ring. `f1-polygon.json` preserves the exact polygon and
failed intermediate indices.

The original ear search runs first, unchanged for successful inputs. Only
failure restarts from the original indices with inclusive ear-boundary tests.
The exact fixture builds at LOD1 T3/T1 and LOD2 T1 with finite positions,
valid indices and nonzero triangles. Three previously working records retain
their pre-edit hashes. No footprint, height, floor, layout or variant is
changed by F1. No existing source-hash pin needed repinning. All pinned
building/LOD hashes are unchanged.

The final assembler hash is
`fd4110653ae3cfc7a642d78eae04169beb9a06227e8d47a7882425ec27135374`.

Six other accepted records exposed a different failure: exact adjacent or
closing duplicate coordinates divide by zero in the LOD2 wall frame. A further
triangulation change cannot repair that wall frame. The geometry-only copy
removes the exact repeated vertex; source/collision rings, source tags, height
and floor count remain unchanged. No near-collinear simplification is used.
Each workaround is counted and listed in `build-audit.json` and the validator:

| Source UUID | Cell | Vertices, source → geometry |
| --- | --- | --- |
| 1a96fe66-5b88-439f-a555-11914c80fa91 | 5,-1 | 6 → 5 |
| 3524c100-6507-4b33-99cc-3a5f1ab85cbf | -2,3 | 5 → 4 |
| 3b4a6cc4-8917-44af-b1e8-45b939f5d472 | 8,4 | 6 → 5 |
| 72b7ac3b-8868-405d-9195-efe6e01f42a1 | -2,4 | 6 → 5 |
| cd632a6a-65a3-44fa-abf8-bac07b996255 | 6,-1 | 5 → 4 |
| e57a9fb3-bcee-4a8c-9dc3-cf55d4aa1186 | -1,4 | 5 → 4 |

## Implemented F3 contracts

The GFX2 branch uses seeded 2-D value noise at 240/120/60 m, with weights
.15/.25/.60, broadAmplitude gain and maxRise clamp. Both radial and bounds
fades use 60 m. Render and groundAt share the same triangulated 15 m grid.
Contour kind/colour is per vertex with one dry-land kind and no extra shader.
Avenue corrections record impossible vertices rather than silently truncating
lowering. Tests verify broadAmplitude 2.6→3.4 changes the heights.

The front allocator uses stable source IDs and XB5 shophouse density, with
street/alley distance <=12 m. Independent road segments reproduce all 51,941
finite front distances. The oracle must use the 45 m candidate window:
minimizing over an entire long road ID incorrectly included out-of-window
segments and produced 141 false mismatches. A regression test covers that
case. Decoded front quad positions, indices and atlas modules are compared
with allocations; metadata alone does not establish the awning gate.
Sign caps are the existing **per-artwork-variant** caps of 4/cell, 8/sliding
2×2 and 55 m spacing across 20 variants. A global 4/cell interpretation cannot
coexist with the required total near 3,676. Both unique signs and cell-emitted
copies are reported separately. Named styles are resolved through legacyRS.

Region land-use/water/road-emission callbacks execute with supplied context.
Synthetic tests verify callback results and exact road-buffer output through
the writer. Raw UUID/WKT identity is captured at CSV acceptance, before road
clipping. Four accepted boundary pieces whose centroids cross the seam/bounds
are retained using the already-established source ownership. Source heights
and floors survive classification and layout. The raw CSV/road/RB oracles do
not use the generator's source join.

The schema validates decoded tuples, finite arrays, vertex/index bounds,
materials/cards, FULL payloads, hashes, bytes and forbidden name fields.
Malformed tests exercise every named rejection class plus FULL references,
entry cycles and tuple metadata. Lossless dictionaries share typed buffers,
card-face tables and complete LOD entries across main/FULL. XOR byte shuffle
preserves exact binary values, including signed zero. Equal T3/T1 content is
stored once and does not require a FULL file.

The default generator regenerated 104/104 cells with identical gzip bytes,
inflated JSON and semantics; there are **zero zlib-only differences**. The
inherited default manifest mismatch remains only at `sources.rbSha256`:
committed `400e4352e046639fd612817fbad47e735ac237c3e0be1b4911ac3fa2a2b44dc7`,
actual `e2f6918395525ed2c7991b5daac45eada1d063b7f33b0c3935e4b1734d838d8b`.
That protected source/pin was not changed. Roads, sidewalks, junctions, mall,
night attributes and collision records are compared against those cells and
raw roads. Original building/night arrays and RB meshes remain archived in
`kit.legacyNight`/`kit.legacyBand`; replacement kit meshes own rendering.

## Download cut and limits

The first complete pair built every cell without the original triangulation
throw and was byte-identical, but was rejected at 66,498,715 gzip bytes
(63.42 MiB). Deduplicating complete LOD entries reduced those same geometries
to 62,984,167 bytes, still 60.066 MiB. Per-cell evidence is retained in
`inventory-initial.json` and `entry-pack-size.json`.

The final deterministic cut retains LOD1 only for
`hash32('cityx-download-cut:'+id) % 256 === 0`; all other records keep their
actual LOD2 geometry. Every accepted record is still built at all three
required LODs before the cut, with finite-buffer validation. The common LOD2
batch is stored once and selected LOD1 is added with explicit `levelById`.
Submitted hidden geometry is conservatively charged. This is a substantial
nearest-level detail reduction and does **not** establish visual acceptance.
BUDGET, SHARES, source footprints and source heights are not relaxed.

Actual runtime cards are the owner's procedural fallback: 327,680 bytes,
ten shared RGBA array-texture sets stored once. Planned full artwork exceeds
its existing texture limits (T3/T2 1,956,297,600 bytes; T2M 490,871,168;
T1/T0 124,514,560). The catalogue bake/density gate remains disclosed as failed;
fallback use is not a claim that unpublished full artwork fits. HOST owns
publication and GPU review; b2/c1 must preserve this distinction.

<!-- FINAL_MEASUREMENTS_START -->
**NOT RUN on the final source.** The box ended before the final A/B generation,
inventory compare and validator finished (no final `validation.json` or
`inventory.json`). No number below is a final-source measurement; XB8b1FFU
must supersede this block. Unmet predicates:

- Generator A/B (`gen_cityx --gfx2`, two outputs) and `cityx_inventory --compare`: not completed.
- `cityx_validate`: no exit-0 run, `measurementCoverage` never true; last complete runs exit 2.
- `sourceIdentity`: the last full run listed four missing plans (cells -1,6, -3,3, 2,6, 5,6);
  a later commit retains four seam/bounds pieces but `missingPlans=[]` is unconfirmed.
- Avenue gap: preliminary 1,599,629 of 4,708,326 samples (~34%) outside 0.02-0.03 m
  (target <=0.1% over 104 cells); only cells 3,-1 and 4,-1 passed.
- Relief: six patches passed (range 3.662-3.958 m, RMS slope 4.999-5.658%, zero dry-land
  kind switches) but 411 water-bank 15 m edges are above 22%.
- Budget: fits 60 MiB only through the 1/256 LOD1 download cut (uncut 60.07-63.42 MiB);
  not a visual acceptance.
- Earlier sample validation reported non-finite LOD2 positions/normals in cells -1,4 and -2,3
  and an opaque `flat:metal` material failure in cell -1,6; fix on the final source unverified.
<!-- FINAL_MEASUREMENTS_END -->

## F2: traffic sidecar regenerated after source edits

The sole inflated JSON difference is
`provenance.sources[21].sha256` for `tools/gen_cityx.mjs`, from
`3721cb33ff1b5c2a64b9b7cd0ef5aad12cc9d146002679100f1f59633a11ad94` to
`6435a2dd7b29e1df4f35f4e00e1f64c0d5fabe981c3d19f57b7e28ced92ffb89`.
This equals the final LF generator hash. Scratch generation exited 0, the
allowed inflated diff was verified before copying, and traffic tests pass
**11/11**. Evidence: `traffic-inflated-diff.json`, `traffic-pin-proof.json`,
`traffic-generate.log` and `traffic-final.log`. The sidecar commit is last.

SOURCE_FILES includes the generator, OSM source, node loader and the listed
road/terrain/traffic/policy files. It excludes cityx_detail and assemble.js.
**Any later edit of any SOURCE_FILES entry requires regenerating this
sidecar and checking its inflated diff again.**

## Test and preservation review

Snapshot whole top-level TAP: 2,728 tests; 2,601 pass, 18 fail, 108 skip,
1 todo, zero cancelled. The exact named failures are preserved in
`suite-before-confirmed.log`. The final whole-suite comparison is by name,
never by shifting test number: **2,743 tests; 2,618 pass, 16 fail, 108 skip,
1 todo, zero cancelled; no new failing names**. The two traffic failures are
the only resolved names (`suite-comparison.json`). The final focused suite
passes **24/24**. The mandatory legacy regression completed with
263 tests: 256 pass, one inherited failure, six skips. Traffic is 11/11 and
waterbfs is 5/5.

`XB2a static isolation: no game consumer, pure workers, brands and allowlist`
fails independently before and after at unchanged `js/gfx/kits/card_details.js`.
Its legacy isolation assertion rejects an existing consumer import. There is
no reproduced edit-induced transition and no protected test was weakened.
The all-green regression requirement therefore remains unmet even when no
new failure names appear.

The full brand scan exits 1 on one unchanged device-name comment at
`js/gfx/profile.js:4`; scanner/policy and that file remain untouched. Changed
files, the appended knowledge section and decompressed JSON are scanned
separately, with encoded binary buffers distinguished from text strings.

One final B attempt was killed by the cgroup memory limit (exit 137) while
the whole suite was running. Its log and partial inventory are retained;
it is not counted as acceptance. Obsolete scratch outputs were hashed before
removal to free tmpfs, then B restarted from an empty directory. Final output
hashes are bound to the unchanged generator/builder/schema/detail/assembler.

The complete schema, decoder, region API, source ownership, card coverage,
E6 mapping and exact b2/c1 reproducer are in `docs/gfx/XB8_CITYX_DATA.md`.
No downstream publication or visual approval follows from this PARTIAL result.
