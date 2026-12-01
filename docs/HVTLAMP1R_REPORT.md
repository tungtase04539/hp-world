# HVTLAMP1R — Cột đèn cầu Hoàng Văn Thụ

Base duy nhất: `32ef7417e4f04e4e05337fb98557b674cb937056` (live hotfix). Nhánh: `mac/HVTLAMP1R`. Không push, deploy hoặc release; không dùng child agents.

## Kết quả và nguyên nhân

Bộ dựng `buildBridges` đặt cột đúng lan can của **tầng dưới**, nhưng không kiểm thân cột với mặt đường **tầng trên**. Cột cao 9 m xuyên lên lớp nhựa trên vòng xoắn. Kiểm kê phát hiện 7 thân xuyên vạch mép và 1 cột trong vùng đệm 0,3 m ở chỗ nối. Đây là hình học cầu, không phải hàng đèn/cột điện của props. Các cột lỗi không có collider riêng; vì vậy kiểm di chuyển đơn thuần không phát hiện được lỗi nhìn thấy này.

Bản sửa: 8 vi phạm → 0; 94 → 102 đèn, không giảm số đèn ở bất kỳ ribbon nào. `bridgeLampPlan` dùng mốc 28–36 m, nội suy khung lan can, chân cách mép ngoài 0,13 m; thân cao 9 m trên span, 7,5 m trên ramp. Kiểm cả chiều cao thân với mọi ribbon và cả bán kính 0,13 m + vùng đệm vạch mép 0,3 m. Nếu mép dự kiến xuyên tầng khác, chuyển sang mép đối diện; giữ mép ngoài ở khe quay đầu. Thân, cần và đầu đèn dùng cùng vị trí. Quầng sáng HVT dùng cùng kế hoạch.

Giữ nguyên cơ chế chặn mép cầu hiện có; không tạo collider đĩa 2D có thể chặn sai tầng. Không có collider cột cũ bị bỏ lại. Mọi mesh mặt cầu, dốc, trụ, lan can, vòm, thang máy và quay đầu ngoài mesh đèn có băm hình học trùng base. Đèn viền lan can và vòm đỏ giữ nguyên công thức. Không sửa props/world/main/mapdata/bridge_clearance/turnaround hoặc khuôn viên trường.

## Kiểm kê trước khi sửa và sơ đồ

Đã ghi `INVENTORY_BEFORE.md`, `PLAN_BEFORE.svg`, `inventory-before.json` tại jobs-out/HVTLAMP1R lúc 16:19:32 UTC, trước thay đổi runtime. Bảng từng cột gồm X/Y/Z, chiều cao, hệ tạo, khoảng cách vạch mép/lan can và collider. Bản CSV xuất từ chính dữ liệu gốc: `inventory-before.csv` / `inventory-after.csv`; thêm cột khoảng cách bó vỉa/vạch mép phố mặt đất gần nhất (tách biệt với cao độ cầu). Kiểm kê gồm ribbon, vòng xoắn và vùng 150 m quanh đầu mỗi đoạn; dùng tim đường ROADS_DT thật cho cầu phẳng, không lấy polyline BRIDGE_WAYS làm tim phố vì hai nguồn có sai số làm tròn.

Hai cột tái hiện lỗi mô tả: `(12,54; -861,96)`, chân Y=5,94, mặt tầng trên Y=13,05, lọt vào vạch mép 1,75 m; `(-47,26; -904,86)`, chân Y=7,37, mặt tầng trên Y=14,52, lọt 1,47 m. Không có ảnh gốc của chủ trong attachment, nên ảnh gọi `owner` là góc tái dựng theo lỗi, không khẳng định trùng camera gốc.

| Cầu / đoạn | Kind | Cột trong vùng kiểm kê trước → sau | Vi phạm theo ribbon trước → sau |
|---|---|---:|---:|
| Cầu Hoàng Văn Thụ (743181389) | ramp | 4 → 4 | 0 → 0 |
| Cầu Hoàng Văn Thụ (1022715416) | ramp | 18 → 21 | 2 → 0 |
| Cầu Hoàng Văn Thụ (738297304) | span | 55 → 55 | 3 → 0 |
| Cầu Hoàng Văn Thụ (930885732) | span | 42 → 44 | 4 → 0 |
| Cầu Hoàng Văn Thụ (1022715417) | ramp | 26 → 29 | 1 → 0 |
| Cầu Hoàng Văn Thụ (743181388) | ramp | 3 → 3 | 0 → 0 |
| Cầu Lạc Long (160430051) | deck | 100 → 100 | 0 → 0 |
| Phố Bạch Đằng (174631326) | flat | 55 → 55 | 0 → 0 |
| Cầu Tam Bạc (240456236) | flat | 17 → 17 | 0 → 0 |
| Cầu Tam Kỳ (679201147) | flat | 38 → 38 | 0 → 0 |
| Cầu nhỏ chưa có tên (1125337342) | flat | 5 → 5 | 0 → 0 |
| Cầu nhỏ chưa có tên (1125337343) | flat | 19 → 19 | 0 → 0 |

Tổng 382 → 390 cột trong kiểm kê. Một cột có thể vi phạm hai ribbon nên không cộng cột vi phạm của bảng trên. Các cầu Lạc Long, Bạch Đằng, Tam Bạc, Tam Kỳ và hai cầu nhỏ 1125337342/1125337343 sạch theo vạch mép đường thực tế; không thay đổi hàng đèn của chúng. Cầu Bính dùng cầu giải tích riêng, ngoài phạm vi chơi hiện tại; builder không tạo hàng đèn/cột điện ở đó. Trụ chịu lực của cầu Bính không được coi là cột đèn và không bị sửa.

Kiểm kê bổ sung `supports-before.json` / `supports-after.json`: 77 trụ/chân cổng cầu + 2 chân biển ở rào công trường cuối cầu, cùng vị trí trước/sau. Không chân cổng nào cắt làn có thể đi; hai chân biển thuộc rào đóng cuối cầu, không phải làn đang thông. Thang máy giữ collider `(−33,5; −995; r=3)`.

| Ribbon HVT | Đèn trước | Đèn sau | Khoảng cách sau |
|---|---:|---:|---:|
| 743181389, dốc đông thấp | 3 | 3 | 28 m |
| 1022715416, vòng đông | 12 | 13 | 31,05 m |
| 738297304, nhịp đông | 32 | 35 | 32,16 m |
| 930885732, nhịp tây | 32 | 35 | 32,09 m |
| 1022715417, vòng tây | 12 | 13 | 31,20 m |
| 743181388, dốc tây thấp | 3 | 3 | 28 m |

## Ánh sáng, ảnh và di chuyển

Dist base và candidate dựng bằng `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit <sha> --dry-run --out <dir>`. Candidate khi HEAD=`065ec98597136eb4fc10ecaf49e2accf9660694b`: 4.641 tệp, 1.374,2 MB. Receipt: `E/base-dist.build.json`, `E/dist.build.json`; bản lưu bền trong jobs-out là `DIST_BUILD_BASE.json` / `DIST_BUILD_CANDIDATE.json`. Exit 2 là do `/usr/bin/false whoami` cố ý chặn đăng nhập; dựng local đã hoàn tất, không gọi dịch vụ phát hành. Những commit sau chỉ chứa QA/test/report, runtime trùng bản packaged.

GPU thật: ANGLE Metal, Apple M5 Ultra, qua gpulock. PC qaTier=3, 1280×720; phone hasTouch/isMobile, qaTier=1, 960×540. 28 ảnh/tier/phiên: ngày 10:00 và đêm 21:00, hai đầu mỗi trong sáu ribbon, mặt cầu hai hướng, góc chủ tái dựng và toàn nút xoắn. Mọi phiên trước/sau: 0 page errors. Overhead có dấu cột: `before-t{1,3}-marked.svg`, `after-t{1,3}-marked.svg` (đặt dấu lên ảnh GPU, màu đỏ chỉ cột lỗi). Sheet: `LAMP_SHARED/HVTLAMP1R_SHEET.html`.

Ảnh góc chủ đêm đã bàn giao lúc 16:28 UTC, khoảng 13 phút sau khi bắt đầu, trong hạn 25 phút: `before-owner-t{1,3}-21-owner.png` / `after-t{1,3}-21-owner.png`; ghi chú `PROMO_SHARED/LAMP_NOTE.txt`.

Đo luminance tuyến tính Rec.709 trên vùng mặt đường x=30–70%, y=68–94%, 13 góc/tier. Phiên đo bổ sung tắt xe giao thông/NPC để không so nhầm ánh đèn pha ở hai thời điểm khác nhau. Giữ nguyên cả ảnh/metric lần đo có giao thông (`night-luminance-traffic.json`); không dùng chúng để chứng nhận độ sáng đèn cầu.

| Tier | Trung bình sau/trước | Thấp nhất trong 13 góc |
|---|---:|---:|
| 1 | 100.000% | 100.000% |
| 3 | 99.892% | 99.716% |

Các đèn HVT cũ có quầng Points riêng, không có mesh vũng sáng mặt cầu riêng. Sửa vị trí quầng, giữ các hệ chiếu sáng mặt đường/viền sẵn có; cầu không bị tối đi đáng kể. Dữ liệu: `LAMP_SHARED/night-luminance.json`, `photo-before-capture.json`, `photo-after-capture.json`.

HVT1 production `tryMove` / `resolveAll`: 154.264 mẫu/tier, sáu ribbon, hai hướng, các làn xe và lề, bán kính 0,45/0,8/1,25 m; 0 blocked/deflected ở T1 và T3, cả plain/preloaded. Kết quả 0 này đã có trên hotfix base; cải tiến của job là cột nhìn thấy và quầng sáng, được kiểm bằng mesh thật.

Hành trình liên tục bằng bàn phím Playwright W/A/S/D qua production movement, chỉ đặt vị trí ban đầu khi lên xe; không ghi pose trong hành trình. T3 đi đông → quay đầu → tây; T1 đi ngược tuyến đó. Mỗi lượt đi đủ sáu ribbon và khe quay đầu. Tắt giao thông để cô lập cột tĩnh; đây là một tuyến liên tục mỗi tier, còn quét tất cả làn/hai hướng là harness CPU nêu trên.

| Tier | Thời gian | Mẫu pose | Bump / chạm cột / page error | Khoảng hở nhỏ nhất tới thân cột |
|---|---:|---:|---:|---:|
| 3 | 256,01 s | 2.390 | 0 / 0 / 0 | 1,211 m |
| 1 | 250,28 s | 2.385 | 0 / 0 / 0 | 0,948 m |

Khoảng hở được tính độc lập từ pose đã ghi, bán kính xe 0,8 m/cao 2 m, thân cột cầu 0,13 m, các cột khác lấy bảo thủ 0,4 m. Không chỉ dựa vào event collider vốn không có trên các cột cũ. `ride-summary.json`, `ride-t{1,3}.json` và 51 ảnh định kỳ nằm trong LAMP_SHARED.

Giữ nguyên các lượt chưa đạt: T3 attempt1 bộ lái quá nhanh ở quay đầu; T1 attempt1 lệch khỏi mặt đỡ ở dốc thấp; cả hai 0 bump/0 page error. T1 attempt2 bị đóng trình duyệt ở khoảng 300 s trước khi kết thúc, không được tính là đạt. Sau sửa riêng bộ lái QA (phanh tại quay đầu, chọn cùng vệt đường theo chiều ngược, kiểm cao độ và giữ tốc độ hành trình phù hợp thời hạn), hai lượt trên hoàn tất. Các log/ảnh attempt vẫn được giữ; không sửa hình học hoặc physics game để làm bằng chứng đạt.

`node tools/diag.mjs` qua local packaged server + gpulock: T1 Metal, 74 xe/10 người đi bộ, wrongSide/offRoad/wrongWay/overlap/outside đều 0; **TẤT CẢ THỰC THỂ OK — 0 lỗi JS**. Log: `jobs-out/HVTLAMP1R/diag.log`.

## Hàm/dòng sửa để tích hợp cùng ROADCLEAR1

- `js/bridges.js:334`: thêm `bridgeLampPlan`, chỉ lập vị trí cột đèn cầu, không đổi deck index hoặc mặt cầu.
- `js/bridges.js:383`: tính kế hoạch một lần; `:537` trong `buildBridges` thay vòng đặt cột cũ bằng cột/cần/chao theo kế hoạch; `:818` trả census dữ liệu nhẹ.
- `js/lm/night_glow.js:17`, `:326`: chỉ phần đèn đầu cột HVT trong `bridgeBulbs` dùng kế hoạch; vòng đèn của cầu khác và phần arch/rail giữ nguyên. Đây là module landmark thực sự tạo quầng HVT trên hotfix line, không nằm trong turnaround module.
- Tích hợp ưu tiên hai khối trên cho đèn cầu; không áp dụng cách xoá đèn phố của job khác vào bộ dựng đèn HVT. Không có sửa đổi props cần hoà giải.
- `KNOWLEDGE.md`: chỉ nối thêm mục HVTLAMP1R. `js/main.js` vẫn đúng 1.798 dòng.

## Kiểm thử, nguồn ghim và giới hạn selector

- `tests/hvtlamp1_clearance.test.mjs`: 4/4 xanh plain/preloaded, T1/T3; cùng bốn assertion đỏ có hành vi trên packaged base ở cả hai mode. Kiểm mesh cột (cả thân và bán kính), mọi ribbon, toàn bộ 390 cột phố/điện/tín hiệu/landmark trong kiểm kê, số lượng/khoảng cách/chiều cao, collider và từng quầng đèn thực.
- `tests/hvtlamp1_provenance.test.mjs`: 3/3 xanh; khôi phục toàn byte nguồn base bằng đúng các hunk đã duyệt; xoá/nhân đôi hunk hoặc chèn sửa không liên quan bị phát hiện. Băm tất cả mesh ngoài đèn trùng base.
- HVT1 bridge_clearance, turnaround, gate_clearance, bridge/props/world/tree provenance đều xanh; toàn bộ 26 test trực tiếp/được yêu cầu chạy từng tệp, plain và preload: 52/52 lượt xanh. Hai oracle cũ pin toàn bridges.js cần cập nhật có nguồn gốc, như phần dưới.
- Kiểm ESM bằng `node --input-type=module --check < file`, `git diff --check`, repo hygiene evidence đều sạch. Không commit E/.
- Preflight selector không chạy chọn 801/2205 tệp, full=no. Theo chỉ thị cụ thể cấm selector rộng 53 phút/full suite, lượt `--run` giới hạn bằng `--files-from direct-tests.txt` gồm tất cả test tham chiếu trực tiếp bridges/bridge_clearance/night_glow và danh sách HVT1/new tests. Command vẫn dùng pinned `--base 32ef7417e4f04e4e05337fb98557b674cb937056`, timeout 5400 s; selector báo base=files vì danh sách chỉ định.
- `TEST_SELECT_INFO base=files changed=26 selected=105/2206 full=no graph_ms=916 parsed=6030 reparsed=4`.
- `TEST_SELECT pass=1169 fail=15 files=104 ms=1381041 skip=18` — 104 tệp thực chạy sau một Darwin skip; 18 case skip theo điều kiện có sẵn. Queue 20 phút, chạy khoảng 23 phút. Không có lỗi mới của HVTLAMP1R.
- Đã đối chứng trên nguồn xuất bằng `git archive` từ đúng base: **15 assertion lỗi trong 7 tệp đều base/env**, cùng tên/cùng nguyên nhân ở plain và preload. `tests/nx86_mackit_negative_fixture.test.mjs`: 4 lỗi thiếu `prctl`; `tests/v2/nx07_migration_scope.test.mjs`: 2 target yêu cầu Linux; `tests/v2/nx75_migration_fixture_lifetime.test.mjs`: 3 lỗi explicit unsupported darwin và 1 lỗi chờ startup vì supervisor Linux không khởi động. Với NX07 chỉ tái chạy hai case đã đỏ bằng `--test-name-pattern`; không tính case bỏ chọn là đạt. Bằng chứng: `BASE_ENV_CLASSIFICATION.json`, `BASE_ENV_PROVENANCE.json`, `base-env-*.log`. Ngoài các lỗi supervisor: `tests/pages/build_pages.test.mjs` ghim `assets/art/cde/D_portrait_man_ga.webp` ở 42.648 byte nhưng base đã có 10.650 byte; `tests/pages/cifix112_registered_school_oracles.test.mjs` có hai case đỏ do oracle lịch sử ở RGCLEAN3dFU; `tests/pages/rgclean3b_slice.test.mjs` đòi đúng một include biển đã đổi trên base (0 so với 1). Ba tệp này được chạy đối chiếu ở worktree detached đúng base; chỉ case lỗi được chọn cho build_pages và rgclean3b, cả plain/preload. `tests/nqo/nqoc_build.test.mjs` còn một lỗi trích hàm runtime cũ: `remoteSoleMatrices is not defined`, tái hiện giống hệt trên base cả hai mode. Không chỉnh những oracle không thuộc chức năng đèn này.
- `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: base/env, /proc của Linux; laptop CI chạy lại. Không chạy full suite; không có SELECTOR_FULL vì preflight full=no.

## Test oracles updated

Quyết định được viện dẫn: task HVTLAMP1R mục 2 bắt buộc đổi vị trí/chiều cao đèn, mục 4 yêu cầu provenance re-pin theo HVT1; MAC HOST RULES “TEST ORACLES OUTSIDE WRITE_SET” cho phép cập nhật assertion pin đúng hành vi cũ được thay.

- `tests/hvt1_bridge_provenance.test.mjs:9,12`: trước đọc bridges.js trực tiếp rồi undo HVT1; sau undo đúng HVTLAMP1R trước, rồi vẫn undo HVT1 và so cùng băm base cũ. Mọi negative mutation assertion giữ nguyên.
- `tests/ltstadafu_artifacts.test.mjs:18`: trước so hash toàn nguồn bridge hiện tại với provenance traffic; sau khôi phục lamp-only hunk trước khi so. `:21` chỉ cập nhật hash bridge trên bản dữ liệu **trong bộ nhớ** sau khi khôi phục nguồn chính xác đã qua assertion, để gọi nguyên validator traffic với nguồn hiện tại. Không thay file traffic, payload, generator hoặc bất kỳ hash nguồn khác. CIFIX77 kiểm lại cả thay đổi payload nhỏ, hash bridge giả và hash generator giả: 4/4 xanh cả hai mode.
- `tests/ltstadafu_artifacts.test.mjs:30`: trước undo HVT1 cho ring pin; sau undo HVTLAMP1R rồi HVT1, giữ nguyên băm ring cũ.

Hai nguồn được kiểm chứng khôi phục base:

| File | SHA-256 base | SHA-256 mới |
|---|---|---|
| js/bridges.js | `947a350794f7a0f8f9d0dbad3045c35cfa7ec140eecbbafb38eb694aca215c3b` | `564b636d860d3fba4b889720de75f37cf8e93557e6531fe063b989e9b2e97be0` |
| js/lm/night_glow.js | `473acfab3391ca177333b9b9b7d2eb0e62d85afd233ebb6a1f1e1fd056e35972` | `5cd9ad9e060ee4d93a26f21b09959e4ab5dffb1b236632c71388fd82a2db9a3d` |

## Incidental

Không có chỉnh fixture census/registry ngoài phạm vi. Chỉ hai test oracle được liệt kê ở trên là ngoại lệ WRITE_SET theo quyền đã cấp. Mọi runtime change nằm trong placement cầu và module quầng HVT.

## Commits

- `065ec98597136eb4fc10ecaf49e2accf9660694b` — HVTLAMP1R: đưa cột đèn cầu về lan can an toàn giữa các tầng.
- `34e12c778` — HVTLAMP1R: bổ sung đối chứng GPU và kiểm chứng nguồn ghim.
- `4af4523a76d918fdf3dbce96b891d9c2d502e175` — HVTLAMP1R: bổ sung kiểm kê các cầu và hành trình hai chiều.

Commit tài liệu kế tiếp chỉ ghi báo cáo này. Các bản test tạm và worktree đối chứng của job đã được dọn; giữ lại log, receipt và dữ liệu bằng chứng.

## NOT DONE / giới hạn

Không tái tạo chính xác camera ảnh gốc vì ảnh không có trong MAC_ATTACH. Không đi xe vào đoạn công trường đóng sau rào HVT hoặc cầu Bính ngoài vùng chơi; toàn bộ hình học cột trên BRIDGE_WAYS vẫn được kiểm, kể cả ngoài rào. Không tạo video phim; bằng chứng hành trình là đầu vào bàn phím thật, telemetry liên tục và ảnh định kỳ. Không phát hành; orchestrator chịu trách nhiệm hotfix.

STATUS: GO
