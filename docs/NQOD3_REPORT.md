# NQOD3FFUFU — khép báo cáo sau merge NQOD3FFU

2026-11-14. Nhánh `mac/NQOD3FFUFU`. Base ghim duy nhất: `4d3f8998321cee79a9bdf594e320d59fc2e27e80`. E = `/Users/macstudio/hp-world-work/jobs-out/NQOD3FFUFU`.

WIRING DONE: install.js passes outfitControl

**GO cho close-out NQOD3FFUFU.** Pin NQOD5 đã đúng sau merge; báo cáo đóng wiring, giữ các khoảng trống và bổ sung phạm vi bằng chứng GPU Mac. Các gate bắt buộc xanh; 12 failure selector có đối chứng base cùng lỗi.

## Kết quả close-out

- **Task 1 — xác minh và bỏ qua sửa pin.** Merge `112227678` đã đặt `beforeSha` trong `tests/nq/nqod5_extras.test.mjs` thành `00166d67c79c917eb63100d763665c8187166f298fc9706576fa8d4b9cbd8fed` và sửa comment cũ `bf22b9bd`. Tính lại SHA-256 sau khi bỏ đúng một dòng `import '../extras/regalia.js';` cho cùng digest. Giữ nguyên byte tệp test và `install.js`; không chuẩn hoá wiring hoặc nới assertion. `E/prerequisites.json` ghi pin và hash nguồn.
- **Task 2 — đóng wiring trong báo cáo.** `install.js` đã có `import {outfitControl} from '../role/outfit.js'` và `outfitControl:()=>outfitControl()`. Trên base, dòng DONE đã có hậu tố `(NQOD3FFU)`; vòng này giữ dòng DONE chính xác ở trên và bỏ trạng thái tích hợp còn chờ trong phần hiện hành. Các kết quả NQOD3F/NQOD3FFU bên dưới là lưu trữ, gồm cả NO-GO trước khi oracle được merge sửa.
- **Task 3 — Windows-host note.** `tools/qa/nq/nqod3_shots.mjs:228` ném `Apple GPU/tier required` nếu GPU không phải Apple, là software/SwiftShader, hoặc tier khác yêu cầu. GPU frames chứng minh sửa Idle-glide/sole là **Mac-only evidence**; không suy bằng chứng GPU Windows từ replay Node CPU. Đo lại các hàng G3 contact/sole/facing khi clip outfit cuối của **NQOC/NQOE** đến. Vòng close-out này không chụp GPU mới.

## Khoảng trống vẫn mở

1. **Female Walk soles 4.3 cm**: giữ số lịch sử và chủ sở hữu N1; không sửa Walk trong vòng này.
2. **T1 36,141 tris**, trần 20.000: giữ số lớp học lịch sử; không đổi asset/LOD hoặc coi đây là chứng nhận outfit cuối.
3. **G3 Stand re-measure**: đo lại với clip outfit cuối NQOC/NQOE; số stand-in và replay CPU lịch sử không thay phép duyệt này.

## Kiểm thử NQOD3FFUFU

Đã đọc `CLAUDE.md`, phần liên quan của `KNOWLEDGE.md` và ROUTEM_OUTFITS_PLAN qua MAC_ATTACH. Regression mới ở `tests/nq/nqod3_actor.test.mjs:449` tự nạp register ở statement đầu, kiểm dòng wiring hiện hành, ba khoảng trống và phạm vi GPU Mac; mọi import repo/Three tiếp tục dynamic. Gate mới chỉ dùng Node CPU, không mở browser.

| Lệnh / đối chứng | Kết quả | Bằng chứng trong E |
|---|---|---|
| `timeout --foreground 300s node --test tests/nq/nqod3_actor.test.mjs tests/nq/nqod5_extras.test.mjs` | **48 pass / 0 fail / 2 skip** | `focused-head.tap` |
| Cùng hai tệp với `--import ./tests/net/register.mjs` | **48/0/2** | `focused-head-preload.tap` |
| Base ghim, cùng hai tệp trước khi thêm regression | **47/0/2** | `focused-base.tap` |
| Regression `--test-name-pattern=NQOD3FFUFU` trên checkout base ghim, plain và preload | Mỗi chế độ **0 pass / 1 fail / 0 skip**, đúng `ERR_ASSERTION` ở dòng DONE hiện hành | `base-new-regression{,-preload}.tap`, `regression-proof.json` |
| `timeout --foreground 900s node --test tests/v2/g3a_isolation.test.mjs tests/v2/g3c_isolation.test.mjs tests/nq/*.test.mjs` | **577 pass / 0 fail / 11 skip** | `nq-g3-head.tap` |
| Base ghim, cùng bộ NQ/G3 trước khi thêm regression | **576/0/11** | `nq-g3-base.tap` |
| `git diff --check` | PASS | Chỉ hai tệp WRITE_SET thay đổi |

Hai skip focused và 11 skip NQ/G3 đều đã có trên base, cùng lý do `NQOD5_MESHY unset: staged Meshy bodies required`; không coi chúng là nghiệm thu outfit cuối. Hai isolation gate hiện hành vẫn chạy. Regression mới được chép nguyên byte vào checkout detached của base trong E; báo cáo base trùng SHA-256 ban đầu và không thay runtime để tạo lỗi. Đã trả test về byte base sau đối chứng. `source-proof.json` xác nhận `install.js`, test NQOD5 và QA runner không đổi byte.

Selector chạy đúng base ghim, không chạy full suite:

```text
timeout --foreground 10800s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4d3f8998321cee79a9bdf594e320d59fc2e27e80 --run
TEST_SELECT_INFO base=4d3f8998321cee79a9bdf594e320d59fc2e27e80 changed=2 selected=56/1790 full=no graph_ms=503 parsed=5172 reparsed=0
TEST_SELECT pass=873 fail=12 files=55 ms=472721 skip=15
```

`test-select.log` giữ toàn bộ lượt chạy. `TEST_SELECT_WAIT 1 slot=3/6` là admission bình thường. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine base/env được primer cung cấp; laptop CI chạy lại trên Linux. Không lọc test browser khỏi selection; các nhóm được chạy nguyên vẹn theo runner. Các bài Pages sẵn có dùng `stub_wrangler`/dry-run, không gọi Wrangler/account hoặc phát hành thật.

| Failure selector | Số ca | Phân loại / đối chứng base ghim |
|---|---:|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | **base/env**, cùng `prctl: symbol not found` của Linux supervisor; `base-nx86.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | **base/env**, cùng yêu cầu Linux `/proc`/`prctl`, unsupported darwin; `base-migration.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | **base/env**, cùng supervisor không hỗ trợ Darwin và timeout chờ startup-held; `base-migration.tap` |
| `tests/pages/build_pages.test.mjs` | 2 | **base/pre-existing**, cùng **43 source-context diagnostics theo đúng thứ tự** và assertion dry-run bị chặn bởi chúng; `base-pages.tap`, `pages-comparison.json` |

Tổng **10 base/env + 2 base/pre-existing**, không có failure mới của deliverable. `base-comparison.json` đối chiếu đủ 12 tên case với replay; không sửa validator/build tool hay assertion để đổi kết quả.

`docs/NQOD3_REPORT.md`, `E/NQOD3_REPORT.md` và `E/NQOD3FFUFU_REPORT.md` có cùng nội dung. Commit trên nhánh riêng dùng thông điệp tiếng Việt và trailer được yêu cầu; SHA và thông điệp lưu tại `E/commit.txt`.

## Test oracles updated

Không có. Pin NQOD5 đã đúng trên base ghim nên không sửa `tests/nq/nqod5_extras.test.mjs`; không cập nhật assertion ngoài WRITE_SET.

## Incidental

Không có. Diff chỉ gồm `docs/NQOD3_REPORT.md` và `tests/nq/nqod3_actor.test.mjs`. Không sửa runtime, asset, census hay registry. Không child agent, push/deploy/release, restart server dùng chung, sudo, install/network fetch hoặc đọc credential/key/token/auth home; chỉ commit trên nhánh riêng.

Phần tiếp theo giữ bằng chứng lịch sử NQOD3F/NQOD3FFU; kết luận của vòng này nằm ở cuối tệp. Các đường dẫn E trong từng phần lưu trữ thuộc vòng tương ứng.

## NQOD3F — báo cáo lịch sử

2026-11-14. Nhánh `mac/NQOD3F`. Base ghim: `01503bfb724f5af8fb4cf123baa569be56bcbff5`.

Kết luận vòng sửa: **GO** cho ba nhiệm vụ NQOD3F. Các giới hạn chân Walk, ngân sách T1 và clip trang phục cuối thuộc N1/NQOC/NQOE vẫn được ghi bên dưới; đây chưa phải chứng nhận phát hành bộ trang phục cuối.

E: `/Users/macstudio/hp-world-work/jobs-out/NQOD3F`. Báo cáo này và `E/NQOD3F_REPORT.md` có cùng nội dung.

## Chuẩn bị và phạm vi

- Lệnh đầu tiên `git merge --no-ff fix/NQOD3` trả `Already up to date`. Ref đó còn ở `bf22b9bdc`, thiếu actor/test/runner và cả hai dấu hiệu bắt buộc trong controller.
- Tìm trong lịch sử cục bộ thấy đúng implementation NQOD3 tại `abdaacbb7` trên `mac/NQOD3`, chỉ đổi năm đường dẫn WRITE_SET. Đã merge commit này bằng `--no-ff` vào nhánh riêng; sau merge đủ `createIndoorActor`, `s.rising` và import optional trước khi sửa. Không đổi ref của job khác.
- Commit sửa mã: `dd11c830cf5dfbe6e9b719fab7ed5a80d162e9aa`, thông điệp tiếng Việt và trailer `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`.
- Đã đọc `CLAUDE.md`, phần liên quan của `KNOWLEDGE.md`, và kế hoạch ROUTEM qua MAC_ATTACH. Diff với base ghim chỉ gồm `actor.js`, `controller.js`, `nqod3_actor.test.mjs`, `nqod3_shots.mjs`, `docs/NQOD3_REPORT.md`.

## Findings

| Mục | Kết quả | Bằng chứng |
|---|---|---|
| Stand giữ Hips tại ghế | PASS | Chọn phương án (a) để giữ nhịp clip gốc và dùng được với các thời lượng Stand khác nhau: sau mỗi tick đọc Hips sống trong group-local, đặt root.xz = seat − R(yaw)·Hips.xz. Giữ Y của root để clip nâng người tự nhiên. Bỏ cap 1,5 s; giữ đến hết clip hoặc khi người chơi di chuyển. |
| Chuyển tiếp khi thả root | PASS | Easing từ vị trí giữ về điểm đứng; chia chuyển động pose giữa root/Hips và dành phần còn lại trong ngân sách 0,09 m mỗi frame cho di chuyển. Tránh dịch tức thì về approach point. |
| GPU T1 nữ, lớp học seat_01 | PASS | 327 frame trong cửa sổ rise; max bước root **0,0847065 m**, Hips **0,0746603 m**, drift XZ khi giữ **4,44e−16 m**; cả ba ≤ 0,10 m. Stand được giữ 4,693 s quan sát được. |
| Hủy khi di chuyển | PASS | Hồi quy clip 6,2 s kiểm bỏ neo ghế trước khi clip giả kết thúc và root đến vị trí người chơi; mỗi bước root ≤ 0,10 m. |
| Import optional không tồn tại | PASS | Xóa hẳn literal dynamic import. `createNqInterior({…}, { outfitControl })` nhận hàm trả `{ state() }`, mặc định null. Không có control/state thì dùng saved-look cũ. Không dùng specifier tính toán. |
| Đường injected outfitControl | PASS | Test controller thật với loader N1 giả kiểm cn→cap, thay đổi le→rỗng, control trả null và mặc định null→saved hs_bow; các test màu/badge/extras cũ vẫn xanh. NQOD2/NQOE sẽ nối option này sau. |
| Graph / Pages references | PASS | G3a/G3c xanh; `offGraph().missing = []`; Pages không có missing reference/NX21_MISSING_MODULE. 46 lỗi source-context khác giống hệt base theo thứ tự. |

## Kiểm thử

| Lệnh / phép kiểm | Kết quả |
|---|---|
| `node --test --test-reporter=tap tests/nq/nqod3_actor.test.mjs` | 28 pass / 0 fail, plain CI, không preload |
| Cùng file với `--import ./tests/net/register.mjs` | 28 pass / 0 fail |
| Bốn case NQOD3F trên base ghim, plain và preload | Mỗi chế độ 0 pass / 4 fail bằng assertion; adapter/option chưa có trên base |
| Bốn case NQOD3F trên NQOD3 gốc `abdaacbb7`, plain và preload | Mỗi chế độ 1 pass / 3 fail: hai jump **0,880057 m / 1,400036 m** và injected control bị bỏ qua; movement cancellation đã có |
| `node --test tests/v2/g3a_isolation.test.mjs tests/v2/g3c_isolation.test.mjs tests/nq/` | 4 pass / 1 fail: Mac loader trả `ERR_UNSUPPORTED_DIR_IMPORT` cho directory; cùng kết quả trên base |
| Cùng lệnh, mở rộng `tests/nq/*.test.mjs` | **508 pass / 0 fail**; gồm 504 NQ và 4 G3a/G3c |
| Base ghim, G3a/G3c + `tests/nq/*.test.mjs` | 480 pass / 0 fail |
| Pages `planBuild` trên base / commit sửa | 46 / 46 diagnostics source-context giống hệt, 0 lỗi mới; không dựng/phát hành Pages |
| `node E/check-evidence.mjs` | PASS: renderer Apple Metal, tier 1, metrics rise, frame files và 0 console/page/HTTP 4xx |
| `git diff --check` | PASS |

Test mới giữ `await import('../net/register.mjs')` là statement đầu tiên; mọi import repo/three đều dynamic sau đó. Các gate Node mới không mở browser. Replay dùng checkout detached trong E, không commit tại đó; controller/actor tạm cho replay NQOD3 gốc đã được trả về base sau khi đo.

Selector: `timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 01503bfb724f5af8fb4cf123baa569be56bcbff5 --run`. Chọn **428/1777**, `full=no`; không chạy full suite. Các browser test sẵn có do selector chọn chạy headless, gồm NXJc/NXJcc viewport/origin rows.

```text
TEST_SELECT pass=4253 fail=23 files=427 ms=3046421 skip=21
```

Cả **23 failure** của selector đều có cùng case/assertion/cause trên base ghim; không có failure mới của deliverable. `E/base-comparison.json` đối chiếu đủ từng tên case và log replay. Các replay DB dùng symlink tới node_modules cài sẵn của worktree, không cài/tải gói. Replay migration ban đầu thiếu symlink là phụ trợ, được thay bằng `base-migration-env-linked.tap`.

| File | Fail | Phân loại và bằng chứng base |
|---|---:|---|
| `tests/e10_hermetic_census.test.mjs` | 1 | base/pre-existing: external-input census nqoc box default path; `base-root-failures.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: Linux prctl supervisor; `base-root-failures.tap` |
| `tests/ring_a_ne.test.mjs` | 1 | base/pre-existing: mapdata inventory hash pin; `base-root-failures.tap` |
| `tests/ring_a_sw.test.mjs` | 1 | base/pre-existing: mapdata inventory hash pin; `base-root-failures.tap` |
| `tests/sensitive_sites.test.mjs` | 1 | base/pre-existing: jobs_transport content hash pin; `base-root-failures.tap` |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: scandir /proc; `base-i1e-activation.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: Linux /proc/prctl supervisor; `base-migration-env-linked.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: Linux supervisor/startup-held assertion; `base-migration-env-linked.tap` |
| `tests/pages/build_pages.test.mjs` | 2 | base/pre-existing: identical 46 ordered source-context diagnostics; `base-pages-failures.tap` |
| `tests/pages/glb_parts.test.mjs` | 1 | base/pre-existing: identical 46 ordered source-context diagnostics; `base-glb-parts-failure.tap` |
| `server/test/i1a_economy.test.js` | 1 | base/env: /work/i1a-restart path; `base-server-env.tap` |
| `server/test/i1e_internal.test.js` | 1 | base/env: /proc/self/task/<pid>/children; `base-server-env.tap` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | base/pre-existing: minimizedReplay.verified false; base/env: resource-baseline child-rss-ceiling, same isolated base/candidate result; `base-nx140.tap`, `base-nx140-seeded.tap` |

Pages plan có cùng 46 lỗi source-context trên base và candidate theo đúng thứ tự (`pages-comparison.json`), không có missing import. NQ13 và G3a/G3c không còn lỗi trong lượt focused/selector này. Không sửa text validator/build tool để làm xanh.

NX140: replay cả file trên base cho 1 pass / 2 fail ở `minimizedReplay.verified`; case seeded có dao động. Cặp chạy riêng seeded trên base và candidate cùng thất bại ở `resource-baseline / child-rss-ceiling` sau khoảng 35,5 s, không có fault handler. Giữ đủ `base-nx140.tap`, `{base,head}-nx140-seeded.tap` và capture con trong `nx140-{base,head}-seeded/`. Tree Git của toàn bộ `server/` và `js/shared/` giống hệt hai revision. Không sửa fuzzer hoặc ngưỡng bộ nhớ.

`TEST_SELECT_WAIT 2 slot=1/6` là chờ admission. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine base/env được cung cấp, laptop CI chạy lại trên Linux; không phải lỗi của deliverable.

## GPU và frames

Lệnh: `timeout 5400s node tools/qa/nq/nqod3_shots.mjs E/shots --probe --tier=1 --gender=female`. Một boot T1 nữ qua lease gpulock của `openGame`, cổng 0, renderer **ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**. Rig dùng stand-in D1 `cong_so_female.glb` cùng LOD từ Git assets ghim; không đổi asset/ASSETS_SHA. 0 lỗi console/page và HTTP 4xx. Không suy FPS từ capture này.

Đã xem trực tiếp `stand-mid` và `stand-end` ở cả camera mặc định lẫn hai ảnh `-actor`: giữa Stand Hips vẫn ở ghế, cuối Stand nhân vật đứng thẳng tại điểm đứng. Trace bao gồm cả Idle sau clip và toàn bộ đoạn easing.

Các đường dẫn sau tương đối với `E/shots/`; các pose trong lớp có cả `.png` camera mặc định và `-actor.png` camera chi tiết QA.

| Pose | Stem |
|---|---|
| Ngoài trời Idle | `T1-female-gate` (chỉ `.png`) |
| Lớp học Idle | `T1-female-nq_lop_hoc-idle` |
| Walk | `T1-female-nq_lop_hoc-walk` |
| SitDown | `T1-female-nq_lop_hoc-sitdown` |
| Sit ổn định | `T1-female-nq_lop_hoc-sit` |
| Stand giữa clip | `T1-female-nq_lop_hoc-stand-mid` |
| Stand kết thúc / Idle | `T1-female-nq_lop_hoc-stand-end` |

`T1-contact.png` và `T1-contact.json` lập danh mục ảnh; `summary.json` chứa raw poseTrace và rises. `E/acceptance.json` ghi gate cùng danh sách frames; `E/gpu.log` ghi capture. `E/regression-replay.json`, các file `*-regression-*.tap`, `actor-{plain,preload}.tap`, `nq-graph-expanded.tap`, `pages-comparison.json`, `offgraph.json`, `test-select.log` là bằng chứng máy đọc được.

## Khoảng trống thuộc chủ sở hữu khác

1. **N1 Walk nữ:** đế chân nổi khoảng 4,3 cm; lượt này đo **4,2044 cm**. `js/n1_character.js:388` `alignSoles` chỉ nâng. Chủ N1 có thể cân nhắc clamp `Math.max(-0.3, Math.min(0.3, …))`; không sửa file read-only ở đây.
2. **Ngân sách T1:** lớp học **36.141 triangles** so với trần **20.000**, 21 calls. Stand-in D1 là **29.900 tris**; cần outfit NQ lite **≤ 11.900 tris** từ NQOC/NQOE để đáp ứng room lớn nhất. Null-override N1 riêng vẫn cho **21.141 tris**. Không sửa asset hoặc LOD trong vòng này.
3. **G3 Stand:** đo lại các hàng contact/sole/facing với clip của outfit cuối. Kết quả continuity ở trên chứng minh vòng sửa trên stand-in hiện tại; không thay phép duyệt hình ảnh/tiếp đất cho bộ cuối. Mẫu Stand-mid hiện có sole −0,0830 m, được giữ nguyên trong JSON để chủ clip đối chiếu.
4. **NQOD2/NQOE — đã đóng bởi NQOD3FFU:** `install.js` hiện truyền `outfitControl` vào `createNqInterior`; fallback saved-look vẫn giữ khi không có control/state.

## Incidental và an toàn host

Incidental: **không có**. Không sửa census/registry/assertion ngoài WRITE_SET. Các tab Hoạt động **“Đời sống phố / Câu cá & diều / Bàn cờ”**, Board host API v1 và fishing/kite hold split được giữ nguyên; regression NQ hiện có xanh.

I1e activation lỗi `scandir /proc` và để sống interval fixture ở cả lượt selector và replay base. Đã dừng đúng bốn PID do hai lượt này tạo sau khi kiểm tra ancestry đến shell riêng của phiên này và cwd bên trong worktree/E; mọi signal là SIGTERM tới PID cụ thể. `E/fixtures-stopped.json` lưu PID, chuỗi ancestry, cwd và identity trước signal. Selector tiếp tục bình thường; không dừng tiến trình của job khác.

Các test Pages sẵn có chạy fixture `stub_wrangler`, dry-run và thư mục tạm riêng; không gọi Wrangler/account thật hay phát hành. Sau khi replay hoàn tất, checkout base riêng trong E được gỡ để không để thêm 389 MiB bản sao nguồn; các log và pin tái lập được giữ lại.

Không child agent, push, deploy/release, restart server dùng chung, sudo, install hay tải network; không đọc credential/key/token hoặc auth home. Chỉ commit trên nhánh riêng. Chỉ server/browser/fixture do phiên này tạo được quản lý.

> STATUS: GO (NQOD3F, lịch sử)

## NQOD3FFU — nối trang phục sống, bỏ trượt Idle và nâng đế chân

2026-11-14. Nhánh `mac/NQOD3FFU`, base ghim duy nhất `5e6e37ad7fe1576c4db716109e83690b486382d6`. Mac arm64, Node v24.22.2. E = `/Users/macstudio/hp-world-work/jobs-out/NQOD3FFU`.

### Tiền điều kiện và phạm vi

Đã đọc `CLAUDE.md`, phần N1/interior/kiểm thử liên quan trong `KNOWLEDGE.md`, và ROUTEM_OUTFITS_PLAN qua MAC_ATTACH. Base ghim thiếu actor/test/report NQOD3F và option `outfitControl` trong controller; module `role/outfit.js` và `createNqInterior(host,` đã có. Khôi phục đúng actor/controller/test từ commit cục bộ `dd11c830c`, báo cáo lịch sử từ `7d65e5e7b`, rồi sửa trong WRITE_SET. Không nhập QA runner hoặc merge/ref của job khác. `prerequisites.txt` ghi đối chứng.

WIRING DONE: install.js passes outfitControl

**Task 1 đã merge.** `install.js` import tĩnh `outfitControl` từ `../role/outfit.js`, truyền `outfitControl:()=>outfitControl()`. Không có control/state thì controller vẫn dùng saved look. Test qua `createInstallation` thật kiểm cn→cap, le→rỗng, control thay thế sau khi vào phòng→bow rồi dispose→trở lại control cũ. Test màu/badge/hsw, saved-look và isolation vẫn giữ nguyên.

### Thay đổi runtime

- Hết Stand: dùng root hiện tại cho locomotion nếu đi được; nếu bị chặn, dùng cell đi được gần nhất cho collision. Giữ root hiển thị cố định trong Idle, bỏ glide về approach point. Với fallback bị chặn, blend có giới hạn bước chỉ chạy khi bắt đầu di chuyển. Đổi phòng/setPosition xoá điểm đứng cũ. Hủy neo khi di chuyển giữa Stand vẫn hoạt động.
- `placeSeated`/`placeRising`: lấy mẫu đế chân đã skin ở world space, nâng root thêm `max(0, floorY - minSoleY)`. Cache chỉ số mẫu theo geometry; không sửa geometry/material/clip N1 dùng chung. Test kiểm sàn 0/0,8 m, sole bị hạ giữa Stand và lift không cộng dồn ở pose bất động.
- Check bổ sung phát hiện frame 50 ms làm fade Sit→Stand nữ bước root 0,137336 m. Trong 0,25 s đầu theo thời gian animation, giới hạn mỗi tick bằng một frame nguồn 30 Hz để bao trọn fade N1 0,22 s; sau đó dùng dt gốc. Hết rise vẫn dựa vào clip thực. Ở 20 Hz, thời gian Stand quan sát nữ 4,75→4,90 s; bước root còn 0,091662 m, Hips vẫn neo tại ghế. Không thay N1 read-only.
- Giữ public `disposeN1`, factory extras, host procedural và UI text hiện có. Không thêm sink canvas/DOM từ content hay player input.

### Gate cuối

| Gate | Kết quả / bằng chứng E |
|---|---|
| `timeout 300s node --test --test-reporter=tap tests/nq/nqod3_actor.test.mjs` | **34 pass / 0 fail / 0 skip**, `actor-plain.tap` |
| Cùng file với `--import ./tests/net/register.mjs` | **34/0/0**, `actor-preload.tap`; register là statement đầu, mọi import repo/Three dynamic |
| Bảy ca NQOD3FFU trên base ghim, plain/preload | Mỗi chế độ **0 pass / 7 fail**, `base-new-regression{,-preload}.tap` |
| Cùng bảy ca trên precursor NQOD3F `dd11c830c` | **0/7/0**: thiếu live wiring, glide, sole thấp và bước 50 ms; `precursor-new-regression.tap` |
| `timeout 900s node --test --test-concurrency=1 --test-reporter=tap tests/v2/g3a_isolation.test.mjs tests/v2/g3c_isolation.test.mjs tests/nq/*.test.mjs` | Final **571 pass / 1 fail / 10 skip**; chỉ NQOD5 checksum đỏ; hai isolation gate xanh. `nq-g3-head-final.tap` |
| Base, cùng bộ test NQ/G3 hiện có trước khi thêm file regression | **538 pass / 0 fail / 10 skip**, `nq-g3-base.tap` |
| `node E/check-standing.mjs` | **6 pass / 0 fail**: hai giới × 20/30/60 Hz; `standing-check.log` |
| Pages `planBuild` từ Git base và commit mã cuối `d362137af` | **43/43 diagnostics giống hệt theo thứ tự**, không lỗi import mới; `pages-comparison.json` |
| `git diff --check` | PASS |

Mười skip NQ/G3 đều là test NQOD5 có sẵn cần `NQOD5_MESHY`/staged bodies, giống base; không tính là đạt final outfit. Không có skip trong 34 actor test mới/khôi phục. Sau nhóm client của selector, refinement 50 ms được kiểm lại bằng 34 actor test plain/preload, toàn bộ NQ/G3, Pages theo Git commit cuối và sáu replay clip. Không đổi import graph; source server/shared/net trùng byte base (`source-tree-proof.json`).

### Selector và đối chứng

Lệnh đã chạy, không full suite:

```text
timeout --foreground 10800s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5e6e37ad7fe1576c4db716109e83690b486382d6 --run
TEST_SELECT_INFO base=5e6e37ad7fe1576c4db716109e83690b486382d6 changed=5 selected=431/1785 full=no
TEST_SELECT_WAIT 622118 slot=4/6
TEST_SELECT pass=4316 fail=26 files=430 ms=3099671 skip=23
```

`TEST_SELECT_INFO` trên rút gọn các trường thời gian/cache; dòng TEST_SELECT tổng kết nguyên văn. Primer bỏ đúng một Darwin quarantine `tests/fix2fu_watchdog.test.mjs` (Linux `/proc`); laptop CI chạy lại trên Linux. Không loại browser test do selector chọn; các gate riêng/replay mới đều Node CPU. Các Pages guard có sẵn dùng stub_wrangler/dry-run, không gọi account hay phát hành thật.

| Failure selector | Số ca | Phân loại và đối chứng E |
|---|---:|---|
| `e10_hermetic_census` | 1 | base/pre-existing: nqoc box default path; `base-e10.tap` |
| `nx86_mackit_negative_fixture` | 4 | base/env: Linux supervisor; `base-root-failures.tap` |
| `ring_a_ne`, `ring_a_sw` | 2 | base/pre-existing: inventory pins; `base-root-failures.tap` |
| `sensitive_sites` | 1 | base/pre-existing: approved content hash; `base-root-failures.tap` |
| `v2/i1e_activation` | 1 | base/env: scandir `/proc`; `base-i1e.tap` |
| `v2/nx07_migration_scope` | 2 | base/env: Linux migration supervisor; `base-migration.tap` |
| `v2/nx75_migration_fixture_lifetime` | 4 | base/env: supervisor/startup; `base-migration.tap` |
| `pages/build_pages`, `pages/glb_parts` | 3 | base/pre-existing: cùng 43 diagnostics; `pages-comparison.json`, `base-pages-deploy-guard.tap` |
| `pages/txp2b_rewrites` | 1 | base/pre-existing: deferred 0≠3; `base-txp2b.tap` |
| `schoolpack/sp_nq_drift` | 1 | base/pre-existing: uniform literal guard; `base-schoolpack.tap` |
| `server/i1a_economy`, `server/i1e_internal` | 2 | base/env: `/work/i1a-restart-*`, `/proc/self/task/.../children`; `base-server-env.tap` |
| `server/nx140_gateway_seq_fuzz` | 3 | base/pre-existing/flaky: minimized replay false; base/env: resource-baseline/child-rss-ceiling. `base-nx140.tap`, `base-nx140-async.tap` |
| `nq/nqod5_extras` | **1** | **Mới, chưa sửa**: byte checksum `install.js` không cho phép wiring được yêu cầu. Base NQOD5 xanh. Không phân loại base/env. |

Tổng **25 base/pre-existing/env + 1 mới = 26**. `base-comparison.json` liệt kê đủ case/error/proof. NX140 full base có synchronous/seeded đỏ và asynchronous xanh; chạy riêng asynchronous trên base đỏ đúng `minimizedReplay.verified` như candidate. Giữ biến thiên này, không tuyên bố file deterministic. Toàn bộ `server/`, `js/shared/`, `js/net/` giống base; không sửa fuzzer/ngưỡng. Log `base-nx140-async-setup.tap` là lần phụ thiếu thư mục evidence, đã thay bằng lượt đủ setup, không dùng để phân loại.

### Oracle NQOD5 — ghi chép trước merge, đã đóng

Merge `112227678` đã sửa pin và comment NQOD5; kiểm tra close-out ở đầu báo cáo xác nhận digest hiện hành. Đoạn sau giữ nguyên bằng chứng giới hạn quyền tại thời điểm NQOD3FFU.

WRITE_SET không có `tests/nq/nqod5_extras.test.mjs`. Đã hỏi quyền cho đúng patch ở `E/nqod5-oracle-proposed.patch`; chưa nhận trả lời nên không áp dụng. Đề xuất chuẩn hoá đúng hai chuỗi wiring mới trước khi chạy digest lịch sử, giữ mọi byte khác và assertion factory/adjacency cũ. `oracle-proposal-check.json` chứng minh sau chuẩn hoá trùng base từng byte; `oracle-proposal-validation.json` chạy callback assertion trong bộ nhớ: candidate được chấp nhận, tám mutation ngoài scope/trùng wiring vẫn bị từ chối, tệp test ngoài WRITE_SET không đổi. Đây không phải incidental census.

### Replay clip hiện có, Node CPU

Dùng classroom thật `seat_01`, adapter N1 thật và geometry/skin/clip `cong_so_<gender>` lite từ asset pin `0120be106238e95d8db230ce960061a1defa15ec`. Không có final NQ GLB tại pin/ref assets-storage cục bộ hoặc MAC_ATTACH. Fixture bỏ đọc texture, giữ nguyên binary geometry/skin/animation; không browser/GPU/performance claim. `standing-{precursor,head,head-20,head-30}.json` giữ raw frames và SHA; `runtime-metadata.json` ghim mã cuối.

| Giới | Idle travel cũ → mới, 60 Hz (m) | Max root / Hips mới, 60 Hz (m) | Max root / Hips mới, 20 Hz (m) | Sole Sit thấp nhất cũ → mới (m) | Sole rise thấp nhất cũ → mới (m) |
|---|---:|---:|---:|---:|---:|
| Nữ | 0,831710 → 0 | 0,045874 / 0,025390 | 0,091662 / 0,061878 | −0,114880 → ≥−0,000001 | −0,088507 → ≥−0,000001 |
| Nam | 0,855726 → 0 | 0,032583 / 0,025132 | 0,074688 / 0,075008 | −0,040621 → ≥−0,000001 | −0,020039 → ≥−0,000001 |

Cả sáu hàng 20/30/60 Hz: bước root/Hips ≤0,10 m, drift Hips XZ trong Stand ≤4,45e−16 m, facing error 0°, Idle travel 0. Sole không xuyên sàn trong dung sai tính số 1 µm. Oracle đo độc lập mọi vertex bind Y<0,35 m, không dùng bộ chọn mẫu runtime. `standing-before-20.json` và `before-50ms.tap` giữ đối chứng 0,137336 m trước refinement. Hai case 50 ms kiểm cả đứng yên lẫn moving-mid-rise cancel.

### Khoảng trống giữ nguyên — Task 2

1. **Female Walk soles 4.3 cm**: số lịch sử; không sửa N1 Walk.
2. **T1 36,141 tris**, trần 20.000: số lớp học lịch sử; không đổi asset/LOD hoặc chứng nhận GPU mới.
3. **G3 Stand re-measure với outfit/clip cuối vẫn chờ đầu vào**. MAC_ATTACH chỉ có plan; không có final `nq_*` GLB tại catalog cục bộ được giao. Sáu replay stand-in chứng minh bản sửa hiện tại, không thay nghiệm thu contact/sole/facing của bộ cuối. Không fetch hoặc đọc bundle job khác ngoài đường dẫn được phép.

### Incidental, host và commit

Incidental: **không có**. Diff chỉ gồm năm đường dẫn WRITE_SET. Không chỉnh census/registry/assertion ngoài phạm vi. Commit mã tiếng Việt và đúng trailer `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`; báo cáo được commit riêng trên cùng nhánh.

Không child agent, push/deploy/release, restart server dùng chung, sudo, install/network fetch hoặc đọc credential/key/token/auth home. I1e `/proc` lỗi trên cả base/candidate để sống hai interval fixture mỗi lượt; đã SIGTERM đúng bốn PID sau kiểm ancestry hiện tại đến launcher riêng và cwd bên trong worktree/E. `owned-fixtures-stopped.jsonl` ghi đủ identity/ancestry/cwd trước signal; không signal job khác. Snapshot detached trong E chỉ phục vụ đối chứng, không commit tại đó; đã gỡ sau khi hoàn tất cùng các symlink dependency riêng, giữ log/SHA và recipe trong E (`base-cleanup.json`).

Bản báo cáo tại thời điểm NQOD3FFU và `E/NQOD3_REPORT.md`, `E/NQOD3FFU_REPORT.md` của vòng đó có cùng nội dung. Kết quả NO-GO lịch sử do gate mới NQOD5 cần quyền sửa ngoài WRITE_SET, không do các lỗi base/env hoặc thời gian chờ slot. Oracle đã được sửa khi merge; xem close-out NQOD3FFUFU ở đầu tệp.

> STATUS: NO-GO (NQOD3FFU, lịch sử): oracle NQOD5 chưa được phép sửa tại thời điểm báo cáo.

STATUS: GO
