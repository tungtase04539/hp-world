# NX181 — GAMEPLAY-15: chapter claim notice

**NO-GO:** the required companion JSON fails the existing exact story-directory inventory. That test is read-only in this job; its one-line update has not been authorized. The implemented notice and all thirty-six A1 checks pass.

Source SHA captured before edits, and pinned comparison base: `fcda5958a0339f545bb479ca005f992996956adc`. Branch: `mac/NX181`. Host: native arm64 macOS; Node `v24.22.2`. No attachments, installs, downloads, child agents, push, deployment or release.

## Deliverable

`chapterUnlockNotice(chapter, copy, places, lang)` returns a pure display model. `createV2StoryView` calls the notice path after the existing solo claim/origin advancement or online intent/catalog/receive sequence succeeds. It checks all authored scene quest IDs against the latest progress and remembers announced chapter IDs only in a view-local Set. Opening, an earlier unfinished chapter claim, a rejected claim, and a replay after dismissal do not announce a chapter.

The existing notebook calls a chapter done when every scene is either done or claimed. That definition remains unchanged: the successful claim is the announcement point, even when the final scene was already marked done before its reward claim. No new entitlement, eligibility condition, requirement, reward, migration, shared/server reader, save field or persistence write was added. The solo regression compares the complete resulting save to a direct existing claim and observes exactly its one existing write.

The card uses existing `pc-card`, `pc-list` and `pc-btn` classes, with a labelled region, heading, localized dismissal and localized Directions buttons. Language changes re-project the same notice. Copy and place data load only when a successful completed-chapter claim needs the notice, with bounded requests and raw-ID fallbacks on missing data. Optional display assets do not turn a successful claim into an error. Map code imports only on Directions, passing the current landmark object from `ctx.signs` to the existing `setDestination` API.

## Copy coverage

All twelve authored chapter files were enumerated. All twenty-six distinct system IDs have both nonempty translations. The test reports `UNLOCK_COPY_COVERAGE chapters=12 systems=26 missing=[]`. Every line is self-written, contains no numbers or emoji, and describes an existing feature to explore without promising a reward or changed access. `audit.json` and `copy-coverage.tsv` retain all translations and chapter associations.

| System ID | Chapters | VI | EN |
| --- | --- | --- | --- |
| appearance | all ch0 origins | covered | covered |
| phone | all ch0 origins | covered | covered |
| job_shift | all ch0 origins | covered | covered |
| room | all ch0 origins | covered | covered |
| needs | all ch0 origins | covered | covered |
| talent_trial | all ch0 origins | covered | covered |
| so | ch1 | covered | covered |
| map | ch1 | covered | covered |
| bench_tea | ch1 | covered | covered |
| job_board | ch1 | covered | covered |
| rent_vehicle | ch1 | covered | covered |
| second_job | ch1 | covered | covered |
| street_events | ch1 | covered | covered |
| goal | ch1 | covered | covered |
| own_vehicle_in_job | ch2 | covered | covered |
| regulars | ch2 | covered | covered |
| night_shift | ch2 | covered | covered |
| personal_stories | ch3 | covered | covered |
| rep_boards | ch3 | covered | covered |
| group_jobs | ch4 | covered | covered |
| port_high_ranks | ch4 | covered | covered |
| rank_chu | ch5 | covered | covered |
| shop_helper | ch5 | covered | covered |
| passive_income | ch5 | covered | covered |
| goal_nguoi_hai_phong | ch6 | covered | covered |
| goal_chu_goc_pho | ch6 | covered | covered |

Missing entries fall back to their raw ID in the pure helper. Coverage tests explicitly enumerate any missing `id.language` entry and fail; the fallback regression also exercises unknown zone/system IDs without mutating inputs.

## Landmark justification

All zone display names come from `content/v2/places.json`. That file provides names and `pos: null`, with no zone coordinates or district polygons. The following choices use its named places and existing landmark sign coordinates from `js/landmarks.js`; they do not invent zone centroids or assert surveyed district boundaries. Coordinates below are the default source sign positions. At runtime, Directions uses the actual `ctx.signs` landmark, including world adjustments. The regression moves the live sign coordinates and verifies that those current values reach `setDestination`.

| Zone name from places.json | Landmark | Default x, z | Justification |
| --- | --- | --- | --- |
| K1 Nhà hát – Quán hoa | opera | 40, 54 | The named Nhà hát is the existing Nhà hát lớn Hải Phòng landmark at the central theatre square. Its sign is offset from `LM.opera` by the landmark module. |
| K2 Phố cổ Hoàng Văn Thụ | omitted | — | No exact old-quarter landmark is provided; the Hoàng Văn Thụ bridge is a different destination. No street/district coordinate was guessed. |
| K3 Tam Bạc – Chợ Sắt | market | -1056, 210 | Chợ Sắt is explicitly part of the zone name. The existing market sign is east of the market footprint, as documented in landmarks.js, rather than in the nearby river. |
| K4 Bến Bính – sông Cấm | omitted | — | No Bến Bính landing landmark exists. Cầu Bính and the Hoàng Văn Thụ bridge are not interchangeable with the landing. |
| K5 Ga – Lương Khánh Thiện | station | 635, 172 | The named Ga corresponds directly to the existing Ga Hải Phòng landmark and its station-side sign. |
| K6 Cảng Hoàng Diệu | port | 823, -920 | The existing Cảng Hải Phòng landmark describes the Cấm River port. Its source sign is `LM.port + [-340,130]`, documented as the pavement beside the port entrance. Directions points to that existing port approach. |
| K7 Hàng Kênh – Dư Hàng | dinhhk | 273, 1264 | Đình Hàng Kênh is an explicitly named Hàng Kênh destination within this paired area description. The existing sign uses `LM.dinhhk + LM_FACE.dinhhk * 22`. |
| K8 Việt Tiệp | omitted | — | The name alone does not disambiguate the hospital and cultural palace. landmarks.js explicitly warns that these are distinct, so no destination was guessed. |

The ch4 card therefore lists both K6 and K4 and offers Directions for K6. A mapping with no live sign never gets invented coordinates. The mapping data stores IDs only, with no duplicated zone names or coordinates.

## Contracts and compatibility

The seven source REQUIRES patterns still match. The baseline had no `unlock_copy.json`; the new file is the requested Provide. Both Provides are checked by regex and behavior: the exported pure helper and the real `port_high_ranks` copy entry shown by both claim branches. See `audit.json` and the NX181 TAP cases.

Dependency marker checks belong to trusted depsd admission as specified by the task. No `final_gate.log` was supplied in the allowed inputs, and no merge marker was synthesized.

`bookModel`, `lockedSentence` and `createStoryBook` are byte-identical to the pinned source. Their SHA-256 values are recorded in `audit.json`; `bookModel` is `69481b3e79a4f5fe0521f2e6d0a0926acf0fd7d996ed1ccb406d6c34b05a1263`. The runtime diff contains fifty additions and no deletions. The existing notebook and NPC target regressions pass.

The `git grep -n -E` check over `js` and `server/src`, excluding `story_book.js`, finds no direct, optional-chain or bracket reads of chapter zone/system unlock metadata. Exit one means no matches; see `unlock-readers.txt`. The fresh-memory SoloStore test still receives all four available port-job offers from the unchanged `createSoloPortJobs4`, with no chapter progress.

## Validation and commands

OUT is /Users/macstudio/hp-world-work/jobs-out/NX181. Every long command used the task deadline helper. No full suite was run. The JSON selection has full=false. The exact selector command hit its forty-minute bound after completing the four non-server groups. Its server process had already exited before the ownership check; no cleanup signal was sent to it. The same unmodified selector runTests API then completed its selected server group separately. These five completed groups cover all 453 selected files; the earlier partial server run is excluded from the counts below.

| Completed group | Files | Pass | Fail | Skip/TODO |
| --- | --- | --- | --- | --- |
| root + net | 73 | 565 | 10 | 2 |
| v2 | 143 | 2380 | 20 | 2 |
| packaging | 6 | 89 | 6 | 0 |
| other | 25 | 352 | 0 | 8 |
| server retry | 206 | 1620 | 5 | 4 |

Literal selector lines (the second line is the completed server retry, not an invented aggregate):

```
TEST_SELECT_INFO base=fcda5958a0339f545bb479ca005f992996956adc changed=4 selected=453/1414 full=no graph_ms=2004 parsed=4402 reparsed=4402
TEST_SELECT pass=1620 fail=5 files=206 ms=1650527 skip=4
```

| Command | Exit / outcome | Evidence under OUT |
| --- | --- | --- |
| `BASE=$(git rev-parse HEAD) before edits` | 0 | `source_sha.txt` |
| `dl 600 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx181_*.test.mjs tests/v2/g18b_book.test.mjs tests/v2/nx42_story_npc_targets.test.mjs` | 1: pre-implementation red, 33 tests, 27 pass, 6 missing-feature failures | `base-red-preimplementation.tap` |
| `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx181_*.test.mjs tests/v2/g18b_book.test.mjs tests/v2/nx42_story_npc_targets.test.mjs` | 0: 36/36 pass, no skips | `final-a1.spec.txt` |
| `dl 600 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx181_*.test.mjs tests/v2/g18b_book.test.mjs tests/v2/nx42_story_npc_targets.test.mjs` | 0: 36/36 pass, no skips | `final.tap` |
| `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcda5958a0339f545bb479ca005f992996956adc --json --no-cache` | 0; full=false, 453/1414 files | `selection.json` |
| `dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcda5958a0339f545bb479ca005f992996956adc --run --no-cache` | 124 at command deadline during server group | `selected-tests-original.log` |
| `dl 1800 node "$OUT/resume_server.mjs"` | 1; all 206 selected server files completed | `resumed-server.log` |
| `dl 1600 node "$OUT/base_verify.mjs"` | 0; seventeen failed-file controls completed, source restored | `base-verification.json; base-verify-clean.txt; base-verify-restored.txt` |
| `expanded final A1 regression on pinned source (exact argv in base-regression.json)` | 1: 36 tests, 28 pass, 8 missing-card/helper/copy failures; no setup/timeout failures | `base-red.tap` |
| `dl 120 node --test --test-reporter=tap tests/v2/content_story.test.mjs` | candidate 1 (7/8 pass); clean base 0 (8/8 pass) | `candidate-content-story.tap; base-tests_v2_content_story.test.mjs.tap` |
| `dl 300 node tools/ci_brand_grep.mjs --json > "$OUT/brand.json"` | 0; zero hits and stale entries, 892 files scanned | `brand.json; brand.exit` |
| `dl 90 node --import ./tests/net/register.mjs "$OUT/audit.mjs"` | 0; contracts, Provides, compatibility, coverage and scope pass | `audit.json; audit.exit; unlock-readers.txt; scope.txt` |
| `git apply --check "$OUT/content_story_scope_fix.patch"` | 0; reviewable proposal only, not applied | `content_story_scope_fix.patch` |

The pre-implementation red was recorded before touching the runtime or copy. The final expanded regression was also rerun against the exact pinned implementation with the new copy absent. It fails on missing card/helper/copy behavior; the fresh port offers and existing notebook/NPC cases still run. Candidate files were backed up and restored byte for byte. base-verify-clean.txt records HEAD at the pin with empty status and diff before baseline controls; every individual baseline argv, exit and TAP path is in base-verification.json.

The inherited I1 smoke case left two detached Node children alive after failing on /proc. Only those owned descendants were stopped so selection could continue; process-cleanup.json records their IDs and ownership check. The same failure was reproduced on the base with a bounded owned-child cleanup. No assertion was skipped or changed. The original selector timeout and safe already-exited server check are recorded in selected-tests.exit and selector-timeout-cleanup.json.

## Failure disposition

All candidate failed case names reappeared on the pinned source except the inventory assertion. Error fingerprints were compared as recorded below; temporary paths, process IDs and listening ports vary. The G17 and NX140 base runs had additional failures, which are not attributed to NX181. The matching inherited cases are base/env under the task rule and do not determine this job's NO-GO.

| Selected file | Classification and matching fingerprint | Base TAP under OUT |
| --- | --- | --- |
| `tests/e10_hermetic_census.test.mjs` | base/env: same ungated host path in tests/npc5/nk1b.test.mjs | `base-tests_e10_hermetic_census.test.mjs.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env: same missing libc prctl symbol on Darwin | `base-tests_nx86_mackit_negative_fixture.test.mjs.tap` |
| `tests/nx87_overlap_fixture_contract.test.mjs` | base/env: same missing libc prctl symbol on Darwin | `base-tests_nx87_overlap_fixture_contract.test.mjs.tap` |
| `tests/v2/content_story.test.mjs` | introduced: required unlock_copy.json is absent from the protected exact inventory | `base-tests_v2_content_story.test.mjs.tap` |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | base/env: same Apple GPU lease timeout with three occupied slots; no manual lock recovery | `base-tests_v2_fixtures_nxjc_rendered.test.mjs.tap` |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | base/env: same flag-off SVG use-element geometry assertion at 390 px; base also failed 1280 px | `base-tests_v2_g17b_cups_tab_dom.test.mjs.tap` |
| `tests/v2/i1e_activation.test.mjs` | base/env: same ENOENT scandir /proc; owned leaking fixture children stopped after the failure | `base-tests_v2_i1e_activation.test.mjs.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env: same explicit Linux /proc/prctl supervisor requirement on Darwin | `base-tests_v2_nx07_migration_scope.test.mjs.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env: same startup-held assertion and Linux supervisor refusals | `base-tests_v2_nx75_migration_fixture_lifetime.test.mjs.tap` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | base/env: same NX08 before-hook startup failure (exit one) | `base-tests_v2_nx76_phone_fixture_ownership.test.mjs.tap` |
| `tests/pages/build_pages.test.mjs` | base/env: same source-context unresolved-member release-plan errors and blocked dry-run result | `base-tests_pages_build_pages.test.mjs.tap` |
| `tests/pages/glb_parts.test.mjs` | base/env: same source-context unresolved-member release-plan errors | `base-tests_pages_glb_parts.test.mjs.tap` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | base/env: same event-append/input-lifetime barriers and interruption assertion | `base-tests_pages_nx83_release_fixture_lifetime.test.mjs.tap` |
| `server/test/i1a_economy.test.js` | base/env: same missing /work path for restart fixture | `base-server_test_i1a_economy.test.js.tap` |
| `server/test/i1e_internal.test.js` | base/env: same missing /proc/self/task/PID/children | `base-server_test_i1e_internal.test.js.tap` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | base/env: same async rejection assertion and child-rss-ceiling resource-baseline failure; base also failed the sync observer | `base-server_test_nx140_gateway_seq_fuzz.test.js.tap` |
| `server/test/nx91_lifecycle.test.js` | base/env: same stale expected provider list (photo, repair and tour now present) | `base-server_test_nx91_lifecycle.test.js.tap` |

The required failure is deterministic: candidate content_story has seven passing checks and the inventory failure, while all eight checks pass on the clean base. The new copy is canonical UTF-8/NFC JSON. The expected inventory at tests/v2/content_story.test.mjs:78 must include unlock_copy.json. That file is expressly read-only in WRITE_SET. An exception was requested with the concrete, apply-checked content_story_scope_fix.patch; none was received, so the protected test remains unchanged. No filesystem or loader workaround hides the candidate file.

## Scope, brands and final review

Only js/v2/story_book.js, content/v2/story/unlock_copy.json, tests/v2/nx181_unlock_notice.test.mjs and docs/NX181_REPORT.md are changed. The runtime diff is fifty additions and zero deletions. scope.txt contains git diff --stat against the pinned BASE plus the three then-untracked allowed files. No chapter, places, shared, solo, server, map, landmark, other test, CSS or KNOWLEDGE file was edited. The proposed protected-test patch is an OUT artifact only.

Brand grep has zero hits and zero stale entries. The audit separately checks every new bilingual copy line with the repo brand detector and finds none. All source REQUIRES and both Provides match; actual behavior is covered by the passing NX181 cases. Existing notebook functions remain byte-identical as detailed above.

Feature browser/GPU/diag validation is not applicable because no world/render file changed. No visual or GPU performance claim is made. The selector's inherited native fixture failed on the same GPU lease timeout on the base; no GPU lock was bypassed or recovered.

The completed code is committed only on mac/NX181 with the required Vietnamese message and model trailer; commit.txt records its SHA. self_review.md is the final task/A1–A3 checklist. The report copies at docs/NX181_REPORT.md and OUT/NX181_REPORT.md are byte-identical. KNOWLEDGE.md stays read-only; the following lesson is ready to append.

## NX181 (2026-11-12)

- `bookModel` intentionally treats both done and claimed scene progress as chapter completion. Put a chapter announcement after a successful claim and track announcements only in the scene view; do not redefine completion or persist an extra flag.
- `ctx.v2StoryData.chapters` already supplies raw chapter metadata to the scene view. A display-only reader can use it without adding an unlock gate to jobs, world content or the server.
- `places.json` supplies zone names but no coordinates. Keep optional zone-to-landmark IDs separate from names and resolve actual destination coordinates from live `ctx.signs`. Omit ambiguous mappings, particularly Bến Bính versus its bridges and the two Việt Tiệp places.
- A new companion JSON file also affects `tests/v2/content_story.test.mjs`, which asserts an exact directory inventory. Its expected file list needs an explicit scope allowance when that existing test is protected. Preserve its prose, schema and formatting assertions.

STATUS: NO-GO: required unlock_copy.json fails the protected story inventory test; its one-line update is outside WRITE_SET
