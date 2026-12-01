**J13b — Cờ vua trên bàn đá: báo cáo bàn giao**

Đã triển khai luật, AI ba mức, bộ quân gỗ và adapter Board host API v1. Không import module J13a; không đổi game host, camera, scene ngoài PieceSet, DOM giao diện, âm thanh hay dữ liệu máy chủ. Preview và driver stub đã chạy trong hộp. Kiểm tích hợp thành phố thật, hiệu ứng và thẩm định GPU thuộc lượt ghép J13a.

Mốc yêu cầu là tonghop `3df64070`; object này không có trong lịch sử Git của hộp. Mốc nhập thực tế là `0117803` (lưu tại `/work/evidence/j13b/base.txt`). Đối chiếu phạm vi bằng `git diff --stat 0117803`; tất cả thay đổi nằm trong danh sách cho phép, đều mới ngoài KNOWLEDGE.md. Không cài gói, không sửa asset hay tệp cấu hình bị cấm, không dùng tác tử con, không push/deploy.

Các tệp bàn giao:

| Tệp | Nội dung |
|---|---|
| `js/shared/chess_rules.js` | Luật thuần, FEN, SAN/UCI/VI, hash, make/unmake, perft, trạng thái và khả năng chiếu hết khi hết giờ. |
| `js/act3d/chess-ai.js` | Đánh giá tự viết, tìm kiếm chia lát, TT, seed và xét xin hoà. |
| `js/act3d/chess-set-data.js` | Bản chép nguyên schema JSON của thiết kế 31/10. |
| `js/act3d/chess-pieces.js` | Hình học, vật liệu gỗ, cache và PieceSet v1. |
| `js/act3d/chess-game.js` | Adapter, đồng hồ, lưu/resume, lựa chọn phong cấp, mô tả nước đi/kết quả cho host. |
| `tests/j13b_perft.test.mjs`, `tests/j13b_rules.test.mjs` | Perft, hash/undo, luật đặc biệt, ký pháp. |
| `tests/j13b_ai.test.mjs` | Seed, tính hợp lệ 600 ply, chứng minh mate, giới hạn và lát chạy. |
| `tests/j13b_pieces.test.mjs`, `tests/j13b_allocation.test.mjs` | Hình học, ngân sách, slot, cache, nguồn thiết kế và heap/frame. |
| `tests/j13b_adapter.test.mjs` | Fake host theo văn bản API; cả các trường hợp huỷ và thiếu helper. |
| `tests/fixtures/j13b_positions.mjs`, `j13b_host.mjs`, `j13b_alloc.mjs`, `j13b_chess-set.json` | Thế chuẩn, fake host độc lập, tiến trình đo heap và fixture JSON dự phòng. |
| `KNOWLEDGE.md`, `docs/J13b_REPORT.md` | Ghi chú đầu §10 và báo cáo này. |

`chess_rules.js` dùng 0x88 bên trong; cell công khai a1=0, h8=63 (`file+8*rank`). `fromFEN`, `toFEN`, `START_FEN`, `legalMoves`, `generateLegal`, `make`, `unmake`, `inCheck`, `status`, `san`, `parseMove`, `perft`, `zobrist` là API chính. Nước đi là số nguyên đóng gói; `moveFrom/moveTo/promotion/uci` giải mã. Stack undo và buffer mỗi ply cấp sẵn (768 ply); make/unmake/generate không cấp phát. Zobrist gồm hai uint32, seed cố định, cập nhật gia tăng; chỉ hash ô EP khi có ít nhất một lần bắt EP hợp lệ sau kiểm Vua. Lịch sử thuận nghịch được giữ khi adapter gọn lại một ván rất dài.

Bàn cờ thân mật tự động hoà khi lặp ba lần, halfmove≥100, hoặc thiếu lực chiếu hết; không có UI đòi hoà. Hết giờ chỉ thắng nếu bên còn giờ có thể chiếu hết bằng một chuỗi nước hợp lệ, kể cả khi đối phương hợp tác. Luật phân biệt việc có thể chiếu hết với khả năng ép thắng (ví dụ hai Mã); một Tượng đối đầu chỉ Xe/Hậu cũng không đủ để thắng nhờ hết giờ.

Các giá trị perft dưới đây đều khớp. Mỗi cột liệt kê d1→d cuối; tổng thời gian các phép perft được đo là 153.91 ms, dưới 30 giây. Ngoài bảng còn kiểm FEN/key sau từng batch và các nhánh con; hash gia tăng được so với hash dựng lại từ FEN.

| Thế | Nút d1→d cuối | Thời gian tương ứng, ms |
|---|---|---|
| start | 20 / 400 / 8,902 / 197,281 | 6.13 / 20.80 / 24.46 / 51.38 |
| Kiwipete | 48 / 2,039 / 97,862 | 0.18 / 2.12 / 20.96 |
| rook endgame | 14 / 191 / 2,812 / 43,238 | 0.03 / 0.08 / 0.65 / 6.67 |
| promotions and castles | 6 / 264 / 9,467 | 0.03 / 0.59 / 6.63 |
| underpromotions | 44 / 1,486 / 62,379 | 0.03 / 0.31 / 12.86 |

Đã kiểm nhập thành khi đang/băng qua/hạ vào chiếu và mất quyền sau di chuyển Vua/Xe hoặc bắt Xe; EP hết hiệu lực sau một lượt, trường hợp ghim ngang `8/8/8/KPp4r/8/8/8/7k w - c6 0 1`; bốn kiểu phong cấp và bắt-phong; fool’s mate; hết nước đi; ba lần lặp đúng ply8; 50 nước và reset bởi Tốt/ăn quân; các trường hợp thiếu lực cùng/khác màu Tượng; hết giờ thiếu lực. FEN vòng lại cả năm thế. SAN/UCI vòng lại 4.512 nước hợp lệ ở d1–d2; phân biệt Nbd2/R1e2/Qh4e1, nhập thành, dấu +/#, phong =Q; alias V/H/X/T/M chỉ chữ hoa, `b` thường là cột b. Live region có “Mã f3”, “Tốt e4 ăn d5”, “Nhập thành cánh Vua”, “Phong Hậu”, “Chiếu”; nhánh EN theo host.lang.

AI dùng giá quân 100/320/330/500/900; vị trí quân từ công thức trung tâm/tiến Tốt, cột Xe, hàng7, che Vua so với trung tâm cuối ván theo phase; mobility nhẹ, Tốt chồng/cô lập, cặp Tượng và Tốt thông. Không sao chép bảng, engine hoặc sách khai cuộc. Negamax alpha-beta + quiescence ăn/phong (và mọi cách đỡ chiếu), MVV-LVA, killer, TT 65.536 ô typed arrays, iterative deepening và điểm mate theo khoảng cách. Quiescence yên tĩnh giới hạn sáu lớp để giữ ngân sách mức nhẹ; đường chiếu vẫn phải xét nước đỡ và có giới hạn stack.

| Mức | Chính sách | Giới hạn |
|---|---|---|
| Làm quen / L1 | d1+q; chọn có trọng số trong 120cp, khoảng 1/6 lượt nới 250cp | 150ms |
| Vừa sức / L2 | d2+q; ngẫu nhiên trong 25cp | 500ms |
| Chắc tay / L3 | dần tới d4+q, lấy độ sâu hoàn tất | PC 150.000 nút /1.500ms; TIER≤1 80.000/1.000ms |

Quét mate-in-1 trước mọi lựa chọn nhẹ tay. Cả ba mức tìm mate một nước; L3 chọn nước đã được vét cạn mọi đáp trả chứng minh mate-in-2 ở ba thế tự xây trong test. 200 ply tự đấu mỗi mức đều hợp lệ (600 tổng). Tính tất định so seed, nước, điểm, độ sâu và số nút với hai đồng hồ giả giống nhau; deadline đồng hồ thực có thể hoàn tất khác độ sâu khi tải CPU thay đổi. Các bài giới hạn thời gian thực, node cap, huỷ ở lát kế tiếp và hợp lệ chạy riêng.

Search chạy trên luồng chính bằng generator, lát mục tiêu 3ms (không quá ngân sách lập lịch 6ms), nhường MessageChannel; fallback setTimeout(0), Node dùng setImmediate. Không tìm kiếm trong rAF. Không Worker vì xiangqi hiện chạy đồng bộ trên luồng chính. 20 lượt L3 trung cuộc trong test cuối: 403 lát, p95 **3.029ms**, max **6.573ms**, đạt ngưỡng 8/16ms. Node/time cap và huỷ có test đồng hồ giả. Đây là số đo search CPU, không suy luận FPS/render performance từ SwiftShader.

Một probe độc lập 20 thế sau 14 ply từ các ván tự đấu cho mỗi mức (PC cap; số thô `level-metrics.json`):

| Mức | Trung bình nghĩ, ms | p95, ms | Lớn nhất, ms | Nút trung bình / lớn nhất |
|---|---|---|---|---|
| L1 | 12.30 | 36.22 | 62.68 | 594 / 4015 |
| L2 | 31.97 | 99.90 | 129.40 | 3788 / 20058 |
| L3 | 82.91 | 247.24 | 453.83 | 14010 / 57195 |

L3 đấu L1 20 ván từ thế đầu, đổi màu luân phiên, seed 13000+i/31000+i: **20/20 điểm (100%)**, 20 thắng bằng chiếu hết, 0 thua/hoà/dở dang; 814 ply, 45.14s tổng. `selfplay.json` giữ toàn bộ UCI, FEN cuối và số đo từng ván. Đây là mẫu kiểm hồi quy nhỏ, không phải xếp hạng sức cờ. Xin hoà: ông cụ chấp nhận nếu điểm từ phía ông≤−150cp hoặc ≥80ply và |điểm|≤30; tối đa một đề nghị/10ply, từ chối bằng câu VI/EN đã định.

Bộ quân có sáu InstancedMesh, 20 instance/type dùng chung hai màu, slot32 (đủ toàn bộ quân gốc và các quân phong). Một material chung trong mỗi bộ, canvas vân gỗ 256px tự vẽ, anisotropy8, instanceColor #E8CD98/#4A2416, roughness0.52, metalness0. Không cast/receive shadow; setNight dùng emissiveMap tối đa intensity0.15. Không có glyph trên quân đứng, nên quy tắc atlas chữ≥1024 thuộc bàn/dấu/HUD của J13a. Geometry theo TIER và grain texture được cache qua các lần ngồi; dispose chỉ thu hồi instance/material riêng.

| TIER | Draw calls bộ đầu | Tam giác bộ đầu | Bằng chứng |
|---|---|---|---|
| 0 | 6 | 10.560 | Node + renderer.info.render PC |
| 1 | 6 | 17.872 | Node + renderer phone dọc/ngang DPR3 |
| 2 | 6 | 37.936 | Node, tổng triangle geometry × số quân |
| 3 | 6 | 52.688 | Node + renderer PC |

Giới hạn 11.000/70.000 đều đạt; bảng không gồm bàn/dấu/FX của host. Lathe 12/16/24/32 cạnh; source profile≤12/16 điểm ở TIER0/1. Dùng sai lệch đường biên thay vì diện tích tam giác cục bộ, ghim chân loe/collar/chóp; thay điểm trục đáy vô hình bằng nắp phẳng để dành điểm cho đầu quân. Tất cả attributes hữu hạn, bounding box và bán kính đáy đúng test; K115, N75, R65, P55mm; Q tip101/B tip87mm theo JSON, heightOf trả danh nghĩa100/85mm. Mã quay mũi về đối thủ ở cả hai màu. Phong cấp đổi mesh trên cùng slot, giữ pose. Bounding sphere cấp sẵn nới tại chỗ, raycast vẫn tìm được quân sau khi di chuyển/phong cấp mà không cấp lại sphere trong render. `setPose/commit/baseYaw/heightOf/radiusOf/setNight` và clock/tick đều có dấu @frame, không có cú pháp cấp phát đã cấm. Sau GC: 10.000 tick +1.000 pose tăng -53824 byte; 10.000 lần đổi loại tăng -2352 byte, đều dưới64KB.

Adapter `available=true`, apiVersion1 trên module/game/grid/PieceSet/snapshot/clock/result; grid squares 8×8, pitch75mm, surface fold. Cell không đảo khi cầm tối; host xoay group π. Người chơi luôn là near; ông cụ mở ván khi người chơi chọn gỗ tối. Nhãn “Bạn · Gỗ sáng/tối”, “Ông cụ · Gỗ tối/sáng”; options level/clock0,300000,600000/side light,dark,random. Id wK/wQ/wRa…bPh ổn định; FEN QA nhiều Hậu cùng hàng thêm tên ô cho id riêng; phong giữ id Tốt; snapshot chỉ có quân sống. Typed promotion nêu quân cụ thể giữ lựa chọn đó; tap mở picker bốn quân. EP báo ô quân bị bắt; nhập thành gửi `also` Xe delay120ms; chiếu Mã `[attacker,corner,king]` đi trục dài trước, double check ưu tiên quân vừa đi.

| Host/API dùng | Hành vi và fallback |
|---|---|
| tier, lang, now | TIER cho hình học/ngân sách, VI mặc định, clock LIFE1. now lỗi/không hữu hạn dùng mốc trước; tick không gọi host effect. |
| THREE, isTouch, reducedMotion | PieceSet dùng three r160 qua import map của repo. Host giữ xử lý touch, camera và reduced motion; adapter không dựng lại các chức năng này. |
| store.get/set | Chỉ boards.chess trong namespace host. Lỗi get→resume false; set/quota lỗi→vẫn chơi. Save hỏng bị bỏ. |
| record | `{game:'chess',outcome,key:'chess|'+startedAt+'|'+plies+'|'+reason}`; kết thúc một lần, dedupe thuộc host. Thiếu/throw không làm hỏng ván. |
| setPieces | Reconcile instant khi start/resume/qaLoad hoặc effect lỗi. Không tự thêm scene ngoài object3d của PieceSet. |
| animateMove | Gửi id/from/to/capture/also/promote/check, chờ promise; lỗi effect→reconcile trạng thái luật đã commit. |
| result | Mọi reason trong hợp đồng, outcome tương đối người chơi, kingCell near/far; matingWord chỉ checkmate. Thiếu/throw vẫn giữ kết quả kết thúc. |
| pickPromotion | Q/R/B/N với nhãn VI/EN; null không đổi thế. Thiếu helper→Hậu và status thông báo; picker lỗi→huỷ. |
| announce | Optional, lời nước đi theo ngôn ngữ; không dùng DOM/live-region trực tiếp. |
| thinking | Optional, true→search→đợi đủ450ms→animateMove→false. Huỷ khi resign/rời bàn/thay thế. |
| status, error | Status lượt/kết quả/fallback, error illegal/AI; guard cả trường hợp thiếu hoặc throw. |
| sound.play | Optional, chỉ cue draw khi thoả thuận; FX/clack/drum/gong đều do host. Không AudioContext. |

Đồng hồ chạy từ host.now, kể cả chọn phong cấp; thời gian AI suy nghĩ và cân nhắc xin hoà tính vào bên ông cụ. Animation tạm dừng giờ, trả lại bên tới lượt khi xong. Tick chỉ thay số/đánh dấu flag, timer ngoài frame chốt kết quả. Không giờ→null/null/null. Rời bàn lưu rồi dừng giờ; resume không trừ thời gian ngoài bàn. Test gồm flag timeout/timeout_insufficient, thiếu helper, quota, huỷ picker trong lúc xin thua, rời bàn khi AI đang chờ, clock đề nghị hoà, cooldown qua resume và ưu tiên flag so với xin thua cùng frame.

Save sau mỗi ply (trước/sau effect để chịu rời bàn giữa animation) và dispose:

```js
{v:1, startFen, moves:[/* UCI */], options:{level,clock,side},
 clocks:{near,far,at}, startedAt, seed, lastOfferPly /* optional v1 */}
```

Tối đa600ply, dưới16KB. Trường v1 bổ sung tuỳ chọn lastOfferPly giữ giới hạn xin hoà qua resume; save v1 cũ thiếu trường vẫn đọc được. Resume kiểm kiểu/options/clocks/FEN, phát lại từng nước hợp lệ, từ chối ván đã kết thúc; resign/agreed/timeout xoá save. Option dành ván mới không làm sai clock save ván hiện tại. Ván hợp lệ dài hơn600ply vẫn được chơi nhưng ngừng lưu, không bịa hoà50 nước. Seed lượt dẫn xuất từ seed ván + số ply để resume giữ lựa chọn. qaLoad nhận FEN, đặt lại đồng hồ, giữ options; chỉ J13a được đưa method này ra QA localhost.

Bằng chứng nằm trong `/work/evidence/j13b/` (hiện khoảng 8.12MiB tệp thường, dưới50MB). Preview là cảnh phụ có bàn và đèn thay thế, không ship vào repo; không phải ảnh gameplay thành phố. Tất cả preview/quality 0 pageerror/console.error. Danh sách:

- `preview/png/{pc,phone,landscape}-{day,night}-{start,lineup,promotion,lying}.png` — 24 ảnh, PC1280×720, phone390×844 DPR3, landscape844×390 DPR3.
- `preview/png/pc-tier0-start.png`, `pc-tier0-lineup.png` — hai ảnh TIER0; góc ghế78° portrait/68° PC.
- `quality/silhouettes-tier0.png`, `silhouettes-tier1.png`, `silhouettes-tier3.png`, `chess-contact-sheet.png` — cạnh SVG sáng/tối và `_check/chess.png` đúng nguồn; attempt1 giữ bản đối chiếu đầu.
- `preview/results.json`, `quality/results.json`, `ai-metrics.json`, `level-metrics.json`, `selfplay.json`, `logs/*` và `allowed-paths.json` — số thô/log/phạm vi.

Tự đánh giá: TIER2–3 giữ đầy đủ vòng cổ và dáng đầu, hai gỗ phân biệt được trong cảnh preview ngày/đêm. TIER0 còn thô hơn đường cong SVG, đặc biệt đầu Tượng và chóp rất nhỏ, do12 điểm profile/12 cạnh; không gọi đó là silhouette hoàn toàn trùng SVG. Vân có tính đều hơn gradient vẽ tay nguồn và mặt gỗ tối sâu hơn ở góc chính diện. Mã nhìn từ ghế dốc78° lộ bề dày nhiều hơn ảnh ngang. Cần art director kiểm trên GPU thật với ánh sáng bàn đá; ảnh hộp không chứng nhận vấn đề halo, bàn tay/tóc, vòng chọn bị che hay UI của J13a đã được sửa.

Design gaps đã giải quyết sát nguồn: path đầu Mã56mm + đế21mm + vát vượt chiều cao75mm; chuẩn hoá riêng trục y của đầu+vát về75mm tổng, giữ path/depth24mm. Miệng Xe trong profile lên65mm che các răng6mm; hạ miệng tới59mm để bốn răng kết thúc65mm. JSON transcription vẫn nguyên vẹn, không sửa nguồn. Nỉ dưới đáy bỏ vì không thấy từ ghế.

Driver hậu merge (không nằm trong repo):

```sh
node /path/to/evidence/j13b/driver/j13b_ingame.mjs --base http://127.0.0.1:8177/
```

`PW_PATH`/`CHROME_PATH` trỏ Playwright/Chrome của máy chạy. Mặc định driver dùng GPU bình thường; `--cpu` chỉ cho kiểm chức năng hộp, `--stub` tự dùng SwiftShader và đóng dấu stub. Khi chạy GPU Windows, Claude dùng cơ chế khoá GPU có sẵn của repo. `--out <directory>` đổi nơi ghi. Không import J13a, chỉ gọi đúng sit/loadPosition/play/fx/freezeFx/stats/stand. Nhận diện checkerboard từ ảnh để bấm canvas thật e2→e4 (không thêm projectCell hook); lưu phép khớp, điểm bấm, snapshot trước/sau và dấu nghĩ. Nếu stats không có session calls/triangles hoặc board không nhận diện được, driver thất bại và giữ số thô để tích hợp, không coi là đạt.

Dry-run stub độc lập tại `preview/stub.html` đã hoàn tất: **28 PNG, 12 lượt hai tap thật, 0 lỗi**, summary tại `driver/dry-run/summary.json`. Gồm12 thế đầu (cả chess-opera/chess-lake × ngày/đêm × phone dọc/ngang/PC), castle130ms, EP350ms, picker, knight-check400ms, win1200ms, lose1300ms, draw300ms cho phone/PC và hai panel kết quả landscape. Driver kiểm union widget HUD≤25% phone/12% PC, không panel lớn hơn nửa màn hình, không nút bị cắt/overflow; đọc budgets TIER0≤10/14k và TIER3≤11/80k. **Các con số budget/DOM từ stub chỉ chứng minh driver thực thi, không chứng minh host thật.** Sau merge phải chạy lệnh trên và xem ảnh avatar/hand reach, nhãn và vòng dấu vẽ trên quân, tương phản đêm, halo và panel landscape trong điều kiện thật ở cả hai bàn.

Hai lệnh nghiệm thu đã chạy nguyên cờ yêu cầu:

```sh
node --import ./tests/net/register.mjs --test tests/j13b_*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
```

J13b: **51/51 pass**, 0 skip, 17.36s. Toàn repo: 776 pass, 15 fail, 2 skip / 793 tests, 101.51s. Base trước mọi sửa: 725 pass, 15 fail, 2 skip / 742 tests, 160.84s. Cả 15 lỗi cuối trùng tên các lỗi trên base, **0 lỗi mới**; bằng chứng `logs/base-tests.log`, `logs/full-final.log`, `logs/failure-comparison.json`. Không sửa test nền hay cài dependency để né lỗi.

| Nơi test nền | Tên lỗi (trùng base và cuối) | Nguyên nhân/bằng chứng |
|---|---|---|
| `tests/act_compact.test.mjs:49` | activities retain actual state counts and every authored coach key | Không có object Git 74050a34 trong bản sao một mốc. |
| `tests/audio_review.test.mjs:98` | Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion | DOM giả hiện có thiếu dots.append. |
| `tests/en_polish.test.mjs:25` | phone contact, call and quest labels have EN paths | Thiếu chuỗi EN “Active tasks · your progress” trong app quest của base. |
| `tests/ld_invite.test.mjs:29` | front door pictures and OG art match approved provenance | Thiếu asset brand được test tham chiếu (assets/brand/ui3-out/hero-). |
| `tests/ld_invite.test.mjs:52` | invitation uses the site mode and preserves legal, age, identity and boot hooks | Regex kỳ vọng nhánh PUBLIC_SOLO không khớp js/entry.js của base. |
| `tests/ld_invite.test.mjs:65` | first page code transfer delta stays under 10 KiB and art references have provenance | Không có index.html tại object Git 4c29ddead… mà test dùng so sánh. |
| `tests/ld_queue_frontage.test.mjs` | tests/ld_queue_frontage.test.mjs | Thiếu gói ws (không có server/node_modules). |
| `tests/ld_queue_server.test.mjs` | tests/ld_queue_server.test.mjs | Thiếu gói ws (không có server/node_modules). |
| `tests/npc_talk_runtime.test.mjs:21` | dialogue adds a social line, keeps original story lines, language and completion action | DOM giả hiện có thiếu dots.append. |
| `tests/preship_fixset.test.mjs:117` | rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | Thiếu @electric-sql/pglite. |
| `tests/preship_fixset.test.mjs:133 (cleanup succeeds)` | rollback executes recovery in order when cleanup succeeds (all production calls stubbed) | Không có powershell.exe trên Linux; spawnSync trả status null. |
| `tests/preship_fixset.test.mjs:133 (cleanup fails)` | rollback executes recovery in order when cleanup fails (all production calls stubbed) | Không có powershell.exe trên Linux; spawnSync trả status null. |
| `tests/tour_overlay_policy.test.mjs:5` | save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | Harness cứng đường dẫn Chrome Windows C:/Program Files/Google/Chrome/Application/chrome.exe. |
| `tests/ui3_brand.test.mjs` | tests/ui3_brand.test.mjs | Thiếu sharp. |
| `tests/wave7_atlas.test.mjs` | tests/wave7_atlas.test.mjs | Canvas 2D giả của loader trả undefined cho getImageData; facade_atlas.js:419 đọc .data bị lỗi. |

Còn ngoài phạm vi: PvP cờ vua online; nỉ dưới đáy; gameplay/screenshots/real-GPU review sau ghép J13a. Hạn chế lưu >600ply nêu rõ ở trên. GO dưới đây là bàn giao các module/driver J13b có test và preview; chưa phải chứng nhận phát hành cả host thành phố đã merge.

STATUS: GO
