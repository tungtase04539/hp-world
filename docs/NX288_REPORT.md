# NX288 — terminal LUT driver lifecycle

Branch: `mac/NX288`. Dispatch/base HEAD captured before edits: `1a577891ce34d4a40343cc5f864b4ae3137e0533`. All base comparisons use that pin; the local noibo ref was never used. Job started 2026-11-12 14:20:53 UTC; runtime edits finished 15:43:32 UTC, before the T+100 feature stop. Native arm64 macOS; preinstalled dependencies only.

## Cause and change

The old driver cleared its owned-texture set and pending job without recording that its lifecycle had ended. A retained three-tap update could still replace time/weather textures. The new private terminal flag is set before disposal events run. Liveness is also checked after caller picker/clock callbacks and around allocation and replacement. A replaced texture leaves the ownership set before its disposal event, so disposal from that event cannot dispose the same resource twice. `update` synchronously throws `Error: LUT driver is disposed` before the identity shortcut, input reads, selection/weather mutations or texture allocation. `slice` returns the existing inert done shape, including when an injected clock disposes the driver during a slice. `flush` checks the terminal flag before another yield and cannot publish a completed local baker after disposal.

Disposal clears pending/queued grade, weather-blend, last-input, selection and weather-grade references; all owned engine textures emit one disposal event, and repeated disposal does no work. Public methods, return shapes and live texture getters remain compatible. `finalpass.js` and `index.js` are unchanged; no sibling plumbing was added.

## Source identity and contracts

| Item | Evidence/result |
| --- | --- |
| Base LUT SHA-256 | `94c08684c8b55ebcd82c82b359e2650905e2097597fd2d5222b35ee3b71f2a24` |
| Final LUT SHA-256 | `3eb6b531b85f33fb1092f0767f24d895a6ff586c58a256c1cfa3d0c653ed9d0e` |
| New test SHA-256 | `a797f9222f1d12345fb256d231e9b30ae8f3bddda49de34f5513eae62be83276` |
| Unchanged numerical/selection/texture implementation prefix | SHA-256 `aa822cf6143f888685bf128847292386bcc3d3f4c22feabb814e6c933a5da838`; byte-identical to base |
| REQUIRES | 5/5 regexes pass against base and final sources |
| Provides | 8/8 export regexes pass; all eight functions have behavioural checks in the new test |
| Dependency log gate | Trusted admission belongs to the external dependency gate, as specified. Supplied planning evidence: log:2753, `NOIBO_MERGED X0dFUFU b73a54da 23:06`. No local `final_gate.log` was supplied and no marker was authored. |

Full source fingerprints and contract results: `a0.json`, `a6-audit.json`. The existing three LUT test files, LUT data, both callers, i18n baseline, QA consumer and knowledge/rules files retain their base hashes.

## TASK and A0–A6 results

| Gate | Verdict and evidence |
| --- | --- |
| TASK 1 | PASS: terminal state, retained-reference clearing, cancellation, exactly-once texture disposal and idempotence; `final.tap` |
| TASK 2 | PASS: synchronous stable error for identity and one/three taps, inert slices, no post-disposal timer/upload/swap, already-queued yields settle; `final.tap` |
| TASK 3 | PASS: 42 baked byte-array comparisons and 36 live updates across one/three taps and default/custom key selection match base exactly; `live-equivalence.json`. Four-layer/1 ms policy, two-second cadence/crossfade, numerical constants, formats and swaps preserved. |
| TASK 4 | PASS: before first update, partial slice, awaited yield, completed bake, repeated/reentrant disposal, cancellation inside update picker/clock callbacks and live replacement events, and stale changed key pairs; real engine Texture events/IDs, injected clocks and queued callbacks. Existing assertions unchanged. |
| A0 | PASS: read CLAUDE.md and relevant KNOWLEDGE.md X0d/XB4a sections; APPROACH_NX288.md absent. Pinned base and LUT hash match dispatch. `a0.json` |
| A1 | PASS: supplied census finds exactly 24 read-only hits; `census-base.txt`. Additional changed-symbol text search classifies 10,924 hits in 2,173 files individually in `changed-symbol-classification.json`; private bindings/common lifecycle vocabulary require no caller edits. |
| A2 | PASS: unchanged production 2 pass/15 behavioural failures; final 17 pass/0 fail/0 cancelled/0 skip/0 TODO, identical test and command. `base-red.tap`, `final.tap` |
| A3 | PASS: 8 pass/0 fail/1 inherited attachment skip on both base and final. `a3-regressions.tap`, `base-a3.tap`. NX279 ownership test absent at dispatch. |
| A4 | FAIL / incomplete: A4 final selected run timed out before completion. Required new tests pass; the complete selected-run summary remains unavailable. |
| A5 | ADVISORY: diagnostic ran with one CPU software browser, exit 1 for 7 asset 404 console errors; gameplay invariants reported zero violations. Browser closed (1 launch, 0 connected), loopback server closed and port verified closed. `a5-diag.log`, `a5-cleanup-verified.json`. Water checks 5/5 on base and final, exit 0; `a5-waterbfs.txt`, `base-waterbfs.txt`. No GPU/performance/look/Gate B approval claim. |
| A6 | PASS for the deliverable: 3 allowed paths, clean diff check, 5/5 REQUIRES, 8/8 Provides, fingerprints preserved; brand scan exit 0 (0 hits, 77 allowed, 0 stale, 918 files), 60 validated allowlist entries, changed files 0 raw/scanner brand hits. E10 census 3/3, exit 0. i18n exit 1 on both revisions with byte-identical 9,600 findings in 918 owner files; no new findings or baseline edits. |

## Commands and numeric controls

All long commands use the job-owned `deadline.mjs`; `dl` means `node "$OUT/deadline.mjs"`. Logs and exit files are in `/Users/macstudio/hp-world-work/jobs-out/NX288/`.

- A1: `dl 60 git grep -n -E 'gfx/lut\.js|createLutDriver|blendGrades|bakeLut|gradeColor' "$BASE" -- 'tests/**' 'server/test/**' 'tools/**'` — exit 0, 24 hits.
- A2, identically red/green: `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx288_lut_terminal.test.mjs` — exits 1/0. An earlier development run was interrupted while fixing a controlled-queue test; it is retained separately and is not the accepted red evidence.
- A3: `dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=1140000 tests/gfx_lut.test.mjs tests/gfx_x0dfu_lut.test.mjs tests/gfx_xb4a_lut.test.mjs` — exit 0.
- A4 JSON: `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --json --no-cache` — exit 0; inspected `full=false`, selected 358/1,508, exactly three changed paths. The full suite was never run.
- A4 run: Prescribed `dl 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --run --no-cache` exited 124. The final-source retry used the same selector arguments with a 3,590-second bound and default concurrency; see its retained exit/log.
- A5: `dl 900 node tools/diag.mjs --software --quality lite --port 54425`, with job-owned HTTP/cleanup wrappers — advisory exit 1. `dl 180 node tools/waterbfs.mjs` — exit 0, debug output directed outside Git.
- A6: `dl 180 node tools/ci_brand_grep.mjs --json` — exit 0; `dl 300 node tools/check_i18n_js.mjs --ci` — inherited exit 1; `dl 300 node --import ./tests/net/register.mjs --test tests/e10_hermetic_census.test.mjs` — exit 0.

The expanded 17-test file also fails on unchanged base with 2 pass/15 behavioural failures, then passes 17/17. The three callback/event cases first failed against the initial terminal-guard implementation (`reentrant-red.tap`) and pass after the boundary guards.

The exact single-K05 witness on base returns normally, raises engine texture allocations from 2 to 5, changes `textures.a`, and advances the sentinel Texture ID by 4. Final throws synchronously, retains the original front, stays at 2 allocations/2 disposal events, and advances the sentinel only by its own 1 ID.

One-tap live controls use exactly 2 textures, 8 four-layer slices/yields per full bake, 16 over two bakes, and swap the same front/back identities. Partial-slice control writes exactly 8 voxels before disposal. Awaited/overlapping flush controls retain exactly 1/2 already-scheduled yields and schedule 0 additional yields after disposal. Clock-triggered cancellation at the first/final clock reads produces 0 new timers and 0 back-texture uploads. Three-tap wet-blend control owns 6 total resource identities: 1 replaced weather texture is disposed live and the remaining 5 at terminal disposal; each identity emits one event. No host-time performance threshold is used.

## Selected/inherited results and limitations

Only this actual info line is available; a complete `TEST_SELECT pass=...` line was not produced.

```text
TEST_SELECT_INFO base=1a577891ce34d4a40343cc5f864b4ae3137e0533 changed=3 selected=358/1508 full=no graph_ms=5250 parsed=4588 reparsed=4588
```

Final selected summary is unavailable; no aggregate pass/fail line is fabricated. The final-source run is recorded in `test-select-complete.log`. The earlier prescribed 1,800-second run exited 124, and an intermediate run was interrupted for the final callback guards. The final run retained the same 358 selected files and default concurrency. Its timeout does not invalidate the 17/17 required lifecycle tests, 8/8 executable focused regressions, or exact live-byte comparisons; it leaves the requested complete selector evidence unfinished.

Recorded failure comparisons: 24 base/env and 4 transient cases. Full per-test signatures, source hashes and base logs are in `selected-failure-comparison.json`. Inherited failures alone are not the NO-GO reason. The live server observations are in `selected-live-server-observations.json`: the two I1 failures reproduce on missing /work and /proc paths; the NX140 file fails 3/3 on base and 2/3 on focused candidate replay. Its synchronous fault case varies on replay; the shared resource-baseline failure is child-rss-ceiling. Metrics and temporary path names are retained in raw logs, with failure kind/case/faults compared separately. No source, assertion or budget was changed for them.

The existing XD6 regeneration fixture remains skipped because its attachment is absent; the new tests use only self-made inline fixtures and repository modules. The i18n outputs are byte-identical with SHA-256 `d0167890f3adec3266e5d3086890d1bb35bb69e77aec9fdcc6fa491aebaf2671`. No inherited assertion, fixture, pin, generated output, localized literal or allowlist was changed.

## Scope and handoff

Only `js/gfx/lut.js`, `tests/gfx_nx288_lut_terminal.test.mjs` and `docs/NX288_REPORT.md` are committed. No new runtime module, caller argument/import, route, event, content, entitlement or catalog row; no visual/profile/clock/flag/owner-number change. Activities, Board API v1, fishing/kite holds and sibling ownership work remain untouched. No installs, credential reads, child agents, push, deploy or release actions. Knowledge remains unchanged; the lesson is below. Temporary base checkout cleanup and final commit metadata are recorded in the external evidence. `self_review.md` maps each task/gate to commands, exits and evidence after final review. The external report is identical to this file.

## NX288 (2026-11-12)

Clearing a queue does not invalidate a local job already held by a synchronous slice. An injected clock can dispose its owner before that slice returns. Establish terminal state before disposal events, recheck it before publishing local bake data, and prevent the flush continuation from scheduling another yield. Test actual resource identities/disposal events and a controlled callback queue so cancellation requires no wall-clock timing assumption.

STATUS: NO-GO: A4 final selected run timed out before completion
