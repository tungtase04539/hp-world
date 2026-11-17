# CIFIX123 — sửa census còn đỏ trên base đã ghim

Base: `aaf1e4182d3a1972cdac279ffc6feb238c4797bf`. Nhánh riêng: `mac/CIFIX123`.
Mã sửa: `77cd25f49`. Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CIFIX123`.
Máy: macOS arm64, Node v24.22.2, preload tương thích của lane. Không chạy full suite.

Kết quả deliverable: **11 tệp CI đạt 82/82**, từ 77 pass / 5 fail / 0 skip trên base; regression mới đạt 3/3 ở cả plain và preload, đỏ đúng gate trên base. Selector hoàn tất với 4.685 pass / 19 fail / 24 skip; cả 19 lỗi có đối chứng base/env, không sửa hoặc che chúng. Không còn lỗi test thuộc bản sửa.

## Tái hiện và nguyên nhân

Đã đọc `CLAUDE.md`, các mục ENTRY1/ENTRY1OR, CIFIX111/116 và NQTT2/F trong `KNOWLEDGE.md`, đặc tả ENTRY1, `failures.txt`, `ids.txt`, `culprit.diff`, `culprit_log.txt` qua MAC_ATTACH, cùng `jobs-out/TXP1/TEXT_RULE.md`.

Đúng 11 lệnh CI đã chạy riêng trên base, trước mọi thay đổi runtime. Bảy tệp đã xanh trên `aaf1e418`; giữ nguyên chúng. Log CI đính kèm không còn mô tả nguyên trạng base hiện tại:

- ENTRY1 §1 yêu cầu `ENTRY_V2_DEFAULT=false`, opt-in build và giữ flow legacy. Diff thủ phạm bổ sung các allowance xác thực vào manifest, gây lệch byte hai guard 3b/3d và các wrapper. Base hiện tại đã chứa ENTRY1OR (`befc3031e`, triển khai cuối `5dde483f8`): tên nội bộ trung lập, cụm UI xác thực chính xác, hai guard ghim riêng auth section rồi vẫn so mọi byte còn lại. CIFIX104/112/116/dFU đều đã xanh; không sửa lại manifest, checker hay oracle.
- Lỗi export trùng `soloLifeWalletRef` trong log đính kèm đã được `d46ccc4b9` sửa trước base. `js/life_solo.js` hiện chỉ có một export đó; không đụng mã đã sửa.
- AI đạt 11/11 trên base hiện tại; không sửa engine hoặc ngưỡng thời gian.
- Bốn tệp vẫn đỏ hiện tại đều gặp ba diagnostic mới (nhánh được thêm bởi `c6a307058`, xem `E/overlay_origin.diff`): `js/nq/vase/overlay.js:52:20`, `:54:41`, `:55:41`, cùng lý do `UI text sink: source text`. Census độc lập trên 1.140 tệp mã phát hành xác nhận chỉ còn đúng ba finding này (`E/dispatch_census.json`). Chúng thuộc nhánh chip hoa NQTT2F, không phải lỗi export hay manifest của ENTRY1.

`showChip` nhận UiText nhưng có nhánh `typeof text==='string' ? text.replace(...) : text` tại sink. `.replace()` trả chuỗi thô, không mint UiText. Checker kiểm cả nhánh và ghi witness ở sink cùng hai caller hall/yard. Các caller production đã dùng JSON đăng ký qua `contentTable` → `contentText`/`uiFormat`, hoặc moderator được liệt kê → `userText`; với UiText thật, nhánh chuỗi không bao giờ chạy. Vì vậy nhánh này vừa không thực hiện việc nối số với “bông” cho dữ liệu hợp lệ, vừa làm gate từ chối toàn cây.

## Sửa gì

- `js/nq/vase/overlay.js:52`: đưa nguyên UiText vào `setUiText(chip,text)`, bỏ riêng nhánh chuỗi thô. Chỉ một dòng runtime thay đổi, giữ CRLF của tệp. Không thay copy, khoảng trắng hiển thị, layout, particle counts, state machine hay cờ ENTRY1.
- `tests/nq/cifix123_vase_text.test.mjs:14`: regression mới chạy `checkContent(file, releaseText(file,source).check, rules, source)` thật. Hai ca vi/en còn kiểm chip dùng đúng copy đã đăng ký, cập nhật tại chỗ, aria-live, ẩn bằng null, từ chối chuỗi thô và thu hồi listener. Statement đầu tự nạp register; mọi module repo import động sau đó.
- `KNOWLEDGE.md:1`: ghi nguyên nhân và bẫy phân biệt lỗi CI lịch sử với lỗi còn trên base.

## Kết quả trước/sau

Mỗi ô là pass/fail/skip; toàn bộ hai lượt có 0 cancelled và 0 TODO.

| Tệp CI | Trước trên aaf1e418 | Sau | Ghi chú |
| --- | --- | --- | --- |
| tests/j13b_ai.test.mjs | 11/0/0 | 11/0/0 | đã xanh trên aaf1e418 |
| tests/pages/cifix104_rgclean3dfu_memory.test.mjs | 2/0/0 | 2/0/0 | đã xanh trên aaf1e418 |
| tests/pages/cifix111_rgclean3c_integration.test.mjs | 2/1/0 | 3/0/0 | ba finding overlay |
| tests/pages/cifix112_registered_school_oracles.test.mjs | 4/0/0 | 4/0/0 | đã xanh trên aaf1e418 |
| tests/pages/cifix116_cultural_sign_manifest.test.mjs | 7/0/0 | 7/0/0 | đã xanh trên aaf1e418 |
| tests/pages/rgclean3b_slice.test.mjs | 10/1/0 | 11/0/0 | ba finding overlay |
| tests/pages/rgclean3d_slice.test.mjs | 10/1/0 | 11/0/0 | ba finding overlay |
| tests/pages/rgclean3dfu_oracles.test.mjs | 6/0/0 | 6/0/0 | đã xanh trên aaf1e418 |
| tests/pages/rgclean3h_slice.test.mjs | 7/0/0 | 7/0/0 | đã xanh trên aaf1e418 |
| tests/pages/rgclean3l_slice.test.mjs | 9/0/0 | 9/0/0 | đã xanh trên aaf1e418 |
| tests/pages/rgclean3n_slice.test.mjs | 9/2/0 | 11/0/0 | cả hai site gặp cùng ba finding |
| Tổng 11 tệp | 77/5/0 | 82/0/0 | 7 tệp xanh, 4 tệp đỏ trước sửa |

`E/run_targets.py` chạy tuần tự đúng lệnh trong `ids.txt`, mỗi child timeout 900 giây, ngoài 5.400 giây:

```text
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/j13b_ai.test.mjs
node --test --test-concurrency=1 tests/pages/cifix104_rgclean3dfu_memory.test.mjs
node --test --test-concurrency=1 tests/pages/cifix111_rgclean3c_integration.test.mjs
node --test --test-concurrency=1 tests/pages/cifix112_registered_school_oracles.test.mjs
node --test --test-concurrency=1 tests/pages/cifix116_cultural_sign_manifest.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3b_slice.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3d_slice.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3dfu_oracles.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3h_slice.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3l_slice.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3n_slice.test.mjs
```

Kết quả từng lệnh, thời gian và đường dẫn log: `E/before_targets.json`, `E/after_targets.json`; log nguyên văn `before_<basename>.log`, `after_<basename>.log`.

Regression mới được chạy trước sửa ngay trong checkout HEAD=`aaf1e418`, chỉ có tệp test mới untracked và không có diff tracked (`E/regression_base_state.txt`). Cùng byte test đó, cả plain và preload đều 2 pass / 1 fail / 0 skip, đỏ đúng ba diagnostic trên; hai ca hành vi đã đạt. Sau sửa, cả hai chế độ đạt 3/3. Không dùng blob giả hay gọi đối chứng lịch sử là fails-on-base. Log: `E/regression_base_{plain,preload}.log`, `E/regression_after_{plain,preload}.log`.

```text
timeout 300s node --test --test-concurrency=1 tests/nq/nqtt2_vase.test.mjs tests/nq/cifix123_vase_text.test.mjs
timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/nqtt2_vase.test.mjs tests/nq/cifix123_vase_text.test.mjs
timeout 120s node --test tests/nq/cifix123_vase_text.test.mjs
timeout 120s node --import ./tests/net/register.mjs --test tests/nq/cifix123_vase_text.test.mjs
```

Test khu vực `tests/nq/nqtt2_vase.test.mjs` trước sửa đạt 17/18, đỏ cùng gate overlay; không đổi assertion. Sau sửa, nhóm test khu vực gồm tệp này và regression mới đạt **21/21**, 0 fail/cancel/skip/TODO ở cả plain và preload (`E/area_after_plain.log`, `E/area_after_preload.log`).

## Selector

```text
timeout 6600s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base aaf1e4182d3a1972cdac279ffc6feb238c4797bf --run --test-timeout 600000
```

Đã hoàn tất, exit 1; giữ nguyên kết quả thô trong `E/test_select.log`. Selection thực tế có đúng bốn tệp thay đổi, 468/1980 test files, full=false; chạy 467 tệp sau một quarantine Darwin. JSON cuối giữ nguyên tập được chọn (`E/final_selection.json`, `E/report_final_selection.json`).

Lệnh kiểm tập chọn sau khi chốt báo cáo: `timeout 6600s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base aaf1e4182d3a1972cdac279ffc6feb238c4797bf --json`.

```text
TEST_SELECT_INFO base=aaf1e4182d3a1972cdac279ffc6feb238c4797bf changed=4 selected=468/1980 full=no graph_ms=628 parsed=5641 reparsed=1
TEST_SELECT_WAIT 2 slot=2/6
TEST_SELECT pass=4685 fail=19 files=467 ms=3447955 skip=24
```

| Nhóm | Tệp | Pass | Fail | Skip | TODO |
| --- | ---: | ---: | ---: | ---: | ---: |
| root + net | 71 | 580 | 5 | 2 | 1 |
| v2 | 59 | 672 | 7 | 2 | 0 |
| Pages + wave7 + mapdata | 35 | 414 | 1 | 0 | 0 |
| other | 57 | 936 | 1 | 15 | 0 |
| server | 245 | 2083 | 5 | 4 | 0 |
| Tổng | 467 | 4685 | 19 | 23 | 1 |

Không có cancelled. Dòng selector gộp 23 skip và 1 TODO thành `skip=24`. Cả 19 fail thuộc 10 tệp dưới đây đều khớp đối chứng base; đây không phải lượt selector xanh. `E/selector_summary.json` ghi từng title, vị trí, signature và log đối chứng; `timeout 30s python3 E/verify_selector.py` xác nhận đủ 19/19 signature và toàn bộ số đếm.

| Tệp đỏ trong selector | Fail | Base/env và evidence |
| --- | ---: | --- |
| tests/e10_hermetic_census.test.mjs | 1 | Hai input actgear chưa khai báo; base_e10_ready.log |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Thiếu symbol Linux prctl; base_e10_nx86.log |
| tests/v2/i1e_activation.test.mjs | 1 | Không có /proc; base_i1e.log |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Supervisor không hỗ trợ darwin; base_v2_migration.log |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Supervisor/startup barrier; base_v2_migration.log |
| tests/pages/build_pages.test.mjs | 1 | Assertion byte CDE không đổi; base_release_bytes.json |
| tests/nq/nqtt1_timeline.test.mjs | 1 | DOM còn 1 thay vì 0; base_nqtt1_timeline.log |
| server/test/i1a_economy.test.js | 1 | Đường dẫn /work; base_i1a.log |
| server/test/i1e_internal.test.js | 1 | Đường dẫn /proc/self/task; base_server_i1e.log |
| server/test/nx140_gateway_seq_fuzz.test.js | 3 | Hai handler assertions và child-rss-ceiling; base_nx140.log |

Không chạy full suite. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo lane; CI Linux chạy lại.

Selector đã chạy các browser regression có sẵn ở chế độ headless: `tests/e9_xq_labels.test.mjs` (font raster, đạt) và `tests/tour_overlay_policy.test.mjs` (tương tác HTML/CSS, GPU/WebGL tắt như test gốc, đạt). Không thêm browser gate mới hoặc thay đổi skip của test hiện có.

Đối chứng dùng checkout detached riêng `E/base-aaf1e418`, HEAD đúng base ghim, không commit ở đó, không fetch/install, chỉ liên kết dependency có sẵn. Đã xác nhận lỗi E10 có đúng hai input `tests/actgear2.test.mjs`, `tests/actgear2_rods.test.mjs` trên cả hai cây (`E/base_e10_ready.log`); bốn lỗi NX86 đều do thiếu symbol Linux `prctl` trên macOS (`E/base_e10_nx86.log`). Probe E10 ban đầu trong log NX86 chạy trước khi index checkout hoàn tất nên không dùng làm đối chứng E10; đã chạy lại E10 trên checkout sạch, hoàn tất và ghim đúng SHA.

Các lỗi v2 còn lại cũng tái hiện trên base: NX07 hai ca từ chối host darwin; NX75 bốn ca cùng lỗi supervisor Linux hoặc không đạt startup barrier (`E/base_v2_migration.log`). I1e tái hiện riêng bằng `--test-name-pattern`, không sửa test; đã dọn đúng hai PID fixture của selector và hai PID của probe base sau khi xác minh chain đến shell riêng, thời điểm tạo PID và cwd trong worktree/E. Không signal theo tên, command line, port hay SHA; các audit trước signal nằm trong `E/selector_owned_{audit,cleanup}.json` và `E/base_i1e_owned_{audit,cleanup}.json`.

Nhóm Pages đạt 414/415. Ca `build_pages.test.mjs:263` còn hỏng vì `assets/art/cde/D_portrait_man_ga.webp` là 10.650 byte trong Git nhưng ledger đòi 42.648 byte. Lệnh gốc chạy riêng trên base dừng sớm ở ba finding UiText (`E/base_build_pages.log`); không gọi lần chạy đó là cùng lỗi asset. Đối chứng riêng `E/check_release_bytes.mjs` áp dụng chính assertion byte không đổi, đọc Git HEAD của base và candidate: cùng lỗi `10650 !== 42648`, cùng SHA-256 của test, ledger và blob (`E/base_release_bytes.json`, `.log`). Đây là lỗi base tồn tại phía sau gate; không đổi asset, ledger hoặc assertion.

Nhóm other có một lỗi NQTT1 ở `tests/nq/nqtt1_timeline.test.mjs:293:127`: dọn installation còn 1 phần tử DOM thay vì 0. Chạy nguyên tệp không sửa trên base đạt 11/12, hỏng đúng assertion `1 !== 0` cùng vị trí (`E/base_nqtt1_timeline.log`); phân loại base/env, không đổi test hoặc runtime ngoài phạm vi.

Năm lỗi server cũng có trên base: I1a durable reopen đòi `mkdtemp /work/i1a-restart-XXXXXX` (`E/base_i1a.log`); I1e kiểm startup timeout đọc `/proc/self/task/<pid>/children` (`E/base_server_i1e.log`). Cả hai trả ENOENT trên macOS. Chỉ chạy ca tương ứng bằng `--test-name-pattern`; không tạo đường dẫn Linux hay sửa skip của test. Nguyên tệp NX140 trên base hỏng đủ ba ca giống selector: `false !== true` ở dòng 18 và 33; dòng 44 là `child-rss-ceiling`, `caseName=resource-baseline`, child exit 1, không timeout, không stdout/stderr (`E/base_nx140.log`). Không nới RSS hay đổi các oracle đó.

Lệnh đối chứng (chỉ các ca selector đã chọn và báo hỏng; cwd là checkout base, mỗi lệnh có timeout 120–600 giây):

```text
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/nx86_mackit_negative_fixture.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs
node --test --test-concurrency=1 --test-name-pattern='I1e smoke timeout cleans a real detached grandchild before returning' tests/v2/i1e_activation.test.mjs
node --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs
node --test --test-concurrency=1 --test-name-pattern='^kế hoạch dựng từ HEAD: không lỗi' tests/pages/build_pages.test.mjs
node --test --test-concurrency=1 tests/nq/nqtt1_timeline.test.mjs
```

Đối chứng byte từ worktree: `timeout 30s node /Users/macstudio/hp-world-work/jobs-out/CIFIX123/check_release_bytes.mjs` (exit 0 xác nhận hai phía hỏng giống nhau; không phải tuyên bố asset assertion đạt).

Đối chứng server từ `E/base-aaf1e418/server`, mỗi lệnh timeout 180 giây:

```text
node --test --test-concurrency=1 --test-name-pattern='^I1a durable reopen across VN midnight' test/i1a_economy.test.js
node --test --test-concurrency=1 --test-name-pattern='^I1e rejected options and startup timeout leave no generated fixture or child$' test/i1e_internal.test.js
```

NX140: `timeout 600s node --test --test-concurrency=1 test/nx140_gateway_seq_fuzz.test.js` cùng cwd base/server: 0 pass / 3 fail / 0 skip, đúng ba signature trong selector.

Gate bổ sung:

```text
timeout 120s node tools/ci_brand_grep.mjs
git -c core.whitespace=cr-at-eol diff --check aaf1e4182d3a1972cdac279ffc6feb238c4797bf
```

Brand grep exit 0: 0 hits, 77 allowed, 0 stale; content 0 hits / 58 files (`E/ci_brand_grep.log`). Diff check đạt với `cr-at-eol`, giữ nguyên line ending CRLF có sẵn của overlay.

## Test oracles updated

Không có. Không đổi, xóa, skip, nới ngưỡng hay đổi kỳ vọng của bất kỳ test cũ nào.

## Incidental

Không có. Không đổi asset/ASSETS_SHA, tools/ai, checker, manifest, cờ mặc định, hay test đã xanh. Không push/deploy/release, không network fetch, không child agent. Các gate mới đều Node-only; không đo hay tuyên bố chất lượng GPU.

STATUS: GO
