# NX270 — food feedback uses the merged procedural cues

Implementation SHA: `da4316d8cece89eaa0743d53e1415cbbe7befbae`. Pinned base captured before edits: `5751c086cb89c3bd1cdaa054c7762c0a18439341`. Branch: `mac/NX270`. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX270` (`$OUT` below). Start time: `2026-11-12T14:19:54Z`.

Food presentation now plays each accepted HUD sound cue through a dedicated lazy default `createJobSfx` port. The 13 new tests and 96 focused regression tests pass with no skips or TODOs. All 508 selected files are covered by 280 completed non-server files, 204 completed serial server files and the 24-file official selector replay. Outstanding failures reproduce on the pinned base with the same names and diagnostics and are classified as base/env under the host rule. Localization findings are also identical to base, with zero presentation findings.

## TASK 1–4 and behavior

- TASK 1: the first nonempty string cue triggers exactly `import('../../audio/job_sfx.js')`. No static audio import was added. One pending string retains the newest cue until the import resolves; it plays once, and disposal cancels it. Import/factory failure is swallowed. The existing HUD remains the sole feedback identity deduplicator. The original observer receives the same payload object and its four original fields, once per accepted beat; audio and observer exceptions are isolated.
- TASK 2: construction and quiet/invalid feedback do not import audio, inspect an audio context, start sources, load samples or add audio timers/random draws. Default playback uses the existing `createJobSfx` settings and resume behavior. Muted, zero master/sfx and absent-context cases remain silent. A new identity of the same grade plays again. Existing Three object construction remains unchanged.
- TASK 3: `input.sfx` is explicitly mount-owned; a host must supply a dedicated compatible instance. Each mount stops only its own port with idempotent `stopAll`. Returned HUD errors, thrown construction failures and failure after scene insertion release that port. The observer remains caller-owned. Independent default mounts share the sound module context while retaining separate voices; disposing one leaves the other mount and a separate minigame port alive.
- TASK 4: the owned fixtures copy the NX65/G4b foodEnvironment conventions and NX219 fake node/clock conventions, without importing test files as helpers. Tests exercise the actual presentation, HUD, procedural recipes, pointer handlers and cleanup. Lazy import completion uses bounded setImmediate turns without sleeps. Synchronous resolver hooks test import rejection; same-turn state bursts test newest-only loading and disposal before resolution.

All seven existing audible IDs resolve to the current recipes and start their recipe sources through the default presentation: `sfx-mg-perfect`, `sfx-mg-good`, `sfx-mg-miss`, `sfx-mg-oops`, `sfx-mg-streak`, `sfx-mg-step`, `sfx-mg-stamp`. The existing `ok` beat retains `sfx:null`. No ID, asset, route, event, entitlement, content key or storage schema was added.

The camera ownership/planning and restoration blocks, geometry/budget helpers, cooking setState and update/action blocks compare byte-for-byte with the pinned base (`deliverable-audit.json`). NXPb per-unit camera ownership, exact camera state, live resources, budgets, normalized state, original tasks and canonical scored logs pass the real food/camera regressions.

## A1–A4 commands, exits and evidence

Every invocation used the supplied macOS-compatible `$OUT/deadline.mjs` wrapper. The exact argv, working directory, deadline and exit for each captured command are in the corresponding `.command.json` and `.exit` files. No full suite was run.

`BASE` was recorded by `git rev-parse HEAD` before edits. `base-production.diff` is empty: both production and the incidental isolation file were unchanged at A1. `test-first-hashes.json` records the original test/fixture snapshot. A1 first plays the default recipe as a positive control, constructs the real presentation without feedback/sfx, and confirms that the HUD accepts `{kind:"perfect",id:"beat-1"}`. The base then fails only the required additional-source assertion in that witness; setup succeeds. The final strengthened regression was replayed on pinned production and fails at the same witness. It is neither an import/setup failure nor a timeout/skip/TODO.

| Check | Exact command (deadline wrapper abbreviated) | Exit/result | Evidence |
| --- | --- | --- | --- |
| A1 first red | `deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx270_food_feedback_audio.test.mjs` | 1; 1 pass / 12 fail / 0 skip/TODO | `base-red.tap`, `base-red.exit` |
| A1 final test on base | Same new-test command above, pinned production restored temporarily | 1; 1 pass / 12 fail / 0 skip/TODO | `base-red-final-test.tap`, `base-commands.json` |
| A2 final | Same new-test command above | 0; 13 pass / 0 fail/skip/TODO | `final.tap`, `final.exit` |
| A3 focused | `deadline 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/g4b_hud.test.mjs tests/v2/g4b_isolation.test.mjs tests/v2/g4f_isolation.test.mjs tests/v2/g4c_mounts.test.mjs tests/v2/g4d_mounts.test.mjs tests/v2/nx65_food_camera_ownership.test.mjs tests/audio/nx219_job_sfx.test.mjs` | 0; 96 pass / 0 fail/skip/TODO | `regress.tap` |
| A3 selection | `deadline 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5751c086cb89c3bd1cdaa054c7762c0a18439341 --json --no-cache` | 0; full=false; 508/1507 files; retry selection identical | `selection.json`, `selection-retry.json` |
| A3 guards | JSON.parse; require `full===false`; require identical selected file lists | 0 | `selection-guard.tap`, `selection-retry-guard.tap` |
| A3 required first run | `deadline 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5751c086cb89c3bd1cdaa054c7762c0a18439341 --run --no-cache` | 124; deadline reached in server group | `selector-attempt-1.tap`, `selector-attempt-1.exit` |
| A3 second canonical attempt | Same canonical selector command, `deadline 3600` | 124; completed all 280 non-server files, then deadline in server group | `selector.tap`, `selector.command.json` |
| A3 full server continuation | `deadline 2400 node "$OUT/run-selected-server.mjs"`; unchanged official selector `runTests` with the original plan/options | 124; retained serial progress | `server-continuation.tap`, `server-continuation.command.json` |
| A3 serial checkpoint replay | `deadline 600 node "$OUT/run-server-tail.mjs"`; unchanged official selector `runTests` on the last mapped file, every later file and every reported failing file | 1; 24 complete files; official summary below | `server-tail.tap`, `selector-coverage.json` |
| A4 i18n | `deadline 180 node tools/check_i18n_js.mjs --ci --json` | 1, same as base; 9600 identical fingerprints; zero presentation findings | `i18n.tap`, `i18n-base.tap`, `base-parity.json` |
| A4 scope | `deadline 60 git diff --check "$BASE"`, `git diff --stat "$BASE"`, `git diff --name-only "$BASE"`, `git ls-files --others --exclude-standard` | 0; only WRITE_SET | `scope-commands.json`, `scope-*`, `deliverable-audit.json` |
| A4 brands/contracts | `deadline 180 node "$OUT/verify-deliverable.mjs"` | 0; zero unallowed brand hits; Provides and strict predicate checks pass | `audit.tap`, `deliverable-audit.json` |

Literal official selector replay output (24 files; 280 non-server files and 204 earlier serial server files already completed):

```text
TEST_SELECT pass=119 fail=5 files=24 ms=193402
```

All three timed selector attempts are retained. The continuation imports the unchanged official selector and verifies the same full=false selection and original server concurrency/options. Node test-file concurrency is one: a later test file starts only after earlier file processes exit. The final replay conservatively includes the last mapped literal test declaration, every later selected file, and every reported failing file. `selector-coverage.json` records the source declaration, file order, retained/replayed sets and 280 + 204 + 24 = 508 unique selected files. No selected file was dropped. `selector-complete.tap` is explicitly composite evidence from these retained stages; the literal summary is for the 24-file replay. Overlapping executions count once for coverage.

The inherited I1e process-supervision assertion left its fixed interval fixture alive after all assertions finished. Only those recorded descendants were terminated to let the same selector proceed; failure outcomes remain in the log. `selector-fixture-cleanup.json` records the owned PIDs/signals. The base comparison applies the same cleanup if needed. All NX270 child probes close in finally and have a 30-second process deadline.

The initial final-test attempt had 9 passes and 4 owned fixture timeouts because an asynchronous resolver hook waited for a main-thread release. Those failures are retained in `final-attempt-1.tap` and the diagnosis logs. The final fixture uses synchronous resolver hooks and no held loader worker; all 13 tests pass. This later harness issue is separate from the valid pre-production A1 witness.

## Pinned-base comparison and inherited findings

`base-compare.mjs` overlays only the two modified WRITE_SET files with their pinned blobs, first runs the full final NX270 test, then removes the NX270 additions while testing inherited census files. Inherited comparisons select the reported failing case names at their exact file paths; other passing cases are explicitly skipped in those base-only comparisons. Every candidate byte is backed up and restored in finally; `base-commands.json` records restoration and exact bounded file commands. No stale local base ref was used.

| Failing selected file | Exact-file base result | Classification | Evidence |
| --- | --- | --- | --- |
| `server/test/i1a_economy.test.js` | 1; 0 pass / 1 fail / 0 skip | base/env; same names and diagnostics | `base-file-01.tap` |
| `server/test/i1e_internal.test.js` | 1; 0 pass / 1 fail / 0 skip | base/env; same names and diagnostics | `base-file-02.tap` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1; 0 pass / 3 fail / 0 skip | base/env; same names and diagnostics | `base-file-03.tap` |
| `tests/i18n/nx131_js_scan.test.mjs` | 1; 0 pass / 1 fail / 0 skip | base/env; same names and diagnostics | `base-file-04.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 1; 0 pass / 4 fail / 0 skip | base/env; same names and diagnostics | `base-file-05.tap` |
| `tests/pages/build_pages.test.mjs` | 1; 0 pass / 2 fail / 0 skip | base/env; same names and diagnostics | `base-file-06.tap` |
| `tests/pages/glb_parts.test.mjs` | 1; 0 pass / 1 fail / 0 skip | base/env; same names and diagnostics | `base-file-07.tap` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 1; 0 pass / 3 fail / 0 skip | base/env; same names and diagnostics | `base-file-08.tap` |
| `tests/v2/g16a_ingestion.test.mjs` | 1; 0 pass / 1 fail / 0 skip | base/env; same names and diagnostics | `base-file-09.tap` |
| `tests/v2/i1e_activation.test.mjs` | 1; 10 pass / 1 fail / 0 skip | base/env; same names and diagnostics | `base-file-10.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 1; 0 pass / 2 fail / 0 skip | base/env; same names and diagnostics | `base-file-11.tap` |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1; 0 pass / 1 fail / 0 skip | base/env; same names and diagnostics | `base-file-12.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 1; 0 pass / 4 fail / 0 skip | base/env; same names and diagnostics | `base-file-13.tap` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 1; 0 pass / 8 fail / 0 skip | base/env; same names and diagnostics | `base-file-14.tap` |

- `server/test/i1a_economy.test.js`: I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay.
- `server/test/i1e_internal.test.js`: I1e rejected options and startup timeout leave no generated fixture or child.
- `server/test/nx140_gateway_seq_fuzz.test.js`: NX140 observes a swallowed synchronous handler throw; NX140 observes an asynchronous handler rejection; NX140 seeded valid sequences preserve policies, canary and cleaned memory.
- `tests/i18n/nx131_js_scan.test.mjs`: actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline.
- `tests/nx86_mackit_negative_fixture.test.mjs`: NX86 actual original consumer passes inside a three-slot outer environment; NX86 supervisor reaps detached descendants and removes owned fixtures on failure; NX86 supervisor reaps detached descendants and removes owned fixtures on abort; NX86 supervisor reaps detached descendants and removes owned fixtures on deadline.
- `tests/pages/build_pages.test.mjs`: kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD; deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản.
- `tests/pages/glb_parts.test.mjs`: kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB.
- `tests/pages/nx83_release_fixture_lifetime.test.mjs`: NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings; NX83 independent real build outputs clean success, refusal and error siblings; NX83 interruption fails the owned child and reaps descendants before scratch deletion.
- `tests/v2/g16a_ingestion.test.mjs`: G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps.
- `tests/v2/i1e_activation.test.mjs`: I1e smoke timeout cleans a real detached grandchild before returning.
- `tests/v2/nx07_migration_scope.test.mjs`: NX07 migration scope: migration 220 target accepts current catch-up; NX07 migration scope: G9r migration 240 target accepts current catch-up.
- `tests/v2/nx46_so_release_metadata.test.mjs`: NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs.
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs`: NX75 lifetime: actual NX07 target cancellation drains startup before the next target; NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts; NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection; NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal.
- `tests/v2/nx76_phone_fixture_ownership.test.mjs`: NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner; NX76 runChild timeout reaps a TERM-resistant detached descendant; NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity; NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure; NX76 real authority setup fault is asserted and all owned disposers run; NX76 real authority dispose fault is asserted and all owned disposers run; NX76 runChild cancellation awaits the resistant detached descendant without timing out; NX76 runChild spawn error is bounded and leaves the borrowed owner available.

Cases resolved by a fresh exact-file candidate repeat (the original cancellation/failure remains retained):

- `tests/v2/nx07_migration_scope.test.mjs`: NX07 migration scope: unrelated forward DDL and fresh-history negative mutations; passed in `final-repeat-nx07.tap`.

`base-parity.json` retains each selector/base failure name and complete raw diagnostic. Comparison normalizes only Node scheduling stack frames, process IDs, temporary directory nonces, execution durations and nested execution-TAP hashes (which include durations). Source/asset hashes, error codes, assertion values, child exit outcomes, ownership fields and protocol/state data remain compared exactly. Localization has exactly the same fingerprint set and ratchet result on base/final. Existing findings include the unchanged landmark and house owners; the shared localization baseline remains untouched.

## Requires, Provides, scope and incidental change

The task supplied trusted admission log evidence for G4bFU `27b6ecc3a17a804826e18df2c52f29669caea109`, NX219 `7966103c7edebd531edea886b2c32dacd1e7ec99` and NXPb `924a4b97ba929178a680f1e717a64a84202d6aea`. Their supplied markers match the required JS RegExp(m) patterns, all three commits are ancestors of the pinned base, and the bounded unmerged dependency audit finds no follow-up commits. Admission logs/queues/deps were not edited and no markers were synthesized (`admission.json`). Repository CLAUDE.md, relevant KNOWLEDGE sections, G4 food contracts and the NX219 handoff were read.

| Base source Requires | JS RegExp(m) | Result |
| --- | --- | --- |
| `js/jobs4/food/presentation.js` | `export function createFoodPresentation\b` | PASS |
| `js/jobs4/food/hud.js` | `feedback\?\.\(\{word:beat\.word,shape:beat\.shape,sfx:beat\.sfx` | PASS |
| `js/audio/job_sfx.js` | `export function createJobSfx\b` | PASS |
| `js/audio/job_sfx.js` | `export const JOB_SFX_RECIPES\b` | PASS |
| `content/v2/jobs_food_look.json` | `"sfx-mg-perfect"` | PASS |
| `tools/ci_brand_grep.mjs` | `export function scanBrandText\b` | PASS |
| `tools/ci_brand_grep.mjs` | `export function validateAllowlist\b` | PASS |

Both final Provides expressions pass: `export function createFoodPresentation\b` and `createJobSfx`. Real function tests prove the behavior; the existing synchronous exported interface is retained, and callers need no new awaited API.

Final WRITE_SET contains the presentation, the new test, three owned fixture modules, this report and one incidental test row. The incidental `tests/v2/g4b_isolation.test.mjs` edit only extends its specifier predicate for the exact dynamic import in the exact presentation file. The rest is byte-identical to base. Eight positive/negative predicate probes reject static form, other owners/modules, alternate quoting/spacing and query variants. No pin or other enumerator was refreshed.

The bounded brand check calls `scanBrandText(rel,text,validateAllowlist(currentAllowlist))` for each changed file and retains raw `brandHits`; there are zero unallowed hits. Scope checks retain all changed/untracked paths. All read-only census/reference owners have pinned-base hashes in `deliverable-audit.json`.

The rerun census command was `git grep -n --untracked -E 'createFoodPresentation|createFoodHud|createJobSfx|createFoodSound|jobs4/food/presentation\.js|audio/job_sfx\.js|sfx-mg-(perfect|good|miss|oops|streak|step|stamp)|nx270_food_feedback_audio|fixtures/nx270' -- tests server/test tools`. Every hit is retained and classified in `census-git-grep.txt` and `deliverable-audit.json`:

| File | Hit lines | Classification |
| --- | --- | --- |
| `tests/audio/nx219_job_sfx.test.mjs` | 70, 81, 123, 126, 263, 296, 304, 313, 326 | read-only regression |
| `tests/v2/fixtures/nx270/probe.mjs` | 4, 14, 30, 44, 45, 46, 48, 58 | owned regression |
| `tests/v2/fixtures/nx65/run.mjs` | 21 | read-only regression |
| `tests/v2/fixtures/nx65/stage.html` | 14, 35 | read-only regression |
| `tests/v2/fixtures/nx66/page.mjs` | 1, 9, 83 | read-only regression |
| `tests/v2/g4b_hud.test.mjs` | 5, 85, 93, 103, 120, 130, 139, 147 | read-only regression |
| `tests/v2/g4b_isolation.test.mjs` | 9, 16 | read-only regression |
| `tests/v2/g4b_isolation.test.mjs` | 23 | incidental predicate only |
| `tests/v2/g4c_mounts.test.mjs` | 5, 19 | read-only regression |
| `tests/v2/g4c_stage.test.mjs` | 7, 50, 65 | read-only regression |
| `tests/v2/g4f_isolation.test.mjs` | 44 | read-only regression |
| `tests/v2/g4f_stage.test.mjs` | 9 | read-only regression |
| `tests/v2/g5aK_callers.test.mjs` | 138 | read-only regression |
| `tests/v2/nx270_food_feedback_audio.test.mjs` | 5, 7, 8, 18, 26, 38, 40, 48, 62, 111, 130, 135, 154, 157, 159, 161, 181, 185 | owned regression |
| `tests/v2/nx65_food_camera_ownership.test.mjs` | 5, 19 | read-only regression |
| `tests/v2/nx66_food_host_resize.test.mjs` | 4, 13, 136 | read-only regression |
| `tools/i18n_js_baseline.json` | 14676 | read-only regression |
| `tools/qa/g4b_stage.html` | 26, 128 | read-only regression |
| `tools/qa/g4c_shots.mjs` | 18, 68 | read-only regression |
| `tools/qa/g4d_shots.mjs` | 131 | read-only regression |
| `tools/qa/g4e_shots.mjs` | 35, 55 | read-only regression |
| `tools/qa/g4f_stage.html` | 18, 94 | read-only regression |

No world/render geometry changed. Functional DOM/modules and exact structural/state checks provide NX270 evidence; diag, waterbfs and dedicated GPU/performance evidence are inapplicable. Existing selected browser checks run under their own cleanup/lease rules. No NX270 listening-quality or GPU/performance claim is made. No assets/content/shared rules, audio modules, integration host, tra_da presentation, HUD/stages, camera code, owner numbers, global audio manager or KNOWLEDGE file was edited. No installs/downloads, push, deployment, release, shared server restart or child agents were used.

## NX270 (2026-11-12)

Place lazy procedural feedback at the presentation boundary that already receives deduplicated beats. Loading one module on the first cue and retaining one pending ID closes the production handoff while keeping the observer contract and cooking path intact. Dedicated per-mount voice ownership permits shared audio settings/context without releasing another minigame. Exercise real HUD identities and real synthesis with owned fixtures; synchronous resolver hooks and bounded setImmediate turns keep import-failure and pending-cue tests deterministic.

STATUS: GO
