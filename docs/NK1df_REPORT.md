# NK1df — six-look pilot blocked by unaccepted NK1b bodies

The six-look pilot is **not delivered**. All six symbolic Requires pass, but the staged NK1b female body still renders the known visible hair card. Its own build documentation explicitly rejects these bodies for ingestion. This job commits the independently completed six-row source planner, body input gate, hermetic regression and a truthful blocked receipt. It does not claim a reviewed pilot, geometry, masks, captures or either Provides.

`STALL NK1b verified v2 body outputs: pinned visible female hair triangle 19733 remains rendered`

Base: `091dcf0e96b57e0aee208b6c12a6894f185745b6`; own branch: `mac/NK1df`. Mac arm64, Node v24.22.2, Blender 5.2.3 LTS available through BLENDER_PATH. Read-only inputs were verified and unpacked only with the supplied validator. All new evidence is under `/Users/macstudio/hp-world-work/jobs-out/NK1df/` (the binding Mac lane overrides the older NK1d output path). No child agents, downloads, Meshy calls, push, deploy, service restarts or changes to another owner's code.

## Measured dependency failure

The supplied body manifest SHA-256 is `8e1419b8791477947122925499adc68723266b9bfd02b077e6d9534191f3f8e8`. All four GLB pins, audit receipts and ten texture pins verify. The structural audit passes the original rig, binds, clips and morph invariants for both sexes/full and lite. It cannot certify appearance.

| Actual staged asset | Bytes | SHA-256 | Hair witness |
|---|---:|---|---|
| male, full and lite | 26,190,224 each | `751114a9de802d5ad438168c9df0d0d20489500294c2791b5b4c76060372e48c` | female witness inapplicable |
| female, full and lite | 32,988,476 each | `4a3f2ed9b35dc9a163a7350d68a63f94d0f46aa474857ef34b7dbe4826b5b127` | **FAIL**, rendered output triangle 9671 |

The female source pin is `09249d7d3b5aa0217b463502075d81e42f8d1b3b2fd0ca98cfc6001127214cfb`. Source triangle 19733 has vertices `[3111,2533,2537]`; both actual output index arrays retain it. See `upstream-check.json`, `host-evidence.json`, and `out/PREFLIGHT.json`. This reproduces the minimum visible-card witness described in `docs/NK1b_REPORT.md`, `docs/v2/NPC5_BUILD.md` and KNOWLEDGE's NK1b entry. No acceptance receipt or replacement body was invented.

## Completed independent work

`tools/npc5/pilot.mjs` imports without host IO. `planPilot` selects by row and D4 ID, preserves every authored field, cross-checks canonical bindings/signatures and keeps the source validator's authored states. It retains both class B requirements, twelve unchanged socket records, cold/rain/riding inventories and the two-hand map's `grip_L`. This is source planning, not emitted geometry or attachment/penetration proof.

| Row / D4 ID | Look | Source garment / distinctive parts | Authored states |
|---|---|---|---:|
| 5 `coba` | Cô Ba | G06, HF03/HC5, O01, W01, F01, ladle | 12 |
| 8 `tour_minh` | Minh | G01, HM10/HC2, O18, F07, folded_map | 24 |
| 14 `dieu_bt` | Cô Diệu | G13 panels, HF03/HC2, F09, folder | 24 |
| 37 `captain` | Ông Khải | G03, HM01/HC6, W05, FH4, F04, chart_roll | 24 |
| 46 `hue_nhanghi` | Chị Huệ | G15 skirt/PT3, HF12/HC2, F02, room_keys | 12 |
| 51 `sau_bien3` | Chú Thắng | G08, HM04/HC5, O04/O12, W04, FH2, F06, clipboard | 24 |

The plan includes complete face, skin, build, height, colours, props, footwear and variant records from the hash-pinned looks.json. The six distinct inventories do not attest six distinct meshes. The body gate audits actual bytes and rendered indices, including reversed winding and source-index remapping. Its witness is necessary and deliberately not exhaustive scalp/skin acceptance.

`--build` currently performs this input gate and stops. A clean body would still require the undelivered `tools/npc5/blender/pilot.py` exporter. `--capture` refuses because neither the actual pilot assets nor the studio has been delivered. These are explicit partial implementation limits, not successful build/capture commands. The pilot contract records `status: blocked`, `automatedAssets: not-built`, `agentLook: not-reviewed`, and `ownerLook: pending`.

## Commands and tests

Acceptance runs recorded by `run.mjs` save argv, timeout, wall time, exit and log as `<label>.json`, `.exit`, `.log` in the evidence folder. Resource limits: no GPU work or browser launch; offline child settings cap numerical threads at four. No whole suite or `--full` run.

| Check | Result / evidence |
|---|---|
| Input archive checksums; validated unpack | PASS, `input-integrity.log`, `unpack.log` |
| Requires on exact BASE | six PASS, `requires-initial.log`; final recheck recorded below |
| New hermetic test, `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npc5/nk1d.test.mjs`, 600 s bound | 11 pass, 0 fail, exactly 1 required host skip; final log `hermetic-final.log` |
| Same final test/fixture on detached BASE, identical dependency links, no final implementation | expected FEATURE AssertionError, `base-feature.log`, `base-copied.json`; tracked BASE remains untouched |
| `NPC5_HOST=1` new test, explicit input/upstream/evidence paths, 1,200 s bound | 11 pass / **1 fail** / 0 skip, `host-final.log`; fails the actual female witness before missing pilot assets |
| First `--build --sources <E>/source/n1 --d4 <E>/source/D4 --upstream <NK1b>/out --out <E>/out`, 180 s bound | exit 1 in 1.337 s, `build-first.log`; semantic dependency rejection |
| Second clean output root `<E>/out-repeat`, same arguments / bound | exit 1 in 1.321 s, `build-repeat.log`; same rejection |
| `node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/npc5/pilot.mjs --capture <E>/out --out <E>/pilot-shots`, 120 s bound | exit 1 in 0.067 s, `capture.log`; refusal before browser launch; actual capture wall time **not measured** |
| `check_kit.mjs --mode pilot --input <E>/out/MANIFEST.json --out <E>/pilot-check.json`, 120 s bound | exit 1, `pilot-check.log`; actual pilot manifest does not exist |

The baseline FEATURE assertion is `FEATURE: six-look pilot source planner and verified-body input gate are missing on BASE`. It proves only the independently completed planner/gate, not a six-look assembler. One earlier baseline preparation attempt used the wrong working directory and produced a missing-test error; it is retained as `base-incomplete-setup.*` and excluded from proof. The final base run uses only the final new test and JSON fixture, and fails an AssertionError rather than a loader/fixture error. The fixture and tiny in-memory GLB/KTX checks remain hermetic; exactly one declared host-evidence test skips before any host path or tool work when NPC5_HOST is unset.

Final test SHA-256: `db957cfb58b7d10553e3c816604de7089a9da4f3727c0a74627afdf1a31c59b7`; final JSON fixture: `acd762bfda66cfff35df1e72cf6c5715f47d59561335d83f0038395fe2dbf432`. Both copies on detached BASE match these bytes (`base-copied.json`). The final import monitor observed zero import-time host IO/process calls; it distinguishes Node's legitimate code-loader reads (`inert-import.log`). An initial monitor that blocked the loader itself is excluded (`inert-import-loader-attempt.*`).

The fixed Mac base is authoritative; the moving `noibo` ref observed at start was `433f29fb31f08504640c06474356f834e1619163` and is not this job's BASE. The required selector ran with `--base 091dcf0e96b57e0aee208b6c12a6894f185745b6 --run --no-cache --concurrency 1 --test-timeout 120000`, bounded to 1,200 seconds. It selected 29/1,246 files, `full=false`, exited 1 in 554.801 s:

```text
TEST_SELECT pass=768 fail=18 files=29 ms=553870 skip=12
```

All 18 failure instances reproduce on untouched BASE with the same name multiset and matching diagnostics. `failure-comparison.json` lists every name, duplicates and comparison result; no new hermetic failure exists. The required new host test separately remains FAIL for the actual pilot dependency, and is not classified as environment-only.

| Disposition | Selected failure names / comparison evidence |
|---|---|
| inherited, 1 | `E10 every pinned Git, host or box input declares its environment contract`: same single flagged `tests/npc5/nk1b.test.mjs: host path`; `base-inherited-e10.log` |
| inherited, 14 | `G3a current port integration boundary: default graph, flag, inert imports and contracts` and G3c counterpart, each twice; `NX21 ordinary G3a/G3c consumers need no historical revision`; `NX21 mutations and positive controls execute through BOTH old consumers`; `guarded-enabled-only-import`, `innocuous-props-implementation`, `CRLF-text`, each `/ G3a` and `/ G3c`; `NX21 source export has no Git, tags, ancestors or git executable`; `NX21 writes its complete executable proof matrix`. Same `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage`; `base-inherited-v2.log` (37 pass / 14 fail) |
| **base/env**, 1 | `I1e smoke timeout cleans a real detached grandchild before returning`: identical `ENOENT ... scandir '/proc'` on this Mac; `base-env-proc.log` |
| inherited, 2 | `kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD`; `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản`. Same 1,510 distinct normalized source-context diagnostic lines, `base-inherited-pages.log`. The latter is the existing local stub test, with no real deployment or account access. |

The Linux watcher failure left its fixture subprocesses alive in both runs. Evidence-only cleanup identified them through the owned log, recorded numeric PID/parent/group relationships and rechecked those relationships before terminating only the two fixture groups. `selected-owned-processes.json`, `selected-process-cleanup.json` and `base-env-proc-cleanup.json` preserve this intervention. Original assertions, failure names and `/proc` diagnostics were retained. These inherited failures, including `base/env`, are not the reason for the deliverable NO-GO.

## Final self-review and scope

`self_review.md` enumerates every Work and A1–A4 requirement with PASS/FAIL and evidence. Requires remain six PASS on exact BASE. Provides deliberately fail both requirements: the pilot contract is `blocked`, and no fake `pilot.py::build_family` was added. Real six-look integration, negative garment/attachment mutants, Blender export, two clean asset builds, GPU studio captures and agent look review remain FAIL/unmeasured.

The final audit records the native brand check (exit 0), base/final runtime scans (852 files each, zero hits/stale entries), changed-source/data/fixture `brandHits` scan (zero hits, no added exemptions), exact file allowlist (zero outside paths) and unchanged KNOWLEDGE prefix (1,602 appended bytes) in `final-audit.json`. The only six changed files are the two production source/data files, new test and JSON fixture, this report and the single EOF knowledge section. No generated assets, world/runtime code, N1/player/npc4, other owners or release tools were changed. The report copies use the exact requested `NK1df_REPORT.md` name. Native input SHA256SUMS is rechecked in `input-integrity-final.log`; `hashes.json` records source, upstream, tool, test and fixture pins. The temporary detached base and test temp trees are removed after saving proof; owned failed-test fixture processes are confirmed gone. Cleanup and final commit evidence are retained in the evidence folder.

## Evidence limits and handoff

Both build attempts produced byte-identical **preflight JSON**, SHA-256 `51b46e6ec74b03255fcd6b20c4029d6dc081eb1242540a6ae23582fdef117b38`. There are **zero new pilot GLB/PNG/KTX files**. Asset determinism is unmeasured, rather than vacuously passing an empty asset set. Thirty-one original source pins (27 D4, four N1/A12), the four actual upstream part files, two audit files and ten texture files are recorded. Seed/order/Blender/source provenance of the old body belongs to NK1b and is not a new Mac pilot build measurement.

No actual class B deformation, all-build/facial-extreme fit, poke-through, hair attachment/compression, nón lá-to-back or helmet swap has been certified. NK1c masks/face layers were not baked onto rejected bodies. No real GPU renderer/tier, frames, face crops, clip times, source-image comparisons, visual self-review or numerical GPU conclusion exists. No render/world implementation changed, so the render/world-specific diag requirement is inapplicable to this preflight-only patch.

Requested orchestrator handoff files `<E>/pilot-shots/contact_sheet.jpg` and `<E>/pilot-shots/index.html` **do not exist**; do not forward them as reviewable evidence. First owner: NK1b must repair and verify scalp/skin coverage, then provide accepted body outputs. Next NK1d run must implement the six-look Blender exporter and GPU studio, integrate NK1c masks, complete the real geometry regression/mutants, two clean asset exports and automated/agent look review. Keep NK1e-NK1j held until the orchestrator records `OWNER_APPROVED NK1-pilot` in final_gate.log. A rejected look returns to D4 design, owner #28. No owner viewing or approval is claimed and no approval was requested inside this job.

Meshy: 0 credits of 1,878 (resets 24/11). Reason: kit parts must share the N1 24-joint skin, the A12 garment topology/UVs and the PackedTint masks; Meshy returns unrigged meshes with arbitrary topology and baked colour, unusable for class A/B, hair or overlays; hats/props are simple D4-dimensioned solids built procedurally. Any later Meshy use needs a new approach with a per-part credit estimate.

STATUS: NO-GO: NK1b female bodies retain source hair triangle 19733; the six-look assets, exporter and studio remain undelivered.
