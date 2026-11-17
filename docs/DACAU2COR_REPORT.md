# DACAU2COR — gộp DACAU2C, giữ hàng đồ ACTGEAR1FU

Ngày 17/11/2026, Asia/Ho_Chi_Minh. Nhánh riêng `mac/DACAU2COR`; base duy nhất `d46ccc4b9ec701d848b4c03edca7aaa91a627a7d`. E = `/Users/macstudio/hp-world-work/jobs-out/DACAU2COR`.

Đã gộp tám mẫu cầu trang trí và các luồng kho/mua/trang bị/chỉ đường của DACAU2C vào base ghim, giữ layout ACTGEAR1FU. Nút Mua/Buy không chứa giá; giá có chip riêng, mỗi ô một trạng thái/hành động; nút không xuống dòng. Header shop có tên và một dòng địa điểm · khoảng cách, không lặp tiêu đề nhóm; Túi đồ không lặp dòng Đang dùng. Tab Cầu chỉ ở Chợ Sắt; sạp khác giữ thông báo và Chỉ đường.

## Merge và sai lệch ref cục bộ

`git merge --no-ff --no-commit fix/DACAU2C` trả `Already up to date`: ref ấy trỏ `44a87f44ec6d8dddcf272627ed22a94c82993531`, là base DACAU2A, chưa có mã C. Không sửa ref của job khác, không fetch. Bản bàn giao C đầy đủ ở ref cục bộ `mac/DACAU2C`, commit `57828b040f49eda7d9092c52cae89f4c65c6e37e`; đã đọc report/source và gộp đúng commit đó bằng `--no-ff` vào nhánh của job.

Merge commit mã: `a777b3b7ad527a34368d05026bce82600fccbf03`, hai parent lần lượt là base ghim và bản bàn giao C. Giải quyết đúng hai hunk conflict ở `js/hobby/gear_bag.js`: giữ header/hàng/nút/chip ACTGEAR1FU, nối category shuttle, tab market-only, thông báo Chỉ đường, `mountShuttleGearSection`, `cProgress` và render cuối của C. Log: `logs/merge-requested.log`, `logs/merge-actual.log`, `logs/commit-code.log`.

Commit bổ sung `d15bd71644e151e1eee7e5b09ef99e7387b684b0` cập nhật tối thiểu pin include C của ENTRY1OR theo quyền Test Oracles; không che lỗi include A đã có trên base.

Base đã xóa một getter trùng, còn C xóa bản kia; merge tự động làm mất cả getter. Đã giữ nguyên byte `js/life_solo.js` của base, với đúng một export `soloLifeWalletRef`. `node --input-type=module --check < js/life_solo.js` đạt; regression cũng import và gọi getter thật. Không thêm lần xóa thứ hai.

## API và phạm vi

Đã đọc CLAUDE, KNOWLEDGE liên quan, report DACAU2A/ACTGEAR1/1FU/2/2FU, spec và TEXT_RULE qua MAC_ATTACH. Các phụ thuộc A/ACTGEAR/ACTGEAR2 có trên base. Tiếp tục dùng đúng API đã gộp:

| Thiết kế | API thực dùng |
| --- | --- |
| Catalog/quyền ngầm | `SHUTTLES`, `DEFAULT_IDS`, `gearKind`, `ownsGear(id, qty, progress)`, `shuttleUnlock` |
| Mua và ví | LIFE2 `command('buy', item)`; transaction/ledger/receipt ACTGEAR, solo adapter cùng ví |
| Tiến độ | `app.get('shuttle').progress(q,id)`; client `getProgress()`/event `progress`, solo store A |
| UI/skin | `registerHeaderAction`, `registerResultSlot`, `registerSkinProvider`, `toast`; `mountGearBag` và `mountShuttleGearSection` |
| Chỉ đường | `createGearHints().directions(itemId)`, `setDestination({id:'gearshop:tam_bac_market',kind:'gearshop',guide:true,...})`, proximity poll 500 ms |

Chỉ market `tam_bac_market`, (-1056,210), bán cầu. Server dùng vị trí canonical và MARKET radius 60 m, không chấp nhận sạp khác; điều kiện sao từ progress server. Giá do catalog/server quyết định. Default/quà không bán, quà 30 sao là quyền ngầm. Không thêm bảng, không đổi physics/điểm/thưởng. Arrival giữ itemId, mở đúng tab Cầu/Cầu sóng xanh khi đi bộ; không force-open phone, không phụ thuộc `map:arrive`.

Các file ACTGEAR kế thừa từ C và được gộp:

| File:dòng | Lý do |
| --- | --- |
| `js/shared/life2_gear.js:1` | Category shuttle, catalog và quyền mặc định/quà |
| `js/life2.js:100` | Cache sao theo account/solo, slot shuttle, bridge và hydrate an toàn; mua solo, copy thiếu sao, port Túi đồ và cleanup |
| `js/hobby/gear_bag.js:6` | Nhóm thứ tư, market-only và nối UI C; xử lý conflict giữ hàng gọn ACTGEAR1FU |
| `js/hobby/gear_hint.js:101` | Shuttle chỉ chọn market; giữ route/arrival/guard ACTGEAR |
| `server/src/game/life2.js:16` | Inject progress reader, market-only và stars_required trước ledger |
| `server/src/api/life2.js:12` | Cấp reader canonical của shuttle service |
| `tests/act_compact_copy.json:130` | Ba cặp VI/EN theo DACAU2C R14 |

Thay đổi riêng vòng COR ở `js/ui3/shuttle-bag.js`, `css/ui3/shuttle-bag.css`, `content/shuttle/copy_c.json`: giá rời nút, title Mua ở sạp, bỏ heading lặp ở shop, chip xanh dùng ink tương phản, nút disabled opacity1, viền chọn nằm trong ô để không bị cắt. Copy JSON đi qua contentTable/contentText/setUiText; thumbnail canvas chỉ vẽ hình.

`delivery-audit.json`: 39/39 tệp bảo vệ giống byte base; gồm Activities, board/chess, LIFE, getter solo, protocol, assets pin và engine A. Ba nhãn Activities giữ “Đời sống phố / Câu cá & diều / Bàn cờ”; Board host API v1 giữ nguyên. Ba khối release/scene/fish-kite UI giữ byte, không đổi hold split. Không sửa A/B ngoài hai stub C được sở hữu; `docs/DACAU2C_REPORT.md` là report lịch sử được mang theo branch C.

## Kiểm thử của bản bàn giao

Mọi lệnh dài có timeout; không cài gói/fetch/network. Node v24.22.2, arm64 macOS.

| Gate | Kết quả / log dưới E |
| --- | --- |
| C catalog/skin/UI/COR + server shop, preload | 25/25 đạt, `logs/owned-final-preload.log` |
| Required plain: C + shop + mọi actgear1/2 + rgclean3b/3d | 88: 86 đạt, 2 lỗi giống base; `logs/focused-required-plain.log` |
| Mở rộng preload: toàn bộ shuttle, server shuttle/life2, ACTGEAR1/2 và keep-green, board pins | 274: 271 đạt, 3 lỗi giống base; `logs/focused-preload.log` |
| Regression mới `tests/shuttle/c_actgear1fu.test.mjs` | 5/5 đạt; ACTGEAR1FU gốc cùng lượt đạt 4/4; `logs/merge-gates-final.log` |
| Fails-on-base plain và preload | Cùng regression mới: 4 lỗi / 1 đạt ở cả hai chế độ; lỗi hành vi thiếu tab/nhóm/link/cell C, getter vẫn đạt; `logs/fails-on-base-{plain,preload}.log` |
| Cú pháp | 22/22 JS/MJS đạt, getter parse riêng đạt; `logs/audit-delivery-final.log` |
| Text gate theo TEXT_RULE | 8 file JS ship thay đổi, errors=[]; `text-gates.json` |
| i18n và brand | CI content/JS đạt; JS strict 9035 finding như base, added=[]/removed=[]; brand 0 hit; `i18n-comparison.json`, `logs/i18n-*.log`, `logs/brand.log` |
| Assets/waterbfs | Đạt, không đổi ASSETS_SHA; `logs/assets.log`, `logs/waterbfs.log` |
| Plan default/phocang | Cùng 4533 files, đủ 5/5 tệp C mới; cùng 3 finding nền ở vase/overlay.js như base (4528 files); `build-*.json`, `base-gates/build-*.json` |

Ba lỗi focused đã tái hiện đúng trên detached base dưới E/base: `act_style_b_hobby` bắt selector màu trong CSS có sẵn; rgclean3b có `3 !== 0`; rgclean3d liệt kê đúng ba source finding ở `js/nq/vase/overlay.js:52:20`, `:54:41`, `:55:41`. Không sửa CSS/checker/vase ngoài WRITE_SET để làm gate xanh. Build không được coi là xanh tuyệt đối và không dựng/phát hành một dist đầy đủ qua finding nền. Cả năm tệp mới có trong hai kế hoạch đầu ra; source C không thêm finding. Log đối chứng: `logs/base-focused-failures.log`, `logs/base-delivery-gates.log`.

## Regression selector

Lệnh bắt buộc, timeout 7200 s (120 phút, gồm thời gian chờ slot):

```text
node --import E/force_test_exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d46ccc4b9ec701d848b4c03edca7aaa91a627a7d --run --test-timeout 240000
```

Preload chỉ thêm `--test-force-exit` vào runner Node con sau khi assertions kết thúc, không sửa selector/fixture/repo. Lượt này `selected=764/1968 full=no`, có `TEST_SELECT_WAIT 2 slot=2/6`; không chạy full suite. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env, laptop CI chạy lại Linux. Existing browser tests do selector chọn chạy headless như đã chọn. Không có trường hợp SELECTOR_FULL_SKIPPED.

Cụ thể `tests/v2/g9_phone.test.mjs` có ca Chromium thật được chọn: đạt sau 6134 ms, kiểm 8 bản ghi và tương phản ≥4,5:1. Runner Playwright mặc định headless với `--disable-gpu`, dùng kiểm DOM/phone; chứng cứ GPU thật của COR là package Metal dưới đây.

Dòng tổng kết nguyên văn:

```text
TEST_SELECT pass=8443 fail=65 files=763 ms=3840189 skip=21
```

Selector thoát 1; 28 tệp lỗi có đối chứng base được liệt kê trong `selector-classification.json`. Pin C của ENTRY1OR được sửa và chạy lại riêng như ghi dưới đây.

Đã chạy lại selector `--base d46ccc4b9ec701d848b4c03edca7aaa91a627a7d --json` với timeout 5400 s sau khi thêm report và sửa pin ENTRY1OR: `changed=29 selected=764/1968 full=no`, added=[]/removed=[] so với lượt đã chạy. Không có delta cần chạy thêm. 763 tệp đã chạy, một tệp watchdog được Darwin quarantine như trên; ENTRY1OR đã chạy lại riêng sau sửa pin. Bằng chứng: `selection-final.json`, `selection-coverage.json`, `logs/selection-final.log`.

`fail=65` của reporter gồm 63 ca fail và 2 ca cancelled của RGCLEAN3g. Nhóm server kết thúc 2160 đạt / 5 lỗi base-env / 4 skip; cả bốn ca `server/test/shuttle_shop.test.js` đạt trong selector.

Đối chứng trên detached worktree `E/base` có HEAD đúng base ghim, không sửa mã nền. Phân loại các lỗi đã thấy:

| Tệp/nhóm | Đối chứng và nguyên nhân |
| --- | --- |
| `tests/act_style_b_hobby.test.mjs` | Cùng assertion CSS token-only đã lỗi trên base; `logs/base-focused-failures.log`. |
| `tests/e10_hermetic_census.test.mjs`, `tests/j11_phone_fit.test.mjs`, `tests/nx22_j11_scope.test.mjs` | Cùng lỗi census/environment contract và J11 có sẵn; NX22 có 17 ca lỗi. `logs/base-selector-early.log`. |
| `tests/entry1_release.test.mjs` | Lượt selector bắt đầu trước commit d15bd7164, thấy cả include A và C so với pin lịch sử. Pin C đã sửa tối thiểu; rerun còn đúng lỗi include A giống base, không che lỗi nền. `logs/entry-manifest-pin-updated.log`, `logs/base-selector-early.log`. |
| `tests/nx86_mackit_negative_fixture.test.mjs`, `tests/v2/i1e_activation.test.mjs` | Base/env: 4 + 1 ca liên quan prctl hoặc `/proc` trên Darwin; `logs/base-nx86.log`, `logs/base-i1e.log`. |
| `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs`, `tests/v2/nx76_phone_fixture_ownership.test.mjs` | Base/env: 2 + 4 + 8 ca, fixture Linux và thiếu `/opt/box/game-shot.mjs`; `logs/base-linux-fixtures.log`. |
| `tests/pages/build_pages.test.mjs`, `glb_parts.test.mjs`, `cifix111_rgclean3c_integration.test.mjs`, `rgclean3b_slice.test.mjs`, `rgclean3c_slice.test.mjs`, `rgclean3d_slice.test.mjs`, `rgclean3e_slice.test.mjs`, `rgclean3n_slice.test.mjs` | Cùng ba finding `js/nq/vase/overlay.js` kể trên: 10 ca lỗi, gồm hai preset của 3n; `logs/base-pages-build.log`, `logs/base-pages-additional.log`, `logs/base-focused-failures.log`, `logs/base-pages-nq13.log`. Ca deploy chỉ dùng `--dry-run` và `stub_wrangler`, chưa gọi tài khoản hay phát hành; build từ chối trước bước stub. |
| `tests/pages/rgclean3g_slice.test.mjs` | Hai ca cancelled với cùng “Promise resolution is still pending but the event loop has already resolved” trên base Node24; `logs/base-pages-nq13.log`. |
| `tests/nq/nq13_integration.test.mjs` | Cùng ba finding vase, `logs/base-pages-nq13.log`. |
| `tests/nq/nqclass2.test.mjs`, `tests/nq/nqdanhnhan1.test.mjs`, `tests/nq/nqtt2_vase.test.mjs` | Cùng ba finding vase; `logs/base-nq-additional.log`. |
| `tests/nq/nqtt1_timeline.test.mjs`, `tests/nq/nqtt3_classphoto.test.mjs` | Cùng 1 ca cleanup timer (`1 !== 0`) và 3 ca countdown/dock/NPC trên base. Tổng lượt NQ bổ sung 70 ca: 63 đạt / 7 lỗi giống candidate; `logs/base-nq-additional.log`. |
| `server/test/i1a_economy.test.js`, `server/test/i1e_internal.test.js` | Base/env: lần lượt ENOENT ở `/work/i1a-restart-*` và `/proc/self/task/<pid>/children`. Hai ca đã chạy trên base và lỗi cùng vị trí/nguyên nhân; `logs/base-server-i1.log`. |
| `server/test/nx140_gateway_seq_fuzz.test.js` | Base/env trên Mac arm64: cả 3 ca lỗi. Hai ca fault-injection có `minimizedReplay.verified=false`; ca sạch dừng ở `child-rss-ceiling`/`resource-baseline`. Không đổi fuzz/threshold/gateway; `logs/base-server-nx140.log`. |



## Gói owner mới

Đúng một package `E/owner/`: 4 JPG + `tom_tat.txt` sáu dòng. Tự chụp bằng `node tools/qa/gpulock.mjs run -- node tools/qa/shuttle_c_capture.mjs --only cor --out E`; chỉ HTTP loopback port 0, asset từ Git object đã có tại pin, không request ngoài.

| JPG | Nội dung |
| --- | --- |
| `tui_do_cau_pc.jpg` | Túi đồ, nhóm Cầu, một trạng thái và chip giá riêng |
| `cho_sat_cau_pc.jpg` | PC shop Cầu, Cầu sóng xanh được chọn, nút Mua và header gọn |
| `chi_duong_cho_sat_pc.jpg` | Chip đích Chợ Sắt, chấm đường và mũi tên thật |
| `cho_sat_cau_phone.jpg` | Phone 390×844 CSS, DPR3, tab Cầu và món được chọn |

Đã mở xem trực tiếp cả bốn JPG cuối. PC1280×720 TIER3, phone390×844 DPR3 TIER1; GPU thật `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Không dùng SwiftShader/D3D11 cho chứng cứ. Màn Cầu của tôi phone cũng được audit/chụp PNG ở `capture/cor-my-shuttles-phone.png`.

Đã phát hiện chip Đang dùng ban đầu chỉ 4,17:1 và sửa. Bốn audit cuối: min contrast 6,555:1 cho inventory/Cầu của tôi, 5,231:1 cho shop PC/phone; chữ mới ≥4,5:1. Ô PC160×176, phone không tràn ngang; mỗi ô một state/action, nút ≥44×44 và nowrap, không chữ bị cắt trong các trạng thái đã xem. Viền chọn đã chuyển vào trong ô sau khi thấy viền ngoài bị cắt ở phone. Giá không chen vào Chỉ đường. Telemetry `capture-metrics-cor.json`; source/owner SHA256 ở `delivery-audit.json`, đối chiếu hash cuối đạt trong `logs/owner-final-check.log`. Arrival dùng teleport tới cửa để đặt cảnh, rồi poll ACTGEAR thật tự mở đúng món; không phát event giả. Không khẳng định FPS trên host dùng chung.

## Test oracles updated

Các thay đổi dưới đây được giữ có chủ đích từ branch C hoặc bổ sung tối thiểu trong COR theo DACAU2COR mục 5, DACAU2C Task3 và quy tắc Test Oracles của owner; không đổi assertion của tính năng khác:

| File:dòng | Trước → sau; lý do |
| --- | --- |
| `tests/j13a_allocation.test.mjs:5` | Danh sách loại khỏi tổng byte chess `[shuttle.js, shuttle_anim.js]` → thêm đúng `shuttle_skin.js`; skin C không thuộc payload chess. Giữ nguyên giới hạn byte và mọi @frame assertion. |
| `tests/nx39_board_payload.test.mjs:29` | Cùng exemption `shuttle_skin.js`, vẫn kiểm cùng scope/UTF-8 và trần chess <220KiB. |
| `tests/pages/rgclean3b_slice.test.mjs:341`, `:345` | Không có copy C → regex chấp nhận đúng một include `content/shuttle/copy_c.json` với nguyên why/vị trí, rồi loại đúng hàng khỏi pin cũ. Mọi include và source finding khác vẫn kiểm. |
| `tests/pages/rgclean3d_slice.test.mjs:230`, `:244` | Cùng pin include chính xác cho copy C; không nới multiset source finding. |
| `tests/entry1_release.test.mjs:64` | So toàn manifest với lịch sử trước C → kiểm đúng một include `copy_c.json` cùng nguyên `why`, loại riêng hàng ấy khi so pin cũ; mọi key và authentication assertion khác giữ nguyên. DACAU2C Task3 bắt buộc đưa JSON vào release, DACAU2COR mục 5 và quyền Test Oracles cho phép sửa assertion pin hành vi cũ. Rerun 6 ca: 5 đạt, 1 vẫn lỗi do include `content/shuttle/copy.json` của A đã có trên base; `logs/entry-manifest-pin-updated.log`. |

Không sửa test ACTGEAR1/2 có sẵn. Regression COR là tệp mới, statement đầu tự nạp register và import repo động sau đó.

## Incidental

`tools/pages_manifest.json:288`: thêm đúng một registry object bốn dòng cho `content/shuttle/copy_c.json`, vì UI C phải có copy trong đầu ra. Đây là incidental được owner cho phép (≤10 dòng); không sửa assertion logic/checker/build implementation. Các row copy test đã được cho phép riêng bởi DACAU2C R14.

Không push/deploy/release/repin hoặc khởi động lại dịch vụ dùng chung; không network fetch/install; không child agents, không sudo, không đọc/copy credentials hoặc auth home, không signal process job khác. Server QA và fixtures dùng tiến trình/dữ liệu tạm của chính lượt chạy. Chỉ commit trên `mac/DACAU2COR`, commit tiếng Việt và co-author đúng yêu cầu.

Meshy: 0 model, 0 credit.

STATUS: GO
