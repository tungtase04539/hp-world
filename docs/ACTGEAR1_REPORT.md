# ACTGEAR1 — Báo cáo bàn giao

Base cố định: `811ae2d423b0199280664dc7951da234d2abab72`. Nhánh: `mac/ACTGEAR1`. Mã triển khai cuối: `aa2e119489d46159356637c2a7d98b408b70f393`. Ngày lập: 17/11/2026 (Asia/Ho_Chi_Minh).

E (bằng chứng): `/Users/macstudio/hp-world-work/jobs-out/ACTGEAR1`. Gói duyệt duy nhất: `E/owner/`.

Người mới câu cá và thả Diều giấy ngay với ba quyền sở hữu mặc định; Túi đồ, trang xem hàng tại Chợ Sắt, trang bị cần/mồi/diều, gợi ý mua có Chỉ đường và tự mở shop khi đến nơi đã hoạt động. Tiền solo dùng chung Ví. Toàn bộ 9 sạp mới vẫn ở sau `GEAR_STALLS_LIVE=false`, chỉ có trong bản xem trước hợp lệ để chủ duyệt B1 → B2 → B3.

## Phạm vi và quyết định áp dụng

- Catalog leaf `js/shared/life2_gear.js`: cần mặc định, 4 cần trang trí, mồi cám vô hạn, 4 mồi mua theo gói, Diều giấy. `GEAR`, `FISH`, `MARKET`, `KITE_FIELDS` và `FISH_DAILY_CAP=12000` giữ nguyên từng byte phần khai báo. Giá cá và cửa sổ reel giữ nguyên.
- Quyền mặc định qua `ownsGear`, không ghi hàng mặc định vào `life2_items`. Catalog membership vẫn được kiểm tra riêng trước khi cho câu/thả diều/KF1. Mua id mặc định bị `bad_item`; cần/diều đã có bị `already_owned`; mồi mua tiếp được tới giới hạn cũ.
- Cast mang `rod`/`bait` đã xác thực, lưu vào cast và trả `rod_id` cho người xung quanh; intent chỉ thêm trường thực sự gửi nên receipt cũ vẫn replay. Bait mặc định không tiêu hao; mồi mua trừ một lần cho cast được chấp nhận. Hết mồi tự chuyển cám và thông báo.
- Solo equip trong save; online equip theo `hp3d.life2.equip.v1.<accountId>`, kiểm tra lại trước cast. Bù cần đỏ một lần cho người từng mua cần tre. Merge tiền cũ nhận diện trước `gearV`, hỗ trợ Ví gắn muộn, chia credit ≤1.500.000 đ, chỉ xóa tiền cũ sau credit thành công; khóa idempotency theo từng phần. Save mới không nhận thêm 40.000 đ từ merge.
- Migration `247_life2_gear.sql` chỉ thêm `rod_id,bait_id`; `248_life2_rod_compensation.sql` tách riêng chính sách tặng cần đỏ, dùng `ON CONFLICT DO NOTHING`. Số246 dành NQ26. Q3 lấy quyết định rõ của orchestrator16/11 dưới standing grant làm câu trả lời; không hoàn tiền. Không chạy migration lên dịch vụ thật.
- R2/R6 thay thiết kế cũ bằng Chợ Sắt +9 sạp CORE, không cityx. Hai anchor giữ trước, bảy vị trí tiếp theo theo greedy k-center. Hết cửa hợp lệ trong60m thì ghi log và xét điểm xa kế tiếp; không nới gate. Bao thêm toàn khu sân Lạch Tray từ `STAND_ZONES` vào vùng cấm sau khi tự xem ảnh thấy footprint LM không bao sân này.
- R1 bỏ D10: không dk09, không thay số dòng/mẫu Sổ. Diều giấy bay được; `featObserver.begin` chỉ ghi thời gian để gợi ý sau khi hạ, chặn nhánh KF1 `f.begin` cho id này, nên chưa tính KF1/Sổ. Các diều mua vẫn có feats như cũ.
- R12 rút tên thành “Cần sợi có máy” / “Fibre reel rod”, “Red-lacquer rod”; tên sạp ngắn, địa danh dòng riêng. Mọi copy mới hoặc sửa có VI/EN, kind và giới hạn trong `tests/act_compact_copy.json`.
- R8: ưu tiên cần trang trí chưa sở hữu; chỉ gợi ý mồi chưa từng mua, tối đa một lần/tuần. Giữ cả lịch sử stack cũ bằng0 cho solo/online. Server trả boughtBaits từ cả hàng đã hết, nhưng items vẫn chỉ chứa hàng dùng được; client lưu lịch sử nhận được để tránh gợi ý mua lại. Mỗi hobby tối đa1/ngày VN, toàn bộ tối đa1/3ngày; Để sau3ngày; ba lần đóng hoặc Đừng nhắc nữa tắt, Túi đồ bật lại.
- R7/R20: thẻ và arrival kiểm tra xe, coach, activity, phone, nội thất, home, photo và phiên câu/diều. Route null khi còn cách shop >r+20m hủy watch; đến gần chỉ mở một lần khi an toàn, xuống xe mới xem hàng.
- R11/R13: solo lấy số dư Ví; online một economy GET tại hint, cache60s, không biết số dư thì bỏ thẻ. Danh sách sạp cho pin/prompt được cache khi init, không tạo lại catalog/options trong callback vẽ/interaction. Khoảng cách trên hàng/thẻ là đường chim bay. Chỉ bấm Chỉ đường mới route, xét tối đa3 shop trong1,3× khoảng cách gần nhất, so sánh đường đi bộ; không mở phone. Contract `setDestination({x,z,id:'gearshop:'+shop.id,kind:'gearshop',label,guide:true})` giữ tương thích base và ACTGEAR2. Arrival tự poll500ms, không phụ thuộc `map:arrive`.

## Gate sạp và giao diện

`GEAR_STALLS_LIVE=false` là điểm đổi duy nhất để mở sạp sau chủ duyệt. Khi false: chỉ Chợ Sắt bán, không mesh/layer/prompt sạp. `?gearstall=1` chỉ nhận trên localhost/127.0.0.1/::1 hoặc .test, đồng thời build không public phocang và preview solo/rendering; server giữ false. Mua online ở sạp preview vẫn `market_required`.

Túi đồ có ba nhóm, mặc định đứng đầu, trang bị hiện rõ, số mồi/∞, thumbnail procedural không chữ và Chỉ đường. Shop có tab, giá/gói, ghi chú, mua bị khóa từ xa, Dùng ngay sau mua, chọn/focus item từ tham số. Nút Đồ trong HUD chỉ ở pha ready/result. Wallet có hàng mở Túi đồ; bốn trang chi tiêu cũ giữ nguyên. `.pc-kit`/`.pc-card`/`.pc-btn`, chữ thân16px, mục tiêu44px, focus3px, reduced motion.

Biển sạp dùng một atlas với `contentTable` + `contentText` + `drawUiText`, luôn VI. Không thêm sink fillText/strokeText cho chữ nội dung. Không sửa công cụ gate chữ. Prop dùng ba mesh instanced cho toàn bộ sạp thấy được, cull tối đa2Hz, T0 bỏ chi tiết giá cần, vật liệu/geometry/atlas/texture diều dispose một lần. Thế giới không có danh sách static collider dùng cho kiosks ở API này nên không đăng ký collider riêng.

## Khoảng cách và tính tái lập

| Chỉ số149 điểm CORE | Trước: chỉ Chợ Sắt | Sau: Chợ Sắt +9 sạp preview |
| --- | ---: | ---: |
| p50 | 1210.10 m | 269.50 m |
| p90 | 2299.90 m | 527.77 m |
| xa nhất | 2646.29 m | 811.97 m |

Gate p90≤600m, max≤850m đạt. Mỗi sạp có route đi bộ từ ba điểm gần nhất; nước/đất, footprint RB+LM+sân, lùi đường, graph, khoảng cách bãi diều/điểm câu/check-in và giữa sạp đều qua kiểm tra độc lập trong `tests/actgear1_shops.test.mjs`. Hai mục sông Cấm và hai mục sân Lạch Tray không tìm được cửa hợp lệ được bỏ qua có lý do/đếm loại trong `generator_repro.json`; một số mục được xét lại ở bước greedy sau nên log có lặp, không tạo sạp lặp.

Hai lần `node tools/gen_gear_shops.mjs` và `--check` đều exit0, cùng SHA256 `76dfe6683e47c95382bdf061b08c8f7b8c459176cf0365bb136ab9176ac74ca4`. `--check` không ghi source. Chỉ số đầy đủ: `E/gear_shops_metrics.json`. Tên sạp + địa danh tách hai dòng theo R12; không có vendor NPC hay binary asset mới.

## GPU và chi phí đường đi

GPU của mọi số dưới: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. `tier` đọc trực tiếp `__hp.tier`, GPU đọc `__hp.gpu`; Metal thật qua `tools/qa/gpulock.mjs`.

| Tier | Sạp tắt: calls / triangles | Sạp bật: calls / triangles | Phần tăng | Chỉ đường cold / warm / warm |
| --- | ---: | ---: | ---: | ---: |
| T0 | 266 / 1,169,604 | 269 / 1,170,006 | +3 / +402 | 17.60ms / 0.20ms / 0.20ms |
| T3 | 261 / 2,086,648 | 264 / 2,087,194 | +3 / +546 | 17.20ms / 0.30ms / 0.20ms |

Đo cùng camera khu sạp Tam Bạc,8 mẫu mỗi trạng thái, main-scene pass tắt shadow/postprocess đồng nhất để tách phần hình học; không dùng số này làm tuyên bố FPS. Chỉ1 sạp nằm trong khoảng cull tại camera đó. Test độc lập cho cả9 sạp cùng thấy được vẫn3draw calls, T0≤900/T3≤2500tam giác/sạp và dispose đúng một lần. `E/gear_perf.json` lưu toàn bộ mẫu, GPU, tier và camera; `E/owner/capture.json` lưu state/camera ảnh. Góc ảnh Tam Bạc sau đó chỉnh sang6,6m để tránh xe sẵn có, không đổi layout/mesh.

## Kiểm tra và bằng chứng

Không chạy full suite. Các lệnh dài đều có timeout; test_select có5400s, nhận suất sau539920ms (khoảng9phút), chờ suất không tính là lỗi.

| Nhóm | Kết quả | Bằng chứng E |
| --- | --- | --- |
| Fails-on-base | Hai primary assertion đỏ trên base: cast account mới trả gear_required, ownsGear chưa có; bản hiện tại xanh | base_red.tap |
| Regression mới nhất | New tests + compact/style39/39 plain; new client/server + provenance36/36 với register | new_final_plain.tap, new_final_register.tap |
| API/client/server không force-exit |35/35 mỗi chế độ: ACTGEAR1 client/server + NX223; có API boughtBaits cho stack0 | new_unforced_api_plain.tap, new_unforced_api_register.tap |
| Lịch sử mồi cũ | Hai test API/client đỏ trước fix, xanh sau fix; giữ stack0 khỏi kho dùng được | spent_bait_api_red.tap, new_unforced_api_plain.tap |
| Focused yêu cầu + R17 + NX223 |52files; mỗi chế độ350tests:346pass,4skip,0fail/cancelled; không force-exit | layercache_focused_plain.tap, layercache_focused_register.tap, layer_cache_verification.json |
| Server yêu cầu + kf1b/sec_audit mới nhất |13files,65tests:64pass,1base/env i1a_economy; không force-exit | api_server.tap, base_server_env.log, api_verification.json |
| v2 toàn nhóm được chỉ định |411files mỗi chế độ; plain4474pass/105fail/16cancelled/12skip; register5401pass/20fail/16cancelled/11skip | v2_plain.tap, v2_register.tap |
| So với base từng title v2 | currentNotBase=[] cả hai chế độ, gồm cả cancelled;106/21title lỗi hiện tại đều có trên base | v2_base_classification.json, base_v2_plain.tap, base_v2_register.tap |
| Pages/build/slices |60tests:59pass,1base/env asset-byte pin; rgclean3b và rgclean3d xanh | pages_final.tap, base_pages.log |
| Provenance Sổ | CIFIX55, g16a_ingestion, nx46 xanh; không đổi count | new_final_register.tap |
| planBuild default/phocang | errors=[] cả hai | plan_results.json |
| i18n content/JS, brand, assets, waterbfs | Tất cả exit0; strict JS9036findings bằng base, không phải lỗi mới | fast_gates_final.json, *_freeze.log, base_i18n_js.log |
| Gate chữ shipped files | checkContent(f,releaseText(f,s).check,rules,s).errors=[] | text_gate.json, text_gate_freeze.log |
| diag native/offline |7HTTP404 như base; world/traffic invariants qua | diag_final.log, base_diag.log |
| NX38 source freeze |10/10, byte/mtime giữ nguyên; selector cuối cũng xanh | nx38_freeze.tap, test_select_release.log |
| Generator |2lần giống byte, --check0, geometry/coverage gates xanh | generator_repro.json, generator_stadium.log |
| Online game thật | Fresh0rows →3cast/reel →hint →gearshop route →arrival →mua/equip cần đỏ →POST rod đỏ và peer rod_id | online_flow.json, native_online.log |

Lệnh selector dùng đường dẫn host được yêu cầu, không dùng ref noibo cũ:

```sh
python3 E/run.py 5400 node --import E/force_test_exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 811ae2d423b0199280664dc7951da234d2abab72 --run --concurrency 2 --test-timeout 300000
```

Preload chỉ đặt `--test-force-exit` trước danh sách file Node --test khi selector spawn, không sửa selector/repo hoặc lọc danh sách file. ACTGEAR1, focused52files và NQOCFU được chạy bổ sung bằng plain node --test không force-exit để xác nhận runtime đầy đủ, vì cờ force-exit có thể kết thúc trước những test đăng ký sau một top-level await. Browser test sẵn có do selector chọn vẫn chạy headless. Đã kiểm tra thực nghiệm rằng đặt cờ sau file bị Node bỏ qua, rồi sửa wrapper trước run cuối.

```text
TEST_SELECT_INFO base=811ae2d423b0199280664dc7951da234d2abab72 changed=48 selected=785/1923 full=no graph_ms=649 parsed=5465 reparsed=4
TEST_SELECT pass=8529 fail=27 files=784 ms=2928871 skip=23
```

Phân loại selector cuối: 27title lỗi/hủy đều tái hiện trên base; currentNotBase=[]; 10file có lỗi. Không có lỗi mới của ACTGEAR1. Xem E/selector_release_classification.json.

| File selector còn đỏ | Số lỗi/hủy | Đối chiếu base |
| --- | ---: | --- |
| server/test/i1a_economy.test.js |1| Cùng ENOENT /work; base_server_env.log |
| server/test/i1e_internal.test.js |1| Cùng ENOENT /proc/self/task/<pid>/children; base_server_selector_env_ready.tap |
| server/test/nx140_gateway_seq_fuzz.test.js |3| Cùng hai verified=false và child-rss-ceiling/resource-baseline; base_server_selector_env_ready.tap |
| tests/nx86_mackit_negative_fixture.test.mjs |4| Cùng thiếu prctl trên Darwin; base_nx86.tap |
| tests/pages/build_pages.test.mjs |1| Cùng asset10650≠42648bytes; base_pages.log |
| tests/pages/rgclean3g_slice.test.mjs |2hủy| Cùng force-exit VM promise; không force-exit cả hai6/6 |
| tests/v2/i1e_activation.test.mjs |1| Cùng ENOENT /proc; base_v2_plain.tap |
| tests/v2/nx07_migration_scope.test.mjs |2| Cùng Linux supervisor required; base_v2_plain.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs |4| Cùng Linux supervisor/startup-held; base_v2_plain.tap |
| tests/v2/nx76_phone_fixture_ownership.test.mjs |8| Cùng thiếu /opt/box/game-shot.mjs; base_v2_plain.tap |

785tệp được chọn,784tệp thực thi sau Darwin skip. Các bài browser sẵn có được chọn đã chạy headless theo harness; không lấy giới hạn Node-only của test mới làm lý do bỏ selector. Từng title và log base tương ứng được ghi trong selector_release_classification.json.


RGCLEAN3g bị cancelled hai test khi dùng force-exit do promise VM import chưa xong: current/base cùng4pass/2cancelled. Chạy lại không force-exit thì cả hai6/6; `rgclean3g_classification.json` và bốn file TAP ghi rõ. Không thay test/công trình. NX147 trong lượt v2 cũng bị force-exit hủy chuỗi promise; chạy lại không force-exit với register thì current/base đều18/18 (`nx147_current_unforced.tap`, `nx147_base_unforced.tap`).

NQOCFU CPU runtime còn lỗi `held is not defined` trên đúng base (file test, n1_character và runtime_motion byte-identical); `base_nqoc_plain.tap` thực thi đủ32test:27pass,1fail,4skip. Không sửa phần character ngoài phạm vi. NX223 có một pin import cũ do job này làm lệch, đã cập nhật tối thiểu theo bảng oracle bên dưới và chạy lại10/10 plain/register.

Selector đã khởi động trước fix lịch sử bait và cache danh sách pin/prompt; các file đó được kiểm lại đầy đủ ở nhóm52files không force-exit sau cả hai fix, server13files sau fix API. layer_cache_verification.json ghim SHA256 js/life2.js của lượt kiểm cuối. Các test ACTGEAR1 server trong selector cũng được load sau fix và xanh.

Các run `test_select.log` (code cũ,767 lựa chọn) và `test_select_final.log` (wrapper cờ đặt muộn) được giữ để audit, bị supersede bởi `test_select_release.log`; không dùng các lỗi đã sửa ở run cũ để kết luận. NX38 từng đỏ vì tôi chạy generator ghi source cùng lúc observer; đây là lỗi thứ tự chạy của job, đã freeze và rerun xanh, không gán base/env. NX86 (prctl Linux), bộ supervisor /proc và missing `/opt/box/game-shot.mjs`, i1a path `/work`, G5b sai khác floating-point cùng các lỗi v2 liệt kê đều tái hiện trên base. I1e server cũng đỏ cùng `/proc/self/task/<pid>/children` trên base. NX140 base có fault-minimization verified=false và clean-run child-rss-ceiling/resource-baseline trên arm64 Node24; `base_server_selector_env_ready.tap` dùng đúng cùng server/node_modules, không lấy lần fixture thiếu dependency làm bằng chứng. Asset `D_portrait_man_ga.webp` ở Mac có10650bytes thay pin42648bytes, base y hệt; giữ nguyên asset. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo selector.

## Test oracles updated

Dòng dưới là HEAD; “trước” theo base cố định. Mọi conversion có căn cứ **owner16/11 + ACTGEAR1**, D3/D4 hoặc các quyết định R1/R3/R12/R16/R18 tương ứng. Không xóa test hay bớt assertion ngoài hành vi gear phải đổi; diff đầy đủ và cặp dòng base/HEAD ở `E/oracle_conversions.patch`, `E/oracle_anchors.json`.

| File:dòng | Trước → Sau | Lý do cụ thể |
| --- | --- | --- |
| `server/test/life2.test.js:13,17` | buy/replay life2_rod → life2_rod_son | owner16/11 + ACTGEAR1: Cần tre nay có sẵn; giữ kiểm tra replay và idempotency conflict. |
| `server/test/life2_http.test.js:56` | mua life2_rod để thử thiếu tiền → life2_rod_son | owner16/11 + ACTGEAR1: Default bị bad_item; giữ đúng oracle insufficient_funds cho món mua được. |
| `server/test/life2_spots.test.js:14` | keys bite_at,expires_at,spot_id → thêm rod_id | owner16/11 + ACTGEAR1: Contract C5 cho cần của người chơi từ xa. |
| `server/test/life2_spots.test.js:32` | worm delay13750 →13063 | owner16/11 + ACTGEAR1: Mồi giun delay .95, clamp giữ nguyên. |
| `server/test/talent_b_life2.test.js:36` | mua cần tre → cần sơn đỏ | owner16/11 + ACTGEAR1: Giữ hook tài năng và cửa sổ reel; default không mua được. |
| `tests/act_style_b_hobby.test.mjs:6,14,34` | VM thiếu gear module/DOM ports → inject thật và stub lazy hint | owner16/11 + ACTGEAR1: Module tách Túi đồ và thêm lazy hint; các assertion UI cũ giữ. |
| `tests/act_style_b_hobby.test.mjs:68` | thấy Thiếu → thấy Mồi cám | owner16/11 + ACTGEAR1: Người mới có sẵn rod/bait; vẫn cấm flash tiền solo online và cast control trong commerce. |
| `tests/act_style_b_hobby.test.mjs:100` | buy marker ở life2 → buy marker ở gear_bag; sell/stamp/kite vẫn ở life2 | owner16/11 + ACTGEAR1: Buy UI chuyển module; giữ cả guard buy, không nhân đôi sell. |
| `tests/act_style_b_hobby.test.mjs:113,122` | mồi17 và nút Mua cần tại fish → số17 trong Bag, mua cần đỏ ở shop | owner16/11 + ACTGEAR1: Giữ đủ kiểm tra right/middle/disabled/swipe và số dư không đổi trước click hợp lệ. |
| `tests/audio/nx223_hobby_sfx.test.mjs:273` | exact shared imports GEAR,MARKET,FISH →thêm BAITS,RODS,ownsGear | owner16/11 + ACTGEAR1: D3/D4 và HUD Đồ cần catalog/ownership; chỉ đổi một expected import, giữ mọi assertion âm thanh/frame. Base10/10, bản mới10/10 cả plain/register. |
| `tests/g2_places_browser.test.mjs:22` | driver guard cũ → thêm rod_son,nearbyCasts,rod_id,gearshop,gear-hint | owner16/11 + ACTGEAR1: R3 mở WRITE_SET driver; static contract theo flow mới. |
| `tests/j12aFF_directory.test.mjs:6,13` | VM chỉ UiText → thêm gearBag/wallet/site/TIER/hint ports | owner16/11 + ACTGEAR1: Fixture nối các dependency mới; pin directory/map không đổi. |
| `tests/j12aFF_world.test.mjs:5,26` | VM thiếu ownership/catalog → inject BAITS,RODS,ownsGear | owner16/11 + ACTGEAR1: Fish world dùng quyền implicit, không đổi test phần world khác. |
| `tests/j12aF_integration.test.mjs:6,13` | VM cũ → thêm gearBag/wallet/site/TIER/hint ports | owner16/11 + ACTGEAR1: Giữ integration thật cho command và world. |
| `tests/j12aF_integration.test.mjs:38` | mồi giun bait−1 sau restart → bait không đổi | owner16/11 + ACTGEAR1: Equip mặc định Mồi cám, không tự tiêu mồi giun đang cất. |
| `tests/j12a_fish_state.test.mjs:47` | 5600/4760/11000/7200 →5320/4522/10450/6840 | owner16/11 + ACTGEAR1: Mồi giun .95; deterministic fish weights và clamp assertions giữ. |
| `tests/j12a_kite_hook.test.mjs:6,10` | VM cũ → gearBag/wallet/site/TIER/hint ports | owner16/11 + ACTGEAR1: Hook diều vẫn được kiểm tra bằng dependency mới. |
| `tests/j12a_world.test.mjs:5,26` | VM cũ → catalog/ownsGear ports | owner16/11 + ACTGEAR1: Ownership helper mới. |
| `tests/j12a_world.test.mjs:30,32` | empty items start=false/no pose →start=true/pose | owner16/11 + ACTGEAR1: Cần và mồi mặc định luôn có. |
| `tests/j12a_world.test.mjs:53` | local missing-gear path →server gear_required path | owner16/11 + ACTGEAR1: Không mất test dọn HUD khi đi/teleport; lỗi server vẫn được xử lý. |
| `tests/j12a_world.test.mjs:79` | Mồi1 →Mồi cám∞ | owner16/11 + ACTGEAR1: HUD theo bait đang trang bị. |
| `tests/j12b_kite_session.test.mjs:65` | broken save không load, mở market; solo/online chọn premium →load Diều giấy và market=0 | owner16/11 + ACTGEAR1: Default luôn first-available; linked hook equip vẫn ưu tiên. |
| `tests/pages/rgclean3d_slice.test.mjs:10,120,166` | toàn life2 byte-identical →toàn fishing-map closure byte-identical; thêm real VM ports | owner16/11 + ACTGEAR1: Owner bắt buộc đổi gameplay/UI gear ngoài slice chữ map; toàn bộ oracle paint/style/geometry/buffer, mutation negatives và cleanup trong slice vẫn giữ. |
| `tests/v2/nx171_kites.test.mjs:59,65,68,74,89` | soloMarket sync/ports cũ →async và real catalog/equipment/wallet ports | owner16/11 + ACTGEAR1: Chỉ helper và block được C10 cho phép; assertions mua/money/guards giữ. |
| `tests/v2/nx171_kites.test.mjs:125` | source GEAR.kites →IDS=KITES.map | owner16/11 + ACTGEAR1: Launcher phải bao Diều giấy; các block mesh/geometry C10 không chạm. |

Giữ nguyên từng chữ GDD trace assertion `assert.deepEqual(await f.command('buy',item),{action:'buy',item});` tại nx171. Các file C10 khác và các helper/test mesh dành ACTGEAR2 không sửa. Không làm conversion Sổ8→9/362→363 vì D10 đã bỏ. Những test được nêu trong đề nhưng không pin hành vi cũ vẫn giữ nguyên.

`tools/qa/g2_places_browser.mjs` đổi flow buy-rod/bait cũ sang defaults, ba lượt câu, card/route/arrival và mua cần đỏ, xác nhận peer rod_id; `tools/qa/act_style_b_online.mjs` dùng shop/Bag, assert default thuộc quyền thay vì phải có row life2_rod. Hai file được R3 mở WRITE_SET. Driver G2 gốc nhiều browser/DB cố định không chạy nguyên harness Docker trên Mac; native proof dùng một browser render Metal + một peer WS thật, PGlite, port ephemeral, server authority/RNG/clock bình thường, không giả kết quả. Static driver guards xanh.

## Incidental

- `content/v2/so16/art.json`: đúng2dòng hash provenance.repoAnchors thay vì nội dung/count. Dùng nguyên fixture `tests/v2/fixtures/g16a_sources.json` ghi ra E/g16a-input, chạy official `gen_so16` và chỉ ghi output art.json. Theo R5; không sửa generator hay hand-edit catalog.
- Không có census/count assertion ngoài WRITE_SET cần đổi. `KNOWLEDGE.md` chỉ chèn10dòng ngay sau section J12b31/10 đầu tiên; khôi phục phần ngoài insertion so với base cho kết quả byte-identical.

## Copy mới hoặc sửa

Bảng sau lấy trực tiếp82record mới/sửa so với base trong `tests/act_compact_copy.json`, không bao copy cũ còn nguyên. Các đoạn có khoảng trắng cuối là prefix/suffix để ghép giá/tên/khoảng cách; dữ liệu động và đơn vị không bị giới hạn như một label cố định. Mọi label/notice/chip cố định qua compact gate, VI/EN đều NFC. Các tên diều8mẫu và địa danh có sẵn không đổi.

| File | Kind | VI | EN |
| --- | --- | --- | --- |
| `js/shared/life2_gear.js` | label | Cần tre mộc | Plain bamboo rod |
| `js/life2.js` | notice | Chưa có món này. | You don’t own this yet. |
| `js/hobby/gear_bag.js` | label |  đ |  ₫ |
| `js/hobby/gear_bag.js` | label | Loại đồ | Gear category |
| `js/hobby/gear_bag.js` | chip | Lại gần sạp để mua | Get closer to buy |
| `js/hobby/gear_bag.js` | label | Đang dùng | In use |
| `js/hobby/gear_bag.js` | label | Mặc định | Default |
| `js/hobby/gear_bag.js` | label | Đã có | Owned |
| `js/hobby/gear_bag.js` | label | Dùng ngay | Use now |
| `js/hobby/gear_bag.js` | label | Dùng | Use |
| `js/hobby/gear_bag.js` | label | Mua | Buy |
| `js/hobby/gear_bag.js` | label | Mua ở sạp ·  | Buy at a stall ·  |
| `js/hobby/gear_bag.js` | label | Chỉ đường | Directions |
| `js/hobby/gear_bag.js` | label | Chỉ đường:  | Directions:  |
| `js/hobby/gear_bag.js` | label | Ví | Wallet |
| `js/hobby/gear_bag.js` | label | Gợi ý mua đồ | Gear suggestions |
| `js/hobby/gear_hint.js` | label | Gợi ý mua đồ | Gear suggestions |
| `js/hobby/gear_hint.js` | chip | Muốn cần đẹp hơn? | Want a nicer rod? |
| `js/hobby/gear_hint.js` | label | Thử mồi mới? | Try new bait? |
| `js/hobby/gear_hint.js` | label | Muốn diều mới? | Want a new kite? |
| `js/hobby/gear_hint.js` | label |  đ |  ₫ |
| `js/hobby/gear_hint.js` | label |  phút |  min |
| `js/hobby/gear_hint.js` | label | Chỉ đường | Directions |
| `js/hobby/gear_hint.js` | label | Để sau | Later |
| `js/hobby/gear_hint.js` | label | Đóng | Close |
| `js/hobby/gear_hint.js` | label | Đừng nhắc nữa | Don't remind me |
| `js/hobby/gear_hint.js` | label | Đã chỉ đường ·  | Route set ·  |
| `js/hobby/gear_hint.js` | label | Sạp ở phía  | Stall to the  |
| `js/hobby/gear_hint.js` | chip | Xuống xe để xem hàng | Get off to browse |
| `js/hobby/fish_world.js` | label | Đồ | Gear |
| `js/hobby/fish_world.js` | label | Chọn đồ câu | Choose fishing gear |
| `js/life2.js` | label | Đồ câu & diều | Fishing & kites |
| `js/life2.js` | chip | Lại gần sạp để mua. | Get closer to a stall. |
| `js/life2.js` | chip | Món này có sẵn. | This item is included. |
| `js/life2.js` | label | Túi đã đầy. | Your bag is full. |
| `js/life2.js` | label | Túi đồ | Bag |
| `js/life2.js` | label | Xem hàng | Browse |
| `js/life2.js` | label | Mồi cám ∞ | Bran bait ∞ |
| `js/phone/wallet.js` | label | Đồ câu & diều | Fishing & kites |
| `js/phone/wallet.js` | label | Túi đồ | Bag |
| `js/shared/life2_gear.js` | label | Cần tre sơn đỏ | Red-lacquer rod |
| `js/shared/life2_gear.js` | label | Cần gỗ mun | Ebony rod |
| `js/shared/life2_gear.js` | label | Cần sợi có máy | Fibre reel rod |
| `js/shared/life2_gear.js` | label | Cần khảm xà cừ | Mother-of-pearl rod |
| `js/shared/life2_gear.js` | label | Mồi cám | Bran bait |
| `js/shared/life2_gear.js` | chip | Dùng mãi không hết | Never runs out |
| `js/shared/life2_gear.js` | label | Mồi giun | Worm bait |
| `js/shared/life2_gear.js` | chip | Cắn nhanh hơn chút | Slightly faster bites |
| `js/shared/life2_gear.js` | label | Thính rang | Roasted groundbait |
| `js/shared/life2_gear.js` | label | Cắn nhanh hơn | Faster bites |
| `js/shared/life2_gear.js` | label | Mồi tôm | Shrimp bait |
| `js/shared/life2_gear.js` | chip | Dễ ra cá đối, cá bống | More mullet and goby |
| `js/shared/life2_gear.js` | label | Mồi ngô | Corn bait |
| `js/shared/life2_gear.js` | chip | Dễ ra cá chép, rô phi | More carp and tilapia |
| `js/shared/life2_gear.js` | label | Diều giấy | Paper kite |
| `content/v2/ui/gear_stall.json` | label | ĐỒ CÂU | FISHING GEAR |
| `content/v2/ui/gear_stall.json` | label | DIỀU | KITES |
| `content/v2/ui/gear_stall.json` | label | ĐỒ CÂU · DIỀU | FISHING · KITES |
| `js/life2.js` | notice | Cần, mồi có sẵn trong Túi đồ. | Your rod and bait are in your Bag. |
| `js/life2.js` | notice | Diều giấy sẵn; mua thêm ở sạp. | Paper kite ready; more at stalls. |
| `content/discover/spots.json` | notice | Cần, mồi sẵn; ra bờ kè câu. | Rod and bait ready; cast at the bank. |
| `js/life2.js` | label | Hết  | Out of  |
| `js/life2.js` | label |  · dùng Mồi cám |  · bran bait |
| `js/life2.js` | label | Xem hàng:  | Browse:  |
| `js/hobby/gear_hint.js` | label | Bắc | North |
| `js/hobby/gear_hint.js` | label | Đông Bắc | North-east |
| `js/hobby/gear_hint.js` | label | Đông | East |
| `js/hobby/gear_hint.js` | label | Đông Nam | South-east |
| `js/hobby/gear_hint.js` | label | Nam | South |
| `js/hobby/gear_hint.js` | label | Tây Nam | South-west |
| `js/hobby/gear_hint.js` | label | Tây | West |
| `js/hobby/gear_hint.js` | label | Tây Bắc | North-west |
| `js/hobby/gear_hint.js` | label | × | × |
| `js/hobby/gear_bag.js` | label | ∞ | ∞ |
| `js/shared/life2_gear.js` | label | Cần tre mộc | Plain bamboo rod |
| `js/hobby/gear_bag.js` | label | Cần câu | Rods |
| `js/hobby/gear_bag.js` | label | Mồi câu | Bait |
| `js/hobby/gear_bag.js` | label | Diều | Kites |
| `js/hobby/fish_world.js` | label | Dùng | Use |
| `js/hobby/fish_world.js` | label | Chỉ đường | Directions |
| `js/shared/gear_shops.js` | label | Sạp đồ câu | Fishing stall |
| `js/shared/gear_shops.js` | label | Sạp diều | Kite stall |

Biến thể tạo từ dữ liệu: tên nhóm Cần/Mồi/Diều, Đang dùng·{tên}, Mua·{giá}, giá/gói, Mua ở sạp·{d}, aria Chỉ đường:{shop}, Hết{name}·dùng Mồi cám, route/direction+{d}, {d}·{phút}. Đơn vị: `đ`/`₫`, `m`, `km`, `phút`/`min`, `∞`, dấu nhân đóng. Tên sạp gồm “Sạp đồ câu”/“Fishing stall” hoặc “Sạp diều”/“Kite stall”; địa danh dòng riêng: Sông Tam Bạc, Nhà hát lớn/Opera House, Sông Cấm, Sông Đào Hạ Lý, Hồ Tiên Nga, Hồ Bán Nguyệt, Hoàng Văn Thụ, Vườn hoa Tố Hữu. Các sạp có thể cùng địa danh nhưng id duy nhất có hậu tố. Biển atlas chỉ dùng ba record trong gear_stall.json, luôn VI.

## Gói chủ duyệt và tự xem

Chỉ có một gói tại `E/owner/`:32ảnh game thật + `tong_hop.jpg`3320×4613, `capture.json`, `tom_tat.txt`8dòng. T3:1600×900; phone:390×844CSS,DPR2,T1, ảnh780×1688; JPEG85. Mọi camera/state/equip/tier/GPU ghi trong capture.json. Đã mở riêng từng ảnh cuối và contact sheet; `E/visual-self-check.json` ghi intent, ghi chú, kích thước và SHA256 từng ảnh. Kiểm tra cuối33JPEG xác nhận toàn bộ hash/kích thước còn khớp; `E/owner_package_integrity.json`. Capture metadata có33record gồm32frame game và contact sheet.

Có đủ người mới câu/diều, danh sách Diều giấy mặc định bổ sung, Túi đồ desktop/phone + số mồi, shop Chợ Sắt và tab Mồi ở sạp preview, hai card hobby + phone, sau bấm Chỉ đường, arrival chọn item; B1 vị trí9sạp; B2 Tam Bạc/Nhà hát; B3 cả9id, Chợ Sắt, Tam Bạc đêm/T0/phone. Ảnh online bổ sung xác thực authority flow.

Các ghi chú cần chủ xem: sạp Tam Bạc nằm gần xe đỗ có sẵn, ảnh đã chuyển góc giữ mắt1,7m/cách6,6m để thấy bàn; cảnh đêm tối đúng ánh sáng thế giới. Chợ Sắt đang là công trường trên base, giữ nguyên và ghi caption. Diều giấy còn dáng sao dự phòng khi thiếu ACTGEAR2, caption nói rõ; đường hướng dẫn nâng cao/chip/beacon thuộc ACTGEAR2. Những khác biệt này không bị che hoặc giả ảnh. Bộ B1–B3 là proof để duyệt, không phải xác nhận đã được duyệt. Cache asset local ghi30lượt404 trên13đường dẫn base (nhân vật cũ, NPC, chân trời, Lê Chân và ambience; có biến thể lite), nên game dùng fallback sẵn có. Danh sách đầy đủ trong capture.json/owner_package_integrity.json; không tải bù asset hay đổi pin.

## Phân biệt với đề gốc và việc còn lại

-9CORE thay7CORE+3cityx; cập nhật số trong B1/report/tóm tắt, không sửa attachment chỉ đọc. Cityx để job sau.
- Không thêm dk09 hay sửa chuỗi Sổ vì orchestrator bỏ D10. Diều giấy chưa có KF1; job ACTGEAR1S riêng sẽ xử lý quyền implicit/progress khi được giao.
- Hiệu ứng mồi nhỏ tập trung đúng một BAITS table theo quyết định orchestrator; Q2 chưa được chủ trả lời trực tiếp và còn chờ chủ xác nhận/chỉnh lại. Quyết định bù cần đỏ tách migration riêng, chưa deploy.
- Phần live và phần công trình preview được giữ sau gate tách biệt để chủ duyệt; bật sạp/công bố là việc sau B1→B3. Không có phần live bắt buộc bị bỏ dở.
- Các thay đổi thẩm mỹ cần/diều và hình dẫn đường thuộc ACTGEAR2, không đụng WRITE_SET của họ. Optional `meshes.setRod?.(rodId)` giữ hoạt động trước/sau merge.

## An toàn phạm vi và commit

`E/final_scope_audit.json`: các hằng bị khóa byte-identical; protected paths/C10 không đổi; KNOWLEDGE ngoài insertion byte-identical. Không đổi assets/ASSETS_SHA, không binary asset trong repo; không sửa main/map2/fish_mesh/fish_remote/kite_design/kite_mesh/kite_world/kite_session, không sửa gate text. `git diff --check BASE` sạch. Không cài dependency, fetch Internet/Meshy, push/deploy/restart/release hay đọc auth homes. Chỉ branch hiện tại được commit.

Các fixture Linux bị treo ở run superseded chỉ được xử lý sau khi xác minh PID là hậu duệ shell của job và cwd trong worktree; audit `E/selector_fixture_cleanup.json`. Không kill theo tên/cổng hoặc đụng process job khác.

Commit mã cục bộ (tiếng Việt):

```text
aa2e11948 Giữ danh sách sạp ngoài lượt vẽ bản đồ và prompt
852b45ee6 Giữ lịch sử mồi đã hết từ máy chủ cho gợi ý mua
0ab625f47 Cập nhật kiểm tra import âm thanh theo danh mục đồ câu mới
57fb81974 Ghi nhớ mồi cũ đã dùng hết để tránh gợi ý mua lặp
d853c2aa7 Giữ kiểm tra luồng mua trong mô-đun Túi đồ
e8993ac64 Bổ sung nan tre bằng canvas cho diều trưng bày ở sạp
8b47a1c95 Rà ảnh sạp, tránh khu sân Lạch Tray và hoàn thiện chữ diều
85ad7c09b Thêm đồ câu diều mặc định, Túi đồ và gợi ý chỉ đường
```

Báo cáo trong repo và E có nội dung giống nhau. Selector đã hoàn tất và đối chiếu base; chủ vẫn chưa duyệt bật sạp. Không có phần live bắt buộc còn dở.

STATUS: GO
