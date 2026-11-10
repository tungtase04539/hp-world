# NK1d — Six-look pilot kit and reviewed pilot contract

NO-GO: hai archive bắt buộc chưa có trên Mac; không có nguồn N1/D4 đã xác minh hoặc output body NK1b. Không dựng geometry thay thế, không cấp receipt validated, không mở owner gate.

Ngày chạy 2026-11-10. Worktree `/Users/macstudio/hp-world-work/macq/wt/NK1dd`, branch `mac/NK1dd`, BASE `463b212f5bc91895c3710e77c5081f0ad416c148`. Mọi evidence dưới `/Users/macstudio/hp-world-work/jobs-out/NK1dd` (`$E`); ghi đè chỉ dẫn NK1ddc bằng MAC LANE NOTE. Không có child agent, push, deploy, release, external network/download hoặc Meshy call. Pilot không mở browser; selector mở một Chromium cho E9 real-font raster, được bao bởi gpulock. Node v24.22.2, Git 2.56.0, Python hệ thống 3.9.6, Blender 5.2.3 LTS, Darwin arm64; `versions.json`. Lệnh có timeout; giới hạn thread 4. Không có pilot GPU capture hoặc renderer/tier measurement. Deadline 12:59:56 UTC, reserve báo cáo 20 phút; kết thúc sớm vì thiếu input.

## STALL chính xác

Lệnh MAC INPUTS chạy đầu tiên, exit 1: `tar` không tìm thấy `/Users/macstudio/hp-world-work/box-attach/NK1-mac/host-inputs-NK1d.tar`. Lượt có log `unpack-host-inputs.log` tái hiện đúng lỗi; thư mục `box-attach` chỉ có `primer`. Kiểm riêng archive body cũng không tồn tại. Không quét filesystem roots hoặc tìm ở auth homes.

| STALL input/contract | Hiện trạng |
|---|---|
| `/Users/macstudio/hp-world-work/box-attach/NK1-mac/host-inputs-NK1d.tar` | ABSENT |
| `/Users/macstudio/hp-world-work/box-attach/NK1-mac/nk1b-out.tar` | ABSENT |
| `/Users/macstudio/hp-world-work/jobs-out/SPEC_NK1/host-inputs/NK1d/` | ABSENT; thiếu SHA256SUMS, facts.json, EXECUTION.md, check_contracts.mjs, unpack_sources.mjs |
| `/Users/macstudio/hp-world-work/jobs-out/NK1b/out/MANIFEST.json` | ABSENT; không có verified body outputs |
| `content/v2/npc5/pilot_contract.json :: "status":\s*"validated"` | Provides chưa có |
| `tools/npc5/blender/pilot.py :: def build_family\(` | Provides chưa có |

`input-status.json` ghi từng đường dẫn và null hash khi thiếu. Bốn GLB pin N1/A12 cũng không có trong worktree. Đã đọc CLAUDE.md, mục NK1a/aFU/b/c của KNOWLEDGE.md, docs/NK1b_REPORT.md, docs/NK1c_REPORT.md, docs/v2/NPC5_BUILD.md và D4 SPEC hiện tại §14 (symbol build/ingestion và acceptance). Không đọc được facts/EXECUTION/cited source archive vì thiếu. Bản SPEC trong repo và canonical JSON chỉ là tài liệu đối chiếu, không thay input được giao hoặc binary đã xác minh. Báo cáo NK1b hiện có còn ghi scalp/card/join chưa nghiệm thu; đó là lịch sử upstream, không phải phép đo mới ở lượt này.

Sáu Requires dạng symbol đều match trên BASE và current tree (6/6, hash tại `symbol-contracts.json`). Đây là check bổ sung, không thay script hợp đồng được giao. Provides 0/2; không tạo file status giả. Exact checker commands vẫn được thử và lưu exit/log lỗi module thiếu.

## Thay đổi và A1

Chỉ thêm acceptance witness `tests/npc5/nk1d.test.mjs`, fixture JSON với sáu row/id được task chỉ rõ, report này và mục nối EOF KNOWLEDGE.md. Không có production implementation, geometry hoặc asset mới.

Hermetic FEATURE assertion chỉ rõ ba file pilot chưa có; không import module không tồn tại. Đúng một host-evidence subtest; `NPC5_HOST` guard đứng trước mọi jobs-out IO, else `t.skip('NPC5_HOST unset: host-only evidence')`. Skip count lần commit đầu là 1 (CI_SKIP). Host subtest kiểm manifest/file hashes và existing pilot validator khi có output, nhưng lượt này dừng ở assertion thiếu manifest. Đây là witness đang đỏ, chưa phải integration oracle hoàn chỉnh: chưa có tiny GLB/KTX fixture, six-inventory/pose matrix hoặc duplicate/detached-hair/penetration mutants. Không tuyên bố đã hoàn tất A1.

Detached `$BASE` tại `$E/baseline`: chỉ copy đúng final test và fixture. `baseline-identity.json` chứng minh tracked diff=0, loader/checker/source-contract/canonical inputs byte-identical; hermetic path chỉ cần Node builtins và JSON, không install dependency. Expected assertion là `FEATURE NK1d: base cannot assemble the six D4 pilot looks; missing tools/npc5/pilot.mjs, tools/npc5/blender/pilot.py, content/v2/npc5/pilot_contract.json`. Không loader/fixture error, zero-test hoặc skip-only. Candidate cũng đỏ cùng FEATURE nên chưa có fix green.

| Kiểm tra | Kết quả |
|---|---|
| `timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npc5/nk1d.test.mjs` | exit 1; 2 tests, 0 pass, 1 fail, 1 host skip; `test-final.log` |
| Cùng final test/fixture trên untouched detached BASE | expected exit 1; cùng 1 FEATURE fail, 1 skip; `base-feature.log` |
| `NPC5_HOST=1 timeout 1200s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npc5/nk1d.test.mjs` | exit 1; 0 pass, 2 fail, 0 skip; `test-host.log` |

Hai fail names: `NK1d FEATURE: actual six-look pilot implementation and reviewed receipt exist`; host riêng `NK1d host-only evidence: six actual pilot outputs and capture exist`. New test là lỗi FEATURE riêng đang đỏ, dù witness tái hiện trên BASE khi copy test; không gọi nó là lỗi kế thừa có thể bỏ qua. Selector bị ngắt trước nhóm chứa new test; đã chạy riêng đầy đủ như bảng trên.

## Commands, A2–A4 và evidence

Mỗi command có `$E/<key>.json` chứa argv/cwd/timeout/exit/wallSeconds và `.log`/`.exit`. Chưa chạy full suite hoặc --full. Selector chạy against SHA được MAC HOST RULES chỉ rõ; ref noibo đã tiến tới `433f29fb31f08504640c06474356f834e1619163` khi kiểm sau đó (`base-selection.json`). Không thay saved BASE bằng ref đang di chuyển. Lượt selector bounded đã dừng exit 124 sau 300.265896 s, dù argv yêu cầu outer timeout 1200 s; không có final `TEST_SELECT pass=...` line. Không suy ra tổng pass/fail từ log dở dang.

```text
TEST_SELECT_INFO base=463b212f5bc91895c3710e77c5081f0ad416c148 changed=4 selected=24/1245 full=no graph_ms=817 parsed=3740 reparsed=0
TEST_SELECT summary: NOT EMITTED (exit 124)
```

Command nguyên văn tại `test-select-final.json`: `timeout 1200s node tools/qa/gpulock.mjs run --gpu dgpu -- node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 463b212f5bc91895c3710e77c5081f0ad416c148 --run --concurrency 1 --test-timeout 60000`. GPU wrapper bảo vệ E9 real-font Chromium; test này PASS, không phải pilot/3D GPU measurement. Chưa hoàn tất A2; không chạy thêm broad/full suite.

Ba fail đã tái hiện trên untouched BASE (`base-inherited.log`, exit 1): `E10 every pinned Git, host or box input declares its environment contract`; `G3a current port integration boundary: default graph, flag, inert imports and contracts`; `G3c current port integration boundary: default graph, flag, inert imports and contracts`. I1e `smoke timeout cleans a real detached grandchild before returning` cũng fail trong selector với ENOENT `/proc`; chưa replay baseline riêng, không nhận tất cả lỗi là inherited. File NX21 bị interrupt, không có kết luận pass/fail. `failure-comparison.json` lưu phân loại và census cases.

Smoke assertion đã fail nhưng hai interval fixtures còn sống >120 s. Chỉ hai PID 98790/98789 được dừng SIGTERM sau khi đối chiếu parent + exact fixture source; cả hai đã hết (`selector-process-audit.json`, `selector-fixture-cleanup.json`). Không sửa shared smoke runner hoặc tính interruption thành PASS.

| Key | Command / exit |
|---|---|
| input-integrity-initial | `(cd "$INPUT_DIR" && timeout 60s sha256sum -c SHA256SUMS)`: exit 1, thiếu directory |
| requires-initial | `timeout 120s node "$INPUT_DIR/check_contracts.mjs" requires "$BASE"`: exit 1, thiếu checker |
| unpack-sources | `timeout 120s node "$INPUT_DIR/unpack_sources.mjs" "$INPUT_DIR" "$E/source"`: exit 1, thiếu unpacker |
| build-attempt | `timeout 120s node tools/npc5/pilot.mjs --build --sources "$E/source/n1" --d4 "$E/source/D4" --upstream /Users/macstudio/hp-world-work/jobs-out/NK1b/out --out "$E/out"`: exit 1, thiếu pilot CLI; rút timeout vì không thể build |
| pilot-check | `timeout 120s node tools/npc5/check_kit.mjs --mode pilot --input "$E/out/MANIFEST.json" --out "$E/pilot-check.json"`: exit 1, CLI_INPUT/ENOENT |
| capture | NOT RUN: không có pilot dir; không xin GPU lease cho input thiếu |

A3/A4 không đạt: 0 completed build, không có repeat build hoặc GLB/PNG/KTX output/hash; seed/order/source/tool receipt cho build thực chưa có. Không fake repeat hash. Capture wall time: NOT RUN (0 s executed); pilot tier/renderer null, 0 pilot browser, 0 pilot frames, không CPU/software/GPU numerical conclusion. Chưa có source crop, face crop, clip time, day/night/rain, viewport, fit/penetration hoặc defect review của sáu look. Không thay body-region mask, skeleton, prop design hoặc dữ liệu owner khác.

Handoff dự kiến `$E/pilot-shots/contact_sheet.jpg` và `$E/pilot-shots/index.html`: **ABSENT**. Chưa có agent visual validation, ownerLook vẫn pending về mặt yêu cầu; không có owner-view claim hoặc pilot_contract. NK1e–NK1j phải tiếp tục held đến khi orchestrator ghi `OWNER_APPROVED NK1-pilot` trong final_gate.log; job này không sửa log đó. Next owner: orchestrator cung cấp hai archive tại đúng đường dẫn, xác minh body NK1b rồi chạy lại NK1d; không yêu cầu checkpoint trong job này.

## Kiểm cuối và hash

Mandatory self-review cuối ở `$E/self_review.md` liệt kê từng Work/A1–A4 PASS/FAIL với evidence. Brand CLI BASE/current đều exit 0, 0 hits/0 stale (`brands-compare.json`); supplemental changed-content scanner dùng `scanBrandText`, không exemptions, 0 hits/0 parser errors. Exact scanner của EXECUTION.md thiếu nên không nhận đã chạy đúng script đó. Requires/Provides supplied checker không thể thực thi; symbol fallback 6/6 và 0/2 đã ghi riêng. Scope, EOF-only, cleanup và input recheck được ghi khi hoàn tất; missing checks không được tính PASS. Không sửa render/world nên diag assertions không áp dụng. Input absent không có hash xác minh; output asset hashes cũng null. Hash source/test/fixture/report và evidence có trong `$E/hashes.json` và `$E/SHA256SUMS`, không gán hash của receipt nguồn cho asset hoàn chỉnh.


Các hash đã đo của text hiện có (không phải asset outputs):

| File | SHA-256 |
|---|---|
| `tests/npc5/nk1d.test.mjs` | `1cc08f7ba691ccb1623ca38842274c70f299190317b40dec1e24a7972a90d1a3` |
| `tests/npc5/fixtures/nk1d/pilot.json` | `e6f92f5b41a5c31e2b9bb4af6144fdd298e0a2d0fbb1e52c2d7822f6c42cc855` |
| `content/v2/npc5/source_contract.json` | `c927007dcd66eba138f99e6461642b514c96796841b9b94c4dafed5a2a2041e1` |
| `content/v2/npc5/body_contract.json` | `55bb6dc7daf23f6ae314061b1fbff17f7d2b0b3f03d6a3a979aea1d48df03240` |
| `docs/v2/design/D4/SPEC.md` | `b821fd8c7f2ccbbeac1fb4eaf476de74b5921614fcfa00a383c19bf854675aff` |

Final checks: `provides-final`/`requires-final` đều exit 1 vì thiếu supplied checker; `input-integrity-final` exit 1 vì thiếu directory. Exact-symbol fallback vẫn 6/6 Requires, byte-identical BASE, và 0/2 Provides. `brands-mandatory-final` exit 0, 0 hits/0 stale; changed scanner exit 0, 0 new hits/0 errors. Scope đúng bốn tệp allowlist, không binary/untracked, `git diff --check` exit 0. KNOWLEDGE giữ nguyên prefix 2.819.333 byte và chỉ nối 722 byte mục NK1d. Baseline đã dọn, 0 known owned selector PID còn lại (`scope-final.json`, `baseline-cleanup.json`, `cleanup-final.json`).

Câu Meshy dưới đây được giữ nguyên từ report upstream NK1b/NK1c; không thể so exact bytes với EXECUTION.md chưa được cấp. Lượt này sử dụng 0 credit và không gọi Meshy.

Meshy: 0 credits of 1,878 (resets 24/11). Reason: kit parts must share the N1 24-joint skin, the A12 garment topology/UVs and the PackedTint masks; Meshy returns unrigged meshes with arbitrary topology and baked colour, unusable for class A/B, hair or overlays; hats/props are simple D4-dimensioned solids built procedurally. Any later Meshy use needs a new approach with a per-part credit estimate.

STATUS: NO-GO: missing required host-inputs-NK1d.tar and nk1b-out.tar; verified sources/body outputs, six-look implementation and review evidence unavailable.
