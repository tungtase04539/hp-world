# M1cR — Đồ Sơn runtime grey-box, budget sidecar

Base ghim: `194f5a7b33163f27693f21fbf68795b3a9a66194`; nhánh riêng `mac/M1cR`. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/M1cR`. Mã chỉ được nối khi caller chủ động import và gọi với `?doson=1`; hook main chờ R1h.

Previous run: M1c dừng A0 vì đặc tả cũ đòi ngân sách trong manifest; báo cáo đính kèm ghi `STATUS: NO-GO: manifest thiếu ngân sách resident/admission per-TIER bắt buộc`.

## Hợp đồng và field map

A0 đạt 16/16 source REQUIRES/REQUIRES_NOT trên blob BASE, RegExp m; REQUIRES_LOG thuộc host, không đọc hay tạo final_gate.log. Đã đọc CLAUDE.md, KNOWLEDGE.md phần tọa độ/địa hình/kiểm thử/CITYX, docs/M1b_REPORT.md và báo cáo M1c đính kèm. Worker CITYX nguyên bản giải mã đủ 107/107 ô ngay tại A0. Manifest và budget giữ nguyên byte.

| Nguồn | JSON path thật | Kiểu / ý nghĩa |
|---|---|---|
| manifest | `schema`, `tile` | `hp.doson/1`, number 450 |
| manifest | `cells[].{key,file,sha256}` | string; file tương đối `content/doson/` |
| manifest | `cells[].{x,z,size,bytes}` | number; x/z là mét, bytes là gzip |
| manifest | `cells[].cost.{triangles,calls,bytes}` | number, chi phí đầy đủ |
| manifest | `cells[].tier.T0…T3.{triangles,calls,bytes}` | number, chi phí admission theo tier |
| manifest | `corridor.samples[].{s,median}`, `corridorStart` | number + array tọa độ |
| manifest | `seam.{cells,cut,owner}` | array, array `[4780,8792]`, string `M1d` |
| budget | `schema` | `hp.doson.budget/1` |
| budget | `profiles.T0…T3.residentCells` → `cells` | number |
| budget | `profiles.T0…T3.radiusM` → `radius` | number |
| budget | `profiles.T0…T3.{triangles,calls,bytes}` | number, tổng resident |
| budget | `profiles.T0…T3.perCell.{triangles,calls,bytes}` | number, trần từng ô |
| CITYX | `cityxBudget(tier).sliceMs` | nguồn duy nhất của slice |

Chi tiết từng ô/tier và kiểu: `manifest_fields.json`, `budget_fields.json`. `budget_derived.json` được tính độc lập bằng LIMITS chép tay trước khi có runtime. T2M chỉ thông tin; windows/fits/ringSeam/cells của sidecar không quyết định admission.

## API được giao

| API | Hành vi |
|---|---|
| `DOSON_FLAG`, `dosonEnabled` | Chỉ giá trị URL `doson=1` bật |
| `dosonBudget` | TIER integer 0..3; min từng trường sidecar/CITYX; lỗi ghi file + JSON path |
| `dosonSelect` | Khoảng cách tới bounds, own tile trước, CITYX ranking bonus cho resident/pending; giữ trần radius cứng; deterministic; greedy theo mọi cap và perCell |
| `dosonContains` | Hợp các ô half-open, không dùng bbox chung |
| `createDosonLoader` | Một IO/build; abort/generation; progress/total watchdog; CITYX retry; fatal decoder/worker; iterator slicing; kiểm chi phí thực trước publish; dispose idempotent |
| `createDoson` | Flag-off/manifest 404 → null; lỗi manifest khác và mọi lỗi budget → throw; module CITYX Worker; root Group `doson` |
| `update`, `stats`, `dispose` | Pump theo slice CITYX; thống kê resident/pending/failures/totals/tài nguyên; hủy worker, tháo group và thu hồi geometry/material |
| `topAt`, `collide`, `groundAt` | Dựa vào buffer đã dựng và footprint; không nhầm seed của record Đồ Sơn với chiều cao CITYX |
| `zone()` | Duck-type `hp.zone/1`, contains/clamp/collide/groundAt; roads() = null |
| `attachGround()` | Caller chủ động gắn adapter kiểu cityx_surface: giữ receiver deck, max(deck,ground), chỉ tháo wrapper sở hữu |
| `buildDosonCell`, `createDosonResources` | Cùng đường dựng cho runtime/probe; ba material lớp dùng chung; không canvas/texture/program theo ô |

T0/T1 dựng ground 30 m từ buffer ground thật và giữ cắt tangent 10 km của M1b; T2/T3 giữ ground 15 m. Building/road buffer không đổi. Iterator finally thu hồi staging nếu bị hủy hoặc lỗi; geometry hoàn chỉnh vượt perCell hoặc phần tổng còn lại bị dispose và ghi failure.kind=budget.

## Ngân sách và probe thật

Mọi tổng và radius hiện **equal** giữa sidecar và CITYX; slice binding **cityx**, perCell binding **sidecar**. Không suy ngân sách từ gzip bytes.

| Tier | Budget cells / triangles / calls / bytes / radius / slice ms | PerCell triangles / calls / bytes | Resident maxima cells / triangles / calls / bytes |
|---|---|---|---|
| T0 | 4 / 80000 / 32 / 16777216 / 420 / 1 | 20000 / 8 / 4194304 | 4 / 25618 / 12 / 1844496 |
| T1 | 6 / 140000 / 48 / 25165824 / 520 / 1 | 23333 / 8 / 4194304 | 6 / 32542 / 18 / 2343024 |
| T2 | 12 / 300000 / 96 / 50331648 / 700 / 2 | 25000 / 8 / 4194304 | 12 / 69297 / 36 / 4989384 |
| T3 | 20 / 500000 / 160 / 83886080 / 900 / 3 | 25000 / 8 / 4194304 | 20 / 101080 / 60 / 7277760 |

Mỗi tier giải mã/dựng 107 ô qua chính cityx_worker.js (native gzip DecompressionStream) và buildDosonCell. Có 221 mẫu mỗi 50 m từ manifest và điểm cuối 11041 m (222 mẫu), mọi mẫu có ô; resident nhỏ nhất T0/T1/T2/T3 = 4/6/9/9. Mọi admission và maxima ≤ dosonBudget, từng ô admission ≤ perCell; T1 là tập con thực sự của T3 trên 222/222 mẫu stateless (camera=player, resident rỗng). Cost delta với manifest bằng 0. T3 chạy lại có cùng SHA-256 `8adf4b739ba21b8a4444ad7f1dc291ca1835b57ee86171e50bef57473e8f1c48`. Bằng chứng `probe_t0.json`…`probe_t3b.json`.

## A0–A6 và kiểm thử

- A0: requires.json, manifest_fields.json, budget_fields.json, budget_derived.json, a0_decode.json.
- A1: census.txt ghi tham chiếu BASE trước sửa. Census mở rộng phát hiện `tests/doson/m1a_doson.test.mjs:219–222` và `tests/doson/m1b_cells.test.mjs:258–260` liệt kê mọi JS; ngoại lệ cụ thể bên dưới.
- A2 test-first: base-red.tap có 0 đạt/18 lỗi/0 skip, assertion đầu của loader đúng `M1c dosonEnabled missing`, không SyntaxError/timeout. Một typo trong bản draft đầu được sửa trước khi triển khai; log draft giữ riêng ở base-red-initial-syntax.tap. Final 20/0/0 cả plain Node và preload register; detached BASE với đúng ba test cuối: 0/20/0 (`base-new-red.tap`); fixture có ba gzip cell, manifest và budget đúng tên trường/schema thật.
- A3: năm lệnh probe exit 0, đủ decode/coverage/caps/determinism như bảng; mọi resource count sau dispose bằng 0. Không browser/GPU trong gate riêng.
- A4: diff sáu tệp boot từ BASE exit 0; mapdata SHA-256 BASE=working `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0`. Pages selected 2005→2007, added đúng `[js/doson.js,js/doson_loader.js]`, removed=[], content/doson=[]; pages_diff.json, flagoff.json.
- A5: danh sách hồi quy chỉ định 51/0/0 sau ngoại lệ census. check_i18n_js --ci và ci_brand_grep exit 0; 9071 finding JS ratchet cũ, 0 chuỗi UI mới, brand content 0 hit.
- Selector: `SELECTOR_FULL_SKIPPED` vì fixture census chạm 49 test (>40); không chạy 1693-file full suite. `selection.json` giữ quyết định FULL gốc. Dùng chính reach/modesOf/stemHits của script đính kèm cho từng tệp đổi, cộng danh sách A5: 419 seed; CLI chính thức `--base 194f5a7b33163f27693f21fbf68795b3a9a66194 --run --no-cache --files-from selected_tests.txt --test-timeout 120000` chọn 433 tệp, full=false. Script host/attach cùng SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.
- Lượt selector đầu chạm cap 2400 s, exit124, sau bốn nhóm frontend và 102 tệp server hoàn tất; Node ghi checkpoint `server/test/jobs4_food.test.js`. Đã chạy tiếp đúng 138 tệp server còn lại bằng runTests của chính script, cùng concurrency/timeout, không chạy lại full suite. Đủ 433 tệp được chọn qua hai lượt; bằng chứng checkpoint và coverage ở selector_resume.json và selector_coverage.json. Dòng thật của lượt tiếp: `TEST_SELECT pass=1485 fail=3 files=138 ms=1843574 skip=4`. Ba lỗi NX140 đều tái hiện trên BASE, không sửa server hoặc ngưỡng RSS.
- Base/env: 27 assertion riêng biệt khớp detached BASE; so sánh giữ nguyên thông báo, số, properties và callsite repo; chỉ chuẩn hóa root, thời gian, stack scheduling Node và metadata PID/scratch/TAP digest của NX83 và hậu tố scratch NX140. Raw log giữ nguyên. Một lỗi census M1a phát hiện trong selector đã sửa bằng ngoại lệ dưới đây; M1a+M1b chạy lại 26/0/0 cả plain/preload. `base_env_comparison.json` phân biệt base/env và resolved-census.
- A6: 16 đường dẫn, ngoài WRITE_SET chỉ có hai census đã được cho phép (tổng 6 dòng); assertion byte-identical. 8/8 Provides, git diff --check đạt. self_review.md đối chiếu TASK 1–4/A0–A6; commit chỉ các đường dẫn được phép, không push. Provides và Pages được kiểm lại trên HEAD sau commit; SHA commit lưu ở commit.json.

## Base/env của selector

| Tệp | Assertion riêng biệt | Kết quả giống BASE |
|---|---:|---|
| tests/fix2fu_watchdog.test.mjs | 3 | ENOENT /proc |
| tests/nx20_hermetic_inputs.test.mjs | 1 | G5b khác biệt dấu phẩy động so fixture trên Mac |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Python prctl không có trên Darwin |
| tests/v2/fixtures/nxjc/rendered.test.mjs | 2 | Shared GPU lease timeout; đường headless/Metal đã được gọi, chưa mở browser |
| tests/v2/i1e_activation.test.mjs | 1 | ENOENT /proc trong supervisor |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Supervisor Linux |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Supervisor/startup ownership Linux |
| tests/v2/nx81_authority_fixture_lifetime.test.mjs | 1 | Không quan sát được live allocation barrier, giống BASE |
| tests/pages/build_pages.test.mjs | 2 | Release-plan refusal và dry-run với stub, không Wrangler thật |
| tests/pages/glb_parts.test.mjs | 1 | Release-plan refusal của OVERSIZE, giống BASE |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 | Fixture event barrier/interruption và timeout 120000 ms, giống BASE |
| server/test/nx140_gateway_seq_fuzz.test.js | 3 | Fault replay và child-rss-ceiling; BASE có cả lần đạt và lần vượt RSS, cùng planDigest |

27/27 lỗi riêng biệt có error/assertion chuẩn hóa khớp; source test giống byte. Parent subtest G5b được Node đếm thêm trong counter, không phải một nguyên nhân mới. NX140: base_server_nx140.tap tái hiện hai lỗi fault replay; base_nx140_seeded_1.tap tái hiện đúng child-rss-ceiling sau lần BASE đầu đạt; head_server_nx140_rerun.tap giữ cả lượt lặp HEAD. Không hạ giới hạn hoặc sửa server. Raw và normalization policy nằm trong base_env_comparison.json.

Fixture còn giữ handle sau lỗi /proc được dọn chỉ bằng PID có ancestry, birth và cwd đã xác minh thuộc phiên này; owned_signals.jsonl/deadline_signals.jsonl giữ proof. Một escalation bị từ chối khi cwd không còn xác minh được, không phát tín hiệu đó. BASE detached đã được gỡ sau đối chứng; base-worktree-remove.exit=0. Không đọc/xóa GPU lock hoặc tác động PID job khác.

## Incidental

Hai census thêm đúng hai tên `js/doson.js`, `js/doson_loader.js` tại bước liệt kê: `tests/doson/m1a_doson.test.mjs:219` và `tests/doson/m1b_cells.test.mjs:258`. M1a/M1b vốn cấm mọi JS nhắc content/doson khi runtime chưa tồn tại; TASK M1c bắt buộc fetch hai JSON. Đây là ngoại lệ census/allowlist do WRITE_SET và MAC HOST RULES cho phép, thay đổi chỉ vì hai tệp mới tồn tại. Tổng diff **6 dòng** (2 xóa, 4 thêm), không đổi bất kỳ dòng assertion, regex, kiểm nội dung/brand hoặc Pages nào. `incidental.diff`, `census_findings.json`, `write_set.json` ghi từng tệp và so sánh assertion byte-identical. Test doson_flagoff mới giữ biên module và byte boot. Không có incidental khác.

## Giới hạn và phần chờ

Hook main sau R1h; roads/seam/ring-B co-residency thuộc M1d/H4; T2M chỉ thông tin. Không ship content/doson trong Pages mặc định. Không đo GPU, FPS, hình ảnh hay điện thoại; không claim owner/visual approval. Không push/deploy/restart/install/download/paid API; không agent con. KNOWLEDGE.md và mọi nguồn street-plan giữ read-only.

## SHA mã và đầu vào

SHA commit cuối được lưu ở `commit.json` ngoài repo; Git blob dưới đây xác định mã được kiểm trước commit.

| Đối tượng | SHA |
|---|---|
| manifest SHA-256 | `2fd7212a47487fe2b7d211190fb596305c06e7d42f73e83706eb0f8d52f0392c` |
| budget SHA-256 | `9c39d0e8e7b15044a63d10e63015311d07bae38d0ddaeb48f8d880b56ff8cead` |
| js/doson.js Git blob | `a1f6bbc19d476f4ee3c606de5aaa237fc37c0596` |
| js/doson_loader.js Git blob | `b36da73b574aafe419ef5517db9329b11b7023ac` |
| tools/doson/m1c_probe.mjs Git blob | `518f5f0be6910f6d5bb5b1f5ce592acf0c3572c4` |

## M1cR (2026-11-13)

Xác minh riêng budget resident và cost cell ngay từ A0; sidecar đã merge là hợp đồng khi đặc tả cho phép rõ. Số byte gzip không phải byte geometry resident. Dựng/probe phải chung đường decode và build; không nhận một ô chỉ vì manifest báo vừa khi chi phí thật vượt cap. Census của gói dữ liệu cần nêu đúng hai chủ sở hữu runtime được phép, còn boot boundary được giữ bằng test byte và static import. Ghi bài học tại báo cáo vì KNOWLEDGE.md read-only.

STATUS: GO
