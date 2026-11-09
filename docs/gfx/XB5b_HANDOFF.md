# XB5b — Golden street acceptance handoff

Street OFF mặc định. Kết quả hộp **PARTIAL**; các gate box trượt/thiếu vẫn FAIL. Đây là bản xuất gọn của `hp.gfx.street.handoff/1`. Machine JSON đầy đủ, gồm nguyên world-budget JSON trong `worldBudget.data`, nằm ở `acceptance/handoff.json` trong evidence `/work/evidence/xb5b/`; SHA/bytes được ghi dưới đây. Không dùng bản báo cáo cũ làm gate đã đóng.

XB10b phải REQUIRES `STREET_PASS_IDS` + `runStreetAcceptance` + `hp.gfx.street.handoff/1`, thêm dependencies XB5b + XB2cH và đợi **NOIBO_MERGED XB5b** cùng XB2cH. Không sửa tệp XB10b trong lượt này. Các failure budget/readiness/identity/visibility/glyph của box phải được xử lý và đo lại; chúng không được chuyển thành Gate B PASS.

Các giá trị runtime null là chưa đo, không phải zero; Node topology được ghi riêng. Pass counts là tổng các published cell planning rows, không là số world identities đã dedupe. Kiosk/plate là factory-only exemplars. Lượt thu dùng nhiều phiên bản QA trong một process; source/hash và các lần lỗi được giữ, chưa có replay sạch source cuối. Xem `docs/XB5b_REPORT.md` và `docs/gfx/XB5b_API.md`.

```json
{
  "schema": "hp.gfx.street.handoff/1",
  "status": "PARTIAL",
  "software": true,
  "art": "lite",
  "flagDefault": "OFF",
  "artifact": {
    "file": "acceptance/handoff.json",
    "sha256": "292c3deadc2e0cb86be7ed8f747eae52bbd9b00e3c229ed0d94bdbfa03f2edef",
    "bytes": 19617886
  },
  "apis": {
    "STREET_PASS_IDS": "js/gfx/street/place.js",
    "checkStreetBudget": "tools/gfx/street_budget.mjs",
    "resolveCamera": "tools/qa/gfx/golden_lib.mjs",
    "conditionToHook": "tools/qa/gfx/golden_lib.mjs",
    "runProbe": "tools/qa/gfx/xb10_probe.mjs",
    "install": "js/gfx/golden_hook.js",
    "DRESSING_LIMITS": "js/gfx/street/cull.js",
    "dressingCosts": "js/gfx/street/cull.js",
    "runStreetAcceptance": "tools/qa/gfx/xb5b_accept.mjs"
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
  "passCountsScope": "Sums of published per-cell planning rows; not deduplicated whole-world identities. Runtime per-view plan counts are retained in acceptance/summary.json.",
  "hashes": {
    "base": "fc38d7935efdd4c83c0c646bcf2d4b1465157bee",
    "baseManifest": "72ea84ac2ac7b3f23a44993fa89e2aa223bc965dfeb57397c15c22ebf3114869",
    "input": {
      "COMMON.md": "6fed0c69614d076ad14f9510c4f2604fdd660f14fd1499e9786d25ca117c74b0",
      "XD3_SPEC.md": "a6bff0170d0c4ad9902f2ef057cf2348401f5e2dff630a7281d9ef7d575c171e",
      "FACTS.json": "17aba21dc07df8ebcb40cf05547c95a5b7966daedc5b90963f5a94b267d12ede",
      "CONTRACTS.json": "838c1849e0c436968237fcc71b4091a0617cd4a9f43b5c689eb1d846b225280b",
      "FINAL_ACCEPTANCE.md": "62e514113dc0a6fda4eb6215aada9e51c1f576a7f5aa487f6f0bb59da47c903a",
      "SHA256SUMS": "e3828843906677ccc9e4b888496c5e6ce8f169e75463a2b9226e7f40330aa5ba",
      "check.mjs": "5a410138ea4f0d0621d8c993b3c6b53227455cf18fd0456d9e801dffecdb906e"
    },
    "source": {
      "file": "acceptance/source-pins.json",
      "sha256": "f680e28f0aba1f1eafd6f0e1c61ca854d6276c2abda4bb223589401e20bff053",
      "bytes": 98805,
      "scope": "Full immutable runtime source map in this artifact"
    },
    "plan": "e00c19525c0685a117e782fcf9c09069c8300fc81b9c1f0674301a7a883a8fcc",
    "planArtifact": {
      "file": "acceptance/plan.json",
      "sha256": "9a24ed0ae85d6e6837306a73c00a17525aa61719f2a5f706e32c4f974a21dc4f",
      "bytes": 1212833
    },
    "evidence": {
      "manifestSha256": "48061528c4bfd7fd25856972da2a990d141def12d015b8cbaa20facbc9600688",
      "file": "acceptance/evidence-manifest.json",
      "sha256": "2b720302c72aceac08316b29d7bef1003337f48e8a0005ec5a23a201a8379095",
      "bytes": 90538
    }
  },
  "worldBudget": {
    "complete": false,
    "ok": false,
    "exitCode": 1,
    "executions": 1,
    "scope": "real-world",
    "summary": {
      "expected": 19504,
      "visited": 19504,
      "empty": 19348,
      "planned": 780,
      "goldenViews": 240,
      "missingCostRows": 0,
      "failures": 268,
      "elapsedMs": 291043.33329700003
    },
    "dataArtifact": {
      "file": "acceptance/world-budget.json.gz",
      "sha256": "9126f557a177741404db0b4b2e86576df3516270587ae49e8c189c27ab068f9f",
      "bytes": 620618
    },
    "decodedJsonSha256": "de881613a8a8450a5bebbcad3c2b7e3ff6a048191f39bf4c56c3eb0401791316",
    "copy": "Full original JSON is embedded without filtering at acceptance/handoff.json -> worldBudget.data."
  },
  "profiles": [
    {
      "profile": "T3",
      "expected": 48,
      "recorded": 48,
      "measured": 0,
      "pass": false,
      "limits": {
        "calls": 29,
        "callsStreetTotal": 57,
        "triangles": 420000,
        "trianglesStreetTotal": 900000,
        "wholeWorldTriangles": 6000000
      },
      "instanceCaps": {
        "poles": "all",
        "wire_strands_near": 20,
        "signs": "all",
        "awnings": "all",
        "umbrellas": 120,
        "quan_items": 600,
        "bikes_near": 1500,
        "bikes_mid": 4000,
        "clutter": 800,
        "decals": 600,
        "facade_clutter": 1500
      },
      "passCounts": {
        "1": 3277,
        "2": 1880,
        "3": 7785,
        "4": 2067,
        "5": 20,
        "6": 85,
        "7": 451,
        "8": 4917
      },
      "runtime": {
        "session2Calls": null,
        "streetCalls": null,
        "session2Submitted": null,
        "session2Shadow": null,
        "streetSubmitted": null,
        "streetShadow": null
      },
      "world": {
        "measured": 0,
        "limits": {
          "callsTotal": 650,
          "callsMain": 380,
          "trisTotal": 6000000,
          "gpuMemMiB": 1536,
          "gfx2TexMiB": 384,
          "programsOverBase": 12
        },
        "rows": [],
        "unavailableReason": "No original count window; whole-world actual triangles/programs/textures unmeasured, not zero"
      },
      "unavailableReason": "Original source poses not fully measured; ready/count evidence missing or failed. See full artifact rows; null is not zero.",
      "rowsArtifact": "acceptance/handoff.json#profiles/T3",
      "offline": {
        "profile": "T3",
        "cells": 156,
        "limits": {
          "calls": 29,
          "callsStreetTotal": 57,
          "triangles": 420000,
          "trianglesStreetTotal": 900000,
          "wholeWorldTriangles": 6000000
        },
        "passCounts": {
          "1": 3277,
          "2": 1880,
          "3": 7785,
          "4": 2067,
          "5": 20,
          "6": 85,
          "7": 451,
          "8": 4917
        },
        "passCountsScope": "sum of published per-cell planning rows; not deduplicated world identity count",
        "worst": {
          "calls": {
            "value": 25,
            "cell": "-3:0"
          },
          "street.calls": {
            "value": 31,
            "cell": "-3:0"
          },
          "triangles": {
            "value": 4970,
            "cell": "1:-2"
          },
          "submittedTriangles": {
            "value": 4970,
            "cell": "1:-2"
          },
          "street.submittedTriangles": {
            "value": 42840,
            "cell": "-3:0"
          },
          "shadowCalls": {
            "value": 0,
            "cell": "9:4"
          },
          "shadowSubmittedTriangles": {
            "value": 0,
            "cell": "9:4"
          },
          "street.shadowSubmittedTriangles": {
            "value": 0,
            "cell": "9:4"
          }
        },
        "maxKitCalls": 29,
        "failures": {
          "batch.kitCalls": 37
        },
        "clearance": {
          "awning": {
            "min": 2.60010001476793,
            "cell": "-2:-3",
            "id": "rb:27222:-3412:-6091/e3/b1/awning",
            "vertices": 600,
            "limit": 2.6
          },
          "wire": {
            "min": 2.65062784955702,
            "cell": "3:1",
            "id": "338:10:1/0/1~338:11:1/0/1/strand/15",
            "vertices": 336,
            "limit": 2.65
          },
          "crossWire": {
            "min": 5.565694273355264,
            "cell": "2:3",
            "id": "12:1:1/0/1/cross/restore/1",
            "vertices": 17,
            "limit": 5.5
          },
          "pole": {
            "min": 0.030679890399278875,
            "cell": "1:4",
            "id": "78:0:-1/10/1",
            "count": 8,
            "limit": 0
          }
        },
        "clearanceOffenders": 0,
        "model": {
          "kind": "node-topology",
          "signPages": 14,
          "signTextureBytes": 234881024,
          "decals": {
            "planned": 164,
            "policyDisabled": 0,
            "artRaster": "not-applicable: topology only; XD3 pixels unpublished"
          },
          "owners": "static + timed, same partition as index.js"
        },
        "diagnosticsExample": {
          "signs": null,
          "bikes": null,
          "decals": null
        }
      }
    },
    {
      "profile": "T2",
      "expected": 48,
      "recorded": 48,
      "measured": 0,
      "pass": false,
      "limits": {
        "calls": 24,
        "callsStreetTotal": 48,
        "triangles": 280000,
        "trianglesStreetTotal": 600000,
        "wholeWorldTriangles": 4000000
      },
      "instanceCaps": {
        "poles": "all",
        "wire_strands_near": 16,
        "signs": "all",
        "awnings": "all",
        "umbrellas": 100,
        "quan_items": 450,
        "bikes_near": 1000,
        "bikes_mid": 3000,
        "clutter": 600,
        "decals": 450,
        "facade_clutter": 1100
      },
      "passCounts": {
        "1": 3277,
        "2": 1468,
        "3": 7785,
        "4": 2067,
        "5": 20,
        "6": 85,
        "7": 451,
        "8": 4917
      },
      "runtime": {
        "session2Calls": null,
        "streetCalls": null,
        "session2Submitted": null,
        "session2Shadow": null,
        "streetSubmitted": null,
        "streetShadow": null
      },
      "world": {
        "measured": 0,
        "limits": {
          "callsTotal": 500,
          "callsMain": 320,
          "trisTotal": 4000000,
          "gpuMemMiB": 1024,
          "gfx2TexMiB": 256,
          "programsOverBase": 12
        },
        "rows": [],
        "unavailableReason": "No original count window; whole-world actual triangles/programs/textures unmeasured, not zero"
      },
      "unavailableReason": "Original source poses not fully measured; ready/count evidence missing or failed. See full artifact rows; null is not zero.",
      "rowsArtifact": "acceptance/handoff.json#profiles/T2",
      "offline": {
        "profile": "T2",
        "cells": 156,
        "limits": {
          "calls": 24,
          "callsStreetTotal": 48,
          "triangles": 280000,
          "trianglesStreetTotal": 600000,
          "wholeWorldTriangles": 4000000
        },
        "passCounts": {
          "1": 3277,
          "2": 1468,
          "3": 7785,
          "4": 2067,
          "5": 20,
          "6": 85,
          "7": 451,
          "8": 4917
        },
        "passCountsScope": "sum of published per-cell planning rows; not deduplicated world identity count",
        "worst": {
          "calls": {
            "value": 25,
            "cell": "-3:0"
          },
          "street.calls": {
            "value": 31,
            "cell": "-3:0"
          },
          "triangles": {
            "value": 4580,
            "cell": "1:-2"
          },
          "submittedTriangles": {
            "value": 4580,
            "cell": "1:-2"
          },
          "street.submittedTriangles": {
            "value": 33798,
            "cell": "-3:0"
          },
          "shadowCalls": {
            "value": 0,
            "cell": "9:4"
          },
          "shadowSubmittedTriangles": {
            "value": 0,
            "cell": "9:4"
          },
          "street.shadowSubmittedTriangles": {
            "value": 0,
            "cell": "9:4"
          }
        },
        "maxKitCalls": 29,
        "failures": {
          "batch.kitCalls": 38,
          "calls": 1
        },
        "clearance": {
          "awning": {
            "min": 2.60010001476793,
            "cell": "-2:-3",
            "id": "rb:27222:-3412:-6091/e3/b1/awning",
            "vertices": 600,
            "limit": 2.6
          },
          "wire": {
            "min": 2.66295244311504,
            "cell": "2:-3",
            "id": "201:0:-1/0/1~201:1:-1/0/1/strand/1",
            "vertices": 274,
            "limit": 2.65
          },
          "crossWire": {
            "min": 5.565694273355264,
            "cell": "2:3",
            "id": "12:1:1/0/1/cross/restore/1",
            "vertices": 17,
            "limit": 5.5
          },
          "pole": {
            "min": 0.030679890399278875,
            "cell": "1:4",
            "id": "78:0:-1/10/1",
            "count": 8,
            "limit": 0
          }
        },
        "clearanceOffenders": 0,
        "model": {
          "kind": "node-topology",
          "signPages": 14,
          "signTextureBytes": 234881024,
          "decals": {
            "planned": 164,
            "policyDisabled": 0,
            "artRaster": "not-applicable: topology only; XD3 pixels unpublished"
          },
          "owners": "static + timed, same partition as index.js"
        },
        "diagnosticsExample": {
          "signs": null,
          "bikes": null,
          "decals": null
        }
      }
    },
    {
      "profile": "T2M",
      "expected": 48,
      "recorded": 48,
      "measured": 0,
      "pass": false,
      "limits": {
        "calls": 14,
        "callsStreetTotal": 27,
        "triangles": 126000,
        "trianglesStreetTotal": 270000,
        "wholeWorldTriangles": 1800000
      },
      "instanceCaps": {
        "poles": "all",
        "wire_strands_near": 10,
        "signs": "all (LOD1 baked beyond 40 m)",
        "awnings": "all",
        "umbrellas": 60,
        "quan_items": 220,
        "bikes_near": 300,
        "bikes_mid": 1200,
        "clutter": 250,
        "decals": 200,
        "facade_clutter": 500
      },
      "passCounts": {
        "1": 3277,
        "2": 868,
        "3": 7785,
        "4": 2046,
        "5": 20,
        "6": 85,
        "7": 439,
        "8": 4748
      },
      "runtime": {
        "session2Calls": null,
        "streetCalls": null,
        "session2Submitted": null,
        "session2Shadow": null,
        "streetSubmitted": null,
        "streetShadow": null
      },
      "world": {
        "measured": 0,
        "limits": {
          "callsTotal": 260,
          "callsMain": 180,
          "trisTotal": 1800000,
          "gpuMemMiB": 450,
          "gfx2TexMiB": 96,
          "programsOverBase": 8
        },
        "rows": [],
        "unavailableReason": "No original count window; whole-world actual triangles/programs/textures unmeasured, not zero"
      },
      "unavailableReason": "Original source poses not fully measured; ready/count evidence missing or failed. See full artifact rows; null is not zero.",
      "rowsArtifact": "acceptance/handoff.json#profiles/T2M",
      "offline": {
        "profile": "T2M",
        "cells": 156,
        "limits": {
          "calls": 14,
          "callsStreetTotal": 27,
          "triangles": 126000,
          "trianglesStreetTotal": 270000,
          "wholeWorldTriangles": 1800000
        },
        "passCounts": {
          "1": 3277,
          "2": 868,
          "3": 7785,
          "4": 2046,
          "5": 20,
          "6": 85,
          "7": 439,
          "8": 4748
        },
        "passCountsScope": "sum of published per-cell planning rows; not deduplicated world identity count",
        "worst": {
          "calls": {
            "value": 10,
            "cell": "-3:0"
          },
          "street.calls": {
            "value": 15,
            "cell": "-4:0"
          },
          "triangles": {
            "value": 3452,
            "cell": "1:-2"
          },
          "submittedTriangles": {
            "value": 3452,
            "cell": "1:-2"
          },
          "street.submittedTriangles": {
            "value": 16866,
            "cell": "-3:0"
          },
          "shadowCalls": {
            "value": 0,
            "cell": "9:4"
          },
          "shadowSubmittedTriangles": {
            "value": 0,
            "cell": "9:4"
          },
          "street.shadowSubmittedTriangles": {
            "value": 0,
            "cell": "9:4"
          }
        },
        "maxKitCalls": 13,
        "failures": {},
        "clearance": {
          "awning": {
            "min": 2.60010001476793,
            "cell": "-2:-3",
            "id": "rb:27222:-3412:-6091/e3/b1/awning",
            "vertices": 600,
            "limit": 2.6
          },
          "wire": {
            "min": 2.66295244311504,
            "cell": "2:-3",
            "id": "201:0:-1/0/1~201:1:-1/0/1/strand/1",
            "vertices": 136,
            "limit": 2.65
          },
          "crossWire": {
            "min": 5.56919093591579,
            "cell": "2:3",
            "id": "12:1:1/0/1/cross/restore/1",
            "vertices": 11,
            "limit": 5.5
          },
          "pole": {
            "min": 0.030679890399278875,
            "cell": "1:4",
            "id": "78:0:-1/10/1",
            "count": 8,
            "limit": 0
          }
        },
        "clearanceOffenders": 0,
        "model": {
          "kind": "node-topology",
          "signPages": 4,
          "signTextureBytes": 67108864,
          "decals": {
            "planned": 164,
            "policyDisabled": 0,
            "artRaster": "not-applicable: topology only; XD3 pixels unpublished"
          },
          "owners": "static + timed, same partition as index.js"
        },
        "diagnosticsExample": {
          "signs": null,
          "bikes": null,
          "decals": null
        }
      }
    },
    {
      "profile": "T1",
      "expected": 48,
      "recorded": 48,
      "measured": 0,
      "pass": false,
      "limits": {
        "calls": 11,
        "callsStreetTotal": 21,
        "triangles": 70000,
        "trianglesStreetTotal": 150000,
        "wholeWorldTriangles": 1000000
      },
      "instanceCaps": {
        "poles": "all",
        "wire_strands_near": 6,
        "signs": "near 25 m only, rest baked",
        "awnings": "all (planes)",
        "umbrellas": 40,
        "quan_items": 120,
        "bikes_near": 150,
        "bikes_mid": 600,
        "clutter": 120,
        "decals": 80,
        "facade_clutter": 250
      },
      "passCounts": {
        "1": 3277,
        "2": 510,
        "3": 7785,
        "4": 1832,
        "5": 20,
        "6": 85,
        "7": 391,
        "8": 3415
      },
      "runtime": {
        "session2Calls": null,
        "streetCalls": null,
        "session2Submitted": null,
        "session2Shadow": null,
        "streetSubmitted": null,
        "streetShadow": null
      },
      "world": {
        "measured": 0,
        "limits": {
          "callsTotal": 180,
          "callsMain": 140,
          "trisTotal": 1000000,
          "gpuMemMiB": 300,
          "gfx2TexMiB": 48,
          "programsOverBase": 6
        },
        "rows": [],
        "unavailableReason": "No original count window; whole-world actual triangles/programs/textures unmeasured, not zero"
      },
      "unavailableReason": "Original source poses not fully measured; ready/count evidence missing or failed. See full artifact rows; null is not zero.",
      "rowsArtifact": "acceptance/handoff.json#profiles/T1",
      "offline": {
        "profile": "T1",
        "cells": 156,
        "limits": {
          "calls": 11,
          "callsStreetTotal": 21,
          "triangles": 70000,
          "trianglesStreetTotal": 150000,
          "wholeWorldTriangles": 1000000
        },
        "passCounts": {
          "1": 3277,
          "2": 510,
          "3": 7785,
          "4": 1832,
          "5": 20,
          "6": 85,
          "7": 391,
          "8": 3415
        },
        "passCountsScope": "sum of published per-cell planning rows; not deduplicated world identity count",
        "worst": {
          "calls": {
            "value": 47,
            "cell": "-3:0"
          },
          "street.calls": {
            "value": 51,
            "cell": "-3:0"
          },
          "triangles": {
            "value": 1566,
            "cell": "-3:-2"
          },
          "submittedTriangles": {
            "value": 1566,
            "cell": "-3:-2"
          },
          "street.submittedTriangles": {
            "value": 9216,
            "cell": "-3:0"
          },
          "shadowCalls": {
            "value": 0,
            "cell": "9:4"
          },
          "shadowSubmittedTriangles": {
            "value": 0,
            "cell": "9:4"
          },
          "street.shadowSubmittedTriangles": {
            "value": 0,
            "cell": "9:4"
          }
        },
        "maxKitCalls": 51,
        "failures": {
          "calls": 50,
          "callsStreetTotal": 34,
          "batch.kitCalls": 53
        },
        "clearance": {
          "awning": {
            "min": 2.60010001476793,
            "cell": "-2:-3",
            "id": "rb:27222:-3412:-6091/e3/b1/awning",
            "vertices": 198,
            "limit": 2.6
          },
          "wire": {
            "min": 3.025478590978309,
            "cell": "-2:-3",
            "id": "19:0:-1/0/1/drop/-1",
            "vertices": 81,
            "limit": 2.65
          },
          "crossWire": {
            "min": 5.72565850810901,
            "cell": "-3:1",
            "id": "233:1:1/0/1/cross/1",
            "vertices": 18,
            "limit": 5.5
          },
          "pole": {
            "min": 0.030679890399278875,
            "cell": "1:4",
            "id": "78:0:-1/10/1",
            "count": 8,
            "limit": 0
          }
        },
        "clearanceOffenders": 0,
        "model": {
          "kind": "node-topology",
          "signPages": 52,
          "signTextureBytes": 54525952,
          "decals": {
            "planned": 80,
            "policyDisabled": 80,
            "artRaster": "not-applicable: topology only; XD3 pixels unpublished"
          },
          "owners": "static + timed, same partition as index.js"
        },
        "diagnosticsExample": {
          "signs": null,
          "bikes": null,
          "decals": null
        }
      }
    },
    {
      "profile": "T0",
      "expected": 48,
      "recorded": 48,
      "measured": 0,
      "pass": false,
      "limits": {
        "calls": 6,
        "callsStreetTotal": 12,
        "triangles": null,
        "trianglesStreetTotal": null,
        "wholeWorldTriangles": 400000
      },
      "instanceCaps": {
        "poles": "all (LOD1)",
        "wire_strands_near": 3,
        "signs": "baked only",
        "awnings": "planes",
        "umbrellas": 20,
        "quan_items": 0,
        "bikes_near": 0,
        "bikes_mid": 300,
        "clutter": 0,
        "decals": 0,
        "facade_clutter": 0
      },
      "passCounts": {
        "1": 3277,
        "2": 245,
        "3": 7785,
        "4": 12,
        "5": 0,
        "6": 85,
        "7": 0,
        "8": 0
      },
      "runtime": {
        "session2Calls": null,
        "streetCalls": null,
        "session2Submitted": null,
        "session2Shadow": null,
        "streetSubmitted": null,
        "streetShadow": null
      },
      "world": {
        "measured": 0,
        "limits": {
          "callsTotal": 120,
          "callsMain": null,
          "trisTotal": 400000,
          "gpuMemMiB": 200,
          "gfx2TexMiB": 16,
          "programsOverBase": 4
        },
        "rows": [],
        "unavailableReason": "No original count window; whole-world actual triangles/programs/textures unmeasured, not zero"
      },
      "unavailableReason": "Original source poses not fully measured; ready/count evidence missing or failed. See full artifact rows; null is not zero.",
      "rowsArtifact": "acceptance/handoff.json#profiles/T0",
      "offline": {
        "profile": "T0",
        "cells": 156,
        "limits": {
          "calls": 6,
          "callsStreetTotal": 12,
          "triangles": null,
          "trianglesStreetTotal": null,
          "wholeWorldTriangles": 400000
        },
        "passCounts": {
          "1": 3277,
          "2": 245,
          "3": 7785,
          "4": 12,
          "5": 0,
          "6": 85,
          "7": 0,
          "8": 0
        },
        "passCountsScope": "sum of published per-cell planning rows; not deduplicated world identity count",
        "worst": {
          "calls": {
            "value": 17,
            "cell": "-3:0"
          },
          "street.calls": {
            "value": 20,
            "cell": "-3:0"
          },
          "triangles": {
            "value": 474,
            "cell": "-4:0"
          },
          "submittedTriangles": {
            "value": 474,
            "cell": "-4:0"
          },
          "street.submittedTriangles": {
            "value": 17070,
            "cell": "-3:0"
          },
          "shadowCalls": {
            "value": 0,
            "cell": "9:4"
          },
          "shadowSubmittedTriangles": {
            "value": 0,
            "cell": "9:4"
          },
          "street.shadowSubmittedTriangles": {
            "value": 0,
            "cell": "9:4"
          }
        },
        "maxKitCalls": 20,
        "failures": {
          "calls": 38,
          "callsStreetTotal": 10,
          "batch.kitCalls": 7
        },
        "clearance": {
          "awning": {
            "min": 2.60010001476793,
            "cell": "-2:-3",
            "id": "rb:27222:-3412:-6091/e3/b1/awning",
            "vertices": 198,
            "limit": 2.6
          },
          "wire": {
            "min": 3.025478590978309,
            "cell": "-2:-3",
            "id": "19:0:-1/0/1/drop/-1",
            "vertices": 63,
            "limit": 2.65
          },
          "crossWire": {
            "min": 5.720550289170024,
            "cell": "-3:1",
            "id": "233:1:1/0/1/cross/1",
            "vertices": 14,
            "limit": 5.5
          },
          "pole": {
            "min": 0.030679890399278875,
            "cell": "1:4",
            "id": "78:0:-1/10/1",
            "count": 8,
            "limit": 0
          }
        },
        "clearanceOffenders": 0,
        "model": {
          "kind": "node-topology",
          "signPages": 11,
          "signTextureBytes": 11534336,
          "decals": {
            "planned": 0,
            "policyDisabled": 0,
            "artRaster": "not-applicable: topology only; XD3 pixels unpublished"
          },
          "owners": "static + timed, same partition as index.js"
        },
        "diagnosticsExample": {
          "signs": null,
          "bikes": null,
          "decals": null
        }
      }
    }
  ],
  "coverage": [
    {
      "profile": "T3",
      "expected": 48,
      "measured": 0,
      "passed": 0,
      "legacyCoverage": null,
      "visibility": null,
      "reason": "No ready world/count window; coverage and visibility unmeasured, not a policy exemption"
    },
    {
      "profile": "T2",
      "expected": 48,
      "measured": 0,
      "passed": 0,
      "legacyCoverage": null,
      "visibility": null,
      "reason": "No ready world/count window; coverage and visibility unmeasured, not a policy exemption"
    },
    {
      "profile": "T2M",
      "expected": 48,
      "measured": 0,
      "passed": 0,
      "legacyCoverage": null,
      "visibility": null,
      "reason": "No ready world/count window; coverage and visibility unmeasured, not a policy exemption"
    },
    {
      "profile": "T1",
      "expected": 48,
      "measured": 0,
      "passed": 0,
      "legacyCoverage": null,
      "visibility": null,
      "reason": "No ready world/count window; coverage and visibility unmeasured, not a policy exemption"
    },
    {
      "profile": "T0",
      "expected": 48,
      "measured": 0,
      "passed": 0,
      "legacyCoverage": null,
      "visibility": null,
      "reason": "No ready world/count window; coverage and visibility unmeasured, not a policy exemption"
    }
  ],
  "rejections": [
    {
      "profile": "T3",
      "expected": 48,
      "measured": 0,
      "observed": [],
      "unmeasured": 48,
      "reasons": [
        "enabled world/factory readiness failed"
      ],
      "rowsArtifact": "acceptance/handoff.json#rejections"
    },
    {
      "profile": "T2",
      "expected": 48,
      "measured": 0,
      "observed": [],
      "unmeasured": 48,
      "reasons": [
        "enabled world/factory readiness failed"
      ],
      "rowsArtifact": "acceptance/handoff.json#rejections"
    },
    {
      "profile": "T2M",
      "expected": 48,
      "measured": 0,
      "observed": [],
      "unmeasured": 48,
      "reasons": [
        "enabled world/factory readiness failed"
      ],
      "rowsArtifact": "acceptance/handoff.json#rejections"
    },
    {
      "profile": "T1",
      "expected": 48,
      "measured": 0,
      "observed": [],
      "unmeasured": 48,
      "reasons": [
        "enabled world/factory readiness failed"
      ],
      "rowsArtifact": "acceptance/handoff.json#rejections"
    },
    {
      "profile": "T0",
      "expected": 48,
      "measured": 0,
      "observed": [],
      "unmeasured": 48,
      "reasons": [
        "enabled world/factory readiness failed"
      ],
      "rowsArtifact": "acceptance/handoff.json#rejections"
    }
  ],
  "glyphs": {
    "pass": false,
    "testedTypes": 52,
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
      "giat_la",
      "sap_cho"
    ],
    "frames": [
      "band",
      "standee",
      "lightbox",
      "cart",
      "cube",
      "blade",
      "banner",
      "kiosk",
      "plate"
    ],
    "glyphs": [
      {
        "style": "modern",
        "fontReady": true,
        "factoryError": null,
        "characters": "ỂỘỖỮ",
        "image": {
          "file": "glyphs/marks_modern.png",
          "sha256": "3e32c7ebc133404d1127222f09c78744100bcb3280d3a23acdddda1c8d74c183"
        },
        "bounds": [
          {
            "text": "Ể",
            "bounds": [
              163.4345846241503,
              21.5,
              199.4345846241503,
              91.5
            ],
            "ascent": 70,
            "descent": 0
          },
          {
            "text": "Ộ",
            "bounds": [
              201.2285203955501,
              33.5,
              247.2285203955501,
              106.5
            ],
            "ascent": 58,
            "descent": 15
          },
          {
            "text": "Ỗ",
            "bounds": [
              251.8969678856999,
              21.5,
              297.8969678856999,
              92.5
            ],
            "ascent": 70,
            "descent": 1
          },
          {
            "text": "Ữ",
            "bounds": [
              304.56541537584974,
              32.5,
              348.56541537584974,
              92.5
            ],
            "ascent": 59,
            "descent": 1
          }
        ]
      },
      {
        "style": "friendly",
        "fontReady": true,
        "factoryError": null,
        "characters": "ỂỘỖỮ",
        "image": {
          "file": "glyphs/marks_friendly.png",
          "sha256": "a9d677e8528a13877b3fd258c5b3a2b3706939b3dcb9f9899e3c73fa0eac9e17"
        },
        "bounds": [
          {
            "text": "Ể",
            "bounds": [
              164.88045433873907,
              23,
              200.88045433873907,
              91
            ],
            "ascent": 67,
            "descent": 1
          },
          {
            "text": "Ộ",
            "bounds": [
              200.4573540015849,
              33,
              243.4573540015849,
              106
            ],
            "ascent": 57,
            "descent": 16
          },
          {
            "text": "Ỗ",
            "bounds": [
              248.2884498314229,
              22,
              291.2884498314229,
              92
            ],
            "ascent": 68,
            "descent": 2
          },
          {
            "text": "Ữ",
            "bounds": [
              297.11954566126093,
              33,
              347.11954566126093,
              92
            ],
            "ascent": 57,
            "descent": 2
          }
        ]
      },
      {
        "style": "condensed",
        "fontReady": true,
        "factoryError": null,
        "characters": "ỂỘỖỮ",
        "image": {
          "file": "glyphs/marks_condensed.png",
          "sha256": "fc9c8d78a636c4036fe1b40ed34938f7a7660ee8ba2422418bab0b9e2cf1f9d5"
        },
        "bounds": [
          {
            "text": "Ể",
            "bounds": [
              190.96419902179537,
              21.5,
              217.96419902179537,
              93.5
            ],
            "ascent": 72,
            "descent": 0
          },
          {
            "text": "Ộ",
            "bounds": [
              218.93244296820262,
              34.5,
              247.93244296820262,
              106.5
            ],
            "ascent": 59,
            "descent": 13
          },
          {
            "text": "Ỗ",
            "bounds": [
              253.48412197320363,
              25.5,
              282.4841219732036,
              94.5
            ],
            "ascent": 68,
            "descent": 1
          },
          {
            "text": "Ữ",
            "bounds": [
              289.03580097820463,
              34.5,
              321.03580097820463,
              94.5
            ],
            "ascent": 59,
            "descent": 1
          }
        ]
      },
      {
        "style": "painted",
        "fontReady": true,
        "factoryError": null,
        "characters": "ỂỘỖỮ",
        "image": {
          "file": "glyphs/marks_painted.png",
          "sha256": "634b2c3256977365033147e5c68a85b7bf5adce8674e479b38d50ebb9e57b9d2"
        },
        "bounds": [
          {
            "text": "Ể",
            "bounds": [
              164.58208981423695,
              21.69890051604493,
              202.4944251439977,
              92.73262399096583
            ],
            "ascent": 68,
            "descent": 0
          },
          {
            "text": "Ộ",
            "bounds": [
              201.41794259866117,
              31.684800123229394,
              249.15931196537312,
              106.30109948395508
            ],
            "ascent": 57,
            "descent": 15
          },
          {
            "text": "Ỗ",
            "bounds": [
              251.2719927415165,
              22.260925978595154,
              297.61370705318416,
              92.06723955904054
            ],
            "ascent": 68,
            "descent": 1
          },
          {
            "text": "Ữ",
            "bounds": [
              301.7300870063276,
              31.901535028485434,
              347.417910185763,
              93.1637480166587
            ],
            "ascent": 58,
            "descent": 1
          }
        ]
      }
    ],
    "failedTypes": [
      {
        "type": "spa",
        "words": {
          "primary": "MỸ PHẨM - SPA",
          "secondary": null
        },
        "error": "Error: Actual glyph bounds are required"
      },
      {
        "type": "bia_billiard",
        "words": {
          "primary": "BI-A",
          "secondary": null
        },
        "error": "Error: Actual glyph bounds are required"
      }
    ],
    "unmappedFrames": [
      "kiosk",
      "plate"
    ],
    "scope": "final atlas factory, real Canvas2D/FontFace and WebGL upload; separate from world visibility",
    "fontSynthesis": "Be Vietnam Pro 800 synthesized from bundled 700",
    "stats": {
      "profile": "T3",
      "pageSize": 2048,
      "maxPages": 4,
      "pages": 4,
      "capacity": 256,
      "entries": 51,
      "queued": 0,
      "painting": 0,
      "uploading": 0,
      "pinned": 0,
      "records": 51,
      "cpuBytes": 68161536,
      "textureBytes": 67108864,
      "budgetBytes": 201326592,
      "wholeBudgetBytes": 402653184,
      "wholeUsedBytes": 0,
      "reservedBufferBytes": 0,
      "canvasCount": 5,
      "fontFaces": 9,
      "glyphs": 353,
      "admissionError": null,
      "generation": 0,
      "lost": false,
      "disposed": false,
      "slices": 60,
      "painted": 51,
      "failed": 2,
      "evictions": 0,
      "cancelled": 2,
      "overBudgetSlices": 26,
      "restores": 0
    },
    "afterDispose": {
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
      "slices": 60,
      "painted": 51,
      "failed": 2,
      "evictions": 0,
      "cancelled": 2,
      "overBudgetSlices": 26,
      "restores": 0
    },
    "boundsArtifact": {
      "file": "acceptance/glyphs/glyph-bounds.json",
      "sha256": "ad69a31c18242bdaf669f8b5fd2ed36419195afc1f8213416f5b27a7455b9677",
      "bytes": 375058
    }
  },
  "identity": {
    "expected": 120,
    "attempted": 120,
    "validNoiseComparisons": 7,
    "passed": 7,
    "rawDecodedPairs": 16,
    "nonzeroExcess": 0,
    "noisyPairs": 0,
    "rawNoisePairs": 0,
    "zeroRawButStateMismatch": [
      "T1|absent|C1/main/walk",
      "T1|absent|C2/variant/walk",
      "T1|absent|C3/main/walk",
      "T1|absent|C3/variant/walk",
      "T1|absent|C4/main/walk",
      "T1|absent|C4/variant/walk",
      "T1|absent|C5/main/walk",
      "T1|absent|C6/main/walk",
      "T1|absent|C8/main/walk"
    ],
    "issues": {
      "unsettled/missing record 0": 93,
      "incomplete scene/geometry audit 0": 104,
      "missing identity state schema 0": 104,
      "missing pose 0": 40,
      "missing profile 0": 40,
      "missing viewport 0": 92,
      "missing hidePolicy 0": 92,
      "missing condition 0": 92,
      "missing camera 0": 92,
      "missing stateSchema 0": 104,
      "invalid source pose/profile/policy/condition 0": 92,
      "missing viewport dimensions 0": 92,
      "missing camera/projection 0": 92,
      "missing linked program SHA set 0": 92,
      "missing sceneSha256 0": 92,
      "missing colliderSha256 0": 92,
      "missing drawSha256 0": 92,
      "missing/nonzero OFF streetMeshes 0": 92,
      "missing/nonzero OFF streetGpuBytes 0": 92,
      "missing/nonzero OFF streetAtlasPages 0": 92,
      "missing/nonzero observed OFF allocations 0": 92,
      "missing decoded pixels 0": 92,
      "unsettled/missing record 2": 93,
      "incomplete scene/geometry audit 2": 93,
      "missing identity state schema 2": 93,
      "missing viewport 2": 93,
      "missing hidePolicy 2": 93,
      "missing condition 2": 93,
      "missing camera 2": 93,
      "missing stateSchema 2": 93,
      "invalid source pose/profile/policy/condition 2": 93,
      "missing viewport dimensions 2": 93,
      "missing camera/projection 2": 93,
      "missing linked program SHA set 2": 93,
      "missing sceneSha256 2": 93,
      "missing colliderSha256 2": 93,
      "missing drawSha256 2": 93,
      "missing/nonzero OFF streetMeshes 2": 93,
      "missing/nonzero OFF streetGpuBytes 2": 93,
      "missing/nonzero OFF streetAtlasPages 2": 93,
      "missing/nonzero observed OFF allocations 2": 93,
      "missing decoded pixels 2": 93,
      "unsettled/missing record 1": 89,
      "incomplete scene/geometry audit 1": 89,
      "missing identity state schema 1": 89,
      "missing viewport 1": 89,
      "missing hidePolicy 1": 89,
      "missing condition 1": 89,
      "missing camera 1": 89,
      "missing stateSchema 1": 89,
      "invalid source pose/profile/policy/condition 1": 89,
      "missing viewport dimensions 1": 89,
      "missing camera/projection 1": 89,
      "missing linked program SHA set 1": 89,
      "missing sceneSha256 1": 89,
      "missing colliderSha256 1": 89,
      "missing drawSha256 1": 89,
      "missing/nonzero OFF streetMeshes 1": 89,
      "missing/nonzero OFF streetGpuBytes 1": 89,
      "missing/nonzero OFF streetAtlasPages 1": 89,
      "missing/nonzero observed OFF allocations 1": 89,
      "missing decoded pixels 1": 89,
      "sceneSha256 mismatch": 7,
      "drawSha256 mismatch": 9
    },
    "pass": false,
    "scope": "Noisy or invalid metadata pairs cannot be labelled pixel-identical. Full per-pose issues/raw decoded deltas stay in the artifact.",
    "comparisonsArtifact": "acceptance/handoff.json#identity/comparisons",
    "stateDiagnostic": {
      "file": "identity-state-shape-diagnostic.json",
      "sha256": "1abd03af6c8de278f096c8398f74125f6b087a9961c9ba5b79207fd067a7ab23",
      "bytes": 4364
    }
  },
  "gates": [
    {
      "id": "world-budget",
      "pass": false,
      "reason": "absolute offline failures or missing rows; exit 1"
    },
    {
      "id": "diag",
      "pass": false,
      "reason": "diag failure/missing completion propagated"
    },
    {
      "id": "required-callables",
      "pass": true,
      "reason": null
    },
    {
      "id": "session/base_T3_absent",
      "pass": false,
      "reason": "Error: world/solo readiness deadline (600000 ms)\n    at Timeout.<anonymous> (file:///work/repo/tools/qa/gfx/xb5b_accept.mjs:364:105)\n    at listOnTimeout (node:internal/timers:685:17)\n    at process.processTimers (node:internal/timers:618:7)"
    },
    {
      "id": "flag-default",
      "pass": true,
      "reason": null
    },
    {
      "id": "session/base_T3_0",
      "pass": true,
      "reason": "entered, no JS/GLB failures"
    },
    {
      "id": "session/base_T1_absent",
      "pass": false,
      "reason": "boot/pageerror/JS/GLB failure"
    },
    {
      "id": "session/base-repeat_T3_absent",
      "pass": true,
      "reason": "entered, no JS/GLB failures"
    },
    {
      "id": "session/base-repeat_T3_0",
      "pass": true,
      "reason": "entered, no JS/GLB failures"
    },
    {
      "id": "selected-tests",
      "pass": false,
      "reason": "TEST_SELECT pass=257 fail=1 files=30 ms=365438 skip=14"
    },
    {
      "id": "session/base-repeat_T1_absent",
      "pass": true,
      "reason": "entered, no JS/GLB failures"
    },
    {
      "id": "session/final_T3_absent",
      "pass": true,
      "reason": "entered, no JS/GLB failures"
    },
    {
      "id": "session/final_T3_0",
      "pass": true,
      "reason": "entered, no JS/GLB failures"
    },
    {
      "id": "session/final_T1_absent",
      "pass": true,
      "reason": "entered, no JS/GLB failures"
    },
    {
      "id": "OFF-coverage",
      "pass": false,
      "reason": null
    },
    {
      "id": "OFF-identity",
      "pass": false,
      "reason": null
    },
    {
      "id": "session/final_T3_street",
      "pass": false,
      "reason": "Error: enabled street factory deadline (600000 ms)\n    at Timeout.<anonymous> (file:///work/repo/tools/qa/gfx/xb5b_accept.mjs:364:105)\n    at listOnTimeout (node:internal/timers:685:17)\n    at process.processTimers (node:internal/timers:618:7)"
    },
    {
      "id": "warm/T3",
      "pass": false,
      "reason": "no ready world; no warm/drive certificate"
    },
    {
      "id": "session/final_T2_street",
      "pass": false,
      "reason": "Error: enabled street factory deadline (600000 ms)\n    at Timeout.<anonymous> (file:///work/repo/tools/qa/gfx/xb5b_accept.mjs:364:105)\n    at listOnTimeout (node:internal/timers:685:17)\n    at process.processTimers (node:internal/timers:618:7)"
    },
    {
      "id": "warm/T2",
      "pass": false,
      "reason": "no ready world; no warm/drive certificate"
    },
    {
      "id": "session/final_T2M_street",
      "pass": false,
      "reason": "Error: enabled street factory deadline (600000 ms)\n    at Timeout.<anonymous> (file:///work/repo/tools/qa/gfx/xb5b_accept.mjs:364:105)\n    at listOnTimeout (node:internal/timers:685:17)\n    at process.processTimers (node:internal/timers:618:7)"
    },
    {
      "id": "warm/T2M",
      "pass": false,
      "reason": "no ready world; no warm/drive certificate"
    },
    {
      "id": "session/final_T1_street",
      "pass": false,
      "reason": "Error: enabled street factory deadline (600000 ms)\n    at Timeout.<anonymous> (file:///work/repo/tools/qa/gfx/xb5b_accept.mjs:364:105)\n    at listOnTimeout (node:internal/timers:685:17)\n    at process.processTimers (node:internal/timers:618:7)"
    },
    {
      "id": "warm/T1",
      "pass": false,
      "reason": "no ready world; no warm/drive certificate"
    },
    {
      "id": "session/final_T0_street",
      "pass": false,
      "reason": "Error: enabled street factory deadline (600000 ms)\n    at Timeout.<anonymous> (file:///work/repo/tools/qa/gfx/xb5b_accept.mjs:364:105)\n    at listOnTimeout (node:internal/timers:685:17)\n    at process.processTimers (node:internal/timers:618:7)"
    },
    {
      "id": "warm/T0",
      "pass": false,
      "reason": "no ready world; no warm/drive certificate"
    },
    {
      "id": "ON-coverage",
      "pass": false,
      "reason": null
    },
    {
      "id": "glyphs",
      "pass": false,
      "reason": null
    },
    {
      "id": "single-browser",
      "pass": true,
      "reason": null
    },
    {
      "id": "immutable-runtime-source",
      "pass": true,
      "reason": null
    },
    {
      "id": "handoff-evidence-complete",
      "pass": false,
      "reason": "missing/failed box evidence remains a failure"
    }
  ],
  "verdict": {
    "pass": false,
    "status": "FAIL",
    "failures": [
      {
        "id": "world-budget",
        "pass": false,
        "reason": "absolute offline failures or missing rows; exit 1"
      },
      {
        "id": "diag",
        "pass": false,
        "reason": "diag failure/missing completion propagated"
      },
      {
        "id": "session/base_T3_absent",
        "pass": false,
        "reason": "Error: world/solo readiness deadline (600000 ms)\n    at Timeout.<anonymous> (file:///work/repo/tools/qa/gfx/xb5b_accept.mjs:364:105)\n    at listOnTimeout (node:internal/timers:685:17)\n    at process.processTimers (node:internal/timers:618:7)"
      },
      {
        "id": "session/base_T1_absent",
        "pass": false,
        "reason": "boot/pageerror/JS/GLB failure"
      },
      {
        "id": "selected-tests",
        "pass": false,
        "reason": "TEST_SELECT pass=257 fail=1 files=30 ms=365438 skip=14"
      },
      {
        "id": "OFF-coverage",
        "pass": false,
        "reason": "missing or failed measurement"
      },
      {
        "id": "OFF-identity",
        "pass": false,
        "reason": "missing or failed measurement"
      },
      {
        "id": "session/final_T3_street",
        "pass": false,
        "reason": "Error: enabled street factory deadline (600000 ms)\n    at Timeout.<anonymous> (file:///work/repo/tools/qa/gfx/xb5b_accept.mjs:364:105)\n    at listOnTimeout (node:internal/timers:685:17)\n    at process.processTimers (node:internal/timers:618:7)"
      },
      {
        "id": "warm/T3",
        "pass": false,
        "reason": "no ready world; no warm/drive certificate"
      },
      {
        "id": "session/final_T2_street",
        "pass": false,
        "reason": "Error: enabled street factory deadline (600000 ms)\n    at Timeout.<anonymous> (file:///work/repo/tools/qa/gfx/xb5b_accept.mjs:364:105)\n    at listOnTimeout (node:internal/timers:685:17)\n    at process.processTimers (node:internal/timers:618:7)"
      },
      {
        "id": "warm/T2",
        "pass": false,
        "reason": "no ready world; no warm/drive certificate"
      },
      {
        "id": "session/final_T2M_street",
        "pass": false,
        "reason": "Error: enabled street factory deadline (600000 ms)\n    at Timeout.<anonymous> (file:///work/repo/tools/qa/gfx/xb5b_accept.mjs:364:105)\n    at listOnTimeout (node:internal/timers:685:17)\n    at process.processTimers (node:internal/timers:618:7)"
      },
      {
        "id": "warm/T2M",
        "pass": false,
        "reason": "no ready world; no warm/drive certificate"
      },
      {
        "id": "session/final_T1_street",
        "pass": false,
        "reason": "Error: enabled street factory deadline (600000 ms)\n    at Timeout.<anonymous> (file:///work/repo/tools/qa/gfx/xb5b_accept.mjs:364:105)\n    at listOnTimeout (node:internal/timers:685:17)\n    at process.processTimers (node:internal/timers:618:7)"
      },
      {
        "id": "warm/T1",
        "pass": false,
        "reason": "no ready world; no warm/drive certificate"
      },
      {
        "id": "session/final_T0_street",
        "pass": false,
        "reason": "Error: enabled street factory deadline (600000 ms)\n    at Timeout.<anonymous> (file:///work/repo/tools/qa/gfx/xb5b_accept.mjs:364:105)\n    at listOnTimeout (node:internal/timers:685:17)\n    at process.processTimers (node:internal/timers:618:7)"
      },
      {
        "id": "warm/T0",
        "pass": false,
        "reason": "no ready world; no warm/drive certificate"
      },
      {
        "id": "ON-coverage",
        "pass": false,
        "reason": "missing or failed measurement"
      },
      {
        "id": "glyphs",
        "pass": false,
        "reason": "missing or failed measurement"
      },
      {
        "id": "handoff-evidence-complete",
        "pass": false,
        "reason": "missing/failed box evidence remains a failure"
      }
    ]
  },
  "deferredToGateB": [
    {
      "item": "real-GPU frame time/VRAM",
      "status": "DEFERRED"
    },
    {
      "item": "colour/night sign emissive look",
      "status": "DEFERRED"
    },
    {
      "item": "GPU tangle1–3/C2 wire shots",
      "status": "DEFERRED"
    },
    {
      "item": "GPU T3+T1 flag-off identity",
      "status": "DEFERRED"
    },
    {
      "item": "combined gfx2=1 via XB10b+XB2cH",
      "status": "DEFERRED"
    },
    {
      "item": "8 scenes on4060+890M phone",
      "status": "DEFERRED"
    },
    {
      "item": "iPhone bench OLED Care off",
      "status": "DEFERRED"
    },
    {
      "item": "owner review within24h of link",
      "status": "DEFERRED"
    }
  ],
  "downstream": {
    "requires": [
      "STREET_PASS_IDS",
      "runStreetAcceptance",
      "hp.gfx.street.handoff/1"
    ],
    "dependencies": [
      "XB5b",
      "XB2cH"
    ],
    "waitFor": [
      "NOIBO_MERGED XB5b",
      "XB2cH"
    ],
    "instruction": "XB10b must REQUIRES these APIs/schema and wait for both dependencies; XB10b files are untouched."
  },
  "executionProvenance": {
    "cleanSingleVersionReplay": false,
    "assetServing": {
      "policy": "Existing assets/ and assets_lite/ requests use provided assets_lite bytes when present; paths recorded below. Runtime JS/CSS/cameras/conditions are not rewritten.",
      "base": {
        "fallback": [
          "assets/lechan.glb",
          "assets/n2s/N1_body_male.glb",
          "assets_lite/npc4_P1_l0_f0.glb",
          "assets_lite/npc4_P2_l0_f0.glb"
        ],
        "missing": [
          "assets/horizon/land.png"
        ]
      },
      "final": {
        "fallback": [
          "assets_lite/lechan.glb",
          "assets_lite/N1_Nam.glb",
          "assets_lite/npc4_P1_l0_f0.glb",
          "assets_lite/npc4_P2_l0_f0.glb",
          "assets_lite/npc4_P2_l0_f1.glb",
          "assets_lite/npc4_P6_l1_f0.glb",
          "assets_lite/npc4_P3_l2_f0.glb"
        ],
        "missing": [
          "favicon.ico"
        ]
      }
    },
    "softwareConfiguration": {
      "cpuScale": 0.5,
      "onReadyPath": "configureSession(page,{profile,software:true}) requests MSAA=0; also called after screenshots",
      "overrideReturnCaptured": false,
      "scope": "Source-declared software setting; actual configureSession return was not retained. No host pipeline/performance certification."
    },
    "qaSourceStarted": {
      "file": "acceptance/runner-source.txt",
      "sha256": "c776bc1a8c5f53512162ea85795a44ca46d0a97016ad9719ae016b34061674a9",
      "bytes": 65947
    },
    "qaSourceObservedFinal": {
      "file": "acceptance/qa-drive-proof-runner.txt",
      "sha256": "9053501f5428e760a8a502c089f9d4af15a27e8b330b0ad68e8bebe0d30948e0",
      "bytes": 80367
    },
    "candidateSourceSha256": "9053501f5428e760a8a502c089f9d4af15a27e8b330b0ad68e8bebe0d30948e0",
    "adjustments": [
      {
        "candidateSha256": "05e4b8b3ea2a5404fd442ae6c0f88b6ace4f1abe35f5c86c6221acdc55b2453c",
        "observerNames": [
          "attributeLedgerInitInPage",
          "drawAuditInitInPage",
          "identityStateInPage",
          "boot",
          "offPose",
          "streetStateInPage",
          "countVerdict",
          "glyphEvidence",
          "excessOverNoise",
          "visibilityPolicy",
          "buildHandoff",
          "validateHandoff"
        ],
        "offCaptureDeadlineMs": 600000,
        "glyphPhase": "once after this context closes; cached for final phase",
        "sourceCameraChanges": 0,
        "runtimeResponseChanges": 0
      },
      {
        "candidateSha256": "04d2471ecc247450aef5ccb3fcaa50cf673c294ebc454927ac72f60772f96b61",
        "observerNames": [
          "attributeLedgerInitInPage",
          "drawAuditInitInPage",
          "identityStateInPage",
          "boot",
          "offPose",
          "streetStateInPage",
          "countVerdict",
          "glyphEvidence",
          "warmDrive",
          "excessOverNoise",
          "visibilityPolicy",
          "buildHandoff",
          "validateHandoff"
        ],
        "offCaptureDeadlineMs": 600000,
        "glyphPhase": "once after this context closes; cached for final phase",
        "sourceCameraChanges": 0,
        "runtimeResponseChanges": 0
      },
      {
        "candidateSha256": "a7dfd74a381460e22264d0e0854007e3901f9c59d2567eff7751bfe2d03fef3e",
        "observerNames": [
          "attributeLedgerInitInPage",
          "drawAuditInitInPage",
          "identityStateInPage",
          "boot",
          "offPose",
          "streetStateInPage",
          "countVerdict",
          "glyphEvidence",
          "warmDrive",
          "excessOverNoise",
          "visibilityPolicy",
          "buildHandoff",
          "validateHandoff"
        ],
        "offCaptureDeadlineMs": 600000,
        "glyphPhase": "once after this context closes; cached for final phase",
        "sourceCameraChanges": 0,
        "runtimeResponseChanges": 0
      },
      {
        "candidateSha256": "cd40cf8d2d2b91ff92c7e6687e467e5572b7f917f8e64608b45ee16f9e4b380b",
        "observerNames": [
          "allocationAuditInit",
          "countVerdict",
          "warmDrive",
          "buildHandoff",
          "validateHandoff"
        ],
        "offCaptureDeadlineMs": 600000,
        "changes": "program link counter, allocation completeness and measured identity normalization",
        "sourceCameraChanges": 0,
        "runtimeResponseChanges": 0
      },
      {
        "candidateSha256": "464be4cba987cb951f3395bb24ee440ef35e5670051e7722a05116bfed523a8e",
        "observerNames": [
          "offPose",
          "streetStateInPage",
          "countVerdict"
        ],
        "offCaptureDeadlineMs": 600000,
        "changes": "raw linked-program baseline and whole-world allocation budget; legacy caller source-count field is retained alongside street.programBaseline",
        "sourceCameraChanges": 0,
        "runtimeResponseChanges": 0
      },
      {
        "kind": "borrowed selected tests",
        "newBrowserProcesses": 0,
        "allWorldContextsClosedBeforeTests": true,
        "adapter": "/work/evidence/xb5b/borrowed-selector.mjs",
        "sourceCameraChanges": 0,
        "runtimeResponseChanges": 0
      },
      {
        "candidateSha256": "86e789037ba53abaf77626ad21c10bb6770529fa0395279472a3a69bae8f51e0",
        "observerNames": [
          "offPose",
          "streetStateInPage",
          "countVerdict"
        ],
        "offCaptureDeadlineMs": 600000,
        "changes": "requested profile must equal measured window and street-cost profile; raw linked-program baseline retained; all earlier failures preserved",
        "sourceCameraChanges": 0,
        "runtimeResponseChanges": 0
      },
      {
        "candidateSha256": "3795432903c36e07a0e40a4a815ad1fd06142e02eb84b5411191981c2d914433",
        "observerNames": [
          "visibilityPolicy",
          "buildHandoff",
          "streetStateInPage",
          "countVerdict"
        ],
        "offCaptureDeadlineMs": 600000,
        "changes": "missing required-category policy fails closed; handoff API metadata cloned; strict requested-profile/raw-program audit retained",
        "sourceCameraChanges": 0,
        "runtimeResponseChanges": 0
      },
      {
        "candidateSha256": "9053501f5428e760a8a502c089f9d4af15a27e8b330b0ad68e8bebe0d30948e0",
        "observerNames": [
          "visibilityPolicy",
          "buildHandoff",
          "warmDrive",
          "countVerdict"
        ],
        "offCaptureDeadlineMs": 600000,
        "changes": "native 60s drive requires actual horizontal movement; required visibility and raw linked-program guards retained",
        "sourceCameraChanges": 0,
        "runtimeResponseChanges": 0
      }
    ],
    "browser": {
      "file": "acceptance/browser-process.json",
      "sha256": "9c33a08877589c639f218bc8d5732f9d27e7df64a3ab48c979411b3d698322fd",
      "bytes": 124
    },
    "processAudit": {
      "file": "browser-process-audit.jsonl",
      "sha256": "ffbb91e56fe1ccb84bfd888d393706ea3922ec1991d8b364132e4c22a09cb8c2",
      "bytes": 3146
    },
    "diag": {
      "file": "acceptance/diag-result.json",
      "sha256": "95efcc403c8304faa0cd83786dee85654c67d16b60f6879f7b7c72290a68ec58",
      "bytes": 2363
    },
    "selectedTests": {
      "file": "acceptance/selector-result.json",
      "sha256": "faf5e8d3aecb33aa0d4b1ce2405554d7d5ffc37fc16cecf5abdb42a1e6b35dec",
      "bytes": 7945
    }
  }
}
```
