# NX136 / NYCd — bộ lập lịch tiếng sấm thuần

Đã cung cấp producer thuần tại `js/weather_audio/thunder_cues.js`, nhận lịch do caller cấp và trả các hàng `{atS, gainDb, id:'ambience-thunder'}`. Phạm vi gồm đúng ba tệp mới: module, `tests/audio/nx136_thunder.test.mjs` và báo cáo này. Kiến thức/bẫy mới ghi ở đây theo scope; không sửa KNOWLEDGE.md.

## Nguồn và bằng chứng

- Base snapshot của hộp: `348c677579d58e3ff27438044109d3876e1bce53` (`git rev-list --max-parents=0 HEAD`); lúc nhận việc HEAD bằng base này.
- Facts của noibo: `ad37da55eb9216e1214e1d3bed643e2f106bee81`, ngày 11/11/2026. Primer ghi snapshot cũ `65db57b33b75530bcdcc99b025c5d8d422e62c26`; đã đối chiếu REQUIRES với base hộp, không thay nguồn theo trích dẫn cũ.
- Đã đọc primer trước, facts.md, XD6-lightning.md, KNOWLEDGE-8e.md, CLAUDE.md và phần liên quan của KNOWLEDGE.md; hợp đồng task được ưu tiên khi khác tài liệu cũ.
- Node `v24.21.0`. Bằng chứng ngoài repo ở `/work/evidence/nycd/`; `context.txt` ghi SHA, mốc và các commit.
- Test được viết trước module: commit đỏ `907ec32`; triển khai ở `e202fef`. Hash tệp test trước/sau A1 giống nhau; không đổi các khẳng định số để đạt xanh.

## API và bàn giao

API gọi: `planThunderCues({schedule, listener, anchor = listener, state, precipitation})`. `listener` và `anchor` chứa tọa độ thế giới `x,z` hữu hạn, đơn vị mét (1:1). Thiếu/null/kiểu sai ở đầu vào, điểm không hữu hạn, precipitation không phải số hữu hạn, state khác `thunderstorm`, hoặc precipitation dưới `WEATHER_DATA.lightning.minIntensity = 0.6` trả `[]`. Lịch thiếu/rỗng/không phải array trả `[]`. Mỗi strike cần `timeS>=0`, `distanceM>=0`, `azimuth` đều hữu hạn; hàng sai bị bỏ, không làm hỏng hàng hợp lệ. `heightM`, số pulse và duration chỉ thuộc hình ảnh.

`timeS` và `atS` là giây thật kể từ CÙNG `transitionStart` của revision, không phải mili giây hay thời gian audio context. `atS = strike.timeS + distance / WEATHER_DATA.lightning.soundSpeedMs`; tốc độ hiện là 343 m/s. Planner không nhận clock, không tự lấy thời gian và không đổi sang đồng hồ phát âm.

Renderer đặt bolt tương đối với người xem mỗi khung hình (lightning.js:129). Neo mặc định `anchor=listener` dùng `distanceM` chính xác, kể cả tọa độ rất lớn; không xem bolt là một điểm cố định trong thế giới. Khi caller cung cấp neo cố định, nguồn có `x=anchor.x+sin(azimuth)*distanceM`, `z=anchor.z-cos(azimuth)*distanceM`; khoảng cách ngang đến listener là `hypot(source.x-listener.x, source.z-listener.z)`. Dịch cả neo và listener cùng vector giữ kết quả; người nghe đi gần nguồn cố định thì trễ giảm. Độ cao không tham gia. Hàng gây tràn hình học hoặc `atS` không hữu hạn bị bỏ trước khi nhận ô chờ.

Planner sao chép danh sách, sắp tăng theo `timeS` rồi chỉ số gốc khi bằng nhau. Mỗi lần gọi có đúng một ô trễ đang chờ: chỉ nhận strike khi `strike.timeS >= previousAccepted.atS`; bằng nhau nhả ô. Strike bị bỏ không dời hạn của cue đã nhận. Một strike cho tối đa một cue dù có nhiều pulse. Đây là kế hoạch; consumer phải xử lý lần lượt các mốc strike, không đưa mọi cue tương lai đồng thời vào ô chờ runtime. Không có pending ngầm xuyên lần gọi; các lời gọi ngoài storm luôn trả rỗng.

Mức tương đối theo luật kỹ thuật rõ ràng: `gainDb=-20*log10(max(distance,referenceM)/referenceM)`, `referenceM=WEATHER_DATA.lightning.bolt.distanceM[0]=1500`. Ở trong/tại khoảng gần tác giả quy định, gain là 0 dB (không tăng mức, không âm zero); xa hơn thì suy hao. Đây là luật suy hao tương đối, không thêm master level hoặc thay mức mix của chủ âm thanh.

Import production duy nhất là `{ WEATHER_DATA } from '../gfx/weather/weather_data.js'`. Không import lightning, không lặp RNG/lịch seed; không tạo renderer, audio context, phát âm, timer, đọc clock/storage/global. Input đóng băng dùng được, không mutate; cùng input cho kết quả deep-equal và kết quả mới độc lập.

## A1: đỏ/xanh và số đo

Lệnh giữ nguyên: `timeout 180s node --test tests/audio/nx136_thunder.test.mjs`.

- Base + test mới, module chưa tồn tại: exit 1, `ERR_MODULE_NOT_FOUND` chỉ đúng `js/weather_audio/thunder_cues.js`; 0 pass/1 file fail. Log `a1-red.log`, mã `a1-red.exit`.
- Final: exit 0, 17 pass/0 fail/0 skip/0 todo. Log `a1-green.log`, mã `a1-green.exit`; hash `a1-test-before.sha256` và `a1-test-after.sha256` khớp byte.
- Test tự `await import('../net/register.mjs')` trước dynamic import lightning thật; chạy được bằng Node thuần trong nhóm selector `other`.

| Fixture | Kết quả atS (giây thật) | gainDb | Khẳng định |
|---|---:|---:|---|
| timeS=5, distanceM=3430 | 15.000000000 | -7.184057220 | atS 15 ±0.020; helper khớp trong 1e-9 |
| timeS=0, distanceM=1500 | 4.373177843 | 0 | không gain boost |
| timeS=0, distanceM=3000 | 8.746355685 | -6.020599913 | ±0.01 dB |
| timeS=0, distanceM=6000 | 17.492711370 | -12.041199827 | -12.0412 ±0.01 dB |
| timeS=0, distanceM=0 | 0 | 0 | hữu hạn và không tăng mức |
| timeS=5, nguồn cố định 3430 m, listener đi gần 1715 m | 10.000000000 | -1.163457306 | trễ ban đầu 15 giảm còn 10 |
| nguồn 1029 m theo -z, listener lệch 1372 m theo x | 10.000000000 | -1.163457306 | khoảng ngang 1715 m; dịch cả hai giữ deep-equal |
| nguồn cố định trùng listener, timeS=5 | 5.000000000 | 0 | immediate, không NaN/Infinity |
| mọi state không storm; storm .59 | [] | — | không giữ pending |
| storm .60 | có cue | — | đạt ngưỡng tác giả |
| overlap/tie tổng hợp: 9 strike không thứ tự | 15,16,17,17,18 | hữu hạn, <=0 | 5 cue; skip overlap, tie theo chỉ số, equality nhả ô |

Số thô: `delay.json`, `gain-fixtures.json`, `anchor-fixtures.json`, `pending-fixture.json`. Test còn phủ nhiều pulse/một cue, height chỉ hình ảnh, neo mặc định ở tọa độ cực lớn, bốn hướng azimuth, row sai/NaN/Infinity/overflow, input đóng băng, lặp cùng input và không có trạng thái pending xuyên lời gọi. Test nguồn khẳng định import production duy nhất và chặn phụ thuộc runtime ngoài hợp đồng.

Lịch thật `lightningSchedule({seed:19,revision:37,durationS:600})`: 14 strike, 14 cue, không bỏ strike. Sai số lớn nhất với `timeS+thunderDelayS(distanceM)` là 0 giây (trần test 1e-9). Lịch tái tạo và planner tái gọi đều deep-equal; không tạo cảnh/renderer. Khoảng tác giả 20–60 s dài hơn trễ lớn nhất `6000/343=17.49271137026239 s`, nên skip chỉ được thực hiện bằng fixture tổng hợp, không phải bằng lịch mặc định thật. Trace nguyên số nằm ở `real-schedule.json` và diagnostic A1; bảng dưới làm tròn để đọc.

| Strike | timeS | distanceM | Pulse | atS | gainDb | errorS |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 35.091810012 | 2178.294849 | 4 | 41.442523858 | -3.240508110 | 0 |
| 2 | 93.011426711 | 5552.873271 | 4 | 109.200561612 | -11.368530059 | 0 |
| 3 | 113.648627494 | 4125.981010 | 3 | 125.677726649 | -8.788719315 | 0 |
| 4 | 149.679107545 | 4698.019008 | 2 | 163.375955966 | -9.916470211 | 0 |
| 5 | 202.194639351 | 5686.599566 | 4 | 218.773646834 | -11.575227771 | 0 |
| 6 | 254.889182337 | 1956.435608 | 4 | 260.593076237 | -2.307485990 | 0 |
| 7 | 292.763425689 | 4123.468304 | 4 | 304.785199171 | -8.783428032 | 0 |
| 8 | 337.000483638 | 4003.220804 | 2 | 348.671681316 | -8.526365718 | 0 |
| 9 | 372.385137193 | 3443.305368 | 4 | 382.423928352 | -7.217685611 | 0 |
| 10 | 417.807403905 | 3333.233931 | 4 | 427.525287087 | -6.935490702 | 0 |
| 11 | 440.412837835 | 3819.000290 | 2 | 451.546949468 | -8.117168646 | 0 |
| 12 | 493.892338900 | 2795.574561 | 4 | 502.042702050 | -5.407596414 | 0 |
| 13 | 516.891099578 | 4926.466211 | 4 | 531.253974828 | -10.328884988 | 0 |
| 14 | 572.826973572 | 3301.641818 | 3 | 582.452751469 | -6.852773952 | 0 |

## A2–A5 và kiểm cuối

A2: `timeout 180s node --import ./tests/net/register.mjs --test tests/gfx_xb4d_lightning.test.mjs` đạt exit 0, 6 pass/0 fail/0 skip/0 todo (`a2-lightning.log`, `a2-lightning.exit`). Đây là toán Node, không phải kiểm GPU. Không đổi scene nên `tools/diag.mjs` không áp dụng; không cần playback/screenshot.

A3: đã chạy `timeout 120s node /work/attach/primer/test_select.mjs --base "$BASE_SHA" --json > "$OUT/selection.json"`: exit 0, `full=false`, 64/1314 tệp, đúng ba tệp đổi. `timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run > "$OUT/selected.log" 2>&1` chạm timeout 1800 s, exit 124, đang ở nhóm other. Root/net: 193 pass/3 fail/2 skip; v2: 353 pass/0 fail/1 skip; pages: 72 pass/0 fail/5 skip. Nhóm other bị ngắt ở voice QA host/listen; server chưa chạy. Không có dòng TEST_SELECT tổng trong lượt này, không tự dựng dòng thay thế. `selected.log`, `selected.exit` giữ nguyên log/mã thật. Bổ sung chạy đúng 11 tệp thuộc other/server bằng API `runTests` của cùng selector, giữ nguyên cờ nhóm/concurrency và mọi assertion: `timeout 1800s node /work/evidence/nycd/resume_selected.mjs > "$OUT/selected-remaining.log" 2>&1`. Danh sách cố định trong `remaining-selection.json`; đây là kiểm bổ sung, không đổi kết quả timeout của lệnh A3 gốc.

Lượt bổ sung kết thúc exit 0: nhóm other 103 pass/0 fail/14 skip (bao gồm 17 test A1 chạy Node thuần), nhóm server 5 pass/0 fail/0 skip. Literal nguyên văn chỉ của 11 tệp bổ sung:

```text
TEST_SELECT pass=108 fail=0 files=11 ms=314840 skip=14
```

Bằng chứng `selected-remaining.log`, `selected-remaining.exit`, `TEST_SELECT-literal.txt`, `selector-coverage.json`. Cộng các nhóm đã hoàn tất từ hai lượt: đủ 64 tệp được chọn, 726 pass/3 fail/22 skip; skip nằm trong test cũ, A1 mới không skip/todo. Không chạy full suite. A3 vẫn FAIL vì lệnh gốc timeout và có lỗi isolation mới sau đối chứng; không dùng tổng cộng hay lượt bổ sung để đổi thành GO.

Đối chứng ba tệp đỏ đã hoàn tất bằng cùng lệnh `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/gfx_xb2a_provides.test.mjs tests/gfx_xb4d_contract.test.mjs` tại worktree base sạch và candidate (mỗi bên timeout 180000 ms): BASE 12 pass/2 fail, candidate 11 pass/3 fail. Hai lỗi kế thừa giống tên và nguyên nhân: E10 có `tests/npc5/nk1b.test.mjs: host path`; XB2a có cạnh `js/gfx/kits/ao_geometry.js -> js/gfx/kits/dialects.js`. Log `regressions-base.log`, `regressions-candidate.log`, bản rút gọn `regressions-*-failures.txt`, tổng hợp `regression-comparison.json`.

Lỗi MỚI, chưa thể sửa trong allowlist: `tests/gfx_xb4d_contract.test.mjs:12` / “XB4d new modules import without DOM and contain only authorised imports, no runtime consumers”. Phần quét dòng 17–19 khớp mọi `gfx/weather` ngoài bốn consumer cũ; import BẮT BUỘC `../gfx/weather/weather_data.js` của planner bị liệt kê là `js/weather_audio/thunder_cues.js`. Trên base test này xanh; candidate đỏ đúng đường dẫn mới đó. Để nhận producer cần chủ test cập nhật admission cho cạnh WEATHER_DATA thuần. Task chỉ cho ba tệp mới, cấm sửa test cũ; không đổi đường dẫn import để né grep, không bỏ test và không nới assertion. Vì vậy chưa đủ điều kiện GO, dù hành vi pure planner và A2 đều xanh.

A4: checksum inputs 5/5 và REQUIRES 11/11 đạt (`inputs.log`, `requires.log`). Provides 1/1, scope 3/3 và brands 3/3 đạt với đủ ba tệp (`provides.log`, `scope.log`, `brands.log`); mã exit riêng trong các tệp `.exit`. `timeout 30s git diff --stat "$BASE_SHA"` đạt (`diff-stat.log`); `scope-proof.json` đối chiếu đúng allowlist, không có vi phạm, toàn bộ tệp base giữ nguyên và import production chỉ WEATHER_DATA. Không sửa tệp denylist hoặc asset; không cài gói, dùng mạng, tạo tác tử con hay push/deploy.

A5: báo cáo này ghi nguồn, red/green, bảng số, trace, literal TEST_SELECT bổ sung và hợp đồng bàn giao. Commit test trước module, commit triển khai và commit báo cáo đều dùng tiêu đề tiếng Việt, trailer `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`. Đã đọc lại A1–A5 từ `/in/task.md`; self-review cuối ở `/work/evidence/nycd/self_review.md` ghi PASS/FAIL từng mục, lệnh chính xác, log, REQUIRES/Provides, brand scan và allowlist. `accept_check` chấp nhận trạng thái PARTIAL (`ACCEPT_SUMMARY ok=1 status=PARTIAL fails=-`); ở trạng thái này công cụ không tự chạy lại tests/Provides, nên các kết quả riêng A1–A4 và lỗi A3 vẫn là căn cứ.

## Tích hợp để sau và bài học

Gói này độc lập NYCa/NYCb/NYCc; tích hợp âm thanh thuộc gói sau GBG3A/GBFXc và không phải điều kiện admission của pure producer. Consumer sau này sở hữu chụp neo ở strike, đổi từ transitionStart sang clock phát âm, quản lý vòng đời source, hủy/revision thời tiết và guard `audio_files.js:159–178` (thunderPending/thunderSource). Không có nối tự động vào âm thanh hay lightning trong thay đổi này; không đụng manifest/asset/mức mix hiện có.

Bài học bàn giao: dùng đúng signature object của lightningSchedule; phân biệt neo theo viewer từng frame với nguồn cố định; đơn vị giây thật cùng epoch; loader Three phải được đăng ký trước dynamic import khi test thuộc nhóm Node thuần. Ô delay trong bản kế hoạch không đại diện cho lifetime của source đang phát. Không suy luận hiệu năng/GPU hoặc chất lượng âm nghe từ test toán học.

STATUS: PARTIAL: cần admission test XB4d cho import WEATHER_DATA bắt buộc; lệnh A3 gốc timeout 1800 s, 64 tệp đã được phủ qua lượt bổ sung
