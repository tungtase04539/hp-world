# NQFLAGFIX — báo cáo dừng tại tiền điều kiện

## NQFLAGFIX (2026-11-13)

Không thực hiện thay đổi runtime hoặc thêm regression: A0 không thể khởi động Chrome vì hết thời gian chờ GPU dùng chung. Chưa xác nhận được hai lá cờ trên BASE bằng truy vấn scene và đếm blob. Tuân thủ yêu cầu “PRECONDITION A0 first (fail fast)”; không dùng kiểm tra nguồn hoặc ảnh lịch sử thay cho phép đo này.

- BASE ghim: `abfe84ddc2d36fc755f8031f568b5de031daab5f`.
- HEAD đã kiểm tra, trước commit chỉ chứa báo cáo: `abfe84ddc2d36fc755f8031f568b5de031daab5f`.
- Nhánh riêng: `mac/NQFLAGFIX`.
- Worktree: `/Users/macstudio/hp-world-work/macq/wt/NQFLAGFIX`.
- E: `/Users/macstudio/hp-world-work/jobs-out/NQFLAGFIX`.
- Commit báo cáo cuối cùng được ghi trong `E/commit.json`; không push/deploy/release.

## A0: sự cố admission, không phải kết quả hình ảnh

BASE detached được tạo tại `E/base`. Probe dùng server loopback cổng 0, `tools/qa/launch.mjs::openGame`, `--use-angle=metal`, `tourQuery(2,'gather',true,'0')`, camera từ `tour_nq.mjs::yardCamera`, chờ NQ ready và hai giây. Mã probe và bộ đếm connected components được lưu ở `E/flagprobe.mjs`; chưa chạy tới các bước trong trang vì không có lease GPU cho launcher.

| Lượt | Kết quả | Bằng chứng |
| --- | --- | --- |
| Gather đầu tiên | Hết hạn admission khoảng 180 s, không mở Chrome | `E/a0-gather.log`, `E/a0/gather.json` |
| Retry với pre-acquire | Có lease ban đầu nhưng launcher yêu cầu lease lần nữa và hết hạn; lượt harness lỗi, không tính đo A0 | `E/a0-retry-gather.log`, `E/a0/retry-gather.json` |
| Gather với harness đã sửa | Chỉ `openGame` giữ lease; cả ba lần chờ khoảng 180 s đều hết hạn | `E/a0-final-gather.log`, `E/a0/gather-final.json` |

Lỗi cuối: `GPU lock timeout: /Users/macstudio/hp-world-work/.locks/apple-gpu.lock (3 slots busy); inspect owner.json before manual recovery`. Không đọc/sửa lock của job khác, không dọn cổng, không gửi tín hiệu tới tiến trình khác. Harness đã bỏ pre-acquire; không lấy thêm lease ngoài `openGame`.

| BASE, 1280×720 | Tier yêu cầu | `__hp.tier` | `__hp.gpu` | Scene cloths | Blob count | PNG |
| --- | --- | --- | --- | --- | --- | --- |
| gather | 2 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | Không tạo được |
| flag | 2 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | Không chạy sau A0 bị chặn |

Các mảng `errors: []`, `warnings: []`, `frames: []` trong JSON chỉ phản ánh không có browser, không chứng minh boot sạch hoặc không flicker. Không có residual console/HTTP lỗi nào để đối chiếu BASE/HEAD vì chưa chạy trong trang.

Asset nặng đã stage trước các lần boot từ Git archive đúng `ASSETS_SHA=0120be106238e95d8db230ce960061a1defa15ec` vào `E/staged`, không tải mạng hoặc cài phụ thuộc. Bằng chứng: `E/assets-stage.json`, `E/assets-stage.log`, `E/stage.mjs`. Server phục vụ asset từ bản stage, không đổi `ASSET_SRC` hoặc pin của repo.

## Thiết kế dự kiến, chưa triển khai

Giữ collider tại vị trí cũ, lưu transform của builder, chuyển nguyên lời gọi `flagpole` xuống sau vòng merge `S.bufs`, buộc band `core` rồi khôi phục state. Pole và cloth sẽ là đuôi `flat|core`; helper `kit.js` giữ nguyên. Cách này giữ nguyên vertices/tris và sáu call, không tách cloth thành mesh/material mới. Cloth dự kiến là 24 tam giác từ hai mặt đỏ và hai sao vàng; K ở đuôi chưa được đo và chưa có thay đổi thứ tự.

Hider dự kiến tìm `lmp_thptnq_flat` chỉ trong `children` của tổ tiên cao nhất là scene, throttle lookup chưa resolve tối thiểu 500 ms, xác minh đuôi theo vị trí/độ cao/màu rồi chỉ thu `drawRange`. Chỉ ẩn khi yard flag thực sự hiện qua mọi ancestor; khôi phục nguyên start/count khi xa, vào interior, release hoặc dispose. Thiết kế này không thêm draw call. Chưa viết hoặc kiểm chứng hider, `landmarkCloth` stats hay regression fails-on-base.

## A0–A7

| Gate | Trạng thái | Lệnh/kết quả/bằng chứng |
| --- | --- | --- |
| A0 contract BASE | PASS | `node E/contract.mjs`; 16 điều kiện có/không có đều đạt, `E/contract-base.json` |
| A0 GPU reproduction | FAIL / admission | `node E/deadline.mjs 950 node --import ./tests/net/register.mjs E/flagprobe.mjs E/base 2 gather 1280x720 E/a0/gather-final.png`; exit 1, không có tier/GPU/cloth/blob đo được |
| A0 static baseline | PASS | `node E/deadline.mjs 900 node tools/lm_check.mjs --json E/lm_base.json`; mọi module T1/T3 PASS; `E/lm_base.log` |
| A0 buffer hashes | PASS | `node E/deadline.mjs 450 node E/lmhash.mjs E/base E/lmhash_base.json`; per-buffer SHA-256 và sorted-triangle SHA cho mọi module T1/T3, `E/lmhash_base.log` |
| A1 census | PASS | `git grep -n -E 'flagpole\|lmp_thptnq\|nq_yard_flag\|drawRange' BASE -- js tests tools` → `E/census.txt`; thêm `E/census-tests.txt`; không thấy test ghim thứ tự tam giác hoặc vị trí dòng gọi flagpole của thptnq |
| A2 failing-first/final/plain | BLOCKED | Không tạo test trước khi A0 đạt; không có `base_red.tap` và không tuyên bố regression đạt |
| A3 HEAD budgets/hashes | BLOCKED | Chỉ có BASE audit; chưa có implementation để nghiệm thu |
| A4 flag-OFF / lmproc=off | BLOCKED | Không có boot, SSIM, calls/tris hoặc ảnh BASE/HEAD; tier/GPU đều UNMEASURED |
| A5 NQ ON / phones / cache / far | BLOCKED | Không có 30-frame/phase/mobile/cost GPU evidence; tier/GPU đều UNMEASURED |
| A6 selector | COMPLETE, exit 1 / 5 inherited | `full=false`, 32 tệp; `TEST_SELECT pass=556 fail=5 files=32 ms=811708 skip=1`; `E/selection.json`, `E/test_select.log`, `E/test_select.exit`, `E/TEST_SELECT.txt`; không chạy full suite |
| A6 i18n / brand | Exit 0 / 0 | `node E/deadline.mjs 300 node tools/check_i18n_js.mjs --ci` → `E/i18n.log`, `E/i18n.exit`; `node E/deadline.mjs 300 node tools/ci_brand_grep.mjs` → `E/brand.log`, `E/brand.exit` |
| A6 regression list / CLAUDE GPU tools | BLOCKED | Không chạy A2–A6 triển khai sau A0 fail-fast; `diag.mjs`, `waterbfs.mjs`, `tour.mjs` dưới GPU lock chưa chạy, không có ảnh để xem |
| A7 write set | PASS về phạm vi | Chỉ thêm `docs/NQFLAGFIX_REPORT.md`; runtime, kit, registry, glue, interior, CSS, flag module và goldens giữ nguyên |
| A7 Provides / TASK 1–3 | FAIL | Runtime/test chưa triển khai; không đáp ứng các Provides của bản sửa hoàn chỉnh |

BASE thptnq: T1 `8950` tam giác / `6` calls; T3 `15583` tam giác / `6` calls. Ngân sách T1 còn 50 tam giác. Hash toàn bộ module/buffer ở `E/lmhash_base.json`; không suy hash mới hoặc kết quả GPU từ các số này.

Audit BASE gồm 19 module mỗi tier: T1 tổng `125141/130000`, T3 tổng `281874/300000`, tất cả PASS. I18n có `9069 strict findings in 1008 owner files` mặc dù exit 0; toàn bộ JS vẫn nguyên byte BASE, không gọi đó là không có finding. Brand có 0 hits, 77 allowed, 0 stale; content có 0 hits trong 22 tệp.

## Regression base/env và an toàn tiến trình

Lệnh selector thực tế: `node E/deadline.mjs 1500 node /Users/macstudio/hp-world-work/macq/jobs/NQFLAGFIX/incoming/inputs/box-attach/primer/test_select.mjs --base abfe84ddc2d36fc755f8031f568b5de031daab5f --run --no-cache`. Lượt `--json --no-cache` chạy trước với deadline 180 s. Selector chọn `32/1708` tệp, `full=false`, hoàn tất exit 1. Dòng tổng kết nguyên văn:

`TEST_SELECT pass=556 fail=5 files=32 ms=811708 skip=1`

Ba ca trong `tests/fix2fu_watchdog.test.mjs` cùng hỏng `ENOENT: no such file or directory, scandir '/proc'` trên checkout và BASE. Đối chứng BASE: `node E/deadline.mjs 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/fix2fu_watchdog.test.mjs`, cwd `E/base`; `E/base-fix2fu.log`, `E/base-fix2fu.exit` (143 sau deadline), `E/base-env-comparison.json`. Đây là **base/env**, không phải lỗi bản sửa mới và không phải lý do độc lập cho NO-GO này.

Watchdog lỗi trước khi dọn fixture nên file test không tự kết thúc. Để selector tiếp tục, chỉ dừng test process PID 56960 cùng fixture PID 56967 sau khi kiểm tra chúng là hậu duệ của shell riêng PID 56493, cwd nằm trong worktree NQFLAGFIX. Bằng chứng: `E/selector-owned-tree.jsonl`, `E/stop-56960.json`, `E/owned_stop.mjs`. BASE được deadline dọn trong cây riêng, có `E/base-owned-tree.jsonl`. Không signal/kill theo tên, port hoặc SHA, không đụng tiến trình job khác. Helper deadline đã được sửa để không tự gửi tín hiệu cho chính wrapper; log exit 143 của đối chứng cũ được giữ nguyên.

Hai ca còn lại trong `tests/pages/build_pages.test.mjs` là lỗi BASE đã có: kế hoạch dựng trả danh sách source-text/brand/missing-reference refusals; deploy guard mong exit 2 nhưng nhận 1 vì cùng refusal. Đối chứng BASE chỉ chạy ca được chọn bằng `--test-name-pattern='^kế hoạch dựng từ HEAD'` (deadline 300 s) và `--test-name-pattern='^deploy_pages: giữ cổng'` (deadline 150 s), cả hai exit 1. `E/base-pages-plan.log`, `E/base-pages-deploy-guard.log` và các `.exit` chứa kết quả; `E/base-pages-comparison.json` xác nhận toàn bộ assertion diff 786 dòng và guard output 795 dòng giống byte với candidate. Hai ca này là **base**, không gộp nhầm thành lỗi môi trường Linux. Lượt thử toàn tệp BASE với deadline 90 s chưa đủ thời gian được giữ ở `E/base-pages.log` / `.exit` (124), không dùng làm đối chứng kết luận.

Một skip là `attached inputs and recorded CSV hash, when explicitly enabled` vì `R0_OV not set`, ở test có sẵn. Không tạo test mới, không có kết quả A2 mới; không đo lại toàn bộ pass count trên BASE. Các nhóm selector chạy đúng chế độ được chọn, không loại tệp vì nhắc tới browser; không có GPU scene evidence nào từ lượt này. Test deploy guard dùng `HPW_WRANGLER` trỏ stub và `STUB_WHOAMI=out`, không deploy hoặc đọc đăng nhập thật. Không chỉnh scanner/build tool để làm lỗi có sẵn thành xanh.

## Golden scenes, Incidental, KNOWLEDGE candidate

Sau khi thực hiện bản sửa, các golden `yard_*`, `uniform` dự kiến thay đổi; NQ14R phụ trách re-record. Job này không đổi golden và chưa có ảnh mới. Không có incidental edit.

KNOWLEDGE candidate: trên Mac dùng chung, A0 phải phân biệt timeout lease trước Chrome với lỗi nội dung scene. `openGame` đã tự acquire/release GPU; pre-acquire cùng process trước khi gọi launcher ở native adapter có thể khiến launcher chờ lease lần hai. Dùng một chủ lease cho mỗi boot và lưu các lần harness lỗi riêng. Không sửa `KNOWLEDGE.md` theo read-only contract.

Đã đọc lại TASK 1–4 và A0–A7; các mục chưa hoàn thành được đánh dấu trên, không được kết luận GO. Chi tiết cuối ở `E/self_review.md`. BASE worktree được xóa khi đóng bằng chứng, có `E/base-cleanup.log` / `.exit`; mọi script/evidence chỉ ở E. Commit cuối chỉ chứa báo cáo này, không chứa bản sửa tính năng.

STATUS: NO-GO: A0 không đo được vì hết hạn chờ GPU dùng chung; chưa triển khai bản sửa
