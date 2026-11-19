# NQTRIBUTE1 — Chàm phượng trong game

Ngày 19/11/2026. Nhánh `mac/NQTRIBUTE1`, base cố định `268bda302844f67a0793ed75c73d43d50d234bd8`. Commit mã tích hợp: `090a57fd097008b47f302d815ce969568f20478e`; commit bàn giao đầy đủ nằm trong `FINAL_HEAD.txt` của bộ bằng chứng. Không push, deploy hoặc release.

Hoàn thành cả năm vị trí: phông sân khấu, hai cổng THPT và hai cổng THCS Ngô Quyền. Giữ hướng A, chữ chính “Tri ân thầy cô”, dòng chào mừng ở tầng hai và dải ngày `Hải Phòng · 20/11/2026`. Không có vị trí NOT DONE hoặc quyết định thiết kế còn chờ chủ dự án.

## Bằng chứng để xem ngay

Gốc bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/NQTRIBUTE1/`. Bản làm việc tương ứng ở `E/`, không đưa vào Git.

- [Bộ ảnh thiết kế / game, kèm trước / sau](/Users/macstudio/hp-world-work/jobs-out/NQTRIBUTE1/sheets/index.html): năm trang HTML và năm tấm PNG, chú thích tiếng Việt. HTML chọn được tiếng Việt/Anh, PC 6/12/25 m và điện thoại 12 m.
- `owner/`: sáu ảnh đầu tiên, hoàn tất **11:05:36 ngày 19/11 giờ Việt Nam** (`2026-11-19T04:05:36.898Z`), thời gian ghi ở `EARLY.txt`. Gồm sân khấu ngày/đêm, cổng chính THPT ngày/đêm, cổng A và B THCS ban ngày; 0 lỗi trang.
- `before/` và `final/`: mỗi bộ 80 ảnh thật. PC TIER 3: 5 vị trí × 2 thời điểm × 3 khoảng cách × 2 ngôn ngữ = 60; điện thoại TIER 1: 5 × 2 × 12 m × 2 = 20. Điện thoại dùng khung ngang 932 × 430 đúng chế độ chơi; PC 1440 × 900. Sân khấu có ba nhân vật `makeHumanoid` thật đứng trên bục trong cả hai bộ.
- `safari/boot.png`, `safari/result.json`: Safari 27.2, Apple GPU, TIER 1, vào được thành phố và cổng trường; 0 lỗi JavaScript/HTTP. Đóng đúng phiên WebDriver do job tạo, kiểm tra PPID/cwd trước khi dừng driver.
- `fallback/`: sáu ảnh khi tám yêu cầu `fonts.css` nhận CSS rỗng; `document.fonts` không có face nào. Thành phố và chữ dự phòng vẫn hiện, 0 lỗi trang/HTTP. Đây là phản hồi thiếu khai báo font có chủ ý, không phải lần chạy dùng font đã cache.
- `FINAL_PROOF.json`: kiểm tra SHA của bản đóng gói, số ảnh, GPU thật, lỗi trang, Safari, phông dự phòng và các ngân sách của HEAD bàn giao.

Ảnh Chrome dùng `ANGLE Metal Renderer: Apple M5 Ultra`, không SwiftShader. Tất cả công cụ GPU chạy qua `node tools/qa/gpulock.mjs run -- ...`; phục vụ trên `127.0.0.1` với cổng cấp phát tự động. Có 80 ảnh trước trên mã base và 80 ảnh sau trên dist của HEAD cuối. Chú thích đối chiếu là HTML; chỉ crop ảnh thiết kế gốc, không sửa pixel ảnh game. Các bảng đứng/cây vốn có có thể che một phần cổng ở một số góc xa; hình học đó được giữ nguyên.

## Vị trí lắp

Đơn vị mét. Cổng dùng x dọc mặt cổng, y tính từ vỉa hè, z hướng ra phố. Hai neo THPT đã có trong `SITE`, không cần sửa module hình học/collision của trường.

| Vị trí | Tấm mới và tọa độ tâm | Khoảng hở, biển tên | Bằng chứng |
|---|---|---|---|
| Sân khấu THPT | Một mặt **6 × 3**, tâm cục bộ `(0, 2.12 + stageBase, -1.36)` trên khung backdrop; `stageBase=.15`; tâm thế giới y=4.31, đáy y=2.81 | Cột vàng x=±3.06, rộng .12; xà y=`3.69+stageBase`, rộng 6.24. Cột/xà nằm ngoài toàn bộ mặt 6 × 3; không thêm sàn hoặc collider | `sheets/stage.html` / `.png` |
| Cổng chính THPT | Hai phướn **.65 × 2.31**, tâm `(±2.5,1.845,.62)`; băng **4 × .5625**, tâm `(0,3.88,.62)` | Phướn y=.69–3.00 trên trụ. Băng y=3.59875–4.16125; biển tên bắt đầu y=4.20. Che đá khóa vòm theo quyết định chủ, giữ nguyên vòm và hai cửa đi bộ | `sheets/main.html` / `.png` |
| Cổng phụ THPT, Nguyễn Đức Cảnh | Hai phướn **.72 × 2.56**, tâm `(±3.535,2.03,.53)` | y=.75–3.31, trên mảng trụ ngoài lòng cổng 5.6 m; cách mặt portal thực .03 m. Không thêm băng ngang vì biển tên sát vòm; biển tên y=4.05–4.55 không bị che | `sheets/side.html` / `.png` |
| THCS cổng A | Hai phướn **.65 × 2.31**, tâm `(±2.9,2.005,.43)`; băng **5.4 × .82**, tâm `(0,4.91,.43)` | Phướn y=.85–3.16; băng y=4.50–5.32, dưới mái y=5.40. Biển tên y=5.68–6.60. Neo thế giới `(-347.811192,244.559217)` | `sheets/thcs-a.html` / `.png` |
| THCS cổng B | Hai phướn **.62 × 2.20**, tâm `(±4.65,2.70,.49)`; băng **8.32 × .78**, tâm `(0,4.05,.62)` | Phướn y=1.60–3.80; băng y=3.66–4.44, dây lên dầm y=4.80. Không che tên trường y=5.29–5.84; neo `(-332.618049,241.490278)`. Đúng cả khi giữ và khi bỏ trụ giữa | `sheets/thcs-b.html` / `.png` |

Tất cả tấm qua lối đi đều cao ít nhất 3.59875 m, vượt yêu cầu 2.4 m; các phướn thấp áp mặt trụ ngoài lối đi. Cổng B không có chi tiết mới trên tim passage dưới 3.66 m. Mặt sau các tấm cổng là chàm trơn, không lật chữ; thanh treo và dây nằm chung buffer/material với atlas. Phông sân khấu dùng mặt trước trên tấm nền đặc sẵn có. Không thêm collider hoặc sửa safe point.

Kiểm thử đo vertex thật của các quad, các box khung sân khấu và các index span trụ/dầm THCS; không chỉ kiểm mô tả kích thước. Với cổng B, kiểm cả mặt trước trụ giữa cũ và tiết diện thân trụ ở cao độ băng, tránh nhầm với đầu cột rộng hơn ở phía trên.

## Ngân sách

RGBA8, không mipmap cho các texture mới; MiB = 1,048,576 byte. Không thêm đèn động. Một mesh/material cho sân khấu, một cho cả hai cổng THPT, một cho cả hai cổng THCS.

| Texture | TIER 1 | TIER 3 | Giới hạn |
|---|---:|---:|---:|
| Phông sân khấu | 704 × 352 = .9453125 MiB | 1536 × 768 = 4.5 MiB | Theo RECIPE |
| Atlas chung hai cổng THPT | 512 × 216 = .421875 MiB | 1024 × 432 = 1.6875 MiB | Theo RECIPE |
| **Tổng mới THPT** | **1.3671875 MiB** | **6.1875 MiB** | ≤1.4 / ≤6.2 |
| **Atlas chung hai cổng THCS** | **768 × 216 = .6328125 MiB** | **1536 × 432 = 2.53125 MiB** | ≤.65 / ≤2.6 |
| Atlas thẻ sân cũ, trước → sau | 6 → 4 MiB | 6 → 4 MiB | Bỏ hai ô headline/school_name; giữ bốn ô còn lại |

| Vị trí / phạm vi tính | Draw call trước → sau | Tam giác trước → sau | Texture dành cho phần thay đổi |
|---|---:|---:|---|
| Toàn cụm props sân, T1 | 4 → 6 (+2) | 1796 → 1790 (-6) | 10.5 → 9.8671875 MiB, gồm cả tài nguyên sân vốn có |
| Toàn cụm props sân, T3 | 4 → 6 (+2) | 6956 → 6950 (-6) | 19.5 → 23.6875 MiB, gồm cả tài nguyên sân vốn có |
| Mặt sân khấu | +1 atlas riêng | 24 → 2 | .9453125 / 4.5 MiB mới; hưởng phần giảm atlas cũ dùng chung |
| Hai phướn + băng cổng chính THPT | +1 atlas chung hai cổng | 24 → 24, đã gồm mặt sau/thanh treo | .421875 / 1.6875 MiB dùng chung, không nhân đôi |
| Hai phướn cổng phụ THPT | Cùng +1 call của atlas THPT | 0 → 16 | Dùng lại atlas THPT |
| THCS cổng A | +1 atlas chung hai cổng | 0 → 24 | .6328125 / 2.53125 MiB dùng chung |
| THCS cổng B | Cùng +1 call của atlas THCS | 0 → 24 T1 / 40 T3 | Dùng lại atlas THCS; bốn dây chỉ ở TIER ≥2 |

Phần THPT bỏ bốn box thẻ cũ (48 tam giác), thêm 42 tam giác, nên tổng giảm 6. THCS tổng thêm 48 tam giác T1 / 64 T3. TIER ≤1 dùng phiên bản rẻ của painter; không tia/quầng/nhị/phượng bay và bỏ dây cổng B. Atlas trường chung vẫn cần cho các trường khác, nên không lấy phần giảm instance của nó để làm đẹp ngân sách.

`before-budget/capture.json` và `final-budget/capture.json` ghi main-scene render pass thật ở sân và từng cổng, TIER 1/3, từ 12 m, kèm draw calls/triangles và byte texture của các nhóm sở hữu. `BUDGETS.md` trình bày từng cặp trước/sau và phép đo tắt riêng ba mặt tribute ngay trong cùng khung hình. Phép đo cùng khung loại nhiễu NPC/streaming: phần mới ≤2 call trong sân và ≤3 ở mỗi cổng, kể cả các mặt tribute của vị trí khác lọt vào góc nhìn; đạt trần +6 sân / +3 cổng. Chênh tổng scene giữa hai lần boot không được coi là chi phí riêng của tribute.

## Nội dung, lịch và phông chữ

`js/nq/tex/tribute_faces.js` giữ palette, paths, bố cục, kích thước và thuật toán fitting của candidate. Chỉ chuyển nội dung sang bảng JSON/UiText và các phép nối/cắt/viết hoa sang API bảo toàn provenance. Không vẽ chuỗi content bằng `fillText` trực tiếp. `releaseText` của module chạy được với cùng contract như bản nguồn; kiểm release/content không có finding mới.

THPT dùng `content/nq/yard.json`; THCS dùng bảng sẵn có, nằm trong WRITE_SET, `content/lm/thcsnq_signs.json`. Đủ bảy `tribute_*`, `school_name` và `school_name_thcs` tiếng Việt/Anh. Các chữ cố định `upper/name/full` của THCS giữ nguyên. Ảnh thật có cả đổi vi→en→vi trong cùng phiên, không chỉ tải lại trang.

THPT giữ luồng bật/tắt/rebuild theo sân hiện tại. THCS dùng cùng `content/nq/ceremony.json`, `createDecorWindow` và cờ `nq2011`, bao gồm override ngày đã có: cửa sổ trang trí 13–21/11. Không tạo lịch riêng hoặc chuyển sang luôn bật. `createThcsTribute().setOn()` là công tắc phụ để dispose/kiểm thử. Chỉ `row.id === 'thcsnq'` bị loại thêm khỏi lớp trường chung; rule THPT có sẵn và mọi trường khác giữ nguyên.

Vẽ ngay bằng font khả dụng; yêu cầu font bọc `fontSafe`, `loadingdone` vẽ lại. Không sửa `thcsnq_materials.js`, giữ nguyên cơ chế FONT2/HOTFIX-F1 của biển kiến trúc. Material mới dùng cùng map/emissiveMap, intensity .55 ngày / .45 đêm, tên `sign` tránh nhận thêm night wash. Đồng hồ `NIGHT_U` được lấy ở lần render đầu; không kéo Worker của trình duyệt vào painter Node. Ảnh GPU ngày/đêm cho thấy nền chàm và chữ kem giữ màu, không biến thành mảng trắng.

## Kiểm thử

Hai file mới chạy **plain và với `--import ./tests/net/register.mjs`**, xanh trên nhánh và đỏ trên base ở cả hai chế độ:

- `tests/nqtribute1_painter.test.mjs`: 11 mặt × vi/en × ngày/đêm × tier 0–3, atlas/UV, fitting, thiếu font, key content, từ chối raw string, bản `releaseText` minify. Base thiếu painter và các khóa tribute; assertion chỉ rõ điều thiếu.
- `tests/nqtribute1_mounts.test.mjs`: năm vị trí, frame thật, trụ/dầm/biển tên, thông thủy, không collider mới, lịch/cờ, đổi ngôn ngữ, resource dispose, font đến muộn, texture budget và suppression chỉ THCS. Base thiếu các mặt mới; lớp chung còn 4 instance thay vì 3 trong fixture.

Kết quả chi tiết: `new-regressions.json`, `painter-{base,final}-{plain,preload}.log`, `mounts-{base,final}-{plain,preload}.log`.

Kiểm GPU phát hiện RECIPE lấy độ sâu collider cổng phụ .45 m thay vì mặt portal .50 m, làm phướn đặt z=.50 bị giao mặt. Đã thêm regression đọc depth từ lệnh dựng portal thật: đỏ trước sửa (`side-offset-before.log`), xanh sau dịch mount ra z=.53. Lưu ảnh lỗi ở `side-mount-before/`, ảnh sửa ở `detail-side/` và bộ `final/`; chạy lại 10 file tham chiếu decor, plain/preload (`offset-regression/`).

**29 file trực tiếp liên quan**, từng file chạy riêng ở cả hai chế độ, đều xanh sau cập nhật oracle. Danh sách: `all-direct-tests.txt`; log ở `regression/`, `extra-regression/`. Gồm NQ11, NQ13, NQ15, NQA34, NQMISC2, NQQA1, chalk, classphoto, SC04/05/06/06R/07/07FU/07FUFU/08, THCSNQ1/2 và các kiểm release/content. `RGFIXTHCS` lần đầu trùng lúc HEAD chưa chứa thay đổi JSON; chạy lại trên HEAD đã commit xanh cả hai chế độ, không sửa assertion của file đó.

Đã chạy selector ngoài repo, timeout 90 phút, chờ slot hợp lệ:

```sh
timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs \
  --base 268bda302844f67a0793ed75c73d43d50d234bd8 --run \
  --files-from E/direct-tests.txt --concurrency 1
```

```text
TEST_SELECT_INFO base=files changed=24 selected=101/2162 full=no graph_ms=547 parsed=5930 reparsed=5
TEST_SELECT pass=1256 fail=16 files=100 ms=1136915 skip=18
```

Lệnh có `--base` ghim đúng; phạm vi `--files-from` dung hòa yêu cầu phải chạy selector với lệnh cấm chạy selector rộng 53 phút/full suite. Lượt JSON chỉ lập kế hoạch rộng chọn 679 file, không thực thi. Năm file đọc trực tiếp bổ sung được chạy riêng hai chế độ sau đó; tổng danh sách trực tiếp là 29. Không chạy full suite. Không bỏ test browser do quy tắc Node-only; mọi file trong lượt selector đã được thực thi theo nhóm được chọn.

Phân loại 7 file đỏ của lượt selector:

| File | Kết luận sau đối chiếu |
|---|---|
| `tests/thcsnq1_frontage.test.mjs` | Pin cũ 0 updater; đã cập nhật có provenance cho một updater tribute, xanh plain/preload |
| `tests/nx86_mackit_negative_fixture.test.mjs` | **base/env**, cả base và nhánh: `prctl` không có trên Darwin |
| `tests/v2/nx07_migration_scope.test.mjs` | **base/env**, cả base và nhánh: supervisor yêu cầu Linux `/proc`/`prctl` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | **base/env**, cùng lỗi supervisor/cancellation trên base và nhánh |
| `tests/pages/build_pages.test.mjs:263` | **base/env**, base và nhánh cùng pin `assets/art/cde/D_portrait_man_ga.webp`: 10650 byte thực tế khác 42648 trong provenance cũ. Không liên quan tribute; không sửa |
| `tests/nqo/nqoc_build.test.mjs:236` | **base/env**, base và nhánh cùng `ReferenceError: remoteSoleMatrices is not defined` ở fixture CPU skinning ngoài phạm vi |
| `tests/qa/nx265_d13_evidence.test.mjs` | Timeout tiến trình con 20 s trong lượt selector; chạy lại nguyên file xanh trên base và nhánh, cả plain/preload |

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: base/env theo rule Mac, laptop CI chạy lại Linux. Các base/env trên không phải lỗi deliverable. `classification/` chứa log hai phía; preload base đọc blob từ SHA ghim, truyền xuống tiến trình con. Với test build đọc `HEAD`, `base-head-preload.mjs` chuyển target đọc Git sang SHA base, không đổi checkout. Không sửa test ngoài phạm vi để che lỗi.

Các gate khác: ESM syntax check toàn bộ 14 file JS/MJS thay đổi, `git diff --check`, content/release text checker đều đạt. `js/main.js` nguyên 1798 dòng; KNOWLEDGE.md chỉ nối cuối, prefix byte gốc trùng base; không sửa file production hash-pinned.

## Test oracles updated

Quyết định viện dẫn từ spec chủ/orchestrator: **D1** một phông thiết kế 6 × 3 thay hai thẻ headline/school_name, dời khung ra ngoài; **D2** thay dải cổng THPT bằng phướn/băng, giữ bốn thẻ sân và thu atlas; **D3** hai cổng THCS có lớp riêng theo lịch, tắt lớp generic của đúng THCS Ngô Quyền; **D4** thêm content vi/en vào các bảng thuộc WRITE_SET.

| File:line (nhánh bàn giao) | Trước → sau, lý do |
|---|---|
| `tests/nq/nq11_yard.test.mjs:106` | Call cap low-tier 4 → 6; triangle pin cũ → cũ−6 khi bật / cũ−48 khi tắt, đúng thay 48 tam giác bằng 42; D1/D2 |
| `tests/nq/nq11_yard.test.mjs:224` | Mọi key JSON phải hiện trên atlas cũ → chỉ bốn `YARD_SLOTS` hiện ở đó; giữ NFC/vi/en/brand/provenance; D1/D2/D4 |
| `tests/nq/nq11_yard.test.mjs:245` | Injected decor 4 → 6 call, off-window vẫn 3; triangle pin tính đúng thẻ board riêng và phần thay; D1/D2 |
| `tests/nq/nq11_yard.test.mjs:317` | Khoảng cách hai thẻ cũ → một quad đúng cao 3 m, tỷ lệ 2:1, đáy trên bục; D1 |
| `tests/nq/nq11_yard.test.mjs:329` | Một dòng tên trường cream-on-teal ở ô cũ → một dòng đầy đủ màu #DADFF6 trên nền chàm; giữ fitting và contrast ≥4.5; D1 |
| `tests/nq/nq11_yard.test.mjs:347` | Ô hoa y=512 →256; index mesh thẻ hoa [6,7] →[1,2], giữ nguyên kiểm màu/chiều cao; D2 |
| `tests/pages/cifix102_school_metadata.test.mjs:48` | Tất cả key bảng phải hiện trên biển cố định → đúng `upper/name/full`; tribute_* được kiểm trên atlas riêng; D4 |
| `tests/thcsnq1_frontage.test.mjs:108` | `world.updaters.length` 0 →1; không đổi assertion geometry/collision; D3 |
| `tests/lm/thcsnq2_integration.test.mjs:123` | Generic THCS ngày sự kiện visible=true/count=1 →false/0; giữ toàn bộ kiểm codec/owner/geometry/metadata; D3 |

Fixture canvas của `tests/nq/nq11_yard.test.mjs:32`, `tests/nq/nqtt2g_chalk.test.mjs:29` và `tests/nq/nqtt3_classphoto.test.mjs:34` được thêm gradient có `addColorStop` để chạy painter thật. Không đổi các hash của chalk/classphoto hoặc bỏ assertion không liên quan. Các thay đổi ngoài WRITE_SET là oracle ghim chính hành vi spec bắt buộc thay, theo quyền “TEST ORACLES OUTSIDE WRITE_SET” ngày 14/11.

## Khác RECIPE và phạm vi giữ lại

1. THCS dùng `content/lm/thcsnq_signs.json`, không dùng `content/schools/decor.json` RECIPE gợi ý, vì spec cuối chỉ cho phép bảng thứ nhất. Các key biển cố định và painter cố định không đổi.
2. Băng cổng B đặt z=.62 thay z=0 để nằm trước trụ giữa hiện có (mặt ngoài tối đa .53), dây bám dầm. Giữ nguyên artwork/kích thước; không sửa trụ, beam hoặc collision. NQTAIL1 có thể gỡ trụ độc lập.
3. Hook THCS đặt ở `js/schools/thcsnq_install.js` trên đường mặc định live, không ở `schools/index.js` ngoài WRITE_SET hoặc builder kiến trúc vĩnh viễn. Dùng lại calendar/flag đã có.
4. Font/content dùng UiText và `fontSafe` theo rule repo, thay plain-string API của candidate. Tranh, palette và fitting giữ nguyên; các hướng B/C có sẵn trong candidate không được kích hoạt.
5. Thanh treo là quad mảnh cùng atlas; mặt sau chàm trơn. Số tam giác cao hơn đề xuất chỉ tính mặt trước trong RECIPE nhưng vẫn một draw/atlas và dưới mọi ngân sách.
6. Phướn cổng phụ THPT dịch z=.50 → .53: `thptnq_campus.js` dựng portal sâu .50 m, khác collider ±.45 m được RECIPE dùng làm mặt tường. Khoảng hở 3 cm xử lý giao mặt đã thấy trên GPU; không đổi descriptor/artwork candidate, pier hoặc collider.

Không sửa `js/lm/place_signs.js`, `js/nq/glue/**`, CSS, server, các pier/collider THPT/THCS hoặc `js/main.js`; không ảnh hưởng hình học/logic ngoài khuôn viên. KNOWLEDGE.md thêm một mục cuối có dấu NQTRIBUTE1. **Incidental:** không có sửa census/registry/snapshot ngoài các oracle đã liệt kê.

## Bản đóng gói cuối

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs \
  --project phocang --commit HEAD --dry-run --out E/dist
```

Đóng gói 4608 file, khoảng 1369 MB. Lệnh trả 2 ở kiểm tra đăng nhập vì wrangler được chặn bằng `/usr/bin/false`; bước build và dry-run hoàn tất. Không thực hiện đăng nhập, không gọi dịch vụ production. `E/dist/version.json`, metadata ảnh cuối và Safari được đối chiếu cùng SHA HEAD ở `FINAL_PROOF.json`. Report trong `docs/`, `E/` và jobs-out giống từng byte. Dist giữ tại worktree để không nhân đôi 1.3 GB; ảnh, bảng so sánh, log và script tái hiện có trong jobs-out.

STATUS: GO
