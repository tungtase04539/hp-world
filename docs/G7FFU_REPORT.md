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

STATUS: DONE
