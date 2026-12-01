# NX219 — procedural service job sound cues

Source SHA: `6c7bb43be15690cb6bbaa509dd7cfdd8dc201b6a` (code and regression test). Pinned base captured before edits: `f0f47516e1ff2abe7b1259c07a04af97edda6f7e`. Branch: `mac/NX219`. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX219` (`$OUT` below).

The implementation and new tests are complete. Required selector execution is blocked by conflicting instructions: the unchanged selector chooses browser tests while A4 prohibits browser runs. A clarification was requested; no browser/GPU process has been launched. This is the sole reason for NO-GO. Existing base failures described below are not attributed to this change.

## Changes against TASK 1–4

- TASK 1: `js/audio/job_sfx.js` exports version `job-sfx/1`, frozen aliases and 24 frozen procedural recipes. Every voice is an original oscillator or generated, filtered noise with an envelope. The function port supports callable `{id,playing}`, `play`, `cue`, `stop`, `stopAll` and `stats`. Routing prioritizes catalog sfx entries, then aliases, then recipes; unknown inputs increment `unknown` and return without synthesis.
- The sound module owns no import-time context, timer, listener or random draw. It statically imports the already existing audio facade. One module-shared AudioContext is created on synthesized playback; default and legacy constructors are resolved then. Plays read current settings and apply `.5 * master * sfx`; muted/zero channels create no nodes. Noise uses a private fixed-seed PRNG. Each port owns its voices, five persistent loop recipes, and at most eight active one-shots; overflow stops the oldest cue. Ending or stopping a voice disconnects its nodes.
- TASK 2: removed by SPECCHK. No port file was edited.
- TASK 3: `mountServiceJob` adds `sfx: ports.sfx ?? createJobSfx()` after all three guards. A supplied port retains identity and the existing frame owns `stopAll` on disposal. Line 1 is byte-identical to the pinned base.
- TASK 4: the test was written before production edits. It drives accepted actions through the real market mount, with frame feedback muted in the task fixture to isolate the scale cue. It checks crowd-loop disposal, every recipe, callable loops, natural cleanup, overflow, gain/settings, all catalog sfx routes, alias precedence, unknown inputs, inert imports/factories, absent/default/legacy contexts, supplied-port identity and the cue census. Math.random throws during sound imports and playback; existing scene dependencies are loaded first because their UUID setup uses world RNG.

## Commands and results

All commands ran in the NX219 worktree with bounded timeouts, preinstalled dependencies and the existing host preload. No full suite, installs, external API, child agent, push, deployment, server restart, browser or GPU run occurred.

```sh
BASE=$(git rev-parse HEAD) # captured before edits, saved to $OUT/base.sha
export OUT=/Users/macstudio/hp-world-work/jobs-out/NX219
mkdir -p "$OUT"
set -o pipefail
timeout 600 node --test --test-concurrency=1 tests/audio/nx219_job_sfx.test.mjs > "$OUT/base-red.tap" 2>&1
timeout 600 node --test --test-concurrency=1 tests/audio/nx219_job_sfx.test.mjs > "$OUT/final.tap" 2>&1
timeout 1200 node --test --test-concurrency=1 tests/v2/g5aK_callers.test.mjs tests/v2/g6f_client.test.mjs tests/v2/g3e_mount.test.mjs tests/v2/g4c_mounts.test.mjs tests/v2/nx146_solo_receipts.test.mjs tests/v2/nx150_solo_help.test.mjs tests/v2/qaf3_photo_overlay.test.mjs tests/sensitive_sites.test.mjs tests/e10_hermetic_census.test.mjs tests/audio.test.mjs tests/audio_review.test.mjs > "$OUT/regress.tap" 2>&1
timeout 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --json --no-cache > "$OUT/selector.json" 2> "$OUT/selector-json.stderr"
timeout 180 node tools/check_i18n_js.mjs --ci > "$OUT/i18n.log" 2>&1
timeout 180 node tools/check_i18n_js.mjs --ci --json > "$OUT/i18n-final.json"
timeout 10 git diff --stat f0f47516e1ff2abe7b1259c07a04af97edda6f7e > "$OUT/scope-stat.txt"
timeout 10 git ls-files --others --exclude-standard > "$OUT/scope-untracked.txt"
timeout 10 git diff --check f0f47516e1ff2abe7b1259c07a04af97edda6f7e > "$OUT/whitespace.log"
timeout 90 node "$OUT/verify-deliverable.mjs" > "$OUT/validation.log" 2>&1
```

| Check | Exit / result | Evidence |
| --- | --- | --- |
| A1 initial valid base-red | 1; real scale accepted, source assertion fails | `base-red.tap`, `base-red.exit`, `test-first.sha256`, empty `base-production.diff` |
| A1 exact final test on base | 1; same scale assertion; 13 tests, 1 pass, 12 fail, 0 skip/todo | `base-red-final-test.tap`, `base-red-final-test.exit`, `base-red-final-commands.json` |
| A1 final | 0; 13/13 pass, 0 fail/skip/todo | `final.tap`, `final.exit` |
| A2 final and pinned-base comparison | both 1; both 80 pass / 6 fail / 0 skip/todo | `regress.tap`, `regress-base.tap`, corresponding `.exit` files, `base-parity.json` |
| A3 selection | 0; full=false; 477/1460 files selected | `selector.json`, `selector-json.stderr`, `selector-json.exit` |
| A3 execution | NOT RUN; blocked by no-browser instruction | `selector-browser-audit.json` |
| A4 deterministic evidence | 38 rows, 134 nodes across 24 recipes; all required code/feedback IDs resolve | `cue_table.json`, `cue_census.json`, final test |
| A5 brand scan | 0; raw `brandHits` and contextual `scanBrandText` on applicable changed files have zero hits | `brands.json`, `brands.exit` |
| A5 i18n | base and final exit 1; identical 9657 fingerprints, zero added/removed | `i18n.log`, `i18n-final.json`, `i18n-base.log`, `i18n-base-json.json`, `base-parity.json` |
| Evidence/scope verifier | 1 only for the explicitly blocked A3 run; all executed assertions pass | `verify-deliverable.mjs`, `validation.json`, `validation.log`, `validation.exit`, `source-hashes.json` |

The first harness attempt failed during existing scene UUID initialization under the random stub. It is retained as `base-setup-attempt.tap/.exit` and is not claimed as the failing-first result. After fixing that setup, `base-red.tap` failed at the required sound assertion before any production edit. The final strengthened test was replayed against the pinned production index with the new sound module absent. `compare_base.mjs` uses try/finally to restore the candidate; `base-comparison.log` records restoration and exact commands/exits. Neither the base comparison nor the test uses the stale local base ref.

Literal selector output (selection only; there is no fabricated execution summary):

```text
TEST_SELECT_INFO base=f0f47516e1ff2abe7b1259c07a04af97edda6f7e changed=4 selected=477/1460 full=no graph_ms=1370 parsed=4498 reparsed=4498
```

The required command below remains unexecuted. No selected test was dropped or presented as passing:

```sh
timeout 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --run --no-cache
```

Static inspection found browser launch calls in selected `tests/club_form.test.mjs:17`, `tests/lm/nx125_schools.test.mjs:268`, `tests/lm/nx142_wave3_register.test.mjs:348`, and `tests/v2/g17b_cups_tab_dom.test.mjs:69`. The mandatory execution and no-browser requirements cannot both be certified without clarification. QA smoke/overlay sources and their selected contract tests remain unedited; the full selector validation for those sources is unclaimed.

## Base/env findings

Each A2 failure reproduces on the pinned base using the identical test command:

- `tests/v2/g3e_mount.test.mjs`, `tests/v2/g4c_mounts.test.mjs`, and the three G5aK caller cases: missing package `three` in the host test environment. These are five base/env failures; no dependency was installed or shim added.
- `E10 every pinned Git, host or box input declares its environment contract`: existing `tests/npc5/nk1b.test.mjs: host path`. This base census failure is unchanged; the NX219 test contains no Git or host-path input.
- The i18n ratchet's existing growth is `js/lm/index.js:85` (3→4 findings). Base and final have exactly the same fingerprint sets and ratchet result. Both changed JavaScript owners have zero findings. The baseline file was not edited.

## Cue table and follow-ups

`cue_table.json` has one row per census ID with `id`, `route`, `loop`, `nodesCreated`, and an actual `callSite` file:line. Its 38 rows comprise 24 recipes, one alias, zero catalog IDs and 13 unknown content-only IDs. Separate unit assertions verify all 47 existing catalog sfx IDs route to their exact events without synthesized duplicates. The code census covers 17 literal IDs (nine port, eight service), plus 7 dynamic frame feedback IDs. All 24 resolve to recipes.

The five loop recipes are crane motor, crane trolley, weld arc, grinder and market crowd. The content-only IDs with no current code playback are `sfx-coin`, `sfx-fish-flop`, `sfx-flag-whoosh`, `sfx-group-chatter-loop`, `sfx-lantern-hiss`, `sfx-net-pull`, `sfx-net-splash`, `sfx-net-swish`, `sfx-oar-stroke`, `sfx-pose-snap`, `sfx-reflector-flap`, `sfx-shutter-existing`, `sfx-story-chime`, and `sfx-wrench-ratchet`. The shutter ID resolves through the existing camera event alias; the other 13 remain counted no-ops pending their callers/content work.

Follow-ups remain: port host.audio wiring in `js/v2/integration/jobs.js`, the crane loops that are only stopped and never started, transport cues marked `existing: false` (content decision needed), and food `sfx-mg-*` cues. No listening-quality claim is made. The owner will judge the procedural sounds by ear.

## Provides and scope

The new test asserts every requested Provides expression and exercises its behavior: exported version, function port, recipes, aliases, and the service `ports.sfx ??` default. Frozen recipe/alias behavior and real mount forwarding are covered. The SENS1 port-index pin remains `634dd539a73983f5c3f47ce3f73cca4b6142463ce37b8290741566aec3e6a292`; the sensitive-site regression passes. Admission log markers are owned by the trusted dependency gate and were not synthesized.

Only the four WRITE_SET files changed: `js/audio/job_sfx.js`, `js/jobs4/service/index.js`, `tests/audio/nx219_job_sfx.test.mjs`, and this report. Scope evidence includes the diff/stat against the pinned base, untracked-file inventory, preserved source hashes, whitespace check, and report-copy equality. Port files, integration host, audio facade/catalog, board sound, content, assets, KNOWLEDGE and policy baselines remain unedited. Code commit uses the required Vietnamese message and `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>` trailer on the original branch.

## NX219 (2026-11-12)

Optional sound calls need a default port at the guarded dispatcher boundary; a recipe table alone leaves production silent. A callable function with play/cue/stop methods also accommodates the deferred welding host contract. Keep context creation and noise draws inside playback, while each mount owns cleanup through its existing frame. For a meaningful failing-first market test, mute feedback only in the test task so a scale source assertion cannot pass through an unrelated feedback cue. Preload existing scene dependencies before rejecting world RNG calls, and retain a guarded missing-module import so a base snapshot fails at the sound assertion. Compare host failures against the pinned base without editing protected files or dependency policy.

STATUS: NO-GO: required selector execution conflicts with the no-browser instruction and awaits clarification
