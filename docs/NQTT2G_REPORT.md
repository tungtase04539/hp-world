# NQTT2G — Phấn bảng tri ân sân THPT Ngô Quyền sáng hơn, giữ nguyên bố cục

Base ghim: `aaf1e4182d3a1972cdac279ffc6feb238c4797bf`. Nhánh làm việc: `mac/NQTT2G`. Quyết định chủ 17/11 08:04 “Duyệt hết”. Chỉ chạy nội bộ, không push/deploy/release, không sửa ref noibo hoặc cấu hình worktree chung; không dùng tác tử con.

## Kết quả và thay đổi

Mặt `nq_yard_messages` dùng cùng texture qua emissiveMap, diffuse đen, cường độ 0,43. Giữ chunk emissive chung của `post.js` để phơi sáng ngày/đêm không nhân sáng phấn. Sau lọc texture, shader giữ nền xanh tối và chuẩn hóa nét phấn trong giới hạn cường độ; không thêm đèn. Mip trilinear giữ coverage của nét ngắn tại 6–10 m, sRGB, mag Linear, anisotropy T0/T1=2 và T2/T3=4. Không thêm material, mesh hoặc draw call.

Chỉ đổi `js/nq/yard/decor.js` trong runtime. `js/nq/tex/blackboard.js` giữ nguyên byte, gồm font 400, cỡ, tọa độ, ngắt dòng, kích thước canvas và toàn đường TXP1. `kit.js` không đổi. Test mới ghim op-log vi/en, geometry, vật liệu, sampler và quyền sở hữu texture. Công cụ capture mới dùng game, day/night, hậu kỳ và các factory UiText thật; KNOWLEDGE thêm đúng một bullet.

## Pixel gate GPU thật

Apple M5 Ultra, `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, headless qua `tools/qa/gpulock.mjs`; không dùng D3D11 hoặc SwiftShader. PC 1280×720 T3 DPR1; điện thoại 390×844 DPR3 T1, ảnh 1170×2532. Renderer giữ pixel ratio 1 theo chính sách T1/T3 hiện tại, không ép chất lượng để làm đẹp số.

Đo trên PNG nguyên viewport sau hậu kỳ: luminance tuyến tính sRGB theo WCAG; nền là trung vị phần trống của bảng, phấn là P90 trong bounding rectangle của **từng dòng** thực sự do `drawUiText` vẽ. Lấy dòng kém nhất, không gộp tất cả lời nhắn. Header/count được đo riêng. Ảnh JPEG chỉ để xem, không dùng làm oracle.

| Máy / giờ / 6 m | BASE lời nhắn | BASE tiêu đề + đếm | AFTER lời nhắn | AFTER tiêu đề + đếm |
|---|---:|---:|---:|---:|
| PC T3 / 10:00 | 1,436:1 | 1,794:1 | 5,487:1 | 5,572:1 |
| PC T3 / 20:00 | 1,121:1 | 1,226:1 | 5,487:1 | 5,572:1 |
| Phone T1 DPR3 / 10:00 | 2,452:1 | 2,493:1 | 8,886:1 | 8,847:1 |
| Phone T1 DPR3 / 20:00 | 1,496:1 | 1,495:1 | 8,886:1 | 8,847:1 |

Bốn cổng tại 6 m đều ≥4,5:1 cho mọi dòng lời nhắn và header/count; nền đều xanh tối. Mở rộng 10 m cũng đạt: PC tối thiểu lời nhắn 5,465:1, header 5,469:1; phone tối thiểu lời nhắn 8,879:1, header 8,828:1. PC giữ tám lời nhắn, T1 giữ sáu như base; không đổi lượng chữ để qua gate.

Ban đêm 20:00, đỉnh luminance mặt bảng PC 0,312054 ≤ biển Hoa tri ân 0,401766; điện thoại 0,560201 ≤ 0,646952. Nền RGB trung vị PC [29,32,30], phone [29,39,33], giữ nguyên giữa 10:00 và 20:00. Exposure đêm 4, bloom T3 bật với threshold 0,265: radiance tối đa của phấn bị chặn ở `0,43 × 1,18 / 4 = 0,12685`, thấp hơn ngưỡng bloom. T1 không có bloom. Không thêm nguồn sáng hoặc chiếu sáng lên sân.

Ảnh trước từ đúng hai blob runtime trên base ghim, phần runtime còn lại trùng base. Capture dùng cùng seed, camera, font, nội dung và header QA 18/12 giữa hai bản; header qua `loadContentTable → contentText → uiFormat`, lời nhắn qua `feedBoardLines`, cùng `createBlackboard → drawUiText` hiện có. Không mạng thật, không auth hoặc dữ liệu người chơi. Hai lượt cuối 16 + 16 ảnh, 0 page error; before trượt đúng độ tương phản, after đạt đủ bốn gate.

Lệnh chụp: `timeout 35m node tools/qa/gpulock.mjs run -- node E/capture-full.mjs`; wrapper gọi `tools/qa/nqtt2g_capture.mjs` với `--phase before/after`, đủ 6/10/2/9 m và 10:00/20:00 trong cùng GPU lease.

## Layout byte-pin và diff

```
NQTT2G – đối chiếu nhật ký canvas GPU với base aaf1e418
pc: diff 0 byte; 28 dòng chữ; SHA-256 0d072b3ff3ea29ad39f40677f542e12cc5c1b792dd703d7054b554a9f465b6b3
phone: diff 0 byte; 25 dòng chữ; SHA-256 2099cbd7f55c9f97951c69bf37c19c7f7fd2291004f77fdc053a0892bc279409
js/nq/tex/blackboard.js: không sửa byte nào; không có diff vị trí/cỡ/nội dung/màu canvas.
```

Test Node ghim toàn thao tác set/draw (kể cả màu), vi/en và cả bốn tier; geometry SHA-256 luôn `f1f0b3e207a5620542f0fd5ac16d930fe360bfc8fc1b28c5caba3eaab607bc9b`. SHA-256 file blackboard giữ nguyên `803de3443e90976555c412a8e3147092522e0e26c5eb59cf22a0ea758cc95dfc`.

## Kiểm thử

- Regression mới `tests/nq/nqtt2g_chalk.test.mjs`: cùng byte test trên base, plain và preload đều 1 đạt / 1 hỏng; hỏng tại emissiveMap còn null. Trên bản cuối 2/2 đạt ở cả hai cách chạy. Blob base được nạp trong tiến trình Node bằng hook riêng trong E, không thay working tree đang chạy selector.
- Nhóm tập trung blackboard, readability, yard và regression mới: **35/35**, plain và `--import ./tests/net/register.mjs`.
- ESM check cả ba file JS/MJS mới/đổi bằng `node --input-type=module --check < file`; `git diff --check` sạch.
- TXP1: `checkContent(file,releaseText(file,source).check,rules,source).errors=[]` ở decor và blackboard; `scanBrandText` không finding. CLI `ci_brand_grep`: **0 hits, 77 allowed, 0 stale**, content 0 hits trong 58 file. Không sửa công cụ kiểm chữ.
- Selector bắt đầu với 468/1980 file, `full=no`; chạy đúng lệnh yêu cầu với timeout 95 phút, chờ suất Mac hợp lệ. Sau cập nhật KNOWLEDGE, ba file chọn thêm chạy riêng 24/24 đạt. Kiểm lại tập chọn cuối: 471/1980 file, full=no; 5 file thay đổi. Không chạy full suite.

Ba file bổ sung là `tests/e9_xq_labels.test.mjs`, `tests/gfx_gbrhffu_handoff.test.mjs`, `tests/solo_public.test.mjs`. Dòng tổng kết bên dưới gồm 467 file sau khi bỏ đúng một file Darwin đã được selector quarantine; cộng ba file bổ sung là 470 file đã chạy trong 471 file chọn cuối.

```text
TEST_SELECT pass=4698 fail=32 files=467 ms=3659659 skip=24
```

Lệnh selector: `timeout 95m node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base aaf1e4182d3a1972cdac279ffc6feb238c4797bf --run`. Lượt `--json` đối chiếu cuối cũng có timeout 95 phút. Các lượt này không dùng local noibo làm diff target.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: base/env, fixture `/proc` đã được quarantine; CI laptop chạy lại Linux. Các test browser có trong tập chọn vẫn chạy headless theo selector; ảnh chứng nhận riêng của job dùng GPU Metal thật.

## Reds đối chiếu BASE

Đã tái hiện **32/32 case đỏ** với cùng tên test, cùng vị trí assertion và cùng thông báo lỗi trước stack trên base ghim (chỉ chuẩn hóa PID riêng của mỗi tiến trình trong `/proc/self/task/<pid>/children`); `base-reds-comparison.json` giữ cả hai thông báo gốc và so sánh từng case, không chỉ đếm file. Không có lỗi do bản sửa NQTT2G trong tập hồi quy. Phân biệt lỗi base và môi trường như sau:

| File / vị trí | Số case | Phân loại và lỗi trùng BASE |
|---|---:|---|
| `tests/e10_hermetic_census.test.mjs:98` | 1 | **base**: hai fixture ACTGEAR2 thiếu khai báo hợp đồng môi trường |
| `tests/nx86_mackit_negative_fixture.test.mjs:8`, `:34` | 4 | **base/env**: Darwin không có `prctl` của Linux |
| `tests/v2/i1e_activation.test.mjs:153` | 1 | **base/env**: `ENOENT scandir /proc` |
| `tests/v2/nx07_migration_scope.test.mjs:12`, `:17` | 2 | **base**: assertion scope migration 220/240 cũ |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs:32`, `:88`, `:107`, `:207` | 4 | **base/env**: supervisor đòi Linux `/proc`/`prctl`; startup migration không tới điểm giữ |
| `tests/pages/build_pages.test.mjs:175`, `:451` | 2 | **base**: ba finding `js/nq/vase/overlay.js:52:20`, `:54:41`, `:55:41`; dry-run stub trả 1 thay vì 2 vì cùng gate này |
| `tests/pages/glb_parts.test.mjs:156` | 1 | **base**: cùng ba finding overlay |
| `tests/pages/cifix111_rgclean3c_integration.test.mjs:50` | 1 | **base**: census thấy 3 thay vì 0, cùng overlay |
| `tests/pages/rgclean3b_slice.test.mjs:136` | 1 | **base**: cùng census overlay 3 thay vì 0 |
| `tests/pages/rgclean3c_slice.test.mjs:251` | 1 | **base**: cùng census overlay 3 thay vì 0 |
| `tests/pages/rgclean3d_slice.test.mjs:191` | 1 | **base**: cùng ba finding overlay ngoài multiset lịch sử |
| `tests/pages/rgclean3e_slice.test.mjs:392` | 1 | **base**: cùng ba finding overlay |
| `tests/pages/rgclean3n_slice.test.mjs:237` | 2 | **base**: hai project đều thấy cùng finding overlay ngoài ledger |
| `tests/nq/nq13_integration.test.mjs:220` | 1 | **base**: cùng ba finding overlay |
| `tests/nq/nqtt1_timeline.test.mjs:272` | 1 | **base**: dọn capture còn 1 thay vì 0 |
| `tests/nq/nqtt2_vase.test.mjs:136` | 1 | **base**: cùng ba finding overlay |
| `tests/nq/nqtt3_classphoto.test.mjs:121`, `:136`, `:179` | 3 | **base**: cancel dock vắng, state `idle` thay `countdown`, NPC staging bằng 0 |
| `server/test/i1a_economy.test.js:50` | 1 | **base/env**: `ENOENT mkdtemp /work/i1a-restart-XXXXXX`, đường dẫn Docker/Linux không có trên Mac |
| `server/test/i1e_internal.test.js:24` | 1 | **base/env**: `ENOENT open /proc/self/task/<pid>/children` |
| `server/test/nx140_gateway_seq_fuzz.test.js:9`, `:24` | 2 | **base**: `minimizedReplay.verified` bằng false thay vì true ở cả lỗi đồng bộ và bất đồng bộ |

Các test đóng gói chỉ gọi dry-run và `stub_wrangler`; `HPW_NO_DEPLOY=1` giữ nguyên. Không đăng nhập, không dùng tài khoản Cloudflare thật và không phát hành. 34 nguồn test/fixture/checker/runtime liên quan đã đối chiếu SHA-256, trùng byte với base. Những lỗi base/env được giao CI Linux kiểm lại; các lỗi base còn lại được ghi rõ, không gộp thành thành công của selector.

`base-env-*.log`, `base-env-provenance.json` và `base-reds-comparison.json` lưu đối chứng. HEAD vẫn là base ghim khi chạy selector/đối chứng, nên các test đọc blob HEAD đã chạy đúng base. Với test đọc working tree, `base-source-hook.mjs` trả byte base của decor/blackboard qua import và readFileSync, không đổi cây đang chạy selector. Các nguồn kiểm thử/fixture liên quan giữ nguyên so với base ghim; không sửa assertion của tính năng khác để đổi kết quả. I1e để lại hai tiến trình fixture trong mỗi lượt selected/base vì thiếu `/proc`; đã kiểm PID → toàn chuỗi cha đến đúng session do job tạo và cwd trong worktree trước từng SIGTERM. Chỉ dọn bốn PID fixture đó; selector tiếp tục bình thường. Audit trong `owned-fixture-cleanup.jsonl`.

## Gói chủ dự án và bằng chứng

`owner/index.html`, `owner/tom_tat.txt` (7 dòng), `owner/manifest.json` và 14 JPEG trước/sau: góc `san_1280x720_t3`, PC 6 m, phone 6 m, PC/phone 20:00, cận PC 2 m và PC 10 m. Chú thích tiếng Việt bằng HTML; không SVG text hoặc lớp chữ phóng đại trên khung game. Ảnh giữ HUD; đặt người chơi cùng camera ở từng khoảng cách qua QA teleport, không để avatar ở 6 m che góc sân 9 m.

Góc san tái dựng từ JPEG đính kèm: mặt bảng khoảng 154×78 px, tâm (640,298), 9 m, FOV 60°, view offset 62 px. Attachment không có tọa độ camera gốc; trước/sau dùng cùng camera tái dựng, ghi đủ camera/lookAt/FOV/view trong JSON. Ảnh 2 m dùng FOV 65° và view offset −45 px để mặt chữ nằm giữa điều khiển thật.

Chỉ cổng số tại 6 m dùng để quyết định yêu cầu chính. Ảnh phone 2 m trong matrix phụ bị cắt hai bên nên không đưa vào gói chủ/gate. Max ROI của ảnh PC 2 m có thể chứa mép nhãn chỉ đường DOM; không dùng max đó kết luận bloom. Kiểm bloom/peak ban đêm dùng ROI bảng rõ tại 6 m và cận trên shader nêu trên.

Bản giao: `/Users/macstudio/hp-world-work/jobs-out/NQTT2G/`; trong đó có báo cáo, owner và bằng chứng cần thiết. `docs/NQTT2G_REPORT.md` và `E/NQTT2G_REPORT.md` giống byte. E chỉ là bằng chứng bị gitignore, không commit.

## Ngoài WRITE_SET (cần thiết)

Không có.

## Test oracles updated

Không cập nhật oracle cũ. Các pin mới ghi trực tiếp từ base trước khi sửa vật liệu, không repin sau để che thay đổi layout.

## Incidental

Không có chỉnh sửa census/registry/count ngoài WRITE_SET.

STATUS: GO
