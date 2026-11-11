# NX121 — Native WebKit profile and memory matrix

The collector and its pure regression tests are implemented. Native acceptance is **NO-GO**: system Safari rejected session creation throughout a bounded 20-minute retry because it remained paired with an unowned WebDriver session. No native fixtures, profile routes, drive samples, screenshots, frame timings, or memory measurements were obtained. Zero collected errors must not be interpreted as a clean game run.

Dispatch base and all diff targets: `786ed481ea842c8ca14ea1290909c1f0adc53393`. Runner branch: `mac/NYDc`. The historical attachment snapshot `ad37da55eb9216e1214e1d3bed643e2f106bee81` was not used as the base. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NYDc/evidence/`.

**Implemented behavior**

- `tools/qa/mac/webkit_matrix.mjs` is import-safe and accepts `--out`. `collectWebKitErrors(events)` preserves distinct events and combines only matching explicit event IDs, retaining all observer records. Repeated throws/logs of the same Error object receive distinct occurrence IDs. The inline overlay runs immediately after `<head>` and observes window errors, unhandled rejections, console errors, Worker errors/error replies, shader compilation/linking failures, and shader diagnostics.
- One successful native Safari session is intended to contain both fixtures and all nine game cases. The in-tool `safari.lock` uses atomic mkdir, PID/token ownership, tracked driver PIDs, a serialized dead-owner reaper with a token re-read, and a maximum 20-minute lock wait. Missing/unknown ownership is never reclaimed by age. Cleanup attempts DELETE only for the allocated owned session, stops its own driver, and releases matching ownership in finally/exit cleanup. It never quits global Safari.
- The tool validates the local pinned asset commit and its assets-storage ancestry. Publication streams only `assets/` and `assets_lite/` through a unique sibling temporary directory, serializes publication, and atomically publishes an SHA-matching `.complete` cache. The loopback server prefers worktree files, falls back only for the two asset directories, enforces containment/MIME/no-store, and writes timestamped access status records. No asset export, download, pin change, or package installation was needed here: a matching complete cache was reused.
- Each boot clears its owned loopback storage and uses fixed 1280×720 viewport, native DPR, seed, time and weather. Appearance selection and Start precede hidden-title/frame-context/enabled-v2 readiness. Actual geometry tier and effective core profile are checked before timing. LITE disables core explicitly and never calls its absent pipeline.
- The source guard permits a descendant commit containing only the three owned files, so committed tooling remains runnable while every measured source stays at the dispatch base. Any other changed or untracked source is refused.
- Frame timestamps come from `gamehooks.on('frame')` and `performance.now()`, after the game limiter. The existing `__hp.gfx.stats` supplies the cross-check; its cap callback reads `pipeline.describe().frameCap`, with the existing non-battery 60 default and a core-disabled reason for LITE. C1–C7 walk cameras come from `resolveRoute()`, with equal 180/7-second dwells while retaining 10:00/clear. Drives use the official motorbike action and a resolved street segment; mounting precedes t=0.
- Samples include source/tier/GPU, machine/browser, configuration, effective profile/scale/cap, position, renderer counters/programs, errors, screenshot, and sibling lease observations. The inherited slot is excluded; missing/unreadable sibling ownership is unknown. Contended frame measurements get one sequential rerun with both traces retained. An invalid verdict cannot publish an uncontended performance claim.
- Safari heap is always `heapBytes:null` with its capability reason. Separately labelled WebContent `ps -o rss= -p <pid>` values are KiB/RSS, include provenance/null reasons, and explicitly lack exact page-to-PID attribution. They are neither JS heap nor GPU memory. Capture buffers and output have explicit bounds, reserving space for review and cleanup evidence.

**Native attempt and limitations**

Host metadata: native arm64 macOS `27.2.0`, hardware label `Apple M5 Ultra`. Browser version and renderer for this matrix are **UNMEASURED** because no WebDriver session was allocated. Any runner Chromium GPU preflight is separate infrastructure evidence and does not certify this WebKit matrix. No phone measurements or uncontended performance claims are made.

Pinned asset commit: `0120be106238e95d8db230ce960061a1defa15ec`, confirmed locally and in `refs/heads/assets-storage` history. Cache: `/Users/macstudio/hp-world-work/macq/asset-cache/0120be106238e95d8db230ce960061a1defa15ec/`. All referenced runtime source hashes matched FACTS; only the dispatch KNOWLEDGE document differed. Relevant dispatch guidance was reread; lessons are recorded below without editing KNOWLEDGE.

NYDa native final receipt existed before admission: `2026-11-11T11:05:56.753Z`, rc=1, result `11e0011ac3d2943f2d18a70e3a0f65a7d77505ad`. Ordering did not depend on the NYDa verdict. The exact `HOSTQ_DONE NYDa` marker is not mirrored in the local Mac `phaseD/final_gate.log`; its REQUIRES_LOG admission receipt remains dispatcher-owned and was not fabricated. The native final receipt is preserved by reference in the capture metadata.

The initial GPU admission exposed an inherited slot-5/default-count-3 mismatch. A green pure regression now ensures that the nested gpulock recognizes the already inherited slot. It does not reserve a second independent GPU slot.

A subsequent brief admission attempt reclaimed `safari.lock` only after confirming the previous PID and tracked driver dead and rechecking the token. Safari still rejected POST `/session` as already paired. That owned driver/server/lease were closed. The final bounded attempt ran from `2026-11-11T11:31:21.702Z` to `2026-11-11T11:51:22.156Z`, retained 40 admission-wait receipts, and ended with the same rejection:

> Could not create a session: The Safari instance is already paired with another WebDriver session.

Final attempt owned driver PID: 9931. Its lifecycle records driver stopped, matching Safari lock released, loopback server closed and nested GPU lease released. No session was allocated, so DELETE-session was N/A, recorded as `No owned session allocated`. The parent runner GPU lease was retained by its owner. No other job/browser/session was stopped. The two sequential admission server lifetimes are recorded; they do not establish the required single-server completed matrix acceptance.

| Required case | Geometry tier / profile | Required measurement | Actual result |
| --- | --- | --- | --- |
| T0 | 0 / T0 | boot + 180 s C1–C7 | UNMEASURED: no Safari session |
| T1 | 1 / T1 | boot + 180 s C1–C7 | UNMEASURED: no Safari session |
| T2M | 2 / T2M | boot + 180 s C1–C7 | UNMEASURED: no Safari session |
| T2 | 2 / T2 | boot + 180 s C1–C7 | UNMEASURED: no Safari session |
| T3 | 3 / T3 | boot + 180 s C1–C7 | UNMEASURED: no Safari session |
| LITE, v2=0 | 1 / null, gfx2=0, quality=lite | 600 s, 11 samples | UNMEASURED: no Safari session |
| LITE, v2=1 | 1 / null, gfx2=0, quality=lite | 600 s, 11 samples | UNMEASURED: no Safari session |
| T1, v2=0 | 1 / T1, quality=lite | 600 s, 11 samples | UNMEASURED: no Safari session |
| T1, v2=1 | 1 / T1, quality=lite | 600 s, 11 samples | UNMEASURED: no Safari session |

The truthful raw matrix has **0 completed runs, 0 native fixtures and 0/44 scheduled drive samples**. It does not contain invented nine-run measurements. Native throw=1 and clean=0 are unproven. Planned fixture HTML and resolved route coordinates are retained separately with UNMEASURED labels. No game request reached the overlay server; the access log is the authoritative HTTP record. Native JS/shader error absence, RSS/heap capability rows, metadata, screenshot coverage and contention reruns remain unmeasured.

**Tests and audit**

`IN=/Users/macstudio/hp-world-work/jobs-out/NYDc/inputs/NYDc-in` and `OUT=/Users/macstudio/hp-world-work/jobs-out/NYDc`.

| Command | Exit / evidence |
| --- | --- |
| `node "$IN/timeout.mjs" 60 node --test "$IN/regression.test.mjs"` on unmodified dispatch base | 1; expected additive ERR_MODULE_NOT_FOUND, `evidence/regression-base.log` |
| Same attached regression after implementation | 0; 2/2, `evidence/regression-final.log` |
| `node "$IN/timeout.mjs" 60 node --test tests/qa/nx121_webkit.test.mjs` | 0; 23/23, no skip/TODO, `evidence/owned-final.log` |
| `node "$IN/timeout.mjs" 120 node "$IN/test_select.mjs" --base 786ed481ea842c8ca14ea1290909c1f0adc53393 --json` | 0; full=false, 36/1316 selected, `evidence/test-select-preview.json` |
| `node "$IN/timeout.mjs" 1800 node "$IN/test_select.mjs" --base 786ed481ea842c8ca14ea1290909c1f0adc53393 --run --test-timeout 120000` | 1; `evidence/test-select-run.log` |
| Native capture: `node "$IN/timeout.mjs" 9000 node tools/qa/mac/webkit_matrix.mjs --out "$OUT/evidence/capture"` | 1; bounded Safari admission failure, `evidence/capture.log` and `evidence/capture/` |
| Host selector preview using `/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs` | 0; full=false, 36 selected, `evidence/host-test-select-preview.json` |
| `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 786ed481ea842c8ca14ea1290909c1f0adc53393 --run --test-timeout 120000` | 1; child command recorded in `evidence/host-test-select-command.json`, under the 1800 s wrapper |
| `node "$IN/timeout.mjs" 120 node "$IN/audit.mjs" 786ed481ea842c8ca14ea1290909c1f0adc53393 "$OUT/evidence/self-audit.json"` | 0; 15/15 patterns, no outside files, `evidence/audit-final.log` |

Literal selected-test lines:

```text
TEST_SELECT pass=364 fail=15 files=36 ms=902455 skip=10
TEST_SELECT pass=368 fail=15 files=36 ms=491265 skip=10
TEST_SELECT pass=369 fail=15 files=36 ms=507371 skip=10
```

Both selector copies have SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. The latest host selector includes 23 owned test cases; the latest targeted rerun also passes 23/23 after the final collector controls. Earlier logs are retained separately. No full suite was run. NODE_OPTIONS was preserved. The host runner used an external scratch directory and bounded cleanup of only its own detached I1e probe after that unchanged Linux-only fixture failed.

All 15 selected failures reproduced on the exact pinned base, with no missing or extra failure names. They are **base/env**, not new NX121 failures:

| Unchanged selected file | Failures | Matching base signature |
| --- | ---: | --- |
| `tests/e10_hermetic_census.test.mjs` | 1 | existing `tests/npc5/nk1b.test.mjs: host path` census finding |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 5 | macOS lacks Linux `prctl`; same supervisor assertion |
| `tests/pages/build_pages.test.mjs` | 2 | same source-context refusal and dry-run guard assertion; 1452 distinct diagnostic rows match exactly |
| `tests/v2/i1e_activation.test.mjs` | 1 | ENOENT scanning Linux `/proc`; owned interval probes cleaned on both runs |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | NX75 supervisor requires Linux; unsupported platform darwin |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | same startup-held assertion and unsupported Linux supervisor errors |

Base reproductions used a streamed pinned source archive, pinned index/HEAD, read-only local objects and the same preinstalled dependency symlinks. No added NX121 files were present. Commands/exits and matching signatures are retained in `base-*.tap`, `base-comparison.json` and `base-repro-provenance.json`; the temporary base source tree was removed. Pages tests used their unchanged stub and dry-run guard; there was no real deployment or account access. These inherited failures are not the reason for this NO-GO.

The unchanged audit checks the 13 source REQUIRES and two Provides patterns, changed-file allowlist and `scanBrandText`. Diagnostic hardware labels in pure tests/report are reviewed as QA metadata. The exact REQUIRES_LOG marker is separately marked unverified locally. Final file/size inventory, diff stat, source hashes, ownership cleanup and acceptance checklist are in `evidence/self_review.md` and its referenced JSON records.

**Acceptance and handoff**

| Item | Result |
| --- | --- |
| A1 collector regression red→green and distinct-event controls | PASS: attached regression 2/2; owned controls 23/23 |
| A1 native WebKit one-throw/clean-zero fixtures | FAIL / UNMEASURED: no allocated Safari session |
| A2 five verified routes, four drives, 44 rows, metadata/memory and contention evidence | FAIL / UNMEASURED: 0 completed runs and 0 samples |
| A3 NYDa completion ordering and owned lock/driver/server/GPU cleanup | PASS for attempted admission, including NYDa rc=1; completed matrix lifetime unproven; dispatcher log marker not mirrored locally |

Runtime game defects are **UNMEASURED**. No game defect or failing TODO reproduction was invented from admission failure; all ordinary analyzer controls remain green. Host handoff: the native Safari/WebDriver lifecycle owner (`mac-kit/smoke_mac.mjs`, Mac orchestration) must resolve the existing pairing without letting a QA job close an unowned session. A fresh authorized native capture must then prove the two fixtures and all nine cases before this can become GO. No gameplay, assets, design, gates, Activities/Board/hold contracts or owner decisions were changed.

Lessons for the integrator, recorded here under the write allowlist: a dead driver lease does not prove the global Safari automation pairing is cleared; never add global Safari quit to work around that state. Preserve higher inherited GPU slots when a child omits the slot-count environment. Error-object lifetime is not error-event identity. Keep unsupported Safari heap separate from WebContent RSS, and keep planned/synthetic controls separate from measured native evidence.

STATUS: NO-GO: native Safari remained paired with an unowned WebDriver session; fixtures, five profile routes and 44 drive samples are UNMEASURED
