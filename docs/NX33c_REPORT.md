# NX33c — Chuẩn bị Photo4 giữ nguyên cảnh đang mở

Đã thêm entry chính thức `game.preparePhoto({signal}={})`, dùng đúng instance Photo4 của `game.openPhoto`. 40/40 test NX33 mới đạt. Chưa đạt cổng nghiệm thu vì một test NX26 cũ đòi cơ chế thay `ui.toast` mà NX33 yêu cầu bỏ; test đó đạt trên base và không được phép sửa trong WRITE_SET này. Một hàng layout G17 390 ngày cũng còn chưa khớp kết quả base.

Nhánh: `mac/NX33c`. BASE_SHA: `d3dba111c0e439c9604e94d81b1c25e3db48df93`.
Máy chạy: macOS arm64, Node 24.22.2. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX33c/nx33`.
Đã đọc `CLAUDE.md`, phần liên quan của `KNOWLEDGE.md`, gồm §8e và ghi chú NX26/G6. Giữ KNOWLEDGE chỉ đọc theo phạm vi công việc.

## NX33 (2026-11-10)

Ghi chú có thể nối vào sổ tay:

- dot3q có `preparePhoto` chính thức; cả prepare/open dùng một initializer single-flight. Prepare chỉ dựng root ẩn và đăng ký adapter riêng, giữ nguyên story/v2 story/book/menu, focus, camera và `ctx.photoMode`. `openPhoto` vẫn là đường mở chủ ý, đóng giao diện cũ và focus máy ảnh.
- `PHOTO_PREPARE_ENTRY_VERSION = 1`; adapter được xác thực bằng WeakMap riêng của Photo4, dùng lại cache và camera clone hiện có. Không thay `ui.toast`. Route Symbol tương thích còn token/current guard và được nhận trước thao tác giao diện của dot3q.
- Mỗi caller có wait riêng; abort/timeout/dispose chỉ bỏ wait của caller đó. Không còn waiter/opener thì huỷ load và chặn commit muộn; sibling/opener sống vẫn tiếp tục. Destroy chặn import/fetch muộn, thu hồi root/listener và chỉ khôi phục entry còn thuộc owner.
- Host sở hữu controller riêng, deadline bao cả import ban đầu, kiểm cả danh tính `openPhoto` và `preparePhoto` trước readiness/borrow. OFF từ registry đã khởi tạo thắng query/build flags. Không đổi boot/jobs integration, capture lease, stamp pixel-copy, clock/scoring, album hay DTO công khai v1 mười trường.
- NX33 mới đạt 40/40; nghiệm thu toàn job còn NO-GO do kỳ vọng mute toast của test NX26 cũ trái với cơ chế mới. Không coi warm-up là một lần chụp ảnh hoàn tất.

Phạm vi triển khai chỉ gồm `js/dot3q.js`, `js/ui/photo4.js`, `js/jobs4/service/photo_host.js`; ngoài ra chỉ test/fixture NX33 và báo cáo này. Hai nguồn Photo4/host được chuẩn hoá CRLF sang LF để `git diff --check` sạch; diff bỏ qua cuối dòng phản ánh phần sửa chức năng. Không đổi world/render, CSS, nội dung, bộ nhớ album, package, flag mặc định hay nhánh Activities/Board v1/cá-diều.

Bằng chứng hành vi:

| Cổng | Kết quả và evidence |
| --- | --- |
| Test được tạo trước sửa code | `base-behavior.tap`: 2/2 fail đúng việc story/menu biến mất, trước mọi sửa triển khai. |
| Bản test cuối trên base ghim | `base-panels.tap`: 4/4 fail ở assertion visible-state cho story/menu/book/v2 story; không fail vì thiếu trình duyệt, fixture hay export mới. Loader nạp nguyên ba module từ Git tại URL gốc. |
| NX33 cuối | `final-focused.tap`: 40 pass, 0 fail/cancel/skip/TODO; `final-focused.exit = 0`. |
| Trạng thái/focus/camera | `dom-lifecycle.json`: cả bốn panel gốc còn visible, activeElement giữ nguyên, 92 giá trị matrix/lens giữ nguyên, photoMode giữ nguyên, 0 releaseKeys, 0 toast, một root ẩn và một clone camera. |
| Mở chủ ý | Cùng root và instance/cache adapter; panel cũ hidden, root máy ảnh visible, focus đúng nút ảnh, không clone camera lần hai. Lỗi mở chủ ý vẫn có toast cũ. |
| Cleanup | Story có 5 listener document/window trước prepare, 6 sau; menu/book 1→2, v2 story 3→4. Sau destroy đều 0 listener và 0 root ảnh. Lặp năm vòng create/prepare/destroy; host lặp dispose không còn callback frame. |
| Đồng thời/cancel | Test direct + hai host dùng cùng adapter; hai open đồng thời chỉ show một lần. Có pre-abort, import/fetch/json defer, abort một caller có sibling, all-waiters-abort, all-waiters-timeout, timeout với opener/sibling, host dispose không có signal ngoài, owner destroy, late entry/replacement, retry lỗi và registry OFF. |
| Adapter riêng | Adapter giả và adapter của owner sống khác bị từ chối; entry thay sau mount không được camera.enter; owner chết không thể prepare lại hay mượn camera. |
| G6/album/clock | 21 test NX26 còn lại đạt, giữ nguyên các assertion về lease/ticket, private captureTarget, DTO mười trường, delayed encoding, stale/duplicate capture, fractional clocks, pose, gallery/đóng/mở. Không sửa test NX26. |

`contracts.json` xác nhận bốn đoạn nguồn giống base sau chuẩn hoá cuối dòng: render/entitlement/gallery của Photo4; toàn callback pixel-copy/encoding/public DTO; converter/captureNow của host; và binding `handle.update`. SHA-256 base/final đều được lưu. Không rebase clock ở prepare, encoding completion hay đóng menu.

Bảng REQUIRES/Provides được giữ nguyên path/regex trong `tests/v2/nx33_photo_prepare.test.mjs`, đọc trực tiếp các tệp sản phẩm và chạy cùng hành vi thật:

| Loại | Path | Regex | Kết quả |
| --- | --- | --- | --- |
| Provides | js/ui/photo4.js | `export const PHOTO_PREPARE_ENTRY_VERSION\s*=\s*1\b` | PASS |
| Provides | js/ui/photo4.js | `export function preparePhotoJobMode\(` | PASS |
| Provides | js/dot3q.js | `ctx\.preparePhoto\s*=\s*preparePhoto\b` | PASS |
| Marker tài liệu | docs/NX33c_REPORT.md | `^## NX33 \(2026-11-10\)$` (m) | PASS |
| REQUIRES | js/ui/photo4.js | `export function createPhotoMode\(` | PASS |
| REQUIRES | js/ui/photo4.js | `export function preparePhotoJobMode\(` | PASS |
| REQUIRES | js/dot3q.js | `ctx\.openPhoto = openPhoto` | PASS |
| REQUIRES | js/jobs4/service/photo_host.js | `export const PHOTO_JOB_HOST_VERSION\s*=\s*1\b` | PASS |
| REQUIRES | js/jobs4/service/photo_host.js | `export function createPhotoJobHost\(` | PASS |
| REQUIRES | js/v2/integration/boot.js | `export function isI1V2Enabled\(` | PASS |

Kiểm chọn lọc đã chạy, không chạy full suite. `selector-plan.json`: `full=false`, 182/1249 tệp. Lệnh bắt buộc:

```sh
run_timed 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d3dba111c0e439c9604e94d81b1c25e3db48df93 --run
```

Dòng kết quả nguyên văn trong `selector-run.log`:

```text
TEST_SELECT pass=1775 fail=26 files=182 ms=1060196 skip=13
```

I1e bị giữ tiến trình sau khi đã phát assertion lỗi `/proc` và test cuối của file. Chỉ dừng process test/fixture thuộc lượt NX33 để selector tiếp tục; SIGTERM chưa kết thúc vì uncaughtException lặp lại nên phải SIGKILL đúng process đó. `selector-intervention.json` giữ PID và lý do. Lượt so base dùng `--test-force-exit` để báo xong assertion, có theo dõi/thu hồi process fixture riêng; không skip hoặc sửa assertion.

Đối chiếu lỗi theo tên với ba module triển khai nguyên vẹn tại base: `selected-failures-{base,final}.tap/.json`, `compared-files.json`, `selected-comparison.log`; phần Pages và kiểm lại layout ở `base-extra-*.tap/.json`. Các nguồn khác giữ nguyên. Loader baseline không thay nội dung đọc bởi source scanner/HTTP fixture; những probe đó chỉ ra lỗi ở module/CSS không đổi và được ghi riêng khi kết quả dao động.

| Nhóm | Tên test/file và phân loại | Owner |
| --- | --- | --- |
| base/env | `real deck-aware core, Float32 round trip and ordered extension retain upstream semantics`: cùng lệch số thực `26.710436557693374` / `26.71043655769337`. | CITYX/data |
| base/env | `E10 every pinned Git, host or box input declares its environment contract`: cùng thiếu khai báo host path ở `tests/npc5/nk1b.test.mjs`. | E10/NK1b |
| base/env | NX20 `g5b` / `defaults consume originals...`: cùng sai khác số thực ở fixture v1. | NX20/G5b |
| Đối chiếu layout chưa khớp toàn bộ | `G17bF DOM...`: so OFF sau tải CSS khác height. Ba hàng đêm/1280 fail trên base; hàng 390 ngày fail selector/final nhưng đạt trong hai lượt base. Giữ là trường hợp chưa khớp theo tên, không gọi riêng hàng đó là base/env. Không đổi module/CSS liên quan. | G17b/I1 |
| base/env | G3a/G3c `current port integration boundary...` và các positive controls NX21: cùng `NX21_CRANE_LAYOUT`, predictor 390×844 bị clip. | NX21/G3 |
| base/env, đã kiểm riêng nested runner | Hai case NX21 `source export...` và `writes its complete executable proof matrix` có cùng fail trên base/final trong `nx21-direct-{base,final}.tap`: mỗi lượt 47 test, 35 pass, 12 fail. Lượt trực tiếp tránh nhầm protocol nhị phân của runner con thành TAP; lỗi vẫn là crane layout và cascade thiếu dòng matrix. | NX21 |
| base/env | `I1d online queue: real G8 position and leave command use QueueCard and preserve the UUID`: cùng `assert.ok(row)`. | I1d |
| base/env | `I1e smoke timeout cleans a real detached grandchild before returning`: cùng ENOENT scandir `/proc` trên máy này. | I1e/host |
| base/env | Các case build plan HEAD/oversize và release guard của `tests/pages/build_pages.test.mjs`, `tests/pages/glb_parts.test.mjs`: thiếu input asset/pin; giữ TAP đầy đủ. Không gọi phát hành thật. | Pages/assets |
| MỚI, chặn nghiệm thu | `NX26 boot warm-up mutes the openPhoto failure toast and restores game.ui.toast` (`:303`): base PASS; final FAIL `1 !== 0` ở `:308`. Fixture chỉ có openPhoto giả tự toast, không có entry prepare chính thức. | NX26/test fixture |

Không lấy các lỗi base/env làm lý do riêng cho NO-GO. Lỗi mới NX26 ở hàng cuối là blocker thực: phải chuyển fixture/lifecycle test đó sang entry chuẩn bị chính thức trong vòng sửa có quyền sửa test NX26. Không khôi phục context-wide toast override, không nhận lỗi này là base/env và không làm yếu assertion để đổi trạng thái.

Các kiểm khác:

- `node --check` cả ba tệp triển khai: PASS.
- `run_timed 180 node tools/ci_brand_grep.mjs`: PASS, 0 hits, 77 allowed, 0 stale (`brand-full.log`). Kiểm brand từng tệp thay đổi, cả fixture và báo cáo: `brand-changed.json`.
- `git diff --check`, `git diff --cached --check`: PASS. Inventory/diff stat tại `scope-inventory.json`, `diff-stat.txt`; chỉ chín tệp trong WRITE_SET, không có untracked ngoài phạm vi.
- `self_review.md` đối chiếu từng acceptance với lệnh/evidence, gồm toàn bộ REQUIRES/Provides và hành vi adapter/instance thật.
- Diag world/render: không áp dụng vì không sửa world/render; thay bằng bằng chứng DOM/lifecycle nêu trên. Không có chứng nhận GPU, ảnh PNG thật, hiệu năng, thiết kế lại truyện/menu hay chụp hoàn tất từ warm-up. Test NX33 không cần trình duyệt, mạng hay dependency mới.
- Không push, deploy, release, restart server, gọi auth thật, tải attachment/dependency hay dùng child agent. Commit trên nhánh riêng; báo cáo sao chép nguyên văn ra `/Users/macstudio/hp-world-work/jobs-out/NX33c/NX33c_REPORT.md`.

STATUS: NO-GO: cần sửa fixture NX26 mute toast ngoài WRITE_SET và xác minh hàng layout G17 390 ngày chưa khớp base
