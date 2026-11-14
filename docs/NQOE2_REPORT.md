# NQOE2 — dừng tại cổng diff pin

Ngày 14/11/2026. Nhánh `mac/NQOE2`. BASE duy nhất: `3ffc31524afddd9e4c6c9794f22722c3879ac5a1`. E = `/Users/macstudio/hp-world-work/jobs-out/NQOE2`.

**NO-GO: S kéo theo 60 file ngoài tập chứng nhận của job.** Giữ pin game A; chưa đăng ký NQ_FILES. Điều kiện Setup của task ghi rõ: “Diff P0 S only certified16 A/M … no D/R/unrelated” và “ancestry/hash/diff fail=>NO-GO”. Phê duyệt “Duyệt hết” của chủ dự án áp dụng gói 16 GLB Q2; không cung cấp chứng nhận cho 60 file khác trong lịch sử S. Không sửa sản phẩm hay tự mở ngoại lệ để qua cổng.

## A0 — nguồn, receipt và ancestry

| Giá trị | SHA / kết quả |
|---|---|
| BASE | `3ffc31524afddd9e4c6c9794f22722c3879ac5a1` |
| P0 = pin sống A | `0120be106238e95d8db230ce960061a1defa15ec` |
| C_NPCQBpin3 | P0; `none` = không publish; báo cáo NPCQBpin3 giữ A |
| C_Q2 = S dispatch | `9a994e2034d4d00d24049d52f73cdf63b73a698e` |
| Parent của Q2 | `23545943032b3dbdb0c66c1fcd4019b8ca086d08` |
| SHA256 manifest | `1cceb21f35625ad4b6e2f1682ae0334ad6a9d44339bba4898488314b4dc3c110` |
| SHA256 tar trong receipt/approval | `c8de1be8ce3cd1aa9148d9d43fe6daa845193d46062644d3caf3a3dfc22b34c5` |
| Local objects + ancestry P0/C_Q2/C_NPCQBpin3 → S | PASS, không fetch |
| Manifest `hp.nqocq2-bundle/1`, đúng 16 row chuẩn, full+lite | PASS |
| Manifest hash, expectedParent, parent/files/tar receipt và GO publisher | PASS |
| Blob SHA256/bytes tại S | PASS, 16/16; tổng 126381372 byte |
| Tất cả 24 điều kiện REQUIRES/REQUIRES_NOT/REQUIRES_LOG tại BASE | PASS |
| Cổng diff P0 → S | FAIL: 76 file, chỉ 16 file được chứng nhận NQO |
| T3 local+remote probe/PNG | CHƯA CHẠY: không có B vượt cổng pin |

Đã đọc CLAUDE.md, phần KNOWLEDGE liên quan, báo cáo D1–D5/NPCQBpin3/Q2 và toàn bộ các input được chỉ định qua MAC_ATTACH. Hash input: `E/attachments.json`. Chi tiết cổng: `E/requires.json`, `E/pin.json`, `E/pin-diff.txt`; lệnh và kết quả: `E/preflight.mjs`, `E/preflight.log`.

NQO_PUBLISHED: NQOCQ2=9a994e2034d4d00d24049d52f73cdf63b73a698e NPCQBpin3=none pin=0120be106238e95d8db230ce960061a1defa15ec
NQO_ASSETS_SHA: 9a994e2034d4d00d24049d52f73cdf63b73a698e (dispatch candidate; NOT CERTIFIED)

## Finding NQOE2-PIN-01 — OPS_PUBNQOCQ2R / NPCQBpin3R

Nguồn: `js/assets.js:45` còn A; attachment `publish/PUBLISHED.json:4` xác nhận parent Q2 là pin B đã bị NPCQBpin3 rollback khỏi game. Attachment `phaseD/final_gate.log:17058` chỉ xác nhận publish 48 NPCQB, không xác nhận NPCQBpin3 đã pin/chứng nhận B. `docs/NPCQBpin3_REPORT.md:3` ghi rollback toàn bộ về A. Không dùng pin2/route-F làm fallback.

Lịch sử local:

```text
0120be106238e95d8db230ce960061a1defa15ec (P0, pin game)
  → 29f55cf8c9503df4a52d5a077bcf6a0fbc598787 (GBDC: 12 KTX2 additions)
  → 23545943032b3dbdb0c66c1fcd4019b8ca086d08 (NPCQB: 48 lite replacements)
  → 9a994e2034d4d00d24049d52f73cdf63b73a698e (Q2: 16 GLB additions)
```

Repro, chỉ local/read-only:

```sh
git diff --name-status --no-renames 0120be106238e95d8db230ce960061a1defa15ec 9a994e2034d4d00d24049d52f73cdf63b73a698e
git log -4 --format='%H %P %s' 9a994e2034d4d00d24049d52f73cdf63b73a698e
```

Kết quả: 16 A `assets{,_lite}/n2/nq_*.glb`, 12 A `assets{,_lite}/gfx/tex/xd3d/*.ktx2`, 48 M `assets_lite/npc4_*.glb`. Ngoại lệ certified C_X rows absent P0 không áp dụng: C_NPCQBpin3=P0, 48 NPC paths đã tồn tại P0; GBDC không thuộc C_X của task. `git diff Q2^ Q2` đúng 16 additions nhưng không thay được diff bắt buộc P0→S.

Cần điều phối cung cấp S và thẩm quyền chứng nhận đáp ứng đúng cổng, hoặc sửa rõ hợp đồng kèm certification/receipt cho đúng 60 row. Việc publish hoặc thay storage thuộc gói sửa được giao riêng. Job này không tạo storage commit, không tự chọn S khác và không đổi pin game.

## 16 GLB — kiểm tra tĩnh độc lập

`E/glb_facts.json` đọc lại blob tại S, GLB header/chunks, accessor count và header ảnh nhúng. Cả 16 có đúng tám tên clip và 24 joint; full ≤29900 tris/map≤2048, lite ≤14900/map≤1024 và EXT_meshopt_compression. Mọi file <25 MiB; OVERSIZE_NEEDED: none. Đây là kiểm tra tĩnh, chưa chứng minh skinning, sole/slide/seam hay render native.

| Look | Full nam byte / tris | Lite nam byte / tris | Full nữ byte / tris | Lite nữ byte / tris |
|---|---:|---:|---:|---:|
| hs | 10003624 / 29898 | 4542808 / 13802 | 11180944 / 29897 | 5091800 / 13409 |
| hsw | 10607628 / 29898 | 4896192 / 13874 | 10761012 / 29897 | 4884668 / 12629 |
| cn | 11322372 / 29900 | 4902016 / 14038 | 12355228 / 29257 | 5637544 / 14853 |
| le | 10914308 / 29899 | 4991752 / 13585 | 9756572 / 29900 | 4532904 / 12512 |

## A1–A2 — census và regression đỏ trước thay đổi

Census dùng đúng `git grep -n -E` của task tại BASE ghim: 391 hit; mỗi hit có quyết định trong `E/census_decisions.json`, nguyên văn ở `E/census.txt`. Không đổi các oracle pin lịch sử hoặc N2/OVERSIZE. Chưa có B nên không tuyên bố đã kiểm các test với pin S.

Regression mới giữ trong E để không commit một test sản phẩm chắc chắn đỏ khi cổng an toàn đã từ chối pin. `E/required_registration.test.mjs` có statement đầu tự nạp register, các import repo sau đó dynamic. Chạy plain Node và với `--import ./tests/net/register.mjs` trên BASE ghim: mỗi lượt 0 pass / 3 assertion fail / 0 skip / 0 todo, đúng thiếu NQ_FILES, pin còn A và diff thừa 60 row; không phải loader error. `E/base_red.tap`, `E/base_red_preload.tap` và hai file `.exit` lưu kết quả. Đây là bằng chứng RED theo yêu cầu, **không có bản GREEN nghiệm thu**.

Không thêm `tests/nq/nqoe_cert.test.mjs`, `nqoe_lib.mjs` hoặc `nqoe_cert.mjs` khi đầu vào pin đã bị từ chối. TASK 1–3 và A2 final 0 fail/skip/todo chưa hoàn thành. Các công cụ chứng nhận và ± fixtures của task còn phải được thực hiện khi gỡ cổng; không giả lập số đo hoặc commit runner chưa được kiểm.

## TASK 4–8 — chưa chứng nhận native

Không tạo B hay khởi chạy các stage GPU/diag/tour của NQOE2. Test hiện có do selector chọn vẫn chạy đúng chế độ headless/fixture của runner. Do pin gate FAIL sớm, tất cả stage chứng nhận phụ thuộc chưa chạy; đây không phải lỗi chờ slot hay timebox.

| Stage | Trạng thái | Phần còn thiếu |
|---|---|---|
| PERF T1/T2M/T3 | CHƯA CHẠY | 8 remote × 3 cảnh, fresh boots, ABBA 5 cặp, Metal/tier/profile/viewport/S, ≥400s, stats.window/bytes |
| ANIM | CHƯA CHẠY | 8×8 clip, T3 full/T1 lite, input thật, mọi gate slide/gap/seam/pop/sit/wave/phone và sheets |
| DRAPE | CHƯA ĐO LẠI | cn nam/nữ, le nữ: stretch/skinning và crop native; chưa có body-only đã ship |
| WEAR/scope | CHƯA CHẠY | local/remote/phòng/xe/far, logo/tag/navy/stripe/ΔE00/accessories |
| diag A/B | CHƯA CHẠY | diagDelta không lỗi mới |
| waterbfs A/B | CHƯA CHẠY | so kết quả bỏ timings |
| tour B | CHƯA CHẠY | chụp và xem mọi ảnh |

Q2 đã ghi DRAPE_FAIL cho cn nam/nữ và le nữ, full+lite (`docs/NQOCQ2_REPORT.md:120`). Giữ là finding kế thừa của NQOCQ2R, không coi đây là phép đo NQOE2 mới. Owner approval chấp nhận lỗi hình lần 1 nhưng không chuyển gate tự động thành PASS; áo mùa đông không có miễn trừ drape. GPU/profile/inherited: **không có số đo**. Không có claim T1 zero full requests, 0 NQ errors, anim 8×8 hoặc map-wide PASS.

NQO_PERF_T1: FAIL
NQO_PERF_T2M: FAIL
NQO_PERF_T3: FAIL
NQO_ANIM: FAIL
NQO_MAPWIDE: FAIL
DRAPE: BODY_ONLY_NEEDED nq_cn_male nq_cn_female nq_le_female (Q2 finding; NQOE2 native stage unrun)
VISUAL_REVIEW: CLAUDE_PENDING
IPHONE_CHECK: OWNER_PENDING

## A4 — kiểm thử chọn lọc

Môi trường: macOS native arm64, Node v24.22.2. Không chạy full suite.

| Lượt | Kết quả | Bằng chứng E |
|---|---|---|
| `dl 600 node tools/check_assets.mjs`, A/P0 | exit 0, 100 URL full+lite ĐỦ | check_assets_A.log |
| Regression RED mới, plain + preload | Mỗi lượt 0/3/0/0 (pass/fail/skip/todo), đúng assertion pin/registration/diff | base_red.tap, base_red_preload.tap |
| A4 literal regression list, preload/concurrency 1 | 763 pass / 1 fail / 10 skip / 0 todo | regression_literal.tap |
| Cùng A4 list trên worktree BASE ghim | 763 pass / cùng 1 fail / cùng 10 skip | regression_base.tap, regression_comparison.json |
| `dl 300 node tools/ci_brand_grep.mjs` | exit 0, 0 hit, 77 allowed, 0 stale | brand.log |
| `iphone15promax-lan` URL helper | exit 0, chỉ in mẫu private LAN; không server/GPU | iphone-url/summary.json |

Failure A4 là `tests/pages/glb_parts.test.mjs:156`, cùng 43 dòng source-context (42 distinct) và một missing reference `docs/gfx/sampler_budget.json`, theo đúng thứ tự ở A và HEAD. Bản so sánh giữ cả hai occurrence trong TAP; không sửa validator, Pages builder hay oracle. Mười skip là fixture NQOD5_MESHY có sẵn, không tính thành nghiệm thu trang phục mới. `tests/npcqbpin_publish.test.mjs` được nêu trong task nhưng không tồn tại trên BASE/HEAD: literal command không thực thi được một pin-publish test tại đường dẫn đó. Ghi rõ thiếu này, không thay bằng pin2 hoặc test khác.

Selector JSON dùng attachment; lệnh --run dùng canonical primer theo MAC HOST RULES. Hai script SHA256 giống nhau: `b787c706c256b349470c836de819baa09b98d29c7464513dee1170555298c01a` (selector_identity.json). Mỗi lệnh có deadline 5400s (90 phút), bao gồm thời gian chờ shared slot. Chọn 45/1811 file, `full=false`, `TEST_SELECT_WAIT 1 slot=4/6`; Darwin quarantine giữ nguyên trong log, thuộc base/env và CI Linux chạy lại. Các test hiện có được chạy nguyên lựa chọn/cờ headless của runner, không tự loại browser. Các ca Pages dùng dry-run/stub Wrangler, không deploy thật.

```sh
node /Users/macstudio/hp-world-work/jobs-out/NQOE2/deadline.mjs 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 3ffc31524afddd9e4c6c9794f22722c3879ac5a1 --run --no-cache
```

Dòng TEST_SELECT thực, exit 1:

```text
TEST_SELECT pass=736 fail=3 files=44 ms=530538 skip=8
```

Cả ba failure đều có control BASE khớp; không phải lỗi mới của ba tài liệu thay đổi:

| File:line | Failure | Control BASE / phân loại |
|---|---|---|
| tests/v2/i1e_activation.test.mjs:153 | `ENOENT: scandir /proc` | Cùng exception/stack; base/env; base-i1e.tap |
| tests/pages/build_pages.test.mjs:175 | Plan còn 43 source-context rows + missing sampler-budget reference | Cùng toàn bộ findings; base/pre-existing; base-pages.tap, pages_comparison.json |
| tests/pages/build_pages.test.mjs:449 | Auth-guard fixture mong exit 2, build refusal trả exit 1 | Cùng `1 !== 2`, cùng findings; base/pre-existing; base-pages.tap, pages_comparison.json |

8 skip do test hiện có được giữ trong log, không tính là nghiệm thu; không thêm skip. Quarantine Darwin là một file không chạy trong 45 selection, nên tổng thực là 44. Không bỏ thêm file, không chạy full suite. Lỗi base/env ở đây không phải lý do NO-GO; cổng pin 60 asset và thiếu nghiệm thu native mới là lý do.

I1e (`tests/v2/i1e_activation.test.mjs:153`) đỏ vì `ENOENT: scandir /proc`; control cô lập trên BASE cũng đỏ cùng exception/stack (base-i1e.tap). Sau khi test đã in failure, dọn đúng hai detached fixture của mỗi lượt: đối chiếu PID/birth time, ancestry từ shell/controller do phiên này tạo và cwd trong worktree/base riêng trước từng SIGTERM. Audit: selector-open-log-processes.json, selector-descendants-before.json, selector-fixture-cleanup.json, base-i1e-owner.json, base-i1e-cleanup.json. Không signal theo tên/port/base SHA hoặc tác động job khác. Giữ nguyên failure, không waive/skip test để đổi kết quả.

## A5 — phạm vi, rollback và việc cần quyết

Phạm vi cuối chỉ `docs/NQOE2_REPORT.md`, `docs/NQOE2_IPHONE_CHECKLIST.md`, cùng đoạn mới §5.8 NQO trước §5b trong KNOWLEDGE.md (≤24 dòng, không xóa nội dung). Runtime/pin/asset sizes/N2/OVERSIZE giữ byte BASE. Bằng chứng, regression đỏ và scripts chỉ ở E. Worktree base tạm được gỡ sau controls; kết quả và kiểm tra phạm vi trong E/scope.json và E/self_review.md. Không push/deploy/release, fetch, install, paid API, child agent, đọc credential/auth home hoặc signal tiến trình ngoài phiên.

**Vướng gì:** S hợp lệ cho riêng 16 GLB Q2 nhưng chưa hợp lệ theo phạm vi diff từ pin sống A. **Tính gì:** giữ A, không tạo đăng ký có URL thiếu ở A; điều phối giải quyết ancestry/certified-row contract trước khi chạy lại TASK 1–8. **Cần quyết gì:** thẩm quyền/certification cho S đáp ứng cổng; map-wide cần server ON + `NQ_LOOK_ENABLED=true` do chủ dự án vận hành; câu hỏi dưới 18 tuổi của D4 vẫn thuộc owner. Checklist iPhone là việc chờ chủ dự án, không phải xác nhận đã thử.

Rollback: pin hiện tại đã là P0 `0120be106238e95d8db230ce960061a1defa15ec`; không có pin tạm cần hoàn tác. Nếu bỏ tài liệu của job, revert commit trên nhánh riêng; không đổi storage hoặc receipt/log publish.

## Test oracles updated

Không có. Chặn do 60 asset rows ngoài tập chứng nhận, không chỉ do oracle pin cũ; ngoại lệ host cho oracle không gỡ được cổng này.

## Incidental

Không có.

## NQOE2 (2026-11-14)

Receipt đúng cho một bundle không chứng minh toàn bộ ancestry của pin sống. Luôn so P0 thực tế với S trước khi đăng ký URL hoặc lấy số GPU; đọc trạng thái rollback của dependency, không suy pin B từ một dòng publish hay merge. Ghi riêng kiểm tra GLB tĩnh, lỗi được owner chấp nhận và stage native chưa chạy.

STATUS: NO-GO: P0→S contains 60 uncertified asset changes; registration, pin and native certification not completed
