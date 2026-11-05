# F1bFUFU — chú giải, fit tuyến và bảng màu bản đồ

Theo dõi **F1bFUFUFU** (05/11/2026, sau review đã merge tại noibo `55d0685c`). Base được cấp trong hộp là `62c32d2`; mã và test của lượt này tại `4223ad1`. Bằng chứng mới: `/work/evidence/f1bfufufu/`. Bản ghi F1bFUFU cũ bên dưới được giữ làm lịch sử.

`fitDestination()` dùng padding CSS px: trên `min(140, 0.35*h)`, dưới `min(sheetHeight+24, 0.4*h)`, hai bên 80. Khi phần còn lại dưới 120 px, fit vị trí người chơi và điểm đến; giữ mức rộng bản đồ tối thiểu 90 m của `fitRouteBounds()`. Khi đủ chỗ vẫn fit mọi góc tuyến. Hai ResizeObserver hiện hữu tiếp tục refit khi canvas/thẻ đổi kích thước; không thêm observer hoặc đọc layout trong đường vẽ.

Chú giải rút gọn thành tên loại, ví dụ “Nhiệm vụ”, “Tuyến”, “Điểm đến”; mỗi hàng không xuống dòng. `aria-label` vẫn chứa tên và hình dạng bằng VI/EN. Cả chip lớp và hàng chú giải có điểm snap trên điện thoại dọc. Panel ưu tiên mốc 172 px trong canvas; khung Nửa ngắn hạ mốc vừa đủ giữ vùng cuộn 88 px. Ở ca 390×844, panel bắt đầu tại 117,188 px tính từ canvas, dưới hàng lọc. Trên PC, mở panel thu thẻ thông tin, đóng panel khôi phục trạng thái trước đó; mở lại thẻ bằng tay sẽ đóng panel.

| Ca điện thoại Nửa 390×844, DPR1 | Chiều cao tuyến | Canvas phía trên thẻ | Tỷ lệ |
|---|---:|---:|---:|
| Tính lại bằng công thức fit cũ trên cùng polyline | 49,188 px | 213,188 px | 23,07% |
| Mã mới trong Chromium | 98,218 px | 213,188 px | 46,07% |

Nhãn vẫn hiển thị 435 m; `route.metres` của polyline trong probe là 431,499 m. Hai đầu tuyến nằm trên thẻ thông tin. `tests/map2_fit.test.mjs` thêm gate tuyến chiếm ≥40% chiều cao canvas phía trên thẻ ở ba chiều cao 230/298/316 px, kiểm fallback hai đầu, mức 90 m, khung ẩn, fit đủ góc khi rộng và thao tác mở/đóng panel PC. Bộ kiểm yêu cầu được giữ nguyên:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/j11_phone_fit.test.mjs tests/f1_*.test.mjs tests/map2*.test.mjs
node tools/ci_brand_grep.mjs
node /opt/box/game-shot.mjs --name f1bfufufu-boot --root /work/repo --path '/index.html?quality=lite&aq=0&labels=0' --time 10 --w 640 --h 360 --shots 1 --settle-s 5 --title-shot off
node /work/evidence/f1bfufufu/capture.mjs --out /work/evidence/f1bfufufu/final
```

Base: 65/65 đạt. Mã đã commit: 67/67 đạt, 0 lỗi/skip (`tests_committed.tap`). Test hồi quy đỏ trên base lưu ở `fit_red.tap`; lần kiểm ứng viên chưa chốt nằm ở `tests_candidate.tap`. Brand: 0 hits, 0 stale. Boot chuẩn: exit 0, `pass:true`, 0 pageerror/console error/request JS hoặc GLB cùng origin hỏng, TIER1, Chromium 156, SwiftShader (`/work/evidence/shots/f1bfufufu-boot/summary.json`).

Lượt chốt `final/summary.json`: exit 0, `pass:true`, ba PNG, 0 pageerror/console error/HTTP lỗi/request hỏng, 0 GLB có lần tải cuối lỗi. Panel điện thoại và PC đều kiểm đủ 8/8 hàng một dòng, toàn hàng cuộn tới được và hit-test không bị che. Thẻ PC giảm từ 322 xuống 277,188 px khi panel mở, trở về 322 px khi đóng. Các hash runtime trong summary khớp `4223ad1`.

Đã xem ảnh [tuyến Nửa rõ, từ lượt đầu cùng hash runtime](/work/evidence/f1bfufufu/browser/phone_half_route.png), [panel điện thoại chốt](/work/evidence/f1bfufufu/final/phone_layers.png), [panel PC chốt](/work/evidence/f1bfufufu/final/pc_layers.png). Ảnh tuyến ở lượt chốt có thông báo “Xem phố đã?” tạm che một phần nét dưới; giữ cả ảnh này, dùng ảnh tuyến rõ của lượt đầu để xem hình. Số đo tuyến ở cả hai lượt khớp nhau.

Lượt ảnh đầu kiểm được điện thoại nhưng probe PC áp nhầm khoảng chừa fade 20 px vốn chỉ có trên điện thoại; giữ nguyên `browser/`, `capture_first.mjs`, `capture.log` để đối chiếu. Probe chốt dùng đúng khoảng chừa theo thiết bị và ghi dần từng hàng vào JSON. Không tính lỗi probe này là kết quả đạt của toàn lượt.

**Còn thiếu mục 4: ảnh GPU thật.** Hộp không có `/dev/dri`; renderer thực tế là ANGLE/SwiftShader. Các PNG và số đo trong lượt này chỉ kiểm chức năng; không thay thế ảnh GPU thật, không đo hiệu năng. Trên host có GPU, dùng `capture.mjs` từ evidence, đặt `PW_PATH`/`CHROME_PATH` phù hợp và chạy dưới khoá:

```sh
node tools/qa/gpulock.mjs run -- node <capture.mjs> --gpu --root <repo-da-merge> --out <thu-muc-bang-chung>
```

Script chụp `phone_half_route`, panel điện thoại và panel PC; `--gpu` yêu cầu renderer thật, nếu rơi về SwiftShader sẽ báo lỗi. Cần xem lại ảnh trên cây đã merge ở host. Phạm vi lượt này chỉ sửa `css/map2.css`, `js/map2/index.js`, `tests/map2_fit.test.mjs`, báo cáo này. 29 tệp bảo vệ khớp byte với base, gồm toàn bộ phone JS, main/index, phone CSS và test J11 (`protected_hashes.json`). Activities tabs, Board host API v1, fishing/kite split được giữ nguyên. Không push.

---

## Bản ghi F1bFUFU trước follow-up

Đã xử lý cả bốn mục. Base hộp là `570bd81` (snapshot noibo có F1b/F1bFU); mã runtime chốt tại `9190ef3`, sau commit `31d30a8`. Node 24.21.0; Chromium 156; Linux. Bằng chứng: `/work/evidence/f1bfufu/`, boot chuẩn: `/work/evidence/shots/f1bfufu-boot/`. Không push.

Panel lớp dùng chiều cao sheet từ ResizeObserver sẵn có để giới hạn `max-height`, cuộn bằng `overflow:auto`, tính padding bằng `border-box`, chừa 8 px phía trên sheet. Khi chỗ trống thấp, panel dịch lên; `z-index:6` giữ nó trên ô tìm kiếm có z-index 5. Đã cuộn lần lượt từng hàng và kiểm `elementFromPoint` ở tâm hàng để phát hiện phần bị ô khác che.

| Ca chụp | Chiều cao panel | Nội dung cuộn | Khoảng cách tới sheet | Cuộn tới / không bị che |
|---|---:|---:|---:|---:|
| `phone_red-green_day_legend` | 174 px | 570 px | 8.406 px | 8/8 · 8/8 |
| `phone_blue-yellow_night_legend` | 174 px | 570 px | 8.406 px | 8/8 · 8/8 |
| `pc_red-green_day_legend` | 122 px | 570 px | 8.000 px | 8/8 · 8/8 |
| `pc_blue-yellow_night_legend` | 122 px | 570 px | 8.000 px | 8/8 · 8/8 |

Cả bốn ca có điểm đến; sheet mở rộng để nút X và Thuyền hiện đồng thời. Panel nằm hoàn toàn trên sheet. Ảnh chụp ở cuối vùng cuộn; đủ tám hàng tiếp cận được trong panel, không cần chúng hiện cùng lúc. Điện thoại có viewport 390×844 DPR3, PNG 1170×2532. PC có viewport 960×540, PNG 960×540 với `scale:'css'`; cùng context DPR3 để lần lượt kiểm hai kích thước bằng một browser.

| Điện thoại · đỏ–lục ngày | Điện thoại · xanh–vàng đêm |
|---|---|
| ![Chú giải ngày, điện thoại](/work/evidence/f1bfufu/final/phone_red-green_day_legend.png) | ![Chú giải đêm, điện thoại](/work/evidence/f1bfufu/final/phone_blue-yellow_night_legend.png) |

| PC · đỏ–lục ngày | PC · xanh–vàng đêm |
|---|---|
| ![Chú giải ngày, PC](/work/evidence/f1bfufu/final/pc_red-green_day_legend.png) | ![Chú giải đêm, PC](/work/evidence/f1bfufu/final/pc_blue-yellow_night_legend.png) |

Ở “Nửa”, bản sửa fit mọi điểm polyline vào canvas trừ dải tìm kiếm/bộ lọc 140 px, hai bên 80 px, phía dưới bằng chiều cao sheet thực tế +24 px cho marker. Refit khi tính tuyến, mở bản đồ hoặc canvas/sheet đổi kích thước. Tái dùng hai observer hiện hữu; không thêm đo layout vào đường vẽ, không gọi provider khi boot. Pan/zoom thủ công được giữ giữa các sự kiện refit; PC không tự fit theo chính sách điện thoại.

Ca tái hiện hiển thị 435 m, từ gần (-6,91) tới (-120,-80), nhãn “Điểm đến thử”. Base không có nhãn điểm đến trên canvas; bản sửa có cả tuyến và nhãn. Sheet cao 87 px nên padding-bottom=111 px. Tọa độ viewport của toàn tuyến: x=172.297–217.703; y=625.906–674.906; mép sheet ở y=699. Nhãn nằm ở y=602.812–622.812. Test `map2_fit` kiểm mọi góc tuyến, tuyến ngang/dọc/đơn điểm, canvas ẩn/hết chỗ, tăng padding theo chiều cao sheet, đường gọi thật và PC.

| Trước · Nửa 390×844 DPR3 | Sau · Nửa 390×844 DPR3 |
|---|---|
| ![Tuyến bị che trên base](/work/evidence/f1bfufu/baseline/phone_half_route.png) | ![Tuyến và nhãn sau fit](/work/evidence/f1bfufu/final/phone_half_route.png) |

Nền đất đo bằng `getImageData` từ canvas thật là RGBA(244,236,218,255), `#f4ecda`. Có mẫu opaque thật cho cả bảy vai trò của mỗi mode; màu xanh thu từ chấm địa danh đã khám phá trên minimap. Probe chỉ thêm địa danh gần nhất vào tập khám phá trong bộ nhớ của browser kiểm thử. `tests/f1_map_pixels.json` giữ tọa độ, canvas nguồn, RGBA và số pixel; `f1_cvd_palette` dựng lại hex từ RGBA, kiểm khớp token hiện tại và contrast ≥3,3:1 cho mọi màu ngày.

| Swatch ngày | Contrast trước trên đất đo | Màu chốt | Contrast sau |
|---|---:|---|---:|
| `#a87c03` | 3,2179:1 | `#977003` (−10% RGB) | 3,8528:1 |
| `#9d7b5e` | 3,2896:1 | `#8d6f55` (−10% RGB) | 3,9355:1 |
| `#668a7c` | 3,2518:1 | `#5c7c70` (−10% RGB) | 3,9057:1 |
| `#7a8830` | 3,3119:1 | `#7a8830` | 3,3119:1 |

Hạ riêng ba swatch làm mất khoảng cách với màu lân cận, nên các vai trò được giải cùng. Đêm xanh–vàng dùng mặt trời `#d9c86a`, tuyến `#e9ffff`; ΔE00 sun/route đạt 28,6369 normal và 30,5513 tritan (cũ chỉ thay sun: 12,4477/7,6971). Bộ đêm chốt lần lượt accent/teal/sun/sun-ink/ink-2/green/route: `#f58504 / #2ad7c9 / #d9c86a / #828b27 / #a19af8 / #1d9064 / #e9ffff`. Normal và đỏ–lục đêm giữ bảng cũ. Các gate F1b vẫn kiểm mọi cặp ≥20, so đất ≥15, contrast ≥3 và tuyến tối nhất ngày/sáng nhất đêm; thêm gate pixel ngày ≥3,3 và sun gần màu vàng dịu.

| Mode | Theme | Vision | ΔE00 cặp thấp nhất | ΔE00 so đất thấp nhất | Contrast thấp nhất |
|---|---|---|---:|---:|---:|
| red-green | day | normal | 21.8172 | 37.0407 | 3.3185:1 |
| red-green | day | deutan | 20.4930 | 35.0857 | 3.3185:1 |
| red-green | day | protan | 20.8559 | 32.6527 | 3.3185:1 |
| red-green | night | normal | 22.4581 | 36.3024 | 3.2071:1 |
| red-green | night | deutan | 21.8441 | 38.6426 | 3.2071:1 |
| red-green | night | protan | 21.5411 | 35.0685 | 3.2071:1 |
| blue-yellow | day | normal | 20.7122 | 34.2866 | 3.3119:1 |
| blue-yellow | day | tritan | 20.6173 | 31.3146 | 3.3119:1 |
| blue-yellow | night | normal | 20.6898 | 43.4201 | 4.1548:1 |
| blue-yellow | night | tritan | 20.6485 | 36.2363 | 4.1548:1 |

Lệnh kiểm cuối:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/f1_*.test.mjs tests/map2*.test.mjs tests/j11_phone_fit.test.mjs tests/ui3_apps4.test.mjs tests/preship_fixset.test.mjs
node tools/ci_brand_grep.mjs
node /opt/box/game-shot.mjs --name f1bfufu-boot --root /work/repo --path '/index.html?quality=lite&aq=0&labels=0' --time 10 --w 640 --h 360 --shots 1 --settle-s 5 --title-shot off
node /work/evidence/f1bfufu/capture.mjs --root /work/repo --out /work/evidence/f1bfufu/final
```

Acceptance: 76 ca, 74 đạt, 0 lỗi, 2 skip thuộc hai kiểm rollback PowerShell vì thiếu `pwsh` (cũng skip trên base); exit 0. Log `tests_acceptance_final.txt`; test pixel/fit riêng 23/23 tại `pixel_and_fit.txt`. Brand gate: 0 hits, 0 stale, exit 0 (`brand_gate.txt`). Test fit mới đỏ trên base vì thiếu export, xanh sau sửa (`route_red.txt`, `fit_final.txt`). Base acceptance trước thay đổi: 60 đạt, 2 skip, 0 lỗi.

Boot và lượt browser cuối: `pass:true`, 0 pageerror, 0 console error, không request JS/GLB cùng origin hỏng hoặc GLB có lần tải cuối lỗi; TIER=1, Chromium 156.0.8078.73, SwiftShader. Chỉ kiểm chức năng/hình ảnh; không suy hiệu năng GPU. Đã xem trực tiếp ảnh tuyến và bốn ảnh legend cuối. JSON hình học, raw pixel, lỗi/request và danh sách ảnh nằm trong `final/summary.json`. Phiên lệnh của công cụ báo mã143 sau khi log đã in JSON hoàn tất (`pass:true`, `phase:done`,6 ảnh); summary không ghi fatal. Không gán exit0 cho phiên này; trạng thái công cụ được lưu tại `capture_tool_status.json`.

Phạm vi runtime chỉ `css/map2.css`, `js/map2/core.js`, `js/map2/index.js`; test chỉ `f1_*`/`map2_*`, thêm report và đúng một bullet trong mục `## F1b` hiện hữu của KNOWLEDGE. 36 tệp bảo vệ trùng byte với base (`protected_hashes.json`), gồm main/index/bootguard/brand/platform/mapdata, toàn bộ phone JS và test ghim cũ. Activities giữ “Đời sống phố / Câu cá & diều / Bàn cờ”, Board host API v1 và hold split fishing/kite; không sửa asset, thư viện, phụ thuộc hoặc dữ liệu sinh tự động.

Các lượt thử được giữ: `invalid_viewport/` sai viewport do đóng phiên CDP đã override metrics; `baseline_route/` chỉ hoàn tất ảnh Nửa trước khi kiểm DPR kế tiếp chặn lượt. `baseline/` là đối chứng hoàn tất, 0 pageerror. `candidate/` là bản kiểm hình học đầu tiên: đã phát hiện ô tìm kiếm che phần đầu panel khi xem ảnh và bổ sung z-index 6 cùng phép kiểm hit-test; chỉ dùng `final/` để nghiệm thu. Ảnh PC base ở khung điện thoại thường, ảnh PC cuối ở mapExpanded; ảnh PC base không dùng so sánh pixel. Các giới hạn/lần thử này không được tính là pass của bản chốt.

STATUS: PARTIAL — F1bFUFUFU còn ảnh GPU thật dưới gpulock trên cây đã merge.
