# NQVERIFY2 — Soát độc lập THPT Ngô Quyền trước lễ 20/11

**Kết luận: GO trong phạm vi kiểm chứng này.** Chưa xác nhận blocker hoặc lỗi high. Có **2 phát hiện medium, 3 low ảnh hưởng trải nghiệm**, cùng 5 đề xuất sửa câu chữ mức low. Không sửa mã sản phẩm hoặc test; các vấn đề dưới đây còn mở để chủ dự án cân nhắc.

| Mức | Mã | Vấn đề | Mốc |
|---|---|---|---|
| medium | M1 | Esc đóng cả phòng khi đang xem ghi chú lớp học qua đường hành lang | Có trên release 2 |
| medium | M2 | Toast bước hộ chiếu che thẻ dòng thời gian trên màn hình ngang | Tương tác mới của NQA12 |
| low | L1 | NQ OFF vẫn nạp module khuôn viên/lịch lễ; hai test hợp đồng đỏ | `911d08d2b` |
| low | L2 | Đồng hồ lễ giữ tiếng Việt sau khi đổi sang tiếng Anh đến nhịp phút kế | NQA12 × NQQA1 |
| low | L3 | Hướng dẫn người mới phủ phần đầu ảnh thẻ kỷ niệm | Keepsake mới × coach có sẵn |

Bằng chứng đầy đủ: [thư viện ảnh và biểu đồ Safari](/Users/macstudio/hp-world-work/jobs-out/NQVERIFY2/owner/index.html), [bảng test từng file](/Users/macstudio/hp-world-work/jobs-out/NQVERIFY2/evidence/test_classification.csv), [số liệu WebKit](/Users/macstudio/hp-world-work/jobs-out/NQVERIFY2/evidence/webkit_summary.json). Tất cả số bộ nhớ bên dưới là **MiB**, dốc là **MiB/phút**.

## Phạm vi và mốc đối chứng

- Bản được soát và dựng: `327caf873397f7252f59c6659816b099befb2479`, nhánh công việc `mac/NQVERIFY2`.
- Delta của lượt NQVERIFY2: `9d4bf7a7c..327caf873`, 55 đường dẫn trong `js/`, `css/`, `content/`; có đọc callers, tests và các thay đổi khuôn viên trước đó. Không dùng ref `noibo` cục bộ.
- Đối chứng test đỏ: một worktree detached tại `9e86c4f06` (release 2 trước các hotfix), chạy từng file/mode một. Đây là mốc DO.2 yêu cầu, khác mốc selector đã ghim.
- Chỉ kiểm chứng: không sửa product, content hoặc test trong repo. Script và probe mới nằm trong `E/` bị gitignore; commit chỉ chứa báo cáo này. Đã đọc `CLAUDE.md` và các mục `KNOWLEDGE.md` liên quan.

## Phát hiện đã xác nhận

### M1 — medium: Esc từ ghi chú lớp học vẫn đưa người chơi ra ngoài

**Vị trí:** `js/nq/interior/controller.js:206`, `:355`, `:359`, `:442`, `:469`; `js/nq/rooms/classroom.js:83`, `:84`, `:182`.

**Tái hiện:** vào hành lang bằng L1 → vào lớp → xem đồng hồ (hoặc mở ghi chú quạt/đèn) → nhấn Esc trước khi ghi chú tự đóng. Kết quả: `cell=nq_lop_hoc, note=true` chuyển thành `cell=null, note=false`; người chơi ra khỏi phòng. Mong đợi hợp lý theo chính comment của module là Esc chỉ đóng ghi chú/TV trước.

**Nguyên nhân:** listener capture của controller được đăng ký lúc vào hành lang. `changeCell()` giữ listener đó, rồi mới xây classroom và đăng ký listener của classroom. Controller loại `[data-nq-classroom]` khỏi `dialogOpen()`, xử lý Esc trước, gọi `stopImmediatePropagation()` và `leave()`. Giả định “classroom listener đăng ký trước controller” chỉ đúng khi vào thẳng classroom, không đúng với đường đi thật qua hành lang.

**Bằng chứng:** `escape_probe_head.log` và `escape_probe_base.log` cùng tái hiện bằng controller + classroom thật và dispatch tôn trọng thứ tự listener. Safari cũng tái hiện cùng chuyển trạng thái trong `classroom_escape_probe`. Có từ release 2, không gán là regression mới của NQPOLISH2. Nút Đóng vẫn hoạt động và ghi chú tự hết sau bốn giây; chưa thấy mắc kẹt hay mất dữ liệu.

**Sửa tối thiểu đề xuất:** cho controller nhường riêng Esc khi room đang có note/TV, qua một callback của built room (hoặc đưa listener room lên trước khi đổi cell). Với note, có thể nhường Esc khi có `[data-nq-classroom]` mà không chặn các phím đi bộ. Thêm case nhập hành lang → đổi cell → Esc; không chỉ test `enter(classroom)`.

### M2 — medium: toast hộ chiếu che trò dòng thời gian trên điện thoại ngang

**Vị trí:** `css/interior.css:7` (`body.interiorInside #toast` có z-index 10001), `js/nq/timeline/ui.js:229` (modal 1450), `js/nq/glue/install.js:170` (toast bước mới, 5200 ms); quy tắc modal ở `css/nq.css:23` chưa xử lý toast/timeline.

**Tái hiện:** đọc đủ năm kỷ vật, rồi ngay lập tức nói chuyện với thầy lịch sử và mở Dòng thời gian ở 932×430. Toast “Xong một bước: Xem năm kỷ vật…” còn tồn tại khi đồng hồ trò chơi bắt đầu. Ảnh `owner/plain_timeline_ngang.png` cho thấy nó phủ thẻ số 2 và vùng thẻ tiếp theo. Log `shot/rects` đo toast ở `(270,254)`, cỡ `391,98×96`, z-index **10001**, và `elementFromPoint` tại tâm trả về chính toast; modal z-index **1450**. Vì vậy đây vừa là che chữ vừa là vùng bắt thao tác, không chỉ hiệu ứng ảnh chụp.

**Tác động:** mất vài giây đọc/sắp thẻ trong lượt một phút; hàng Xong/Đóng vẫn có vùng bấm được và toast tự hết. Không phải trap vĩnh viễn. Đây là tương tác mới giữa toast hộ chiếu NQA12 (`7a5984cbe`) với tầng toast nội thất có sẵn; test layout riêng của timeline không dựng đồng thời toast thật.

**Sửa tối thiểu đề xuất:** quy tắc NQ riêng cho toast nằm dưới modal đang mở, hoặc hoãn toast bước mới đến khi modal đóng. Bổ sung case tích hợp “exhibit thứ năm → mở timeline ngay”, kiểm hit-test của từng thẻ cùng footer ở 932×430.

### L1 — low: tắt NQ vẫn nạp module khuôn viên và lịch lễ

**Vị trí:** `js/demo_feedback.js:6–8`, hotfix `911d08d2b`; kiểm tra tương ứng ở `tests/nq/nq14rfu.test.mjs:42` và `tests/nq/nqname_identity.test.mjs:181`.

**Tái hiện:** dựng đồ thị import khởi động với NQ OFF. Ngoài `js/nq/flag.js`, graph giờ chứa `js/nq/site.js` và `js/nq/shared/ceremony.js`, kèm JSON lịch lễ. Hai test đều PASS trên `9e86c4f06`, FAIL trên HEAD ở cả plain và preload. Đây là **REGRESSION** của hợp đồng OFF, không phải hash pin lỗi thời. Ba nguồn thêm vào đồ thị static khoảng 18,5 KB trước minify; đây không phải ước lượng byte mạng tăng ròng. Runner native còn cho thấy control đã tải động ceremony/JSON khi OFF; HEAD tải thêm `site.js`. Chưa có bằng chứng gây crash hoặc ảnh hưởng đáng kể khi NQ đang bật cho sự kiện.

**Sửa tối thiểu đề xuất:** nạp helper hoãn khảo sát NQ bằng dynamic import sau kiểm tra `nqEnabled`; giữ survey chạy bình thường khi flag OFF. Không nới assertion để hợp thức hóa import ngoài flag.

### L2 — low: đổi sang tiếng Anh nhưng dòng đồng hồ lễ còn tiếng Việt đến nhịp phút sau

**Vị trí:** `js/nq/glue/install.js:149–152`, `:239–240`; `js/nq/glue/view.js:58–59`, `:80`.

**Tái hiện Safari:** ở sân trong pha show, đổi ngôn ngữ qua `setLang('en')`. Sau 1,3 giây, chip đã hiện “More / Choose a visitor role / Your activities”, nhưng dòng clock vẫn là “Lễ tri ân đang diễn ra · Văn nghệ”. Log `clock_language_probe` ghi cả trước/sau. `syncClock()` chỉ được gọi khi phút hoặc phase đổi, không dùng ngôn ngữ làm khoá; có thể giữ sai ngôn ngữ gần 60 giây.

**Sửa tối thiểu đề xuất:** thêm locale vào điều kiện invalidation của clock, hoặc gọi `syncClock()` khi locale đổi. Không cần tăng tần suất vẽ chalk mỗi frame. Nguồn mới: clock `2852325f9` tương tác với cập nhật chip theo locale `2397831bc`.

### L3 — low: hướng dẫn người mới phủ phần đầu thẻ kỷ niệm

**Vị trí:** `css/nq.css:25`, `:105`; tầng coach ở `css/coach.css:1`, vị trí cảm ứng ở `css/lean-hud.css:94`.

**Tái hiện:** với hướng dẫn người mới còn mở, hoàn tất hộ chiếu rồi mở thẻ kỷ niệm ở 430×932. Ảnh Safari `owner/sharp_keepsake_doc.png` cho thấy “Chạy một đoạn ngắn tới chỗ thoáng.” phủ phần tiêu đề bên trong ảnh thẻ. Coach có z-index 10020, thẻ mới chỉ 1500; selector ẩn coach của NQ chưa bao gồm `[data-nq-keepsake]`. Không che nút Tải/Đóng; PNG xuất ra không có lớp hướng dẫn này.

**Sửa tối thiểu đề xuất:** thêm keepsake đang mở vào điều kiện ẩn coach của NQ, tương tự các reader đã có. Không cần nâng mọi modal lên trên toàn bộ HUD.

## Các điểm ưu tiên đã kiểm tra

- Hoãn khảo sát: 62 case trong `nqpolish1_feedback.test.mjs` đạt ở cả hai mode; gồm mọi phase của cả năm phiên 07:30, 12:00, 17:30, 19:30, 21:00, các lớp UI hoạt động, UI ẩn, rời khuôn viên và hết lễ. Không thấy trạng thái hoãn vĩnh viễn trong các case đó. Safari chạy `server=off`, vì vậy không dùng tour này để tuyên bố đã thử khảo sát mạng thật.
- Class photo: timeout chờ Start, full/closed/host-left và consent/late capture được các test NQ kiểm tra; tour Safari kiểm phần solo và đi xa tự đóng. Chưa kiểm phiên ảnh nhiều người với máy chủ thật.
- Ghép glue/view/interactions/controller: đọc thứ tự đăng ký/huỷ listener, các đường close/leave/dispose, toast và modal; phát hiện M1 ở đường đổi cell. Không thấy blocker đã xác nhận trong các đường đóng thẻ hoạt động, timeline và keepsake đã thử.
- Camera/cửa: kiểm phép giữ pose qua đổi cell và rời phòng ở hai cao độ 2,08/6,13 m; tour đi hiên D8 hai tầng, vào L1/L2 bằng bước đi, rời phòng và thử camera xa 45 m. Không suy rộng sang mọi góc nhìn của toàn bản đồ.
- Map2: đọc thay đổi `placeFresh` và callers của Chỉ đường; lỗi dùng địa điểm cũ của NQVERIFY1 đã được xử lý ở `03c86e16b`.
- Bộ nhớ/nhân vật: soát sharp opt-in iOS, blob shadow, remote sole/skinning, dispose/evict, và các test tham chiếu. Tour có NPC sân trường nhưng `server=off`; không phải nghiệm thu đám đông avatar mạng hoặc tải đồng thời ngày 20/11.

## Soát lời Việt và cặp tiếng Anh

Đã đối chiếu toàn bộ **62 cặp VI/EN thêm hoặc sửa** trong delta `content/nq/*.json`; không thiếu bản tiếng Anh. Danh sách đầy đủ ở `evidence/content_copy_review.json`. Không thấy lỗi dấu nghiêm trọng hoặc lời thiếu tôn trọng bối cảnh trường học. Các đề xuất mức **low**, chưa chỉnh content:

| File:key (dòng) | Hiện tại | Đề xuất tối thiểu |
|---|---|---|
| `content/nq/integration.json:flowerClaimed` (57) | “một thầy cô” | “một thầy hoặc cô” |
| `content/nq/integration.json:flowerHolding` (61) | “một thầy cô” | “một thầy hoặc cô” |
| `content/nq/roles.json:activities.flowers.hint` (85) | “một thầy cô” | “một thầy hoặc cô” |
| `content/nq/keepsake.json:person` (4) | `{name} · Khóa {khoa}` / `Class of {khoa}` | `{name} · Niên khóa {khoa}` / `Cohort {khoa}`, vì giá trị là một khoảng năm, cùng thuật ngữ với picker |
| `content/nq/classphoto.json:labels.startWait` (27) | “Vừa chụp xong…” / “Just finished a photo…” | “Bạn vừa mở một lượt chụp — chờ {n} giây rồi mở lượt mới nhé.” / “You recently started a photo session — wait {n} s before starting another.” |

Dòng `startWait` hiện cũng xuất hiện sau Start rồi huỷ trước khi chụp: `session.js:75` ghi mốc khi Start thành công, không đợi capture. “Kỷ niệm chương” là phần thưởng; “thẻ kỷ niệm” là ảnh chứa phần thưởng để lưu, nên hai thuật ngữ này có thể cùng tồn tại nếu giữ phân biệt đó.

## Regression mới trong E/, không sửa test repo

`E/review_regressions.test.mjs` tự nạp register ở câu đầu, rồi import động. Ba case: rời lớp sau đổi cell vẫn về đúng cửa/tầng ở 2,08 m và 6,13 m; Esc của modal không đồng thời thoát phòng, sau đóng modal thì Esc thoát được. HEAD đạt **3/3 plain, 3/3 preload**; control `9e86c4f06` trượt **3/3 ở mỗi mode**, đúng các hành vi đã được hotfix thay đổi.

**Giới hạn logic của yêu cầu “fails-on-base”:** pinned base `327caf873` chính là HEAD và nhiệm vụ cấm sửa product/test. Do đó không thể trung thực tạo cùng một kiểm tra vừa FAIL trên pinned commit vừa PASS trên HEAD. Negative control nêu trên là release-2 `9e86c4f06`, không tráo nó thành pinned base. Không có sửa mã nhằm làm test đổi kết quả.

## Test oracles updated

Không có. Mọi assertion cũ được giữ nguyên; các pin-stale được phân loại trong bảng test, không sửa để làm xanh.

## Ngoài WRITE_SET (cần thiết)

Không sửa file sản phẩm hoặc test nào. Chỉ có báo cáo được yêu cầu trong `docs/`; scratch/evidence ở `E/` và kết quả ở job output. Không có incidental edit.

## Kết quả test và đối chứng

Chạy **311 file × 2 mode = 622 lượt file**, gồm **88 file dưới `tests/nq/`** (kể cả fixture có test). Mode plain là `node --test <file>`; mode preload là `node --import ./tests/net/register.mjs --test <file>`. Ma trận này không phải full suite. Danh sách và lý do chọn: `evidence/test_files.json`, `test_reasons.json`; fixture bổ sung ghi trong `fixture_plain.log` / `fixture_import.log`.

| Mode | PASS | FAIL |
|---|---:|---:|
| Plain | 254 | 57 |
| Preload | 303 | 8 |

Trong riêng NQ: **85/88 file đạt ở cả hai mode**; ba file đỏ là `nq14rfu`, `nqname_identity`, `nqoe_cert`. Hai file đầu là regression L1; file cuối là pin cũ có trên control. Không sửa assertion để đổi màu kết quả.

Sau selector cuối, bổ sung `tests/nqo/nqoc_build.test.mjs` vì công cụ của nó đọc gián tiếp `js/n1_character.js`; file này được chạy thêm cả hai mode trên HEAD/control. Mọi lượt đỏ đều được chạy lại đúng mode trên **một** control detached `9e86c4f06`, tuần tự từng lượt. Các test browser hiện hữu được chạy headless theo yêu cầu, gồm gate/render và layout; test DOM dùng `--disable-gpu` không được tính là bằng chứng GPU. Riêng Safari và native renderer dùng GPU thật qua `tools/qa/gpulock.mjs`. Hai lượt `build_pages` ban đầu hết 240 s được chạy lại với timeout 1200 s; không tính timeout ban đầu thành defect sản phẩm. Log ban đầu vẫn được giữ bằng hậu tố `.initial.log`.

Phân loại file: 254 PASS, 1 pin-stale, 51 base-env, 2 REGRESSION, 2 pin-stale (base), 1 REGRESSION (tooling). `base-env` nghĩa là cùng lỗi trên release 2 tại Mac này; không tự quy thành regression chỉ vì Node plain thiếu loader. Bảng sau liệt kê **toàn bộ file có lượt đỏ**; dấu `—` ở control là mode HEAD đã xanh nên không cần chạy lại control.

| File | HEAD plain / preload | Control plain / preload | Phân loại | Bằng chứng / pin |
|---|---|---|---|---|
| `tests/entry1_name_layout.test.mjs` | FAIL / FAIL | PASS / PASS | pin-stale | `:91` chờ CAPTCHA ngay; hotfix `28a1b96ad` cố ý nạp lười cho TIER≤1 (`entry_v2.js:141–142`, `entry_v2_machine.js:31–53`). Test mới phone-D đạt. |
| `tests/gfx_gbfxa_late.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/gfx_x0dfu_off.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/gfx_xb10ardy_street.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/gfx_xb2c_runtime.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/gfx_xb4b_contact.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/gfx_xb4d_contract.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/gfx_xb5b8_contract.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/gfx_xb5b8ffu.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/gfx_xb5bpln_injection.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/gfx_xb7_hooks.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/lean_hud_pc_tablet.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/avatar_update_ranges.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/emote_anim.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/fixride.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/gamehooks.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/helmet_remote_relb.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/helmet_state_relb.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/helmets_n1.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/n1_preload.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/n1_remote.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/n1_rig.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/nametags.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/nqod1_standin.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/preship_fix-input.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/remote_avatars.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/remote_feel.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/remote_look.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/remote_pose.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/roleplay_wardrobe.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/story3_schedule.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/touchmath.test.mjs` | FAIL / PASS | FAIL / — | base-env | Plain `:137` → `device.js:14`: window chưa được shim; preload xanh trên HEAD. |
| `tests/net/ui3_touch.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/net/vehicles_feel.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/nq/nq14rfu.test.mjs` | FAIL / FAIL | PASS / PASS | REGRESSION | `:42` OFF graph; L1 / `911d08d2b`. |
| `tests/nq/nqname_identity.test.mjs` | FAIL / FAIL | PASS / PASS | REGRESSION | `:181` OFF graph; L1 / `911d08d2b`. |
| `tests/nq/nqoe_cert.test.mjs` | FAIL / FAIL | FAIL / FAIL | pin-stale (base) | `:124`, `CERTIFIED_ROWS:33` ghim `assets/n2/nq_hs_female.glb` SHA-256 `15d0c407…`; thực tế `93a262d0…`. Asset NQTAGPLAINB `76247b71`, `js/assets.js:47` được repin bởi release-2 `9e86c4f06`. |
| `tests/nqo/nqoc_build.test.mjs` | FAIL / FAIL | PASS / PASS | REGRESSION (tooling) | `:236` → `tools/char/nqo/runtime_motion.mjs:16–18` trích alignSoles nhưng thiếu biến `remoteSoleMatrices` mới từ `01bbc2aad`. HEAD đỏ/base xanh ở cả hai mode; lỗi công cụ QA, không phải nhánh runtime game. |
| `tests/pages/build_pages.test.mjs` | FAIL / FAIL | FAIL / FAIL | pin-stale (base) | `:263` CDE ledger ghim 42648 byte / `a908…`, asset `D_portrait_man_ga.webp` thực tế 10650 byte. Asset đổi ở `530e31c67` trước release 2, ledger chưa theo; không phải hotfix hôm nay. |
| `tests/v2/g15c_runtime.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/v2/g1_clock.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/v2/g3a_props.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/v2/g3b_props.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/v2/g3d_mount.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/v2/g3e_mount.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/v2/g4b_isolation.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/v2/g4c_isolation.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/v2/g5b_integration.test.mjs` | FAIL / FAIL | FAIL / FAIL | base-env | Plain thiếu `three`; preload `:166` pin số thực lệch khoảng 10⁻¹⁷, cùng giá trị lệch trên control. |
| `tests/v2/g5d_acceptance.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/v2/g5f_isolation.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/v2/i1e_activation.test.mjs` | FAIL / FAIL | FAIL / FAIL | base-env | `:153` gọi cleanup Linux `/proc` qua `i1_boot_smoke.mjs:284`; ENOENT trên cả hai commit/mode. |
| `tests/v2/i1h_constructors.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/v2/nx03_port_material.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/v2/nx181_unlock_notice.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/v2/nx18_port_consumers.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/v2/nx25_transport_ports.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |
| `tests/v2/nx272_story_view_lifetime.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader/shim `three` hoặc DOM; cùng lỗi trên control, preload HEAD xanh. |

**Regression công cụ, tách khỏi danh sách lỗi người chơi:** `tests/nqo/nqoc_build.test.mjs:236` gọi `tools/char/nqo/runtime_motion.mjs:16–18`, nơi `new Function` chỉ chép thân `alignSoles`. Sau hotfix `01bbc2aad`, thân hàm dùng thêm `remoteSoleMatrices` nhưng preamble QA chưa khai báo, nên ném ReferenceError. Trong game, `makeN1Player` đã khai báo biến ở `js/n1_character.js:477`; test `nqcrowd1_remote_rig_cost` đạt **4/4 ở cả hai mode**, gồm 20/40 rig và so đế chân remote với oracle local. Sửa tối thiểu đề xuất cho audit local là khai báo `remoteSoleMatrices=null` trong preamble trích hàm (hoặc dùng factory chung có truyền đủ closure). Không sửa assertion hay product trong nhiệm vụ này.

Các fixture I1e đã báo lỗi `/proc` trước khi dọn được cây con. Chỉ các PID fixture do chính lượt này tạo mới được SIGTERM sau khi xác minh lại chuỗi cha về runner của lượt này và cwd thuộc worktree/job output; chứng cứ ở `i1e_manual_cleanup.json`. Không gửi tín hiệu tới WebKit, tiến trình job khác, hay theo tên/port/SHA.

### Selector bắt buộc

Đã chạy với timeout **5400 s**:

```text
timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 327caf873397f7252f59c6659816b099befb2479 --run
TEST_SELECT_INFO base=327caf873397f7252f59c6659816b099befb2479 changed=0 selected=0/2104 full=no graph_ms=1493 parsed=5851 reparsed=5851
TEST_SELECT_SERIAL mặc định trong mã (1 mẫu serialOnly)
TEST_SELECT pass=0 fail=0 files=0 ms=0
```

Đây là lượt đầu trước khi tạo báo cáo: pinned base bằng HEAD sản phẩm nên selector chọn 0 file; ma trận thủ công ở trên bổ sung đúng phạm vi nhiệm vụ. Sau khi thêm báo cáo, đã chạy lại cùng lệnh/timeout. Lần cuối chỉ thay `docs/NQVERIFY2_REPORT.md`, selector chọn 62 file, bỏ 1 file theo quarantine Darwin; không chọn FULL.

```text
TEST_SELECT_INFO base=327caf873397f7252f59c6659816b099befb2479 changed=1 selected=62/2104 full=no graph_ms=1506 parsed=5851 reparsed=5851
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
TEST_SELECT_FAILED tests/nqo/nqoc_build.test.mjs
TEST_SELECT_FAILED tests/pages/build_pages.test.mjs
TEST_SELECT pass=877 fail=2 files=61 ms=396613 skip=8
```

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine `/proc` của Mac: base/env, CI Linux chạy lại. `pass/fail` trong dòng selector là số case, khác số lượt file của ma trận 622 ở trên. Không chạy full suite; không cần `SELECTOR_FULL_SKIPPED`.

| Test đỏ trong selector cuối | Đối chứng | Phân loại |
|---|---|---|
| `tests/nqo/nqoc_build.test.mjs` | HEAD FAIL plain/preload; 9e86c4f06 PASS cả hai. new Function thiếu remoteSoleMatrices sau 01bbc2aad; game có đủ closure. | REGRESSION (tooling) |
| `tests/pages/build_pages.test.mjs` | Cùng assertion :263, D_portrait_man_ga.webp 10650 ≠ 42648, trên HEAD và 9e86c4f06 ở cả hai mode. | pin-stale (base) |


## Safari thật: hai lượt mặc định và sharp=1

Dựng dist từ đúng `327caf873`, 4.594 file / 1368,8 MB, bằng dry-run trong worktree. Lệnh đặt `HPW_NO_DEPLOY=1 HPW_WRANGLER=false` cùng `node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist`. Phần dựng dist hoàn tất; toàn lệnh trả mã **2** ở bước kiểm `whoami` vì Wrangler được thay bằng `false` để không đọc auth hoặc gọi dịch vụ. Không có deploy; hai lượt Safari đều phục vụ chính dist này qua HTTP loopback cổng tự cấp. Log: `evidence/build.log`.

Safari **27.2**, WebGL báo **Apple GPU**. Runner và server gắn với shell, chạy tuần tự dưới GPU lease; không dùng SwiftShader/D3D11. Dùng cách inject log và lấy footprint của WEBKITMEM, với WebDriver để điều khiển cửa sổ của lượt này. Khung game lần lượt **932×430** và **430×932**; URL có `qa=1&quality=lite&qaTier=1&server=off`. Khởi đầu ở `nq2011date=2026-11-20T07:35&nq2011ceremony=flag`, sau đó tải lại pha `show` lúc 07:42. Lượt thứ hai thêm `sharp=1`.

Để đi vào nhánh iOS của repo trên Mac, harness đặt `navigator.maxTouchPoints=5`, DPR báo cho game bằng 3, `input.isTouch=true`; UA vẫn là Safari Mac, DPR màn hình thật là 1. Renderer mặc định báo `on=false, reason=ios-opt-in`, pixel ratio **1**, antialias false; với sharp báo `on=true, reason=url-on`, pixel ratio **1,5**, antialias true. **Mac Safari là proxy cho iOS**, chưa đo iPhone, giới hạn jetsam, bàn phím hệ điều hành, thao tác đa chạm hay press-and-hold thật. Media query pointer vẫn theo máy Mac.

Trước cặp chính có ba lượt hiệu chỉnh harness bị dừng ở khoảng 300 / 160 / 300 s: hai lượt gặp timeout mặc định 300 s của wrapper GPU trên Mac, một lượt dừng để sửa cách đóng picker vai. Chúng không dùng trong bảng A/B và không được chọn theo mức bộ nhớ thấp; raw log/CSV được giữ dưới `webkit_pilot`, `webkit_harness2`, `webkit_limit300`. Hai lượt chính đã dùng timeout lease 1200 s.

Hai lượt dùng cùng script đóng băng, SHA-256 `95158d28e4c4b17b4b8b196beb882c4840b42f4aa11060b91efff762403526bd`. Teleport QA dùng để đặt đầu mỗi chặng; di chuyển qua cổng, sân, hiên và ngưỡng cửa dùng input đi bộ của game. Tương tác trong phòng dùng QA walkTo/act gọi các handler sản phẩm. Phần hoạt động chiếm khoảng bốn phút đầu; phần sau giữ sân trường ban đêm để quan sát bộ nhớ ổn định. Các probe Esc/locale/zoom được chạy thêm sau mốc tour và không đưa vào thống kê 8 phút.

| Thao tác | Mặc định | sharp=1 |
|---|---|---|
| Chào cờ bằng nút Đứng nghiêm; vỗ tay pha show | Đạt | Đạt |
| Mở/đóng hoạt động ở ngang và dọc | Đạt | Đạt |
| Đi hiên D8 hai tầng, mỗi tầng hai chiều | Đạt | Đạt |
| Bước qua L2 và L1, đổi cell rồi rời về đúng tầng/cửa | Đạt, không dùng prompt fallback | Đạt, không dùng prompt fallback |
| Timeline mở qua thầy Sử; xem tư liệu rồi tiếp tục | Giữ nguyên bốn thẻ và thứ tự | Giữ nguyên bốn thẻ và thứ tự |
| Ảnh lớp solo và thẻ kỷ niệm | Có hai PNG gốc | Có hai PNG gốc |
| Hộ chiếu hoàn tất | 7/7 | 7/7 |
| Đóng hoạt động rồi nhấn W trong 1,5 s | Di chuyển 3,390 m | Di chuyển 3,432 m |
| Lỗi JS / promise / console.error | 0 | 0 |

Pose rời phòng mặc định: **L2 `(-218,900; 6,13; 306,776)`**, **L1 `(-264,417; 2,08; 260,102)`** (x;y;z), cùng cửa đã dùng để vào. Ảnh 45 m xác nhận guard kéo camera vào khoảng nhìn được tại điểm hiên đã thử; không phải chứng minh mọi góc toàn khuôn viên. Auto-close ảnh lớp trong cặp A/B được kích bằng dịch vị trí QA ra xa 15 m; probe đi bộ thật bổ sung được ghi riêng dưới đây.

PNG lớp là 1600×900; PNG thẻ là 1080×1350. Harness lấy blob thật do game tạo về evidence và chặn tải ra Downloads; đây là nghiệm thu render/export PNG, chưa nghiệm thu hộp Save hoặc Photos của iOS. Cảnh báo `THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed.` có trong log, không có exception tương ứng.

### Chuỗi footprint

Cứ 10 s lấy `proc_pid_rusage` và chạy `footprint -p <PID> --noCategories` (không sudo); giữ raw log cùng CSV tất cả PID. Để so cùng cách với WEBKITMEM/NQVERIFY1, mỗi mẫu lấy WebContent lớn nhất và GPU lớn nhất, rồi cộng **trong cùng mẫu**. GPU là tiến trình Safari dùng chung, không quy toàn bộ về một iframe. Không dùng đỉnh lifetime của process tái sử dụng làm đỉnh riêng của lượt. “Ổn định” ở bảng là trung bình 60 s cuối; dốc hồi quy tuyến tính, không phải bằng chứng tuyệt đối không leak.

| Chỉ số | Mặc định | sharp=1 |
|---|---:|---:|
| Thời lượng tour (s) | 483,1 | 483,9 |
| Số mẫu tới tour_complete | 49 | 49 |
| Đỉnh WebContent | 1.593,6 | 1.768,3 |
| Đỉnh GPU | 976,9 | 1.014,9 |
| Đỉnh tổng cùng mẫu | 2.570,5 | 2.783,2 |
| WebContent ổn định | 1.268,6 | 1.338,4 |
| GPU ổn định | 805,3 | 882,6 |
| Tổng ổn định | 2.073,8 | 2.221,0 |
| Dốc WebContent 60 s cuối | -2,1 | -10,1 |
| Dốc GPU 60 s cuối | -11,9 | 0,8 |
| Dốc tổng 60 s cuối | -14,0 | -9,2 |
| Dốc tổng từ giây 90 | -9,8 | -2,6 |

Trong cặp chạy này, sharp cao hơn **212,7 MiB ở đỉnh tổng** và **147,2 MiB ở tổng ổn định**; phần ổn định tăng 69,8 MiB WebContent + 77,3 MiB GPU. Không thấy xu hướng tổng tăng liên tục ở cuối hai lượt. Mỗi cấu hình chỉ chạy một lượt chính thức và thứ tự cố định mặc định → sharp, nên không kết luận đây là mức tăng nhân quả chính xác cho mọi máy; cache, thời điểm GC và GPU dùng chung đều có ảnh hưởng.

### So với số lịch sử

| Lượt lưu trước | Đỉnh WebContent | Đỉnh GPU | Đỉnh tổng cùng mẫu | Tổng ổn định / cuối lượt được ghi |
|---|---:|---:|---:|---:|
| WEBKITMEM release 2, `r2_t1` | 3496 | 1010 | 4497 | 3312 cuối lượt |
| WEBKITMEM release 2, `r2_t1b` | 2488 | 1042 | 3518 | 2269 cuối lượt |
| NQVERIFY1 lượt chính | 1879,6 | 988,1 | 2867,7 | 2322,0 trung bình 60 s cuối |
| NQVERIFY2 mặc định | 1593,6 | 976,9 | 2570,5 | 2073,8 trung bình 60 s cuối |
| NQVERIFY2 sharp=1 | 1768,3 | 1014,9 | 2783,2 | 2221,0 trung bình 60 s cuối |

Nguồn đọc tại `jobs-out/WEBKITMEM/analysis.md` và `jobs-out/NQVERIFY1/NQVERIFY1_REPORT.md`. NQVERIFY1 lượt chính 278,58 s, khung 800×600 DPR1; không có cùng override iOS hay đủ hoạt động mới. NQVERIFY1 ghi thêm đỉnh lifetime 2411,5 MiB (WebContent) và 1041,4 MiB (GPU), không trộn với đỉnh lấy mẫu. WEBKITMEM cũng có GC/cache và tuyến khác. Vì vậy số NQVERIFY2 thấp hơn trong các lượt này chỉ là đối chiếu mô tả, **không tuyên bố hotfix giảm bộ nhớ theo phần trăm**, cũng không xác nhận an toàn bộ nhớ trên iPhone.

## Kiểm tra bổ sung và kết thúc

Runner acceptance thủ công `tests/nq/nq13_native_smoke.mjs` (không thuộc bộ `*.test.mjs`) cũng được chạy plain/preload, GPU thật headless, sau cặp Safari. Helper `nqfix1f_host.mjs` và module fixture là thư viện được các test import, không có case độc lập.

| Native runner | Mode | Exit | Giây |
|---|---|---:|---:|
| head | plain | 1 | 89.64 |
| base | plain | 1 | 98.5 |
| head | import | 1 | 89.8 |
| base | import | 1 | 98.19 |

Phân loại theo từng nhánh của native runner: **ON TIER1/TIER3** hết 30 s chờ indoor renders, kèm 404 asset từ server nguồn thô, giống nhau trên HEAD/control → **base-env/harness**. **OFF TIER1/TIER3**: control đã có ceremony/JSON ngoài flag nên assertion :100 cũng đỏ; HEAD có thêm `site.js`, khớp regression L1. Không quy toàn bộ native OFF thành lỗi mới. Dist đã dựng dùng ở Safari có các asset được đóng gói và các phòng thực tế render được.

Chi tiết renderer, từng TIER/flag và lỗi ở `evidence/nq13_native_*/boot.json`; không gộp các lượt acceptance này vào 622 lượt file của bảng Node.

Probe Safari bổ sung đi bộ thật từ điểm ảnh lớp ra sân: khoảng cách tới anchor **3.329 → 38.602 m**; panel ban đầu mở `True`, sau đi xa và đợi 2,5 s hidden `True`. Không teleport giữa hai mốc. Sau panel đóng, phím W di chuyển thêm **4.500 m**. Log và ảnh riêng `webkit_walkprobe`; không đưa vào so sánh A/B bộ nhớ.

Không truy cập game production, Docker, dữ liệu/secrets production, auth homes; không push/deploy/release. Chỉ dùng loopback cổng tự cấp. Cửa sổ Safari/WebDriver và HTTP server do lượt này tạo được đóng theo lifecycle của runner; không kill tiến trình Safari/WebKit dùng chung. Đã dọn control detached, thư mục test tạm riêng NQVERIFY2 và dist dùng thử sau khi chốt evidence. Cả 12 cổng HTTP/WebDriver đã ghi của các lượt harness đều không còn nhận kết nối; xem `loopback_cleanup.json` và `cleanup.json`. Manifest dựng và version vẫn được giữ trong gói bằng chứng. Báo cáo `docs/NQVERIFY2_REPORT.md`, `E/NQVERIFY2_REPORT.md` và bản trong job output giống nhau; `E/` không được commit.

Phạm vi còn chưa chứng minh: iPhone vật lý, crowd mạng thực, phiên ảnh nhiều người, lưu vào Photos/iOS, tải đồng thời của cả buổi lễ. Không phát hiện blocker trong đường chơi solo và các case kiểm tra đã nêu; hai medium cùng các low còn mở, không được trình bày như đã sửa.

STATUS: GO
