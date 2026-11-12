# NQ00 — hợp đồng chung, tọa độ khuôn viên, kit dựng phòng

Base và SHA của hai capture: `c414b9d7c6d39c197c7f5bb4cb8213d551c26f86`. Nhánh: `mac/NQ00`. Commit code: `740417ad9432c47bfde46e6542af8851eca512e2`. Mọi đối chiếu dùng base ghim này. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/NQ00/` (E). SHA-256 fixture live: `83d902876ee5a24a86506189cc7b2c89aaa1f8fbf17c7a6f1e56f14574b9bf3c`. Hash các nguồn: `E/source_hashes.json`; commit cuối: `E/commit.txt`.

## Hợp đồng API

`js/nq/contract.js` không import hoặc đăng ký listener khi nạp. `NQ_EVENT='hp3d:nq'`; `EVENT_TYPES` là object đóng băng, key bằng value: `gate_enter`, `flag_visit`, `exhibit_view`, `seat`, `board_post`, `flower_given`, `show_watched`, `ceremony_phase`, `photo_taken`, `badge_earned`. Comment cạnh export ghi các trường detail. `emit(type, detail={}, target=window)` phát `CustomEvent`, ép detail.type bằng type đã kiểm tra và trả kết quả dispatch. `onNq(fn, target=window)` gọi `fn(detail,event)`, trả hàm tháo listener có thể gọi nhiều lần.

`CELL_IDS` đóng băng gồm `HANH_LANG=nq_hanh_lang`, `TRUYEN_THONG=nq_truyen_thong`, `LOP_HOC=nq_lop_hoc`, `HOI_TRUONG=nq_hoi_truong`. `STORAGE_KEYS` có key `board`, `flowers`, `visit`, `role`, `wall`; value theo mẫu `hp3d.nq.<key>.v1`. `L(obj,lang)` chuẩn NFC, chọn en nếu có nội dung, còn lại vi; từ chối non-object/array. Nội dung hiển thị do các JSON `{vi,en}` cung cấp; các module này không chứa literal tiếng Việt.

`validateCell(cell)` trả `{ok,errors}`; `assertCell` trả chính cell hợp lệ hoặc ném TypeError. Kích thước là mét dương, hữu hạn; id cell theo `nq_*`; id duy nhất xuyên walls/rects/pointsOut/seats. Tọa độ và phần hình học sau xoay phải nằm trong phòng. Label tùy chọn, khi có phải đủ vi/en. Ba cấu hình sáng day/dusk/night phải là object. Điểm `cell_link` cần `o.to` dạng id cell; `exit`/`leave` cần `o.to='world'`.

Quy ước dữ liệu đã cài:

- Gốc trên trái, +x sang phải, +z vào phòng; rect.x/z là góc min, rect.w/d là footprint trước xoay. `o.rot`, `yaw`, `rx/ry/rz` tính bằng độ; rect xoay quanh tâm, `o.y` là cao độ.
- Wall là `{id,side:'N'|'E'|'S'|'W',from,to,y?,h?,o?}`. Kit dựng các đoạn N/W, mặc định cả cạnh nếu không khai báo đoạn; E/S là kerb cutaway.
- `parts[key]` là mảng `{t:'box'|'cyl',p:[x,y,z],s:[sx,sy,sz],m,c,rx?,ry?,rz?}`. p là tâm. Box có ba kích thước; cyl có đường kính x, chiều cao y, đường kính z. Màu là token trong `cell.palette` hoặc `#rrggbb`; palette dùng hex 6 chữ số. Rect chọn `key`, fallback `prop`.
- `MATERIAL_CLASSES`: stucco, wood, metal, glass, fabric, floor, chalkboard, paper, plant, emissive, matte.

`kit.js` chỉ import `three`. `checkTier` nhận integer 0–3. `createTracker().own(resource)` nhận quyền sở hữu, khử trùng lặp, dispose tất cả đúng một lần kể cả khi một resource báo lỗi. `materialFor` dùng vật liệu nhẹ T0/T1 và environment cube tự tạo tại T2/T3; các mesh không cast/receive shadow. `mergeParts` trả Group với một Mesh mỗi class; `instanced` trả Group các InstancedMesh mỗi class, nhận cùng palette/options và `transforms` là rect hoặc Matrix4. Khi không truyền tracker, Group cung cấp `userData.nqDispose()`.

`buildCellGroup(cell,{tier})` trả `{group,cell,stats(),dispose()}`. Sàn, tường sau/trái, kerb trước/phải và props được gom; kerb mang `userData.nqCutaway`. `measure` giữ đúng semantics special kit: duyệt mesh đang visible, nhân triangle theo instance count. `canvasTexture` nhận factory canvas tiêm được và tracker; `fontReady` nạp ba family hiện có của UI3 rồi chờ document.fonts.ready khi có. Viewer dùng lại CSS font đã có.

## SITE và quy tắc suy ra

Capture game thật qua HTTP server riêng `127.0.0.1:0`, Chromium hệ thống, gpulock và ANGLE Metal. Cả T1/T3 ghi GPU `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Game đã có `__hp.teleport`, `lmProc.built.thptnq`, được bấm Start và pin quality. Có 19 ring, đúng bằng layout.solids, và đúng một collider proc trong POLY, r=0.4. Header `site.js` chỉ ghi SHA/tier/lệnh tái sinh; GPU chỉ nằm trong fixture/bằng chứng/báo cáo.

`SIDES` dùng các cực hình học của polygon RAW; t là hướng dọc cạnh, n hướng vào trong. `toWorld(u,v,side='N')`, `toSide(x,z,side='N')` dùng frame chuẩn hóa, `POLY` khớp chính xác `LM_POLY.thptnq`; `inSite` gồm biên. SITE/POLY/SIDES được đóng băng sâu, tọa độ capture làm tròn 0.001 m. `inYard(x,z,margin)` kiểm trong frame N.

| Mốc | x | z | Δ T1/T3 (m) |
|---|---:|---:|---:|
| gate | -198.254 | 274.601 | 0 |
| gate_n | -198.762 | 270.079 | 0 |
| gate_n.inner | -210.687 | 271.419 | 0 |
| gate_s | -197.746 | 279.122 | 0 |
| gate_s.inner | -209.671 | 280.462 | 0 |
| sideGate | -221.659 | 220.761 | 0 |
| flagpole | -241.235 | 246.688 | 0 |
| d1 | -242.888 | 238.657 | 0 |
| yard | -232.659 | 256.613 | 0 |
| photo | -222.567 | 237.436 | 0 |
| board | -249.798 | 242.784 | 0 |
| stage | -226.013 | 270.305 | 0 |
| stall_a | -228.050 | 265.364 | 0 |
| stall_b | -242.556 | 275.496 | 0 |
| plant | -229.131 | 273.754 | 0 |

Cột cờ sai khác collider live 0.000364 m, r=0.4, h=11; cách ring gần nhất 8.999674 m. `mainWing` lấy ring live h=15; `wingFaces` lưu endpoints/centre/yaw các mặt hướng sân. Gate dùng uG/vG live; hai lối đi ở uG±4.55, inner thêm 12 m vào trong để đoạn chéo tới cờ tránh dãy đông. Side gate dùng u=18 và vN live.

Yard N: `[u0,u1]=[19.75,52.25]`, `[v0,v1]=[14.5,53]`, 32.5×38.5 = 1251.25 m². Mỗi ô 0.25 m phải liên tục cách mép site và ring ít nhất 1 m; kiểm segment–box gồm giao cắt và khoảng cách, không chỉ kiểm tâm ô. Collider khác cờ không được cắt ô. Với từng hàng chứa cột của cờ, lấy đoạn liên thông an toàn; giao các đoạn qua mọi khoảng hàng chứa cờ, chọn diện tích lớn nhất. Hòa diện tích chọn từ điển `(u0,v0,u1,v1)` nhỏ nhất. Do cờ không nằm trên đường grid, phép duyệt bao phủ mọi rectangle grid chứa cờ. Hai lần `--derive` cho output giống byte.

Đặt anchor theo thứ tự stage, photo, board, stall_a, stall_b, plant; duyệt grid 0.25 m, chọn điểm gần góc/đích cố định nhất, hòa chọn u rồi v. Dùng bán kính ngoại tiếp footprint để giữ toàn bộ vật cách biên yard 1 m, cách cờ 1.5 m (stage 4 m), cách tim các đoạn walkway→cờ, walkway.inner→cờ, walkway→inner và D1→cờ 1.5 m, cách nhau thêm 0.25 m. Cộng dung sai 0.003 m trước làm tròn. Stage 6×3 m. Xem `E/anchors.json` và [sơ đồ](/Users/macstudio/hp-world-work/jobs-out/NQ00/anchors.svg).

Tái sinh: `node tools/nq/dump_site.mjs --live --tier 3 --out <live.json>` rồi `node tools/nq/dump_site.mjs --derive <live.json>`. Công đoạn derive chạy Node thuần và in data block POLY/SITE, không dựng game hoặc lấy GPU lease.

## CLI ảnh và bằng chứng GPU

`node tools/nq/cell_shot.mjs --cell tests/nq/fixtures/nq00/demo_cell.json --tier 1 --out <png> --json <json>`.

Chế độ module: `--module tests/nq/fixtures/nq00/module.mjs --opts '{"marker":"opts_ok"}' --after '["setMarker","after_ok"]' --tier 3 --out <png> --json <json>`. Module export `buildCell(options)`; kết quả cần group và có thể có cell/info/method. CLI ép tier đã kiểm, chờ method và fontReady + hai rAF. `__nqView` giữ ready/tier/gpu/measure/info/errors. Camera FOV 43°, distance 18 m (portrait 22), pitch 42°, yaw 35°. Importmap rebase từ index; không có @font-face mới.

| Ảnh | Node calls/tris | GPU calls/tris | Luma stddev | Console/page errors | Exit |
|---|---:|---:|---:|---:|---:|
| [demo T1](/Users/macstudio/hp-world-work/jobs-out/NQ00/demo_t1.png) | 9 / 232 | 9 / 232 | 78.977443 | 0 | 0 |
| [demo T3](/Users/macstudio/hp-world-work/jobs-out/NQ00/demo_t3.png) | 9 / 264 | 10 / 276 | 78.404948 | 0 | 0 |
| [module T3](/Users/macstudio/hp-world-work/jobs-out/NQ00/module_t3.png) | 9 / 264 | 10 / 276 | 78.460352 | 0 | 0 |

Các call đều ≤ measure+2 và ≤ ROOM_BUDGETS[T] (55/90). Module smoke xác nhận marker=`opts_ok`, after=`after_ok`. Hai đối chứng blank/console chủ ý đều exit 1: luma≈0.00014 bị từ chối, console error bị từ chối. Ảnh: `E/demo_t1.png`, `E/demo_t3.png`, `E/module_t3.png`; metadata JSON cùng tên. Đây là ảnh kit, không phải chứng nhận FPS của game.

## Acceptance A0–A6

| Gate | Exit/kết quả | Bằng chứng E |
|---|---|---|
| A0 | 0; REQUIRES 12/12, đọc CLAUDE và phần KNOWLEDGE liên quan | requires.json |
| A1 | 0; không có census row ở base | census.txt |
| A2 | live T3/T1 0/0; 19 ring, một proc collider; derive/parity 0 | live_t3.json, live_t1.json, site_data*.txt, anchors.json |
| A3 | base-red 1: 0 pass/18 fail/0 skip; candidate 0: 18 pass/0 fail/0 skip | base-red.tap, final.tap |
| A4 | T1/T3/module 0; hai đối chứng guard 1 đúng dự kiến | demo_*.json, module_t3.json, negative_*.log |
| A5 G23/i18n scan | 1; 26 pass/1 fail/0 skip, lặp lại đúng lỗi trên base | a5_g23.log, base_a5_g23.log |
| A5 static | 0; 80 pass/0 fail/0 skip | a5_static.log |
| A5 content i18n / brands / lm_check | 0/0/0; lm_check cũng chạy trên base | a5_* và base_a5_lm_check.log |
| A5 JS i18n | 1 trên cả hai; cùng 9283 finding, mới 0 | i18n_comparison.json |
| A5 selection | 0; full=false, 396/1553 file | selection.json |
| A5 selected run bắt buộc | 124 ở hạn 2400 s, khi còn nhóm server | a5_selected.log, regression_exits.json |
| A5 selected retry | 1; 4000 pass / 30 base/env fail / 22 skip, 396 file; NQ00 18/0/0 | selection_retry.json, a5_selected_retry.log, TEST_SELECT.txt |
| A6 | Scope 11 file hợp lệ; Provides 12/12; diff check sạch | a6.json, diff_stat.txt |

Lỗi kế thừa đã kiểm trên detached base: inventory i18n và 9283 finding; pin wires trong `gfx_xb5b5_contract`; bốn ca NX86 cần prctl của Linux; G16a/NX46 art metadata; các ca NX07/NX08/NX75 cần supervisor Linux; các ca kế hoạch phát hành và NX83 có cùng lỗi trên base. Đã liên kết các dependency đang có của checkout chính vào base (không cài gói), rồi kiểm lại nguyên nhân; `base_selected_*_aligned.log`, `pages_comparison.json` và `base_env_comparison.json` ghi đối chiếu. Hai diff kế hoạch dài khớp sau chuẩn hóa cwd/temp paths. Cả 30 tên lỗi cuối đều tái hiện trên base; các lỗi server bổ sung là I1a thiếu `/work`, I1e đọc `/proc/self/task`, và ba ca NX140 dừng ở trần RSS của child trên Mac. Các ca này là `base/env`, không dùng riêng để quyết định NO-GO. Xem `base_env_comparison_final.json` và `base_selected_server.log`. Đã gỡ detached base worktree sau khi đối chiếu, exit 0 (`base_remove.log`); chỉ gỡ symlink dependency của base, giữ nguyên đích dependency.

I1e đọc `/proc` trên macOS, báo lỗi nhưng giữ fixture sống sau khi in assertion. Lượt bắt buộc đã cần dọn các fixture con được xác minh PID/cwd (`owned_*_tree.json`, `owned_cleanup.jsonl`) để chạy tiếp. Lượt retry ghi PID selector ngay khi spawn, quan sát marker kết thúc I1e và chỉ dọn các fixture con sau khi kiểm cây cha và cwd (`retry_process.json`, `retry_i1e_tree.json`, `retry_cleanup.jsonl`). Không sửa hoặc nới assertion của test kế thừa.

Dòng tổng kết nguyên văn của lượt selected hoàn tất (hai lượt chọn có cùng 396 file, đều full=false):

```text
TEST_SELECT pass=4000 fail=30 files=396 ms=3422315 skip=22
```

Hai hồi quy hành lang có bằng chứng đỏ riêng: `corridor-red.tap` và `corridor-reservation-red.tap`, mỗi lượt 17 pass/1 fail trước sửa; bản cuối 18/0/0. `feature_freeze.json` và `source_hashes.json` giữ hash code/test/fixture trước mốc dừng tính năng.

## Gaps và quyết định

Đã đọc `DESIGN_1211.md` §1–§3, §6–§8 và toàn bộ `SCOUT_ext.md` tại kiểm tra cuối lúc 19:55–19:57 UTC; hai tệp xuất hiện sau các lần kiểm đầu. `binding_inputs.json`, `binding_inputs_final.json` và `binding_review.json` ghi trạng thái/hash đầu vào. Hợp đồng folder, bốn cell id, bus, vật liệu/tier, riêng tư và các tệp không được sửa khớp phạm vi đã triển khai. TASK mới về live GPU, WRITE_SET và do-not-touch được ưu tiên so với đề xuất Node-only/shared edits cũ trong scout.

**Quyết định NQ00FU:** D1 giữ cách mặt hướng sân của dãy chính 0.8 m theo TASK 3. Mặt sân ring h=15 tại v=13.3, nên D1 ở v=14.1; clearance sau làm tròn là 0.800322 m. Quy tắc ≥1 m áp dụng cho mọi điểm trừ D1; cột cờ, các neo và sân vẫn giữ clearance ≥1 m. Test khẳng định riêng clearance D1 tới ring dãy chính nằm trong [0.79, 0.81] m. Yêu cầu D1 ≥1 m và offset 0.8 m là mâu thuẫn đặc tả đã được chốt bằng ngoại lệ này, không phải lỗi code.

Hai probe I1e riêng với timeout đã để lại hai cây fixture mồ côi: họ PID 91114→91142 (cwd base) và 91141→91165 (cwd worktree), quan sát tại `E/own_cwd_processes.json`. Hai PID gốc đã có PPID 1; không còn kiểm chứng được quan hệ cha hiện tại theo quy tắc host. Đây là ghi chú dọn dẹp phía host, ngoài code NQ00. Không lane nào được kill các cây này theo tên tiến trình hoặc PID; không gửi tín hiệu tới bốn PID này. Chủ host cần xử lý dựa trên bằng chứng nguồn gốc fixture, không dùng tên hoặc PID cũ làm quyền để kill.

Chỉ thêm module/tool/fixture/report trong WRITE_SET. Các tệp do-not-touch, baseline, census allow và KNOWLEDGE không sửa. Feature flag vẫn thuộc NQ13.

## NQ00 (2026-11-13)

Tọa độ trường phải lấy qua game với roadNet thật: Node lm_check không có lmOffStreet tương đương. Polygon RAW dùng dựng frame; collider proc là oracle của cột cờ, ring live là oracle của footprint. Với khoảng cách bảo đảm cho toàn rectangle, kiểm segment–box liên tục rồi tối ưu trên grid; kiểm tâm/corner đơn lẻ không đủ. GPU metadata nằm trong fixture/báo cáo để không đưa token hãng vào js. Khi hai điều kiện vị trí mâu thuẫn, lưu cả phép đo và yêu cầu chưa khép thay vì thay oracle.

Probe timeout cần ghi PID ngay khi spawn và dọn fixture khi cây cha còn xác minh được. Dừng một supervisor lỗi trước khi dọn nhóm con detached có thể làm mất bằng chứng quan hệ cha trên macOS.

NQ00FU (docs/tests, snapshot hộp): `node --test --test-concurrency=1 tests/nq/nq00_contract.test.mjs` đạt 18 pass/0 fail/0 skip/0 todo trên cả base và candidate. Assertion bổ sung dùng ring live h=15, clearance D1 đo được 0.800322278 m, thuộc [0.79, 0.81] m. Bằng chứng lượt follow-up: `/work/evidence/NQ00FU/` (`base.tap`, `final.tap`, `d1-clearance.json`, `test-select.log`). Chỉ sửa báo cáo này và `tests/nq/nq00_contract.test.mjs`.

Selector của follow-up: `TEST_SELECT pass=665 fail=13 files=43 ms=666250 skip=26` (exit 1). Các lỗi ngoài phạm vi nằm ở G7/NX07/NX75 thiếu `@electric-sql/pglite`, NX48 từ chối pin trong ca repo Git SHA-256, và NX153 thiếu commit lịch sử trong snapshot hộp. Không cài phụ thuộc hoặc sửa các test này. Kiểm nghiệm thu đối chiếu các tệp lỗi với snapshot base, lưu kết quả ở `/work/evidence/NQ00FU/accept.json`.

STATUS: GO
