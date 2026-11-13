# RCARDF — RCARD fix round (one round)

Final A4 result: **5/6 real positive-diff Apple Metal pairs; NO-GO**. The sixth `most-lod1-buildings` selection class remains unfilled. The sheet contains five real rows and an amplified-diff column; it contains no placeholder cells. Six pairs have not been established, and this run does not prove that all other cameras are impossible.

Pinned diff/base: 295ade75dce4e11f32f1f8eb3e14d85db3cbabae. Branch: mac/RCARDF. Apple Silicon arm64, Node v24.22.2. Evidence E: /Users/macstudio/hp-world-work/jobs-out/RCARDF. No push, deployment, restart, install, external network fetch, credential access or child agent. Code is confined to the seven original owned files; this fix round modifies five of them.

## Starting state and scope

Executed the requested `git merge --no-ff fix/RCARD`: already up to date. That local ref points at 194f5a7b33163f27693f21fbf68795b3a9a66194 and contains none of the seven RCARD files. The completed commit recorded by the named original report is 7cf5240a483858fe591a711771d0d9979270ed89 on `mac/RCARD`; merged that commit through its branch with no-ff into this job's own branch. It adds exactly the seven allowed files. No shared RCARD ref or unrelated worktree was changed.

Read CLAUDE.md, relevant KNOWLEDGE.md host/GPU guidance, the original external RCARD_REPORT.md, both harness files and the accepted mapper/tests. The requested `phaseD/jobs/RCARD.md` is absent from this checkout and the named input/output paths; the original spec itself could not be read. The RCARDF requirements and original report supplied the acceptance gates and original A5 test list. An optional path request was left open while work continued.

Accepted mapping/histogram work is preserved. `tools/gfx/ring_cards.mjs` and `docs/gfx/ring_cards.json` match the completed RCARD commit byte-for-byte. Mapping remains 11109 keys (4309 exact, 6503 nearest, 297 no-family), 137260 verified patches, 972 retained LOD1 buildings, 8 fallback-group-changed buildings. Borrowed residual fallback residency remains 0.156250 MiB. No runtime/js, content, payload, factory cap, flag, budget or mapping result changed. The compact JSON retains its original offline pair list; final capture choices and skips are recorded separately in shots.json.

## Fixes and remaining gap

1. FACE_TABLE_LIMIT now produces a skip record containing the candidate cell, material rectangle count, all violating faces and factory limits. Selection deduplicates accepted/rejected candidates and advances within the same class. No source geometry is split or discarded. A class exhausted without a real pair fails the run.
2. Candidate ranking uses viewport-clipped projected area of patches whose fallback group actually changes. Camera placement uses a face containing those patches, 45 m out, eye 1.7 m, pitch 8°, FOV 60. The final native capture rejects changed share 0. Cell 4,-3 now shows 10.561957% changed pixels. Two other cells still measure 0 and are rejected; the sixth class remains unsatisfied.
3. `pairs.png` has BEFORE / AFTER / amplified-diff columns, one accepted pair per row. The heatmap uses max absolute RGB channel delta, threshold 2, gain 16, warm colours on #10141c, and 2×2 max pooling before reduction. The CPU regression preserves a changed pixel that ordinary nearest-neighbour reduction would miss. Native captures remain unmodified.
4. RING_CARDS.md now places the requested sentence directly above the proposal: “the six pairs compare fallback-pixel look only, not the published baked cards; do not read them as final facade fidelity”. Proposal stays **no ring card bake**. RS6 retains the material cap 256 and the 306/279/297/297 rectangle findings.

## Six-pair gate table

ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version). This exact renderer format is required in both the browser harness and shot tool for every captured image. Tier 3, 1280×720, DPR 1, hour 15, wet 0. Original FULL geometry and runtime card packing/material factory in both arms; all retained LOD1 visible, non-card chunks grey. Include owned ring-A cells intersecting the camera's 315 m disc. No bank overflows were observed.

| Pair | Cell | Selection class | LOD1 buildings | Calls B/A | Tris B/A | Changed share (>2 any channel) | Mean absolute RGB diff (byte) | BEFORE control pixels |
|---|---|---|---:|---:|---:|---:|---:|---:|
| 1 | 4,5 | largest-visible-changed-area-1 | 3 | 13/13 | 29431/29431 | 6.527561% | 0.356223 | 0 |
| 2 | 3,5 | largest-visible-changed-area-2 | 3 | 7/7 | 19130/19130 | 4.581055% | 0.944748 | 0 |
| 3 | 4,-3 | largest-visible-changed-area-3 | 2 | 12/12 | 28445/28445 | 10.561957% | 0.716787 | 0 |
| 4 | -1,8 | median-nonzero-visible-area | 2 | 7/7 | 11328/11328 | 0.924479% | 0.186128 | 0 |
| 5 | 3,-2 | lowest-nonzero-visible-area | 3 | 16/16 | 31032/31032 | 1.870009% | 0.118811 | 0 |
| 6 | unfilled | most-lod1-buildings | unmeasured | — | — | — | — | — |

One shot invocation and exactly one shot-tool gpulock Metal lease: requested 2026-11-13T12:29:52.579Z, acquired 2026-11-13T12:30:45.896Z, released 2026-11-13T12:30:52.927Z; held 7.031000 s. Browser 2026-11-13T12:30:46.328Z → 2026-11-13T12:30:52.926Z. CPU preparation and input SHA checks preceded acquisition; sheet compression followed release. Browser/server/lease all closed. Capture exit 1, browser errors 0. No second shot lease was taken.

Files: `/Users/macstudio/hp-world-work/jobs-out/RCARDF/shots/before_N.png`, `after_N.png`, `shots.json`, `pairs.png` (1920×1800, five rows × three columns). `shots-audit.json` re-decodes the PNGs, verifies both file hashes, recomputes all changed-pixel counts/means, checks renderer metadata and zero BEFORE controls, and verifies that sheet dimensions contain exactly the five real rows. That artifact audit passes; A4 remains failed because it requires six pairs.

## Skipped candidates

| Cell | Selection class at first visit | Reason | Details |
|---|---|---|---|
| 5,-4 | largest-visible-changed-area-1 | FACE_TABLE_LIMIT | 306/279 material rectangles > 256; chunk 1, faces 10/19 |
| 10,-1 | median-nonzero-visible-area | ZERO_CHANGE | 0 changed pixels; mean absolute RGB difference 0 |
| 7,-3 | lowest-nonzero-visible-area | ZERO_CHANGE | 0 changed pixels; mean absolute RGB difference 0 |
| 561 further cells | most-lod1-buildings | ZERO_PROJECTED_CHANGE | No projected group-changed patches; no GPU capture attempted. Includes original -7,-3 (five retained buildings, no group changes). |

All 564 individual skip records, exact cells, caps, zero-change metrics, eight projected candidate scores and camera/face choices are retained in `shots/shots.json`. The most-buildings ranking advances by descending retained-building count, then projected changed area and cell key, skipping already visited candidates. Five positive captures + one capped cell + two zero captures exhaust the eight cells with group-changed patches at these selected camera views. This establishes 5/6 for this run only. CPU `zero-change-audit.json` confirms the rejected cells do have different fallback bitmap bytes; it does not establish universal invisibility or replace a native camera search. The missing most-buildings pair remains an RCARDF deliverable gap.

## Verification

| Gate | Result | Evidence |
|---|---|---|
| New regression on original RCARD harness | exit 1; initial three new tests fail assertions for absent selection/ranking API, no SyntaxError/skip | rcard-red.log |
| New regression on pinned BASE, plain / preload | exit 1 / 1; all four RCARDF tests fail assertions for missing fix APIs, no SyntaxError/skip | base-red.log, base-red-preload.log, base-red*-process.json |
| Requested `node --test tests/gfx_rs5_ring_cards.test.mjs` | exit 0; 14 pass, 0 fail/skip; pure CPU | final-unit.log |
| Same file with `--import ./tests/net/register.mjs` | exit 0; 14 pass, 0 fail/skip | final-unit-preload.log |
| A3 two analysis reruns | exit 0 / 0; compact JSON and full gzip match original RCARD; both reruns match each other | analysis.log, analysis2.log, determinism.json |
| A4 native capture | exit 1; five positive real pairs, zero controls; sixth/most-buildings missing | shots.log, shots/shots.json, shots-process.json |
| Original A5 eight-file regression | exit 0; 69 pass, 0 fail/skip | A5.log |
| A5 brand scan | exit 0; 0 hits, 77 allowed, 0 stale; content 0 hits / 22 files | brand.log |
| Required selector | completed; see actual footer and base comparisons below; 59/1697 selected; full=false | selection.json, test_select.log, selector-process.json |
| Scope / source preservation | seven allowed paths vs pinned BASE; five fix-round changes since the RCARD merge; protected runtime diff 0; no PNG/payload staged | scope.json |

Original A5 files: `tests/asset1_brand_grep.test.mjs`, `tests/e10_hermetic_census.test.mjs`, `tests/gfx_patch_audit.test.mjs`, `tests/gfx_rb1_lib.test.mjs`, `tests/gfx_rb1_table.test.mjs`, `tests/gfx_xb3_static.test.mjs`, `tests/nx225_hermetic_census.test.mjs`, `tests/rel1_worker_imports.test.mjs`. Run with the register and concurrency 1.

Compact JSON: 31,014 bytes, SHA-256 `3089abef5dbd9f8418a65f24cb38ad0b3654253cd6a7d466d61237e648217c68`. Full deterministic mapping gzip: SHA-256 `a10613e8f85d83c3100e2871cbf544d9a95de696ea9adb5075b74383f90f9054`. Every repeat comparison in determinism.json is byte-identical. Generator-produced Markdown is also identical between the two external reruns; the owned RING_CARDS.md intentionally carries the RCARDF correction.

Selector command: `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 295ade75dce4e11f32f1f8eb3e14d85db3cbabae --run --test-timeout 120000`, inside the bounded owned runner. Existing selected browser tests run headless as selected. The full suite was never run; SELECTOR_FULL_SKIPPED is not applicable (full=false).

TEST_SELECT pass=817 fail=16 files=59 ms=1364385 skip=10

All 16 actual selected failure names match pinned BASE logs. 14 are base/env; 2 are base/preexisting release refusals. The failed source files are byte-identical to pinned BASE (selector-comparison.json). These inherited failures are not the reason for RCARDF's NO-GO; A4 is the deliverable gap.

| Group | Selected failures | Classification | Matched reason | Pinned BASE evidence |
|---|---:|---|---|---|
| FIX2FU watchdog | 3 | base/env | Linux /proc failure; same three assertions and owned worker cleanup on both trees. | base-watchdog.log |
| NX86 fixture supervisor | 4 | base/env | Linux supervisor /proc/prctl host requirement. | base-linux.log |
| I1e child cleanup | 1 | base/env | Linux process discovery/cleanup; same detached-child assertion. | base-i1e.log |
| NX07 migration scope | 2 | base/env | Linux NX75 supervisor host requirement. | base-linux.log |
| NX75 fixture lifetime | 4 | base/env | Linux /proc/prctl supervisor requirement. | base-linux.log |
| Pages release guards | 2 | base/preexisting | Preexisting source-context/release refusal; tests use a local wrangler stub, no deployment. | base-pages.log |

Existing selected headless browser checks NXJc and NXJcc both passed in this run. The original RCARD report's two GPU-lease failures are not reused. No new/changed RCARDF test failed.


Linux-only hung fixture cleanup is recorded per PID in cleanup.jsonl. Before each signal, the PID's live ancestry was verified back to this session's shell and cwd was verified inside RCARDF's worktree or E. No process was found or stopped by global name/port matching. Base dependency symlinks reuse installed dependencies; no installs or fetches. All base runs use the pinned commit, and no commit is made in the detached base tree. That temporary base worktree was removed after comparison (base-remove-process.json, exit 0).

Incidental: none. No edits outside the seven-file WRITE_SET. The original mapping tool and compact JSON are unchanged within the fix round. Updated report is identical at docs/RCARD_REPORT.md and E/RCARDF_REPORT.md.

STATUS: NO-GO: A4 produced 5/6 distinct positive-diff Apple Metal pairs; most-lod1-buildings remains unfilled
