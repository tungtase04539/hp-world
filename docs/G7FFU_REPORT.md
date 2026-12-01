# G7FFU — polish sau ghép G7F (06/11/2026)

Đã xử lý đủ tám mục trên snapshot đầu vào `651b6b4` (`base`), không dựa vào lịch sử G7F. Tiền điều kiện đạt: đủ bốn tệp được chỉ định; migration 222 có 19 dòng chứa `game.v2_home_`. Candidate là commit chứa báo cáo này. Primer `/work/attach/primer/PROJECT_PRIMER.md` được đọc trước khi khảo sát mã.

| Mục | Trạng thái | Kết quả |
| --- | --- | --- |
| 1. Shop icons | done | `furnitureArt` nhận hàng catalog và vẽ pictogram theo 15 nhóm; đủ 166 món có hình. Sáu icon legacy giữ nguyên SVG. Màu đồ là chip 12 px bên cạnh. D3 đính kèm chỉ có SPEC/JSON, không có các tệp SVG mà dữ liệu tham chiếu; các nét mới tự vẽ, không thêm asset hay phụ thuộc. |
| 2. Shop grid | done | Hai cột `repeat(2,minmax(0,1fr))`, card/input `min-width:0`, nhãn số lượng trên input. Khung tối đa 760 px; các nhóm thu gọn, chỉ một nhóm mở. Giữ nhóm đang xem khi dựng lại màn hình. Ghi đè `.phoneCard` flex chung để lưới có đủ chiều ngang. |
| 3. Hero card | done | Hold và ví thành chip riêng dòng; nhà active hiện “Đang ở” / “Current home”. Nút vô hiệu dùng chữ `#344744` trên nền `#e4e8e3`, opacity 1, tương phản tính theo WCAG **7,955:1**. |
| 4. Interior look | done | Ban ngày tăng hemisphere tối thiểu 1,5, thêm ambient 0,7 và ground fill sáng; giảm metalness của kim loại trong cảnh không có environment map. Sáng hơn cho vật liệu giường/chăn, nền texture sáng và motif finish dịu hơn. Texture dùng mipmap tuyến tính, anisotropy 4/8 theo TIER, giới hạn theo khả năng renderer. |
| 5. D3 renderer details | done | Marker skylight theo ceiling anchor; partition/WC mờ 25% khi chắn đường từ camera tới người chơi tại máy, phục hồi khi hết chắn. Quạt trần/đứng, kim giờ/phút theo giờ game, cá và xích đu chạy trong batch instance; xích đu giữ tĩnh khi có người ngồi. Công tắc ở mép cửa/cầu thang, mái dùng cột ngắn; chỉ thao tác gần công tắc, điều khiển đèn/pool/PointLight tại máy, giữ màn TV/cá. Không thêm API hay trạng thái durable. |
| 6. Interior HUD | done | Bốn mũi tên thành một hàng icon 44 px, có nhãn truy cập; “Ra phố” và “Trang trí” cùng hàng không wrap, thêm khoảng trên dòng trạng thái. Chỉ áp dụng đường v2. |
| 7. Flag resolver | done | Homes API và registry dùng chung `resolveV2Enabled`: `opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)`, yêu cầu kết quả `=== true`. |
| 8. Schema convention | done | Thêm `tests/v2/g7_schema.test.mjs`; cả hai search_path đều giữ đúng bảy bảng nhà trong schema `game`. Chế độ `game` có forced RLS và policy `server_only TO hp_game USING(true) WITH CHECK(true)` trên từng bảng. Chế độ `public` hiện chỉ enable RLS, không chạy hook tạo policy; test ghi rõ ngoại lệ đang tồn tại. Migration 222 giữ nguyên byte. |

Kiểm thử đầu vào: năm tệp G7/migration hiện có **27/27 đạt**, năm tệp server homes/homes_v2/v2_g0d **24/24 đạt**. Không chỉnh bất kỳ test hiện có nào.

Lệnh nghiệm thu tại gốc repo:

```sh
G7_EVIDENCE=/work/evidence/g7ffu node --test tests/v2/g7_rules.test.mjs tests/v2/g7_solo.test.mjs tests/v2/g7_phone.test.mjs tests/v2/g7_scene.test.mjs tests/v2/migration_220.test.mjs tests/v2/g7_schema.test.mjs
```

Kết quả **29/29 đạt, 0 lỗi, 0 skip**. Sau chỉnh vị trí công tắc ở jamb/cầu thang, chạy lại `g7_scene`, `g7_polish`, `g7_shop`: **15/15 đạt**. Kiểm renderer mới bao gồm fade/restore, local viewer, pivot đồng hồ, chuyển động và giữ tài nguyên, công tắc qua ngày/đêm, giới hạn PointLight, mipmaps/anisotropy và màu đệm.

Lệnh máy chủ tại `server/`:

```sh
node --test --test-concurrency=1 test/homes_v2.test.js test/homes_v2_http.test.js test/homes.test.js test/homes_http.test.js test/v2_g0d_furniture_kind.test.js test/v2_g0b_hooks.test.js
```

Kết quả **31/31 đạt, 0 lỗi, 0 skip**. Bao gồm endpoint v2 404 khi tắt cờ, snapshot HTTP/phòng khớp byte với fixture, full FEATURES khi env unset/0 giữ routes/subscribers/timers/bytes, ledger limit và cleanup khi dừng.

Hồi quy bổ sung: `g7_shop`, `g7_polish`, `server_registry`, `g0c_features`, `g0c_bindings`, `home_audio_transition`: **30/30 đạt, 0 lỗi, 0 skip**. Script tại `/work/evidence/g7ffu/hud-check.mjs` chạy state machine thật với DOM/scene stub: DOM HUD, movement snapshot, thông báo và teardown khi flag off bằng snapshot đầu vào; v2 có đủ bốn mũi tên, cùng hàng hành động, công tắc gần/xa và truyền đúng playerId. `node --check` các JS thay đổi và `git diff --check` đạt. Có sẵn phụ thuộc trong `server/node_modules`; không cài/sửa phụ thuộc.

Đếm graph của 28 ca cảnh chuẩn, gồm starter/full layout và khách tối đa, đều dưới mục tiêu 75% của ROOM_BUDGETS. Cả 12 ca stress dưới trần cứng. Ngoại lệ mục tiêu đã có từ G7 vẫn là 62 bonsai tập trung trên `nhapho_t1`, TIER 0: **12 calls / 10.494 triangles**, dưới **40 / 12.000**, vượt mục tiêu 75%. Đây là đếm graph trong Node, không phải kết quả GPU hay đo FPS.

Bằng chứng thô được ghi dần trong `/work/evidence/g7ffu/`: log baseline/candidate, hash, graph budgets/stress, script và JSON HUD, tổng hợp/invariants. Hàm cảnh v1 giữ nguyên byte; migration 222 và toàn bộ test cũ giữ nguyên hash. Activities tabs, Board host API v1, fishing/kite hold và `js/mapdata.js` không đổi. KNOWLEDGE.md chỉ nối thêm.

Theo giới hạn QA của tác vụ, **không cung cấp được ảnh màn Nhà > Mua nội thất 390×844 trong lượt hộp**; host kiểm trực quan sau khi nhập patch. Các kiểm DOM/graph không thay cho kiểm bố cục thật, độ sáng/chuyển động bằng mắt hoặc chống shimmer trên GPU. Không chạy diag/tour hay kết luận hiệu năng trong hộp.

## G7FFUFU — follow-up polish/tests (06/11/2026)

Baseline của lượt follow-up là `961d6ff0e8a81a61454028912e001e6fb0c2c93a` (`base`, bản sao noibo đã chứa G7FFU và các sửa contrast/input/hero). Candidate là commit chứa mục này. Primer được đọc trước; hai tiền điều kiện đạt: selector `.homeRoom.g7-home-room button:disabled` có một lần trong CSS và `tests/v2/g7_polish.test.mjs` tồn tại. Kết quả ở các mục phía trên thuộc lượt G7FFU trước; số liệu dưới đây là chạy mới trong hộp.

- `house-view.js` thêm silhouette theo ID cho **51 món v2** trong bốn nhóm ghế, giường, bàn, đèn; cùng ba món legacy trong các nhóm này tạo **54 món phổ biến**. Ghế đẩu/tựa/bành/sofa, giường đơn/đôi/tầng/võng, bàn ăn/học/gương/gấp, đèn bàn/cây/thả/tuýp/dây có hình khác nhau. Chín biến thể chỉ đổi màu dùng chung hình. Cả 15 fallback theo nhóm và chip màu 12×12 px vẫn hoạt động; sáu SVG legacy khớp SHA-256 trước/sau. Không thêm asset/phụ thuộc. `g7_shop` mở rộng kiểm hình theo món, fallback, biến thể màu và chip lấy đúng màu catalog.
- Điều khiển DOM thực tế thuộc **`js/home.js`**, còn `js/interior/home.js` chỉ dựng cảnh. Vì vậy follow-up sửa host và CSS: gom mũi tên/công tắc vào khung điều hướng, dùng cùng hàng ở `max-height:799px`, giảm padding/chữ hướng dẫn/khoảng trạng thái. Ở 390×700, cả VI/EN giảm panel **314 → 250,36 px**; mọi nút đo được ≥44×44 px. Đã kiểm ngưỡng 799/800 px và townhouse có nút cầu thang. Renderer không cần sửa.
- Server chạy hết một lượt tuần tự, **không timeout, không khác biệt flag-off cần sửa**. `resolveV2Enabled` vẫn dùng chung giữa registry/API homes; cả hai tệp khớp hash baseline. Kiểm HTTP legacy, 404 v2 khi tắt, full FEATURES env unset/0, ledger khi bật/tắt/stop đều đạt.

Phụ thuộc có sẵn: **Node v24.21.0, PGlite 0.5.10** tại `server/node_modules/@electric-sql/pglite`; không cài/sửa dependency. Lệnh và kết quả mới:

```sh
# Từ gốc repo: cả bảy tệp g7_*, kèm migration_220
G7_EVIDENCE=/work/evidence/g7ffufu node --test --test-concurrency=1 tests/v2/g7_*.test.mjs tests/v2/migration_220.test.mjs
# Từ server/: chạy đúng một lượt các suite được yêu cầu, thêm G0b hooks
node --test --test-concurrency=1 test/homes_v2.test.js test/homes_v2_http.test.js test/homes.test.js test/homes_http.test.js test/v2_g0d_furniture_kind.test.js test/v2_g0b_hooks.test.js
# Từ gốc repo: hồi quy host/audio và resolver/registry
node --test --test-concurrency=1 tests/home_audio_transition.test.mjs tests/v2/server_registry.test.mjs tests/v2/g0c_features.test.mjs tests/v2/g0c_bindings.test.mjs
```

| Bộ kiểm | Đạt / lỗi / skip | Ghi nhận |
| --- | --- | --- |
| `tests/v2/g7_*.test.mjs` | **38 / 0 / 0** | Bao gồm shop 4/4, polish 7/7, schema 2/2 và mọi luật/solo/phone/scene. |
| `migration_220.test.mjs` | **2 / 0 / 0** | Chạy thật với PGlite, cả public/game; full runner tới migration **232**, chạy lần hai không áp lại; giữ isolation/origin/constraint/CASCADE/RLS/policy. |
| Server homes/homes_v2/v2_g0d | **24 / 0 / 0** | Đủ năm tệp được yêu cầu. |
| Server G0b hooks | **7 / 0 / 0** | Cùng lệnh server, tổng **31/31**, khoảng 178,37 s. |
| Hồi quy bổ sung | **21 / 0 / 0** | Home audio transition, cờ, registry, feature discovery và bus. |

Tổng kiểm Node **92/92 đạt**, 0 lỗi/skip. `g7_schema` xác nhận bảy bảng nhà đều ở `game` qua cả hai search_path: chế độ game có FORCE RLS và `server_only TO hp_game`; chế độ public vẫn là ngoại lệ ENABLE RLS không policy đã ghi nhận trước. Migration 220 và 222 giữ nguyên hash.

Chromium/SwiftShader kiểm **19 trường hợp**, 0 pageerror/console error/request hỏng/HTTP lỗi, dùng host/cảnh nhà và điện thoại native thật, chỉ thay việc tìm cửa trên bản đồ bằng danh sách rỗng. Đã xem ảnh VI/EN và bảng hình 54 món. Bốn nhóm shop được lọc lần lượt ở 390×844, cả VI/ngày và EN/đêm: page rộng **390 px**, phoneScreen **388/388 px** client/scroll, lưới **148 + 148 px**, mọi card không tràn, mỗi món có một SVG và chip computed **12×12 px**. Các viewport nhà 390×700/799/800/844, 844×390 và 960×540 không tràn ngang. Nút công tắc disabled trên panel tối có tương phản computed **7,690:1**, opacity **1**, vượt 4,5:1. Di chuyển tới gần bật được nút, click đổi `aria-pressed`/đèn, rời/vào lại hoạt động; flag-off khớp baseline cả HTML, kích thước panel, snapshot di chuyển và teardown.

Bằng chứng mới nằm trong **`/work/evidence/g7ffufu/`**: `dependencies.json`, `invariants.json`, ba log suite kèm exit code; `browser.mjs`, `browser.log`, `browser/summary.json`, năm PNG đã xem. Hai lần chỉnh harness ban đầu được giữ ở `browser/attempt-01.json` và `attempt-02.{json,log}`: lần đầu so mép trên thay vì tâm của nút cao 44/46 px, lần hai selector nấc khay trùng section/button; sửa script QA rồi lượt cuối đạt đủ 19 ca, không đổi sản phẩm để làm qua harness.

Giới hạn: hộp không có `assets_lite/` hay GLB, nên đây là kiểm UI/cảnh nhà biệt lập, không phải full-world/GPU/performance QA. Không chạy toàn suite dự án. `node --check` các JS/test thay đổi và `git diff --check` đạt. `js/mapdata.js`, Activities tabs, Board host API v1, fishing/kite hold và mã server không đổi.

STATUS: PASS (G7FFUFU)
