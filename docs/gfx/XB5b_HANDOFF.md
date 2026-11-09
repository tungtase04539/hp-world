# XB5b — Bàn giao nghiệm thu phố

**PARTIAL — chưa nghiệm thu golden street.** Giữ street OFF mặc định.
Bản JSON đầy đủ nằm trong `fullEvidence` dưới đây; gzip chứa nguyên world-budget
JSON và mọi hàng chưa đo, không suy giá trị 0 cho dữ liệu vắng. SHA nguồn runtime,
input, base và plan đã được kiểm; hash runner capture và runner đọc lại được tách rõ.

Capture dùng một Chromium; selector E9 sau đó đã mở browser thứ hai, nên
gate một browser trong toàn lượt FAIL. Lỗi điều phối XB5b đóng capture browser
sau34ảnh OFF; chưa có base-repeat/final hoặc ON. Các lỗi
ngân sách, diag và raster đo được vẫn FAIL. Chi tiết và chủ xử lý ở
[XB5b_REPORT.md](../XB5b_REPORT.md).

XB10b phải REQUIRES `STREET_PASS_IDS` + `runStreetAcceptance` +
`hp.gfx.street.handoff/1`, thêm dependency XB5b + XB2cH và đợi
`NOIBO_MERGED XB5b` cùng XB2cH. Các tệp XB10b không đổi.

```json
{
  "schema": "hp.gfx.street.handoff/1",
  "status": "PARTIAL",
  "streetDefault": "OFF",
  "software": true,
  "lite": true,
  "limitation": "PARTIAL. 34 OFF images, zero complete comparison triples, zero ON cells. Software/lite geometry, count and identity evidence only; no GPU/Gate B approval.",
  "fullEvidence": {
    "file": "/work/evidence/xb5b/acceptance/review-handoff.json.gz",
    "sha256": "b9866f46c5f866baae6be2dc3e55f148c432d706e465ea02dede7ed976889aff",
    "compression": "gzip",
    "contains": "complete original world-budget JSON, all 240 expected ON rows with null measurements, all 120 OFF verdicts and full source hashes"
  },
  "hashes": {
    "base": {
      "commit": "ef5d41dc775cb3bce202da8d2f535fe3d4acd4ab",
      "tree": "8c4ff2d867b698bdff3d94103a97e45a716797b6",
      "sha256": "6f7766dd30ad0463e10edce481219d78c9bc1c09c4ea4ef5048b7c63aa70d036"
    },
    "source": {
      "file": "acceptance/provenance.json",
      "sha256": "222c0f4af3620cb502fa04ae5a1e8f12a0e516beaaa2305ff8f6722cc44241b1",
      "protectedSourceCount": 1022,
      "protectedSourceSetSha256": "6f7766dd30ad0463e10edce481219d78c9bc1c09c4ea4ef5048b7c63aa70d036"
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
    "plan": "a9c7c85068b3bcd21767a190123a18ed361f1c0d1df0d77a83a394493a20cd5e",
    "evidence": "f9437abcb7d865c5fd13360bb64724cc1c5b8a08d4029618000c4fe7d84b9166"
  },
  "runner": {
    "sha256": "ceebb9648a20314ee8a96690a66171341b66771adc3f32a442e64999b39b1fd5",
    "captureSha256": "5bf24484cafb6db33824ae2f5f36f1cbeca69fd9f2417ee51e86e5dc845abae1",
    "replay": {
      "mode": "captured-records-only",
      "sourceFile": "/work/evidence/xb5b/acceptance/summary.json",
      "sourceSha256": "6e9287d894f24ebfe5e5b15aed888701ec0efadc4f558c65859703d885f36d94",
      "at": "2026-11-09T16:36:33.222Z",
      "browserLaunches": 0,
      "originalFatal": "browserContext.close: Target page, context or browser has been closed\n    at async runStreetAcceptance (/work/repo/tools/qa/gfx/xb5b_accept.mjs:614:51)\n    at /work/repo/async file:/work/repo/tools/qa/gfx/xb5b_accept.mjs:642:18"
    }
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
    "importProof": {
      "frames": [
        "band",
        "blade",
        "lightbox",
        "banner",
        "standee",
        "cube",
        "cart",
        "kiosk",
        "plate"
      ],
      "types": [
        "pho",
        "bun",
        "banh_da_cua",
        "com",
        "quan_an",
        "hai_san",
        "nuong",
        "lau",
        "banh_mi",
        "ca_phe",
        "tra",
        "tra_sua",
        "giai_khat",
        "che",
        "banh",
        "bia",
        "tap_hoa",
        "sieu_thi",
        "cua_hang",
        "thoi_trang",
        "may_do",
        "giay_dep",
        "dien_thoai",
        "may_tinh",
        "dien_may",
        "dien_nuoc",
        "sua_xe",
        "xe_may",
        "lop_xe",
        "salon",
        "spa",
        "nail",
        "nha_thuoc",
        "phong_kham",
        "nha_khoa",
        "kinh_mat",
        "vang_bac",
        "hoa_tuoi",
        "nha_sach",
        "tiem_anh",
        "chan_ga",
        "noi_that",
        "vlxd",
        "do_tho",
        "ngan_hang",
        "van_phong",
        "khach_san",
        "ngoai_ngu",
        "karaoke",
        "bia_billiard",
        "giat_la",
        "sap_cho"
      ],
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
      "passes": [
        {
          "id": 1,
          "name": "poles",
          "run": "function"
        },
        {
          "id": 2,
          "name": "wires",
          "run": "function"
        },
        {
          "id": 3,
          "name": "facade",
          "run": "function"
        },
        {
          "id": 4,
          "name": "kerb",
          "run": "function"
        },
        {
          "id": 5,
          "name": "seating",
          "run": "function"
        },
        {
          "id": 6,
          "name": "bikes",
          "run": "function"
        },
        {
          "id": 7,
          "name": "clutter",
          "run": "function"
        },
        {
          "id": 8,
          "name": "decals",
          "run": "function"
        }
      ],
      "limits": {
        "T3": {
          "calls": 29,
          "callsStreetTotal": 57,
          "triangles": 420000,
          "trianglesStreetTotal": 900000
        },
        "T2": {
          "calls": 24,
          "callsStreetTotal": 48,
          "triangles": 280000,
          "trianglesStreetTotal": 600000
        },
        "T2M": {
          "calls": 14,
          "callsStreetTotal": 27,
          "triangles": 126000,
          "trianglesStreetTotal": 270000
        },
        "T1": {
          "calls": 11,
          "callsStreetTotal": 21,
          "triangles": 70000,
          "trianglesStreetTotal": 150000
        },
        "T0": {
          "calls": 6,
          "callsStreetTotal": 12,
          "triangles": null,
          "trianglesStreetTotal": null
        }
      },
      "apis": {
        "dressingCosts": "function",
        "createStreetSignAtlas": "function"
      },
      "flags": {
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
    "runProbe": "function",
    "resolveCamera": "function",
    "conditionToHook": "function"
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
    "note": "Sums across 156 active cell snapshots per profile, not unique world identities."
  },
  "worldBudget": {
    "exitCode": 1,
    "complete": false,
    "ok": false,
    "stdoutSha256": "a585a61beac35e89cc3d6db0c4e5ab56a11c1f6f0f04aa1cba6a82019459ab88",
    "file": "/work/evidence/xb5b/acceptance/world-budget.json.gz",
    "gzipSha256": "22d555658bfaa2b2129311737f9f29cd3e5fe11277e717ea4df3af903a95d7c8",
    "summary": {
      "expected": 19504,
      "visited": 19504,
      "empty": 19348,
      "planned": 780,
      "goldenViews": 240,
      "missingCostRows": 0,
      "failures": 268,
      "elapsedMs": 363288.611316
    },
    "failuresByRow": {
      "batch.kitCalls": 135,
      "calls": 89,
      "callsStreetTotal": 44
    },
    "fullJsonPointer": "worldBudget.data in fullEvidence",
    "worldAndGolden": "Node topology rows; 240 golden rows and correlated full-world renderer rows are explicitly not applicable, not accepted"
  },
  "coverage": [
    {
      "profile": "T3",
      "status": "UNMEASURED",
      "expected": 48,
      "measured": 0,
      "rows": []
    },
    {
      "profile": "T2",
      "status": "UNMEASURED",
      "expected": 48,
      "measured": 0,
      "rows": []
    },
    {
      "profile": "T2M",
      "status": "UNMEASURED",
      "expected": 48,
      "measured": 0,
      "rows": []
    },
    {
      "profile": "T1",
      "status": "UNMEASURED",
      "expected": 48,
      "measured": 0,
      "rows": []
    },
    {
      "profile": "T0",
      "status": "UNMEASURED",
      "expected": 48,
      "measured": 0,
      "rows": []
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
          "calls": 25,
          "submittedTriangles": 4970,
          "shadowSubmittedTriangles": 0
        },
        "wholeStreetMaxima": {
          "calls": 31,
          "submittedTriangles": 42840,
          "shadowSubmittedTriangles": 0
        },
        "failures": {
          "batch.kitCalls": 37
        },
        "shadowPolicy": "shadowPasses:0 for Node topology; no measured browser shadow result"
      }
    },
    "T2": {
      "status": "FAIL",
      "expected": 48,
      "measured": 0,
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
          "calls": 25,
          "submittedTriangles": 4580,
          "shadowSubmittedTriangles": 0
        },
        "wholeStreetMaxima": {
          "calls": 31,
          "submittedTriangles": 33798,
          "shadowSubmittedTriangles": 0
        },
        "failures": {
          "batch.kitCalls": 38,
          "calls": 1
        },
        "shadowPolicy": "shadowPasses:0 for Node topology; no measured browser shadow result"
      }
    },
    "T2M": {
      "status": "FAIL",
      "expected": 48,
      "measured": 0,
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
          "calls": 10,
          "submittedTriangles": 3452,
          "shadowSubmittedTriangles": 0
        },
        "wholeStreetMaxima": {
          "calls": 15,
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
          "calls": 47,
          "submittedTriangles": 1566,
          "shadowSubmittedTriangles": 0
        },
        "wholeStreetMaxima": {
          "calls": 51,
          "submittedTriangles": 9216,
          "shadowSubmittedTriangles": 0
        },
        "failures": {
          "calls": 50,
          "callsStreetTotal": 34,
          "batch.kitCalls": 53
        },
        "shadowPolicy": "shadowPasses:0 for Node topology; no measured browser shadow result"
      }
    },
    "T0": {
      "status": "FAIL",
      "expected": 48,
      "measured": 0,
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
          "calls": 17,
          "submittedTriangles": 474,
          "shadowSubmittedTriangles": 0
        },
        "wholeStreetMaxima": {
          "calls": 20,
          "submittedTriangles": 17070,
          "shadowSubmittedTriangles": 0
        },
        "failures": {
          "calls": 38,
          "callsStreetTotal": 10,
          "batch.kitCalls": 7
        },
        "shadowPolicy": "shadowPasses:0 for Node topology; no measured browser shadow result"
      }
    }
  },
  "glyphs": {
    "status": "FAIL",
    "requests": 60,
    "passed": 50,
    "failed": [
      {
        "type": "pho",
        "frame": "band",
        "error": "page.evaluate: Error: Actual glyph bounds are required"
      },
      {
        "type": "quan_an",
        "frame": "band",
        "error": "page.evaluate: Error: Actual glyph bounds are required"
      },
      {
        "type": "che",
        "frame": "band",
        "error": "page.evaluate: Error: Actual glyph bounds are required"
      },
      {
        "type": "cua_hang",
        "frame": "band",
        "error": "page.evaluate: Error: Actual glyph bounds are required"
      },
      {
        "type": "xe_may",
        "frame": "band",
        "error": "page.evaluate: Error: Actual glyph bounds are required"
      },
      {
        "type": "spa",
        "frame": "band",
        "error": "page.evaluate: Error: Actual glyph bounds are required"
      },
      {
        "type": "tiem_anh",
        "frame": "band",
        "error": "page.evaluate: Error: Actual glyph bounds are required"
      },
      {
        "type": "bia_billiard",
        "frame": "band",
        "error": "page.evaluate: Error: Actual glyph bounds are required"
      },
      {
        "type": "pho",
        "frame": "lightbox",
        "error": "page.evaluate: Error: Actual glyph bounds are required"
      }
    ],
    "policyDisabled": [
      {
        "type": "sap_cho",
        "frame": "band",
        "status": "POLICY-DISABLED",
        "reason": "authored no-sign type",
        "source": "content/gfx/sign_system.json#shop_types.sap_cho",
        "words": [],
        "glyphCount": 0
      }
    ],
    "requestedFrames": [
      "band",
      "blade",
      "lightbox",
      "banner",
      "standee",
      "cube",
      "cart",
      "kiosk",
      "plate"
    ],
    "requestedTypes": 52,
    "marks": "Ể/Ộ/Ỗ/Ữ",
    "marksAccepted": [
      {
        "style": "modern",
        "factoryAccepted": true,
        "crop": {
          "file": "glyphs/marks_modern.png",
          "sha256": "06fcb87ba5456eb9151b702162469680d193c8b6dfb561e2eb8ddc345c848eaa",
          "stats": {
            "w": 256,
            "h": 128,
            "mean": 207.1,
            "std": 68.9,
            "colors": 70
          }
        }
      },
      {
        "style": "friendly",
        "factoryAccepted": true,
        "crop": {
          "file": "glyphs/marks_friendly.png",
          "sha256": "af683c72da8eb971fbcd60a387ad104343670d7ca3712781d9928867d23984e8",
          "stats": {
            "w": 256,
            "h": 128,
            "mean": 203.1,
            "std": 72.9,
            "colors": 67
          }
        }
      },
      {
        "style": "condensed",
        "factoryAccepted": true,
        "crop": {
          "file": "glyphs/marks_condensed.png",
          "sha256": "7e9617b65935f9786cbd78a979bce4d099ab30cf5ad506fcae288d5a7f1291f6",
          "stats": {
            "w": 256,
            "h": 128,
            "mean": 210.3,
            "std": 65.6,
            "colors": 61
          }
        }
      },
      {
        "style": "painted",
        "factoryAccepted": true,
        "crop": {
          "file": "glyphs/marks_painted.png",
          "sha256": "1ea0689a07c99147fc31bdab9720b9159402b27ffb4b35e5f536201566e49831",
          "stats": {
            "w": 256,
            "h": 128,
            "mean": 201.6,
            "std": 74.1,
            "colors": 70
          }
        }
      }
    ],
    "bounds": {
      "file": "acceptance/glyphs/bounds.json.gz",
      "sha256": "1903a22274063689c92efc50d6b23888de2715df3cbcb4ddf331451f301108f3"
    },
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
        "slices": 65,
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
        "slices": 65,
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
    "observedBoots": 1,
    "expectedCaptures": 360,
    "successfulCaptures": 34,
    "captureErrors": 6,
    "expectedTriples": 120,
    "completeTriples": 0,
    "raw": null,
    "noise": null,
    "excess": null,
    "reason": "Missing independent base-repeat and final. The capture coordinator exited and closed the only browser.",
    "verdicts": {
      "file": "acceptance/identity.json",
      "sha256": "28788175776ae5029459ba137543f4e54499a95363c7b9b3ac98a97e10c3c8b9"
    }
  },
  "diag": {
    "exitCode": 1,
    "signal": null,
    "elapsedMs": 90369,
    "command": [
      "/usr/local/bin/node",
      "--experimental-loader",
      "/work/evidence/xb5b/acceptance/diag/loader.mjs",
      "tools/diag.mjs",
      "--port",
      "46169",
      "--quality",
      "lite",
      "--software"
    ],
    "sourceSha256": "dfe07784e85aee4fdb2e2a23f063eb3989142a5e02692505005fd2dd61ac9674",
    "outputSha256": "efdfb208ba0e9b103df70afea1263c16d91a2904f811f74f641a7abfc6f10c9b",
    "adapterSha256": "f4b795b0816f8df4da260e52ea2cdabc22c1bde4b2b73859d4e1c53bb4b12111",
    "loaderSha256": "0f455efef2d9890583f8c63e99ca8bac1a12f5981e4c705c3fc8cda768151a38",
    "assertionsPreserved": true,
    "id": "diag",
    "status": "FAIL",
    "reusedWithinSameBrowser": true
  },
  "gates": [
    {
      "id": "provenance",
      "status": "PASS",
      "exitCode": null
    },
    {
      "id": "glyphs",
      "status": "FAIL",
      "exitCode": null
    },
    {
      "id": "flags",
      "status": "PASS",
      "exitCode": null
    },
    {
      "id": "diag",
      "status": "FAIL",
      "exitCode": 1
    },
    {
      "id": "offline-budget",
      "status": "FAIL",
      "exitCode": 1
    },
    {
      "id": "off",
      "status": "FAIL",
      "exitCode": null
    },
    {
      "id": "on",
      "status": "FAIL",
      "exitCode": null
    },
    {
      "id": "warm-drive",
      "status": "FAIL",
      "exitCode": null
    },
    {
      "id": "visibility",
      "status": "FAIL",
      "exitCode": null
    },
    {
      "id": "capture-completion",
      "status": "FAIL",
      "exitCode": null
    },
    {
      "id": "one-browser",
      "status": "FAIL",
      "exitCode": null
    }
  ],
  "browserProcesses": 2,
  "captureBrowserProcesses": 1,
  "browserAudit": {
    "schema": "hp.xb5b.browser-audit/1",
    "status": "FAIL",
    "limit": 1,
    "observedBrowserProcesses": 2,
    "captureBrowserProcesses": 1,
    "captureProcess": 2073,
    "secondBrowser": {
      "source": "tests/e9_xq_labels.test.mjs -> tools/qa/act1f_browser.mjs::launch",
      "evidence": "selector-final.log: E9 real-font atlas keeps full-height ink inside .93R with contrast >=7.46",
      "reason": "KNOWLEDGE append selected an additional raster test; selector started before containing its launcher",
      "usedForStreetAcceptance": false
    },
    "responsible": "XB5b acceptance orchestration, not runtime upstream",
    "allBrowsersClosed": true,
    "file": "/work/evidence/xb5b/browser-audit.json",
    "sha256": "6ab9034325c8dd5b2c2d0b9317354a8fd9eb729bea2c7821f402a2b5db4d5148"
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
