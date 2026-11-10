# NK1d — Six-look pilot kit and reviewed pilot contract

Run date: 2026-11-10. Result: **NO-GO; required host inputs and verified body outputs are missing.** This commit records the blocked job. It does not deliver a pilot kit or a validated pilot receipt.

BASE and local `noibo` both resolve to `433f29fb31f08504640c06474356f834e1619163`; branch `mac/NK1d` was clean at entry. Worktree: `/Users/macstudio/hp-world-work/macq/wt/NK1d`. Evidence root, `$E`: `/Users/macstudio/hp-world-work/jobs-out/NK1d`. Host: native arm64, Node v24.22.2. The 300-minute window started at 06:41:35 UTC, with 20 minutes reserved for review/reporting; no long build was started.

## Exact blockers

```text
STALL input package: /Users/macstudio/hp-world-work/jobs-out/SPEC_NK1/host-inputs/NK1d (ENOENT)
STALL input integrity: /Users/macstudio/hp-world-work/jobs-out/SPEC_NK1/host-inputs/NK1d/SHA256SUMS (ENOENT)
STALL execution contract: /Users/macstudio/hp-world-work/jobs-out/SPEC_NK1/host-inputs/NK1d/EXECUTION.md (ENOENT)
STALL facts: /Users/macstudio/hp-world-work/jobs-out/SPEC_NK1/host-inputs/NK1d/facts.json (ENOENT)
STALL contract checker: /Users/macstudio/hp-world-work/jobs-out/SPEC_NK1/host-inputs/NK1d/check_contracts.mjs (ENOENT)
STALL source unpacker: /Users/macstudio/hp-world-work/jobs-out/SPEC_NK1/host-inputs/NK1d/unpack_sources.mjs (ENOENT)
STALL verified NK1b body outputs: /Users/macstudio/hp-world-work/jobs-out/NK1b/out/MANIFEST.json (ENOENT)
```

`$E/input-preflight.json` records direct stat checks of these exact paths, the NK1b output directory, the named NK1c directory, and `$E/source/{n1,D4}`. All are absent. No parent-directory discovery, substitute download, storage extraction, or dependency repair was attempted.

The six committed Requires patterns all match on BASE (`$E/requires-independent.json`). This is a local symbol/schema check, **not** a successful execution of the missing authoritative checker and not verification of asset outputs. In particular, `body_contract.json` explicitly limits itself to a schema/rig/pinned-source receipt.

The committed [NK1b report](NK1b_REPORT.md) also states PARTIAL and prohibits treating its bodies as accepted: visible female hair/card geometry and cap joins remain, and biological face/neck preservation is not fully proven. [KNOWLEDGE.md](../KNOWLEDGE.md), section NK1b, repeats that NK1b follow-up must precede NK1d. Its old measurements are cited as a dependency warning, never as new host evidence. The [NK1c report](NK1c_REPORT.md) records additional unresolved colour/surface limitations. The required input package was unavailable for rechecking either owner's final outputs.

## Scope, design and review disposition

Read `CLAUDE.md`, relevant `KNOWLEDGE.md` sections, both upstream reports, the committed D4 SPEC, and the actual `buildHost` / `export_family` / `bakeMasks` / `validateKit` definitions. The actual D4 symbols `Build + ingestion steps` and `Acceptance for NK1/G12` still require the six-look pilot before owner review and the full family. `core.py::export_family` registers only the body builder and rejects an absent pilot builder with `FAMILY_BUILDER_MISSING`.

The requested row set remains 5 `coba`, 8 `tour_minh`, 14 `dieu_bt`, 37 `captain`, 46 `hue_nhanghi`, 51 `sau_bien3`. All six rows were independently located in committed `content/v2/npc_looks.json`; their full records and the file hash are in `$E/committed-d4-reference.json`, explicitly marked as a committed reference rather than a verified attachment. Nothing in this run changes their design, substitutes six neutral recolours, hides body regions, adds bones/sockets/prop designs, or starts an 80-NPC build. Exact attachment `looks.json`, source crops, N1 source bytes, masks/face layers on verified v2 bodies, and `EXECUTION.md` could not be read from the required package.

Both Provides remain unsatisfied: `content/v2/npc5/pilot_contract.json` and `tools/npc5/blender/pilot.py` were not created. `tools/npc5/pilot.mjs` was not created. Writing `status: "validated"` would misrepresent missing geometry and missing review. Automated pilot review: not performed. Agent visual review: not performed. Owner look disposition: **pending**, and no owner viewing or approval is claimed.

Measured pilot output counts: **0** looks built, **0** GLB/PNG/KTX outputs, **0** captures, **0** studio browser launches and **0** pilot GPU leases. Capture wall time: **0 s (not run)**. The selector separately ran the inherited E9 font-browser check; its default launcher requests software rendering, and its log does not record an actual renderer/tier. That check supplies no pilot or hardware evidence. No GPU performance, deformation, collision, determinism, or pilot visual-quality conclusion is available.

Orchestrator handoff: `$E/pilot-shots/contact_sheet.jpg` and `$E/pilot-shots/index.html` are **NOT PRODUCED**. There is no gallery to review. NK1e–NK1j remain held until the orchestrator logs `OWNER_APPROVED NK1-pilot` in `final_gate.log`; this run does not write that log or request an approval checkpoint.

## Commands and acceptance

All command logs and exit sidecars are under `$E`. `$E/versions.json` and `$E/BASE` preserve the starting environment; `$E/run_logged.py` bounds subprocesses, stores exact argv/timing, confines temporary output to `$E/tmp`, and limits configured thread pools to four.

| Check / command | Result |
|---|---|
| `(cd "$INPUT_DIR" && timeout 60s sha256sum -c SHA256SUMS)` | exit 1, directory missing; `input-integrity-initial.log` |
| `timeout 120s node "$INPUT_DIR/check_contracts.mjs" requires "$BASE"` | exit 1, missing module; `requires-initial.log` |
| `timeout 120s node "$INPUT_DIR/unpack_sources.mjs" "$INPUT_DIR" "$E/source"` | exit 1, missing module; `unpack.log` |
| A1 new test implementation and final test copied to untouched detached BASE | **NOT IMPLEMENTED**; no pilot implementation or input execution contract. No clean-BASE FEATURE proof exists. |
| `timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npc5/nk1d.test.mjs` | exit 1, test file absent; `test-new-final.log`. This is an invalid regression proof, not a FEATURE failure. |
| `NPC5_HOST=1 timeout 1200s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npc5/nk1d.test.mjs` | exit 1, test file absent; `test-new-host-enabled.log`. No host-evidence subtest or fixed CI skip count was implemented. |
| A2 selector on fixed BASE | exit 1; 14/1,238 selected, 169 pass / 3 fail / 7 skip; `test-select-fixed-base.log`, 458.516 s wall. |
| A2 selector on `noibo` | exit 1; 14/1,238 selected, 169 pass / 3 fail / 7 skip; `test-select-noibo.log`, 327.064 s wall. |
| A3 build / capture / pilot kit check | **NOT RUN**; source package and verified upstream manifest absent; no GPU lease taken for an unusable capture. |
| A4 two clean builds and GLB/PNG/KTX hash comparison | **NOT RUN**; no outputs or reproducibility claim. |
| `timeout 180s node "$INPUT_DIR/check_contracts.mjs" requires "$BASE"` | exit 1, checker absent; `requires-final.log`; authoritative gate unavailable. |
| `timeout 180s node "$INPUT_DIR/check_contracts.mjs" provides` | exit 1, checker absent; `provides-final.log`; both requested Provides also remain absent. |
| `timeout 180s node tools/ci_brand_grep.mjs --json` | exit 0, 849 files, 0 hits / 0 stale; `brand-final.log`. |
| Final input SHA256SUMS check | exit 1, required directory still absent; `input-integrity-final.log`. |

No full suite or `--full` is authorized or run. A1–A4 are not waived by the blocked environment. Render/world diagnostics are not applicable to this documentation-only change.

Fixed-BASE selector command:

```sh
timeout 1200s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 433f29fb31f08504640c06474356f834e1619163 --run --concurrency 1 --test-timeout 60000 --no-cache
```

Literal output:

```text
TEST_SELECT pass=169 fail=3 files=14 ms=457553 skip=7
```

The second command uses the same arguments with `--base noibo`; its literal output is:

```text
TEST_SELECT pass=169 fail=3 files=14 ms=326044 skip=7
```

Failed names: `I1e smoke timeout cleans a real detached grandchild before returning`; `kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD`; `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản`. All are existing tests; their source and relevant modules match BASE byte-for-byte (`selected-source-comparison.json`). The two plan checks execute against unchanged HEAD, still equal to BASE. This is an unchanged-source/HEAD comparison, not the missing A1 detached-base regression proof. No production code or test was changed to repair or suppress these failures.

The I1e failure is `ENOENT: scandir '/proc'` on this macOS host. Its census timer kept the failed worker alive. The job recorded log-open process ownership and parent chains, then verified and sent SIGTERM only to the two detached interval fixtures (PIDs 11719 and 11718). The worker subsequently reported its original failure and the selector completed. No worker SIGKILL was needed: the attempted ownership check found it had already exited. Details: `selector-processes.json`, `selector-fixture-cleanup.json`, `selector-worker-timeout.json`. A bounded evidence-only monitor performed the same verified fixture cleanup in the second run (PIDs 28725 and 28724; `test-select-noibo-fixture-cleanup.json`). Both failed results remain in their original logs. The Pages test uses its committed local stub and dry-run path; no real deployment or account login occurred.

## Final self-review and cleanup

`$E/self_review.md` maps every Work/A1–A4 item to PASS/FAIL and evidence. The asset, regression, visual review and Provides gates remain FAIL. The final authoritative Requires/Provides invocations fail because the supplied checker is absent; the six independent symbol matches do not replace those invocations.

`$E/scope-final.json` verifies exactly `docs/NK1d_REPORT.md` and the EOF append to `KNOWLEDGE.md`; the original 2,816,923 knowledge bytes are preserved, with a 787-byte append under the required date heading. All originally read source/report bytes and six required production files remain unchanged. Whitespace checks pass. Diff statistics and untracked paths are included in the scope audit; no production source/data, test, binary, runtime/world, or other owner's path is changed.

The official brand command passes. A supplemental scan using its exported raw `brandHits` function reports **0 new hits** over the new report and knowledge append (`changed-file-scan.json`). `EXECUTION.md` is absent, so its exact changed-file scanner cannot be identified or run; the supplemental check is not promoted into that missing gate.

`$E/cleanup-final.json` records **0 remaining processes among 21 observed owned PIDs**, **0 temporary files / 0 temporary bytes**, and the four verified fixture SIGTERM actions. Both inherited E9 font checks finished; neither records an actual GPU renderer. No pilot studio browser or capture was launched. Required read-only inputs remain absent and no substitute input directory was created. No network fetch, credentials access, child agent, push, deploy, release, or server restart was performed by this job.

## Hashes and integrity

| Existing source | SHA-256 |
|---|---|
| `content/v2/npc5/source_contract.json` | `c927007dcd66eba138f99e6461642b514c96796841b9b94c4dafed5a2a2041e1` |
| `content/v2/npc5/body_contract.json` | `55bb6dc7daf23f6ae314061b1fbff17f7d2b0b3f03d6a3a979aea1d48df03240` |
| Committed D4 SPEC | `b821fd8c7f2ccbbeac1fb4eaf476de74b5921614fcfa00a383c19bf854675aff` |
| Committed NK1b report | `59c1ee22651b92a2d9204a5d220ca51b4b1e2420c3595e3c096db5e09f401850` |
| Committed NK1c report | `10c14d7b80abf7c9c68cb0057427ef9880da79b0e1461c21c567942bd5114e41` |
| Required input package / upstream manifest | **MISSING; cannot hash or certify integrity** |
| Emitted asset hashes | **None; no assets emitted** |

Other read source/tool hashes are recorded in `$E/read-source-hashes.json` and `$E/requires-independent.json`. The final evidence inventory records report/evidence hashes outside the report to avoid a self-reference.

## Next owner and limitations

The runner/orchestrator must provision the exact read-only NK1d input package and hash-verified, accepted NK1b v2 outputs at the task's paths. NK1b's outstanding body defects require its owner's follow-up. NK1d must then perform the actual six-look implementation, new hermetic and host regressions, clean-base FEATURE proof, two clean builds, native real-GPU studio captures under gpulock, D4 visual self-review, pilot validator and final contract gates. Owner approval remains a subsequent orchestrator action.

The required `EXECUTION.md` statement cannot be verified against the absent file. The following exact statement is present in both committed upstream reports and is reproduced with that provenance; no Meshy call was made in this run:

Meshy: 0 credits of 1,878 (resets 24/11). Reason: kit parts must share the N1 24-joint skin, the A12 garment topology/UVs and the PackedTint masks; Meshy returns unrigged meshes with arbitrary topology and baked colour, unusable for class A/B, hair or overlays; hats/props are simple D4-dimensioned solids built procedurally. Any later Meshy use needs a new approach with a per-part credit estimate.

STATUS: NO-GO: required NK1d host-input package and verified NK1b body outputs are absent; six-look pilot and validation evidence cannot be produced.
