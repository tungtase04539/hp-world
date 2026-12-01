# NX13 — kiểm thử E3c1 không phụ thuộc mount lịch sử

NX13 đưa các bảo vệ E3c1 về đầu vào đã commit và API/source hiện tại. Ba test mặc định không còn đọc cây BASE riêng, bằng chứng visual cũ, Git lịch sử hoặc thực thi script đính kèm. Không sửa runtime, world/render, dữ liệu sinh, assets, CI hay test của chủ khác. Không chạy browser, mạng, cài gói, gọi mô hình, tác tử con hoặc push.

BASE dispatch trong hộp: `bf2d4084769f0512ba1f4484c1d96751162803c9` (snapshot một commit). Mốc noibo được giao việc đối chiếu: `cb226077e55c5bffcbf6931bd55fbacf8d1c63ab`. APPROACH_NXC đã miễn checkpoint trung gian. Bằng chứng, lệnh đầy đủ, mã thoát và TAP: `/work/evidence/nx13/`.

Nhánh production vẫn là **regression-only-no-strip-queue** như `docs/E3c1_REPORT.md:44–48`: giữ wall-run/plinth/cap và collider loop gốc; helper `cbStripSpans` là API thuần riêng. NX13 không thêm queue/flush và không chứng nhận đã thực thi flush production. Các kiểm tra scene giả nhỏ và source SYNTHETIC chỉ chứng minh hợp đồng/test, không thay thế nghiệm thu scene/collider/visual.

Đầu vào authoring là NX13-in, đọc như dữ liệu, không thực thi. MANIFEST được kiểm trên byte RAW trước khi sửa; SHA256 MANIFEST: `e4e09748c1edc8f51be8fec58c901570c17016efca13a5b3971e35ea4d7bf4c9`.

| Tệp đầu vào | Bytes | SHA256 RAW |
| --- | ---: | --- |
| SOURCE.md | 1505 | `acfae6cfffa28c814ddd1123b868b9fc7b95af237d0417e8e064f1ecc825c544` |
| contracts.json | 2527 | `71a6971af9c1b7630cf96b90ab33f3b06a57c9b89981fcd8759f2448dbcb9e20` |
| slices.json | 11599 | `c820459bbb68171b5017fc6f7058560e6fa120e0a8d63f1f9a1474ce22a63203` |

Nguồn duyệt: E3c1 TASK SHA256 `0d5ff16f422ed360dd6214055bb796bd0649ca50a5c0d10c8ca3e87b5b67bb4a`, FACTS SHA256 `fd32a3ab276ecc15e2d7a345ef1a5038327f93347f799ff66a9ae2e3cddc6509`. Slice mang source revision `300f0e0f24be64a01473503cf4f086ef0e3829d7`, review revision `2020841b9755a4df8750080b664d95657c4a9dac`. Các hash toàn tệp lịch sử được giữ làm provenance từ attachment đã duyệt; không tái dựng hoặc yêu cầu các Git object đó trong CI.

Đã xác minh đủ 4 slice đính kèm và slice tương ứng trên BASE: chuẩn hóa CRLF→LF, lấy start inclusive/end exclusive (line-end gồm LF), trimEnd rồi đúng một LF. Hash SHA256 LF:

| Slice | SHA256 |
| --- | --- |
| anchorwalls-before-strip-helper | `19681a23ed9bd95184009142ddaa3a531d641359f12dc7e3e2de0d524a8a5a50` |
| world-anchor-wall-run-regression | `1dbf7f1cee372ca3098df341dd01287d80b9e377945ee075e28af75ab0a2ba24` |
| world-collider-loop | `e7ae246822d6a789319945107600dc7c8a3692a77d1b22bfc68285c7aae9e754` |
| shops-removal-reasons | `36b2f2efb20c48294f9a43bd542b5c5bf9c88124049799ecea7acedd0786f17a` |

Fixture nhỏ trong `tests/fixtures/nx13/` giữ predicates đã duyệt, đúng các slice wall/gate/collider/shop, attribution/hash và ca hình học NX13 tự viết với span kỳ vọng tường minh. Không có bản sao toàn world, RB sinh, ảnh, kho lịch sử hay giải nén evidence. Test CI không đọc NX13-in. Hash của contracts/slices fixture được neo riêng trong test mới, kể cả checkout CRLF; các slice wall-run/collider/shop được so sánh theo phạm vi, không pin toàn runtime. Thay đổi ngoài wall-run của một chủ khác vẫn được test cho phép.

`tests/helpers/nx13_e3c1.mjs` xuất `E3C1_INPUT_CONTRACT = 'nx13-e3c1/1'` và `checkE3c1Contracts({readSource})`; import không làm host IO. Callback nhận đường dẫn tương đối repo, kết quả là `{ok, rows}` với `invariant/path/pass/reason`. Test mặc định tiêm repository reads; test âm tính tiêm Map source trong bộ nhớ. 14 REQUIRES pre-feature cũ chỉ là provenance; năm Provides E3c1 hiện tại và các invariant theo phạm vi được kiểm trên candidate.

| Provides NX13 | Source assertion | Behavior test / kết quả |
| --- | --- | --- |
| `export const E3C1_INPUT_CONTRACT\s*=\s*['"]nx13-e3c1/1['"]` | `assert.match` trong contract test; audit JSON lưu regex/match | `NX13 Provides source matches and version value; injected readSource behavior`: PASS; có `assert.equal` giá trị version |
| `export function checkE3c1Contracts\(` | `assert.match` trong cùng test; audit JSON lưu regex/match | Cùng test: PASS với repository reads, fake readSource, CRLF và lỗi đọc; các test API/source mutation kiểm `{ok,rows}` âm tính |

17 REQUIRES/REQUIRES_NOT của NX13 đã match trên BASE trước sửa, gồm self-owned math exports, PINNED anchor và hai anchor bind nhánh regression-only. Xem `requires-base.json`, `inputs.json`, `candidate-audit.json`.

Ca `NX13 default regression needs no private mounts` chạy đúng ba test E3c1 với loader hiện hữu, serial, child timeout 90 giây. Child xóa `E3C1_ROOT` và `NODE_TEST_CONTEXT`, kiểm số test thực sự chạy (ít nhất 10), tên test từ cả ba tệp và zero skip/TODO. Ca này không import helper mới lúc khởi tạo, nên overlay riêng nó lên BASE kiểm đúng phụ thuộc cũ.

Red đầu tiên chạy ngay trên BASE chỉ có test mới (`base-red.log`); bản cuối của test cũng được overlay riêng vào checkout BASE tạm (`base-red-verified-overlay.log`). Cả hai exit 1: child thực chạy 10 test, 5 pass/5 fail vì thiếu script E3c1-in/các tệp base-ro; không lỗi module mới của NX13. Không tạo hay symlink các mount lịch sử. Một lượt sparse checkout thiếu math hiện tại được lưu ở `base-red-final-overlay.log`, **không tính là red hợp lệ**; đã bổ sung đúng đường dẫn BASE và chạy lại. Cây tạm chỉ dùng authoring/reproduce, không phải đầu vào CI.

Các assertion giữ sampler/registry union, xoay/biên/rỗng; thực thi chính step 3d PINNED hiện tại; civic/tower-only, đối tượng đã gỡ, owner thiếu/trùng fail-closed, padding hai chiều +0.5, ngưỡng strict >0.2 hoặc containment, pinnedBy/row/count, thứ tự hero→pinned→duplicate và đúng shop-removal reasons. Không ghim chỉ số RB. Ownerpins/look test của chủ khác giữ nguyên.

Mutation trong bộ nhớ phải làm chính assertion hồi quy dương tính ném lỗi, được `assert.throws` kiểm đúng lý do; sau đó source hiện tại vẫn pass. Các ca source predicate phải trả đúng invariant lỗi. Bảng bằng chứng trong `provides-and-mutations.log` và `mutations.json`:

| Mutation | Assertion/invariant bị bắt |
| --- | --- |
| Mất civic, mất tower, bỏ toàn bộ exclusion | `only civic and tower removed`; `pinned.exclusions` |
| Đổi padding hx hoặc hz | `padding hx` / `padding hz`; `pinned.padding` |
| Đổi ngưỡng/biên ngưỡng | `threshold 0.2`; `pinned.threshold` |
| Đổi shop reason | `shop-removal reasons`; `shops.removal-reasons` |
| Mất gate opening | `gate opening across subdivision` |
| Mất retained span | `strip empty` |
| Mất cap giữ lại | `cap retained`; `walls.regression-only` |
| Đổi collider radius/loop | `collider radius` / `collider loop count`; `walls.collider-loop` |
| Đổi attribution/fail-closed/order | `pinned.attribution`, `pinned.fail-closed`, `pinned.order` |

Strip cases empty/enclosed/corner/tangent/overlap/concave/sliver/reversed/rotated đều giữ, có span kỳ vọng độc lập ngoài oracle `remainingSpans`; sai số rotated vẫn <1e-12. Gate cases kiểm khe qua subdivision/góc, khe chồng nhau, loại khác, xa tường, endpoint clipping và gateStart/gateEnd. Chạy chính wall-run hiện tại với scene/geometry doubles kiểm cả plinth/cap giữ lại, chiều dài 133.96 m và collider/FEATURED_CLEAR xuyên khe như loop gốc; không coi doubles là runtime certification.

Source queue hoàn toàn **SYNTHETIC** trong contract test: direct flush ngay sau fabric data/grid rồi delete pass. Omit flush/delete, chuyển flush trước data, observer/timer/property observer/frame hook, cap creation có điều kiện, thay colliders hoặc mất dead-footprint filter đều fail đúng invariant. Actual no-queue branch pass nhưng bị inject queue chưa hoàn chỉnh/helper call thì fail; không rẽ sang đọc evidence cũ. Không thực thi source SYNTHETIC.

Lệnh acceptance trực tiếp (exit 0; 54 pass, 0 fail/skip/TODO; bản TAP có thêm `--test-reporter=tap`):

```sh
timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx13_e3c1_inputs.test.mjs tests/e3c1_pinned.test.mjs tests/e3c1_strips.test.mjs tests/e3c1_contract.test.mjs tests/e3c1_ownerpins.test.mjs tests/e3c1_look.test.mjs
```

Lệnh red trên BASE và green tương ứng có `--test-name-pattern='NX13 default regression needs no private mounts'`; metadata lệnh/CWD/exit trong các tệp JSON cạnh TAP. Lượt phát triển đầu (`candidate-first.log`) fail do thiếu delimiter source SYNTHETIC và mutation cap chưa giới hạn vào wall-run; đã sửa và chạy lại, không bỏ assertion.

Selector được preview `--json` trước `--run`, chọn 26/1195 tệp, `full=false`. Không chạy full suite. Lệnh:

```sh
timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
```

Kết quả selector đầu: `TEST_SELECT pass=231 fail=2 files=26 ms=124462 skip=15` (exit 1). Hai fail tái hiện trên BASE bằng lệnh serial loader/TAP cho `tests/e10_hermetic_census.test.mjs tests/v2/contracts.test.mjs`: 12 pass/2 fail. Census E10 vẫn có các path ngoài phạm vi; NX13 loại hai mục E3c1 khỏi danh sách đó. Purity v2 fail ở `js/shared/v2/collectibles/rare_items.js`. 15 skip do input môi trường của các test khác, không thuộc sáu test acceptance (zero skip). Không sửa E10 (NX20), v2 hoặc các test khác để giấu lỗi. Lượt selector cuối: `TEST_SELECT pass=234 fail=2 files=26 ms=124410 skip=15` (exit 1), vẫn đúng hai inherited fail trên; accept-check được lưu riêng cạnh kế hoạch/nhật ký đầu.

Brand scan `timeout 120s node tools/ci_brand_grep.mjs --json` exit 1 ở cả BASE và candidate; JSON đầy đủ trùng nhau, đúng 2 inherited hits, không stale/new hits. `brand-compare.json` lưu đối chiếu; `candidate-audit.json` kiểm `brandHits` mọi tệp thay đổi và zero new hits so với BASE.

Scope audit bao gồm diff so BASE, staged, unstaged và **từng tệp untracked**, chỉ đúng ba test được sửa, helper/test/fixture/report được phép tạo; kiểm tệp thường/không symlink. `git diff --check BASE`, `git diff --stat BASE`, mọi REQUIRES/Provides và self-review lưu trong evidence. Không đổi js/tools, generated/E3b/E3c2 pins, tests/net/CI hay Activities/chess Board v1/fishing-kite split; diag/shot không áp dụng vì không đổi world/render.

Giới hạn lịch sử giữ nguyên: E3c1 vẫn PARTIAL do thiếu final runtime/census/visual/invariance/perf và final collider/FEATURED_CLEAR removal. NX13 không nâng các cổng đó thành pass. NX20 chỉ được dùng hai exports sau khi NX13 merge, không sửa helper/fixture/test NX13.

Ghi chú dưới đây dành cho integrator append **chỉ tại EOF** của KNOWLEDGE trong merge commit; KNOWLEDGE read-only ở hộp này.

## NX13 (2026-11-08)

- Ba test E3c1 mặc định dùng API/source hiện tại và fixture attributed đã commit trong tests/fixtures/nx13; không cần BASE mount, Git lịch sử, script attachment hay evidence cũ. Helper tests/helpers/nx13_e3c1.mjs xuất E3C1_INPUT_CONTRACT='nx13-e3c1/1' và checkE3c1Contracts({readSource}), import không IO, trả {ok,rows}.
- Nhánh world E3c1 vẫn regression-only không queue/flush: bảo vệ đúng slice wall-run/collider/shop và hành vi API; CRLF→LF trước so/hash. REQUIRES pre-feature cũ chỉ là provenance; queue contract chỉ thử bằng source SYNTHETIC trong bộ nhớ. Các mutation bắt loại civic/tower, padding/ngưỡng/reasons, gate/strip/collider và lifecycle; không chứng nhận visual/runtime.
- Acceptance NX13 sáu tệp serial loader đạt zero skip/TODO; selector có hai inherited fail (census E10 và purity v2), tái hiện trên BASE. Không sửa owner khác. E3c1 runtime/visual/census/collider/perf vẫn PARTIAL; xem docs/NX13_REPORT.md và /work/evidence/nx13/self_review.md. NX20 chỉ require exports sau merge, không sửa NX13 write set.

STATUS: GO
