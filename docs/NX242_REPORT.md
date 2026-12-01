# NX242 — render-target pool reattachment

Base/source SHA: `54becd6a9bb8d8b1f045882a9c6451ab764f4a94`; branch `mac/NX242`. Native `darwin/arm64`, Node `v24.22.2`. Worktree: `/Users/macstudio/hp-world-work/macq/wt/NX242`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX242`. No attachments, installs, downloads, child agents, GPU/browser run, push or deployment.

## Result and change

The base appended three targets on every attachment. Resizing a replacement compared only with the old pass's remembered dimensions, leaving the replacement at 1×1 while setting its scene viewport to 384×216. The first regression failed on the exact behavioural assertion `6 !== 3`, with unchanged production and no missing-export/import/syntax/environment/skip reason.

The pool now keeps one public array containing the active three targets, validates the complete writable pass and numeric/shader inputs before mutation, sizes each new pass from the remembered output/cap/scale, and preserves same-pass uniforms and registrations. Revision counts completed sets of three physical sizing calls. Registration replacement releases old IDs before adding new ones; failure releases partial registrations, restores candidate material properties and re-registers the original materials before rethrowing. `dispose()` releases callbacks/references and is idempotent. Targets and materials remain caller-owned.

Only the pool and one caller line changed in production. `index.js:46` returns `registerWarm` directly; all other warm registrations, flags, boot and late hooks remain unchanged. Its diff has exactly two changed lines (one removal, one addition), within the four-line limit.

## Source hashes and bytes

| File | Base SHA-256 | Final SHA-256 | Final bytes |
| --- | --- | --- | ---: |
| js/gfx/rtpool.js | 226b11ec86df6133e03880e89f2bf7f50ce416c046057745d0c1d926cffe9093 | bfa27c71b99af8f6f040f81a7a780006e483f6081347765afdd8cfab91a29a7a | 7669 |
| js/gfx/index.js | 96781a16a43cf17393ed963976c03e2cf2d6e006d1995b7d4ef769e0845d7b21 | 3038cc6b6120e97cab04eca4c51ec3811b78c6e94bd5e39a68b1f0c5fe6774e4 | 10785 |
| js/post.js | 8a5b32df6f5591422acbf864696bd7ec33027c89bb3156696d497a7362d19484 | 8a5b32df6f5591422acbf864696bd7ec33027c89bb3156696d497a7362d19484 | 29200 |
| js/gfx/warmup.js | 1cb0875c6c5fa3a15b07034d48e585f51b9a3f81dfee333f668bc2d39dfce326 | 1cb0875c6c5fa3a15b07034d48e585f51b9a3f81dfee333f668bc2d39dfce326 | 8555 |
| tests/gfx_nx242_rtpool_rebind.test.mjs | new | 8ed2e9fa1299c152459748eb5fb8ff214bc186029220c2fc8aa8b8cbbb81f144 | 22919 |

Full original source hashes are in `source-hashes-base.json` and contract hashes in `requires.json`; final hashes are in `audit.json`. `apply()` is byte-identical: 916 bytes, SHA-256 `054ebcfcc7033359db1c5a72ca1e9edecb2a6270ac9b4414208c4e5081e4ac52`. The cap formula, rounding, scale clamp, shaders, original uniform math and target formats are preserved. The four dynres fragment strings are 2951/1436/2610/389 bytes; each vertex string is 85 bytes. Individual shader hashes and defines are in `virtual-evidence.json`.

## TASK and A0–A6

| Requirement | Status | Evidence |
| --- | --- | --- |
| TASK 1 — stable/current targets, same-pass identities, replacement/pre-attach sizing, caller ownership | PASS | final.tap; strict uniform/value identities and caller disposal counters |
| TASK 2 — full pass/shader/numeric validation, atomic rejection, zero/odd dimensions | PASS | final.tap; snapshots include both passes, uniforms, targets, rectangles, allocations and registrations |
| TASK 3 — allocation-free scale, exact three-call sizing sets, revision meaning, existing methods | PASS | counter-table.json; local revision comment; Provides behaviour tests |
| TASK 4 — callback lifetime, idempotent disposal, partial rollback, caller return plumbing | PASS | injected failures at all four registration positions; real registerWarm collision; actual initGfx2 pool |
| TASK 5 — real SceneAOPass/Three and registerWarm/listWarm without renderer, old tests unchanged | PASS | 11 new tests; 26 neighbours; readonly hashes; no census edits |
| A0 — guidance, pinned source contracts and hashes | PASS | CLAUDE.md and relevant KNOWLEDGE.md read; no applicable APPROACH_NX242.md present; source REQUIRES 6/6 with RegExp m; admission log was trusted upstream and never read/synthesized |
| A1 — ownership/census/caller audit | PASS | census.txt (7,210 rows), census-current.txt, census-decision.txt; no denied enumeration edit required |
| A2 — failing first and final required regression command | PASS | base-red.tap: 0 pass/1 feature fail; final.tap: 11 pass/0 fail/skip/TODO |
| A3 — exact neighbour command and counters | PASS | neighbours.tap: 26/26; unchanged assertions |
| A4 — narrow production diff, valid math/shaders/formats preserved | PASS | audit.json; byte identity plus exact operation/uniform tests; GPU/browser/diag/waterbfs N/A on this Mac |
| A5 — selective run and exact BASE comparisons | FAIL | Required exact command timed out in the server group (exit 124), without a final result line. The 45-minute server recovery also timed out; its proven 145-file completed prefix plus the final 77-file recovery and 129 completed non-server files cover all 351 selected files. Non-identical failures are not waived. |
| A6 — contracts/Provides, syntax, scope/stat, brands, i18n and E10 | PASS | audit.json; syntax.log; diff-stat.txt; zero brand hits with validated allowlist; E10 3/3; i18n identical to BASE |

The writable-target edge regression was added during review, failed on partial state mutation (`validation-edge-red.tap`), then passed after validation was completed. The first selector attempt was stopped before that code change and is excluded from final acceptance (`selector-initial-interrupted.log`). The required selector was restarted on the frozen code and reached its one-hour deadline in the server group. Recovery uses the unchanged official selector runner/defaults: after a second timeout, the proven 145-file completed server prefix was retained and the last active file plus all later files (77) ran to completion. Together with 129 completed non-server files this covers all 351 selected files; no file is dropped. Feature work finished at `2026-11-12T12:06:45.184Z`, before T+85.

## Exact cumulative counter table

`setSize` and resize-disposal columns are A/B totals. Explicit target/material disposal totals refer to pool operations. Three internally emits disposal when a real target size changes.

| Operation | setSize A/B | Internal resize disposals A/B | Explicit target/material disposals | Revision | Target count | Active pool warm IDs |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| attach A | 3/0 | 0/0 | 0/0 | 1 | 3 | 4 |
| resize 640x360 | 6/0 | 3/0 | 0/0 | 2 | 3 | 4 |
| scale 0.5 | 6/0 | 3/0 | 0/0 | 2 | 3 | 4 |
| scale 0.6 | 6/0 | 3/0 | 0/0 | 2 | 3 | 4 |
| scale 1 | 6/0 | 3/0 | 0/0 | 2 | 3 | 4 |
| same attach A | 6/0 | 3/0 | 0/0 | 2 | 3 | 4 |
| rebind B | 6/3 | 3/3 | 0/0 | 3 | 3 | 4 |
| same output | 6/3 | 3/3 | 0/0 | 3 | 3 | 4 |
| physical resize | 6/6 | 3/6 | 0/0 | 4 | 3 | 4 |
| dispose | 6/6 | 3/6 | 0/0 | 4 | 0 | 0 |
| repeat dispose | 6/6 | 3/6 | 0/0 | 4 | 0 | 0 |

After the pool releases its references, caller cleanup disposes exactly 3 targets, 4 materials and 1 depth texture per pass. Scale .5/.6/1, odd 641×361, fractional inputs, zero dimensions and one zero axis, cap changes and cap-preserving sizes are covered. Rejected input and registration-failure snapshots preserve allocation counts and old active state.

The rebind probe gives physical targets 640×360, 320×180, 320×180 and occupied rectangles 384×216, 192×108, 192×108. These represent exactly 345600 physical and 124416 occupied colour texels. RGBA half-float arithmetic gives 2764800/995328 bytes; this excludes depth/MSAA/driver overhead and is not measured GPU residency. No renderer, image, visual/performance or owner-approval claim is made.

## Selector and inherited results

Required exact command: exit 124; no final TEST_SELECT result. Final official recovery result (last 77 server files; 129 non-server files and a proven 145-file server prefix completed earlier, covering all 351 selected files):

`TEST_SELECT pass=718 fail=1 files=77 ms=388350 skip=3`

| Selected failed file | Candidate failures | BASE failures | Classification | Exact comparison |
| --- | ---: | ---: | --- | --- |
| tests/nx80_queue_fixture_isolation.test.mjs | 3 | 2 | NEEDS REVIEW | See raw/structured differences; not waived |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | 4 | base/env | Same named assertion/error and actual/expected/operator on unchanged BASE tests |
| tests/nx87_overlap_fixture_contract.test.mjs | 3 | 3 | NEEDS REVIEW | See raw/structured differences; not waived |
| tests/v2/i1e_activation.test.mjs | 1 | 1 | base/env | Same named assertion/error and actual/expected/operator on unchanged BASE tests |
| tests/v2/nx07_migration_scope.test.mjs | 3 | 3 | base/env | Same named assertion/error and actual/expected/operator on unchanged BASE tests |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | 4 | base/env | Same named assertion/error and actual/expected/operator on unchanged BASE tests |
| server/test/i1a_economy.test.js | 1 | 1 | base/env | Same named assertion/error and actual/expected/operator on unchanged BASE tests |
| server/test/i1e_internal.test.js | 1 | 1 | base/env | Same named assertion/error and actual/expected/operator on unchanged BASE tests |
| server/test/nxzcap_port_room.test.js | 1 | 1 | base/env | Same named assertion/error and actual/expected/operator on unchanged BASE tests |
| tests/pages/build_pages.test.mjs | 3 | 2 | NEEDS REVIEW | HEAD-plan and stub dry-run failures match BASE; catalog scratch inventory failure did not reproduce and is not waived |
| tests/pages/glb_parts.test.mjs | 1 | 1 | base/env | Same named HEAD-plan assertion, expected empty errors, same pre-existing source-context refusals; both HEADs are the pinned BASE |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 | 3 | base/env | Same append-barrier/input-helper issues and false-versus-true assertion; diagnostic PIDs/temporary paths/durations differ; Same append-barrier/input-helper issues and false-versus-true assertion; diagnostic PIDs/temporary paths/durations differ; Same interruption cleanup assertion, false versus true |
| tests/i18n/nx131_js_scan.test.mjs | 1 | 1 | base/env | Same version:1 baseline coverage assertion, false versus true; required scanner outputs are byte-identical on candidate and BASE |

Comparisons use a detached checkout of the pinned BASE, the original loader/cwd group, unchanged test sources and bounded exact test-file commands. Every command, exit, raw TAP output and structured failure is saved under `base-comparisons/`; `base-comparison-summary.json` records the per-file conclusions. No selected test was dropped. The temporary detached worktree was removed.

The I1e Linux /proc cleanup failure left two owned infinite-interval fixtures after all assertions in that file had completed. They were terminated to let the exact selector continue, retaining its failure; ancestry, process groups and cleanup are recorded in `selector-owned-fixture-cleanup.json`. The separate comparison orphan check found none; its evidence is in `comparison-orphan-cleanup.json`. No live server was restarted.

The required i18n command exits 1 on candidate and BASE with byte-identical output (9,657 findings in 911 files); comparison exit is 0 and both output hashes are saved. No added Vietnamese JS literals or baseline edits. An earlier diagnostic invoked the base tool from candidate cwd and is excluded; `base-i18n-proper.log` was run from the detached BASE cwd.

## Commands and exits

`dl` uses the supplied local deadline helper; no GNU timeout assumption. Long commands were bounded by the remaining job time. Exact comparison argv/cwd/exit values are in the individual `*.run.json` files.

| Gate | Command | Exit | Evidence |
| --- | --- | ---: | --- |
| A0 | `dl 60 node "$OUT/preflight.mjs"` | 0 | requires.json; source-hashes-base.json |
| A1 | `dl 60 git grep -n -E 'js/gfx/rtpool\|gfx/rtpool\|createRTPool\|SceneAOPass\|js/gfx/index\|js/gfx/warmup\|registerWarm\|listWarm\|rtpool\.js\|CENSUS_ALLOW\|snapshot\|allowlist\|fixture' "$BASE" -- tests tools package.json` | 0 | census.txt; census-current.txt; census-decision.txt |
| A2 red | `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx242_rtpool_rebind.test.mjs` | 1 | base-red.tap; production-unchanged-at-red.exit |
| A2 final | `same exact new-test command` | 0 | final.tap (11 pass, 0 fail/skip/TODO) |
| A3 | `dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/gfx_dynres.test.mjs tests/gfx_post_identity.test.mjs tests/gfx_x0dfu_off.test.mjs tests/gfx_gbfxa_late.test.mjs` | 0 | neighbours.tap (26 pass, 0 fail/skip/TODO) |
| A5 inspect | `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 54becd6a9bb8d8b1f045882a9c6451ab764f4a94 --json --no-cache` | 0 | selection.json; full=false, 351/1478 files |
| A5 run | `dl 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 54becd6a9bb8d8b1f045882a9c6451ab764f4a94 --run --no-cache` | 124 | selector-run.log; all selected files retained |
| A5 server recovery | `dl 2700 node "$OUT/recover-server-selection.mjs"` | 124 | selector-server-recovery.log; second timeout; completed prefix retained |
| A5 tail recovery | `dl "$(cat $OUT/selector-tail.deadline)" node "$OUT/recover-server-tail.mjs"` | 1 | selector-server-tail.log; 77 files; selector-tail-coverage.json |
| A5 exact comparisons | `dl <remaining-time cap> node "$OUT/run-base-comparisons.mjs"` | 0 | base-comparisons/*.run.json, *.tap, *.jsonl; base-comparison-summary.json |
| A6 syntax | `dl 60 node --check <each changed JS/MJS file>` | 0 | syntax.log; syntax.exit |
| A6 audit | `dl 90 node "$OUT/audit.mjs"` | 0 | audit.json; index.diff; diff-stat.txt |
| A6 i18n | `dl 300 node tools/check_i18n_js.mjs --ci` | 1 | i18n.log; same exit and byte-identical detached BASE output |
| A6 BASE i18n | `same command with cwd="$OUT/base-worktree"` | 1 | base-i18n-proper.log; i18n-proper-compare.sha256 |
| A6 E10 | `dl 300 node --import ./tests/net/register.mjs --test tests/e10_hermetic_census.test.mjs` | 0 | e10.tap (3 pass, 0 fail/skip/TODO; new test staged) |
| bytes/virtual | `dl 60 node --import ./tests/net/register.mjs "$OUT/virtual-evidence.mjs"` | 0 | virtual-evidence.json; counter-table.json |
| cleanup | `dl 60 git worktree remove --force "$OUT/base-worktree"` | 0 | base-worktree-remove.log; temporary-worktree-cleanup.json |

## Provides, scope and remaining gaps

All four Provides patterns pass with RegExp m, and their behaviours pass: exported `createRTPool`, `attach`, `setCap`, `dispose`. Existing returned methods remain available. Current REQUIRES pass 6/6. Only the four WRITE_SET files changed; changed and untracked paths, index diff, full stat and original readonly hashes are audited. Brand scans use `scanBrandText`/`brandHits` with the validated existing allowlist and report zero hits. The staged new test passes the unchanged E10 census with no host/pinned-Git/box input, and CENSUS_ALLOW stays unchanged.

The local commit and Vietnamese message/trailer are recorded in `commit.json` and `commit.log`; no push/deploy/release. `self_review.md` maps every required task/gate to commands and evidence. Functional Node-contract gaps in the new/neighbour tests: none. Required validation gaps: A5; the exact selector timeout and non-identical inherited harness failures remain unwaived. Browser/GPU/diag/waterbfs and visual/performance approval remain N/A for this job as specified; later Linux/laptop gates are outside this deliverable.

## NX242 (2026-11-12)

Cached dimensions describe the allocation policy, while target storage belongs to a particular pass. Rebinding must size the new pass even when desired dimensions match the previous pass. Keep the public array stable, release the previous warm registrations before reusing their IDs, and restore the original registration set if a replacement fails. Validate every field that will be written before changing names, uniforms, registrations or allocation state. Revision should count physical sizing sets, so viewport-only scale updates remain distinguishable from reallocations.

STATUS: NO-GO: required selector timed out; selected legacy failure comparisons remain unresolved
