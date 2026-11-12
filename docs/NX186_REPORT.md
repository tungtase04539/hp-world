# NX186 — Mac ring environment allocation and stream evidence

**STATUS: NO-GO.** T1 never exposed `window.__hp.renderer` within the original 600-second startup wait. It has zero environment frames, an unverified GPU string and no allocation inventory. The converter refused that evidence. T3, T2, T2M and T0 each have 24 actual Metal frames and ten paired ring/legacy streams, with named allocation lower bounds. No profile was dropped or extrapolated.

Source and pinned base: `fcda5958a0339f545bb479ca005f992996956adc`. Branch: `mac/NX186`. Tool SHA-256: `77cd6d3f0bc5f727ac0f1ee168646af9b281252ce6e26a7460bdf7534d15b930`. Native arm64 macOS. Device label: **Apple M5 Ultra (Mac Studio), not phone, not laptop**. The four captured profiles report actual GPU string `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. T1's renderer/device labels identify the requested target; its `gpu:unverified`, `complete:false` and errors explicitly deny a measured hardware row.

GO would apply only to the tool and honest Mac rows, never to ring fit, XH3, Gate C or R1. This delivery is NO-GO because the mandatory five-profile Metal/24-frame capture is incomplete. Existing selected-test failures are not the reason for NO-GO.

## Inputs, scope and admission

- Archive SHA-256: `90a15616b8f4d1167b47008a950e5480a8adc09ccf6cdee317a6ecd28ce56a90`.
- CSV: 91,889,960 bytes; SHA-256 `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`.
- A0 verified the sidecar/hash within the first minute, rejected absolute/traversing/link/special archive members, listed all three members and extracted only under `$OUT/NX186-in`. Evidence: `input_verification.json`.
- All scratch, licensed data, partitions, checkpoints, inventories and screenshots remain under `/Users/macstudio/hp-world-work/jobs-out/NX186` (`$OUT`). The 21,680-byte committed JSON contains cell keys and measurements, without licensed records or camera coordinates.
- The only repository changes are the four WRITE_SET files. The original scaler, probe, budget, runtime, ring data and committed XB8c1 ledger are unchanged. No push, deployment, release, install or child agent was used.
- All 11 source REQUIRES expressions match (`contract_gate.json`); the new module is absent on the pinned base. Historical merge markers are unavailable in this snapshot Git log (`dependency_markers.json`); trusted dispatch admission owns those log checks. No markers were synthesized.

## Implementation and allocation method

The import-safe module exports `RING_ENV_MAC_SCHEMA`, `runRingEnvProbe` and `toLedgerProfiles`. CPU `runScale` uses `probes:false`, ten sample cells, owned `scaleDir`/output, three workers and 768 MiB worker heaps. No browser or GPU lease exists during this stage. All workers joined. CPU scale took 44.988 seconds.

The scoped Darwin adapter wraps the shared default fs export. Only literal `statfsSync('/work')` redirects to the owned scale directory, and only literal `readFileSync('/sys/fs/cgroup/memory.current')` returns `String(process.memoryUsage().rss)`. Other paths pass through. It restores both functions in `finally`, including on a throw, before GPU startup. Resource evidence is exactly `darwin-adapter: cgroup=process RSS`. Workers share process RSS. The statfs used-block projection counts allocated blocks in the owned directory without following symlinks; this preserves the unchanged 2.25 GiB job bound without charging the shared APFS volume to this job. Raw Linux-named resource fields represent process RSS/owned blocks here, never cgroup/tmpfs values.

The GPU stage acquired one lease through `tools/qa/gpulock.mjs`, then launched one Chrome with `gpuChromeArgs()` and `--use-angle=metal`. The existing `runRingProbe` borrowed this browser, the saved partition/checkpoints, ring cost cells and ringData, with `workersJoined:true`. It kept the original six views × four frames and ten paired ring/legacy samples. Card bake was explicitly skipped (`inputs:[]`, `selectedKeys:[]`). The browser closed, lease released and browser temporary directory is empty (`gpu_cleanup.json`). Run: `2026-11-12T02:41:57.387Z` to `2026-11-12T02:58:30.688Z`, 993.301 seconds total.

This sparse worktree lacks some startup GLB assets. A bounded local route fallback reads only absent `/assets/` or `/assets_lite/` objects from the existing pinned Git commit `0120be106238e95d8db230ce960061a1defa15ec`, verifies Git object hashes and caches under `$OUT/run/assets-cache`. It preserves present files and the original logged FULL-to-LITE behavior, handles existing GLB part sizes and rejects traversal. No downloads or source asset changes. The run served 197 pinned blob entries, 0 missing; inventory SHA-256 `250568260367a2a1af66903c53704d287d622b5a1ee39f0518ed0e09bfa2c774`.

The startup gate adapter permits original rendering only until the same original startup-ready predicate succeeds, then restores the closed gate before measurement; tests cover restoration on errors. T1 failed the earlier original renderer-existence wait, before that adapter could run. Both hardware attempts with the offline assets reproduced the same T1 failure. No runtime fix was made after the feature cutoff.

The allocation pass observes two checked seams in the served Three module; repository library sources remain unchanged. It tracks all observed live targets, including private PMREM cubeUV/ping-pong storage, and deduplicates geometry BufferAttributes, actual WebGL textures and renderbuffers. It reads compiled material uniforms, queries private depth/stencil format/dimensions/sample count, includes shared scene/post/shadow targets conservatively, and takes the highest simultaneously resident view rather than a union across views. All six view inventories must be complete before `allocationComplete:true`. Unknowns stay named lower bounds. Logical bytes exclude driver alignment/overhead; D24 is charged four bytes.

## Measurements — Apple M5, not phone, not laptop

Environment p95 is the p95 of synchronized water + sky + HLOD totals. Allocation values below are lower bounds, never completed totals. Stream timings are local HTTP/decode/build/publish CPU timings and exclude GPU upload/material compilation; they are not GPU timer queries. T1 stream samples are retained raw, but its entire ledger conversion was refused because the profile GPU was unverified.

| Profile | TIER | Frames | Env calls p95 | Env tris p95 | Allocated bytes | allocationComplete | Stream ring/legacy count | Ring p95 ms | Legacy p95 ms |
| --- | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | ---: |
| T3 | 3 | 24 | 22 | 1773459 | 414133074 (lower bound) | false | 10 / 10 | 206.700 | 87.700 |
| T2 | 2 | 24 | 22 | 1773459 | 303958994 (lower bound) | false | 10 / 10 | 205.900 | 87.400 |
| T2M | 1 | 24 | 15 | 449971 | 82803794 (lower bound) | false | 10 / 10 | 201.800 | 90.400 |
| T1 | 1 | 0 | N/A | N/A | N/A (not captured) | false | 10 / 10 | 200.200 | 87.700 |
| T0 | 0 | 24 | 8 | 287662 | 51034941 (lower bound) | false | 10 / 10 | 192.500 | 88.800 |

Every profile's named errors:

- `T3`: `environment allocation missing: water:texture not uploaded: b11007ad-35dd-4cb1-831a-0e60a76800d3`.
- `T2`: `environment allocation missing: water:texture not uploaded: 535c20d6-d896-4e7d-8f35-00724f1c15a4`.
- `T2M`: `environment allocation missing: water:texture not uploaded: d4c5eb9e-bd26-42bf-bc6e-32bb4c8bfc1b`.
- `T1`: `environment probe incomplete: page.waitForFunction: Timeout 600000ms exceeded.`; `environment allocation missing: six allocation views: 0/6`; `ledger conversion refused: Apple ANGLE Metal renderer required`.
- `T0`: `environment allocation missing: water:texture not uploaded: 7452d954-9bc0-4393-ab9f-b22b5796186a`.

Renderer info, per-view inventory and exact streams are retained in `run/ring_env_mac.json`, `run/allocations/` and `run/probe/probe.json`. The committed summary is byte-identical to `run/ring_env_mac.json`. T1's internal zero bytes/zero budget p95 are failure sentinels, not measurements.

## Ledger copy and budget CLI

`run/ledger_mac.json` is a copy of `docs/gfx/xb8c1_ledger.json` with only each selected profile's environment and stream replaced. A comparison restores those two fields and proves every other field equals the original. `run/derive_rows_mac.json` preserves all numeric `deriveRows` outputs, labels the requested Apple target and splits `source.errors` into `mac` and `inherited`. All five `fits` values remain false.

Mac errors are explicit:

- `T3`: `environment allocation is a lower bound or unverified`; `environment allocation missing: water:texture not uploaded: b11007ad-35dd-4cb1-831a-0e60a76800d3`.
- `T2`: `environment allocation is a lower bound or unverified`; `environment allocation missing: water:texture not uploaded: 535c20d6-d896-4e7d-8f35-00724f1c15a4`.
- `T2M`: `environment allocation is a lower bound or unverified`; `environment allocation missing: water:texture not uploaded: d4c5eb9e-bd26-42bf-bc6e-32bb4c8bfc1b`.
- `T1`: `missing synchronized environment frames`; `incomplete environment probe`; `environment allocation is a lower bound or unverified`; `missing environment allocated bytes`; `ten paired ring/legacy cells required`; `environment probe incomplete: page.waitForFunction: Timeout 600000ms exceeded.`; `environment allocation missing: six allocation views: 0/6`; `ledger conversion refused: Apple ANGLE Metal renderer required`.
- `T0`: `environment allocation is a lower bound or unverified`; `environment allocation missing: water:texture not uploaded: 7452d954-9bc0-4393-ab9f-b22b5796186a`.

Inherited errors are five stale fingerprints (`sources`, `geometry`, `upstream`, `environment`, `lod`), the literal `RING_BUDGET` mismatch and incomplete whole-ring evidence on every row. Coverage/per-cell/card evidence remains inherited sample evidence; this run adds no whole-ring claim. The CLI exit is **1**, with both inherited errors and the Mac failures above; it is not described as inherited-only. T1's raw ten paired streams are intentionally absent from the refused ledger placeholder. The readonly CLI's `CPU SwiftShader; XH3 and Gate C required` provisional string is inherited budget text, not a description of these GPU captures. The separate Mac derived output uses the Apple label.

Exact command:

```sh
dl 300 node tools/gfx/ring_budget.mjs --check --ledger "$OUT/run/ledger_mac.json" > "$OUT/ring_budget_mac.json"
echo "exit=$?" > "$OUT/ring_budget_mac.exit"
```

Verbatim retained stdout:

```json
{
  "ok": false,
  "errors": [
    "stale fingerprint: sources",
    "stale fingerprint: geometry",
    "stale fingerprint: upstream",
    "stale fingerprint: environment",
    "stale fingerprint: lod",
    "T3: environment allocation is a lower bound or unverified",
    "T3: incomplete whole-ring evidence",
    "T2: environment allocation is a lower bound or unverified",
    "T2: incomplete whole-ring evidence",
    "T2M: environment allocation is a lower bound or unverified",
    "T2M: incomplete whole-ring evidence",
    "T1: missing synchronized environment frames",
    "T1: incomplete environment probe",
    "T1: environment allocation is a lower bound or unverified",
    "T1: missing environment allocated bytes",
    "T1: ten paired ring/legacy cells required",
    "T1: incomplete whole-ring evidence",
    "T0: environment allocation is a lower bound or unverified",
    "T0: incomplete whole-ring evidence",
    "literal RING_BUDGET does not reproduce ledger"
  ],
  "rows": {
    "T3": {
      "residentCells": 0,
      "calls": 43,
      "tris": -1173459,
      "residentMiB": -241.34807624816892,
      "streamInMsPerCell": 206.69999998807907,
      "needCells": 12,
      "fits": false,
      "source": {
        "schema": "hp.gfx.ring-budget/1",
        "profile": "T3",
        "shareProfile": "T3",
        "tier": 3,
        "provisional": "CPU SwiftShader; XH3 and Gate C required",
        "units": {
          "calls": "draw calls remaining",
          "tris": "triangles remaining",
          "residentMiB": "MiB remaining",
          "streamInMsPerCell": "CPU ms per paired decode/build/publish"
        },
        "environmentP95": {
          "calls": 22,
          "tris": 1773459
        },
        "perCell": {
          "calls": 5,
          "tris": 8055,
          "geometryBytes": 2988370
        },
        "sharedCardBytes": 1153706304,
        "fallbackCardBytes": 458752,
        "memoryBytes": 1153706304,
        "memoryPass": false,
        "pairedLegacyP95Ms": 87.69999998807907,
        "streamPass": false,
        "deficitCells": 12,
        "errors": [
          "environment allocation is a lower bound or unverified",
          "incomplete whole-ring evidence"
        ]
      }
    },
    "T2": {
      "residentCells": 0,
      "calls": 28,
      "tris": -1373459,
      "residentMiB": -187.47788581848144,
      "streamInMsPerCell": 205.90000000596046,
      "needCells": 9,
      "fits": false,
      "source": {
        "schema": "hp.gfx.ring-budget/1",
        "profile": "T2",
        "shareProfile": "T2",
        "tier": 2,
        "provisional": "CPU SwiftShader; XH3 and Gate C required",
        "units": {
          "calls": "draw calls remaining",
          "tris": "triangles remaining",
          "residentMiB": "MiB remaining",
          "streamInMsPerCell": "CPU ms per paired decode/build/publish"
        },
        "environmentP95": {
          "calls": 22,
          "tris": 1773459
        },
        "perCell": {
          "calls": 5,
          "tris": 8055,
          "geometryBytes": 2988370
        },
        "sharedCardBytes": 1153706304,
        "fallbackCardBytes": 458752,
        "memoryBytes": 1153706304,
        "memoryPass": false,
        "pairedLegacyP95Ms": 87.39999997615814,
        "streamPass": false,
        "deficitCells": 9,
        "errors": [
          "environment allocation is a lower bound or unverified",
          "incomplete whole-ring evidence"
        ]
      }
    },
    "T2M": {
      "residentCells": 0,
      "calls": 11,
      "tris": -269971,
      "residentMiB": -33.967851638793945,
      "streamInMsPerCell": 201.80000001192093,
      "needCells": 7,
      "fits": false,
      "source": {
        "schema": "hp.gfx.ring-budget/1",
        "profile": "T2M",
        "shareProfile": "T2M",
        "tier": 1,
        "provisional": "CPU SwiftShader; XH3 and Gate C required",
        "units": {
          "calls": "draw calls remaining",
          "tris": "triangles remaining",
          "residentMiB": "MiB remaining",
          "streamInMsPerCell": "CPU ms per paired decode/build/publish"
        },
        "environmentP95": {
          "calls": 15,
          "tris": 449971
        },
        "perCell": {
          "calls": 4,
          "tris": 7938,
          "geometryBytes": 2928732
        },
        "sharedCardBytes": 289549632,
        "fallbackCardBytes": 458752,
        "memoryBytes": 289549632,
        "memoryPass": false,
        "pairedLegacyP95Ms": 90.40000000596046,
        "streamPass": false,
        "deficitCells": 7,
        "errors": [
          "environment allocation is a lower bound or unverified",
          "incomplete whole-ring evidence"
        ]
      }
    },
    "T1": {
      "residentCells": 0,
      "calls": 18,
      "tris": 100000,
      "residentMiB": 30,
      "streamInMsPerCell": 0,
      "needCells": 6,
      "fits": false,
      "source": {
        "schema": "hp.gfx.ring-budget/1",
        "profile": "T1",
        "shareProfile": "T1",
        "tier": 1,
        "provisional": "CPU SwiftShader; XH3 and Gate C required",
        "units": {
          "calls": "draw calls remaining",
          "tris": "triangles remaining",
          "residentMiB": "MiB remaining",
          "streamInMsPerCell": "CPU ms per paired decode/build/publish"
        },
        "environmentP95": {
          "calls": 0,
          "tris": 0
        },
        "perCell": {
          "calls": 4,
          "tris": 7938,
          "geometryBytes": 2928732
        },
        "sharedCardBytes": 73510464,
        "fallbackCardBytes": 458752,
        "memoryBytes": 73510464,
        "memoryPass": false,
        "pairedLegacyP95Ms": 0,
        "streamPass": false,
        "deficitCells": 6,
        "errors": [
          "missing synchronized environment frames",
          "incomplete environment probe",
          "environment allocation is a lower bound or unverified",
          "missing environment allocated bytes",
          "ten paired ring/legacy cells required",
          "incomplete whole-ring evidence"
        ]
      }
    },
    "T0": {
      "residentCells": 0,
      "calls": 4,
      "tris": -247662,
      "residentMiB": -28.6707124710083,
      "streamInMsPerCell": 192.5,
      "needCells": 4,
      "fits": false,
      "source": {
        "schema": "hp.gfx.ring-budget/1",
        "profile": "T0",
        "shareProfile": "T1",
        "tier": 0,
        "provisional": "CPU SwiftShader; XH3 and Gate C required",
        "units": {
          "calls": "draw calls remaining",
          "tris": "triangles remaining",
          "residentMiB": "MiB remaining",
          "streamInMsPerCell": "CPU ms per paired decode/build/publish"
        },
        "environmentP95": {
          "calls": 8,
          "tris": 287662
        },
        "perCell": {
          "calls": 1,
          "tris": 7883,
          "geometryBytes": 2867124
        },
        "sharedCardBytes": 73510464,
        "fallbackCardBytes": 458752,
        "memoryBytes": 73510464,
        "memoryPass": false,
        "pairedLegacyP95Ms": 88.7999999821186,
        "streamPass": false,
        "deficitCells": 4,
        "errors": [
          "environment allocation is a lower bound or unverified",
          "incomplete whole-ring evidence"
        ]
      }
    }
  },
  "allFit": false
}
```

Verbatim retained exit file:

```text
exit=1
```

## Validation commands and exits

`BASE` was captured before edits as the pinned SHA above. Commands use `dl(){ s=$1; shift; perl -e 'alarm shift; exec @ARGV' "$s" "$@"; }` and owned `$OUT`. No full suite ran.

| Command / evidence | Exit / result |
| --- | --- |
| A0 sidecar, archive safety/list/extract, CSV hash (`input_verification.json`); final read-only `dl 30 python3 "$OUT/input_recheck.py"` (`input_final_audit.json`) | 0; both hashes match |
| `dl 600 node --test --test-concurrency=1 tests/qa/nx186_ring_env_probe.test.mjs`, before module (`base-red.log`) | 1; `ERR_MODULE_NOT_FOUND` |
| Same latest 13-case regression with module absent, confirmed absent on pinned base (`base-red-latest.log`) | 1; `ERR_MODULE_NOT_FOUND` |
| Same final CPU regression (`unit-final.log`, `unit-final.exit`) | 0; 13 pass, 0 fail |
| `dl 5400 node --max-old-space-size=2048 tools/qa/mac/ring_env_probe.mjs --input "$OUT/NX186-in/R0-ov" --out "$OUT/run" --profiles T3,T2,T2M,T1,T0 --sample-cells 10` (`gpu-run.log`) | 1; T1 renderer startup timeout / conversion refused |
| Budget command above (`ring_budget_mac.json`, `.exit`) | 1; exact output above |
| `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --json --no-cache` (`selection-final.json`) | 0; `full:false`, 42/1414 files |
| `dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache` (`selector-run.log`) | 1; first literal result below |
| Same selector on final code (`selector-final.log`) | 1 |
| `node "$OUT/audit_nx186.mjs"` (`deliverable_audit.json`) | 1; required T1 hardware evidence missing; Provides/source/input/scope/copy/privacy and other four profiles pass |
| `dl 60 node "$OUT/brand_check.mjs"`; `git diff --stat "$BASE"`; `git diff --check "$BASE"` (`brand_scan.json`, `scope_final.json`) | 0; only required Apple calibration references; exact four-file scope |

The 13 CPU cases cover real `deriveRows` shape checks; six × four frames; profile/tier; ten + ten streams; unique allocation identities; closure uniforms; PMREM; all six private cube depth faces; stencil/MSAA; missing/unknown values; non-finite values; non-Metal and absent-lease rejection; subset labeling; failed rows; local pinned-asset routing; startup gate restoration; both Darwin paths/restoration; and CLI help/bad args. They start no browser or lease.

First complete selector literal:

```text
TEST_SELECT pass=435 fail=21 files=42 ms=1132327 skip=10
```

Final code selector completed with the literal result below (`selector-final.log`, `selector-final.exit`). All 13 NX186 cases passed. The 19 failures are a subset of the 21 case names/messages/counts reproduced identically on the pinned base; all eight original failure files are unchanged. Both native renderer cases now pass (`selector_final_comparison.json`).

```text
TEST_SELECT pass=440 fail=19 files=42 ms=697875 skip=10
```

All 21 first-run failures across eight unchanged test files reproduce identically on clean pinned-base bytes, including names/messages/counts (`base_comparison.json`, individual `base-compare/` logs). The isolated comparison had 51 pass / 21 fail on both current and base. These are **base/env** and do not alone affect GO/NO-GO:

| base/env file | Current pass/fail | Base pass/fail |
| --- | ---: | ---: |
| `tests/e10_hermetic_census.test.mjs` | 2/1 | 2/1 |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4 | 2/4 |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 2/5 | 2/5 |
| `tests/pages/build_pages.test.mjs` | 32/2 | 32/2 |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 0/2 | 0/2 |
| `tests/v2/i1e_activation.test.mjs` | 10/1 | 10/1 |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2 | 1/2 |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4 | 2/4 |

Census/release checks are inherited failures. NX86/NX87/NX07/NX75 require Linux process supervision; I1e cleanup reads `/proc`; the native UI fixture encountered the same GPU lease timeout in the paired control. Failed interval fixtures were stopped only after matching owned PID, parent, start identity and exact fixture command, leaving assertions unchanged (`selector_fixture_cleanup.json`, `comparison_fixture_cleanup_final.json`, `comparison_fixture_cleanup_base.json`; final selector cleanup is separately retained).

Earlier bounded attempts are retained: `attempt-lock-timeout/` (60-second lease timeout, zero browsers, exit 1), `attempt-lock-timeout-20m/` (20-minute lease timeout, zero browsers, exit 1), `attempt-sparse-assets/` (missing worktree GLBs, interrupted after diagnosis, exit 130; owned browser/lease cleaned), and `attempt-startup-gate/` (four Metal profiles, T1 timeout, exit 1). These used the A2 CLI with the corresponding owned output directory and then-current source, retained in the attempt metadata; each has a matching log/exit artifact. The paired current/base test argv and exits are retained per file in `base_comparison.json`. Failed profiles were never replaced with software numbers.

All four Provides expressions and callable exports pass. Final JSON is below 64 KiB; committed data contains no licensed rows/coordinates beyond cell keys. The final scope/brand checks and mandatory task-by-task review are retained at `$OUT/brand_scan.json`, `$OUT/scope_final.json`, `$OUT/self_review.md`. Required Apple calibration references are the only raw brand matches; they are explicitly required hardware labels, not product-world text.

## Remaining gates

T1 needs a successful renderer startup and its own 24 Metal environment frames plus allocation inventory. The four captured profiles still have one named unuploaded water texture each, so complete allocation is unproven. No phone/laptop XH3 measurements, Gate C approval, R1 approval or whole-ring fit are claimed. Gate B chain files and ready tokens were untouched. Feature work stopped at T+140; remaining work was validation/reporting/commit.

## NX186 (2026-11-12)

- Trên Darwin, đường tài nguyên Linux của ring_scale cần adapter có phạm vi và khôi phục trong finally. RSS của process gồm worker thread; số block của thư mục scratch không phải mức dùng toàn bộ APFS, cgroup hay tmpfs.
- Kiểm kê môi trường phải theo identity cấp phát, đọc cả uniform do onBeforeCompile giữ trong renderer properties, PMREM cubeUV/ping-pong và sáu depth attachment của cube. Mục chưa lộ hoặc chưa định cỡ phải có tên và giữ allocationComplete=false.
- p95 môi trường là p95 của tổng water/sky/HLOD trong cùng 24 khung. Stream local đo transport/decode/build/publish, không bao gồm upload/compile GPU. Số Apple M5 không thay bằng chứng điện thoại/laptop và không mở XH3, Gate C hay R1.
- Nếu profile chưa tạo renderer, giữ hàng thất bại và từ chối chuyển ledger; không lấy GPU/profile khác để điền. Blob asset còn trong Git local có thể phục vụ qua adapter chỉ đọc, có pin và kiểm hash, không tải mạng hoặc ghi vào source.

STATUS: NO-GO: T1 has no verified Metal renderer, 24 environment frames or allocation inventory
