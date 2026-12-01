# NX113 — Công cụ báo cáo cân bằng B1 chỉ đọc

Đã triển khai `buildB1Report(options)` và CLI gọi parser I1g thật, mô phỏng trong
cùng tiến trình, đối soát capture và xuất hai báo cáo trong thư mục tường minh.
Trạng thái bàn giao công cụ và trạng thái cân bằng thực nghiệm được ghi riêng.
Capture tổng hợp đạt phạm vi tài chính không phải số đo thật, duyệt B1 hay quyền
chỉnh bảng kinh tế. Bằng chứng thực nghiệm còn thiếu là UNMEASURED, empirical GO=false.

BASE gốc hộp: `b7cc0fb7bbd57c171b8082309fd19d04812782d3`, lấy trước khi sửa bằng
`git rev-list --max-parents=0 HEAD`. Snapshot nguồn của facts:
`ad37da55eb9216e1214e1d3bed643e2f106bee81`; 11/11 hash và 29/29 đoạn trích khớp
nguồn dispatch. Commit regression đầu: `e499fa1`; commit implementation trung gian:
`d7e9363`. Candidate mã đã kiểm: `58e2d34`; SHA commit báo cáo cuối và hash sáu
tệp được lưu ngoài Git trong `final-git.json` và `final-owned-hashes.json`.

Primer đọc đầu tiên: `/work/attach/primer/PROJECT_PRIMER.md`. Đã đọc luật repo,
facts, owner-excerpts và plan-stub; MANIFEST 6/6 đạt. Binding APPROACH_NXZ trong
plan-stub ghi đè lane cũ: CPU hộp, không chạy soak/GPU, không phụ thuộc NX110–112.
Nguồn quyết định: GDD 6.1–6.6 và Q5 trong owner-excerpts; hợp đồng I1_BOTS 139–152;
`runSim` gates a/a2/b/c/d/e/h trong `tools/economy_sim_v2.mjs` 135–161.

## Phạm vi và cách dùng

Chỉ thay công cụ, hai test NX113, generator/README riêng và báo cáo này. Không sửa
runtime, simulator, bảng, cap, generated docs, queue/deps, KNOWLEDGE hoặc đường dẫn
bị cấm. Không cài gói, tải mạng, browser, push hay deploy.

```bash
node tools/v2/b1_report.mjs --input CAPTURE.jsonl --input COPY.jsonl --out-dir OUT --seed 113
```

API: `await buildB1Report({inputs:[path],outDir:path,seed:113,limits:{...}})` trả chính
giá trị JSON đã ghi. `seed` mặc định là 20261105 của simulator; seed capture được
giữ riêng trong identity từng run. `limits` chỉ được hạ mức kỹ thuật mặc định.
Chỉ ghi `b1_report.json` và `b1_report.md`; từ chối thiếu lựa chọn outDir, symlink, traversal,
đường dẫn nội bộ bị cấm, root/ancestor repo và một trong hai tên đã tồn tại.
Đặt chỗ độc quyền cả hai tên trước khi ghi, mode 0600, không ghi đè.

Input scope tường minh là `committed_finance_four_profiles`: capture/metadata hợp
lệ, phân loại đầy đủ, đủ it/vua/cham/u18 trong từng run, tỷ lệ Chăm, living mỗi
cohort và mọi ví không âm; các gate mô phỏng cũng phải đạt. Exit 0 chỉ cho scope
PASS; exit 1 cho target FAIL; exit 2 cho input sai hoặc required UNMEASURED.
Phần ownership/U18 policy/milestone/day-120/queue cần bằng chứng độc lập; chúng luôn
hiện UNMEASURED nếu capture v1 thiếu dữ kiện. Optional gaps không nâng empirical verdict.

Reader kiểm số byte UTF-8 trước decode và `parseV2BotLine`, dùng buffer dòng cố
định 32768 byte. Dòng phải kết thúc LF; CRLF được tính đúng byte gốc. Dòng trống,
UTF-8 lỗi, JSON/schema sai, dòng vượt trần hoặc dòng cuối chưa kết thúc đều lỗi
có path/line; không in nội dung đầu vào hay stack nhạy cảm.

Mỗi tệp phải là một capture hoàn chỉnh của một run. Kiểm sequence liên tiếp từ 0,
thời gian monotone và wall không lùi, tuple base/source/config/harness/seed bất biến,
projection hash nguồn nếu có, đầy đủ actor/reconciliation/stop khỏe. Recompute cả
6 count/sum của actor và stop, byte/line gốc, opening+net=closing và mọi balance
chain. Metadata thiếu không được suy ra cohort hoặc thời lượng chơi từ wall soak.

Khử bản sao receipt bằng `(runId,receipt)` chỉ sau kiểm thứ tự trên bản gốc; receipt
lặp trong bản gốc, bản sao khác nội dung, tệp thiếu stop hoặc hai capture khác cùng
runId đều bị từ chối. Chỉ các tệp hoàn chỉnh trùng byte được loại toàn bộ khỏi tổng.
HMAC actor luôn gắn runId; không liên kết thành cùng người qua run mới.

Labour lấy từ năm source của pay contract; passive chỉ cộng applied của nguồn/bucket
được xác nhận. `v2_till`, `till_collect`, `fleet_collect` là transfer. `front_refund`
và `start_money` tách riêng; action/retry/refusal không sinh tiền. Unknown hoặc thiếu
phân bổ là classification gap. `v2_daily_cost` gộp home/place/helper/driver nên không
được nhận thành living-only khi capture v1 không có loại thành phần.

Giới hạn kỹ thuật: 32 files/runs, 300000 rows/file, 600000 rows tổng, 128 MiB/file,
256 MiB tổng, 200000 unique receipts, 2000 actors/run, 8000 actor states và 64 MiB
state charge bảo thủ. Không eviction hay cắt số liệu. Đây không phải ngưỡng kinh tế,
đo heap chính xác hoặc kết luận hiệu năng. Tỷ lệ dùng so sánh số nguyên để giữ biên
30%, 15%, 25% và một đơn vị tiền.

## Mô phỏng và khoảng trống thực nghiệm

Import `loadSimTables` và `runSim`; tuyệt đối không gọi CLI simulator vốn ghi đè docs.
Giữ nguyên raw result, seed, assumptions, table/source hashes và identity capture.
Hai bản hash trước/sau gồm bảy bảng, simulator và hai generated docs không đổi.
SHA-256 simulator là `08d2ebe4e3bef5d089c2fe716621c56b3458aac7893b0648e290f09ddd16a4d8`;
hash từng bảng/docs nằm ở `protected-before.json`, `protected-after.json` và trong
cả hai báo cáo sinh ra. Provenance không chứa timestamp hiện tại hay ID ngẫu nhiên.

20 ô milestone dùng đúng a/a2 hiện có: mỗi món đủ tiền độc lập, startMoney 150000,
quality 1, không mua milestone, không passive, không owner rank. Vừa dùng giờ ±10%
và dải ngày hiện có; it/cham/u18 dùng max(10%,1 ngày), U18 rank gate giữ ở raw a2.
Không chuyển vài phút soak thành ngày chơi. Kết quả seed 113:

| Cohort | Outfit/basic/kha/vip/dai_gia: ngày mô phỏng | Front/queued hoàn tất |
|---|---|---|
| it | 6/4/14/28/78 | >400, right censored / 378 |
| vua | 2/1/4/7/20 | 199 / 152 |
| cham | 1/1/2/4/10 | 114 / 86 |
| u18 | 3/2/7/14/38 | 319 / 247 |

Thang front/queued hiện tại là 165100000/120100000, kiểm theo mục tiêu có sẵn
165M/120M ±2%. Chăm day-120 khi còn item dùng 20M/front và 20M+45M=65M/queued;
không áp ngưỡng Chăm lên cohort khác. Queue 1000 người/120 mặt tiền: served-only
mean 121.4349 ngày, median 66, p90 317; 708 unserved/right censored. Không tạo ngưỡng
chờ hoặc giá chủ dự án mới. Tất cả là xấp xỉ mô phỏng theo assumptions gốc. Bảng
day-120 đầy đủ ở `focused-final/balanced/b1_report.md`; Chăm front/queued còn
9680866.6667/54360866.6667, đều đã hết item nên điều kiện "khi còn món" không
được áp thành một trần ví mới. Biến thể cham_decay và u18_noboost vẫn giữ trong raw
runSim; các gate gốc a/a2/b/c/d/e/f/g/h đều PASS với seed 113.

## TASK và A1–A5

Bằng chứng ngoài Git: `/work/evidence/nxzd/`. Các command dài có deadline; output,
stderr và exit được giữ, các pipeline dùng pipefail/tee. Bảng tự kiểm từng TASK và
A1–A5 ở `self_review.md`; SHA/scope/trạng thái sau commit ở `final-git.json`.

| Gate | Kết quả và bằng chứng |
|---|---|
| A1 | PASS: deadline 60 `check.mjs inputs`; deadline 120 `check.mjs requires BASE`. `a1-inputs.log`, `a1-requires.log`, exit 0; MANIFEST 6/6, exports 8/8. Log I1g/G0d và DEPS_OK thuộc trusted pre-admission check theo task; hộp không có lịch sử noibo và không dựng log thay thế. |
| A2 BASE | Expected red: `deadline.mjs 900 node --test --test-concurrency=1 tests/v2/nx113_b1_report.test.mjs`; 1 pass/20 fail, chỉ thiếu owned module. `base-red.tap`, exit 1, không fixture/dependency error hoặc timeout. |
| A2 final | PASS: `a2-final.tap`, 21/21, exit 0; `controls-final.tap`, 23/23, exit 0. Cả 44 test không skip/TODO. Test đầu giữ nguyên CLI 32%, ô FAIL và exit 1 từ commit regression đầu; chỉ sửa tên/comment sai của một test multibyte, không hạ assertion. |
| A3 | PASS: `focused-final/summary.json`; balanced exit 0/scope PASS/empirical UNMEASURED; 32% exit 1/ô FAIL; malformed và multibyte exit 2/path-line 2. Báo cáo JSON/MD đạt và trượt, input tổng hợp cùng stdout/stderr/exit riêng được lưu ở `focused-final/`. Hash protected trước/sau bằng nhau. |
| A4 | PASS quy trình chọn lọc, không có lỗi mới: `test-selection-final.json` và `test-selection-recheck.json` đều full=false, cùng 35/1315 tệp. `a4-final-selected.log`: 391 pass/1 inherited fail/20 skip, exit 1; riêng nhóm v2 201/201, không skip/TODO. E10 census hỏng giống BASE tại tests/npc5/nk1b.test.mjs host path; đối chiếu exact test cách ly ở `comparisons/e10-base-register.tap`, `e10-final.tap` và `e10-comparison.json`. |
| A5 | PASS cả 8 REQUIRES, 2 Provides, scope sáu tệp và brands; `a5-report-recheck.log`, exit 0. Bản chốt được kiểm lại ở `a5-final.log` và sau commit ở `a5-after-commit.log`; không có waiver hoặc sửa shared file. |

Literal lượt chọn lọc cuối và lượt trước (không trình bày lỗi inherited thành PASS):

```text
TEST_SELECT pass=391 fail=1 files=35 ms=1272149 skip=20
TEST_SELECT pass=336 fail=1 files=34 ms=1231518 skip=20
```

Các controls bổ sung kiểm 32768/32769 byte, UTF-8 lỗi, cap APPLIED/bucket sai,
source projection sai, metadata thiếu, actor age thiếu, âm ví mở đầu, tất cả sáu
count/sum của từng actor và stop, byte/line gốc, thiếu tick, capture lặp chưa hoàn
chỉnh, duplicate receipt trong tệp gốc, run khác không được gộp để lấp cohort và
một run trượt không được ẩn bằng aggregate. Hai output byte-identical khi đổi
đường dẫn input/output nhưng giữ byte và seed. Unknown sources giữ classification gap.

Lệnh chọn test từ gốc repo:

```bash
node /work/attach/NXZd-in/deadline.mjs 180 node /work/attach/primer/test_select.mjs --base b7cc0fb7bbd57c171b8082309fd19d04812782d3 --json --no-cache
node /work/attach/NXZd-in/deadline.mjs 1800 node /work/attach/primer/test_select.mjs --base b7cc0fb7bbd57c171b8082309fd19d04812782d3 --run --no-cache
node /work/attach/NXZd-in/deadline.mjs 120 node /work/attach/NXZd-in/check.mjs final b7cc0fb7bbd57c171b8082309fd19d04812782d3
```

Lệnh test bổ sung và nghiệm thu sau commit:

```bash
NX113_EVIDENCE_DIR=/work/evidence/nxzd node /work/attach/NXZd-in/deadline.mjs 900 node --test --test-concurrency=1 tests/v2/nx113_ingest_controls.test.mjs
node /work/attach/NXZd-in/deadline.mjs 2700 node /work/attach/primer/accept_check.mjs --tag NXZd --report docs/NX113_REPORT.md --tests-timeout-sec 2400 --out /work/evidence/nxzd/accept-check.json
```

Đối chiếu inherited E10 dùng đúng test và preload `--import ./tests/net/register.mjs`
trên BASE trong scratch cách ly; BASE và candidate đều 2 pass/1 fail cùng defect,
không reset checkout. Các skip môi trường của test kế thừa không phải bằng chứng
cho input vắng; test riêng NX113 có 0 skip/TODO. Không chạy full suite, broad glob
hoặc npm test. Danh sách chọn cuối lưu nguyên ở `selected-files-final.txt`.

Không sửa lỗi E10 ngoài scope hoặc bỏ test được chọn. Không có render edit nên
diag/GPU không áp dụng. Không có live host capture, soak hay phê duyệt cân bằng B1.
Nghiệm thu sau commit dùng `accept_check.mjs` nguyên bản; kết quả chính xác được
giữ ở `accept-check.json`, `accept-check.log`, `accept-check.exit` và tự kiểm cuối.
Bàn giao công cụ GO dựa trên regression/failure controls, nguồn và scope; empirical
balance vẫn UNMEASURED/non-GO, chưa có dữ liệu live hoặc quyền chỉnh kinh tế.

Bài học append-ready: B1 cần đối soát capture gốc trước dedupe, giữ HMAC theo run,
tính APPLIED passive độc lập với chuyển két và giữ denominator labour gross.
Source gộp không đủ phân loại phải còn UNMEASURED; simulator PASS không bù được
thiếu bằng chứng sở hữu/U18/milestone. Import simulator trong process tránh sửa
generated docs từ nhánh CLI. Giữ bài học ở báo cáo riêng theo WRITE_SET.

STATUS: GO
