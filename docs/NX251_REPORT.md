# NX251 — Reject malformed selected landmark packets before index wrapping

BASE captured before edits: `97e97eaf5433f7f7cdb9e4aac082621014baf31d`. Branch: `mac/NX251`. Host: darwin arm64, Node 24.22.2. Work started 2026-11-12 11:48:35 UTC; converter implementation stopped at 11:53:36 UTC, before the 90-minute feature limit. Feature work is complete. The deliverable tests pass, but required selector validation is incomplete, so the final status is NO-GO.

Source SHA256:

| File | SHA256 |
| --- | --- |
| BASE `js/gfx/lm/convert.js` | `8a3776e4202a00c6ee18db2dc9633ebe9dce0e1ea4ad1862c56f39cf001e1571` |
| Updated `js/gfx/lm/convert.js` | `68abd4d890daa9cf405cd8c876591348f3491c061bf11f8f740ee056924d4856` |
| New regression | `29f9755ce05583d30340a11a75f7e2f57e95c5c15c88e77543102482280f6bbc` |

The old converter checked lengths but copied every index into Uint16/Uint32 output without verifying integrality, bounds or complete triangles. Ordinary arrays could therefore supply negative, fractional, nonfinite or oversized indices and silently produce invalid output. The converter now preflights every selected nonempty packet before output-array allocation: supported numeric containers, exact attribute lengths, positive integral vertex counts, finite components, complete triangles and safe in-range indices. Errors name the bucket and field.

Selected near packets require finite ox/oz/th/y0 and a finite positive nearR before grouping. The original pool/kind/band/ox/oz/nearR grouping and insertion order remain; th/y0 do not split groups. Positions stay in world coordinates. Preflight checks Float32 representability of positions/normals and scaled UV/tint values; the derived sphere must be finite. Degenerate triangles, unusual finite normals and unusual finite colours remain legal. No source array or descriptor is mutated.

The null/disabled path retains the original buffers by identity without inspecting them or allocating payload arrays. Unselected and empty buckets retain passthrough identity/order. Return shape, alpha `[0,2,0,0]`, Uint8 slots, the `verts > 65535` index-width rule, material ABI, worker protocol, cache version and the existing export remain unchanged. No production module/import, message, material row or content key was added.

| TASK | State and evidence |
| --- | --- |
| 1 — selected packet preflight | PASS: `final.tap`, including ordinary-array index 500, negative/fractional/NaN/unsafe indices, incomplete triangles, missing/unsupported arrays, wrong lengths, holes and bad components. |
| 2 — near metadata and grouping | PASS: all near frame fields and radius validated; ordered grouping test merges differing th/y0 while retaining distinct visibility radii and original world positions. |
| 3 — Float32/scaling/sphere | PASS: overflow and invalid denominator/tiling cases reject; finite spheres, zero-area triangles and unusual normals/colours remain unchanged. |
| 4 — passthrough/ABI/immutability | PASS: disabled proxy is never inspected; zero output constructors on disabled or invalid-prefix runs; frozen inputs and typed-array snapshots remain unchanged; packed ABI and addedBytes are checked. |
| 5 — regression and real Builder packets | PASS: all 13 new tests and all 15 unchanged XB9/E10 neighbours pass. Existing XB9 Builder/fallback assertions exercise actual raw shapes. |

The regression was written and run before the production edit. The first two tests failed on unchanged production with “Missing expected exception”: index `[0,1,500]` was accepted for three vertices, and a selected near packet with `frame.th=NaN` was accepted. BASE had 5 pass / 8 fail / 0 skip / 0 TODO. Final has 13 pass / 0 fail / 0 cancel / 0 skip / 0 TODO. `production-before-red.diff` is empty. The exact required commands and TAP-reporter copies are both retained.

Real-data comparison uses the makeCtx route from `tools/lm_check.mjs`, the worker's raw-packet expression, and the production descriptor function from `js/gfx/lm/index.js`. Every LM_MODULES entry, including all five LM_OPT_IN modules, was built in bounded children at HP_TIER=1 and 3. Both deferred descriptors and metadata-only virtual slots from production poolPlan were exercised; no renderer was used.

| Tier | Modules | Raw buckets | Raw vertices | Raw triangles | Selected buckets/groups | Converted vertices | Converted triangles | Payload bytes, one mode |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 19 | 108 | 235597 | 125141 | 11 / 11 | 135828 | 71569 | 7084986 |
| 3 | 19 | 106 | 473090 | 281874 | 11 / 11 | 262035 | 151300 | 13957299 |

All 38 builds / 76 conversions matched the BASE converter exactly, including ordered typed payloads, metadata, spheres, counts and addedBytes. Across both modes: 42084570 payload bytes, 795726 converted vertices and 445738 converted triangles. Payload bytes count p/n/u/t/l/a/i; prepare's implicit white RGB is included in addedBytes accounting. All packet data and original field identities stayed unchanged. Both 65535 and 65536 single-bucket thresholds pass; merging two 32768-vertex packets retains `[0,1,32767,32768,32769,65535]` in Uint32 and adds exactly 12 index bytes beyond the vertex delta.

| Acceptance | State and evidence |
| --- | --- |
| A0 | PASS: read CLAUDE.md and relevant KNOWLEDGE.md QA, E10 and XB9 sections (`guidance.txt`). No applicable APPROACH_NX251.md/AGENTS.md exists. All five source REQUIRES match pinned BASE with JS RegExp flag m (`requires.json`). Admission markers were checked upstream; no final_gate.log was read or synthesized. |
| A1 | PASS: pre-edit BASE references/callers/census/fixture inventory saved in `census.txt`. Existing gfx_xb9_convert/worker and lm/nx122,nx123,nx125 own raw-packet coverage. The source path is already in the street QA inventory. E10 automatically inventories the staged new test, which has no host paths or Git pins. No denied enumeration edit is required. |
| A2 | PASS: base-red exact/TAP exit 1 on feature assertions; final exact/TAP exit 0, 13/13 with no skips. |
| A3 | PASS: focused neighbours exit 0, 15/15 unchanged; real-packets exit 0, all 76 conversions byte-identical, no new throw or mutation. See `real-packets.json`, `real-summary.json` and per-module logs/JSON. |
| A4 | PASS with base/env diagnostic comparison: both exact bounded commands on owned port 59794 exit 1 with the same 7 404 console errors and no other diagnostic problems. All implicated payloads are absent in both trees (`diag-comparison.json`). Both report tier 1 and SwiftShader; full renderer/executable paths and source hashes are retained in server JSON. Both servers closed in finally (`server-cleanup.json`). Water flood exits 0 and reaches all five destinations. |
| A5 | FAIL: full=false, 527/1479, all three changed paths included. Both exact 3600-second runs exit 124. The retry completes root/v2/Pages/other groups but the 223-file server group is incomplete. Neither run emits a final TEST_SELECT verdict. No complete selected-test verdict is available. |
| A6 | PASS: source contracts/Provides, export inventory, syntax, scope, brands, ASCII JS literals and diff checks pass (`final-audit.json`). Only the three WRITE_SET paths are committed; commit receipt and clean status are retained outside the checkout. |

The first selector attempt is retained in `selected.log`/`selected.exit`; the completed retry is `selected-rerun.log` (both exit 124). No file was filtered out of the requested selection and no assertion was weakened; the deadline prevented completion. The watchdog's three cases and I1e's eleven cases had reported their original results before cleanup of their owned non-exiting workers/children; all failures remain in the logs. Ownership was checked by exact checkout CWD and parent tree, without touching other jobs (`cleanup-*.json`, `selected-owner.json`).

Nine files have bounded whole-file comparisons against a detached pinned BASE worktree, with matching failures (26 failed/cancelled cases in the comparison runs):

| File | Matched base/env invariant |
| --- | --- |
| `tests/a10_lm_night.test.mjs` | Exact unchanged geometry snapshot differences, including actual hashes. |
| `tests/fix2fu_watchdog.test.mjs` | Three ENOENT `/proc` failures. |
| `tests/gfx_xb5bsl_slices.test.mjs` | Same 206449-byte dispatch tape and the same actual/expected hashes. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Four missing Linux prctl-symbol failures. |
| `tests/world1_ridge_dragons.test.mjs` | Same unchanged ridge/builder buffer snapshot mismatch. |
| `tests/v2/i1e_activation.test.mjs` | Same missing `/proc` failure. |
| `tests/v2/nx07_migration_scope.test.mjs` | Two explicit unsupported-darwin supervisor guards and the same 115000 ms mutation-test timeout. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Same startup-held assertion and unsupported Linux supervisor failures. |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | Same NX08 session startup code 1/null signal for all eight cases; only generated scratch-directory suffixes differ. |

`comparison-cache.json` records each exact command, CWD, exit and paired TAP file. `invariant-comparison.json` preserves assertion values; comparison normalizes checkout roots, timing/location/stack metadata and only the NX08 generated scratch suffix. The two unchanged software world-cache files also have bounded whole-file BASE comparisons. T3 matches the exact primary error `xb2c_phase_timeout:post_frames:15000`. Initial T1 trials differed in timeout phase and remain in `world-initial/`; repeating both complete files produced the same missing-local-asset invariant with all phases complete and every implicated asset absent in both trees (`world-invariants.json`, allMatch=true). Their `gfx2=kits` route leaves landmark conversion disabled. No packet rejection occurred.

7 additional failing flat assertions in build_pages, glb_parts, nx83_release_fixture_lifetime and nx131_js_scan were executed by exact names on detached BASE and match the original assertion bodies (`new-failure-comparisons.json`, `extra-invariants.json`). The BASE comparison parser initially associated later file titles with a preceding file; final comparison targets are restricted to failures actually emitted by each file, with original commands retained. Two server assertions were also compared on current and BASE with identical bounded commands: I1a durable reopen fails on the same missing /work directory; I1e rejected-options cleanup fails on the same missing /proc child listing, normalizing only the process ID (`server-final-comparisons.json`). These are base/env findings.

G17b DOM remains unresolved: the original selected run fails the 390 px day flag-off style-height assertion. A whole-file BASE run instead fails 1280 px day; a current repeat fails 390 px day, 1280 px day and 1280 px night. The viewport mismatch is not waived as identical BASE failure. Raw assertions are retained. No out-of-scope UI/test changes were made. The incomplete required selector and this comparison gap prevent GO; inherited base/env failures alone do not determine the status.

The literal line emitted by the retry is:

`TEST_SELECT_INFO base=97e97eaf5433f7f7cdb9e4aac082621014baf31d changed=3 selected=527/1479 full=no graph_ms=4283 parsed=4540 reparsed=4540`

Neither attempt emitted a final `TEST_SELECT pass=...` line; both line-extraction evidence files are empty. No final line is synthesized.

Required commands/exits (OUT is `/Users/macstudio/hp-world-work/jobs-out/NX251`; every long command uses the supplied deadline helper):

| Command | Exit / evidence |
| --- | --- |
| `dl 120 node $OUT/preflight.mjs` | 0; `preflight.log`, `requires.json`, `census.txt` |
| `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx251_landmark_packet.test.mjs` | BASE 1 / final 0; `base-red-exact.log`, `final-exact.log`; TAP copies in `base-red.tap`, `final.tap` |
| `dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/gfx_xb9_convert.test.mjs tests/gfx_xb9_worker.test.mjs tests/e10_hermetic_census.test.mjs` | 0; `neighbours-exact.log` |
| `dl 900 node $OUT/real-packets.mjs` | 0; `real-packets.json`, `real-packets.log` |
| `dl 600 node tools/diag.mjs --port 59794 --quality lite --software` | current 1 / BASE 1, same 404 invariant; `diag-*-server.json`, `diag-*.log` |
| `dl 180 node --import ./tests/net/register.mjs tools/waterbfs.mjs` | 0; `waterbfs.log`, debug PNG outside checkout |
| `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --json --no-cache` | 0; `selection-final.json`, `selection-rerun.json`, full=false |
| `dl 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --run --no-cache` | first 124 / retry 124; exact child command and timestamps retained in `selected-rerun-run.json` |
| `dl 60 node --check js/gfx/lm/convert.js` and equivalent new-test check | both 0; `syntax-*.log`/exit files |
| `dl 180 node $OUT/final-audit.mjs` | 0; `final-audit.json`, source/test syntax exit files and final diff checks |

All additional commands/exits, bounded comparison children, harness corrections and cleanup receipts are recorded in `commands.json`, comparison JSON and their logs. External helper corrections concerned Matrix4 snapshot prototypes, the lexer's spans return shape and a naturally exited owner racing final TAP output; all were confined to OUT, with initial evidence retained. Existing test assertions and fixtures were never edited.

Provides: `js/gfx/lm/convert.js :: export function convertLandmarkBuffers\(` remains present and its behaviour is covered by the new tests, unchanged XB9 callers and real packets. The exact vectorTypes contract remains intact. No change was made to idle_build.js, gfx/lm/index.js, kit, registry, material pools, asset/art/data pins, flags, UI or package locks. The only intended committed paths are the three WRITE_SET files. Current source/test brand scans use scanBrandText with the validated allowlist; the report uses brandHits. Final result is zero hits and zero new non-ASCII JavaScript literals. The 7 unchanged input-source hashes match preflight, with no denied path edited.

No install/download, push, deployment, release, paid API, child agent or asset publication was used. The task's read-only KNOWLEDGE rule overrides the generic handbook update instruction; the lesson is kept here. No screenshot, photometric, hardware or frame-rate acceptance is claimed. The temporary detached BASE worktree was removed with exit 0 (`base-worktree-remove.log`, `worktrees-final.txt`); owned diagnostic servers closed in finally. Final commit metadata is in `commit.json`; the mandatory item-by-item review is `$OUT/self_review.md`.

## NX251 (2026-11-12)

Validate raw indices before unsigned typed-array writes: bounds, safe integrality and complete triangles are separate requirements. Preflight the entire selected set before allocating payload arrays. Validate th/y0 for near packets without adding them to the visibility grouping key; positions are already world coordinates. Check Float32 results after UV/tint scaling, keep legal degenerate geometry and unusual finite normals/colours, and prove valid-packet byte equivalence against the prior converter.

STATUS: NO-GO: required selector timed out twice (124) before its final verdict; G17b viewport comparison remains unmatched
