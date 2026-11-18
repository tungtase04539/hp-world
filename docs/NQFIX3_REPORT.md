# NQFIX3 — sửa các phát hiện NQVERIFY2 trước lễ 20/11

**Kết luận: GO.** Đã sửa năm phát hiện M1/M2/L1/L2/L3 và mục copy; không còn test đỏ trong phạm vi nhiệm vụ.

- Nhánh: `mac/NQFIX3`; base ghim: `327caf873397f7252f59c6659816b099befb2479` (hotfix line). Không dùng ref `noibo`.
- Đọc `CLAUDE.md`, các mục NQ liên quan trong `KNOWLEDGE.md`, báo cáo NQVERIFY2 và `evidence/escape_probe.mjs`; đối chiếu hai ảnh Safari của lượt soát.
- Thực hiện và kiểm chứng khoảng 15 phút, từ 13:50 UTC ngày 18/11/2026. Mọi lệnh kiểm thử dài có timeout; chạy từng file, không có tác tử con.
- Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/NQFIX3/evidence/`. Báo cáo này được sao nguyên byte sang `E/NQFIX3_REPORT.md` và `jobs-out/NQFIX3/NQFIX3_REPORT.md`.

## Từng phát hiện

| Mục | Tái hiện và nguyên nhân | Sửa và kiểm chứng |
|---|---|---|
| M1 — Esc trong lớp | Có. Probe dùng controller và classroom thật, dispatch tôn trọng `stopImmediatePropagation`: qua hành lang rồi `changeCell` làm listener controller chạy trước listener lớp. Base thoát phòng khi Esc đóng clock/fan/light/TV. | `classroom.js` cung cấp `handlesEscape()`; controller nhường riêng Esc khi callback trả true. Bốn loại tương tác × hai đường vào đều đạt: Esc đầu đóng note/TV và giữ cell, Esc tiếp theo rời phòng; W vẫn di chuyển. `tests/nq/nqfix3_escape.test.mjs`: base 4 pass/4 fail, nhánh 8/8, cả hai mode. |
| M2 — toast che timeline | Có. Base hit-test thẻ ở `(189,249.78)`, cỡ `554×55.80`, trả `hit:false` tại 932×430. Toast nội thất z=10001 cao hơn modal timeline z=1450. | `install.js` xếp hàng toast bước khi modal NQ mở; tracker/chip/chuông cập nhật ngay. Khi đóng modal, xả hàng với khoảng 5200 ms, dùng locale hiện tại; dispose xoá hàng. Block gồm timeline, ảnh lớp/preview, board/wall, keepsake, role picker, teacher và reader/activities. CSS NQ riêng bảo vệ cả toast đã hiện trước khi mở modal; toast ngoài modal giữ hành vi cũ. Pure Node kiểm tiến độ tức thì, đổi modal, root hidden, không lặp, giãn hàng và dispose. Browser dùng glue, tracker, toast và timeline thật: năm exhibit → mở timeline, cả bốn thẻ sau cuộn và hai nút footer hit được. |
| L1 — NQ OFF kéo helper | Có. Graph static của feedback kéo `site.js`, `shared/ceremony.js` và JSON; hai contract cũ đỏ trên base. | Chỉ giữ import tĩnh `flag.js`; ba helper/data import động sau `nqEnabled`. `nqReady` hoãn survey trong lúc tải, giải phóng khi tải lỗi; flag OFF không nạp helper và không dùng marker NQ để hoãn survey. `nqfix3_copy_off` + `nqfix3_feedback` đỏ trên base/xanh trên nhánh. Cả 62 case feedback cũ và hai contract xanh, không đổi assertion của contract. |
| L2 — clock giữ locale cũ | Có. Trong cùng phút, đổi VI→EN vẫn trả dòng Việt trên base vì key chỉ gồm phút/pha. | Thêm locale vào invalidation key ở `install.js`. Test installation thật kiểm chip và bảng phấn đổi ngay, một texture update khi đổi ngôn ngữ, 100 frame tiếp theo không vẽ lại, đổi về VI cập nhật đúng. Không sửa `view.js`. |
| L3 — coach che keepsake | Có. Browser tạo coach thật đang hoạt động; base có computed display `block` khi keepsake mở. Selector cũ thiếu keepsake. | Block NQFIX3 cuối `css/nq.css` ẩn coach/resident coach/caption khi `[data-nq-keepsake]` mở. Ở 430×932: ảnh, nút tải và nút đóng hit được; coach tự hiện lại sau khi đóng card. Không sửa CSS coach toàn game. |
| Copy | Có. Base còn câu “Vừa chụp xong” dù giới hạn được ghi khi Start, trước capture. Ba câu tặng hoa còn “một thầy cô”. | `classphoto.labels.startWait` đổi đúng cặp VI/EN được chỉ định; `integration.flowerClaimed`, `flowerHolding`, `roles.activities.flowers.hint` dùng “một thầy hoặc cô”. English của hoa và `keepsake.person` giữ nguyên. Test copy mới đỏ trên base/xanh trên nhánh; test Start/cancel/cooldown cũ xanh với bốn literal được cập nhật. |

Vị trí chính: `js/nq/interior/controller.js:358`, `js/nq/rooms/classroom.js:84`, `js/nq/glue/install.js:147`, `:164`, `:259`, `js/demo_feedback.js:85`, `css/nq.css:129`, `content/nq/classphoto.json:27`.

## Regression đỏ trên base, xanh trên nhánh

Đối chứng cuối dùng **nguyên byte của tám file product/content tại base ghim**, replay tuần tự trong worktree; giữ nguyên các test mới để so cùng oracle. Mọi file khác trong runtime vốn đã ở base. Sau đối chứng, khôi phục bản sửa và đối chiếu SHA-256, không stash/rebase/chuyển nhánh. Chi tiết ở [base_replay.json](/Users/macstudio/hp-world-work/jobs-out/NQFIX3/evidence/base_replay.json), [base_results.json](/Users/macstudio/hp-world-work/jobs-out/NQFIX3/evidence/base_results.json), [source_hashes.json](/Users/macstudio/hp-world-work/jobs-out/NQFIX3/evidence/source_hashes.json).

| Test mới | Base plain / preload (pass, fail) | Nhánh plain / preload |
|---|---|---|
| `nqfix3_escape` | 4,4 / 4,4 | 8/8 / 8/8 |
| `nqfix3_glue` | 0,7 / 0,7 | 7/7 / 7/7 |
| `nqfix3_copy_off` | 0,2 / 0,2 | 2/2 / 2/2 |
| `nqfix3_feedback` | 0,3 / 0,3 | 3/3 / 3/3 |
| `nqfix3_layout` | 0,2 / 0,2 | 2/2 / 2/2 |

Tổng test mới: **22 case mỗi mode**; base đỏ 18 case mỗi mode, bốn case vào thẳng classroom vốn đã đúng. Nhánh xanh 22/22 mỗi mode. `nq14rfu` chuyển 7 pass/1 fail → 8/8, `nqname_identity` chuyển 6 pass/1 fail → 7/7 ở cả hai mode. Các log đối chứng cuối nằm trong `evidence/base/`; bản chạy nhánh nằm trong `evidence/tests/`. Layout cuối được chạy lại plain trên GPU thật và preload trên CPU sau khi khôi phục source.

## Bộ kiểm thử được chọn

**40 file, 79 lượt file/mode, 0 lượt đỏ; 989 case pass, 4 skip, 0 fail/cancelled.** Mỗi file chạy plain và `--import ./tests/net/register.mjs`, ngoại trừ `nqclass2` chạy plain **một lần** theo chỉ dẫn cho build chậm (146,94 s). Tổng thời gian các lượt khoảng 395 s.

Đủ 18 file yêu cầu: `nqqa1_solo`, `nq01_controller`, `nqclass1`, `nqclass2`, `nqpolish1_feedback`, `nqpolish2_rooms`, `nqpolish2_timeline`, `nqpolish2_layout`, `nqa12_passport`, `nqa12_clock`, `nqa34_keepsake`, `nqphoto2_start_limit`, `nqqa2_classphoto`, `nq13_integration`, `nq14rfu`, `nqname_identity`, `nq18_role`, `nq09_visit`. Bổ sung test tham chiếu trực tiếp các file đổi, năm regression mới và hygiene của evidence. Danh sách cùng lý do: [test_selection.json](/Users/macstudio/hp-world-work/jobs-out/NQFIX3/evidence/test_selection.json); từng kết quả: [test_results.json](/Users/macstudio/hp-world-work/jobs-out/NQFIX3/evidence/test_results.json); tổng hợp: [test_summary.json](/Users/macstudio/hp-world-work/jobs-out/NQFIX3/evidence/test_summary.json).

Bốn skip là hai case rig tùy chọn của `nqod5_extras` ở mỗi mode: `NQOD5_MESHY` chưa đặt, cần bộ Meshy staged. Đây là nhánh skip sẵn có của test; các case stand-in đều đạt. Không có test đỏ cần phân loại base/env. Browser regression hiện hữu được chạy Chromium headless theo yêu cầu.

Theo chỉ dẫn **ORCHESTRATOR 18/11 trong chính spec NQFIX3**, không chạy selector dài 53 phút hoặc full suite. Chỉ dẫn này cụ thể và đến sau yêu cầu selector chung của host. Dòng dưới ghi quyết định bỏ selector, **không phải kết quả một lần chạy selector**:

```text
TEST_SELECT SKIPPED reason=NQFIX3_ORCHESTRATOR_2026-11-18 targeted_files=40 full=no
```

Không có quyết định FULL từ selector, nên không gán `SELECTOR_FULL_SKIPPED` hoặc dựng số pass/fail giả cho selector.

## Ảnh GPU và hit-test

Lệnh riêng, dưới GPU lease duy nhất, timeout 1800 s:

```text
HPW_NO_DEPLOY=1 HPW_GPU_SLOTS=1 NQFIX3_GPU=1 \
NQFIX3_SHOTS=/Users/macstudio/hp-world-work/jobs-out/NQFIX3/evidence/gpu \
TMPDIR=/Users/macstudio/hp-world-work/tmp/NQFIX3 \
HPW_TEST_TMP_ROOT=/Users/macstudio/hp-world-work/tmp/NQFIX3 \
timeout 1800s node tools/qa/gpulock.mjs run -- node --test tests/nq/nqfix3_layout.test.mjs
```

Renderer: **ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**. Hai case đạt; **0 page errors**. Chromium dùng GPU thật, không SwiftShader/D3D11. Máy chủ fixture chỉ ở loopback, cổng tự cấp; ảnh kiểm đúng các component sản phẩm/glue/CSS với tracker và coach thật, không phải ảnh một lượt chơi toàn thế giới hoặc thiết bị iOS vật lý.

- M2: [timeline với step toast đang chờ, 932×430](/Users/macstudio/hp-world-work/jobs-out/NQFIX3/evidence/gpu/timeline_pending_step_932x430.png), [sáu hit-test + pending=true + errors=[]](/Users/macstudio/hp-world-work/jobs-out/NQFIX3/evidence/gpu/timeline_pending_step_932x430.json).
- L3: [keepsake khi coach đang hoạt động, 430×932](/Users/macstudio/hp-world-work/jobs-out/NQFIX3/evidence/gpu/keepsake_active_coach_430x932.png), [hit-test + errors=[]](/Users/macstudio/hp-world-work/jobs-out/NQFIX3/evidence/gpu/keepsake_active_coach_430x932.json).
- [Log GPU](/Users/macstudio/hp-world-work/jobs-out/NQFIX3/evidence/gpu_layout.log); [layout preload cuối](/Users/macstudio/hp-world-work/jobs-out/NQFIX3/evidence/final_layout_import.log). Đã mở xem cả hai ảnh.

## Test oracles updated

Chỉ đổi bốn literal theo **NQFIX3 mục 6**, vốn yêu cầu đổi `labels.startWait` và test trích câu cũ. Không đổi logic, thời lượng, trạng thái disabled, số request hoặc assertion liên quan khác:

| File:line | Trước | Sau |
|---|---|---|
| `tests/nq/nqphoto2_start_limit.test.mjs:127` | `Vừa chụp xong — chờ 40 giây rồi mở ảnh mới nhé.` | `Bạn vừa mở một lượt chụp — chờ 40 giây rồi mở lượt mới nhé.` |
| `tests/nq/nqphoto2_start_limit.test.mjs:131` | `Vừa chụp xong — chờ 40 giây rồi mở ảnh mới nhé.` | `Bạn vừa mở một lượt chụp — chờ 40 giây rồi mở lượt mới nhé.` |
| `tests/nq/nqphoto2_start_limit.test.mjs:133` | `Vừa chụp xong — chờ 39 giây rồi mở ảnh mới nhé.` | `Bạn vừa mở một lượt chụp — chờ 39 giây rồi mở lượt mới nhé.` |
| `tests/nq/nqphoto2_start_limit.test.mjs:134` | `Just finished a photo — wait 39 s before starting another.` | `You recently started a photo session — wait 39 s before starting another.` |

Harness async duy nhất: `tests/nq/nqpolish1_feedback.test.mjs:18` resolve URL import động trong hàm trích nguồn; `:26` chờ `init(ctx).nqReady`. Đây là thay đổi harness được **mục 3** cho phép; giữ nguyên cả 62 case và mọi assertion. Hai contract OFF không bị sửa.

## Incidental và phạm vi

Không có incidental edit/census repin. Tám file sản phẩm/nội dung nằm đúng WRITE_SET; thêm năm `tests/nq/nqfix3_*.test.mjs`, sửa hai test được phép, append tám dòng `KNOWLEDGE.md`, và báo cáo được yêu cầu. Prefix byte của `KNOWLEDGE.md` so với base giữ nguyên, gồm line endings cũ.

11 file JS/MJS thay đổi đều qua `node --input-type=module --check < file` ([syntax.json](/Users/macstudio/hp-world-work/jobs-out/NQFIX3/evidence/syntax.json)). `git diff --check` sạch. `nq13_integration` qua gate UiText; các câu content vẫn đi qua các renderer UiText hiện hữu. Không đổi `js/main.js`, `js/ui/*`, `css/interior.css`, `css/coach.css`, timeline/classphoto implementation, server hoặc `keepsake.person`.

Chỉ commit trên nhánh công việc. Không push/deploy/release, không truy cập production/auth homes/Docker, không gửi tín hiệu tới tiến trình khác. Browser/server của probe đóng bằng lifecycle của runner; thư mục test tạm riêng đã dọn. `E/` không được đưa vào commit.

STATUS: GO
