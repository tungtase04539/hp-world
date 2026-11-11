# NX139 — Thirty-minute streaming memory soak

NYDfc reruns NYDf at pinned dispatch base `ea394c722ebb4c49e1083527f75dee8e47f35eca` on native arm64 macOS. Evidence is external at `/Users/macstudio/hp-world-work/jobs-out/NYDfc/evidence`. The attachment refers to older `ad37da55…`; every base comparison in this run uses the new pinned base.

Asset provenance now passes: `0120be106238e95d8db230ce960061a1defa15ec` exists locally and is an ancestor of both required storage refs. The matching complete full/lite SHA cache was reused, without export, fetch or substitution. All 24 unique attachment source files were checked; only read-only KNOWLEDGE.md differs from its older attachment hash. The measured game tree is byte-identical to dispatch.

One headed Chromium 157.0.8103.51 lifetime used the inherited GPU lease and gpuChromeArgs() on ANGLE Metal / Apple M5 Ultra. Actual tier 1, effective profile T1, scale 1, frame cap 60, real appearance/Start, hidden title, frame-hook context, enabled-v2 readiness and non-null/error-free CITYX were verified. Mac results are not phone memory measurements.

The warm route visited C1/C2, authored CITYX navigation midpoints X1/X2/X3, and C3–C7, then returned to C1. Loaded cells, coordinates, timestamps, residency/pending state and source anchors are retained in capture/route.json and capture/events.jsonl. The X2 screenshot exposes an origin picker covering the game; its real Start control is outside the viewport. A same-lifetime Node-inspector intervention failed its click, then crashed the capture process while closing the inspector. The browser exited before t=0; zero samples were collected, wrapper exit 1. The original capture/run.json is a stale RUNNING checkpoint, not completion. Raw failure evidence is preserved.

Each successful warm dwell was 30 seconds. C1 was revisited, but its final dwell did not produce a warm checkpoint before termination. No measured 300-second loop completed. All extension waypoints are inside CITYX_BOUNDS and more than two 450 m tiles / 900 m from C1. Full precision, walk-camera yaw/height and source hashes are in route.json.

| Route order | X / Z, metres | Source anchor |
| --- | --- | --- |
| C1 | 0 / 57 | resolveRoute C1 walk, opera + (0,48); same return anchor |
| C2 | 313 / 482 | resolveRoute C2 walk, longest Cầu Đất segment |
| X1 | 2029.949518 / 208.066300 | content/cityx/4_0.json.gz nav[185]; distance 2035.563 m |
| X2 | 2472.662437 / 672.850729 | content/cityx/5_1.json.gz nav[297]; distance 2548.202 m |
| X3 | 2931.750619 / 1153.336897 | content/cityx/6_2.json.gz nav[265]; distance 3130.035 m |
| C3 | -1146 / 270 | resolveRoute C3 walk, market + (-5,60) |
| C4 | -974 / 284 | resolveRoute C4 walk, lake + (48,-20) |
| C5 | 492.25 / -452.4 | resolveRoute C5 walk, longest Điện Biên Phủ segment |
| C6 | 1123 / -1020 | resolveRoute C6 walk, port + (-40,30) |
| C7 | -234 / 191 | resolveRoute C7 walk, lechan + (0,25) |

At X1 the observed resident keys were 4,0 / 4,-1 / 5,0; at X2, 5,0 / 5,1 / 6,1; at X3, 6,1 / 6,2 / 6,3. Every extension warm checkpoint had three resident cells, no pending load and no CITYX error. The authoritative access log has 1220 requests and zero HTTP errors. capture-termination.json records wrapper exit 1 and absence of both owned Node/Chromium PIDs. lease-cleanup.json confirms that only the dead capture-owned nested lease was reacquired and released; the inherited slot was retained.

The tool now handles the picker during normal setup by dispatching a click on the existing Start control, waiting for the introductory scene and invoking its existing Close control before warming. It records origin and activation method in the config, changing no game source or stored-state policy. A replacement lifetime requires explicit authorization under the task limit. Runtime verification of that corrected path and the complete soak remain outstanding.

analyzeSoak(samples) is pure, import-safe and used by the CLI. It requires 61 complete finite nonnegative integer metric rows at actual times 0,30,…,1800 seconds within ±2 seconds, increasing time and an end at or after 1800 seconds. Browser acquisition completion and, when present, every host start/core-receipt/end bound must be finite, complete, ordered and within tolerance. This rerun fixes a gap: the base accepted a heap receipt at 33 seconds for the 30-second sample despite timely browser counters.

OLS slopes use actual elapsed minutes: geometries, textures and programs in objects/min; CDP JSHeapUsedSize in bytes/min. Detection retains first-use costs in all-series slopes and separately inspects t≥300 seconds. A persistent signal requires increasing minima in three settled windows and positive slopes in both halves. Repeated settled same-anchor increments also flag retention. Flat, bounded plateau and stable cyclic controls pass. These are engineering trend rules, not causal proof or an owner memory ceiling; no ceiling was supplied or invented.

The CLI uses one loopback worktree-first server, falling back only for pinned assets/ and assets_lite/, with containment, explicit MIME, no compression, no-store and authoritative timestamp/path/status logs. The measurement schedule warms once, then repeats C1/C2 → X1/X2/X3 → C3–C7 → C1, with 30-second dwells and samples. Existing __hp.gfx.stats starts with the pipeline frame-cap callback. Ownership scans occur only at sample times, reusing tagRoots()/subsystemOf(), globally deduplicating UUIDs with shared and unattributed buckets. Scene-reachable resources differ from renderer uploads/caches/render targets; programs have no inferred scene owner. Sibling lease observations exclude the own slot; missing/unreadable state is unknown, never idle. Contended samples are retained and timing labelled.

| Required measurement | Result |
| --- | --- |
| Source/tier/GPU/profile/config | Verified during setup; source ea394c7, TIER 1, T1, scale 1, cap 60; complete config in capture/run.json |
| 1800 seconds / 61 rows / drift | UNMEASURED: zero samples; capture ended before t=0 |
| All / settled / same-C1 slopes, geometries/textures/heap/programs | UNMEASURED: no measured series; null, not zero |
| gfxSys geometry/texture/material counts | UNMEASURED: no scheduled attribution scan |
| Shared UUID and unattributed counts | UNMEASURED: no scheduled attribution scan |
| Sample-time sibling leases and gfx.stats cross-check | UNMEASURED: collectors were prepared, but no sample was reached |
| Milestones at 0/300/600/900/1200/1500/1800 seconds | UNMEASURED: only the obscured warm X2 screenshot exists |
| Observed real memory leaks and owner TODO replays | N/A: no series; memory behavior remains unknown |

The origin footer clipping is handed to the UI owner at css/v2/origin.css and js/phone/origin.js, with warm-cityx.png and onboarding-intervention.json. No UI/runtime fix is in scope. The capture termination is an owned QA failure, not a base/env exemption.

The attached regression passes 2/2 on the pinned base because the NYDf files are already present. This rerun does not claim an absent-module red. The new host-receipt regression ran against the unchanged base analyzer and failed with hostCoreReadEndS=33, exit 1 (base-new-regression.log). After the fix all 15 owned pure tests pass, zero skips/TODOs; the attached candidate regression passes 2/2. No measured memory leak or owner TODO is invented from a failed premeasurement capture.

Final command paths: IN=/Users/macstudio/hp-world-work/jobs-out/NYDfc/input/NYDf-in, OUT=/Users/macstudio/hp-world-work/jobs-out/NYDfc, BASE_SHA=ea394c722ebb4c49e1083527f75dee8e47f35eca. Selector and base runs use TMPDIR=$OUT/test-tmp and HPW_NO_DEPLOY=1. Release tests use the existing stub; no actual publication or account access occurs. Both final previews have full=false and select 36/1318 files. No full suite was run.

| Command from repository root, with the stated base cwd where applicable | Exit | Evidence/result |
| --- | --- | --- |
| node "$IN/timeout.mjs" 60 node --test "$IN/regression.test.mjs", unchanged dispatch base | 0 | base-regression.log; 2 pass because the tool already exists |
| node "$IN/timeout.mjs" 60 node --test --test-name-pattern='late CDP receipts' tests/qa/nx139_soak.test.mjs, staged test against unchanged analyzer | 1 | base-new-regression.log; actual late-receipt assertion |
| node "$IN/timeout.mjs" 60 node --test tests/qa/nx139_soak.test.mjs, copied test in detached pinned-base checkout | 1 | base-owned-regression.log; 14 pass / new case fails; base test restored afterward |
| node "$IN/timeout.mjs" 60 node --test tests/qa/nx139_soak.test.mjs, candidate | 0 | owned-tests-final.log; 15 pass / 0 skip / 0 TODO |
| node "$IN/timeout.mjs" 60 node --test "$IN/regression.test.mjs", candidate after selectors | 0 | candidate-regression-final.log; 2 pass |
| node "$IN/timeout.mjs" 120 node "$IN/test_select.mjs" --base "$BASE_SHA" --json | 0 | selector-preview.json; full=false |
| node "$IN/timeout.mjs" 1800 node "$IN/test_select.mjs" --base "$BASE_SHA" --run --test-timeout 120000 | 1 | selector-run.log; 15 reproduced base/env failures |
| node "$IN/timeout.mjs" 120 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE_SHA" --json | 0 | host-selector-preview.json; full=false |
| node "$IN/timeout.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE_SHA" --run --test-timeout 120000 | 1 | host-selector-run.log; same 15 base/env failures |
| node "$IN/timeout.mjs" 5400 node tools/qa/mac/soak_mem.mjs --out "$OUT/evidence/capture" | 1 | capture-command.log and capture-termination.json; owned premeasurement failure |
| node "$IN/timeout.mjs" 120 node "$IN/audit.mjs" "$BASE_SHA" "$OUT/evidence/self-audit.json" | 0 | self-audit.json; 17 REQUIRES / 2 Provides / exact allowlist / zero brand findings |

Literal attached-selector result:

```text
TEST_SELECT pass=361 fail=15 files=36 ms=621140 skip=10
```

Literal mandatory host-path result:

```text
TEST_SELECT pass=361 fail=15 files=36 ms=535770 skip=10
```

Every selected failure was rerun at the exact pinned base, using the same preinstalled server dependency tree without installation. base-comparison.json records 15 matching failing names, zero new names, matching root diagnostics and 3724 identical Pages source-context lines in both candidate runs. These are base/env under the Mac test rule and do not determine the capture verdict.

| Classification / file | Failing cases | Reproduced base reason and log |
| --- | --- | --- |
| base/env — tests/e10_hermetic_census.test.mjs | 1 | Existing ungated tests/npc5/nk1b.test.mjs input; base-root-failures.log |
| base/env — tests/nx87_overlap_fixture_contract.test.mjs | 5 | Darwin libc has no Linux prctl; base-root-failures.log |
| base/env — tests/v2/i1e_activation.test.mjs | 1 | Linux /proc census absent; base-i1e.log |
| base/env — tests/v2/nx07_migration_scope.test.mjs | 2 | Explicit Linux supervisor requirement; base-migration-failures.log |
| base/env — tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Same supervisor/startup cancellation requirement; base-migration-failures.log |
| base/env — tests/pages/build_pages.test.mjs | 2 | Existing source-context/signage guard refusals, including stubbed release assertion; base-pages.log |

I1e left fixture descendants when its Linux census failed. Only roots naming the exact job test-tmp/i1e-smoke-child-test prefix and their descendants were signalled, after process-start identity checks. The attached-selector, host-selector and base-i1e test-child-cleanup receipts all have empty remaining lists. No other job, browser or lease was stopped.

Final acceptance: A1 PASS for the staged timing regression and green detection controls; A2 FAIL because no 1800-second/61-row series exists; A3 FAIL because measured all/same-anchor slopes and gfxSys/unattributed table are absent. self_review.md records the exact commands, exits and evidence. The changed set is only the three owned files, committed on mac/NYDfc; the final clean status and commit receipt are external. No push, deployment, asset pin, gameplay/render fix, owner-policy change or additional browser lifetime is included. A replacement capture remains subject to the explicit pending authorization request.

Lessons stay here because KNOWLEDGE.md is read-only: a timely renderer counter must not hide a late heap receipt; complete fresh-session UI before warming; preserve failures and do not silently replace a specified browser lifetime. The owned capture crash needs a fresh authorized capture; no test or synthetic series substitutes for that evidence.

STATUS: NO-GO: the sole browser lifetime failed before t=0; the required soak, measured slopes and ownership table remain unmeasured.
