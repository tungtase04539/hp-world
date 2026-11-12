# NX170FUFU — nghiệm thu sáu tệp kiểm thử trên Mac

Ngày 2026-11-12, Node v24.22.2, macOS arm64. Base được ghim: `d6477d5e243f10692f31d1eabb779d99a163148c`. Nhánh công việc: `mac/NX170FUFU`.

## Tiền điều kiện và phạm vi

Kiểm theo nội dung: `anticheat_review.test.js` có một dòng `playtime.*blocked`; `nx170_actor_gate.test.js` có đúng một tên bắt đầu `NX170 public demo rejects`. In dòng:

```text
NOIBO_MERGED NX170FU content_preconditions=pass dependencies=present platform=darwin arch=arm64
```

Repo không có package gốc; package máy chủ nằm trong `server/`. `jose`, `ws` và `@electric-sql/pglite` đều có và resolve được qua `server/node_modules` đã cấp cho worktree. Không chạy `npm ci`. Không dùng Git log/ancestry để kiểm tiền điều kiện; mọi diff dùng base ghim ở trên.

Chỉ sửa fixture và thêm hồi quy trong `server/test/anticheat_review.test.js`, thêm bảng kết quả/dòng GO trong `docs/NX170_REPORT.md`, và viết báo cáo này. Actor gate, năm API liên quan và census script giữ nguyên SHA-256 so với base (`protected-integrity.json`, 7/7). Không sửa baseline gap, không thêm skip/todo hay nới assertion cũ.

## Kết quả sáu tệp

Lệnh yêu cầu được chạy nguyên bộ trước sửa fixture: exit 0, 94 pass / 0 fail / 0 skip, 110267.685 ms (`required-initial.log`). Lượt cuối thêm reporter để lưu thời gian từng tệp: exit 0, 95 pass / 0 fail / 0 skip; thời gian từng tệp lấy từ sự kiện `test:summary`, tổng thời gian là wall time của runner.

| Tệp | Pass | Fail | Skip | Thời gian (ms) |
| --- | ---: | ---: | ---: | ---: |
| `server/test/anticheat_review.test.js` | 6 | 0 | 0 | 4839.051 |
| `server/test/nx144_gift.test.js` | 48 | 0 | 0 | 31996.979 |
| `server/test/nx145_world_buy_relationship.test.js` | 14 | 0 | 0 | 11613.975 |
| `server/test/nx90_claim_relationship.test.js` | 8 | 0 | 0 | 6595.148 |
| `server/test/nx170_actor_gate.test.js` | 8 | 0 | 0 | 15226.631 |
| `server/test/nx102_route_census.test.js` | 11 | 0 | 0 | 36971.717 |
| **Tổng** | **95** | **0** | **0** | **108183.062** |

Đối chiếu chính xác đủ **64/64 tên hồi quy cũ** trong bảng NX170, không thiếu tên (`historical-initial-comparison.json`, `required-summary.json`). Đủ **8/8 actor gate**, gồm test tuổi public demo. Census production: 309 route, 249 control, 1494 probe, 0 lỗi coverage, 0 gap mới; còn 173 gap đã biết, 37 hàng được giải quyết. Census riêng NX170: 25 hàng baseline, 23 resolved, còn đúng 2 hàng unlink vì quyền riêng tư, không có rejected write.

## Fixture và hồi quy mới

Fixture anticheat trước đây dùng `playtime.blocked` luôn trả false. Thay bằng `createPlaytime({ db, now: () => Date.now() })` để đọc ngân sách bền vững từ đúng CSDL/đồng hồ của fixture. Không đăng ký timer nền hoặc thay mã production.

Test mới `NX170 anticheat fixture enforces durable playtime before TOUR stamp writes` ghim đồng hồ vào một giây trước 0 giờ Việt Nam, seed ngân sách trước lần đọc đầu tiên, rồi đi qua router TOUR thật. Tài khoản 16–17 đã dùng 3600 giây phải nhận 403, không có stamp hoặc sự kiện đóng dấu thành công; hai đối chứng 16–17 dùng 3599 giây và người lớn dùng 3600 giây đều nhận 200 và đúng một stamp/action.

Chạy test mới trên fixture của base ghim, chỉ ghép test/import cần thiết: exit 1 với `200 !== 403` (`regression-base.log`, `regression-on-base.patch`). Sau sửa fixture, cả tệp đạt 6/6, 0 skip (`anticheat-final.log`); lượt cuối cả sáu tệp cũng xanh. Các fixture còn lại đã xanh và không cần sửa.

## Lệnh đã chạy

Các lệnh dài đều có wrapper `timeout --signal=TERM --kill-after=30s 3600s` (lượt hồi quy/anticheat riêng dùng giới hạn 90/120 giây). Đường dẫn bằng chứng dưới `/Users/macstudio/hp-world-work/jobs-out/NX170FUFU/`.

```sh
node --test --test-concurrency=1 --test-timeout=1200000 server/test/anticheat_review.test.js server/test/nx144_gift.test.js server/test/nx145_world_buy_relationship.test.js server/test/nx90_claim_relationship.test.js server/test/nx170_actor_gate.test.js server/test/nx102_route_census.test.js

node --test --test-concurrency=1 --test-timeout=60000 --test-name-pattern='NX170 anticheat fixture enforces durable playtime' server/test/anticheat_review.test.js
node --test --test-concurrency=1 --test-timeout=60000 server/test/anticheat_review.test.js

node --test --test-concurrency=1 --test-timeout=1200000 --test-reporter=spec --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/NX170FUFU/events-reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/NX170FUFU/required-final.events.jsonl server/test/anticheat_review.test.js server/test/nx144_gift.test.js server/test/nx145_world_buy_relationship.test.js server/test/nx90_claim_relationship.test.js server/test/nx170_actor_gate.test.js server/test/nx102_route_census.test.js

node --check server/test/anticheat_review.test.js
node tools/ci_brand_grep.mjs
git diff --check
```

`node --check`, brand grep và diff check đều exit 0. Census đã đóng server và dọn hết `fixtures/nx102/tmp-*` trước khi chọn test.

## Selector và đối chiếu base

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d6477d5e243f10692f31d1eabb779d99a163148c --json --no-cache

TMPDIR=/Users/macstudio/hp-world-work/jobs-out/NX170FUFU/tmp timeout --signal=TERM --kill-after=30s 3600s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d6477d5e243f10692f31d1eabb779d99a163148c --run --no-cache --test-timeout 1200000

timeout --signal=TERM --kill-after=30s 1800s python3 /Users/macstudio/hp-world-work/jobs-out/NX170FUFU/base-replay.py
timeout --signal=TERM --kill-after=5s 30s python3 /Users/macstudio/hp-world-work/jobs-out/NX170FUFU/compare-base.py
```

Plan chọn đúng 35/1455 tệp, `full=false`; không chạy full suite. Selector exit 1, kết quả nguyên văn trong `TEST_SELECT.txt` và `test-select.log`:

```text
TEST_SELECT pass=561 fail=3 files=35 ms=813686 skip=1
```

Nhóm server của selector đạt 46/46, gồm hồi quy mới và các cohort/socket thật NX110/NX112/NX152. Ba lỗi ngoài sáu tệp nghiệm thu được replay theo đúng tên test, cwd, cách nạp test và dependencies. Lượt replay tạm khôi phục hai tệp tracked về blob base, bỏ tạm báo cáo mới; `git diff --exit-code d6477d5e243f10692f31d1eabb779d99a163148c --` trả 0 trước khi chạy. Sau đó khôi phục chính xác SHA-256 cả ba tệp của bản sửa (`base-restore.json`, 3/3).

| Phân loại | Tệp:dòng và tên test | Lỗi chính trên bản sửa và base |
| --- | --- | --- |
| `base/env` | `tests/v2/i1e_activation.test.mjs:153` — I1e smoke timeout cleans a real detached grandchild before returning | Cùng `ENOENT: no such file or directory, scandir '/proc'` |
| `base/env` | `tests/pages/build_pages.test.mjs:175` — kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | Cùng danh sách từ chối `source-context` của các nguồn đã có |
| `base/env` | `tests/pages/build_pages.test.mjs:449` — deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | Cùng từ chối `source-context`, status 1 thay vì 2; kiểm bằng `stub_wrangler` và dry-run |

`selector-base-comparison.json` so khớp toàn bộ thông báo lỗi chính: **3/3 giống nhau**; `selected-base-results.json` lưu nguyên argv/exit/thời gian/tên lỗi của từng lượt. Replay I1e: 1 fail, 480.322 ms; replay hai ca Pages: 2 fail, 138899.848 ms. Lỗi `/proc` để lại worker và con tách rời; cả hai lượt chỉ dừng đúng tiến trình có mã fixture/đối số tmp thuộc job, lưu ở `selector-env-cleanup.json` và `base-env-cleanup.json`. Không thay test, skip, gate hoặc mã production để che lỗi; không triển khai thật.

Sáu tệp nghiệm thu đạt 95/95 với dependencies hiện diện, đủ 64 tên cũ và tám ca actor gate, không có gap mới. `docs/NX170_REPORT.md` kết bằng `STATUS: GO`. Ba lỗi selector thuộc `base/env` theo quy tắc Mac của job. Phạm vi commit và trạng thái worktree sau commit được lưu trong `commit-state.json` bên ngoài repo; bản sao báo cáo giao nhận là `/Users/macstudio/hp-world-work/jobs-out/NX170FUFU/NX170FUFU_REPORT.md`.

STATUS: GO
