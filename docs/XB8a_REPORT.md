# XB8a_REPORT — XB8aFU (2026-11-07)

XB8a đã có trong dispatch base. Lượt này bổ sung QA, fixture phản hồi muộn và ghim shader legacy; không đổi hành vi production. Bằng chứng ngoài Git: `/work/evidence/xb8a/`. Đã lưu **345 ảnh**, đủ năm profile bật và 48 phép so pixel flag-off T1/T3; các gate pixel, program, coverage và visual còn trượt/chưa được chứng minh. **Kết quả: PARTIAL**.

## Base, đầu vào và phạm vi

- Dispatch root duy nhất: `4fa5a1fc0e4621c98ef8eaac61a59ec491d8e2ae` (`base`). Tag `noibo` cục bộ trỏ đúng root này; `/work/base` là clone của root, không phải baseline trước XB8a. Kho hộp không có lịch sử merge gốc để tự dựng lại baseline cũ.
- Đọc primer, `COMMON.md`, `OWNER_BINDINGS.md`, CLAUDE và các phần KNOWLEDGE liên quan. `python3 /work/attach/XB8a-in/verify_attach.py`: exit 0, 34/34; log `commands/verify-attach.log`.
- Tiền điều kiện kiểm theo **nội dung tệp trước sửa**: `grep -c "XB8a_REPORT" docs/XB8a_REPORT.md` lỗi do tệp chưa tồn tại; `tools/qa/gfx/xb8a_shots.mjs` chưa tồn tại; `grep -n "hlodFar" js/gfx/lod/horizon_look.js` khớp; test shaderpin và `legacy` trong `tests/fixtures/gfx_xb8a/base.json` đã có. Ghi nhận tại `progress.md` từ 14:16 UTC. Không dùng lịch sử Git để thay tiền điều kiện.
- Máy: 4 CPU, RAM 6 GiB; Chromium 156 / SwiftShader, Playwright-core 1.48.2; chỉ assets lite. Không cài gói, tải nguồn ngoài, thêm asset, sửa dữ liệu CITYX/HLOD hay mã production.
- Mốc QA đầu: `a7192ee` (`XB8a: bo sung cong cu anh QA va fixture phan hoi tre`).

## Kiểm thử và shader pin

Lệnh acceptance-1 chín tệp của XB8a cộng shaderpin, chạy ở `/work/repo`:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb8a_flagoff.test.mjs tests/gfx_xb8a_remap.test.mjs tests/gfx_xb8a_look.test.mjs tests/a16b_hlod.test.mjs tests/j10_hlod.test.mjs tests/horizon_policy.test.mjs tests/horizon_city.test.mjs tests/cityx_handoff.test.mjs tests/gfx_warmup.test.mjs tests/gfx_xb8a_shaderpin.test.mjs
```

Exit **0**, **45/45 PASS**, 0 fail/skip/TODO; `commands/acceptance1-final.{json,log}` ghi lệnh, thời điểm và mã thoát. Bản chạy trước cũng 45/45 ở `commands/acceptance1.{json,log}`.

`tests/gfx_xb8a_shaderpin.test.mjs` giữ nguyên pin buildings từ fixture base trước XB8a (`noibo 0325efb1`, provenance trong `base.json`), thêm terrain và nhánh core bằng cùng stub vertex/fragment và cùng đường `onBeforeCompile`. Closure `fadeMaterial` chỉ được lộ trong bản module ở RAM của test; không chạm production. Nhánh `core=true` hiện không được runtime gọi: pin không tuyên bố nhánh đó được vẽ.

Vertex SHA chung: `6c2450aa938bcefa9b83a0efe0ed9c33e8ac419f152d36c24e925f05f8137279`.

| Legacy material | CITYX | Fragment SHA-256 |
| --- | --- | --- |
| buildings | off | `a69e1d097c22e91e84fb38525f939a43d3bb1d5e88d4ddac4bd81da8363bd083` |
| buildings | on | `4347e3898aac7e35411773172ba95fe959529a43050db607add018c01442ad5e` |
| terrain | off | `2c724e829a8b2d10d98db673f3e3fa5c786b252283d979d100e44fc6fae920d4` |
| terrain | on | `d61d1602c8c8691ffa18da0ee7cf1c561aa2ea4eb05cceb380bf622aef3c8364` |
| core | off | `d6edd38f81c21db3ea76ad36104f7f7ebacce1c4d0cf2858c62236ecee98086f` |
| core | on | `04472fbb6ec1a3385e26782b165f517338f7b28638473ab44c3eff04fe2a5e8a` |

Terrain/core đo trực tiếp từ dispatch clone và chạy kiểm lại ở `/work/base` bằng `node --import ./tests/net/register.mjs --test tests/gfx_xb8a_shaderpin.test.mjs`: exit 0, 3/3; `commands/shader-base-pins-verified.{json,log}`. Lượt đo đầu thiếu loader `three` thất bại exit 1 (`shader-base-pins.log`), đã giữ lại để truy vết; không thay pin để làm test xanh.

## Phản hồi worker muộn

Fixture mới gọi **handler `self.onmessage` thật** của module worker cô lập. Request legacy ID 1 cho cùng key bị giữ ở fetch; xóa cache tại ranh chuyển mode, cho request gfx2 ID 2 hoàn tất trước, sau đó trả legacy. Thứ tự response phải `[2,1]`; gfx2 cache vẫn cùng object và SHA, legacy vẫn có màu khác, cả hai cache hit không fetch/decode/remap lần nữa. Fixture dùng request `kind=tile` (đường diagnostic/external được giữ trong worker); runtime gửi `kind=merge`. Nó không mô phỏng một controller có guard mà production chưa có. Acceptance ở trên bao gồm fixture cuối này.

Giới hạn cần giữ rõ: `horizon_city.js` **không có stale request-id / generation guard sau `dispose()`**. Handler lấy `inflight` hiện hành, không đối chiếu `m.id`; `dispose()` công khai chỉ gọi `disposeLook`. So sánh `job.signature === desiredSignature` loại một số merge residency cũ, không phải guard vòng đời/mode đầy đủ. Vì task cho phép ghi nhận nếu guard vắng mặt, lượt này không tự phát minh guard production và không nhận PASS cho trường hợp controller sau dispose. Legacy response muộn không bị bỏ toàn bộ: nó chỉ không ghi đè cache gfx2, đúng phạm vi assertion.

## Lệnh bắt buộc ngoài ảnh

Mỗi dòng dưới đây có bản ghi JSON cùng tên trong `/work/evidence/xb8a/commands/` chứa command, cwd, exit code và log path.

| Lệnh chính xác | Exit | Kết quả / evidence |
| --- | ---: | --- |
| `node tools/gfx/xb8_horizon_data.mjs --design /work/attach/XB8a-in/design --out /work/evidence/xb8a/generated/one/horizon_data.js` | 0 | `generator-1.{json,log}` |
| `node tools/gfx/xb8_horizon_data.mjs --design /work/attach/XB8a-in/design --out /work/evidence/xb8a/generated/two/horizon_data.js` | 0 | `generator-2.{json,log}` |
| `sha256sum js/gfx/lod/horizon_data.js /work/evidence/xb8a/generated/one/horizon_data.js /work/evidence/xb8a/generated/two/horizon_data.js` | 0 | Ba SHA bằng nhau; `generator-hashes.{json,log}` |
| `node tools/waterbfs.mjs` | 0 | 5/5 tới được; `waterbfs.{json,log}` |
| `node /work/attach/XB8a-in/check_contracts.mjs --root /work/repo --phase requires` | 0 | 5/5; `requires.{json,log}`, lần cuối `requires-final.{json,log}` |
| `node /work/attach/XB8a-in/check_contracts.mjs --root /work/repo --phase provides` | 0 | 5/5; `provides.{json,log}`, lần cuối `provides-final.{json,log}` |
| `node tools/ci_brand_grep.mjs --json` | 1 | Cùng 2 hit với base; `brand.{json,log}`, `brand-base.{json,log}`, lần cuối `brand-final.{json,log}`; `../brand-comparison.json` |
| `git diff --quiet noibo -- content/cityx content/horizon tools/qa/cityx_flagoff_expected.json` | 0 | `protected-data.{json,log}`, lần cuối `protected-data-final.{json,log}` |

SHA generator khớp tệp production đã gộp: `14bb77c8d2d862ed85d16401466205914b7d14435fd7b7969d77da37a8fd09d2`. Không ghi lại output sinh vào repo. Brand scanner vẫn báo `SHELL` trong chuỗi DESIGN của `js/gfx/lod/horizon_data.js:1556` và `iPhone` trong chú thích `js/gfx/profile.js:4`; base/final cùng file, dòng, text và match. Không sửa scanner, dữ liệu hay comment ngoài allowlist.

Toàn suite gốc chạy cùng lệnh ở `/work/base` và `/work/repo`:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
```

| Cây | Exit | Tests | Pass | Fail | Skip | TODO |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Base | 1 | 2746 | 2618 | 17 | 110 | 1 |
| Candidate trước fixture cuối | 1 | 2749 | 2622 | 16 | 110 | 1 |
| Candidate cuối (17:45–17:57 UTC) | 1 | 2749 | 2622 | 16 | 110 | 1 |

So sánh **theo tên**: **0 lỗi mới** trong cả hai lượt candidate. Raw log/command ở `commands/base-suite.{json,log}`, `commands/final-suite.{json,log}` (lượt đầu), `commands/suite-final2.{json,log}` (lượt cuối, có handler worker thật và mọi shader pin). Lượt cuối chỉ chạy sau khi đóng Chromium, 704,645 s; không có test bị cancelled. `python3 /work/evidence/xb8a/compare-suite.py suite-final2`: **exit 0**, `commands/suite-name-compare-final.{json,log}`, toàn bộ tên ở `suite-comparison-final.json`; so cũ giữ riêng `suite-comparison.json`. Base-only A14 là `EISDIR` do scanner đọc symlink thư mục `assets_lite` trong clone QA; không coi đó là một sửa lỗi của candidate. 16 lỗi kế thừa vẫn còn, không nhận toàn suite xanh.

16 tên lỗi còn lại giữ từ base:

1. `J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract`
2. `all shipped VI/EN keys and text are complete and intact`
3. `E10 every pinned Git, host or box input declares its environment contract`
4. `E15 allowed shader statements are pinned; interfaces and texture reads equal base`
5. `E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích`
6. `E3c1 REQUIRES verified against saved immutable BASE`
7. `E3c1 Provides plus shapesContain`
8. `E3c1 sink step placement/exclusions/padding/report; shops reason list unchanged`
9. `E3c1 gate gap coverage remains passing`
10. `E3c1 unconditional creation / real queue / direct flush-delete / collider loop identical`
11. `X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures`
12. `X0a all static shader targets exist`
13. `XB2a static isolation: no game consumer, pure workers, brands and allowlist`
14. `every J11 CSS rule excludes the desktop HUD`
15. `two generator runs produce byte-identical checked-in outputs`
16. `frame annotations reject allocation syntax; blank river and lazy byte budget`

## Công cụ và ma trận ảnh

Lệnh lượt chính:

```sh
node tools/qa/gfx/xb8a_shots.mjs --base /work/base --out /work/evidence/xb8a/visual --w 480 --h 270 --settle-s 60 --max-s 7200
```

Lượt này bị ngắt ở base_T1 sau khi hoàn tất năm profile bật (155 ảnh). Unified exec trả **143**, không có runner fatal/completion; nguyên nhân SIGTERM chưa xác định. Không còn Chromium chạy và bộ đếm cgroup không có OOM/OOM-kill. `commands/visual-final.{json,log}` giữ lệnh, mã thoát quan sát và trạng thái đã lưu. Lệnh nối tiếp dùng cùng tool SHA, seed và viewport:

```sh
node tools/qa/gfx/xb8a_shots.mjs --base /work/base --out /work/evidence/xb8a/visual --w 480 --h 270 --settle-s 60 --max-s 3900 --resume
```

Lượt nối tiếp hoàn tất cả bốn bộ base/base2 (96 ảnh), sau đó được dừng có chủ đích ở off_T0 boot để ưu tiên 48 phép so candidate T1/T3: **exit 1**, closed-browser fatal của QA runner, không phải pageerror production. Không có Chromium còn lại trước lượt ưu tiên. Log/command ở `commands/visual-resume.{json,log}`; lượt ưu tiên:

```sh
node tools/qa/gfx/xb8a_shots.mjs --base /work/base --out /work/evidence/xb8a/visual --w 480 --h 270 --settle-s 60 --max-s 1900 --resume --only off_T1,off_T3
```

Lượt ưu tiên **exit 0, PARTIAL**; dừng đúng deadline ở T3 trước `night-r1680_inside`, đã lưu 40 ảnh T3 (24 std + 16 ma trận). `commands/visual-priority.{json,log}` ghi lệnh/exit. Exit 0 có thể là **GO hoặc PARTIAL**; phải đọc `status`, `failedGates`, không suy PASS từ exit code. `--only` luôn là subset, không nhận full coverage chỉ vì profile được chọn hoàn tất. Gắn review đã xem đúng SHA và tổng hợp toàn plan bằng:

```sh
node tools/qa/gfx/xb8a_shots.mjs --base /work/base --out /work/evidence/xb8a/visual --w 480 --h 270 --review /work/evidence/xb8a/night-review.json --summarize
```

Exit **0**, `commands/visual-summarize.{json,log}`; `visual/summary.json` và `visual-verdict.json` giữ verdict cuối, tool SHA `d1e6e18eba82beaf0ec40f21dc2d61c2816b002dd4791d2ce1cac0918da2c8db`. `visual-results.json` là tổng hợp counts/byte estimates; `visual-audit.json` kiểm mọi cặp allocation, retry và heuristic ảnh. Audit bổ sung exit **1** (`commands/visual-audit-final.{json,log}`; sau pack `visual-audit-packed.{json,log}`), không che các ảnh sương trượt.

Protocol:

- Mỗi lần chạy giữ một Chromium/context/page qua reload; tới lượt ưu tiên có **ba phiên tuần tự** trong evidence (`protocol.browserSessions=3`), không nhận là một phiên liên tục. Block service worker và nguồn ngoài; ép local assets, `qaTier`, `qaProfile`, `quality=lite`, `cityx=1`. Không có `gfx2` ở đối chứng; gfx2 dùng đúng `gfx2=lod`. Full URL thiếu chỉ alias sang **đúng đường dẫn tương ứng** dưới `assets_lite`, ghi từng alias, không thay payload tùy ý. Đây không phải kiểm asset full.
- Seed 314159, Date cố định 2026-11-07, giờ game frozen; force clear/fog, weather/wind đọc tại draw epoch cố định; tách RNG Three khỏi RNG world; dt QA cố định 1/30. `perfstatic`, traffic off, ẩn player/NPC khi chụp. Pause RAF, lưu/khôi phục camera/player/projection và chờ asset/landmark/HLOD/CITYX/sign publication.
- 24 std views × T1/T3 × base/base control/candidate flag-off: so **RGBA giải mã PNG**, ghi noise floor từng view. Chỉ gọi exact khi cả base/base và base/candidate đều zero; noise khác zero phải có tolerance annotation và camera/projection khớp.
- Mỗi profile T0/T1/T2M/T2/T3: C8 high, eye `(1300,60,0)`, hai phía ±2 m của 1598/1620/1680 m, edge `(3900,55,0)`, tower; mỗi view day 12h / night 21h / fog 12h. Cả flag-off và on giữ cùng geometry; so số triangle HLOD và terrain, không diễn giải số draw/call/frame CPU thành hiệu năng.
- Tower giữ XZ `(1500,300)`, yaw `-1.5708`; eye Y=60 m, pitch .05, PC 480×270 và phone 390×844. Lượt debug eye mặt đường bị tường gần che kín, không dùng để nhận xét cửa sổ. Phone là viewport QA, không giả là thiết bị/GPU thật.
- Bắt chương trình mới **trước Start**, giữ journal kể cả program đã dispose, drive đủ 60 s; gfx2 có `warmup.snapshot/since`. Ghi nhóm building ≤8/24/32, nguồn ≤24/64, pending/error/retry, geometry/texture byte **ước lượng** và program allocation water/sky/HLOD/CITYX so ngân sách hiện hành.
- In-page diagnostic dùng `__hp.diag()`, kiểm boat/traffic/NPC4 theo assertions của `tools/diag.mjs`; population check không áp khi traffic/actors đã frozen. Live diag toàn bộ vẫn phải chạy HOST.
- Ownership probe raster hook discard HLOD/terrain thật và reference GLSL trên cùng GPU tại 6 bán kính × 4 mask fractions. Không dùng lượng `1-HLOD` làm bằng chứng independent geometry coverage. `ownershipWorldPixels` vẫn là gate mở: ảnh thông thường và shader equivalence chưa chứng minh không thiếu/chồng pixel của mọi bề mặt thế giới.

Lượt đầu 640×360 được dừng khi ba view T3 cho thấy thời gian còn lại không đủ cho ma trận: `visual-attempt01/`, command `visual-full` exit 1 do đóng browser có chủ đích. Lượt đó đã có 24/24 T1 base/base exact nhưng không dùng làm noise của lượt 480×270. Lượt cuối chạy một RAF tự nhiên trước held render, ưu tiên on-profile, giữ deadline 7200 s để còn chốt báo cáo. Không diễn giải tốc độ SwiftShader thành hiệu năng sản phẩm. Các lượt debug được giữ riêng (`debug-01`, `debug-02`), không trộn vào verdict cuối: debug-01 lỗi lookup C8/localStorage của runner; debug-02 đã chụp được nhưng còn dt=0 và CPU `sin` reference. Lượt chính đổi dt=1/30 để không vô tình ngăn selection/fade trong drive; reference dùng GPU vì noise SwiftShader có thể đúng bằng zero. Các sửa này chỉ ở QA server/RAM, giống nhau cho base/candidate.

Kết quả đầy đủ năm profile bật: mỗi profile 31 ảnh (30 PC + 1 phone), 0 pageerror/JS/GLB request hỏng, đúng giờ/thời tiết, mọi queue settled, diagnostic đạt và ownership shader-reference 48/48 hàng không mismatch.

| Profile | Nhóm max / cap | Nguồn max / cap | Program mới sau Start / warm-since |
| --- | --- | --- | --- |
| T0 | 4 / 8 | 4 / 24 | 18 / 18 |
| T1 | 14 / 24 | 24 / 24 | 20 / 15 |
| T2M | 22 / 32 | 64 / 64 | 20 / 20 |
| T2 | 22 / 32 | 64 / 64 | 17 / 17 |
| T3 | 22 / 32 | 64 / 64 | 18 / 18 |

Gate post-Start program **FAIL** ở cả năm profile. Journal giữ cả program đã dispose nên T1 journal 20 khác warm-since 15. Base_T1 của lượt 640 px cũng có 12 program mới; không sửa hệ thống warmup production toàn cục trong lượt QA này.

Đối chứng 480 px đã đủ 48 cặp base/base: T1 **4 zero-noise / 20 nonzero**, T3 **9 zero-noise / 15 nonzero**, mọi pose khớp và queue settled. Noise tối đa T1 175 pixel/view, max channel delta 101; T3 950 pixel/view, max delta 126. `node /work/evidence/xb8a/control-metrics.mjs`: exit 0; raw từng view ở `control-metrics.json`, command/log `commands/visual-controls.{json,log}`. Candidate phải so với noise của chính view đó, không dùng mức lớn nhất toàn bộ để nới tolerance.

T1 candidate hoàn tất 54 ảnh. Pixel **4 exact / 11 tolerance PASS / 9 FAIL**; 9 view vượt noise floor: `pano_007_h090`, `pano_055_h000`, `pano_089_h270`, `pano_102_h090`, `pano_457_h270`, `cam_spawn`, `cam_high_center`, `cam_high_lake`, `cam_street_low`. `node /work/evidence/xb8a/pixel-audit.mjs`: checkpoint exit 1, `commands/pixel-checkpoint.{json,log}`; raw metrics `pixel-audit.json`. Không nới tolerance, chụp lại chọn ảnh đẹp hơn hay suy byte-identical production thành pixel PASS.

T3 cũng đủ 24 view chuẩn: **8 exact / 7 tolerance PASS / 9 FAIL**. View vượt noise: `pano_001_h270`, `pano_021_h270`, `pano_055_h000`, `pano_062_h090`, `pano_141_h000`, `pano_150_h090`, `cam_spawn`, `cam_high_center`, `cam_high_lake`. Cả 48 bộ ba đều khớp pose/settled nhưng chỉ 30/48 nằm trong tiêu chí; **flagOffPixels FAIL**. Lệnh audit cuối giống trên, exit **1**, `commands/pixel-final.{json,log}` và `pixel-audit.json`. Raw pixel không xác định được nguyên nhân chỉ từ việc production giống base; nhiễu giữa lần tải/renderer vẫn là giới hạn của harness.

T1 HLOD triangle/geometry bytes và terrain triangle bằng nhau **30/30** (`triangle-T1.json`). Allocation **FAIL**: on 170 / off 107 program tổng, extra 63 > limit 6; combined environment cuối 18 / 14, nhưng 14 key đầy đủ của on không có trong off (giới hạn 6). So mọi 30 trạng thái cũng đều trượt (`visual-audit.json`). Đây là chênh của toàn bộ chế độ `gfx2=lod`/legacy, gồm cấu hình renderer/lighting và warm allocations; không quy cả 63 program cho riêng hai key HLOD hay tự trừ chúng để nhận PASS. Task này không sửa pipeline/warmup production toàn cục.

Mọi request lỗi đã ghi là `ambience-bicycle-bell.ogg` thiếu trong bộ asset được cấp (cả URL assets và assets_lite), xuất hiện ở base lẫn candidate. Gate JS/GLB sạch không có nghĩa mọi audio request đạt. Ảnh fog C8 của năm profile bật gần trắng và trượt heuristic ảnh không trống của `/opt/box/game-shot.mjs` (`colors=7`, std 4.3–4.8); T0 fog-night_tower sát ngưỡng nhưng vẫn đạt heuristic (`colors=16`, std 5.9). Các ảnh sương được giữ lại, không dùng để chứng minh cửa sổ/coverage; audit liệt kê mọi ảnh trượt heuristic mà không đổi ngưỡng. Allocation snapshot của mọi ảnh được lưu; mức tối đa on T0/T1/T2M/T2/T3 là 172/170/192/213/212 program, combined water/sky/HLOD/CITYX tối đa 18/profile. Các cặp off quyết định verdict ngân sách; không suy PASS chỉ từ snapshot cuối.

Đã xem PC/phone cả năm profile; SHA giải mã và lý do ở `night-review.json`. T0 thấy grid nhưng chỉ có vòng HLOD gần và các mặt sáng có thể thuộc CITYX legacy. T1–T3 thấy tháp xa thành khối warm cream phẳng; cửa sổ các nhà gần/trung vẫn hiện grid nhưng chưa có mask subsystem/khoảng cách để quy chính xác cho HLOD 500–1800 m. Phone cùng yaw có khung hẹp, không giữ toàn bộ tháp xa. Dải đốm sáng xa vẫn có trong cảnh trộn CITYX/HLOD/roof lamps. Gate hết speckle/near-mid HLOD readability **chưa được chứng minh**; không đổi fade start dựa vào ảnh thiếu attribution. XB8H cần framing đầy đủ cùng distance/subsystem masks. `far-window-math.json` chỉ ghi số học smoothstep, không thay visual gate. `visual-results.json` tổng hợp số nhóm/nguồn, geometry/texture byte ước lượng, giờ/thời tiết và lỗi; các byte này không là VRAM thật.

## Verdict từng gate và coverage cuối

| Gate | Kết quả | Bằng chứng / giới hạn |
| --- | --- | --- |
| `fullCoverage` | FAIL | 345/449 ảnh dự kiến; 10/14 boot hoàn tất. Ba phiên tuần tự, không đạt một phiên liên tục. |
| `flagOffPixels` | FAIL | 48/48 bộ ba đủ: 12 exact + 18 tolerance PASS + 18 vượt noise floor. |
| `jsErrors` | PASS | 0 pageerror/JS console exception trên mọi boot đã quan sát; console 404 audio ghi riêng. |
| `resources` | FAIL (chưa đủ) | 0 JS/GLB request hỏng đã quan sát; off_T0/off_T3 chưa hoàn tất nên thiếu final asset log, không nhận mọi tài nguyên tail đạt. |
| `postStartPrograms` | FAIL | On T0/T1/T2M/T2/T3 mới 18/20/20/17/18; base/base2 T1 17/11, T3 29/28; off T1/T3 12/29. |
| `groupCaps`, `sourceCaps` | PASS trên capture | Mọi capture trong 8/24/32 nhóm và 24/64 nguồn; max theo profile ở bảng trên. |
| `triangles` | FAIL (coverage) | 46/46 cặp đã thu bằng geometry/terrain, 0 mismatch; thiếu 104/150 cặp. |
| `pendingRetry` | PASS trên capture | Mọi queue settled, HLOD pending/error=0; CITYX workerFailure/timeout/error/fatal=0 trong capture. Không phải fault-injection retry. |
| `ownershipRaster` | PASS | 5 profile × 48 hàng shader/reference, 0 mismatch. |
| `ownershipWorldPixels` | Chưa chứng minh | Hook equivalence không thay được independent world geometry masks; không nhận không thiếu/chồng pixel. |
| `nightReview` | Chưa chứng minh | Đã xem PC/phone năm profile; chưa quy distance/subsystem near-mid, phone thiếu framing tháp. |
| `programAllocation` | FAIL | T1 vượt giới hạn; T3 chỉ 16/30 cặp đã thu đạt; T0/T2M/T2 thiếu off pair. |

Coverage thiếu chính xác: off_T0/off_T2M/off_T2 thiếu toàn bộ 30 view ma trận/profile. T3 thiếu bốn view đêm `r1680_inside`, `r1680_outside`, `cityx4km`, `night_tower` và cả mười view fog. On năm profile đều đủ 30 PC + 1 phone; bốn base/control đều đủ 24 std. `resources=false` do thiếu hoàn tất không được diễn giải thành lỗi GLB đã thấy. Tổng 124 request 404 đã ghi chỉ là bicycle-bell ambience thiếu (92 assets, 32 assets_lite).

Allocation T3 ở trạng thái cuối đã thu: tổng on/off 212/222, combined environment 18/17, hai key extra ≤12; mọi 16 cặp đã thu đạt, không nhận 14 cặp thiếu. T0 không có snapshot off: giá trị 0 trong raw runner là absence, **không** phải số program đo được. T2M/T2 chưa có off boot. Raw keys/material owners, geometry/texture byte estimates và trạng thái mỗi ảnh được giữ trong summary.

Ảnh không trống dùng nguyên heuristic của game-shot (`std>=4`, `colors>=16`): sáu ảnh `fog-C8` (on năm profile và off T1) trượt, danh sách trong `visual-audit.json`; các view khác đạt heuristic. Đây là hạn chế quan sát khi sương che gần hết cảnh, không dùng ảnh trắng để xác nhận seam/window. Không đổi giờ/weather hay ngưỡng để bỏ gate. Các ảnh night tower PC/phone được xem trực tiếp; 5 review đều không PASS và gắn SHA pixel.

Sau khi đóng Chromium, đã lossless deduplicate 36 ảnh cuối có decoded bytes bằng nhau: còn 309 PNG canonical nhưng giữ **345 capture record** và mọi camera/metric. `node /work/evidence/xb8a/pack-visual.mjs`: exit 0, `commands/pack-visual.{json,log}`; `visual/packing.json` ghi alias, `summary.before-pack.json.gz` giữ nguyên bản trước pack. `evidence-reference-check.json` xác nhận mọi PNG/raw được tham chiếu còn tồn tại. Lượt cũ 640 px cũng có pack riêng; không trộn các protocol. Evidence khoảng 151 MiB, trong trần 200 MiB.

## XB8H / HOST còn phải làm

Các lệnh HOST bắt buộc, chạy với server game/asset pin đúng và GPU thật:

```sh
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/diag.mjs --quality lite
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/diag.mjs --quality full
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/tour.mjs
```

XB8H chịu real-GPU colour, seam/ownership masks và timing trên đủ năm profile; ghi GPU/driver, tier/profile, shader keys, asset pin và OLED Care state. Chụp đêm đúng `(1500,300)`, yaw `-1.5708`, time `21` trên PC và phone, ghi đủ Y/pitch/dist/FOV để tái hiện và tránh tường che.

Merge fix đang có `hlodFar=smoothstep(500.,1800.,distanceXZ)`, alpha tiến về `.2`, màu về warm mean `(1,.85,.63)`, emissive ×`.45`. Cần xác nhận: không còn white speckle band, đồng thời cửa sổ **500–1800 m** vẫn đọc thành cửa sổ, không thành mặt cream phẳng. Nếu ảnh/GPU thật chứng minh vùng near-mid bị rửa phẳng thì xem xét đẩy fade start gần ~1200 m trong lượt sửa có gate failure cụ thể; lượt QA này chưa đổi hằng số production. Không nhận kết luận màu/timing GPU thật từ SwiftShader.

## Tự kiểm và trạng thái

`/work/evidence/xb8a/self_review.md` ghi PASS/FAIL từng acceptance 1–4 cùng command, exit và evidence path. `git diff noibo --stat` chỉ gồm hai test, công cụ QA, báo cáo và KNOWLEDGE; không có production thay đổi hay sửa gate production. KNOWLEDGE đã thêm đúng một mục tại EOF; byte-prefix và source SHA đạt ở `knowledge-append-check.json`, `source-hashes-final.json`, `scope-final.json` (`python3 /work/evidence/xb8a/final-scope.py`, exit 0, `commands/scope-final.{json,log}`).

STATUS: PARTIAL: fullCoverage/resources/triangles thiếu 104 cặp; flagOffPixels 18/48 vượt noise; postStartPrograms và programAllocation T1 FAIL; ownershipWorldPixels/nightReview chưa chứng minh; ba phiên tuần tự; controller thiếu guard sau dispose.
