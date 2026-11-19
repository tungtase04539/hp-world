# NQHUD1 — inventory published before runtime changes

Base: b30550e718fcbcaa138acf820134dfae95ef351f. Packaged dist; Metal / Apple M5 Ultra; real taps and keyboard. Location setup uses the existing QA placement API. VI, day, first-visit device. Capture time: 2026-11-19T15:44:16.375Z

Counts below are visible DOM controls (including the minimap canvas under its toggle) and non-button text leaves. This deliberately records overlaps; it does not yet claim the final target/text-block budgets. Safe-area CDP API is unavailable in this Chrome; safe-area validation remains pending. GPU geometry signage is separate from DOM; unmeasured screen bounds are not counted as zero.

| Device | Situation | Visible controls | Text leaves |
|---|---|---:|---:|
| portrait | gate | 10 | 3 |
| portrait | yard | 9 | 3 |
| portrait | corridor | 6 | 3 |
| portrait | drum | 10 | 3 |
| portrait | teacher | 10 | 3 |
| portrait | room | 7 | 2 |
| landscape | gate | 10 | 3 |
| landscape | yard | 9 | 3 |
| landscape | corridor | 6 | 3 |
| landscape | drum | 10 | 3 |
| landscape | teacher | 10 | 3 |
| landscape | room | 7 | 2 |
| pc | gate | 12 | 4 |
| pc | yard | 11 | 4 |
| pc | corridor | 6 | 3 |
| pc | drum | 12 | 4 |
| pc | teacher | 12 | 4 |
| pc | room | 7 | 2 |

## Findings and planned rules

- Minimap canvas and its overlay toggle occupy the same rectangle: one effective map action, recorded twice by the raw inventory.
- Phone launcher, money, objective, chat, jump, vehicle and school More are permanent or repeat while walking. Move optional information/actions into one school hub, preserving original actions.
- The ceremony clock is permanent despite being useful only on demand. Move it into the hub schedule.
- Corridor toast overlaps the room title at the top. Consolidate notices in the top strip and remove the permanent title/help card.
- Room arrows are the only touch movement owner; retain movement through a joystick adapter before collapsing their panel.
- PC has the same school controls plus perimeter HUD. Campus-only scope will preserve city and vehicle behavior.
- Keep one context action from the existing providers; preserve doorway hooks. Activities close peer panels through their public UI methods.
- Full room names stay in the hub; world signage proximity remains to be measured. Door/wayfinding labels currently share one merged mesh (js/nq/world/door_signs.js). Portrait text is baked in room geometry.
- Flag interaction on this base is salute (js/nq/yard/acts.js); no separate flag minigame entry point exists.

## Action → destination plan

| Existing action | Owner | Planned place |
|---|---|---|
| role / name / year | nq/role/picker | hub |
| uniform | nq/role/uniform | hub |
| visit passport / role tasks / keepsake | nq/glue/view | hub |
| schedule / countdown / captions | nq/glue/clock + view | hub |
| drum | nq/world/drum | near context + hub directions |
| claim flowers / talk / give | nq/world/interactions + teachers/talk | near context + hub directions |
| board / gratitude wall | nq/board + nq/wall | near context + hub directions |
| timeline | nq/timeline/ui | near teacher + hub |
| class photo | nq/classphoto/ui | near context + hub directions |
| salute / applause | nq/yard/acts | context + hub |
| room doors / seats / exhibits / furniture / leave | nq/interior/controller | context + hub room actions |
| map / phone / wallet / quests / chat / voice / help / settings / vehicle / jump | existing host modules | preserved launcher/map + hub |

## Full DOM inventory (rectangles in CSS pixels)

All shown buttons are locally actionable unless an overlapping surface blocks input; original action eligibility is preserved. Raw JSON includes the actionable flag, exact selector, surface areas and screenshots.

### portrait · gate

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| #phoneLauncher 1 | js/phone/registry.js | 12,60,44,44 | 0.48 |
| button.u3-pc-money.u3-glass 40.000 đ | js/ui/game-hud.js + lean-hud.js | 103,60,92,44 | 1.01 |
| button.hud-toggle Thu gọn bản đồ thành la bàn | js/ui/game-hud.js + lean-hud.js | 362,60,56,56 | 0.78 |
| #minimap Mở bản đồ lớn | js/ui/game-hud.js + lean-hud.js | 362,60,56,56 | 0.78 |
| button.hud-objective-open Ngắm địa danh / ↗ Đông Bắc · 245 m | js/ui/game-hud.js | 12,112,303,44 | 3.33 |
| #ctxBtn Vào trường | js/ui/touch.js | 338,804,64,64 | 1.02 |
| #btnJumpT Nhảy | js/ui/touch.js | 260,812,48,48 | 0.57 |
| #btnRideT Gọi xe | js/ui/touch.js | 346,722,48,48 | 0.57 |
| #touchChatT Trò chuyện · giữ để mở câu nói nhanh | js/ui/touch.js | 13,644,48,48 | 0.57 |
| button.nq-chip.nqControlsMenu Thêm | js/nq/glue/view.js | 344,224,74,44 | 0.81 |
| #clock 10:00 | js/ui/game-hud.js + lean-hud.js | 56,72,39,20 | 0.2 |
| strong. Xong một bước: Bước qua cổng trường. Còn 6 bước nữa là nhận kỷ niệm chương. | host / #toast | 49,12,333,33 | 2.74 |
| span. Lễ tri ân tiếp theo lúc 12:00 · còn 4 giờ 00 phút | js/nq/glue/view.js | 134,276,284,44 | 3.14 |

### portrait · yard

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| #phoneLauncher 1 | js/phone/registry.js | 12,60,44,44 | 0.48 |
| button.u3-pc-money.u3-glass 40.000 đ | js/ui/game-hud.js + lean-hud.js | 103,60,92,44 | 1.01 |
| button.hud-toggle Thu gọn bản đồ thành la bàn | js/ui/game-hud.js + lean-hud.js | 362,60,56,56 | 0.78 |
| #minimap Mở bản đồ lớn | js/ui/game-hud.js + lean-hud.js | 362,60,56,56 | 0.78 |
| button.hud-objective-open Ngắm địa danh / ↗ Đông Bắc · 289 m | js/ui/game-hud.js | 12,112,304,44 | 3.34 |
| #btnJumpT Nhảy | js/ui/touch.js | 260,812,48,48 | 0.57 |
| #btnRideT Gọi xe | js/ui/touch.js | 346,722,48,48 | 0.57 |
| #touchChatT Trò chuyện · giữ để mở câu nói nhanh | js/ui/touch.js | 13,644,48,48 | 0.57 |
| button.nq-chip.nqControlsMenu Thêm | js/nq/glue/view.js | 344,224,74,44 | 0.81 |
| #clock 10:00 | js/ui/game-hud.js + lean-hud.js | 56,72,39,20 | 0.2 |
| strong. Xong một bước: Bước qua cổng trường. Còn 6 bước nữa là nhận kỷ niệm chương. | host / #toast | 49,12,333,33 | 2.74 |
| span. Lễ tri ân tiếp theo lúc 12:00 · còn 4 giờ 00 phút | js/nq/glue/view.js | 134,276,284,44 | 3.14 |

### portrait · corridor

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| button.pc-btn.nqMove ← | js/nq/interior/panel.js | 12,800,48,48 | 0.57 |
| button.pc-btn.nqMove ↑ | js/nq/interior/panel.js | 66,746,48,48 | 0.57 |
| button.pc-btn.nqMove ↓ | js/nq/interior/panel.js | 66,800,48,48 | 0.57 |
| button.pc-btn.nqMove → | js/nq/interior/panel.js | 120,800,48,48 | 0.57 |
| button.pc-btn.nqPrimary Vào phòng truyền thống | js/nq/interior/panel.js | 12,876,312,44 | 3.43 |
| button.pc-btn.nqLeave Rời phòng | js/nq/interior/panel.js | 332,876,86,44 | 0.94 |
| strong. Xong một bước: Bước qua cổng trường. Còn 6 bước nữa là nhận kỷ niệm chương. | host / #toast | 49,12,333,33 | 2.74 |
| h2.nqTitle Hành lang | js/nq/interior/panel.js | 27,23,376,26 | 2.48 |
| p.nqHelp Chạm các mũi tên để đi · Chạm nút để tương tác | js/nq/interior/panel.js | 27,54,376,18 | 1.69 |

### portrait · drum

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| #phoneLauncher 1 | js/phone/registry.js | 12,60,44,44 | 0.48 |
| button.u3-pc-money.u3-glass 40.000 đ | js/ui/game-hud.js + lean-hud.js | 103,60,92,44 | 1.01 |
| button.hud-toggle Thu gọn bản đồ thành la bàn | js/ui/game-hud.js + lean-hud.js | 362,60,56,56 | 0.78 |
| #minimap Mở bản đồ lớn | js/ui/game-hud.js + lean-hud.js | 362,60,56,56 | 0.78 |
| button.hud-objective-open Ngắm địa danh / ↗ Đông Bắc · 275 m | js/ui/game-hud.js | 12,112,302,44 | 3.32 |
| #ctxBtn Đánh trống | js/ui/touch.js | 338,804,64,64 | 1.02 |
| #btnJumpT Nhảy | js/ui/touch.js | 260,812,48,48 | 0.57 |
| #btnRideT Gọi xe | js/ui/touch.js | 346,722,48,48 | 0.57 |
| #touchChatT Trò chuyện · giữ để mở câu nói nhanh | js/ui/touch.js | 13,644,48,48 | 0.57 |
| button.nq-chip.nqControlsMenu Thêm | js/nq/glue/view.js | 344,224,74,44 | 0.81 |
| #clock 10:00 | js/ui/game-hud.js + lean-hud.js | 56,72,39,20 | 0.2 |
| strong. Trường THPT Ngô Quyền | host / #toast | 147,16,160,16 | 0.64 |
| span. Lễ tri ân tiếp theo lúc 12:00 · còn 4 giờ 00 phút | js/nq/glue/view.js | 134,276,284,44 | 3.14 |

### portrait · teacher

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| #phoneLauncher 1 | js/phone/registry.js | 12,60,44,44 | 0.48 |
| button.u3-pc-money.u3-glass 40.000 đ | js/ui/game-hud.js + lean-hud.js | 103,60,92,44 | 1.01 |
| button.hud-toggle Thu gọn bản đồ thành la bàn | js/ui/game-hud.js + lean-hud.js | 362,60,56,56 | 0.78 |
| #minimap Mở bản đồ lớn | js/ui/game-hud.js + lean-hud.js | 362,60,56,56 | 0.78 |
| button.hud-objective-open Ngắm địa danh / ↗ Đông Bắc · 249 m | js/ui/game-hud.js | 12,112,304,44 | 3.34 |
| #ctxBtn Nhận hoa | js/ui/touch.js | 338,804,64,64 | 1.02 |
| #btnJumpT Nhảy | js/ui/touch.js | 260,812,48,48 | 0.57 |
| #btnRideT Gọi xe | js/ui/touch.js | 346,722,48,48 | 0.57 |
| #touchChatT Trò chuyện · giữ để mở câu nói nhanh | js/ui/touch.js | 13,644,48,48 | 0.57 |
| button.nq-chip.nqControlsMenu Thêm | js/nq/glue/view.js | 344,224,74,44 | 0.81 |
| #clock 10:00 | js/ui/game-hud.js + lean-hud.js | 56,72,39,20 | 0.2 |
| strong. Trường THPT Ngô Quyền | host / #toast | 147,16,160,16 | 0.64 |
| span. Lễ tri ân tiếp theo lúc 12:00 · còn 4 giờ 00 phút | js/nq/glue/view.js | 134,276,284,44 | 3.14 |

### portrait · room

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| button.pc-btn.nqMove ← | js/nq/interior/panel.js | 12,800,48,48 | 0.57 |
| button.pc-btn.nqMove ↑ | js/nq/interior/panel.js | 66,746,48,48 | 0.57 |
| button.pc-btn.nqMove ↓ | js/nq/interior/panel.js | 66,800,48,48 | 0.57 |
| button.pc-btn.nqMove → | js/nq/interior/panel.js | 120,800,48,48 | 0.57 |
| button.pc-btn.nqPrimary Ngồi vào chỗ | js/nq/interior/panel.js | 12,876,249,44 | 2.73 |
| button.pc-btn.nqMore Thêm | js/nq/interior/panel.js | 267,876,58,44 | 0.63 |
| button.pc-btn.nqLeave Rời phòng | js/nq/interior/panel.js | 332,876,86,44 | 0.94 |
| h2.nqTitle Lớp học | js/nq/interior/panel.js | 27,23,376,26 | 2.48 |
| p.nqHelp Chạm các mũi tên để đi · Chạm nút để tương tác | js/nq/interior/panel.js | 27,54,376,18 | 1.69 |

### landscape · gate

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| #phoneLauncher 1 | js/phone/registry.js | 60,60,44,44 | 0.48 |
| button.u3-pc-money.u3-glass 40.000 đ | js/ui/game-hud.js + lean-hud.js | 151,60,92,44 | 1.01 |
| button.hud-toggle Thu gọn bản đồ thành la bàn | js/ui/game-hud.js + lean-hud.js | 816,60,56,56 | 0.78 |
| #minimap Mở bản đồ lớn | js/ui/game-hud.js + lean-hud.js | 816,60,56,56 | 0.78 |
| button.hud-objective-open Ngắm địa danh / ↗ Đông Bắc · 245 m | js/ui/game-hud.js | 60,112,303,44 | 3.33 |
| #ctxBtn Vào trường | js/ui/touch.js | 800,342,64,64 | 1.02 |
| #btnJumpT Nhảy | js/ui/touch.js | 724,350,48,48 | 0.57 |
| #btnRideT Gọi xe | js/ui/touch.js | 808,270,48,48 | 0.57 |
| #touchChatT Trò chuyện · giữ để mở câu nói nhanh | js/ui/touch.js | 61,172,48,48 | 0.57 |
| button.nq-chip.nqControlsMenu Thêm | js/nq/glue/view.js | 846,118,74,44 | 0.81 |
| #clock 10:00 | js/ui/game-hud.js + lean-hud.js | 104,72,39,20 | 0.2 |
| strong. Xong một bước: Bước qua cổng trường. Còn 6 bước nữa là nhận kỷ niệm chương. | host / #toast | 285,11,375,33 | 3.09 |
| span. Lễ tri ân tiếp theo lúc 12:00 · còn 4 giờ 00 phút | js/nq/glue/view.js | 627,170,294,28 | 2.06 |

### landscape · yard

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| #phoneLauncher 1 | js/phone/registry.js | 60,60,44,44 | 0.48 |
| button.u3-pc-money.u3-glass 40.000 đ | js/ui/game-hud.js + lean-hud.js | 151,60,92,44 | 1.01 |
| button.hud-toggle Thu gọn bản đồ thành la bàn | js/ui/game-hud.js + lean-hud.js | 816,60,56,56 | 0.78 |
| #minimap Mở bản đồ lớn | js/ui/game-hud.js + lean-hud.js | 816,60,56,56 | 0.78 |
| button.hud-objective-open Ngắm địa danh / ↗ Đông Bắc · 289 m | js/ui/game-hud.js | 60,112,304,44 | 3.34 |
| #btnJumpT Nhảy | js/ui/touch.js | 724,350,48,48 | 0.57 |
| #btnRideT Gọi xe | js/ui/touch.js | 808,270,48,48 | 0.57 |
| #touchChatT Trò chuyện · giữ để mở câu nói nhanh | js/ui/touch.js | 61,172,48,48 | 0.57 |
| button.nq-chip.nqControlsMenu Thêm | js/nq/glue/view.js | 846,118,74,44 | 0.81 |
| #clock 10:00 | js/ui/game-hud.js + lean-hud.js | 104,72,39,20 | 0.2 |
| strong. Xong một bước: Bước qua cổng trường. Còn 6 bước nữa là nhận kỷ niệm chương. | host / #toast | 285,11,375,33 | 3.09 |
| span. Lễ tri ân tiếp theo lúc 12:00 · còn 4 giờ 00 phút | js/nq/glue/view.js | 627,170,294,28 | 2.06 |

### landscape · corridor

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| button.pc-btn.nqMove ← | js/nq/interior/panel.js | 12,298,48,48 | 0.57 |
| button.pc-btn.nqMove ↑ | js/nq/interior/panel.js | 66,244,48,48 | 0.57 |
| button.pc-btn.nqMove ↓ | js/nq/interior/panel.js | 66,298,48,48 | 0.57 |
| button.pc-btn.nqMove → | js/nq/interior/panel.js | 120,298,48,48 | 0.57 |
| button.pc-btn.nqPrimary Vào phòng truyền thống | js/nq/interior/panel.js | 12,374,814,44 | 8.94 |
| button.pc-btn.nqLeave Rời phòng | js/nq/interior/panel.js | 834,374,86,44 | 0.94 |
| strong. Xong một bước: Bước qua cổng trường. Còn 6 bước nữa là nhận kỷ niệm chương. | host / #toast | 285,11,375,33 | 3.09 |
| h2.nqTitle Hành lang | js/nq/interior/panel.js | 27,23,390,26 | 2.57 |
| p.nqHelp Chạm các mũi tên để đi · Chạm nút để tương tác | js/nq/interior/panel.js | 27,54,390,18 | 1.75 |

### landscape · drum

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| #phoneLauncher 1 | js/phone/registry.js | 60,60,44,44 | 0.48 |
| button.u3-pc-money.u3-glass 40.000 đ | js/ui/game-hud.js + lean-hud.js | 151,60,92,44 | 1.01 |
| button.hud-toggle Thu gọn bản đồ thành la bàn | js/ui/game-hud.js + lean-hud.js | 816,60,56,56 | 0.78 |
| #minimap Mở bản đồ lớn | js/ui/game-hud.js + lean-hud.js | 816,60,56,56 | 0.78 |
| button.hud-objective-open Ngắm địa danh / ↗ Đông Bắc · 275 m | js/ui/game-hud.js | 60,112,302,44 | 3.32 |
| #ctxBtn Đánh trống | js/ui/touch.js | 800,342,64,64 | 1.02 |
| #btnJumpT Nhảy | js/ui/touch.js | 724,350,48,48 | 0.57 |
| #btnRideT Gọi xe | js/ui/touch.js | 808,270,48,48 | 0.57 |
| #touchChatT Trò chuyện · giữ để mở câu nói nhanh | js/ui/touch.js | 61,172,48,48 | 0.57 |
| button.nq-chip.nqControlsMenu Thêm | js/nq/glue/view.js | 846,118,74,44 | 0.81 |
| #clock 10:00 | js/ui/game-hud.js + lean-hud.js | 104,72,39,20 | 0.2 |
| strong. Trường THPT Ngô Quyền | host / #toast | 398,16,160,16 | 0.64 |
| span. Lễ tri ân tiếp theo lúc 12:00 · còn 4 giờ 00 phút | js/nq/glue/view.js | 627,170,294,28 | 2.06 |

### landscape · teacher

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| #phoneLauncher 1 | js/phone/registry.js | 60,60,44,44 | 0.48 |
| button.u3-pc-money.u3-glass 40.000 đ | js/ui/game-hud.js + lean-hud.js | 151,60,92,44 | 1.01 |
| button.hud-toggle Thu gọn bản đồ thành la bàn | js/ui/game-hud.js + lean-hud.js | 816,60,56,56 | 0.78 |
| #minimap Mở bản đồ lớn | js/ui/game-hud.js + lean-hud.js | 816,60,56,56 | 0.78 |
| button.hud-objective-open Ngắm địa danh / ↗ Đông Bắc · 249 m | js/ui/game-hud.js | 60,112,304,44 | 3.34 |
| #ctxBtn Nhận hoa | js/ui/touch.js | 800,342,64,64 | 1.02 |
| #btnJumpT Nhảy | js/ui/touch.js | 724,350,48,48 | 0.57 |
| #btnRideT Gọi xe | js/ui/touch.js | 808,270,48,48 | 0.57 |
| #touchChatT Trò chuyện · giữ để mở câu nói nhanh | js/ui/touch.js | 61,172,48,48 | 0.57 |
| button.nq-chip.nqControlsMenu Thêm | js/nq/glue/view.js | 846,118,74,44 | 0.81 |
| #clock 10:00 | js/ui/game-hud.js + lean-hud.js | 104,72,39,20 | 0.2 |
| strong. Trường THPT Ngô Quyền | host / #toast | 398,16,160,16 | 0.64 |
| span. Lễ tri ân tiếp theo lúc 12:00 · còn 4 giờ 00 phút | js/nq/glue/view.js | 627,170,294,28 | 2.06 |

### landscape · room

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| button.pc-btn.nqMove ← | js/nq/interior/panel.js | 12,298,48,48 | 0.57 |
| button.pc-btn.nqMove ↑ | js/nq/interior/panel.js | 66,244,48,48 | 0.57 |
| button.pc-btn.nqMove ↓ | js/nq/interior/panel.js | 66,298,48,48 | 0.57 |
| button.pc-btn.nqMove → | js/nq/interior/panel.js | 120,298,48,48 | 0.57 |
| button.pc-btn.nqPrimary Ngồi vào chỗ | js/nq/interior/panel.js | 12,374,751,44 | 8.24 |
| button.pc-btn.nqMore Thêm | js/nq/interior/panel.js | 769,374,58,44 | 0.63 |
| button.pc-btn.nqLeave Rời phòng | js/nq/interior/panel.js | 834,374,86,44 | 0.94 |
| h2.nqTitle Lớp học | js/nq/interior/panel.js | 27,23,390,26 | 2.57 |
| p.nqHelp Chạm các mũi tên để đi · Chạm nút để tương tác | js/nq/interior/panel.js | 27,54,390,18 | 1.75 |

### pc · gate

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| #phoneLauncher 1 / P | js/phone/registry.js | 24,24,44,44 | 0.09 |
| button.u3-pc-money.u3-glass 40.000 đ | js/ui/game-hud.js + lean-hud.js | 149,24,104,44 | 0.22 |
| button.hud-toggle M | js/ui/game-hud.js + lean-hud.js | 1808,172,32,32 | 0.05 |
| #minimap Mở bản đồ lớn | js/ui/game-hud.js + lean-hud.js | 1755,27,144,144 | 1 |
| button.hud-toggle T | js/ui/game-hud.js + lean-hud.js | 24,1008,48,48 | 0.11 |
| button.hud-objective-open Ngắm địa danh / ↗ Đông Bắc · 245 m | js/ui/game-hud.js | 25,77,398,44 | 0.84 |
| #prompt E — Vào thăm trường | host / #prompt | 840,984,239,56 | 0.65 |
| button. Làm sau | js/ui/resident-coach.js | 459,128,44,44 | 0.09 |
| [data-nq-control="role"] Chọn vai tham quan | js/nq/glue/view.js | 1113,184,185,44 | 0.39 |
| [data-nq-control="tasks"] Hoạt động của bạn | js/nq/glue/view.js | 1306,184,180,44 | 0.38 |
| [data-nq-control="uniform"] Bật/tắt đồng phục | js/nq/glue/view.js | 1495,184,177,44 | 0.38 |
| [data-nq-control="visit"] Về thăm trường: 1/7 bước | js/nq/glue/view.js | 1680,184,228,44 | 0.48 |
| #clock 10:00 | js/ui/game-hud.js + lean-hud.js | 100,24,41,44 | 0.09 |
| strong. Xong một bước: Bước qua cổng trường. Còn 6 bước nữa là nhận kỷ niệm chương. | host / #toast | 695,37,559,18 | 0.49 |
| p. Đi vài bước quanh quảng trường cho quen chân. | js/ui/resident-coach.js | 37,139,416,22 | 0.45 |
| span. Lễ tri ân tiếp theo lúc 12:00 · còn 4 giờ 00 phút | js/nq/glue/view.js | 1565,236,343,33 | 0.54 |

### pc · yard

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| #phoneLauncher 1 / P | js/phone/registry.js | 24,24,44,44 | 0.09 |
| button.u3-pc-money.u3-glass 40.000 đ | js/ui/game-hud.js + lean-hud.js | 149,24,104,44 | 0.22 |
| button.hud-toggle M | js/ui/game-hud.js + lean-hud.js | 1808,172,32,32 | 0.05 |
| #minimap Mở bản đồ lớn | js/ui/game-hud.js + lean-hud.js | 1755,27,144,144 | 1 |
| button.hud-toggle T | js/ui/game-hud.js + lean-hud.js | 24,1008,48,48 | 0.11 |
| button.hud-objective-open Ngắm địa danh / ↗ Đông Bắc · 289 m | js/ui/game-hud.js | 25,77,398,44 | 0.84 |
| button. Làm sau | js/ui/resident-coach.js | 459,128,44,44 | 0.09 |
| [data-nq-control="role"] Chọn vai tham quan | js/nq/glue/view.js | 1113,184,185,44 | 0.39 |
| [data-nq-control="tasks"] Hoạt động của bạn | js/nq/glue/view.js | 1306,184,180,44 | 0.38 |
| [data-nq-control="uniform"] Bật/tắt đồng phục | js/nq/glue/view.js | 1495,184,177,44 | 0.38 |
| [data-nq-control="visit"] Về thăm trường: 1/7 bước | js/nq/glue/view.js | 1680,184,228,44 | 0.48 |
| #clock 10:00 | js/ui/game-hud.js + lean-hud.js | 100,24,41,44 | 0.09 |
| strong. Xong một bước: Bước qua cổng trường. Còn 6 bước nữa là nhận kỷ niệm chương. | host / #toast | 695,37,559,18 | 0.49 |
| p. Đi vài bước quanh quảng trường cho quen chân. | js/ui/resident-coach.js | 37,139,416,22 | 0.45 |
| span. Lễ tri ân tiếp theo lúc 12:00 · còn 4 giờ 00 phút | js/nq/glue/view.js | 1565,236,343,33 | 0.54 |

### pc · corridor

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| button.pc-btn.nqMove ← | js/nq/interior/panel.js | 12,948,48,48 | 0.11 |
| button.pc-btn.nqMove ↑ | js/nq/interior/panel.js | 66,894,48,48 | 0.11 |
| button.pc-btn.nqMove ↓ | js/nq/interior/panel.js | 66,948,48,48 | 0.11 |
| button.pc-btn.nqMove → | js/nq/interior/panel.js | 120,948,48,48 | 0.11 |
| button.pc-btn.nqPrimary E · Vào phòng truyền thống | js/nq/interior/panel.js | 12,1024,1802,44 | 3.82 |
| button.pc-btn.nqLeave Rời phòng | js/nq/interior/panel.js | 1822,1024,86,44 | 0.18 |
| strong. Trường THPT Ngô Quyền | host / #toast | 889,37,172,18 | 0.15 |
| h2.nqTitle Hành lang | js/nq/interior/panel.js | 27,23,390,26 | 0.5 |
| p.nqHelp WASD / phím mũi tên để đi · E để tương tác | js/nq/interior/panel.js | 27,54,390,18 | 0.34 |

### pc · drum

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| #phoneLauncher 1 / P | js/phone/registry.js | 24,24,44,44 | 0.09 |
| button.u3-pc-money.u3-glass 40.000 đ | js/ui/game-hud.js + lean-hud.js | 149,24,104,44 | 0.22 |
| button.hud-toggle M | js/ui/game-hud.js + lean-hud.js | 1808,172,32,32 | 0.05 |
| #minimap Mở bản đồ lớn | js/ui/game-hud.js + lean-hud.js | 1755,27,144,144 | 1 |
| button.hud-toggle T | js/ui/game-hud.js + lean-hud.js | 24,1008,48,48 | 0.11 |
| button.hud-objective-open Ngắm địa danh / ↗ Đông Bắc · 275 m | js/ui/game-hud.js | 25,77,398,44 | 0.84 |
| #prompt E — Đánh trống | host / #prompt | 862,984,195,56 | 0.53 |
| button. Làm sau | js/ui/resident-coach.js | 459,128,44,44 | 0.09 |
| [data-nq-control="role"] Chọn vai tham quan | js/nq/glue/view.js | 1113,184,185,44 | 0.39 |
| [data-nq-control="tasks"] Hoạt động của bạn | js/nq/glue/view.js | 1306,184,180,44 | 0.38 |
| [data-nq-control="uniform"] Bật/tắt đồng phục | js/nq/glue/view.js | 1495,184,177,44 | 0.38 |
| [data-nq-control="visit"] Về thăm trường: 1/7 bước | js/nq/glue/view.js | 1680,184,228,44 | 0.48 |
| #clock 10:00 | js/ui/game-hud.js + lean-hud.js | 100,24,41,44 | 0.09 |
| strong. Đã khám phá: Trường THPT Ngô Quyền (1/23) | host / #toast | 815,37,321,18 | 0.28 |
| p. Đi vài bước quanh quảng trường cho quen chân. | js/ui/resident-coach.js | 37,139,416,22 | 0.45 |
| span. Lễ tri ân tiếp theo lúc 12:00 · còn 4 giờ 00 phút | js/nq/glue/view.js | 1565,236,343,33 | 0.54 |

### pc · teacher

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| #phoneLauncher 1 / P | js/phone/registry.js | 24,24,44,44 | 0.09 |
| button.u3-pc-money.u3-glass 40.000 đ | js/ui/game-hud.js + lean-hud.js | 149,24,104,44 | 0.22 |
| button.hud-toggle M | js/ui/game-hud.js + lean-hud.js | 1808,172,32,32 | 0.05 |
| #minimap Mở bản đồ lớn | js/ui/game-hud.js + lean-hud.js | 1755,27,144,144 | 1 |
| button.hud-toggle T | js/ui/game-hud.js + lean-hud.js | 24,1008,48,48 | 0.11 |
| button.hud-objective-open Ngắm địa danh / ↗ Đông Bắc · 249 m | js/ui/game-hud.js | 25,77,398,44 | 0.84 |
| #prompt E — Nhận hoa tri ân | host / #prompt | 847,984,227,56 | 0.61 |
| button. Làm sau | js/ui/resident-coach.js | 459,128,44,44 | 0.09 |
| [data-nq-control="role"] Chọn vai tham quan | js/nq/glue/view.js | 1113,184,185,44 | 0.39 |
| [data-nq-control="tasks"] Hoạt động của bạn | js/nq/glue/view.js | 1306,184,180,44 | 0.38 |
| [data-nq-control="uniform"] Bật/tắt đồng phục | js/nq/glue/view.js | 1495,184,177,44 | 0.38 |
| [data-nq-control="visit"] Về thăm trường: 1/7 bước | js/nq/glue/view.js | 1680,184,228,44 | 0.48 |
| #clock 10:00 | js/ui/game-hud.js + lean-hud.js | 100,24,41,44 | 0.09 |
| strong. Đã khám phá: Trường THPT Ngô Quyền (1/23) | host / #toast | 815,37,321,18 | 0.28 |
| p. Đi vài bước quanh quảng trường cho quen chân. | js/ui/resident-coach.js | 37,139,416,22 | 0.45 |
| span. Lễ tri ân tiếp theo lúc 12:00 · còn 4 giờ 00 phút | js/nq/glue/view.js | 1565,236,343,33 | 0.54 |

### pc · room

| Element / copy | Owner | x,y,w,h | Screen % |
|---|---|---|---:|
| button.pc-btn.nqMove ← | js/nq/interior/panel.js | 12,948,48,48 | 0.11 |
| button.pc-btn.nqMove ↑ | js/nq/interior/panel.js | 66,894,48,48 | 0.11 |
| button.pc-btn.nqMove ↓ | js/nq/interior/panel.js | 66,948,48,48 | 0.11 |
| button.pc-btn.nqMove → | js/nq/interior/panel.js | 120,948,48,48 | 0.11 |
| button.pc-btn.nqPrimary E · Ngồi vào chỗ | js/nq/interior/panel.js | 12,1024,1739,44 | 3.69 |
| button.pc-btn.nqMore Thêm | js/nq/interior/panel.js | 1757,1024,58,44 | 0.12 |
| button.pc-btn.nqLeave Rời phòng | js/nq/interior/panel.js | 1822,1024,86,44 | 0.18 |
| h2.nqTitle Lớp học | js/nq/interior/panel.js | 27,23,390,26 | 0.5 |
| p.nqHelp WASD / phím mũi tên để đi · E để tương tác | js/nq/interior/panel.js | 27,54,390,18 | 0.34 |

Implementation and remaining proof are in NQHUD1_REPORT.md.
