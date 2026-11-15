# RGCLEAN3hF — school campus signs

The two campus source-context occurrences are cleared using the APPROACH-authorized signMaterial fallback. Both projects have exactly dispatch minus two errors, no new rows, and complete 24-case paint/geometry/cache/RNG parity. All new/changed tests pass; selected failures are fully compared with pinned BASE.

## Revision and scope

- Pinned dispatch BASE: `200088bcfcd95df085bf83dc6fbbaa597782e38d`; branch `mac/RGCLEAN3hF`.
- Runtime/tests commit: `2757dcbaabaab22aa0a61a49808471fc900ece51` — `Sửa nhãn hai trường qua UiText bằng đường signMaterial đã duyệt`.
- Worktree: `/Users/macstudio/hp-world-work/macq/wt/RGCLEAN3hF`.
- E: `/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3hF`; evidence paths below are relative to `E/evidence/`.
- Final WRITE_SET: `js/lm/school_kit.js`, `tests/pages/czp1_source_context.test.mjs`, `tests/pages/rgclean3h_slice.test.mjs`, `docs/RGCLEAN3hF_REPORT.md`.
- No agents, installs, fetches, push, deployment, shared-port cleanup, manifest/waiver/filter changes, or baseline changes. Local commits only on the assigned branch. KNOWLEDGE lessons are recorded here, as the task requires.

The binding APPROACH explicitly permits the fallback: “call the same signMaterial path the checker already accepts from school_kit.js for these two rows.” This round uses that path. `makeCtx` already sets `sign: signMaterial` in `js/lm/index.js:161`; the fallback calls the same function and cache directly for the two campus labels.

A trial of the preferred adapter passed isolated fixtures but could not prove registered IDs through the real release provider: `tools/build_pages.mjs:917` restricts `sourceModules.read` to JS/HTML paths, so the JSON table is unavailable to a strict ID lookup. Widening that production interface is outside this round. The adapter trial was discarded; `tools/source_text_context.mjs`, `tools/build_pages.mjs`, `tests/pages/txp1_ui_text.test.mjs`, and RG4b are BASE-byte-identical. Older `proposed-plan-*` / `plans.log` evidence describes the discarded trial; final evidence is explicitly named below.

## Owned occurrences and complete plans

The precondition hash matched exactly: BASE `js/lm/school_kit.js` SHA-256 `929ef2d0873481b61ce0d8ca5837760a602b6ed6f2c13fced0d13f5c1e19289d`.

Removed occurrences, preserving original reasons and duplicate identity:

```text
js/lm/school_kit.js:175:23: source-context: Unresolved member title
  expression options.title; occurrence 1; offsets [9429,9442)
js/lm/school_kit.js:175:38: source-context: Non-string sign input
  expression { sub: options.subtitle, w: 2048, h: 256, bg: '#28457d', fg: '#fff0cf', serif: false, border: '#e8d29e' }
  occurrence 1; offsets [9444,9549)
```

The replacement title is `contentText(CAMPUS_LABELS, titleId, 'vi')` at `185:34`, offsets `[10137,10178)`. The optional subtitle is `contentText(CAMPUS_LABELS, subtitleId, 'en')` at `186:32`, offsets `[10213,10257)`. Empty/omitted legacy subtitles remain absent. The public function signatures and options are preserved; unknown legacy labels still fail closed. The same registered VI title / EN subtitle is displayed in both language sessions.

| Plan | Project | BASE total / source-context | Final total / source-context | Removed / added |
| --- | --- | --- | --- | --- |
| Actual committed code `2757dcba` | phocang | 30 / 30 | 28 / 28 | 2 owned / 0 |
| Actual committed code `2757dcba` | haiphong3d | 30 / 30 | 28 / 28 | 2 owned / 0 |
| E-only release rehearsal | phocang | 30 / 30 | 28 / 28 | 2 owned / 0 |
| E-only release rehearsal | haiphong3d | 30 / 30 | 28 / 28 | 2 owned / 0 |

Full sorted multisets equal dispatch minus exactly those two occurrences. No coordinate stripping, filtering, changed reason, extra duplicate, unrelated removal, or new row is allowed. All four facade occurrences remain, including `1207:26` twice. UBND remains in its dispatch state; upstream kit and both campus modules remain clear. The new regression checks every shipped source in the actual manifest family with `checkContent` / `releaseText` and the real public-place/source provider. It tests additions, deletions, changed rows, duplicate rows, both restored source expressions, and the complete immutable BASE source hash.

Raw evidence: `dispatch-source.json` (1,059 source files and frozen raw multiset), `base-plan-phocang.json`, `base-plan-haiphong3d.json`, `source-audit.json`, `committed-plan-phocang.json`, `committed-plan-haiphong3d.json`, `committed-plans.log`, and `final-plan-comparison.json`. The full raw release plans are `release-final-plan-phocang.json` and `release-final-plan-haiphong3d.json`.

E-only candidate commit `c4b8546c4bff04f9699ecca6f5eb987eb0f683c0` and release commit `b401f5d2b012fbfc29a9062feaf48e54f2bceb70` live in `E/final-plan-repo.git`. Rehearsal alone enables NQ/SCHOOLS/v2; sync stays OFF and the v2def pin is unchanged. Export defaults on the real branch remain OFF. Rehearsal commits are excluded from the deliverable. See `flags.json`, `flags-final.log`, and `plans-final.log`.

## Registration and parity

Only the existing registered `content/v2/ui/landmark_labels.json` is used. Its bytes are unchanged. Owner is RGCLEAN3h, repaired by RGCLEAN3hF. Each callsite occurrence is 1:

| Key | VI | EN | Title fingerprint | Subtitle fingerprint |
| --- | --- | --- | --- | --- |
| thcsnq | THCS NGÔ QUYỀN | NGO QUYEN SECONDARY SCHOOL | `2ce79116a6dd88c039832b4d6e5c4bda9be7fecf80c7710b8d83f72c39fb4392` | `f8d52b0c917f55563cc4600f5a1f94ff121a5ca60fa00e9c6ddcddc2eea60e8a` |
| thcstp | THCS TRẦN PHÚ | TRAN PHU SECONDARY SCHOOL | `19fa9e52912a150c43ec915d7583a86936ce70e8d4119c67f4d0a992cb916a78` | `73be7779e0e7d90bdd3289a7b494f8163cd28764bf0f2331aaa01f9fbc47f654` |

`registered-copy.json` records table/key/lang, source span, fingerprint, occurrence, and callsite. `contentTable` is a named import, registration occurs at the JSON import owner, and both sink arguments carry genuine UiText into the existing `signMaterial` → `drawUiText` path. There are no new content literals or player-text paths. Unregistered-table and one-language mutation controls are rejected; both pairs are nonblank with equal placeholder sets.

Independent BASE and final captures compare all 24 cases: 2 campus IDs × VI/EN sessions × paired/empty/omitted subtitles × T1/T3. Real imported kit code, actual signMaterial entry, buffers, mesh attributes/indices, geometry, materials, complete cache keys/payloads, metadata, options and RNG sequences match. Repeated builds reuse the same material identity without painting again. Legacy and UiText calls share that cache. Empty subtitles produce no text paint. Canvas stays 2048×256, non-serif, background `#28457d`, foreground `#fff0cf`, border `#e8d29e`.

| Tier | Cases | Paint SHA-256 | Case payload SHA-256 | RNG draws |
| --- | --- | --- | --- | --- |
| T1 | 12 | `9b863b197e993e96b94cb7b7e7d9bba7200eb847bb46bcc06e6f451eeb0eb5c3` | `035eb926e40d67c85e9c4bfc40ae579d70e67fa5a23e7d70e5f6cc0489dad46d` | 480 |
| T3 | 12 | `d5a7ee2f93f2c03c981ab583f66324bce7662a19a331397e73b648e92d803b5a` | `186c6314996ecfab85295c8b1fddab3bbe88810674f0d6097c063abc8733b4e5` | 480 |

RNG SHA-256 for both tiers is `abdeaa98f77deeea584c4062d7ebc9926e82003f0f155d4b39f412271ec1c4d0`. Evidence: `base-paint-t{1,3}.json`, `fallback-paint-t{1,3}.json`, `paint-parity.json`, and the real-module/VM regression. This proves deterministic paint-command/style and complete runtime payload parity; it is not a native GPU or font-raster benchmark. GPU=0 / MEASURE=0 scope is retained.

## Gates

All long commands use `timeout -k 5s`; tests run only from this worktree or E's own detached BASE worktree. No full suite was run.

| Check | Command / evidence | Result |
| --- | --- | --- |
| New fails-on-BASE regression, plain | `timeout -k 5s 900s node --test --test-concurrency=1 tests/pages/rgclean3h_slice.test.mjs` | Final 7/7; BASE 2 pass / 5 expected failures; exit 0 / 1 |
| Same regression, CI preload | Same with `--import ./tests/net/register.mjs` | Final 7/7; BASE 2 pass / 5 expected failures; exit 0 / 1 |
| Changed checker tests, plain + preload | Same two modes for `tests/pages/czp1_source_context.test.mjs` | 62/62 each; exit 0 |
| Checker/UI policy family, plain + preload | `fallback-checker-{plain,preload}.tap` | 143/143 each; exit 0 |
| Required slice/RG4b/A10/SC07 and CIFIX controls | `fallback-required-preload.tap`; `--import ./tests/net/register.mjs --test --test-concurrency=1` | 37 pass / 1 inherited A10 failure; identical BASE assertion/actual/expected proven by paired replay |
| Hermetic census | `final-e10.tap` | 3/3; exit 0 |
| Brand | `timeout -k 5s 300s node tools/ci_brand_grep.mjs --json` | Exit 0; hits=[]; stale=[] |
| i18n JS | `timeout -k 5s 300s node tools/check_i18n_js.mjs --ci --json` on BASE/final | Exit 0; 9049→9049; added/removed fingerprints=[]; owner-count delta={} |
| i18n content | `timeout -k 5s 300s node tools/check_i18n_content.mjs --ci --json` on BASE/final | Exit 0; inventory byte-identical; no new findings |
| Source and registered-table scans | `scanBrandText` for changed JS and `scanContentJson` for the entire registered table | Zero hits; paired content valid |
| Water topology | `timeout -k 5s 300s node tools/waterbfs.mjs` | Exit 0; `candidate-waterbfs.log`, `water_debug.png` |
| Browser boot diagnostic | `timeout -k 5s 900s node tools/diag.mjs --port 51718 --software --quality lite` on own ephemeral loopback server | Exit 0; 0 JS errors; 0 missing requests; server closed |
| Syntax / whitespace / scope | `node --check`, `git diff --check`, Git path/hash audit | PASS; exit 0; final allowed-path/hash/report validation recorded in `final-validation.json` |

New negative controls keep injected `k.sign` refused for a free string, template, concatenation, unregistered ID, brand literal and computed member call. Additional unregistered table, mixed/unknown ID, unknown language, raw subtitle, forged/transformed/reassigned values, mutated table, spread and other API controls also stay refused. CIFIX76/78 controls and TXP1 are unchanged. No checker acceptance rule was widened by the delivered fallback.

Final test logs: `final-slice-{plain,preload}.tap`, `final-base-slice-{plain,preload}.tap`, `final-czp1-{plain,preload}.tap`. Brand/i18n raw reports are `base-*` and `final-*`; `i18n-delta.json` records the exact fingerprint/owner comparison. All baselines, manifest, ui_text, checker/brand/i18n logic, flags, frozen fixtures and source data outside the WRITE_SET are unchanged. `source-audit.json` verifies 43 protected hashes; `preserved-contracts.json` adds UI/Board and CIFIX/TXP1/RG4b witnesses. The Activities tabs “Đời sống phố / Câu cá & diều / Bàn cờ”, Board host API v1, fishing/kite hold split and all five SC07 source blocks retain dispatch bytes. There is no traffic/performance change.

The diagnostic records tier 1 and SwiftShader software rendering. It supplies the requested boot/error evidence; no Metal/GPU performance claim is made. See `final-diag.log`, `final-diag-result.json`, `final-diag-ownership.json`, `final-diag-supervisor.log`.

## Selector and failed-case replays

Final selection preview is `selection-final-preview.json`: 444/1836, `full=false`; after the one Darwin quarantine it runs 443 files. The final code is checked with:

```sh
timeout -k 5s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 200088bcfcd95df085bf83dc6fbbaa597782e38d --run --no-cache --concurrency 2 --test-timeout 180000
```

```text
TEST_SELECT pass=4476 fail=25 files=443 ms=2251185 skip=24
```

Final selector exit 1 reflects the inherited/intentional cases itemized below; there are zero new failures after complete BASE replay comparison. Raw output: `selector-final.log`; selection reach: `selection-final-coverage.json`. `replay-verdict.json` records every failed selected file and confirms no missing replay.

| Replay group | BASE pass / fail | Candidate pass / fail | Assessment |
| --- | --- | --- | --- |
| aligned / root+net (register) | 16 / 5 | 16 / 5 | 1 full-event identical failures; 4 full BASE variant witnesses |
| aligned / v2 | 96 / 7 | 96 / 7 | 7 full-event identical failures |
| aligned / pages+wave7+mapdata | 54 / 8 | 59 / 3 | 3 exact owned-plan deltas; 5 expected fails-on-BASE regressions now pass |
| aligned / other | 20 / 0 | 20 / 0 | All pass |
| aligned / server | 12 / 5 | 12 / 5 | 5 full-event identical failures |
| native / v2 | 2 / 0 | 2 / 0 | All pass |
| composition / pages+wave7+mapdata | 23 / 4 | 23 / 4 | 1 full-event identical failures; 3 exact owned-plan deltas |
| composition / other | 0 / 2 | 0 / 2 | 2 full-event identical failures |
| nx86 / root+net (register) | 2 / 4 | 2 / 4 | 3 full-event identical failures; 1 full BASE variant witnesses |

All 70 detailed failure cases from the first trial are observed in BOTH replays; none are missing (`first-trial-coverage.json`). The old selector also counted one pages cancellation; the complete NX83 replay now finishes on both trees without cancellation. All replay groups complete with exit 0/1, identical skip/todo events, and no group timeout or signal. The new slice supplies five intentional BASE-red / candidate-green cases. Zero new candidate failures remain.

NX86 asynchronous child-close traces have two observed Node internal routes. `nx86-variant-proof.json` retains all raw variants and command receipts: every one of 8 candidate failure observations (5 distinct full signatures) has an identical full BASE error event under the same register preload, Node binary, concurrency and timeout, with mirrored dependencies. No stack frame is normalized or omitted. The additional paired `replay-nx86-*` runs cover the entire unchanged file.

The final 25 failures are classified below. `base/env` means the same failure is reproduced on pinned BASE on this Mac; these do not block this deliverable. Linux CI remains responsible for the Linux-only fixtures.

| Final failed file | Cases | Classification / reproduced cause |
| --- | ---: | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: Darwin lacks the fixture's `prctl` subreaper API; complete BASE error variants retained |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: missing `/proc` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: Linux `/proc` / `prctl` supervisor requirement |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: the same unavailable supervisor, including its startup-wait assertion |
| `server/test/i1a_economy.test.js` | 1 | base/env: nonexistent Linux `/work` scratch directory |
| `server/test/i1e_internal.test.js` | 1 | base/env: missing `/proc/self/task/PID/children` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | base/env: identical false/true fault assertions and `child-rss-ceiling` outcome; RSS values are not normalized |
| `tests/pages/build_pages.test.mjs` | 2 | Inherited release-plan/child-exit assertions; actual payload changes only by the two owned row removals |
| `tests/pages/glb_parts.test.mjs` | 1 | Inherited release-plan assertion; exact same owned improvement |
| `tests/pages/rgclean3c_slice.test.mjs` | 1 | Inherited dispatch census; exact owned-plan delta |
| `tests/pages/rgclean3d_slice.test.mjs` | 2 | One inherited census delta; one identical historical missing-path assertion |
| `tests/pages/rgclean3e_slice.test.mjs` | 1 | Inherited dispatch census; exact owned-plan delta |
| `tests/lm/nhaken2g_caps.test.mjs` | 2 | Inherited T3/T1 geometry pins, identical actual/expected |

The separately required A10 geometry fixture also has the same complete actual/expected failure on BASE and final; it adds no new failure. Its whole file is included in the aligned replay.

Additional paired composition replays cover `tests/pages/rgclean3c_slice.test.mjs`, `rgclean3d_slice.test.mjs`, `rgclean3e_slice.test.mjs` and `tests/lm/nhaken2g_caps.test.mjs` (`replay-composition-*`). The old census assertions already fail on pinned BASE; their complete actual plan/count changes only from the required 30→28 school delta, with expected/operator and the concrete assertion site unchanged. `replay-composition-owned-plan-deltas.json` records every before/after value and proves that delta explicitly. These are not reported as byte-identical errors. The D protected-path test also encounters the same historical missing `cifix93_baseline.mjs` on both trees. NHAKEN2G retains the same BASE geometry-pin failures: T3 actual 296978 / expected 298930; T1 actual 128834 / expected 129970. No sibling test, geometry pin or baseline was edited.

The initial fix-round superset also completed: `TEST_SELECT pass=5609 fail=26 files=541 ms=3043666 skip=28` (`selector-candidate.log`; 542 selected before Darwin quarantine). It was launched during the adapter trial and is supplemental coverage. The final committed-code selector above is authoritative.

The first trial's literal line was `TEST_SELECT pass=4311 fail=71 files=434 ms=4797558 skip=24`. Its BASE (`c189e81c`) differs from the pinned fix-round BASE, so this round reruns all 25 failed files, plus A10, on BOTH current BASE and final. Whole files run through the primer's `planRuns`/`runArgs` with matching group preloads, concurrency and resources; late cases are not waived by an early failure. `first-trial-failed-cases.json` retains the old detailed case ledger. The fix-round slice refreshes its frozen dispatch multiset from the pinned BASE, rather than carrying sibling rows already cleared upstream.

`replay-aligned-{base,candidate}-commands.json` records exact commands, file lists, loader, cwd, status and start/end for every group. The JSONL reporter captures error/cause, assertion, actual, expected and operator. `replay-aligned-comparison.json` preserves these fields and only substitutes checkout paths, the NX140 temporary-directory suffix, named pid/ppid error metadata and the PID component of `/proc/self/task/PID/children`, and labelled embedded TAP timing. It does not normalize hashes, RSS, ports, arbitrary counts, request IDs or non-timing numbers. The six release-plan/census assertion deltas are retained separately in `replay-aligned-owned-plan-deltas.json` and `replay-composition-owned-plan-deltas.json`; their exact two-owned-row improvements are not normalized away. Additional native-browser replays use the same machinery (`replay-native-*`): both native cases pass on BASE and candidate. The existing native probe uses `headless:true`, repository gpulock and ANGLE/Metal. This is selected UI regression evidence, not a GPU performance measurement. Selected existing browser tests run headless as requested by the Mac regression rule; the new tests and own parity gates stay Node-only.

An early `prior`-tag comparison exposed a BASE-only missing PGlite package. Its results are not used as the final resource comparison. The entire 26-file replay was restarted with `server/node_modules` and `tools/qa/node_modules` linked to the exact same preinstalled resources as the candidate; `replay-resources.json` certifies identical real paths. No package was installed. The `aligned`-tag runs are authoritative.

Mac-wide slot waits and timing under shared load are recorded, not treated as a gate. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the primer's inherited `/proc` quarantine; laptop CI reruns it on Linux. No full selection or full-suite fallback was requested (`full=false`).

One existing I1e Linux `/proc` timeout fixture retained interval children. Only this session's own descendants were recovered, after live PID/start/ancestry/cwd proof before each individual SIGTERM. The original run's proof is `selector-owned-recovery.json`; paired/final supervisors record their own observations/signals in `*-recovery.json`. The failing timeout remains in the results. No process was killed by name, port or base SHA, and no other job's files or processes were touched.

## Inputs, contracts and review

Attached asset checksums, snapshot and Git tree verify at `0120be106238e95d8db230ce960061a1defa15ec`, 2,798 entries. Dispatch already pins the newer locally available `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`, 2,814 entries; that difference is upstream, recorded in `assets-verification.json`, and no pin changed. Supplied Git alternates were used. Audio was not attached; no audio/pin changes belong to this slice.

All 18 REQUIRES checks pass in `requires.json`; the dependency witness is:

```text
NOIBO_MERGED RGCLEAN3a a5ae80c2c46e0183054456b7cfeb8980614c297b
```

The `Provides` report/status contract, clean scope and equality of the two final reports are verified by `final-validation.json`. `E/self_review.md` maps every acceptance criterion to commands/exits/evidence. The final validation rechecks 49 protected files, all 26 tracked files whose names contain `baseline`, the exact four-path WRITE_SET, source identity with the code commit, report equality and the clean committed worktree.

## Test oracles updated

None outside the authorized WRITE_SET. Existing checker tests receive new refusal controls; no existing assertion is loosened. The new slice records this round's immutable dispatch state. No manifest, waiver, baseline, filter or exception-list edits.

## Incidental

None. The new test is staged/committed before the final census check, so no census fixture edit is needed.

## Gaps and merge advice

The selected suite is not wholly green on this Mac. Existing Linux `/proc`/`prctl` fixtures, inherited A10/NHAKEN geometry pins, the old D historical-path check, and generic release/census assertions remain as explicitly compared above. The six release/census actual-value changes are precisely the mandated two-school-row removal, not new refusals. Initial native-browser timeouts clear in paired BASE/candidate headless runs (2/2 each); timing under Mac load is not a gate. All owned/new tests pass in both Node modes; brand/i18n add zero findings. No unresolved deliverable, replay, coverage or scope gap remains. Native raster/GPU performance is outside the GPU=0/MEASURE=0 lane.

MERGE_ADVICE: merge the assigned branch's runtime/tests commit and documentation commit after owner review. Do not merge E-only flag rehearsal commits. This slice removes precisely its two owned school rows and deliberately retains all 28 unrelated dispatch errors; aggregate release readiness belongs to the sibling/owner work. No push or deployment was performed.

Lesson: a provenance fixture must expose the same files as the production source provider. A narrow adapter that depends on JSON bytes cannot be certified using a richer test-only reader. The authorized direct signMaterial route preserves UiText authority and the existing material cache without changing checker policy.

STATUS: GO
