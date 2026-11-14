# TRJAMS2 — anti-gridlock safety net

**NO-GO. The single candidate is reverted.** The delivered diff contains only this report. The required raw 31-second gate is 0/12, every P cell exceeds the 1% rescue-rate cap, and every P cell has NEW frozen-oracle body/swept witnesses. The full matrix also fails headline/D and end-debt gates. No rescue feature is approved for merge.

Pinned BASE: `65a87fe13c7264ba0701c37ffc4032fc730681da`. Sealed candidate FINAL: `72e4917ca3198bb5af973601a66f1095062d8195`. Runtime/test revert: `769a1b32566ed10290150203e1c4ea342a0f0614`. Branch: `mac/TRJAMS2`. The report commit is recorded in OUT/final-verification.json. No completed matrix cell was rerun and no candidate was retuned after sealing.

TREE is `/Users/macstudio/hp-world-work/macq/wt/TRJAMS2`; OUT is `/Users/macstudio/hp-world-work/jobs-out/TRJAMS2`. BASE always means the pinned SHA above. The stale local noibo reference was never used. Commands below ran from TREE with explicit BASE/INPUT/OUT; exact argv, exit and wall time are retained in OUT/logs. Long commands use `python3 "$OUT/deadline.py" <seconds> ...`; selector commands have a 5,400-second outer deadline including the Mac slot wait.

**A0 — inputs, scope, ownership and frozen BASE: PASS.**

Read CLAUDE.md, relevant traffic/measurement KNOWLEDGE, the historical TRJAM/R/R2/E/D/W reports, attached specs/reviews, TRJAMS report/evidence and DIAGNOSIS. TRJAMW is REVERTED and supplies no retained M1 behavior or gate credit.

| Archive | SHA-256 |
| --- | --- |
| TRJAM-in.tar | `ba61c78102fe7d418da11fe668b1ff2412fcbd4d34e86377847bdba2d35e2fea` |
| cand1-tests.tar | `3d44687c2cf7ddabf6d8d33287987087ed404823cf69ddc2bec504d10448bef3` |
| cand3-tests.tar | `78a5c295432a018d654a90b3c0bdc20c5a6c8bdd0c05f7e3e82dd258db6100ed` |
| trjams-tests.tar | `537aec51bbf0b27e8b63cbc30b48e40940e3d28baa7971cb81e01d3ab960c9ed` |

All archive members are checked for traversal, links and non-regular payloads. All 1,770 payload SHA256SUMS pass. The nested evidence archive is not extracted. Bootstrap has a 60-second watchdog and exits 0. `input-verification.json` retains member manifests/checks.

`scope.json` precedes feature edits and records hashes, allowed carves and attached scopes. Open-scope intersection is empty. Candidate traffic.js changes are limited to import/init, spawn/fill/remove, the single post-substeps tick, rendering, rescueStats/cleanup. The line-264 initialization follows the task's import/init allowance. No controller, routing, body guard, density/cap, NPC4, main/world/UI/server, data, generator, asset, tool or KNOWLEDGE edit is retained or was used to repair an acceptance result. Ownership is documented in `ownership-table.json`: ambient factory agents are distinct from player vehicles; NPC4 riders/passengers are cosmetic, and unknown ownership is protected.

Two fresh same-Mac BASEs run sequentially at dt=.05, 36,000 ticks, at most four simulation workers:

| Command after deadline | Cap (s) | Exit | Wall (s) |
| --- | ---: | ---: | ---: |
| python3 OUT/launch.py run base1 --revision BASE --kind full --workers 4 | 1800 | 0 | 373.04 |
| python3 OUT/launch.py run base2 --revision BASE --kind full --workers 4 | 1800 | 0 | 344.10 |
| python3 tools/qa/trjam/port.py analyze compare base1 base2 | 180 | 0 | 7.54 |
| python3 tools/qa/trjam/metrics.py --out OUT --base base1 --repeat base2 | 180 | 0 | 18.42 |

Each BASE completes 66/66 jobs: 54 harness cells plus 12 headline jobs / 36 rows (15/30min, T1/T3, seeds1–3, three areas). Every raw file, sidecar and source manifest is present and every job exits 0. Each BASE reconciles 2,916,000 ledger ticks across 90 sampled fleets, plus 54 zero-update enumeration fleets. Initial/add/remove/live/open/end counters reconcile, with no missing ending or overflow. The ledger maximum mirrors the frozen observer's first-observed edge/direction/≥1m semantics, including removed/open episodes.

All 66 normalized raw payloads match; changes=0, gateWorse=0, DMeanFailures=0, and all 138 envelope values are zero. Only wallS and fleet.ms are normalized; source metadata is checked separately. The envelope is frozen before candidate construction, SHA-256 `0ff5132a9902b94d7ef3163cc838a2ce0c3a22a122f5df9344e58a55c642a513`. Historical retireCap10min is ignored.

The unchanged port/run_piece and TRJAM_SIDECAR=1 behavior are retained. OUT launch injects passive imports into child argv because the runner overwrites NODE_OPTIONS. Runner/observer/stub/helper seal: 77 files. Plan contents match the sealed archive exactly across all 162 harness rows; gzip-header changes from the unchanged runner are not plan changes. On/off controls match all 12 P cells and two headline jobs / six rows. Broadphase-vs-brute controls cover all P cells and both headline jobs; no missed swept pair. Calibration/full-run timing stays inside A0's 45-minute budget and projects inside the job deadline. `a0-summary.json`, `observer-noninterference.json`, `plan-seal-recheck.json`, control logs and `runner-seal.json` retain proof.

**A1 — focused tests, dormancy and deterministic repeat: PASS for measured Node contracts; real-render certification remains unproved.**

The new natural b14 regression runs on the actual detached pinned BASE, T1/T3, plain and preloaded. All four finish with a source-remains duration assertion, with no API/setup/skip/timeout red. T1 source199 and T3 source286 remain beyond the 31-second limit on BASE. The final three new test files self-load register first, then dynamically import repository modules. Fixture files total 2,840 bytes, below 2MB.

Each T1/T3 command below passes all 17 tests, 68 passes across four invocations, zero failures/skips/cancellations:

```text
HP_TIER=T dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/traffic_trjams2_*.test.mjs
HP_TIER=T dl 900 node --test --test-concurrency=1 tests/net/traffic_trjams2_*.test.mjs
```

Tests cover 29.95/30/31, whole-update elapsed, paused/frozen/disabled fleets, progress/protection cancellation, red/amber-only and class negatives, live walker dependencies, dead pointers, both 130m/frustum bounds, committed body/member-box contact, same-type debt/retry/clearance, shader composition/shared neighbors, exact rider/passenger atlas identity and cached removal, late loads/swaps, disposal and repeat events. These Node fixtures do not certify production NPC4 pixels or GPU behavior.

The required 900-second fixture uses (-892,1039), trafficContext:null, OWNER_SIGNALS:[], independent BASE/final controllers and 18,000 ticks per tier. BASE natural maxima are 9.3s (T1) / 14.1s (T3), both below30; rescues are0. Every tick matches agent/order/state, reservations, waits, instance buffers and RNG seed/calls. The candidate is actually loaded. Source/controller hashes and tick digests are in `dormancy-certification.json` and the compressed tick files. Two independent natural production-input b14 candidate fleets also match every tick, event, debt, RNG and buffer for180s at each tier; both activate. `determinism-certification.json` retains the proof. No threshold, clock or trigger is overridden.

Candidate traffic.js SHA-256: `c74ab057f7ab2859c7e2334dc22e294d6d17f3a64ea540fad217e58af90f3bd7`. Rescue module SHA-256: `1415dbfe86d828fca3467ab6c89269590f91f917e1e4ca1fcbda15a188a8b5b8`. All66 actual matrix import closures load that rescue hash, including exact reconstruction of temporary headline instrumented modules (`closure-final-verification.json`).

**A2/A3 — sealed probe and full census: FAIL.**

```text
dl 600 python3 OUT/launch.py run final --revision FINAL --kind harness --cells P --workers 4
dl 1800 python3 OUT/launch.py run final --revision FINAL --kind full --workers 3
dl 180 python3 tools/qa/trjam/port.py analyze compare base1 final
dl 300 node OUT/audit.mjs gate --base base1 --repeat base2 --final final
```

P is the task's frozen12-cell list. The probe exits0 in83.68s. The same label/SHA fills only missing jobs, exits0 in316.02s, and completes66/66 jobs /54+36 rows. The unchanged comparator exits0 with changes=416, gateWorse=20, DMeanFailures=8. A runner exit0 is not gate acceptance.

k=12/12; k31=0/12 (T1=0/5, T3=0/7). Max below is raw maxStationaryAnywhere / summary.harness.max, never native/cycle/survivor max. Final P >120s episodes are0, but rescues are explicitly nonzero.

| Cell | BASE raw max s | Final raw max s | All rescue removals | Worst rolling600 R/N | End debt | NEW body / swept observations |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| t1-b1 | 1772.80 | 33.60 | 276 | 109/162 = 67.284% | 0 | 304,696 / 304,818 |
| t1-b10 | 1234.20 | 31.55 | 7 | 4/76 = 5.263% | 0 | 1,153 / 1,171 |
| t1-b14 | 1797.15 | 41.85 | 468 | 164/81 = 202.469% | 1 | 319,400 / 319,514 |
| t1-b22 | 1753.40 | 34.75 | 62 | 31/28 = 110.714% | 0 | 18,797 / 18,961 |
| t1-b25 | 1145.35 | 31.65 | 3 | 3/127 = 2.362% | 0 | 69,062 / 69,106 |
| t3-b1 | 1753.35 | 53.55 | 489 | 175/345 = 50.725% | 0 | 1,771,561 / 1,772,491 |
| t3-b9 | 1788.20 | 46.55 | 223 | 103/172 = 59.884% | 0 | 23,388 / 23,598 |
| t3-b11 | 1361.85 | 31.75 | 79 | 43/35 = 122.857% | 0 | 30,075 / 30,205 |
| t3-b14 | 1799.95 | 48.55 | 752 | 279/181 = 154.144% | 0 | 2,082,775 / 2,083,352 |
| t3-b22 | 1789.00 | 33.85 | 38 | 21/303 = 6.931% | 0 | 162,492 / 162,717 |
| t3-b25 | 1707.75 | 107.75 | 392 | 146/114 = 128.070% | 0 | 300,010 / 300,722 |
| t3-b26 | 1733.00 | 72.05 | 245 | 98/1421 = 6.897% | 0 | 1,564,440 / 1,565,236 |

There are no new ≥120s cells from a BASE <120s among all54 harness and36 headline rows. Bubble >120s episode sums improve963→0 (T1),3676→0 (T3); every minutes/tier/seed headline3-area episode sum passes. b0/b7/b19 remain included in `matrix-summary.json`. Centre T1 seed3 at 15min: 807.20s → 52.20s; Centre T1 seed3 at 30min: 1707.20s → 52.20s. These improvements do not waive failed gates or treat deletion as driving progress.

**A4 — flow, safety, rate, density and audit: FAIL.**

| Tier metric | BASE | Final | Result |
| --- | ---: | ---: | --- |
| harness/T1/meanSpeed | 4.289989279 | 4.884836610 | PASS |
| harness/T1/stoppedShare | 0.187316961 | 0.051048891 | PASS |
| harness/T3/meanSpeed | 3.808776698 | 4.644235818 | PASS |
| harness/T3/stoppedShare | 0.265685358 | 0.071433552 | PASS |

StoppedShare is a fraction for stationary>10s. All envelopes are0. One required three-seed headline mean lock maximum fails:30min/T1/area2 is62.583333→69.366667s, above68.841667s (1.10×BASE). All8 DMeanFailures remain in `ev/AB-base1-final.json.gz`; no D tolerance is changed. ĐBP T3 seed3 also fails the no-worse rule:15min D3s31.1→69.3 and lock64.1→68.9;30min D3s84.6→93.2, lock65.85→71.3 and D7late141.833333→140.666667 (higher is better). D6 improves2017→2082 /4127→4175 and does not excuse those failures.

The frozen bodyOverlap/sweptOverlap file remains byte-identical, SHA-256 `93f0910dba9ed4ef1bea0d42d2d4731e521694f9c2eceb628811dff1d442242e`. Every50ms, all nearby bodies including walkers are checked with eight sweep subdivisions, from t0 through birth/death/fade/removal/refill. Successful birth and death hooks retain transition poses; ledgers are outside raw-data globs. The same source's only road kill after stepping is recoverStopped at145s, so a newly born age0 vehicle cannot be successfully spawned and killed within that update. Early central enumeration is separately identified and excluded from sampled fleets.

| Exact pair observations | Body | Swept | Vehicle-involving body | Vehicle-involving swept |
| --- | ---: | ---: | ---: | ---: |
| base | 27,046,615 | 27,090,347 | 1,117,177 | 1,120,732 |
| final | 26,216,901 | 26,259,551 | 245,099 | 250,526 |
| inherited | 5,403,203 | 5,413,081 | 15,255 | 15,514 |
| resolved | 21,643,412 | 21,677,266 | 1,101,922 | 1,105,218 |
| NEW | 20,813,698 | 20,846,470 | 229,844 | 235,012 |

These are pair-observation counts, not collision episodes. Matching is one-to-one on native birth lineage, pair, tick/sweep, duration, effective dimensions and exact previous/current poses. There is no count subtraction, loose pose/time match, reused-ID allowance or borrowing of BASE identity by a replacement. Full NEW witnesses remain in `overlap-witnesses/`, indexed per cell in `overlap-diff.json`; inherited BASE/final witnesses remain in their sealed hit ledgers. Every P cell has NEW body/swept hits. `verified-new-vehicle-witnesses.json` rechecks a same-level, non-lifecycle NEW vehicle contact with the unchanged oracle in every P cell: e.g. T1b14 at55.60s pair138/273; T3b26 at97.75s pair707/746. Safety failure therefore does not depend on walker-only contacts or ambiguous transition poses.

The historical T3b26 bike322/walker496 body+sweep event is freshly reproduced at38.75s and is **IDENTICAL_INHERITED** in the candidate (`b26-comparison.json`). It is disclosed and is not a rejection reason by itself. There are63,044 replacement/rescue-death contact observations flagged conservatively, including matched contacts. Lifecycle ambiguity fails closed; these flags are not all claimed causally new. Eight executable audit controls pass: identical witnesses pass; equal-count changed pair/time/pose/duration/dimensions, changed birth/reused ID, and a matched contact assigned to a replacement fail. The matched-contact control has NEW0/inherited1 and still fails safety.

The original pre-candidate sealed OUT/audit.mjs gate exhausts its≈4GB Node heap and aborts after60.93s: child exit-6, outer250. This is a required audit FAIL, not base/env. It is not edited or silently repaired. Two separately sealed streaming audits process disjoint P/rest partitions, preserve the same acceptance rules and full witnesses, and exit1 for observed gate failures (194.51s /441.91s). `overlap-diff.json`, `rescue-rate.json`, `density-debt.json` and `gates.json` contain the combined90-fleet evidence and retain the original audit failure.

Rate R includes all7,522 rescue removals (3,457 hidden +4,065 faded), including repeats. N is the distinct BASE birth identities observed alive in the matching window, initial fleet once, keyed by job/fleet/birth. Every50ms rolling600 window and fixed600 bins are checked. R is joined to the actual observer death tick; event logic time is observer time+.05. N=0 requires R=0. No 31s, density or no-slot exemption is used. Every P cell exceeds1%; T1b14 reaches164/81=202.469136%.

| All90 fleets | Worst-window R | Distinct BASE N | Percent | Window s |
| --- | ---: | ---: | ---: | --- |
| 1 | 574 | 16026 | 3.581680% | 1028.25–1628.25 |
| 3 | 1776 | 23340 | 7.609254% | 1030.35–1630.35 |
| all | 2349 | 39378 | 5.965260% | 1028.30–1628.30 |

| Aggregate fixed bin s | R | N | Percent |
| --- | ---: | ---: | ---: |
| 0–600 | 2644 | 58852 | 4.492626% |
| 600–1200 | 2557 | 49022 | 5.216025% |
| 1200–1800 | 2321 | 39472 | 5.880118% |

All per-cell and per-tier fixed/rolling values and count digests are retained in `rescue-rate.json`. Total activations8,281; completed7,522; turning completions2,073; protected skips0; replaced7,519. End debt is3 cars: T1b14 source3158, T3b21 source2813 and T3b4 source4103. Three active fades also remain at END. Same-type replacement/debt counters reconcile, but end pending0 fails and no persistent-density success is claimed. All native spawn/despawn/ending densities, including initial fleets once, are in `density-debt.json`; caps, density and original budgets are unchanged. All14 zero-activation sampled fleets retain identical normalized raw scalars (`zero-activation-identity.json`).

All36 headline geometry/direction check fields are zero. An independent full54-harness geometry/direction certificate is not claimed after the safety rejection. BindingFaults0 in CPU evidence does not certify real production rider binding. These limits remain FAIL/unproved in `gates.json`; they never supply a GO.

**A5 — delivered-tree regression selector: PASS for no new regression; inherited failures remain.**

Actual required host command, after runtime/test restoration:

```text
TMPDIR=OUT/tmp dl 5400 node --import OUT/process-guard-v2.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 65a87fe13c7264ba0701c37ffc4032fc730681da --run --no-cache --concurrency 1
TEST_SELECT pass=662 fail=4 files=39 ms=482557 skip=5
```

JSON selection (also5400s) chooses40/1788 files, full=false, changed set only docs/TRJAMS2_REPORT.md. The unchanged Darwin quarantine removes tests/fix2fu_watchdog.test.mjs as base/env; its Linux rerun remains for CI. The5 reporter skips are separate. Original changed-set quarantine, loadSerial, semaphore/acquireSlot, fixed-port exclusivity and runTests are retained. No full repository suite, --files-from bypass, select_scope or blanket traffic glob is used. SELECTOR_FULL_SKIPPED: not applicable (FULL was not selected).

The original selector is replayed on the actual pinned BASE with only a copy of this report to preserve the same changed set and the same39 test files. The only additional argv is --root OUT/base. Its line is:

```text
TEST_SELECT pass=662 fail=4 files=39 ms=481304 skip=5
```

All4 primary failure payloads match exactly after only worktree paths, ISO timestamps, PIDs, reporter duration and observed semaphore wait/held durations are normalized; no assertion value is normalized. `selector-failure-comparison.json` has unmatched=0. Final/base waits are1s/2s, never a NO-GO cause.

| Inherited test location | Matching cause |
| --- | --- |
| tests/pages/build_pages.test.mjs:175 | Existing unresolved signage/source-context build refusals |
| tests/pages/build_pages.test.mjs:449 | Same source build refusal prevents the fixture's expected dry-run/auth-check exit |
| tests/tools/tsport_test_select.test.mjs:136 | Owned TMPDIR identifies job=TRJAMS2 while the fixture expects job=- |
| tests/tools/tsport_test_select.test.mjs:157 | The same outer job metadata prevents the synthetic reserved-slot case; null.slot |

These are base/env and do not cause the feature NO-GO. No old test, source-text tool or build tool is edited to suppress them. Selected files run in their original modes. The NX125/NX142 browser routes are opt-in; this selector invokes their default Node contracts, and XB10ARDY uses its existing functional browser fixture. No selected test is refused because of the task's Node-only own-gate rule, and no optional GPU route is misrepresented as run (`selected-browser-review.json`).

**A6 CPU and A7 GPU/diag: FAIL/unrun after mandatory A2–A4 rejection.**

No24-run interleaved CPU certificate is admitted; baseline/final medians, pre-registered noise, ratio, p95/startup/load and activation comparisons remain unmeasured. No real-asset T1/T3 Opera/b14/b22/worst-cycle dwell, natural alpha1/intermediate/0 rider/vehicle/shadow/replacement captures, pan/LOD visual approval or live full/lite diag pass is claimed. No GPU lease/capture is used as feature certification. Missing/unproved gates forbid GO.

**Restoration, exports, scope and final review: PASS for the rejected delivery.**

| Export | Bytes | SHA-256 |
| --- | ---: | --- |
| trjams2-candidate.patch | 44520 | `8bced953c4ef4bc8590a3403b73f4f86ad06b2994bf70c5b847f2a09142f6dc9` |
| trjams2-runtime.patch | 23284 | `222b4431057248b102f657d30f6575d9e2bef9b96bc35eae496639a4f9ef2e22` |
| trjams2-tests.patch | 21236 | `3534953883a269452bf272ca2f6758be50e46c4a20647f0c4e94e4365aa684e9` |
| trjams2-tests.tar | 30720 | `b648f90a9c8e0b50f3f5069dc2bb4e4eadbd225dce2e7067cebe812e82a8baf4` |

All three patches pass git apply --check on the pinned detached BASE before it is removed. Candidate source/test hashes are retained in `candidate-seal.json`; the original runtime/test changes remain reviewable in the local candidate commit and the exported files. Runtime and feature tests are reverted before delivered-tree regression selection. No post-seal production/test edit occurs except the required complete revert; later work is read-only auditing and report generation.

The detached BASE is clean with no live process cwd inside it. Only this job's two dependency symlinks and report copy are unlinked; their shared targets are not removed. Ordinary git worktree remove succeeds without force, and BASE is absent before final export (`base-worktree-cleanup.json`).

All13 protected BASE files, including traffic/controller/NPC4/main/world/models and KNOWLEDGE, are byte-identical after restoration. traffic.js remains `ed9f3721d72cc9392c623c6d5ca54a4331a43435fb9df9cd8c4cc9a6e59ffcb0`; traffic_control.js remains `5c62820f7faa0741327e415c8e445edd7271ecf813e9e52b4d14b0b6d4247f0e`. Activities, Board APIv1 and fishing/kite separation remain unchanged. Final diff is docs/TRJAMS2_REPORT.md only, within WRITE_SET. Incidental: none. Changed-file brand grep and diff --check pass; report mirrors match. `scope-final.json`, `final-verification.json` and OUT/self_review.md retain final checks, contracts/Provides and commit details.

Process guards retain124 records:92 approvals after live ancestry/owned cwd checks,9 refused requests,21 already-exited no-signal cases and2 cleanup-refusal annotations. Negative group requests are expanded to verified positive PIDs; no negative PID is sent to the OS. No deadline times out. No foreign process is signalled, no port is freed, and no other job's temp/dependency/log/queue is deleted. No push, deploy, release, server restart, install, download, paid API, credential/key/token/auth-home read, sudo or child agent is used.

**Lesson.** A 30-second retirement rule can eliminate long-stop episodes and improve average flow while still failing the required raw31s bound, producing new exact body contacts, churning far above1% and ending with debt. The 38.75s inherited collision is no longer a specification blocker; this candidate instead fails the revised gates on its own measured behavior. No threshold, identity match, oracle, density, rate or floor is relaxed to retain it.

TRJAMS2_DECIDED: REVERTED
MERGE_ADVICE: HOLD

STATUS: NO-GO: raw k31=0/12, NEW body/swept overlaps, rescue rate>1%, headline/D and end-debt failures; runtime/tests reverted
