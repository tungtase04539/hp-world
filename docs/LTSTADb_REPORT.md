# LTSTADb — ngồi trên khán đài Lạch Tray

Nhánh: mac/LTSTADb. Base ghim: 6dcafab2858787129359bef6e88e5fcb3623bca7.
Bằng chứng: /Users/macstudio/hp-world-work/jobs-out/LTSTADb.
Code commit: 86717c28db8102bac445435f13e65f16663d0d02. Báo cáo được commit riêng trên cùng nhánh; commit tài liệu không đổi runtime. Source/test freeze: 2026-11-13T18:21:37.365Z, bốn SHA-256 trong source-frozen.json.

Code và các regression đạt; NO-GO nghiệm thu vì dung sai A4 .05 m so với y gốc không đạt với bước lượng tử hóa protocol .25 m. Sai số trên dây và chân vẽ remote đều bằng 0. Không thay protocol/net/server ngoài WRITE_SET để làm gate xanh.

## Thay đổi

Thêm js/ui/stand_seat.js, đăng ký cạnh bench trong dot1.js. Ghế đọc world.lmProc.seats muộn, chọn slot gần nhất ở pitch của descriptor, dùng ctxSit/ctxStand và addPose. Pose có y=tread+.42-.86, yaw từ dữ liệu hàng. Đứng dậy khi di chuyển, nhảy, mount, teleport/respawn, vào interior hoặc module bị gỡ. Teleport/respawn giữ đích mới; đứng thông thường trả root về tread. Không mở rộng BENCHES, ACTION, protocol hay server.

move.js nhập STAND_ZONES, dựng bbox một lần, kiểm point-in-ring không cấp phát trong mỗi lần gọi. Trong vùng stand, nhánh non-BOAT giữ y tới min(Y_MAX,max(hi,yMax+Y_TOL_M)); không đổi cận dưới hoặc quy tắc tốc độ/surface/teleport.

## Kiểm thử ghế

Test mới tự nạp tests/net/register.mjs ở câu đầu, dựng builder và terraces thật bằng makeCtx. Graph từ cổng (626.5,739.7), cạnh .35 m, STEP_UP/drop 1.2 m, decks.yAt/crossesParapet/pushOutBelow. Đã thăm 356,993 nút.

| Stand | Slot | Đi tới được | Ngồi được | Đồng thời đi/ngồi | Lệch yaw lớn nhất |
|---|---:|---:|---:|---:|---:|
| W | 5,928 | 100% | 100% | 100% | 10.663° |
| E | 4,294 | 100% | 100% | 100% | 11.656° |
| NW | 2,020 | 100% | 100% | 100% | 1.138° |
| SE | 2,002 | 100% | 100% | 100% | 1.197° |

Tổng: 14,244 slot / 810 descriptor. Mọi slot được kiểm pose y=tread-.44, hướng vào tâm sân ±15°, đứng về tread và footSurfaceY thật cho remote SIT. Test còn kiểm module late/off, mounted, bench-seated, interior, stale prompt, jump/move/mount/teleport/respawn, import không DOM/Worker, lower bound, NaN, ceiling, ngoài vùng 3 m và BOAT.

Base-red: test đầu in `LTSTADb clampY sinks stand player: 3.5`, đúng assertion; không SyntaxError, timeout hoặc skip. Bản cuối và plain Node đều 8 đạt / 0 hỏng / 0 skip.

## Cao độ và mode mạng

W top-row probe: (634.4485947071696,640.0847960359948), tread=13.6 m.

| Mode | Trước | Sau |
|---|---:|---:|
| WALK | 3.5 | 13.6 |
| RUN | 3.5 | 13.6 |
| AIR | 4.3125 | 13.6 |
| SIT | 3.5 | 13.6 |
| BOAT | 3.5 | 3.5 |

server/src/game/gateway.js:28 nhập clampY từ js/shared/move.js; :727 áp dụng cho STATE được validator chấp nhận, :732 đặt entity. Các caller còn lại tại :127/:137/:647 là relocation/visit/spawn WALK; census-classified.md phân loại mọi caller và provider.

main.js:808 đặt pState.sit từ pose; js/net/net.js:1662 chọn MODE.SIT, :1681 gửi ps.pos.y. server/src/game/validate.js:160 chấp nhận mode không mounted mà không cần vehicle/bench claim; server/src/social/bench.js:172–173 bỏ qua session không s.bench. Test validator xác nhận local SIT có 0 violation/points/correction. Không cần chuyển thành WALK hoặc đổi protocol.

js/net/remote_avatars.js:601 dùng footSurfaceY(a.x,a.z,a.gref) cho SIT. Test nạp world.js thật và cùng DECKS, không dùng bản sao hàm.

Lượng tử hóa hiện hữu: js/shared/quant.js:16 có Y_STEP=.25; js/shared/codec.js:241 mã hóa qY(s.y). Vì vậy y gốc W=13.16 thành y trên dây=13.25. Live ghi cả sai số wire và raw; không thay protocol ngoài WRITE_SET. a4_precision.mjs đọc đúng các sample đã đo: exit 1, 8/12 sample vượt .05 m, max=.11 m. live.json.ok là kết quả scenario theo wire; a4_precision.json là phép kiểm raw của hợp đồng và là lý do NO-GO.

## Live native

T3 và T1 đều đi bằng input/physics thật từ cổng tới sân, lên W top row, tương tác ngồi/đứng, xuống W rồi lên hàng E y=6.8, ngồi/đứng và đi xuống. Tuyến qua collision thật của world dùng grid .35 m để tránh vật cản phố. Không thay collision, terrace hoặc dữ liệu landmark. Traffic tắt. GPU được giữ qua gpulock, ANGLE Metal Apple M5 Ultra; mỗi client ghi __hp.tier và renderer thật. live.json và sit-log.json giữ cả client A/B, STATE thô trước encode, STATE thực trên dây, received y và drawn feet.

| Cảnh (cùng kết quả T3/T1) | y gốc A | y STATE | y nhận B | chân vẽ B / tread | sai số raw |
|---|---:|---:|---:|---:|---:|
| W đi trên hàng cao nhất | 13.60 | 13.50 | 13.50 | 13.60 / 13.60 | .10 |
| W ngồi | 13.16 | 13.25 | 13.25 | 13.60 / 13.60 | .09 |
| W đứng dậy | 13.60 | 13.50 | 13.50 | 13.60 / 13.60 | .10 |
| E ngồi | 6.36 | 6.25 | 6.25 | 6.80 / 6.80 | .11 |
| E đứng dậy | 6.80 | 6.75 | 6.75 | 6.80 / 6.80 | .05 |
| Về sân sau khi xuống | 2.00 | 2.00 | 2.00 | 2.00 / 2.00 | 0 |

Cả 12 sample có sai số B nhận so với STATE thực gửi bằng 0 và sai số chân vẽ bằng 0. A có 2,230/2,240 STATE được nhận ở T3/T1, 0 CORRECT, mọi bộ đếm violation bằng 0, benchClaim=false; bốn client có 0 console error. Nếu A4 so với y gốc trước lượng tử hóa, 8/12 sample vượt .05 m; cả bốn sample ngồi W/E đều vượt. Đây là giới hạn định lượng chưa được xác nhận thay đổi gate, không gọi là PASS cho điều kiện raw.

Ảnh T3/T1 W/E, A/B: T{3,1}-{W,E}-sit-{A,B}.png. Ảnh W được bổ sung ở camera dưới mái qua live-shots.json; các cold boot bổ sung cũng có 0 console error, 0 correction/violation. Ảnh góc mái che ban đầu giữ trong roof-occluded-shots/. Không chỉnh pixel hoặc giấu hình học để chụp.

## A0–A6

| Gate | Kết quả hiện tại | Bằng chứng |
|---|---|---|
| A0 | PASS 12/12 source contracts; LTSTADa STATUS GO | requires.json; docs/LTSTADa_REPORT.md addendum |
| A1 | PASS | census.txt; census-classified.md |
| A2 | PASS, base-red đúng assertion; cuối 8/0/0 plain + preload | base-red.tap; final.tap; final-plain.tap |
| A3 | PASS server 56/0/0, LTSTADa 12/0/0 | server-regression.tap; ltstada.tap |
| A4 | live/supplement exit 0, wire/feet PASS; raw audit exit 1 ⇒ FAIL | live.json; live-shots.json; PNG; sit-log.json; a4_precision.json |
| A5 | named gates exit 0; selector exit 1 có đối chứng; NX112 sau commit exit 0 | gates.json; gpu-gates.json; test-select.log; nx112-postcommit.tap |
| A6 | PASS WRITE_SET, Provides 4/4, diff-check, source freeze, commit và cleanup | review.json; source-frozen.json; diff-stat.txt; self_review.md; base-remove.log |

Selector dùng base ghim, full=false, chọn 411/1724 tệp. Một file tests/fix2fu_watchdog.test.mjs được Darwin quarantine (WDMAC, /proc), nên runner chạy 410 tệp; các dòng TEST_SELECT_DARWIN_SKIP là base/env. Không chạy full suite. Tập tệp trước/sau khi thêm báo cáo giống hệt nhau (selection-run.json và selection.json); không có test bổ sung bị bỏ sót. Mọi test mới có 0 skip; 16 skip trong footer thuộc test cũ.

```text
TEST_SELECT pass=3999 fail=75 files=410 ms=4223859 skip=16
```

Giữ nguyên footer trước commit, không sửa thành xanh. Hai failure NX112 yêu cầu source tracked phải khớp HEAD; sau code commit, toàn file nx112_u18_cohort.test.js đạt 6/0/0, exit 0 (nx112-postcommit.tap). Các failure còn lại đều có case trùng trên detached base ghim. review.json ghi từng tên case và log base tương ứng, không có failure chưa được phân loại sau focused rerun.

| Nhóm base/env | Nguyên nhân quan sát trên cả HEAD/BASE | Bằng chứng BASE |
|---|---|---|
| M1c, E10, NX79, R1b/R1c | pin/hash/inventory hoặc input contract cũ | base-root.tap |
| NX86 | Python prctl không có trên Darwin | base-nx86.tap |
| G3a/G3c, G4a–e, NX21 | off-graph pin cũ và source-export fixture/path | base-v2.tap; base-v2-preload.tap; base-nx07-nx21.tap |
| I1e client/server | cleanup đọc /proc | base-v2.tap; base-i1e-server.tap |
| NX07/NX75 | supervisor/fixture Linux | base-nx07-nx21.tap; base-nx75.tap |
| M2L2 | centroid fixture cũ | base-extra.tap |
| build_pages, glb_parts, NX83 | release/Git fixture failures cùng file/line | base-extra.tap |
| RG4d | snapshot numeric/object context cũ: 1≠12 và 1≠2 | base-extra.tap |
| I1a | mkdtemp /work/i1a-restart không tồn tại | base-i1a.tap |
| NX140 | minimizer/child-rss-ceiling resource-baseline | base-nx112-nx140.tap |

Không sửa các fixture/tool ngoài quyền để chữa lỗi đã có trên base. Detached base worktree đã được gỡ sau đối chứng (base-remove.log, exit 0). Bốn interval fixture bị rò do I1e /proc được dọn bằng PID cụ thể sau khi kiểm lại ancestry/cwd thuộc phiên này; bằng chứng owned-process-audit.json và owned-fixture-cleanup.json. Không signal process của job khác.

diag HEAD/BASE cuối đều exit 0; tour cuối exit 0, 27 ảnh, `NO JS ERRORS`, đã xem từng ảnh nội bộ. Worker/brand 13/0/0; hai i18n CI gate exit 0; waterbfs exit 0. Đối chứng ban đầu thiếu asset có cùng bảy console 404 ở HEAD/BASE, được giữ tại diag-head-no-assets.log và diag-base-no-assets.log. Các lần chờ GPU không được dùng làm lý do NO-GO.

Asset thiếu trong checkout được đọc từ Git blob cục bộ ở ASSETS_SHA 0120be106238e95d8db230ce960061a1defa15ec vào E/asset-cache; GIT_NO_LAZY_FETCH=1. Chỉ server QA riêng phục vụ fallback này; không sửa asset repo, không tải mạng. Manifest byte/hash: asset-cache.jsonl.

## Gaps và triển khai

- Occupancy chỉ cục bộ cho một người chơi; người chơi remote có thể chồng cùng slot.
- Chưa có NPC crowd hay match event.
- DEPLOY NOTE: server phải chạy cùng js/shared build với web (clampY + STAND_ZONES). Job này không deploy.
- Không push/deploy/release/install/download/paid API, không đọc auth home hay credentials, không child agent; không xác nhận owner/visual approval.

## Incidental

Không có chỉnh sửa incidental ngoài WRITE_SET.

## LTSTADb (2026-11-13)

Giữ descriptor hàng ghế, pose và surface dưới chân chung một tread. Cần kiểm độc lập y gốc, y đã lượng tử hóa trên STATE và y thực vẽ của remote; một bản sửa clampY có thể đúng nhưng phép đo mạng vẫn lệch bởi bước lượng tử hóa của protocol. Đọc dữ liệu ghế muộn để worker/idle/off không phá UI; kiểm việc rời pose ngay cả khi interior bỏ qua outdoor frame. KNOWLEDGE.md là read-only nên lesson đặt tại báo cáo này.

STATUS: NO-GO: A4 so với y gốc vượt .05 m (W .09 m, E .11 m) do protocol .25 m tại js/shared/quant.js:16 và js/shared/codec.js:241, ngoài WRITE_SET
