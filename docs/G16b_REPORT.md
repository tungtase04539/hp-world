# G16b - Nội dung đề ảnh, diều và danh hiệu

## ART follow-up (2026-11-06)

- Base hiện tại: `27e4746fa4a326c5857a427f87e26e8338e96b75`. Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước khi tra mã; lượt này chỉ sửa `content/v2/so16/missions_src.json`, `content/v2/so16/kites_extra.json`, `tests/v2/g16b_content.test.mjs` và báo cáo này. Các kết quả G16b ban đầu bên dưới là lịch sử, không phải kết quả chạy lại toàn suite ở base hiện tại.
- Viết lại 60 tiêu đề VI/EN để nêu đúng chủ thể và cỡ khung; giờ/mưa được nêu khi phù hợp. Cả 60 brief có một gợi ý cảnh được đánh dấu `thử`/`gợi ý` và `try`, với cách dẫn và diễn đạt tỷ lệ khác nhau. Giữ rõ tỷ lệ chiều cao, cân máy, giờ và thời tiết của từng đề. Không thay ID, schema, enum, tham chiếu, vùng hay bất kỳ điều kiện chấm nào; đối chiếu dữ liệu đã loại bỏ các trường copy với base xác nhận trùng hoàn toàn.
- `m_chua_du_hang_mua`: vẫn là chính điện `ct34`, dải 15-35%; gợi ý lùi ra sân để chụp toàn tòa điện từ xa. `m_tam_bac_night`: gọi rõ hồ Tam Bạc, dải 55-90%; gợi ý nhìn chếch từ bờ xuống nước. Cân máy giữ đường ngang, vẫn cho phép chúc máy xuống; không đòi toàn bộ mặt hồ nằm trong một dải trời ngang. Đây là sửa chỉ dẫn góc chụp, chưa phải bằng chứng chụp đạt trong game.
- D2 `design/D2/icons.json:1714` ghi nguyên văn `Diều cánh cốp` / `Classic wing kite` cho `kite-canh-cop`; D5 không có tên thay thế cho mẫu này. Vì vậy giữ đúng tên D2 và ID `so.dieu.dkx_canh_cop`. Không có nguồn trong hộp để xác nhận “cốp” là thuật ngữ phổ biến; không tự đổi thành một tên suy đoán. Tên/glyph được kiểm độc lập với D2/D5 tại `/work/evidence/g16b-art/d2_kite_identities.json` và `verification.json`.
- Sáu body VI/EN nay mô tả dấu hiệu phân biệt nhìn thấy ở nguồn: đỉnh nhọn/đuôi ngắn cong; cặp cánh trên/dưới và râu bướm; mắt tròn/đuôi cá chẻ; ống sáo ngang có ba lỗ; mai cua và hai đuôi đỏ; cánh hải âu cùng đuôi xám/trắng ngà. Bốn mẫu đầu đối chiếu glyph D2 trong `assets/v2/d2-icons.svg`; màu và đuôi hai mẫu sau đối chiếu D5. Không thêm màu hoặc cấu tạo ngoài căn cứ nguồn.
- Giữ 60 = 10 + 50 đề, 6 diều thêm, 3 danh hiệu; file `titles.json` nguyên vẹn. Đã đọc lại toàn bộ VI/EN và lưu bảng copy tại `/work/evidence/g16b-art/copy-review.txt`. Phân bố và giới hạn chiều dài hiện tại nằm trong bảng Đề ảnh bên dưới; độ dài tính bằng code point NFC.

## Nguồn và phạm vi G16b ban đầu

- Dispatch `c3034a8581c1280d32ec572e8071cee5fdd8102d` là commit gốc của hộp, không có parent. Tài liệu baseline tham chiếu noibo `5c52f6cc29cff6f8cf96bfaa4c4f88c8c0e6accc`; metadata D6 ghi `e7838a4d`; primer tham chiếu `65db57b33b75530bcdcc99b025c5d8d422e62c26`. Không coi các SHA tham chiếu là tổ tiên đã được xác minh của dispatch.
- Giờ bắt đầu trong hộp: `2026-11-05T19:24:01Z`. Primer và baseline đính kèm ghi ngày kiểm `2026-11-06`, sau ngày UTC của hộp; kết quả ở đây được kiểm lại tại dispatch, không dựa vào ngày đó.
- Toàn bộ 17 tệp đính kèm qua `sha256sum -c SHA256SUMS`; manifest có SHA-256 `1c6c5c1eb9c3f317c2d75acb7ebb4e9a42c457af7987d3a6ba1550790909aeb5`. Primer có SHA-256 `f7bfdb73ebbb5b0907f83f40970c1238f56a178df825c869aec7ec9d6140a956`.
- Nội dung tự viết, không lấy văn bản từ web/sách. Giữ tên địa danh tiếng Việt trong bản tiếng Anh; không thêm truyện lịch sử, giá, tiền, vật phẩm hay điều kiện mở. Không sửa văn bản G13.
- Lượt G16b ban đầu chỉ thêm ba JSON, một test và báo cáo này; `KNOWLEDGE.md` chỉ nối một mục cuối. Không thêm asset, nguồn runtime hoặc móc đăng ký.

SHA-256 đầy đủ của input (`/work/evidence/g16b/input_SHA256SUMS.txt`):

```text
dcbce6e5ca26580150940587324a9901930b97a491a2731a3cbd5cc92be145da  allowlist.json
7353ea03e1a2bb32be848488d39f77a95f252830cec8dc80d8c71a3d372c38d7  APPROACH_G16.md
69cb37a51d57b772cb680a1135b96ff77b83a33572823e6be03ab6eb1a993822  BASELINE.md
df73bf0f28e22e65d26b396728d4d3829e434e6c7ea6aa5539f5dfc28cebb5b1  check_changed.mjs
5fce0ab27264941a530667b47a9e9899877dfac105f1ba3850a232ad4fc9ec61  check_contracts.mjs
a24ff44af6cd1832705ebf06542560dfc543c4cb5fb4af1e57fe84e2f24f3d2a  CONTRACT.md
78dea58c4dd65a9d63d6ae0e08be74c737208df7bf26458a96b7e4641a820d61  design/D1/SPEC.md
fc625ec7fb6c2af8f40436bea996fdcb5a3f5c3b046ec43cb372cfee955a877c  design/D2/icons.json
8d005eaf87e81e884f3ddb2e6be83bf9c5069f976162f042ff50946552d72897  design/D5/data/kites.json
18aa94fa367adf59ea243cb027dac0c899639601217e3827893e26e81e3c6f3f  design/D6/data/sites.json
bc04e0fcca439aba45366bd4da1645d8ac2ffad175c27f081a7d9fbd53ac44fe  design/D6/data/so_art.json
a32e40685101bff98b0ea292e0e674be236f479b204830b5a0369176c034ece0  design/D6/SPEC.md
d007c3cdcbc83fb36d9fe302055087f86edd8d7fcbc1b82ffc7fc254701192e8  JOB.md
aec10cb14f2c5b6311e35533524b3e8447dccec4cdfb237ad7dd4c6e165bd939  plans/BUILD_PLAN.md
fc1d86c4721d9e8f3c967d32ff9bba15aa12a282775efe4a1f8d6e9544ac4bb7  plans/GDD.md
5dbd843bf32f5196cdbebe71b29fff6cfb751fbc1dc5731b53e901c5770517fe  plans/OWNER_DECISIONS_GAMEPLAY.md
372c3d5468a1dd0bd97f205f8d6d569b5b0360e248792382315bf3f731462308  README.md
```

## Đề ảnh

60 ID đầy đủ, gồm đúng một đề cho từng CHECKINS và 50 đề mới; 52 cặp loại/chủ thể khác nhau. Phân bố theo vùng và điều kiện (một đề có thể thuộc nhiều cột):

| Vùng | Tổng | Small | Medium | Large | Đêm | Giờ vàng | Mưa | VI max | EN max |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| K1 | 8 | 3 | 4 | 1 | 1 | 2 | 1 | 124 | 134 |
| K2 | 8 | 3 | 4 | 1 | 2 | 3 | 1 | 117 | 131 |
| K3 | 7 | 1 | 2 | 4 | 2 | 2 | 2 | 127 | 127 |
| K4 | 8 | 4 | 2 | 2 | 1 | 2 | 1 | 116 | 129 |
| K5 | 7 | 2 | 3 | 2 | 1 | 2 | 1 | 116 | 127 |
| K6 | 7 | 2 | 3 | 2 | 1 | 2 | 2 | 123 | 131 |
| K7 | 7 | 2 | 3 | 2 | 1 | 2 | 1 | 118 | 133 |
| K8 | 8 | 3 | 2 | 3 | 1 | 2 | 2 | 121 | 134 |
| Tổng | 60 | 20 | 23 | 17 | 10 | 17 | 11 | 127 | 134 |

Kích thước small/medium/large lần lượt 20/23/17; 38 yêu cầu cân máy, 22 không yêu cầu. Khung thời gian any/day/night/golden_am/golden_pm: 14/19/10/9/8; thời tiết any/kho/mua: 33/16/11. Ở lượt ART, brief dài nhất VI/EN lần lượt 127/134 code point NFC, cả hai đều ≤140. Mỗi brief có một gợi ý cảnh tùy chọn, không tạo điều kiện chấm mới. Không yêu cầu mùa lịch hoặc địa danh chờ mở.

Ánh xạ CHECKINS sang site D6 và vùng:

| CHECKINS | site | vùng | Căn cứ |
|---|---|---|---|
| opera | opera | K1 | art check-in |
| phuong | opera_square | K1 | Ước đoán từ điểm vườn hoa và vùng quảng trường; art chỉ có plate hoa, không có site |
| hvt | bridge | K2 | art check-in |
| tam_bac_night | lake | K3 | art check-in |
| river_port | port | K6 | art check-in |
| lechan | lechan | K1 | art check-in |
| market | market | K3 | art check-in |
| postoffice | postoffice | K2 | art check-in |
| museum | museum | K2 | art check-in |
| binh_bridge | binhbridge | K4 | art check-in |

Các site trên là căn cứ phân loại, không phải khẳng định tâm trùng nhau. Khoảng cách phẳng từ CHECKINS đến biển LANDMARK tương ứng là 712,0 m cho `tam_bac_night`/lake, 658,4 m cho `river_port`/port và 513,5 m cho `binh_bridge`/binhbridge. G16a phải giữ đúng tâm CHECKINS thay vì thay bằng tâm site; dữ liệu và phép đo ở `checkin_landmark_distances.txt`. Không diễn giải phân loại K6 thành đo đạc địa lý mới.

D6 đánh dấu kích thước ước lượng cho 26 site đã tham chiếu: `opera_square`, `bridge`, `lake`, `port`, `market`, `binhbridge`, `rap78`, `thptnq`, `ubnd`, `lake_embankment`, `tambac_river`, `thcstp`, `tambac_bridge`, `benbinh`, `benbinh_ferry`, `cam_river`, `lkt_row`, `nhaken`, `port_quay`, `port_yard`, `port_gate`, `dinhhk_gate`, `bvviettiep`, `bv_gate`, `nhathuong_row`, `bv_blocks`. Đây là metadata nguồn, không phải số đo thực địa hoặc bán kính do G16b đặt.

G16a cần kiểm khả năng chụp khi có tâm và bán kính thực. Ví dụ nhạy cảm: với góc dọc 60 độ của camera base và giới hạn khoảng cách 300 m theo approach, bán kính tối đa để lọt mép trên dải small là khoảng 55,6 m. Nếu giả sử bán kính bằng nửa bề rộng ước lượng D6, bridge/binhbridge/port lần lượt 160/230/90 m đều không lọt small ở khoảng cách đó. Đây chỉ là phép thử giả định, không phải lựa chọn bán kính hay kết luận rằng dữ liệu G16a sẽ dùng các giá trị ấy; xem `geometry_sensitivity.txt` và xác minh cả 60 đề sau tích hợp.

## Diều và danh hiệu

Giữ nguyên `dk01..dk08` và `dt01..dt10`. Sáu bản ghi mới cùng tám mẫu cũ tạo thành 14 mẫu sưu tầm theo quyết định chủ dự án, nhưng mẫu số tiến độ vẫn 18; không đẩy cá biển vào game. Đối chiếu tên/glyph nguồn: `canh_cop`/`kite-canh-cop`, `buom`/`kite-buom`, `ca_chep`/`kite-ca-chep`, `sao`/`kite-sao`, `con_cua`/`kite-con-cua`, `hai_au`/`kite-hai-au`. `sao` là diều sáo; `kite-sao-cang` thuộc mẫu sao cảng cũ, không phải bản ghi thêm này. G16a kiểm sự hiện diện thật của sprite.

Ba ID `so_landmarks_8`, `so_landmarks_16`, `so_landmarks_24` có tên và mô tả VI/EN riêng. Mốc 8/16/24 là mặc định đề xuất trong approach cho địa danh hoạt động, không phải số do chủ dự án chốt. Không nhúng mốc hoặc thưởng mới vào mã.

## Kiểm chứng G16b ban đầu (lịch sử)

- Cổng trước chỉnh sửa: 17/17 input hash và 11/11 REQUIRES đạt; phase `all` đạt 14/14, trong đó ba Provides đúng định dạng. `contracts_requires.txt`, `contracts_all.txt` và `anchor_hashes.txt` lưu trong `/work/evidence/g16b/`.
- Red với đúng test cuối cùng phủ lên base sạch, không có ba JSON: 2/7 pass, 5/7 fail. Các dòng lỗi là `AssertionError: missing authored G16b content: missions_src.json`, `kites_extra.json`, `titles.json`; `red_status.txt` chỉ liệt kê test mới. Không dùng lệnh trỏ tới test chưa tồn tại.
- Green: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g16b_content.test.mjs`, 7/7 pass. Test kiểm schema, ID, 10+50, tham chiếu và vùng, fixture sai vùng cho cả ba loại, vùng chờ, độ phủ, NFC, giới hạn VI, điều kiện song ngữ, 6 mẫu và 3 danh hiệu.
- Tên bảy test mới: `G16b source maps cover the base landmarks, buildings and check-ins`; `G16b mission schema, IDs, references and legacy aliases are exact`; `G16b rejects wrong-zone fixtures for every subject kind and waiting regions`; `G16b missions cover zones, time, weather, framing and level modes`; `G16b bilingual briefs disclose every declared scoring condition`; `G16b adds the six exact D2 kite identities without changing the base quota`; `G16b titles supply exactly three bilingual place-milestone names and bodies`.
- Full `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs`: base 176 pass/2 fail/178, cuối 183 pass/2 fail/185. Hai lỗi trùng tên và thông điệp ở `tests/v2/migration_220.test.mjs`: public và game, `231 !== 220`. Không sửa hay che lỗi cũ; so sánh tất cả tên/trạng thái trong `test_name_comparison.json`, log `base_tests.tap` và `final_tests.tap`.
- `node tools/ci_brand_grep.mjs`: 0 hit mới, 77 allow có sẵn, 0 stale; scanner này chủ yếu quét JS. Scanner tệp thay đổi kiểm thêm JSON, test và báo cáo: 6 đường dẫn đạt, 0 lỗi; kiểm tra độc lập cũng xác nhận đúng allowlist và phần nối KNOWLEDGE.
- Lần chạy nguyên bản scanner tệp thay đổi gặp `ENOBUFS` vì `git show` trả KNOWLEDGE lớn hơn giới hạn buffer mặc định của Node; log gốc là `changed_preliminary.txt`. Chạy lại chính checker không sửa với `NODE_OPTIONS=--import=/work/evidence/g16b/raise_git_buffer.mjs`; shim chỉ tăng `maxBuffer` cho `execFileSync('git', ...)` lên 16 MiB, không bỏ kiểm tra hay đổi kết quả Git. Lệnh, shim và kết quả cuối lưu cùng self-review. Đối chiếu hash trong báo cáo cũng phát hiện một lỗi chép ở bản nháp, đã sửa và đối chiếu khớp đủ 17 dòng; lưu cả lần lỗi và lần đạt.
- Đã đọc từng brief 60 đề và 6+3 mô tả ở cả hai ngôn ngữ, đối chiếu điều kiện và chỉnh bản dịch; danh sách cuối và thay đổi khi rà nằm ở `manual_copy_review.txt`, `manual_copy_changes.diff`, `manual_title_changes.diff`. `source_crosscheck.mjs` đối chiếu độc lập mỗi ID/site/vùng với input D6; kết quả ở `source_crosscheck.json`.
- Cờ tắt: bằng chứng tĩnh là diff chỉ có JSON mới, test, báo cáo và phần nối KNOWLEDGE, không có import, hook hoặc module runtime. Không tuyên bố đã đo runtime. Không chạy browser, `tools/diag.mjs` hoặc `tools/waterbfs.mjs`: không đổi thế giới hay render và nhiệm vụ không yêu cầu các bước này.

## Kiểm chứng ART follow-up

| Kiểm tra | Kết quả hiện tại | Bằng chứng trong `/work/evidence/g16b-art/` |
|---|---|---|
| G16b trước/sau | Base 7/7; cuối 9/9, 0 fail, 0 skip | `baseline-test-with-loader.tap`, `final-test.tap` |
| ID/schema/enum/điều kiện/số lượng | Trùng base; 60 = 10 + 50, 6 diều, 3 danh hiệu | `verification.json`, `verify.mjs` |
| Tiêu đề và gợi ý cảnh VI/EN | 60/60 đề nêu cỡ khung; 60/60 brief có gợi ý tùy chọn | `final-test.tap`, `copy-review.txt` |
| Brief ≤140 code point | 60/60 đạt ở cả VI và EN; max 127/134 | `verification.json`, `coverage.md` |
| Brand/emoji trong copy | 276 chuỗi của đề/diều/danh hiệu: 0 hit, 0 emoji | `verification.json` |
| NFC | Toàn bộ 11 JSON, 6.395 chuỗi đã parse: 0 lỗi | `verification.json` |
| Brand grep toàn repo | Exit 1: 1 hit có sẵn, 77 allow, 0 stale; 0 hit thêm | `brand-cli.txt`, `brand-baseline.json` |
| Phạm vi/diff | Đúng 4 tệp; `git diff --check` và kiểm cú pháp đạt | `scope.txt`, `self_review.md` |

Lệnh G16b: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g16b_content.test.mjs`. Lần thử thiếu loader ban đầu lỗi import `three`; lưu tại `baseline-test.tap`, sau đó dùng đúng lệnh của repo và đạt 7/7. Hai test mới kiểm tiêu đề/cỡ khung và góc nhìn hồ/chính điện; test hiện có tăng kiểm độ dài EN, đơn vị chiều cao, gợi ý tùy chọn và dấu hiệu riêng của sáu diều.

`node tools/ci_brand_grep.mjs` hiện báo `js/gfx/profile.js:4: iPhone`, nằm trong comment của base. `brand-baseline.mjs` đối chiếu hit với `git show HEAD:js/gfx/profile.js`, đồng thời xác nhận toàn bộ nguồn `js/`, scanner và bảng brand không có diff. Kết quả này khác số 0 hit của lượt G16b lịch sử; không ghi nhận thành pass toàn repo. Kiểm độc lập `node /work/evidence/g16b-art/verify.mjs` quét copy JSON bằng `brandHits`, kiểm NFC, độ dài, đối chiếu D2/D5 và bất biến dữ liệu đều đạt.

Không chạy lại toàn suite v2 hoặc browser trong lượt sửa copy này; các số full-suite lịch sử ở trên không phải chứng nhận cho base hiện tại. Không có thay đổi thế giới/render/runtime nên diag, tour và waterbfs không thuộc kiểm chứng lượt này. Khả năng chụp đạt thực tế vẫn cần kiểm sau tích hợp; không suy ra từ kiểm tra văn bản. Commit chỉ chứa bốn tệp đã nêu.

## Bàn giao

- G16a: nạp ba format đã cung cấp; ghép đúng glyph, giữ 6 mẫu ngoài tiến độ, kiểm tâm CHECKINS, bán kính chủ thể và khả năng đạt kích thước/khung cho tất cả đề. Cần rà thực địa/ảnh chủ dự án cho các site nguồn còn ước lượng; không coi phép phân loại D6 là survey.
- G16c/d: dùng cùng dữ liệu và hợp đồng sau khi cả a và b được ghép; không suy ra thêm dependency giữa c và d. Các gợi ý bố cục không phải điều kiện chấm mới.
- I1: tích hợp cờ, đường nạp và đóng gói khi đủ cả bốn phần G16; quyền truy cập token online và boot vẫn do I1 sở hữu. Không có luồng runtime mới trong phần này.
- Design: kiểm 6 glyph D2/D5 khi ghép; 13 glyph đồ hiếm còn thiếu và phần art liên quan vẫn thuộc Design, không thay bằng bản phỏng đoán. Cá biển tiếp tục chưa phát hành.
- G0: metadata địa danh 23/4 trong `SO_PAGES`/index còn cũ; chủ dự án chốt 24 đang mở và 3 chờ. G16b không sửa hằng số gốc.

STATUS: GO
