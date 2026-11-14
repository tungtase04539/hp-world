# NQOD4 follow-up — nguồn look từ D2

Base ghim: `32a5cd83553c72527eca43756c004f650cff7242`. Nhánh: `mac/NQOD4FU`.

Các precondition được kiểm bằng nội dung tệp: `outfitControl()`, snapshot có `netLook`, hook `nqLookSource` và import `netlook/sync` đều tồn tại. `outfit.js` chỉ import module look dùng chung, nên sync có thể import tĩnh mà không kéo controller, DOM hay Three vào đồ thị runtime của poller.

Ưu tiên nguồn: `game.nqLookSource()` hợp lệ → `outfitControl()?.state?.()?.netLook` hợp lệ → D1 `costumeOverride()` kết hợp `readSavedNqLook(storage)`. `none` là giá trị hợp lệ ở cả hai nguồn ưu tiên; trạng thái D2 thiếu hoặc token sai vẫn dùng fallback D1 như trước.

Quyết định A: khi D2 công bố đang mặc nhưng rig không có override do shader, `n1Fallback` hoặc key tải lỗi, wire dùng chính `netLook` của D2. Ví dụ D2 `hs` + override null gửi `{look:"hs"}`; bên xem dựng trang phục theo mã look. Quyết định B: học sinh nữ chưa lưu lựa chọn có snapshot `hs_bow`, nên gửi `hs_bow` dù storage reader trả `none` và costume key chỉ là `nq_hs`.

Regression trong `tests/nq/nqod4_look.test.mjs` dùng registry thật và controller D2 thật, kiểm ưu tiên nguồn (kể cả `none`), ba đường shader/fallback/lỗi key, mặc định nữ chưa lưu, bỏ mặc và D2 thiếu/sai. Tệp tự nạp register ở câu lệnh đầu; mọi import repo chạy động sau đó. Đối chứng trước khi sửa runtime tại đúng HEAD/base ghim: 4 ca mới chạy, 1 đạt/3 hỏng do assertion, không skip/timeout (`fails-on-base.log`).

## Bằng chứng kế thừa và Incidental

A3 PNG và `remote/remote.json` của NQOD4 trước vẫn nằm trên Mac; không được chép vào repo hoặc đính kèm lại trong follow-up này. Job này GPU=0, chỉ chạy kiểm tra Node; không tái chứng nhận A3.

`server/scripts/route_census.mjs` cùng fixtures NX102 `routes.json`/`adapters.json` là incidental edits của NQOD4 đã gộp trên base: đăng ký endpoint mới khiến census cần bổ sung hàng và bật flag trong fixture. Follow-up này không sửa các tệp đó. Diff hiện tại chỉ gồm ba tệp WRITE_SET; không có incidental edit mới.

## Kiểm tra

- Plain Node: `node --test --test-concurrency=1 tests/nq/nqod4_look.test.mjs` đạt 26/26, không fail/skip.
- Lệnh yêu cầu `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/nqod4_look.test.mjs tests/nq/*.test.mjs` đạt 538 pass, 0 fail, 10 skip có sẵn; 26 ca NQOD4 không skip.
- Selector theo base ghim chọn 417/1783 tệp, `full=no`; chạy 416 tệp sau quarantine Darwin, chờ slot 445736 ms. Timeout lệnh 100 phút.

`TEST_SELECT pass=4163 fail=23 files=416 ms=2974218 skip=21`

23 lỗi đều tái hiện trên base và được phân loại `base/env` trong `base-comparison.json`; không còn lỗi chưa phân loại. So khớp giữ nguyên thông báo/assertion, chỉ chuẩn hoá gốc repo, PID trong `/proc/self/task/<pid>/children` và thư mục bằng chứng tạm NX140.

| Nhóm | Lỗi base/env | Nguyên nhân đã đối chiếu |
|---|---:|---|
| root/net | 8 | E10 box default; NX86 thiếu Linux `prctl`; hash ring/mapdata và sensitive-site có sẵn |
| v2 | 7 | I1e thiếu `/proc`; NX07/NX75 cần Linux supervisor |
| Pages | 3 | Refusal nội dung đã có trên base; ca deploy dùng dry-run và stub Wrangler |
| other | 1 | Schoolpack còn đòi literal storage key trong uniform.js sau D2 |
| server | 4 | `/work`, `/proc`, NX140 replay verification và `child-rss-ceiling`/`resource-baseline` |

NX140 trên base còn đỏ thêm ca synchronous negative control (base 0/3, HEAD 1/3); không thay giới hạn hoặc logic test. Ca resource-baseline có cùng failure code, không fault giao thức, child exit 1 và không timeout trên cả hai cây.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env `/proc`, được CI Linux chạy lại. Selector giữ nguyên lựa chọn và cờ của test hiện có. Full suite không chạy. Gate mới chỉ dùng Node, GPU=0; không chứng nhận lại A3.

Fixture I1e v2 để lại hai child trên mỗi cây sau lỗi `/proc`. Chỉ dừng bốn PID do job này tạo sau khi kiểm trực tiếp ancestry, thời điểm khởi động và cwd trong worktree/job output; giữ nguyên lỗi test. Bằng chứng: `owned-i1e-cleanup.json`, `base-owned-i1e-cleanup.json`. Không signal tiến trình của job khác.

Môi trường: macOS native arm64, Node v24.22.2. Bằng chứng trong `/Users/macstudio/hp-world-work/jobs-out/NQOD4FU/`. Không chạy full suite; không cài đặt, dùng child agent, push, deploy, release hoặc restart dịch vụ.

STATUS: GO
