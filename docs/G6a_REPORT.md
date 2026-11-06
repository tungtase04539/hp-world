# G6a — Nền tảng nghề dịch vụ, bộ sinh dữ liệu và nghệ sĩ

Ngày 05/11/2026. Phạm vi hoàn tất: G6a trên base dispatch `718dab5f89b3cbcc2072c713f26b6e4ca24c339d`; không bao gồm các phần G6c/d/e/f/g. Bằng chứng đặt tại `/work/evidence/g6a/`; `BASE`, `STARTED_AT`, `exits.txt` và `gate-exits.txt` giữ mốc gốc và mã thoát. Kiểm thử chạy bằng Node 24.21.0, Chromium 156.0.8078.73/SwiftShader trong hộp CPU. Không cài phụ thuộc, tải tài nguyên, push hoặc deploy.

## Nguồn và khả năng tái lập

Đã đọc primer, SPEC, INPUTS, COMMON, BASE_FACTS, APPROACH G6 và BUILD_G6. APPROACH thay thế các mục Writes cũ của BUILD_PLAN: bảng cá mới tách riêng, hobby/life2 giữ nguyên. `sha256sum -c SHA256SUMS` và 18/18 REQUIRES đều đạt trước khi triển khai (`input-hashes.log`, `requires.log`, mã thoát 0 trong `gate-exits.txt`). Không dùng giao diện tương lai G2/G14/G16 như thể đã có trên base.

| Đầu vào/đầu ra | SHA256 |
|---|---|
| Pack `SHA256SUMS` | `6f3f0dc710386d77f3cb5d39cfb0c98352b1bda49c86051a4fe8f223a5c5366e` |
| `SOURCE_INDEX.json` | `8c4828f1c54d8531ff6c3820970f0672a75a4a354da0cf67f8a7331a134d7edb` |
| `content/v2/jobs_service.json` | `824e06e3ef3d3a50083e5f139da077e9b4656a8925722c5e40aeeb781d432c5d` |
| `content/v2/fish_river.json` | `322656b07b1bcd407ee10d34827a8dd37709acfc7387f31c70af77ec3d02f2a3` |
| `js/shared/v2/jobs/service/design.js` | `b1246959630bca1c0a39e7a2dfed0d40d02b6a3420c569393802962cedb08ff1` |

Bộ sinh ghi 70 nguồn với hash, JSON pointer/selection và hash nguồn gốc khi pack cung cấp. Danh sách đầy đủ nằm trong `jobs_service.json.sources`, `fish_river.json.sources` và `source-hashes.json` của bằng chứng. Hai lần sinh 32 đầu ra có cùng bytes và hash; bản lần một giữ trong `repro-first/`, đối chiếu tại `reproducibility.json` và `generation-run{1,2}.sha256`. `--check` đạt và không ghi.

Đã chép đúng 12 PNG cá và 17 SVG (12 pose, 3 light, 2 freshness) nguyên bytes. Mỗi bản ghi `jobs_service.json.assetCopies` có đường dẫn nguồn/đích và SHA256; bản riêng tại `asset-hashes.json` trong bằng chứng. 29/29 hash bằng nguồn. Không chép layout tham khảo, sprite, gap glyph, GLB hay asset khác. Bốn ảnh cá legacy là tham chiếu có sẵn, đã kiểm hash tại dispatch và trong test.

## Chức năng đã bàn giao

`tools/v2/gen_g6_design.mjs --input DIR [--check]` kiểm hash toàn pack, đọc các lát D5/D2/activities3d và dữ liệu hiện tại của repo. LANDMARKS được trích qua khai báo dữ liệu, chỉ giữ id/x/z/name; shared rules không import renderer. Kiểm cả ID công việc/cá, Sổ, glyph, asset và ánh xạ near. Không suy alias cho tên đường.

Parser nhận toàn bộ câu tolerance do D5 cung cấp, gồm dấu phẩy thập phân, khoảng số, all brief rows, first/second try, same zone và inside arc. Mỗi predicate và toán hạng có raw text, pointer và hash nguồn. Câu lạ hoặc toán hạng không đọc hết gây lỗi có pointer trước khi ghi đầu ra. Có 21 band tolerance khi tính cả bản nghệ sĩ dùng lại; 17 nhóm tham số/rank được trích riêng. Dữ liệu sinh giữ câu gốc cho kiểm toán, runtime projection chỉ giữ trường cần dùng.

`jobs_service.json` có G0 envelope, sáu nghề, loop/gauges/beats/tolerances/ranks/controls/layouts/props/sfx/budgets, ba groupTasks, 10 tourStops ánh xạ cụ thể ở K1–K3, marketGoods/mechanicFaults, periodHours/weatherMap và các proposal có nhãn. `TOUR_ENTRIES` gồm 100 Sổ ID/zone/landmarkId, không có văn xuôi Sổ. Cổng prose của client lấy nguyên bản JSON qua so_index.

`fish_river.json` khớp đúng thứ tự 16 ID của fish.json, bốn cá hiếm 06/08/11/15. Catch rules nối với Sổ ca theo soId. Trọng lượng legacy lần lượt đối 200–1500, rô phi 150–900, chép 500–5000, bống 10–60 gram từ activities3d; 12 cá mới dùng look/weight D5 và price:null. D2 river icons cùng sáu gap glyph được giữ làm tham chiếu; sáu sea icons bị từ chối cả khi xuất hiện trong manifest D2.

`common.js` cung cấp RNG số uint32 giống hệt harness, seed chữ qua FNV-1a UTF-8 rồi cùng LCG; không ép UUID về số. gradeBeat/beatQuality đọc predicate, grade và trọng số từ dữ liệu. checkStimulus kiểm reaction theo cue đã lưu. `rhythm.js` sinh lịch nhịp có khoảng cách biến thiên theo seed, tách advance cue với target, và gradeTap dùng tolerance của task. Các export thuần và dữ liệu/task đều frozen.

`musicianPlugin` dùng G0 definePlugin, id nghe_si, role nhac_cong, chỉ Học việc/Thợ, rankCap tho và không venue. Task dùng tolerance kéo lưới ±150/±300 ms từ D5; mỗi nhịp bị bỏ vẫn giữ mẫu số và thành miss. Lane sai hợp lệ là miss; beat lạ/lặp, envelope sai, mixed task, phản ứng giả và completion thiếu/sớm bị từ chối. Cất đàn là hành động thật có cue cuối, minDurationS bao gồm toàn bộ 240,5 giây của task mẫu, trong trần 8 phút. Không có padding event, tiền, XP hoặc settlement trong plugin.

`createServiceFrame` dùng cổng G14 `{render,update,glyph,ensureCss}`, đặt slot, timer, quality, feedback chữ+hình, hỗ trợ mirroring/tap-to-hold và thu hồi listener/camera/scene/asset/SFX. `mountMusician` và alias mount chơi được bằng F/J/Space, Enter và nút cảm ứng, đọc band từ task, trả update/dispose. Contract có marker `G6_SERVICE_CONTRACT_V1`, mô tả runner/clock/captureToElapsedMs, camera/scene/input/prose/bowEye, lifecycle và schema nguồn. Test `assertServiceKitContract` nhận createV2Kit thật về sau mà không cần sửa file này.

## Kiểm thử và bằng chứng đỏ/xanh

Mỗi file test mới được viết trước module production tương ứng, chỉ overlay test mới lên worktree BASE `/work/base-g6a`. Cả bốn lệnh thực thi file test đều exit 1 vì module production chưa tồn tại, không phải vì thiếu file test:

```text
g6a_design: ERR_MODULE_NOT_FOUND /work/base-g6a/tools/v2/gen_g6_design.mjs
g6a_common: ERR_MODULE_NOT_FOUND /work/base-g6a/js/shared/v2/jobs/service/common.js
g6a_musician: ERR_MODULE_NOT_FOUND /work/base-g6a/js/shared/v2/jobs/service/musician.js
g6a_client: ERR_MODULE_NOT_FOUND /work/base-g6a/js/jobs4/service/frame.js
```

Chi tiết `red-g6a_*.test.mjs.log`, `red-exits.txt`, `base-worktree.log`. Overlay được gỡ trước khi chạy suite gốc. Fixtures nhúng trong test; không thêm đường dẫn fixture ngoài allowlist.

| Lệnh/kiểm tra | Candidate | BASE | Bằng chứng |
|---|---|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g6a_*.test.mjs` | 23/23, 0 skip | bốn import failure mong đợi | `targeted-final-current.log`, `red-*.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs` | 170/170, 0 skip | 147/147, 0 skip | `v2-final-current.log`, `v2-base.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/life2.test.mjs tests/j12a_fish_state.test.mjs tests/act_style_b_hobby.test.mjs` | 29/29, 0 skip | 29/29, 0 skip | `legacy-final.log`, `legacy-base.log` |
| Hai lần `node tools/v2/gen_g6_design.mjs --input /work/attach/G6a-in` | 32/32 byte-identical | không áp dụng | `generation-run{1,2}.log`, `reproducibility.json` |
| `node tools/v2/gen_g6_design.mjs --input /work/attach/G6a-in --check` | exit 0 | không áp dụng | `generation-check.log` |
| `node /work/evidence/g6a/generator-probes.mjs` | 18/18 case đúng mã thoát | không áp dụng | `generator-probes.json`, `probe-*.log` |
| REQUIRES / Provides bằng checker trong pack | 18/18 / 17/17 | REQUIRES 18/18 | `requires.log`, `provides.log`, các log final-committed |

Probes CLI chạy trong cây/input tạm: tolerance số/symbolic/comma lỗi, asset mất, ID cá/nghề sai, từng sea icon bị cấm; input drift hợp lệ cũng bị --check phát hiện. Case xóa SVG đồng thời sửa bytes JSON báo cả missing lẫn drift, không đổi hash/mtime và không tái tạo file. Bản cuối được kiểm lại sạch. Test committed vẫn chạy khi không có `/work/attach`; exact regeneration cần pack đã ghim.

Fixture perfect/average/sloppy cho cả hai rank qua G0 và runTask/replayLog cho 1,25/1,00/0,80. Kiểm reaction<120, zero jitter, forged schedule, UUID khác nhau, giới hạn 256 byte/event, thứ tự/log bound, task/role/range sai, không loại nhịp xấu, purity và owner-constant scan. Clone design/task đổi tolerance làm thay grade và HUD. Không có inherited failure trong các suite đã chạy. Test frame còn đổi palette/word/shape của task và kiểm các template step/streak; palette không nằm cứng trong CSS theo grade.

Giữ đầy đủ các lượt đỏ phát triển: test parser đầu chọn nhầm chỉ số fixture (`green-rules-first.log`), stage chưa được tạo (`client-first.log`), kiểm finale bắt minDuration/cue chưa đúng (`finale-check-red.log`), landscape gap (`shots-attempt-1/`), probe mtime so sai mốc sau thao tác restore (`probes-attempt-1/`), port probe trước khi có getPorts (`shots-port-red/`, `ports-red.log`), raw material audit (`material-audit-red.log`), fixture material chọn sai trường (`material-audit-green.log`) và kiểm feedback chưa dùng palette/template từ task (`feedback-data-red.log`) và plan chưa đợi output UI (`input-settling-red.log`). Đã sửa nguyên nhân và giữ log xanh tương ứng, không gọi các lỗi đó là lỗi kế thừa. Các lượt Chromium nối tiếp, không có hai browser đồng thời.

## Kiểm chức năng UI và giới hạn hình ảnh

Lệnh `node tools/qa/g6_shots.mjs --jobs musician --out /work/evidence/g6a/shots` exit 0 (`shooter-final-current.log`). Shooter dùng đúng một browser do `/opt/box/game-shot.mjs` sở hữu, kết nối CDP; chỉ import mount/plugin được chọn. Các module nghề chưa chọn chưa tồn tại không gây request lỗi. Fake runner thu log từ input trình duyệt thực, không ghi log thủ công; toàn bộ tại `shots/actual-inputs.json`.

Hai lượt hoàn chỉnh keyboard/touch, mỗi lượt 49 event, 4.211 bytes/log, timeline 240.500 ms qua clock tiêm, 49 input trusted; G0 score/replay đều valid=true, quality=1,25. Không chờ bốn phút theo đồng hồ thực hoặc chèn reaction/jitter giả. Sau mỗi lượt cancel/dispose/remount; input sau dispose không tạo event; camera/scene/asset/listener sống đều bằng 0. Probe hold đi qua touch thật cho press/release ở 0/400 và 600/1000 ms trong hai chế độ.

Ảnh đã xem: `musician-pc.png` 1280×720, `musician-portrait.png` 390×844, `musician-landscape.png` 844×390 và `musician-gray-reduced.png`. Không overflow/nút chồng, primary ít nhất 48px, secondary 44px, gap ít nhất 8px; tay trái đảo nút. Trạng thái grayscale vẫn có chữ Chuẩn! và check-disc, reduced motion giữ thông tin thời điểm. Đối chiếu shared HUD và ảnh D5 `ngu_dan_song.png`; D5 không có layout nghệ sĩ, nên là fallback đề xuất, ghi rõ “Bản thử”.

Một phiên đo count của **toàn cảnh placeholder QA** ở T3/T2/T2M/T1/T0: mỗi profile 3 calls/60 tris, 0 texture MiB/particles/lights; gồm player 1, NPC 2, prop 2, boat 0. T0 không có hiệu ứng cần drop; dấu tier0Drop và giới hạn D5 được xuất riêng trong summary. Đây là count cảnh hộp, không chứng nhận world budget, FPS hay hiệu năng GPU. TIER của adapter QA=1; renderer SwiftShader, không phải GPU thật.

Probe port cập nhật actor qua ma trận mesh và camera render thật; ảnh capture có Blob 6.259 bytes, photoId riêng và metadata vẫn elapsed 0 khi clock đã tiến 100 ms trong toBlob. Dispose khôi phục camera. Geometry/SFX/art/bowEye và kit vẫn là placeholder/double có nhãn. Văn xuôi Sổ ở stage photo/guide/fishing được tải nguyên bản, còn các UI đó do phần sau triển khai. Probe port không chứng minh production wiring của những nghề chưa có.

Không thay đổi đường boot/world/render đang tải của game. Theo COMMON, diag/tour/waterbfs so sánh world và full client/server suite thuộc G6f; không chạy launcher GPU/Windows trong G6a. Adapter `releaseBoxHarness` chỉ giúp helper chụp sân thử, không chứng nhận vào game thật, main/phone wiring, G2 authority, G14 thật, G16 hoặc off/on boot.

## Proposal và câu hỏi còn mở

Tất cả giá trị APPROACH §5.10 còn chỉnh được trong proposals: common10/rare1, best period/weather ×2, quality catch bands, +1 bình minh/hoàng hôn, max1 rare, periodHours, weather aliases/wind>=0,6, stimulus 50ms, market bands và null new-fish price. Grade/beat weights và look/beat-map nghệ sĩ cũng mang nhãn proposal. Công thức trọng lượng min+(max-min)*u² và làm tròn gram để phần catch downstream áp dụng, không được diễn giải là số khảo sát hay giá kinh tế.

D5 chỉ có tham chiếu goods_cards, không có bảng giá tiền: marketGoods dùng [0,1], displayOnly=true, currency:null và missingPrice note, không bịa giá đ. D5 có tên part/symptom nhưng không có fault→symptom/order rows: mechanicFaults giữ vocabulary và mappings rỗng có missingMapping; G6d phải ghi rõ tuning đề xuất nếu bổ sung. Props D3/D4/N1 là cổng tiêm, không là asset cần tải. DESIGN còn quyết định diện mạo nghệ sĩ; chủ dự án còn có thể đổi tần suất cá và chính sách bán 12 cá mới. Mặc định hobby legacy tiếp tục.

## Wiring cho I1 và bên tiêu thụ

I1 gắn plugins/mounts qua G6f vào G2 khi v2 bật và hobbyActive=false; cung cấp kit thật, task clock/input, camera/scene/assets/SFX, original Sổ prose, station points và Pages packaging. Clock photo dùng captureToElapsedMs với cùng quan hệ task start đã ghim, lấy capturedAtMs trước encoding. qaPlan có waitForLogCount để chờ handler bất đồng bộ ghi event trước khi shooter tiến clock, không tạo log thay UI. G16a sở hữu sprite hợp nhất cùng sáu gap glyph; G6c vẫn phải gate shotGeometry của G16a. I1 gắn bowEye với G5f loadBowEyeTexture và onCatches với G16; G6a không tạo owner thứ hai. G6f phải kiểm real-kit/real-G2 total limits/boot và catch persistence; payment/XP/cap/group/venue/street-event ownership không chuyển sang plugin.

G6c/d/e chỉ bổ sung mount/plugin/qaPlan của mình rồi gọi shooter hiện tại. Contract mô tả action selectors, lịch UI thật, scene.set/camera.setPose và các hook getPorts/createKitDouble/makePorts/mountWithKit dành cho real-kit smoke. Dừng khi thiếu gate, mismatch ID/hash, tolerance lạ, asset do mình sở hữu bị thiếu hoặc cần sửa file ngoài allowlist; không thêm shim cho owner chưa merge.

## Phạm vi và tự duyệt

Chỉ thêm 47 file được phép và append một mục G6a cuối KNOWLEDGE.md. Không sửa jobs.json/fish.json/life2/hobby/photo4/registry/main/phone/G0/G2/G14/G16, package/lockfile hoặc asset ngoài 29 bản sao chỉ định. `git diff --exit-code "$BASE" -- content/v2/fish.json js/shared/life2.js js/hobby` exit 0 (`legacy-unchanged.diff`). Brand grep toàn repo: 0 hit, 77 allowlist cũ, 0 stale (`brand-final-current.log`). Audit nguyên bản gặp ENOBUFS vì notebook BASE đã 2.228.173 bytes, lớn hơn default maxBuffer 1 MiB; tái hiện bằng cùng git show trên worktree BASE tại `audit-base-buffer.log`. Preload ngoài repo `audit_buffer.mjs` chỉ tăng bộ đệm lên 32 MiB, không sửa auditor/check/nguồn. Raw audit còn nhận nhầm mã palette tre `s.\u0062amboo` của D5; bộ sinh dùng JSON Unicode escape cho ký tự đầu của palette ID, sau parse giữ nguyên toàn bộ dữ liệu. `material-preservation.json` chứng minh deep-equal với đầu ra trước đổi cách serialize và đúng hai nguồn D5; test brandHits trực tiếp đạt. Audit đính kèm kiểm cả brand/emoji/SVG text và EOF append; diff-check, stat/name-status, REQUIRES/Provides được lưu trước và sau commit. `/work/evidence/g6a/self_review.md` là bảng kiểm cuối từng điều kiện cùng lệnh và đường dẫn bằng chứng, gồm xác nhận tree đã commit sạch. Bằng chứng dưới trần 30 MiB.

STATUS: GO

## G6aFU — theo dõi sau gộp (06/11/2026)

Baseline hộp noibo: `0e19ec9d83203e1fbcbbe2dadf65836c6bff2861`; commit mã: `0a82362`. Báo cáo G6a ngày05/11 và kết luận phía trên được giữ làm lịch sử. Bằng chứng mới nằm ở `/work/evidence/g6afu/`, Node24.21.0. Không cài phụ thuộc hoặc push.

| Mục giao việc | Kết quả lượt theo dõi |
|---|---|
| 1. Bỏ Unicode escape, allowlist palette D5 | Hoàn tất. `ci_brand_grep` chỉ miễn đúng literal JSON `"s.bamboo"`, có chú thích nguồn D5. Bare word, prose, casing khác, ID dài hơn và tên thương mại cùng dòng vẫn bị báo. Generator dùng JSON.stringify nguyên văn. |
| 2. Secscan miễn dữ liệu có marker đầu tệp | Chưa triển khai: thiếu executable/ruleset/source secscan trong repo, pack và hộp. `secscan-search.log` chỉ tìm thấy tài liệu lịch sử mô tả cùng giới hạn host. Không thay scanner bằng một bản tự dựng. |
| 3. Nhiệm vụ nghệ thuật trước phát hành | Đã ghi **G6a-ART-FINAL** vào KNOWLEDGE: thay viên nhộng tĩnh bằng tư thế biểu diễn/đàn/đạo cụ theo ngôn ngữ D5, nội dung tự sáng tạo, kiểm reduced motion và bố cục. Art còn mở; D5 chưa có layout nghệ sĩ để coi là thiết kế đã chốt. |
| 4. Xác nhận lại bốn ảnh GPU thật | Chưa đạt: hộp không có `/dev/dri` hoặc NVIDIA; probe qua gpulock nhận SwiftShader và từ chối trước khi tải sân. `hardwareProof=false`,0ảnh. |

Phạm vi mã gồm generator, bộ kiểm brand được giao rõ ở mục1, JSON sinh và test G6a; tài liệu chỉ nối tiếp báo cáo này và append KNOWLEDGE. Không sửa fish.json/life2/hobby, API hoặc `G6_SERVICE_CONTRACT_V1`. Frame/CSS/musician/stage có cùng hash baseline, giữ đủ bốn chỉnh UI đã có. `baseline.json` và `reproducibility.json` chứa hash kiểm chứng.

Đã chạy generator với pack gốc `/work/attach/G6a-in`, hash `SHA256SUMS=6f3f0dc710386d77f3cb5d39cfb0c98352b1bda49c86051a4fe8f223a5c5366e`. Cả32đầu ra được sinh lại hai lần: cùng bytes/hash; lần sinh thứ hai và --check không đổi mtime. jobs_service/fish_river sau parse deep-equal với baseline; chỉ hai literal palette trong jobs_service đổi cách viết. design.js tái sinh giữ hash `b1246959630bca1c0a39e7a2dfed0d40d02b6a3420c569393802962cedb08ff1`, nên không tạo diff cho tệp này hoặc fish_river.json.

| Lệnh/kiểm tra | Baseline | Candidate | Bằng chứng |
|---|---|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g6a_*.test.mjs tests/asset1_brand_grep.test.mjs` | 31/31,0skip | 32/32,0skip | `baseline-tests.tap`, `focused-tests.tap` |
| Test regression mới trước sửa mã | Không áp dụng | exit1 mong đợi; xanh sau sửa | `regression-red.tap`, `focused-tests.tap` |
| `node tools/v2/gen_g6_design.mjs --input /work/attach/G6a-in --check` | exit0 | exit0 | `baseline-generation-check.json`, `generation-check.json` |
| Hai lần sinh + so bytes/hash/mtime | Không áp dụng | 32/32 giống byte | `generation-run{1,2}.json`, `reproducibility.json` |
| `node tools/ci_brand_grep.mjs` | exit1,1hit/77allowed/0stale | Cùng kết quả và log nguyên byte | `baseline-brand.log`, `final-brand.log`, `checks.json` |
| D5/UI3/Pages: `tests/d5_brand.test.mjs tests/ui3_brand.test.mjs tests/pages/rel2_brand_gate.test.mjs` với cùng preload | 21pass/1fail/0skip | 21pass/1fail/0skip | `baseline-brand-regressions.tap`, `brand-regressions.tap` |
| GPU probe qua gpulock | Không áp dụng | exit1, từ chối software | `gpu-review.log`, `gpu/summary.json` |

Lỗi brand CLI có sẵn là `js/gfx/profile.js:4`/iPhone. Lỗi D5 có sẵn là test `all shipped VI/EN keys and text are complete and intact`, báo34key thiếu trong `js/phone/fleet.js`. Với nhóm D5/UI3/Pages, lượt baseline nạp nguyên source ci_brand_grep từ commit baseline tạm thời rồi khôi phục trong finally; các tệp runtime được nhóm test đọc không thay đổi. Counts/tên lỗi giống nhau, log lỗi thô được giữ. Không sửa hai lỗi ngoài G6a. Không chạy lại toàn bộ v2/client/server vì thay đổi nằm ở serialize và raw brand scan.

**Bàn giao secscan host:** nhận diện marker `// SINH TỰ ĐỘNG` ngay đầu tệp trước khi xét các cờ hardcode dữ liệu sinh. Marker nằm ở dòng sau hoặc chỉ xuất hiện trong chuỗi không được miễn; giữ nguyên kiểm cho tệp không marker, không miễn cả thư mục/đuôi tệp. Cần thử lại design.js và một fixture không marker có cùng cờ để chứng minh chỉ dữ liệu sinh được miễn. Ba cờ là thông tin từ giao việc, chưa được đo lại trong hộp.

**Bàn giao ảnh GPU:** driver ngoài repo `gpu-review.mjs` tự nhập gpulock, ghi hash nguồn/renderer, từ chối software/unknown renderer trước chụp và chuẩn bị390×844/1280×720 × day/night. Sau khi mang evidence sang host, đặt `PW_PATH`, `CHROME_PATH` đúng máy rồi chạy từ repo:

```sh
node tools/qa/gpulock.mjs run -- node /path/to/evidence/g6afu/gpu-review.mjs --root . --out /path/to/evidence/g6afu/gpu-host
```

Chỉ gate từ chối software và cú pháp driver đã chạy trong hộp; nhánh chụp phần cứng chưa được thực thi. Cần mở xem đủ4PNG, kiểm khoảng đồng hồ–thước ở phone, khung thước PC, chip dung sai và nút khoá. Driver dùng sân G6 với kit double; ảnh đó cũng chưa thay thế kiểm G14/world thật. Không đo hoặc kết luận hiệu năng.

STATUS: PARTIAL
