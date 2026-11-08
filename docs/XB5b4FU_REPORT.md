# XB5b4FU — kiểm tra hàng xe đỗ và vòng đời trình duyệt

Hoàn tất phạm vi XB5b4FU: contract 17/17, browser 5/5 profile, 54 bake có hình; selector không có lỗi mới do FU. GO của follow-up không phải nghiệm thu composition/Gate B. Planner/adapter tiếp tục inactive, giữ visual ABI và footprint. Không dùng ancestry hoặc commit ID làm tiền điều kiện; hai export yêu cầu đều có đúng 1 bản. Primer đã đọc trước, COMMON/XD3_SPEC/FACTS/CONTRACTS đã đối chiếu; inputs 5/5, requires 12/12, provides 2/2.

## Đường thật: số đo và quy tắc

Fixture `tests/fixtures/gfx_xb5b4/real_roads.mjs` chạy trực tiếp Node, dùng ROADS_DT, RB frontages, địa hình và view evidence thật, giờ tường minh, `panoSpots:[]` giống mẫu gốc. Không tiêm density/geometry giả. Đây là pass 6 độc lập, không đo blockers của các producer khác hoặc EVERY-cell world admission. Mọi input đều `completeness.complete=true`; peak density tối đa 1,3/m. Requested là tổng `floor(block.want)` trước thử pose; rejection đếm **lần thử pose**, nên không cộng rejected với placed để suy ra requested. Số bikes đã trim T3 trùng placed trước trim trong cả 18 trường hợp.

`real-roads-before.json` và `real-roads-after.json` trong `/work/evidence/xb5b4fu/` giống từng byte. Bảng chung cho trước/sau (requested=0 nghĩa là không đề xuất xe ở giờ đó, không dùng để kết luận lỗi band):

| Road index / tên | Class | Giờ | Bays | Requested | Bikes | Rows | Rejections theo lý do |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 Phố Quang Trung | S | 7 | 124 | 20 | 0 | 0 | cell-edge=1, open-shop-half=39 |
| 0 Phố Quang Trung | S | 12 | 124 | 29 | 0 | 0 | cell-edge=1, open-shop-half=68 |
| 0 Phố Quang Trung | S | 20 | 124 | 43 | 0 | 0 | open-shop-half=84 |
| 2 Phố Hoàng Diệu | P | 7 | 77 | 0 | 0 | 0 | — |
| 2 Phố Hoàng Diệu | P | 12 | 77 | 0 | 0 | 0 | — |
| 2 Phố Hoàng Diệu | P | 20 | 77 | 2 | 0 | 0 | open-shop-half=3 |
| 3 Phố Thất Khê | R | 7 | 29 | 6 | 0 | 0 | open-shop-half=6, sidewalk=2 |
| 3 Phố Thất Khê | R | 12 | 29 | 3 | 0 | 0 | open-shop-half=3, sidewalk=2 |
| 3 Phố Thất Khê | R | 20 | 29 | 2 | 0 | 0 | open-shop-half=3 |
| 4 Phố Phạm Ngũ Lão | T | 7 | 41 | 17 | 0 | 0 | open-shop-half=27 |
| 4 Phố Phạm Ngũ Lão | T | 12 | 41 | 23 | 0 | 0 | open-shop-half=48 |
| 4 Phố Phạm Ngũ Lão | T | 20 | 41 | 26 | 0 | 0 | open-shop-half=44 |
| 8 Phố Phan Chu Trinh | R | 7 | 56 | 24 | 2 | 2 | non-shop-door=2, open-shop-half=9, residential-gap=2, sidewalk=30 |
| 8 Phố Phan Chu Trinh | R | 12 | 56 | 27 | 2 | 2 | non-shop-door=2, open-shop-half=12, residential-gap=2, sidewalk=36 |
| 8 Phố Phan Chu Trinh | R | 20 | 56 | 23 | 0 | 0 | open-shop-half=9, sidewalk=24 |
| 12 Phố Lạch Tray | S | 7 | 126 | 45 | 3 | 3 | cell-edge=3, non-shop-door=3, open-shop-half=83 |
| 12 Phố Lạch Tray | S | 12 | 126 | 76 | 2 | 2 | cell-edge=9, open-shop-half=150 |
| 12 Phố Lạch Tray | S | 20 | 126 | 66 | 0 | 0 | cell-edge=3, open-shop-half=85 |

Căn cứ: XD3_SPEC §7 quy định depth 1,9 m, góc 90/75/60 ±7°, peak 1,3/m; §8 chỉ tới exact `passes` và zones. `content/gfx/street_rules.json:1599` / `passes[5]` ghi “open-front shops keep their door bay half clear (kerb-side half only)” và spill hoặc kerb nếu spill<1,9 m. `zones.doc` đo từ facade ra kerb; planner đo từ road centre ra facade, nên **max=(curb+fac)/2 là đúng chiều**. `zones.walk.rule` tại 1560 bắt lane liên tục P/S/T; `zones.kerb`1562–1573 chỉ rộng 0,7 m và cấm body vượt kerb. COMMON còn chốt lane P 1,5/S 1,2/T 1 m. Kerb fallback không cho phép xuyên làn đi bộ hoặc giảm footprint.

Quang Trung index 0 có hè 3,5 m: half phía kerb kết thúc 1,75 m, còn spill bắt đầu 0,7+1,2=1,9 m tính từ kerb. Intersection rộng **−0,15 m** ở shop mở; bay không mở còn 1,55 m. Dải kerb 0,7 m cũng không vừa. Tất cả góc nguồn gồm jitter có projection depth tối thiểu 1,9 m (ở 90°; 53° vẫn cần khoảng 1,9146 m); không có pose hợp lệ. Do đó giữ 0 xe là đúng các ràng buộc đồng thời, không sửa band để lấn cửa/lane hay thu footprint. Test mới khóa 0 tại index 0 ở 7/12/20, vẫn có request dương; giữ cả envelope lẫn giới hạn mật độ.

Lạch Tray index 12 có hè 6,7 m: half shop mở còn 1,45 m sau lane, vẫn không đủ; bay đóng cửa còn 4,75 m và **12h có 2 xe/2 row** hợp lệ (7h: 3/3). Test đòi ít nhất 2 row tại 12h, kiểm footprint trong cell/lane/facade; các 13 test gốc vẫn kiểm cửa 1,2 m, pole 0,4 m/tree 0,5 m, pano, carriage và không chồng member. Các mẫu R/T hẹp khác có thể 0 vì sidewalk, door hoặc residential gap, đã ghi đủ lý do.

Audit độc lập `cell_audit_planner.mjs` chỉ instrument bản sao ngoài repo, giữ quyết định planner và gọi lại clearance không xét cell khi lý do đầu là `cell-edge`. `cell-edge-audit.json`: cả 17 lần cell-edge đều còn `open-shop-half`, nên không có xe hợp lệ bị mất chỉ vì cell-edge trong mẫu này. Đây không khẳng định mọi cell thế giới đều đã kiểm.

Planner chỉ thêm giải thích chiều tọa độ, không đổi hành vi. Full canonical hash vẫn `7ba93b1696a5da05e9c72eb19d90a9567ffd4a7e268f1363f32e8d352e8c2b25` trên main/shuffled/1/2/4 worker. Thêm assertion pin đúng hash đã đo ở base, không cập nhật pin cũ hoặc RNG.

## Geometry, chi tiết mũ và disclosure

Fit dùng cùng một số `Math.min(1,sx,sy,sz)` cho cả ba trục, cả near/mid. `geometry[type:lod].fitScale` chuyển từ mảng sang scalar; sourceBounds giữ kích thước sau lean/extras trước fit. Test đo tỷ lệ từ vertex đã transform ngược yaw, không chỉ tin metadata. Footprint planner 0,66×1,9×1,5 m giữ nguyên, không dùng mesh nhỏ đi để nhận thêm placement.

Vành mũ 12 tam giác + gờ tam giác 8 tam giác =20/mũ, tối đa 40/xe khi có cả mũ gương và yên. Chỉ LOD0, chung `CH.HELM`/material; stock mirror shell được tìm bằng attribute gate có sẵn thay vì chép tọa độ handlebar riêng. Test đủ 5 semantic type, bật/tắt từng mũ và cả hai, xác nhận LOD1 không thêm detail và geometry vẫn trong envelope.

Test an toàn nguồn kiểm hai lần gọi `motorbikeGeometry('scooter')` và `motorbikeFarGeometry({rider:false})` có object/index/attribute arrays khác nhau; snapshot đầy đủ attribute hash + index count/hash không đổi sau build/update/dispose và khi gọi scooter sau đó. Không dispose geometry/material được chia sẻ của thư viện.

`missingSourceVariants` luôn ghi `{type,part,lods,source:'self-made',needsLookApproval:true}` cho manual_sport body [0,1], ebike body [0,1], bicycle far [1]. Có geometry thay thế thủ tục; chưa được C2/C3 duyệt look. API đã ghi rõ không nhầm “có adapter” thành source/look được duyệt.

## Browser lifecycle

**PASS, một lần chạy fixture, một Chromium 156.0.8078.73**, mượn browser của `/opt/box/game-shot.mjs` sau khi game vào được và game context đã đóng. Preload ở `capture_probe.mjs` ngoài repo, không sửa công cụ capture. Lite, WebGL2/Three r186, SwiftShader, viewport 640×360, service workers bị chặn. Timeout ngoài 600s, exit 0. Game boot: tier1, 0 pageerror/console error/request JS/GLB hỏng. Không gọi diag hoặc phụ thuộc audit.

```sh
CHROME_PATH=/usr/bin/chromium \
PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs \
NODE_OPTIONS='--max-old-space-size=1536 --import /work/evidence/xb5b4fu/capture_probe.mjs' \
timeout 600s node /opt/box/game-shot.mjs --root /work/repo \
  --name capture --out /work/evidence/xb5b4fu --path '/index.html?quality=lite' \
  --shots 0 --title-shot off --frames 0 --settle-s 0 \
  --ready-timeout-s 300 --timeout-s 580
```

`probe.json`: 5 profile × 4 khoảng cách 9/60/150/301 m; mọi frame `renderer.info.render.calls/triangles` bằng `frameStats().calls/submittedTriangles`. Đối chiếu tập program ID sau warm, không chỉ số lượng: 0 program mới (3 resident programs). Cả 5 lần dispose về **0 geometry/1 shared texture DFG_LUT**, đúng primed baseline; owned buffers/geometry/cache/texture/render target/canvas/warm registration và GPU/CPU bytes đều 0. `bakePeakBytes=317952` là high-water lịch sử, không phải leak.

T0 không có near; T1 không vẽ ở 150/301 m (>80 m), Node còn kiểm biên 80/80,01 m theo khoảng cách từng bike. Không trùng identity giữa LOD. Cả 54 bakes (18 cho mỗi T3/T2/T2M) đều có alpha >0: T3/T2 2468–4504 pixel/tile 16384, T2M 627–1129 pixel/tile 4096. T1/T0 không dùng row-card atlas. Các budget riêng adapter đều đạt; `budget.complete=false` vì không có world/other-producer totals.

Bảng actual browser tại camera gần 9 m, synthetic wet 60 m, 53 bikes/9 rows:

| Profile | Near/mid/far | Calls | Active tris | Submitted tris | Owned GPU upper B | CPU backing B |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | 53/0/0 | 1 | 56504 | 58848 | 11650004 | 8851768 |
| T2 | 53/0/0 | 1 | 56504 | 58848 | 11650004 | 8851768 |
| T2M | 42/11/0 | 2 | 46068 | 47852 | 7213680 | 7411412 |
| T1 | 33/20/0 | 2 | 38130 | 39586 | 4794992 | 5705060 |
| T0 | 0/53/0 | 1 | 7674 | 7674 | 1069580 | 1205936 |

60 m: mọi profile 1 draw/7674 tris mid; 150 m: T3/T2/T2M 1 draw/18 tris đại diện 53 bikes bằng 9 row cards, T1/T0 không vẽ; 301 m: tất cả không vẽ. `probe.json` còn chứa sourceBounds/fitScale scalar của 5 type × LOD, disclosure và tài nguyên mỗi frame.

`near.png` là ảnh T3 gần từ canvas render thật, đã mở kiểm: nhìn thấy nhiều loại xe riderless, màu sơn và khoảng trống giữa các cụm trên nền probe, không phải ảnh màn tiêu đề. Ảnh này không phải C2/C3 và chưa duyệt look các variant. `browser.log`, `browser.exit`, `capture/summary.json` giữ kết quả phiên capture. Không suy ra FPS/hiệu năng/màu GPU thật từ SwiftShader. Browser probe chưa kích context loss thật; Node test đã kiểm rebake/restore và cleanup lỗi.

## Kiểm thử và phạm vi

Base contract 13/13; test follow-up trước sửa 2 pass/2 fail đúng uniform fit/helmet detail (`red-followup.tap`), 0 skip/TODO. Candidate contract 17/17, 0 fail/skip/TODO (`contract.tap`). Giữ nguyên cả 13 tên test cũ. Kết quả selector cuối (exit 1):

`TEST_SELECT pass=461 fail=3 files=56 ms=522158 skip=17`

Ba lỗi kế thừa tách dưới đây; 17 skip là test kế thừa/thiếu input, không phải test FU. `selector.log` giữ toàn bộ output và `selector.exit` giữ exit thật. Không chạy full suite.

| Gate | Kết quả | Evidence |
| --- | --- | --- |
| Tiền điều kiện export | 1 parkedPass / 1 buildParkedRows | source pins, test Provides |
| `check.mjs inputs / requires / provides` | 5/5, 12/12, 2/2 | `inputs.log`, `requires.log`, `provides.log` |
| `node tests/fixtures/gfx_xb5b4/real_roads.mjs` trước/sau | 18/18 records, byte-identical | `real-roads-before.json`, `real-roads-after.json` |
| `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b4_contract.test.mjs` | 17 pass, 0 fail/skip/TODO | `contract.tap`, `.exit` |
| Browser capture + borrowed probe, `timeout 600s` | exit 0, 5/5 profiles | `probe.json`, `near.png`, `browser.log` |
| `test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json` | full=false, 56/1200 | `selector-preflight.json` |
| Cùng selector `--run` | 461 pass / 3 inherited fail / 17 skip | `selector.log`, `.exit` |
| Scope với task FU override | 9/9; original stale contract fail 2 | `scope-followup.log`, `scope-original.log` |
| `git diff --check` | exit 0 | `diff-check.log`, `.exit` |
| Brand nguyên command / supplemental | inherited lexer fail / 0 hit mới | `brands-original.log`, `supplemental-brands.json` |
| Acceptance sau commit, gồm rerun trên snapshot | ok=1, GO, 0 lỗi mới/chưa phân loại | `accept.log`, `accept.json` |

`commands.txt` giữ lệnh đầy đủ. Sau commit đã chạy `node /work/attach/primer/accept_check.mjs --tag XB5b4FU --spec /in/task.md --report docs/XB5b4FU_REPORT.md --tests-timeout-sec 1200 --out /work/evidence/xb5b4fu/accept.json`: **ACCEPT_SUMMARY ok=1 status=GO fails=-**, exit 0. Lượt selector bên trong vẫn 461 pass / 3 fail / 56 files / 17 skip; chạy lại cả ba tệp lỗi trên snapshot gốc đều fail, classified.new=[] và unknown=[]. Chỉ cảnh báo `tests_preexisting`. `accept.log`/`accept.json` giữ kết quả đầy đủ; đây không là chứng nhận GPU. Sau khi ghi kết quả vào báo cáo, kiểm acceptance cấu trúc lần cuối bằng `--no-tests`, giữ nguyên kết quả test đầy đủ trên.

Selector preflight `full=false`, chọn 56/1200 tệp, gồm 9 đường dẫn thay đổi. Ba tên lỗi kế thừa, không sửa ngoài allowlist:

- `E10 every pinned Git, host or box input declares its environment contract`: 12 input bên ngoài chưa có env gate (lỗi kế thừa mà task chỉ rõ; danh sách đầy đủ trong selector log).
- `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`: cạnh `js/gfx/street/input.js -> js/gfx/kits/plan.js`, đúng lỗi kế thừa đã chỉ rõ.
- `immutable authored provenance, pass1/2 bytes, source words and no caller mutation` trong `gfx_xb5b5_contract.test.mjs`: pin `wires.js` muốn `95aa1c4525d85b35102cc42763d0baa6e462835c7f5b8366da150e12bc0e081c`, snapshot thực có `010f8a84528734201248aed80ec94fda1ff0b03cce8651bb0ec523c7c963477b`. `inherited-source-proof.json` đối chiếu index snapshot trước commit với working file: cả wires và test đều nguyên byte. Không sửa pin hoặc upstream.

Đã chạy nguyên `node /work/attach/XB5b4-in/check.mjs scope`: exit 1, đúng 2 lỗi do contract đính kèm còn tag **XB5b4** (không có `docs/XB5b4FU_REPORT.md`, đòi EOF heading XB5b4). Task mới có ưu tiên cao hơn. Giữ nguyên attachments/checker/repo policy; bản sao `scope-followup/check.mjs` ngoài repo giống từng byte, chỉ `CONTRACTS.json` đi kèm đổi tag thành XB5b4FU và thêm đúng đường dẫn report FU. Chạy cùng mode scope: **9/9 PASS**. `knowledge-append-check.json` kiểm prefix theo byte/hash baseline và đúng một heading `## XB5b4FU (2026-11-09)`. Fixture thay đổi tổng <64 KiB. Không che lỗi command gốc hoặc nới thêm scope khác.

Nguyên `check.mjs brands` exit 1 vì `KNOWLEDGE.md: Unterminated string at 2398300`; quét đúng prefix KNOWLEDGE trước append cũng lỗi cùng offset. Scanner/nội dung cũ giữ nguyên. `supplemental-brands.json` dùng cùng scanner trên 8 file công việc và riêng phần append: 0 hit/construct cấm, không thay thế FAIL command gốc. Đây là vấn đề host task đã loại khỏi scope.

Host/composition còn chịu EVERY-cell/world budgets, activation, C2/C3/golden và GPU/GateB. Lỗi lexer KNOWLEDGE của brand checker thuộc host, không sửa scanner hay nội dung KNOWLEDGE cũ. Theo task, diag thiếu audit không là acceptance item của follow-up.

STATUS: GO — hoàn tất XB5b4FU; lỗi test/scanner kế thừa và nghiệm thu world/C2/C3/GPU được tách rõ, không nhận Gate B PASS.
