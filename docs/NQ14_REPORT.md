# NQ14 — QA tour nq2011

BASE ghim: `6462888a78e4f2336a371416ebb2d7610a226f81`. Nhánh `mac/NQ14`; macOS arm64, Node 24.22.2. Bằng chứng nằm trong `$OUT` của job NQ14; các tên tệp dưới đây tương đối với thư mục đó. Không dùng ref noibo cục bộ.

**NO-GO.** Khung QA đã được thêm và commit cục bộ. Finding sản phẩm NQ15: sync mặc định bật, trái yêu cầu bản 17/11. NQ14 chưa có 48 golden, SSIM, ngân sách native hoặc FPS. Test mới giữ nguyên thất bại do thiếu golden. NX265 còn lỗi timeout chưa được miễn trừ.

## Thay đổi và discovery

Chỉ thêm `tools/qa/nq/tour_lib.mjs`, `tour_nq.mjs`, `tests/nq/nq14_tour.test.mjs`, `docs/nq/QA.md` và báo cáo này. Không có PNG/manifest được tạo giả để đủ Provides. Mã sản phẩm, content, CSS, server, KNOWLEDGE và mọi test cũ giữ nguyên. Không cài đặt/tải asset, dùng API trả phí, gọi tác tử con, push, deploy, release hoặc restart dịch vụ.

Thư viện có bốn VARIANTS, kế hoạch frozen 12 cảnh, SSIM Rec.601 (8×8, stride 4), THRESHOLDS 0,92/0,85/0,80, roomVerdict theo ROOM_BUDGETS, yardLimit 23/47/63, fpsVerdict off/on ≥0,95 và manifestCheck. Import không mở Chrome/server hoặc ghi tệp. Runner có static server riêng 127.0.0.1:0, openGame/lease GPU, Metal ở switch cuối, seed 20111 và ngày QA cố định. Mỗi boot trả về đều được đóng; server đóng trong finally. Lỗi trước khi openGame trả về dừng phase để lease không bị chờ lại trong cùng tiến trình.

`drive.json` lấy từ các báo cáo NQ13/15/01/02/20, báo cáo NQ18 thực tế là `docs/NQ18c_REPORT.md`, cùng index/flag/site. Route dùng teleport gần anchor, KeyE cổng/D1, picker/student, panel/board UI, watch_show và wall slot trong hành lang; qa.walkTo chỉ ở trong cell và có tap log. Route chưa được thực thi vì admission GPU dừng trước hành động đầu tiên; `rec/taps.json` rỗng. Chưa xác minh picker, uniform, wall, lời đăng trên blackboard hay scene unreachable bằng native.

## Finding và giới hạn đầu vào

| ID | File:line / chủ sở hữu | Cảnh, biến thể | Kết quả và bằng chứng |
| --- | --- | --- | --- |
| F1 | js/nq/flag.js:2 / NQ15 | mọi cảnh; t1/t2/t3/m1 | NQ_SYNC_DEFAULT=true; nqSyncEnabled('?nq2011=1')=true, opt-out 0=false, opt-in 1=true. Khác yêu cầu sync OFF của bản 17/11. `sync-default-finding.json`. Không sửa sản phẩm. |
| B1 | admission máy / NQ14 | toàn bộ matrix | Record và perf timeout 180 giây chờ Apple lease, cả ba slot bận. Chrome NQ chưa được mở. `record-final.log`, `perf-final.log`, boot JSON. |
| I1 | đầu vào local | toàn bộ matrix | 0 GLB trong assets, thiếu assets_lite; không thay thế hoặc tải asset. `assets-proof.json`. Đây là giới hạn đầu vào, chưa phải quan sát lỗi render NQ. |
| R1 | tests/qa/nx265_d13_evidence.test.mjs:210 / regression | selected test | Original stale validation source timeout spawnSync sau 20 giây; replay nhánh hiện tại timeout ở missing source identity. BASE đạt 64/64. Chưa có đối chứng lỗi giống nhau; giữ chưa được miễn trừ. |

F1 là kiểm nguồn, chưa phải chứng nhận số request. Network/font/NFC/SVG, flag-OFF isolation và local-line retention đều UNMEASURED; không suy “0 lỗi” từ việc chưa có browser. `net-errors.json` giữ null cho các số chưa đo.

## A0–A6 và failing-first

| Cổng | Trạng thái | Lệnh / bằng chứng |
| --- | --- | --- |
| A0 | PASS nguồn | 21/21 REQUIRES/REQUIRES_NOT với RegExp m trên git show BASE; `requires.json`. Đọc CLAUDE, phần KNOWLEDGE liên quan và DESIGN ràng buộc. REQUIRES_LOG thuộc admission upstream theo Mac rule; không đọc/tạo final_gate.log hay marker giả. |
| A1 | PASS discovery | Git grep BASE trước sửa: 47 hit, 47 quyết định; `census.txt`, `census-decisions.json`, `drive.json`. Không sửa census/registry. Thao tác người chơi còn thuộc A3 chưa đo. |
| A2 đỏ | PASS chứng minh đỏ | `base-red.tap`; transplant test cuối vào detached BASE, chọn test đầu: 0 đạt/1 hỏng/0 skip/TODO, đúng “NQ14 tour misses nq_hanh_lang,nq_truyen_thong,nq_lop_hoc,nq_hoi_truong,yard_gather,yard_flag,yard_show,yard_confetti”. `final-test-on-base.tap`. Guard chỉ nhận ERR_MODULE_NOT_FOUND của chính tour_lib. |
| A2 cuối | FAIL | Plain và preload đều 8 đạt/1 hỏng/0 skip/TODO; lỗi golden manifest chưa tồn tại. `final-plain.log`, `final-preload.log`. Test tự import register ở câu đầu, repo imports động. |
| A3 record | FAIL | `dl 3600 node tools/qa/nq/tour_nq.mjs --record --variants t1,t2,t3,m1 --out "$OUT/rec"`: exit 1, 0/48 ảnh. Load đã đạt; lease GPU timeout trước Chrome. `record-final.run.json`, `rec/boots.json`, `rec/source.json`. |
| A3 check | FAIL | `dl 900 node tools/qa/nq/tour_nq.mjs --check --variants t2 --out "$OUT/chk"`: exit 1 do thiếu manifest, 0/12 SSIM. `check-final.run.json`. Không có ngoại lệ ngưỡng. |
| A4 | FAIL | `dl 1800 node tools/qa/nq/tour_nq.mjs --perf --pairs 2 --out "$OUT/perf"`: exit 1 tại boot T2 OFF đầu tiên, 0/10 cửa sổ. `perf-final.run.json`, `perf/boots.json`. Không có pair ratios nên không chạy lại perf. |
| A5 named | FAIL một ca mới | Lệnh bắt buộc tests/nq/*.test.mjs + E10 + NX225 + script_hygiene + g23_client: 518 đạt/1 hỏng/0 skip/TODO; chỉ golden NQ14. `regression-named.log`. Test mới đã stage trước census. |
| A5 DESIGN | PASS / inherited content | g23_places, rel1_worker_imports, a11_lm_budget, nx131: 42/42; brand exit 0. Content i18n exit 1, 167 findings, output trùng byte BASE. `regression-design.log`, `brand.log`, `content-i18n.log`, `base-content-i18n.log`. |
| A5 selector | FAIL, hoàn tất | 55/1691 file, full=false; đủ năm nhóm. Kết quả và đối chứng bên dưới; không chạy full suite, không bỏ file browser. |
| A6 | PASS scope, FAIL Provides/golden | 5 tệp trong WRITE_SET, protected diff rỗng, source/test hash khớp freeze, syntax/whitespace sạch. 3/4 Provides; thiếu manifest “sha256”. 0 PNG, 0 byte; chưa đạt coverage 48. `audit.json`, `diff-stat.txt`, `self_review.md`. |

Mọi lệnh dài có deadline detached; trước signal helper kiểm quyền sở hữu, ancestry/identity và cwd job. Mã/test khóa lúc `2026-11-13T11:26:36.123Z`, trước T+70. A3/A4/A5 đều đã chạy trước các mốc T+125/T+150/T+165. `diag`/`waterbfs` là cổng laptop trước push theo hợp đồng Mac, không chạy ở đây.

## Admission native

| Lượt | Poll tải | load1 min–max | Cổng tải | Native |
| --- | ---: | --- | --- | --- |
| rec-admission-initial | 121 | 50.46–88.06 | không đạt trong 10 phút | chưa mở Chrome NQ |
| rec | 86 | 44.21–71.30 | đạt ≤45 | chưa mở Chrome NQ |
| perf | 1 | 37.79–37.79 | đạt ≤45 | chưa mở Chrome NQ |

Lượt record đầu chỉ chờ tải rồi thoát; không dùng như phép đo của mã cuối. Lượt cuối load đạt 44,21 rồi hết 180 giây chờ lease. Perf đạt tải nhưng cũng hết lease. Không đọc/reclaim owner lock, không dừng công việc GPU khác. Các summary UNMEASURED là chỉ mục hậu kiểm rõ nguồn, không phải dữ liệu đo do runner sinh; `perf/perf.csv` chỉ có header.

## Matrix scene × variant

Dấu — nghĩa là UNMEASURED, không phải số 0. Cột yêu cầu ghi qaTier; __hp.tier/GPU chỉ được điền từ browser thật.

| Cảnh | Variant / qaTier yêu cầu | __hp.tier | __hp.gpu | FPS P50 | calls/tris P95 | SSIM | errors |
| --- | --- | --- | --- | --- | --- | --- | --- |
| gate | t1 / 1 | — | — | — | — | — | — |
| gate | t2 / 2 | — | — | — | — | — | — |
| gate | t3 / 3 | — | — | — | — | — | — |
| gate | m1 / 1 | — | — | — | — | — | — |
| picker | t1 / 1 | — | — | — | — | — | — |
| picker | t2 / 2 | — | — | — | — | — | — |
| picker | t3 / 3 | — | — | — | — | — | — |
| picker | m1 / 1 | — | — | — | — | — | — |
| uniform | t1 / 1 | — | — | — | — | — | — |
| uniform | t2 / 2 | — | — | — | — | — | — |
| uniform | t3 / 3 | — | — | — | — | — | — |
| uniform | m1 / 1 | — | — | — | — | — | — |
| yard_gather | t1 / 1 | — | — | — | — | — | — |
| yard_gather | t2 / 2 | — | — | — | — | — | — |
| yard_gather | t3 / 3 | — | — | — | — | — | — |
| yard_gather | m1 / 1 | — | — | — | — | — | — |
| yard_flag | t1 / 1 | — | — | — | — | — | — |
| yard_flag | t2 / 2 | — | — | — | — | — | — |
| yard_flag | t3 / 3 | — | — | — | — | — | — |
| yard_flag | m1 / 1 | — | — | — | — | — | — |
| yard_show | t1 / 1 | — | — | — | — | — | — |
| yard_show | t2 / 2 | — | — | — | — | — | — |
| yard_show | t3 / 3 | — | — | — | — | — | — |
| yard_show | m1 / 1 | — | — | — | — | — | — |
| yard_confetti | t1 / 1 | — | — | — | — | — | — |
| yard_confetti | t2 / 2 | — | — | — | — | — | — |
| yard_confetti | t3 / 3 | — | — | — | — | — | — |
| yard_confetti | m1 / 1 | — | — | — | — | — | — |
| nq_hanh_lang | t1 / 1 | — | — | — | — | — | — |
| nq_hanh_lang | t2 / 2 | — | — | — | — | — | — |
| nq_hanh_lang | t3 / 3 | — | — | — | — | — | — |
| nq_hanh_lang | m1 / 1 | — | — | — | — | — | — |
| nq_truyen_thong | t1 / 1 | — | — | — | — | — | — |
| nq_truyen_thong | t2 / 2 | — | — | — | — | — | — |
| nq_truyen_thong | t3 / 3 | — | — | — | — | — | — |
| nq_truyen_thong | m1 / 1 | — | — | — | — | — | — |
| nq_lop_hoc | t1 / 1 | — | — | — | — | — | — |
| nq_lop_hoc | t2 / 2 | — | — | — | — | — | — |
| nq_lop_hoc | t3 / 3 | — | — | — | — | — | — |
| nq_lop_hoc | m1 / 1 | — | — | — | — | — | — |
| nq_hoi_truong | t1 / 1 | — | — | — | — | — | — |
| nq_hoi_truong | t2 / 2 | — | — | — | — | — | — |
| nq_hoi_truong | t3 / 3 | — | — | — | — | — | — |
| nq_hoi_truong | m1 / 1 | — | — | — | — | — | — |
| wall | t1 / 1 | — | — | — | — | — | — |
| wall | t2 / 2 | — | — | — | — | — | — |
| wall | t3 / 3 | — | — | — | — | — | — |
| wall | m1 / 1 | — | — | — | — | — | — |

Không có full PNG hoặc crop 2× để review, không có owner/visual approval. NQ16 và lượt 16/11 bị chặn ở manifest cho tới khi NQ14 record đủ golden thật và hoàn tất check.

## Ngân sách và FPS

| Tier | ROOM calls / tris | Yard Δcalls limit | Room, shadow và yard đo native |
| --- | --- | ---: | --- |
| T1 / m1 | 55 / 20.000 | 23 | UNMEASURED |
| T2 | 70 / 35.000 | 47 | UNMEASURED |
| T3 | 90 / 50.000 | 63 | UNMEASURED |

Room dùng main+other P95, shadow=0, zero margin. Unit tests xác nhận tại budget đạt và +1 hỏng cho từng tier. Yard tol=max(2, spread bốn T2 OFF), Δshadow≤tol; cả tol/Δcalls/Δshadow/Δtris chưa có số. ABBA(2) dự kiến A/B/B/A ×2, ON confetti và OFF cùng camera photo→flagpole; tỷ lệ offP50ms/onP50ms ≥0,95 chưa được đo. Không có rerun ratio spread >10% hay điều chỉnh SSIM.

## Selector và đối chứng

Hai CLI selector đã dùng: một JSON preview qua MAC_ATTACH và một --run qua primer, cùng SHA-256 tool đã đối chiếu. Lệnh run có --test-timeout 180000 để chặn ca test giữ quá lâu, outer deadline 2700 giây. Không có lần selector thứ ba. Các argv/cwd/exit thực nằm trong *.run.json.

```text
TEST_SELECT_INFO base=6462888a78e4f2336a371416ebb2d7610a226f81 changed=5 selected=55/1691 full=no graph_ms=1527 parsed=4960 reparsed=4960
TEST_SELECT pass=781 fail=21 files=55 ms=1148236 skip=10
```

| Nhóm lỗi | Số fail trong footer | BASE / replay | Phân loại |
| --- | ---: | --- | --- |
| FIX2FU | 3 | cùng ENOENT scandir /proc | base/env |
| NX86 | 4 | cùng Python prctl symbol not found | base/env |
| I1e | 1 | cùng ENOENT scandir /proc | base/env |
| NX07 | 2 | cùng Linux supervisor từ chối Darwin | base/env |
| NX75 | 4 | cùng startup-held assertion và ba Linux supervisor refusals | base/env |
| build_pages | 2 | cùng lỗi release plan và actual 1 / expected 2 | base/inherited |
| NXJc rendered | 2 | original GPU lease timeout; BASE 2/2 và candidate replay 2/2 đạt headless | admission theo thời điểm; không gọi là lỗi giống BASE |
| NX265 | 2 | một ca con timeout + parent; BASE 64/64, candidate replay 62/64 với ca timeout khác | chưa miễn trừ |
| NQ14 golden | 1 | thiếu manifest thật | FAIL của deliverable này |

16 witness lỗi khớp sau khi thay root bằng <ROOT> và bỏ Node stack frames/thời lượng; giữ location, thông báo, Python traceback, code/errno/syscall/path và actual/expected/operator. `base-comparison-summary.json` giữ cả hai witness. Không miễn trừ Nx265 dựa trên số fail. 10 skip là test cũ; test NQ14 và named regression có 0 skip/TODO.

Ca native NXJc được giữ nguyên trong selection, chạy headless qua gpulock; lần đầu timeout admission, hai control sau chạy browser thật và đạt. Đây là regression của UI origin, không phải bằng chứng NQ scene/FPS. `selector-browser-audit.json`, `base-nxjc-browser.log`, `candidate-nxjc-browser.log`.

FIX2FU/I1e giữ child/timer sau lỗi Linux. Chỉ dọn các PID có chuỗi khởi tạo của session, identity và cwd trong job, sau khi assertion đã báo lỗi; giữ nguyên nguồn/test và fail count. Các receipt cleanup lưu ancestry trước signal. Một worker reparented được đối chiếu cả birth/PGID/cwd với chuỗi đã ghi trước đó. Audit cuối thấy hai PID 25843/44284 có cwd bản BASE nhưng không có chuỗi ancestry đủ chắc; không signal chúng. `base-cwd-final.log` ghi rõ. Detached BASE được gỡ sau đối chứng; không xóa đường dẫn hay dừng tiến trình của job khác.

## Incidental

Không có. E10/NX225 không đổi assertion, allowlist, registry hoặc count fixture. Tools/tests/docs mới không được ship.

## NQ14 (2026-11-14)

Tách logic tour khỏi chứng nhận native: không có ảnh và cửa sổ đo thì không có chứng nhận GPU/FPS. Sync mặc định bật có thể bị solo không có network host che khuất, nên kiểm nguồn và kiểm request phải có bằng chứng riêng. Giữ test golden thất bại khi thiếu capture thật; không dựng dữ liệu để hoàn tất manifest. KNOWLEDGE.md giữ chỉ đọc.

STATUS: NO-GO: NQ15 sync mặc định ON; A2/A3/A4 thiếu golden/SSIM và số đo native; A5 còn timeout NX265 chưa được miễn trừ
