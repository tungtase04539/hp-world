# RGCLEAN3aFU verification report

Worker JSON repair verified in real Chromium and on Apple Metal. One additional defect was proved and repaired: the frozen OFF-graph worker-source pin still referenced the bytes before the MIME repair. Strict cold-checkpoint cache equality remains unverified: pre-merge parent 13 keys versus candidate 11. All 11 common cold payloads and all 33 warm payloads match exactly after excluding only `workerBuildMs`.

## Identity and scope

- Worktree/branch: `/Users/macstudio/hp-world-work/macq/wt/RGCLEAN3aFU`, `mac/RGCLEAN3aFU`.
- Pinned dispatch/diff base: `a5ae80c2c46e0183054456b7cfeb8980614c297b`.
- Pre-merge first parent for task 3/5: `543575cd42376640ff2a4e1f3ffad3c11b5cb80b` (not the stale local noibo ref).
- Pre-MIME-fix negative control: `4e7ea77f0b604e6d61c9d865f413eb1c3a9e9ec2` = parent of review fix `b57e4faab`.
- Evidence root E: `/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3aFU`; filenames below are relative to `E/evidence`.
- Both supplied preconditions hold verbatim: JSON Blob MIME branch in `moduleURL()` and attributed landmark-label JSON import in `kit.js` (`intake.json`). Runtime/game source is unchanged by this follow-up.
- Read CLAUDE.md, relevant KNOWLEDGE.md, previous RGCLEAN3a report, and attached TXP1 TEXT_RULE. No agents, installs, fetches, push, deployment, restart, credentials or auth-home access.

## Test-proved minimal repair

`tools/qa/i1_offgraph.mjs:35` changes only the SHA-256 pin for `js/lm/idle_build.js`:

- Before: `da85492bbf0adfe27b4eb9236ca4c0a036b4f96a0b4d7f75d56f432143e42dcb`.
- After: `9a141ad670310d328546269e8be04afdce936bcfd217b5743b7161c567de67c7`.

The review's single JSON MIME line invalidated two source-pinned finite import exceptions, causing conservative reachability of all JS and failures in G3a/G3c/G4D/NX21/NQ13. Pre-merge G3a/G3c/G4D pass 10/10; dispatch fails three cases (`premerge-isolation.log`, `candidate-isolation-before.log`). Parsed import kinds/specifiers/expressions are identical to the parent. After the pin update, unknown edges = 0, frozen exceptions = 4, failed guards = 0. Targets, guards and unknown-import handling are unchanged (`source-pin-audit.json`).

New persistent regression `tests/v2/rgclean3afu_offgraph.test.mjs` self-loads register as its first statement and imports modules dynamically. It checks real default reachability and injects an unreviewed worker import to require conservative rejection. On unchanged dispatch code: 1 pass /1 fail (`new-regression-pinned-red.log`). After repair: 2/2 plain and 2/2 preload; combined plain G3a/G3c/G4D/regression: 12/12 (`offgraph-green-{plain,preload}.log`). No skips or weakened assertions.

The E-only `worker-json-regression.test.mjs` separately initializes the real JSON-dependent module-worker graph. Candidate: 1/1 plain and 1/1 preload. Exact historical pre-fix loader bytes with current attributed JSON dependency: expected failure importing a Blob module (`worker-json-{current-final,preload,prefix-final}.log`, `worker-json-{candidate,prefix}.json`). The initial probe incorrectly required three worker fonts; that unrelated assumption was removed from this E-only test. Its final positive/negative runs are preserved separately from the initial attempt.

## Browser and real GPU verification

| Requested check | Result | Evidence |
| --- | --- | --- |
| Exact NX126 `--boot-smoke` command | PASS, T3 and T1 `fallback:false`; workerMs 104.7 /20.0 ms | `nx126-boot-smoke.log`, `nx126-smoke/` |
| Whole NX126 file | PASS, 5/5 including real registered worker and both tier probes | `test-select-run.log` |
| LTSTADEXT real module-worker/cold-warm replay | PASS, T1/T3 cold misses and warm hits, matching atlases/geometry, 5 calls; 3,577 /14,899 tris | `test-select-run.log`, `LTSTADEXT_WORKER` line |
| Full-quality game, actual T3, hardware Metal | PASS, 30 main-scene renders after Start; MSAA 4; all 16 landmarks have positive workerMs (8.3–44.5 ms), fallback false, complete true, no worker-unavailable line, zero page errors | `native-game/{summary,console}.json`, `native-game/T3-metal.png`, `native-game.log` |

GPU identity: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Browser is headless system Chrome; one shared Apple GPU lease via `tools/qa/gpulock.mjs`. Recorded launch arguments contain Metal and no D3D11/SwiftShader. The NX126/E-only worker smoke uses real Chromium with SwiftShader only for functional worker admission; it is not GPU evidence.

The game has eight distinct missing local asset paths (actors, statue, horizon and ambience), absent from BOTH candidate and parent (`native-asset-parity.json`). These resource failures are base/env, not a zero-resource-error claim. The Metal screenshot was inspected and shows the running game. No FPS or physical-phone performance certification is claimed.

## T3 cache comparison

The earlier 11-key checkpoint is `hp3d-kitcache`, not the actual landmark DB `hp3d-lmcache`. Candidate's landmark DB contains 16 geometry packets and its worker completes. The pre-merge full game also falls back: its older loader encounters the existing `js/lm/nhahat.js -> js/opera_banners.js -> content/v2/ui/opera_banners.json` dependency. The repair handles that JSON path as well as the new kit labels.

Use the COMPLETE detached parent checkout in `E/premerge`; HTTP serves parent sources, including worker fetches. A Playwright-only source overlay proved insufficient for worker-owned fetches and is explicitly excluded from baseline evidence. Both valid captures use the existing health traversal/readiness, one origin per version, T3/Metal, real workers and IndexedDB. The comparison retains packet request IDs, full scalar/object/array payloads, and typed-buffer constructor/length/SHA-256; only `workerBuildMs` is omitted. Cache access timestamps are not geometry payloads.

| Checkpoint | Parent keys | Candidate keys | Common exact payloads | Exact complete set |
| --- | ---: | ---: | ---: | --- |
| Cold, after six actual scene renders at the selected post-Start cell | 13 | 11 | 11/11 | NO |
| Same-origin reload, warm | 33 | 33 | 33/33 | YES |

Cold parent-only keys (both LOD2, profile T3):

- Cell `-2,-5`, full-key SHA-256 `a93c108f3e021b9af17ca05b88d29c19cbf94367e4acc94ccc0079190e26fcfe`.
- Cell `1,-4`, full-key SHA-256 `a63f1ce2e84c0219b44801ef7fc66addea0e8fde9cc9abb48828a8d5d2c08ad7`.

Candidate-only keys: none. Common cold and warm packet deltas: none, INCLUDING request IDs. The originally missing `-2,-6` and `0,-4` LOD2 packets are present in the candidate. This proves matching observed geometry payloads and complete warm-set parity; it does not establish the requested identical eleven-key cold checkpoint. No cache policy, queue, request ID, stored packet or source is changed to force equality.

Full keys/payload fingerprints and comparisons: `native-candidate/cache-{first,second}.json`, `native-premerge/cache-{first,second}.json`, `cache-parity.json`, `cache-parity.log`, `compare-cache.py` in E. The capture observer's work exceeds the unchanged helper's 5-second profile-close deadline, so its `healthPass:false` is retained; those wrapper runs are observations, not passing unmodified health gates. Independent full-quality Metal game gate above passes.

Excluded attempts retained: `native-premerge-incomplete/` omitted the renamed sampler JSON; `native-premerge-route-invalid/` mixed worker-fetch source versions through Playwright routing. They are not base controls. The valid parent run is `native-premerge-tree.log` and `native-premerge/` with `sourceRoot:E/premerge`.

## Release text and historical exceptions

Preinstalled esbuild/Playwright were available; no package install was needed. All requested `tests/pages/*rg4*`, CIFIX76/78 and REL2 tests pass in the initial selected run. NQ13 initially fails solely because of the stale worker pin; after repair all 20 integration cases pass in the final selector, including its real OFF-graph consumer. The pre-merge parent runs the named text/NQ13 group once: 121/121, zero skips (`premerge-release-text.log`). No requested release-text/NQ13 failure remains. M2L2 registry fixture replay passes (`m2l2-registry.log`, `m2l2/lm_check.json`).

## Test oracles updated

The owner requires recording these ALREADY MERGED edits outside the original WRITE_SET under the orchestrator exception of **2026-11-14**:

- `tests/a11y/nx133_label_scale.test.mjs`: registered UiText input calls and first-register/module setup; scale/repaint/disposal assertions retained.
- `tests/pages/rel2_release_blockers.test.mjs`: reviewed Q2 inputs/expected allowlist vector for the four authorized phrases; frozen restored-list SHA and rejection checks retained.
- `tests/e10_hermetic_census.test.mjs:29`: immutable-dispatch fixture registry row.
- `tests/lm/fixtures/m2l2/lmcheck.mjs:24`: registered content JSON fixture copies.

These are input/fixture registration adaptations; no assertion was weakened. Their original before/after account is in `docs/RGCLEAN3a_REPORT.md`. This follow-up edits NONE of those four files and changes no existing assertion. The only QA implementation edit is the source pin at `tools/qa/i1_offgraph.mjs:35`, supported by the demonstrated defect and import audit above.

## Regression selector

All selector commands use a 6,600-second timeout (at least 90 minutes). No full suite was run. Neither selection requests FULL; SELECTOR_FULL_SKIPPED is not applicable. Existing selected browser cases run headless as selected.

Adding the report selects one additional leaf, `tests/v2/nx48_asset_manifest.test.mjs`; it passes separately, 54/54 with zero skips (`final-report-preview.log`, `final-report-extra-nx48.log`). The final four-file preview selects 83/1,818 files; the main run below covers the earlier 82-file selection, minus the existing Darwin quarantine, and this separate leaf completes the report delta.

The initial exact pinned-base invocation has no changes and returns `TEST_SELECT pass=0 fail=0 files=0 ms=0` (`pinned-diff-selector.log`). The named-regression/dependency expansion selects 82 of 1,817 files, then applies the native Darwin quarantine. Its literal result is:

```text
TEST_SELECT pass=1056 fail=62 files=81 ms=456601 skip=18
```

Evidence: `selector-files.txt`, `selector-preview.log`, `test-select-run.log`. Initial slot wait 208,576 ms is recorded and is not a failure. The initial 62 include the pin-related isolation/NQ13 failures addressed by this follow-up; raw results are retained.

Final pinned-base command (source pin, new regression and KNOWLEDGE; report-only leaf covered separately above):

```sh
python3 E/run.py 6600 final-selector python3 E/with-guard.py node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a5ae80c2c46e0183054456b7cfeb8980614c297b --run --no-cache --concurrency 2 --test-timeout 240000
```

```text
TEST_SELECT pass=1045 fail=14 files=81 ms=750253 skip=18
```

Evidence: `final-selector.log`, `final-selector.command.json`. Exit 1; elapsed wall time 1,952.229 s includes the 1,200,008 ms shared-slot wait and normal fail-open overflow. No timeout. All 14 failures are controlled base/env or inherited failures, across six files: E10 (1), NX86 (4), existing build-pages cases (2), I1e `/proc` cleanup (1), NX07 (2), NX75 (4). There are no new failures. All repaired G3a/G3c/G4D/NX21/NQ13 consumers and both new regression cases pass. The final other/server groups have zero failures. `final-failure-inventory.json` maps the six files to their parent controls.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the primer's existing native /proc quarantine, base/env; laptop CI reruns Linux. No new quarantine/skip was added.

## Baseline controls and limits

- E10/CIFIX73/CIFIX84/NX20/NX225: same existing unregistered external-input findings for `tests/gfx_gfx2fixa_draw.test.mjs` and `tests/nqo/nqocq3_quality.test.mjs`; pre-merge control reproduces them. NX20's separate G5b native float difference is also reproduced (about 2e-16).
- LTSTADEXT full-file default-mode tests: inherited stand count 7 versus 4, both tiers, reproduces on parent. The specifically requested real worker/cold-warm replay passes.
- NX86: same missing Linux `prctl` symbol on parent, base/env.
- NX07/NX75: same unsupported Darwin /Linux supervisor paths on parent; 3 pass /6 fail (`premerge-linux-v2.log`).
- I1e `/proc` case: same `ENOENT scandir /proc` on parent (`premerge-i1e-proc.log`). Its owned fixture guard preserves the error and records verified PID ancestry/start identity/cwd before signalling this session's two timer descendants; no name/group/port kill.
- Existing committed-build release gates are not a claim of a successful release build. Parent/current preserve their inherited residual text findings; build-case controls are retained separately. Both existing build cases fail on the parent as well (`premerge-build-page-cases.log`: 1 pass /2 fail). Parent/current plan findings are 44/37, reflecting the already merged six text removals plus sampler move; these arrays are NOT claimed identical. The dry-run test uses `stub_wrangler.mjs` only; no real Wrangler/login/deploy is run (`release-case-comparison.json`).

Root controls: `premerge-root-controls-final.log` = 34 pass /14 fail, matching initial root failures. No unrelated assertion, release classifier, page builder or text checker was modified. A malformed first root-control shell invocation is excluded; the corrected bounded explicit-file command above is the control.

## Incidental and cleanup

No incidental census/registry/count edits. No production JS, content, assets, manifest, flag, UI text helper, source classifier or release builder change. KNOWLEDGE receives the source-pin lesson; report and the new test are the other owned files.

`with-guard.py` appends an E-only preload only for selected I1e process cleanup. It arms only for that test file and preserves its original macOS failure. It verifies current ancestry, PID start identity and cwd under this worktree/E immediately before each exact SIGTERM; receipts are `owned-fixture-guard-*.json`. Browser contexts and ephemeral loopback servers close through their own APIs; GPU leases release. No other job's process, shared port, lease or temp files were removed.

Final scope/syntax/whitespace checks pass; all nine protected runtime, text-tool and historical-exception files remain byte-identical to the pinned dispatch base. Both report copies are identical and have the required final status line (`final-validation.json`). The four owned files are the one-pin QA repair, the new regression, KNOWLEDGE and this report. Updated source/evidence hashes are in `evidence-hashes.json`; commit identity and final worktree status are in `final-git-state.json`. No push or deployment.

STATUS: NO-GO: strict cold T3 cache-key equality remains unverified (parent 13, candidate 11); common and warm payloads match.
