# XB8b1 CITYX GFX2 generator and folded E6

Run date: 2026-11-07 UTC. Dispatch base/noibo:
`50076d59ce42ec8d6962b22a6cfe474502517791`.

**PARTIAL: no validated GFX2 dataset and no handoff ready for b2/c1.**
The preserved CITYX footprint below is rejected by the promised XB2 LOD
builders. Feature implementation stopped at that boundary; XB2, E3/E3b,
runtime, content, pins and existing tests were not repaired here. There are
also incomplete XB8b1 predicates and regression failures, listed below.

The first commit is `1d9bc88` and contains only
`docs/gfx/XB8_E6_HANDOFF.json`: `cancelled_folded`, attached queue/folded/spec
hashes and the required ownership mapping. No E6 merge or Gate B approval
is claimed. The remaining changes are a partial offline builder, schema,
three QA tools, fixtures/tests and documentation. See
[the draft data contract](gfx/XB8_CITYX_DATA.md).

## Owner API failure

Record:
`cx:0b9c076a-54bf-40c3-889f-f40d7be5966e:93b4788b63fa4f54:9629eeaa72d2ca2f`.
Cell `4,6`, seed16 `38957`, family `tube`, kit `tube_90s`, height 10.5 m,
three floors. The preserved 7-vertex footprint is:

```json
[[2032.74,2728.23],[2033.34,2730.38],[2051.54,2723.19],[2048.64,2715.91],[2044.3,2717.62],[2045.39,2720.35],[2032.68,2725.36]]
```

After real XB1 `prepare`, `layout` and the height-preserving storey adjustment,
each of these calls throws `Footprint cannot be triangulated`:

```js
buildLod1Chunks(input, {profile: 'T3', cards, catalog: materials});
buildLod1Chunks(input, {profile: 'T1', cards, catalog: materials});
buildLod2Chunks(input, {profile: 'T1', catalog: materials});
```

The stack enters `assemble.js:46`, `roofGeometry:80`,
`assembleBuilding:424`, `splitMassing:147`, `assembleBuilding:212`.
`planCards({inputs:[input], materials})` accepts the same record. The small
fixture is `tests/fixtures/gfx_xb8b1/xb2_failure.json`; the regression test
expects this refusal and therefore passing that test is not owner API success.
Reproduce with:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 \
  --test-name-pattern='exact XB2 failure fixture' tests/gfx_xb8b1_contract.test.mjs
```

`/work/evidence/xb8b1/xb2-final-fixture.json` records all three errors, a
passing card gate, equality of the prepared footprint, and independent
equality between the fixture source ID, stable ID and attached raw CSV ID.
`xb2-source-witness.json` pins the matching source geometry. This certifies
the blocker fixture, not the source join for all buildings. The original
uncut source outline was tried diagnostically; replacing the preserved
outline would violate the task. That experiment and compact/no-geometry
substitutions are not in the output path. No polygon, variant, classification
or owner API was changed to get past the error.

## Legacy preservation and baseline

The prescribed default command was run before changes to
`/work/xb8b1-base`, again to `/work/xb8b1-recheck`, and on the final source to
`/work/xb8b1-final-legacy`:

```sh
node --max-old-space-size=1536 tools/gen_cityx.mjs \
  --csv /work/attach/XB8b1-in/data/ov_cityx.csv --out /work/xb8b1-final-legacy
```

All 104 cells equal `/work/base/content/cityx` as raw gzip bytes, inflated
JSON bytes and parsed JSON. There are zero zlib-only differences. The
whole-cell comparison independently preserves footprints, heights, RB band,
roads, sidewalks, junctions, band meshes, mall/night geometry, collision
records and props. Per-cell hashes for buildings, meshes, junctions, alleys,
navigation, fronts and props are in `default-final-comparison.json` and
`baseline-comparison.json`. The final generation exited 0 and took 194,496 ms;
its cell downloads total 54,130,621 bytes (51.623 MiB).

The **manifest is not identical**: its only JSON value difference is
`sources.rbSha256`. The committed pin is `400e4352…4dc7`; every generated
manifest, including the initial pre-implementation baseline, records the
actual RB string digest `e2f69183…8d8b`. `js/buildings_real.js` is unchanged
from dispatch. `default-manifest-lineage.json` retains full hashes and source
comparisons; `default-final-manifest-diff.json` identifies the exact field.
The dispatch archive has one root commit, so earlier E3/E3b history cannot
be reconstructed here. This existing lineage/pin mismatch is an additional
failed baseline gate, not permission to repin data or claim whole-directory
semantic parity. A complete default inventory comparison exits 2; it also
lists the license/source/traffic files that the building generator does not
regenerate. Cell-only equality is the narrower passing result.

`baseline-observations.json` records 80,994 CSV rows, two explicit height
values, 56 explicit floor values, one with both, and 53,021 unique legacy
tuples. The arithmetic-centroid band diagnostic counts 4,371 tuples; it is
not an independent RB-identity oracle. Legacy signs are 3,676 and plain
awnings 31,654. Legacy type-code counts are
`{0:50854,1:668,2:340,3:42,4:1029,5:46,6:41,7:1}`. These counts do not
certify the required GFX2 render-style or XB1 family distributions.

| Input or observation | SHA-256 |
| --- | --- |
| Attached CSV | `83afe6992b938fa3234c1dce61eabf1274d7e52792be242fc70cc5359b1a7d92` |
| Legacy generator inputs | `295bb68ac535c1545bca3fd3f9a6fe6cbc345b30bb28e3d702730bc17929b8ad` |
| Committed manifest RB pin | `400e4352e046639fd612817fbad47e735ac237c3e0be1b4911ac3fa2a2b44dc7` |
| Actual dispatch RB encoded string | `e2f6918395525ed2c7991b5daac45eada1d063b7f33b0c3935e4b1734d838d8b` |
| CITYX OSM roads/alleys/areas | `52b288d4bd14205b7bb7901bfbf35fdec7ea16ffb35c9a488a90a1e393b7c860` |
| Unique legacy footprints | `ad3e75d7c332bf5f6b481135c6a97ba412ebead6b74d70572b39f9c10a7cb0db` |
| Unique legacy heights | `cf7e66ebb9d96387ade76e094524dc0dab807966d893b367a101c9357650e8f1` |

## GFX2 output and budgets

The required GFX2 command to `/work/xb8b1-a` exited 1 on triangulation
(`gfx2-a-final.log`). The scratch directory contains mixed intermediate
output from failed attempts, including a withdrawn no-geometry experiment;
it is not a complete run. An independent successful B run does not exist.
The inventory comparison against the empty B directory exited 2:

```sh
node tools/qa/gfx/cityx_inventory.mjs --dir /work/xb8b1-a \
  --compare /work/xb8b1-b --out /work/evidence/xb8b1/inventory.json
```

The measured failed scratch inventory has 104 main cells, one manifest,
zero sidecars, 83,837,064 bytes (79.953 MiB), and inventory SHA-256
`f3c78ea7b17e74839feeb50bd228663352da0e339a55a149c55db25da95ecc7a`.
It exceeds the 60 MiB approach default and does not establish the size of a
valid dataset. The final sidecar count is unknown; 105 files is not a fixed
schema requirement.

The required validator command exited 2 (`validation.json`):

```sh
node --max-old-space-size=1536 tools/qa/gfx/cityx_validate.mjs \
  --dir /work/xb8b1-a --legacy /work/base/content/cityx \
  --csv /work/attach/XB8b1-in/data/ov_cityx.csv \
  --out /work/evidence/xb8b1/validation.json
```

It rejects the intermediate manifest/schema/hashes and explicitly sets
`measurementCoverage=false`. Its individual vacuous/structural checks
(including `budget` or `renderStyleCap` on missing records) are not acceptance
passes. An earlier metadata-only green result in `validation-a.json` is
invalid for acceptance and is retained only as failed-attempt evidence.

| Profile | Actual combined geometry/calls | FULL/LITE/card/resident/transient bytes | Isolated legacy limits |
| --- | --- | --- | --- |
| T3 | Unmeasured | Unmeasured | FAIL: not demonstrated |
| T2 | Unmeasured | Unmeasured | FAIL: not demonstrated |
| T2M | Unmeasured | Unmeasured | FAIL: not demonstrated |
| T1 | Unmeasured | Unmeasured | FAIL: not demonstrated |
| T0 | Unmeasured | Unmeasured | FAIL: not demonstrated |

All 336 adjacent T0 pairs, including `4,2 + 5,2`, remain unmeasured against
80,000 triangles. The legacy per-tier costs in baseline evidence are not
GFX2 costs. Shared textures have not been baked/accounted once; no zero-byte
card or transient-memory claim is made. BUDGET, SHARES and runtime guards
remain byte-identical to dispatch.

## Incomplete work owned by XB8b1

- The source/geometry join, RB ownership, explicit height/floor retention,
  worker/chunk independence and real 60 m boundary halo need independent
  full-input oracles. Fixture ordering and a halo metadata value do not prove them.
- The region's land-use callback is empty and road-emission callbacks are not
  wired for arbitrary future rings. The draft is not ready for b2/c1 use.
- XB5 awning density/eligibility is a standalone helper, not connected to the
  generated front allocator. Actual sign caps, spacing, total tolerance,
  plain-wall lettering, allowed codes and per-cell render-style mix are not
  certified. XB1 family imbalance must remain a separate upstream diagnostic.
- Relief constants and synthetic empty-patch tests exist, but actual six-patch
  range/RMS, all 15 m edges, datum/road contact and prop grounding are unmeasured.
  Avenue lowering/impossible-vertex counting and 0.5 m road samples are absent.
  Soil/grass kind continuity and bounded per-vertex contour ramps are absent.
- Strides 4/8 are metadata only; filtered records and combined legacy/kit costs
  are incomplete. No size or isolated/pair budget gate is passed.
- The schema does not comprehensively validate decoded finite values, tuple
  shapes, index bounds, materials/cards or FULL payloads. FULL entry wrapping,
  source/tool pins and type/E6 statistics remain incomplete.

These are implementation failures, not HOST_REQUIRED deferrals. They remain
PARTIAL even if the XB2 owner resolves the triangulation failure.

## Tests and scope checks

Evidence is under `/work/evidence/xb8b1/`. Exact acceptance review and exit
codes are in `self_review.md`.

| Check | Result | Evidence |
| --- | --- | --- |
| Attach verification | PASS, exit 0 | `verify_attach-end.log` |
| Contract gates | REQUIRES 18/18; PROVIDES 9/9, exit 0 | `contracts-*-end.log` |
| New-feature BASE run | Six original tests fail, exit 1 | `new-tests-base.log` |
| New tests on candidate | 7/7, exit 0; incomplete acceptance coverage | `new-tests-end.log` |
| Required legacy suites on BASE | 112/112, exit 0 | `legacy-base.log` |
| Required legacy suites on candidate | 110 pass, two fail, exit 1 | `legacy-final.log` |
| Whole top-level candidate | 2,728 tests; 2,601 pass, 18 fail, 108 skip, one todo; exit 1 | `suite-final.log` |
| Whole top-level BASE | 1,356 tests; 1,046 pass, 21 fail, 268 cancelled, 21 skip; exit not separately retained | `suite-base.log` |
| Water BFS | 5/5, exit 0 | `waterbfs-final.log` |
| Flag-off/no-shipping diff | PASS, exit 0 | `flagoff.exit`, `scope-final.json` |

Candidate legacy failures are `E5a ships the import-safe generator and the
real gzip sidecar` and `provenance hashes actual LF sources and original raw
cells; release selection excludes the sidecar`. They hash the edited
`tools/gen_cityx.mjs`; protected provenance pins were not rewritten.

The full-suite name comparison (`suite-comparison.json`) has 1,083 shared
names and three confirmed BASE-pass to candidate-fail transitions: the two
provenance checks and `XB2a static isolation: no game consumer, pure workers,
brands and allowlist`. The latter reports unchanged owner file
`js/gfx/kits/card_details.js`; the reason for the differing result is not
resolved. Four candidate failures have no completed BASE result (environment
contract, CSS, another generator's reproducibility, frame annotations).
Cancellation/absence prevents claiming that those failures are inherited or
that the full suites are equivalent. No existing test was weakened.

The whole brand command exits 1 for one unchanged device-name comment in
`js/gfx/profile.js:4` (`brand-end.json`). The changed-file scan and gzip-decoded
text scan are retained separately. Added-line/new-file scanning passes with
zero hits; inherited KNOWLEDGE matches are recorded without altering that
history. Two commercial input labels were replaced with generic categories
in the small fixture; public hospital/pagoda names were retained. The raw gzip text scan returns 14 matches:
13 occur in binary base64 encodings and one is a generic fruit-species garden
parameter (`brand-scan-adjudication.json`). No readable real shop names were
authored. Raw scanner failures remain disclosed; no scanner/policy was changed.
No bitmap/SVG imagery, Vietnamese SVG text, emoji icons, external image data,
assets or secrets were added.

## HOST_REQUIRED and downstream boundaries

No Chromium, in-page diagnostics or render captures were run: this job is
Node only and b2/XB8H own runtime/render review. No GPU, FPS, image-quality,
publication or Gate B claim is made. After offline failures are resolved and
the authorized runtime exists, HOST must separately run:

```sh
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/diag.mjs --quality lite
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/diag.mjs --quality full
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/tour.mjs
```

HOST_REQUIRED: real in-page profile/tier/renderer diagnostics and tours;
full card bake/publication and shared-texture/residency verification;
physical-phone stream-in measurements; required external Gate B and later
runtime/render gates. XB8b2 owns the runtime and the single eventual GFX2 data
commit. Gate B/XD7 were not prerequisites for this job and were not manufactured.

Only allowlisted code/tests/docs and the single KNOWLEDGE EOF section are
included. `git diff --quiet noibo -- js content
tools/qa/cityx_flagoff_expected.json` exits 0. No CITYX cells, generated assets,
runtime consumers or protected pins are shipped. Compact evidence/checkpoints
are retained; compared scratch outputs were removed and are not handoff data.
`scratch-cleanup.json` records only this job's five output directories;
compressed manifests remain under `checkpoints/`. Dispatch `/work/base`
and attachments were retained.

STATUS: PARTIAL: XB2 rejects a preserved CITYX footprint; inherited manifest lineage mismatch, folded E6, schema/budgets and regression gates remain unresolved.
