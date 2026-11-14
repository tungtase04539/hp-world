# TXP2bFU report

Base: `d37cee6b4fdee34ef6ce6080aab8b7e8812c2869`. Branch: `mac/TXP2bFU`. Code commit: `e48948fd36c0093c541862fbb20cc2289c00a6d8`. Evidence directory (E): `/Users/macstudio/hp-world-work/jobs-out/TXP2bFU`.

The four GLYPHS source-context findings are removed. The requested whole-file zero-error gate is still blocked by three existing effect-word findings in `drawEffectWord`/`wordTexture`, which the specification assigns to RG4c. The new strict census assertion remains enabled and refuses those findings; this is not a nonblocking follow-up.

All five file-content preconditions passed before edits. `CLAUDE.md` and the relevant `KNOWLEDGE.md` guidance were read. The supplied MAC_ATTACH residual census was inspected as read-only historical input.

## Implementation

- Added `han` fields for all fourteen piece keys in `content/act3d/xiangqi_labels.json`. The seven Vietnamese/English name records retain their exact values and order.
- `drawXiangqiFace` now obtains Han glyphs from the registered table and draws both stroke and fill through `drawUiText`. `GLYPHS` remains only as the wood-grain RNG seed. The exact `TypeError('xiangqi_piece')` guard remains.
- The existing UiText API accepts only `vi`/`en` language flags. Accordingly, the implementation selects the Han leaf with `contentText(T, [opts.piece, 'han'])`; a third language argument of `'han'` would throw `ui_text_lang`. No shared API or gate tool was changed.
- Added a strict planBuild census assertion and equality coverage for all fourteen GLYPHS values. Extended face checks across Han/Vietnamese and day/night, including unchanged canvas argument counts and invalid-piece error messages.
- Replaced the stale session-alias regex (which required `this.setAgeGroup`) with a behavioral assertion that the real alias forwards the argument and return value to the canonical API. The pinned base already uses `api.setAgeGroup`; runtime session code is unchanged.
- `tests/hud.test.mjs` required no changes. Activities tabs, Board host API v1 and fishing/kite code are untouched.

## Source-context and brand gates

The new regression ran on the pinned base before product edits: two failures, zero skips. The base texture census contained seven findings: four computed-member glyph findings plus three unresolved-word findings. A second census ran directly against the committed candidate: global source-context findings decrease **50 → 46**, with **zero additions** and exactly the four glyph removals. Texture findings decrease **7 → 3**. Evidence: `E/evidence/committed-plan-census.json`. Exactly the same three unresolved-word findings remain:

- `js/act3d/textures.js:130:105` — `drawEffectWord` fill.
- `js/act3d/textures.js:178:466` — `wordTexture` banner fill.
- `js/act3d/textures.js:177:55` — forwarding into `drawEffectWord`.

Evidence: `E/evidence/base-regression.log`, `source-context-delta.json`, and the required/pages test logs. The new fourteen-key equality regression passes on the candidate. Both the strict whole-file census assertion and the existing texture `checkContent(releaseText(...))` assertion still fail on the three RG4c findings. They are not classified as Mac environment failures.

`timeout 300 node tools/ci_brand_grep.mjs --root . --json`: exit 0, zero hits. Evidence: `E/evidence/ci-brand-grep.json`.

## Native pixel parity

Real headless Chromium `157.0.8103.51`, under gpulock, reported `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Bundled Han and Vietnamese fonts were explicitly loaded before drawing. Tier 2 canvases are 1024×1024. All four whole dataURLs are byte-identical to both the pinned base and historical merged TXP2b `1820a68ca76ebcc83b66f92a714d7eb6b00a551d`:

| Labels | Lighting | DataURL characters | Both references |
| --- | --- | ---: | --- |
| han | day | 915234 | identical |
| han | night | 916390 | identical |
| viet | day | 901666 | identical |
| viet | night | 901098 | identical |

Native Mac lengths differ from the review's reported lengths; the proof here compares complete dataURLs directly against both revisions in the same browser. All six served font files also match both reference commits byte for byte (`font-provenance.json`), and all thirteen candidate files served to the parity probe match code commit `e48948fd3` (`artifact-identity.json`). Raw dataURLs, PNGs, per-row SHA-256 values, served-source hashes and renderer metadata are retained in `E/evidence/pixel-parity.*`, `pinned-*`, `historical-*`, and `candidate-*`.

The named E9/J13 regression files ran together through `E/evidence/face-regressions.mjs` with a GPU lease and the browser GPU option: **18 passed, 0 failed, 0 skipped**. This includes the real-font E9 browser raster test. Evidence: `E/evidence/face-regressions.log`.

## Required plain/preload runs

Both required invocations were executed against the committed code with 1800-second timeouts, once with plain `node --test --test-concurrency=1` and once with `node --import ./tests/net/register.mjs --test --test-concurrency=1`, for all six named files.

| File | Plain | Preload |
| --- | --- | --- |
| `tests/hud.test.mjs` | 7 pass | 7 pass |
| `tests/nq/nq13_integration.test.mjs` | 20 pass | 20 pass |
| `tests/nq/nq15_sync.test.mjs` | 29 pass | 29 pass |
| `tests/nq/nqsyncoff.test.mjs` | 6 pass | 6 pass |
| `tests/nq/cifix68_sync_boot.test.mjs` | 1 pass | 1 pass |
| `tests/pages/txp2b_rewrites.test.mjs` after alias correction | 11 pass / 2 fail | 11 pass / 2 fail |

Each final combined run records **76 tests: 74 passed, 2 failed, 0 skipped**. The two failures are the strict texture-policy assertions described above. The clone timeout and missing-esbuild problems did not occur here: preinstalled esbuild was used, clones completed within the harness deadline, and planBuild executed.

All three formerly unverified NQ13 cases pass in both modes: default-off main bootstrap, manifest shipping NQ code, and released NQ module provenance/imports. Evidence: `E/evidence/required-plain-committed.log` and `required-preload-committed.log`. The original alias regex also fails independently on the untouched pinned base (`base-alias-assertion.log`); the replacement checks the actual forwarding behavior.

## Selected regressions

Command: `TMPDIR=/Users/macstudio/hp-world-work/jobs-out/TXP2bFU/tmp timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d37cee6b4fdee34ef6ce6080aab8b7e8812c2869 --run`.

Selector: 431/1762 files selected, full=no; 430 executed after the Mac quarantine exclusion. The shared-slot wait completed after 178529 ms. Exit 1. Exact summary:

```text
TEST_SELECT pass=4198 fail=23 files=430 ms=3546680 skip=21
```

The final four-file selection (including this report) matches the original three-file selection exactly: no added or removed tests. No full suite was run. `tests/fix2fu_watchdog.test.mjs` has the selector's `TEST_SELECT_DARWIN_SKIP` line because its Linux `/proc` watchdog leaks on macOS; this is base/env and Linux CI reruns it. The selected existing E9 real-font browser raster test also passed headlessly; no selected browser checks were dropped by this job.

All **21** failures outside the TXP2bFU harness reproduce in the isolated pinned base with matching diagnostics/failure modes. The two remaining failures are the deliverable's strict texture assertions, caused by the three RG4c findings. Full evidence: `E/evidence/test-select-run.log` and `base-env-comparison.json`.

| Base/env file | Failures | Matching base condition |
| --- | ---: | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Linux `prctl` symbol absent on Darwin |
| `tests/v2/i1e_activation.test.mjs` | 1 | `/proc` unavailable |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | Linux-only NX75 supervisor |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Linux supervisor / startup hold |
| `tests/tools/tsport_test_select.test.mjs` | 2 | Inherited Mac job identity / slot-fixture assumptions |
| `tests/pages/build_pages.test.mjs` | 2 | Pre-existing committed-HEAD release refusals; stub dry-run exits 1 |
| `tests/pages/glb_parts.test.mjs` | 1 | Same pre-existing committed-HEAD release refusals |
| `server/test/i1a_economy.test.js` | 1 | Missing Linux `/work` path |
| `server/test/i1e_internal.test.js` | 1 | Missing `/proc/self/task/PID/children` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | Minimized replay verification fails; clean run hits `child-rss-ceiling` at `resource-baseline` |

The three HEAD-based release tests ran before the code commit, so they inspect the pinned dispatch HEAD in both runs. The separate committed-candidate plan census proves four removals and zero additions. The deploy-policy test uses `stub_wrangler` with `--dry-run`; no real Wrangler or deployment was invoked. The NX140 clean-run base reproduction has the same failure, case, zero fault counters, child exit 1 and no timeout; measured resource trace values are retained in the raw logs rather than treated as deterministic bytes.

Base logs: `base-nx86.log`, `base-i1e-smoke.log`, `base-nx07.log`, `base-nx75.log`, `base-tsport.log`, `base-pages.log`, `base-server-i1.log`, `base-server-nx140.log`. The TS-port reproduction preserves the selector's inherited `HPW_TEST_SEM_HELD=1` context.

The old I1e `/proc` failure leaves timers/children running on Mac. Only four observed fixture descendants from this session were sent SIGTERM after fresh ancestry, task-log ownership and cwd checks; the selector itself continued normally. The recorded audit is `E/evidence/i1e-owned-cleanup.json`.

## API census and scope

`git grep -n -E '\.nqBoard\b|nqBoard\(' -- js tests`: empty, exit 1. `git grep -n 'banner(\|setAgeBand(' -- js`: only `js/ui.js:51` and `js/net/session.js:396`, the alias definitions; no legacy callers remain. Evidence: `E/evidence/nqBoard-census.txt` and `aliases-census.txt`.

Write set used: `js/act3d/textures.js`, `content/act3d/xiangqi_labels.json`, `tests/pages/txp2b_rewrites.test.mjs`, `docs/TXP2bFU_REPORT.md`. Incidental: none.

No gate tools, shared UiText code, host APIs or activity copy were edited. No installs, external network fetches, pushes, deployments, live-server restarts or child agents were used. Local browser fixtures use ephemeral loopback ports and task-owned temporary paths.

STATUS: NO-GO: three RG4c effect-word source-context findings still block the required zero-error textures.js gate
