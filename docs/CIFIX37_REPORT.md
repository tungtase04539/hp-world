CIFIX37 — sửa bootstrap oracle shop-world của NYFa; còn chặn native uWS

Base hiện tại: `af53c07af2928024d9db5c697591bc6ccff23f42`. Cây làm việc sạch trước sửa. Đã đọc primer trước mọi kiểm tra khác, đặc tả NYFa và diff/log CI được cấp; không tìm hoặc dựng lại các tổ tiên noibo. Bằng chứng ngoài repo: `/work/evidence/CIFIX37/`.

Chạy đúng lệnh CI trên base hiện tại tái hiện **6 test: 2 đạt / 4 hỏng / 0 skip**, exit 1; không có tệp nào trong danh sách đã xanh. Sau sửa, nguyên lệnh đạt **3 / hỏng 3 / skip 0**, exit 1. Phần hình học xanh; ba ca boot vẫn bị native uWS không tương thích chặn trước feature. Đây là kết quả chưa đủ nghiệm thu, không có tuyên bố readiness.

Nguyên nhân được đối chiếu với `culprit.diff`:

1. NYFa thêm `server/test/nx151_shop_world.test.js`; ca geometry import `tests/v2/fixtures/nx27/real_roads.mjs`, oracle import tĩnh `js/bridges.js`. Module browser đó dùng bare imports `three` và `three/addons/utils/BufferGeometryUtils.js`. `index.html:246` ánh xạ chúng tới `lib/three.module.js` và `lib/jsm/`, nhưng lệnh Node độc lập của A2/CI không có import map hay `tests/net/register.mjs`. Trước sửa lỗi là `ERR_MODULE_NOT_FOUND: Cannot find package 'three' imported from .../js/bridges.js`, chưa tới bất kỳ assertion geometry nào. Hook trong `server/src/game/v2/shop_world.js:30` chỉ có hiệu lực trong lần `require` đồng bộ khi production lazy-build, không bao phủ import oracle này. Probe production trên base vẫn trả `sidewalk(-6,57.5) === true`, net/delegate từ 0/0 thành 1/1, `validData:true`; không có bằng chứng runtime geometry sai.

   Sửa tại `server/test/nx151_shop_world.test.js:7` và `:297`: đăng ký hook Node 24 hẹp theo parent URL bridges/BufferGeometryUtils, ánh xạ đúng hai specifier tới thư viện đã phát hành trong repo. Import nguyên oracle rồi luôn deregister trong `finally`, trước mọi assertion. Không có world/device stub, module giả, source extraction thay oracle hoặc phụ thuộc mới. Các phép so với world, 793 mẫu spatial, 586 door exclusions, lazy build, stall lookup và dispose đều chạy thật và đạt.

2. Ba ca normal boot (HTTP/replay, missing/malformed catalog, discovery/disabled/stop) đều cấu hình `TRANSPORT:'uws'` tại `server/test/nx151_shop_world.test.js:52`. Test mới được nghiệm thu trên Mac native rồi nhập CI Linux; native admission của môi trường đó không bảo đảm binary hp-box nạp được. Probe ở hộp: Node v24.21.0, Linux x64 ABI137, glibc 2.36, `loadUws() === null`; lỗi loader yêu cầu `GLIBC_2.38` từ `uws_linux_x64_137.node`. `native-geometry.json` và `before.tap` giữ nguyên lỗi, không suy nó là hồi quy của thuật toán shop hoặc feature discovery. Cả trước và sau đều thất bại tại `server/src/net/transport.js:84` trước hành vi cần kiểm.

   Đặc tả gốc `/work/attach/CIFIX37-in/orig_spec.md:67` ghi: **“Worktree loadUws must load; mismatch/failure => NO-GO, never skip.”** Mục 5, dòng 45, yêu cầu **“real HTTP”**, **“distinct real guest/WS actors”**, **“no fabricated holders/offers/provider results.”** Đổi sang ws, giả health/native, skip test hoặc nới kiểm lỗi catalog sẽ trái yêu cầu được duyệt. Hộp cấm cài gói/sửa/vendor phụ thuộc; công việc không cho đổi image/CI và không có binary native tương thích được cấp. Cần runner hoặc dependency native tương thích để kiểm lại ba ca này; không có sửa production hợp lệ nào trong phạm vi hiện tại làm binary thiếu GLIBC nạp được.

Test được sửa và bằng chứng ngoại lệ test sai:

| Test | Căn cứ | Cũ → mới | Vì sao đúng |
| --- | --- | --- | --- |
| NX151 geometry | NYFa TASK 3, dòng 43: “Compare net behavior/construction to realRoads() in tests and record constructionSha256”; A2 dòng 76: lỗi phải do behavior, “not setup/timeout/skip/TODO”; `index.html:246` định nghĩa import map thật | Bootstrap import oracle không ánh xạ thư viện → cùng oracle với đúng hai alias từ import map | Lệnh A2 cũng chạy Node không loader như CI. Thiếu resolution là lỗi setup của test mới; hook cho phép oracle thật thực thi, không đổi bất kỳ kết quả được mong đợi nào. |

Không đổi giá trị kỳ vọng, timeout, ngưỡng, fixture, thứ tự test, transport, clock, skip/TODO hoặc assertion nào. `test-equivalence.json` kiểm máy: gỡ đúng import `registerHooks` và khối bootstrap mới sẽ khôi phục byte-for-byte test base, SHA-256 `8df6440f68a5dcff405a53512597f60c6c7309d577447d4d677eefa353cd3836`. Candidate: `99118b1ebfbe9eb799026d35ca58bc252433e728421188ed5450d895008cb4e3`. Các ca catalog/invalid catalog đã đạt được giữ nguyên. Production geometry, transport, catalog, oracle dùng chung, index, manifest và lock không đổi; hashes ở `identities-before.json` và `test-equivalence.json`.

Lệnh đã chạy từ gốc repo và kết quả:

| Lệnh | Trước | Sau | Bằng chứng |
| --- | --- | --- | --- |
| `cd server && node --test --test-concurrency=1 test/nx151_shop_world.test.js` | 2 đạt / 4 hỏng / 0 skip; exit 1 | 3 đạt / 3 hỏng / 0 skip; exit 1 | `before.tap`, `after.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx27_shop_geometry.test.mjs` | Production và tệp NX27 không đổi | 25 đạt / 0 hỏng / 0 skip; exit 0 | `nx27.tap` |

NX27 là kiểm tra bổ sung cùng khu vực/oracle; không thay thế bằng chứng Node độc lập ở hàng đầu. Không chạy full suite hoặc browser/GPU; không đổi runtime/render.

Selector liên quan được chạy đúng kế hoạch cuối, gồm cả KNOWLEDGE/báo cáo: `full=false`, chọn **35/1.421 tệp**, không bỏ tệp chọn nào. Lệnh:

```sh
node /work/attach/primer/test_select.mjs --base af53c07af2928024d9db5c697591bc6ccff23f42 --json --no-cache
node /work/attach/primer/test_select.mjs --base af53c07af2928024d9db5c697591bc6ccff23f42 --run --no-cache
```

Kế hoạch: `selection-final.json`; log đầy đủ: `test-select.log`, exit 1. Dòng nguyên văn:

```text
TEST_SELECT pass=532 fail=14 files=35 ms=853062 skip=11
```

| Nhóm selector | Đạt | Hỏng | Skip |
| --- | ---: | ---: | ---: |
| root/net | 58 | 0 | 1 |
| v2 | 187 | 0 | 0 |
| Pages | 48 | 0 | 4 |
| other | 209 | 5 | 6 |
| server | 30 | 9 | 0 |

NX151 trong selector vẫn 3 đạt/3 hỏng, đúng kết quả chạy riêng; không cộng lặp số này vào tổng. 11 skip là điều kiện có sẵn của các test không sửa: input asset/storage/deploy thiếu và các ca host Mac không áp dụng Linux; giữ nguyên lý do thô trong log, không coi chúng đã đạt.

Đối chiếu hai tệp hỏng bổ sung trong worktree tạm của **snapshot base hiện tại** `af53c07` (không dựng tổ tiên lịch sử). Cùng lệnh test, giữ dependency đã cấp bằng liên kết chỉ đọc dưới `server/node_modules`; không cài/copy/sửa dependency. Đã gỡ worktree sau đối chiếu.

| Lệnh từ worktree base | Trước sửa | Candidate trong selector | Nguyên nhân/bằng chứng |
| --- | --- | --- | --- |
| `cd server && node --test --test-concurrency=1 test/nx152_workers.test.js` | 9 đạt / 6 hỏng / 0 skip; exit 1 | 9 đạt / 6 hỏng / 0 skip | Cùng sáu tên lỗi `i1g_uws_unavailable`; `base-nx152.tap`, `nx152-comparison.json` |
| `node --test tests/qa/nx153_telemetry.test.mjs` | 12 đạt / 5 hỏng / 0 skip; exit 1 | 12 đạt / 5 hỏng / 0 skip | Cùng năm tên lỗi thiếu revision ghim `63f855fcbf65622f42e717c4e9eb816a7bc91f84`; `base-nx153.tap`, `nx153-comparison.json` |

Không có lỗi mới quan sát được trong selection. Không sửa hai tệp ngoài phạm vi để làm xanh lỗi có sẵn. `node --check server/test/nx151_shop_world.test.js` và `git diff --check` đều exit 0.

Kiến thức được thêm vào đầu `KNOWLEDGE.md` và nhật ký §10 cùng commit. Chỉ đổi bootstrap test, KNOWLEDGE và báo cáo này; không sửa asset/ASSETS_SHA, dependency/lock, tools/ai, CI hoặc cấu hình, không cài gói, không spawn tác tử, không push/deploy.

Commit sửa/bootstrap: `5c28442`; commit báo cáo cuối bổ sung kết quả selector và đối chiếu base. Kiểm bàn giao sau commit: `node /work/attach/primer/accept_check.mjs --tag CIFIX37`, log ở `accept-check.log`, JSON ở `accept-check.json`. Lượt sau commit đầu đã đạt `ACCEPT_SUMMARY ok=1 status=NO-GO fails=-`; đây chỉ là kiểm cấu trúc bàn giao cho NO-GO, không chứng nhận ba ca native chưa đạt. Bằng chứng thô đã được lưu dần trong lượt làm.

STATUS: NO-GO: còn 3 test boot native uWS hỏng vì binary cần GLIBC_2.38 nhưng hp-box có 2.36; cần môi trường native tương thích, giữ nguyên yêu cầu NYFa A0.
