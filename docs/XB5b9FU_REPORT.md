# XB5b9FU — alias, coverage và submitted work

Task 1 đạt: T0/T1 trở về đúng toàn bộ stream trước XB5b9, không có góc vượt mới hoặc tăng submitted work. Task 3 đạt cả alias lẫn coverage tại tangle_1; PC coverage của task 4 được báo trong bảng. Task 2 chưa đạt đủ năm cổng CPU alias AND coverage. Bằng chứng thật, cả các lần thử thất bại, nằm ở `/work/evidence/xb5b9fu/`; bảng dưới là measurement của source cuối, không chép số lịch sử thành kết quả mới.

Preconditions đạt bằng nội dung tệp: `restoreSpans`, `aEdge` ở meshes/material và fixture `pins.json` đều có. Đã đọc primer, CLAUDE, KNOWLEDGE, COMMON và báo cáo XB5b9. Snapshot root trong hộp là `1a271ee2e8a8a06fc40537197dc101d8a7880684`; `cb226077` là provenance upstream do dispatch cung cấp, không có lịch sử đó trong hộp. Runtime chỉ đổi ba tệp được giao, trong meshes chỉ đổi `buildWireMeshes`. Không đổi SESSION_LIMITS, cull, rules, flag, ID/pose/RNG cũ, asset hoặc consumer; không cài gói, dùng tác tử con hay push.

Task 1 thực hiện trước material/mật độ, commit `3909fce`. Riêng bước đó T3 vẫn giữ stream XB5b9 `59208c4de37393452ed4b81202aafa68a236fc0515433e794913ec01940127ea`. `trimWires` chỉ loại `restored:true` ở T1/T0; không bỏ bất kỳ span cũ nào. T0 còn 461 góc vượt và max 42,068; T1 còn 3 góc vượt và max 59,080. Các vượt kế thừa vẫn thuộc XB5b6.

| Profile | Góc vượt base → cuối | Submitted max base → cuối | ID góc vượt mới |
|---|---:|---:|---|
| T0 | 461 → 461 | 42,068 → 42,068 | [] |
| T1 | 3 → 3 | 59,080 → 59,080 | [] |

Quét độc lập 16,279 named rows gồm tám hướng tại mọi cột, tâm/corners 95 cell, source poses và golden/phone overrides. Mỗi row T0/T1 đã được assert bằng base **trước** khi gộp camera trùng. Có 14,175 camera ngang khác nhau; gộp cùng x,z/direction đến 1e-9 vì cull không dùng y. T0 có 506 named rows vượt ở cả hai arm nhưng chỉ 461 camera khác nhau; T1 có 3. Đây là bỏ tên lặp, không bỏ góc vượt để đạt trần. `unique_sweep.json` lưu từng ID đại diện; raw `budget_[profile].json.gz` và `budget_base_[profile].json.gz` giữ toàn bộ rows. Stream/cell triangle counts/bounds/item costs và cull trùng base còn chứng minh tương đương với **mọi** camera, kể cả ngoài tập quét. Fixture `budget_comparison.json` ghi aggregate lịch sử lẫn số đo mới; test giữ strict reservations T3/T2/T2M và no-net-excess T0/T1.

Task 3: restore target tangle===1 tăng từ 85% lên đầu trên dải authored. Sau bước 1, việc này thêm 504/138/9 strand ở T3/T2/T2M; T1/T0 không nhận additions. Ba source camera tên tangle_1/2/3 được chọn từ các span tangle===2 bởi logic QA gốc, nên việc tăng tangle===1 không tự bảo đảm coverage tại camera tên tangle_1. Số đo coverage/alias thật tại pose đó nằm trong bảng CPU; không suy PASS từ strand count.

| Profile | Dây cuối | SHA-256 stream cuối cho XB5b6 | Calls max | Submitted max |
|---|---:|---|---:|---:|
| T3 | 31,987 | `5fbcfa2cf9970d1217b023a95ac0b8b73eee38442fa309a1cf4732f725130012` | 13 | 259,344 |
| T2 | 29,735 | `e66319c74f88112b575d34fab5ef2a162d5fec67a5af9a515ff7c3a15ce38cd0` | 13 | 215,300 |
| T2M | 23,601 | `89623b977e2e7eb0d0d6d26aae50fb01e7c44002faa84f73703c1e451c0f1e03` | 11 | 118,976 |
| T1 | 17,207 | `d65f6532ce311d14818e475bead95bf98c63384a1ffe3321083fec7806bb35f8` | 11 | 59,080 |
| T0 | 13,912 | `f2ba16584bafaa84f92717fbe1a99118a982b02e7530eb80437a1901dfd23037` | 6 | 42,068 |

T3/T2/T2M không có excess trong toàn bộ quét. Trần calls 28/24/13/10/6 và triangles 480,000/320,000/144,000/80,000/32,000 giữ nguyên. `wire_id_audit.json.gz` có `oldWireChanges=[]`, `missingOldIds=[]` ở cả năm profile. Old hashes và retained old hashes khớp lịch sử; 3,071 items/1,547 anchors không đổi. Item hash là `69b2acf7cd0cf2eca98eb3c43fbef2e859f76c818de6fa7f289f08d24d8083d7`; collider hash cũng không đổi. XB5b6 cần nhận đúng các stream cuối ở bảng, không dùng lại hashes XB5b9 cũ cho additions.

Material near minimum 1.8 drawing-buffer px, smoothstep từ max(0,halfWidth−0.75) đến halfWidth+4.5; ribbon mở rộng đúng 4.5px mỗi phía để fringe về zero tại mép hình học. Giữ coverage clamp floor 0.85 và near core alpha; test đánh giá biểu thức shader thật, yêu cầu alpha >=0.55 suốt vùng giữa 1.5 pixels và >=0.85 tại tâm trước distance fade. Far đậm hơn (linear colour ×0.25), min 5 drawing-buffer px. Direction dùng projected endpoints, edge distance có bù perspective interpolation và hai quad kề nhau dùng cùng tangent tại joint; centerline/topology/triangle counts không đổi. Không thêm material/texture/canvas hoặc wire shadow; vẫn dùng một shared wire ShaderMaterial. Cổng warm/no-new-programs toàn pipeline không được đo riêng, không suy PASS từ singleton. Toàn bộ prefix kit/tag trong meshes nguyên SHA `16c451d3f17dce1e43cb040a2bce68b410d27014d520877f54ac00b274f515e8`.

Original evidence-local runner, camera file, comparison file và archive `/work/base-red` không có trong inputs. Camera đã được khôi phục xác định từ source QA với SHA **trùng lịch sử**, `ba96b3521da496b861c855985ae3331114896e03933dca7bee3725514e54ad1e`; props legacy phục hồi đúng tám hook với SHA **trùng lịch sử**, `22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a`. Không sửa tracked props hoặc giảm legacy coverage. Runner hiện tại phục hồi launch/init/pose từ nguyên `street_shots.mjs`, không nhận là byte-identical với runner lịch sử bị thiếu. Runner/protocol/source hashes và asset policy lưu ở `final_protocol.json`. Đây là giới hạn provenance phải giữ khi bàn giao, không phải giấy chứng nhận dùng được original runner file.

`measureWireAlias` nguyên byte, SHA `bb597bbabb50b70d05128dac62ef8e4dba946c8d67f0d237a87cd54ad4b50caf`. Cùng runner và legacy arm cho mọi candidate view: Chromium 156 SwiftShader, quality lite/fallback policy giống source QA, 32 fixed-state samples, nominal 10 seconds, mask union >2/255, không post/MSAA, DPR1. Năm hàng chính 640×360; extra PC 1280×720 DPR1 chỉ bắt buộc coverage >=1. Camera/world/projection/inverse matrices trước/sau khớp tuyệt đối giữa hai arm; mọi context cuối không có pageerror/console error/request JS/GLB lỗi/asset lỗi. Không đổi pose hoặc lấy legacy denominator nhỏ hơn để đạt gate. Raw summaries giữ alias, coverage, with/background variance, matrices, ảnh và source pins.

| Profile / pose | Legacy alias / coverage | Candidate alias / coverage | Alias ratio (<=0.5) | Coverage ratio (>=1) | Gate |
|---|---:|---:|---:|---:|---|
| T3 c2_walk | 220.420476 / 23,344 | 276.950866 / 30,987 | 1.256466 | 1.327407 | FAIL |
| T3 tangle_1 | 275.737530 / 36,567 | 82.568730 / 37,309 | 0.299447 | 1.020292 | PASS |
| T3 tangle_2 | 150.239958 / 26,929 | 132.321594 / 38,360 | 0.880735 | 1.424487 | FAIL |
| T3 tangle_3 | 288.920233 / 43,843 | 127.718457 / 55,959 | 0.442054 | 1.276350 | PASS |
| T1 c2_walk | 224.579337 / 19,264 | 244.623436 / 28,021 | 1.089252 | 1.454578 | FAIL |
| T3 c2_walk (PC) | 636.500671 / 82,656 | 907.933893 / 110,704 | 1.426446 | 1.339334 | PASS coverage |

Gate vẫn là alias <=0.5 **AND** coverage >=1 tại cùng pose. PC không có alias acceptance mới; alias PC vẫn được báo để giữ raw measurement. Tangle_1 cuối đạt alias ratio0.299447 và coverage1.020292. Fringe làm bó dây mềm/đậm hơn trong ảnh CPU và tăng C2 alias ratio lên1.256466; đây là tradeoff/FAIL được báo rõ, không nhận chứng nhận mỹ thuật từ coverage. Các trial trước và source tương ứng được giữ trong `trials.json`, `attempt*_sources/`, `wires/attempt*/`; matrix fringe1px giữ ở `wires/final/`, matrix cuối ở `wires/coverage/`. Broad fringe không tự đạt alias ở các camera khác; profile giảm opacity ngoài tâm cũng không đạt C2 và bị loại, không giữ spike alpha nhỏ để đánh lừa kiểm core. Raw64 RGBA frames của trial3 tái hiện đúng metric, phần lớn variance ở bó dây phía trên. Không suy ra GPU/performance từ SwiftShader.

| Kiểm tra | Kết quả cuối | Log |
|---|---|---|
| Named XB5b9 contract (lệnh bắt buộc) | 7 pass / 1 fail, 0 skip/TODO | `named_final.log` |
| Street/GLSL/XB5b1 | 43 pass / 0 fail, 0 skip/TODO | `street_glsl_final.log` |
| Selected tests | `TEST_SELECT pass=948 fail=13 files=136 ms=699704 skip=17` | `test_select_final.log` |
| Inputs / REQUIRES / PROVIDES | 7 / 9 / 3 đạt | `check_inputs.log`, `check_requires.log`, `check_provides.log` |
| Brands | exit 1, inherited KNOWLEDGE parser | `check_brands.log`, `brand_provenance.json` |

Lệnh named: `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b9_contract.test.mjs`. Không skip/TODO trong tám test. Gate CPU fail bằng số đo thật nếu ratio trượt, không còn lỗi provenance stale fixture. Merged baseline trước sửa: 6 pass/2 fail (budget và CPU); bước 1: 7 pass/1 fail. Lệnh selector: `node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run`; tập chọn `full=false`, không chạy full-suite.

11 inherited selector failure names thuộc E10, XB2a, G17b, G9 và world_v2_http được giữ nguyên, ngoài phạm vi. CPU gate của task được báo riêng và vẫn là acceptance chưa đạt. Brands parser lỗi `KNOWLEDGE.md: Unterminated string at 2397377` trùng snapshot trước append; không sửa scanner hoặc prefix. Diag thiếu `audit/herokit_keep_v1.json` là inherited/out of scope theo dispatch. Smoke game-shot vào game/ảnh không trống/0 pageerror nhưng exit1 vì full/N1 assets thiếu ở hộp lite; không đổi tên thành PASS. GPU shots/perf/VRAM, full assets và Gate B deferred sang XB5b.

Fixture tổng 54,517 bytes (<65,536); không thêm dependency/asset. Report XB5b9 và KNOWLEDGE chỉ append; prefix gốc được hash-check, không rewrite lịch sử. Runtime cuối: wires `e9aaadcac3def8ef2735de6a03ea44b7896d758c8d4818bfdfd87a6f0654c453`, material `45d71826436c5c68c80c28b19ac6e24dfa73d0e4e61e3553f3c65826079306af`, meshes `7505d5b207466d91baf1398ca6dcbc806123590acf310d9ee2ab64eae394f3e4`. Scope/diff checks, test logs và final acceptance checker nằm trong evidence. Commit toàn bộ thay đổi, không push.

STATUS: PARTIAL: T0/T1 no-regression và old-stream/reservation audit đạt; CPU alias AND coverage chưa đạt đủ năm pose; original runner file không được cung cấp; GPU deferred.
