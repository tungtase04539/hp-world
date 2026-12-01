# NX62 — giữ két solo khi ví từ chối

## Dispatch và phụ thuộc

- Dispatch HEAD và BASE lưu trước mọi sửa đổi: `295d8a670cdafa075ab414f63999246be1065558` (snapshot gốc của hộp, không có lịch sử upstream).
- Facts tham chiếu noibo `4f22ee02d0958ba811df963efac24cf5301adaed`; toàn bộ đoạn nguồn có hash trong attachment khớp dispatch, lưu tại `/work/evidence/nxod/facts-dispatch.json`.
- Dependency proposal: chỉ `G11FUFU` và `G20`; không thêm phụ thuộc NXO ngang hàng hoặc thay đổi producer API.
- `DEPS_OK`: năm hợp đồng nguồn được kiểm trực tiếp trên BASE và đạt. Hai mốc `^NOIBO_MERGED G11FUFU\s`, `^NOIBO_MERGED G20\s` thuộc trusted precheck/depsd theo đề bài; hộp không được cấp merge log. Không dùng ancestry của snapshot thay thế mốc, không tự tạo mốc. Chi tiết: `/work/evidence/nxod/dependencies.json`.
- Đọc primer trước, sau đó đọc quy tắc repo và đúng các module/fixture liên quan. Không sửa handbook; bài học sẵn để bổ sung ở cuối báo cáo.

## Lỗi, bản sửa và hợp đồng kết quả

`createSoloPassive.collect` gọi cổng ví rồi chỉ kiểm thenable. Adapter thô của `js/phone/shop4.js:129` trả thẳng kết quả G20; khi G20 trả `{ok:false,code:'over_limit'}`, producer vẫn xóa két và ghi collection. Adapter có kiểm tra của I1 đã throw trên BASE nên không dùng nó làm bằng chứng lỗi.

Sửa duy nhất production ở `js/v2/solo/passive.js`: ngay trong transaction cũ và trước khi xóa két, sau kiểm tra thenable, từ chối chính xác khi:

```js
result===false||(result&&typeof result==='object'&&result.ok===false)
```

Nhánh đó gọi `fail(typeof result.code==='string'?result.code:'solo_credit_failed')`. Lỗi thoát khỏi transaction để G20 store hoàn tác cả thay đổi lồng nhau. Không catch-and-return trong transaction.

Thenable vẫn throw `TypeError('synchronous_wallet_required')`. Các giá trị đồng bộ khác, gồm `undefined`, vẫn thành công. Giữ `credit(amount,key)` của passive và adapter `wallet.credit(key,amount,'till_collect')` của G20, DTO `{amount,balance,replay}`, receipt `till:solo:<requestId>`, quy tắc trần và earned theo ngày VN. Không đổi store, wallet, adapter, bảng nội dung hoặc số của owner.

## Bằng chứng hồi quy A2

Tệp mới `tests/v2/nx62_passive_credit_rollback.test.mjs` được viết, chạy và commit (`a8a9bc0`) trước sửa production. Bản sửa được commit riêng (`f5825a9`). SHA-256 tệp kiểm thử giữ nguyên giữa lần đỏ và lần xanh:

`31a1944600821c0a707bd941688abe9882c070f5d814d2f5b58e3ad723a88ff0`.

Lệnh chính xác, chạy từ gốc checkout cả hai lần:

```bash
node "$INPUT/deadline.mjs" 180 node --test --test-reporter=tap --test-concurrency=1 tests/v2/nx62_passive_credit_rollback.test.mjs
```

| Lần chạy | Exit | Pass | Fail | Cancel / skip / TODO | Bằng chứng dưới `/work/evidence/nxod/` |
|---|---:|---:|---:|---|---|
| Dispatch chưa sửa | 1 | 46 | 34 | 0 / 0 / 0 | `base-red.tap`, `base-red.exit`, `base-red-assertion.txt` |
| Candidate | 0 | 80 | 0 | 0 / 0 / 0 | `final.tap`, `final.exit` |

SHA-256 producer dispatch: `dac7746517ba83c00c38922cc5a485de42c99f893d6f891a227e3f951c9ceea8`; candidate: `40c5877c1079fa521b81504dd70bfce118da3e50712baec2861a2d7bf4d3dc70`. Lưu nguyên nguồn BASE tại `base/passive.js`; `base-source.sha256`, `final-source.sha256`, `source-review.json` xác nhận chỉ producer được phép thay đổi.

Ba ca primary dùng thật `createLocalSoloStore`, `createSoloWallet`, `createSoloPassive`, bảng economy/shops/fleet thật được clone, `ledger.defaultCredit=1` chỉ trong fixture, nguồn cap có cửa hàng mở và xe có tài xế NPC, đồng hồ cố định `2026-11-06T03:00:00Z`. Seed bằng `passive.credit`, xác nhận applied bằng 17 và 29, đều lớn hơn 1. Dạng cổng là adapter thô của phone, chỉ thêm bộ đếm lời gọi.

Trên dispatch, thu shop/fleet/all trả bình thường và xóa lần lượt 17/29/46, thêm collection nhưng ví giữ 150001, không có receipt thu két; storage ghi thêm một lần, bytes đổi 785 thành 891/892/888. Đây là lỗi hành vi, không có lỗi module/fixture/timeout. Snapshot đầy đủ nằm trong TAP; bản tổng hợp `base-red-observations.json` giữ số đo thô trước/sau.

Trên candidate, từ chối không đổi till/earned/credits/collections, wallet state/receipt/history/pending, cap/room, persisted strings, số byte và lịch sử/count `setItem`. Đổi sang wallet giới hạn bình thường trên cùng store, dùng lại requestId và cùng dạng adapter: một receipt, một lần ghi outer transaction; replay trả `replay:true` không gọi ví lần hai; đổi bucket throw `idempotency_conflict`. Reload document cũng replay đúng.

Ma trận 80 ca bao phủ:

- Shop, fleet và all cho primary, tất cả cổng lỗi, cap ví, két trống; giữ bucket còn lại khi thu riêng.
- `false`, `{ok:false}`, code chuỗi/không chuỗi/chuỗi rỗng, lỗi throw, Promise resolve/reject và thenable có `ok:false`; thenable ưu tiên lỗi đồng bộ. Promise reject đều được gắn `.catch`.
- Mỗi cổng lỗi được lặp với ví G20 thật ghi receipt trong cùng store trước lỗi, credit passive lồng nhau tăng earned/till/audit, đổi nguồn cap và ghi thêm khóa: hoàn tác nguyên tử cả state và persistence.
- `{ok:true}` và legacy `undefined` ở cả ba bucket; thêm null/true/số/chuỗi/object và callable có `ok:false` để bảo vệ predicate chính xác.
- Ví đầy từ chối trước credit; tạo đúng chỗ trống rồi retry cùng request; két trống không gọi ví nhưng giữ audit/replay cũ.
- Trần passive chung từ bảng thật, collect không hoàn lại earned-day budget, ngày VN kế tiếp có budget mới và replay hôm trước không xóa két hôm sau.

## A1–A5 và kiểm thử tương thích

Mọi lệnh dài dùng deadline attachment; stdout/stderr và exit lưu dưới `/work/evidence/nxod/`. `INPUT=/work/attach/NXOd-in`, `OUT=/work/evidence/nxod`; BASE được chốt một lần trước sửa.

A1, cả hai exit 0:

```bash
node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"
```

`a1-inputs.log` ghi `INPUTS_OK NXOd 5`; `a1-requires.log` có đủ năm `REQUIRES_OK`. Hai export brand và ba factory hiện hữu đều được kiểm, không suy từ ancestry.

A3, kế hoạch trước khi chạy:

```bash
node "$INPUT/deadline.mjs" 180 node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json --no-cache
node "$INPUT/deadline.mjs" 1800 node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --no-cache
```

Plan `selected-plan.json`: `full=false`, 169/1291 tệp; danh sách đầy đủ `selected-list.txt`, lý do chọn trong JSON. Có đủ `tests/v2/i1c_solo.test.mjs`, `tests/v2/g8_solo.test.mjs`, `tests/v2/nx57_service_refresh_races.test.mjs`; không chạy lại các tệp đã phủ. Chỉ chạy nhóm được chọn, không chạy toàn suite hoặc glob rộng.

Kết quả A3: exit 1 do các lỗi kế thừa/môi trường ở bảy tệp, 0 lỗi mới hoặc owned. Dòng nguyên văn:

```text
TEST_SELECT pass=2198 fail=16 files=169 ms=1078353 skip=25
```

`selected.log` giữ toàn bộ kết quả, `selected.exit` giữ exit, `selected-failures.json` ghi từng tên lỗi cùng bằng chứng BASE và `selected-skips.txt` giữ nguyên 25 dòng skip. Không gọi các skip là đạt. Ba tệp tương thích bắt buộc đều PASS (`compatibility-results.json`); cả hai ca server G11 passive và các ca G20 store/wallet trong nhóm cũng đạt. Sau khi thêm báo cáo, kế hoạch `final-plan.json` vẫn `full=false`, 169 tệp, không thêm/bớt test (`final-plan-comparison.json`).

| Tệp lỗi | Số ca | Kết quả đối chứng BASE đúng tên / nguyên nhân |
|---|---:|---|
| `tests/club_form.test.mjs` | 1 | Cùng lỗi thiếu executable tại đường dẫn Chromium bị chặn |
| `tests/e10_hermetic_census.test.mjs` | 1 | Cùng mục có sẵn `tests/npc5/nk1b.test.mjs: host path` chưa có environment gate |
| `tests/gfx_xb2a_provides.test.mjs` | 1 | Cùng cạnh có sẵn `js/gfx/kits/ao_geometry.js -> js/gfx/kits/dialects.js` |
| `tests/sensitive_sites.test.mjs` | 1 | Cùng hash `js/jobs4/port/crane.js`: actual `9f95d248ec605aae188783ef0a72074bdd1b845782a3b9e588c20a64591f9a5e`, pin `1464f6d59caaa31125509325cd9dda35415d1831f81f685e78ef8d567c6a31e4` |
| `tests/v2/g9_phone.test.mjs` | 2 | Cùng lỗi executable bị chặn / validation `CHROME_PATH` |
| `tests/v2/nx34b_vehicle_templates.test.mjs` | 2 | Cùng thiếu nguồn Git ghim `60351fe1b63ffe550d243cd8e40ca925f8bc1599` trong snapshot |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | Cùng hook `NX08 session startup failed: {"code":1,"signal":null}` trước thân test |

Tên đầy đủ của cả 16 ca, source location, đoạn lỗi candidate và đường dẫn TAP BASE tương ứng ở `selected-failures.json`. Từng lần đối chứng có đúng một ca FAIL, 0 skip, không timeout/lỗi module; 16/16 khớp ở `inherited-all-results.json`. Không sửa test hoặc producer ngoài phạm vi để làm xanh các lỗi này.

Đề bài không yêu cầu browser và chỉ cho phép lifetime Chromium qua công cụ hộp. Trước A3 đã đọc các ca browser được chọn và đặt `CHROME_PATH` vào đường dẫn không tồn tại để ngăn chúng mở Chromium trực tiếp; cùng env dùng cho đối chứng BASE. `test-environment.txt` và `selected-browser-review.json` ghi rõ. NX08 tự thử khởi tạo owner nhưng hook không sẵn sàng; wrapper tạo trong `/tmp` thuộc mount `noexec` (`tmp-mount.txt`). Không có phiên Chromium thành công; census cuối trống (`chromium-final-census.txt`). Không xem lỗi/skip môi trường này là browser pass; không đo hiệu năng/GPU.

Các lỗi được chọn được chạy lại đúng tên trên clone scratch độc lập của BASE, không reset checkout hay thay đổi worktree khác. Mỗi lệnh được deadline 300 giây; cấu trúc lệnh, tên, exit, TAP nằm ở `inherited/*.command.json`, `inherited/*.exit`, `inherited/*.tap`. Phương pháp và hash ghi tại `baseline-method.txt`, `baseline-prepare.log`, `baseline-scratch.txt`.

A4: không đổi world/render; diag/GPU không áp dụng cho thay đổi giao dịch đồng bộ.

A5 chạy sau báo cáo, exit 0 (`a5-final.log`, `a5-final.exit`):

```bash
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"
```

Đạt đủ năm `REQUIRES_OK`, một `PROVIDES_OK`, `brandHits: []`, `FINAL_CHECK_OK NXOd`. Checker dùng `scanBrandText` và `validateAllowlist` thật, chính sách repo giữ nguyên. Tệp report được stage trước lượt cuối để diff stat gồm đủ ba tệp. `git diff --check "$BASE"` đạt; thống kê và danh sách cuối lưu `final-diff-stat.txt`, `final-changed-files.txt`. Tự đọc lại TASK/A1–A5 và đối chiếu từng mục tại `/work/evidence/nxod/self_review.md`; nếu tự soát sửa tracked file thì chạy lại A5. Kiểm nghiệm thu primer sau commit dùng `accept_check.mjs --tag NX62 --spec /in/task.md --report docs/NX62_REPORT.md --no-tests`: A3 đã chạy đầy đủ ở trên, không lặp các tệp đã phủ theo yêu cầu task; kết quả riêng ở `accept-check.log`/`accept-check.json`.

Phạm vi cuối chỉ gồm `js/v2/solo/passive.js`, tệp test mới và báo cáo này. Không fixture mới, asset, art, symlink, dependency, policy, runner hoặc thay đổi owner khác. Activities, Board API v1, fishing/kite, feature flags và số của owner không bị sửa. Không cài gói, gọi mạng, push/deploy, sửa lịch sử hoặc thêm nội dung thương mại.

## Giới hạn và bài học sẵn để bổ sung

- Hợp đồng đồng bộ chỉ hoàn tác thay đổi trong cùng store. Tác dụng ngoài store và mutation async diễn ra về sau nằm ngoài bảo đảm; không thêm hỗ trợ async.
- Ví G20 chụp economy lúc tạo: fixture retry cần wallet mới với bảng gốc, không sửa snapshot ví hoặc giới hạn production.
- Hồi quy phải đi qua producer và adapter thô thật; adapter I1 đã chuyển refusal thành throw nên chỉ chạy I1 không chứng minh được lỗi này.
- Luôn kiểm cả dữ liệu live, persisted bytes và số lần storage ghi khi xác minh transaction. Nested wallet/passive thay đổi trước lỗi cần được rollback cùng collection.
- Giữ thành công `undefined` của cổng legacy; chỉ từ chối `false` hoặc object có `ok===false`, sau khi loại thenable.

STATUS: GO
