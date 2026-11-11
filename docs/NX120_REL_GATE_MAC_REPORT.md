NYDb — NX120: Current-noibo pre-push browser gate (Mac)

NO-GO. Capture stopped at the mandatory asset provenance prerequisite: commit `0120be106238e95d8db230ce960061a1defa15ec` exists locally, but neither `refs/heads/assets-storage` nor `refs/remotes/origin/assets-storage` exists. Both ref checks and ancestry checks exit 128. The task explicitly requires early NO-GO without fetch or substitution. No asset cache was exported or published; no overlay server or game browser was started.

Dispatch game/source SHA: `ad37da55eb9216e1214e1d3bed643e2f106bee81`; branch: `mac/NYDb`. All 20 unique attachment source hashes match the checkout. The one tracked addition is this report; gameplay, assets, pins, tools, tests and KNOWLEDGE.md remain at dispatch bytes. Lessons are recorded here under the task’s exact write allowlist.

Pure-Node waterbfs ran exactly once under its 120 s deadline: exit 0, all five exact reachable outputs present (Cửa sông Cấm; Bến Nghiêng Đồ Sơn; Hòn Dấu; Bến Cát Bà; Vịnh Lan Hạ). All four requested rows cite that same result. Its debug PNG is under external evidence.

| Requested tier | v2 | Quality | Actual tier/GPU | JS errors / HTTP 404 | diag / water / tour exits | Screenshots | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 0 | lite | null: capture blocked | null / null | null / 0 / null | 0 (unmeasured) | NO-GO |
| 1 | 1 | lite | null: capture blocked | null / null | null / 0 / null | 0 (unmeasured) | NO-GO |
| 3 | 0 | full | null: capture blocked | null / null | null / 0 / null | 0 (unmeasured) | NO-GO |
| 3 | 1 | full | null: capture blocked | null / null | null / 0 / null | 0 (unmeasured) | NO-GO |

The four browser rows are UNMEASURED. Missing diag/tour logs, renderer identity, readiness, browser lifetime records, screenshots and overlay-server access intervals remain null or empty with the prerequisite reason; they are never converted to zero. The available per-row rawLogs point to the preflight stop and shared water evidence, not fabricated diag/tour output. HTTP 404 by path cannot be determined without the authoritative server log. No GPU, phone performance, Gate B, visual approval or enabled-v2 readiness claim is made.

The unchanged openGame source requests 1280×720, DPR 1, a fresh isolated context, Start and appearance selection, quality pinning, real GPU, no initialStorage or seeded Math.random. Each intended child receives `HPW_QA_EXTRA='&qaTier=<1|3>&v2=<0|1>&server=off'`; the URL shape is in config below. There is no qaProfile, gfx2, time, timefreeze or weather override. Source defaults are gfx2 OFF/empty set, Vietnam time for fresh storage, and scheduled weather (seed 0x48505735, epoch 2026-01-01). Tour retains its own 0.38 landmark/traffic, 0.88 night and 0.4 aerial time changes. Effective runtime values are unmeasured. Existing mac_compat would supply ANGLE Metal; the actual backend is null because capture did not launch.

`NODE_OPTIONS`, `HPW_MAC_GPU_LEASE`, `CHROME_PATH` and `PW_PATH` were inherited intact in the bounded orchestration and water child. Only their presence is recorded. Chrome metadata was obtained by `--version`, without a game/browser GPU preflight. No loader/CDP adapter, launch interception, replacement assertion, tracked helper or new tracked test was introduced. No browser/driver/server was owned at shutdown and the runner’s inherited GPU lease was retained.

NX109 runtime check: `/Users/macstudio/hp-world-work/phaseD/final_gate.log` was readable at 2026-11-11T10:27:19.725Z; no line matched `^NOIBO_MERGED NXUf(?:c|F|B)*\s`. Status: **unmerged/unknown**, not a dependency failure. The dispatch ambience_layers.json contains ambience-bicycle-bell events for market, station, street and park. Request observation and HTTP status are null because no browser ran; no bicycle 404 is inferred. Audio and check_herokit’s committed-input fallback remain unchanged.

Original tool SHA-256 values (before and after are identical; complete dispatch hash evidence is external):

| Path | SHA-256 |
| --- | --- |
| tools/diag.mjs | dfe07784e85aee4fdb2e2a23f063eb3989142a5e02692505005fd2dd61ac9674 |
| tools/tour.mjs | b3e65fd3538f75c84f8c91705b3e82c005e1a664b4c15415a54e3129dfb4a3af |
| tools/waterbfs.mjs | d0f06f16487eaebc812f6b1aed229702178f6747f250b971fb0e0572449b4035 |
| tools/qa/launch.mjs | bdbb37de86f5aa57071e573c417fd17cac7b73557f11f4ec98fb3c422afb80b9 |
| tools/qa/gpulock.mjs | 9c2072075bb44698ff5f7b18146269878cdb79c808950a00bb58e991cc2f297f |
| tools/qa/pw.mjs | 33caefd2def7a0ff3ede08f405258d6e9fdf43e3bf0897eff7f9ec0b0b2af765 |
| tools/check_herokit.mjs | 375e9b67303dbe6e6b582dd0fd142714ce1fc56386aeb86fc2f9590d2976791e |
| mac-kit/mac_compat.mjs | 8dfe9afc60cab93c559774753782ddd318bf818c3480d39c80f9a0862219971b |
| mac-kit/mac_gpulock.mjs | 958c7c29a0f8e1894228f35e01c65d20683cb49222001a846a468ac46a9b96a2 |

Actual NYD_GATE_V1 result (exactly four runs):

```json
{
  "schema": "NYD_GATE_V1",
  "sourceSha": "ad37da55eb9216e1214e1d3bed643e2f106bee81",
  "machine": {
    "platform": "darwin",
    "arch": "arm64",
    "model": "Mac17,15",
    "cpu": "Apple M5 Ultra",
    "logicalCpus": 30,
    "memoryBytes": 103079215104,
    "osRelease": "27.2.0",
    "node": "v24.22.2"
  },
  "browser": {
    "executable": "/Users/macstudio/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "version": "Google Chrome 157.0.8103.51",
    "versionReason": null,
    "playwrightVersion": "1.48.2",
    "playwrightReason": null,
    "launched": false,
    "requestedBackend": "ANGLE Metal through existing mac_compat preload",
    "actualBackend": null,
    "actualBackendReason": "Browser capture has not run"
  },
  "config": {
    "id": "NYDb-unchanged-openGame-v1",
    "requestedViewport": {
      "width": 1280,
      "height": 720
    },
    "requestedDpr": 1,
    "actualViewport": null,
    "actualDpr": null,
    "actualReason": "Capture unavailable until preflight passes",
    "quality": "tier1=lite; tier3=full",
    "qa": true,
    "qaProfile": null,
    "gfx2": {
      "query": null,
      "sourceDefault": "OFF; empty flag set",
      "actual": null
    },
    "time": {
      "query": null,
      "freeze": false,
      "defaultMode": "vietnam in a fresh context",
      "tourChanges": "0.38 landmark/traffic; 0.88 night_opera; 0.4 aerial_center"
    },
    "weather": {
      "query": null,
      "forced": false,
      "scheduleSeed": "0x48505735",
      "scheduleEpoch": "2026-01-01T00:00:00.000Z",
      "actual": null
    },
    "storage": "New isolated browser context per unchanged openGame; no initialStorage",
    "seed": null,
    "flags": {
      "start": true,
      "pin": true,
      "mobile": false,
      "software": false,
      "captureNetwork": false,
      "serviceWorkersBlocked": false
    },
    "route": "Unchanged tools/tour.mjs landmark pano selection, traffic junction/square, night_opera, aerial_center",
    "sourceSha": "ad37da55eb9216e1214e1d3bed643e2f106bee81",
    "assetsSha": "0120be106238e95d8db230ce960061a1defa15ec",
    "urlPattern": "http://127.0.0.1:<port>/index.html?quality=<lite|full>&qa=1&qaTier=<1|3>&v2=<0|1>&server=off"
  },
  "runs": [
    {
      "requestedTier": 1,
      "v2": false,
      "tier": null,
      "gpu": null,
      "sourceSha": "ad37da55eb9216e1214e1d3bed643e2f106bee81",
      "jsErrors": null,
      "http404": null,
      "diagExit": null,
      "waterbfsExit": 0,
      "waterReachable": 5,
      "tourExit": null,
      "screenshots": [],
      "rawLogs": [
        "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/capture-gate.log",
        "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/waterbfs.stdout.log",
        "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/waterbfs.stderr.log",
        "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/waterbfs.exit.json"
      ],
      "verdict": "NO-GO",
      "configId": "NYDb-unchanged-openGame-v1",
      "quality": "lite",
      "effectiveProfile": null,
      "unmeasuredReason": "Neither permitted assets-storage ref exists with ASSETS_SHA as an ancestor; task requires early NO-GO, no fetch/substitution",
      "evidenceComplete": false,
      "waterEvidence": "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/water-result.json",
      "intervals": [],
      "http404ByPath": null,
      "browserLifetime": null
    },
    {
      "requestedTier": 1,
      "v2": true,
      "tier": null,
      "gpu": null,
      "sourceSha": "ad37da55eb9216e1214e1d3bed643e2f106bee81",
      "jsErrors": null,
      "http404": null,
      "diagExit": null,
      "waterbfsExit": 0,
      "waterReachable": 5,
      "tourExit": null,
      "screenshots": [],
      "rawLogs": [
        "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/capture-gate.log",
        "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/waterbfs.stdout.log",
        "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/waterbfs.stderr.log",
        "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/waterbfs.exit.json"
      ],
      "verdict": "NO-GO",
      "configId": "NYDb-unchanged-openGame-v1",
      "quality": "lite",
      "effectiveProfile": null,
      "unmeasuredReason": "Neither permitted assets-storage ref exists with ASSETS_SHA as an ancestor; task requires early NO-GO, no fetch/substitution",
      "evidenceComplete": false,
      "waterEvidence": "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/water-result.json",
      "intervals": [],
      "http404ByPath": null,
      "browserLifetime": null
    },
    {
      "requestedTier": 3,
      "v2": false,
      "tier": null,
      "gpu": null,
      "sourceSha": "ad37da55eb9216e1214e1d3bed643e2f106bee81",
      "jsErrors": null,
      "http404": null,
      "diagExit": null,
      "waterbfsExit": 0,
      "waterReachable": 5,
      "tourExit": null,
      "screenshots": [],
      "rawLogs": [
        "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/capture-gate.log",
        "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/waterbfs.stdout.log",
        "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/waterbfs.stderr.log",
        "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/waterbfs.exit.json"
      ],
      "verdict": "NO-GO",
      "configId": "NYDb-unchanged-openGame-v1",
      "quality": "full",
      "effectiveProfile": null,
      "unmeasuredReason": "Neither permitted assets-storage ref exists with ASSETS_SHA as an ancestor; task requires early NO-GO, no fetch/substitution",
      "evidenceComplete": false,
      "waterEvidence": "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/water-result.json",
      "intervals": [],
      "http404ByPath": null,
      "browserLifetime": null
    },
    {
      "requestedTier": 3,
      "v2": true,
      "tier": null,
      "gpu": null,
      "sourceSha": "ad37da55eb9216e1214e1d3bed643e2f106bee81",
      "jsErrors": null,
      "http404": null,
      "diagExit": null,
      "waterbfsExit": 0,
      "waterReachable": 5,
      "tourExit": null,
      "screenshots": [],
      "rawLogs": [
        "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/capture-gate.log",
        "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/waterbfs.stdout.log",
        "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/waterbfs.stderr.log",
        "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/waterbfs.exit.json"
      ],
      "verdict": "NO-GO",
      "configId": "NYDb-unchanged-openGame-v1",
      "quality": "full",
      "effectiveProfile": null,
      "unmeasuredReason": "Neither permitted assets-storage ref exists with ASSETS_SHA as an ancestor; task requires early NO-GO, no fetch/substitution",
      "evidenceComplete": false,
      "waterEvidence": "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/water-result.json",
      "intervals": [],
      "http404ByPath": null,
      "browserLifetime": null
    }
  ],
  "nx109": {
    "tag": "NXUf",
    "pattern": "^NOIBO_MERGED NXUf(?:c|F|B)*\\s",
    "finalLog": "/Users/macstudio/hp-world-work/phaseD/final_gate.log",
    "readAt": "2026-11-11T10:27:19.725Z",
    "logAvailable": true,
    "mergeMarkers": [],
    "mergeStatus": "unmerged/unknown",
    "readReason": null,
    "layersPath": "content/audio/ambience_layers.json",
    "layersSha256": "2f2315b0854124977b82bb54f086fca0a1e6072bbf2a6f947af0e753e127ee06",
    "bicycleLayers": [
      {
        "district": "market",
        "key": "bicycle",
        "id": "ambience-bicycle-bell",
        "meanGap": 35
      },
      {
        "district": "station",
        "key": "bicycle",
        "id": "ambience-bicycle-bell",
        "meanGap": 35
      },
      {
        "district": "street",
        "key": "bicycle",
        "id": "ambience-bicycle-bell",
        "meanGap": 35
      },
      {
        "district": "park",
        "key": "bicycle",
        "id": "ambience-bicycle-bell",
        "meanGap": 65
      }
    ],
    "requestObserved": null,
    "requestStatuses": null,
    "requestReason": "Browser capture has not run; absence is not a fabricated 404"
  },
  "waterEvidence": "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/water-result.json",
  "preflight": "/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/preflight.json",
  "toolsUnchanged": true,
  "reasons": [
    "Neither permitted assets-storage ref exists with ASSETS_SHA as an ancestor; task requires early NO-GO, no fetch/substitution"
  ],
  "server": {
    "started": false,
    "closed": true
  },
  "verdict": "NO-GO",
  "completedAt": "2026-11-11T10:27:19.997Z"
}
```

Validation and command evidence:

<!-- VALIDATION_START -->
Base-red regression: `node "$IN/timeout.mjs" 60 node --test "$IN/regression.test.mjs"` on untouched dispatch, exit 1: 1 corrupted-controls test passed / 1 actual-report test failed (ENOENT, expected additive failure). Evidence: [base-regression.exit.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/base-regression.exit.json) and its stdout/stderr.

Attached preview: `node "$IN/timeout.mjs" 120 node "$IN/test_select.mjs" --base "$BASE_SHA" --json`, exit 0; **full=false**, 16/1313 files. Attached run: `node "$IN/timeout.mjs" 1800 node "$IN/test_select.mjs" --base "$BASE_SHA" --run --test-timeout 120000`, exit 1. Literal line:

```text
TEST_SELECT pass=221 fail=2 files=16 ms=288472 skip=1
```

Host preview used the same base and `--json`, exit 0, full=false, the same 16 files. Required host run: `node "$IN/timeout.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ad37da55eb9216e1214e1d3bed643e2f106bee81 --run`, exit 1. Literal line:

```text
TEST_SELECT pass=221 fail=2 files=16 ms=326544 skip=1
```

**base/env:** both selected failures are in tests/pages/build_pages.test.mjs: the HEAD build-plan assertion (line 175; expected no errors, actual 2,033 existing source/build diagnostics), and the release-guard login fixture (line 449; expected exit 2, actual 1 because the build is refused). Their full assertion messages, codes, actual/expected values and operators match exactly in focused candidate/base runs, both exit 1. The base run used this same worktree at the dispatch SHA with the new report temporarily outside it; `git status --porcelain` was empty. The report was restored unchanged. Both selector runs have identical detailed failure output after removing durations. The release-guard test uses `--dry-run`, stub_wrangler and a temporary output tree. Evidence: [selected-failures-comparison.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/selected-failures-comparison.json), [base-reproduction-state.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/base-reproduction-state.json), [host-failures-comparison.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/host-failures-comparison.json); exact argv, raw outputs and exits are retained alongside them. These base/env failures are not used as a reason for NYDb NO-GO.

Actual-report regression: `node "$IN/timeout.mjs" 60 node --test "$IN/regression.test.mjs"`, exit 1: corrupted controls pass; the actual report fails `null !== 1` for the unmeasured tier. **This task-owned acceptance failure is not waived as base/env.** No red defect test was added to Git. Evidence: [final-regression.exit.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/final-regression.exit.json) and its stdout/stderr.

External pure controls/import-safety check: 60 s wrapper, exit 0; all five control categories pass (actual four-row NO-GO, truncated diag, truncated tour, incomplete water, import safety). Evidence: [orchestrator-controls.exit.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/orchestrator-controls.exit.json). The report JSON equals the actual capture result, retained raw paths exist, and the common 5/5 water result is verified in [evidence-integrity.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/evidence-integrity.json). Cache/server/browser capture branches were not exercised or certified after the prerequisite failure.

Final audit: `node "$IN/timeout.mjs" 120 node "$IN/audit.mjs" "$BASE_SHA" "$OUT/evidence/self-audit.json"`; its receipt records exit 0, all 10 REQUIRES and the Provides check passed, outside=[], and changed-file scanBrandText has no hits. Diagnostic machine/browser labels were reviewed as evidence. [scope-check.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/scope-check.json) records the report-only diff/stat and source preservation. [final-state.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/final-state.json) records the commit on mac/NYDb and clean final status. The external report is an identical copy of the tracked report.

Acceptance: A1 FAIL (actual report cannot pass); A2 FAIL (four browser rows unmeasured; shared water result PASS); A3 FAIL for missing capture lifetime/access/screenshot evidence, with unchanged-tool hashes and report-only scope PASS. The exact unfinished evidence is actual tier/GPU, diag/tour stdout/stderr/exits, JS counts, server-log 404 intervals/by-path counts, all tour screenshots, browser lifetime/readiness and actual effective profiles for every row. NX109 request observation/status also remains null.
<!-- VALIDATION_END -->

Evidence inventory: `OUT=/Users/macstudio/hp-world-work/jobs-out/NYDb`; `IN=$OUT/NYDb-in`; `EVIDENCE=$OUT/evidence`. All paths in JSON are absolute and resolve under this external evidence directory. [inventory.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/inventory.json) lists bytes and SHA-256 for the retained evidence, including empty stderr logs. [self_review.md](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/self_review.md) records acceptance checks. No evidence archive was extracted.

| Evidence | Purpose |
| --- | --- |
| [attachment-verification.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/attachment-verification.json) | Input tar and payload checksums |
| [BASE_SHA](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/BASE_SHA) / [dispatch-preflight.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/dispatch-preflight.json) | Saved dispatch identity and 20 matching source hashes |
| [asset-ref-verification.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/asset-ref-verification.json) | Exact local commit/ref/ancestry commands and nonzero diagnostics |
| [run-gates.mjs](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/run-gates.mjs) | External import-safe orchestrator; unchanged tools only |
| [capture.exit.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture.exit.json) | Required 7200 s bounded capture command, exit 1 |
| [preflight.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/preflight.json) / [capture-gate.log](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/capture-gate.log) | Mandatory early-stop evidence; no server/browser |
| [water-result.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/water-result.json) / [waterbfs.stdout.log](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/waterbfs.stdout.log) | One shared 5/5 water check, exit 0 |
| [water_debug.png](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/water-debug/water_debug.png) | Original waterbfs debug output |
| [tool-hashes.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/tool-hashes.json) | Original and final tool hashes |
| [nx109-runtime.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/nx109-runtime.json) | Runtime merge-marker and ambience inspection |
| [gate-result.json](/Users/macstudio/hp-world-work/jobs-out/NYDb/evidence/capture/gate-result.json) | Actual four-row structured result |

Lesson: a local asset object alone does not establish the permitted assets-storage ancestry. Preserve null browser measurements when that prerequisite prevents launch; a passing water check cannot certify the browser matrix.

STATUS: NO-GO: Required local assets-storage refs are absent; four real-GPU diag/tour rows and actual-report regression acceptance are unfulfilled.
