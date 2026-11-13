# KMP1 — cột cây số ĐT.353 sau cờ Đồ Sơn

BASE ghim: `ac061e783a4d5312752110f5becdc7765e256364`; nhánh `mac/KMP1`. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/KMP1`. Mã và dữ liệu đã hoàn tất; bằng chứng và trạng thái ở cuối báo cáo. Không push, deploy, cài đặt, tải nguồn ngoài hoặc dùng tác tử con. HOLD_MERGE: orchestrator chỉ gộp sau rel1711 cut 16/11 12:00, wave 2.

## API và runtime

- `placeKmPosts({corridor,xs,cells,anchor='dosonEnd'})` thuần, xác định; CLI chỉ chạy sau main guard. `corridor.axis` nhận đúng `manifest.corridor.samples` đã xuất của M1a. Không có axis thì tìm cặp ribbon gần path50 bằng quét pháp tuyến 0,05 m; không tìm thấy thì lỗi có s. Không sửa generator M1a/M1b/M1c hoặc content/doson.
- Bảo đảm khoảng cách junction/stop 20 m, mép deck cầu 10 m, footprint cột cách road ≥0,3 m, building ≥0,5 m, ground ≥0,25 m. Dùng đường tròn bao footprint bán kính hypot(0,2;0,125), không chỉ tâm cột. Tìm ±1 m, ưu tiên s thấp hơn khi hòa, tối đa 60 m. Quét cạnh ribbon 0,05 m rồi tinh chỉnh trong khoảng quét để không dịch thừa một mét do làm tròn mép.
- `kmLod`: integer 0..3, T0/T1 lite; T2/T3 lod0. `createKmPosts` là factory trả Promise, đợi font UI trước atlas, rồi cung cấp group/setResident/stats/dispose. Hai mesh, hai material, một atlas 5×2 có mip. Chỉ sửa vùng vertex của cột khi residency/ground đổi, cập nhật bounds, ẩn bằng tam giác suy biến. Ground không hữu hạn hoặc ô không resident thì không hiện. Dispose lặp lại an toàn, mọi count về 0.
- Hook tùy chọn trong `createDoson`: khởi tạo sau core trả về bằng timer một lần; không chặn IO/return của M1c. Chỉ tải bảng chữ sau posts trả thành công và đúng schema; 404/throw/lỗi chữ hay dựng layer đều không làm hỏng corridor. Hủy timer khi dispose; layer đến muộn bị dispose; đồng bộ các ô đã resident khi layer sẵn sàng. `kmText` và `kmCreateCanvas` hỗ trợ fixture. `stats().km` riêng; tổng loader và admission giữ nguyên. js/doson.js đổi 24 dòng (19 thêm, 5 xóa), ≤30.
- `buildCell({tier,km=[10,7,1]})` dùng cùng factory, ba cột cách 1,2 m, mặt hướng +x+z, bounds W4/D3/H1,4. Chữ chỉ qua contentText/uiFormat/drawUiText; bảng load tại điểm sử dụng. Không literal tiếng Việt hoặc fillText/strokeText trong module km.

## Quyết định và sai khác D9

(a) ASSUMPTION: dữ liệu không có mốc km-0 chính thức. Chọn ref=end, s=11041; k=1…10 tại sNominal=11041−1000k, bỏ k11 (s41, seam). Nominal lệch +41 m so với kmPosts của D9. `--anchor d9` dùng kmPosts.s/plateKm để làm bằng chứng riêng, không thay dữ liệu chạy game. Chân chiếu lên path50 của chế độ D9 nằm trong 5 m theo chainage sau shift.

(b) Một cột/km, phía phải chiều tăng s về Đồ Sơn, pháp tuyến (−dz,dx). Mặt chữ hướng −tangent, phía sau trống. Không làm cột chiều về thành phố vì chỉ cho phép tên Đồ Sơn và số km; không thêm thông tin chiều ngược.

(c) Tâm cột cách trục median ít nhất 16,35 m ở DT353 /11,6 m trong town, nội suy theo blend M1a [7975,8025]. Nếu ribbon sinh ra kéo xa hơn thì lấy mép thực +0,6 m. Mesh roads chứa cả median/verge/ditch nên phần lớn offset thực 19,85/16,6 m. M1.4 của D9 được thay bằng ref cuối tuyến theo task; M1.6 giữ đủ cùng 10 cột ở mọi TIER, không suy ra ngân sách toàn hành lang từ riêng layer này.

## Bảng cột

Ref [11676,16437], s=11041. SHA-256 posts.json: `18eca37cc8d6aaab6baeb9295124278932cc35f22fcbfb1a456c78d4deae18f9`. Bảng TSV gốc ở posts.tsv; hai lần ghi khớp byte ở determinism.json.

| k | s | sNominal | shiftM | offsetM | Δ nominal/D9 | cell |
|---:|---:|---:|---:|---:|---:|---|
| 1 | 10024 | 10041 | -17 | 16.6 | 41 | 25,34 |
| 2 | 9043 | 9041 | 2 | 16.6 | 41 | 24,33 |
| 3 | 8041 | 8041 | 0 | 16.595 | 41 | 21,32 |
| 4 | 7041 | 7041 | 0 | 19.849 | 41 | 20,31 |
| 5 | 6041 | 6041 | 0 | 19.85 | 41 | 18,29 |
| 6 | 5041 | 5041 | 0 | 19.85 | 41 | 17,28 |
| 7 | 4041 | 4041 | 0 | 19.85 | 41 | 16,26 |
| 8 | 3041 | 3041 | 0 | 19.85 | 41 | 14,24 |
| 9 | 2003 | 2041 | -38 | 20.177 | 41 | 13,22 |
| 10 | 1041 | 1041 | 0 | 19.85 | 41 | 12,21 |

Cột k1/k2 tránh footprint nhà; k9 tránh stop/junction và nhánh đường thật. Oracle độc lập kiểm mọi s gần hơn trước khi chấp nhận shift. Khoảng cách bảo thủ nhỏ nhất tới đường sau serialize là 0,300222 m; ground nhỏ nhất 1,646 m; các footprint nhà đều ≥0,5 m. Face cách mặt thân 5 mm, kiểm bằng vertex Float32 ở tọa độ thật để tránh z-fighting. Kiểm convex hull thật của cả body+face sau Float32 với road triangles: min 0,301118 m (float_clearance.json).

## Ngân sách và ảnh

| TIER | LOD | tris/cột | trần/cột | calls toàn layer | atlas | RGBA+mip bytes |
|---|---|---:|---:|---:|---|---:|
| 0,1 | lite | 20 | 20 | 2 | 512×256 | 699052 |
| 2,3 | lod0 | 48 | 60 | 2 | 1024×512 | 2796204 |

Body 0,4×0,9×0,25, cap lod0 nửa trụ r0,2; lite band. Không shadow. Stats triangles báo số triangle gửi của cả buffer khi có cột hiện (bao gồm vùng suy biến), không giảm giả theo shown. Mọi TIER giữ cùng tập k1…10.

Apple M5 Ultra / ANGLE Metal, headless + gpulock: km_t1.png/json = 2 calls,60 tris,luma stddev16,448; km_t3.png/json = 2 calls,144 tris,stddev16,355; 0 console/page errors. Đã xem hai PNG; close-up và mặt sau ở km_detail_t3.png/km_back_t3.png. Dấu Đ/ồ/ơ đúng, số lớn hơn tên, cap xanh, mặt sau trống, không chữ khác. look_notes.md ghi phạm vi quan sát, không kết luận FPS hoặc owner approval. Ba lượt lease đầu timeout; không sửa/xóa lease job khác, lượt sau chụp hai tier tuần tự.

## Gate và cờ tắt

A0: đọc CLAUDE.md, KNOWLEDGE.md phần liên quan, D9 §3/§4/§12, báo cáo M1b/M1c và owner OQ6. 12 source REQUIRES/REQUIRES_NOT đạt trên git show BASE (requires.json). REQUIRES_LOG do host kiểm; không đọc hoặc tạo final_gate.log. pre_cell.json giải mã ô 14,24 gần s3000, xác định đủ hai ribbon paved. A1 census trước sửa ở census.txt.

A2: viết test đầu tiên trước implementation; base_red.tap 0/10/0, assertion đầu KMP1 km posts missing. Test cuối trên detached BASE: base_final_red.tap 0/12/0, cùng assertion đầu, không SyntaxError/timeout/skip. Final plain và preload register: final.tap/final_preload.tap đều 12/0/0. Có oracle độc lập bằng THREE.Triangle trên buffer thật, kiểm mép, phía phải, ground, khoảng cách footprint và không bỏ qua s rõ gần hơn. Fixture ba ô nhỏ kiểm hai ribbon/side road/building, tie thấp hơn, không có ribbon, ground thấp và không có chỗ rõ trong ±60 m. Fake canvas kiểm đúng hai chuỗi mỗi mặt, cỡ chữ, đợi font, atlas, residency/range/bounds, dispose. Fake fetch kiểm OFF không gọi fetch; ON 404/throw không tải bảng chữ; publish/remove và tổng M1c.

A3: hai lần --write cùng SHA-256; --check và --anchor d9 --out đều exit0; determinism.json/posts_d9.json/posts.tsv.

A4: cả hai tier native đạt như trên. A5: git diff --quiet BASE với js/mapdata.js,index.html,js/main.js,js/world.js,js/traffic.js,tools/pages_manifest.json,content/doson exit0. Pages trước/sau 2011→2012, chỉ thêm js/doson_km.js, không chọn content/doson_km; pages_diff.json. Changed ∩ STREET_PLAN_SOURCE_PATHS = ∅; flagoff_fence.json.

References mới: checkRefs với importmap thật và tập Pages đã chọn có missing=[]/nodeOnly=[] (new_refs.json).

Text: checkContent(f,releaseText(f,s).check,rules,s).errors=[] cho cả hai JS; brandHits=[] trên hai JSON (text_gates.json). check_i18n_js --ci,check_i18n_content --ci,ci_brand_grep exit0. Ratchet JS hiện có 9071 finding; không sửa baseline hoặc công cụ để làm gate qua.

## Regression selector và base/env

Named regression: regression.tap 74 pass/1 fail/0 skip; lỗi hash world.js có cùng actual/expected trên BASE (base_flagoff.tap). Riêng M1c loader/runtime m1c_green.tap 18/0/0.

SELECTOR_FULL_SKIPPED: bộ chọn nguyên bản đòi FULL vì fixture building.json được 46 test quét (>40). Task cấm full suite; giữ nguyên quy tắc dependency+stem cho từng file đổi, hợp 404 file (per_file_coverage.json), chạy đúng các file đó và danh sách hồi quy được chỉ định. Không chạy full 1707 file. selection.json cuối lưu quyết định FULL gốc; selection_without_fixtures.json và các log cohort ghi full=false khi thực thi. Bổ sung ba test stem của fixture qua selector_extra.tap. Lệnh CLI qua MAC_ATTACH dùng `--base ac061e783a4d5312752110f5becdc7765e256364 --run --no-cache --files-from "$OUT/selector_files.txt" --concurrency 1`; danh sách --files được suy ra từ BASE để tránh FULL. Base JSON đầy đủ vẫn giữ SHA ghim. CLI chạm dl2400 (exit124) sau root/v2/Pages và trong cohort other; chạy tiếp đúng cohort đã chọn bằng `runTests` xuất từ bản đính kèm nguyên vẹn. Server cohort đầu chạm dl2100 tại nx197_social_gate; chạy lại từ chính file bị ngắt đến hết (93 file), không chọn thêm test. Không coi interruption của cả cohort là lỗi của test KMP1: final plain/preload riêng đều 12/0/0.

Các lượt hoàn tất trước continuation cuối:

| Cohort | pass | fail | skip | files |
|---|---:|---:|---:|---:|
| root+net, CLI | 467 | 8 | 7 | 58 |
| v2, CLI | 648 | 7 | 2 | 57 |
| Pages, runTests | 193 | 6 | 0 | 10 |
| other, runTests | 701 | 0 | 8 | 39 |
| 3 stem bổ sung | 17 | 1 | 0 | 3 |

Lượt `v2_remaining` độc lập: `TEST_SELECT pass=492 fail=6 files=26 ms=224355`; là kiểm bổ sung/resume, không cộng trùng vào bảng. `TEST_SELECT pass=193 fail=6 files=10 ms=763165` và `TEST_SELECT pass=701 fail=0 files=39 ms=276232 skip=8` là dòng công cụ nguyên bản. Continuation cuối: `TEST_SELECT pass=951 fail=0 files=93 ms=684456 skip=3` (selector_server_remaining.log), exit0. Prefix server đã chạy đủ 144 file trước nx197; chỉ có 5 lỗi base/env đã đối chứng. Hợp các cohort và ba file stem là đủ 404 file, không bỏ qua file bị ngắt. Source cuối chỉ có 12 test KMP1, đều pass riêng cả plain/preload; các số cohort giữ nguyên theo log để không cộng trùng lượt kiểm bổ sung.

27/27 lỗi/assertion khớp BASE trong base_env_comparison.json. Chuẩn hóa chỉ root/scratch, PID, thời gian đo và hash TAP chứa thời gian; giữ nguyên thông báo, code và actual/expected. base_source_identity.json xác nhận source các test kế thừa không đổi. Detached BASE dùng cùng server/node_modules có sẵn qua symlink, không install/download; lượt thiếu dependency ban đầu được giữ riêng, không dùng để đối chiếu. Những ca trong base/env:

| Test | fail | Khác biệt nền Mac / artifact kế thừa | BASE |
|---|---:|---|---|
| doson_flagoff | 1 | hash fixture world.js cũ; actual/expected giống nhau | base_flagoff.tap |
| fix2fu_watchdog | 3 | ENOENT /proc; fixture cần cleanup sau lỗi | base_watchdog_final.tap |
| nx86_mackit_negative_fixture | 4 | supervisor/prctl Linux | base_nx86.tap |
| v2/i1e_activation | 1 | ENOENT /proc | base_i1e.tap |
| v2/nx07_migration_scope + nx75_migration_fixture_lifetime | 6 | Linux supervisor và startup cancellation | base_v2_linux_with_deps.tap |
| pages/build_pages + glb_parts | 3 | refusal của release plan, dry-run stub | base_pages.tap, base_pages_extra.tap |
| pages/nx83_release_fixture_lifetime | 3 | consumer/fixture lifetime Mac | base_pages_extra.tap |
| e3b_buildings | 1 | thiếu audit/herokit_keep_v1.json | base_selector_extra.tap |
| server/i1a_economy + i1e_internal | 2 | /work và /proc hard-coded | base_server_known.tap |
| server/nx140_gateway_seq_fuzz | 3 | fault-probe output và child-rss-ceiling, cùng BASE | base_nx140.tap |

Các đối chứng current_server_known.tap/current_nx140.tap chạy riêng giữ đầy đủ diagnostic của các ca server trước đó bị ngắt theo deadline. Không sửa test, assertion hoặc baseline để gộp các lỗi này thành pass.

Existing browser tests được chọn vẫn chạy headless: NXJc native origin và NXJcc focus đã PASS; selector_v2.log ghi cả 15 tổ hợp viewport/ngôn ngữ/zoom và tự kiểm chứng. Không đổi selector để loại browser.

Watchdog Linux /proc cũ treo fixture sau lỗi. Chỉ dừng PID thuộc cây shell của phiên này sau khi kiểm birth/ancestry/cwd bằng ps+lsof; các file selector_*cleanup*.json lưu bằng chứng. Không kill theo tên/cổng/SHA, không tác động tiến trình job khác. Các cohort còn lại dùng timeout. Thư mục feedback-images tạm của đúng phiên này được kiểm thời điểm sinh và không còn handle mở trước khi xóa; owned_fixture_cleanup.json. Không xóa fixture/lease của job khác. Đối chứng base/env đã khớp như bảng trên.

## Incidental

Không có incidental; mọi file mã/dữ liệu/test đổi nằm trong WRITE_SET. Không sửa census/assertion, js/gfx, main/world, D9 hoặc KNOWLEDGE.md.

## Khoảng trống

Main hook vẫn chờ R1h; flag OFF là mặc định và module runtime hiện chưa được main import. Không giao cột chiều city-bound, không giao km11 ở seam, không nhận mốc tham chiếu là km-0 chính thức. Không nghiệm thu dressing khác, seam/co-residency và H4 điện thoại.

## KMP1 (2026-11-13)

Mesh roads có thể chứa median/verge/ditch, không chỉ asphalt. Ưu tiên median đã xuất của M1a, kiểm mọi triangle làm vật cản, và tinh chỉnh biên sau scan cố định để tránh chọn s xa hơn vì thiếu vài cm. Dùng oracle khác thuật toán chính trên buffer thật để phát hiện sai lệch chainage/clearance. Layer tùy chọn nên khởi tạo độc lập với core và phát lại residency hiện có; UI atlas phải đợi font và dùng UiText từ bảng đã đăng ký. KNOWLEDGE.md read-only theo task, nên bài học nằm tại đây.

## Tự duyệt và giao nhận

Đã đọc lại TASK 1–6 và A0–A7. self_review.md ghi PASS/command/evidence cho từng mục. 6/6 Provides đạt, WRITE_SET đạt 11 file và không incidental; git diff --check đạt. Detached BASE đã gỡ sau khi đối chứng. Báo cáo docs và jobs-out được sao byte-identical. Code commit: `77ae94e0bcb4c52ba0ec2bbcf9434fa83e26b291`; không push/deploy/merge. Không còn required FAIL của deliverable.

STATUS: GO
