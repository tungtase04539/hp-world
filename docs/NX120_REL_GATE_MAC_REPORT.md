**NYDbcc — NX120 release gate rerun after NPCR1 (NYD_GATE_V1)**

The measured browser gate passes all four rows on pinned dispatch `65a8256b4f340b055b080f955addfa60b1c553c6`. The tier 3 / v2=1 diagnostic now exits 0 and reports all entity invariants OK. This report replaces the previous NYDbc result at the dispatch base. The selected test failures are reproduced identically on the pinned base and classified base/env; the task-owned report regression and analyzer controls pass. Scope is this report and its external evidence.

Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NYDbcc`. All JSON evidence paths resolve relative to this root. [Evidence inventory](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/inventory.json); [Raw capture](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/capture/gate-result.json).

| Requested tier | v2 | Actual tier | JS errors | HTTP 404 | diag / water / tour exits | Water reachable | Screenshots | Row |
|---|---|---|---|---|---|---|---|---|
| 1 | 0 | 1 | 0 | 0 | 0 / 0 / 0 | 5 | 27 | GO |
| 1 | 1 | 1 | 0 | 0 | 0 / 0 / 0 | 5 | 27 | GO |
| 3 | 0 | 3 | 0 | 0 | 0 / 0 / 0 | 5 | 27 | GO |
| 3 | 1 | 3 | 0 | 0 | 0 / 0 / 0 | 5 | 27 | GO |

All four actual identity lines report `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Native arm64 Darwin 27.2.0, Google Chrome 157.0.8103.51, Playwright 1.48.2. Mac observations do not establish phone performance. [Host preflight](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/capture/host-preflight.json) confirms the display was unlocked and host `caffeinate -d` PID 31427 was active before the first listener. [Runtime and inherited lease metadata](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/capture/native-runtime.json).

Exactly one owned overlay listener served all eight unchanged tools at `127.0.0.1:64054`. The original diag and tour each used their own openGame, sequentially, under the inherited child Apple GPU lease. NODE_OPTIONS, HPW_MAC_GPU_LEASE, CHROME_PATH and PW_PATH were preserved for every child. The already assigned runner slot 4 was made visible with HPW_MAC_GPU_SLOTS=4 through the existing host policy; no second lease was requested by a replacement launcher. Actual owned Chrome flags contain `--use-angle=metal`. The maximum observed owned browser roots was one; each tool closed its browser and child lease before the next tool. The one server and all owned browser processes are closed. [Complete lifetimes and flags](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/capture/lifecycle.json).

HTTP 404 counts are derived from request/response/end records in each timestamped tool interval of the authoritative [overlay access log](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/capture/overlay-access.jsonl). The two per-row interval JSON files retain request totals and 404 counts by path. JavaScript counts come from the unchanged diag/tour terminal output. Raw stdout, stderr and exits are retained, including legitimately empty stderr files. Missing/truncated results fail with null and a reason. There were no retries or substituted assertions.

One pure-Node waterbfs execution exited 0 and printed reachable results for Cửa sông Cấm, Bến Nghiêng Đồ Sơn, Hòn Dấu, Bến Cát Bà and Vịnh Lan Hạ. All rows cite this same invocation and its retained debug PNG. [Water result and raw paths](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/capture/water-result.json).

Unchanged tool defaults: desktop viewport 1280×720, DPR 1, fresh nonpersistent context, initialStorage=null, start=true, pin=true and seed=null. Each child HPW_QA_EXTRA was exactly `&qaTier=<1|3>&v2=<0|1>&server=off`; qualities were lite/full for requested tiers 1/3. gfx2 was absent and defaults OFF; qaProfile, time, timefreeze and weather overrides were absent. Fresh v2=0 starts with the Vietnam clock; v2=1 loads the original pho clock (7175 real seconds per game day). Weather stays enabled on its original schedule. Tour retains its own setTime(.38/.88/.4), route, waits and UI cleanup. Actual initial hour/weather/profile samples and a separate title-hidden/frame-context/enabled-v2 readiness assertion are null with reasons because the unchanged tools do not emit them. [Source defaults proof](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/defaults-source-proof.json).

**Visual review:** all 108 original PNGs fully decode and retain their recorded hashes; all 12 indexed contact sheets were visually inspected. Both v2=1 tours have no large origin-selection card. Small v2 status HUDs and occasional transient toasts remain in the unchanged outputs. Both tier 3 aerials are mostly white/washed out, continuing the aerial limitation recorded in the previous dispatch report. The tier 3 / v2=1 rap78 view is largely occluded by a passing vehicle. Their causes/appearance correctness remain **UNMEASURED** for the renderer/tour owners. The supplied runtime gate has no image-similarity or appearance-quality threshold, so this GO does not certify those views. No image, route, wait or assertion was replaced. [Visual review and exact paths](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/visual-review.json); [indexed contact sheets](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/visual).

NX109 was checked at runtime as tag NXUf using `^NOIBO_MERGED NXUf(?:c|F|B)*\s`. Before and after capture, final_gate.log had no matching marker: **unmerged/unknown**. The committed ambience catalogue contains 4 bicycle-bell rows. The actual access log observed 4 bicycle-bell requests with statuses 200. There was no observed bell HTTP error; a missing merge marker is not treated as a dependency or invented 404. [Runtime marker and request receipts](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/capture/nx109-after.json).

ASSETS_SHA `0120be106238e95d8db230ce960061a1defa15ec` exists locally and is ancestral to both recorded assets-storage refs. The matching complete disk cache was reused after verifying all 2798 exported file sizes and containment (1648302708 bytes). No export or cache publication was needed. The overlay served worktree files first, with cache fallback only under assets/ and assets_lite/, containment checks, explicit MIME, no compression, no-store and bounded request/header deadlines. [Asset setup](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/capture/assets-setup.json); [Pinned asset manifest](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/capture/assets-manifest.json).

Original tool SHA-256 values match pinned dispatch and post-capture files. The sparse committed-audit fallback in check_herokit remains unchanged. Only KNOWLEDGE.md and tools/tour.mjs differ from the attachment snapshot; their changed dispatch content was re-read. The tour hash below includes the NPCR1 origin-card cleanup already committed at the pinned base. [Attachment/source comparison](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/capture/source-manifest-comparison.json).

| Unchanged source | SHA-256 |
|---|---|
| tools/diag.mjs | dfe07784e85aee4fdb2e2a23f063eb3989142a5e02692505005fd2dd61ac9674 |
| tools/tour.mjs | c554696bf00931000e9c6f5495605fafe50ee49e4780645f7988b221a19fc0a5 |
| tools/waterbfs.mjs | d0f06f16487eaebc812f6b1aed229702178f6747f250b971fb0e0572449b4035 |
| tools/qa/launch.mjs | bdbb37de86f5aa57071e573c417fd17cac7b73557f11f4ec98fb3c422afb80b9 |
| tools/qa/gpulock.mjs | 9c2072075bb44698ff5f7b18146269878cdb79c808950a00bb58e991cc2f297f |
| tools/qa/pw.mjs | 33caefd2def7a0ff3ede08f405258d6e9fdf43e3bf0897eff7f9ec0b0b2af765 |
| tools/check_herokit.mjs | 375e9b67303dbe6e6b582dd0fd142714ce1fc56386aeb86fc2f9590d2976791e |

Lessons retained here because KNOWLEDGE.md is read-only for this job: complete native/lease/cache preflight before starting the sole overlay listener; expose the inherited slot without replacing its lease; preserve raw nonzero invariant exits even when JS and HTTP counts are zero; distinguish merge-marker evidence from actual audio requests.

The complete actual captured JSON follows; no fixture data is used for the report.

```json
{
  "schema": "NYD_GATE_V1",
  "sourceSha": "65a8256b4f340b055b080f955addfa60b1c553c6",
  "machine": {
    "at": "2026-11-11T13:20:09.904Z",
    "sourceSha": "65a8256b4f340b055b080f955addfa60b1c553c6",
    "branch": "mac/NYDbcc",
    "platform": "darwin",
    "arch": "arm64",
    "release": "27.2.0",
    "cpu": "Apple M5 Ultra",
    "memoryBytes": 103079215104,
    "node": "v24.22.2",
    "screen": {
      "locked": false,
      "caffeinate": [
        {
          "pid": 31427,
          "command": "caffeinate -d"
        }
      ],
      "displaySleepPrevented": true
    }
  },
  "browser": {
    "version": "Google Chrome 157.0.8103.51",
    "playwrightVersion": "1.48.2",
    "engine": "Chromium / ANGLE Metal",
    "chromePath": "/Users/macstudio/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "playwrightModule": "/Users/macstudio/hp-world-work/mac-kit/runtime/node_modules/playwright-core/index.mjs"
  },
  "config": {
    "id": "NYDbcc-unchanged-openGame",
    "base": "65a8256b4f340b055b080f955addfa60b1c553c6",
    "assetsSha": "0120be106238e95d8db230ce960061a1defa15ec",
    "viewport": {
      "width": 1280,
      "height": 720
    },
    "deviceScaleFactor": 1,
    "mobile": false,
    "qa": true,
    "server": "off",
    "start": true,
    "pin": true,
    "gfx2": {
      "parameter": null,
      "default": "OFF: empty opt-in set"
    },
    "qaProfile": null,
    "seed": {
      "value": null,
      "reason": "unchanged openGame seed=null; original Math.random"
    },
    "storage": "fresh nonpersistent context per tool; initialStorage=null",
    "time": {
      "parameter": null,
      "frozen": false,
      "default": "unchanged solo clock; fresh v2=0 Vietnam clock, v2=1 pho clock; tour retains setTime(.38/.88/.4)"
    },
    "weather": {
      "parameter": null,
      "default": "enabled, original deterministic schedule, no force",
      "actualState": null,
      "reason": "not emitted by original tools"
    },
    "route": "unchanged tour landmark selection, traffic_junction, traffic_square, night_opera, aerial_center; diag original entry",
    "flags": "original openGame flags; existing host mac_compat rewrites ANGLE to Metal; actual owned flags in lifecycle.json",
    "HPW_MAC_GPU_SLOTS": 4,
    "extraTemplate": "&qaTier=<1|3>&v2=<0|1>&server=off",
    "unsupported": "actual dynamic initial clock/weather/profile and separate title/frame/v2 readiness assertions are null with per-run reasons",
    "oneServerVerified": true,
    "sequentialBrowsersVerified": true
  },
  "runs": [
    {
      "requestedTier": 1,
      "v2": false,
      "tier": 1,
      "gpu": "ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)",
      "sourceSha": "65a8256b4f340b055b080f955addfa60b1c553c6",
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
        "evidence/capture/tier1-v20-diag/exit.json",
        "evidence/capture/tier1-v20-diag/http-interval.json",
        "evidence/capture/tier1-v20-diag/analysis.json",
        "evidence/capture/tier1-v20-tour/stdout.log",
        "evidence/capture/tier1-v20-tour/exit.json",
        "evidence/capture/tier1-v20-tour/http-interval.json",
        "evidence/capture/tier1-v20-tour/analysis.json",
        "evidence/capture/overlay-access.jsonl",
        "evidence/capture/waterbfs/stdout.log",
        "evidence/capture/waterbfs/exit.json",
        "evidence/capture/water-result.json"
      ],
      "verdict": "GO",
      "configId": "NYDbcc-unchanged-openGame",
      "quality": "lite",
      "url": "http://127.0.0.1:64054/index.html?quality=lite&qa=1&qaTier=1&v2=0&server=off",
      "extra": "&qaTier=1&v2=0&server=off",
      "effectiveProfile": {
        "value": "T1",
        "source": "unchanged desktop-tier profile mapping; gfx2 defaults off",
        "runtimeSample": null,
        "reason": "original tools do not expose a profile sample"
      },
      "httpIntervals": [
        "evidence/capture/tier1-v20-diag/http-interval.json",
        "evidence/capture/tier1-v20-tour/http-interval.json"
      ],
      "unsupported": {
        "actualInitialTime": {
          "value": null,
          "reason": "unchanged original tools do not print the initial clock"
        },
        "actualWeather": {
          "value": null,
          "reason": "unchanged original tools do not print weather state"
        },
        "separateTitleFrameAndV2ReadinessProbe": {
          "value": null,
          "reason": "report-only job retains unchanged openGame readiness; no added browser adapter/probe"
        }
      },
      "screenshotVerification": {
        "reported": 27,
        "retained": 27,
        "pngHeadersAndDimensions": true
      },
      "failures": []
    },
    {
      "requestedTier": 1,
      "v2": true,
      "tier": 1,
      "gpu": "ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)",
      "sourceSha": "65a8256b4f340b055b080f955addfa60b1c553c6",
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
        "evidence/capture/tier1-v21-diag/exit.json",
        "evidence/capture/tier1-v21-diag/http-interval.json",
        "evidence/capture/tier1-v21-diag/analysis.json",
        "evidence/capture/tier1-v21-tour/stdout.log",
        "evidence/capture/tier1-v21-tour/exit.json",
        "evidence/capture/tier1-v21-tour/http-interval.json",
        "evidence/capture/tier1-v21-tour/analysis.json",
        "evidence/capture/overlay-access.jsonl",
        "evidence/capture/waterbfs/stdout.log",
        "evidence/capture/waterbfs/exit.json",
        "evidence/capture/water-result.json"
      ],
      "verdict": "GO",
      "configId": "NYDbcc-unchanged-openGame",
      "quality": "lite",
      "url": "http://127.0.0.1:64054/index.html?quality=lite&qa=1&qaTier=1&v2=1&server=off",
      "extra": "&qaTier=1&v2=1&server=off",
      "effectiveProfile": {
        "value": "T1",
        "source": "unchanged desktop-tier profile mapping; gfx2 defaults off",
        "runtimeSample": null,
        "reason": "original tools do not expose a profile sample"
      },
      "httpIntervals": [
        "evidence/capture/tier1-v21-diag/http-interval.json",
        "evidence/capture/tier1-v21-tour/http-interval.json"
      ],
      "unsupported": {
        "actualInitialTime": {
          "value": null,
          "reason": "unchanged original tools do not print the initial clock"
        },
        "actualWeather": {
          "value": null,
          "reason": "unchanged original tools do not print weather state"
        },
        "separateTitleFrameAndV2ReadinessProbe": {
          "value": null,
          "reason": "report-only job retains unchanged openGame readiness; no added browser adapter/probe"
        }
      },
      "screenshotVerification": {
        "reported": 27,
        "retained": 27,
        "pngHeadersAndDimensions": true
      },
      "failures": []
    },
    {
      "requestedTier": 3,
      "v2": false,
      "tier": 3,
      "gpu": "ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)",
      "sourceSha": "65a8256b4f340b055b080f955addfa60b1c553c6",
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
        "evidence/capture/tier3-v20-diag/exit.json",
        "evidence/capture/tier3-v20-diag/http-interval.json",
        "evidence/capture/tier3-v20-diag/analysis.json",
        "evidence/capture/tier3-v20-tour/stdout.log",
        "evidence/capture/tier3-v20-tour/exit.json",
        "evidence/capture/tier3-v20-tour/http-interval.json",
        "evidence/capture/tier3-v20-tour/analysis.json",
        "evidence/capture/overlay-access.jsonl",
        "evidence/capture/waterbfs/stdout.log",
        "evidence/capture/waterbfs/exit.json",
        "evidence/capture/water-result.json"
      ],
      "verdict": "GO",
      "configId": "NYDbcc-unchanged-openGame",
      "quality": "full",
      "url": "http://127.0.0.1:64054/index.html?quality=full&qa=1&qaTier=3&v2=0&server=off",
      "extra": "&qaTier=3&v2=0&server=off",
      "effectiveProfile": {
        "value": "T3",
        "source": "unchanged desktop-tier profile mapping; gfx2 defaults off",
        "runtimeSample": null,
        "reason": "original tools do not expose a profile sample"
      },
      "httpIntervals": [
        "evidence/capture/tier3-v20-diag/http-interval.json",
        "evidence/capture/tier3-v20-tour/http-interval.json"
      ],
      "unsupported": {
        "actualInitialTime": {
          "value": null,
          "reason": "unchanged original tools do not print the initial clock"
        },
        "actualWeather": {
          "value": null,
          "reason": "unchanged original tools do not print weather state"
        },
        "separateTitleFrameAndV2ReadinessProbe": {
          "value": null,
          "reason": "report-only job retains unchanged openGame readiness; no added browser adapter/probe"
        }
      },
      "screenshotVerification": {
        "reported": 27,
        "retained": 27,
        "pngHeadersAndDimensions": true
      },
      "failures": []
    },
    {
      "requestedTier": 3,
      "v2": true,
      "tier": 3,
      "gpu": "ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)",
      "sourceSha": "65a8256b4f340b055b080f955addfa60b1c553c6",
      "jsErrors": 0,
      "http404": 0,
      "diagExit": 0,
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
        "evidence/capture/tier3-v21-diag/exit.json",
        "evidence/capture/tier3-v21-diag/http-interval.json",
        "evidence/capture/tier3-v21-diag/analysis.json",
        "evidence/capture/tier3-v21-tour/stdout.log",
        "evidence/capture/tier3-v21-tour/exit.json",
        "evidence/capture/tier3-v21-tour/http-interval.json",
        "evidence/capture/tier3-v21-tour/analysis.json",
        "evidence/capture/overlay-access.jsonl",
        "evidence/capture/waterbfs/stdout.log",
        "evidence/capture/waterbfs/exit.json",
        "evidence/capture/water-result.json"
      ],
      "verdict": "GO",
      "configId": "NYDbcc-unchanged-openGame",
      "quality": "full",
      "url": "http://127.0.0.1:64054/index.html?quality=full&qa=1&qaTier=3&v2=1&server=off",
      "extra": "&qaTier=3&v2=1&server=off",
      "effectiveProfile": {
        "value": "T3",
        "source": "unchanged desktop-tier profile mapping; gfx2 defaults off",
        "runtimeSample": null,
        "reason": "original tools do not expose a profile sample"
      },
      "httpIntervals": [
        "evidence/capture/tier3-v21-diag/http-interval.json",
        "evidence/capture/tier3-v21-tour/http-interval.json"
      ],
      "unsupported": {
        "actualInitialTime": {
          "value": null,
          "reason": "unchanged original tools do not print the initial clock"
        },
        "actualWeather": {
          "value": null,
          "reason": "unchanged original tools do not print weather state"
        },
        "separateTitleFrameAndV2ReadinessProbe": {
          "value": null,
          "reason": "report-only job retains unchanged openGame readiness; no added browser adapter/probe"
        }
      },
      "screenshotVerification": {
        "reported": 27,
        "retained": 27,
        "pngHeadersAndDimensions": true
      },
      "failures": []
    }
  ],
  "nx109Evidence": "evidence/capture/nx109-after.json",
  "waterEvidence": "evidence/capture/water-result.json",
  "lifecycleEvidence": "evidence/capture/lifecycle.json",
  "verdict": "GO"
}
```

Validation uses pinned BASE_SHA `65a8256b4f340b055b080f955addfa60b1c553c6` throughout. The attachment regression was first run before edits: exit 1, its corrupt-report controls passed, and the old actual report failed at diagExit=1. The final same regression passes 2/2, exit 0; its real-report case reads this complete JSON. The external pure analyzer controls pass, including missing/truncated results, nonzero invariant exits, tier/GPU/SHA, HTTP evidence and lifetime refusals. No new tracked test or helper was added. [Base red](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/base-red.stdout.log); [final report regression](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/final-regression.stdout.log); [analyzer controls](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/analyzer-controls.exit.json).

Selector preview exited 0 with full=false, selecting 16/1348 files for the one allowed report change. The mandated native host selector exited 1 with this literal line:

```text
TEST_SELECT pass=223 fail=2 files=16 ms=415762 skip=1
```

Both selected failures in tests/pages/build_pages.test.mjs are **base/env**: line 175 (HEAD build plan expects no source-context guard refusals) and line 449 (stubbed dry-run expects exit 2 but the same guard refusals produce exit 1). Each was re-run with the original assertions on an exactly clean pinned base; assertion text, errors, actual and expected values are identical. Comparison removes only timings and Node runner stack frames, retaining both raw outputs. These are pre-existing source-context guard failures; no Linux-specific cause is asserted. The deployment-named test uses its committed stub and dry-run, with no live wrangler or deployment. The one selected skip is the opt-in R0_OV input check, because R0_OV is not set. [Selector preview](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/selector-preview.stdout.json); [literal selected output](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/selector-run.stdout.log); [clean-base receipt](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/baseline-repro-preflight.json); [exact assertion comparison](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/baseline-comparison.json).

Exact top-level validation commands and exits are preserved in the corresponding *.exit.json receipts. Expanded commands used from the worktree root:

```text
node /Users/macstudio/hp-world-work/jobs-out/NYDbcc/inputs/NYDb-in/timeout.mjs 60 node --test /Users/macstudio/hp-world-work/jobs-out/NYDbcc/inputs/NYDb-in/regression.test.mjs
node /Users/macstudio/hp-world-work/jobs-out/NYDbcc/inputs/NYDb-in/timeout.mjs 120 node /Users/macstudio/hp-world-work/jobs-out/NYDbcc/inputs/NYDb-in/test_select.mjs --base 65a8256b4f340b055b080f955addfa60b1c553c6 --json
node /Users/macstudio/hp-world-work/jobs-out/NYDbcc/inputs/NYDb-in/timeout.mjs 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 65a8256b4f340b055b080f955addfa60b1c553c6 --run --test-timeout 120000
node /Users/macstudio/hp-world-work/jobs-out/NYDbcc/inputs/NYDb-in/timeout.mjs 7200 node /Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/run-gates.mjs --out /Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/capture
node /Users/macstudio/hp-world-work/jobs-out/NYDbcc/inputs/NYDb-in/timeout.mjs 120 node /Users/macstudio/hp-world-work/jobs-out/NYDbcc/inputs/NYDb-in/audit.mjs 65a8256b4f340b055b080f955addfa60b1c553c6 /Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/self-audit.json
```

The 60-second regression command was run both before the change (expected exit 1) and after the final report (exit 0). The capture exited 0; each original diag/tour and the one waterbfs invocation exited 0. The exact bounded two-case base command and exit 1 are retained in [baseline-repro.exit.json](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/baseline-repro.exit.json).

| Acceptance | Result | Evidence |
|---|---|---|
| A1 | PASS: base red; corruption controls green; actual report passes | base-red.*, final-regression.*, analyzer-controls.* |
| A2 | PASS: four complete rows, correct actual tier/GPU/SHA, zero JS/404/tool exits, water 5/5, 108 original screenshots | capture/gate-result.json, overlay-access.jsonl, per-tool raw logs and intervals, post-capture-checks.json |
| A3 | PASS: one overlay listener, sequential owned browsers/child leases, unchanged tools, report-only allowlist and complete inventory | capture/lifecycle.json, tool-hashes-before/after.json, self-audit.json, inventory.json, self_review.md |

The unchanged audit checks every REQUIRES and Provides against the pinned base and report, plus changed-file scanBrandText. Diagnostic browser/hardware labels are evidence and were reviewed as such; no runtime/game branding was added. [Audit](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/self-audit.json); [post-capture verification](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/post-capture-checks.json); [self-review](/Users/macstudio/hp-world-work/jobs-out/NYDbcc/evidence/self_review.md). The inventory records evidence paths, byte sizes and SHA-256 hashes within the 400-file/512-MiB limits. Only docs/NX120_REL_GATE_MAC_REPORT.md differs from the pinned base; no runtime or generated input was modified.

STATUS: GO
