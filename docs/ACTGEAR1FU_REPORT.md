# ACTGEAR1FU — báo cáo art-review follow-up

Ngày 17/11/2026 (Asia/Ho_Chi_Minh). Nhánh `mac/ACTGEAR1FU`; base ghim `b249d32f9a39ce084eb869e27f59741d93951887`. Commit mã: `aaea9e38f` — `Tinh gọn túi đồ và làm thoáng sạp ven Tam Bạc`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/ACTGEAR1FU` (E).

## Kết quả bàn giao

Túi đồ và shop dùng một dải tab thú vui cuộn ngang, danh sách cuộn dọc riêng. Mỗi hàng đặt thumbnail bên trái, tên/chip cùng vùng chữ, nút bên phải; bỏ đoạn nhắc lại món đang dùng và khoảng trống thừa. Với mồi đã mua có hai hành động, hai nút nằm ngang dưới dòng tên/chip; hiệu ứng mồi vẫn hiện cạnh nút. Shop chỉ còn tên sạp cùng một dòng địa điểm/khoảng cách; không lặp tiêu đề loại hàng. Chỉ tab đang chọn có nền teal; focus-visible dùng vòng 3 px.

Generator khảo sát vị trí props thật ở T3 trước khi dựng mesh, giữ envelope bảo thủ cho xe đỗ, props, cây và collider. Cửa có hành lang rộng 2,4 m xuyên suốt tới đường/footway gần nhất, dài ít nhất 6 m; kiểm cả nhà, nước và footprints. Sạp đồ câu ưu tiên ứng viên cách bờ 3–25 m. Neo Tam Bạc chuyển từ (-470,-35) tới bến (-610,-14) vì vòng tìm kiếm cũ không có ứng viên bờ thoáng; bán kính tìm kiếm 60 m và các cổng cũ giữ nguyên. `js/shared/gear_shops.js` được sinh bằng tool, không sửa tay; chín ID sạp giữ nguyên.

Sạp Tam Bạc cuối ở (-614,-14), cách mép nước 3,55 m, lối cửa dài 7,21 m. Cả chín lối dài 6,19–28,13 m. Coverage 149 điểm CORE: p50 269,50 m, p90 533,15 m ≤600, max 811,97 m ≤850; không có sạp CITYX. Metrics đầy đủ: `E/gear-shops-check-metrics.json`.

Biển tăng lên 1,5×0,45 m; dải ấm tự sáng nằm trong atlas hiện có, biển không tone-map và thân có emissive nhẹ 0,10. Không thêm đèn, mesh hay draw call: ba batch, T0/T3 402/546 tam giác mỗi sạp, dưới ngân sách 900. Mục 5/6 đã xong ở review commit, không sửa lại.

## Ảnh trước/sau đã xem

Chụp game thật qua `tools/qa/actgear1fu_capture.mjs`, loopback port 0 và gpulock; không có request mạng ngoài. GPU: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.

| Khung | Trước trên base ghim | Sau |
| --- | --- | --- |
| Phone Túi đồ | 2 thẻ trọn; hàng 114–198 px | 5 thẻ trọn; hàng 58–86 px |
| Phone shop | Thẻ đầu bị cắt, 0 thẻ trọn; hàng 114–142 px | 4 thẻ trọn; hàng 58–68 px |
| Sạp ngày | Hẻm sau xe đỗ, xa bờ | Bờ sông, lối cửa thoáng, biển rộng khoảng 178 px |
| Sạp 21:00 | Mái/bàn tối, biển nhỏ | Biển đọc rõ, thấy mái/bàn và lối vào |

Phone 390×844 DPR3, TIER1; PC 1280×720 TIER3, camera cao 3,2 m và cách sạp 6 m. Dải hobby tab từ 104 xuống 53 px. Audit 16 trạng thái VI/EN × ngày/đêm × Túi đồ/ba nhóm shop: ít nhất 3 thẻ trọn, hàng tối đa 86 px (gồm mồi đã mua và Dùng ngay), nút tối thiểu 44×44 px, chữ thân 16 px. Shop có một tab teal ngay cả khi Mồi câu đang hover/focus. Dòng địa điểm là `Sông Tam Bạc · 620 m` theo vị trí mới.

Bốn ảnh sau đã mở và xem: `E/owner/bag_phone.jpg`, `shop_phone.jpg`, `stall_day_pc.jpg`, `stall_night_pc.jpg`. Ảnh trước ở `E/owner/before/`; telemetry ở `frames.json`, `comparison.json` và `stall_*_props.json`. Các trường `visibleCards` trong telemetry trước được ghi bằng bộ đo cũ chưa clip theo tổ tiên; báo cáo dùng hình chữ nhật đã lưu để tính lại trong `comparison.json`. Lượt chụp sau không có lỗi JS/HTTP hoặc request ngoài bị chặn (`E/logs/capture-delivery-reviewed.log`). Audit cuối seed cả bốn mồi mua (7 phần mỗi loại) và trạng thái vừa mua; ảnh bổ sung `owned_bait_phone.jpg` thể hiện hai nút và hiệu ứng mồi ở EN, cũng đã mở xem sau sửa CSS cuối.

## Kiểm thử

- `node --test tests/actgear1*.test.mjs tests/act_compact.test.mjs`: 29/29 đạt (`E/logs/gates.tap`); lượt mở rộng cuối gồm ACTGEAR, compact copy, NX131 và J11/NX22 đạt 110/110 (`gates-owned-bait.tap`).
- Regression mới `tests/actgear1fu.test.mjs`: 4/4 đạt cả plain Node và `--import ./tests/net/register.mjs`; statement đầu tự nạp register. Chính bốn assertion đỏ trên source base ghim ở cả hai chế độ, không phải lỗi import/syntax (`regression-*.tap`, `base-red-*.tap`, runner `E/base-regression.mjs`).
- `node tools/gen_gear_shops.mjs --check`: đạt, sinh khớp byte với file commit; các cổng placement/coverage vẫn hoạt động (`generator-check.log`).
- `node tools/ci_brand_grep.mjs`: exit 0, `brand-grep: 0 hits, 77 allowed, 0 stale`; content 0 hit (`brand-delivery.log`).
- Compact copy đạt; không thay literal VI/EN nên `tests/act_compact_copy.json` giữ nguyên.
- Lượt cuối sau sửa CSS mồi hai nút: 96/96 đạt, gồm regression mới với preload (4), J11/NX22 (68) và ba test bổ sung do KNOWLEDGE đổi (24): `tests/e9_xq_labels.test.mjs`, `tests/gfx_gbrhffu_handoff.test.mjs`, `tests/solo_public.test.mjs` (`delivery-scope-preload-delta.tap`).
- Syntax của ba tool/test mới và generator, cùng `git diff --check`: đạt.

## Regression selector

Đã chạy lệnh bắt buộc với timeout 5400 giây (90 phút):

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base b249d32f9a39ce084eb869e27f59741d93951887 --run
```

Footer nguyên văn (`E/logs/test-select.log`, exit 1 của lượt tổng hợp):

```text
TEST_SELECT pass=7752 fail=48 files=678 ms=4168624 skip=24
```

48 ca đỏ trong log đầu được đối chiếu đủ: 19 ca do thay đổi UI đã sửa và chạy lại đạt, 2 ca NX112 đạt sau commit mã, 1 timeout NX265 chạy riêng đạt, 26 ca giống base/env. Không ghi lượt selector là toàn xanh. Các gate của bản bàn giao cuối đều đạt.

Lượt đầu chọn 679/1933 tệp, full=no. Chờ slot `TEST_SELECT_WAIT 2 slot=3/6`. Không chạy full suite. Kiểm lại selection sau commit mã và thêm báo cáo: 682/1933, full=false; đúng ba test tài liệu bổ sung đã đạt ở lượt 96/96 trên, không có delta mới (`selection-final.json`). Selector đã chạy headless các test browser hiện hữu (gồm club_form và ui3_integration), cả hai đạt. Watchdog `tests/fix2fu_watchdog.test.mjs` có `TEST_SELECT_DARWIN_SKIP` do phụ thuộc /proc; base/env, laptop CI chạy lại Linux.

Mười tám lỗi J11/NX22 trong log đầu do CSS ban đầu đặt sau mốc J11; đã sửa vị trí và rerun cả hai file đạt 68/68, không sửa oracle. Một lỗi NX131 từ cách gán tooltip đã sửa ở UI bằng setAttribute để cặp VI/EN được nhận diện; không sửa scanner/baseline. Cả 13 ca NX131 đạt trong lượt 110/110. Timeout NX265 ETIMEDOUT khi chạy chung đã đạt khi chạy riêng (44 ms), base cũng đạt; ghi là transient đã phục hồi, không nhận là base/env (`candidate-nx131-nx265.tap`, `base-nx131-nx265.tap`).

Hai lỗi NX112 yêu cầu source worktree trùng Git blob đang commit, nên đỏ khi file vị trí sạp còn chưa commit (`worktree sources must equal the tracked Git blobs`, 24 !== 0). Sau commit mã, chạy lại cả hai ca đạt 2/2 (`nx112-post-commit.tap`); không sửa test hoặc source server.

Các lỗi sau được tái hiện với source và Git HEAD độc lập, ghim đúng base trong `E/base/` và `E/base-meta.git`; không dùng ref noibo cũ:

| Tệp | Ca đỏ | Lỗi giống base trên Mac | Chứng cứ trong E/logs/ |
| --- | ---: | --- | --- |
| `tests/e10_hermetic_census.test.mjs` | 1 | Contract môi trường của input ACTGEAR2 ghim Git | `base-env.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Python không có `prctl` trên Darwin | `base-env.tap` |
| `tests/v2/i1e_activation.test.mjs` | 1 | `ENOENT scandir /proc` | `base-i1e-force.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | NX75 supervisor yêu cầu Linux /proc/prctl | `base-nx07.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Cùng lỗi supervisor/startup không giữ được trên Darwin | `base-nx75-nx76.tap` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | Thiếu `/opt/box/game-shot.mjs` | `base-nx75-nx76.tap` |
| `tests/pages/build_pages.test.mjs` | 1 | Cùng asset `D_portrait_man_ga.webp`: 10650 !== 42648 | `base-pages-head.tap` |
| `server/test/i1a_economy.test.js` | 1 | `ENOENT mkdtemp /work/i1a-restart-*` | `base-i1a.tap` |
| `server/test/i1e_internal.test.js` | 1 | `ENOENT /proc/self/task/*/children` | `base-server-i1e.tap` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | Hai assertion minimizedReplay.verified false; seeded sequence `child-rss-ceiling` | `base-nx112-nx140.tap`, `base-nx140-async-2.tap` |

Tổng 26 ca base/env trong bảng. NX140 có tính biến động: sync đỏ trên base lần đầu, async đỏ trên base lần riêng, seeded cùng lỗi RSS; không nhận cả ba đỏ trong một lượt base. Evidence async chỉ ra replay đối chứng thất bại `child-rss-ceiling`, `osMaxRssBytes=1111261184` vượt 1 GiB trên Node v24.22.2 arm64. Không tăng ngưỡng hay sửa fuzzer. I1e /proc để lại fixture riêng bị treo; chỉ dọn PID con của supervisor phiên này sau khi kiểm ancestry/cwd (`E/owned-i1e-cleanup.json`). Các lỗi base/env này được ghi đúng theo Mac Test Rule; CI Linux chạy lại sau merge.

## Phạm vi và kiểm soát

`E/scope.json` xác nhận server life2 và toàn bộ `js/shared/life2*.js` giống byte base, `GEAR_STALLS_LIVE=false`, catalog/giá không đổi. `js/life2.js` chỉ thêm `data-leisure` cho layout; buy/cast/equip giữ nguyên. Không đổi exports/signatures hiện hữu, ba nhãn tab Activities hay Board host API v1. Không asset nhị phân, không ASSETS_SHA, không sửa tool text oracle. Chữ biển tiếp tục qua contentTable/contentText/drawUiText. Không push/deploy/release/restart, không child agent, không cài gói hoặc fetch.

## Incidental

Không có.

## Test oracles updated

Không có; không sửa test có sẵn.

STATUS: GO
