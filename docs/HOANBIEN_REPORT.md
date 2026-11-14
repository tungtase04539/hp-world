# HOANBIEN — kiểm tra trước khi dựng, 2026-11-14

Không dựng hoặc bật module: cổng phạm vi bị chặn bởi việc tiếp nối đang hoạt động có chung tệp. Báo cáo này không chứng nhận chất lượng hình ảnh, hiệu năng hoặc khả năng phát hành.

- Nhánh: `mac/HOANBIEN`.
- BASE/HEAD trước sửa: `ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b`.
- E: `/Users/macstudio/hp-world-work/jobs-out/HOANBIEN`.
- Chỉ thay đổi được commit: `docs/HOANBIEN_REPORT.md`. Không sửa runtime, test oracle, ngân sách, queue, dependency, nhật ký điều phối hoặc KNOWLEDGE.

## Cổng phạm vi và phụ thuộc — FAIL

Đã đọc CLAUDE và KNOWLEDGE §3, §5b, §8. Cả **19/19 REQUIRES** khớp trên BASE; kết quả chi tiết trong `E/preconditions.json`.

`E/scope.json` lưu hash đặc tả, WRITE_SET, phạm vi việc tiếp nối, giao tệp, trạng thái tiến trình, hash tệp được bảo vệ, graph thực tế và graph đề xuất. Tại thời điểm kiểm tra, `NHAKEN2FFU` đang hoạt động (PID 10278, bản ghi trạng thái còn mới; chỉ đọc trạng thái, không gửi tín hiệu).

Xung đột được ghi trực tiếp trong `macq/jobs/NHAKEN2FFU/task.md:18`: nhiệm vụ 1 sửa `js/lm/registry.js`, `tests/nx142_lm_budget.test.mjs`, và guard A11. Cả ba thuộc WRITE_SET HOANBIEN. Phạm vi kế thừa NHAKEN2 còn giao `js/lm/index.js`; `scope.json` phân biệt phạm vi kế thừa với phần mở rộng ghi rõ trong FU.

Hai hợp đồng trần tổng khác nhau:

| Nguồn | T3 | T1 |
|---|---:|---:|
| BASE hiện tại | 300000 | 130000 |
| HOANBIEN §3 | 314000 | 135000 |
| NHAKEN2FFU nhiệm vụ 1, quyết định chủ dự án 14/11 18:55 | 340000 | 142000 |

Không tự chọn hoặc áp dụng quyết định của việc khác. Tệp dependency đọc được là `/Users/macstudio/hp-world-work/phaseD/deps.json`, SHA-256 `f9f60ae96e33651f2e2e134fd488b6a71b89e0495a047edd4c45867754f398e3`. Tệp này không có HOANBIEN, NHAKEN2, LTSTADEXT, THCSNQ2 hoặc RGBUILD2. Không tìm thấy bản ghi HOANBIEN `AFTER`/`DEPS_OK` trong các queue và gate log được kiểm tra. Đây là giới hạn bằng chứng trên Mac; không khẳng định graph trên máy điều phối khác không tồn tại.

Graph đọc được không có chu trình; thêm đề xuất `HOANBIEN → [NHAKEN2, LTSTADEXT]`, `THCSNQ2 → HOANBIEN` cũng không tạo chu trình. Tuy nhiên, việc cài đồng thời deps+AFTER, không có giao WRITE_SET ACTIVE, và không có đường phụ thuộc từ RGBUILD2 **chưa được chứng minh**. Không đủ điều kiện DEPS_OK. Không sửa các tệp điều phối vốn chỉ được đọc.

Predecessor đã có trong lịch sử BASE: NHAKEN2F tại `ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b`, LTSTADEXT tại `61a4a13e2a86259d29fbca98566e9e4ee669c5a2`. Các FU vẫn phải được tính khi soát thứ tự.

## Khảo sát và chẩn đoán nền

`E/map-inventory.json` chụp dữ liệu thật của hồ `r18133682`, lỗ đảo và sáu way đường đã chỉ định. Các way đều có nửa lòng đường 2,75 m và vỉa hè 2 m theo xsection hiện tại. Mép bờ tây trong vùng camera đi qua các chỉ số 51–60, gồm chỗ đổi hướng ở 53–55 và 58–60. Đây là kiểm kê ban đầu, **chưa phải survey đã hiệu chuẩn**.

Đã xem trực tiếp **14/14 ảnh MAC_ATTACH**, tất cả 1448×1086. `E/photo_inventory.json` lưu hash và nhận xét từng ảnh; `E/survey.json` giữ nguyên 112 đỉnh ngoài, lỗ đảo 11 đỉnh và hash dữ liệu hồ. Quan sát chính: lát granite xám/trắng có ô sẫm; lan can vòm lồng thoáng giữa trụ kem; một cầu đèn trắng trên cột tối; phía sau chuyển sang gạch đỏ, cỏ và tán cây có đáy phẳng. Ảnh 107 có đoạn ngắt lan can cần kiểm kê trước khi tạo rào liên tục; 110–112 có lối gạch cắt qua cỏ và các kiểu chống cây riêng biệt. Không dùng ảnh làm texture và không đọc `refs/owner_photos`.

Survey này ghi rõ **PRELIMINARY / chưa đạt nghiệm thu**. Chưa có bốn ties/view, residual camera, kích thước hiệu chuẩn, polygon claim, census cây đã cài hoặc dedup toàn world. Các khoảng kích thước trong survey chỉ là prior từ đề bài; không trình bày như số đo ảnh. Camera seeds chưa đóng băng thành camera đạt chuẩn. Không cộng cây từ các ảnh chồng góc để suy ra số lượng cây thế giới.

Tạo hồi quy chẩn đoán mới ngoài checkout, `E/preclaim_regression.test.mjs`. Nó gọi trực tiếp API runtime BASE `lmActiveList()` và `lmProcSites()` mà world dùng; không import module hoanbien vắng mặt, không thay bằng builder rỗng và không skip. Hai assertion tính năng kiểm activation mặc định đúng một lần và preclaim trước fabric. Cây BASE tại `E/base` được trích từ commit ghim (`js`, `lib`, `content`, `tests/net`); đây là snapshot đủ cho audit API, không phải checkout nghiệm thu A1/A4 đầy đủ. Cả plain Node và preload đều **đỏ đúng hai assertion, exit 1, không lỗi import hoặc skip**. Runtime worktree chưa sửa cũng đỏ đúng hai assertion đó. Lệnh, ROOT và TAP nằm trong E. Chẩn đoán này không thay thế bộ kiểm hình học/pixel A1.

## Kiểm thử và ngân sách

Mọi lệnh dài đi qua `python3 E/D <seconds> <command...>`; deadline chung 180 phút, kiểm ancestry/start/cwd trước khi có thể gửi tín hiệu cho nhóm tiến trình do wrapper tạo. Hai lệnh timeout (brand scan và batch hồi quy nền) chỉ dừng nhóm tiến trình của chính lệnh đó sau kiểm tra quyền sở hữu; kiểm tra sau đó không còn tiến trình trong hai nhóm. Không mở server/browser để nghiệm thu candidate.

`D 300 node tools/lm_check.mjs --json E/lm-base.json`: **PASS, exit 0** trên nguồn runtime chưa thay đổi so với BASE.

| Tier | Tổng geometry của registry | Trần BASE | HVT, ngoài tổng |
|---|---:|---:|---:|
| T3 | 298513 | 300000 | 58326 / 5 calls |
| T1 | 129978 | 130000 | 58326 / 5 calls |

Checker này không bao gồm toàn bộ cây được cài qua world hook; không dùng số trên làm chứng nhận scene budget. Batch tám tệp A3 trên runtime BASE kết thúc **TIMEOUT, exit 124, 602,6 giây**: 33 pass, 3 fail, 3 cancelled, 0 skip. TAP tại `E/baseline-regressions.tap`:

- A11, release guard và CIFIX83 đã pass các ca được báo.
- A10 `tests/a10_lm_night.test.mjs:52`: hash buffer không khớp snapshot, ngay trên runtime chưa sửa; chưa quy kết nguyên nhân nền tảng.
- NX142 cả T3/T1 `tests/nx142_lm_budget.test.mjs:91`: `total+flames <= LM_TOTAL_BUDGETS[tier]` thất bại trên BASE. Không nới cap hoặc assertion để vượt qua.
- `tests/pages/rel2_release_blockers.test.mjs`, `tests/pages/rg2_release_policy.test.mjs`, `tests/wlake_lakes.test.mjs` bị cancelled khi hết deadline; không ghi là pass.

`D 180 node tools/ci_brand_grep.mjs`: **TIMEOUT, exit 124**, chưa trả kết luận. `D 180 node tools/waterbfs.mjs`: **PASS, exit 0**, cả năm đích tới được; ảnh debug nằm trong `E/debug/water_debug.png`.

Các lỗi nền và timeout không được dùng để tuyên bố có regression do runtime HOANBIEN: không có thay đổi runtime. Chúng cũng không được miễn trừ để tuyên bố nghiệm thu hoàn tất.

Selector preview đã pass với **full=false, 41/1814 tệp được chọn**, changed chỉ có báo cáo. Run dùng base SHA ghim, `--run --no-cache`, timeout 5400 giây; không full suite. Lệnh: `python3 E/D 5400 node /Users/macstudio/hp-world-work/macq/jobs/HOANBIEN/incoming/inputs/box-attach/primer/test_select.mjs --base ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b --run --no-cache`. Header literal:

```text
TEST_SELECT_INFO base=ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b changed=1 selected=41/1814 full=no graph_ms=26956 parsed=5228 reparsed=5228
```

Run kết thúc **exit 1**, không timeout. Các dòng kết thúc literal:

```text
TEST_SELECT_FAILED tests/pages/build_pages.test.mjs
TEST_SELECT pass=702 fail=2 files=40 ms=1183546 skip=8
```

Hai lỗi đã replay bằng chính test gốc, cùng Node/deps, tại checkout BASE sạch `E/base-replay` (sparse, không lấy audit/ảnh tham chiếu):

`D 600 node --test --test-name-pattern 'kế hoạch dựng từ HEAD: không lỗi|deploy_pages: giữ cổng' tests/pages/build_pages.test.mjs`, cwd `E/base-replay`: **exit 1, 2 fail, 0 cancelled, 0 skip**.

- `tests/pages/build_pages.test.mjs:175`: danh sách lỗi source-policy của `planBuild(HEAD)` giống byte với selector; SHA-256 của mảng lỗi `70ab40f78d7c624092d5eae9fa2809ba026ff29db8d979ad8d86690f0053e669` ở cả hai lần.
- `tests/pages/build_pages.test.mjs:449`: publication guard trả 1 thay vì 2 ở cả hai lần; test dùng `stub_wrangler`, không triển khai hoặc đọc tài khoản Cloudflare.

Ghi hai lỗi này là **base/env**, không quy cho report HOANBIEN và không khẳng định nguyên nhân chỉ có trên Mac. `E/base-replay.json`, `E/base-pages-replay.tap`, `E/base-pages-parity.json` lưu SHA, nguồn giống byte và so sánh assertion. Không sửa policy hoặc test. Selector còn ghi `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: fixture phụ thuộc `/proc`; **base/env**, laptop chạy lại Linux. Chờ slot không phải lý do NO-GO.

## Ma trận nghiệm thu

| Gate | Trạng thái | Bằng chứng / giới hạn |
|---|---|---|
| A0 Requires | PASS | `preconditions.json`, 19/19 |
| A0 phạm vi/DEPS_OK | FAIL | `scope.json`, giao FU đang hoạt động, chưa có thứ tự đã cài |
| Survey đầy đủ, dedup, camera/ties trước build | NOT RUN | Dừng trước build vì A0; inventory ban đầu không đủ chứng nhận |
| A1 buffer/pixel/UV/support/collision/worker/cache/fallback/mutant | NOT RUN | Chỉ có hồi quy activation/preclaim chẩn đoán; chưa có candidate |
| A2 checker toàn registry BASE T1/T3 | PASS | `lm-base.json`, `lm-base.log`; không tính thay cho scene/plants |
| A2 module hoanbien/T0/T2/scene delta | NOT RUN | Không gọi checker module vắng mặt làm bằng chứng đỏ |
| A3 selection | FAIL — 2 base/env | 41/1814 chọn, 40 tệp chạy, full=false; 702 pass/2 fail; replay BASE giống nhau |
| A3 regression/release gates bổ sung | FAIL / TIMEOUT | 33 pass, 3 fail, 3 cancelled trên runtime BASE |
| A4 plates/camera residual/scores/controls | NOT RUN | Không mở GPU khi chưa được phép dispatch build |
| A5 Metal/perf windows/diag | NOT RUN | Không có candidate; không đưa ra tuyên bố GPU hoặc hiệu năng |
| A6 brand | TIMEOUT | Exit 124 ở 180 giây; không có kết luận |
| A6 waterbfs | PASS | Exit 0, 5/5 đích |
| A6 preservation | PASS | 18 hash được bảo vệ giữ nguyên; chỉ báo cáo thay đổi |
| A6 diff | PASS | `git diff BASE --check` exit 0; một tệp báo cáo trong WRITE_SET |
| A6 commit / mirror | Báo cáo duy nhất | Commit trên `mac/HOANBIEN`; SHA và trạng thái cuối tại `E/delivery.json`, report E giống byte |
| Provides module/site/materials/registration | NOT PROVIDED | Chủ động không cài runtime khi A0 bị chặn |

Không có seed/camera đã hiệu chuẩn, score, delta scene, thời gian khung hoặc kết luận walkability để báo cáo. Không waivers. Chưa đạt các gate bắt buộc nên không thể GO.

## Test oracles updated

Không có. Giữ nguyên toàn bộ assertion và SHA ngoài báo cáo.

## Incidental

Không có. Không commit QA, ảnh, snapshot BASE hoặc script bằng chứng.

## HOANBIEN (2026-11-14)

Bài học: kiểm cả FU đang hoạt động trước khi đăng ký landmark mới. Một predecessor đã gộp không đủ để cho phép sửa registry/A11/NX142 nếu FU đang thay chính hợp đồng tổng. Cần bản ghi deps+AFTER và một quyết định trần nhất quán trước khi tiếp tục. KNOWLEDGE giữ nguyên theo WRITE_SET.

STATUS: NO-GO: A0 chưa chứng minh thứ tự với NHAKEN2FFU đang giao registry/A11/NX142; hợp đồng trần tổng khác nhau; chưa dựng và chưa nghiệm thu candidate.
