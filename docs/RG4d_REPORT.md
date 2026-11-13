# RG4d — chữ người chơi/nội dung trên canvas

Đã hoàn thành phần viết lại và commit mã `047cd056c5b133ea31c086601f6e0502f75c1b8f` trên nhánh `mac/RG4d`. Product text đi qua UiText, 25 test mới chạy xanh, op-log khớp BASE. **Chưa đủ điều kiện GO: A4 có 7/23 ảnh native vượt nhiễu BASE-vs-BASE.** Không thay ngưỡng, không che pixel và không dùng op-log để miễn điều kiện ảnh.

BASE ghim: `295ade75dce4e11f32f1f8eb3e14d85db3cbabae`. Mọi diff và so sánh dùng SHA này. `OUT` và `E` cùng là `/Users/macstudio/hp-world-work/jobs-out/RG4d`; bản báo cáo ở `docs/RG4d_REPORT.md` và `$OUT/RG4d_REPORT.md` có cùng nội dung. Feature hoàn tất lúc 13:52:57 UTC, trước feature stop 14:01:20 UTC; phần sau chỉ validation/evidence/report. Hard deadline 15:11:20 UTC ngày 2026-11-13.

## Thay đổi và hành vi

1. Nametags đăng ký JSON cùng module default import. Mỗi raw name được kiểm duyệt một lần và cache theo record; badge/role/alpha repaint dùng lại verdict, name/forget/pool reuse làm mới đúng lúc. Nick/discriminator tách qua `uiSlice`, giữ suffix hợp lệ sau NFC/trim. Tên bị từ chối dùng `Người chơi`/`Player`, vẫn giữ discriminator số an toàn. Role dùng bảng OUTFITS và `uiFormat`; gesture có chữ để ô trắng trong `try`; away dùng content. Font, màu, thứ tự, measure bằng `uiPlain`, stroke flag và giới hạn chiều rộng giữ như BASE cho dữ liệu hợp lệ.
2. Bảng places giữ nguyên giá trị BASE cho tên loại quán/khu mall và các literal yêu cầu. `placeLabel` trả UiText; nhãn hội và stall qua moderator rồi fallback. Club/quan/entrances/scene/shop4 vẽ bằng `drawUiText`. Notice lấy 140 code point raw đầu tiên trước moderator, bị từ chối dùng welcome; scene chia tối đa ba dòng 52 UTF-16 unit, không cắt đôi surrogate pair. Shop giữ catalog node đã đăng ký nếu có, còn dữ liệu raw đi qua moderator; `userData.text` là `uiPlain`, không repaint khi text không đổi.
3. MARKET_SIGN, POINT_SIGN và ROW_LETTERS là bảng literal frozen cục bộ. Drift test đối chiếu toàn bộ DATA/cell_link và số hàng tối đa. MARKET_SIGN có cặp VI/EN metadata để i18n không phát sinh lỗi; chữ đang vẽ vẫn là VI byte-equal DATA. `kit.sign` tiếp tục nhận string. Lobby theatre dùng bảng literal đa dòng, không đổi ký tự vẽ. Các đối số vị trí/kích thước/rotation/options còn lại thuộc RG4a.
4. `banner` đổi thành `showInviteNotice`, giữ DOM id/i18n key. `shouldShowExperienceLabel` là tên chính; `shouldShowExperienceSign` còn export alias cùng implementation, shipped discover gọi tên mới.
5. Postcard dùng `loadContentTable('content/tour/postcard.json')`; tên cắt 60 UTF-16 unit rồi moderator hoặc friend VI/EN. Title format đúng biến `name`, caption đúng biến `n`; n giữ quy tắc floor, không âm. Export `caption()` giữ nguyên. `String(total)` và scalar echo giữ nguyên cho RG4a.
6. `js/cellsink.js` và `js/interior/special/kit.js` byte-identical. Thêm fixture interposer tối thiểu; không kiểm duyệt lại chữ biển thế giới ở wrapper.
7. Test mới là Node-only, statement đầu self-load register; repo/UI/JSON import động sau đó. Bao phủ gate, fallback, VI/EN, bounds, JSON/drift, name-cache invalidation, catalog metadata, call/style op-log và brand mutation qua CLI thật. Browser test đã có được selector chọn vẫn chạy headless theo MAC RULES.

## A0–A1: precondition, census và phạm vi

Đã đọc CLAUDE.md, KNOWLEDGE.md liên quan, docs/TXP1_REPORT.md, docs/TXP2_REPORT.md, TEXT_RULE.md và refusal log được MAC_ATTACH cung cấp. Không đọc hoặc tạo final gate log. `$OUT/requires.json`: 13/13 điều kiện REQUIRES/REQUIRES_NOT đúng trên `git show "$BASE":<path>` trước khi sửa; HEAD ban đầu sạch và bằng BASE.

`git grep -n -E 'drawTag|drawAway|club_world|banner\(|shouldShowExperienceSign|caption\(|roomText' "$BASE" -- js tests tools/qa` lưu ở `census.txt`. Server/read-only limits ở `limits.md`: club name 32 UTF-16 unit, notice server cap 500; stall validator 3..32; board moderator cap 140 code point; nickname NICK 3..16 code point, DISPLAY_MAX_BYTES 72, atlas cleanName cap 40 UTF-16 unit.

### Incidental

| Tệp | Sửa API/fake, giữ nguyên ý nghĩa assertion |
|---|---|
| `tests/discover_waypoint.test.mjs` | 2 dòng import/dependency injection dùng tên chính Label |
| `tests/club_form.test.mjs` | 1 dòng HTTP fake thêm JSON MIME để default JSON import chạy trong browser |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 2 dòng HTTP fake thêm JSON MIME ở hai server |

Ba tệp, năm dòng thay thế; không đổi assertion. Đây là consumer API/fake được phép theo Incidental, không phải điều chỉnh gate. `tests/lean_hud_pc_tablet.test.mjs:93` đổi regex tên helper trong WRITE_SET. Không có census/count incidental khác.

## A2: fails-on-base và paint op-log

Tạo regression trước phần sửa product rồi chạy trên BASE: `base-red.tap`, exit 1, 1 test fail bằng assertion **RG4d nametags.js has no source-context errors**, 12 refusal source-context, không skip/SyntaxError/missing export. Chạy lại bản test cuối trên BASE: `base-red-final.tap`, exit 1, 3 pass / 22 fail / 0 skip; các thiếu source/JSON được kiểm bằng assertion trước dynamic import.

```sh
dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/rg4d_ui_text.test.mjs
dl 900 node --test tests/pages/rg4d_ui_text.test.mjs
```

Ba lượt preload cuối (`a2-final1.log`, `a2-final2.log`, `a2-final3.log`) đều exit 0, **25 pass / 0 fail / 0 skip**. Plain Node (`a2-plain-final.log`) cùng kết quả. `cache-validation.log`: 38 pass / 0 fail / 0 skip khi chạy thêm nametags, nametags_frame, steady_performance; không thêm allocation vào steady path.

Recording 2D Proxy ghi cả method call và style state; measureText = `41 * [...s].length`. 8.028 operation, 19 section của các entry paint thực: nametags VI/EN/role/gesture/away, club, stall, entrances, scene club/shop/sáu mall zone, shop4, sáu market cell, hai theatre cell, postcard. `oplog_base.json` và `oplog_candidate.json` cùng SHA-256:

`808a5705e8ecc8c8480e2c4a58551b7d19e46c1002b28be850f61cb49973fb13`

Section SHA và call count được cố định trong `tests/pages/fixtures/rg4d/base_paint.json`; test đối chiếu toàn log và từng section. Dữ liệu bị từ chối có test fallback riêng, không ép bằng paint BASE chưa kiểm duyệt.

## A3: gate delta và site ownership

`gate_probe.mjs` gọi `checkContent(f, releaseText(f,s).check, rules, s)` với cùng provider public places của planBuild (ba source và sign baseline không đổi). `gate_base.json`, `gate_candidate.json`, `gate_compare.json`: **77 → 38 source-context; 39 removed; 0 added**. Ba JSON cần ship có mặt (hai mới, postcard đã có); 0 missing content ref và 0 missing shipped import. Các root module được kiểm bằng importmap thật trong index và synthetic script roots chỉ trong harness OUT.

| Tệp | BASE source-context | Candidate |
|---|---:|---:|
| `js/net/nametags.js` | 12 | 0 |
| `js/club_world.js` | 3 | 0 |
| `js/phone/quan.js` | 2 | 0 |
| `js/interior/entrances.js` | 2 | 0 |
| `js/interior/scene.js` | 4 | 0 |
| `js/interior/shop4.js` | 3 | 0 |
| `js/interior/place_text.js` | 0 | 0 |
| `js/interior/special/chosat.js` | 14 | 12 |
| `js/interior/special/nhahat.js` | 20 | 18 |
| `js/ui/share.js` | 4 | 0 |
| `js/ui/tour-postcard.js` | 6 | 2 |
| `js/discover.js` | 1 | 0 |
| `js/discover_actions.js` | 0 | 0 |
| `js/cellsink.js` | 6 | 6 |

38 residual gồm **32 RG4a-class** (28 Non-string sign input, 2 conditional geometry/style với thông báo Branch-dependent sign text giữ nguyên, 2 scalar conversion/forwarded echo) và **6 cellsink classifier-rule**. Test xác định đúng đối số text đã clear, giữ nguyên chẩn đoán đối số geometry/options; không đổi tên hay giấu các đối số đó. 18 source sign-word finding ở chosat/nhahat vẫn được ghi là RG2-word. Không tuyên bố build toàn repo đã sạch.

### Site table

Mỗi occurrence source-context của BASE có mapping dưới đây; `sites.json` lưu expression/reason chi tiết. Tọa độ mới là hàng chứa sink tương ứng, không phải claim xóa cả call site.

| Hàng BASE | Site hiện tại | Phân loại |
|---|---|---|
| `js/net/nametags.js:156:18` | `js/net/nametags.js:164` | cleared |
| `js/net/nametags.js:158:16` | `js/net/nametags.js:164` | cleared |
| `js/net/nametags.js:163:18` | `js/net/nametags.js:171` | cleared |
| `js/net/nametags.js:168:20` | `js/net/nametags.js:176` | cleared |
| `js/net/nametags.js:170:18` | `js/net/nametags.js:176` | cleared |
| `js/net/nametags.js:182:16` | `js/net/nametags.js:191` | cleared |
| `js/net/nametags.js:272:40` | `js/net/nametags.js:281` | cleared |
| `js/net/nametags.js:272:57` ×5 | `js/net/nametags.js:281` | cleared |
| `js/club_world.js:18:170` | `js/club_world.js:21` | cleared |
| `js/club_world.js:18:228` | `js/club_world.js:21` | cleared |
| `js/club_world.js:18:297` | `js/club_world.js:21` | cleared |
| `js/phone/quan.js:30:244` | `js/phone/quan.js:33` | cleared |
| `js/phone/quan.js:33:428` | `js/phone/quan.js:36` | cleared |
| `js/interior/entrances.js:6:265` | `js/interior/entrances.js:8` | cleared |
| `js/interior/entrances.js:12:491` | `js/interior/entrances.js:14` | cleared |
| `js/interior/scene.js:65:269` | `js/interior/scene.js:68` | cleared |
| `js/interior/scene.js:66:443` | `js/interior/scene.js:69` | cleared |
| `js/interior/scene.js:69:195` ×2 | `js/interior/scene.js:72` | cleared |
| `js/interior/shop4.js:44:241` | `js/interior/shop4.js:54` | cleared |
| `js/interior/shop4.js:45:2` | `js/interior/shop4.js:54` | cleared |
| `js/interior/shop4.js:57:120` | `js/interior/shop4.js:67` | cleared |
| `js/interior/special/chosat.js:78:74` | `js/interior/special/chosat.js:116` | cleared |
| `js/interior/special/chosat.js:78:79` | `js/interior/special/chosat.js:116` | RG4a-class |
| `js/interior/special/chosat.js:78:94` | `js/interior/special/chosat.js:116` | RG4a-class |
| `js/interior/special/chosat.js:78:104` | `js/interior/special/chosat.js:116` | RG4a-class |
| `js/interior/special/chosat.js:78:107` | `js/interior/special/chosat.js:116` | RG4a-class |
| `js/interior/special/chosat.js:79:24` | `js/interior/special/chosat.js:117` | RG4a-class |
| `js/interior/special/chosat.js:79:38` | `js/interior/special/chosat.js:117` | RG4a-class |
| `js/interior/special/chosat.js:79:47` | `js/interior/special/chosat.js:117` | RG4a-class |
| `js/interior/special/chosat.js:79:50` | `js/interior/special/chosat.js:117` | RG4a-class |
| `js/interior/special/chosat.js:80:106` | `js/interior/special/chosat.js:118` | cleared |
| `js/interior/special/chosat.js:80:186` | `js/interior/special/chosat.js:118` | RG4a-class |
| `js/interior/special/chosat.js:80:200` | `js/interior/special/chosat.js:118` | RG4a-class |
| `js/interior/special/chosat.js:80:210` | `js/interior/special/chosat.js:118` | RG4a-class |
| `js/interior/special/chosat.js:80:213` | `js/interior/special/chosat.js:118` | RG4a-class |
| `js/interior/special/nhahat.js:38:73` | `js/interior/special/nhahat.js:45` | cleared |
| `js/interior/special/nhahat.js:38:99` | `js/interior/special/nhahat.js:45` | RG4a-class |
| `js/interior/special/nhahat.js:38:158` | `js/interior/special/nhahat.js:45` | RG4a-class |
| `js/interior/special/nhahat.js:68:30` | `js/interior/special/nhahat.js:75` | RG4a-class |
| `js/interior/special/nhahat.js:68:43` | `js/interior/special/nhahat.js:75` | RG4a-class |
| `js/interior/special/nhahat.js:68:51` | `js/interior/special/nhahat.js:75` | RG4a-class |
| `js/interior/special/nhahat.js:68:54` | `js/interior/special/nhahat.js:75` | RG4a-class |
| `js/interior/special/nhahat.js:77:20` | `js/interior/special/nhahat.js:84` | cleared |
| `js/interior/special/nhahat.js:77:96` | `js/interior/special/nhahat.js:84` | RG4a-class |
| `js/interior/special/nhahat.js:77:131` | `js/interior/special/nhahat.js:84` | RG4a-class |
| `js/interior/special/nhahat.js:77:145` | `js/interior/special/nhahat.js:84` | RG4a-class |
| `js/interior/special/nhahat.js:77:161` | `js/interior/special/nhahat.js:84` | RG4a-class |
| `js/interior/special/nhahat.js:80:26` | `js/interior/special/nhahat.js:87` | RG4a-class |
| `js/interior/special/nhahat.js:80:41` | `js/interior/special/nhahat.js:87` | RG4a-class |
| `js/interior/special/nhahat.js:80:50` | `js/interior/special/nhahat.js:87` | RG4a-class |
| `js/interior/special/nhahat.js:80:53` | `js/interior/special/nhahat.js:87` | RG4a-class |
| `js/interior/special/nhahat.js:84:31` | `js/interior/special/nhahat.js:91` | RG4a-class |
| `js/interior/special/nhahat.js:84:43` | `js/interior/special/nhahat.js:91` | RG4a-class |
| `js/interior/special/nhahat.js:84:50` | `js/interior/special/nhahat.js:91` | RG4a-class |
| `js/interior/special/nhahat.js:84:53` | `js/interior/special/nhahat.js:91` | RG4a-class |
| `js/ui/share.js:16:130` ×4 | `js/ui/share.js:35` | cleared |
| `js/ui/tour-postcard.js:65:92` | `js/ui/tour-postcard.js:68` | cleared |
| `js/ui/tour-postcard.js:67:65` | `js/ui/tour-postcard.js:70` | cleared |
| `js/ui/tour-postcard.js:68:164` | `js/ui/tour-postcard.js:71` | RG4a-class |
| `js/ui/tour-postcard.js:80:13` ×2 | `js/ui/tour-postcard.js:83` | cleared |
| `js/ui/tour-postcard.js:80:13` | `js/ui/tour-postcard.js:83` | RG4a-class |
| `js/discover.js:75:33` | `js/discover.js:75` | cleared |
| `js/cellsink.js:163:128` | `js/cellsink.js:163` | classifier-rule (RG4a follow-up) |
| `js/cellsink.js:163:134` | `js/cellsink.js:163` | classifier-rule (RG4a follow-up) |
| `js/cellsink.js:163:137` | `js/cellsink.js:163` | classifier-rule (RG4a follow-up) |
| `js/cellsink.js:164:57` | `js/cellsink.js:164` | classifier-rule (RG4a follow-up) |
| `js/cellsink.js:164:63` | `js/cellsink.js:164` | classifier-rule (RG4a follow-up) |
| `js/cellsink.js:164:85` | `js/cellsink.js:164` | classifier-rule (RG4a follow-up) |

Away literal cũ ở `js/net/nametags.js` được chuyển sang `content/v2/ui/nametags.json#/away`, sink hiện dùng contentText/drawUiText: phần source-context clear; `vắng mặt` và `away` trong JSON vẫn là RG2-word inventory.

### Cellsink classifier-rule (RG4a follow-up)

Fixture `tests/pages/fixtures/rg4d/cellsink_interposer.js` giữ runDraw shape tối thiểu: chụp fillText/strokeText gốc, wrapper gọi guardText rồi forward `this`, string và toàn bộ rest argument, restore cả hai method trong finally. Test chạy cả normal và throw, xác nhận chuỗi đã kiểm ở origin không đổi; classifier vẫn trả đúng sáu refusal. `js/cellsink.js:163–164` không bị sửa.

Đề xuất cho RG4a, **chưa triển khai**: chỉ nhận dạng transparent canvas interposer khi chứng minh được original-method capture, forward this/text/rest đúng vị trí và finally restore. Theo dõi nguồn text xuyên wrapper; phải tiếp tục từ chối raw player/content text chưa qua origin gate. Không blanket allowlist theo tên callee, không coi guardText là moderator và không dùng chat filter để launder literal biển. Cần negative twins cho wrapper đổi text/argument, thiếu restore và raw origin.

### RG2-word inventory

`rg2_words.json` có 106 cặp word/file (97 chưa thuộc generic list). Bảng dưới gồm mọi literal leaf của JSON mới/sửa và các bảng finite, cả EN metadata và row letters; không coi chữ đã chuyển file là cleared. Trong gate hiện có 14 fresh sign words ở chosat và 4 ở nhahat. Các word/file của hai nhóm source được giữ trong `gate_compare.json`; row letters A–L được khai báo thêm để RG2 rà soát. Không sửa manifest, sign_generic hoặc classifier.

| Tệp | RG2-word / inventory (giữ nguyên chữ) |
|---|---|
| `content/tour/postcard.json` | `{n}/7 stamps. A few places still to visit, next time.`; `{n}/7 stamps. Only a few places so far, plenty of town left.`; `{n}/7 tem. Còn vài chỗ chưa đến, để lần sau.`; `{n}/7 tem. Mới đi được mấy chỗ, phố còn dài.`; `{name} đã đi một vòng phố Cảng`; `{name} did the rounds in Phố Cảng`; `{name}'s loop around Phố Cảng`; `All {n}/7 stamps. A bowl of bánh đa, a row of tiled roofs, a first motorbike ride, a first sale and the cranes by the river.`; `Đủ {n}/7 tem. Một bát bánh đa, một dãy mái ngói, một vòng xe máy, một bát hàng tự bán và hàng cẩu bên sông.`; `Greetings from Phố Cảng, {name}`; `Gửi từ phố Cảng, {name}`; `Một vòng phố Cảng của {name}`; `Người bạn Phố Cảng`; `Phố Cảng friend` |
| `content/v2/ui/nametags.json` | `· {role}`; `{d}`; `{icon}`; `away`; `Bán hàng rong`; `Bán hoa`; `Boatman`; `Công nhân cảng`; `Cook`; `Courier`; `Đầu bếp`; `Fisher`; `Flower seller`; `Hướng dẫn viên`; `Mechanic`; `Morning exerciser`; `Motorbike taxi`; `Nghệ sĩ đường phố`; `Ngư dân`; `Người chơi`; `Người giao hàng`; `Người lái đò`; `Người tập thể dục`; `Player`; `Port worker`; `Street musician`; `Street vendor`; `Thợ sửa xe`; `Tour guide`; `vắng mặt`; `Xe ôm` |
| `content/v2/ui/places.json` | `★ {level}`; `Bảng tin Hội`; `BÁNH ĐA CUA` (đã generic); `BÚN` (đã generic); `CÀ PHÊ` (đã generic); `Club bulletin`; `CƠM` (đã generic); `Cửa hàng`; `ĐIỆN THOẠI` (đã generic); `Hội`; `Hội phố mình · Club gathering`; `KHU ẨM THỰC`; `KHU VUI CHƠI`; `NHÀ THUỐC` (đã generic); `PHỞ` (đã generic); `Quán`; `SÂN KHẤU SỰ KIỆN`; `SIÊU THỊ` (đã generic); `Stall`; `TẠP HOÁ`; `THỜI TRANG` (đã generic); `TRÀ CHANH`; `Trung tâm thương mại`; `TT THƯƠNG MẠI`; `Welcome to the club headquarters.` |
| `js/interior/special/chosat.js` | `Floor 1 — Cooked food`; `Floor 1 — Seafood`; `Floor 1 — Vegetables and meat`; `Floor 2 — Dried goods and spices`; `Floor 2 — Fabrics and clothing`; `Floor 2 — Household goods, flowers and used items`; `Khu 1A`; `Khu 1B`; `Khu 1C`; `Khu 2A`; `Khu 2B`; `Khu 2C`; `Lên tầng`; `Tầng 1 — Đồ ăn chín`; `Tầng 1 — Hải sản`; `Tầng 1 — Rau củ, thịt`; `Tầng 2 — Gia dụng, hoa, đồ cũ`; `Tầng 2 — Khô, gia vị`; `Tầng 2 — Vải, quần áo`; `Xuống tầng` |
| `js/interior/special/nhahat.js` | `A`; `B`; `C`; `D`; `Đêm nhạc Giai điệu phố cảng`; `E`; `F`; `G`; `H`; `I`; `J`; `K`; `L`; `Lịch diễn Nhà hát lớn`; `Quầy vé`; `Sảnh Nhà hát` |

## A4: native browser — FAIL

Tất cả browser QA dùng gpulock và native hardware Metal qua cấu hình host, không dùng software renderer. Chạy serial trên detached BASE worktree rồi candidate. HTTP/CDP dùng cấp phát port 0; external loader trong OUT chỉ chuyển đường dẫn output/Windows cố định, port, format PNG và seed/weather/time chung. Tool gốc và assertion giữ nguyên; tool_main kết thúc sau top-level finally, giữ exitCode, để không treo heartbeat của lease. Không sửa tools/** trong repository.

```sh
dl 900 node "$OUT/browser-run.mjs" "$TREE" "$DEST" mp_c2_avatars
dl 900 node "$OUT/browser-run.mjs" "$TREE" "$DEST" club_inworld
dl 900 node "$OUT/browser-run.mjs" "$TREE" "$DEST" interior_capture
dl 900 node "$OUT/browser-run.mjs" "$TREE" "$DEST" g0b_boot_smoke
```

Wrapper thực thi `node tools/qa/gpulock.mjs run -- node --import "$OUT/browser-preload.mjs" "$OUT/tool_main.mjs" tools/qa/<tool>.mjs`. Controlled arms đặt seed 65537, clear, time 10.8, timefreeze 1 như nhau. Interior có lite/full; g0b chạy đủ base/off/on. Các attempt thiếu ảnh vì GPU admission được giữ evidence và loại khỏi noise sample, không tính là ảnh diff 0. Một outer batch timeout 124 được bù bằng `native_remaining.py` đủ 6 lượt; tin `exit.json`/report/PNG inventory, không tin wrapper báo 0 của các attempt cũ.

| Tool | BASE cuối / Candidate exit | Capture và console |
|---|---|---|
| mp_c2_avatars | 0 / 0 | 15 PNG; actual hardware telemetry ở report.json |
| club_inworld | 1 / 1 | đủ inworld PNG, lỗi asset HTTP 404 có trên BASE |
| interior_capture lite/full | 1 / 1 | đủ shop/mall ở cả hai tier; lỗi asset HTTP 404 có trên BASE |
| g0b_boot_smoke all phases | 1 / 1 | đủ base/off/on PNG; BASE và candidate cùng asset 404 và flag-off còn nạp registry; offPhoneEqual=true |

Không có console/page error chứa `ui_text_` trong các report/log capture được dùng (`browser-console-audit.json`: 20 capture directory, 0 match). BASE full capture cũ chưa emit renderer JSON; giữ rõ giới hạn telemetry đó trong audit, không tạo dữ liệu bù. Các exit lỗi kế thừa trên không được tính là lỗi RG4d. Tuy vậy **pixel acceptance riêng vẫn FAIL**.

`browser-final-png-diff.json` so từng PNG candidate với từng BASE đã capture đủ. Nhiễu là max theo từng metric trong mọi cặp BASE-only của cùng tool/tier; yêu cầu changed pixels, SAD và max channel delta đều không lớn hơn nhiễu. Không mask, không tolerance cộng thêm. 23 PNG đủ, 0 missing, **16 PASS / 7 FAIL**. Atlas khác slot cache/opacity khi xem ảnh; chưa chứng minh được chỉ là nhiễu lịch chạy. Không suy diễn nguyên nhân này thành waiver.

| Tool / ảnh | Nhiễu BASE: pixel đổi / SAD / max | Candidate lớn nhất: pixel đổi / SAD / max | Kết quả |
|---|---:|---:|---|
| `mp_c2_avatars/atlas.png` | 132692 / 29431742 / 255 | 245440 / 47980734 / 255 | FAIL |
| `mp_c2_avatars/bridge_deck.png` | 207180 / 7417906 / 199 | 196747 / 6151635 / 198 | PASS |
| `mp_c2_avatars/crowd96_opera.png` | 186222 / 5994154 / 202 | 186748 / 6110631 / 220 | FAIL |
| `mp_c2_avatars/crowd96_opera_high.png` | 254445 / 8551564 / 195 | 245940 / 7081795 / 193 | PASS |
| `mp_c2_avatars/lite_crowd96_cap40.png` | 151619 / 8781273 / 221 | 129911 / 6504478 / 221 | PASS |
| `mp_c2_avatars/lite_crowd96_cap40_high.png` | 182473 / 6972775 / 223 | 179360 / 6216716 / 223 | PASS |
| `mp_c2_avatars/lite_tags_close.png` | 154207 / 8035668 / 221 | 141531 / 5557725 / 221 | PASS |
| `mp_c2_avatars/minimap_markers.png` | 3021 / 68814 / 143 | 2962 / 63588 / 124 | PASS |
| `mp_c2_avatars/mix_walk_run.png` | 202980 / 10638514 / 220 | 188674 / 8905686 / 220 | PASS |
| `mp_c2_avatars/riders_close.png` | 813082 / 47040289 / 222 | 810247 / 42456913 / 222 | PASS |
| `mp_c2_avatars/riders_street.png` | 826417 / 52773822 / 225 | 819496 / 48553880 / 225 | PASS |
| `mp_c2_avatars/tags_close.png` | 163450 / 6348512 / 219 | 159602 / 5698230 / 219 | PASS |
| `mp_c2_avatars/tags_fade.png` | 139380 / 4385714 / 209 | 140608 / 4020334 / 209 | FAIL |
| `mp_c2_avatars/tags_zoom.png` | 35009 / 1126765 / 192 | 36083 / 1291643 / 192 | FAIL |
| `mp_c2_avatars/tags_zoom2.png` | 89809 / 2859653 / 191 | 89673 / 2816244 / 192 | FAIL |
| `club_inworld/inworld.png` | 226449 / 9969566 / 205 | 255392 / 11529066 / 221 | FAIL |
| `interior_capture/game-lite-shop.png` | 0 / 0 / 0 | 0 / 0 / 0 | PASS |
| `interior_capture/game-lite-mall.png` | 29207 / 6371362 / 230 | 29207 / 6371362 / 230 | PASS |
| `g0b_boot_smoke/base.png` | 45748 / 1774171 / 191 | 45508 / 1774402 / 191 | FAIL |
| `g0b_boot_smoke/off.png` | 44117 / 1411829 / 192 | 42747 / 1248340 / 192 | PASS |
| `g0b_boot_smoke/on.png` | 0 / 0 / 0 | 0 / 0 / 0 | PASS |
| `interior_capture-full/game-full-shop.png` | 29208 / 5564451 / 230 | 29208 / 5564451 / 230 | PASS |
| `interior_capture-full/game-full-mall.png` | 0 / 0 / 0 | 0 / 0 / 0 | PASS |

Các PNG/report gốc ở `$OUT/browser/`; candidate cuối là `final-candidate`, `final-candidate-full`, `g0b-all-candidate`. BASE noise dùng các arm admitted `stable-base1..4`, `audit-base`, hai full arm, và `g0b-all-base1/2` đúng inventory ghi trong JSON. Kết luận A4 chưa đạt, cần điều tra frame/atlas parity sau task này trước khi phát hành.

## A5: regression, brand, i18n và selector

Mọi lệnh dài qua `node "$OUT/deadline.mjs" <sec> ...` (alias `dl`). Deadline chỉ signal process group do session sinh, có xác minh ancestry và cwd thuộc worktree/OUT; không signal job khác. Không chạy full suite, không push/deploy/restart/install.

```sh
dl 1800 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/{nametags,nametags_frame,steady_performance,interior_scene,npc4_interior_dispose,share_install}.test.mjs tests/{tour_postcard,lean_hud_pc_tablet,discover_waypoint,pol1_lamp}.test.mjs tests/v2/{g8_client,i1a_offgraph,nx50_food_interiors,nx51_service_interiors,nx52_retail_interiors,nx53b_shop_client,nx277_quan_account_lifetime}.test.mjs tests/pages/{nx17_text_context,czp1_source_context,txp1_ui_text,txp2_finite_set,rel2_release_blockers,build_pages}.test.mjs
dl 300 node tools/ci_brand_grep.mjs
dl 300 node tools/check_i18n_js.mjs --ci
dl 300 node tools/check_i18n_content.mjs --ci
dl 180 node /Users/macstudio/hp-world-work/macq/jobs/RG4d/incoming/inputs/box-attach/primer/test_select.mjs --base 295ade75dce4e11f32f1f8eb3e14d85db3cbabae --json --no-cache
```

| Gate | Exit / kết quả | Evidence |
|---|---|---|
| Named A5 list | 1; 539 pass / 2 fail / 0 skip | `a5-final-regressions.log`; hai build_pages assertion lỗi tương ứng BASE `base-a5-build-pages.log` (32/2), base/env |
| ci_brand_grep | 0; 0 hit, 77 existing allowed, 0 stale; content 0 hit/25 registered files | `brand-final.log` |
| i18n JS | 0; 9.063 findings so BASE 9.071, 0 new, ratchet pass | `i18n-js-final.json`, `base-i18n-js.json`, `i18n_compare.json` |
| i18n content | 0; 360 files/167 findings so BASE 358/167, 0 new | `i18n-content-final.log` |
| Three JSON brand mutation negatives | expected 1 mỗi temp copy, test tổng exit 0 | test RG4d cuối, brand watch token lấy từ registry trong fixture tạm riêng; đã cleanup |

Không có test trong danh sách A5 thiếu trên BASE. Các deploy guard assertion chỉ kiểm refusal trước cổng đăng nhập; không có deployment hoặc đọc credential.

### TEST_SELECT và FULL exception

Selector gốc ở `/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs` và bản MAC_ATTACH có cùng SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. Raw selector với pinned base quyết định FULL vì `base_paint.json` có 45 test consumer (>40).

**SELECTOR_FULL_SKIPPED**: task cấm full suite, theo MAC RULES chạy union test selector chọn riêng cho từng changed file và named A5 regressions. Dùng nguyên buildGraph/reach/modesOf/stemHits/planRuns/runTests export của selector, giữ grouping và serialization. `selection-subset.json` liệt kê từng file/reason; 589 file từ per-file union + 2 named-only = **591 file**, không phải toàn bộ 1.697 file.

Lệnh CLI `dl 2700 node <MAC_ATTACH>/box-attach/primer/test_select.mjs --base <PIN> --run --no-cache --files-from "$OUT/selector-cli-inputs.txt"` thực sự chạy 588 file ban đầu (helper fixture gây FULL được thay bằng per-file selection tương đương). Bốn group root/v2/pages/other hoàn tất; timeout 124 khi đang server. Tiếp tục nguyên runner cho đủ 247 server file, thêm hai named file, re-run hai fake MIME đã sửa và incremental NX08 do fake mới chạm thêm consumer. Không dùng kết quả server bị cắt làm kết quả cuối.

Literal lines giữ nguyên từ runner:

```text
TEST_SELECT_INFO base=files changed=19 selected=588/1697 full=no graph_ms=1665 parsed=4978 reparsed=4978
TEST_SELECT pass=2120 fail=5 files=247 ms=2757838 skip=4
TEST_SELECT pass=121 fail=0 files=2 ms=2042
TEST_SELECT pass=97 fail=0 files=2 ms=8475
TEST_SELECT pass=0 fail=4 files=1 ms=609
```

Các line lần lượt ở `selector-run.log`, `selector-server.log`, `selector-supplement.log`, `selector-fixed-fakes.log`, `selector-incremental.log`. Original `--run` không có summary cuối do timeout; không tổng hợp giả một literal line. Tổng hợp không double-count ba lỗi fake cũ sau rerun:

| Group hoàn tất | Unique files | Pass | Fail (base/env) | Skip |
|---|---:|---:|---:|---:|
| root + net, fake MIME đã sửa | 114 | 935 | 7 | 2 |
| v2, fake MIME đã sửa | 172 | 2628 | 15 | 2 |
| pages | 9 | 196 | 6 | 0 |
| other | 46 | 815 | 0 | 9 |
| server continuation | 247 | 2120 | 5 | 4 |
| named supplement | 2 | 121 | 0 | 0 |
| incremental NX08 | 1 | 0 | 4 | 0 |
| Tổng hợp | **591** | **6815** | **37** | **17** |

Đã chạy headless browser tests được chọn; ba lỗi fake JSON MIME được sửa đúng consumer contract rồi pass 97/0 (assertions giữ nguyên). NX08 được chạy như chọn nhưng host thiếu `/opt/box/game-shot.mjs`, lỗi giống BASE trước browser launch. Không dừng NO-GO chỉ vì selector chọn browser. 17 skip là skip có sẵn, không thuộc 25 test mới.

Refresh sau khi thêm report: raw `selection-final.json` vẫn FULL; per-file union giữ đúng 591 file, 0 added/removed (`selection-report-delta.json`). Một probe dư bằng đường dẫn selector gốc cho report-only chọn 31 file đã nằm trong union; đã dừng khi gặp lại FIX2FU base/env, exit 1 do chủ động dừng, không dùng làm gate hoặc cộng vào tổng. Worker v2 đã khởi chạy hoàn tất tự nhiên 139/0; log không còn process giữ mở. Evidence `selector-report-delta.log`, `report-probe-owned.json`, `owned-signals.jsonl`; mọi signal được kiểm lại ancestry/cwd ngay trước khi gửi.

### Base/env đối chiếu

`regression-classification.json` chứa đủ 37 failed test title và BASE log tương ứng, **0 unmatched**. Chi tiết assertion/error nằm trong log cặp; không chỉ so exit tổng.

| Nhóm lỗi candidate | Số lỗi | BASE evidence / nguyên nhân |
|---|---:|---|
| FIX2FU / NX86 | 7 | `base-root-env.log`; Linux /proc và supervisor/tooling thiếu trên Mac |
| I1e smoke cleanup | 1 | `base-i1e-env.log`; /proc descendant check |
| NX07 / NX75 / NX76 | 14 | `base-v2-linux.log`; Linux paths/tools/owned-process fixtures; BASE còn một negative migration case lỗi riêng, không gán cho RG4d |
| build_pages / glb_parts / NX83 | 6 | `base-a5-build-pages.log`, `base-pages-inherited.log`; release source refusal và fixture lifecycle inherited |
| I1a / I1e / NX140 server | 5 | `base-server-failures-linked.log`; đúng năm assertion giống candidate |
| NX08 phone contract | 4 | `base-nx08-env.log`; thiếu host absolute helper |

BASE dùng symlink đến cùng dependency đã cài sẵn ở candidate cho server/node_modules và tools/qa/node_modules; không install. Probe BASE server đầu thiếu dependency (`base-server-failures.log`) được giữ để audit nhưng bị supersede bởi `base-server-failures-linked.log`; không coi lỗi thiếu dependency đó là lỗi BASE chính thức. Với cùng dependencies, 12 pass/5 fail như năm lỗi candidate. Process fixture treo được thu dọn chỉ sau kiểm ancestry/cwd; audit ở `owned-signals.jsonl` và các bounded-test signal logs.

## A6: scope, syntax, protected files và cleanup

`final_a6.mjs` kiểm `git diff --name-only "$BASE"` cộng untracked, đối chiếu WRITE_SET/Incidental; `node --check` cho 20 JS/MJS, JSON.parse cho 5 JSON, bốn Provides regex đều pass. `a6-final.json` lưu chi tiết; `diff-stat.txt` là `git diff --stat "$BASE"`. Khi thêm báo cáo, phạm vi cuối là 26 file, không có invalid path.

Tám tệp protected byte-identical SHA-256 với BASE: kit.js, cellsink.js, ui_text.js, pages_manifest.json, source_text_context.mjs, pre_c2c_content.mjs, build_pages.mjs, sign_generic.mjs. Toàn bộ diff không chạm shared/**, tools/**, server/** hoặc classifier. New JSON ship qua manifest đã có; không thêm allowlist.

Detached BASE worktree trong OUT đã được kiểm HEAD bằng pinned base, tracked diff sạch, rồi `dl 120 git worktree remove --force "$OUT/base"` exit 0 sau mọi so sánh. Chỉ untracked test/fixture riêng của job được remove cùng worktree. Không đụng worktree/process/temp/port của job khác.

## RG4d (2026-11-13)

Đăng ký JSON phải cùng module với default import và fake HTTP cần JSON MIME. Giữ UiText opaque đến draw/set sink; chuyển plain chỉ để đo hoặc metadata. Tên đầy đủ cần một moderator verdict cho mỗi raw value, cache qua alpha/outfit repaints; UTF-16 slice phải giữ discriminator và surrogate pair. Finite literal table cần drift test và inventory chữ cho RG2; geometry/options không biến thành text chỉ vì tên callee có sign. Transparent interposer phải giữ origin proof, không dùng chat moderation để hợp thức hóa literal. Call/style op-log khớp là bằng chứng trực tiếp của paint function, nhưng chưa thay thế phép so ảnh native khi atlas/frame timing còn khác.

`$OUT/self_review.md` rà đủ TASK 1–7, A0–A6. A4 FAIL nên không cấp GO dù product source rows đã clear và các lỗi regression còn lại được chứng minh base/env. Mã được commit để review; cần giải quyết sai khác ảnh trước khi phát hành.

STATUS: NO-GO: A4 native PNG diff vượt nhiễu BASE-vs-BASE ở 7/23 ảnh
