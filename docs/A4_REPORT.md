# A4F — Khôi phục tem khắc và sửa sổ phát hành CDE

Ngày: 03/11/2026. Một vòng sửa theo review A4, **phương án (b) tạm thời đã được review cho phép**. Bản A4 trong hộp là `da4d78a`; không có object `3df64070`. Không push/deploy, không tạo tác tử con, không cài gói.

## Kết quả và từng phát hiện

Hai tem ga/cầu trở lại nét khắc và nhãn serif cũ, cùng đĩa giấy kem với 12 tem đã được chấp nhận. Tăng độ đậm của mực sẵn có để đạt **≥4,5:1 ở cả 128 và 64 px**, trên cả hai nền. Taxi và 12 tem còn lại giữ nguyên byte/SHA-256 của A4. `docs/art/CDE_runtime.json` đã cập nhật đúng 15 bản ghi, trong ngoại lệ phạm vi được giao.

| Phát hiện review | Cách xử lý / bằng chứng |
|---|---|
| Hai master phẳng, chữ sans khác bộ khắc serif | Thay bằng nét khắc cũ theo (b); đối chiếu gốc / A4 bị bác / master bị bác / bản phục hồi / WebP cuối ở `quality/a4f-C_stamp_{station,bridge}.png`; tờ `a4f-family.png` cạnh 4 tem cùng họ. Chữ và dấu là pixel gốc, không dựng chữ mới. |
| Motif nhỏ, nhãn khó thấy ở ~64 px | Motif đo **70,1% ở 128 px, 68,5% ở 64 px** so với đường kính giấy; phép đo loại cả vòng mực cũ và vòng chấm của master bị bác. Ở 64 px, số pixel mực trong vùng nhãn tăng ga **56→168**, cầu **56→143**. Test chặn motif <65%, chữ quá nhỏ/nhạt và mất chi tiết khắc; đây là kiểm pixel, không phải OCR. PNG 64 px là bằng chứng đọc trực quan. |
| Mực 3,52 / 3,63, dưới 4,5 | Ga **5,110** ở 128 / **4,604** ở 64; cầu **5,215** / **4,585**, như nhau trên hai nền. Ngưỡng riêng hai tem tăng từ 3 lên 4,5; thêm kiểm 64 px. |
| Cầu không có vòm đỏ, ga không có mặt vàng | **Áp dụng ngoại lệ tạm (b), không nhận đã có master mới.** Giữ hình/nhãn khắc cũ, không tự vẽ một phong cách thay thế. Bản kiến trúc/màu đúng (vòm đỏ, mặt vàng) vẫn cần Design giao sau; đó là giới hạn của phương án review đã cho phép. |
| `CDE_runtime.json` sai bytes/hash 15/15 | Cập nhật cả 15 từ WebP cuối; test A4 kiểm độc lập với skip ASSETS_SHA của Pages. Đối chứng sổ cũ trượt; đo trực tiếp blob Git trước/sau commit theo đúng phép so của Pages. |
| Giữ phần tốt của A4 | `measurements/source-and-retention.json`: taxi + 12 tem byte-identical, **13/13**. Không thay JS/CSS, portrait, brand, uikit hay asset nặng. |

## Nguồn và xử lý ảnh

Đã đọc `/work/attach/A4/MANIFEST.md`; gói giao vẫn chỉ có các master phẳng bị bác. Do thiếu blob Git gốc, nguồn phục hồi là **ảnh PNG lossless `A4/A4_before_after.png` do Claude Design giao**, chụp WebP trước A4 ở đúng 128×128 trên hai nền đã biết. Script nguồn `a4/scripts/recover.mjs` lấy ga tại x=372, cầu x=562; y ngày=44, đêm=372; không resize/cắt vào nét. Suy ngược alpha/RGB từ hai phép source-over rồi ghép lại: sai số tối đa **1/255 mỗi kênh**, trung bình ga 0,0606 và cầu 0,0672. Không khẳng định khôi phục đúng bytes hoặc SHA của WebP cũ. Hash ảnh nguồn, vùng trích, master phục hồi và file cuối đều được ghi trong provenance và `measurements/recovery.json`.

Đĩa đúng MANIFEST: viewBox96, tâm(48,48), r46, fill `#FFF6E6`, stroke `#E9D6B4`, width1,5. Nét khắc giữ nguyên RGB/vị trí; chỉ tăng alpha mực teal hiện hữu theo `a' = 1-(1-a)^p`, ga p=1,5, cầu p=3. Đo **0 pixel mực được thêm vào nơi vốn alpha=0, 0 kênh RGB bị đổi trước ghép giấy**. Không vẽ lại kiến trúc/nhãn hay thêm chữ SVG. Quyền tác giả nét khắc cũ giữ nguyên; attribution **“Claude Design, Phố Cảng, self-made, 31/10/2026”** chỉ áp dụng taxi và đĩa giấy, không gán việc phục hồi cho Design.

sharp0.35.5 từ server/node_modules có sẵn; WebP quality90, alphaQuality90, effort6. Tất cả giữ tên và **128×128**. Có 14 tem + 1 taxi. Tổng gốc **220.234 B**, A4 **113.608 B**, A4F **116.170 B**; mọi ảnh ≤ ngân sách trước A4. Không đổi bộ nén của 13 ảnh đã được chấp nhận.

| Tệp | Trước A4 (B) | A4 bị bác (B) | A4F (B) | Ngày / đêm 128 px (:1) | Ngày / đêm 64 px (:1) |
|---|---:|---:|---:|---:|---:|
| `C_job_taxi.webp` | 15,574 | 3,012 | 3,012 | 9.628 / 8.468 | — |
| `C_stamp_bridge.webp` | 11,228 | 6,758 | 7,646 | 5.215 / 5.215 | 4.585 / 4.585 |
| `C_stamp_cathedral.webp` | 16,864 | 7,378 | 7,378 | 4.282 / 4.282 | — |
| `C_stamp_chuahang.webp` | 14,312 | 8,774 | 8,774 | 4.674 / 4.674 | — |
| `C_stamp_dennghe.webp` | 13,374 | 8,100 | 8,100 | 4.687 / 4.687 | — |
| `C_stamp_dinhhk.webp` | 13,096 | 7,904 | 7,904 | 4.282 / 4.282 | — |
| `C_stamp_lake.webp` | 12,734 | 8,016 | 8,016 | 4.782 / 4.782 | — |
| `C_stamp_lechan.webp` | 10,238 | 7,276 | 7,276 | 5.289 / 5.289 | — |
| `C_stamp_market.webp` | 14,548 | 8,596 | 8,596 | 5.004 / 5.004 | — |
| `C_stamp_museum.webp` | 16,714 | 7,654 | 7,654 | 4.059 / 4.059 | — |
| `C_stamp_opera.webp` | 19,856 | 8,086 | 8,086 | 4.005 / 4.005 | — |
| `C_stamp_port.webp` | 11,980 | 7,868 | 7,868 | 4.963 / 4.963 | — |
| `C_stamp_postoffice.webp` | 12,748 | 8,522 | 8,522 | 4.955 / 4.955 | — |
| `C_stamp_quanhoa.webp` | 17,748 | 9,074 | 9,074 | 5.040 / 5.040 | — |
| `C_stamp_station.webp` | 19,220 | 6,590 | 8,264 | 5.110 / 5.110 | 4.604 / 4.604 |

Tương phản là trung bình mực có trọng số alpha, tính luminance sRGB/WCAG sau ghép trên nền **#F6E7CF** và **#08121D**, so với giấy/viền/nền ở vị trí tương ứng. Không đổi cách phân đoạn màu để loại pixel nhạt cho dễ đạt. Giữ anti-alias; không khẳng định mọi pixel biên đạt 4,5. Taxi so với màu sơn/kính/đèn gần nét; 12 tem giữ ngưỡng 3 đã được review chấp nhận. Test kiểm alpha đặc trong đĩa, nền kem, góc trong suốt, decode, dimensions, bytes và provenance.

## Kiểm chứng

- `node --test tests/a4_cde_art.test.mjs`: **35/35**, 0 skip (`logs/a4-final.log`). Đối chứng âm: đưa hai ảnh A4 bị bác trở lại làm trượt cả hai test tương phản và cả hai test motif/nhãn; đưa riêng sổ runtime cũ trở lại làm trượt test sổ (`logs/negative-*.log`, `measurements/negative-controls.json`).
- `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` (thêm `--test-reporter=tap` để lưu log): **783 test, 767 đạt / 14 lỗi nền / 2 skip**. `logs/full-vs-base.json` so tên test với archive nguyên trạng `da4d78a`: **newFailures=[]**, cả 14 lỗi nền tái hiện, không sửa test nền. Hai lỗi PGlite được watchdog kết thúc sau khi đã báo lỗi và giữ handle.
- `node --test tests/pages/build_pages.test.mjs`: **26 đạt / 1 lỗi nền / 3 skip**, cùng đúng kết quả base (`logs/pages-postfinal.log`, `logs/pages-comparison.json`). Esbuild0.28.2 có sẵn, dùng NODE_PATH toàn cục; không chạy npm ci. Lỗi `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản` ở dòng426: thiếu blob ASSETS_SHA nên bước kiểm dựng trả1 trước bước đăng nhập mà test mong2 (`logs/pages-base.log`). Ba skip đều vì thiếu ASSETS_SHA. Không đăng nhập/deploy thật.
- Kiểm blob Git bổ sung đúng logic bytes/SHA-256 của `tests/pages/build_pages.test.mjs:214-222`, không phụ thuộc skip nói trên: **base sai 15/15** (`measurements/committed-ledger-base.json`); HEAD sau commit kiểm **15/15 đạt** (`measurements/committed-ledger-final.json`).
- `node tools/check_assets.mjs`: cùng lỗi base thiếu `assets/audio/music/music-dawn.ogg` ở Git SHA ghim `2a4e1d3905dfa22c0ab415e413c5ffbee2bf737e`, không liên quan hai WebP (`logs/check-assets.log`, `logs/base-check-assets.log`).
- `git diff --check`: đạt. Kiểm phạm vi ở `measurements/scope.json`; `git diff --stat 3df64070` không thể chạy do thiếu object, log giữ trong `logs/requested-base-diff.log`. Không tạo ref thay thế; dùng base hộp `da4d78a`.

Mười bốn lỗi nền được gọi tên theo báo cáo A4 trước và tái hiện lại ở lượt này:

| Tệp | Test / nguyên nhân |
|---|---|
| `act_compact` | `activities retain actual state counts and every authored coach key`: thiếu object74050a34. |
| `audio_review` | `Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion`: DOM giả thiếu dots.append. |
| `en_polish` | `phone contact, call and quest labels have EN paths`: thiếu chuỗi EN Active tasks. |
| `ld_invite` | `front door pictures and OG art match approved provenance`: hero- thiếu; `invitation uses the site mode and preserves legal, age, identity and boot hooks`: regex cũ; `first page code transfer delta stays under 10 KiB and art references have provenance`: thiếu object4c29ddea. |
| `ld_queue_frontage` | `mandatory content has no frontage requirement, and all leased fronts leave story/jobs/party APIs usable`: PGlite substring undefined. |
| `ld_queue_server` | `disposable capacity 2: burst and two tabs preserve cap, reconnect preserves session and durable balance/progress`: cùng lỗi PGlite. |
| `npc_talk_runtime` | `dialogue adds a social line, keeps original story lines, language and completion action`: dots.append. |
| `preship_fixset` | `rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice`: PGlite; `rollback executes recovery in order when cleanup succeeds/fails (all production calls stubbed)` (2 test): thiếu powershell.exe. |
| `tour_overlay_policy` | `save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock`: đường dẫn Chrome Windows cứng. |
| `wave7_atlas` | File test lỗi do canvas giả trả getImageData undefined. |

Hai test PGlite đã báo lỗi nhưng giữ process/handle; watchdog chỉ kết thúc các child đó sau >120 s, ghi PID/lý do/SIGTERM vào `logs/full-watchdog.jsonl`. Đối chứng base lưu cả lỗi và timeout150 s. Hai skip ở bộ rộng vẫn là `LEAN_PC_SNAPSHOT` và `audit/facade_fp.json` chưa được cung cấp.

## Bằng chứng hình ảnh và brand

Các trang HTML standalone trong `a4/` nhúng ảnh, mở được sau khi mang evidence ra: `contact-sheet.html` có đủ 15 ảnh A4/A4F ở 64/128 px trên hai nền; `reference-comparison.html` có gốc khắc / A4 bị bác / master bị bác / bản phục hồi / WebP cuối và tờ cùng họ. PNG tương ứng ở `quality/a4f-page-{1,2,3,4}.png`, `a4f-C_stamp_{station,bridge}.png`, `a4f-family.png`; kiểm 26 PNG bằng `measurements/evidence-audit.json`, không có ảnh trống.

Game-shot chuẩn: `a4/a4f-smoke/summary.json`, vào game được, 0 pageerror/console error/request JS hoặc GLB hỏng. Playwright chụp panel thật ở 390×844 touch và 1280×720 PC, ngày10h/đêm21h: `ingame/summary.json` ghi **16 ảnh**, 0 pageerror/console error/HTTP/request lỗi; PC night chụp qua lượt riêng với `pc-night-summary.json`, pass=true. Danh sách việc và Hộ chiếu CDE có đủ day/night trên phone/PC; Sổ tem UI3 có ảnh phone day/night và được ghi riêng vì `js/tour/stamps.js` không đọc WebP CDE. Ba triptych panel Hộ chiếu có tại `quality/a4f-{phone-day,phone-night,pc-day}-passport-comparison.png`; PC night after giữ riêng trong `ingame/` vì lần mở app Sổ tem legacy bị kẹt sau khi panel Hộ chiếu đã pass. Lượt thử kẹt được giữ dưới `attempts/` và không dùng làm kết quả pass.

QA dùng save solo dùng một lần chứa hai tem ga/cầu để hiện CDE trong Hộ chiếu, không nhận đã chơi mở khóa. Launcher legacy bị ẩn trên touch nên gọi chính handler của `#btnQuest3`, sau đó click thật các nút Hộ chiếu/Đã xong/điện thoại/Sổ tem; đây không phải chứng nhận khả năng tìm menu legacy từ UI touch. Trước/reference/sau chỉ thay src hai ảnh trên cùng DOM/CSS. Taxi trong danh sách đo40×40 CSS px. `js/tour/stamps.js` vẫn dùng SVG UI3 như review chỉ ra; ảnh app đó ghi nhận hiện trạng, không gán thay đổi CDE cho nó. Không đo/kết luận hiệu năng SwiftShader; ảnh raster không thêm motion hay nhánh tier.

**Brand:** taxi vàng nhìn ngang, hatchback hộp, nóc phẳng, đuôi gần đứng, capo ngắn, đường hông thẳng, hai bánh bằng nhau, hộp đèn TAXI trên nóc (không chữ đúng master). Không logo/ghim đỏ/lưới tản nhiệt/chữ ký đèn hay đường mái nhận diện hãng. Hash giữ nguyên bản review đã chấp nhận, ảnh ở40px giữ độ rõ. Không ảnh mạng hay hãng xe mới.

**Tự phê bình:** nét khắc và chữ serif nay cùng họ; đĩa giấy tách khỏi nền đêm, nhãn đậm hơn master bị bác. Nhãn dài của cầu vẫn dày chi tiết ở64px; WebP lossy giữ nhiễu viền nhỏ so với master PNG, cần xem ở kích thước thật. Đây là tem cũ mang tính biểu trưng, chưa phải minh họa mới sửa kiến trúc/màu; vòm đỏ/mặt vàng chưa xuất hiện dưới ngoại lệ(b). Màu chữ địa danh HTML bên ngoài ảnh trên nền teal của Hộ chiếu legacy vẫn tối sẵn như A4, thuộc CSS ngoài phạm vi. Taxi uikit và tích hợp CDE vào Sổ tem UI3 cũng là việc riêng theo review. Không có out-assets cho A20.

STATUS: GO
