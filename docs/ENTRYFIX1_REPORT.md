# ENTRYFIX1 — sửa entry sau audit 17/11

Base ghim: `62515e60264292eb2f25796343ee10461f41ef8f`. Nhánh: `mac/ENTRYFIX1`.

Đầu vào đã đọc: `CLAUDE.md`, phần ENTRY1/kiểm thử liên quan trong `KNOWLEDGE.md`, ba finding `group=entry` trong bản `AUDIT_1711.json` qua MAC_ATTACH. Mốc release-1 đối chiếu là `6f01789e7`, không dùng ref noibo cục bộ.

## Thay đổi

1. `js/entry.js`: legacy gọi thẳng `session.refresh()`, ném nguyên lỗi khi thất bại, chỉ ghi appearance và trả thành công sau refresh thành công. Toàn khối refresh giống từng byte release-1. Không rơi tiếp vào SDK/callback/form tạo nhân vật khi mất phiên, khác người dùng hoặc cần terms. Card V2 vẫn gọi `resumeIdentity`: giữ cảnh báo mất phiên, xác nhận đổi người và phục hồi cùng identity.
2. `js/entry_v2_machine.js` giữ `nameReason` từ validator hoặc phản hồi server; `js/entry_v2.js` dùng copy bất biến VI/EN để phân biệt tên trùng, độ dài 3–16, ký tự sai, từ không phù hợp/giả danh. Mã không có lý do chi tiết dùng lời nhắc tên hợp lệ. Thêm alias `invalid_nickname`; không hiển thị trực tiếp tên/năm sinh hoặc reason của server.
3. `tests/entry1_release.test.mjs` chỉ đối chiếu hai khóa auth: allowances không thuộc ENTRY1OR giữ nguyên dispatch; mô tả bằng dispatch cộng phần chủ dự án đã duyệt; các row ENTRY1OR giữ toàn bộ token/maxHits và kiểm đường dẫn duy nhất. Bỏ pin các khóa include/policy do task khác sở hữu. Hai pin SHA phần auth RGCLEAN3b/3d và đối chứng mutation vẫn giữ nguyên.

`js/brand.js`, cờ ENTRY_V2 mặc định OFF, manifest, các text checker/build tool và hai tệp guard RGCLEAN3b/3d không đổi byte. Chi tiết SHA và so sánh khối release-1: `protection-receipt.json` trong thư mục kết quả.

## Kiểm chứng

| Kiểm tra | Kết quả | Bằng chứng trong jobs-out/ENTRYFIX1 |
|---|---|---|
| Hồi quy mới trên checkout riêng của base ghim, plain | 3 đạt / 19 lỗi, không skip | base-checkout-regression-plain.log |
| Cùng byte test trên base, preload | 3 đạt / 19 lỗi, không skip | base-checkout-regression-preload.log |
| Hồi quy mới sau sửa, plain | 22/22 đạt | regression-plain.log |
| Toàn bộ tests/entry1*.test.mjs, plain | 101/101 đạt | entry-plain.log |
| Entry + tests/d9_*.test.mjs, preload | 110/110 đạt, gồm 22 hồi quy mới | entry-preload.log |
| ESM syntax của 7 tệp JS/MJS đổi bằng node --input-type=module --check < file | Đạt | Đã kiểm trực tiếp; SHA nguồn trong source-provenance.json |
| Selector đã hoàn tất | 4727 đạt / 30 lỗi / 484 tệp / skip=24; exit 1, toàn bộ lỗi được phân loại bên dưới | test-select.log; selector-final-classification.json |
| Chọn lại sau cùng với --json, timeout 7200 | Vẫn 485/1981, full=no, không thêm/bớt test | selection-final-compare.json |

Hồi quy mới thực thi máy trạng thái thật, bảng copy và phép gán DOM lỗi tên thật, cùng callback gate ENTRY1OR thật. Ba ca đối chứng xanh trên base là refresh legacy thành công, hành vi V2 giữ nguyên và lỗi tên trùng; 19 ca đỏ gồm ba lỗi legacy, năm validator, mười lỗi server và một gate manifest. Các ca gate còn bắt mutation token, maxHits, mô tả và allowances ngoài ENTRY1OR, đồng thời chấp nhận include nội dung mới.

Lệnh chính đã chạy, đều có timeout:

```text
HPW_NO_DEPLOY=1 timeout 300 node --test --test-reporter=tap tests/entry1_fix.test.mjs
HPW_NO_DEPLOY=1 timeout 900 node --test --test-reporter=tap tests/entry1*.test.mjs
HPW_NO_DEPLOY=1 timeout 900 node --import ./tests/net/register.mjs --test --test-reporter=tap tests/entry1*.test.mjs tests/d9_*.test.mjs
HPW_NO_DEPLOY=1 timeout 7200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 62515e60264292eb2f25796343ee10461f41ef8f --run
```

Các lượt đối chứng dùng checkout tách biệt tại `jobs-out/ENTRYFIX1/base625`, HEAD đúng base ghim; dependency được nối chỉ đọc tới dependency đã có của worktree. Test mới được chép nguyên byte vào checkout đó. Log base giữ nguyên lỗi thực tế, không đổi assertion để tạo kết quả đỏ. Sau đối chiếu cuối, đã gỡ riêng checkout này; `base-cleanup.json` ghi lại HEAD và kết quả dọn.

## Selector và phân loại đỏ

```text
TEST_SELECT_INFO base=62515e60264292eb2f25796343ee10461f41ef8f changed=9 selected=485/1981 full=no graph_ms=624 parsed=5642 reparsed=0
TEST_SELECT pass=4727 fail=30 files=484 ms=3324043 skip=24
```

Không chạy full suite; `full=no`, không cần SELECTOR_FULL_SKIPPED. 485 tệp được chọn, một tệp bị quarantine Darwin nên lượt chạy có 484 tệp. Selector chạy test hiện có theo nhóm của primer, gồm các fixture/browser headless mà bộ chọn yêu cầu; không dùng lượt này để chứng nhận GPU. Các dòng WAIT của test selector lồng nhau được giữ trong log, không tính là lý do NO-GO.

Selector trả exit 1: 27 lỗi tái hiện trên checkout base ghim; ba lỗi GBRc là va chạm cổng tạm thời, chạy riêng đạt trên cả base và candidate. Không có lỗi mới thuộc ENTRYFIX1. Đã đối chiếu đủ 17 tệp lỗi và tổng 30 ca trong `selector-final-classification.json`; chi tiết từng nhóm ở `selector-groups-final.json`.

| Nhóm đỏ | Phân loại và đối chiếu base |
|---|---|
| E10, 1 ca | Base có sẵn: hai Git input chưa khai báo của tests/actgear2.test.mjs và tests/actgear2_rods.test.mjs. base-first-reds.log tái hiện cùng finding; candidate-e10-after-stage.log xác nhận test mới đã vào index vẫn chỉ có hai finding cũ. Không phải input mới của ENTRYFIX1. |
| GBRc, 3 ca | Môi trường tạm thời: fixture cổng cố định 18270 gặp EADDRINUSE, kéo theo thiếu cell/status. Chạy riêng cùng byte test đạt 23/23 trên cả base và candidate (base-gbrc.log, candidate-gbrc-recheck.log); không gọi đây là lỗi tái hiện trên base. Không giải phóng cổng hoặc dừng tiến trình khác. |
| NX86, 4 ca | base/env macOS: thiếu prctl; base-nx86.log tái hiện 4 lỗi giống nhau. |
| I1e, 1 ca | base/env macOS: ENOENT scandir /proc; base-i1e.log tái hiện. Hai fixture của mỗi lượt đã được dọn đúng PID sau kiểm ancestry và cwd, ghi selector-i1e-owned-cleanup.json và base-i1e-owned-cleanup.json. Không signal tiến trình của job khác. |
| NX07, 2 ca; NX75, 4 ca | base/env macOS: supervisor yêu cầu Linux /proc/prctl; base-v2-reds.log tái hiện cả sáu lỗi. |
| Pages, 10 ca | Base có sẵn: ba text sink của js/nq/vase/overlay.js:52:20, :54:41, :55:41. build_pages (2), glb_parts (1), CIFIX111 (1), RGCLEAN3b/c/d/e (4), RGCLEAN3n hai site (2) tái hiện trong base-pages-reds.log và base-pages-sites.log. Không sửa file vase hoặc text checker để bỏ finding. |
| Server I1a/I1e, 2 ca | base/env macOS: I1a tạo /work/i1a-restart-XXXXXX, I1e đọc /proc/self/task/.../children; đều ENOENT. base-server-i1a.log và base-server-i1e.log tái hiện từng lỗi. |
| Server NX140, 3 ca | base/env trên Mac arm64: hai replay tối giản không đạt verified tại dòng 18/33; ca seeded-valid báo child-rss-ceiling ở resource-baseline. base-server-nx140.log tái hiện đủ ba lỗi trên base ghim, cùng Node v24.22.2/arm64; candidate có cùng assertion và mã lỗi trong selector-server-reds.log. |

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo primer, laptop CI chạy lại trên Linux; dòng nguyên văn có trong test-select.log. Cả năm nhóm root/net, V2, pages, other và server đều đã hoàn tất. Chọn lại cuối cùng vẫn cùng tập 485 tệp, không cần chạy thêm delta.

## Test oracles updated

Quyết định được viện dẫn: ENTRYFIX1 mục 1 yêu cầu khôi phục chính xác release-1 khi flag OFF; mục 3 yêu cầu bỏ pin manifest ngoài phần auth. Audit `group=entry` xác nhận cả hai nguyên nhân. Mọi tệp dưới đây nằm trong WRITE_SET:

- `tests/entry1_resume.test.mjs:19`: trước đòi legacy refresh unauthorized trả true và exchange SDK; sau đòi reject unauthorized, không đọc SDK/exchange/anonymous.
- `tests/entry1_resume.test.mjs:73`: trước cho unauthorized phục hồi và lost/terms đi callback; sau giữ success, buộc cả năm lỗi refresh dừng trước callback. Các test resumeIdentity/V2 khác giữ nguyên.
- `tests/d9_review.test.mjs:29`: trước đòi legacy unauthorized exchange cùng identity; sau đòi reject và bắt lỗi nếu legacy đọc SDK. Các kiểm D14/net, solo, account-link giữ nguyên.
- `tests/entry1_release.test.mjs:62`: trước deepEqual mọi khóa không phải auth với dispatch bd85b535; sau chỉ đối chiếu auth thuộc phạm vi task, giữ assertion token/maxHits và replay cả hai guard thật. Không repin dispatch hoặc SHA auth.

## Ngoài WRITE_SET (cần thiết)

Không có thay đổi mã/test ngoài WRITE_SET.

## Incidental

Không có fixture census/registry ngoài WRITE_SET cần sửa.

## Gói bàn giao

- `E/owner/index.html`: chú thích tiếng Việt và bảng thông báo VI/EN lấy từ code production qua Node; `messages.json` giữ kết quả đọc thật, `tom_tat.txt` có 8 dòng tiếng Việt.
- Đề bài GPU=0: không tạo ảnh giả hoặc tuyên bố kiểm GPU; gói owner chứng minh logic, không phải ảnh chụp game.
- Báo cáo docs/ENTRYFIX1_REPORT.md được đồng bộ nguyên byte sang E/ENTRYFIX1_REPORT.md và jobs-out/ENTRYFIX1/ENTRYFIX1_REPORT.md sau kiểm chứng cuối. E/ bị ignore và không được commit.
- Chỉ commit trên mac/ENTRYFIX1, không push/deploy/release; test deploy_pages dùng --dry-run và stub_wrangler, không tài khoản Cloudflare. SHA commit cuối sẽ ghi trong jobs-out/ENTRYFIX1/commit.json.

STATUS: GO
