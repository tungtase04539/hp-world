# NX139 — Thirty-minute streaming memory soak

NYDf, dispatch base `ad37da55eb9216e1214e1d3bed643e2f106bee81`, native arm64 macOS. The capture is blocked by the required asset provenance gate. The soak CLI started no Chromium lifetime, server, asset export or memory measurement. Any native runner GPU preflight is separate from this soak and is not used as its evidence. This report does not certify a thirty-minute soak or phone memory behavior.

The pinned `ASSETS_SHA` is `0120be106238e95d8db230ce960061a1defa15ec`. Its commit exists locally. Both `refs/heads/assets-storage` and `refs/remotes/origin/assets-storage` are absent; both ancestry checks exit 128. The task requires a locally verifiable ancestor relationship before launching Chromium and prohibits fetching or substituting assets. Evidence is under `/Users/macstudio/hp-world-work/jobs-out/NYDf/evidence/`; `setup.json`, `asset-provenance.json`, `capture/run.json` and `capture-final/run.json` preserve the gate failure. Both bounded CLI invocations exit 1 with zero samples. All 24 unique dispatch source hashes match the supplied source manifest; the input tar and its internal checksums pass.

`tools/qa/mac/soak_mem.mjs` exports the pure, import-safe `analyzeSoak(samples)` and uses it for the CLI verdict. It requires 61 complete nonnegative integer metric rows, actual times at 0,30,…,1800 seconds within ±2 seconds, increasing timestamps and an end at or after 1800 seconds. It rejects missing/nonfinite data rather than interpolating. OLS slopes use actual minutes: geometries, textures and programs in objects/min; heap in bytes/min. No owner memory ceiling was provided or invented.

Engineering detection preserves all readings and separately analyzes the settled interval from 300 seconds onward. A persistent growth signal requires minima to increase by at least one object/byte across each of three settled windows and positive OLS slopes in both settled halves. Repeated settled C1 returns are also checked for retained increments. These are conservative trend signals requiring owner investigation, not causal proof or a device budget. First-use costs and bounded cycles are retained and can pass. A growing allocation with a period longer than the recording, noisy heap floors or asynchronous first use can require further replay; a green detector cannot prove every allocation is freed.

The CLI requires `--out` outside the checkout and stops early on missing asset provenance. Its capture path streams only the pinned full/lite trees to an atomic SHA cache under `macq/asset-cache`, serializes publication within a 900-second deadline, and serves worktree-first files from one loopback no-store server with containment, explicit MIME and authoritative access logs. Browser creation is headed and uses `gpuChromeArgs()` and the inherited Apple GPU lease. The requested URL selects `cityx=1`, tier 1/profile T1, enabled v2, fixed 10:00 and clear weather. Appearance/Start, hidden title, frame-hook context, enabled v2 readiness, actual Apple/Metal and CITYX readiness are prerequisites to t=0.

The intended route uses `resolveRoute().cameras.walk` for C1–C7, with C1/C2 → X1/X2/X3 → C3–C7 → identical C1. Extension anchors come from authored navigation segments in CITYX tiles `4,0`, `5,1`, `6,2`; the CLI records exact coordinates, segment indexes and source hashes, checks bounds and ≥900 m separation, and checks loaded/navigable waypoints during warming. One full route is warmed, followed by 30 seconds at C1. Measured loops are 300 seconds, with 30-second scheduled dwells and C1 samples at 0,300,…,1800. Teleport timestamps and actual dwell duration are recorded. Source scene-specific weather/time presets are not applied; the requested clear/10:00 conditions remain fixed. Actual positions and loaded CITYX keys/pending/unload state accompany samples. No reload, cache clear or forced GC occurs.

These are planned coordinates, derived read-only from dispatch sources, **not visited or validated in a browser**. `planned-route.json` retains full precision, yaw, heights, bounds, navigation indexes and hashes. C1–C7 use `js/gfx/bench_route.js:25–38`; extension anchors use the named compressed source's `nav[index]` midpoint. All extension distances exceed two 450 m tiles and 900 m from C1; runtime navigability and loaded residency remain UNMEASURED.

| Order | Anchor | X / Z (m, rounded) | Source anchor |
| --- | --- | --- | --- |
| 0 | C1 | 0 / 57 | opera + (0,48), starting/return anchor |
| 1 | C2 | 313 / 482 | longest Cầu Đất segment midpoint |
| 2 | X1 | 2029.949518 / 208.066300 | `content/cityx/4_0.json.gz:nav[185]`, 2035.563 m from C1 |
| 3 | X2 | 2472.662437 / 672.850729 | `content/cityx/5_1.json.gz:nav[297]`, 2548.202 m from C1 |
| 4 | X3 | 2931.750619 / 1153.336897 | `content/cityx/6_2.json.gz:nav[265]`, 3130.035 m from C1 |
| 5 | C3 | -1146 / 270 | market + (-5,60) |
| 6 | C4 | -974 / 284 | lake + (48,-20) |
| 7 | C5 | 492.25 / -452.4 | longest Điện Biên Phủ segment midpoint |
| 8 | C6 | 1123 / -1020 | port + (-40,30) |
| 9 | C7 | -234 / 191 | lechan + (0,25) |

Each scheduled sample reads renderer geometry/texture counts, program count and CDP `JSHeapUsedSize`, actual tier/GPU, pipeline profile/scale/frame cap, config ID, route state, errors and sibling lease observations. Actual browser timestamps, command/receipt bounds and scan completion times are retained; an acquisition finishing outside the two-second window also fails. Heap and renderer counters precede the ownership scan's transient allocations. Missing/unreadable sibling ownership is unknown, never idle. The inherited own slot is excluded; other owner files are read-only. Memory readings are kept under contention; frame timing is not claimed to be isolated. The existing `__hp.gfx.stats` is started with the effective frame-cap callback, without another frame collector.

Scene resource scans occur only at scheduled samples, using existing `tagRoots()`/`subsystemOf()`. UUIDs are deduplicated globally. Resources shared across subsystem owners appear once in a shared bucket; `other` is explicitly unattributed. Scene-reachable resource ownership differs from renderer upload/cache/render-target aggregates; programs cannot be assigned to a scene owner from these public APIs. No second name-based ownership classifier is introduced.

| Required measurement | Result |
| --- | --- |
| Actual tier/GPU/browser/effective profile | UNMEASURED — asset provenance blocks browser launch |
| CITYX loaded and exact navigable coordinates | UNMEASURED — authored route planned, runtime validation pending |
| 1800 seconds / 61 rows / ±2-second drift | UNMEASURED — zero samples |
| All / settled / same-anchor slopes | UNMEASURED — no measured series |
| gfxSys geometry/texture/material ownership, shared and unattributed | UNMEASURED — no scene scan |
| Heap/program cross-check, errors, milestones and contention | UNMEASURED — no browser or sample |
| Real leaks and owner TODO reproductions | N/A — no real capture; no invented leak or active red defect test |

The attached regression was run before adding the tool and failed with `ERR_MODULE_NOT_FOUND`, exit 1, as required. The owned test was also copied into a temporary exact-base worktree and failed importing the absent tool, exit 1; that copy was removed and the clean temporary worktree was removed afterward. The candidate's 14 ordinary green tests pass with zero skips/TODOs. They cover +1 retained geometry/sample, flat, bounded plateau, stable cycles, per-loop growth, heap/program/texture growth, invalid/missing metrics, drift, slow acquisition, early end, purity and import safety. The attached candidate regression passes 2/2. No synthetic fixture is presented as a real observed leak.

Command paths: `IN=/Users/macstudio/hp-world-work/jobs-out/NYDf/inputs/NYDf-in`, `OUT=/Users/macstudio/hp-world-work/jobs-out/NYDf`, `BASE_SHA=ad37da55eb9216e1214e1d3bed643e2f106bee81`. Selector runs use `TMPDIR=$OUT/test-tmp` and `HPW_NO_DEPLOY=1`. Existing release tests use a stub; no deployment or real Wrangler command was performed.

| Command from repo root | Exit | Evidence/result |
| --- | --- | --- |
| `node "$IN/timeout.mjs" 60 node --test "$IN/regression.test.mjs"` on unchanged base | 1 | `base-regression.log`, expected absent module |
| `node "$IN/timeout.mjs" 60 node --test tests/qa/nx139_soak.test.mjs` in temporary base | 1 | `base-owned-regression.log`, expected absent module |
| `node "$IN/timeout.mjs" 60 node --test tests/qa/nx139_soak.test.mjs` on candidate | 0 | `owned-tests.log`, 14 pass / 0 fail / 0 skip / 0 TODO |
| `node "$IN/timeout.mjs" 60 node --test "$IN/regression.test.mjs"` on candidate | 0 | `candidate-regression.log`, 2 pass |
| `node "$IN/timeout.mjs" 120 node "$IN/test_select.mjs" --base "$BASE_SHA" --json` | 0 | `selector-preview.json`, `full=false`, 36/1314 files |
| `node "$IN/timeout.mjs" 1800 node "$IN/test_select.mjs" --base "$BASE_SHA" --run --test-timeout 120000` | 1 | `selector-run.log`, 15 reproduced base/env failures |
| `node "$IN/timeout.mjs" 120 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE_SHA" --json` | 0 | `host-selector-preview.json`, `full=false`, 36/1314 files |
| `node "$IN/timeout.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE_SHA" --run --test-timeout 120000` | 1 | `host-selector-run.log`, the same 15 base/env failures |
| `node "$IN/timeout.mjs" 5400 node tools/qa/mac/soak_mem.mjs --out "$OUT/evidence/capture"` | 1 | `capture-command.log`, asset gate, zero samples |
| Same 5400-second CLI wrapper with `--out "$OUT/evidence/capture-final"` | 1 | `capture-final-command.log`, asset gate, zero samples |

Literal attached-selector result:

```text
TEST_SELECT pass=360 fail=15 files=36 ms=545603 skip=10
```

Literal mandatory host-path result (the two selector sources have identical SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`):

```text
TEST_SELECT pass=360 fail=15 files=36 ms=874378 skip=10
```

Every selected failure was reproduced in a detached worktree at the exact dispatch SHA. `base-comparison.json` contains all 15 matching failing names, zero new names, and 2009 identical Pages assertion diagnostic lines. `base-selected-failures.log`, `base-nx75.log` and `base-pages.log` are the authoritative base reproductions. The initial dependency diagnostic `base-nx07.log` additionally lacked PGlite; the final reproduction reused the candidate's preinstalled server dependency tree, resolved via `require.resolve`, without installing anything. These inherited results are listed as **base/env** per the Mac test rule and do not cause this deliverable's NO-GO.

| Classification / selected file | Failures | Matching base reason |
| --- | --- | --- |
| base/env — `tests/e10_hermetic_census.test.mjs` | 1 | Existing ungated host input in `tests/npc5/nk1b.test.mjs` |
| base/env — `tests/nx87_overlap_fixture_contract.test.mjs` | 5 | Darwin libc has no Linux `prctl` |
| base/env — `tests/v2/i1e_activation.test.mjs` | 1 | Linux `/proc` process census unavailable |
| base/env — `tests/v2/nx07_migration_scope.test.mjs` | 2 | NX75 supervisor explicitly requires Linux |
| base/env — `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Same Linux supervisor requirement/startup cancellation failure |
| base/env — `tests/pages/build_pages.test.mjs` | 2 | Existing source-context/signage guard refusals, including the stubbed release check |

The I1e base/env cleanup defect left CPU-only fixture descendants. Only roots whose commands named this job's `test-tmp/i1e-smoke-child-test-*` and their descendants were signalled, after start-time checks. `test-child-cleanup.json` and `host-test-child-cleanup.json` retain ownership and empty remaining lists. No other jobs or leases were stopped or modified.

Final acceptance: **A1 PASS**, additive red→green and 14 ordinary green controls; **A2 FAIL**, required real GPU lifetime/CITYX/1800-second/61-row evidence is absent; **A3 FAIL**, actual slopes, resource ownership and contention cross-checks are absent. The browser collection path is implemented but remains unverified. No failed or unmeasured acceptance item is called GO.

The required `node "$IN/timeout.mjs" 120 node "$IN/audit.mjs" "$BASE_SHA" "$OUT/evidence/self-audit.json"` exits 0: all 17 REQUIRES and both Provides match, the changed set is exactly the three allowed new files, and unchanged `scanBrandText` reports zero hits. `self_review.md` records each acceptance item with exact commands, exits and evidence. Only the allowed tool, test and report are committed on `mac/NYDf`; all evidence is external, and the final worktree is clean. No game/render/asset fix, asset pin, owner policy, push, release or deployment is included.

Handoff: the native runner/asset provisioning owner must make the pinned storage ancestry available. Then rerun the complete warm route and bounded soak, inspect all/same-anchor slopes and ownership, and add owner-linked TODO replays for any real unresolved leak. The absence of a measured series cannot establish that the game is leak-free.

Lessons remain in this report because `KNOWLEDGE.md` is read-only: a locally present asset commit is insufficient when its required storage ancestry cannot be verified; renderer counts are objects, not byte/VRAM measurements; preserve early allocations and compare identical settled anchors; missing GPU owner state cannot establish idle hardware.

STATUS: NO-GO: required local assets-storage ancestry is unavailable; the real GPU soak and A2/A3 measurements remain unmeasured.
