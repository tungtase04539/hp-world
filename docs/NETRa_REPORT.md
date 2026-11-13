# NETRa — thẩm quyền vùng chơi máy chủ, cờ mặc định TẮT

Commit mã: `ff011eae43a18a10204ef49da3c739c3088284d2`. Báo cáo được commit riêng sau các kiểm tra cần HEAD sạch.

BASE trước sửa: `fa0ec520c2b5f940c933cb8e6b8d39dd8ef4e887`; nhánh `mac/NETRa`, Mac arm64. Mọi base/diff đều dùng SHA ghim này. Không đọc final_gate.log, không dùng ref noibo cục bộ.

Ứng viên chỉ dành cho host gộp sau cut rel1711 **16/11 12:00**, tuyệt đối không vào rel1711. `NET_REGIONS` mặc định rỗng; chưa bật trước NETRb + SRVIMG + RELW2. **SRVIMG must include NETRa+NETRb**.

## Thay đổi

- Thêm area bất biến cho `ring,doson,dsea`; factory rỗng trả đúng `null`. Máy chủ tạo một area khi register rồi tiêm vào checker riêng của từng phiên.
- Checker chỉ dùng thẩm quyền mới ngoài core; giữ thứ tự TELEPORT trước OUT_OF_BOUNDS trong dải mềm, cờ cứng ngay khi cách hợp vùng hơn 50 m, dung sai 2 m và mọi luật tốc độ/đồng hồ/vehicle như BASE.
- Bề mặt ngoài core dùng BASE + chỉ mục cầu riêng lazy 128 m phủ WORLD + dung sai A3. BOAT có footprint dsea; `waterOk` vẫn bắt buộc để ngăn chạy thuyền trên đất. WALK không nhận dsea.
- Không đổi MOVE/MV/MCF/exports của move.js, chỉ mục BASE ±2048, spawn/rejoin, quest3_world, bots, wire/quant/grid/codec hoặc client. Không có UI text mới.

## A0–A6

`dl` = `node /Users/macstudio/hp-world-work/jobs-out/NETRa/deadline.mjs <seconds>`; không dùng GNU timeout. E = `/Users/macstudio/hp-world-work/jobs-out/NETRa`. Mọi lệnh dài có giới hạn; `E/commands.jsonl` ghi argv, cwd, exit và thời lượng.

| Gate | Exit / kết quả | Bằng chứng trong E |
|---|---|---|
| A0 | 0; 10/10 REQUIRES/REQUIRES_NOT trên BASE | requires.json; đã đọc CLAUDE, KNOWLEDGE §3/§4/§8c và WAVE2 PLAN §2 P2 |
| A1 | 0; 162 hit ban đầu + 69 dòng kiểm kê env bổ sung trên SHA ghim, từng hit có DECISION | census.txt, census-index.json |
| A2 đỏ | 1 như yêu cầu; chỉ test đầu đỏ `NETRa region authority missing: 4`, 21 test sau skip vì module vắng | base-red.tap, base-red-final.tap |
| A2 cuối | 0; **25 pass, 0 fail/skip/todo**, cả plain Node và có --import register | final.tap, final-preloaded.tap |
| A3 | 0 hai lần JSON và hai lần --emit; từng cặp trùng byte | probe.json, probe.2.json; geometry.emit.1.mjs, geometry.emit.2.mjs |
| A4 máy chủ | 0; 102 pass, 0 fail, 2 skip có sẵn; BASE cùng số và cùng ca | regress-server.tap, base-regress-server.tap |
| A4 client | 0; 20 pass, 0 fail/skip; BASE cùng số | regress-client.tap, base-regress-client.tap |
| A5 | CLI 124 (deadline); tiếp tục 129 tệp exit 1; đủ 441 tệp. 35 ca con base/env tại 14 tệp; 2 ca HEAD đã xanh sau commit | selection.json, selection-coverage.json, test-select*.log, base-env-comparison.json, candidate-nx112-postcommit.tap |
| A6 | 0; fence 11 tệp, không incidental; ngân sách 31/40, 8/10, 2/6, 7/12 | audit.json, move_diff.txt; git diff --check |

A4 chạy đúng 18 tệp server và 4 tệp tests/net mà task liệt kê, concurrency=1. Hai skip server là ACL tổng hợp và parser Windows PowerShell 5.1, cùng có trên BASE. Detached BASE worktree nằm trong E, dùng dependencies sẵn có và đã được gỡ sau đối chiếu (base-worktree-remove.log).

## Quyết định census

`E/census.txt` chứa dòng nguồn BASE và quyết định cho từng hit. Các điểm chính:

| Nguồn BASE | Quyết định |
|---|---|
| move.js:262/386/477; validate.js:52/182 | Chỉ tiêm area, nhánh null giữ các câu lệnh BASE; factory per-session nhận area đã tạo một lần |
| gateway.js:634; các test/fakeserver/bench gọi MoveCheck hoặc createValidator | Giữ nguyên call site; checker không opts vẫn là null; regressions/selector bao phủ |
| constants.js:25; entrypoint.js:20; main.js:203/204 và các clamp client | Read-only; PLAY_RADIUS và client thuộc phạm vi lõi/R1h |
| spawn.js:19; shared/spawns.js:45; footprints.js:154; quest3_world.js:106/135/153 | Read-only; trở lại vùng mới vẫn về core cho tới NETRb |
| move.js:156/208/234 và consumers onBridge/landOk | BASE index và surface exports nguyên hành vi; area có cache rộng riêng |
| ops_static env documentation, publicConfig/SECRET_KEYS và các registry/census trong tests/tools | Giữ nguyên; cờ mới chỉ là dòng comment trong .env.example, không phải secret/public wire field |

**Incidental:** không có.

## Nguồn vùng và hình học

- `ring`: đĩa bán kính 10 050 m; `tools/data/ring_common.mjs:11` ghi OUTER=10 000, cộng 50 m theo task.
- Phép chiếu 1:1 từ `tools/process_osm.mjs:16–18,79–81`: gốc (106.68182,20.85750), x hướng đông, z hướng nam; UX=111320·cos(LAT0), UZ=110574. Bbox 106.74–106.83 × 20.64–20.76 thành [6052,10781]–[15414,24050] m.
- `doson`: MASK hiện tại (mapdata.js:6; terrain.js:46), lấy đúng tâm lưới MASK 40 m, ngưỡng landAt≥0.5, đệm 160 m, đơn giản hóa 64 m; chặn trong bbox. Sai lệch bảo thủ so MASK ≤281 m, dưới trần 300 m. Đủ **26 097/26 097** tâm ô đất; không bỏ ô đất nhỏ do lệch lưới.
- Không có tools/data/doson/; ROADS_DT/ROADS_REGION không có ref/name chứa 353. Vì vậy nguồn hành lang là **`source:'hull'`**, đệm 1 500 m từ DOSON_CUT [4780,8792] đến trọng tâm polygon bán đảo [9037,15410]. CUT được xác nhận thêm ở docs/v2/design/D9/SPEC.md:46. Các cap là bao lồi bảo thủ, không thu hẹp buffer.
- Polygon literal sinh bởi `netr_region_probe.mjs --emit`, nguyên mét và deep-frozen: hành lang **34 đỉnh**; đất chính **68**, 3 lỗ × **3**; đảo **9**. Mỗi vòng ≤200 đỉnh. Ring và buffer biển tính giải tích từ các biên này.
- `dsea`: footprint dành riêng BOAT trong 4 800 m từ polygon đất Đồ Sơn; bề mặt nước/docking được kiểm riêng. Đi bộ ở mẫu biển với chỉ dsea bật trả **MV.OUT_OF_BOUNDS=4**; BOAT hợp lệ trả **MV.OK=0**; BOAT trên điểm đất sâu trong bán đảo trả **MV.MODE=6**.

## A3: bảng đo và gate

74 953 mẫu tim đường ROADS_DT + ROADS_REGION, khoảng cách ≤5 m, lấy mọi điểm 1588<r≤10000 hoặc trong doson. Không chọn mẫu theo kết quả chấp nhận.

| Dung sai m | BASE landOk đạt | Region landOk đạt | Tỷ lệ region |
|---:|---:|---:|---:|
| 0 | 74937 | 74937 | 99.978653% |
| 5 | 74937 | 74944 | 99.987992% |
| 10 | 74937 | 74949 | 99.994663% |
| 15 | 74937 | 74953 | 100% |
| 20 | 74937 | 74953 | 100% |
| 25 | 74937 | 74953 | 100% |

Chọn **REGION_EDGE_TOL_M=0**, nhỏ nhất đạt ≥99.9%. 16 mẫu còn lại bị giữ nguyên kiểm bề mặt theo BASE; không tăng dung sai tùy ý.

- Cầu thật ngoài ±2048: **0 way / 0 deck point**, emptyData=true; không có cầu ngoài lõi trong snapshot này để tuyên bố đo thực địa 100%. Gate không có điểm trượt; test riêng thêm cầu BRIDGE_WAYS và đường ELEVATED_RI tổng hợp vào module/index biệt lập, trên nước và trong ring ngoài ±2048, kiểm cả half-width/margin và WALK được nhận. Mảng nguồn luôn được phục hồi; BASE onBridge vẫn false ở fixture.
- Ring: **720 tia × 1 711 mẫu = 1 231 920**, r=1500..10050, không mẫu nào outside>0. DOSON_CUT cách ring vật lý 10 km **7.380476 m**, nằm trong ring authority 10050 m và trong doson, nên mối nối dưới 50 m.
- Biển: **2 000** điểm từ 262 trạm bờ (bước 40 m, dò ngang 20 m), khoảng cách gần bờ đo được 1601.57–4382.69 m, chừa 100 m cho sai số lấy mẫu. Không lọc theo isWater, waterOk hoặc boatOutside. **2000/2000** water points, boatOutside=0 và waterOk=true.

## Chứng minh cờ tắt

Oracle `server/test/fixtures/netr/move_base.mjs` là byte copy BASE; đúng 3 dòng import được đổi đường dẫn. Hoàn nguyên 3 specifier cho SHA-256 **501be87264418753d0fd59121559ae7a501124a6b7acfc2b84f018646e147b27**, trùng bản git show BASE. Test kiểm cả hash, số dòng khác và exports/MOVE/MV/MCF.

Corpus **200 000 mẫu / 400 phiên**, so BASE với cả `new MoveCheck()` và `new MoveCheck(undefined)` từng tuple code/hard/lastDist/lastLimit/lastWin/lastSpan/lastDt/accepted/lastX/lastZ/lastMode. Có đủ 16 vmodes, 8 tổ hợp MCF, đủ 7 mã MV, hack tốc độ/teleport/clock, **1517 wrap**, **231 gap>30s**, **532 reset**, **13132 correctTo**, **16500 mount toggle**, **34 phiên đi tới 3 km**. Tuple digest: `4b4ba2e4efe51dac26253eb1ddbcbf2558a71bb463a378ab648481809e4d83bd`.

**100 000** điểm surface, **99 058** ngoài index BASE, so onBridge/landOk/waterOk/surfaceKind/inPlayDisc/clampY; digest `e9af65f83781637651cd758b5cb63157f443c12f0ebddab7a11f08b75515a510`. Có thêm **5000** mẫu checker trong core với area bật. Chuỗi hard bounds Validator trùng BASE: điểm **5 → 9.934 → 14.868 → 19.802 → 24.736**, 4 CORRECT, kick ở mẫu 5.

## Selector và đối chiếu BASE

**SELECTOR_FULL_SKIPPED**: selector ban đầu yêu cầu FULL vì fixture move_base.mjs bị 46 test quét tới (>40). Task cấm full suite. Dùng chính reach/modesOf/stemOf/stemHits của selector để hợp các test trước bước nâng FULL cho từng tệp thay đổi: **407**, khớp selectedBeforeFull. CLI nhận danh sách đó, chọn **441/1660**, full=false trước --run. Hai lần gọi CLI tổng cộng (JSON và run), --no-cache. Có một lượt tiếp tục qua API runTests của cùng selector; tổng hai lượt thực thi test. Không chạy full suite.

Lệnh run dùng file MAC_ATTACH thật:

`dl 2700 node /Users/macstudio/hp-world-work/macq/jobs/NETRa/incoming/inputs/box-attach/primer/test_select.mjs --base fa0ec520c2b5f940c933cb8e6b8d39dd8ef4e887 --run --no-cache --files-from "$E/selection-per-file.txt"`

Lượt CLI đạt deadline 2700 s khi đang ở nhóm server; exit 124. Dòng thật của selector (bộ đếm chỉ có các nhóm đã khóa reporter):

`TEST_SELECT pass=2335 fail=32 files=441 ms=2698636 skip=14`

Bốn nhóm trước đã hoàn tất, 172 tệp duy nhất. Nhóm server concurrency=1 đã đi qua 140 tệp; observer chỉ đọc argv/cwd của worker được xác nhận thuộc lượt này, ghi thứ tự đơn điệu trong selector-progress.jsonl. API runTests chạy lại tệp đang dở và toàn bộ phần sau trong manifest, 129 tệp. Kết quả:

`TEST_SELECT pass=2002 fail=5 files=129 ms=1313724 skip=5`

`selection-coverage.json` kiểm **172 + 140 + 129 = 441**, full=false. Tệp NX111 bị ngắt đã đạt trong lượt tiếp tục. Không cộng các bộ đếm reporter này thành một tổng test duy nhất vì lượt gốc chưa khóa nhóm server.

Hai lỗi NX112 là assertion nguồn worktree phải bằng HEAD (server/test/nx112_u18_cohort.test.js:32), đã tái hiện trước commit; BASE sạch đạt. Sau commit mã, chạy nguyên tệp lại: **6/6, 0 fail/skip**, exit 0. Tệp và assertion gốc giữ nguyên. Script hygiene chạy lại khi tệp mới đã được Git theo dõi: **87/87**, exit 0. Hai ca Pages HEAD chạy sau commit vẫn có đúng cùng 756 finding BASE; postcommit-pages-comparison.json xác nhận hash trùng.

Các lỗi nền/inherited đã đối chiếu (35 ca con ở 14 tệp, cộng ca cha NX20 theo reporter) có cùng tên ca và dấu hiệu lỗi trên BASE: /proc (FIX2FU, I1e); prctl (NX86); G5b sai khác số thực ~2e-16 (NX20); Linux supervisor (NX07/NX75); thiếu /opt/box/game-shot.mjs (NX76/NX81); Pages giữ nguyên 756 finding source-context (hash tập finding **4f0b941c2c9a98c44ec9c4b5b400144bcaf61ef4b9e341aebf77f5378873dd64**) và NX83 append barrier; I1a thiếu /work/i1a-restart-*, I1e internal thiếu /proc/self/task/<pid>/children; NX140 có cùng hai observer false!==true và child-rss-ceiling/resource-baseline trên arm64. Chi tiết từng ca, signature và log BASE: `base-env-comparison.json`. 37 hàng đối chiếu đều PASS: 35 ca nền và 2 ca HEAD đã giải quyết bằng commit. Phân loại `base/env`/inherited theo MAC TEST RULE; không sửa những tệp read-only này.

Selector đã chạy các browser-driven test hiện có, gồm NXJc/NXJcc viewport, bằng headless Chromium qua gpulock/ANGLE Metal. Các gate mới của NETRa chỉ dùng Node; không có tuyên bố GPU. Các test deploy dùng stub_wrangler/dry-run, không phát hành hay đọc tài khoản thật.

FIX2FU và I1e dùng collector /proc nên giữ handle con trên Mac sau khi test đã đỏ. Chỉ dọn PID được chứng minh là hậu duệ của chính deadline/runner trong lượt này, cwd đúng worktree hoặc E; ghi chain/cwd trước tín hiệu trong `selector-owned-watchdog-cleanup.json` và `i1e-owned-cleanup.json`. Không kill theo tên/cổng/SHA và không đụng job khác.

## Rủi ro và bàn giao

- Hành lang hull là fallback được task cho phép, rộng hơn đường thật. Khi M1a xuất dữ liệu 353, phải sinh lại literal và chạy lại A3 trước khi bật vùng.
- MASK 40 m và polygon đệm là superset cho authority, không phải biên địa lý hay collision client. Không suy kết quả render/GPU từ probe Node.
- Dữ liệu hiện không có cầu ngoài index BASE; wide-index có oracle tổng hợp cho BRIDGE_WAYS và ELEVATED_RI, cần chạy lại trên dữ liệu cầu mới khi có.
- NETRb vẫn phải sửa wire vượt ±1638.35 m và gating từng phiên; spawn/rejoin tiếp tục core. **SRVIMG must include NETRa+NETRb** trước RELW2. Không đặt NET_REGIONS trong môi trường thật.

## NETRa (2026-11-13)

Bài học: tách authority hình học, luật bề mặt và wire/session gating; literal null cùng oracle byte BASE cho phép thêm vùng sau cờ tắt mà vẫn chứng minh đường lõi không đổi. Lấy mẫu tâm lưới MASK gốc để không bỏ đảo nhỏ. Khi selector nâng FULL do helper census, giữ nguyên tập phụ thuộc trước nâng và ghi rõ ngoại lệ; lỗi nền tảng phải có đối chứng BASE thay vì sửa ngoài fence.

STATUS: GO
