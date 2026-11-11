# NYDbc — NX120 current-source browser gate

NYD_GATE_V1. The completed capture is **NO-GO**: the unchanged tier 3 / v2=1 diagnostic exited 1. It reported unreachable NPC slots npc80_slot_24 at (58,14) and npc80_slot_45 at (100,14), plus NPC4 invalid street:1134. These are original runtime invariant failures, with zero recorded JavaScript errors and HTTP 404s. No browser row was retried or its assertions replaced. [Original failing diagnostic](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/capture/tier3-v21-diag/stdout.log).

Dispatch and measured game source: 786ed481ea842c8ca14ea1290909c1f0adc53393. The stale local noibo ref was never a diff target. Only this report is added to the checkout. All evidence paths in the JSON and inventory resolve relative to **jobs-out/NYDbc**; every linked evidence file is inside that job folder. [Complete evidence inventory](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/inventory.json).

| Requested tier | v2 | Actual tier | JS errors | HTTP 404 | diag / water / tour exit | Water reachable | Screenshots | Row verdict |
|---|---|---|---|---|---|---|---|---|
| 1 | 0 | 1 | 0 | 0 | 0 / 0 / 0 | 5 | 27 | GO |
| 1 | 1 | 1 | 0 | 0 | 0 / 0 / 0 | 5 | 27 | GO |
| 3 | 0 | 3 | 0 | 0 | 0 / 0 / 0 | 5 | 27 | GO |
| 3 | 1 | 3 | 0 | 0 | 1 / 0 / 0 | 5 | 27 | NO-GO |

All four diag identity lines report ANGLE Metal on Apple M5 Ultra. The browser binary reports Google Chrome 157.0.8103.51; Playwright is 1.48.2. These are native arm64 Mac observations, with no physical-phone performance claim. Every HTTP 404 total is the sum of path/status records in the two original-tool access intervals, including the failed diagnostic; all eight intervals have request evidence and all eight 404 maps are empty. JS errors are parsed from the original terminal result output of the tools. A nonzero invariant exit is retained even when JS and HTTP counts are zero.

The single pure-Node waterbfs execution exited 0 at 11:15:55 UTC and printed all five reachable destinations: Cửa sông Cấm, Bến Nghiêng Đồ Sơn, Hòn Dấu, Bến Cát Bà, Vịnh Lan Hạ. Its original stdout, exit and water_debug.png are retained; the same result is cited by every row. It was reused after setup was interrupted, and was not executed again. [Water result](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/capture/water-result.json).

The external orchestrator runs the unchanged diag and tour tools sequentially through their original openGame. Each child retains NODE_OPTIONS, HPW_MAC_GPU_LEASE, CHROME_PATH and PW_PATH. HPW_QA_EXTRA is exactly &qaTier=<1|3>&v2=<0|1>&server=off. HPW_MAC_GPU_SLOTS=4 makes the already assigned runner slot visible to the existing Mac gpulock; the inherited lease is preserved. Sampled owned browser roots never exceed one, actual flags include --use-angle=metal, and every measured tool closed its browser before the next child. The inherited child lease is absent after capture. No launch interception, loader, CDP adapter, extra browser probe or tracked helper was introduced. [Native dependency/lease configuration](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/native-runtime.json); [Sequential intervals and cleanup](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/post-capture-checks.json).

The unchanged defaults are viewport 1280×720, DPR 1, desktop, fresh nonpersistent storage, start=true, pin=true and seed=null. gfx2 is absent and defaults OFF; qaProfile, time, timefreeze and weather overrides are absent. Fresh v2=0 uses the Vietnam clock; v2=1 uses the original pho clock when loaded (7175 real seconds per game day). Weather remains enabled, unforced, on the original deterministic schedule. The tour retains its own setTime(.38/.88/.4) calls and normal waits/route. Actual dynamic initial hour/weather, a separate v2-ready assertion and a separate frame-hook/title-hidden assertion are **null/unmeasured** because unchanged openGame/diag/tour do not expose those measurements. No extra readiness behavior was substituted. [Default source facts and hashes](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/defaults-source-proof.json).

Visual inspection covered all 108 originals through lossless source-PNG decoding and four contact sheets. Both v2=1 tours retain the origin-selection panel over the world in all 27 images; clean world visibility for those rows is **UNMEASURED**. The tier 3 / v2=0 aerial image is mostly white/obscured; its cause is unmeasured. These are retained tool-output limitations for the QA/onboarding owners, not corrected art or new visual assertions. Contact sheets are analytical nearest-neighbour views; original PNGs remain unchanged. [T1 v2=0](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/visual/tier1-v20-contact.png), [T1 v2=1](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/visual/tier1-v21-contact.png), [T3 v2=0](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/visual/tier3-v20-contact.png), [T3 v2=1](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/visual/tier3-v21-contact.png).

NX109 is checked as tag NXUf with ^NOIBO_MERGED NXUf(?:c|F|B)*\s. Runtime checks before and after capture found no matching marker: **unmerged/unknown**, without imposing a dependency. ambience_layers.json includes the bicycle-bell ID in market/station/street/park. The actual access log records four completed bell GETs, one per tour, all **200**: two assets_lite/audio/ambience/ambience-bicycle-bell.ogg and two assets/audio/ambience/ambience-bicycle-bell.ogg. No audio error or 404 was inferred from the missing marker. [Marker and actual request receipts](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/nx109-final-check.json).

Asset setup verified local ASSETS_SHA 0120be106238e95d8db230ce960061a1defa15ec and its ancestry under assets-storage. A streamed local git archive exported only assets/ and assets_lite/ into a unique sibling directory, checked all 2306 file sizes against the commit tree, wrote the matching .complete marker and atomically published the disk cache under a per-SHA publication lock. No partial cache was published, no asset was fetched or substituted, and no pin was changed. The final overlay bound 127.0.0.1 only, served worktree files before that cache for the two asset roots, enforced containment, explicit MIME/no compression/no-store and timestamped access logs. [Asset setup](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/capture/assets-setup.json); [Asset tree manifest](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/capture/assets-export-manifest.json).

**Setup deviation:** two owned overlay server lifetimes occurred in this job. One unused overlay was started before the inherited-slot visibility issue was diagnosed; it has zero logged requests and was closed with the owned setup wrapper. All eight measured tools subsequently shared one final overlay, now closed. This misses the literal one-server-per-job constraint, so A3 is not claimed fully passing. Two earlier archive setup attempts also failed before server/browser launch. The initial Node pipeline failure and unsupported BSD tar -i attempt were fixed only in the external orchestrator; their logs are retained. The interrupted pre-browser interval has incomplete lifetime evidence and is excluded from the four measured rows, not counted as a zero-error result. [All setup/capture attempts](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/setup-attempts.json).

Original tool hashes below match both the pinned dispatch and the post-capture files. The sparse committed-audit fallback in check_herokit.mjs stayed unchanged; its separate pure-Node check passed 721/721.

| Unchanged source | SHA-256 |
|---|---|
| tools/diag.mjs | dfe07784e85aee4fdb2e2a23f063eb3989142a5e02692505005fd2dd61ac9674 |
| tools/tour.mjs | b3e65fd3538f75c84f8c91705b3e82c005e1a664b4c15415a54e3129dfb4a3af |
| tools/waterbfs.mjs | d0f06f16487eaebc812f6b1aed229702178f6747f250b971fb0e0572449b4035 |
| tools/qa/launch.mjs | bdbb37de86f5aa57071e573c417fd17cac7b73557f11f4ec98fb3c422afb80b9 |
| tools/qa/gpulock.mjs | 9c2072075bb44698ff5f7b18146269878cdb79c808950a00bb58e991cc2f297f |
| tools/qa/pw.mjs | 33caefd2def7a0ff3ede08f405258d6e9fdf43e3bf0897eff7f9ec0b0b2af765 |
| tools/check_herokit.mjs | 375e9b67303dbe6e6b582dd0fd142714ce1fc56386aeb86fc2f9590d2976791e |

[Before pins](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/capture/tool-hashes-before.json); [After pins](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/capture/tool-hashes-after.json); [Attachment/dispatch comparison](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/source-hashes.json). Only KNOWLEDGE.md differed from the older attachment snapshot; current relevant sections were read. KNOWLEDGE.md remains read-only; operational lessons are recorded here.

The complete actual captured JSON follows. Its tier3/v2=1 diagExit=1 deliberately fails the strict GO regression; it is not rewritten into a passing fixture.

```json
{
  "schema": "NYD_GATE_V1",
  "sourceSha": "786ed481ea842c8ca14ea1290909c1f0adc53393",
  "machine": {
    "platform": "darwin",
    "arch": "arm64",
    "hostname": "Mac-Studio-cua-Mac.local",
    "release": "27.2.0",
    "cpus": "Apple M5 Ultra",
    "memoryBytes": 103079215104,
    "node": "v24.22.2"
  },
  "browser": {
    "version": "Google Chrome 157.0.8103.51",
    "engine": "Chromium / ANGLE Metal",
    "identitySource": "original diag output; observed owned Chrome command flags"
  },
  "config": {
    "id": "NYDbc-unchanged-openGame",
    "base": "786ed481ea842c8ca14ea1290909c1f0adc53393",
    "assetsSha": "0120be106238e95d8db230ce960061a1defa15ec",
    "viewport": {
      "width": 1280,
      "height": 720
    },
    "deviceScaleFactor": 1,
    "mobile": false,
    "qa": true,
    "server": "off",
    "gfx2": {
      "parameter": null,
      "default": "OFF (empty opt-in set)"
    },
    "qaProfile": null,
    "time": {
      "parameter": null,
      "frozen": false,
      "default": "fresh storage loadTimeMode; solo weather/game clock; tour retains setTime(.38/.88/.4)"
    },
    "weather": {
      "parameter": null,
      "default": "enabled, schedule selected by original solo clock; unforced",
      "sampledState": null,
      "reason": "unchanged tools do not print weather state"
    },
    "seed": {
      "value": null,
      "reason": "openGame seed=null, original Math.random"
    },
    "storage": "fresh nonpersistent browser context per unchanged tool; initialStorage=null",
    "flags": "--use-angle=metal via existing mac_compat preload; original openGame defaults; actual flags in browser-lifetime.json",
    "route": "unchanged tools/tour.mjs landmark selection plus traffic/night/aerial; diag original entry",
    "extraByRun": [
      {
        "id": "tier1-v20",
        "url": "http://127.0.0.1:52479/index.html?quality=lite&qa=1&qaTier=1&v2=0&server=off"
      },
      {
        "id": "tier1-v21",
        "url": "http://127.0.0.1:52479/index.html?quality=lite&qa=1&qaTier=1&v2=1&server=off"
      },
      {
        "id": "tier3-v20",
        "url": "http://127.0.0.1:52479/index.html?quality=full&qa=1&qaTier=3&v2=0&server=off"
      },
      {
        "id": "tier3-v21",
        "url": "http://127.0.0.1:52479/index.html?quality=full&qa=1&qaTier=3&v2=1&server=off"
      }
    ],
    "v2Readiness": {
      "value": null,
      "reason": "unchanged openGame does not expose a separate v2 readiness assertion; retained as required"
    },
    "toolHashesUnchanged": true,
    "evidenceRoot": "jobs-out/NYDbc",
    "waterResult": "evidence/capture/water-result.json",
    "audio": "evidence/capture/nx109-runtime.json"
  },
  "runs": [
    {
      "requestedTier": 1,
      "v2": false,
      "tier": 1,
      "gpu": "ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)",
      "sourceSha": "786ed481ea842c8ca14ea1290909c1f0adc53393",
      "configId": "tier1-v20",
      "effectiveProfile": {
        "value": "T1",
        "basis": "source-derived desktop-tier default; not separately probed"
      },
      "jsErrors": 0,
      "http404": 0,
      "diagExit": 0,
      "waterbfsExit": 0,
      "waterReachable": 5,
      "tourExit": 0,
      "screenshots": [
        "evidence/capture/tier1-v20-tour/screenshots/tour-aerial_center.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-bridge.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-bvviettiep.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-cathedral.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-chuahang.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-dennghe.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-dentamky.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-dinhhk.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-lake.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-lechan.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-market.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-museum.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-nhaken.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-nhnn.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-night_opera.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-opera.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-port.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-postoffice.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-quanhoa.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-rap78.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-station.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-thcsnq.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-thcstp.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-thptnq.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-traffic_junction.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-traffic_square.png",
        "evidence/capture/tier1-v20-tour/screenshots/tour-ubnd.png"
      ],
      "rawLogs": [
        "evidence/capture/tier1-v20-diag/stdout.log",
        "evidence/capture/tier1-v20-diag/stderr.log",
        "evidence/capture/tier1-v20-diag/access.jsonl",
        "evidence/capture/tier1-v20-diag/exit.json",
        "evidence/capture/tier1-v20-diag/browser-lifetime.json",
        "evidence/capture/tier1-v20-tour/stdout.log",
        "evidence/capture/tier1-v20-tour/stderr.log",
        "evidence/capture/tier1-v20-tour/access.jsonl",
        "evidence/capture/tier1-v20-tour/exit.json",
        "evidence/capture/tier1-v20-tour/browser-lifetime.json",
        "evidence/capture/waterbfs/stdout.log",
        "evidence/capture/waterbfs/stderr.log",
        "evidence/capture/waterbfs/access.jsonl",
        "evidence/capture/waterbfs/exit.json",
        "evidence/capture/waterbfs/browser-lifetime.json",
        "evidence/capture/water-result.json"
      ],
      "evidenceVerified": true,
      "sequentialBrowsers": true,
      "diagIdentity": {
        "tier": 1,
        "gpu": "ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)",
        "hpReadyMs": 6826,
        "startReadyMs": 8449
      },
      "jsErrorDetails": {
        "diag": {
          "count": 0
        },
        "tour": {
          "count": 0
        }
      },
      "http404ByTool": {
        "diag": {},
        "tour": {}
      },
      "intervals": [
        "evidence/capture/tier1-v20-diag/exit.json",
        "evidence/capture/tier1-v20-tour/exit.json"
      ],
      "missingReasons": [],
      "verdict": "GO",
      "failures": []
    },
    {
      "requestedTier": 1,
      "v2": true,
      "tier": 1,
      "gpu": "ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)",
      "sourceSha": "786ed481ea842c8ca14ea1290909c1f0adc53393",
      "configId": "tier1-v21",
      "effectiveProfile": {
        "value": "T1",
        "basis": "source-derived desktop-tier default; not separately probed"
      },
      "jsErrors": 0,
      "http404": 0,
      "diagExit": 0,
      "waterbfsExit": 0,
      "waterReachable": 5,
      "tourExit": 0,
      "screenshots": [
        "evidence/capture/tier1-v21-tour/screenshots/tour-aerial_center.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-bridge.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-bvviettiep.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-cathedral.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-chuahang.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-dennghe.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-dentamky.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-dinhhk.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-lake.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-lechan.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-market.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-museum.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-nhaken.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-nhnn.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-night_opera.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-opera.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-port.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-postoffice.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-quanhoa.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-rap78.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-station.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-thcsnq.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-thcstp.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-thptnq.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-traffic_junction.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-traffic_square.png",
        "evidence/capture/tier1-v21-tour/screenshots/tour-ubnd.png"
      ],
      "rawLogs": [
        "evidence/capture/tier1-v21-diag/stdout.log",
        "evidence/capture/tier1-v21-diag/stderr.log",
        "evidence/capture/tier1-v21-diag/access.jsonl",
        "evidence/capture/tier1-v21-diag/exit.json",
        "evidence/capture/tier1-v21-diag/browser-lifetime.json",
        "evidence/capture/tier1-v21-tour/stdout.log",
        "evidence/capture/tier1-v21-tour/stderr.log",
        "evidence/capture/tier1-v21-tour/access.jsonl",
        "evidence/capture/tier1-v21-tour/exit.json",
        "evidence/capture/tier1-v21-tour/browser-lifetime.json",
        "evidence/capture/waterbfs/stdout.log",
        "evidence/capture/waterbfs/stderr.log",
        "evidence/capture/waterbfs/access.jsonl",
        "evidence/capture/waterbfs/exit.json",
        "evidence/capture/waterbfs/browser-lifetime.json",
        "evidence/capture/water-result.json"
      ],
      "evidenceVerified": true,
      "sequentialBrowsers": true,
      "diagIdentity": {
        "tier": 1,
        "gpu": "ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)",
        "hpReadyMs": 7125,
        "startReadyMs": 8944
      },
      "jsErrorDetails": {
        "diag": {
          "count": 0
        },
        "tour": {
          "count": 0
        }
      },
      "http404ByTool": {
        "diag": {},
        "tour": {}
      },
      "intervals": [
        "evidence/capture/tier1-v21-diag/exit.json",
        "evidence/capture/tier1-v21-tour/exit.json"
      ],
      "missingReasons": [],
      "verdict": "GO",
      "failures": []
    },
    {
      "requestedTier": 3,
      "v2": false,
      "tier": 3,
      "gpu": "ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)",
      "sourceSha": "786ed481ea842c8ca14ea1290909c1f0adc53393",
      "configId": "tier3-v20",
      "effectiveProfile": {
        "value": "T3",
        "basis": "source-derived desktop-tier default; not separately probed"
      },
      "jsErrors": 0,
      "http404": 0,
      "diagExit": 0,
      "waterbfsExit": 0,
      "waterReachable": 5,
      "tourExit": 0,
      "screenshots": [
        "evidence/capture/tier3-v20-tour/screenshots/tour-aerial_center.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-bridge.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-bvviettiep.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-cathedral.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-chuahang.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-dennghe.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-dentamky.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-dinhhk.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-lake.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-lechan.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-market.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-museum.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-nhaken.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-nhnn.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-night_opera.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-opera.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-port.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-postoffice.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-quanhoa.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-rap78.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-station.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-thcsnq.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-thcstp.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-thptnq.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-traffic_junction.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-traffic_square.png",
        "evidence/capture/tier3-v20-tour/screenshots/tour-ubnd.png"
      ],
      "rawLogs": [
        "evidence/capture/tier3-v20-diag/stdout.log",
        "evidence/capture/tier3-v20-diag/stderr.log",
        "evidence/capture/tier3-v20-diag/access.jsonl",
        "evidence/capture/tier3-v20-diag/exit.json",
        "evidence/capture/tier3-v20-diag/browser-lifetime.json",
        "evidence/capture/tier3-v20-tour/stdout.log",
        "evidence/capture/tier3-v20-tour/stderr.log",
        "evidence/capture/tier3-v20-tour/access.jsonl",
        "evidence/capture/tier3-v20-tour/exit.json",
        "evidence/capture/tier3-v20-tour/browser-lifetime.json",
        "evidence/capture/waterbfs/stdout.log",
        "evidence/capture/waterbfs/stderr.log",
        "evidence/capture/waterbfs/access.jsonl",
        "evidence/capture/waterbfs/exit.json",
        "evidence/capture/waterbfs/browser-lifetime.json",
        "evidence/capture/water-result.json"
      ],
      "evidenceVerified": true,
      "sequentialBrowsers": true,
      "diagIdentity": {
        "tier": 3,
        "gpu": "ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)",
        "hpReadyMs": 7700,
        "startReadyMs": 11223
      },
      "jsErrorDetails": {
        "diag": {
          "count": 0
        },
        "tour": {
          "count": 0
        }
      },
      "http404ByTool": {
        "diag": {},
        "tour": {}
      },
      "intervals": [
        "evidence/capture/tier3-v20-diag/exit.json",
        "evidence/capture/tier3-v20-tour/exit.json"
      ],
      "missingReasons": [],
      "verdict": "GO",
      "failures": []
    },
    {
      "requestedTier": 3,
      "v2": true,
      "tier": 3,
      "gpu": "ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)",
      "sourceSha": "786ed481ea842c8ca14ea1290909c1f0adc53393",
      "configId": "tier3-v21",
      "effectiveProfile": {
        "value": "T3",
        "basis": "source-derived desktop-tier default; not separately probed"
      },
      "jsErrors": 0,
      "http404": 0,
      "diagExit": 1,
      "waterbfsExit": 0,
      "waterReachable": 5,
      "tourExit": 0,
      "screenshots": [
        "evidence/capture/tier3-v21-tour/screenshots/tour-aerial_center.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-bridge.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-bvviettiep.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-cathedral.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-chuahang.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-dennghe.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-dentamky.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-dinhhk.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-lake.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-lechan.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-market.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-museum.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-nhaken.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-nhnn.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-night_opera.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-opera.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-port.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-postoffice.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-quanhoa.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-rap78.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-station.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-thcsnq.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-thcstp.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-thptnq.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-traffic_junction.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-traffic_square.png",
        "evidence/capture/tier3-v21-tour/screenshots/tour-ubnd.png"
      ],
      "rawLogs": [
        "evidence/capture/tier3-v21-diag/stdout.log",
        "evidence/capture/tier3-v21-diag/stderr.log",
        "evidence/capture/tier3-v21-diag/access.jsonl",
        "evidence/capture/tier3-v21-diag/exit.json",
        "evidence/capture/tier3-v21-diag/browser-lifetime.json",
        "evidence/capture/tier3-v21-tour/stdout.log",
        "evidence/capture/tier3-v21-tour/stderr.log",
        "evidence/capture/tier3-v21-tour/access.jsonl",
        "evidence/capture/tier3-v21-tour/exit.json",
        "evidence/capture/tier3-v21-tour/browser-lifetime.json",
        "evidence/capture/waterbfs/stdout.log",
        "evidence/capture/waterbfs/stderr.log",
        "evidence/capture/waterbfs/access.jsonl",
        "evidence/capture/waterbfs/exit.json",
        "evidence/capture/waterbfs/browser-lifetime.json",
        "evidence/capture/water-result.json"
      ],
      "evidenceVerified": true,
      "sequentialBrowsers": true,
      "diagIdentity": {
        "tier": 3,
        "gpu": "ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)",
        "hpReadyMs": 7777,
        "startReadyMs": 9300
      },
      "jsErrorDetails": {
        "diag": {
          "count": 0
        },
        "tour": {
          "count": 0
        }
      },
      "http404ByTool": {
        "diag": {},
        "tour": {}
      },
      "intervals": [
        "evidence/capture/tier3-v21-diag/exit.json",
        "evidence/capture/tier3-v21-tour/exit.json"
      ],
      "missingReasons": [],
      "verdict": "NO-GO",
      "failures": [
        "diagExit=1"
      ]
    }
  ]
}
```

<!-- TEST_RESULTS_START -->
Both selectors previewed **full=false**, selecting 16/1315 files, with only the allowed report changed. The attached run used a 1800 s wrapper and --test-timeout 120000; the required native primer command used its 1800 s wrapper and --base 786ed481ea842c8ca14ea1290909c1f0adc53393 --run. Literal results in attached, then native order (both process exits **1**):

```text
TEST_SELECT pass=221 fail=2 files=16 ms=432681 skip=1
TEST_SELECT pass=221 fail=2 files=16 ms=392116 skip=1
```

Both failures are in tests/pages/build_pages.test.mjs:175 and :449: the HEAD plan rejects existing source-context findings, and the stubbed login check exits 1 instead of 2 after the same refusals. They were reproduced with **HEAD exactly at the pinned base, git status clean, empty diff, and the report held outside the checkout**. Only those two failing subtests were selected for the base reproduction (600 s command wrapper, 120000 ms test limit); it exited 1 with both identical failures. Full assertion payloads match both selectors after removing only Node runner stack-frame lines, trailing whitespace and title timings. These selected failures are **base/env** under the dispatch rule and are not a reason for the NO-GO for this job. The report was restored byte-for-byte and staged afterward. [Clean-base command/source proof](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/base-reproduction-proof.json); [Exact assertion comparison](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/base-failure-comparison.json); [Raw base output](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/selector-base-failures.stdout.log).

| Regression/check | Exit/result | Evidence |
|---|---|---|
| Attached regression on unchanged base, 60 s wrapper | 1: controls PASS, actual report missing (expected additive red) | [evidence/regression-base.stdout.log](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/regression-base.stdout.log) |
| New external actual-report regression on unchanged base, 60 s wrapper | 1: fail-closed controls PASS, actual report missing (expected additive red) | [evidence/actual-regression-base.stdout.log](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/actual-regression-base.stdout.log) |
| Attached actual-report regression, 60 s wrapper | 1: controls PASS; actual report FAIL at diagExit 1 != 0 | [evidence/regression-final.stdout.log](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/regression-final.stdout.log) |
| New external actual-report regression, 60 s wrapper | 1: controls PASS; actual report FAIL at original diagExit=1 | [evidence/actual-regression-final.stdout.log](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/actual-regression-final.stdout.log) |
| Independent retained-evidence integrity audit | PASS, 66/66 checks, including actual files/counts/PNG decoding for all four rows | [evidence/evidence-integrity.json](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/evidence-integrity.json) |
| Attached selector preview/run | full=false; exit 1, base/env only | [evidence/selector-attached-preview.json](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/selector-attached-preview.json); [evidence/selector-attached-run.stdout.log](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/selector-attached-run.stdout.log) |
| Native selector preview/run | full=false; exit 1, base/env only | [evidence/selector-native-preview.json](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/selector-native-preview.json); [evidence/selector-native-run.stdout.log](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/selector-native-run.stdout.log) |

No tracked test or helper was added. The external regression imports the pure verdict/parser functions from run-gates.mjs; importing it performs no browser, env, lease or server work. It compares the report JSON to the actual captured gate and checks real evidence, while corrupted controls reject missing counts, mismatched tier/SHA/GPU, software identity, exits, missing evidence and overlapping browser lifetimes. The strict actual GO regression remains red and A1 is not marked passing.

| Acceptance | Result | Exact assessment |
|---|---|---|
| A1 | FAIL | Both additive base checks are red and corrupted controls pass; the actual report correctly fails the strict GO gate on original diagExit=1. |
| A2 | FAIL | All four real-GPU rows, 108 images, actual tier/GPU/SHA, per-tool server-log 404s, JS counts and the once-only 5/5 water result exist; tier3/v2=1 violates the required zero diagnostic exit. |
| A3 | FAIL overall | Original hashes, inherited leases, eight sequential clean browser lifetimes, report-only diff and inventory checks pass. The unused setup overlay plus final measured overlay violate the literal one-server-per-job rule. |

The unchanged auditor exited 0: all ten REQUIRES plus the Provides marker passed, the outside-allowlist set is empty, and changed-file scanBrandText reports zero hits. Scope/stat and cleanup details are recorded in [Unchanged attached auditor output](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/self-audit.json) and [Mandatory self-review](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/self_review.md). Diagnostic adapter/browser labels are evidence required by this task. NPC4/spawn reachability and onboarding/QA coverage findings are handed off in [Owner findings](/Users/macstudio/hp-world-work/jobs-out/NYDbc/evidence/visual-review.json); no runtime/audio/art changes were made.
<!-- TEST_RESULTS_END -->

Evidence inventory groups: evidence/capture/gate.json contains the same JSON as above; evidence/capture/tier*-diag/ and tier*-tour/ contain raw stdout.log, stderr.log, exit.json, access.jsonl and browser-lifetime.json; each tour screenshots/ holds 27 originals. evidence/capture/waterbfs/ holds the once-only water result and debug PNG. evidence/capture/overlay-access.jsonl is the authoritative final server log. evidence/visual/ maps every contact-sheet cell to its original image and pixel statistics. evidence/inventory.json resolves every retained evidence path with bytes and SHA-256; evidence/self_review.md records the final A1–A3/contracts/scope review. Inputs were checksum-verified and unpacked only from the supplied tar; no evidence archive was extracted.

STATUS: NO-GO: tier 3/v2=1 original diag exit 1 (NPC reachability/NPC4); one-server-per-job setup constraint missed.
