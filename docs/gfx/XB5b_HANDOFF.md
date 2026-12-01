# XB5bBFU — Bàn giao nghiệm thu street

**PARTIAL — giữ street OFF mặc định.** Đây là handoff của lượt fresh detached bị box dừng trước finalization. Mọi hàng thiếu được giữ FAIL/UNMEASURED; không dùng review ngoại tuyến để biến audit capture thành PASS.

Số liệu chính và owner nằm trong [XB5b_REPORT.md](../XB5b_REPORT.md). Handoff schema/1 dưới đây giữ API, downstream contract, glyph bounds/crops và các con số checkpoint. Bản đầy đủ, gzip và hash bằng chứng nằm ở `/work/evidence/xb5bbfu/acceptance/review-handoff.json.gz`.

XB10b phải đợi `NOIBO_MERGED XB5b` cùng XB2cH và REQUIRES `STREET_PASS_IDS`, `runStreetAcceptance`, `hp.gfx.street.handoff/1`; `jobs/XB10b.md` không đổi.

```json
{
  "schema": "hp.gfx.street.handoff/1",
  "status": "PARTIAL",
  "streetDefault": "OFF",
  "software": true,
  "lite": true,
  "limitation": "Fresh detached run interrupted before runner finalization: 273/360 OFF captures, zero ON/baseline/drive. Missing data stays FAIL/UNMEASURED; no GPU or Gate B approval.",
  "fullEvidence": {
    "file": "/work/evidence/xb5bbfu/acceptance/review-handoff.json.gz",
    "sha256": "7ec1d39bf218502825d098ee8e614dae78b1f96c204eb0a7088ab8cba642e391",
    "compression": "gzip",
    "contains": "Interrupted checkpoint review, verified PNG/glyph hashes, expected missing ON/baseline/visibility rows, original budget JSON, browser audit and source pins"
  },
  "review": {
    "mode": "offline-interrupted-checkpoint-review",
    "captureExitCode": null,
    "captureFinishedAt": null,
    "checkpoint": "/work/evidence/xb5bbfu/acceptance/summary.json",
    "externalClosure": "/work/evidence/xb5bbfu/external-closure.json",
    "reason": "Box stopped the detached process before finalization; no resume or handover was used."
  },
  "hashes": {
    "base": {
      "commit": "acd0345f7892191f7429808a3b377767ae25a3ab",
      "tree": "b77b0aea215c0a7a695eedc2981816f29753f1be",
      "sha256": "868810387a96c9ad389c02d7ca4f4ec48c0dfdb6a3d6030d7460fc58c9672f98"
    },
    "source": {
      "file": "acceptance/provenance.json",
      "sha256": "45e1006cc15e0336e2335f54e6ccca17b3665462cc889bcea1ccabd358154622",
      "protectedSourceCount": 1029,
      "protectedSourceSetSha256": "868810387a96c9ad389c02d7ca4f4ec48c0dfdb6a3d6030d7460fc58c9672f98"
    },
    "inputs": {
      "COMMON.md": "6fed0c69614d076ad14f9510c4f2604fdd660f14fd1499e9786d25ca117c74b0",
      "CONTRACTS.json": "838c1849e0c436968237fcc71b4091a0617cd4a9f43b5c689eb1d846b225280b",
      "FACTS.json": "17aba21dc07df8ebcb40cf05547c95a5b7966daedc5b90963f5a94b267d12ede",
      "FINAL_ACCEPTANCE.md": "62e514113dc0a6fda4eb6215aada9e51c1f576a7f5aa487f6f0bb59da47c903a",
      "XD3_SPEC.md": "a6bff0170d0c4ad9902f2ef057cf2348401f5e2dff630a7281d9ef7d575c171e",
      "check.mjs": "5a410138ea4f0d0621d8c993b3c6b53227455cf18fd0456d9e801dffecdb906e"
    },
    "inputManifest": "e3828843906677ccc9e4b888496c5e6ce8f169e75463a2b9226e7f40330aa5ba",
    "plan": "3226604e780ff234fa9bcf39662f3c4727c98700a8d28c468d23593c3f1f1926",
    "evidence": "32c41384a039ca689f2db08d2d85cbace37124b978177ce82c6a589b158309f1"
  },
  "runner": {
    "sha256": "c15ae7f8a428a14b0b2873950161d42713f184708435ba41b10d3d687370c7ea",
    "captureSha256": "c15ae7f8a428a14b0b2873950161d42713f184708435ba41b10d3d687370c7ea",
    "replay": null
  },
  "apis": {
    "js/gfx/street/place.js": [
      "STREET_PASS_IDS",
      "PASSES",
      "placeStreet",
      "placeStreetAsync"
    ],
    "tools/qa/gfx/xb5b_accept.mjs": [
      "runStreetAcceptance(options)"
    ],
    "tools/gfx/street_budget.mjs": [
      "checkStreetBudget(options)"
    ],
    "tools/qa/gfx/golden_lib.mjs": [
      "resolveCamera(scene,key,LM)",
      "conditionToHook(condition)"
    ],
    "js/gfx/street/cull.js": [
      "DRESSING_LIMITS",
      "dressingCosts(plan,view,profile)"
    ],
    "compatibility": "runStreetAcceptance(options) and hp.gfx.street.handoff/1 unchanged"
  },
  "passIds": [
    1,
    2,
    3,
    4,
    5,
    6,
    7,
    8
  ],
  "passCounts": {
    "runtime": {
      "status": "UNMEASURED",
      "profiles": {
        "T3": null,
        "T2": null,
        "T2M": null,
        "T1": null,
        "T0": null
      }
    },
    "offlineCellSnapshotSums": {
      "T3": {
        "1": 3277,
        "2": 1880,
        "3": 7785,
        "4": 2067,
        "5": 20,
        "6": 85,
        "7": 451,
        "8": 4917
      },
      "T2": {
        "1": 3277,
        "2": 1468,
        "3": 7785,
        "4": 2067,
        "5": 20,
        "6": 85,
        "7": 451,
        "8": 4917
      },
      "T2M": {
        "1": 3277,
        "2": 868,
        "3": 7785,
        "4": 2046,
        "5": 20,
        "6": 85,
        "7": 439,
        "8": 4748
      },
      "T1": {
        "1": 3277,
        "2": 510,
        "3": 7785,
        "4": 1832,
        "5": 20,
        "6": 85,
        "7": 391,
        "8": 3415
      },
      "T0": {
        "1": 3277,
        "2": 245,
        "3": 7785,
        "4": 12,
        "5": 0,
        "6": 85,
        "7": 0,
        "8": 0
      }
    },
    "note": "Offline sums are 156 active cell snapshots/profile, not ON browser counts."
  },
  "worldBudget": {
    "exitCode": 0,
    "complete": true,
    "ok": true,
    "summary": {
      "expected": 19504,
      "visited": 19504,
      "empty": 19348,
      "planned": 780,
      "goldenViews": 240,
      "missingCostRows": 0,
      "failures": 0,
      "elapsedMs": 242756.429041
    },
    "profiles": {
      "T3": {
        "callsMax": 8,
        "callsStreetTotalMax": 14,
        "submittedTrianglesMax": 4970,
        "submittedTrianglesStreetTotalMax": 42840,
        "failures": {}
      },
      "T2": {
        "callsMax": 8,
        "callsStreetTotalMax": 14,
        "submittedTrianglesMax": 4580,
        "submittedTrianglesStreetTotalMax": 33798,
        "failures": {}
      },
      "T2M": {
        "callsMax": 7,
        "callsStreetTotalMax": 13,
        "submittedTrianglesMax": 3452,
        "submittedTrianglesStreetTotalMax": 16866,
        "failures": {}
      },
      "T1": {
        "callsMax": 9,
        "callsStreetTotalMax": 13,
        "submittedTrianglesMax": 1566,
        "submittedTrianglesStreetTotalMax": 9216,
        "failures": {}
      },
      "T0": {
        "callsMax": 4,
        "callsStreetTotalMax": 7,
        "submittedTrianglesMax": 474,
        "submittedTrianglesStreetTotalMax": 17070,
        "failures": {}
      }
    },
    "file": "acceptance/world-budget.json.gz",
    "sha256": "df5e854944dcc9e932f32cfa563b00c85d2e1de8f3cc60f20a461e63ebaa4895",
    "stdoutSha256": "df5e854944dcc9e932f32cfa563b00c85d2e1de8f3cc60f20a461e63ebaa4895",
    "gzipSha256": "ae8c34bfd20c0e8dd265ec5af660a146b1b03c79d2f3a7bb7d00ede3c48513de",
    "historicalReview": "Inherited XB5b reported exit 1 and 268 excess; BFU measured exit 0/complete/ok with zero failures. No renderer fix is claimed."
  },
  "coverage": [
    {
      "profile": "T3",
      "status": "FAIL",
      "expected": 48,
      "measured": 0,
      "reason": "ON boot not reached after interrupted OFF phase."
    },
    {
      "profile": "T2",
      "status": "FAIL",
      "expected": 48,
      "measured": 0,
      "reason": "ON boot not reached after interrupted OFF phase."
    },
    {
      "profile": "T2M",
      "status": "FAIL",
      "expected": 48,
      "measured": 0,
      "reason": "ON boot not reached after interrupted OFF phase."
    },
    {
      "profile": "T1",
      "status": "FAIL",
      "expected": 48,
      "measured": 0,
      "reason": "ON boot not reached after interrupted OFF phase."
    },
    {
      "profile": "T0",
      "status": "FAIL",
      "expected": 48,
      "measured": 0,
      "reason": "ON boot not reached after interrupted OFF phase."
    }
  ],
  "rejections": {
    "runtime": [
      {
        "profile": "T3",
        "status": "UNMEASURED",
        "rows": []
      },
      {
        "profile": "T2",
        "status": "UNMEASURED",
        "rows": []
      },
      {
        "profile": "T2M",
        "status": "UNMEASURED",
        "rows": []
      },
      {
        "profile": "T1",
        "status": "UNMEASURED",
        "rows": []
      },
      {
        "profile": "T0",
        "status": "UNMEASURED",
        "rows": []
      }
    ],
    "offlineInput": {
      "complete": true,
      "essentialMissing": [],
      "omissions": {
        "events-unavailable": 1,
        "park-gates-unavailable": 1
      },
      "diagnostics": {
        "non-front-edge": 173193,
        "unmatched-front": 9440,
        "incompatible-kit": 137
      },
      "source": {
        "sides": "supplied",
        "frontages": "RB",
        "plan": "core-compatible"
      },
      "counts": {
        "sides": 2668,
        "frontages": 9111,
        "bays": 11998,
        "sideIndexBuckets": 4029
      }
    }
  },
  "profiles": {
    "T3": {
      "status": "FAIL",
      "expected": 48,
      "measured": 0,
      "reason": "Capture interrupted before this ON boot; missing rows remain FAIL/UNMEASURED.",
      "limits": {
        "calls": 29,
        "callsStreetTotal": 57,
        "triangles": 420000,
        "trianglesStreetTotal": 900000
      },
      "on": {
        "calls": null,
        "submittedTriangles": null,
        "shadowCalls": null,
        "shadowSubmittedTriangles": null,
        "wholeWorld": null,
        "status": "UNMEASURED"
      },
      "C4": [
        {
          "pose": "C4_main_walk",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_main_bike",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_main_high",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_variant_walk",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_variant_bike",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_variant_high",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        }
      ],
      "offline": {
        "cells": 156,
        "passCountsSum": {
          "1": 3277,
          "2": 1880,
          "3": 7785,
          "4": 2067,
          "5": 20,
          "6": 85,
          "7": 451,
          "8": 4917
        },
        "limits": {
          "calls": 29,
          "callsStreetTotal": 57,
          "triangles": 420000,
          "trianglesStreetTotal": 900000,
          "wholeWorldTriangles": 6000000
        },
        "maxima": {
          "calls": 8,
          "submittedTriangles": 4970,
          "shadowSubmittedTriangles": 0
        },
        "wholeStreetMaxima": {
          "calls": 14,
          "submittedTriangles": 42840,
          "shadowSubmittedTriangles": 0
        },
        "failures": {},
        "shadowPolicy": "shadowPasses:0 for Node topology; no measured browser shadow result"
      }
    },
    "T2": {
      "status": "FAIL",
      "expected": 48,
      "measured": 0,
      "reason": "Capture interrupted before this ON boot; missing rows remain FAIL/UNMEASURED.",
      "limits": {
        "calls": 24,
        "callsStreetTotal": 48,
        "triangles": 280000,
        "trianglesStreetTotal": 600000
      },
      "on": {
        "calls": null,
        "submittedTriangles": null,
        "shadowCalls": null,
        "shadowSubmittedTriangles": null,
        "wholeWorld": null,
        "status": "UNMEASURED"
      },
      "C4": [
        {
          "pose": "C4_main_walk",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_main_bike",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_main_high",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_variant_walk",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_variant_bike",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_variant_high",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        }
      ],
      "offline": {
        "cells": 156,
        "passCountsSum": {
          "1": 3277,
          "2": 1468,
          "3": 7785,
          "4": 2067,
          "5": 20,
          "6": 85,
          "7": 451,
          "8": 4917
        },
        "limits": {
          "calls": 24,
          "callsStreetTotal": 48,
          "triangles": 280000,
          "trianglesStreetTotal": 600000,
          "wholeWorldTriangles": 4000000
        },
        "maxima": {
          "calls": 8,
          "submittedTriangles": 4580,
          "shadowSubmittedTriangles": 0
        },
        "wholeStreetMaxima": {
          "calls": 14,
          "submittedTriangles": 33798,
          "shadowSubmittedTriangles": 0
        },
        "failures": {},
        "shadowPolicy": "shadowPasses:0 for Node topology; no measured browser shadow result"
      }
    },
    "T2M": {
      "status": "FAIL",
      "expected": 48,
      "measured": 0,
      "reason": "Capture interrupted before this ON boot; missing rows remain FAIL/UNMEASURED.",
      "limits": {
        "calls": 14,
        "callsStreetTotal": 27,
        "triangles": 126000,
        "trianglesStreetTotal": 270000
      },
      "on": {
        "calls": null,
        "submittedTriangles": null,
        "shadowCalls": null,
        "shadowSubmittedTriangles": null,
        "wholeWorld": null,
        "status": "UNMEASURED"
      },
      "C4": [
        {
          "pose": "C4_main_walk",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_main_bike",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_main_high",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_variant_walk",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_variant_bike",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_variant_high",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        }
      ],
      "offline": {
        "cells": 156,
        "passCountsSum": {
          "1": 3277,
          "2": 868,
          "3": 7785,
          "4": 2046,
          "5": 20,
          "6": 85,
          "7": 439,
          "8": 4748
        },
        "limits": {
          "calls": 14,
          "callsStreetTotal": 27,
          "triangles": 126000,
          "trianglesStreetTotal": 270000,
          "wholeWorldTriangles": 1800000
        },
        "maxima": {
          "calls": 7,
          "submittedTriangles": 3452,
          "shadowSubmittedTriangles": 0
        },
        "wholeStreetMaxima": {
          "calls": 13,
          "submittedTriangles": 16866,
          "shadowSubmittedTriangles": 0
        },
        "failures": {},
        "shadowPolicy": "shadowPasses:0 for Node topology; no measured browser shadow result"
      }
    },
    "T1": {
      "status": "FAIL",
      "expected": 48,
      "measured": 0,
      "reason": "Capture interrupted before this ON boot; missing rows remain FAIL/UNMEASURED.",
      "limits": {
        "calls": 11,
        "callsStreetTotal": 21,
        "triangles": 70000,
        "trianglesStreetTotal": 150000
      },
      "on": {
        "calls": null,
        "submittedTriangles": null,
        "shadowCalls": null,
        "shadowSubmittedTriangles": null,
        "wholeWorld": null,
        "status": "UNMEASURED"
      },
      "C4": [
        {
          "pose": "C4_main_walk",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_main_bike",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_main_high",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_variant_walk",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_variant_bike",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_variant_high",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        }
      ],
      "offline": {
        "cells": 156,
        "passCountsSum": {
          "1": 3277,
          "2": 510,
          "3": 7785,
          "4": 1832,
          "5": 20,
          "6": 85,
          "7": 391,
          "8": 3415
        },
        "limits": {
          "calls": 11,
          "callsStreetTotal": 21,
          "triangles": 70000,
          "trianglesStreetTotal": 150000,
          "wholeWorldTriangles": 1000000
        },
        "maxima": {
          "calls": 9,
          "submittedTriangles": 1566,
          "shadowSubmittedTriangles": 0
        },
        "wholeStreetMaxima": {
          "calls": 13,
          "submittedTriangles": 9216,
          "shadowSubmittedTriangles": 0
        },
        "failures": {},
        "shadowPolicy": "shadowPasses:0 for Node topology; no measured browser shadow result"
      }
    },
    "T0": {
      "status": "FAIL",
      "expected": 48,
      "measured": 0,
      "reason": "Capture interrupted before this ON boot; missing rows remain FAIL/UNMEASURED.",
      "limits": {
        "calls": 6,
        "callsStreetTotal": 12,
        "triangles": null,
        "trianglesStreetTotal": null
      },
      "on": {
        "calls": null,
        "submittedTriangles": null,
        "shadowCalls": null,
        "shadowSubmittedTriangles": null,
        "wholeWorld": null,
        "status": "UNMEASURED"
      },
      "C4": [
        {
          "pose": "C4_main_walk",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_main_bike",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_main_high",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_variant_walk",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_variant_bike",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        },
        {
          "pose": "C4_variant_high",
          "status": "UNMEASURED",
          "submitted": null,
          "shadow": null,
          "fullPipeline": null
        }
      ],
      "offline": {
        "cells": 156,
        "passCountsSum": {
          "1": 3277,
          "2": 245,
          "3": 7785,
          "4": 12,
          "5": 0,
          "6": 85,
          "7": 0,
          "8": 0
        },
        "limits": {
          "calls": 6,
          "callsStreetTotal": 12,
          "triangles": null,
          "trianglesStreetTotal": null,
          "wholeWorldTriangles": 400000
        },
        "maxima": {
          "calls": 4,
          "submittedTriangles": 474,
          "shadowSubmittedTriangles": 0
        },
        "wholeStreetMaxima": {
          "calls": 7,
          "submittedTriangles": 17070,
          "shadowSubmittedTriangles": 0
        },
        "failures": {},
        "shadowPolicy": "shadowPasses:0 for Node topology; no measured browser shadow result"
      }
    }
  },
  "programBaselines": {
    "expected": 240,
    "measured": 0,
    "valid": 0,
    "reason": "No completed native-clock OFF baseline for exact profile/pose/viewport; capture interrupted before baseline boots.",
    "rows": "acceptance/review-handoff.json.gz :: programBaselines.rows"
  },
  "glyphs": {
    "status": "FAIL",
    "counts": {
      "PASS": 50,
      "FAIL": 9,
      "POLICY-DISABLED": 1
    },
    "bounds": {
      "file": "acceptance/glyphs/bounds.json.gz",
      "sha256": "8c6a16fd8e91db470e4bc8a075e7df2be0bdccbca82fdc318af1c8a28014a1eb"
    },
    "signs": {
      "file": "acceptance/glyphs/signs.json.gz",
      "sha256": "9a2e312a16b5454a10a261d8dc7c3e0486781f9f3c6ed13cee1edb15ff2b8366"
    },
    "marks": [
      {
        "style": "modern",
        "factoryAccepted": true,
        "crop": "glyphs/marks_modern.png",
        "glyphs": [
          {
            "text": "Ể",
            "bounds": [
              35.43458462415029,
              21.5,
              71.43458462415029,
              91.5
            ]
          },
          {
            "text": "Ộ",
            "bounds": [
              73.22852039555009,
              33.5,
              119.22852039555009,
              106.5
            ]
          },
          {
            "text": "Ỗ",
            "bounds": [
              123.8969678856999,
              21.5,
              169.8969678856999,
              92.5
            ]
          },
          {
            "text": "Ữ",
            "bounds": [
              176.5654153758497,
              32.5,
              220.5654153758497,
              92.5
            ]
          }
        ]
      },
      {
        "style": "friendly",
        "factoryAccepted": true,
        "crop": "glyphs/marks_friendly.png",
        "glyphs": [
          {
            "text": "Ể",
            "bounds": [
              36.88045433873907,
              23,
              72.88045433873907,
              91
            ]
          },
          {
            "text": "Ộ",
            "bounds": [
              72.45735400158489,
              33,
              115.45735400158489,
              106
            ]
          },
          {
            "text": "Ỗ",
            "bounds": [
              120.28844983142291,
              22,
              163.2884498314229,
              92
            ]
          },
          {
            "text": "Ữ",
            "bounds": [
              169.11954566126093,
              33,
              219.11954566126093,
              92
            ]
          }
        ]
      },
      {
        "style": "condensed",
        "factoryAccepted": true,
        "crop": "glyphs/marks_condensed.png",
        "glyphs": [
          {
            "text": "Ể",
            "bounds": [
              62.964199021795366,
              21.5,
              89.96419902179537,
              93.5
            ]
          },
          {
            "text": "Ộ",
            "bounds": [
              90.93244296820262,
              34.5,
              119.93244296820262,
              106.5
            ]
          },
          {
            "text": "Ỗ",
            "bounds": [
              125.48412197320363,
              25.5,
              154.48412197320363,
              94.5
            ]
          },
          {
            "text": "Ữ",
            "bounds": [
              161.03580097820463,
              34.5,
              193.03580097820463,
              94.5
            ]
          }
        ]
      },
      {
        "style": "painted",
        "factoryAccepted": true,
        "crop": "glyphs/marks_painted.png",
        "glyphs": [
          {
            "text": "Ể",
            "bounds": [
              36.58208981423698,
              21.69890051604493,
              74.4944251439977,
              92.73262399096583
            ]
          },
          {
            "text": "Ộ",
            "bounds": [
              73.41794259866117,
              31.684800123229394,
              121.15931196537313,
              106.30109948395508
            ]
          },
          {
            "text": "Ỗ",
            "bounds": [
              123.27199274151651,
              22.260925978595154,
              169.6137070531842,
              92.06723955904054
            ]
          },
          {
            "text": "Ữ",
            "bounds": [
              173.7300870063276,
              31.901535028485434,
              219.417910185763,
              93.1637480166587
            ]
          }
        ]
      }
    ],
    "resources": {
      "before": {
        "profile": "T3",
        "pageSize": 2048,
        "maxPages": 4,
        "pages": 4,
        "capacity": 256,
        "entries": 50,
        "queued": 0,
        "painting": 0,
        "uploading": 0,
        "pinned": 0,
        "records": 50,
        "cpuBytes": 68161536,
        "textureBytes": 67108864,
        "budgetBytes": 201326592,
        "wholeBudgetBytes": 402653184,
        "wholeUsedBytes": 0,
        "reservedBufferBytes": 0,
        "canvasCount": 5,
        "fontFaces": 9,
        "glyphs": 578,
        "admissionError": null,
        "generation": 0,
        "lost": false,
        "disposed": false,
        "slices": 63,
        "painted": 50,
        "failed": 9,
        "evictions": 0,
        "cancelled": 9,
        "overBudgetSlices": 18,
        "restores": 0
      },
      "after": {
        "profile": "T3",
        "pageSize": 2048,
        "maxPages": 4,
        "pages": 0,
        "capacity": 256,
        "entries": 0,
        "queued": 0,
        "painting": 0,
        "uploading": 0,
        "pinned": 0,
        "records": 0,
        "cpuBytes": 0,
        "textureBytes": 0,
        "budgetBytes": 201326592,
        "wholeBudgetBytes": 402653184,
        "wholeUsedBytes": 0,
        "reservedBufferBytes": 0,
        "canvasCount": 0,
        "fontFaces": 0,
        "glyphs": 0,
        "admissionError": null,
        "generation": 1,
        "lost": false,
        "disposed": true,
        "slices": 63,
        "painted": 50,
        "failed": 9,
        "evictions": 0,
        "cancelled": 9,
        "overBudgetSlices": 18,
        "restores": 0
      }
    },
    "fontSynthesis": "Be Vietnam Pro 800 synthesized from bundled 700; no downloaded fonts",
    "worldVisibility": false
  },
  "identity": {
    "status": "FAIL",
    "expectedBoots": 9,
    "observedBoots": 7,
    "expectedCaptures": 360,
    "successfulCaptures": 273,
    "expectedTriples": 120,
    "completeTriples": 33,
    "numericComparisons": 0,
    "raw": null,
    "noise": null,
    "excess": null,
    "reason": "Capture stopped during final_T3_absent at 33/40; no finalized runner identity verdict.",
    "verdicts": {
      "file": "acceptance/review-identity.json",
      "sha256": "c0a4547f42527f157cfa2016e8e8eaffe481efb46a7ab25ea4782f5c5235c8b3"
    }
  },
  "diag": {
    "exitCode": 1,
    "signal": null,
    "elapsedMs": 81608,
    "command": [
      "/usr/local/bin/node",
      "--experimental-loader",
      "/work/evidence/xb5bbfu/acceptance/diag/loader.mjs",
      "tools/diag.mjs",
      "--port",
      "41355",
      "--quality",
      "lite",
      "--software"
    ],
    "sourceSha256": "dfe07784e85aee4fdb2e2a23f063eb3989142a5e02692505005fd2dd61ac9674",
    "outputSha256": "3322c825eb2e9277f916f0a27b4f17240dee7df1a12b634992fffb98d0446422",
    "adapterSha256": "f4b795b0816f8df4da260e52ea2cdabc22c1bde4b2b73859d4e1c53bb4b12111",
    "loaderSha256": "b2ddddd73c74695e7310f27c8d8b0719862bcd44da4ff6c4496e3fd334829d09",
    "assertionsPreserved": true,
    "id": "diag",
    "status": "FAIL"
  },
  "warmDrive": [],
  "visibilityEvidence": {
    "file": "acceptance/review-visibility.json.gz",
    "scenes": [
      "C2",
      "C3",
      "C5",
      "C8"
    ],
    "expectedRows": 270,
    "measuredRows": 0,
    "counts": "planned/eligible/rendered/closed/policyDisabled remain UNMEASURED; no eligible row is treated as zero."
  },
  "gates": [
    {
      "id": "provenance",
      "status": "PASS",
      "failures": []
    },
    {
      "id": "offline-budget",
      "status": "PASS",
      "exitCode": 0,
      "complete": true,
      "failures": 0
    },
    {
      "id": "glyphs",
      "status": "FAIL"
    },
    {
      "id": "flags",
      "status": "PASS",
      "measured": {
        "default": false,
        "cases": {
          "": false,
          "?gfx2=0": false,
          "?gfx2=unknown": false,
          "?gfx2=street": true,
          "?gfx2=1": true
        }
      }
    },
    {
      "exitCode": 1,
      "signal": null,
      "elapsedMs": 81608,
      "command": [
        "/usr/local/bin/node",
        "--experimental-loader",
        "/work/evidence/xb5bbfu/acceptance/diag/loader.mjs",
        "tools/diag.mjs",
        "--port",
        "41355",
        "--quality",
        "lite",
        "--software"
      ],
      "sourceSha256": "dfe07784e85aee4fdb2e2a23f063eb3989142a5e02692505005fd2dd61ac9674",
      "outputSha256": "3322c825eb2e9277f916f0a27b4f17240dee7df1a12b634992fffb98d0446422",
      "adapterSha256": "f4b795b0816f8df4da260e52ea2cdabc22c1bde4b2b73859d4e1c53bb4b12111",
      "loaderSha256": "b2ddddd73c74695e7310f27c8d8b0719862bcd44da4ff6c4496e3fd334829d09",
      "assertionsPreserved": true,
      "id": "diag",
      "status": "FAIL"
    },
    {
      "id": "off",
      "status": "FAIL",
      "expected": 120,
      "measuredTriples": 33
    },
    {
      "id": "program-baselines",
      "status": "FAIL",
      "expected": 240,
      "measured": 0,
      "valid": 0,
      "reason": "No completed native-clock OFF baseline for this exact profile/pose/viewport; capture interrupted before baseline boots"
    },
    {
      "id": "on",
      "status": "FAIL",
      "expected": 240,
      "measured": 0,
      "reason": "Box stopped the detached capture before runner finalization; no ON/baseline/drive was reached"
    },
    {
      "id": "warm-drive",
      "status": "FAIL",
      "expected": 5,
      "measured": 0,
      "reason": "Box stopped the detached capture before runner finalization; no ON/baseline/drive was reached"
    },
    {
      "id": "visibility",
      "status": "FAIL",
      "expected": 270,
      "measured": 0,
      "reason": "Box stopped the detached capture before runner finalization; no ON/baseline/drive was reached"
    },
    {
      "id": "one-browser",
      "status": "FAIL",
      "observed": 1,
      "limit": 1,
      "reason": "Runner-owned audit was interrupted before finish/browser-close confirmation; do not promote external closure observation to audit PASS"
    },
    {
      "id": "capture-completion",
      "status": "FAIL",
      "expectedBoots": 19,
      "observedBoots": 7,
      "closedBoots": 6,
      "exitCode": null,
      "reason": "Box stopped the detached capture before runner finalization; no ON/baseline/drive was reached"
    }
  ],
  "browserProcesses": 1,
  "captureBrowserProcesses": 1,
  "browserAudit": {
    "schema": "hp.xb5b.browser-audit/1",
    "limit": 1,
    "launchAttempts": 1,
    "blockedLaunchAttempts": 0,
    "observedBrowserProcesses": 1,
    "maxConcurrent": 1,
    "allBrowsersClosed": false,
    "status": "FAIL",
    "file": "acceptance/browser-audit.json"
  },
  "postCaptureProcessCheck": {
    "browserParents": 0,
    "file": "/work/evidence/xb5bbfu/external-closure.json"
  },
  "manifest": {
    "file": "acceptance/review-manifest.json",
    "sha256": "32c41384a039ca689f2db08d2d85cbace37124b978177ce82c6a589b158309f1",
    "bytes": 91427430
  },
  "deferredToGateB": [
    "real-GPU frame time/VRAM",
    "colour/night sign emissive look",
    "GPU tangle_1–3/C2 wire shots",
    "GPU T3+T1 flag-off identity",
    "combined gfx2=1 via XB10b+XB2cH",
    "8 scenes on4060+890M phone",
    "iPhone bench OLED Care off",
    "owner review within24h of link"
  ],
  "downstream": {
    "waitFor": "NOIBO_MERGED XB5b plus XB2cH",
    "dependencies": [
      "XB5b",
      "XB2cH"
    ],
    "requires": [
      "STREET_PASS_IDS",
      "runStreetAcceptance",
      "hp.gfx.street.handoff/1"
    ],
    "owner": "orchestrator; XB10b files unchanged"
  }
}
```

Glyph crops: `acceptance/glyphs/marks_modern.png`, `marks_friendly.png`, `marks_condensed.png`, `marks_painted.png`; bounds: `acceptance/glyphs/bounds.json.gz`. C2/C3/C5/C8 visibility inventory: `acceptance/review-visibility.json.gz`, expected 270 rows and measured 0.
