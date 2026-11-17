# LT4V4AOR2 — kiểm thử trước, an toàn trẻ em 4v4

LT4V4_CHILD_SAFETY: FAIL F4/census chưa hoàn tất; oracle AOR cũ đòi DM tới người vẫn trong trận

Bản sửa bị giữ **NO-GO**. Các ca an toàn mới đã chứng minh lỗi trên BASE và được sửa, nhưng không được dùng kết quả đó để vượt cổng hồi quy chưa đạt. Không bật LT4V4 trong release 2. Không push, deploy, truy cập mạng ngoài, DB thật, GPU/browser, asset hoặc tác tử con.

## Nền, thời điểm và bằng chứng

- BASE dispatch/root: `2a5f0e7e35ca737da73799a3bda05332d93373c1` (snapshot noibo do hộp cấp; không thay bằng SHA calibration `a8d1d337` hoặc anchor `a3cca6a…`). Bắt đầu 17/11/2026 09:07:31 UTC; giới hạn 120 phút.
- Commit test trước sửa: `8b52c23fc0ca4262eba93d4faba351c4515959bf`. Nguồn cuối: `ab65097` (các commit production trước đó: `48e3d41`, `2dcf8a2`). Mọi commit đều cục bộ, tiếng Việt.
- E = `/work/evidence/LT4V4AOR2/`, ngoài repo. Bản báo cáo trong E giống nguyên byte tệp này. `start.txt`, `progress.md`, metadata `<lượt>.json` và log `<lượt>.log` giữ lệnh, cwd, SHA, exit, thời điểm. `final-production.patch`, `contracts.json`, `syntax.json` giữ hunk, hash và kiểm phạm vi.
- Đã đọc primer, CLAUDE.md, KNOWLEDGE.md liên quan, báo cáo AOR và toàn bộ FOLLOWUP/out được cấp. AOR.md/NOTES.md là lịch sử; không re-merge A/AF hoặc đổi migration lần nữa.
- `HPW_NO_DEPLOY=1`; Node v24.21.0, dependency server có sẵn, PGlite `memory`, tài khoản tổng hợp, fake alert sink. Không cài/sửa dependency. Không tuyên bố hiệu năng hoặc kết quả render.

## Tests FIRST và đóng băng oracle

Bốn tệp mới được chạy trên production BASE trước lần sửa đầu tiên. Sau khi sửa fixture thời gian mô phỏng, đã replay nguyên byte cuối ở worktree ghim BASE, chỉ thêm test và liên kết dependency. Lượt sai fixture không được tính làm đỏ hành vi. `base-pinned-plain.log/.json` và `base-pinned-preload.log/.json` đều kết thúc exit 1, hoàn tất toàn bộ test, trước commit production. Không đổi byte test sau đóng băng.

`frozen-tests.json` giữ SHA-256 của cả ba test và helper. `subtest-outcomes.json.gz` liệt kê **từng** subtest/parent: tên đầy đủ, assertion/oracle, tệp/hash, BASE đỏ/xanh, quyết định fixed/not needed, từng lệnh/cwd/exit/log/hash log và số dòng. Mỗi hàng còn trỏ tới assertion nguồn trích bằng AST trong `assertion-definitions.json.gz` và hunk trong `hunk-index.json`. `top-level-outcomes.md` là bảng dễ đọc. Đếm Node có gồm 72 parent của ma trận DM; không coi chúng là 72 tình huống độc lập bổ sung.

| Nhóm | BASE xanh | BASE đỏ | Quyết định |
|---|---:|---:|---|
| FU1: hỗ trợ tự hại | 3 | 5 | Chỉ vá 5 ca đỏ; 3 control xanh: not needed |
| FU2: DM | 103 | 1303 | Chỉ vá đường nhận/giao bản sao stale; các hàng xanh: not needed |
| FU3: admission | 37 | 89 | Vá ở server runtime/wire; các hàng xanh: not needed |
| Tổng Node | 143 | 1397 | Cùng phân loại ở plain và preload |

Lệnh mới bắt buộc (mỗi lệnh có `timeout -k 15s 900s`):

```sh
node --test --test-concurrency=1 server/test/m4_aor2_*.test.js
node --import ./tests/net/register.mjs --test --test-concurrency=1 server/test/m4_aor2_*.test.js
```

Các shell glob được mở thành danh sách tệp đầy đủ trong metadata. Mọi BASE control đã hoàn tất, không thiếu dependency, syntax, skip hoặc timeout làm giả đỏ. I/O wait được lấy từ ba control ghế BASE, công thức `max(5000, 3 × slowest)`, giới hạn 15000 ms; các lần BASE đều cho 5000 ms. `FU_IO_CONTROLS` ghi cả ba số thô. Không dùng wall-time làm cổng hiệu năng; hết thời gian là lỗi môi trường.

## FOLLOWUP → test → kết quả → hunk

| Mục / test | Assertion và BASE | Kết quả sửa / nơi sửa |
|---|---|---|
| 1 — `m4_aor2_selfharm`, “FU1 PARTY rejection keeps support and private evidence” | Đỏ: thiếu SUPPORT_LINE trước PRESET_ONLY; phải có filter/self_harm report + fake alert, 0 CHAT/DB PARTY/feed/sanction | `chat/index.js:722`, `gateway.js:1085`: entry chỉ hỗ trợ từ chối, kiểm membership/CAPS lại, không delivery |
| 1 — early SAY, LIVE/PAUSED PARTY | Đỏ: cổng sớm làm mất hỗ trợ; không đồng đội/đối thủ/spectator nhận lời tự hại | `gateway.js:1070` và entry hỗ trợ; evidence PARTY chỉ sender |
| 1 — throttled PARTY | Đỏ: burst đúng 2; +4999 ms chưa refill, +5000 ms được 1; lời thường 0 analysis/report, 1 report snapshot/5000 ms | `gateway.js:1048`, `chat/index.js:722`; không mở rộng handleRateLimited(PARTY) |
| 1 — valid quick.json / muted-repeat-oversize / invalid channels | Xanh: câu tích cực tới reader 12–15 không readFree; NFC/NFD/trim/prefix quá cỡ, fold report, outsider không evidence; SYSTEM/DM_SELF/99/nonmember/no CAPS đóng | **not needed**; giữ refusal codes, các assertion cũ và handleRateLimited nguyên byte |
| 2 — `m4_aor2_dm`, real dm.register lobby | Xanh: đúng 2 frame, DM_SELF=5/DM=3, fno 7/11, chung ref | **not needed** |
| 2 — LIVE/PAUSED/RESULT × sender/recipient/both × preset/free | Đỏ: BASE còn 1 hoặc 2 bản sao sau match entry; yêu cầu 0 cả DM lẫn DM_SELF, không deferred copy | `social/dm.js:85`, `:118`: chặn recipient trước chat record; delivery revalidate trước bản sao đầu tiên |
| 2 — 6×6 age × tea/code × trust 0/1/2 hai phía × preset/free | Ma trận oracle độc lập trust.js; hàng cho phép đã xanh giữ nguyên, hàng từ chối stale đỏ | Tái kiểm friendship hai chiều, trust/age hiện thời, freeDm/readFree, block, online/CAPS/preferences |
| 2 — unfriend/one-way/block/hidden/offline/CAPS/limbo/switch/grant races | Đỏ: trước kia vẫn có self-copy hoặc recipient copy; yêu cầu 0 cả hai | Dùng live route gates trước DM_SELF; giữ shadow/muted/self-harm trong nhóm hồi quy |
| 2 — gateway thật + leave/close | Đỏ: outside→participant trước route tạo CHAT/evidence; route/await/deliver race rò frame | Wire mới kiểm 0 CHAT/không tăng ring, đúng fno/ref sau actual LEAVE_MATCH/CLOSED. RESULT giữ flag tới khi clear |
| 3 — `m4_aor2_admission`, 6×6 band × none/one-way/mutual | Đỏ ở các cặp không hợp lệ; 0 seat/hold/move/start; cặp hợp lệ xanh | `match4v4/runtime.js:38`: 12+, ma trận queue/CALL với **mọi** người ở hai đội; exception friendship xác minh hai chiều |
| 3 — private code/incompatible third occupant/raw INVITE | Đỏ: lobby code không là friendship; bạn của inviter chưa chắc hợp người thứ ba; giữ BLOCKED trước AGE | Runtime admission trước reducer; không sửa engine.js; wire dùng metadata server, không tuổi do client khai |
| 3 — hold/accept/countdown/queue-turn/two SEATs | Age/friend/block thay đổi phải tái kiểm ở worker; BASE đỏ trừ held-block đã được chặn sẵn | `runtime.js:49`, `:60`, `:100`; `index.js:60`, `:155`, `:214`: facts kèm input và tick 250 ms, tiêu thụ pending trước tự START |
| 3 — 8 phút / daily playtime proxy / talent-trade OFF | Xanh: 479 từ chối, 480/481 cho vào; playtime outcome không rejoin/eligible; không P2P trade/talent hook; flags OFF | **not needed**; age_band/playtime/m4_settle chạy nguyên oracle trong nhóm bắt buộc |
| F4 — `rgclean3b_slice.test.mjs` | BASE không hoàn tất trong 300 s, không có assertion chức năng hoàn tất | Final cuối cùng `stable-f4` cũng không hoàn tất. Không sửa file/hash/manifest; không thể gọi PASS hoặc kế thừa số 3/5 hay 4 lịch sử |
| F4 — `rgclean3d_slice.test.mjs` | BASE lỗi trước subtest: không đọc được blob lịch sử `c189e81…:js/life2.js` | Final cùng lỗi module; **not needed** về production, nhưng F4 vẫn NO-GO |

Ma trận tuổi của oracle: 12–13 ↔ 12–13/14–15; 14–15 ↔ ba band minor; 16–17 ↔ 14–15/16–17; adult ↔ adult. Unknown/u12 luôn từ chối. Friendship code xác minh cho phép cặp 12+ khác band; admission dùng friendship server hai chiều. Free DM chỉ 16–17/16–17 hoặc adult/adult, sender freeDm và recipient readFree. Trust cả hai ≥1. Một chiều không phải exception. Các phase DM ở direct-route tests kiểm cùng invariant `inMatch4v4`; wire/runtime thật kiểm entry, RESULT và clear flag. Không trình bày nhãn phase của fixture thành ba trận server độc lập.

## Hồi quy, selector và giới hạn

Bộ mới cuối trên production `ab65097` đạt **1540/1540 plain + 1540/1540 preload**, exit 0, 0 skip/todo/cancel; `stable-new-plain.log/.json` và `stable-new-preload.log/.json`. Không đổi production hoặc test sau hai lượt này. `validation-summary.json` giữ nguyên lệnh, SHA, exit, số đếm và hash log của 17 lượt chính; `run-index.json` và `run-disposition.json` giữ cả các lượt trước, lỗi fixture/công cụ và lượt bị cắt, cùng lý do không dùng làm verdict.

| Lượt / log trong E | Lệnh và giới hạn | Exit / kết quả thực tế |
|---|---|---|
| `base-pinned-{plain,preload}` | Hai lệnh mới ở trên, `timeout -k 15s 900s` | Mỗi lượt exit 1; 143 xanh, 1397 đỏ hành vi; 0 skip/cancel |
| `stable-new-{plain,preload}` | Hai lệnh mới ở trên, `timeout -k 15s 900s` | Mỗi lượt exit 0; 1540/1540; 0 skip/todo/cancel |
| `stable-focused` | Lệnh focused bắt buộc, expand/dedupe 19 tệp, preload; `timeout -k 15s 1200s` | Exit 124; 1653 test: 1650 đạt, 1 trượt AOR, 2 tệp bị cắt. **Không hoàn tất** |
| `stable-focused-tail` | Preload, concurrency 1, `social_router` + `trust_ladder`; `timeout -k 15s 900s` | Exit 0; 18/18; 0 skip/todo/cancel; không cộng trùng với focused |
| `exact-preflight` / `selection.json` | Selector chính thức `--base 2a5f0e7… --json`, 60 s | Exit 0; FULL do helper có fanout >40; không chạy full suite |
| `stable-selected` | Manifest 45 tệp, runner chính thức, concurrency 1, `timeout -k 15s 2400s` | Exit 124; root 9/9, nhóm khác 73/73 hoàn tất. Server ghi nhận 1726 hàng đạt + 3 hàng trượt, chưa có summary server hoặc TEST_SELECT tổng; **không gọi là số đếm hoàn tất** |
| `stable-selected-tail` | Manifest bổ sung 4 tệp safety/trade/voice, 900 s | Exit 0; 19/19; dòng chính xác: `TEST_SELECT pass=19 fail=0 files=4 ms=117456` |
| `base-f4` / `stable-f4` | Hai tệp F4 nguyên byte, `timeout -k 15s 300s node --test tests/pages/rgclean3{b,d}_slice.test.mjs` | Mỗi lượt exit 124; Node có 2 mục cấp tệp, 0 đạt, 1 lỗi module, 1 cancelled; **0 assertion chức năng hoàn tất** |
| `base-nx197-census-replay` | Pinned BASE, chỉ tên census NX197, 600 s | Exit 1; lỗi harness/budget, không phải đỏ an toàn |
| `base-nx203-census-replay` / `final-nx203-census-detail` | Pinned BASE/final, chỉ tên census NX203, 600 s | Mỗi lượt exit 1; cùng lỗi coverage và snapshot keys; census chưa hoàn tất |
| `stable-brand`, `syntax-final`, `diff-check-final`, `stable-off-proof` | Brand 600 s; mỗi syntax 30 s; diff; OFF 30 s | Exit 0; brand 0 hit, syntax 9/9, diff sạch, cả hai cờ false |

Manifest bổ sung gồm `safety_chat`, `safety_selfharm_incitement`, `trade_switch`, `voice_gateway`. Các tệp còn lại ở cuối lượt tổng có kết quả hoàn tất từ focused/tail trên cùng hash production; riêng census và oracle AOR vẫn không đạt. `partial-selection.json` giữ các hàng quan sát của lượt 45 tệp; không dựng một dòng TEST_SELECT tổng khi runner chưa sinh ra nó.

Đã bắt một hồi quy do bản sửa ban đầu: `dm.test.js:123` trả NOT_FRIEND=11 thay OFFLINE=13 khi friend offline chưa có reverse cache. BASE control xanh; đã đưa reverse-cache check sau online/CAPS check. `base-regression-controls` đạt 2/2; `final-dm-offline-replay` đạt 1/1. Không đổi test cũ.

Oracle AOR `server/test/m4_gateway.test.js:145`, assertion `:166`, để **b** trong trận rồi chỉ cho **a** LEAVE_MATCH; sau đó đòi **b** nhận DM. BASE xanh, bản sửa từ chối đúng receive isolation và test chờ hết hạn. Đây là test hồi quy mới trượt với oracle trái hợp đồng nhiệm vụ; không gọi inherited red, không nới cách ly hoặc sửa oracle bị cấm. Không dùng timeout này làm đỏ an toàn: ca FU2 wire riêng xác nhận đúng 0 frame khi recipient còn trong trận và đúng hai frame sau actual leave/close. Cần xử lý oracle ở phạm vi được cấp riêng trước khi có thể GO.

Hai census NX197/NX203 của manifest mở rộng trượt ở `coverageErrors`, có `census_request_budget_exceeded` từ ngân sách nội bộ 240000 ms. Replay pinned BASE NX197 cũng có ba lỗi coverage (burst setup `/v1/goals`, `/v1/shop4`, request budget); số `newGaps` snapshot BASE 4, lượt tổng final 5, nên không giả chúng là bộ lỗi hành vi giống nhau. Cặp replay NX203 BASE/final chi tiết có cùng hai lỗi coverage, cùng sáu gap keys và cùng summary (open 14/resolved 26); lượt tổng final trước đó có ba lỗi coverage. `census-comparison.json` và JSON thô gzip trong `route-census/` giữ đối chiếu. Đây là **ENV/chưa hoàn tất ở cả hai phía**, không phải PASS hoặc bằng chứng để sửa production. Không sửa limiter/API, oracle hay trần thời gian nhằm che lỗi. Ngoài lỗi môi trường/lịch sử này, không công bố một bộ functional red kế thừa chưa kiểm chứng.

Preflight selector trả FULL vì helper mới có fanout >40. **SELECTOR_FULL_SKIPPED**; không chạy full suite hoặc npm server test. CLI chính thức `--files-from` còn mở rộng manifest 55 tệp thành 156, có các việc browser/ops/meta ngoài quyền. `E/select_safety.mjs --files-from E/selected-safety-files.txt` dùng **nguyên export runTests/loadSerial** của primer với manifest giới hạn trong `selection-rationale.json`, không sửa selector hoặc test. Đây là sai khác so với CLI nguyên mẫu; dòng TEST_SELECT hoàn tất của manifest bổ sung được ghi nguyên văn ở bảng trên. Các test C/UI planner không chạy vì không có hunk client/UI. F4 chạy đúng hai tệp, riêng biệt. Coverage bổ sung không biến lượt tổng timeout thành PASS.

## Phạm vi, migration, OFF và hợp đồng

Chỉ **5 production files** đổi: chat, gateway, social/dm, match4v4/index và runtime. Ba test FU + một helper riêng job. Không sửa party.js/client wire hoặc `server/src/net/**`; các hunk gateway/index/runtime cần B nối tuần tự khi tích hợp. Không sửa UI/HUD/CSS/content/modes/engine.js, trust thresholds, rewards/talents, protocol, packages, image/deploy/config hoặc test oracle cũ. KNOWLEDGE chỉ append khối job này. Không có tệp ngoài WRITE_SET cần thiết.

`contracts.json` chứng minh 13 source contracts đạt và 116 tệp được bảo vệ nguyên byte, gồm mọi SQL migration hiện có, protocol/trust/engine và flags. Toàn bộ client js/, CSS/content và manifest không có diff; vì vậy không có hunk chạm Activities, Board host API v1 hoặc split fishing/kite. Migration 248 life2 và 249 match4v4 giữ nguyên; 248_match4v4 không tồn tại; không cấp số mới nên không cần/không giả inventory host. `handleRateLimited` nguyên byte. Config `{}` cho `{enabled:false,penalty:false}`, không enablement.

REQUIRES_LOG của host không kiểm được từ snapshot: không có final_gate.log. Attachment xác nhận AOR merge `f88fc05fb`; không giả log B hoặc OWNER_APPROVED 08:04. Giữ HOLD_MERGE sau REL2_CUT và SRVIMG; image GAP giữ tới SRVIMGFU. Dependency proposal AOR/B không bị sửa. Activation vẫn cần merged PASS + STATUS GO; bản này chưa đáp ứng.

## Tự rà soát cuối

`E/self_review.md` ánh xạ T1/T2/T3/F4, policy, scope, contract và Provides sang PASS/FAIL kèm command/log/hash. `scope-audit.json` xác nhận 11 tệp trong WRITE_SET, 5 production, test/helper đóng băng, KNOWLEDGE append-only, không evidence/symlink/dependency hoặc oracle cũ bị sửa. Worktree BASE tạm đã được xoá sau replay; `pinned-base-audit.json`, `base-worktree-removal.json` và source snapshots giữ chứng cứ byte trước/sau, không mang cả repo/dependency ra E.

Provides PASS không được phát hành và không chạy lệnh grep-PASS như một cổng đạt. F4/census và lượt validation tổng chưa hoàn tất, còn oracle hồi quy trái chính sách; vì vậy kết quả chung là NO-GO. `accept_check` sau commit chỉ kiểm cấu trúc báo cáo NO-GO, không được diễn giải là duyệt an toàn hoặc phê duyệt bật tính năng.

STATUS: NO-GO: F4/census chưa hoàn tất; oracle AOR cũ mâu thuẫn cách ly DM
