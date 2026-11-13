# CIFIX61 — giới hạn source guard SEVb theo phạm vi tính năng

Base ghim: `cfee833d5261d0e15e25cacf0dffcdc14bd92ee0`.
Nhánh: `mac/CIFIX61`. Host: macOS arm64, Node v24.22.2, GPU=0.
Evidence (`E`): `/Users/macstudio/hp-world-work/jobs-out/CIFIX61`.

## Nguyên nhân và bằng chứng ngoại lệ sửa test sai

Lệnh CI chính xác trên base hiện tại vẫn đỏ: 15 đạt / 1 hỏng / 0 skip.
Ca duy nhất hỏng là `SEVb changed JavaScript adds no translated literal, watch
token or interval`; toàn bộ 15 ca hành vi shelter đã đạt. Lỗi khớp log đính kèm,
ở assertion cấm ký tự có dấu, không phải lỗi shelter hoặc môi trường Mac.

Test dùng `git diff 5a3d75c049b1d2fd84a0b33dcd1f362f6671fd99 -- js server/src`.
Đây là base lịch sử của SEVb, không phải base so sánh CIFIX61. Khi các tính năng
khác được merge, phép diff tích lũy cả thay đổi ngoài SEVb. Merge thủ phạm NX199
`5e0c23530463d7490cc2b8c14b653226dac7bb16` thêm bảy dòng có dấu, tất cả trong
`js/phone/rep.js`, ngoài 15 tệp production SEVb. Danh sách nguyên văn được lưu
ở `E/culprit-translated-lines.json` và khớp `culprit.diff` được cấp.

| Test cũ được sửa | Căn cứ đặc tả | Phạm vi cũ → mới | Vì sao kỳ vọng mới đúng |
| --- | --- | --- | --- |
| `SEVb changed JavaScript adds no translated literal, watch token or interval` | `orig_spec.md` NX199 TASK 5 yêu cầu “Vietnamese UI text with diacritics through the existing i18n pattern NX172 uses”; TASK 5 còn yêu cầu giải thích khi home zone chưa xác định. `docs/SEVb_REPORT.md` phần Gaps xác nhận SEVb không thêm UI strings. Caller census và commit `eb1d0897241bb0b04617cb255216d0fa097bd130` xác định đủ 15 tệp production SEVb. | Hai cây `js/`, `server/src/` → đúng 15 tệp SEVb, vẫn diff từ cùng base lịch sử. | Các chuỗi `Chủ một góc phố`, `Chưa xác định khu của nhà phố` và nhãn tiêu chí là UI NX199 bắt buộc. Quy tắc không thêm UI/timer của SEVb không thể cấm chúng trong tính năng khác. Giữ toàn bộ assertion, regex, token và điều kiện bất định. |

Không thay literal UI thành escape/không dấu, không bỏ tính năng NX199, không
skip, xóa test, giảm ngưỡng hoặc đổi bất kỳ kỳ vọng hành vi shelter nào.

## Thay đổi

- `tests/v2/sevb_shelter.test.mjs:294`: liệt kê đủ 15 đường dẫn production từ
  commit SEVb và chạy Git từ gốc repo. Phần trích dòng thêm, `BRAND_WATCH`, regex
  literal/interval và toàn bộ kiểm nguồn shelter giữ nguyên.
- `tests/v2/cifix61_sevb_scope.test.mjs:1`: regression mới tự nạp register đầu
  tệp. Git fixture riêng chạy nguyên callback của test cũ, chỉ ánh xạ base lịch
  sử sang commit fixture; không sao chép lại logic assertion. Ca chấp nhận UI
  NX199 đỏ trên guard ở base ghim với cùng lỗi Unicode. Ca còn lại kiểm đủ
  15 tệp × 3 vi phạm (literal có dấu, watch token, interval), cộng bốn lời gọi
  bất định `Date.now`, `Math.random`, `fetch`, `setTimeout` trong shelter.
  Fixture và mọi process con có timeout; fixture được xóa sau từng ca.
- `KNOWLEDGE.md:1`: ghi nguyên nhân, phạm vi guard và cách kiểm regression.
- `docs/CIFIX61_REPORT.md`: báo cáo; bản giống hệt tại `E/CIFIX61_REPORT.md`.

## Kiểm thử trước/sau

Các lệnh dưới chạy từ gốc worktree; mỗi lệnh có `timeout 300`.
P/F/S = đạt/hỏng/skip. Mỗi log có tệp `.exit` tương ứng trong E.

| Lệnh | Trước (base ghim) | Sau | Evidence |
| --- | --- | --- | --- |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/sevb_shelter.test.mjs` | Exit 1; 15/1/0 | Exit 0; 16/0/0 | `before-sevb.tap`, `after-sevb.tap` |
| `node --test tests/v2/cifix61_sevb_scope.test.mjs` | Exit 1; 2/1/0, lỗi thật ở UI NX199 ngoài phạm vi; không lỗi setup/timeout | Sau được kiểm trong lệnh plain bên dưới | `base-red-cifix61.tap` |
| `node --test --test-concurrency=1 tests/v2/sevb_shelter.test.mjs tests/v2/cifix61_sevb_scope.test.mjs` | Không chạy nhóm này trước sửa; từng tệp đã kiểm riêng như trên | Exit 0; 19/0/0 | `final-plain.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/cifix61_sevb_scope.test.mjs tests/v2/nx199_goc_pho.test.mjs` | Không sửa runtime hoặc test NX199 | Exit 0; 26/0/0 (3 regression mới + 23 NX199 hiện tại) | `final-registered.tap` |

49 đối chứng vi phạm đều bị từ chối; fixture sạch và fixture phục hồi đều đạt.
UI tiếng Việt và tiến độ NX199 vẫn đạt. Không cần GPU hoặc trình duyệt cho các
gate mới của CIFIX61.

## Selector và kiểm cuối

Hai lệnh selector trên tập bốn tệp cuối cùng:

```text
timeout 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base cfee833d5261d0e15e25cacf0dffcdc14bd92ee0 --json --no-cache
TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX61/tmp NX153_TEST_TMP=/Users/macstudio/hp-world-work/jobs-out/CIFIX61/nx153-tmp timeout 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base cfee833d5261d0e15e25cacf0dffcdc14bd92ee0 --run --no-cache --test-timeout 120000
```

JSON exit 0, chọn 47/1642 tệp, `full=false`; run exit 1, hoàn tất cả 47 tệp.
Không chạy full suite. Evidence: `E/selection-final.json/.log/.exit`,
`E/selector-run.log/.exit`, `E/TEST_SELECT.txt`. Dòng nguyên văn:

```text
TEST_SELECT pass=713 fail=16 files=47 ms=663912 skip=10
```

Đối chứng sáu tệp hỏng trên base ghim sạch: lưu bốn tệp candidate bên ngoài
repo, khôi phục byte base, xác minh `git status --short` rỗng, chạy riêng từng
tệp rồi khôi phục candidate trong `finally`. `E/base-env-restored.json` xác minh
đủ bốn hash phục hồi. Lệnh supervisor:
`CIFIX61_COMPARE_SHELL=$$ timeout 1800 python3 /Users/macstudio/hp-world-work/jobs-out/CIFIX61/compare_base.py` (exit 0).
Mỗi child dùng `node [--import ./tests/net/register.mjs] --test
--test-concurrency=1 --test-timeout=120000 --test-reporter=tap <file>`;
chỉ Pages chạy không có register. Timeout supervisor cho từng tệp là 290 s,
riêng Pages 600 s. Lệnh/exit/count đầy đủ trong `E/base-env-results.json` và
các `E/base-env-*.tap/.exit.json`.

| Tệp | Số ca hỏng candidate | Base P/F/S | Phân loại, thông báo chính |
| --- | ---: | --- | --- |
| `tests/fix2fu_watchdog.test.mjs` | 3 | 0/3/0 | base/env: `ENOENT ... scandir '/proc'` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | 2/4/0 | base/env: thiếu symbol Linux `prctl` |
| `tests/pages/build_pages.test.mjs` | 2 | 32/2/0 | base/env: lỗi `source-context` có sẵn ở `js/act3d/textures.js`, làm plan lỗi và dry-run dùng stub trả 1 thay vì 2 |
| `tests/v2/i1e_activation.test.mjs` | 1 | 10/1/0 | base/env: `ENOENT ... scandir '/proc'` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | 1/2/0 | base/env: NX75 supervisor yêu cầu Linux, `unsupported platform: darwin` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | 2/4/0 | base/env: cùng yêu cầu Linux; không tới startup migration 220 nên assertion chờ startup cũng hỏng |

Tất cả 16 tên ca hỏng và thông báo chính tái hiện trên base; sáu tệp test này
khớp byte base. `E/failure-classification.json` kiểm đủ từng tên, signature và
nguồn: 16 base/env, 0 lỗi mới. Hai lỗi Pages là lỗi nguồn có sẵn, không được
diễn giải thành lỗi `/proc` của Mac. Không sửa các test hoặc allowance này.

Lượt base đầu hoàn tất TAP 0/3/0 của watchdog, sau đó supervisor exit 1 khi
`lsof` không còn trả cwd của một process ngắn vừa thoát; `finally` phục hồi đủ
candidate. Giữ nguyên `E/base-comparison-first.log/.exit` và TAP đầy đủ, không
gán một child exit chưa thu được. Lượt hoàn tất dùng lại bằng chứng đó, chạy
năm tệp còn lại (đều exit 1) rồi kiểm đủ 16 lỗi. Chi tiết giới hạn thu exit của
watchdog có trong `E/base-env-results.json`.

Mười skip là điều kiện có sẵn: hai ca thiếu `R0_OV`/`R0_ATTACH`, tám ca thiếu
`python+Pillow`. Không có skip trong test mới hoặc test SEVb.
Selector đã chạy ca `E9 real-font atlas` qua Chromium headless và đạt; đây là
kiểm font được chọn sẵn, không phải chứng nhận GPU. Các gate mới đều Node-only.

`node --check` cả hai tệp test và `git diff --check` exit 0. Quét hai tệp bằng
`scanBrandText` hiện có exit 0, không có hit (`E/brands-changed.json/.exit`).
`E/scope-proof.json` xác nhận đủ 15 đường dẫn SEVb, không giao với năm đường dẫn
production NX199, giữ nguyên byte 15 test hành vi và toàn bộ assertion guard.
`E/runtime-unchanged.json` xác nhận runtime/content/assets/tools-ai không đổi.

## Fixture tiến trình trên host dùng chung

Các fixture watchdog và I1e có lỗi `/proc` để lại process/timer. Các process
được dọn có bằng chứng PID/start-time, chuỗi cha còn sống tới shell của chính
lượt chạy và cwd trong worktree trước từng signal; xem
`E/selector-watchdog-cleanup.json`, `E/selector-watchdog-worker-cleanup.json`,
`E/selector-i1e-cleanup.json`, `E/base-process-ownership.json` và
`E/base-process-ownership-final.json`. Mọi lỗi test ban đầu vẫn còn trong log.

Hai fixture interval của watchdog (PID 82519, khởi chạy 07:48:49; PID 78786,
khởi chạy 08:00:37, giờ host ngày 13/11) đã thành PPID 1 trước khi có thể dọn;
cả hai cwd là worktree CIFIX61. Chưa gửi signal tới hai PID này. Quy tắc MAC
trong yêu cầu buộc xác minh ancestry tới shell trước mỗi kill, nên việc dọn
chúng chờ câu trả lời ngoại lệ đã hỏi qua UI. `E/orphan-fixture-proof.json`
giữ chứng cứ; cần kiểm lại start-time/cwd trước mọi hành động được cho phép.
Kết quả GO dưới đây áp dụng bản sửa và test mới; việc dọn hai fixture cũ trên
host vẫn đang chờ xác nhận. Fixture Git của regression mới đã được xóa hết.

## Incidental

Không có chỉnh sửa incidental. Không đổi asset/ASSETS_SHA, runtime,
`tools/ai`, package/lock hoặc các bộ quét text. Không cài dependency, truy cập
mạng, push, deploy, restart server hoặc dùng child agent. Các test Pages dùng
stub Wrangler và thư mục tạm trong E. Fixture Git chỉ commit trên nhánh riêng
`cifix61-fixture`; commit deliverable thuộc nhánh `mac/CIFIX61`.

STATUS: GO
