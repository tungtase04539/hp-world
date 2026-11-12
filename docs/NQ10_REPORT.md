# NQ10 procedural audio

BASE: `8bc151bf8ae184c27e4b060f616c941b47938145` (captured before edits; the pinned dispatch base). Branch: `mac/NQ10`. Date: 2026-11-13, VN time. Native arm64 Mac, CPU-only verification.

Feature source was frozen at 18:04:10 UTC and its final test file at 18:05:43 UTC, both before the T+60 feature cutoff at 18:56:30 UTC. Timestamps and source hashes are retained in `code-freeze.json`; later work was acceptance evidence and reporting.

The procedural module and its 19 tests are complete. The binding design document is absent at `/Users/macstudio/hp-world-work/jobs-out/NQ2011/DESIGN_1211.md`; the full design cross-check could not be completed. Implementation follows the detailed NQ10 contract supplied in the dispatch. A corrected path/text was requested while independent work continued. No replacement binding design was available at final review.

## Files and scope

Only these three repository files are changed and committed:

- `js/nq/audio/sfx.js`: immutable schedules and phase data, seeded synthesis, bounded source admission, one output bus, rolling melody scheduler and cleanup.
- `tests/nq/nq10_sfx.test.mjs`: guarded missing-module import, required named base failure, deterministic data checks and fake-context lifecycle/graph regressions.
- `docs/NQ10_REPORT.md`: this report, byte-identical to the required evidence copy.

Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NQ10`. Helpers, logs and temporary base checkout were kept there. The detached base worktree was removed after comparison. For the server controls it reused the checkout's existing dependency links, recorded in `base-dependency-links.json`; nothing was installed or copied from authentication homes. No runtime imports this feature yet; no flag module, UI copy, event emission, audio assets, dependencies or read-only files were added/changed. No push, deployment, installation, paid API or real GPU work was performed. Temporary fixture cleanup targeted only verified descendants of this job's own shells with working directories inside the authorized paths; ownership evidence is in `selector-owned-cleanup.json` and `base-selector-owned-cleanup.json`.

## TASK 1-3

| Requirement | Result / evidence |
| --- | --- |
| Frozen pentatonic data with fixed tonic | PASS: pitch classes `[0,2,4,7,9]`, tonic MIDI 60, 64 BPM. |
| Original seeded A A' B A'' melody | PASS: eight-degree generated walk; seeded per-bar rhythm; interior variation, mirrored upper phrase, narrowed final phrase; sixteen filled 4/4 bars, 64 beats = exactly 60 seconds; two-beat tonic/fifth phrase endings, final tonic. No transcribed tune table. |
| Three rolls plus final strikes | PASS: ten hits per roll, nine strictly decreasing gaps from 0.500 to 0.140 s; 1.350 s between rounds/final section (at least 1.090 s silence after the decay); three final hits 1.050 s apart. Last onset 14.790 s, sound ends 15.050 s. |
| March and phase data | PASS: one-second beat spacing, four-beat accents, seconds capped at 240; frozen phase map, ASCII cue identifiers, null speech cue, two confetti cues. |
| Procedural synthesis and lifecycle | PASS: cue graphs described below; shared seeded noise; lazy owned context; master*sfx or zero for mute/hidden; rejected resume promises swallowed; reservations never exceed 24 sources; every voice reaches the instance output gain; disposal stops/disconnects nodes and closes only its owned context. |
| Melody timer and transport | PASS: current bar plus one bar ahead; one pending rolling timer; repeated start replaces it; delayed callbacks skip expired notes; optional loop; stopMelody preserves other cues; stopAll/dispose cancel the timer. |
| Unavailable context / silence | PASS: absent or throwing constructor returns false from all methods without timers; muted/hidden/zero-volume calls construct no audio nodes or contexts. |
| Header, copyright and source restrictions | PASS: ASCII header states procedural, original rules-based melody, no recordings and no anthem. No external audio IO, prohibited audio extensions, direct audio_files import, host randomness/time or Vietnamese literal in the new module. |

`active()` reports outstanding source reservations, including future starts; it returns false before context creation, after failed construction or after disposal. At capacity a new cue is refused; melody notes that cannot reserve two sources are skipped while musical time and timer bounds remain intact. The reusable output gain is disconnected at disposal.

## A0-A5 acceptance

Commands below ran from the NQ10 checkout unless marked BASE. `dl` means `node "$E/deadline.mjs"`; the helper spawns detached children, bounds requested time by the remaining job time, and verifies ownership and cwd before any timeout signal. Shell commands used `set -o pipefail`.

| Gate | Commands / exit / evidence |
| --- | --- |
| A0 symbols | PASS: all five REQUIRES matched `git show "$BASE":path` with JS RegExp flag `m`; REQUIRES_NOT file was absent as required. `requires.json`. |
| A0 guidance | PASS: read `CLAUDE.md` and relevant `KNOWLEDGE.md` audio/WebAudio notes; audio matches preserved in `audio_notes.txt`. Missing binding design remains the separate prerequisite failure above. |
| A1 census | PASS: `git grep -n "js/nq\|nq10\|audio/sfx" "$BASE" -- tests tools`, exit 0, `census.txt`: 113 existing asset-path/fixture matches, zero js/nq or nq10 matches. Reviewed non-fixture matches in `census_review.json`: no NQ enumerator or additional applicable gate; read-only lists remain unchanged. |
| A2 red | PASS: test written before implementation. Required command below exited 1; first failure was `AssertionError [ERR_ASSERTION]: NQ10: drumSchedule missing`. `base-red.tap` records the original 18-test file. Final 19-test file was also copied into the detached pinned base and failed with the same first named assertion: `base-red-current.tap`. No harness import crash. |
| A2 green | PASS: same command exited 0; 19 pass, 0 fail, 0 skip, 0 todo. `final.tap`, `final.exit`. |
| A3 | PASS: three further executions of the exact A2 command exited 0. `determinism-run-1.tap` through `-3.tap`, `determinism.json`; all schedule hashes identical. |
| A4 required regression | PASS with base/env: exact ten-file command below, exit 1, 87 pass / 1 fail / 0 skip, identical on BASE. Only failure: NX131 reviewed JS baseline assertion at test line 238. `regression.tap`, `base-regression.tap`, `base-comparison.json`. |
| A4 content | PASS: `dl 300 node tools/check_i18n_content.mjs --ci`, exit 0. 315 files, 167 findings accepted by the existing CI policy. `i18n-content.log`. |
| A4 JS i18n | base/env: `dl 300 node tools/check_i18n_js.mjs --ci`, exit 1 on final and BASE. Exactly 9,217 identical existing finding rows; owner inventory grows 919 -> 920 only because the new ASCII module is present. Normalized log hashes are identical; no new finding. `i18n-js.log`, `base-i18n-js.log`, `base-comparison.json`. |
| A4 brands | PASS: `dl 300 node tools/ci_brand_grep.mjs`, exit 0. `brand.log`. |
| Mandatory selector | PASS with base/env: 3322 pass / 25 inherited fail / 16 skip across 353 selected files. Original watchdog exit 124; replacement watchdog exit 0; complete child summary retained in test-select.log. All failing cases have matching base evidence. |
| A5 scope / syntax | PASS: `git status --porcelain` and `git diff --name-only "$BASE"` contain only WRITE_SET (no untracked additions); `node --check js/nq/audio/sfx.js` and `git diff --check "$BASE"` exit 0; per-file brand scans are empty and lexer state is code. `scope-audit.json`, `syntax.log`, `diff-check.log`. |

Exact A2 command:

```sh
dl 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/nq10_sfx.test.mjs
```

Exact required A4 regression command (also run from the detached BASE worktree):

```sh
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g23_client.test.mjs tests/v2/g23_places.test.mjs tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs tests/audio/nx223_hobby_sfx.test.mjs tests/audio/nx219_job_sfx.test.mjs
```

WRITE_SET was staged before census tests, so `git ls-files` included the new test. Both census files and their allow entries stayed read-only. Brand lexer state of the new runtime file is `code`; per-file scanBrandText and raw brandHits scans found zero hits. `tools/i18n_js_baseline.json` is byte-identical to BASE, SHA-256 `fdebb55f858fb88e9fbe306b4609ec385c348b28f5a4f04b83b8d428e638c31f`.

The mandatory selector command was:

```sh
dl 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8bc151bf8ae184c27e4b060f616c941b47938145 --run
```

It selected 353 of 1,555 files (`full=false`); no full suite was run. NQ10's 19 tests also passed in this run. Raw output/exit: `test-select.log`, `test-select.exit`; selection: `test-select.json`.

The broad selector's original 1,800-second watchdog was extended without restarting or pausing its test processes. Only the verified owned watchdog process was suspended; a replacement bounded watchdog supervised the ongoing selector and resumed the original after the selector exited. The replacement deadline was capped before the hard job limit. Ancestry/cwd checks, signals, deadline and completion are retained in `deadline-extension.json` and `deadline-extension.log`.

```text
TEST_SELECT pass=3322 fail=25 files=353 ms=3261558 skip=16
```

All 25 selected failures reproduce on the detached pinned base; 13 failing files have matching error/assertion evidence. Additional selector failures were replayed without changing their sources.

| File | Failing cases | Baseline evidence | Classification |
| --- | --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | `base-selector-root.tap` | base/env |
| `tests/v2/g16a_ingestion.test.mjs` | 1 | `base-selector-v2.tap` | base/env |
| `tests/v2/i1e_activation.test.mjs` | 1 | `base-selector-v2.tap` | base/env |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | `base-selector-v2-rest.tap` | base/env |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 | `base-selector-v2-rest.tap` | base/env |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | `base-selector-v2-rest.tap` | base/env |
| `tests/pages/build_pages.test.mjs` | 2 | `base-selector-pages.tap` | base/env |
| `tests/pages/glb_parts.test.mjs` | 1 | `base-selector-pages.tap` | base/env |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | `base-selector-pages.tap` | base/env |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | `base-regression.tap` | base/env |
| `server/test/i1a_economy.test.js` | 1 | `base-selector-server-aligned.tap` | base/env |
| `server/test/i1e_internal.test.js` | 1 | `base-selector-server-aligned.tap` | base/env |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | `base-selector-server-aligned.tap` | base/env |

Exact normalized comparisons: `selector-base-comparison.json`. Base replay commands (all exit 1 with the matching existing failures):

```sh
dl 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs
dl 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g16a_ingestion.test.mjs tests/v2/i1e_activation.test.mjs
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx46_so_release_metadata.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs
dl 900 node --test --test-concurrency=1 --test-name-pattern 'kế hoạch dựng từ HEAD|deploy_pages:|NX83 complete original|NX83 independent real|NX83 interruption' tests/pages/build_pages.test.mjs tests/pages/glb_parts.test.mjs tests/pages/nx83_release_fixture_lifetime.test.mjs
```

From BASE `server/`, with existing dependency links aligned:

```sh
dl 300 node --test --test-concurrency=1 --test-name-pattern 'I1a durable reopen across VN midnight|I1e rejected options and startup timeout|NX140' test/i1a_economy.test.js test/i1e_internal.test.js test/nx140_gateway_seq_fuzz.test.js
```

All inherited failures are reported as base/env under the dispatch rule; they do not establish an NQ10 regression. Comparison records retain test names, errors and baseline evidence. NX83 embeds process receipts in its assertions: issue strings, exits, flags, inventories, resources and normalized paths match; run-specific PIDs, temporary suffixes, elapsed times and raw timing-dependent TAP hashes are excluded from that comparison. Current PID components in `/proc` paths and NX140 temporary evidence suffixes are also normalized; failure categories and assertion values remain intact. Raw logs are retained. The I1e `/proc` failure left its own interval child and grandchild alive on both revisions; only those four verified owned fixture processes were stopped so the original runners could finish. No unrelated process was signaled.

## Determinism

SHA-256 of `JSON.stringify([melodyNotes(),drumSchedule('ba_hoi'),drumSchedule('march',240)])`:

| Run | Exit | SHA-256 |
| --- | --- | --- |
| 1 | 0 | `2ca727a548e7f9a9167b6a197d65ef6f96e72edfcd1ba87acad48510d39dea2b` |
| 2 | 0 | `2ca727a548e7f9a9167b6a197d65ef6f96e72edfcd1ba87acad48510d39dea2b` |
| 3 | 0 | `2ca727a548e7f9a9167b6a197d65ef6f96e72edfcd1ba87acad48510d39dea2b` |

## Listening notes

These are synthesis parameters for the owner's later ear check. Verification used fake WebAudio contexts; no listening session or owner audio approval is claimed.

| Cue | Parameters |
| --- | --- |
| drum_ba_hoi / drum_march | One sine membrane, seeded 70-110 Hz -> 48 Hz in 55 ms; gain peak .24*velocity, decay at most 260 ms (shortened before the next roll hit). One shared-noise source, low-pass 1,200 Hz/Q .7, 28 ms attack burst at .09*velocity. Two sources for the entire schedule. March defaults to 60 seconds, capped at 240. |
| bell | Four sine partials at 530 Hz times 1, 2.76, 5.40, 8.93; 3 ms attack, exponential tails of 3.60 / 2.95 / 2.30 / 1.65 seconds; peak .13/(1+i)^1.4. |
| applause | One shared seeded mono noise buffer; band-pass 1,800 Hz/Q .7; ceil(seconds*9) seeded burst positions and peaks .10-.22; 4 ms attacks, at most 55 ms bursts. Default 3 seconds, maximum 8. One source. |
| confetti_pop | High-passed noise at 1,600 Hz for 65 ms, 2 ms attack, peak .16; sine chirp 1,100 -> 230 Hz over 70 ms, stopped at 75 ms, peak .045. Two sources. |
| melody | Triangle plus sine at the octave, peaks .075/.015; ADSR attack 30 ms, decay 110 ms, sustain 60%, release 160 ms (scaled for a truncated late note). Pentatonic C tonic MIDI 60, below two octaves of span, 64 BPM, sixteen bars / sixty seconds. Two sources per note. |
| shared output / noise | Every cue reaches one instance output gain set to master*sfx, or zero for mute/hidden. One seeded one-second mono buffer is allocated lazily for all noise cues in that instance. |

GPU/browser screenshots, `tools/diag.mjs` and waterbfs are N/A: no renderer or world change. Integration behind the feature flag belongs to NQ13; ceremony/hall wiring and owner listening remain future consumer work.

## Gaps and self-review

Required unresolved failure: the binding design file is missing, so its sections 1, 2 and NQ10 could not be cross-checked. No new/changed NQ10 test fails. Existing base/env failures are fully recorded above. This missing required input prevents GO despite the completed implementation and passing new tests.

Final requirement mapping, commands and evidence: `$E/self_review.md`. Final repository scope and baseline/brand checks: `scope-audit.json`. Commit identity and clean post-commit status: `commit.json`. `KNOWLEDGE.md` remains read-only; the following lesson is append-ready.

## NQ10 (2026-11-13)

- Keep procedural melody data independent of the audio clock: frozen zero-based bar/beat/duration records, a fixed tonic and seeded eight-degree motif can express A A' B A'' without transcribing a song.
- A shared seeded noise buffer plus repeated gain automation lets a complete accelerating drum ceremony or applause sequence use one noise source. Reserve future starts as well as current sources when enforcing a 24-source cap.
- Queue the current and following bar on AudioContext time with one replaceable timer. A delayed callback should skip expired notes; hiding/muting or stopping cancels transport and disconnects voices, while disposing also releases the owned output/context.
- Test import absence with a guarded missing-module loader and an explicit named assertion. Keep schedule, silence, graph routing, source count, timer and cleanup regressions hermetic; stage new test files before the unchanged census gates.
- Existing Linux `/proc`/prctl fixtures and reviewed-baseline mismatches must be reproduced on the pinned base before attribution. Verify process ancestry and cwd before stopping any leaked fixture on a shared host; never use a name, port or base SHA to choose a process.

STATUS: NO-GO: binding DESIGN_1211.md unavailable at the supplied path; full design conformance unverified
