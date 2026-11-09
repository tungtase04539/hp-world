# NX21 — kiểm tra cô lập nghề cảng tại ranh giới tích hợp

Ngày 2026-11-09. BASE bất biến: `57a938f6aca2f4c5f51355cc366f7bda8b625c49`
(`git rev-list --max-parents=0 HEAD`). SHA `9e3d9735f3efd56f689c813ed0f0176a835cdd14`
là mốc đối chiếu của giao việc, không phải object lịch sử có sẵn trong hộp.
Đã đọc primer trước thao tác; đọc CLAUDE.md, bài học E10/I1 và đúng các hợp đồng
liên quan. Bằng chứng nằm trong `/work/evidence/nx21/`.

## Kết quả và phạm vi

Hai consumer G3a/G3c cùng gọi `assertPortIsolation` version 1; kiểm thử mới nhập
cả hai Provides, kiểm phiên bản/kiểu hàm và gọi qua hai wrapper consumer thật.
Chỉ đổi test/helper/fixture và hai tài liệu NX21 trong allowlist. Không đổi runtime,
ngưỡng, dependency, manifest, mã sinh hoặc KNOWLEDGE.md; không push/deploy.

Helper dùng `offGraph(root,{readFile})`, `moduleEdges` và guard proof của I1.
Đồ thị entry thật khi v2 tắt không được tới client hay shared port code. Guard
chưa chứng minh, cạnh unknown và module thiếu đều fail, có tên cạnh/contract.
Script inline cũng dùng parser sản xuất để bắt import mờ. Không có scanner import
JS thứ hai. Cache tối đa bốn chứng minh chỉ dùng lại khi mọi source đã đọc còn
nguyên; chứng minh lỗi xác định vẫn bị assert ở cả hai consumer. Unknown/missing
không được cache. Đồ thị sạch hiện có 604 tệp và 15 guard đã chứng minh.

Probe chạy trong tiến trình mới với nguồn producer thật qua read overlay. Spy kiểm
boot integration, phone/model registration, DOM, input/camera/scene, tạo tài nguyên
Three, timer và fetch. Registry tắt được gọi với scene/camera/renderer hợp lệ;
đối chứng bật phải đi qua chính boot spy. Mỗi probe nhập 15 producer, không có
hiệu ứng import, kiểm ba trường hợp flag tắt và đối chứng flag bật.

Sau kiểm import, factory được gọi tường minh để kiểm API/freeze, frame disabled và
pre-aborted no-op, slot G14, lease/CSS/disposal, năm profile, census call/triangle,
allowance, ISO/casting, bounds props cẩu và ba bố trí. Dùng lại `assertCraneLayout`.
Rectangle của host giả chỉ kiểm thuật toán bố trí; không chứng minh CSS/render/GPU.
Giữ pin packet thiết kế đã duyệt `content/v2/jobs_port.json`, SHA-256
`153f2d0021df3cefc1435d6caa5e150ffc4bb0b74505e059d9cda17cdd856af5`, so ESM với
packet và kiểm frozen sâu. Không repin byte props/frame/common về HEAD.

## Kiểm toán lịch sử riêng

Chỉ `HP_G3A_BASE` hoặc `NX21_HISTORICAL_ROOT` yêu cầu audit lịch sử. Không có cả hai:
báo diagnostic “history unrequested”, không skip, ở normal lẫn strict. Quyết định
opt-in đứng trước kiểm input, không dùng `envSkip`. Input rỗng, thiếu, sai, xung đột
hoặc trỏ candidate đều throw có tên input. Current invariants luôn chạy độc lập.

Chín pin G3a cũ được giữ riêng để kiểm provenance bản giao được G3c ghi nhận tại
`docs/G3c_REPORT.md` (boundary `2a0d754a…`). Audit G3a giữ so sánh executable ngoài
allowlist dormant gốc; G3c giữ so sánh chín tệp lịch sử sau chuẩn hóa CRLF.
Không tạo tag hoặc lấy candidate làm baseline. Với directory, so sánh source
directory được khai báo trong helper và bảy entry HTML/JS ở root; không quét root, assets, dependencies hay Git metadata.
Nhận diện cả thêm/xoá/đổi executable, chuẩn hoá CRLF, không đòi inventory mới
hoặc executable Git. Có unit fixture kiểm phép so sánh này; fixture không được
nhận là lịch sử G3a. G3c directory chỉ cần chín nguồn để kiểm pin. Không có
snapshot lịch sử thật được cấp, nên không tuyên bố audit lịch sử thành công.
`history-provenance-copy.json` xác nhận bản sao candidate bị cả hai scope từ chối
ở pin props gốc; `history-comparison-unit.log` kiểm phép so sánh nguồn độc lập.

## Đỏ trên base và xanh trên candidate

Lệnh hồi quy (không đặt hai biến lịch sử):

```sh
timeout 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx21_port_isolation.test.mjs tests/v2/g3a_isolation.test.mjs tests/v2/g3c_isolation.test.mjs
```

| Bằng chứng | Exit | Kết quả |
| --- | ---: | --- |
| `base-isolation.log` | 1 | Chạy consumer gốc: thiếu revision và props pin lỗi |
| `new-test-base-red.log` | 1 | Test mới thêm trước helper/sửa consumer; gọi thật consumer gốc, giữ cả hai lỗi |
| `acceptance-final-normal.log` | 0 | 51 pass, 0 fail, 0 skip; 148,349 s |
| `acceptance-final-strict.log` | 0 | `HP_TEST_STRICT=1`: 51 pass, 0 fail, 0 skip; 163,976 s |
| `no-git-full.log`, `no-git-full.json` | 0 | Cùng ba tệp, strict, không `.git`, `PATH=''`: 51 pass, 0 skip; 164,915 s |
| `base-focused.log`, `final-focused.log` | 0 | Cùng năm tệp hợp đồng yêu cầu: 41 pass, 0 fail, 0 skip |
| `required-input-normal.log`, `required-input-strict.log` | 1 | Explicit ref thiếu: current checks đạt, hai history checks throw `NX21_HISTORY_INPUT: HP_G3A_BASE` |

Lỗi base thực: `Needed a single revision`; props actual
`7d6fb93ec7e1fb40da4efa85759e402124b901281b260c075748c128f3cb01ec`, expected lịch sử
`e92fcaf757f054ec6890cb37ebb9f9a8b9cda5d189d99e3e67100d494d23fd17`. Không lấy
import helper thiếu làm bằng chứng đỏ duy nhất. Những lượt trước hết 180 s được
lưu ở `normal-final.log`, `strict-final.log`, `serial-timeout-before-cache.log`;
không coi chúng là đạt. Chạy tuần tự và cache proof có kiểm source giải quyết
việc lặp parser, không bỏ assertion hoặc nới deadline nghiệm thu.

Bản xuất không dùng archive: closure 805 source, 19.998.980 byte, được dựng ngoài
repo và xoá sau kiểm. Chỉ metadata/log được lưu. Không cần tag, ancestor, Git hoặc
history input cho current isolation.

Lệnh hợp đồng nền:

```sh
timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3a_common.test.mjs tests/v2/g3a_frame.test.mjs tests/v2/g3a_props.test.mjs tests/v2/g3c_crane.test.mjs tests/v2/g3c_props.test.mjs
```

Không chạy generator/source-design khi không có packet nguồn được khai báo;
không cấp packet của job khác để biến kiểm source thành đạt.

## Ma trận đột biến

`matrix-final-normal.json`, `matrix-final-strict.json`, `matrix-no-git-full.json`
mỗi tệp có 66 hàng: 36 lần gọi cho 18 scenario qua cả hai consumer, 28 lỗi input
lịch sử ở hai strict mode, ordinary regression và no-Git export. Exit assertion
được phân biệt với exit probe thật. `process-exit-matrix.json` bổ sung 16 exit code
OS thật (sáu lỗi, hai đối chứng, qua mỗi consumer), tất cả khớp expected.

| Scenario / nhóm | Hợp đồng hoặc kết quả |
| --- | --- |
| Cạnh bắc cầu live → module trung gian → client crane; live → shared crane | `NX21_OFF_GRAPH`, có đường cạnh |
| Bỏ guard registry; vô hiệu quyết định flag | `NX21_REGISTRY_GUARD`; `NX21_REGISTRY_OFF` |
| Đăng ký top-level; gọi frame mount top-level | `NX21_EAGER_IMPORT`, tên registration/DOM |
| Xoá frame export; sai slot; sai layout | `NX21_PRODUCER_IMPORT`; `NX21_FRAME_SLOTS` |
| Đổi design cap; thêm geometry ngoài census | `NX21_DESIGN_DATA`; `NX21_CAP_CENSUS` |
| Unknown live/inline; thiếu module live | `NX21_UNKNOWN_EDGE`; `NX21_MISSING_MODULE` |
| Dịch geometry cẩu ra ngoài bounds | `NX21_CRANE_BOUNDS` |
| Import chỉ trên enabled integration; refactor props giữ nghĩa; CRLF | Đạt qua cả G3a và G3c |

Đột biến chỉ qua read overlays/fixture tạm, không sửa tracked runtime. Mọi tiến
trình con có deadline hữu hạn; mọi lệnh dài có outer timeout.

## Selector và lỗi kế thừa

Preflight cuối `timeout 90s ... test_select.mjs --base <BASE> --json` đạt,
`full=false`, 28/1228 tệp. Lượt selected cuối dùng:

```sh
timeout 5400s node /work/attach/primer/test_select.mjs --base 57a938f6aca2f4c5f51355cc366f7bda8b625c49 --run --test-timeout 300000
```

Kết quả chính xác trong `selector-final-run.log` (exit 1):

```text
TEST_SELECT_INFO base=57a938f6aca2f4c5f51355cc366f7bda8b625c49 changed=11 selected=28/1228 full=no graph_ms=993 parsed=3636 reparsed=0
TEST_SELECT pass=255 fail=1 files=28 ms=401228 skip=14
```

Chỉ một lỗi kế thừa, 0 lỗi mới. 14 skip thuộc hai gate input R0, bốn gate
storage/Pages và tám trường hợp thiếu Pillow có sẵn; không thuộc invariant NX21.
Không chạy full suite.

Lỗi duy nhất của lượt selected cuối: **E10 every pinned Git, host or box input
declares its environment contract**. `base-census.log` tái hiện đúng test từ Git
object BASE, với cùng input test-source scope và loader; index tạm riêng, không
checkout/reset candidate. Cùng 11 nguồn thiếu khai báo môi trường:
`gfx_street_data`, `gfx_xb8a_shaderpin`, `npc5/nk1b`, `v2/fixtures/nx08/bootstrap`,
`g15d_transit`, `g2d_host`, `g4b_data`, `g5a_data`, `g5b_integration`,
`g5d_acceptance`, `g7_rules`. Không sửa chúng ngoài allowlist. `inherited-final-comparison.json` xác nhận tên
test, source test và danh sách 11 input khớp BASE/candidate.

## Tự kiểm và giới hạn

`requires-base.json` giữ REQUIRES/REQUIRES_NOT trên snapshot bất biến;
`contracts-final.json` kiểm lại required API, cả hai Provides regex và allowlist.
Brand gate `timeout 120s node tools/ci_brand_grep.mjs --json` đạt, exit 0:
0 hit, 77 ngoại lệ cũ, 0 stale (`brand-final.json`). Quét riêng 11 tệp thay đổi:
0 hit, 0 ngoại lệ, 0 lỗi (`brand-changed.json`). Required APIs giữ nguyên, hai
Provides regex đạt; 11 tệp đều thường và đúng allowlist, không có runtime change.
`diff-final-stat.txt` và danh sách untracked được lưu; evidence dưới 30 MB.
Tự kiểm cuối được ghi ở `/work/evidence/nx21/self_review.md` trước commit chốt.

Tự phê bình: probe dùng host/registration doubles; layout không thay thế CSS hay
browser acceptance. Checker dựa parser Node 24 và guard proof I1 hiện hành;
unknown fail closed. Không có provenance lịch sử thật để làm positive history
run. Thời gian chạy phụ thuộc CPU hộp;
không suy ra hiệu năng game từ thời gian Node. Không đổi world/render nên không
chạy scene diag, browser hoặc GPU. Không cài gói, thay pin lịch sử hay giảm cap.

STATUS: GO
