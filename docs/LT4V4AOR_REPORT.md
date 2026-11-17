# LT4V4AOR — tích hợp quick-chat đội 4v4 và bằng chứng REPORT

Base ghim duy nhất: `7a7b9558d9cad4d7bc38f76cecb6f33192792a86`. Nhánh: `mac/LT4V4AOR`. Commit nhập nền: `764b63bca4a08f49844f688b406f89d80fb0a597`; commit triển khai: `fa65bc3d6`; chuẩn hoá import test: `38603a415` (commit báo cáo xem lịch sử nhánh). Máy Mac arm64, Node v24.22.2; GPU=0 theo R1. Bằng chứng E = `/Users/macstudio/hp-world-work/jobs-out/LT4V4AOR/`; mọi tên log dưới đây tương đối với E.

Đã nối PARTY qua `chat.handle`, giữ moderation/rate/duplicate dùng chung và privacy theo audience tại lúc gửi. PARTY chỉ là câu quick.json do service kiểm lại, kể cả tài khoản freeSay. REPORT giữ bằng chứng cho người nhận thực, nhưng PARTY không tăng bậc phạt tự động. R2 giữ SAY/home thắng khi báo cáo không có chatRef. R4 từ chối kênh khác ở phía người gửi trong trận và giữ hỗ trợ tự hại cho đường DM/BENCH tới chat.handle.

## Nhập nền, migration và phạm vi

Ref Mac `fix/LT4V4A` thực tế trỏ `bfb6911158eaeba5b8701fcc5e3c05b6c55f5b10`, không phải đầu bàn giao. Đã merge trực tiếp đúng `b9d322d8ad5ec5aaf1b600cadd5024a4fbc84a24` bằng `--no-ff`; không nhập LT4V4AF. Log: `merge.log`.

Xung đột thực tế có ba tệp:

- `KNOWLEDGE.md:28987` tại lúc merge: hai khối append DACAU2A và LT4V4A; giữ cả hai. Khác dự báo R3 rằng tệp này sẽ sạch.
- `tests/pages/rgclean3b_slice.test.mjs:345` tại lúc merge, hiện `:345`: giữ cả const shuttleInclude và match4v4Include; for-list là union đúng R3.
- `tests/pages/rgclean3d_slice.test.mjs:236` tại lúc merge, hiện `:236`: cùng cách giải quyết. Union cả hai là `[namesakePhotoInclude,campusInclude,schoolInclude,culturalInclude,maleIdleInclude,idleInclude,classroomPhotosInclude,shuttleInclude,match4v4Include]`.

Các tệp js/net/net.js, server/src/admin/erase.js, server/src/main.js và tools/pages_manifest.json merge sạch, giữ cả hai phía. Không có xung đột khác. AOR không chỉnh thêm gateway/main/protocol/codec/economy/voice/settle, SQL, client, nội dung, talent hay asset ngoài các hunk nền đã nhập. Hai file gateway/settle test chỉ nối ca mới; assertions cũ giữ nguyên. `scope-audit.json` kiểm phạm vi, additions-only, handleRateLimited không đổi và tìm neo mặc định vẫn home-only.

Migration chọn **249**, là số trống và không dành trước; 246/250/262/263 không dùng. `248_life2_rod_compensation.sql` giữ nguyên. `248_match4v4.sql` → `249_match4v4.sql`, đúng 2.118 byte và SHA-256 `82716cc19f0bec68aea066d362efdf570c1207134a53db254bd777b371d47ccd`, byte-identical với SQL b9d322d8a (`migration-byte-proof.json`). `m4_migration_unique.test.js:5` kiểm listMigrations không throw, version duy nhất và đúng một match4v4 SQL.

**Lưu ý DB dev theo R10:** DB Postgres bền vững nào từng áp dụng 248_match4v4 của lượt LT4V4A phải reset. Ở DB đó, migration 248 life2 sẽ bị bỏ qua với cảnh báo checksum và 249 sẽ lỗi “table exists”. Production chưa từng có migration 4v4 này vì chưa được gộp/phát hành; các cờ vẫn OFF. PGlite memory của test không bị ảnh hưởng. Không sửa runner hoặc SQL để che va chạm.

## Các hunk C/P trước → sau

Dòng “trước” là trên nền LT4V4A vừa nhập; dòng “sau” là trên nhánh bàn giao.

| Hunk | Trước | Sau / vị trí |
|---|---|---|
| C1 | options :110 và register :1184 chưa có match4v4 | dependency lazy, vắng service đóng PARTY — `server/src/chat/index.js:111`, `:1219` |
| C2 + R8 | :729 allowlist chỉ SAY/BENCH/DM | PARTY cần ctx.matchPhrase===true, SOCIAL1+M4, partyCheck hợp lệ và cùng teamKey; thiếu hàm/throw → CHANNEL có warn, trước rate/ring/analyze — `chat/index.js:746` |
| C3 | :762 ctx.matchPhrase bypass mọi kênh | PARTY luôn cần pc.phrase hợp mode; SAY/BENCH/DM chỉ dùng presetId như cũ — `chat/index.js:793` |
| C4 + R4 | :745 mute sau cut, chưa có match gate | thêm inMatch4v4/non-PARTY → rejectSupport trước mute; ban/analyze/mute/empty/length/preset/rate/duplicate/digits/filter/shadow còn thứ tự cũ — `chat/index.js:775` |
| C5 | :658/:807 chỉ có home, PARTY có thể giữ x/z ctx | party key + audience; support [sender], shadow [sender], thường dedupe(sender + ctx.audience∩teamIds), tối đa4; x/z null, toAccount/bench null — `chat/index.js:671`, `:839` |
| C6 + R8 | :173 persist mọi non-home, :1020 feed chưa chặn PARTY | cả persist và feed chặn party hoặc channel2; erase gỡ id khỏi audience — `chat/index.js:174`, `:1008`, `:1054` |
| C7 | :226 insider chưa biết PARTY | audience gửi là ranh giới insider, không phụ thuộc membership hiện tại — `chat/index.js:228` |
| C8 + R2 | :245 chỉ home tìm neo; default context chưa có PARTY | giữ nguyên home-only :247; chỉ chatRef PARTY mở nhánh cùng key/window/insider :274; default SAY thêm PARTY của target mà reporter đã nhận, dedupe ref:at, bỏ radius cho PARTY :324/:339; SQL IN(0,1) không đổi |
| C9 + R2 | :558–566 ring chỉ có home/SAY | PARTY là fallback; SAY/home hợp lệ luôn thắng; đường chatRef không đổi — `chat/index.js:572` |
| C10 | :854 target-null chưa biết PARTY, :886 presetId quyết counts | target-null chỉ insider; PARTY luôn counts=false — `chat/index.js:887`, `:920` |
| C11 | :704 handleRateLimited chỉ SAY/BENCH/DM | giữ nguyên byte toàn method; PARTY vẫn CHANNEL — `chat/index.js:721`, test `m4_chat_party.test.js:241` |
| P1 + R7 | route kiểm phrase inline, recipients mới chặn block | check() trả teamKey/teamIds/mode/key phrase; recipients có conn/active/SOCIAL1/M4/two-way block như deliver; ctx audience+x/z null; deliver không đổi — `server/src/game/match4v4/party.js:5`, `:18` |
| P2 | members chưa có key, RESULT vẫn trả membership | key theo channel+ref/lobby+team; cùng channel, skip result, không rơi về lobby khi còn inMatch4v4; export partyCheck — `server/src/game/match4v4/index.js:71`, `:77`, `:218` |

## Bằng chứng trước/sau

`replay_before.py` lập bằng chứng trước/sau ban đầu. Sau khi selector kết thúc, `finalize_party_test_imports.py` chuẩn hoá import T2, giữ nguyên toàn bộ body/assertion (SHA-256 `75e789fc9318deac6607c5d7dbaf694d4611545c417ba51acae35b3caff7e080`), chạy lại T2/R2 trên đúng byte test cuối bằng cách thay tạm ba file C/P bằng blob sau merge rồi phục hồi trong finally. Chỉ đổi migration sang249 trước các PGlite baseline để không che lỗi PARTY bằng lỗi duplicate248. `before-results.json` ghi exit và hash test; không tính lượt fixture thiếu log.info ban đầu làm bằng chứng đỏ.

| Gate | Trước | Sau |
|---|---|---|
| T1 assertion cũ không sửa | `t1-before.log`: 0/1, “validated PARTY was rejected … [[8,0]]” | `t1-after.log`: 3/3 gồm T1 + LIVE/RESULT + gateway DM/LEAVE_MATCH; `focused-m4-server.log` cũng xanh |
| T2 a–n, byte cuối | `t2-before-final.log`: 0/14; delivery CHANNEL, bypass k hoặc DM n còn nhận; mỗi ca có positive control theo R6 | `t2-final-plain.log`, `t2-final-register.log`:14/14 mỗi chế độ, đúng byte bàn giao; cả14 cũng xanh trong selector |
| Migration trên cây merge chưa rename | `migration-before.log`: duplicate version248 | migration mới xanh cùng nhóm server |
| Regression trên BASE ghim | `fails-on-pinned-base.log`: exact new test đọc DB/migration code của7a7b9558d, thiếu249_match4v4, đỏ 0/1 | bản sửa xanh; không dùng local noibo |
| R2 bản đề xuất cũ | `r2-draft-m-before.log`: PARTY-first anchor/scan làm counts=false, ca m đỏ 0/1; variant/patch trong `r2-draft-only.patch` đã bỏ | ca m xanh, SAY counts=true, context có SAY và PARTY |

## Bảng ca T2

Tệp `server/test/m4_chat_party.test.js:1` tự nạp register trước mọi module repo (13 import động), chạy được plain lẫn preload. `final-preload-results.json` giữ hash body/assertion không đổi, exit và lệnh của từng gate. Migration regression chỉ dùng Node/fs và migrate.js, không cần js/** hoặc Three. T2 boot thật PGlite với feature ON; createChat riêng có đồng hồ giả. Observer Array.push chỉ chạm pha record đồng bộ và được phục hồi trước await, để kiểm object RAM thật mà không thêm API production. h dùng target mới cho từng đường báo cáo; j dùng cùng reporter nhưng target SAY khác và tiến đồng hồ >REPORT_RATE_MS, không đụng REPORT_DUP_MS. Positive control hết hạn EVIDENCE_MS trước block/shadow để dòng cũ không cung cấp fallback hợp lệ.

| Ca / dòng | Nội dung được ghim | Kết quả |
|---|---|---|
| a :94 | 14–15 preset-only → teammate readFree=false nhận channel2/ref; đối thủ, spectator, outsider, limbo, thiếuM4 không nhận/không evidence; audience đúng người nhận, x/z null, intersect/dedupe/luôn sender; 0 PARTY DB đối chứng1 SAY cùng flush; không feed | PASS |
| b :117 | route và ctx giả + free text bị PRESET_ONLY ở cả preset-only/freeSay18+; không ring/rate; ba phrase hợp lệ vẫn qua; mode/phrase và NFC+trim được kiểm lại | PASS |
| c :132 | positive member, nonmember NOT_SEATED/direct CHANNEL, wrong key/ctx không boolean CHANNEL, RESULT không delivery/ring; gateway ca :120 kiểm LIVE rồi RESULT thật | PASS |
| d :144 | SOCIAL1+M4 positive; thiếu từng caps, feature OFF/no service, thiếu hàm/throw đóng CHANNEL, không ring/bucket | PASS |
| e :159 | block DB và session, cả hai chiều → không nhận/không audience/không evidence | PASS |
| f :172 | mute có retryAfter, ban như SAY, không record; shadow chỉ sender và teammate không evidence | PASS |
| g :191 | PARTY/SAY chung burst; RATE, 30s DUPLICATE, slow mode dưới10phút | PASS |
| h :203 | teammate có chatRef, target-null/chatRef, không chatRef; evidence=true/counts=false; context channel2/mark đúng; vẫn đúng sau rời membership | PASS |
| i :214 | teammate evidence=true đối chứng; opponent/spectator/outsider evidence=false, context không channel2 và không PARTY ref; target-null UNKNOWN_TARGET | PASS |
| j :225 | ba teammate trusted/IP khác: PARTY không sanction; cùng ba người báo target SAY khác → mute600s | PASS |
| k :241 | ctx.matchPhrase không bypass SAY/BENCH/DM; SYSTEM/DM_SELF/99 và handleRateLimited(PARTY) CHANNEL | PASS |
| l :251 | erase teammate gỡ audience; erase sender gỡ dòng | PASS |
| m :261 | lobby không inMatch; SAY non-preset rồi PARTY nhận được, report netId không ref giữ SAY evidence/counts=true và cả hai dòng context | PASS |
| n :272 | friend free-DM trong trận CHANNEL, không delivery/ring/token; self-harm có support và owner filter row; sau leave/lobby DM nhận; wire thật ở gateway :145 | PASS |

## Kết quả T3–T6

Kết quả tập trung: T3–T4 **219/219**, server m4 **29/29 plain + 29/29 preload**, T2 cuối **14/14 mỗi chế độ**, shared a_* **33/33 plain + 33/33 preload**, durtext **8/8**. `focused-results.json` lưu lệnh chính xác và thời gian; log `focused-T3-T4.log`, `focused-m4-server.log`, `focused-m4-server-register.log`, `t2-final-plain.log`, `t2-final-register.log`, `focused-m4-plain.log`, `focused-m4-register.log`, `focused-durtext.log`. T3 cũ không đổi; các route/census T4 đều nằm trong lượt219. Hai rgclean theo R3:18/22 đạt,4 lỗi giống BASE (hai parser soloLifeWalletRef và hai hash manifest5d2ba3…≠3a7f4d…); `focused-rgclean.log` và `base-rgclean.log`. Không có lỗi mới do union.

`node-check.json`:8 file AOR JS/MJS xanh; `node-check-merged.json`:49 file JS/MJS đổi so với BASE (kể cả merge, hai rgclean) xanh. T2 cuối kiểm lại cú pháp xanh ở `node-check-final-party.log`. Không chạy npm server test riêng hoặc full suite repo (R1 thay T6).

Đã chạy **đúng một** lượt selector đầy đủ, timeout11.700s (>90phút), trên nguồn cố định `fa65bc3d6`; sau khi kết thúc chỉ chuẩn hoá import của test T2 như trên, không đổi production hoặc assertion. Các ca bị ảnh hưởng được kiểm lại cả hai chế độ, không chạy lại selector/full suite.

```text
timeout 11700 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 7a7b9558d9cad4d7bc38f76cecb6f33192792a86 --run
TEST_SELECT_INFO base=7a7b9558d9cad4d7bc38f76cecb6f33192792a86 changed=55 selected=909/1964 full=no graph_ms=657 parsed=5575 reparsed=0
TEST_SELECT_WAIT 3 slot=4/6
TEST_SELECT pass=10164 fail=177 files=908 ms=4354148 skip=52
```

Exit1 vì177 lỗi có sẵn/BASE-env trên80 tệp; **0 lỗi mới của AOR**. `failure-classification.json` phân loại80/80, không có pending. Tổng72phút35s; hoàn tất toàn bộ danh sách, không có tệp chưa chạy hoặc cắt theo hạn R1. Log nguyên vẹn: `test-select.log`, `test-select.stderr`, `test-select-result.json`.

| Nhóm selector | Pass | Fail đã đối chứng | Skip/todo |
|---|---:|---:|---:|
| root/net | 2060 | 13 | 24 |
| V2 | 2565 | 128 | 5 |
| Pages/wave7/mapdata | 653 | 26 | 0 |
| other | 1362 | 6 | 15 |
| server | 3524 | 4 | 8 |

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` do fixture Linux /proc không an toàn trên Mac; là base/env, laptop CI chạy lại trên Linux. Vì vậy909 được chọn và908 tệp thực chạy. T1 nguyên bản,14 ca T2, migration và NX112 nguồn cố định đều xanh trong selector. Không có SELECTOR_FULL_SKIPPED vì full=no.

## Phân loại lỗi BASE / môi trường

Đã đối chứng mọi tệp lỗi ngoài phạm vi trên đúng BASE ghim. Bảng dưới tóm tắt; `failure-classification.json` liệt kê đủ80 tệp, log đối chứng và lý do riêng.

| Nhóm đã đối chứng | Lỗi giống BASE / bằng chứng |
|---|---|
| E10 hermetic census | Hai test ACTGEAR2 chưa khai contract môi trường; `base-e10-native.log` |
| NX34a lifecycle | SyntaxError khai trùng soloLifeWalletRef tại js/life_solo.js:7; `base-root-env.log` |
| NPC4 GPU queue | Giá trị default250≠3000 trên Mac; `base-root-env.log` |
| NPCIDLE3/4 | SHA character drift đã có sẵn; `base-root-env.log` |
| NX86 negative fixture (4 ca) | Thiếu Linux prctl; `base-nx86-complete-env.log` |
| PHONEACT (4 ca) | Cùng SyntaxError soloLifeWalletRef; `base-phoneact.log` |
| V2 G1/G20/G3/G4/G7/G8/G12/I1c/I1d (18 tệp) | Cùng parser soloLifeWalletRef; riêng G5b sai số geometry rất nhỏ trên arm64; `base-v2-known.log`, `base-v2-result.json` (45 pass/44 fail) |
| V2 bổ sung I1h/NX*/V2DEF (27 tệp) | Parser có sẵn và NX21 kéo theo; NX75 Linux /proc+prctl, NX76 thiếu /opt/box/game-shot.mjs; `base-v2-extra.log` (52 pass/59 fail), `base-v2-tail.log` (5 pass/18 fail) |
| I1e offgraph + NX07 scope | Parser cũ và Linux supervisor; `base-v2-i1e-nx07.log` (0 pass/3 fail) |
| NXJc rendered | Hai assertion không có real-page/saving rows vì boot không đạt; `base-nxjc.log` (0 pass/2 fail, headless qua gpulock/Metal, 301s) |
| I1e activation (2 ca) | ENOENT /proc và host provenance; `base-i1e.log` (9 pass/2 fail), `base-i1e-result.json` |
| rgclean3b/3d (4 ca) | Hai parser soloLifeWalletRef và hai hash manifest giống hệt BASE; `base-rgclean.log` (18 pass/4 fail) |

Fixture I1e hiện hữu để lại đúng hai Node setInterval do /proc không có trên macOS. Đã dừng riêng hai PID34920/34916 của selector sau khi kiểm lại ancestry về wrapper của job và cwd trong worktree ngay trước mỗi SIGTERM (`selector-i1e-cleanup.json`); file test tiếp tục tự kết thúc với lỗi môi trường, không được tính xanh. Lượt đối chứng BASE có cùng lỗi và cũng chỉ dọn hai fixture con đã kiểm quyền sở hữu (`base-i1e-result.json`). Không signal runner hay tiến trình của job khác.

Toàn bộ49 tệp V2 đỏ đã chạy đối chứng:44+59+3+18+2+2=128 lỗi, đúng bằng128 lỗi của nhóm V2 trong selector. Danh sách tệp và ca: `v2-failed-files.json`, `selector-v2-details.json`; nguồn từng test đã kiểm byte với blob BASE trước khi chạy. Bốn nhóm đầu có173 lỗi đã đối chứng (root/net13, V2 128, Pages26, other6); cộng4 lỗi server =177.

Đối chứng “other”: `base-other-known.log` 39 pass/5 fail trên NQ13/NQCLASS2/NQDANHNHAN1/shuttle; `base-other-nx182.log` 12 pass/1 fail, cùng lỗi gdd_trace parser. Danh sách chi tiết mỗi tệp → log, lý do và byte test so với BASE nằm trong `failure-classification.json`.

Baseline sparse có hai lượt fixture chưa đủ: NX86 thiếu mac-kit ban đầu (không dùng hai lỗi phụ; lượt `base-nx86-complete-env.log` mới là đối chứng), và build_pages thiếu `.github/workflows/deploy-pages.yml`. Đã phục hồi đúng blob BASE (`base-fixture-workflow.json`), chạy riêng mirror control xanh 1/1 (`base-pages-mirror.log`); không gọi các lỗi fixture thiếu này là lỗi của sản phẩm hay lỗi base/env của selector.

Đối chứng Pages: `base-pages-known.log` 83 pass/21 fail, trong đó20 lỗi tương ứng selector và1 lỗi thiếu workflow đã loại sau đối chứng mirror xanh; cộng4 lỗi đã chứng minh ở b/d và2 lỗi rgclean3n (`base-pages-n.log`,9 pass/2 fail) =26 lỗi Pages của selector. Không có lỗi mới từ union R3.

Server đã đối chứng: `base-server-i1a.log` 6 pass/1 fail (ENOENT `/work/i1a-restart-*`), `base-server-i1e.log` 6 pass/1 fail (ENOENT `/proc/self/task/<pid>/children`). Cùng ca/lỗi selector, không sửa mã của các feature này.

NX140: `base-server-nx140.log` đỏ3/3; selector đỏ synchronous-marker và seeded resource-baseline, async case xanh. BASE có cùng assertion tại:18 và `child-rss-ceiling` ở ca seeded:44; thêm async đỏ trên BASE là nhiễu budget Mac dùng chung, không phải lỗi mới của AOR. Đối chiếu với nhóm NX140 trong bảng base/env LT4V4A; không sửa fuzzer/threshold/handler ngoài WRITE_SET.

Kết luận hồi quy:177 lỗi selector đều có đối chứng BASE/env; không sửa oracle hoặc mã của các feature đó. Các gate mới/thay đổi của AOR đạt toàn bộ. Nguồn production và migration byte-identical với commit triển khai trong suốt lượt selector và sau bước chuẩn hoá import test.

## Quyết định owner và mức triển khai

B1_FEEDBACK 17/11 01:05 chỉ duyệt **mặt bằng**, không phải căn cứ thưởng/talent/D3/rời trận. Bảng dưới dùng đúng nguồn R5; các dòng OPEN không được diễn giải là owner đã chốt.

| Quyết định | Nguồn thực | Triển khai / test ghim |
|---|---|---|
| Chỉ tiền: thắng2.000/thua1.000; chung cap10.000/ngày VN mọi mode; không XP/cược/đặt tiền/trừ tiền | OWNER_APPROVED LT4V4 16/11 21:53, “4v4 theo đề xuất, có bảng hướng dẫn chi tiết dễ hiểu nhé” | `js/shared/match4v4/consts.js:21`, `server/src/game/match4v4/settle.js:5`, `:24`, `:27`; economy.creditTx/source match4v4; `server/test/m4_settle.test.js:19`, `:35`, `:94` |
| Thiên phú trong trận | duyệt21:53 cho HUONG_DAN.md:46 “Thiên phú tạm tắt … giống giải của Hội” | Hiện **OFF**, không đọc talent hay cấp XP, cửa sổ chung. Test `m4_settle.test.js:94`, `tests/match4v4/a_tug.test.mjs:8`; judging chung `js/shared/match4v4/tug.js:5`, `:9`, hàm tạo `:14` không nhận talent; settlement chỉ credit tiền ở `settle.js:27`. Hội thực tế **frozen** entry modifiers (`server/src/game/life.js:108`, HUONG_DAN:583), khác OFF. **OPEN** off hay frozen (`LT4V4A.md:308`) |
| ≥2 người thật mỗi đội mới thưởng | quyết định orchestrator LT4V4A D3 (`LT4V4A.md:239`) + grant tự chủ17/11 01:15; guide:610 #10 vẫn đợi owner | `consts.js:21`, `settle.js:15`; test `m4_settle.test.js:102` kiểm đúng boundary2 và thiếu1; **OPEN** xin owner xác nhận |
| Rời giữa trận (LEAVE_MATCH; mất kết nối → left_early sau60s), AFK =0 | duyệt21:53 HUONG_DAN:47 (AFK theo default spec) | `runtime.js:106`, `:128`, `:159`, `settle.js:23`; tests `tests/match4v4/a_runtime.test.mjs:25`, `:44`, `:50`, `server/test/m4_settle.test.js:102` |
| Hết giờ chơi dưới18 giữa trận =0 | default orchestrator (`LT4V4A.md:316` hỏi owner) + grant01:15 | `match4v4/index.js:168`, `runtime.js:124`, `settle.js:23`; `a_runtime.test.mjs:44`, `m4_settle.test.js:102`; **OPEN** owner |
| Trong trận chỉ quick-chat đội, sau trận chỉ Khen; REPORT cũ; không SAY/mic | duyệt21:53 HUONG_DAN:45 | **PARTIAL**: PARTY/RAM/REPORT ở AOR; SAY gateway:1064, receive guard; voice.js:12 và START index.js:108; sender DM/BENCH `chat/index.js:775`. Ghim `m4_gateway.test.js:51`, `:66`, `:101`, `:120`, `:145` và T2. PARTY RESULT/CLOSED →NOT_SEATED; praise runtime/settle. **Còn mở:** DM receive (`social/dm.js:131`); net tự hại cho SAY/PARTY bị từ chối trước chat.handle (R12) |
| HPW_LT4V4 và HPW_LT4V4_PENALTY mặc định OFF | spec LT4V4A | `server/src/game/match4v4/config.js:3`, test `m4_gateway.test.js:37`; không đổi ở AOR |

## Câu hỏi owner / việc tiếp theo

- Thiên phú giữ OFF như hiện tại hay frozen modifiers lúc vào như Hội? Hai cách không đồng nghĩa.
- Xác nhận MIN_HUMANS=2 người thật/mỗi đội mới nhận thưởng; guide #10 vẫn là câu hỏi.
- Xác nhận playtime-kick dưới18 nhận0 thưởng khi trận đang đấu.
- Phê duyệt job tiếp theo đóng **chiều nhận DM** trong trận; AOR đã chặn chiều gửi, không sửa dm.js ngoài phạm vi.
- Nhận biết R13: ngồi cabin trực tiếp không chạy age matrix, chỉ queue/random pairing mới gọi canFriendByTea (`js/shared/match4v4/engine.js:13`). Người lớn lạ và12–15 có thể cùng đội, trao đổi phrase PARTY tích cực cố định, tương tự chính sách SAY preset. Không đổi ma trận ở AOR; test `tests/match4v4/a_lobby.test.mjs:58` ghim phân biệt random.
- R12 cần job gateway: in-match SAY bị từ chối ở `server/src/game/gateway.js:1064`; PARTY free text bị route PRESET_ONLY ở `party.js:17`; cả hai chưa tới chat.handle nên không SUPPORT_LINE/owner self-harm report. Đề xuất chạy `chat().maySelfHarm` tại hai nhánh reject rồi gửi SUPPORT_LINE và flag theo kiểu handleRateLimited (`chat/index.js:721`). R4 giữ net cho DM/BENCH đã tới chat.handle. Gateway giữ Deny, không đổi ở AOR.

## Bàn giao cho LT4V4C

- Ẩn nút quick-chat khi RESULT/CLOSED: membership từ chối người còn inMatch nhưng result=true (`server/src/game/match4v4/index.js:74`, `:77`), route trả NOT_SEATED (`party.js:16`). Sau trận giữ Khen/REPORT theo các đường hiện có.
- PARTY chung bucket1/2s burst3, slow mode1/5s dưới10phút (`server/src/chat/index.js:796`) và duplicate30s (`:803`). Hiển thị cooldown, ánh xạ RATE / DUPLICATE / NOT_SEATED / PRESET_ONLY / CHANNEL; không tự coi các phrase khác nhau là một bucket riêng.
- Ẩn street chat input **và DM/chat UI** trong trận (`chat/index.js:775`, `gateway.js:1064`). Chiều nhận DM còn mở tại `server/src/social/dm.js:131`, cần job riêng; đừng mô tả isolation đã hoàn tất.
- Guide #10 phải tiếp tục là câu hỏi owner: `HUONG_DAN.md:610` qua MAC_ATTACH; MIN_HUMANS=2 là D3/default (`js/shared/match4v4/consts.js:21`), chưa được biến thành quyết định owner (R5).
- Chuyển nguyên ghi chú R12: SAY và PARTY free text bị từ chối trước chat.handle ở các vị trí trên nên net tự hại còn thiếu; đề xuất gateway maySelfHarm + SUPPORT_LINE/flag. DM/BENCH tới chat.handle vẫn có support nhờ R4 (`chat/index.js:775`).
- Chuyển ghi chú R13 tới owner/hướng dẫn: direct seating khác random age matching (`js/shared/match4v4/engine.js:13`); người lớn lạ có thể cùng đội12–15 và trao đổi phrase tích cực cố định. Không nói mọi ghép đội đều qua ma trận tuổi.

AOR không chỉnh tệp LT4V4C; orchestrator chép nguyên mục này vào spec C sau khi merge. Cờ vẫn OFF; không phải phê duyệt bật tính năng hay B2/B3.

## Test oracles updated

Không sửa oracle/assertion cũ. Hai list rgclean chỉ giải xung đột union được R3/R15 chỉ định; gateway/settle chỉ thêm ca. Fixture a_party chỉ mở stub membership với key và thêm ctx/check assertions. Các thay đổi oracle từ LT4V4A là lịch sử nền, xem báo cáo LT4V4A, không được làm lại ở AOR.

## Incidental

Không có edit census/count/snapshot ngoài WRITE_SET. BASE đối chứng nằm ở E/base-env, HEAD detached đúng7a7b9558d; source Git của base, dependency và asset đọc qua link tới checkout của job, không thay base/code để chữa lỗi. Bằng chứng regression DB ở E/base-pinned. Không push/deploy/release, không mạng ngoài hoặc Meshy; không chạy bench/gate GPU riêng. Các test browser hiện hữu do selector chọn chạy nguyên chế độ headless qua gpulock/Metal, có đối chứng BASE khi cần, không né vì giới hạn gate Node của job. Không ASSETS_SHA change, không đụng auth homes/credential và không child agent.

STATUS: GO
