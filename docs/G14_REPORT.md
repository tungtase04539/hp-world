# G14 — UI kit v2, 2026-11-05

Kit độc lập đã nhập D1 và dựng 26 thành phần. Không file live nào tải kit. Chỉ thêm tệp trong allowlist và nối thêm một mục cuối KNOWLEDGE.md. Base archive là `46a98d7` (tag local `noibo`); hộp không có lịch sử commit `27b3fe67`.

## Contracts used

| Nguồn G0 / UI3 (read-only) | Cách dùng |
|---|---|
| docs/v2/CONTRACTS.md — Units and authority, Tables and ownership, NPCs and relationships | Tiền nguyên đ; clock/duration tách rõ; cùng dữ liệu online/solo; không tự tính lương, XP, trần hay luật gameplay |
| content/v2/ranks.json | rankInfo lấy `rows[].id/name[lang]`, nhận id hoặc index; test clone đổi nhãn |
| content/v2/economy.json | `quality.min/max`, `modifierCap`, `u18.xpBonus/dailyLimitMinutes`; các số pay/XP/cap/count do caller truyền |
| content/v2/shops.json | priceBand chia bước hiển thị 5%; giá tiền đã tính do caller truyền |
| content/v2/jobs.json | 21 rows, group, weatherModifiers, peakHours nửa kín; DayRing chỉ đọc row caller đưa vào |
| js/shared/v2/clock.js | gameTime, realMsUntilGameHour, V2_CLOCK_EPOCH_MS; không chép lại giờ bắt đầu/kết thúc tiền ca đêm |
| js/shared/v2/npc.js | REL_LEVELS chỉ import trong test; RelationMeter nhận `levels` từ caller; chữ theo id nằm trong KIT_COPY |
| tests/v2/harness.mjs | loadTables trong test/gallery Node; kit không load JSON |
| css/ui3/tokens.css, components.css, fonts.css | Token và lớp nền Button/Chip/Card/Glass/Progress; không sao chép hay sửa nguồn UI3 |
| js/ui3/icon.js | Glyph `u3:<name>` gọi icon(); D1 dùng sprite riêng; theme.js chỉ đọc để hiểu hợp đồng, gallery không nạp |

G0 contracts bắt buộc đều tồn tại trước khi sửa. Không có import device.js, WebGL, storage, fetch, luật kinh tế hay dữ liệu người chơi trong kit. Các export thuần, KIT_COPY, KIT_COMPONENTS, D1_GLYPHS và model trả về được freeze sâu; caller objects không bị đóng băng hay sửa.

API: `createV2Kit({doc,tables,lang,tier})` trả render/update/glyph/ensureCss. `render.<Name>(props)` trả HTMLElement; action là button type=button/data-action, range phát input; consumer tự gắn listener. `update(root,partialProps)` giữ root và listener ủy quyền. `glyphElement` nhận Element cho slot D2; `bodyElement` là body mini-game. Caller cập nhật `remainingMs`/`elapsedMs`; kit không tự chạy clock. `ensureCss()` thêm đúng một link; host nạp UI3 tokens/fonts/components trước. Props dữ liệu chính: Offer nhận payMin/payMax/minutes/xp; Daily nhận earned/cap; Till nhận value/cap/total/totalCap; Price nhận factor hoặc step và price; Relation nhận points/levels; Queue nhận wallet/buyPrice/rentPrice; Vehicle nhận condition/fuel/fuelMax/rangeKm và bands tùy chọn. Collection nhận img160/img96; Service nhận title/facts/limit/actionLabel.

## D1 conformance

| Component | D1 § | States done | Provisional? |
|---|---|---|---|
| RankBadge | §18 | default, small | Không |
| OfferCard | §1.2 | default, best, locked, full, expired | Không |
| RunningTaskCard | §1.3 | running, urgent | Không |
| QualityBadge | §1.4.2 | scoring, final, rank-up | Không |
| PayBreakdown | §1.4.4 | default, decay, cap | Không |
| DailyCapStrip | §1.1 | normal, near, full, u18, out-of-time | Không |
| TillWidget | §2.1 | empty, filling, full, collecting, error | Không |
| PriceBand | §2.2 | default, disabled | Không |
| RelationMeter | §12.1–12.2 | la, biet_mat, quen, than, tri_ky, flash, compact | Không |
| QueueCard | §3.3 | waiting, offered, expired | Không |
| VehicleCard | §4.1 | self, npc, idle, rented, broken, empty | Không |
| ServicePrompt | §13 | ready, blocked, busy | Không |
| EventToast | §14 | info, queued | Không |
| RouteStrip | §15.2 | waiting, riding, alighting | Không |
| CollectionTile | §6.2 | open, unseen, pending, region-locked | Không |
| WeekStrip | §10.1 | today, past, future | Không |
| EmptyState | §0.2 | empty | Không |
| LockedNote | §0.2 | locked | Không |
| SoloOnlyCard | §0.2 | solo | Không |
| SkeletonRows | §0.2 | loading, delayed | Không |
| ErrorChip | §0.2 | error | Không |
| ShiftTimer | — | running, urgent | Có |
| QualityMeter | — | default | Có |
| MiniGameFrame | — | running | Có |
| ProgressRing | D2 §5 (số đo) | normal, low | Có |
| DayRing | §1.5 (provisional theo task) | default | Có |

States có word hoặc shape, aria-label và nội dung HTML. Progressbar có min/max/now/valuetext; Event/Route status, lỗi alert; không có SVG text/tspan. Mỗi model có tối đa một primary. Expired Offer chỉ fade body 50%; `Đã hết` ở ngoài vùng fade. Ordinary cost dùng ink + mũi tên xuống (xoay arrow-up). Tiền/giờ, decimal, quality edges, cloned tables/levels, u18 và ca đêm đều có kiểm thử riêng.

## Design gaps for Claude Design

- In-shift job HUD, QualityMeter, ShiftTimer, MiniGameFrame: chưa có thiết kế D1; chỉ grey-box token và flag `provisional:true`. Needs-ring placement chưa nối HUD; ProgressRing dùng số đo D2 36/32 px, stroke 3, chữ HTML ngoài SVG. DayRing vẫn provisional theo task dù D1 §1.5 có mô tả 24 đoạn/140 px; night từ G0, peak từ row job, moon + danh sách nhãn HTML.
- D1 `rank-*` và D2 `tier-*` trùng khái niệm: dùng D1 ở kit này, chưa nhập D2 sprite. `wind: Gió`, `heat: Nắng nóng` là copy tạm được task chỉ định, chưa có nguồn D1; drizzle/fog/cold theo nhãn hiện có của game.
- Fallback glyph: job/tour/solo/empty = d1-app-viec-lam; page Sổ = d1-app-so-hai-phong; event = d1-event; cup/week = d1-cup; vehicle chưa có thumbnail = d1-app-doi-xe. Service eat/ride/repair/photo/fleet dùng counter/driver/wrench/photo-mission/app-doi-xe; lock dùng D1 lock. Caller có thể đưa Element D2 thay slot; không tạo glyph mới. Gallery dùng SVG D1 có sẵn làm ảnh fixture cho img96/img160, không giả nhận đó là ảnh D6.
- Kích thước: mọi card rộng 358 co theo parent 346; Service/Event/Route có max riêng 420/420/560 nhưng width 100%. WeekStrip 7×48 + 6×3 = 354 không vừa 346, nên 7 cột co đều. Ba CollectionTile 112 + khoảng cách tổng 22 cần 358; max-width 100% cho phép parent chia 108 px ở cột 346. Segment cuối RelationMeter giữ 60 px, phần còn lại co theo trọng số từ levels. Card/Toast giữ min-height danh nghĩa và tăng chiều cao khi nội dung, chip hoặc nút phải xuống dòng; không cắt nhãn để ép các kích thước 112/120/168/56 px. Cần Claude Design chốt lại chiều cao dày đặc ở cột hẹp.
- Chữ trên nền tinted: giữ tone ở glyph/bar/border/well, dùng ink cho chữ ở các cặp thiếu tương phản. RankBadge bậc thứ hai, địa điểm RunningTaskCard, các chip/group/offer và trạng thái alert làm theo quy tắc này; place của Offer trên card trắng vẫn teal. Pay gain trên card vẫn green, cost ink. Số route dùng on-accent (sáng ban ngày, tối ban đêm).

Bảng sau tính trực tiếp từ token; nền soft ban đêm composite trên card. Đây là toàn bộ ma trận cặp soft được task cảnh báo và ba route trắng ban đêm; gallery kiểm lại nền thực qua mọi ancestor.

| Theme | Chữ / nền D1 | Ratio D1 | Chữ kit | Ratio sau đổi |
|---|---|---:|---|---:|
| day | teal / accent-soft | 4.103 | ink | 13.406 |
| day | teal / teal-soft | 4.156 | ink | 13.580 |
| day | teal / green-soft | 4.238 | ink | 13.847 |
| day | teal / sun-soft | 4.307 | ink | 14.073 |
| day | green / accent-soft | 4.041 | ink | 13.406 |
| day | green / teal-soft | 4.093 | ink | 13.580 |
| day | green / green-soft | 4.174 | ink | 13.847 |
| day | green / sun-soft | 4.242 | ink | 14.073 |
| night | alert / accent-soft | 3.391 | ink | 9.613 |
| night | alert / teal-soft | 3.456 | ink | 9.798 |
| night | alert / green-soft | 3.482 | ink | 9.870 |
| night | alert / sun-soft | 3.344 | ink | 9.480 |
| night | white / teal | 1.805 | on-accent | 10.266 |
| night | white / accent | 1.781 | on-accent | 10.406 |
| night | white / green | 1.863 | on-accent | 9.947 |

## Khác biệt giữa nguồn thiết kế và task

- D1 binding theo quyết định #28 được ưu tiên. Không mở preview.html. BUILD_PLAN không có trong input G14 hoặc cây repo, nên không khẳng định đã đối chiếu một bản không được cung cấp.
- D1 có ví dụ lương/trần/u18 và mô tả 19 nghề; task/G0 có 21 nghề, quality/modifier/u18/priceBand từ bảng. Kit nhận số đã tính, không chép công thức range lương hay số luật từ D1. XP vẫn hiển thị khi chạm trần tiền theo hợp đồng G0.
- D1 §18 không liệt kê hết RunningTaskCard, PayBreakdown, DailyCapStrip và shared states; task bổ sung chúng, đã dựng theo phần D1 tương ứng.
- D1 rank words lấy từ ranks.json theo yêu cầu task; relationship words lấy D1 theo id levels do caller truyền. DayRing không chép cửa sổ ca đêm trong câu mô tả D1.
- D2 §3 tile 40/56 khác well 44 của D1 Offer: giữ anatomy 44 D1, áp dụng tint/night outline từ D2. D2 §4 dùng `???` cho unseen; D1 yêu cầu `Chưa mở` và zone hint, kit theo D1. D2 lock badge không thay D1 lock + câu mở khóa. Literal glow D2 đổi thành var(--glow-accent), solid/low-tier dùng ring accent 2 px; nút disabled không có glow/ring hoạt động.
- Chữ trắng route và các chữ tone trên soft được thay bằng token đúng như task Contrast Fact, không tạo màu mới. Các chiều cao danh nghĩa được phép nở để đáp ứng nhãn/touch ở cột hẹp như nêu trên; đây là điểm cần Design rà lại.
- D1 in-world HUD không nằm trong gói này; giữ provisional, không suy diễn thiết kế. Shared SheetHeader/TabBar/ListRow của UI3 thuộc host, không dựng bản sao shell.

## D1 ingestion — SHA256

41 icon + 6 marker + SPEC giữ nguyên byte; 47 symbol sorted by id, body verbatim và root presentation chuyển lên symbol. PROVENANCE 4 dòng, source Claude Design D1 / 2026-11-05 / self-made / no visual edits by G14. Sprite sha256: `8c9edc15736701dc2f0489640a71256e161c1a13218d880d831f9e5ca713fc92`.

`cd /work/attach/G14-in/D1 && sha256sum -c ../SHA256SUMS`:

```text
icons/app-album.svg: OK
icons/app-cua-hang.svg: OK
icons/app-danh-tieng.svg: OK
icons/app-doi-xe.svg: OK
icons/app-nguoi-quen.svg: OK
icons/app-so-hai-phong.svg: OK
icons/app-viec-lam.svg: OK
icons/app-xuat-than.svg: OK
icons/board.svg: OK
icons/bus.svg: OK
icons/condition.svg: OK
icons/counter.svg: OK
icons/cup.svg: OK
icons/decor.svg: OK
icons/driver.svg: OK
icons/event.svg: OK
icons/ferry.svg: OK
icons/fuel.svg: OK
icons/gift.svg: OK
icons/gio-pho.svg: OK
icons/home-pin.svg: OK
icons/lock.svg: OK
icons/lot-cart.svg: OK
icons/lot-front.svg: OK
icons/lot-stall.svg: OK
icons/mail-warning.svg: OK
icons/photo-mission.svg: OK
icons/price.svg: OK
icons/queue.svg: OK
icons/rank-chu.svg: OK
icons/rank-hoc-viec.svg: OK
icons/rank-tho-ca.svg: OK
icons/rank-tho.svg: OK
icons/relation.svg: OK
icons/seat.svg: OK
icons/staff.svg: OK
icons/tap.svg: OK
icons/till.svg: OK
icons/vending.svg: OK
icons/vote.svg: OK
icons/wrench.svg: OK
markers/marker-circle.svg: OK
markers/marker-diamond.svg: OK
markers/marker-house.svg: OK
markers/marker-pin.svg: OK
markers/marker-ring-dashed.svg: OK
markers/marker-square.svg: OK
SPEC.md: OK
```

Đường dẫn đã đổi trong `/work/evidence/g14/sha256_repo.txt`; `sha256sum -c /work/evidence/g14/sha256_repo.txt` từ root:

```text
assets/v2/D1/icons/app-album.svg: OK
assets/v2/D1/icons/app-cua-hang.svg: OK
assets/v2/D1/icons/app-danh-tieng.svg: OK
assets/v2/D1/icons/app-doi-xe.svg: OK
assets/v2/D1/icons/app-nguoi-quen.svg: OK
assets/v2/D1/icons/app-so-hai-phong.svg: OK
assets/v2/D1/icons/app-viec-lam.svg: OK
assets/v2/D1/icons/app-xuat-than.svg: OK
assets/v2/D1/icons/board.svg: OK
assets/v2/D1/icons/bus.svg: OK
assets/v2/D1/icons/condition.svg: OK
assets/v2/D1/icons/counter.svg: OK
assets/v2/D1/icons/cup.svg: OK
assets/v2/D1/icons/decor.svg: OK
assets/v2/D1/icons/driver.svg: OK
assets/v2/D1/icons/event.svg: OK
assets/v2/D1/icons/ferry.svg: OK
assets/v2/D1/icons/fuel.svg: OK
assets/v2/D1/icons/gift.svg: OK
assets/v2/D1/icons/gio-pho.svg: OK
assets/v2/D1/icons/home-pin.svg: OK
assets/v2/D1/icons/lock.svg: OK
assets/v2/D1/icons/lot-cart.svg: OK
assets/v2/D1/icons/lot-front.svg: OK
assets/v2/D1/icons/lot-stall.svg: OK
assets/v2/D1/icons/mail-warning.svg: OK
assets/v2/D1/icons/photo-mission.svg: OK
assets/v2/D1/icons/price.svg: OK
assets/v2/D1/icons/queue.svg: OK
assets/v2/D1/icons/rank-chu.svg: OK
assets/v2/D1/icons/rank-hoc-viec.svg: OK
assets/v2/D1/icons/rank-tho-ca.svg: OK
assets/v2/D1/icons/rank-tho.svg: OK
assets/v2/D1/icons/relation.svg: OK
assets/v2/D1/icons/seat.svg: OK
assets/v2/D1/icons/staff.svg: OK
assets/v2/D1/icons/tap.svg: OK
assets/v2/D1/icons/till.svg: OK
assets/v2/D1/icons/vending.svg: OK
assets/v2/D1/icons/vote.svg: OK
assets/v2/D1/icons/wrench.svg: OK
assets/v2/D1/markers/marker-circle.svg: OK
assets/v2/D1/markers/marker-diamond.svg: OK
assets/v2/D1/markers/marker-house.svg: OK
assets/v2/D1/markers/marker-pin.svg: OK
assets/v2/D1/markers/marker-ring-dashed.svg: OK
assets/v2/D1/markers/marker-square.svg: OK
docs/v2/design/D1/SPEC.md: OK
```

## Test mới thất bại trên base

Đã copy từng **tệp test thật** sang worktree base, chạy node --test, lưu log rồi xóa bản copy; không thêm implementation vào base. Cả ba exit 1 do module thiếu:

```text
g14_format.test.mjs — exit 1
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/ui/v2kit.js' imported from /work/base/tests/v2/g14_format.test.mjs
  code: 'ERR_MODULE_NOT_FOUND',
g14_models.test.mjs — exit 1
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/ui/v2kit.js' imported from /work/base/tests/v2/g14_models.test.mjs
  code: 'ERR_MODULE_NOT_FOUND',
g14_static.test.mjs — exit 1
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/ui/v2kit.js' imported from /work/base/tests/v2/g14_static.test.mjs
  code: 'ERR_MODULE_NOT_FOUND',
```

## Gallery và kiểm tra cuối

Lệnh: `node tests/v2/g14_gallery.mjs --out /work/evidence/g14`.
3 lượt, mỗi lượt đúng một browser; không có Chromium song song với suite. Lượt đầu báo pass nhưng xem ảnh phát hiện bar bị `u3-progress {flex:1;max-width:120px}` làm co về 0 trong column; đã sửa ở selector ghép `.u3-progress.v2k-bar` và nâng probe để kiểm mọi progressbar trước khi bỏ qua phần tử zero-size, đo cả độ rộng fill. Nhãn trạng thái lặp được bỏ, chữ state vẫn có trong nội dung/aria. Lượt 3 thêm kiểm kích thước RankBadge 24/32 và RelationMeter compact qua prop (không cần state riêng); cả hai đạt. Biến thể dữ liệu malformed được kiểm Node riêng trước lượt 3. Lượt cuối exit 0:

```json
{
  "checks": {
    "labels": 6134,
    "contrast": 5861,
    "targets": 928,
    "spacing": 1097,
    "progressbars": 390,
    "states": 1066,
    "spriteUses": 1427
  },
  "pass": true
}
```

9 cấu hình: 390×844 và 1280×800 (đồng thời F-PC 390/cột 358 và F-PCW 740/hai cột 346), mỗi frame × day/night × blur/solid; thêm reduced-motion/TIER 1. 0 failure, 0 pageerror, 0 HTTP/request error. 360×780/cột 328 chỉ report: 0 failure. Mỗi font Be Vietnam Pro/Baloo 2/Saira Condensed trả 1 face khi load chữ `ệ`. Kiểm instant collect, update giữ listener, glyph không hợp lệ, slot Element, textContent không thành HTML, invalid render và thumbnail96 đều đạt. Blur bị tắt trên solid; không SVG text; targets≥44 và khoảng cách≥8; expired word không bị miễn contrast.

PNG cuối (10):

- `/work/evidence/g14/gallery-390-day-blur.png`
- `/work/evidence/g14/gallery-390-day-solid.png`
- `/work/evidence/g14/gallery-390-night-blur.png`
- `/work/evidence/g14/gallery-390-night-solid.png`
- `/work/evidence/g14/gallery-1280-day-blur.png`
- `/work/evidence/g14/gallery-1280-day-solid.png`
- `/work/evidence/g14/gallery-1280-night-blur.png`
- `/work/evidence/g14/gallery-1280-night-solid.png`
- `/work/evidence/g14/gallery-gray-day.png`
- `/work/evidence/g14/gallery-gray-night.png`

Hai contact sheet `inspect-day.png` / `inspect-night.png` cắt từ PNG để xem kỹ, tổng 12 PNG; không có ảnh mới trong repo. JSON/raw log/scripts nằm `/work/evidence/g14/`, dưới 30 MB. Không có kết luận FPS/GPU/perf.

## Suite results

- `node --test tests/v2/g14_*.test.mjs`: 124/124 đạt.
- `node --test tests/v2/*.test.mjs`: base 76/76, final 200/200; không thay kết quả của test nền theo tên. Formatter names được làm duy nhất để đối chiếu không nhập nhằng các input NaN/null/Infinity.
- `node tools/ci_brand_grep.mjs`: base/final cùng exit 1, log giống byte; 1 hit đã có ở js/gfx/bench.js:44 và cùng danh sách encoded literal cũ. Kit JS/CSS/sprite/mọi KIT_COPY string: 0 hit; lexer kết thúc code; signLikeLiterals/signCallLiterals đều [] trên JS shipped.
- Full client command giữ nguyên: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`. Lệnh nền Step 0 ban đầu không sống qua vòng đời shell (log rỗng); chạy lại bằng session bền vững lúc 14:40 UTC, hoàn tất trước gallery. Vì vậy mốc Step 0 ≤15 phút đã không đạt; không che giấu bằng một log suite không hoàn tất. Checkpoint có tài sản + nhóm A/B + draft report đã commit trước phút 130.
- Base có hai test đã báo fail nhưng giữ handle: ld_queue_frontage và ld_queue_server. Chỉ kết thúc tiến trình con của **test đã fail và idle**, không sửa test/repo, để parent tiếp tục. Watchdog ngoài repo áp dụng cùng cách cho final, log đầy đủ ở base_hang.txt và *_interventions.jsonl. Đây là lỗi kế thừa kèm hang, không được tính thành pass. Lệnh exact không tự kết thúc trên base nếu không có biện pháp này.
- Lượt client trước sửa bar: 1810 tests, 1704 pass, 86 fail, 19 skip, 1 todo; base cùng số và tên, 0 new failure. Sau gallery cuối, đã khởi động lại toàn suite lúc 15:53 UTC (trước phút 230); kết quả bên dưới là lượt cuối.

```json
{
  "base": {
    "tests": "1810",
    "suites": "0",
    "pass": "1704",
    "fail": "86",
    "cancelled": "0",
    "skipped": "19",
    "todo": "1",
    "duration_ms": "1895141.275594"
  },
  "final": {
    "tests": "1810",
    "suites": "0",
    "pass": "1704",
    "fail": "86",
    "cancelled": "0",
    "skipped": "19",
    "todo": "1",
    "duration_ms": "688638.652276"
  },
  "changed": [],
  "newFailures": []
}
```

Lỗi kế thừa theo tên (86, giữ nguyên):

- all 32 clothing GLBs: budgets, no identity meshes/maps, all clips, five poses and 12 CPU depth orbits
- same input gives identical GLB bytes in both tiers and supplied repaints are the texture source
- pending outfit keeps body/mixer/hold, rapid selection is atomic, and 404 uses old actor
- invalid outfit leaves the previously visible actor intact
- both shared body profiles preserve every N1 geometry/skin/clip accessor and adds no second lossy image encode
- Design repaints encode once; A12F trung_thu changes only forearms and preserves all hem accents
- two actors share outfit resources, retain independent bones and release only after the last wearer
- rig B reserves a resolved outfit before rig A releases during its base await
- failed base acquire releases its reservation without disposing the remaining wearer
- bare lite keeps legacy body; wearing and removing clothes swaps surfaces on the live rig
- partial lite publication falls back atomically when its shared body has not arrived
- a reordered garment joint palette binds by name, as required after host gltfpack
- CPU visibility gate detects an accidentally restored covered body
- the same selected outfit can be retried after a failed attachment
- whole worn actor stays below 64 MiB at TIER 2, including retained base buffers and grip textures
- assets/art/cde/D_portrait_binh_giao.webp
- assets/art/cde/D_portrait_hien_lai.webp
- assets/art/cde/D_portrait_loc_ho.webp
- assets/art/cde/D_portrait_mai_nhac.webp
- assets/art/cde/D_portrait_man_ga.webp
- assets/art/cde/D_portrait_nghiem_buu.webp
- assets/art/cde/D_portrait_phuc_anh.webp
- assets/art/cde/D_portrait_sau_bien3.webp
- assets/art/cde/D_portrait_thao_hoa.webp
- assets/art/cde/D_portrait_truc_so.webp
- assets/art/cde/D_portrait_yen_tra.webp
- assets/brand/ui3-out/entry-female.webp
- assets/brand/ui3-out/entry-male.webp
- assets/brand/ui3-out/hero-day.webp
- assets/brand/ui3-out/hero-night.webp
- assets/brand/ui3-out/wall-day.webp
- assets/brand/ui3-out/wall-night.webp
- assets/uikit/art/C_map_station-128.png
- assets/uikit/art/C_map_station-128.webp
- assets/uikit/art/C_map_station-256.png
- assets/uikit/art/C_map_station-256.webp
- assets/uikit/art/C_map_station-64.png
- assets/uikit/art/C_map_station-64.webp
- assets/uikit/art/achievement-128.png
- assets/uikit/art/achievement-128.webp
- assets/uikit/art/achievement-256.png
- assets/uikit/art/achievement-256.webp
- assets/uikit/art/achievement-64.png
- assets/uikit/art/achievement-64.webp
- assets/uikit/art/club-flag-128.png
- assets/uikit/art/club-flag-128.webp
- assets/uikit/art/club-flag-256.png
- assets/uikit/art/club-flag-256.webp
- assets/uikit/art/club-flag-64.png
- assets/uikit/art/club-flag-64.webp
- assets/uikit/art/club-frame-128.png
- assets/uikit/art/club-frame-128.webp
- assets/uikit/art/club-frame-256.png
- assets/uikit/art/club-frame-256.webp
- assets/uikit/art/club-frame-64.png
- assets/uikit/art/club-frame-64.webp
- assets/uikit/art/club-shirt-128.png
- assets/uikit/art/club-shirt-128.webp
- assets/uikit/art/club-shirt-256.png
- assets/uikit/art/club-shirt-256.webp
- assets/uikit/art/club-shirt-64.png
- assets/uikit/art/club-shirt-64.webp
- assets/uikit/art/map-club-128.webp
- assets/uikit/art/map-club-256.webp
- assets/uikit/art/map-club-64.webp
- assets/uikit/art/title-badge-128.png
- assets/uikit/art/title-badge-128.webp
- assets/uikit/art/title-badge-256.png
- assets/uikit/art/title-badge-256.webp
- assets/uikit/art/title-badge-64.png
- assets/uikit/art/title-badge-64.webp
- A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds
- A13F: desktop and phone each fit 2,400,000 bytes; on-disk total is informational
- A13: deterministic encodes use pinned originals and reject untrusted source bytes
- full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times
- full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times
- lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times
- lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times
- tests/act1_chess_look.test.mjs
- rendered guest reminder waits for its trigger and respects snooze
- tests/j5_fidelity.test.mjs
- first page code transfer delta stays under 10 KiB and art references have provenance
- mandatory content has no frontage requirement, and all leased fronts leave story/jobs/party APIs usable
- disposable capacity 2: burst and two tabs preserve cap, reconnect preserves session and durable balance/progress
- rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice
- save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock

Không chạy server suite riêng: không thay server file. tools/diag.mjs và tools/waterbfs.mjs không áp dụng vì không đổi file được game tải; kiểm isolation dưới đây là bằng chứng.

## Isolation

Cùng lệnh trên base/final:

```sh
git grep -n -E "v2kit|css/v2/kit|assets/v2/D1" -- . ':!js/ui/v2kit.js' ':!js/ui/v2kit' ':!tests/v2/g14_*' ':!docs/G14_REPORT.md' ':!docs/v2/design/D1' ':!KNOWLEDGE.md'
```

```text
/work/base: (no output), exit 1
/work/repo: (no output), exit 1
```

`git diff --name-status noibo` (tag root archive):

```text
M	KNOWLEDGE.md
A	assets/v2/D1/icons.svg
A	assets/v2/D1/icons/app-album.svg
A	assets/v2/D1/icons/app-cua-hang.svg
A	assets/v2/D1/icons/app-danh-tieng.svg
A	assets/v2/D1/icons/app-doi-xe.svg
A	assets/v2/D1/icons/app-nguoi-quen.svg
A	assets/v2/D1/icons/app-so-hai-phong.svg
A	assets/v2/D1/icons/app-viec-lam.svg
A	assets/v2/D1/icons/app-xuat-than.svg
A	assets/v2/D1/icons/board.svg
A	assets/v2/D1/icons/bus.svg
A	assets/v2/D1/icons/condition.svg
A	assets/v2/D1/icons/counter.svg
A	assets/v2/D1/icons/cup.svg
A	assets/v2/D1/icons/decor.svg
A	assets/v2/D1/icons/driver.svg
A	assets/v2/D1/icons/event.svg
A	assets/v2/D1/icons/ferry.svg
A	assets/v2/D1/icons/fuel.svg
A	assets/v2/D1/icons/gift.svg
A	assets/v2/D1/icons/gio-pho.svg
A	assets/v2/D1/icons/home-pin.svg
A	assets/v2/D1/icons/lock.svg
A	assets/v2/D1/icons/lot-cart.svg
A	assets/v2/D1/icons/lot-front.svg
A	assets/v2/D1/icons/lot-stall.svg
A	assets/v2/D1/icons/mail-warning.svg
A	assets/v2/D1/icons/photo-mission.svg
A	assets/v2/D1/icons/price.svg
A	assets/v2/D1/icons/queue.svg
A	assets/v2/D1/icons/rank-chu.svg
A	assets/v2/D1/icons/rank-hoc-viec.svg
A	assets/v2/D1/icons/rank-tho-ca.svg
A	assets/v2/D1/icons/rank-tho.svg
A	assets/v2/D1/icons/relation.svg
A	assets/v2/D1/icons/seat.svg
A	assets/v2/D1/icons/staff.svg
A	assets/v2/D1/icons/tap.svg
A	assets/v2/D1/icons/till.svg
A	assets/v2/D1/icons/vending.svg
A	assets/v2/D1/icons/vote.svg
A	assets/v2/D1/icons/wrench.svg
A	assets/v2/D1/markers/marker-circle.svg
A	assets/v2/D1/markers/marker-diamond.svg
A	assets/v2/D1/markers/marker-house.svg
A	assets/v2/D1/markers/marker-pin.svg
A	assets/v2/D1/markers/marker-ring-dashed.svg
A	assets/v2/D1/markers/marker-square.svg
A	css/v2/kit.css
A	docs/G14_REPORT.md
A	docs/v2/design/D1/PROVENANCE.md
A	docs/v2/design/D1/SPEC.md
A	js/ui/v2kit.js
A	tests/v2/g14_format.test.mjs
A	tests/v2/g14_gallery.mjs
A	tests/v2/g14_models.test.mjs
A	tests/v2/g14_static.test.mjs
```

KNOWLEDGE.md giữ nguyên toàn bộ prefix base; chỉ append `## G14 (2026-11-05)`. Không đổi G0, UI3, manifest, live entry, npm/lockfiles hay symlink trong patch. Không push/deploy; không sub-agent. Các commit đều có Co-Authored-By được yêu cầu, không amend/squash/rewrite.

## Left for later

I1 thay grey-box apps bằng kit và đưa `assets/v2/D1/**` + `css/v2/kit.css` vào pages manifest/hợp đồng build (JS/CSS glob hiện đã bao gồm kit nhưng sprite chưa ship; docs bị deny). D2 sprite ingestion, caller glyphs/ảnh D4/D6/D7 thật, danh sách >40 hàng virtualised ở TIER ≤1, thiết kế job HUD thật và placement needs rings. Không phải thiếu import game cần sửa trong G14: tính độc lập là chủ đích được nghiệm thu.

STATUS: GO
