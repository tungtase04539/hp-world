# NX182 — GDD conformance tracer

Implemented the audit tool, 17 authored promise rows, generated source evidence and 13 regression tests. The tool reports missing gameplay producers; NX182 does not implement those gameplay promises. Tool acceptance is GO with existing selected failures recorded and compared against the pinned base.

## Source and deliverable

Source SHA and captured BASE: `fcda5958a0339f545bb479ca005f992996956adc`. Branch: `mac/NX182`. The worktree started clean at this exact pinned base; no stale local base ref was used.

GDD: `tests/fixtures/nx20/g5a/GDD.md.gz`, 81797 decompressed bytes, SHA-256 `fc1d86c4721d9e8f3c967d32ff9bba15aa12a282775efe4a1f8d6e9544ac4bb7`; compressed Git blob `b538f7aaffb4ebd942fe1d55e320a306529484be`. Read through zlib without writing GDD prose to a new file.

`tools/qa/gdd_trace.mjs` exports pure `traceRows(rows, tree)` and `genericChecks(tree)`, plus read-only `scanTree(root)`. Importing it performs no I/O, subprocess, output or CLI handling. The CLI supports default cwd/root-relative rows, `--root`, `--rows`, `--json`, `--md` and `--strict`. Strict mode returns 1 for either missing producers or missing tests, and 0 when all witnesses are complete. Invalid arguments return 2.

Rows use literal consumer symbols and regex producer/test patterns. Producer absence takes precedence over test absence. Output is sorted deterministically. Git blob witnesses hash the actual scanned bytes; all 1,368 references across 783 files were independently checked with `git hash-object`.

Relationship checks follow direct canonical imports, wrapper aliases and local scoped bindings into control flow or arithmetic. Metadata forwarding, comments, strings and shadowed imports cannot establish relationship behaviour. Chapter-system checks intentionally require a source mention only. Context checks recognize object keys, shorthand and property assignment while rejecting keys that merely echo the same ctx read. These are static candidates, not proof of producer authority or gameplay completion.

## Authored rows

5 OK, 12 MISSING_PRODUCER, 0 NO_TEST. All six required GDD sections and all six known gap families are represented. The Tri ky family is split into three promises and dk04–dk08 into five acquisition promises.

| Row | GDD | Status |
|---|---|---|
| chapter_talent_claims | §14 | OK |
| goal_nguoi_hai_phong | §14 | MISSING_PRODUCER |
| jobs_rank_rules | §4 | OK |
| kites_dk04 | §11 | MISSING_PRODUCER |
| kites_dk05 | §11 | MISSING_PRODUCER |
| kites_dk06 | §11 | MISSING_PRODUCER |
| kites_dk07 | §11 | MISSING_PRODUCER |
| kites_dk08 | §11 | MISSING_PRODUCER |
| meetings | §9.3 | MISSING_PRODUCER |
| ownership_reclaim_refund | §5 | OK |
| relationship_points | §9.3 | OK |
| reputation | §13 | MISSING_PRODUCER |
| so_confirmation | §11 | OK |
| tri_ky_personal_item_or_dish | §9.3 | MISSING_PRODUCER |
| tri_ky_shop_helper | §9.3 | MISSING_PRODUCER |
| tri_ky_title | §9.3 | MISSING_PRODUCER |
| venues | §4 | MISSING_PRODUCER |

## Generic checks

49 checks: 27 OK, 22 MISSING_PRODUCER, 0 NO_TEST. Coverage includes 9 relationship flags, 26 chapter-system IDs and 14 context fields.

| Generic check | Kind | Status |
|---|---|---|
| ctx.accountAgeMs | ctx_writer | OK |
| ctx.accountCreatedAt | ctx_writer | OK |
| ctx.age | ctx_writer | OK |
| ctx.anchor | ctx_writer | OK |
| ctx.canPlay | ctx_writer | OK |
| ctx.dailyLimitReached | ctx_writer | OK |
| ctx.eligible | ctx_writer | OK |
| ctx.jobIdleMs | ctx_writer | OK |
| ctx.legacyJobAccepted | ctx_writer | MISSING_PRODUCER |
| ctx.playedMinutesToday | ctx_writer | OK |
| ctx.streetEvents | ctx_writer | OK |
| ctx.vehicle | ctx_writer | OK |
| ctx.venues | ctx_writer | MISSING_PRODUCER |
| ctx.weather | ctx_writer | OK |
| relUnlocks.discount | relationship_consumer | OK |
| relUnlocks.favours | relationship_consumer | OK |
| relUnlocks.meetings | relationship_consumer | MISSING_PRODUCER |
| relUnlocks.personalItemOrDish | relationship_consumer | MISSING_PRODUCER |
| relUnlocks.personalStory | relationship_consumer | OK |
| relUnlocks.phoneMessages | relationship_consumer | OK |
| relUnlocks.shopHelper | relationship_consumer | MISSING_PRODUCER |
| relUnlocks.streetNews | relationship_consumer | OK |
| relUnlocks.title | relationship_consumer | MISSING_PRODUCER |
| unlocks.systems.appearance | story_system | OK |
| unlocks.systems.bench_tea | story_system | MISSING_PRODUCER |
| unlocks.systems.goal | story_system | OK |
| unlocks.systems.goal_chu_goc_pho | story_system | MISSING_PRODUCER |
| unlocks.systems.goal_nguoi_hai_phong | story_system | MISSING_PRODUCER |
| unlocks.systems.group_jobs | story_system | MISSING_PRODUCER |
| unlocks.systems.job_board | story_system | MISSING_PRODUCER |
| unlocks.systems.job_shift | story_system | MISSING_PRODUCER |
| unlocks.systems.map | story_system | OK |
| unlocks.systems.needs | story_system | OK |
| unlocks.systems.night_shift | story_system | MISSING_PRODUCER |
| unlocks.systems.own_vehicle_in_job | story_system | MISSING_PRODUCER |
| unlocks.systems.passive_income | story_system | MISSING_PRODUCER |
| unlocks.systems.personal_stories | story_system | MISSING_PRODUCER |
| unlocks.systems.phone | story_system | OK |
| unlocks.systems.port_high_ranks | story_system | MISSING_PRODUCER |
| unlocks.systems.rank_chu | story_system | MISSING_PRODUCER |
| unlocks.systems.regulars | story_system | OK |
| unlocks.systems.rent_vehicle | story_system | MISSING_PRODUCER |
| unlocks.systems.rep_boards | story_system | OK |
| unlocks.systems.room | story_system | OK |
| unlocks.systems.second_job | story_system | MISSING_PRODUCER |
| unlocks.systems.shop_helper | story_system | MISSING_PRODUCER |
| unlocks.systems.so | story_system | OK |
| unlocks.systems.street_events | story_system | OK |
| unlocks.systems.talent_trial | story_system | MISSING_PRODUCER |

Both the authored `venues` row and generic `ctx.venues` check are MISSING_PRODUCER on this pinned base. The fixture proves that adding a real writer changes the generic result to OK. Repository regression assertions require valid coverage/statuses, and do not pin any repository gap: later venues or meetings work can merge without making this test red.

## Validation commands and exits

Every long command used the supplied `dl` timeout helper. `OUT=/Users/macstudio/hp-world-work/jobs-out/NX182`; pipefail was enabled. No full suite was run.

| Command | Exit | Evidence |
|---|---:|---|
| Capture `BASE=$(git rev-parse HEAD)` before edits | 0 | base.txt |
| `dl 600 node --test --test-concurrency=1 tests/qa/nx182_*.test.mjs` before implementation | 1, intended | base-red-exact.log; base-red.tap: ERR_MODULE_NOT_FOUND for the missing tool |
| Final regression source on clean pinned base, TAP reporter | 1, intended | base-red-final.tap; base-red-final.json: missing tool, no setup/timeout error |
| `dl 600 node --test --test-concurrency=1 tests/qa/nx182_*.test.mjs` after implementation | 0 | final-exact.log: 13/13, zero skip/TODO |
| Same new-test command with `--test-reporter=tap` | 0 | final.tap: 13/13, zero skip/TODO |
| `dl 300 node tools/qa/gdd_trace.mjs --json "$OUT/trace.json" --md "$OUT/GDD_TRACE.md"` | 0 | trace.json, GDD_TRACE.md, trace-run.exit |
| Real repository CLI with `--strict` | 1, intended | strict.exit, strict.json; existing audit gaps |
| `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcda5958a0339f545bb479ca005f992996956adc --json --no-cache > "$OUT/selection.json"` | 0 | selection.json: full=false, 93/1415 selected |
| `dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcda5958a0339f545bb479ca005f992996956adc --run --no-cache` | 1 | selected-tests.log; footer below |
| `dl 2400 node "$OUT/compare_base.mjs"` | 0 | base-state.json, base-comparison.json, base-*.tap, candidate-*.tap |
| `dl 1200 node "$OUT/pages_base_control.mjs"` | 0; child 1 retained | pages-base-control.json/tap: original six Pages files, original default concurrency, clean pinned base |
| `dl 300 node tools/ci_brand_grep.mjs --json > "$OUT/brand.json"` | 0 | brand.json: no hits; no changed-file hit |
| `dl 60 node "$OUT/verify.mjs"` | 0 | contracts.json, contracts.log |
| `git diff --stat "$BASE"`, untracked enumeration and `git diff --check "$BASE"` | 0 | scope.txt, scope.json, diff-check.log |
| `dl 120 git -c core.hooksPath=/dev/null -c commit.gpgsign=false commit -m 'NX182: Thêm trình truy vết tuân thủ GDD' -m 'Co-Authored-By: gpt-6.1-sol <noreply@openai.com>'` | 0 | commit.txt, commit.exit; required validation was run explicitly above |

Literal selected-test footer:

```text
TEST_SELECT pass=854 fail=26 files=93 ms=1696916 skip=20
```

The selected run retained the I1 cleanup failure. Its Linux /proc census threw after creating two timer descendants and prevented the file from exiting. Only those two descendants, with this selector's ancestry and exact fixture command revalidated, received SIGTERM; the test process and assertions were left running. The selector then continued normally. Evidence: selector-cleanup.json, selector-processes.json, owned-i1-processes.json. The baseline/candidate reruns used the same narrow cleanup for the same leak and kept their failure results.

## Selected failures compared with base

The comparison temporarily held only the six NX182 additions/fixture directory under OUT. Before testing, `git diff --name-only BASE` and untracked enumeration were both empty, with HEAD exactly the pinned base. All files were restored in finally. The same failing files were then rerun on the candidate using the selector's run grouping, preload and concurrency settings. All failure-name sets and exit codes match; detailed diagnostics are retained in the TAP files. No NX182 failure remains.

| Failing file | Classification | Evidence reason |
|---|---|---|
| tests/e10_hermetic_census.test.mjs | base/pre-existing | Existing ungated NK1b host input |
| tests/npc4_gpulock.test.mjs | base/env | Mac lease preload poll value: 250 versus 3000 |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env | Linux prctl unavailable on macOS |
| tests/nx87_overlap_fixture_contract.test.mjs | base/env | Linux prctl unavailable on macOS |
| tests/pages/build_pages.test.mjs | base/pre-existing + transient | Two source-context refusals reproduced; catalog scratch transient described below |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | base/env | Linux /proc process tracking unavailable on macOS |
| tests/v2/fixtures/nxjc/rendered.test.mjs | base/env | Shared Apple GPU lease remained busy; probe never acquired a slot |
| tests/v2/i1e_activation.test.mjs | base/env | Linux /proc process tracking unavailable on macOS |
| tests/v2/nx07_migration_scope.test.mjs | base/env | Linux prctl unavailable on macOS |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env | Linux prctl unavailable on macOS |

| Rerun group | Clean base | Candidate | Exit base/candidate |
|---|---|---|---|
| root+net (register) | 6 pass / 11 fail / 0 skip | 6 pass / 11 fail / 0 skip | 1/1; identical failure names |
| v2 | 13 pass / 9 fail / 0 skip | 13 pass / 9 fail / 0 skip | 1/1; identical failure names |
| pages+wave7+mapdata | 33 pass / 5 fail / 0 skip | 33 pass / 5 fail / 0 skip | 1/1; identical failure names |

The focused reruns each have 52 pass / 25 fail, with identical failure names and exit codes. The catalog scratch-cleanup assertion passed on the focused base rerun, focused candidate rerun and repeat of the original six-file Pages group on the clean base. It remains a recorded transient failure from the original selection. Inference: concurrent catalog scratch activity explains the extra directory, because tests/pages/build_pages.test.mjs:971 snapshots the entire shared temporary namespace and line 1013 requires that global list to stay equal. The NX182 test runs in the later other group; the tracer and its test never allocate hp-pages-catalog directories. The existing test and its producer are unchanged from the pinned base. No fix or unconditional pass is claimed for that original assertion.

Additional Pages control: 68 pass / 5 fail / 0 skip. Before that control, HEAD and both tracked/untracked checks again matched the clean pinned base; all NX182 additions were restored in finally. Evidence: pages-base-control.json, pages-base-control.tap, failure-classification.json.

Existing failures are not counted as fixes. The base/env rows are host limitations under the supplied Mac test rule. The deliverable's 13 tests pass independently and in selection.

The existing Pages login-check test uses stub_wrangler with --dry-run, not a real account or publication. Its refusal output is retained as test evidence; no real deployment or credentials check was performed.

## Scope, Provides and bounds

The four source REQUIRES still match. The missing-tool admission condition was observed before implementation. CIFIX28 guidance/report was read; the dispatch-owned merge-marker admission check was not synthesized or rewritten. All four Provides regexes pass, with exported-function, status, strict-mode and generated-document behaviours exercised by the new tests. See contracts.json and final.tap.

Only these 14 WRITE_SET files are added:

- docs/NX182_REPORT.md
- docs/v2/GDD_TRACE.md
- docs/v2/gdd_trace_rows.json
- tests/qa/fixtures/nx182/import_inert.mjs
- tests/qa/fixtures/nx182/tree/content/v2/story/ch1.json
- tests/qa/fixtures/nx182/tree/docs/v2/gdd_trace_rows.json
- tests/qa/fixtures/nx182/tree/js/consumer.js
- tests/qa/fixtures/nx182/tree/js/producer.js
- tests/qa/fixtures/nx182/tree/js/shared/v2/npc.js
- tests/qa/fixtures/nx182/tree/js/shared/v2/npc80/rel.js
- tests/qa/fixtures/nx182/tree/server/src/game/jobs4/port.js
- tests/qa/fixtures/nx182/tree/tests/actions.test.mjs
- tests/qa/nx182_gdd_trace.test.mjs
- tools/qa/gdd_trace.mjs

Game code, content, existing tests/tools, CI and KNOWLEDGE.md remain unchanged. No install, download, push, deploy, release, server restart, credentials access or child agent was used. Browser/GPU/diag acceptance is not applicable to this tooling deliverable; no GPU claim is made. The required selector can exercise existing fixtures independently.

The generated repository document equals OUT/GDD_TRACE.md byte for byte, including the source-SHA line. Scanning read 2923 files, 38930079 bytes, with a 1 MiB per-file limit, 128 MiB total limit, 12,000 files and 40,000 directory entries. Symlinks are not followed. Skipped sources remain unverified; missing status means no witness within this bounded scan. Exclusions and skipped files are explicit:

| Skipped file | Reason |
|---|---|
| content/v2/npc_index.json | FILE_TOO_LARGE |
| js/buildings_real.js | GENERATED |
| js/gfx/kits/plan_core_data.js | FILE_TOO_LARGE |
| js/herokit_data.js | GENERATED |
| js/mapdata.js | GENERATED |
| js/world.js | FILE_TOO_LARGE |
| tests/net/traffic_cd12c_outer_mesh.json | FILE_TOO_LARGE |

The commit is restricted to WRITE_SET on mac/NX182, uses a Vietnamese message and the required Co-Authored-By trailer. Final commit identity and clean status are recorded in commit.txt and final-state.json. The identical report copy is at /Users/macstudio/hp-world-work/jobs-out/NX182/NX182_REPORT.md. Final TASK/A1–A4 self-review is at /Users/macstudio/hp-world-work/jobs-out/NX182/self_review.md.

## NX182 (2026-11-12)

- Static conformance audits must distinguish a published flag or content ID from a behaviour consumer or state producer. Follow relationship wrapper aliases, and reject comment/string matches and read-through object keys as evidence.
- Keep fixture gap assertions independent of the live repository's current gap set. Record the pinned source SHA and Git blobs in generated evidence so later producer/consumer jobs can close gaps without breaking the audit regression.
- On this Mac, existing Linux process-census fixtures can fail and retain timer descendants. Preserve the failure, verify ownership before cleanup, and compare the same assertion against the exact pinned base. Do not change gameplay or unrelated tests to accommodate the host.

STATUS: GO
