# NX315b — Từ chối chi phí và thời gian lỗi mà không đổi limiter

Bản sửa đáp ứng hợp đồng đầu vào và đạt 184/184 kiểm thử mới. Chưa đủ điều kiện tích hợp: hai ca NX302 bắt buộc và một consumer refresh bổ sung đang phụ thuộc vào `take(..., 0)` để refill, trái với TASK; một số hồi quy/census khác còn chưa phân loại dứt điểm và selector rộng chưa hoàn tất. Không sửa oracle cũ hoặc nới hợp đồng để làm xanh.

## Mốc nguồn và phạm vi

- BASE dispatch: `43701f9d4bc1cc4b35127bd6542f1ba7905f4744` (khác mốc SPECCHK lịch sử trong đề; đã định vị lại anchors tại dispatch).
- Commit mã/test cuối: `a6db220402ba44fbeab3190123c4c6e0078895ec`; nhánh riêng `nx315b-limiter-inputs`. Hash commit export chứa báo cáo được ghi sau commit tại `/work/evidence/NX315b/FINAL`; báo cáo không tự nhúng hash của commit chứa chính nó.
- SHA256 runtime cuối: `f2da2bd8cfdbf82ae94a6813c86499f1df347769a93eaf633bc595abde99e398`.
- SHA256 test mới trước/sau sửa: `96b0556fd8ce72c1af8a5a5a9a79e303957c39a6963b34994f633322d7d0de66`.
- Bắt đầu 2026-11-17 08:09:31 UTC; commit mã/test lúc 09:01:22 UTC (T+51 phút 51 giây), trước hạn feature T+90. Bằng chứng nằm ngoài repo tại `/work/evidence/NX315b/`.
- Chỉ ba tệp WRITE_SET: `server/src/game/ratelimit.js`, `server/test/nx315b_limiter_inputs.test.js`, báo cáo này. Không có incidental hay dependency mới.
- Đã đọc primer trước, CLAUDE.md và phần KNOWLEDGE liên quan tới limiter/census/clock/kiểm thử. KNOWLEDGE.md chỉ đọc; bài học ở cuối báo cáo để nối sau.
- Node v24.21.0, npm 11.19.0; dependency dựng sẵn: PGlite 0.5.10, ws 8.22.0, pg 8.23.1. Không cài gói, không dùng account/DB/service thật, browser/GPU, mạng ngoài, push, deploy, release hoặc tác tử con.

## Lỗi và cách sửa

BASE chấp nhận `n=-1` sau khi cạn token: so sánh `tokens >= n` thành công và phép trừ tạo thêm một token. Keyed limiter còn có thể cấp khóa mới, đuổi nạn nhân khi map đầy trước khi kiểm đầu vào. Clock không hữu hạn hoặc kiểu khác có thể refill/đầu độc trạng thái, ép kiểu hoặc ném lỗi.

Chỉ thêm đúng năm guard đầu hàm: hai `take` trả `false`, hai `retryAfterMs`/`retryAfterS` trả `Infinity` nếu `Number.isFinite(now)`/`Number.isFinite(n)` sai hoặc `n<=0`; `sweep` trả về ngay khi clock không hợp lệ. `Number.isFinite` chỉ chấp nhận số nguyên thủy hữu hạn và không ép kiểu. Guard chạy trước refill, lookup, cấp/đuổi khóa và debit.

Giữ default JavaScript cho tham số bỏ qua/`undefined`, chi phí/rate/burst phân số dương, clock hữu hạn đi lùi không refill, ms/s và ceil hiện hữu. Constructor/config không đổi. Loại đúng năm dòng guard khỏi bản sửa tạo lại BASE byte-for-byte (`five-guards-only.txt` và `final-checks.log`). Toàn bộ phần IPv4/IPv6/exemption, LIMITS, LIMIT_IP_BITS, đăng ký HTTP/actor/age giữ nguyên. Không thêm bucket, route, opcode, nội dung, kinh tế hoặc entitlement.

## A1 — BASE-red và kiểm thử hợp đồng

Test được viết trước khi sửa production (`base-source-unchanged.txt`), rồi chạy đúng lệnh sau trên BASE và trên bản sửa, giữ nguyên SHA test (`test-identical.txt`):

```bash
timeout -k 5s 180s node --test --test-concurrency=1 server/test/nx315b_limiter_inputs.test.js
```

| Lượt | Exit | Tổng | Đạt | Hỏng | Hủy/skip/TODO | Bằng chứng |
|---|---:|---:|---:|---:|---:|---|
| BASE-red | 1 | 184 | 11 | 173 | 0/0/0 | `base-red.log`, `.command`, `.exit` |
| Sau sửa, test giống hệt | 0 | 184 | 184 | 0 | 0/0/0 | `green.log`, `.command`, `.exit` |

Hai witness chính độc lập ở dòng 29/39 của test đều đỏ tại `assert.equal(take(...,-1),false)`, actual `true`; không phải lỗi import/setup/timeout (`primary-witnesses.txt`).

G1: cả class và keyed kiểm đủ `n=-1,0,NaN,+Infinity,-Infinity,'1',true,false,null,{},1n`; thêm -0, boxed number, Symbol và object ném lỗi khi ép kiểu. Clock kiểm `NaN,+Infinity,-Infinity,'0',true,null,{}`; thêm false/BigInt/boxed number/Symbol/object chống ép kiểu. Tổng 15 cost và 12 clock. `take=false`, retry=Infinity, không throw/ép kiểu. Class snapshot toàn bộ tokens/last/rate/burst trước/sau ở trạng thái cạn và còn một phần. Keyed kiểm map rỗng, map đầy, khóa đang có và khóa vắng; so size, retry và debit còn lại của nạn nhân/láng giềng với control không chịu lưu lượng lỗi.

G2: retry lỗi không cấp/đuổi khóa; sweep lỗi giữ size/quota. `node:test` mocks đóng băng cả Date.now và performance.now cho lời gọi bỏ qua/`undefined`. Có debit 0.25/1/exact burst, rate/burst phân số, cận 1499/1500 và 1999/2000, clock đi lùi, retry ms/s và ceil, sweep đúng cận/full-only và FIFO của yêu cầu hợp lệ. 10 test cấp cao + 162 matrix subtest + 12 sweep subtest = 184.

G3 phần thuật toán: chuỗi xác định 1.280 tài khoản, cap 1.280; xen kẽ khóa sai khi đang lấp đầy và khi đầy, retry lỗi, clock lỗi, sweep lỗi; bước nhảy 769 nguyên tố cùng nhau với 1.280 thăm mọi account. Mỗi bước giữ `size<=max`, quota/retry trùng control, nạn nhân lâu nhất không bị đuổi; sau đó kiểm refill/clock lùi/sweep. Không dùng benchmark thời gian. G3 phần hồi quy bắt buộc chưa đạt (A2).

## A2 — Hồi quy chỉ đọc và đối chiếu BASE

Đủ 14 RO_TESTS tồn tại, không sửa (13 server + một root); cộng test mới thành 15 tệp. Danh sách dedupe ở `ro-tests.txt` và kiểm tồn tại ở `required-files.txt`. Chạy server từ `/work/repo/server`, root có preload đúng yêu cầu:

```bash
cd /work/repo/server && timeout -k 5s 1800s node --test --test-concurrency=1 --test-timeout=900000 test/c2b_rate.test.js test/fix1_regress.test.js test/fix_server_login.test.js test/nx100_shop_notices.test.js test/nx169_player_rep.test.js test/nx170_actor_gate.test.js test/nx172_goals.test.js test/nx176_jobs_limits.test.js test/nx199_goc_pho.test.js test/nx226_fleet_limits.test.js test/nx302_refresh_atomic.test.js test/nx102_route_census.test.js test/nx140_gateway_seq_fuzz.test.js test/nx315b_limiter_inputs.test.js
cd /work/repo && timeout -k 5s 1800s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=900000 tests/v2/g10_owner10.test.mjs
```

| Lượt | Exit | Tổng | Đạt | Hỏng | Hủy/skip/TODO | Bằng chứng |
|---|---:|---:|---:|---:|---:|---|
| Candidate server | 1 | 361 | 351 | 10 | 0/0/0 | `a2-server.*` |
| Replay BASE, cùng lệnh server và deps/fixtures | 1 | 361 | 177 | 183 | 1/0/0 | `a2-base-server.*` |
| Root G10 | 0 | 4 | 4 | 0 | 0/0/0 | `a2-root.*` |

Replay BASE vẫn giữ test mới (173 lỗi dự kiến của A1); các số tổng không phải so sánh riêng legacy. Đã kiểm nguồn khớp hash BASE trước replay, phục hồi đúng candidate sau đó (`a2-base-source-check.txt`, `a2-base-restored.txt`). Không ghi baseline/gaps mới.

Phân loại các assertion lá đỏ của candidate; số hỏng 10 ở trên còn tính các test cha đỏ:

| Consumer/assertion | Phân loại | Đối chứng |
|---|---|---|
| NX102 adult control, dòng 217 | BASE-identical | Cùng assertion và dữ liệu lỗi positive control trên BASE |
| NX170 census dòng 86 | ENV-unresolved | BASE cũng đỏ nhưng assertion/coverage/newGaps khác; không gọi là giống BASE |
| NX176 off quest3/ride refill dòng 338 | ENV-unresolved | Không tái hiện đỏ trên lượt BASE; chưa chứng minh nguyên nhân |
| NX226 46 fleet reads dòng 156 | BASE-identical | Cùng lỗi không nhận 429 trên BASE |
| NX226 override census dòng 303 | ENV-unresolved | BASE cũng đỏ nhưng quan sát gap/coverage khác |
| NX302 refreshAccount sau refill dòng 264 | NEW | BASE đạt, candidate 429 thay 200 |
| NX302 refreshToken sau refill dòng 264 | NEW | BASE đạt, candidate 429 thay 200 |

Chi tiết assertion và file chứng cứ ở `a2-classification.json`, `a2-failure-candidate.json`, `a2-base-legacy-failures.txt`. Hai ca NX302 gọi `take(key, now+31000, 0)` tại dòng 263 để refill rồi quay về clock cũ. Hợp đồng mới bắt buộc trả false và không refill. `zero-refill-causal.json` tái hiện quan hệ này độc lập; không có cách giữ hành vi fixture đó mà vẫn đáp ứng TASK về chi phí 0.

Consumer census bổ sung phát hiện `fix_auth_refresh_growth_own.test.js:69,70,78` cũng dùng chi phí 0. Chạy nguyên lệnh sau trên candidate và BASE, cùng deps/fixtures, BASE detached rồi quay lại nhánh công việc; không commit detached:

```bash
cd /work/repo/server && timeout -k 5s 180s node --test --test-concurrency=1 --test-timeout=900000 test/fix_auth_refresh_growth_own.test.js
```

Candidate exit 1: 3 test, 2 đạt/1 hỏng, `false !== true` tại dòng 69. BASE exit 0: 3/3 đạt. Phân loại NEW (`legacy-zero-candidate.*`, `legacy-zero-base.*`, `legacy-zero-classification.json`); không sửa tệp test chỉ đọc này.

## A3 — Selector và phạm vi còn thiếu

Đã preview không cache và kiểm FULL/reasons/I/O trước khi chạy:

```bash
timeout -k 5s 180s node /work/attach/primer/test_select.mjs --base "43701f9d4bc1cc4b35127bd6542f1ba7905f4744" --json --no-cache
timeout -k 5s 1800s node /work/attach/primer/test_select.mjs --base 43701f9d4bc1cc4b35127bd6542f1ba7905f4744 --run --no-cache
timeout -k 5s 180s node /work/attach/primer/test_select.mjs --files server/test/nx315b_limiter_inputs.test.js --json --no-cache
timeout -k 5s 600s node /work/attach/primer/test_select.mjs --files server/test/nx315b_limiter_inputs.test.js --run --no-cache
```

Preview production chọn 396/2021, `full=false`; preview trước run giống selection. Preview riêng test mới chọn 89/2021, `full=false`. Không có lượt FULL nên không có sự kiện SELECTOR_FULL_SKIPPED. `selector-preview.json`, `selector-run-preview.json`, `selector-inventory.tsv`, `selector-new-preview.json` lưu toàn bộ selection/reasons. `selector-io-review.txt`, `selector-io-decision.txt` ghi kiểm I/O: PGlite/in-process/loopback hoặc fixture/stub, không bật live DB/HTTPS, GPU/browser, publish/deploy. TEST_DB_URL và CF_TURNSTILE_LIVE_TEST vắng; skip live không phải bằng chứng cho dịch vụ thật.

Lượt production exit 124 sau 1800 giây (`selector-run.log/.exit`). Hoàn tất nhóm root/net 30 tệp: 229 test, 228 đạt/0 hỏng/1 skip; v2 48 tệp: 403 test, 358 đạt/44 hỏng/1 skip; nhóm Pages 22 tệp bị ngắt, nhóm other/server chưa hoàn tất. Không có footer tổng `TEST_SELECT pass=...` cho lượt này; không suy ra số tổng giả.

V2 đỏ ở các isolation G3/G4/NX21 và SEVb: có `NX21_UNKNOWN_EDGE: js/lm/index.js -> import('./' + file) @9343`, đối tượng Git lịch sử SEVb thiếu; Pages có lỗi thiếu đối tượng/blob lịch sử và assertion fixture/memory. Những lỗi selector bổ sung chưa replay đầy đủ bằng đúng lệnh trên BASE trong timebox nên đều giữ ENV-unresolved, không kết luận BASE-identical hoặc đạt. Điều này làm A3 FAIL, dù không đổi các nguồn liên quan.

Lượt riêng test mới: exit **124**; các nhóm đã bắt đầu: TEST_SELECT_RUN [root+net (register)] 20 tệp, concurrency=1; TEST_SELECT_RUN [v2] 12 tệp, concurrency=1. Footer tổng thực tế: KHÔNG CÓ (chưa hoàn tất/timeout; xem selector-new-run.log). Nhóm root/net 20 tệp hoàn tất: 198 test, 197 đạt/0 hỏng/1 skip. Nhóm v2 12 tệp bị ngắt tại `tests/v2/nx21_port_isolation.test.mjs`; chưa có footer nhóm v2/tổng và nhóm server chưa chạy. Không gộp số liệu lượt này với lượt production.

Fallback hẹp đã chạy đúng `runTests` xuất từ primer, không tự tạo footer:

```bash
timeout -k 5s 180s node /work/evidence/NX315b/selector-owned-fallback.mjs
```

Exit 0, 184 đạt/0 hỏng/0 skip/TODO. Footer nguyên văn:

```text
TEST_SELECT pass=184 fail=0 files=1 ms=839
```

Fallback chỉ bao phủ test runtime sở hữu. 88 tệp/edge scanner-only của preview test mới được liệt kê đầy đủ từng tên/lý do ở `owned-fallback-scope.json`, danh sách ở `owned-fallback-scanner-files.txt`; 88/88 kiểm cú pháp thành công, exit 0 (`owned-fallback-scanner-syntax.txt/.exit`). Đây là loại trừ fanout đọc/quét tệp test mới, không phải bằng chứng đã chạy mọi consumer runtime của thay đổi production. Mọi phần selection runtime chưa chạy xong vẫn là coverage thiếu, không đánh dấu PASS thay thế.

## A4 — Nguồn, hợp đồng, cú pháp, brand và ownership

Lệnh kiểm cuối (output/exits riêng cùng tên trong OUT):

```bash
timeout -k 5s 60s node --input-type=module --check < server/src/game/ratelimit.js
timeout -k 5s 60s node --input-type=module --check < server/test/nx315b_limiter_inputs.test.js
git diff --check 43701f9d4bc1cc4b35127bd6542f1ba7905f4744
timeout -k 5s 60s node /work/evidence/NX315b/final_checks.mjs
timeout -k 5s 60s node /work/evidence/NX315b/brand-final.mjs
```

Lần kiểm script đầu exit 1 do ENOBUFS khi lấy toàn bộ KNOWLEDGE.md qua buffer mặc định; đã sửa script bằng so sánh blob hash (`git hash-object` với `git rev-parse BASE:path`), không sửa nguồn/fixture. Log đầu giữ ở `final-checks-initial.log/.exit`; lần kiểm cuối dùng cách so hash. Kết quả thực tế của lần chốt nằm ở `final-syntax-*.log/.exit`, `final-diff-check.log/.exit`, `final-checks.log/.exit`, `brand-final.json/.exit` và được ghi từng mục trong `self_review.md`. Các kiểm tĩnh đã chạy trước đó đều exit 0. Cả hai JS đổi và helper `nx140_seq_fuzz.mjs`/parser `route_census.mjs` đã parse trước đó; các tool read-only phát sinh từ grep chỉ kiểm syntax, không chạy chức năng tool (`helper-syntax.txt`, `census-syntax.txt`, `census-tool-syntax.txt`).

REQUIRES và PROVIDES giữ đủ `export class TokenBucket`, `export function createKeyedLimiter(` và chữ ký `take(now = performance.now(), n = 1)` (`contracts.txt`). Kiểm cuối tái so sánh BASE với đúng năm guard, toàn bộ các byte policy và tệp read-only, đường dẫn tracked/untracked thuộc đúng WRITE_SET, không symlink. `scanBrandText`/`validateAllowlist` dùng allowlist có sẵn, không sửa allowlist; kiểm code trước đó 0 finding, kiểm cuối gồm cả báo cáo và prose đã quote.

Census dispatch và export cho module/export/strings đổi được lưu ở `consumer-census.txt`, `module-census.txt`, `runtime-callers.txt`, `take-retry-callers.txt`, `census-classification.tsv`, `module-census-export.txt`, `census-added-hits.txt`, `final-consumer-census.txt`, `final-consumer-classification.tsv`. Mọi hit cũ và hit rộng bổ sung được phân loại chỉ đọc; consumer module mới duy nhất là test của việc này. Đã đọc callers trước sửa; chi phí phân số không bị diễn giải lại.

NX102_PRODUCTION trên candidate: 344 routes, 275 player routes/controls, 1650 probes, coverageErrors=0, newGaps=0. Tuy nhiên NX170 ghi newGaps=1, NX226 ghi newGaps=2/coverageErrors=2 và các oracle census còn đỏ; yêu cầu tổng thể zero-new-gaps chưa được chứng minh. Tệp adapters/gaps/routes, suffix lịch sử `:source`, metadata và lịch sử không đổi. Không sửa fixture để chữa gate; source route/opcode/policy nằm ngoài năm guard giữ nguyên byte.

Ownership recheck dispatch/export theo reservation WRITE_SET và denylist của task, ghi `ownership-dispatch.txt`, `ownership-export.txt`. Không có manifest open-job bổ sung trong attachment để xác nhận bên ngoài; không tự tuyên bố đã hỏi/nhận trạng thái điều phối. Không ghi checkout tích hợp/core.worktree hoặc đường dẫn chủ khác. Không có renderer/world/UI/traffic/deploy/migration/config thay đổi. Giữ các chính sách 12+, trust-gated chat, U18 60 phút/ngày, không giao dịch người chơi và các hợp đồng Activities/Board/fishing/kite hiện hữu.

## A5 — Bàn giao và rủi ro

Báo cáo tiếng Việt được sao byte-identical sang OUT; `report-identity.txt` và `final-export.txt` ghi kiểm nhận dạng, hash/stat/status/trailer. Commit mã/test đã có subject tiếng Việt và trailer `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`; commit báo cáo dùng cùng trailer, chỉ trên nhánh công việc. Hash export cuối ở OUT/FINAL. `accept-check.log/.exit/.json` lưu kiểm primer cuối; do báo cáo NO-GO, checker có thể bỏ qua gate chỉ áp dụng GO, exit 0 không chứng minh sẵn sàng tích hợp. `self_review.md` đối chiếu lại từng TASK/A1–A5 với bằng chứng, đặc biệt các FAIL hồi quy/coverage.

Rủi ro tương thích đã xác nhận là caller test cũ dùng cost=0 như API refill. Cần chủ sở hữu oracle điều chỉnh riêng theo hợp đồng mới trước khi chạy lại gate; không cho phép cost=0 refill trở lại trong module này. Các lỗi census khác và selection chưa hoàn tất cũng phải được giải quyết/đối chứng trong lượt được giao phù hợp. Không đủ bằng chứng để báo GO. Không merge/release; điều phối giữ runtime merge sau REL2_CUT.

## NX315b (2026-11-17)

Kiểm số nguyên thủy hữu hạn và cost dương phải đặt trước mọi tác động của token bucket, bao gồm refill, lookup/cấp/đuổi key và sweep. `Number.isFinite` tránh ép kiểu của string/boolean/object/BigInt; default parameter vẫn xử lý `undefined` trước guard. Chống cost âm riêng lẻ chưa đủ: retry/sweep với clock lỗi cũng có thể thay đổi quota. Dùng snapshot class và control keyed đầy/rỗng để chứng minh không mutation; kiểm phân số, clock lùi và đơn vị retry để giữ hành vi hợp lệ. Caller test dùng cost=0 để giả lập thời gian là xung đột hợp đồng cần báo rõ, không nới guard hoặc sửa baseline để che lỗi. Mốc `:source` NX102 là anchor lịch sử, không renumber khi chỉ chèn guard.

STATUS: NO-GO: Hồi quy NEW do oracle legacy refill bằng cost=0 trái TASK; census còn ENV-unresolved và selector bắt buộc chưa đủ coverage.
