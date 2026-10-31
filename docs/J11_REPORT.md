# J11 — bố cục điện thoại dọc

Đã sửa bảy nhóm lỗi bằng CSS có phạm vi điện thoại và các thay đổi JS nhỏ cho tiêu đề, lời nhắc chọn nhân vật, nhóm theme và vùng tránh nhãn bản đồ. Không sửa layout PC, `css/lean-hud.css`, server, asset hoặc các file ngoài danh sách cho phép.

Bản gốc thực tế trong hộp là `2506e81fa5d30b1a954371c3780128dbc4c11aee`, snapshot được giao với nhãn tonghop `3df64070`. Đối tượng Git `3df64070` không có trong hộp; vì vậy diff và test dùng snapshot chưa sửa `2506e81`. Không tuyên bố đã kiểm một Git object không được cung cấp. `provenance.json`, `source-before/` và `source-manifest.json` ghi nguồn đối chiếu. Không cài gói, push hoặc deploy. Đã lưu commit trước mốc 90 phút.

## Nguyên nhân → cách sửa

| Lỗi | Nguyên nhân | Thay đổi và vị trí |
|---|---|---|
| Bản đồ | Chip không co trong hàng cuộn; tìm kiếm cao52px; nhãn không biết các điều khiển nổi. | `css/map2.css:195`: hàng năm cột chữ, target44px, cho phép nhãn hai dòng, tìm kiếm44px, dời actions. Base thực tế có cả Bạn bè/Việc làm ngoài ba chip tham chiếu. `js/map2/labels.js:1`: cache hình chữ nhật điều khiển bằng ResizeObserver/MutationObserver; bộ đặt nhãn tránh chúng chỉ khi phoneNative dọc. Không đọc layout trong mỗi lần đặt nhãn. |
| Câu cá | Grid cuộn trong body bị cắt; margin12px cộng gap8px. | `css/ui3/act-hobby.css:220`: body sở hữu cuộn, grid không cuộn bên trong; Đồ câu/Túi cá cạnh nhau; bỏ margin cộng dồn, gap4px; mặt nước `clamp(140px,17dvh,170px)`. Giữ target summary44px. Không đổi state hoặc markup đồ câu. |
| Khay Nửa | Thiếu khoảng đệm cuối và dấu hiệu còn nội dung; con flex co trong khi nội dung tràn. | `css/phone.css:298`: đáy24px cộng safe area, scroll-padding, con app không co và fade16px trên footer; thẻ thông báo nhận chạm cả góc. `css/phone-quests.css:95`: hero nhiệm vụ84→40px ở Nửa để hiện hướng/khoảng cách. |
| Joystick | Quy tắc cũ ép idle ring lên ngay trên khay, chồng nhân vật. | `css/phone.css:180`: chọn **ẩn hoàn toàn vòng idle** trong Liếc/Nửa dọc, bằng opacity0 và visibility:hidden. Không sửa tọa độ hoặc bộ nhận cử chỉ. Khi chạm, lớp idle được gỡ và joystick hiện tại điểm chạm. |
| Cài đặt | Quy tắc phoneNative chia đều ba nhãn, ghi đè slot tự động rộng2.7. | `js/phone/settings4.js:29` đánh dấu riêng `.a4-theme-choices`; `css/ui3/apps4.css:227` khôi phục tỷ lệ2.7:1:1, không wrap hàng, span cao bằng nhau. Giữ nguyên chữ Việt/Anh. |
| Tiêu đề/nhân vật | `finish()` chưa đổi heading; lần đầu chưa chọn không có lời nhắc. | `js/boot.js:127` chuyển `data-out-copy` sang `readyTitle`, cập nhật khi đổi ngôn ngữ; `js/brand.js:18` thêm khóa Việt/Anh. `js/ui/appearance.js:49` thêm lời nhắc song ngữ gần legend, chỉ hiện trên màn hình cảm ứng nhỏ khi chưa chọn; `css/ui3/outgame.css:205` định dạng. Logic khôi phục giới tính đã lưu vốn đúng ở base và được giữ; không bỏ qua `ensureChosen`. |
| Coach | Pill một dòng, chữ bị ellipsis và nằm trước mặt tiền. | `css/ui3/touch-fit.css:1`: hai dòng14/20px, chiều cao tự nhiên, close44×44, đặt dưới cùng vùng phố. Cả `.coach-tip` và `#resident-coach p` được xử lý. `index.html:54` chỉ thêm một link ngay sau `lean-hud.css`. |

Các nút/chip/span bo tròn giữ hình vẽ cũ; pseudo-element trong suốt phủ hình chữ nhật đích chạm, để điểm cách mỗi góc4px vẫn nhận đúng phần tử. Mọi quy tắc này chỉ áp dụng điện thoại.

`hp3d.coach.enabled='false'` **không tắt coach**: `js/coach/index.js:20` chỉ nhận `'off'`. Pill trong chạy tham chiếu là `.coach-tip`; hậu tố ` · Chạm` được tạo tại `js/coach/index.js:86`. Câu đầy đủ cộng hậu tố vẫn vừa hai dòng ở390px, nên không cần bỏ hậu tố hoặc giảm cỡ chữ. Khi tắt thật bằng API ghi `'off'`, pill `#resident-coach` cũng đạt kiểm tra.

## Cách tái hiện và ảnh

Bằng chứng ở `/work/evidence/j11/`. `driver.mjs`:390×844, DPR3, mobile/touch, seed314159, `quality=lite&time=12&timefreeze=1&weather=clear&server=off`, service worker bị chặn. Cùng driver phục vụ base từ bản sao nguồn bất biến và nhánh từ repo. Chỉ một Chromium mỗi lúc; không dùng SwiftShader để kết luận hiệu năng.

Home gốc phải mở bằng `openPhone()` không id: `openPhone('home')` thực tế mở Nhà riêng. Câu cá bấm `life.view.tam_bac_ke_1`. Driver kiểm tra lỗi boot trước khi nhận ảnh, ghi pageerror/request và đo DOM tại cùng trạng thái. Sau lượt đầy đủ có bổ sung đo cuối cuộn09/10/15 cho vùng chạm thẻ Home. Một lượt chẩn đoán có dialog boot lỗi đã bị loại; giữ JSON trong `diagnostic-dialog/`, không dùng nó làm bằng chứng đạt.

Mỗi ảnh có bản trái=trước/phải=sau trong `compare/`, rộng780px để đọc thuận tiện; PNG gốc390×844 DPR3 vẫn giữ trong `before/phone/` và `after/phone/`:

- `01-title.png`, `02-character-choice-nam.png`, `03-character-choice-nu.png`.
- `04-opera-square-day-1200.png`, `05-opera-square-night-2100.png`, `04-coach-enabled.png`.
- `09-phone-home.png`, `10-phone-activities-doi-song-pho.png`, `11-phone-activities-thu-vui.png`.
- `13-activity-cau-ca.png`, `14-phone-map.png`, `15-phone-quests.png`, `18-phone-settings.png`.

Bổ sung sau sửa: `04-coach-off.png`, `13-fishing-short-740.png`, khôi phục lựa chọn sau reload, đổi VI→EN, cử chỉ kéo thật bằng CDP ở cả Liếc và Nửa. Bản so sánh màn điện thoại cũng được đặt tại `/work/evidence/quality/j11-*.png`.

Không có `/work/attach/activities3d/` hoặc ảnh Claude Design của các màn này trong hộp. Vì vậy không tạo cặp so sánh giả với ảnh mẫu. Đối chiếu hình hiện có, token, kiểu chữ và bo góc của Phố Cảng cùng hợp đồng `docs/ui3/P-SHELL.md`. Tự nhận xét: các thẻ sau sửa cân đối và đọc đủ thông tin; chip chữ mất biểu tượng trang trí, hero nhiệm vụ40px dành ít chỗ cho ảnh hơn. Khung phiên màu vàng trống ở tiêu đề đã có trong base, ngoài phạm vi J11, vẫn làm màn này kém hoàn thiện hơn một bố cục đích đầy đủ.


## Số đo và bảng fit

`fit.json` tổng hợp **56/56 đạt sau sửa; 43 tiêu chí không đạt ở base**. Mỗi dòng phần tử kiểm `scrollWidth <= clientWidth+1`, nằm trong viewport và `elementFromPoint` ở tâm cùng bốn góc cách mép4px. Các dòng trạng thái kiểm điều kiện ghi trong tên. “Ẩn” là kết quả hợp lệ đối với nhãn nằm dưới điều khiển; “—” là probe bổ sung chỉ chạy sau sửa. Số đo đầy đủ, từng điểm hit và hình chữ nhật nằm trong JSON thô.

Bản đồ: dải thoáng giữa đáy chip và đỉnh place sheet **109.19→129.19px**, chia cho thân `#phoneScreen` **302.19px**, tương ứng **36.13%→42.75%**. Đây là tỷ lệ chiều cao thân khay yêu cầu, không phải diện tích canvas hoặc FPS; cột actions vẫn ở mép phải.

Đồ câu: gap giữa hộp summary và hàng đầu **20→4px**; thẻ cao **222→138px**. Mặt nước sau sửa **143.47px** ở844px, **140px** ở740px; năm đích chạm của probe740px đều đạt. Body chỉ cuộn khi nội dung thực sự dài hơn, chẳng hạn thêm đồ hoặc cá; trạng thái mặc định không cần cuộn.

Khay Nửa: sau cuộn hết09/10/15, last child đều có bottom**762,81px**, thấp hơn mép trên footer**787px** đúng24,19px. Đo thêm phần tử có nội dung cuối cùng để không nhầm NAV rỗng hoặc root flex bị co thành bằng chứng đọc được. Base Home vốn đạt bất đẳng thức last-child; lỗi ở đầu cuộn là thiếu fade. Khoảng cách nhiệm vụ tại scrollTop0 đổi từ y**777,81–797,81** sang **731,81–751,81px**, hiển thị đầy đủ phía trên footer.

Theme: ba chiều cao span **76/44/44→44/44/44px**, nhãn tự động **3→1 dòng**. Tiêu đề đổi đúng VI/EN; profile đã lưu chọn Nam trên reload, ảnh03 chọn Nữ; khi chưa chọn cả hai vẫn unpressed và có lời nhắc.

Coach: bbox (x,y,w,h) **(12,164,366,44)→(12,782,366,54)px**. Hộp chiếu bảo thủ của mesh Nhà hát, gồm mái và hai bên, x**0.00–390.00**, y**99.94–427.91px**; diện tích giao pill **16104→0px²**. Close44×44; copy không có ký tự ellipsis, không tràn chiều cao và không có dấu `·` rơi cuối câu. Probe coach tắt thật cũng đạt.

Joystick: kiểm hình chữ nhật nhân vật bằng Box3 của player thật chiếu qua camera, đồng thời ghi điểm `__hp.pState.pos`. Base idle ring giao nhân vật; sau sửa vô hình. Cả hai probe Liếc/Nửa chạm(80,230), kéo tới(110,195), ghi được input khác0 và nhân vật di chuyển; thả tay trở lại idle bị ẩn.

| Phần tử / điều kiện | Trước | Sau |
|---|---|---|
| `14-phone-map/map-chip-0` | Lỗi | Đạt |
| `14-phone-map/map-chip-1` | Lỗi | Đạt |
| `14-phone-map/map-chip-2` | Lỗi | Đạt |
| `14-phone-map/map-chip-3` | Lỗi | Đạt |
| `14-phone-map/map-chip-4` | Lỗi | Đạt |
| `14-phone-map/map-label-0` | Đạt | Đạt |
| `13-activity-cau-ca/gear-summary` | Đạt | Đạt |
| `13-activity-cau-ca/gear-row-0` | Đạt | Đạt |
| `13-activity-cau-ca/gear-row-1` | Lỗi | Đạt |
| `13-activity-cau-ca/gear-row-2` | Lỗi | Đạt |
| `13-activity-cau-ca/fishing-primary` | Lỗi | Đạt |
| `15-phone-quests/quest-distance` | Lỗi | Đạt |
| `18-phone-settings/theme-0` | Lỗi | Đạt |
| `18-phone-settings/theme-1` | Lỗi | Đạt |
| `18-phone-settings/theme-2` | Lỗi | Đạt |
| `04-opera-square-day-1200/coach-tip-copy` | Lỗi | Đạt |
| `04-opera-square-day-1200/coach-tip-close` | Lỗi | Đạt |
| `05-opera-square-night-2100/coach-tip-copy` | Lỗi | Đạt |
| `05-opera-square-night-2100/coach-tip-close` | Lỗi | Đạt |
| `04-coach-enabled/coach-tip-copy` | Lỗi | Đạt |
| `04-coach-enabled/coach-tip-close` | Lỗi | Đạt |
| `14-phone-map/excluded-label/Quán hoa` | Lỗi | Ẩn, đạt |
| `14-phone-map/excluded-label/Rạp Tháng Tám` | Lỗi | Ẩn, đạt |
| `14-phone-map/excluded-label/An Biên` | Lỗi | Ẩn, đạt |
| `09-phone-home/last-content-bottom` | Đạt | Đạt |
| `09-phone-home/last-item-hit` | Lỗi | Đạt |
| `09-phone-home/scroll-cue` | Lỗi | Đạt |
| `10-phone-activities-doi-song-pho/last-content-bottom` | Đạt | Đạt |
| `10-phone-activities-doi-song-pho/last-item-hit` | Đạt | Đạt |
| `10-phone-activities-doi-song-pho/scroll-cue` | Lỗi | Đạt |
| `15-phone-quests/last-content-bottom` | Đạt | Đạt |
| `15-phone-quests/last-item-hit` | Đạt | Đạt |
| `15-phone-quests/scroll-cue` | Lỗi | Đạt |
| `09-phone-home/idle-ring-hidden` | Lỗi | Đạt |
| `10-phone-activities-doi-song-pho/idle-ring-hidden` | Lỗi | Đạt |
| `11-phone-activities-thu-vui/idle-ring-hidden` | Lỗi | Đạt |
| `14-phone-map/idle-ring-hidden` | Lỗi | Đạt |
| `15-phone-quests/idle-ring-hidden` | Lỗi | Đạt |
| `map-readable-height` | Lỗi | Đạt |
| `gear-summary-gap` | Lỗi | Đạt |
| `fishing-water-minimum` | Đạt | Đạt |
| `theme-equal-height` | Lỗi | Đạt |
| `theme-auto-two-lines` | Lỗi | Đạt |
| `title-ready` | Lỗi | Đạt |
| `title-unselected-hint` | Lỗi | Đạt |
| `title-female-pressed` | Đạt | Đạt |
| `title-stored-gender` | Đạt | Đạt |
| `title-language-switch` | Lỗi | Đạt |
| `title-selected-hit/female` | Lỗi | Đạt |
| `title-selected-hit/stored` | Lỗi | Đạt |
| `04-opera-square-day-1200/two-lines-and-close` | Lỗi | Đạt |
| `05-opera-square-night-2100/two-lines-and-close` | Lỗi | Đạt |
| `04-coach-enabled/two-lines-and-close` | Lỗi | Đạt |
| `coach-outside-facade` | Lỗi | Đạt |
| `touch-drag/half` | — | Đạt |
| `touch-drag/peek` | — | Đạt |

## PC và pixel diff

Ảnh PC1280×720, không touch, chụp bằng driver và `/opt/box/game-shot.mjs --w 1280 --h 720 --time 12`, base và nhánh đều vào game. Hai summary game-shot đều pass, không pageerror, không lỗi JS/GLB cùng origin hoặc lần tải GLB cuối thất bại. Các request bị hủy khi đổi nhân vật/reload được giữ trong log, không bị báo thành HTTP404.

`pc-diff.json` đo pixel khác trên10 mức ở ít nhất một kênh RGB; vùng UI lấy từ DOM. Ảnh và vùng đo đều được giữ, không chỉ số tổng.

| Màn / vùng UI | Pixel khác |
|---|---:|
| `04-opera-square-day-1200` | 3.6848% |
| `14-phone-map` | 0.0000% |
| `15-phone-quests` | 0.0000% |
| `18-phone-settings` | 0.0000% |
| `13-activity-cau-ca` | 0.0000% |
| `game-shot-day` | 35.1535% |

Bốn vùng app PC (maps/quests/settings/fishing) có diff0%. HUD ngoài phố có hình học, font, màu, padding và radius giống nhau. Chênh lệch raster nằm trên nền phố chuyển động xuyên qua các cụm HUD mờ: quy tắc sẵn có `css/lean-hud.css:232` đặt minimap opacity0,6, các nút ở233–235 là0,4. `pc-regions.json` phân rã: game-shot có15.495/16.075 pixel đổi thuộc minimap; pill coach đục0%. Ở driver, phần bên trong pill coach0%,42 pixel khác chỉ ở góc trong suốt (`pc-mask.json`). Nền cây/xe/nhân vật giữa các frame khác nhau; không dùng chúng làm số đo hiệu năng.

Probe bổ sung `pc-still/` chỉ ẩn canvas thế giới trong driver, giữ nguyên DOM, minimap, opacity và CSS sản phẩm: pixel diff vùng HUD **0.0000%**, 0 khác biệt style/geometry. Bằng chứng này tách thay đổi nền cảnh khỏi giao diện; ảnh gốc vẫn giữ nguyên.

Trong lần mở maps có một số đo ngoài vùng app: `#hud-top` rộng233,34→240,25px; những thuộc tính khác giống nhau, và width giống nhau ở hai màn quests/settings kế tiếp. Đây là trạng thái cập nhật của cụm trạng thái ngoài panel; không có selector J11 nào áp dụng PC. Màn tiêu đề thay lời báo sẵn sàng trên cả hai thiết bị theo yêu cầu, không đổi CSS PC.

## Kiểm thử và giới hạn môi trường

Các lệnh yêu cầu đã chạy nguyên nhóm; log thô ở `before/tests-targeted.tap`, `after/tests-targeted.tap`, `before/tests-full.tap`, `after/tests-full.tap`. File có đuôi `.tap` chứa đầu ra reporter mặc định của Node. `tests-summary.json` chứa tổng số, tên lỗi và dòng chứng cứ của từng lượt.

```sh
node --test tests/j11_phone_fit.test.mjs tests/ui3_*.test.mjs tests/phone*.test.mjs tests/map2*.test.mjs tests/act_style_b_hobby.test.mjs tests/coach*.test.mjs tests/hud_pc.test.mjs tests/hud.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
```

Test mới được chạy trên cùng nguồn test với `J11_ROOT=/tmp/j11-base` để chứng minh thất bại trên base, rồi trên repo đã sửa. Không sửa các test J7 bị cấm.

| Bộ | Base | Sau sửa |
|---|---:|---:|
| J11 mới | 0 đạt /11 lỗi | 11 đạt /0 lỗi |
| Nhóm liên quan | 189 đạt /2 lỗi | 200 đạt /2 lỗi |
| Toàn bộ | 724 đạt /16 lỗi /2 bỏ qua | 736 đạt /15 lỗi /2 bỏ qua |

Không có lỗi mới. Test LD dedup tier1 từng lỗi ở base nhưng đạt trong lượt cuối; không tính đây là lỗi được J11 sửa. Nhóm liên quan có hai lỗi sẵn có: `coach_world.test.mjs` thiếu `three`, `ui3_brand.test.mjs` thiếu `sharp`. Bản đầy đủ dùng bộ đăng ký test riêng; các lỗi còn lại có chứng cứ dưới đây. Cột dòng log dùng `before/tests-full.tap` và `after/tests-full.tap`.

| Test và trường hợp | Dòng base → sau | Nguyên nhân có ở base |
|---|---|---|
| `act_compact.test.mjs:49` — activities retain actual state counts and every authored coach key | 859 →870 | Thiếu Git object lịch sử `74050a34`. |
| `audio_review.test.mjs:98` — Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion | 882 →893 | Mock DOM không có `dots.append`. |
| `en_polish.test.mjs:25` — phone contact, call and quest labels have EN paths | 891 →902 | Assertion chuỗi quest cũ không khớp nguồn base. |
| `ld_invite.test.mjs:29` — front door pictures and OG art match approved provenance | 909 →920 | Đòi ảnh hero trước đây dưới `assets/brand/ui3-out/hero-`. |
| `ld_invite.test.mjs:52` — invitation uses the site mode and preserves legal, age, identity and boot hooks | 927 →938 | Regex cũ về PUBLIC_SOLO không khớp base. |
| `ld_invite.test.mjs:65` — first page code transfer delta stays under 10 KiB and art references have provenance | 993 →1004 | Thiếu Git object lịch sử `4c29…`. |
| `ld_queue_frontage.test.mjs` | 1058 →1027 | Thiếu `ws`; chi tiết import trong log. |
| `ld_queue_server.test.mjs` | 1062 →1031 | Thiếu `ws`; không có server node_modules. |
| `npc_talk_runtime.test.mjs:21` — dialogue adds a social line, keeps original story lines, language and completion action | 1066 →1035 | Mock DOM không có `dots.append`. |
| `preship_fixset.test.mjs:117` — rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | 1075 →1044 | Thiếu `@electric-sql/pglite`. |
| `preship_fixset.test.mjs:133` — rollback executes recovery in order when cleanup succeeds | 1091 →1060 | Không có `powershell.exe` trong Linux. |
| `preship_fixset.test.mjs:133` — rollback executes recovery in order when cleanup fails | 1112 →1081 | Không có `powershell.exe`. |
| `tour_overlay_policy.test.mjs:5` — save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | 1133 →1102 | Test dùng đường dẫn Chrome Windows cố định. |
| `ui3_brand.test.mjs` | 1140 →1109 | Thiếu `sharp`. |
| `wave7_atlas.test.mjs` | 1144 →1113 | Mock `getImageData` không trả đối tượng có `.data`. |

`text-audit.json`: không phát hiện mojibake trong phần thêm. Chữ Việt được kiểm trực tiếp trên PNG. Hai chuỗi mới có bản Anh cạnh bản Việt: “Phố đã sẵn sàng”/“The city is ready”, “Chọn một nhân vật để vào phố”/“Choose a character to enter the city”. Không thêm tên thương hiệu hoặc cơ sở kinh doanh.

## Phạm vi diff

16 file thay đổi, tất cả được cho phép: `css/map2.css`, `css/phone.css`, `css/phone-quests.css`, `css/ui3/act-hobby.css`, `css/ui3/apps4.css`, `css/ui3/outgame.css`, `css/ui3/touch-fit.css`, `index.html`, `js/map2/labels.js`, `js/boot.js`, `js/brand.js`, `js/ui/appearance.js`, `js/phone/settings4.js`, `tests/j11_phone_fit.test.mjs`, `KNOWLEDGE.md`, báo cáo này. `css-diff.patch` và `diff-stat.txt` được sinh bằng `git diff 2506e81`; `scope.json` xác nhận mọi selector mới/đổi có phạm vi phone và không sửa bất kỳ quy tắc `body.hud-pc` nào. `KNOWLEDGE.md:1` ghi chip, đáy cuộn, joystick và thứ tự nạp touch-fit trong commit sửa cuối.

Danh sách đầy đủ selector mới/đổi (kể cả selector xuất hiện lại để bổ sung target chạm):


`css/map2.css`

```css
#phone.phoneNative[data-phone-layout=portrait] #map2Top
#phone.phoneNative[data-phone-layout=portrait] #map2Search
#phone.phoneNative[data-phone-layout=portrait] #map2SearchIcon
#phone.phoneNative[data-phone-layout=portrait] #map2Filters
#phone.phoneNative[data-phone-layout=portrait] #map2Filters button
#phone.phoneNative[data-phone-layout=portrait] #map2Filters svg
#phone.phoneNative[data-phone-layout=portrait] #map2Actions
#phone.phoneNative[data-phone-layout=portrait] #map2Actions button
#phone.phoneNative[data-phone-layout=portrait] #map2Labels .map2-label
#phone.phoneNative[data-phone-layout=portrait] #map2Filters button
#phone.phoneNative[data-phone-layout=portrait] #map2Filters button::before
```

`css/phone-quests.css`

```css
#phone.phoneNative[data-phone-layout=portrait][data-detent=half] .u3-tour-banner
#phone.phoneNative[data-phone-layout=portrait][data-detent=half] .u3-tour-badge
#phone.phoneNative[data-phone-layout=portrait][data-detent=half] .u3-tour-next
```

`css/phone.css`

```css
body.touch:not(.touch-pc):has(#phone.phoneNative[data-phone-layout=portrait]:is([data-detent=half],[data-detent=peek]):not([hidden])) #touchControls #joystick.idle
#phone.phoneNative[data-phone-layout=portrait] :is(#phoneHome,#phoneScreen:not(:has(#map2)))
#phone.phoneNative[data-phone-layout=portrait] #phoneScreen>:not(#map2)
#phone.phoneNative[data-phone-layout=portrait] .phoneTrayFooter
#phone.phoneNative[data-phone-layout=portrait]:is([data-detent=half],[data-detent=peek]):not(:has(#map2:not([hidden]))) .phoneTrayFooter::before
#phone.phoneNative[data-phone-layout=portrait] .phoneNotice
#phone.phoneNative[data-phone-layout=portrait] .phoneNotice::before
```

`css/ui3/act-hobby.css`

```css
body.touch:not(.touch-pc) .act-hobby:has(.hobby-fish-grid) .act-body
body.touch:not(.touch-pc) .act-hobby:has(.hobby-fish-grid) .hobby-shell
body.touch:not(.touch-pc) .hobby-fish-grid
body.touch:not(.touch-pc) .hobby-fish-grid .hobby-playfield
body.touch:not(.touch-pc) .hobby-fish-grid .hobby-main
body.touch:not(.touch-pc) .hobby-fish-grid>.hobby-sidebar
body.touch:not(.touch-pc) .hobby-fish-grid>.hobby-sidebar>details
body.touch:not(.touch-pc) .hobby-fish-grid>.hobby-sidebar>.hobby-gear
body.touch:not(.touch-pc) .hobby-fish-grid .hobby-card
body.touch:not(.touch-pc) .hobby-gear[open]>*:not(summary)
body.touch:not(.touch-pc) .hobby-gear .hobby-card-row
body.touch:not(.touch-pc) .act-hobby:has(.hobby-fish-grid) .hobby-primary
body.touch:not(.touch-pc) .act-hobby:has(.hobby-fish-grid) .hobby-primary::before
```

`css/ui3/apps4.css`

```css
#phone.phoneNative[data-phone-layout=portrait] .a4-theme-choices
#phone.phoneNative[data-phone-layout=portrait] .a4-theme-choices label
#phone.phoneNative[data-phone-layout=portrait] .a4-theme-choices label:first-child
#phone.phoneNative[data-phone-layout=portrait] .a4-theme-choices label>span
#phone.phoneNative[data-phone-layout=portrait] .a4-theme-choices label>span::before
```

`css/ui3/outgame.css`

```css
body.touch:not(.touch-pc) #titleScreen #appearanceChoice .appearance-hint
body.touch:not(.touch-pc) #titleScreen #appearanceChoice button
body.touch:not(.touch-pc) #titleScreen #appearanceChoice button::before
```

`css/ui3/touch-fit.css`

```css
body.touch:not(.touch-pc) #coach-overlay .coach-tip
body.touch:not(.touch-pc) #resident-coach
body.touch:not(.touch-pc) #coach-overlay .coach-copy
body.touch:not(.touch-pc) #resident-coach p
body.touch:not(.touch-pc) .lean-coach-close
body.touch:not(.touch-pc) #resident-coach [data-coach="resident.later"]
body.touch:not(.touch-pc) .lean-coach-close::before
body.touch:not(.touch-pc) #resident-coach [data-coach="resident.later"]::before
```

Ảnh, log, script và JSON nằm ngoài repo; tổng bằng chứng dưới50MB. Bảy commit tương ứng bảy lỗi, có trailer Co-Authored-By theo yêu cầu.

STATUS: GO
