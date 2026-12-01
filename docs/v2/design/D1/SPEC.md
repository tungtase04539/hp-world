# D1 — UX + screens (gameplay v2) · spec sheet

Package D1 (Claude Design, owner decision #28). Source: `GDD.md` (approved), `BUILD_PLAN.md` §3 D1 row, design system `design/SPEC.md` + `design/v3/ds/` (tokens, components). Date 2026-11-05.
Consumers: G14 (UI kit v2), G2 (jobs4 app), G7 (house), G8 (shop4 + queue), G9 (fleet), G11 (service prompts), G12 (npc_contacts), G15 (bus/ferry, events, map layers), G16 (Sổ, album, photo overlay), G17 (cups, rep), G18 (origin picker), G1 (Giờ phố row).
Provenance: everything here is self-made. No real brand names or logos. Place names are real and kept. No emoji. Vietnamese text is never placed in SVG `<text>`; every label is HTML/CSS.

Files in this package:
- `SPEC.md`: this sheet.
- `assets/icons/*.svg`: 41 glyphs, 24 grid, 1.75 stroke, round caps/joins, `currentColor`.
- `assets/markers/*.svg`: 6 map-marker shapes, 32 grid, fill `currentColor` + 2 px white rim.
- `assets/preview.html`: icon board (day/night toggle). `assets/gen_icons.mjs` regenerates every SVG and the board.
- `BACKLOG_IMAGES.md`: illustration prompts (none generated in this session).

Out of this package (owned by another D1 slice or D2): needs rings, the in-shift job HUD (rank + quality meter + timer), the 12 street-event glyphs, transit glyphs beyond the provisional `bus`/`ferry` here, and dish/fish/kite/rare-item icons. Where a screen needs one of them, this sheet names the slot (`{D2:event.<id>}`) and gives its size.

---

## 0. Global rules (apply to every screen below)

### 0.1 Frames

| Frame id | Where | Size (CSS px) | Content grid |
|---|---|---|---|
| `F-PC` | PC, phone device floating at right | 390 × 844, `radius-device` 44, right 24 px, vertically centred, `shadow-2`, `z-phone` | 1 column, 358 wide, side padding 16 |
| `F-PCW` | PC wide panel (management apps, viewport width ≥ 1280 and height ≥ 760) | 740 × min(844, vh − 48), `radius-panel` 28, right 24, no bezel | 2 columns of 346, gap 16, padding 16 |
| `F-TP` | Touch portrait, tray (existing `tray-state.js`) | width = viewport; detents Liếc 35 % / Nửa 55 % / Đầy = h − safe-top | 1 column, padding `max(16, safe-left/right)` |
| `F-TL` | Touch landscape, tray from right | Hẹp = min(56 % w, 480); Rộng = min(72 % w, 740) | Hẹp 1 column; Rộng 2 columns when tray width ≥ 680 (gap 16) |
| `F-TAB` | Tablet (short side ≥ 600) | same as `F-PC` panel | as `F-PC` |

Reference phone for all measurements: 390 × 844 (content 358). PC wide falls back to `F-PC` when the viewport is smaller.

Default opening detent per app (extends `MOVING_PHONE_APPS`):

| App id (G0) | Grid label | Touch portrait | Touch landscape | PC |
|---|---|---|---|---|
| `jobs4` | Việc làm | Nửa (Đầy for the result screen) | Hẹp | `F-PC` |
| `shop4` | Cửa hàng | Đầy | Rộng | `F-PCW` |
| `fleet` | Đội xe | Đầy | Rộng | `F-PCW` |
| `house` | Nhà | Đầy | Rộng | `F-PCW` |
| `so` | Sổ Hải Phòng | Đầy | Rộng | `F-PCW` |
| `album` | Album | Đầy | Rộng | `F-PCW` |
| `rep` | Danh tiếng | Đầy | Rộng | `F-PC` |
| `npc_contacts` | Người quen | Nửa | Hẹp | `F-PC` |
| `origin` | (not on grid; modal) | full-screen modal | full-screen modal | dialog 920 × 640 |

Add `jobs4` and `npc_contacts` to `MOVING_PHONE_APPS` (they are used while walking). Only Đầy/Rộng blocks movement (existing rule).

### 0.2 Shared anatomy
- Header: existing `SheetHeader` (44 px; `Lùi` left, title centred Baloo 2 800 22/28, right slot). Top-level right slot = `Cất điện thoại` (chevron-down), or a `sun-soft` value capsule (money) where named.
- Tabs: existing `TabBar` (52 px track, 44 px segments, max 4 tabs), 12 px under the header.
- Section heading: `title` 20/26 Baloo 2 700, 24 px above, 8 px below.
- Cards: `card` (solid) inside app bodies; `glass` only for things floating over the world. Card radius 20, padding 16, gap between cards 12.
- List rows: existing `ListRow` 68 px.
- Buttons: existing `Button` (hero 56 / frequent 48 / compact 44). One primary per view.
- Chips: existing `Chip` (32 / 24 small).
- Money: Saira Condensed 700, tabular, dot thousands, space + `đ`: `128.500 đ`. Signed changes: `+38.000 đ` in `green` with an up-arrow glyph; `−15.000 đ` in `ink` with a down-arrow glyph (never red for an ordinary cost; `alert` only for "not enough").
- Time words, always explicit about which clock:
  - game clock: `14:05` plus the word `giờ phố` the first time on a screen (`Mở 06:00–14:00 giờ phố`);
  - real time: `ngày thật`, `giờ thật`, `phút thật` (`Còn 2 ngày 14 giờ thật`).
  - Never print bare "ngày" for a lot/queue/absence rule — those are real days.
- Numbers with decimals use a comma: `1,18`, `+15 %` (space before `%`).
- Locked thing: `lock` glyph + one sentence saying what opens it (`Cần bậc Chủ ở một nghề Vận tải.`) + optional quiet button `Xem cách mở`. Never grey-out without words.
- Solo-only state for online features (Danh tiếng, Hội cups, services, queue): empty-state card, `teal-soft` well with the app glyph 32 px, title `Chơi cùng bạn bè ở bản online`, body `Bảng này chỉ có khi chơi trực tuyến. Tiến độ của bạn ở bản này vẫn được giữ trên máy.`
- Empty states: 120 px tall card, 40 px glyph in a 64 px `fill-quiet` circle, one title line, one body line, at most one button.
- Loading: skeleton rows (`fill-quiet` bars 12 px tall, radius 6), never spinners longer than 400 ms without words; after 3 s show `Đang tải…`.
- Error: `Chip` error tone or `Toast` error with `Thử lại`.
- Colour-vision rule (F1 tokens): every state has a word or a shape. Rank = shield + chevron count; relationship = segment count + level word; lot type = glyph; route = number in a capsule; map markers = shape + glyph (see §16).
- Motion: as `design/SPEC.md` §8. Till "Thu két" coin count-up ≤ 600 ms; reduced motion: instant.
- TIER: TIER ≤ 1 and LITE = `glass-solid`, no blur, no glow (`glow-accent` becomes a 2 px `accent` ring), album/Sổ thumbnails 96 px instead of 160 px, lists over 40 rows virtualised (row height fixed 68), no count-up animation.

### 0.3 Phone home grid v2 (replaces the 4 × 3 grid)
One launcher per app (existing tray rule). Grid 4 columns × 5 rows, tile `AppIcon` 48 px + label 13/16, column pitch 358/4 = 89.5, row pitch 84. Order (left → right, top → bottom):

| Row | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| 1 | Bản đồ (teal) | **Việc làm** (accent) `app-viec-lam` | Nhiệm vụ (accent) | Tin nhắn (green) |
| 2 | Bạn bè (sun) | **Người quen** (green) `app-nguoi-quen` | Ví & mua sắm (sun) | **Cửa hàng** (accent) `app-cua-hang` |
| 3 | **Đội xe** (teal) `app-doi-xe` | Nhà (accent) | **Sổ Hải Phòng** (accent) `app-so-hai-phong` | Máy ảnh (teal) |
| 4 | **Album** (teal) `app-album` | Thiên phú (teal) | Hội (green) | **Danh tiếng** (sun) `app-danh-tieng` |
| 5 | Hoạt động (green) | Cài đặt (quiet) | Cẩm nang (quiet) | — |

Renames (copy only): "Ví & cửa hàng" → **"Ví & mua sắm"** (it buys items; "Cửa hàng" now means the player's own business). "Sổ tem" → **"Sổ Hải Phòng"** (G16 migration). "Quán" launcher is removed; its cart moves into Cửa hàng (G8 migration).
Bento hero (existing) gains v2 sources, priority order: active job task → front offer waiting → till full → chapter goal. Copy:
- `Đang làm · Bốc xếp` / `Còn 03:20` / button `Tiếp tục`
- `Có mặt tiền chờ bạn` / `Phố cổ Hoàng Văn Thụ · còn 2 ngày thật` / button `Xem lời mời`
- `Két đầy` / `120.000 đ · Bánh đa cua` / button `Thu két`

---

## 1. Việc làm (`jobs4`)

Purpose: see offers, accept, track the running task, see the result and daily limits.
Tabs: `Việc gần đây` · `Nghề của tôi` · `Hôm nay`.

### 1.1 Header strip (all tabs), under the TabBar
Height 56, `card`, radius 20, padding 12 16, two lines:
- Line 1 (label 13/16 `ink-2`): `Tiền ca hôm nay`
- Line 2: progress bar 8 px (`green` fill on `fill-quiet`, `role="progressbar"`) + right value `820.000 / 1.500.000 đ` (Saira 16).
- When ≥ 90 %: bar `sun`, chip `Sắp chạm trần ngày`. At 100 %: chip error tone `Đã đủ trần hôm nay · vẫn được kinh nghiệm` (only if G0 keeps XP after cap; else `· mai làm tiếp nhé`).
- Under-18 accounts add a third line (body-s): `Còn 34 phút chơi hôm nay` + `sun` chip `Kinh nghiệm ×1,5 · còn 12 phút` while `u18Boost` is active. Never mention money in the boost.

### 1.2 Tab "Việc gần đây" — offer list
Sort: nearest first; filter chips row (horizontal scroll, 32 px chips, gap 8): `Tất cả` · `Cảng` · `Ẩm thực` · `Vận tải` · `Dịch vụ` · `Việc nhóm`.

Offer card (`OfferCard`, new G14 component), 358 × 132 (auto when wrapping), `card`, radius 20, padding 16:

| Slot | Position / size | Content |
|---|---|---|
| Job glyph | 44 px well, radius 16, top-left; glyph `{D2:job.<id>}` 24 px | group family colour (Cảng teal, Ẩm thực accent, Vận tải sun-ink, Dịch vụ green) |
| Title | right of well, 16/22 600 | `Bốc xếp · Bãi 3` |
| Rank chip | after title, small 24 | rank glyph 16 + `Học việc` / `Thợ` / `Thợ cả` / `Chủ` |
| Line 2 | 13/18 `ink-2` | place in `teal` + distance: `Cảng Hoàng Diệu · 240 m` |
| Facts row | 3 data cells, Saira 16, label 12 under | `~6 phút thật` · `≈ 21.000–33.000 đ` · `+15 KN` |
| Modifier chips | small chips, wrap | `Ca đêm +15 %` · `Mưa +20 %` · `Giờ đông +10 %`; if the sum is capped show `Tối đa +35 %` |
| Group slot (if group) | chip `teal-soft` + queue glyph | `Việc nhóm · 2/4 người` |
| Action | right-bottom, compact 44 | `Nhận việc` (secondary) — the nearest valid offer gets primary |
| Expiry | top-right micro | `hết lúc 15:00 giờ phố` |

Pay range rule: `rate(rank) × stdMinutes/60 × [0,8 … 1,25] × (1 + modifiers)`; show rounded to 1.000 đ. Never show quality in the range as stars.
States: locked (rank too low) → card `fill-quiet`, action replaced by `lock` + `Cần bậc Thợ`; group full → `Đã đủ người`; under-18 out of time → all actions disabled, banner `Hôm nay bạn đã chơi đủ 60 phút. Hẹn mai nhé.`
Empty: `Chưa có việc quanh đây` / `Thử ra Cảng Hoàng Diệu hoặc Chợ Sắt, hoặc chờ một chút.` / button `Mở bản đồ việc` (opens map with Việc làm layer).

Accept → confirm sheet only for group tasks or night shift: title `Nhận ca tàu?`, rows `Vai của bạn: Lái cẩu`, `Cùng: 2 người chơi + 1 NPC`, `Thưởng nhóm: +15 % tiền (trong trần ngày)`; buttons `Nhận` (primary) / `Để sau`.

### 1.3 Running task card (top of Việc gần đây, and bento hero)
`accent-soft` card, 358 × 112: eyebrow `Đang làm`, title `Giao hàng · 3/5 điểm`, line `Điểm tiếp: 12 Điện Biên Phủ · 180 m` (teal), timer Saira 20 `03:20` labelled `còn lại`, buttons `Chỉ đường` (primary) + `Bỏ ca` (quiet → confirm `Bỏ ca này? Không mất tiền, nhưng không được trả ca.`).
The in-world mini-game HUD is D5 + the job-HUD slice; this card is the phone mirror only.

### 1.4 Result screen (after submit; Đầy on touch)
Layout top → bottom, 1 column (PC 358):
1. Stamp header 120: job glyph 40, `display-l` `Xong ca!`, sub `Bốc xếp · Học việc`.
2. Quality badge 72 × 72 circle, `sun` ring, number Saira 28 `1,18`, word below 16/22 700: bands `< 0,90 Tạm được` · `0,90–1,04 Ổn` · `1,05–1,14 Khéo` · `≥ 1,15 Rất khéo`. Shown as "Đang chấm…" (skeleton ring) until the server answer arrives; if the server's quality differs, the server number wins silently.
3. "Vì sao" list (max 3 rows, 44 each, check or minus glyph + words): `Chồng hàng thẳng` [đạt], `Không rơi kiện` [đạt], `Hơi chậm ở kiện 4` [chưa tốt]. Text comes from the plugin `score()` flags.
4. Pay breakdown card (rows 32, label left `ink-2`, value right Saira):
   - `Mức giờ Học việc` `195.000 đ/giờ`
   - `Thời gian chuẩn` `6 phút`
   - `Chất lượng` `× 1,18`
   - `Ca đêm` `+15 %`
   - divider
   - `Nhận` `+26.000 đ` (Saira 22 `green`)
   - `Kinh nghiệm nghề` `+18 KN` and talent line `+12 KN thiên phú` when present.
   - If decay applied: row `Làm Bốc xếp hơn 150 phút hôm nay` `× 0,7` with info glyph.
   - If the shift starts at or above the daily cap: row `Đã chạm trần ngày` `× 0,5` and chip `Từ ca này nhận 50 %`; a shift starting below the cap is paid in full.
5. Rank progress: rank glyph + `Học việc → Thợ`, bar 8 px, `112 / 400 KN`.
6. Buttons: `Nhận việc tiếp` (primary 56) · `Về bản đồ` (secondary 48).
Rank-up variant: extra stamp card before 4, `sun-soft`, rank glyph 48, `Lên bậc Thợ!`, list of what opens (from GDD §4 column "Bậc mở gì"), 600 ms stamp thud.

### 1.5 Tab "Nghề của tôi"
List of 19 jobs grouped by the 4 groups (section heading per group). Row 68: job glyph well, title `Lái cẩu container`, detail `Thợ · cấp 5 · 1.240 / 2.100 KN`, mini bar 6 px, trailing rank chip. Origin bonus row: chip `+10 % KN · Xuất thân Thợ cảng · còn 6 giờ chơi`.
Tap → job detail: header `Lái cẩu container`; card "Bậc" with 4 rank steps vertical (glyph, name, `cấp 1–3` …, what opens, state `Đã qua`/`Đang ở`/`Chưa tới`); card "Giờ đắt khách" (24-segment ring of the game day, 140 px, peak hours `sun`, night 22–06 marked with moon tick + label list under it, never colour only); card "Thời tiết hợp" chips; card "Tháng này" (best quality, shifts count). Button `Tìm việc nghề này`.

### 1.6 Tab "Hôm nay"
Per-job minutes today with the decay thresholds: row `Bốc xếp · 162 phút` + bar with ticks at 150 and 240 labelled `×0,7` and `×0,4` (labels under ticks, HTML). Tip line: `Đổi sang nghề khác để giữ đủ tiền.`

---

## 2. Cửa hàng (`shop4`) — manager

Entry state machine:
- No place yet → **Shop picker** (§3).
- Has ≥ 1 place → place switcher (chips row: glyph `lot-cart`/`lot-stall`/`lot-front` + short name, max 4 = 1 front + 1 stall + 2 carts) above the tabs.
Tabs: `Tổng quan` · `Mặt hàng` · `Người phụ` · `Trang trí`.
Header right slot: wallet value capsule.

### 2.1 Tổng quan
`F-PCW` layout: column A = Place card + Till widget + Today; column B = Status/Hours + Costs + Reputation. Single column order on phone: Place, Till, Status, Today, Reputation, Costs.

**Place card** 358 × 128: type glyph 44 well, title (filtered player name) `Bánh đa cua của Tùng`, line `Mặt tiền · Phố cổ Hoàng Văn Thụ` (teal place), chips `Cấp 3` (sun) + `Trần chỗ này: cấp 4` (quiet). Cart variant: `Xe đẩy · đang ở Chợ Sắt` or `Xe đẩy · đang cất`.

**Till widget** (`TillWidget`, new G14 component; reused in Đội xe) 358 × 120, `card`:
- Left: `till` glyph in 44 well `sun-soft`.
- Title row: `Két` + value Saira 24 `84.000 đ` + `/ 120.000 đ` `ink-2`.
- Bar 10 px, radius 5: `green` fill; at 100 % turns `sun` with chip `Két đầy · ngừng tích`.
- Sub line body-s: `Trần hôm nay của cấp 2 · Tổng mọi nguồn: 210.000 / 350.000 đ`.
- Button `Thu két` (primary 48 when > 0; disabled `Két trống` when 0). After tap: toast success `Đã thu 84.000 đ` with count-up.
- Online offline-note (always): `Két tích cả khi bạn vắng mặt, đầy thì ngừng.`

**Status + hours card**: segmented 3-state control (44 px) `Mở` · `Đóng tạm` · `Theo giờ`; hours row `06:00–14:00 giờ phố` with two time steppers (30-min steps, 44 px buttons `−`/`+`). Night note for non-night types when the range crosses 18:00: `Sau 18:00 khách vỉa hè thưa hơn.`
Status chip in header area: `Đang mở` (green dot + word) / `Đóng tạm` (quiet) / `Ngoài giờ · mở lại 06:00` / `Đóng vì vắng 3 ngày thật · Mở lại` (button).

**Today card**: 3 data cells: `Khách 23` · `Đã bán 31 món` · `Danh tiếng +14`. Mini 12-bar chart of customers per 2 game hours (bars 8 px wide, gap 4, `teal`; axis labels HTML).

**Reputation card**: value Saira 24 `Danh tiếng quán 1.240`, next goal line `Chương 6 cần 1.000 và cửa hàng cấp 2` (when relevant), board link `Xem bảng Quán đông khách` → Danh tiếng.

**Costs card** (per open day, real-day rule): rows `Mặt bằng 25.000 đ`, `Người phụ 2 × 40.000 đ`, `Nguyên liệu ≈ 35 % giá bán`; footer body-s `Chỉ tính ngày quán mở. Không vào game thì không mất tiền.`

**Level card** (below Costs): current level steps 1–4 as 4 pills (number + word `Cấp 1`…), locked steps above the place cap shown with `lock` + `Cần mặt tiền`. Upgrade row: `Lên cấp 3 · 7.000.000 đ` + list of gains (`+2 món`, `+4 chỗ ngồi`, `+1 người phụ`, `Két 200.000 đ`), button `Nâng cấp` (primary when affordable; else chip error `Chưa đủ 7.000.000 đ`). Confirm dialog: `Nâng cửa hàng lên cấp 3?` / `Cấp là của bạn, giữ cả khi chuyển chỗ bán.` / `Nâng cấp · 7.000.000 đ` + `Để sau`.

**Front holding rules banner** (fronts and stalls only, above the Place card when relevant):
- Absence day 7 (mail also sent): `sun-soft` banner, `mail-warning` glyph: `Quán vắng chủ 7 ngày thật.` / `Sau 14 ngày thật mặt tiền được trả lại cho hàng chờ (tiền mua được hoàn).` / button `Mở quán hôm nay`.
- Day 12: `alert` border banner + warning glyph: `Còn 2 ngày thật để giữ mặt tiền.` same button.
- N3 flag on: row in Status card `Ngày mở quán gần nhất: 3 ngày thật trước · cần mở ít nhất 1 ngày trong 14 ngày.`
- Reclaimed (shown once, then in Tin nhắn): full card `Mặt tiền đã được trả lại` / rows `Hoàn tiền mua +30.000.000 đ`, `Tiền két +120.000 đ`, `Đồ trang trí, nguyên liệu → Kho`, `Cấp cửa hàng của bạn: vẫn giữ cấp 3` / buttons `Xếp hàng lại` (primary) · `Mở xe đẩy`.

### 2.2 Mặt hàng
List of items (dish learned / goods sourced). Row 76: dish glyph `{D2:dish.<id>}` 44 well, title `Bánh đa cua`, detail `Giá chuẩn 35.000 đ`, price control on the right.
**Price band control** (`PriceBand`, new G14): 9 steps −20…+20 % by 5. Phone: stepper `−` / value / `+` (44 px buttons) with the value `38.500 đ` Saira 18 and chip `+10 %`. PC wide: horizontal slider 220 px, ticks at each step, labels `−20 %`, `0`, `+20 %` under (HTML). Effect hint line under the row (body-s): price < 0 → `Đông khách hơn · lãi mỗi món ít hơn`; > 0 → `Ít khách hơn một chút · lãi mỗi món cao hơn`; 0 → `Giá chuẩn`.
Toggle per item `Đang bán` (`Toggle` row). Slots counter `4 / 6 món ở cấp 2`. Not-learned items show locked row `Chưa học nấu · Học với Cô Nụ` + quiet `Chỉ đường`.
Stock (goods types): `Còn 18 phần` + button `Nhập hàng · 120.000 đ`.

### 2.3 Người phụ
Slots grid 2–3 cards (cấp 1–2: 2 slots, cấp 3–4: 3), card 171 × 140: avatar initial 44 (or NPC portrait from D4), name, role `Phụ bếp`, `40.000 đ/ngày mở`, button `Cho nghỉ`. Empty slot: dashed `line` border, `staff` glyph, `Thuê người phụ` button → list of available NPC (Tri kỷ NPC appear first with chip `Tri kỷ · làm khéo hơn`). Footer note: `Người phụ bán thay khi bạn không đứng quầy. Tiền vào két, theo trần cấp cửa hàng.`

### 2.4 Trang trí
Grid of owned decor 3 columns (110 × 110 tiles, radius 16) with a `Đặt trong quán` button → opens the D3 interior editor (out of scope). Score line: `Điểm trang trí 46 / 100 · khách thích quán đẹp`.

### 2.5 Counter mode ("Đứng quầy")
Entry: hero button on Tổng quan when the player stands inside their own open place: `Đứng quầy` (primary 56, `counter` glyph). Outside the place: `Về quán để đứng quầy` + `Chỉ đường`.
Pre-start sheet (Nửa): title `Đứng quầy giờ đông khách?`, rows `Trả như một ca nghề bậc Chủ × chất lượng`, `Tính vào trần tiền ngày`, `Khách được phục vụ ngon trả thêm, danh tiếng quán tăng gấp đôi`; buttons `Bắt đầu` / `Để sau`. (Rule GDD §5.2: customer flow never multiplies money.)
In-world counter frame (phone closes; D5 mini-game sits inside this frame):
- Top-centre ticket rail (glass, 56 tall, max width 560 PC / full width − 24 phone): up to 5 ticket chips 72 × 40 (dish glyph 20 + seat number Saira `B3` + wait ring 2 px that drains), overflow `+3`.
- Top-left shift chip (HudPill 40): `counter` glyph + `Ca quầy` + Saira `06:12`.
- Top-right served chip: `Đã phục vụ 9` + small quality word `Khéo`.
- Bottom-right (phone) / bottom-centre (PC) quiet button `Rời quầy` (44, PC key cap `Esc`). Confirm only if a ticket is mid-cook: `Rời quầy? Món đang làm sẽ do người phụ làm tiếp.`
- End → the standard job result screen (§1.4) with title `Xong ca quầy!` and extra row `Khách phục vụ 14 · Danh tiếng quán +28`.

---

## 3. Shop picker + front queue (`shop4`, `shop4_queue`)

### 3.1 Picker (first open, or `Thêm chỗ bán`)
Title `Mở hàng`. Sub `Mỗi người giữ tối đa 1 mặt tiền, 1 sạp và 2 xe đẩy.`
Three option cards stacked (phone) / 3 columns of 226 (PC wide: (740 − 32 − 32)/3):

| Card | Glyph | Facts (rows label · value) | Availability line | Button |
|---|---|---|---|---|
| Xe đẩy hàng rong | `lot-cart` | Giá `300.000 đ` · Mỗi ngày mở `5.000 đ` · Khách `4 / giờ phố` · Dùng tới `cấp 2` | `Bán ở vỉa hè bất kỳ` (green check) | `Mua xe đẩy` |
| Sạp chợ Sắt | `lot-stall` | Thuê `30.000 đ / ngày mở` · Khách `8 / giờ phố` · Dùng tới `cấp 3` | `Còn 12 sạp trống` or `Hết sạp · xếp hàng chờ sạp` | `Chọn sạp` / `Xếp hàng` |
| Mặt tiền phố | `lot-front` | Thuê `80.000 đ / ngày mở` hoặc mua `30.000.000 đ` · Khách `16 / giờ phố` · Dùng tới `cấp 4` | `Mỗi mặt tiền một chủ · xếp hàng theo khu` | `Xem hàng chờ` |

Card 358 × 196 (phone), radius 20, glyph 44 well. Already holding the max of a kind → card shows `Bạn đã có 1 mặt tiền` + button `Quản lý`.
Solo: front card says `Bản chơi một mình: mọi mặt tiền đều trống` and the button is `Chọn mặt tiền`.

### 3.2 Choose stall / front (map + list)
Top: map crop (`F-PC` 358 × 220, radius 20; PC wide: column A 346 × 480) with markers: free = `marker-square` outline variant + `lot-front` glyph `green`; taken = small `fill-quiet` square, no glyph; mine = filled `accent` with `lot-front`. List under: rows `Mặt tiền 07 · 24 Điện Biên Phủ` / `Trống · 16 khách/giờ phố` / `Chọn`. Choosing → confirm dialog with two primary-weight options side by side (only one is primary: Thuê when wallet < 30M, else Mua): `Thuê · 80.000 đ / ngày mở` and `Mua · 30.000.000 đ`, plus footnote `Mua được hoàn đủ nếu sau này trả lô vì vắng 14 ngày thật.`

### 3.3 Front queue screen (online)
Header `Hàng chờ mặt tiền`. Body:
1. Eligibility card (checklist rows 44, check glyph `green` or empty ring `ink-2` + words):
   - `Bậc Thợ cả ở một nghề` — detail `Bốc xếp · Thợ cả` [đạt] / `Bạn đang ở Thợ · cấp 6` [chưa]
   - `Đang bán bằng xe đẩy hoặc sạp` [đạt] / [chưa]
   - When any [chưa]: button `Xem cách đạt` (quiet). Join button disabled with chip `Chưa đủ điều kiện`.
2. Zones card: `Chọn tối đa 2 khu` — 8 zone chips (44 tall, wrap): `Nhà hát – Quán hoa`, `Phố cổ Hoàng Văn Thụ`, `Tam Bạc – Chợ Sắt`, `Bến Bính – sông Cấm`, `Ga – Lương Khánh Thiện`, `Cảng Hoàng Diệu`, `Hàng Kênh – Dư Hàng`, `Việt Tiệp`. Selected = `accent` fill + check glyph. Third tap → toast info `Chỉ chọn được 2 khu. Bỏ một khu trước nhé.` Each chip shows a small count `~15 mặt tiền`.
3. Position cards, one per joined zone (358 × 112): big Saira 40 `7` + label `Bạn đứng thứ 7`, zone name, line `Trung bình chờ ~9 ngày thật` (from G0 sim, label `ước tính`), button quiet `Rời hàng`.
4. Offer card (when invited; also bento hero + Tin nhắn + toast): `sun-soft`, 358 × 200: eyebrow `Lời mời mặt tiền`, title `Mặt tiền 07 · 24 Điện Biên Phủ`, countdown Saira 20 `Còn 2 ngày 14 giờ thật`, buttons `Mua · 30.000.000 đ` / `Thuê · 80.000 đ / ngày mở` (one primary, rule as 3.2) and quiet `Từ chối`. Footnote: `Từ chối hoặc để hết hạn: bạn về cuối hàng, lời mời chuyển cho người kế tiếp.` Decline confirm: `Từ chối mặt tiền này? Bạn sẽ về cuối hàng khu Phố cổ Hoàng Văn Thụ.`
5. Device note (only when blocked): `Thiết bị này đã có một tài khoản trong hàng ở khu này.`
Expired offer toast: `Lời mời đã hết hạn · bạn về cuối hàng`.

### 3.4 Cart placement hint (world, while pushing a cart; G8)
- Ground decal under the cart: footprint 1,2 × 0,8 m rounded rect outline 0,05 m line; colour `green` = can open here, `alert` = cannot. Plus a ring of radius 15 m drawn only when another live cart is within 20 m (dashed, 0,08 m line, `ink-2` at 60 % opacity) centred on that other cart.
- Prompt (existing interaction prompt, BC): valid `Dừng bán ở đây` + key cap `E`; invalid → same pill in error tone with reason words: `Gần xe đẩy khác quá (cần cách 15 m)` · `Đang chắn cửa mặt tiền` · `Điểm này đã đủ 3 xe` · `Không phải vỉa hè`.
- Hotspot: within 25 m of one of ~40 hotspots, chip above the prompt `Điểm đắt khách · 2/3 xe`.
- TIER: decal = one quad, no shadow; ring = line loop 64 segments (32 on LITE).

---

## 4. Đội xe (`fleet`)

Locked state (no licence): hero card `lock` glyph 40, title `Đội xe`, body `Mở khi bạn đạt bậc Chủ ở một nghề Vận tải (xe ôm, giao hàng, taxi, xe tải cảng).`, progress row showing best transport job rank, then licence row `Giấy phép đội xe · 1.000.000 đ` disabled.
Unlocked tabs: `Xe trong đội` · `Mua xe` · `Cho thuê`.

### 4.1 Xe trong đội
Fleet header: `Đội cấp 1 · 2 / 2 chỗ` + `Mở chỗ 3` link; `TillWidget` (fleet till, same spec as §2.1, sub `Mỗi xe NPC lái: 20.000–35.000 đ/ngày`).
Vehicle card (`VehicleCard`, G14) 358 × 168, slot grid 2 per row on `F-PCW` (346 each):
- Top: vehicle thumbnail 96 × 64 (D7 render; placeholder = `app-doi-xe` glyph on `fill-quiet`), name `Xe tải nhỏ`, tier chip `VIP` (sun) when tiered.
- Condition row: `condition` glyph + bar 8 px + word: `Tốt` (≥ 70, green) · `Hao mòn` (30–69, sun) · `Yếu` (10–29, sun + chip `Tăng tốc chậm`) · `Chết máy` (< 10, alert + warning glyph). Number Saira `64 / 100`.
- Fuel row: `fuel` glyph + bar + `2,1 / 4 lít · ~63 km`.
- Status segmented (44): `Tự lái` · `NPC lái` · `Nghỉ`; `Cho thuê` appears as a read-only chip when rented to a friend (`Đang cho Hà thuê · còn 18 giờ thật`).
- NPC lái → driver row: avatar + `Chú Lâm lái · 30.000 đ/ngày chạy` + quiet `Đổi người`.
- Actions row: `Đổ xăng · 1.600 đ` (only near a fuel station; else `Đến cây xăng` + Chỉ đường), `Sửa · 24.000 đ`, `Gọi xe tới` (existing).
Empty slot: dashed card `Còn trống · Mua xe`.

### 4.2 Mua xe
Rows 76: thumbnail, name, price Saira, line of uses: `Xe ba gác · 600.000 đ · chở hàng chợ (nghề xe tải bậc Học việc)`; `Xe tải nhỏ · 3.500.000 đ`; motorbike/car keep existing prices + tier upsell chips `Khá +900.000` / `VIP +1.500.000` / `Đại gia +6.100.000`. Full fleet → `Đội đã đủ chỗ`.

### 4.3 Cho thuê (online)
Toggle row `Cho bạn bè thuê xe trong đội`; per vehicle toggle; rule card: `Bạn bè trả 25.000 đ / 24 giờ thật cho hệ thống · 15.000 đ vào két đội xe · mỗi người thuê 1 xe.`

---

## 5. Nhà (`house`, 3 levels + ward bed)

Tabs: `Nhà của tôi` · `Tìm nhà` · `Khách`.

### 5.1 Nhà của tôi
Active home hero card (`accent-soft`, 358 × 180): level glyph (house sizes: reuse `home-pin` at 40), title `Căn hộ · Lạch Tray`, chip `Đang ở` + chip `Đã mua` or `Thuê 45.000 đ / ngày chơi`, line `Điện nước 10.000 đ / ngày chơi`. Buttons `Về nhà` (primary, Chỉ đường) · `Sửa nội thất` (secondary → D3 editor).
Capacity card (4 meters, 2 × 2 grid of 171 × 72 cells): `Đồ 18 / 32` · `Khách 0 / 8` · `Ảnh treo 3 / 6` · `Tủ trưng 4 / 10`. Each = label 13, value Saira 20, bar 6.
Other homes list (multiple owned): row `Phòng trọ · Cầu Đất` / `Đã thuê đến hết hôm nay` / `Ở đây` (sets default).
Ward bed row (always visible, quiet): `Nhà trọ phường · Miễn phí · luôn có chỗ` + `Ở đây`.
Downgrade warning (wallet cannot cover tomorrow's rent): `sun-soft` banner `Ví không đủ tiền thuê ngày mai (45.000 đ).` / `Nếu thiếu, bạn sẽ ở phòng rẻ hơn — đồ đạc vẫn giữ trong kho.` Never alert-red; never threat wording.
Free-days chip on Phòng trọ: `Miễn phí · còn 2 ngày chơi`.

### 5.2 Tìm nhà (level ladder)
Four level cards vertical (phone) / 2 × 2 (wide), 358 × 176:

| Level | Title | Price line | Daily line | Capacity chips | Special |
|---|---|---|---|---|---|
| 0 | Nhà trọ phường | `Miễn phí` | `0 đ` | `1 giường` | `Luôn có chỗ` |
| 1 | Phòng trọ | `Thuê 15.000 đ / ngày chơi` | `3 ngày đầu miễn phí` | `12 món đồ` | `Ngủ hồi Sức đầy` |
| 2 | Căn hộ | `Thuê 45.000 đ / ngày chơi` · `Mua 12.000.000 đ` | `Đã mua: điện nước 10.000 đ` | `32 món · 8 khách` | `Treo 6 ảnh · tủ trưng 10 món` |
| 3 | Nhà phố | `Mua 45.000.000 đ` | `Điện nước 20.000 đ` | `80 món · 12 khách · 3 phòng` | `Treo 12 ảnh · tủ trưng 30 · sân thượng` |

Each card: level thumbnail 120 × 80 (D3 render or `BACKLOG_IMAGES` H1–H3), button `Xem chỗ trống` → map crop with building doors (`marker-house`) + list `Căn 3B · toà 18 Lạch Tray`. Footnote under ladder: `"Ngày chơi" là ngày có vào game ít nhất 10 phút. Không vào thì không mất tiền.`
Old-apartment migration banner (G21, one time): `Căn hộ của bạn đã được tính là căn hộ đã mua. Không mất 12.000.000 đ.`

### 5.3 Khách
Existing guest/access rules UI unchanged; add the vote count from Danh tiếng: `Nhà bạn có 12 phiếu tuần này`.

---

## 6. Sổ Hải Phòng (`so`)

### 6.1 Index
Top card 358 × 140: ring 96 px (`accent` arc on `fill-quiet`, stroke 10), centre Saira 28 `37 %` + label `đã mở`, right column: `108 / 290 mục`, `Đang chờ xác nhận 3` (dotted-ring glyph + words), goal line `Người Hải Phòng cần 90 %`.
Page tiles grid 2 × 4 (171 × 112, gap 16 → 358): tile = page glyph `{D2:so.<page>}` 24 in 44 well, page name 16/22 700, count `12 / 27`, mini bar 6 px. Pages and names (exact copy): `Địa danh` · `Công trình` · `Chuyện cũ` · `Ẩm thực` · `Cá` · `Diều` · `Đồ hiếm` · `Ảnh`.
`F-PCW`: column A index card + tiles 2 × 4; column B opens the selected page (no navigation push).

### 6.2 Page view
Header title = page name, subtitle `12 / 27 · Địa danh`. Filter chips: `Tất cả` · `Đã mở` · `Chưa mở` · plus by zone `K1…K8` as zone names in a horizontal scroller.
Entry tile 112 × 148 (3 columns at 358: (358 − 2·11)/3 ≈ 112), radius 16:
- **Mở**: illustration 112 × 112 (D6; 160 px source, 96 on LITE), name 13/16 600 two lines max under it.
- **Chưa thấy**: `fill-quiet` square with a 32 px outline glyph of the page and `?`-free silhouette; name hidden → `Chưa mở` + zone hint `Ở Tam Bạc – Chợ Sắt` (only from page "Địa danh"/"Công trình"; others say `Chưa mở`).
- **Chờ xác nhận** (solo → online import, `seen_unconfirmed`): illustration at 40 % opacity + dotted 2 px `teal` border + chip small `Đi ngang qua để xác nhận`.
- **Chờ mở vùng** (4 out-of-area landmarks): `lock` glyph + `Mở khi vùng mới mở`.
- Ẩm thực tile adds 3 stamp dots row under the name, each dot 12 px with a word on detail: `Tìm quán` · `Nếm` · `Học nấu` (filled `accent` = done + check; hollow ring = not).
- Cá tile adds `Kỷ lục 2,4 kg`.

### 6.3 Entry detail (sheet, Đầy)
Illustration 358 × 240 (radius 20), title `display-l`, chips: page, zone, `Đã mở 03/11`. Body text 16/24 (G13d copy). "Cách mở" row, "Thưởng" row (sun chip). Buttons: `Chỉ đường` (place entries) · `Kể cho khách` toggle (only Chuyện cũ: marks it for guide tours, `Hướng dẫn viên dùng được chuyện này`).
New entry moment = existing stamp toast `Đã ghi vào Sổ` + tail `Cầu Hoàng Văn Thụ` (stamp thud).

---

## 7. Album (`album`)

Header right: capacity capsule `64 / 100`.
Tabs: `Tất cả` · `Đề chụp` · `Đang treo`.
Grid 3 columns, tile 112 × 112 (radius 12, gap 11), thumbnails from the server (160 px; 96 on LITE), lazy-load in viewport only. Badges on tile corners (20 px glass circles): `photo-mission` glyph = mission photo; `home-pin` glyph = hung at home; `lot-front` = hung in shop.
Photo detail (Đầy): image 358 × auto (max 480), meta rows: `14:05 giờ phố · Mưa phùn`, `Cầu Hoàng Văn Thụ` (teal), mission chip `Đúng đề: Cầu lúc hoàng hôn` (green) or none. Buttons: `Treo ở nhà` · `Treo ở cửa hàng` (each opens a frame picker from D3 frames, or `Chưa có khung ảnh · Mua khung` link to Ví & mua sắm) · `Xoá ảnh` (quiet → confirm `Xoá ảnh này khỏi album? Không lấy lại được.` destructive button `Xoá ảnh`).
Full album: banner `Album đã đầy 100 ảnh. Xoá bớt để lưu ảnh mới.`; camera shot then shows toast error `Chưa lưu được ảnh · Album đầy` + `Mở album`.
Storage note (footer): `Ảnh nhỏ lưu trên máy chủ để treo trong nhà. Không chia sẻ ra ngoài game.`

---

## 8. Photo-mission overlay (camera mode, G16 `photo4.js`)

Overlay over the existing camera mode, `z-hud`. All text HTML.
- **Brief card** top-left (PC 300 × auto; phone top full width − 24, collapsible to a 40 px pill `Đề chụp · 2/4`): eyebrow `Đề chụp`, title `Cầu Hoàng Văn Thụ lúc hoàng hôn`, then 4 live check rows (24 each, check `green` or ring `ink-2`):
  - `Chủ thể trong khung` · `Đủ to: chiếm 30–60 % khung` · `Đường chân trời thẳng` · `Giờ: 17:00–18:00 giờ phố`
  - Optional weather row `Trời: Mưa` (only if the brief asks).
  Rows that the client cannot judge are shown `Máy chủ sẽ chấm` (ink-2, info glyph) instead of a check.
- **Framing guide**: rule-of-thirds lines 1 px `rgba(255,255,255,.55)` + 1 px dark shadow; target box for subject size = dashed rectangle 2 px (`sun`) showing min and max (two nested boxes) — fades to 0 when the subject box is inside the range; horizon level = centre bar 64 × 2 px that turns `green` with a check glyph at ±1,5°.
- **Hide UI** (existing) hides the brief too; the shutter remains.
- **After shot**: card centre-bottom (glass, 358 × 160): first `Đang chấm…` skeleton (≤ 3 s), then:
  - pass: stamp tone `Đúng đề!` + `Đã ghi vào Sổ · Ảnh` + buttons `Xem album` / `Chụp tiếp`.
  - fail: info tone `Chưa đúng đề` + max 2 reasons from server (`Hơi xa chủ thể: lại gần thêm khoảng 10 m`, `Chưa tới giờ: còn 12 phút thật`) + `Chụp lại`. The photo is still saved to the album (counts toward 100) unless album is full.
- Job "Chụp ảnh" orders use the same overlay with eyebrow `Đơn chụp · Học việc`.
- Timer (new): button `Hẹn giờ` in the camera bar cycles `Tắt · 3 giây · 10 giây` (label HTML, value Saira).

---

## 9. Danh tiếng (`rep`)

Tabs: `Giỏi nghề` · `Quán đông` · `Nhà đẹp` · `Sưu tầm`. (Hội mạnh nhất lives in Hội → link card at the bottom: `Bảng Hội mạnh nhất ở trong Hội`.)
No wealth board exists; no screen shows money ranks.
Common board layout:
- Scope chip row: `Tuần này` / `Mọi lúc` (where applicable); Giỏi nghề adds a job picker (select 44 px, list of 19 jobs).
- Top 3 podium strip 358 × 120: three columns (114 each), rank number Saira 28 in a `sun` (1), `fill-quiet` (2, 3) disc + `cup` glyph only on 1, name 13/16 two lines, value Saira 16.
- Rows (68): rank Saira 20 in a 44 well, avatar initial, name + Hội tag (`[HP]` style short tag, filtered), value right: Giỏi nghề `1,19 · 20 ca`; Quán đông `318 khách`; Nhà đẹp `42 phiếu`; Sưu tầm `81 %`.
- Pinned "Bạn" row at the bottom of the viewport (sticky, `accent-soft`): `Bạn · hạng 214 · 1,04 · 12 ca`. If unranked: `Bạn chưa vào bảng · cần 20 ca nghề này`.
- Nhà đẹp extra: vote card at top `Còn 2 / 3 phiếu tuần này` + `vote` glyph; rows get `Bầu` button (compact 44) when the player has visited that house; disabled reasons as chip: `Không tự bầu nhà mình` · `Cần mức tin cậy 1` · `Đã bầu nhà này tuần này`.
- Footnote per board (body-s, `ink-2`): Giỏi nghề `Chất lượng trung bình 20 ca gần nhất; ca bất thường bị loại.` · Quán đông `Mỗi khách người chơi tính tối đa 2 lần mỗi tuần.` · Nhà đẹp `Mỗi người 3 phiếu mỗi tuần.` · Sưu tầm `Chỉ tính mục máy chủ đã xác nhận.`

---

## 10. Hội — tab "Giải tuần" (G17, `js/club_app.js`)

New tab added to the existing Hội app tabs (keep ≤ 4; if already 4, Giải tuần replaces the least-used one per G17 and moves it under a `Thêm` row).
1. Week strip 358 × 72: 7 day cells (48 wide, gap 3), day short `T2 … CN` (HTML) + discipline glyph 20 (`{D2:cup.job}` / fish / xiangqi / relay; fallback `cup`), today cell `sun` ring + word `Hôm nay` under the strip.
2. Current cup card (`sun-soft`, 358 × 200): eyebrow `Giải tuần · Thứ Hai–Ba`, title `Thi nghề: Bánh đa cua`, rule line `Điểm chất lượng tốt nhất trong ca thi`, bracket chip `Bảng Thạo nghề` (from talent brackets Tân binh / Thạo nghề / Cao thủ), window `Còn 1 ngày 6 giờ thật`, my best Saira `1,21`, Hội position `Hội bạn đang thứ 4 / 37`. Button `Vào thi` (primary) → opens Việc làm filtered to the cup job, marks the next shift as contest.
3. Rewards card: three chips `Trang trí`, `Danh hiệu`, `Điểm Hội` + line `Giải tuần không thưởng tiền.`
4. Gate (no Google link): card `lock` `Thi xếp hạng cần liên kết Google.` + button `Liên kết` (existing flow).
5. Results list (last week): rows `Câu cá · Hội Bến Bính hạng 1 · 18,4 kg`.
Note in footer: `Đua xe khép kín của Hội giữ như cũ, không thuộc giải tuần.`

---

## 11. Xuất thân picker (`origin`, G18)

Shown: at character creation (after appearance), and once for existing accounts on first v2 login. Not on the home grid. After choosing: read-only card in Cài đặt › Hồ sơ nhân vật (`Xuất thân: Thợ cảng · người dẫn Chú Thắng`).

### 11.1 Layout
- PC: modal dialog 920 × 640, `radius-panel`, `bg`, `z-dialog`, dimmed world behind (`rgba(8,18,29,.55)`). Left 560: grid 3 × 2 of origin cards 172 × 236 (gap 16, padding 24). Right 312: detail panel for the focused card + confirm button.
- Phone portrait: full-screen sheet; top title; horizontal snap carousel of cards 300 × 420 (peek 24 px of the next card, gap 12), dots row (6 × 8 px, the active one 24 × 8 capsule) + `1 / 6` words; detail is inside the card (scroll), sticky bottom button 56.
- Phone landscape: grid 3 × 2 of 200 × 150 compact cards left, detail right (Rộng-like split 55/45).

### 11.2 Copy
Title (display-l): new players `Bạn đến Hải Phòng thế nào?`; existing players `Bạn ở phố từ trước — kể lại chuyện của mình nhé`. Sub (body): `Chọn một xuất thân. Mọi nghề vẫn mở cho mọi người, tiền khởi đầu như nhau: 150.000 đ.` Existing players add: `Không mất gì đã có.`

Origin card anatomy: illustration 172 × 120 PC / 300 × 200 phone (BACKLOG_IMAGES O1–O6; placeholder = `bg-deep` panel with the family glyph 48 centred), name Baloo 700 20, one-line hook, then (detail) rows.

| id | Name | Hook (1 line) | Người dẫn | Khu bắt đầu | Nghề gợi ý | Đồ khởi đầu | Quen sẵn | Glyph (placeholder) | Family colour |
|---|---|---|---|---|---|---|---|---|---|
| `sinh_vien` | Sinh viên | `Năm cuối, máy ảnh cũ và cả thành phố để khám phá.` | Minh | Nhà hát – Quán hoa | Hướng dẫn viên / chụp ảnh | Máy ảnh cũ | Khoa, Anh Phúc, Bác Trực | `photo-mission` | teal |
| `dan_chai` | Dân chài | `Lớn lên bên sông Tam Bạc, quen nước quen gió.` | Chú Lộc | Tam Bạc – Chợ Sắt | Ngư dân sông | Cần câu tre + 10 mồi | Cô Hoà, Bác Hải, Bảo | `ferry` | teal |
| `van_phong` | Dân văn phòng | `Bỏ bàn giấy, muốn tự làm một thứ của riêng mình.` | Chị Hồng | Phố cổ Hoàng Văn Thụ | Bán hàng chợ / cà phê | Xe đạp | Anh Quang, Bà Quỳnh, Chị Lan | `app-cua-hang` | accent |
| `tho_cang` | Thợ cảng | `Đôi tay quen hàng nặng, tai quen còi tàu.` | Chú Thắng | Cảng Hoàng Diệu | Bốc xếp | Găng tay + mũ bảo hộ | Anh Mạnh, Chị Duyên, Bác Bảy | `app-viec-lam` | teal |
| `bep_que` | Người bếp quê | `Mang theo con dao bếp và công thức của mẹ.` | Cô Nụ | Nhà hát – Quán hoa | Phụ bếp / bánh đa cua | Bộ dao bếp | Cô Ba, Chị Nga, Cô Kim | `counter` | accent |
| `tai_xe` | Tài xế | `Thuộc đường hơn thuộc tên phố.` | Chú Lâm | Ga – Lương Khánh Thiện | Xe ôm / giao hàng | 3 ngày thuê xe máy miễn phí | Chị Bình, Anh Hiền, Anh Đạt | `driver` | sun |

Detail rows labels (exact): `Người dẫn` · `Bắt đầu ở` · `Nghề gợi ý` · `Đồ mang theo` · `Đã quen` · `Ưu đãi`. Ưu đãi value for every origin: `+10 % kinh nghiệm nhóm nghề <nhóm> trong 10 giờ chơi đầu` (`<nhóm>` from the G18 origin field `bonusGroup`; defaults in table order: Dịch vụ, Dịch vụ, Ẩm thực, Cảng, Ẩm thực, Vận tải. Dân văn phòng suggests one Dịch vụ job (bán hàng chợ) and one Ẩm thực job (cà phê): G18 picks the group; if both, copy becomes `nhóm Dịch vụ và Ẩm thực`).
States: card default `card` + `shadow-1`; focused/selected `accent` 2 px ring + check badge 24 at top-right + `accent-soft` name strip; keyboard arrows move focus (grid role="radiogroup", each card role="radio").
Confirm button: `Bắt đầu với Thợ cảng` (primary 56). Confirm dialog (only for existing players): `Chọn Thợ cảng? Chỉ chọn một lần.` / `Chọn` · `Xem lại`.
Accessibility: illustration `alt` = one sentence describing the scene (from BACKLOG prompt subject line).

---

## 12. Người quen (`npc_contacts`, G12)

Tabs: `Gần đây` · `Theo khu` · `Thân thiết`.

### 12.1 Contact row (68)
Avatar 44 (D4 portrait crop when available; else initial on `fill-quiet`), title `Cô Nụ`, detail `Chủ quán bánh đa cua · Đang ở quán · K1` (where = live schedule block: `Đang ở quán`, `Đang đi làm`, `Nghỉ trưa`, `Về nhà · mai mở lúc 05:00`), trailing relationship chip (small): level glyph-free word + 5-pip meter (5 × 6 px pips, gap 3; filled pips = level index: Lạ 0, Biết mặt 1, Quen 2, Thân 3, Tri kỷ 4 → plus the word, never colour only).
Unread-story dot (`alert` 8 px + word `Có chuyện mới` in detail).

### 12.2 Contact detail
1. Header card 358 × 160: avatar 72, name display-l, role, zone chip (teal), live location line + `Chỉ đường` (primary 48) / `Nhắn` (secondary, only at Thân+; else hidden).
2. Relationship card (`RelationMeter`, G14): level word Baloo 700 20 `Quen`, bar 10 px segmented at thresholds 0 / 20 / 60 / 140 / 260 (5 segments, widths proportional to `[20,40,80,120, 60 visual]`, last segment fixed 60 px visual), value `84 / 140 điểm` Saira, next unlock line `Thân (140): truyện riêng, hẹn gặp, nhắn tin`. Level list collapsible: 5 rows with what each opens (GDD §9.3 column "Mở gì", exact words).
3. Today card (limits, so the player knows what still counts): rows with check/ring + words:
   - `Trò chuyện +2` · `Đã nói hôm nay` / `Chưa`  (per game day)
   - `Mua hàng +1` · `1 / 3 hôm nay` (per game day)
   - `Tặng quà +6` · `Còn 1 lần hôm nay (ngày thật)`
   - `Việc nhờ +10` · `Có 1 việc` → button `Xem`
   - Note: `Không mất điểm khi bạn vắng mặt.`
4. Likes card (revealed at Quen; before: `Thân hơn để biết cô thích gì`): gift chips with item glyphs `{D2:item.<id>}` 20 + name; `Tặng quà` button opens inventory filtered to giftable items.
5. Story card (Thân+): title `Truyện riêng: <tên>` + `Cảnh 2 / 4` + button `Tiếp tục`.
Solo: everything works (NPC are local), except `Nhắn` stays (local messages).

### 12.3 In-world talk prompt add-on (G12 `talk_ui`)
The existing talk panel gains a 1-line relationship strip under the NPC name: 5-pip meter + word + `+2` floating number (green) after a talk that counted.

---

## 13. Service prompts (G11 `services_ui.js`)

One component `ServicePrompt` (glass sheet; phone Nửa, PC 420 × auto dialog anchored bottom-centre above the interaction prompt). Opened by interacting with another player's service point (their shop counter, their vehicle, their repair stall, their camera invite, their tour start, their fleet vehicle).
Anatomy (top → bottom): service glyph 44 well (`counter` eat, `driver` ride, `wrench` repair, `photo-mission` photo, `app-viec-lam` tour placeholder until D2 `{D2:service.tour}`, `app-doi-xe` fleet rental) · title · seller line (avatar 32 + name + `Người chơi`) · facts rows (label/value) · limit line · primary + secondary buttons.

| Kind | Title | Facts | Limit line | Primary | Effect toast (buyer) |
|---|---|---|---|---|---|
| eat | `Ăn ở quán của Tùng` | `Bánh đa cua · 38.000 đ` (listed price) · `No +45` · `Sảng khoái nếu món ngon` | `Hôm nay còn 1 / 2 lần với quán này` | `Gọi món · 38.000 đ` | `Đã ăn · Bụng no +45` |
| ride | `Đi xe ôm của Hà` | `Đến: Chợ Sắt · 1,2 km` · `Cước 18.000 đ` (≤ 40.000) | `Hôm nay còn 2 / 3 chuyến với Hà` | `Lên xe · 18.000 đ` | `Đã tới Chợ Sắt` |
| repair | `Sửa xe ở chỗ Long` | `Xe máy · hao mòn 42 → 100` · `24.000 đ` | `Còn 3 / 3 lần hôm nay` | `Sửa · 24.000 đ` | `Xe đã sửa xong` |
| photo | `Chụp ảnh với Vy` | `Ảnh đặt riêng · 40.000 đ` | `Còn 2 / 2 lần hôm nay` | `Đặt chụp · 40.000 đ` | `Ảnh đã vào album` |
| tour | `Đi tour cùng Minh` | `Tour 5 điểm · Miễn phí` | `Còn 2 / 2 tour hôm nay` | `Đi cùng` | `Tour bắt đầu` |
| fleet | `Thuê xe của Bảo` | `Xe tải nhỏ · 25.000 đ / 24 giờ thật` | `Mỗi người thuê 1 xe` | `Thuê · 25.000 đ` | `Đã thuê · còn 24 giờ thật` |

Fine print (body-s `ink-2`, always): `Bạn trả cho hệ thống; người bán được hệ thống trả lương ca. Không chuyển tiền giữa người chơi.`
Blocked states (button disabled + chip): `Hết lượt hôm nay với người này` · `Chưa đủ 38.000 đ` · `Người bán đang bận` · `Chỉ có khi chơi trực tuyến` (solo). Never mention the same-device rule (it silently does not count "khách thật").
Seller side: toast info `Khách thật · +38.000 đ vào két` (eat/fleet) or the normal job result (ride/repair/photo/tour, since they are paid as shifts).

---

## 14. Street-event toasts (G15 `street_events.js`)

Variant `EventToast` of the existing Toast: height 56, max width 420 PC / full − 24 phone, `glass` + `shadow-2`, leading 36 disc `teal-soft` with `{D2:event.<id>}` 20 (fallback `event` glyph), lead 15/20 700 + tail 14/20 `ink-2`, trailing quiet button `Chỉ đường` (44, PC key `G`).
Rules: show only for events in the player's current zone or an adjacent one, or relevant to the player's active job; at most 1 event toast per 2 real minutes; stays 6 s (info) and never covers the interaction prompt; everything else goes to the phone notification stack with the same copy. Muted in mini-games and dialogues (queued until exit).
Copy (lead · tail) for the 12 events, tail pattern `<khu> · còn <n> giờ phố`:

| Event id | Lead | Who benefits (2nd line in notification, body-s) |
|---|---|---|
| `rain_burst` | `Mưa rào bất chợt` | `Xe ôm, giao hàng đông khách` |
| `ship_in` | `Tàu vào cảng` | `Bốc xếp, cẩu, xe tải +20 %` |
| `breakdown` | `Xe chết máy giữa đường` | `Sửa xe · giúp đẩy được tình thân` |
| `lost_tourists` | `Khách du lịch lạc đường` | `Hướng dẫn viên, xe ôm` |
| `wedding` | `Đám cưới đi qua` | `Chụp ảnh, nem cua bể, quán gần đó` |
| `morning_market` | `Chợ phiên sáng` | `Bán hàng chợ, ẩm thực` |
| `fish_in` | `Cá về bến` | `Ngư dân bán giá cao, quán hải sản` |
| `rush_jam` | `Kẹt xe giờ tan tầm` | `Xe ôm luồn đường được thưởng` |
| `power_cut` | `Mất điện khu phố` | `Quán thắp nến, cà phê vỉa hè đông` |
| `temple_fest` | `Lễ ở đền` / `Lễ ở đình` | `Hướng dẫn viên, ẩm thực, ảnh` |
| `pet_rescue` | `Mèo trèo cây` / `Chim sổng lồng` | `Việc nhờ · tình thân` |
| `theatre_night` | `Đêm nhạc Nhà hát` | `Nghệ sĩ, quán quanh quảng trường` |

Example full toast: `Tàu vào cảng` · `Cảng Hoàng Diệu · còn 2 giờ phố` [Chỉ đường].
End toast is not shown (silent). Minimap: active event = `marker-diamond` (`sun`) with the event glyph, pulsing ring 1 s (no pulse with reduced motion / LITE).

---

## 15. Bus + ferry boarding (G15 `transit.js`)

Route identity (never colour alone): route capsule 28 × 20, radius 999, Saira 700 14 white-on-colour number: `01` teal, `02` accent, `03` green (night tokens). Ferry: `ferry` glyph capsule `Đò Bến Bính`.

### 15.1 At the stop (within the 6 × 2,5 m stop zone)
Interaction prompt (BC): `Chờ xe buýt` + key cap `E`. While waiting, glass card above the prompt 320 × 96 (phone full − 24):
- Rows per route serving this stop (max 3): capsule `02` + `Đi Ga – Chợ Sắt – Cảng` + right Saira `3 phút` (real) with sub `14:20 giờ phố`.
- Footer: `7.000 đ / lượt · xuống trạm nào cũng được`.
- Not enough money: chip error `Chưa đủ 7.000 đ` + tip `Đi bộ, hoặc nghỉ ghế đá cho đỡ mệt.`
Arrival: toast info `Xe 02 đã tới` and the prompt becomes `Lên xe · 7.000 đ` (E). Fare charged on boarding (idempotent).

### 15.2 On board
- Camera: seat view (G15). HUD hides the minimap tracker; shows a route strip top-centre (glass, 56 tall, max 560 / full − 24): horizontal line with stop dots (8 px; passed = filled `ink-2`, current/next = 12 px `sun` ring), next stop name HTML label `Trạm tiếp: Chợ Sắt` + Saira `1 phút`.
- Bottom-right button (48): `Xuống trạm tiếp` (toggle; when on: `Sẽ xuống ở Chợ Sắt` + `Huỷ`). PC key `E`.
- Phone opened while riding: Bản đồ shows the route line.
Ferry: same pattern, `5.000 đ / lượt`, strip shows 2 ends: `Bến Bính` ↔ `bờ bên kia` (G15 names the far pier from D7 map; copy slot `{pier_b}`), prompt `Lên đò · 5.000 đ`.

### 15.3 Map legend rows (see §16) for routes: three capsules + `Xe buýt 01, 02, 03 · 7.000 đ`; ferry row `Đò qua sông Cấm · 5.000 đ`.

---

## 16. Map legend + layer additions (G15 `map2/index.js`)

Layer toggles (existing legend sheet; new rows 56, `Toggle` style, glyph 24 left):

| Layer row (copy) | Default | Marker shape (`assets/markers`) | Fill token | Glyph inside (18 px, `on-accent`/white) | Label rule |
|---|---|---|---|---|---|
| `Xe buýt` | on | `marker-square` 24 px (stop) + route polyline 4 px | route colour per capsule | route number HTML (not glyph) | stop name on hover/tap |
| `Đò` | on | `marker-square` 24 | `teal` | `ferry` | pier name |
| `Biến cố phố` | on | `marker-diamond` 28 | `sun` | `{D2:event.<id>}` | lead + time left |
| `Việc làm` | on | `marker-circle` 24 | group family colour | `{D2:job.<id>}` | job name + rank |
| `Chỗ bán` | off | free front `marker-square` outline (`green` 2 px stroke, card fill) + `lot-front`; my places filled `accent` + `lot-front/stall/cart`; cart hotspot `marker-ring-dashed` 28 `sun-ink` | — | — | `Mặt tiền trống` / `Điểm đắt khách · 2/3 xe` |
| `Nhà của tôi` | on | `marker-house` 28 | `accent` | `home-pin` | `Nhà của bạn` |
| `Người quen` | off | `marker-pin` 28 | `green` | avatar initial (HTML) | name + `Quen` |
| `Đồ vật phố` | off | `marker-circle` 20 | `ink-2` | `seat`, `vending`, `fuel`, `tap`, `board`, tea stall `{D2:object.tea}` | object word |

Rules: shape tells the class (square = transit/lot, diamond = event, circle = job/object, house = home, pin = person, dashed ring = hotspot) so colour is never the only cue. Marker min hit 44 × 44 (padding around the visual). Cluster when > 6 markers within 48 px: `marker-circle` 32 `fill-quiet` + count Saira. LITE: no pulsing, max 60 markers drawn, others clustered.
Legend footer: `Giờ phố 14:05` + `gio-pho` glyph (links to §17).

---

## 17. "Giờ phố" settings row (G1 `settings4.js`)

Replaces the old time-mode picker in Cài đặt › Hiển thị. Read-only row 88 tall, `card`:
- Left 44 well `gio-pho` glyph (`sun-ink` day / `sun` night).
- Title 16/22 600: `Giờ phố`; value right Saira 22 `14:05`.
- Line 2 (body-s): `Buổi chiều · trời tối sau 48 phút thật` (night: `Buổi tối · trời sáng sau 22 phút thật`; 22–06: `Ca đêm (+15 % tiền ca)`).
- Info expander (quiet button `Giờ phố là gì?`) → text: `1 ngày ở phố dài khoảng 2 giờ thật: trời sáng 06:00–18:00, trời tối 18:00–06:00, mỗi nửa khoảng 1 giờ thật. Mọi người chơi trực tuyến cùng một giờ phố. Mỗi ngày thật giờ phố lệch dần, nên chơi cùng một giờ vẫn gặp đủ sáng, trưa, tối.`
- Existing row `Giao diện: Tự động theo giờ game · Ngày · Đêm` stays directly under it; rename its first option to `Tự động theo giờ phố`.
- Solo: same row, line 2 adds `· theo giờ máy`.

---

## 18. New G14 kit components (summary for `js/ui/v2kit.js` + `css/v2/kit.css`)

| Component | Size | Props | States |
|---|---|---|---|
| `RankBadge` | chip 24 / 32; glyph 16 / 20 | rank 0–3, label | none / small; colours: Học việc `ink-2` on `fill-quiet`, Thợ `teal` on `teal-soft`, Thợ cả `sun-ink` on `sun-soft`, Chủ `accent-ink` on `accent-soft` (night: glyph in the plain token on `fill-quiet`) |
| `OfferCard` | 358 × 132 | §1.2 slots | default, best (primary btn), locked, full, expired (fades 50 % + `Đã hết`) |
| `QualityBadge` (result only) | 72 circle | value 0,8–1,25 | scoring (skeleton), final, rank-up |
| `TillWidget` | 358 × 120 | value, cap, totalCap | empty, filling, full, collecting (count-up), error |
| `PriceBand` | row 76 (stepper) / slider 220 | base, step −4…+4 | default, disabled (item off) |
| `RelationMeter` | 358 × 64 (full) / pip 5 × 6 px (compact) | points, thresholds | per level, +n flash |
| `QueueCard` | 358 × 112 | zone, position, eta | waiting, offered (→ OfferCard sun), expired |
| `VehicleCard` | 358 × 168 | §4.1 | self, npc, idle, rented, broken |
| `ServicePrompt` | §13 | kind, facts, limit | ready, blocked(reason), busy |
| `EventToast` | 56 tall | event id, zone, time | info, queued |
| `RouteStrip` | 56 tall | stops[], current | waiting, riding, alighting |
| `CollectionTile` | 112 × 148 | state | open, unseen, pending, region-locked |
| `WeekStrip` | 358 × 72 | days[] | today, past, future |

All built from tokens; no hex outside the token file. All text HTML; SVG used only for glyphs and markers from `assets/`.

---

## 19. Acceptance checks for consumers (D1 conformance)

1. Each screen renders at 390 × 844 (Đầy and Nửa) and at PC 1280 × 800 (`F-PC` / `F-PCW`) with no horizontal scroll and no truncated Vietnamese label (ellipsis allowed only on place names in rows).
2. Hit targets ≥ 44 on touch; spacing ≥ 8 between targets.
3. Contrast: body text ≥ 4,5 : 1 on its ground in both themes (tokens already pass; any new overlay text on 3D uses `glass`/`glass-solid` grounds).
4. Every state readable without colour (screenshot in greyscale must still show: rank, relationship level, lot type, route number, condition word, offer state).
5. No `<text>`/`<tspan>` in any SVG (grep), no emoji (grep for U+1F300–U+1FAFF, U+2600–U+27BF), brand gate `tools/ci_brand_grep.mjs` clean on all copy.
6. Money and time strings follow §0.2 (game vs real time words).
7. TIER ≤ 1 / LITE: no `backdrop-filter`, thumbnails 96 px, no count-up, marker cap 60.

## 20. Decisions taken in D1 (owner may flip; all copy-level)
- D1-a: "Ví & cửa hàng" renamed "Ví & mua sắm"; "Sổ tem" renamed "Sổ Hải Phòng"; "Quán" launcher folded into "Cửa hàng".
- D1-b: NPC contacts is its own launcher "Người quen" (G0 registers `npc_contacts`), not a tab of Bạn bè, so players never confuse NPC with real friends.
- D1-c: Home grid grows to 4 × 5 (one launcher per app); dock stays removed (tray rule).
- D1-d: PC wide panel `F-PCW` (740 px) for management apps on screens ≥ 1280 × 760.
- D1-e: quality shown as number + word bands (Tạm được / Ổn / Khéo / Rất khéo), never stars.
