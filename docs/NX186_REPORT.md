# NX186F — Mac ring environment allocation and stream timing

STATUS assessment: GO for the probe and five usable Mac measurement rows. This does not certify budget fit, XH3, Gate C or R1. Every derived `fits` value remains false.

Source/base captured before edits: `f5f3c337d84147808b189f8f8b3ce69eb7d7c8b0`; branch `mac/NX186F`. All base comparisons use this pinned commit. Probe SHA-256 at capture: `437956ddc6b81edf63bcb4f749349ed4c212e6a4051108f20971e3e49a39e78c`. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NX186F`.

## Input and execution

The attachment and its supplied sidecar were verified, every archive member was listed and checked for absolute paths, traversal, links and non-regular payloads, then extracted only under `$OUT/NX186-in`. No licensed rows were copied into the checkout or committed. `input_verification.json` retains the safety checks, member list and hashes.

- Archive SHA-256: `90a15616b8f4d1167b47008a950e5480a8adc09ccf6cdee317a6ecd28ce56a90`.
- CSV SHA-256: `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`; 91,889,960 bytes. `runScale` independently verified the input manifest/source and R0b pin.
- Final capture: `2026-11-12T04:03:48.517Z` to `2026-11-12T04:08:16.834Z`; CPU scale 43.402 s, GPU/browser probe 224.296 s, total 268.317 s.

The CPU stage calls the unchanged `runScale` with ten sample cells, `probes:false`, owned output/scratch, exactly three workers and 768 MiB worker heaps. All workers joined before GPU acquisition. The scoped shared-fs Darwin adapter maps only the two specified Linux resource paths and restores both functions in `finally`, including throws. Resource evidence is `darwin-adapter: cgroup=process RSS`; peak process RSS was 2264726232 bytes. The owned-directory block projection measured 466309120 bytes. Neither is described as cgroup or whole-volume tmpfs usage.

The GPU stage acquired one `tools/qa/gpulock.mjs` lease and launched one Chrome using `gpuChromeArgs()` with `--use-angle=metal`. `runRingProbe` borrowed that browser, the saved partition/checkpoints, ring cells and ringData with `workersJoined:true`. Card bake was reported skipped with `inputs:[]` and `selectedKeys:[]`. The browser closed, the lease was released, and its owned temporary directory has zero entries (`deliverable_audit.json`).

GPU string in every profile and `systems.gpu`: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Every row carries `device:'Apple M5 Ultra (Mac Studio), not phone, not laptop'` and `renderer:'ANGLE Metal'`. No software renderer or GPU fallback supplied a row.

The existing read-only sparse-asset adapter used immutable local Git pin `0120be106238e95d8db230ce960061a1defa15ec`, verified each blob object hash, preserved existing files/FULL-to-LITE behavior and served exact GLB parts. It served 197 entries with 0 missing. Manifest SHA-256: `250568260367a2a1af66903c53704d287d622b5a1ee39f0518ed0e09bfa2c774`. Cache and manifest remain under `run/assets-cache`; no download/install occurred.

## F1 — T1 startup cause and diagnostics

The first instrumented run retained the original 600-second T1 timeout in `attempt-startup-diagnostics/probe/T1-startup.json`, including all console/page/request/GLB-status arrays and last `window.__hp` keys. They contain zero console errors, page errors, failed requests and GLB loads, with empty hp keys. The other profiles were retained in that failed attempt; none was substituted into T1.

The blocker was the probe's unmarked deliberate navigations through one reused page. Production `boot_session.js` counts recent unfinished starts, and `bootguard.js` stops loading the game after the third interrupted boot. T1 is fourth in this batch. The CPU control reproduces that exact fourth-profile guard, then verifies five navigations using the exported production navigation-intent key, preserving unrelated storage. The probe now marks each same-origin QA navigation and records `run/probe/navigations.json`. The readiness adapter also recognizes the actual connected div `bootLoopDialog`; its inherited `.open` check did not match this element. The timeout was not increased.

The next diagnostic batch captured T1's own 24 Metal frames with no console/page errors (`attempt-npot-diagnostics/probe/T1-startup.json`, `probe.json`). The final batch independently recaptured all five profiles. Final `run/probe/T1-startup.json` includes the published renderer keys, GPU/profile/tier and successful GLB statuses. The historical `fabric_mat` duplicate-declaration error was not observed. No `js/**` shader/material change or deferred runtime fix was needed.

## F2 — complete allocation inventory

The missing texture was the unnamed Three DataTexture at `water.material:XB4H.rain.lightgrid.uniforms.uRoof.value` (`weather_rain` on T0), the 9×9 RGBA8 rain roof mask from `js/weatherfx.js`. Clear weather leaves its version zero, so `renderer.initTexture` alone skips upload. Before inventory the probe marks this existing version-zero texture `needsUpdate`, invokes `initTexture`, verifies its actual WebGLTexture and records its GL storage. The allocation is 324 bytes per profile, with name, uniform, UUID and upload result in `run/allocations/*_allocation.json`. There is no permanent exclusion or estimated replacement.

The observer records original texture storage calls against bound WebGL objects without changing native arguments. Three passed `13.1357092861044` mip levels for the 4500×2750 HLOD ground map; WebIDL converts this GLsizei argument to integer 13. The observer now records the effective integer storage dimensions/levels. The initial conservative refusal and exact raw descriptor remain in `attempt-npot-diagnostics/`; `regression-npot-red.log` proves the issue before its fix.

The inventory retains geometry buffers, compiled closure uniforms, every live observed target, PMREM cubeUV and ping-pong, all six cube depth faces, depth/stencil and MSAA attachments, deduplicated by allocation identity. Shared scene/post/shadow targets are charged conservatively. Private renderbuffer format/dimensions/sample counts are queried. All six view inventories must be complete; the exported total is the largest simultaneously resident view, not a union across views. Logical bytes exclude driver alignment/overhead. Unknown/unexposed items remain named and incomplete; all final profiles have no such items.

## Measurements — Apple M5, not phone, not laptop

Environment p95 is calculated from synchronized water + sky + HLOD totals over six views × four frames. Stream p95 measures local HTTP/decode/build/publish CPU work and excludes GPU upload/material compilation; it is not a GPU timer query or phone/laptop performance claim.

| Profile | TIER | Frames | Env calls p95 | Env tris p95 | Allocated bytes | allocationComplete / missing | Stream ring / legacy count | Ring p95 ms | Legacy p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: |
| T3 | 3 | 24 | 22 | 1773459 | 414133398 | true / none | 10 / 10 | 214.600 | 90.100 |
| T2 | 2 | 24 | 22 | 1773459 | 303959318 | true / none | 10 / 10 | 208.800 | 90.000 |
| T2M | 1 | 24 | 15 | 449971 | 82804118 | true / none | 10 / 10 | 193.900 | 90.400 |
| T1 | 1 | 24 | 15 | 449971 | 66289050 | true / none | 10 / 10 | 200.500 | 91.000 |
| T0 | 0 | 24 | 8 | 287662 | 51035265 | true / none | 10 / 10 | 202.900 | 90.900 |

Each profile has empty capture errors and empty `source.errors.mac`. Renderer info, all 30 allocation inventories, original frame/stream samples and startup/request diagnostics remain under `run/`. The committed `docs/gfx/ring_env_mac.json` is byte-identical to `run/ring_env_mac.json`, 23528 bytes, schema `hp.gfx.ring-env-mac/1`, with source/input pins and ten sample cell keys. It contains no licensed rows or coordinates beyond cell keys. The four Provides expressions and callable behavior pass (`deliverable_audit.json`); NX207 can consume all five rows.

## F3 — ledger copy, inherited errors and exact CLI result

Only environment and stream fields were replaced in `$OUT/run/ledger_mac.json`; restoring those two fields proves every other field equals the committed ledger. `ring_budget.mjs`, `js/gfx/budget.js` and `docs/gfx/xb8c1_ledger.json` are unchanged. `run/derive_rows_mac.json` preserves the numeric derivation, labels the Apple target and splits `source.errors` into `mac:[]` and inherited errors on every profile.

The budget CLI exits **1 for inherited errors only**: five stale fingerprint groups (`sources`, `geometry`, `upstream`, `environment`, `lod`), five incomplete whole-ring evidence diagnostics and the literal `RING_BUDGET` mismatch. Coverage, per-cell and card evidence remain inherited; this ten-cell measurement does not establish whole-ring coverage or fit. The unchanged CLI's provisional CPU-renderer text below is inherited source text, not a description of this Metal capture.

Exact command:

```sh
dl 300 node tools/gfx/ring_budget.mjs --check --ledger "$OUT/run/ledger_mac.json" > "$OUT/ring_budget_mac.json"
echo "exit=$?" > "$OUT/ring_budget_mac.exit"
```

Verbatim stdout (`ring_budget_mac.json`):

```json
{
  "ok": false,
  "errors": [
    "stale fingerprint: sources",
    "stale fingerprint: geometry",
    "stale fingerprint: upstream",
    "stale fingerprint: environment",
    "stale fingerprint: lod",
    "T3: incomplete whole-ring evidence",
    "T2: incomplete whole-ring evidence",
    "T2M: incomplete whole-ring evidence",
    "T1: incomplete whole-ring evidence",
    "T0: incomplete whole-ring evidence",
    "literal RING_BUDGET does not reproduce ledger"
  ],
  "rows": {
    "T3": {
      "residentCells": 0,
      "calls": 43,
      "tris": -1173459,
      "residentMiB": -241.34838523864744,
      "streamInMsPerCell": 214.59999999403954,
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
        "pairedLegacyP95Ms": 90.09999999403954,
        "streamPass": false,
        "deficitCells": 12,
        "errors": [
          "incomplete whole-ring evidence"
        ]
      }
    },
    "T2": {
      "residentCells": 0,
      "calls": 28,
      "tris": -1373459,
      "residentMiB": -187.47819480895996,
      "streamInMsPerCell": 208.80000001192093,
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
        "pairedLegacyP95Ms": 90,
        "streamPass": false,
        "deficitCells": 9,
        "errors": [
          "incomplete whole-ring evidence"
        ]
      }
    },
    "T2M": {
      "residentCells": 0,
      "calls": 11,
      "tris": -269971,
      "residentMiB": -33.96816062927246,
      "streamInMsPerCell": 193.90000000596046,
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
        "pairedLegacyP95Ms": 90.39999997615814,
        "streamPass": false,
        "deficitCells": 7,
        "errors": [
          "incomplete whole-ring evidence"
        ]
      }
    },
    "T1": {
      "residentCells": 0,
      "calls": 3,
      "tris": -349971,
      "residentMiB": -33.21816444396973,
      "streamInMsPerCell": 200.5,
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
          "calls": 15,
          "tris": 449971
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
        "pairedLegacyP95Ms": 91,
        "streamPass": false,
        "deficitCells": 6,
        "errors": [
          "incomplete whole-ring evidence"
        ]
      }
    },
    "T0": {
      "residentCells": 0,
      "calls": 4,
      "tris": -247662,
      "residentMiB": -28.671021461486816,
      "streamInMsPerCell": 202.90000000596046,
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
        "pairedLegacyP95Ms": 90.90000000596046,
        "streamPass": false,
        "deficitCells": 4,
        "errors": [
          "incomplete whole-ring evidence"
        ]
      }
    }
  },
  "allFit": false
}
```

Verbatim exit file:

```text
exit=1
```

## Validation and selected-test controls

Commands used the owned `$OUT=/Users/macstudio/hp-world-work/jobs-out/NX186F`, `$INPUT=$OUT/NX186-in`, pinned `$BASE=f5f3c337d84147808b189f8f8b3ce69eb7d7c8b0`, pipefail, and `dl(){ s=$1; shift; perl -e 'alarm shift; exec @ARGV' "$s" "$@"; }`. No full suite ran.

| Command / evidence | Exit / result |
| --- | --- |
| A0: `dl 60 python3 -` archive/sidecar/hash/safety extraction (`input_verification.json`) | 0; both pins match |
| New test file against the pinned-base module, `dl 600 node --test --test-concurrency=1 tests/qa/nx186_ring_env_probe.test.mjs` (`regression-final-on-base.log`, `.exit`, `regression-base-control.json`) | 1; original 13 pass, 7 added cases fail |
| Same final CPU command (`unit-final.log`, `.exit`) | 0; 20 pass, 0 fail, no browser/GPU |
| `dl 5400 node --max-old-space-size=2048 tools/qa/mac/ring_env_probe.mjs --input "$INPUT/R0-ov" --out "$OUT/run" --profiles T3,T2,T2M,T1,T0 --sample-cells 10` (`gpu-run.log`, `.exit`) | 0; all five complete |
| Budget CLI above (`ring_budget_mac.json`, `.exit`) | 1; inherited only |
| `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --json --no-cache > "$OUT/selection.json"` | 0; full:false, 42/1414 files |
| `dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache` (`selector-run.log`, `.exit`) | 1; literal result below; all own cases pass |
| `dl 2400 python3 "$OUT/compare_selected_base.py"` (`base_comparison.json`, `base-compare/`) | 0; selected failure controls match pinned base |
| `dl 60 node "$OUT/audit_nx186f.mjs"` (`deliverable_audit.json`) | 0; Provides, live rows, ledger copy, resource labels, source/input hashes, size and privacy pass |
| `dl 60 node "$OUT/brand_check.mjs"`; `git diff --stat "$BASE"`; `git diff --check "$BASE"` (`brand_scan.json`, `scope_final.json`) | 0; exact four-file scope; only required hardware labels |

Literal selector result:

```text
TEST_SELECT pass=447 fail=19 files=42 ms=784967 skip=10
```

These unchanged selected files reproduce the same failure signatures, counts and exits on the pinned base and are **base/env**, not deliverable regressions. The paired controls use identical cwd, Node/preloads and selected-file plans. A further exact comparison verifies the entire failure event, including case/file/nesting, full unnormalized error message, code, assertion operator and primitive actual/expected values (`verify_full_base_messages.py`, `base_comparison.json`). Complete raw messages remain in each JSONL/log.

| base/env file | Current pass / fail | Base pass / fail | Comparison |
| --- | --- | --- | --- |
| `tests/e10_hermetic_census.test.mjs` | 2 / 1 | 2 / 1 | identical failure signatures |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2 / 4 | 2 / 4 | identical failure signatures |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 2 / 5 | 2 / 5 | identical failure signatures |
| `tests/pages/build_pages.test.mjs` | 32 / 2 | 32 / 2 | identical failure signatures |
| `tests/v2/i1e_activation.test.mjs` | 10 / 1 | 10 / 1 | identical failure signatures |
| `tests/v2/nx07_migration_scope.test.mjs` | 1 / 2 | 1 / 2 | identical failure signatures |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2 / 4 | 2 / 4 | identical failure signatures |

The fixture failures require Linux `/proc`, `prctl` or inherited release/census inputs. I1e's already-failed Linux cleanup fixture left an interval parent/grandchild; only descendants proven to belong to this test invocation were stopped after failure, with exact PID/PPID/start/command recorded (`selector_i1e_cleanup.json`, `selector_fixture_cleanup.json`). The paired controls apply the same post-failure cleanup and retain identities in `base_comparison.json`. Assertions and test sources were unchanged. Laptop CI must rerun the selected tests on Linux after merge.

The focused regression includes all original allocation/ledger, count/tag/NaN, PMREM/depth, lease/Metal, Darwin restoration and CLI controls, plus startup diagnostics, the connected boot div, five intentional profile navigations, unuploaded/uploaded texture handling, version-zero mask upload, actual GL dimensions/mips and NPOT argument conversion. Earlier diagnostic runs are retained at `attempt-startup-diagnostics/` (exit 1, original T1 timeout) and `attempt-npot-diagnostics/` (exit 1, all profiles rendered but observer refused fractional NPOT storage). Their logs, exits and executed module snapshots are retained. Only the final complete batch supplies committed rows.

## Remaining gates and scope

There are no unresolved F1–F3 measurement blockers. Actual phone/laptop XH3 measurements, Gate C, R1 and whole-ring/card/fit approval remain open. This job changed only the probe, its CPU tests, the Mac summary and this report. It made no runtime/radius/ring-data change, no Gate chain update, no deployment/release/push, and used no child agents or installs/downloads. The selected-test environment failures alone do not affect this GO assessment.

The mandatory task-by-task final review is `$OUT/self_review.md`; it maps F1–F3, TASK 1–5 and A0–A4 to exact commands/evidence. This report is copied identically to `$OUT/NX186_REPORT.md` and `$OUT/NX186F_REPORT.md`.

## NX186 (2026-11-12)

- Trên Darwin, adapter fs chỉ đổi hai đường Linux đã nêu, dùng RSS chung của process/worker và khối đĩa trong scratch riêng; luôn khôi phục trong finally. Không gọi các số này là cgroup hoặc tmpfs toàn volume.
- QA đổi profile trên cùng trang phải ghi navigation-intent của boot-session. Ba lần khởi động chưa ổn định có thể chặn profile thứ tư trước khi __hp xuất hiện; không xoá storage hoặc tắt guard. Boot dialog thực là div, cần kiểm isConnected thay cho open. Lưu console/pageerror/request/GLB status và hp keys trước khi chẩn đoán lỗi shader.
- Rain roof mask uRoof là DataTexture 9×9 RGBA8, chưa có needsUpdate khi trời quang. initTexture bỏ qua version 0; phải đánh dấu upload rồi kiểm WebGLTexture thật và storage GL, tính đủ 324 byte, không bỏ sót âm thầm.
- Kiểm kê texture theo WebGL allocation identity và lệnh cấp phát thực, kể cả ép kiểu GLsizei của số mip NPOT; 4500×2750 nhận 13 mip từ tham số JS 13.1357092861044. Tính đủ PMREM cubeUV/ping-pong, sáu depth face, stencil/MSAA và uniform closure; mục chưa rõ phải có tên và giữ allocationComplete=false.
- p95 môi trường dùng tổng water/sky/HLOD đồng bộ trong 24 khung; stream local đo CPU transport/decode/build/publish, không gồm upload/compile GPU. Tách lỗi Mac khỏi fingerprint/RING_BUDGET/coverage kế thừa. Số Apple M5 không thay bằng chứng điện thoại/laptop và không mở XH3, Gate C hay R1.

STATUS: GO
