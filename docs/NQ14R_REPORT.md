# NQ14R — final QA nq2011

**NO-GO cho nghiệm thu sản phẩm.** QA tooling và golden sạch đã hoàn tất; finding về đồng phục trong phòng, title/flag và OFF isolation vẫn mở. Không sửa sản phẩm, không push/deploy/restart, không tải hoặc cài package, không dùng child agent. QA agent xem ảnh; chưa có owner/visual approval.

BASE ghim: `87e5130fc2451cbaeaf1cfdba93aa1db24cd8e4d`; nhánh riêng `mac/NQ14R`. E là thư mục jobs-out/NQ14R được giao; mọi đường bằng chứng dưới đây tương đối với E. Không diff ref noibo cục bộ. NQ14F `f6bfbe689` là tổ tiên của BASE.

Các merge đã có trong BASE (nhãn gói chuẩn hóa từ Git history, không từ final_gate.log):

```text
NOIBO_MERGED NQSYNCOFF 4681702a2422d0a4c785dab664e6a7751213b927 package=NQSYNCOFF
NOIBO_MERGED NQUIFIX 9546e8b048e1eda95821ae40293a3e04a102b428 package=NQUIFIXFFUFU
NOIBO_MERGED NQFLAGFIX 962b24f8705d56e12c313dd0f97201c710658019 package=NQFLAGFIXRFFU
```

NQFLAGFIX runtime đã merge tại `de1680b0467666e38528c7b202387eebe2ca94ae`; merge mới nhất ở trên bổ sung báo cáo GPU. `requires.json` kiểm từng source REQUIRES bằng `git show BASE:path`, có cả điều kiện âm assetsSha và ancestry NQ14F.

## A0 — exact assets và A1 census

A0 PASS: 20 source/log/ancestry checks; object commit asset và ancestry với cả assets-storage refs sẵn có đều đúng. Tái dùng cache .complete, không archive/fetch/download mới. Probe t2 + m1, gate và lớp học đạt 4/4, 0 lỗi console/page, 0 HTTP ≥400 ngay vòng đầu. Hoàn tất trước T+20.

| Asset staging | Kết quả | Bằng chứng |
| --- | --- | --- |
| ASSETS_SHA | 0120be106238e95d8db230ce960061a1defa15ec | assets-precondition.json |
| Cache | reused .complete = S | staged-assets.json |
| Files staged | 2798 | staged-assets.json |
| Bytes staged | 1648302708 | staged-assets.json |
| Hard links / symlinks | 2798 / 0 | staged-assets.json |
| N1/N2/split/twins + 19 prior 404 paths | 88/88 size matches git cat-file -s | assets-objects.json |
| Assets in git status/diff | 0 | scope.json |

A1 PASS: 83 BASE `git grep` hits, mỗi hit có quyết định riêng; chỉ sửa tour/schema/test thuộc WRITE_SET, giữ nguyên các consumer asset schema khác. `census-raw.txt`, `census.txt`.

## Thay đổi tooling và A2

`settle()` đóng coach đang hiện qua control đã ship sau cleanUI; mỗi tap nằm trong log và entryTaps, không script ẩn NQ DOM. Row ghi asset pin, toàn bộ lỗi/HTTP ≥400 của cả boot, body.touch, coach trước đóng, keyHints, title/expected title, close rect và bbox focus/camera thật với dung sai 0 px cùng các giao HUD. Crop đầy đủ bảng đen/backdrop/exhibit/wall giữ chữ gốc và crop flagpole 2× giữ raw connected components. Manifest chỉ thêm assetsSha/bootErrors, kiểm pin chính xác và bootErrors===0; VARIANTS/planTour/THRESHOLDS giữ nguyên.

Test NQ14R là test đầu tiên, self-load register ở câu đầu rồi import repo động. Đối chứng detached BASE chỉ chèn đúng block regression mới; 10 test cũ và thư viện/golden BASE giữ nguyên. Đỏ tại assertion assetsSha undefined, không lỗi import/syntax/timeout. `base-red-provenance.json`.

| Mode | BASE + regression | Final |
| --- | --- | --- |
| plain | 10/11; fail=1, skip=0, todo=0 | 11/11; fail=0, skip=0, todo=0 |
| --import register | 10/11; fail=1, skip=0, todo=0 | 11/11; fail=0, skip=0, todo=0 |

A2 PASS; mọi test NQ14 cũ được giữ. Negative checks gồm bootErrors 1/null/string, asset pin sai/thiếu và metadata ngoài schema.

## A3 — 48 shots, SSIM và strict UI

Ghi lại đủ 48/48 từ 16 boot native. Sau khi phát hiện probe đo nhầm cụm north trong lúc người chơi đang xem west, sửa riêng phép đo QA và ghi lại bốn ảnh truyền thống: 4/4 PASS. `final-record-rows.json` ghi nguồn từng row, lấy bốn row mới từ rec-exhibits; ảnh/JSON cũ được giữ nguyên trong rec. Không đổi camera, hành trình hoặc sản phẩm để làm xanh. Tổng 26 boot record/supplement/check/sync: 0 lỗi console/page, 0 HTTP ≥400.

Golden: 48 entries, 1482593 bytes, max 48583 bytes, cạnh dài 192 px; assetsSha đúng 48/48, bootErrors 0/48. SSIM 12/12, min 0.977652; không đổi ngưỡng, không rerun SSIM. Check exit 1 do strict UI/title/flag, không phải SSIM hoặc lỗi boot.

GPU mọi row là Apple M5 Ultra / ANGLE Metal, đo từ __hp.gpu và renderer, validRow và tier yêu cầu đều được assert. FPS=1000/frameP50, calls/tris=main+other P95. native-summary.json: 52 boot nghiệm thu cuối, cộng hai boot sync tại spawn đã supersede; tổng 54 boot đều 0 lỗi/HTTP. Font ready 48/48; NFC sai 0; SVG VI text 0; lời vừa gửi 4/4; uniform state ở ảnh ngoài sân 4/4.

| Scene | Variant/tier | GPU | FPS | Calls | Tris | SSIM | Errors | HTTP ≥400 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| gate | t1/1 | Apple M5 Ultra / Metal | 43.67 | 347 | 1152412 | — | 0 | 0 |
| picker | t1/1 | Apple M5 Ultra / Metal | 43.67 | 344 | 1138654 | — | 0 | 0 |
| uniform | t1/1 | Apple M5 Ultra / Metal | 42.55 | 338 | 1110056 | — | 0 | 0 |
| yard_flag | t1/1 | Apple M5 Ultra / Metal | 44.44 | 290 | 1202811 | — | 0 | 0 |
| nq_hanh_lang | t1/1 | Apple M5 Ultra / Metal | 47.39 | 19 | 4235 | — | 0 | 0 |
| wall | t1/1 | Apple M5 Ultra / Metal | 48.08 | 19 | 4235 | — | 0 | 0 |
| nq_truyen_thong | t1/1 | Apple M5 Ultra / Metal | 48.78 | 13 | 2948 | — | 0 | 0 |
| nq_lop_hoc | t1/1 | Apple M5 Ultra / Metal | 47.39 | 20 | 6970 | — | 0 | 0 |
| nq_hoi_truong | t1/1 | Apple M5 Ultra / Metal | 47.17 | 24 | 13202 | — | 0 | 0 |
| yard_gather | t1/1 | Apple M5 Ultra / Metal | 44.05 | 278 | 1197887 | — | 0 | 0 |
| yard_show | t1/1 | Apple M5 Ultra / Metal | 43.29 | 286 | 1203827 | — | 0 | 0 |
| yard_confetti | t1/1 | Apple M5 Ultra / Metal | 44.05 | 287 | 1204431 | — | 0 | 0 |
| gate | t2/2 | Apple M5 Ultra / Metal | 42.37 | 332 | 2421475 | 0.997876 | 0 | 0 |
| picker | t2/2 | Apple M5 Ultra / Metal | 41.67 | 325 | 2405976 | 0.994534 | 0 | 0 |
| uniform | t2/2 | Apple M5 Ultra / Metal | 44.25 | 315 | 2384880 | 0.989923 | 0 | 0 |
| yard_flag | t2/2 | Apple M5 Ultra / Metal | 42.92 | 282 | 2602227 | 0.999182 | 0 | 0 |
| nq_hanh_lang | t2/2 | Apple M5 Ultra / Metal | 49.02 | 19 | 6615 | 1.000000 | 0 | 0 |
| wall | t2/2 | Apple M5 Ultra / Metal | 44.25 | 19 | 6615 | 1.000000 | 0 | 0 |
| nq_truyen_thong | t2/2 | Apple M5 Ultra / Metal | 46.73 | 13 | 3060 | 0.999995 | 0 | 0 |
| nq_lop_hoc | t2/2 | Apple M5 Ultra / Metal | 48.54 | 20 | 7242 | 0.999999 | 0 | 0 |
| nq_hoi_truong | t2/2 | Apple M5 Ultra / Metal | 46.51 | 30 | 13286 | 0.998409 | 0 | 0 |
| yard_gather | t2/2 | Apple M5 Ultra / Metal | 43.29 | 267 | 2595375 | 0.996551 | 0 | 0 |
| yard_show | t2/2 | Apple M5 Ultra / Metal | 40.98 | 282 | 2601223 | 0.998022 | 0 | 0 |
| yard_confetti | t2/2 | Apple M5 Ultra / Metal | 42.19 | 283 | 2603389 | 0.977652 | 0 | 0 |
| gate | t3/3 | Apple M5 Ultra / Metal | 41.32 | 461 | 3316144 | — | 0 | 0 |
| picker | t3/3 | Apple M5 Ultra / Metal | 41.32 | 453 | 3305201 | — | 0 | 0 |
| uniform | t3/3 | Apple M5 Ultra / Metal | 40.98 | 442 | 3267182 | — | 0 | 0 |
| yard_flag | t3/3 | Apple M5 Ultra / Metal | 40.98 | 402 | 3507465 | — | 0 | 0 |
| nq_hanh_lang | t3/3 | Apple M5 Ultra / Metal | 46.51 | 19 | 6727 | — | 0 | 0 |
| wall | t3/3 | Apple M5 Ultra / Metal | 44.64 | 19 | 6727 | — | 0 | 0 |
| nq_truyen_thong | t3/3 | Apple M5 Ultra / Metal | 44.64 | 13 | 3172 | — | 0 | 0 |
| nq_lop_hoc | t3/3 | Apple M5 Ultra / Metal | 49.02 | 20 | 7274 | — | 0 | 0 |
| nq_hoi_truong | t3/3 | Apple M5 Ultra / Metal | 46.30 | 30 | 13286 | — | 0 | 0 |
| yard_gather | t3/3 | Apple M5 Ultra / Metal | 41.84 | 387 | 3505001 | — | 0 | 0 |
| yard_show | t3/3 | Apple M5 Ultra / Metal | 41.84 | 406 | 3512383 | — | 0 | 0 |
| yard_confetti | t3/3 | Apple M5 Ultra / Metal | 40.98 | 405 | 3515227 | — | 0 | 0 |
| gate | m1/1 | Apple M5 Ultra / Metal | 42.55 | 200 | 863631 | — | 0 | 0 |
| picker | m1/1 | Apple M5 Ultra / Metal | 42.37 | 195 | 849466 | — | 0 | 0 |
| uniform | m1/1 | Apple M5 Ultra / Metal | 42.74 | 191 | 818222 | — | 0 | 0 |
| yard_flag | m1/1 | Apple M5 Ultra / Metal | 42.55 | 135 | 795880 | — | 0 | 0 |
| nq_hanh_lang | m1/1 | Apple M5 Ultra / Metal | 47.62 | 18 | 4233 | — | 0 | 0 |
| wall | m1/1 | Apple M5 Ultra / Metal | 46.51 | 15 | 4183 | — | 0 | 0 |
| nq_truyen_thong | m1/1 | Apple M5 Ultra / Metal | 45.66 | 12 | 2820 | — | 0 | 0 |
| nq_lop_hoc | m1/1 | Apple M5 Ultra / Metal | 43.67 | 18 | 6956 | — | 0 | 0 |
| nq_hoi_truong | m1/1 | Apple M5 Ultra / Metal | 48.54 | 24 | 13202 | — | 0 | 0 |
| yard_gather | m1/1 | Apple M5 Ultra / Metal | 41.84 | 132 | 798938 | — | 0 | 0 |
| yard_show | m1/1 | Apple M5 Ultra / Metal | 42.92 | 132 | 798934 | — | 0 | 0 |
| yard_confetti | m1/1 | Apple M5 Ultra / Metal | 40.16 | 133 | 799534 | — | 0 | 0 |

Room focus/title/hints (wall close chỉ áp dụng wall cảm ứng):

| Scene | Variant | Focus in viewport | HUD intersections | Title == strings.title.vi | Key hints | Touch close CSS px |
| --- | --- | --- | --- | --- | --- | --- |
| nq_hanh_lang | t1 | true | 0 | FAIL: missing title key | 2 | — |
| wall | t1 | true | 0 | FAIL: missing title key | 0 | — |
| nq_truyen_thong | t1 | true | 0 | PASS | 2 | — |
| nq_lop_hoc | t1 | true | 0 | FAIL: missing title key | 2 | — |
| nq_hoi_truong | t1 | true | 0 | PASS | 2 | — |
| nq_hanh_lang | t2 | true | 0 | FAIL: missing title key | 2 | — |
| wall | t2 | true | 0 | FAIL: missing title key | 0 | — |
| nq_truyen_thong | t2 | true | 0 | PASS | 2 | — |
| nq_lop_hoc | t2 | true | 0 | FAIL: missing title key | 2 | — |
| nq_hoi_truong | t2 | true | 0 | PASS | 2 | — |
| nq_hanh_lang | t3 | true | 0 | FAIL: missing title key | 2 | — |
| wall | t3 | true | 0 | FAIL: missing title key | 0 | — |
| nq_truyen_thong | t3 | true | 0 | PASS | 2 | — |
| nq_lop_hoc | t3 | true | 0 | FAIL: missing title key | 2 | — |
| nq_hoi_truong | t3 | true | 0 | PASS | 2 | — |
| nq_hanh_lang | m1 | true | 0 | FAIL: missing title key | 0 | — |
| wall | m1 | true | 0 | FAIL: missing title key | 0 | 71.17 × 48.00 |
| nq_truyen_thong | m1 | true | 0 | PASS | 0 | — |
| nq_lop_hoc | m1 | true | 0 | FAIL: missing title key | 0 | — |
| nq_hoi_truong | m1 | true | 0 | PASS | 0 | — |

Raw flag gate (r>150/g<90/b<90, ≥12 source pixels, 8-connected, full projected pole column ±1.8 m; không lọc roof hoặc narrow back face):

| Scene | t1 | t2 | t3 | m1 |
| --- | --- | --- | --- | --- |
| uniform | 4 | 2 | 2 | 0 |
| yard_gather | 4 | 3 | 3 | 4 |
| yard_flag | 4 | 3 | 3 | 4 |
| yard_show | 3 | 3 | 3 | 3 |
| yard_confetti | 3 | 3 | 3 | 3 |

Cả 20/20 row raw flag trượt yêu cầu cloths===1. Crop thấy một lá cờ; roof bị chia bởi pole và mép đỏ mặt sau cũng tạo blob riêng. m1 uniform không chứa cột cờ trong frame, count=0. Không gọi blob thừa là bằng chứng nhiều cờ, không thay metric bằng scene-query hoặc tự lọc để đạt. `flag-contact.png`, `initial-record-summary.json`, shot flagpole-2x.png và findings F2.

## A3b — sync proof, ui_fit và phone review

| Boot | Gate distance (m) | NQ_SYNC_DEFAULT | nqSyncEnabled | server override | /v1/nq/ | Non-loopback | Errors / HTTP | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| default | 0 | false | false | false | 0 | 0 | 0 / 0 | PASS |
| 1 | 0 | false | true | false | 0 | 0 | 0 / 0 | PASS |

Sync proof PASS: hai t2 gate boot sau nq.ready import flag trong trang; không &server=, không route/WS stub. Control solo không có live WS nên 0 request opt-in không chứng minh net-level. Net-level proof độc lập: nqsyncoff.test.mjs 6/6; fail=0, skip=0, todo=0 preload và 6/6; fail=0, skip=0, todo=0 plain; nằm trong named regression xanh. `sync/boots.json`, `sync/summary.json`.

ui_fit.mjs là read-only, chạy đúng --root . --variants all --shots. Tool dùng label.vi khi có; báo cáo strict riêng phía trên vẫn yêu cầu strings.title.vi, không đổi oracle.

| UI-fit cell | Rows | Fail | Overlaps | Minimum button CSS px | Verdict |
| --- | --- | --- | --- | --- | --- |
| 375x812@1 | 10 | 0 | 0 | 44.00 | PASS |
| 375x812@3 | 10 | 0 | 0 | 44.00 | PASS |
| 390x844@1 | 10 | 0 | 0 | 44.00 | PASS |
| 390x844@3 | 10 | 0 | 0 | 44.00 | PASS |
| 430x932@1 | 10 | 0 | 0 | 44.00 | PASS |
| 430x932@3 | 10 | 0 | 0 | 44.00 | PASS |
| 932x430@1 | 10 | 0 | 0 | 44.00 | PASS |
| 932x430@3 | 10 | 0 | 0 | 44.00 | PASS |
| 1280x720@1 | 10 | 0 | 0 | 44.00 | PASS |
| 1280x720@3 | 10 | 0 | 0 | 44.00 | PASS |

Phone capture đủ 390×844, 844×390, 430×932, 932×430; 8 scene mỗi viewport. E/owner giữ các frame/crop được chọn và hash; ảnh gốc trong owner<V>/shots/m1. Review QA, không phải owner approval. PASS/FAIL dưới đây bao gồm strict title/flag gate và finding sản phẩm F3; note tách quan sát bố cục/chữ với gate hoặc sai đồng phục.

| Viewport | Scene | Review | Crop | Note |
| --- | --- | --- | --- | --- |
| 390x844 | picker | PASS | owner/NQ14R-390x844-picker-text-2x.png | All role labels, explanation and close are readable; panel fits. |
| 390x844 | uniform | FAIL | owner/NQ14R-390x844-uniform.png | White uniform is visible; the pole lies outside this portrait frame. Gates/findings: F2 raw cloths=0. |
| 390x844 | yard_flag | FAIL | owner/NQ14R-390x844-yard_flag-banner-2x.png | One flag is visible, with complete caption; roof and cloth-edge blobs remain in the raw pixel count. Gates/findings: F2 raw cloths=4. |
| 390x844 | nq_hanh_lang | FAIL | owner/NQ14R-390x844-nq_hanh_lang.png | Visible title is complete; wall-slot focus has no HUD intersection. Interior actor is teal (F3). Gates/findings: F1 missing strings.title.vi; F3 teal interior actor while uniform=true. |
| 390x844 | nq_truyen_thong | FAIL | owner/NQ14R-390x844-nq_truyen_thong-exhibit-2x.png | Title and west display cluster fit; six focused panels are complete. Small 3D body text has the shipped reader. Gates/findings: F3 teal interior actor while uniform=true. |
| 390x844 | nq_lop_hoc | FAIL | owner/NQ14R-390x844-nq_lop_hoc-blackboard-2x.png | Both blackboard columns and posted line fit; text crop is intact. Interior actor remains teal while uniform=true (F3). Gates/findings: F1 missing strings.title.vi; F3 teal interior actor while uniform=true. |
| 390x844 | nq_hoi_truong | FAIL | owner/NQ14R-390x844-nq_hoi_truong-backdrop-2x.png | Hall title, full backdrop and stage are within the frame; no HUD overlap. Gates/findings: F3 teal interior actor while uniform=true. |
| 390x844 | wall | FAIL | owner/NQ14R-390x844-wall-wall-2x.png | Scrollable wall reader has readable Vietnamese and an accessible close button. Gates/findings: F1 missing strings.title.vi. |
| 844x390 | picker | PASS | owner/NQ14R-844x390-picker-text-2x.png | All role controls and explanatory text fit landscape. |
| 844x390 | uniform | FAIL | owner/NQ14R-844x390-uniform-flagpole-2x.png | White uniform visible; one distant flag visible; raw flag-component gate remains separate. Gates/findings: F2 raw cloths=2. |
| 844x390 | yard_flag | FAIL | owner/NQ14R-844x390-yard_flag-banner-2x.png | One visible flag and complete caption; raw red scan includes background roof. Gates/findings: F2 raw cloths=4. |
| 844x390 | nq_hanh_lang | FAIL | owner/NQ14R-844x390-nq_hanh_lang.png | Title and wall-slot focus fit; room geometry extends beyond the focused region. Gates/findings: F1 missing strings.title.vi; F3 teal interior actor while uniform=true. |
| 844x390 | nq_truyen_thong | FAIL | owner/NQ14R-844x390-nq_truyen_thong-exhibit-2x.png | Title and focused west plaques fit; 3D body text is small and a reader is available. Gates/findings: F3 teal interior actor while uniform=true. |
| 844x390 | nq_lop_hoc | FAIL | owner/NQ14R-844x390-nq_lop_hoc-blackboard-2x.png | Both board columns and posted line fit; text crop reviewed separately; teal interior actor remains (F3). Gates/findings: F1 missing strings.title.vi; F3 teal interior actor while uniform=true. |
| 844x390 | nq_hoi_truong | FAIL | owner/NQ14R-844x390-nq_hoi_truong-backdrop-2x.png | Hall title, stage and full backdrop fit landscape. Gates/findings: F3 teal interior actor while uniform=true. |
| 844x390 | wall | FAIL | owner/NQ14R-844x390-wall-wall-2x.png | Scrollable reader and close fit; Vietnamese headings and lines are complete within the reader viewport. Gates/findings: F1 missing strings.title.vi. |
| 430x932 | picker | PASS | owner/NQ14R-430x932-picker-text-2x.png | Role picker and close fit; Vietnamese labels are complete. |
| 430x932 | uniform | FAIL | owner/NQ14R-430x932-uniform.png | White uniform visible; pole lies outside this portrait uniform frame. Gates/findings: F2 raw cloths=0. |
| 430x932 | yard_flag | FAIL | owner/NQ14R-430x932-yard_flag-banner-2x.png | One visible flag; raw scan retains roof and cloth-edge components. Gates/findings: F2 raw cloths=4. |
| 430x932 | nq_hanh_lang | FAIL | owner/NQ14R-430x932-nq_hanh_lang.png | Title and slot focus fit without HUD intersections. Gates/findings: F1 missing strings.title.vi; F3 teal interior actor while uniform=true. |
| 430x932 | nq_truyen_thong | FAIL | owner/NQ14R-430x932-nq_truyen_thong-exhibit-2x.png | Tradition title and focused west plaques fit; small body text has a reader. Gates/findings: F3 teal interior actor while uniform=true. |
| 430x932 | nq_lop_hoc | FAIL | owner/NQ14R-430x932-nq_lop_hoc-blackboard-2x.png | Both columns and posted line fit; teal interior actor remains while uniform=true (F3). Gates/findings: F1 missing strings.title.vi; F3 teal interior actor while uniform=true. |
| 430x932 | nq_hoi_truong | FAIL | owner/NQ14R-430x932-nq_hoi_truong-backdrop-2x.png | Hall title, backdrop and complete stage focus fit. Gates/findings: F3 teal interior actor while uniform=true. |
| 430x932 | wall | FAIL | owner/NQ14R-430x932-wall-wall-2x.png | Scrollable reader title, visible Vietnamese lines and close fit. Gates/findings: F1 missing strings.title.vi. |
| 932x430 | picker | PASS | owner/NQ14R-932x430-picker-text-2x.png | Role picker, labels and close fit landscape. |
| 932x430 | uniform | FAIL | owner/NQ14R-932x430-uniform-flagpole-2x.png | White uniform and one distant flag are visible. Gates/findings: F2 raw cloths=2. |
| 932x430 | yard_flag | FAIL | owner/NQ14R-932x430-yard_flag-banner-2x.png | One visible flag and complete caption; raw pixel count includes background roof. Gates/findings: F2 raw cloths=3. |
| 932x430 | nq_hanh_lang | FAIL | owner/NQ14R-932x430-nq_hanh_lang.png | Corridor title and slot focus fit; the whole room extends outside its focused area. Gates/findings: F1 missing strings.title.vi; F3 teal interior actor while uniform=true. |
| 932x430 | nq_truyen_thong | FAIL | owner/NQ14R-932x430-nq_truyen_thong-exhibit-2x.png | Tradition title and focused west plaques fit; body text is small and a reader is available. Gates/findings: F3 teal interior actor while uniform=true. |
| 932x430 | nq_lop_hoc | FAIL | owner/NQ14R-932x430-nq_lop_hoc-blackboard-2x.png | Both columns and posted line fit; the teal interior actor remains while uniform=true. Gates/findings: F1 missing strings.title.vi; F3 teal interior actor while uniform=true. |
| 932x430 | nq_hoi_truong | FAIL | owner/NQ14R-932x430-nq_hoi_truong-backdrop-2x.png | Hall title, full backdrop and stage focus fit. Gates/findings: F3 teal interior actor while uniform=true. |
| 932x430 | wall | FAIL | owner/NQ14R-932x430-wall-wall-2x.png | Scrollable reader and close fit; Vietnamese headings and visible lines are intact. Gates/findings: F1 missing strings.title.vi. |

iOS Safari check stays with the owner: Chrome emulation does not catch iOS-only failures (iPhone 15 Pro Max).

## A4 — native perf, room và yard budgets

Perf FAIL; 10/10 windows. T2 ABBA ×2 FPS ratio = 0.997567 ≥0.95; pair spread 2.450%. Không đủ điều kiện >10%, không rerun. OFF isolation FAIL. Mỗi boot giữ 0 console/page và 0 HTTP ≥400 theo perf/boots.json; room verdict lấy zero-margin theo tier.

| Tier | Room max calls / tris | Budget calls / tris | Room verdict | Yard Δcalls | Limit + tol | Δshadow | Δtris | Yard verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 24 / 13202 | 55 / 20000 | PASS | 16 | 23 + 2 | 0 | 11535 | PASS |
| 2 | 30 / 13286 | 70 / 35000 | PASS | 26 | 47 + 2 | 0 | 32809 | PASS |
| 3 | 30 / 13286 | 90 / 50000 | PASS | 37 | 63 + 2 | -1 | 41438 | PASS |

| Run | Tier | Side | p50 ms | FPS | Calls | Shadow | Tris |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 2 | A | 16.700 | 59.88 | 257 | 0 | 2570106 |
| 1 | 2 | B | 16.700 | 59.88 | 283 | 0 | 2603013 |
| 2 | 2 | B | 24.400 | 40.98 | 283 | 0 | 2602823 |
| 3 | 2 | A | 25.000 | 40.00 | 257 | 0 | 2570106 |
| 4 | 2 | A | 16.800 | 59.52 | 257 | 0 | 2570106 |
| 5 | 2 | B | 24.800 | 40.32 | 283 | 0 | 2602829 |
| 6 | 2 | B | 16.600 | 60.24 | 283 | 0 | 2603001 |
| 7 | 2 | A | 24.200 | 41.32 | 257 | 0 | 2570106 |
| 0 | 1 | A | 24.300 | 41.15 | 271 | 0 | 1192896 |
| 0 | 3 | A | 16.600 | 60.24 | 368 | 104 | 3473789 |

## Findings — sản phẩm chỉ đọc

| ID / Owner | Source | Finding / evidence |
| --- | --- | --- |
| F1 / NQ02, NQUIFIX | content/nq/rooms/hanh_lang.json:10; content/nq/rooms/lop_hoc.json:18 | Thiếu strings.title.vi. Text quan sát là Hành lang/Lớp học từ label.vi, không phải labels.goTo, nhưng không thể đạt hợp đồng title literal cho 2 phòng × 4 variants và các phone viewport. findings.json, room rows. |
| F2 / NQFLAGFIX, NQ14 QA | tools/qa/nq/tour_nq.mjs:194 | Strict raw components 0–4 thay vì 1; crop nhận cả mái đỏ/mép vải, uniform phone không thấy pole. Gate FAIL; không suy duplicate flag từ blob. findings.json, flag-contact.png, owner-review.json. |
| F3 / NQ01, NQ19 integration | js/nq/interior/controller.js:37; js/nq/glue/install.js:115 | Ngoài sân đồng phục trắng, trong lớp actor riêng áo teal cố định trong khi uniform=true. Nguồn uniform chỉ gắn game.player, controller dựng actor mới. Native m1 full frame và source xác nhận; các variant có cùng construction và state. rec/shots/m1/uniform.png, rec/shots/m1/nq_lop_hoc.png, findings.json. |
| F4 / shared nametags, UiText boundary | js/net/nametags.js:36 | Static import checkBoardText đưa nq/board/rules.js vào cả sáu NQ OFF boot. OFF chỉ được nạp flag.js theo gate giữ nguyên; offIsolated=false. FPS ratio 0.997567 và mọi ngân sách vẫn PASS, không có lỗi boot. perf/boots.json, findings.json. |
| F5 / NQ14R QA timing | tools/qa/nq/tour_nq.mjs:389 | Initial sync-proof checked flags at spawn. Final review corrected the required gate position at T+66.54, after the T+40 feature stop. Both new gate distances are 0 m and fresh proof/Node checks pass, but the timing requirement is FAIL. feature-freeze.json; qa-gate-correction.patch; sync-spawn-initial; sync. |

Không patch camera/CSS/content/actor hoặc tools ui_fit/launch để chữa finding. Không xác nhận “0 bug” khi các cổng trên còn đỏ.

## A5 — selected regressions và BASE control

| Run | Kết quả | Evidence |
| --- | --- | --- |
| Named NQ + E10/NX225/hygiene/G23 | 569/569; fail=0, skip=0, todo=0 | regression-named-final.tap |
| DESIGN bổ sung | 42/42; fail=0, skip=0, todo=0 | regression-design.tap |
| Content VI/EN | 167 findings, byte-identical BASE; inherited | content-check-comparison.json |
| Brand | 0 hits, 77 allowed, 0 stale; content 0/33 files | brand-check.log |

Chỉ hai invocation selector, mỗi invocation có outer deadline 5400 s (≥90 phút cho Mac-wide slot), --no-cache. JSON từ attachment, --run từ primer host chỉ định; hai tool cùng SHA-256. full=false; không chạy full suite. Named run chỉ chồng check/A3b, không chồng A4.

```text
TEST_SELECT_INFO base=87e5130fc2451cbaeaf1cfdba93aa1db24cd8e4d changed=54 selected=68/1744 full=no graph_ms=1671 parsed=5075 reparsed=5075
TEST_SELECT pass=994 fail=16 files=67 ms=912739 skip=10
```

Các skip macOS của selector là base/env, laptop CI chạy lại Linux; không coi là skip trong test mới:

```text
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

BASE control: 0 failure mới; 16/16 structured failures match. Root/v2/I1e files replayed whole; Pages replayed the three selected failing assertions. Candidate selector ran the complete selected files. BASE has the same exact asset pin/links and preinstalled dependency links. I1e all assertions completed before only verified owned fixture children were stopped; failure count/payload retained. `base-comparison-summary.json`.

| Current failure name | File:line | Classification |
| --- | --- | --- |
| AO1a: generated default data imports inertly and validates against current real inputs | tests/gfx_ao1a_bake.test.mjs:183 | base/inherited |
| NX79 lifetime: the existing capture consumer settles success and cancellation without owned leftovers | tests/net/nx79_road_scope_lifetime.test.mjs:93 | base/inherited |
| NX86 actual original consumer passes inside a three-slot outer environment | tests/nx86_mackit_negative_fixture.test.mjs:8 | base/env: Darwin lacks prctl |
| NX86 supervisor reaps detached descendants and removes owned fixtures on failure | tests/nx86_mackit_negative_fixture.test.mjs:34 | base/env: Darwin lacks prctl |
| NX86 supervisor reaps detached descendants and removes owned fixtures on abort | tests/nx86_mackit_negative_fixture.test.mjs:34 | base/env: Darwin lacks prctl |
| NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | tests/nx86_mackit_negative_fixture.test.mjs:34 | base/env: Darwin lacks prctl |
| NX07 migration scope: migration 220 target accepts current catch-up | tests/v2/nx07_migration_scope.test.mjs:12 | base/env: Linux supervisor required |
| NX07 migration scope: G9r migration 240 target accepts current catch-up | tests/v2/nx07_migration_scope.test.mjs:17 | base/env: Linux supervisor required |
| NX75 lifetime: actual NX07 target cancellation drains startup before the next target | tests/v2/nx75_migration_fixture_lifetime.test.mjs:32 | base/env: Linux supervisor required |
| NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | tests/v2/nx75_migration_fixture_lifetime.test.mjs:88 | base/env: Linux supervisor required |
| NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | tests/v2/nx75_migration_fixture_lifetime.test.mjs:107 | base/env: Linux supervisor required |
| NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | tests/v2/nx75_migration_fixture_lifetime.test.mjs:207 | base/env: Linux supervisor required |
| kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | tests/pages/build_pages.test.mjs:175 | base/inherited |
| deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | tests/pages/build_pages.test.mjs:449 | base/inherited |
| RG4e residuals are exactly RG4a scalars, RG2 words and the two deferred world labels | tests/pages/rg4e_ui_text.test.mjs:26 | base/inherited |
| I1e smoke timeout cleans a real detached grandchild before returning | tests/v2/i1e_activation.test.mjs:153 | base/env: Darwin has no /proc |

Candidate và BASE có cùng 2.798 exact asset links và dependency preinstalled. Chỉ chuẩn hóa hai checkout root thành <ROOT>; tên, line, code, errno, syscall, actual/expected/message giữ nguyên. Root/v2/I1e replay nguyên file; Pages replay đúng ba assertion hỏng trong các file đã được selector chạy đầy đủ. Test sources 8/8 trùng byte BASE.

Đối chiếu lịch sử NQ14F (16 assertions, giữ tên file và count; đây là số lịch sử, không suy kết quả chạy hiện tại):

| NQ14F file | Failure count | Phân loại lịch sử |
| --- | --- | --- |
| tests/fix2fu_watchdog.test.mjs | 3 | base/env |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env |
| tests/v2/i1e_activation.test.mjs | 1 | base/env |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base/env |
| tests/pages/build_pages.test.mjs | 2 | base/inherited |

NX265 PASS trong selector; không rerun, không miễn trừ lỗi theo số đếm. I1e đã xong 11 assertion nhưng giữ child handles do thiếu /proc: chỉ dọn sáu fixture PID của ba lượt selector/BASE/candidate, mỗi signal kiểm lại PPID ancestry về own session, birth, cwd trong worktree/E và identity. Tất cả SIGTERM, không SIGKILL; 0 fixture còn lại. Failure count/payload được giữ. cleanup-receipts.jsonl và các process-receipt.json ghi proof. Selected browser test NXJc/NXJcc chạy headless qua gpulock/Metal và lưu E/selector-browser, không bỏ vì gate Node-only của task.

## A0–A6, scope và handoff

| Gate | Verdict | Evidence |
| --- | --- | --- |
| A0 | PASS | requires.json; assets-objects.json; a0-probe-verdict.json |
| A1 | PASS | 83 decisions in census.txt |
| A2 | PASS | BASE red 10/1; final 11/0 both modes, no skips/todos |
| A3 | FAIL strict UI/title/flag; clean boots/48 goldens/12 SSIM PASS | rec; rec-exhibits; chk; final-record-rows.json |
| A3b | Complete; strict phone gates FAIL | sync; uifit; owner-review.json |
| A4 | FAIL | perf/summary.json; perf/perf.csv |
| A5 | PASS new-failure scope | regression*.tap; selector.log; base-comparison-summary.json |
| Feature stop T+40 | FAIL: QA correction at T+66.54 | feature-freeze.json; qa-gate-correction.patch |
| A6 | PASS | scope.json; final-diff-stat.txt; self_review.md |

Hash triển khai ban đầu được chốt T+15,38. Final review tìm thấy sync-proof chưa teleport tới gate; sửa QA ở T+66,54, nên yêu cầu feature stop T+40 FAIL. feature-freeze.json giữ hash ban đầu và lịch sử correction; qa-gate-correction.patch giữ diff. Selector chạy trước correction vị trí này; sau correction chạy lại plain/preload 11/11, named 569/569 và hai native gate boot mới (distance=0 m, 0 lỗi/HTTP). Không gọi lần selector thứ ba. Các chế độ record/check/perf không đổi bởi correction. Load admission ≤1.5×ncpu, tối đa 10 phút, trước mỗi GPU phase; lease theo boot, --use-angle=metal và Apple/validRow được assert. phase-exits.jsonl, early-exits.json và các loadavg.jsonl giữ thời gian/mã thoát. Tất cả process cleanup chỉ áp dụng spawn của phiên trong worktree/E; không signal process khác hoặc lấy port khác. Detached BASE worktree được gỡ sau controls.

Changed/staged 54 files trong WRITE_SET; assets đều ignore và vắng trong diff BASE. Goldens 1482593 bytes <3 MiB. E10/NX225 unchanged; Incidental: none. Không host path/user name trong output commit. diag/waterbfs thuộc laptop pre-push theo spec, chưa chạy ở job này.

## NQ14R (2026-11-14)

Exact asset staging xóa hoàn toàn 404 của NQ14F; ảnh sạch và SSIM xanh không chứng minh mọi yêu cầu UI/sản phẩm đã đạt. Phép đo phải chiếu đúng cụm đang xem. Raw red-blob metric cần phân biệt giới hạn mái/nhiều mặt vải với lỗi cờ thật; giữ gate đỏ khi spec yêu cầu, không đổi filter để đạt. State uniform=true không thay cho việc xem actor trong phòng. Ghi lesson ở đây vì KNOWLEDGE.md chỉ đọc.

STATUS: NO-GO: interior player keeps teal shirt while uniform=true; missing corridor/classroom strings.title.vi; strict flag-component gates fail; OFF boot imports nq/board/rules.js; QA gate correction after T+40
