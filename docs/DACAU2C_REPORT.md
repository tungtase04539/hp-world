# DACAU2C — cầu trang trí, Chợ Sắt và Chỉ đường

Ngày 17/11/2026 (giờ Việt Nam). Nhánh `mac/DACAU2C`; BASE cố định `44a87f44ec6d8dddcf272627ed22a94c82993531`. E = `/Users/macstudio/hp-world-work/jobs-out/DACAU2C`.

Đã bổ sung đủ tám mẫu cầu thuần trang trí, quyền sở hữu ngầm, mua theo tiến độ tại Chợ Sắt, trang bị cục bộ, “Cầu của tôi”, nhóm Cầu trong Túi đồ, tab Cầu ở chợ và gợi ý kết quả có Chỉ đường. Dùng lại kho, ví, giao dịch, receipt, sheet và hướng dẫn ACTGEAR đã gộp; không tạo bảng hay hệ thống cửa hàng mới. Không đổi vật lý, cửa sổ chạm, điểm hoặc thưởng đá cầu.

## Phụ thuộc và API thực dùng

Đã đọc `CLAUDE.md`, các phần liên quan trong `KNOWLEDGE.md`, `docs/DACAU2A_REPORT.md`, `docs/ACTGEAR1_REPORT.md`, `docs/ACTGEAR2_REPORT.md` cùng DESIGN/ARTBOARDS, TEXT_RULE và các hợp đồng ACTGEAR1/2 qua MAC_ATTACH. Các phụ thuộc của stop rule đều có trong BASE. Theo R1/R14, tên ACTGEAR2 được dùng cho phần hướng dẫn đường; không có gói NAVROUTE riêng.

| Tên trong thiết kế | API đã gộp và cách C sử dụng |
| --- | --- |
| Catalog / quyền mặc định | `js/shared/life2_gear.js`: `SHUTTLES`, `gearKind`, `DEFAULT_IDS`, `ownsGear(id, qty, progress)`; `js/shared/life2.js` đã re-export catalog này |
| Mua trực tuyến | `createLife2().command(accountId, body)` → giao dịch ACTGEAR, `life2_items`, `wallet_ledger`, `life2_receipts`; route `/v1/life2` cung cấp tiến độ canonical |
| Tiến độ đá cầu | Server `app.get('shuttle').progress(q,id)`; client `api.getProgress()` / `api.registry.getProgress()` và event `progress`; solo `game.shuttle.soloStore.getProgress()` |
| Trang bị / lưu | `game.life2.setEquip(id)`, `equip`, solo `hp3d.life2.solo.v1`, online `hp3d.life2.equip.v1.<account>`; thêm slot `shuttle`, không gửi vào start/finish |
| Header / kết quả / skin / toast | `registry.registerHeaderAction`, `registerResultSlot`, `registerSkinProvider`, `registry.toast`; `run:start` nối cosmetic vào public `controller.session.world.shuttle.root` |
| Túi đồ / cửa hàng | `mountGearBag`, `openActivity('thu-vui',{leisure:'bag'})` và `{leisure:'shop',shop,item}`; `params.item` chọn tab qua `gearKind` và focus đúng món |
| Chỉ đường / tới nơi | `createGearHints(...).directions(itemId)`, `nearestGearShop`, dynamic import map2, `setDestination`, watch `{shopId,itemId}` và proximity poll 500 ms; dùng nguyên guard phương tiện/phone/coach/overlay/nội thất của ACTGEAR |
| Glue server C | `extend(svc,app)` đăng ký `svc.registerAction('bag', ...)`; đọc progress + `life2_items` trong transaction khóa account của A |

Đích thực: `{x:-1056,z:210,id:'gearshop:tam_bac_market',kind:'gearshop',label:'Sạp đồ chơi · Chợ Sắt',guide:true}`. Shop ID đã gộp là **`tam_bac_market`**, không đổi tên hay tọa độ MARKET. Đến nơi đi bộ, helper mở sheet đúng một lần, tab Cầu, đúng item. Đi xe giữ nhắc “Xuống xe để xem hàng”; trạng thái thuyền/đường bộ dùng chip ACTGEAR2 hiện có.

## Catalog, giao dịch và lưu trang bị

| ID (`life2_cau_…`) | VI / EN đầy đủ trong catalog | Giá | Điều kiện |
| --- | --- | ---: | --- |
| `do_pho` | Cầu đỏ phố / Street red shuttlecock | Có sẵn | Ngầm cho mọi save/account |
| `phuong` | Cầu cánh phượng / Flamboyant wing shuttlecock | 3.000 đ | L1 và L2 mỗi bậc ≥1 sao |
| `song` | Cầu sóng xanh / Blue wave shuttlecock | 3.000 đ | L1 và L2 mỗi bậc ≥1 sao |
| `la_bang` | Cầu lá bàng / Sea almond leaf shuttlecock | 4.000 đ | L3–L5 mỗi bậc ≥1 sao |
| `ke_soc` | Cầu kẻ sọc / Striped shuttlecock | 5.000 đ | 12 sao |
| `hoang_hon` | Cầu hoàng hôn cảng / Harbour sunset shuttlecock | 6.000 đ | L6–L8 mỗi bậc ≥1 sao |
| `den_long` | Cầu đèn lồng / Lantern shuttlecock | 8.000 đ | 20 sao |
| `anh_sao` | Cầu ánh sao / Starlight shuttlecock | Không bán | Quà ngầm khi đủ 30 sao |

`shuttleUnlock(id,progress)` dùng chung client/server, kiểm từng bậc của chặng hoặc tổng sao, trả `{ok,needStage? / needStars?}`. `ownsGear` nhận tiến độ để nhận quà 30 sao; cả mặc định lẫn quà không cần row, grant hay migration. `shuttleOffer` loại hai món không bán; mua tại chợ trả `bad_item`. Kiểm thử chứng minh account rỗng chỉ có Cầu đỏ phố, quà xuất hiện 29→30 sao mà không thêm row.

**Chỉ Chợ Sắt bán cầu.** Server dùng vị trí movement đã chấp nhận, WALK/SIT và còn mới; với category shuttle, kiểm riêng `near(pos, MARKET,60)` ngay cả khi bật mọi sạp ACTGEAR. 10 m mua được, 70 m và sạp khác trả `market_required`. Sau đó kiểm tiến độ canonical trong cùng transaction, thiếu sao trả HTTP409 `stars_required` (“Cần thêm sao đá cầu” / “Need more shuttle stars”). Giá lấy từ policy server; gửi `price:1` vẫn trừ đúng 3.000 đ. Giữ nguyên `already_owned`, `insufficient_funds`, ledger, receipt replay và kiểm intent. Receipt đã commit được replay sau khi rời chợ, không trừ tiền lần hai.

Solo gọi nguyên adapter ACTGEAR, dùng sao trong solo store A, MARKET60m, giá catalog và receipt đã lưu trong save. Cầu trang bị lưu cùng slot cần/mồi/diều; localStorage online tách account. Cầu ánh sao đã trang bị được giữ trong lúc chờ hydrate tiến độ canonical đúng account. Cache sao tách solo/account, bỏ response bắt đầu ở account khác; Túi đồ đang mở không dùng lại sao của account trước. Không đưa skin ID vào lượt chơi.

## Mọi file ACTGEAR được sửa

| File:dòng | Thay đổi hẹp và lý do |
| --- | --- |
| `js/shared/life2_gear.js:1`, `:5`, `:25` | Nối 8 dòng catalog, quyền mặc định/quà và `gearKind('shuttle')`; không đổi giá/hiệu ứng đồ câu/diều |
| `js/life2.js:100`, `:104`, `:115`, `:134` | Cache tiến độ qua port A, slot shuttle và bridge dùng lại kho/ví/route; cache sao riêng account/solo, giữ quà lúc tải và chỉ validate khi kho đúng account đã hydrate |
| `js/life2.js:189`, `:200`, `:280`, `:350` | Copy lỗi thiếu sao, solo mua tại chợ + điều kiện, cấp port cho Túi đồ và bỏ bridge khi destroy |
| `js/hobby/gear_bag.js:6`, `:12`, `:27`, `:35`, `:71` | Nhóm thứ tư, tab chỉ ở market, dòng chỉ nơi bán ở sạp khác, copy UiText và hydrate progress, không fallback sao của account cũ |
| `js/hobby/gear_hint.js:101`, `:105` | Chỉ shuttle lọc shop.market trước chọn route; nhãn protocol tr VI/EN viết sẵn, giữ watch, arrival và guards |
| `server/src/game/life2.js:16`, `:39` | Inject progress reader; market-only, offer và unlock trước ledger; không đổi flow giao dịch còn lại |
| `server/src/api/life2.js:12` | Cấp reader `(q,id)=>app.get('shuttle').progress(q,id)` |
| `js/life_solo.js:6` | Sửa lỗi tích hợp R2: BASE có hai export cùng tên `soloLifeWalletRef`; bỏ đúng bản trùng trước attach, giữ getter sau attach như hợp đồng A/ACTGEAR1 |
| `tests/act_compact_copy.json:130` | Thêm đúng ba dòng copy C theo R14; không đổi assertion hoặc dòng copy cũ |

Không sửa test ACTGEAR1/2 nào, không sửa các file A bị cấm hay lãnh thổ B, không sửa protocol/net/gateway, không thêm migration. `GEAR_STALLS_LIVE` vẫn là giá trị đã gộp.

## UI, nội dung và diện mạo

Card PC 760×600; grid 4×2, ô đo thực 160×176. Phone 390×844: 2×4, ô 171×176, cuộn đủ tám món, không tràn ngang. Mỗi ô có đúng một trạng thái: Đang dùng / Dùng / giá + Chỉ đường / khóa sao/chặng / quà30 sao. Nút nhỏ nhất 44×44, keyboard và focus ring; header PC40px, phone44px tròn. Tên VI được giữ nguyên, class `name` VI22/EN28 và tối đa hai dòng theo R13; bản EN trong grid bỏ “shuttlecock”.

Gợi ý kết quả dùng `starsBefore`, `starsAfter`, `stagesCleared`, chỉ lấy món vừa mở, chưa sở hữu và còn mua được; localStorage try/catch theo ID để không nhắc lại. Đóng kết quả trong lúc chờ progress không đánh dấu nhầm là đã xem. Bag cũng có thẻ gợi ý món mua được. Toast “Mở bán cầu mới” đã chụp từ lượt L2 thật trong solo store A.

`content/shuttle/copy_c.json` được đăng ký bằng `contentTable`, mint `contentText`, biến đổi `uiFormat`, render `setUiText`; không canvas/SVG text. Thumbnail96/64px và feather atlas chỉ vẽ hình, gradient, gân lá và sọc nguyên gốc. Không chữ/logo/nhân vật trên cầu.

Geometry dùng chung theo chất lượng; atlas refcount theo ID/kích thước. T1:20 tam giác, texture256², trail8; T2–3:112 tam giác, texture512², trail24. Cầu ánh sao có sparkle chỉ T2–3. Cầu đèn lồng chỉ emissive base + **một** additive sprite ban đêm, không thêm `THREE.Light`. Thay/thoát skin dispose texture/material/geometry; đo thật cache về0/0. TIER0 nhận CSS swatch qua cùng skin provider. Touch chỉ chọn bố cục/input, chất lượng lấy TIER.

## Kiểm thử và build

Tất cả lệnh dài có timeout; selector timeout7200s, không chạy full suite, không cài gói/fetch. Node `v24.22.2`, arm64 macOS.

| Gate | Kết quả / bằng chứng dưới E |
| --- | --- |
| Test mới plain | **20/20**,0 skip/cancel; trích từ `focused-final-plain.log` trong `new-final-summary.json` |
| Test mới preload | **20/20**,0 skip/cancel; trích từ `focused-final-register.log` trong `new-final-summary.json` |
| Regression fails-on-BASE | Catalog + server: **0 pass / 7 fail** cả plain/preload; `fails-on-base.log`, `fails-on-base-register.log`; thất bại thật ở số lượng catalog, `bag`, market và stars, không chỉ import |
| Focused hiện tại plain + preload | Mỗi lượt **457:452 pass / 1 fail BASE / 4 skip**; `focused-final-plain.log`, `focused-final-register.log` |
| Focused BASE | Plain401:389 pass / 8 fail / 4 skip; preload408:396 pass / 8 fail / 4 skip (`base-focused-plain.log`, `base-focused-register.log`); chênh7 test BASE do lượt preload có thêm hai file oracle cờ vua; tám lỗi BASE gồm duplicate getter/phone và manifest |
| Phạm vi focused | `tests/shuttle/**`, server shuttle/life2/actgear1, mọi `tests/actgear*`, life_rules, phoneact, act_style_a, act_style_b_hobby, act_compact, j12a/j12b, map2, j13a và nx39 |
| UI / route sau sửa nhãn protocol | **21/21** cả plain/preload; `route-copy-final-plain.log`, `route-copy-final-register.log` |
| Text gate | `checkContent(f,releaseText(f,s).check,rules,s).errors=[]` cho mọi JS ship thay đổi; `text-final.log` |
| i18n content / JS | Cả hai exit0. Strict JS vẫn9036 finding như BASE, multiset `{file,rule,literal}` added=[]/removed=[]; `i18n-content-release.log`, `i18n-js-final.log`, `i18n-comparison.json` |
| Brand | Exit0, content0 hit; `brand-final.log` |
| Build default + phocang | Cả hai `errors=[]`,4515 files; cả5 tệp ship mới đều có trong plan/dist; `build-default.json`, `build-phocang.json`. Build source `4aee2e6f8`; log `build-default-final.log`, `build-phocang-final.log` |
| Asset gate | Exit0; `assets-release.log`; ASSETS_SHA `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e` không đổi |
| World / route | diag T0/T3:0JS, mọi entity OK; tour T0/T3 mỗi27 ảnh, `NO JS ERRORS`; waterbfs exit0,1373×790. Đã xem contact sheet54 ảnh và bốn ảnh sân/chợ T0/T3 (`tour-contact.jpg`, `capture/spot-…`) |
| Selector | Run gốc:8398pass/44fail,757tệp,21skip;19tệp đỏ đã phân loại đủ:15BASE/môi trường,2oracle C sửa và rerun xanh,2rerun xanh; `test-select.log`, `selector-classification.json` (unclassified=[]) |

Build chạy mỗi project trong process riêng, heap8GiB. Lượt thử cũ ghép hai plan với heap mặc định4GiB đã OOM; hai lượt build thành công từ commit code cuối thay thế lượt đó. Server QA riêng `--serve` dùng port0, hết giới hạn3600s sau khi chụp/xem xong; helper chỉ SIGTERM PID con do job tạo với cwd đúng worktree (`qa-server.log`), không phải timeout của test/diag/tour.

Focused chạy plain và `--import ./tests/net/register.mjs`, concurrency1. Mỗi test C mới tự load register ở statement đầu rồi mới dynamic import repo modules. BASE snapshot tạo từ `git archive` của SHA cố định trong `E/base`; chỉ chép các test regression mới để chứng minh fails-on-base, không sửa implementation BASE. Snapshot có Git metadata độc lập, HEAD đúng SHA cố định và tracked source không đổi (`base-git-fixture.log`), để test đọc Git không nhìn nhầm HEAD hiện tại.

Lệnh selector đã chạy:

```text
node --import E/force_test_exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 44a87f44ec6d8dddcf272627ed22a94c82993531 --run --test-timeout 300000
TEST_SELECT pass=8398 fail=44 files=757 ms=4225572 skip=21
```

Preload ngoài repo chỉ thêm `--test-force-exit` vào Node test child để fixture không giữ tiến trình sau khi test xong. Selector chờ slot1135762ms (~18phút56giây), không tính là lỗi. Run gốc chọn758/1953, `full=no`; plan cuối sau khi có báo cáo:27tệp thay đổi,759/1953 được chọn, `full=false`; delta chỉ thêm đúng1tệp so với run gốc (`selector-final-delta.json`). Tệp thêm duy nhất `tests/gfx_gbrhffu_handoff.test.mjs` đã chạy Node riêng1/1 (`selector-extra.log`); hai oracle payload cờ vua sửa sau lúc selector khởi chạy đã rerun7/7; conversion manifest vẫn giữ đúng lỗi pin BASE như bảng đối chiếu. Không có SELECTOR_FULL nên không cần ngoại lệ FULL_SKIPPED. Sửa cache sau lúc selector bắt đầu được rerun focused457 test cả hai chế độ; sửa nhãn protocol cuối được rerun21 test UI/route cả hai chế độ.

## Lỗi BASE / môi trường được đối chiếu

| Nhóm / file | Kết quả đối chiếu và xử lý |
| --- | --- |
| `tests/e10_hermetic_census.test.mjs` | BASE và HEAD cùng thiếu khai báo môi trường cho hai test ACTGEAR2 đã có; `base-pages-oracles-pinned.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Bốn lỗi cùng thiếu `prctl` trên Darwin; `base-nx86-chess-oracles.log` |
| `tests/v2/i1e_activation.test.mjs` | Cùng smoke timeout vì `/proc` không tồn tại; `base-i1e.log`. Không dùng lỗi aggregate Git phụ ở snapshot cũ làm bằng chứng |
| `tests/v2/nx07_migration_scope.test.mjs` | Hai lỗi yêu cầu Linux supervisor, giống BASE; `base-nx07.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs`, `nx76_phone_fixture_ownership.test.mjs` | Tổng12 lỗi môi trường supervisor/fixture Linux, tái hiện BASE; `base-nx75-nx76.log` |
| Manifest: `tests/shuttle/a_manifest.test.mjs`; Pages `cifix112_registered_school_oracles`, `cifix116_cultural_sign_manifest`, `rgclean3d_slice`, `rgclean3dfu_oracles` | Cùng normalized hash thực `5d2ba3a7…` khác pin lịch sử `3a7f4dbf…`; `base-pages-oracles-pinned.log`, `base-pages-additional.log`, BASE focused. Hai normalization C chỉ bỏ đúng registry include mới, không repin lịch sử |
| `tests/pages/build_pages.test.mjs` | HEAD còn oracle ảnh cũ: `D_portrait_man_ga.webp`10650bytes khác42648. `base-artifact-proof.json` chứng minh bytes ảnh và provenance BASE/HEAD giống hệt. Lượt BASE Git đúng SHA dừng sớm hơn ở duplicate getter (`base-build-pages-pinned.log`); lỗi parse đó đã sửa theo R2. Hai build thực tế HEAD đều `errors=[]`; không sửa asset/pin |
| `server/test/i1a_economy.test.js`, `server/test/i1e_internal.test.js` | BASE và HEAD cùng ENOENT `/work/i1a-restart-*` và `/proc/self/task/*/children`; `base-server-env.log`12pass/2fail |
| `tests/qa/nx265_d13_evidence.test.mjs` | Selector gặp một nested Node timeout20s. Chạy lại nguyên file: HEAD64/64 và BASE64/64 (`nx265-retest.log`, `base-nx265.log`); test/reporter/fixture không thay đổi |
| `tests/pages/rgclean3g_slice.test.mjs` | Selector có2cancel do promise VM import với force-exit, BASE giống vậy. Chạy lại không force-exit, có register: cả HEAD và BASE6/6 (`rgclean3g-unforced.log`, `base-rgclean3g-unforced.log`) |
| Hai pin payload cờ vua | Lượt selector bắt đầu trước conversion C nên đỏ; đã sửa đúng ngoại lệ module bắt buộc rồi rerun7/7. Đây là oracle C đã xử lý, không gán thành lỗi môi trường |
| Backend selector còn lại | `server/test/nx140_gateway_seq_fuzz.test.js`: ba lỗi cùng BASE — hai `minimizedReplay.verified=false`, một `child-rss-ceiling` / `resource-baseline` trên Node24 arm64; `base-nx140.log`. Nhóm server kết thúc2135pass/5fail/4skip; chỉ đúng năm lỗi BASE này. |

Phân loại dựa trên BASE cố định, không dùng ref noibo cục bộ. `base-build-pages-plan.log` là lượt thử cũ dùng nhầm Git metadata hiện tại, đã loại khỏi bằng chứng; chỉ dùng fixture Git độc lập và `base-artifact-proof.json` nêu trên.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: selector chủ động bỏ fixture `/proc` bị rò trên macOS; theo host rule, base/env và laptop CI chạy lại trên Linux. Không bỏ một test browser được chọn vì giới hạn Node-only: các test browser được chạy headless như selector yêu cầu. Không sửa các fixture Linux hay hash lịch sử để làm xanh.

## Test oracles updated

Áp dụng quyền “TEST ORACLES OUTSIDE WRITE_SET” của host ngày14/11, quyết định owner16/11 đã duyệt DESIGN§4/§6.4 và Task2/3 bắt buộc thêm module skin + JSON copy. Chỉ đổi phạm vi pin đúng phần C bắt buộc; không xóa test hay tăng ngưỡng.

| File:dòng | Trước → sau | Quyết định liên quan |
| --- | --- | --- |
| `tests/j13a_allocation.test.mjs:5` | Tổng source cờ loại `['shuttle.js','shuttle_anim.js']` → thêm riêng `'shuttle_skin.js'`. Các kiểm chữ cấm/allocation vẫn quét mọi file; ngưỡng220KiB không đổi, payload cờ vẫn225269bytes | Owner16/11 + Task2: module mesh C bắt buộc, cùng ngoại lệ A hiện có |
| `tests/nx39_board_payload.test.mjs:29` | Cùng danh sách hai module → thêm riêng skin C; assertion `<220*1024`, FX_DATA và fixture/hash giữ nguyên | Cùng quyết định Task2/§6.4; test ghi rõ đo “existing chess source payload” |
| `tests/pages/rgclean3b_slice.test.mjs:341`, `:345` | Normalization pin biết include A → thêm exact include C (glob, why, vị trí ngay trước A), vẫn yêu cầu đúng1 occurrence trước hash | Task3 bắt buộc `copy_c.json`, host CENSUS INCIDENTAL cho registry entry |
| `tests/pages/rgclean3d_slice.test.mjs:230`, `:236` | Cùng normalization exact include C trước A; mọi pin/refusal còn lại giữ nguyên | Cùng quyết định Task3; không sửa checker/build implementation |

Hai oracle payload cuối pass (`chess-oracles-final.log`). Hai oracle manifest vẫn lộ hash lỗi cũ như BASE; không repin hash đó. `tests/act_compact_copy.json:130` chỉ thêm ba row dữ liệu theo quyền R14, không đổi test ACTGEAR đếm row/tab.

## Incidental

`tools/pages_manifest.json:288`: thêm đúng **4 dòng** registry include cho `content/shuttle/copy_c.json`, lý do “DACAU2C: bilingual cosmetic bag and market suggestion copy registered by shuttle-bag.” Đây là registry edit phát sinh do tệp mới theo CENSUS INCIDENTAL, tổng≤10 dòng. Không sửa `build_pages.mjs`, `source_text_context.mjs`, `pre_c2c_content.mjs` hoặc assertion/checker để che finding.

## Owner package và số liệu Metal

`final-integrity.json` xác nhận 10dòng KNOWLEDGE mới, mọi byte ngoài insertion giữ nguyên; hai build đúng commit code cuối, năm tệp mới đều có và hash sáu tệp owner khớp.

Đúng một package: **`E/owner/`**, đúng sáu tệp; `owner-manifest.json` chứa kích thước và SHA256, `capture-final-evidence.json` chứa số đo tổng hợp, `owner-gates.json` pass=true. Đã xem trực tiếp cả năm JPG. Sáu module/CSS/copy C dùng tạo ảnh không đổi sau lần chụp (`capture-source-proof.json`); sửa cuối chỉ scope cache ở life2/gear_bag và nguồn nhãn protocol trong gear_hint, không đổi bố cục/diện mạo hay giá trị nhãn.

| Tệp | Nội dung |
| --- | --- |
| `so_sanh_cau_cua_toi.jpg` | Canvas Modes gốc + PC1440×900 đêm + phone390×844 ngày, có ảnh cuộn để thấy đủ trạng thái20/30 sao |
| `so_sanh_goi_y.jpg` | Canvas Result gốc + receipt L2 thật1→4 sao, qua Chặng1; đã sở hữu phượng nên gợi ý sóng xanh + toast |
| `chi_duong_cho_sat.jpg` | Bấm nút thật: chip/đường dưới đất; sau đó shop tab Cầu với sóng xanh chọn sẵn, phone đóng |
| `tui_do_cau.jpg` | Nhóm Cầu trong Túi đồ, tám món và đủ trạng thái |
| `8_qua_cau.jpg` | Tám mesh thật × ngày/đêm × T1/T3; chỉ đèn lồng sáng đêm, ánh sao có sparkle T3 |
| `tom_tat.txt` | Sáu dòng tiếng Việt |

Tất cả browser GPU qua `tools/qa/gpulock.mjs`, headless Chrome thật, `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Không D3D11/SwiftShader.

| `__hp.tier` / mẫu | Tam giác cầu | Atlas / trail | Draw riêng skin | RAF median / p95 |
| --- | ---: | --- | --- | --- |
| 1, phone giả lập390×844 | 20 | 256² / 8 | 2, đèn lồng đêm3 | 16,7 / 16,8ms |
| 3, PC1440×900 | 112 | 512² / 24 | 2, đèn lồng đêm hoặc ánh sao3 | 16,7 / 33,3ms |
| 0, PC swatch2D | 0 mesh C | CSS procedural thumbnail | 0 | 16,7 / 16,7ms |

Số geometry/texture cache sau leave đều0/0, featureLights0. `world.stats.drawCallsAdded=6` là thống kê tổng court kế thừa A, không dùng thay cho số draw riêng skin đã đo gallery. Gallery ghi cả tier mesh yêu cầu và `__hp.tier` của host. RAF lấy44 khoảng ở trạng thái pause, visibility=visible; là số đo smoke trên Mac, chưa phải chứng nhận điện thoại vật lý hay FPS của mọi lượt chơi. Lượt đo cũ sau khi mở trang caption phụ bị Chrome throttle~1016ms; chuyển phép đo trước trang phụ, giữ log cũ để truy vết.

## Sai khác, sửa tích hợp và giới hạn

- DESIGN§4 gọi `openPhone('maps')`; C dùng hợp đồng ACTGEAR1§T6/C7 và R14: đóng activity/result, `guide:true`, **không tự mở phone**, proximity arrival của helper; không phụ thuộc `map:arrive`, không static-import export map2 mới.
- Nhãn destination của ACTGEAR2 là protocol chuỗi, còn bản đồ lớn có renderer DOM chuỗi cũ. Adapter giữ nhãn địa điểm bằng cặp `tr` VI/EN viết sẵn như ACTGEAR; nội dung JSON của C luôn giữ đường `contentText`→`setUiText`. HUD chip tiếp tục qua `userText(checkBoardText(...))`/`setUiText` của ACTGEAR2, không sửa map2.
- Registry skin A chỉ nhận `{materials,glow,css}`. Provider C cấp materials/css rồi gắn mesh C vào public world root ở `run:start`; hook dispose geometry gốc để giải phóng C. Không sửa file A; test và probe thực T0/T1/T3 xác nhận.
- BASE chứa export getter trùng làm `js/life_solo.js` không parse và phá boot/phone tests; đã sửa đúng một dòng theo R2, không đổi wallet/receipt.
- Đã sửa race tích hợp: progress A về trước inventory ACTGEAR không còn reset trang bị đã lưu; guard kiểm cả account đã hydrate. Test thực thi đúng bridge, đỏ trên code C trước sửa (validation1 thay vì0), xanh trên HEAD (`hydration-fails-before.log`, `hydration-regression.log`). Test bổ sung tái hiện được mất quà khi solo0sao→online30sao và trạng thái sai khi đổi account trong Túi đồ; đã chặn cả hai và response trễ (`account-progress-fails-before.log`, `account-bag-fails-before.log`, `account-progress-regression.log`).
- Attachment Modes/Result thiếu `support.js` và blob/font. Capture chỉ dùng `Component.renderVals` của chính Modes, tab `mine`, nội suy template `sc-if/sc-for` nguyên gốc; không dựng artboard thay thế và không tải mạng. Result giữ HTML gốc. Font/nền thiếu được giữ và nêu trong metrics.
- Dữ liệu MARKET đã gộp đặt cửa tại khu đang rào xây dựng, có biển lớn trong camera khi teleport đúng tọa độ. Ảnh giữ nguyên bối cảnh; không sửa địa hình/nhà/điểm chợ ngoài scope. Teleport chỉ staging ảnh arrival; sheet được mở bởi proximity poll thật, không phát sự kiện arrival giả.
- Feature freeze thực hiện sớm hơn checkpoint T+170 phút; ưu tiên shared helper/server/tests trước UI/3D và owner package. Không còn tính năng C bỏ dở. Lỗi nền/môi trường ở trên vẫn dành cho CI Linux/owner của fixture.

Commit code cục bộ: `9a02cf494` (tính năng), `eef002c230` (bố cục/Metal), `e0a13965f` (skin/gợi ý/oracle), `d322b6931` (cách đo trước caption), `758dce9e2` (giữ trang bị khi progress về trước kho), `f4b7f3623` (cache sao theo account/solo), `4aee2e6f8` (nhãn protocol map2). Commit báo cáo được tạo riêng trên cùng nhánh. Không push/deploy/release, không đổi ASSETS_SHA/assets, không gọi mạng/web/Meshy, không dùng child agent.

Meshy: 0 model, 0 credit

STATUS: GO
