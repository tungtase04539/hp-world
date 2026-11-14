# RGCLEAN3fFU — native Mac verification

The requested NX126 boot, T1/T3 full-world browser-cache cases and original NX87 permission cases now pass. The hospital title is correct in native Metal day/night frames. No runtime defect was proved, so this follow-up changes only this report.

Cache parity has a precise limit: the final T1 cache is identical, and replaying the same actual full-world T3 requests produces identical complete payloads and cache keys. Unsynchronized live T3 snapshots still differ in resident keys and request IDs. Those differences are retained below; they are not presented as zero diff or waived as identical base/env failures.

## Revisions, scope and environment

| Role | Revision |
|---|---|
| Pinned dispatch / post-merge comparison | `fcef17a81737113837ffee18dbef25f193bde3a8` |
| Before RGCLEAN3f merge: dispatch first parent | `6d4b06d866d2c420e79af5e737404a4d276d5049` |
| Own branch | `mac/RGCLEAN3fFU` |

The dispatch commit is the RGCLEAN3f merge. All references to the post-merge base use its pinned SHA, never the stale local `noibo` ref. Disposable comparison worktrees are `E/premerge` and `E/postmerge`; W is `/Users/macstudio/hp-world-work/macq/wt/RGCLEAN3fFU`, and E is `/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3fFU`. Verification ran on 2026-11-15 local time, macOS arm64, Node 24.22.2, 30 logical CPUs. `admission.json` records admission.

Preconditions hold: `js/lm/bvviettiep.js:12` registers `content/v2/ui/hospital_labels.json` with `contentTable`, line 123 uses `uiUpper(contentText(HOSPITAL_LABELS, 'title', 'vi'))`, and `tests/pages/rgclean3f_slice.test.mjs` exists. Read `CLAUDE.md`, relevant `KNOWLEDGE.md` entries (CIFIX30 and RGCLEAN3a worker JSON/cache rules), the attached primer and TEXT_RULE. Historical `docs/RGCLEAN3f_REPORT.md` is preserved.

Only `docs/RGCLEAN3fFU_REPORT.md` is committed. All new verification helpers, regression tests, captures and logs live in E. No repository source, test assertion, census or asset change was needed. Dependencies were preinstalled; horizon inputs came from local pinned Git objects, with no install or network fetch. No child agents, push, deploy, release, server restart or shared-port cleanup occurred.

## NX126 and regression controls

| Check | Result | Evidence in E |
|---|---|---|
| `node tests/lm/nx126_bvviettiep.test.mjs --boot-smoke --out E/nx126-boot-smoke` | T3 and T1 pass; ready 1587 / 455 ms; fallback false and published true | `nx126-boot-smoke.log`, `nx126-boot-smoke/browser-summary.json` |
| Original NX126 file, plain `node --test` and with `--import ./tests/net/register.mjs` | 5/5 in each mode | `nx126-plain.log`, `nx126-preloaded.log` |
| Existing RGCLEAN3f slice, plain and preloaded | 8/8 in each mode | `slice-plain.log`, `slice-preloaded.log` |
| Slice using pre-merge hospital source | 6 pass / 2 intentional failures | `slice-premerge-source-red.log` |
| New evidence-only regression on pre-merge revision | 1 pass / 1 intentional failure: hospital JSON missing from actual worker import graph | `new-regression-premerge-plain.log` |
| New regression on dispatch, plain and preloaded | 2/2 in each mode | `new-regression-postmerge-plain.log`, `new-regression-postmerge-preloaded.log` |

The new gate is `E/rgclean3ffu_regression.test.mjs`. Its first statement loads the register, and repo imports follow dynamically. It checks the real worker dependency graph and registered bilingual content, then executes the original browser worker smoke and requires T3/T1 publication without fallback, worker errors or queries. The historical red control uses the pre-merge first parent because the required pinned selector base already contains the hospital fix; a fails-on-dispatch claim would be false for this verification-only task.

The registered worker imports the new JSON successfully. Smoke evidence has zero page errors, missing inputs or road queries; logs contain no `[lmproc] worker unavailable`. Full-game Metal capture independently observes two HTTP 200 `application/json` responses for the hospital table. The smoke is worker correctness evidence; native rendering is established separately below.

## Original T1/T3 browser-cache cases

Both original files were run headless, sequentially, on both revisions, without changing their assertions or deadlines:

```text
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb2c_health_world_t1.test.mjs
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb2c_health_world_t3.test.mjs
```

The evidence-only Playwright adapters wrap reload/context-close to inspect actual `hp3d-kitcache` IndexedDB contents. Adapter source snapshots are retained under `E/adapters/`. Both trees use identical complete horizon assets from immutable pin `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`; `complete-horizon-manifest.json` and `cache-complete-resource-links.json` record the files and links. W assets were untouched.

| Original case | Pre-merge | Post-merge | Authoritative evidence |
|---|---|---|---|
| T1 full-world cache | 1/1 pass, 118.64 s | 1/1 pass, 101.03 s | `cache-complete-{premerge,postmerge}-T1.log`, `cache-complete-{premerge,postmerge}/world/T1/health.json` |
| T3 full-world cache | 1/1 pass, 126.13 s | 1/1 pass, 140.01 s | `cache-final-{premerge,postmerge}-T3.log`, `cache-final-{premerge,postmerge}/world/T3/health.json` |

All four cases complete real same-context reloads, report zero cache errors and worker timeouts, and pass their original packet checks. This establishes pass/fail parity for both previously unresolved cases. They use SwiftShader as prescribed by their existing browser harness; they make no native GPU or performance claim.

### Complete live cache diff

Comparison retains every geometry key and request ID. Typed arrays are represented by constructor, length, byte count and SHA-256 of all bytes; complete canonical packets are hashed before compact field summaries. Only packet `workerBuildMs` and metadata `used` timestamps are excluded. Metadata and full key lists are also compared, rather than comparing only geometry-buffer hashes.

| Live snapshot | Key counts before / after | Removed / added keys | Changed common payloads | Metadata diff |
|---|---|---|---|---|
| T1 before reload | 9 / 8 | 1 / 0 | 0 | Row count 9 / 8 |
| T1 before context close | 16 / 16 | 0 / 0 | 0 | None |
| T3 before reload | 8 / 7 | 2 / 1 | 3, each only `/id` | Row count 8 / 7 |
| T3 before context close | 10 / 9 | 2 / 1 | 5, each only `/id` | Row count 10 / 9 |

The T1 early difference is LOD1 cell `1,-6`; its final full key/payload set matches exactly. T3 early removed cells are LOD2 `-1,-5` and `1,-6`, with LOD2 `0,1` added. Final removed cells are LOD2 `-2,-6` and `0,-4`, with LOD2 `0,1` added. Early common-packet IDs differ as 13→16, 19→22 and 16→19. Final common-packet IDs differ as 13→16, 25→11, 19→22, 16→19 and 22→25. No ID is normalized. Full exact keys, values and per-key diffs are in `cache-packets-comparison.json` (T1), `final-packets-comparison.json` (T3) and their named input snapshots.

The expected zero diff is therefore observed in the final T1 capture, but not in those unsynchronized live T3 snapshots. Even the same pre-merge revision varies between live runs: 8→11 keys before reload and 10→13 before close, with 5 / 7 common payloads differing only in `/id`. `cache-scheduling-self-control.json` retains that control without normalization. Health snapshots also retain differing hit/miss counts and streaming frontiers.

### Replay with identical actual world requests

To separate request scheduling from payload generation, `pw_trace.mjs` recorded the original pre-merge full-world T3 case. `cache-trace-premerge-T3.log` passes its unchanged original case. The trace includes actual init/catalog/residency/build/cache messages, not a substitute fixture: `world-trace-before-reload.json` has 34 messages, and `world-trace-before-context-close.json` has 12. Both immutable trace hashes are recorded in `world-protocol-comparison.json`.

`worker_replay_complete.mjs` sends the exact same messages and request IDs sequentially to each revision's real browser module worker and IndexedDB, with the same-origin reload. Captured cache puts use the corresponding newly generated reply from that revision. Both runs pass:

- All **11/11 complete geometry replies match**, retaining IDs and all payload fields except `workerBuildMs`. These build inputs cover **every cache key observed in both original live T3 runs**, including the last build whose put fell outside the recorded boundary.
- Cached geometry is **10/10 keys on both revisions**, before reload and before context close, with **zero key, complete-payload or metadata differences** after the two listed timing exclusions. Both replays have nine second-load cache hits. See `complete-replay-packets-comparison.json` and `worker-replay-complete-{premerge,postmerge}.json`.
- The last captured build has no captured cache put, so that reply is compared independently; the replay does not fabricate the missing put or pretend its cache contains 11 entries. The recorded second-load get for that key misses on both revisions.

Separate real-browser isolated T1/T3 cache checks also pass on both revisions: each has 3/3 identical keys and complete payloads before reload and close, preserving IDs (`isolated-packets-comparison.json`, `cache-isolated-*.log`). These supplement, rather than replace, the original full-world cases.

This proves unchanged geometry/cache results for the same actual inputs and explains why arbitrary streaming checkpoints cannot be claimed identical. It does not turn the differing live snapshots into exact matches. Eleven relevant cache/NX87 source files are byte-identical across the comparison revisions (`unchanged-replay-source-hashes.json`), corroborating the executed controls.

## NX87 nested permission cases

The entire unchanged original file was replayed on each revision:

```text
node --test --test-concurrency=1 --test-reporter=tap tests/nx87_overlap_fixture_contract.test.mjs
```

| Revision | Entire file | `permission contract: E15FU-FOLLOWUP.md` | `permission contract: XB10h1.md` |
|---|---|---|---|
| Pre-merge | 39/39 pass, 16.67 s | Pass | Pass |
| Post-merge | 39/39 pass, 18.63 s | Pass | Pass |

Evidence: `nx87-premerge.log`, `nx87-postmerge.log`, `nx87-case-parity.json`, fixture results under `nx87-{premerge,postmerge}/`. The 30-core host's one-minute loads at invocation were 20.94 / 18.65, ending at 20.80 / 20.09; no one-second `ps` probe failure or supervisor timeout recurred. Neither nested case was skipped, isolated away from its parent fixture loop or weakened.

## Native Metal hospital sign

Captured and visually inspected full-game frames:

- [Tier 3 day, 10:00](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3fFU/hospital-T3-day-Metal.png)
- [Tier 3 night, 21:00](/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3fFU/hospital-T3-night-Metal.png)

Both visibly read **BỆNH VIỆN HỮU NGHỊ VIỆT TIỆP**, including accents, and the title fits between the crosses. Existing gate pillars partially occlude the outer crosses; the title has no clipping. The frames preserve the actual scene, sign texture and materials.

`metal_shot.mjs` acquires the shared `gpulock`, launches headless Chrome 157.0.8103.51 with ANGLE Metal, and verifies `__hp.tier=3` and renderer **ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**. Full-game worker fallback is false; readiness was 8279 ms. No SwiftShader/D3D11 result is used for this native claim. No page/shader/context-loss or missing-input errors were recorded.

Night state changes 0→1 and the real sign material emissive intensity changes 0→0.95. Both map and emissive image pixels hash to `08e3406eaaeb61681cd7bf1f89efc15449bc540b45aa499481835a3318387cea` in both shots. Hydration creates distinct texture objects for the two slots, so object identity is not asserted. Evidence: `metal-shot.json`, `hospital-metal-rerun.log` and the frame files.

## Required regression selector

Executed from W with a **5400-second outer timeout**:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcef17a81737113837ffee18dbef25f193bde3a8 --run --no-cache --concurrency 1 --test-timeout 180000
```

```text
TEST_SELECT_INFO base=fcef17a81737113837ffee18dbef25f193bde3a8 changed=1 selected=48/1836 full=no graph_ms=1830 parsed=5277 reparsed=5277
TEST_SELECT pass=776 fail=5 files=47 ms=682617 skip=8
```

The selector waited 54.154 s for a Mac test slot, completed without timeout, and exited 1 for the five failures below. All five were replayed on the clean pinned dispatch comparison tree and matched their original assertion payloads. `selector-base-failure-parity.json` records the comparisons; the exact 29-row diagnostics array is retained. No full suite was run. `SELECTOR_FULL_SKIPPED`: N/A, selection was `full=no`.

| Failure location | Same result on pinned dispatch | Classification |
|---|---|---|
| `tests/pages/build_pages.test.mjs:178` | 29 source-context diagnostics, expected `[]` | Base/pre-existing |
| `tests/pages/build_pages.test.mjs:472` | Exit 1, expected 2; same refusal diagnostics | Base/pre-existing |
| `tests/pages/rgclean3c_slice.test.mjs:203` | Census actual 29, expected 36 | Base/pre-existing |
| `tests/tools/tsport_test_select.test.mjs:154` | Fixture expects `job=-`; inherited Mac job tag is `job=RGCLEAN3fFU` | Base/env |
| `tests/tools/tsport_test_select.test.mjs:171` | `TypeError: Cannot read properties of null (reading 'slot')` from the same tag-dependent log parse | Base/env |

Pages baseline replay: 37 pass / 3 fail. tsport baseline replay: 14 pass / 2 fail. Logs: `selector-base-pages-replay.log`, `selector-base-tsport-replay.log`. Only the tsport comparison substitutes named UTC, process PID, wait_ms and held_ms values; the actual job tag is retained. Cache request IDs are never included in those substitutions.

The selector also emitted its existing Darwin quarantine line:

```text
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

This quarantine is not a test pass. Linux merge CI owns its rerun. The five proven baseline failures are not new hospital regressions and were not edited to make this report green.

## Retained failed attempts and reproducibility

Initial full-world cache attempts lacked complete horizon inputs. Both E-only trees were hydrated identically from the local immutable asset pin before the authoritative passes. The initial T3 full-packet dump also exceeded original reload/profile-close budgets because capture serialization was too costly; raw failed logs and snapshots remain. The fast adapter hashes all typed-array bytes in-browser and preserves complete packet hashes, avoiding that overhead without changing test assertions or deadlines.

The first Metal helper incorrectly asserted shared texture-object identity after worker hydration; `metal-shot-initial.json`, `metal_shot-initial.mjs` and its log are preserved. The corrected helper checks actual map/emissive pixels instead. The first protocol-replay helper hit an HTTP error because it sent headers before reading an absent static file; the corrected E-only helper reads first. Its failed log is retained as `worker-replay-premerge.log`. Neither harness issue proved a runtime defect.

Commands, cwd, limits, durations, host load and exits are retained in top-level `*.command.json`; capture labels/adapters and environment plans are retained alongside their helpers and health artifacts. Long tests use the owned bounded runner. No timeout cleanup signal was needed. Ephemeral ports and E-owned temporary files were used. `final-state.json` records the final report commit, report-copy equality and frame hashes. `accept-check.json` records the post-commit report check with `--no-tests`; the completed selector and paired replays above supply test evidence without repeating them or running a full suite.

## Test oracles updated

None. No existing assertion or expectation was changed.

## Incidental

None.

## Acceptance

GO for this verification follow-up: all requested original cases pass on both revisions, real worker JSON boot and native Metal text are verified, and complete cache/geometry equality is proved with preserved IDs for identical actual inputs. The live T3 checkpoint differences remain explicitly recorded; this is not a claim that the original unsynchronized cache snapshots have zero diff. No runtime change is proposed.

STATUS: GO
