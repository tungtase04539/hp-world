# F5 — Kiểm thử kín trong hộp và chuyển bộ DS

Ngày 04/11/2026. Nền được giao: `noibo 3c347219`, nhập thành commit tổng hợp `f35a6700789cab31ebd0a6a9c5eabc1edfd63110`. Không có các object `3df64070`, `74050a34` hoặc nhánh DS trong hộp. Bằng chứng nằm ở `/work/evidence/f5/`; không dùng mạng, không cài gói, không chụp ảnh, không sửa mã game/công cụ/máy chủ.

## Lượt base trước sửa

Chạy nguyên lệnh trước mọi chỉnh sửa trong repo:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/*.test.mjs > /work/evidence/f5/base_full.tap 2>&1
```

Kết quả: **1.539 test; 1.437 pass, 86 fail, 15 skip, 1 TODO; rc=1**. Danh sách mọi dòng `not ok`, tên, file và diagnostic: `base_fail.txt`; phân loại các lỗi thuộc F5 được ghi cuối tệp. Cây làm việc sạch sau base (`base_status.txt`). Các file DS đính kèm chưa nằm trong lượt này; được chạy nguyên bản riêng sau khi sao chép.

Hai tệp `ld_queue_frontage` và `ld_queue_server` đã báo `unhandledRejection` rồi không thoát. Preload tạo `window.location` thiếu `pathname`, trong khi PGlite đọc `window.location.pathname.substring(...)`. Watchdog ngoài repo gửi SIGTERM **chỉ tiến trình con đã báo lỗi này**, sau ít nhất 120 giây không có TAP mới, để runner tiếp tục. Giữ cùng quy tắc cho final; không thay biến môi trường, preload hoặc test ngoài phạm vi. Bằng chứng: `inherited_preload.txt`, `base_watchdog.jsonl`, `final_watchdog.jsonl`, script `watch_full.py`. Các case sau điểm boot bị kẹt trong hai tệp đó chưa được xác nhận.

## 1. A7 — ENV: thiếu lịch sử Git

Base lỗi tại `tests/a7_audio.test.mjs:20`: `git show e5a50f2:js/audio_catalog.js`; cả object chính lẫn fallback đều thiếu. Sao chép nguyên byte ba input từ `3df64070`, kiểm toàn bộ `SHA256SUMS` của input trước khi sửa. Fixture mới có manifest nguồn và ba hash:

| Đường dẫn trong `tests/fixtures/f5_a7_base/` | SHA-256 LF |
| --- | --- |
| `js/audio_catalog.js` | `509b0da186c1804669c10ab1f75704572a449c767bba7433e4224e2bb01067ea` |
| `content/audio/manifest.json` | `e226282df9aa2ec85d60adac3029aa6aa698bc58499cf94392a55ea687a01630` |
| `content/audio/production_approval.json` | `9f1e9cd4f2b53bf6fc6ccbd674ecbe79d89a357bfaa552e819931a93b63e4e0e` |

Test 1 đọc fixture, ghim cả ba hash bằng literal, giữ `renderCatalog`, vòng `sync()` trong thư mục tạm và `deepEqual` voice/music. Bỏ fallback chết. Khi object chính có mặt, so thêm cả ba file với `git show`; thiếu Git/object không phát diagnostic và không bỏ đường kiểm chính. Dùng đúng `split(String.fromCharCode(13)).join('')` trước hash/so sánh. Test 2 trở đi nguyên byte.

```text
BASE:  not ok 221 - A7 serializer is byte-identical to the supplied base package output
FINAL: ok 9 - A7 serializer is byte-identical to the supplied base package output
```

Toàn tệp **11/11 pass**. Phép thử riêng đổi cả ba fixture sang CRLF và đặt PATH không có Git vẫn rc=0; sau đó khôi phục byte input (`a7_crlf_no_git.tap`, `robustness.txt`). Nhánh đối chiếu Git thật không thể chạy vì thiếu object; không giả lập lịch sử host.

## 2. ACT — ENV: thiếu object `74050a34`

Base lỗi tại `tests/act_compact.test.mjs:61`, sau khi toàn bộ kiểm tra số trạng thái đã đạt. Tự trích lại bằng `/['"](life\.[\w.-]+)['"]/g` từ ba file đính kèm và đối chiếu đúng danh sách yêu cầu: **7/7/1 khóa**, kể cả các tiền tố có dấu chấm cuối. Bằng chứng `act_keys_extracted.json`, `input_hashes.txt`.

Chỉ thay vòng đọc Git bằng fixture `f5_act_compact_keys_74050a34.json`; khóa đúng source/regex, đúng ba file, đúng số khóa và không trùng. Giữ nguyên ``assert.ok(source.includes(key), `${file}: lost ${key}`)``, nguồn ghép `life2 + fish_world`, mọi kiểm tra `CHECKINS.length`, `FISH_DAILY_CAP`, `max='45'`, `LAP_POINTS.length`; không sửa `act_compact_copy.json`. Nếu có object thì kiểm thêm danh sách trích từ Git.

```text
BASE:  not ok 251 - activities retain actual state counts and every authored coach key
FINAL: ok 23 - activities retain actual state counts and every authored coach key
```

Toàn tệp **4/4 pass**. Không có finding PRODUCT của ACT1 và không quarantine test này.

## 3. J12b — không tái hiện lỗi trên nền được cấp

Trái giả định đầu vào, test double-run **đã pass trên base**:

```text
BASE:  ok 743 - two generator runs produce byte-identical checked-in outputs
FINAL: ok 179 - two generator runs produce byte-identical checked-in outputs
```

Chạy riêng nguyên tệp: 4/4 pass. Sau đó chạy generator bằng tay hai lần, mỗi lần `diff -u` trả 0 và `cmp` trùng byte; `git checkout -- js/shared/kite_spots.js js/hobby/kite_obst.js` sau từng lần. Node `v24.21.0`, Linux x64, locale `C.UTF-8`; cả hai file LF, không BOM, có LF cuối. Không có khác biệt float, dữ liệu, thứ tự hoặc khoảng trắng để phân loại ENV/PRODUCT. Không tạo bằng chứng đỏ giả, không chuẩn hóa thêm, không skip.

| Đầu ra | Byte | SHA-256 trước = sau cả hai lần |
| --- | ---: | --- |
| `js/shared/kite_spots.js` | 18.744 | `bcf50718968105390fccbc410058ad4f1119ddcc4ed24c60e2c41e56d553c389` |
| `js/hobby/kite_obst.js` | 27.964 | `cf0473806efdfd77c6168329ca0edfaf8453eaeb223adac82381802868b3a09e` |

Chỉ bổ sung lưu buffer gốc và khôi phục trong `finally` ở test double-run. Giữ nguyên `hashes()` CRLF→LF, hai lần chạy thật và `deepEqual`. Phép thử chèn lỗi ghi đè **cả hai** đầu ra rồi ném lỗi cho rc=1 dự kiến; `finally` khôi phục đúng byte trước khi harness dọn dẹp. Đây là phép thử lỗi có chủ ý, không phải lỗi sản phẩm mới. `git status --porcelain js/` rỗng sau chẩn đoán, sau mục tiêu và sau full. Xem `j12b_diag.txt`, `j12b_injected_failure.tap`, `targets_js_status.txt`, `generated_base.sha256`.

## 4. A6 — chuyển dữ liệu nén thành fixture đọc được

Không có lỗi trên base: **8/8 pass → 8/8 pass**. Script một lần `a6_decode.mjs` chạy trước sửa, lưu `a6_decode.txt` và JSON giải nén:

- `sha256(decoded utf8 JSON text)` = `e00dc59338d79e8c9bcdf97a4098a4a15e872cd7eaa32fbbd0b7b9c8dcb58174`.
- `sha256(JSON.stringify(parsed))` cùng giá trị; **1.046** bộ tọa độ.

`tests/fixtures/a6_base_positions.json` có một triple mỗi dòng. Test đọc fixture, thêm hai assertion literal cho hash chuẩn hóa và số phần tử, bỏ import `gunzipSync` hết dùng. Mọi phần còn lại nguyên byte. File đọc được có whitespace khác JSON nén ban đầu; hash được kiểm trên `JSON.stringify(parsed)`, đúng hash JSON giải nén, không phải hash whitespace mới. Kiểm `node -e` độc lập: `fixture_checks.txt`.

## 5. Fonts, brand, phone — đều đạt trong hộp

| Tệp chạy riêng, có register preload | Kết quả base | Xử lý |
| --- | --- | --- |
| `tests/ui3_fonts.test.mjs` | 3/3 pass | Nguyên byte; Git listing, font hash và preload đều đạt. |
| `tests/ui3_brand.test.mjs` | 7/7 pass | Nguyên byte; sharp từ server, asset đã track và rule trang đều đạt. |
| `tests/phone_activities.test.mjs` | 1/1 pass | Nguyên byte; DOM stub và routing đạt. |

`triage.txt` ghi tên từng test; `base_ui3_*.tap`, `base_phone_activities.tap` giữ log. Không có assertion thất bại để ghi finding hay quarantine; không thêm fallback không cần thiết. Nhận định lỗi kế thừa REL1 không tái hiện ở ba tệp này trên snapshot hiện tại.

## 6. Chuyển bộ DS `21e7b5c2`

Giữ nguyên các comment đầu file và thêm dòng nguồn/ngày theo yêu cầu. Bốn file được sao chép nguyên bản rồi chạy riêng với register; không dựa vào object/nhánh host. Bản cuối không sửa game. Các chuỗi dùng để kiểm bộ lọc tên và ký tự biểu tượng được biểu diễn bằng escape Unicode, giữ đúng byte UTF-8 khi giải mã; không thêm tên thương mại hay biểu tượng hiển thị trong test mới. `ds_literal_equivalence.json` và `robustness.txt` kiểm đủ 11 mẫu.

| File | Bản đính kèm chạy trong repo | Bản cuối | Thay đổi kỳ vọng / finding |
| --- | --- | --- | --- |
| `economy.test.mjs` | 15 test, 15 pass | 15 pass, 0 skip | Chỉ dòng nguồn, không đổi assertion. |
| `life2.test.mjs` | 17 test, 14 pass, 3 fail | 17 pass, 0 skip | Ba hợp đồng cũ bên dưới; mọi phép so sánh vẫn chính xác. |
| `quan.test.mjs` | 18 test, 17 pass, 1 skip | 17 pass, 1 skip | Không có fail mới; giữ skip PRODUCT đồng hình Unicode, bổ sung owner. |
| `xiangqi.test.mjs` | 58 test, 57 pass, 1 skip, 0 TODO | 57 pass, 1 skip | Giữ skip PRODUCT thời gian NaN, bổ sung owner. |

Tổng bốn file: **108 test, 106 pass, 2 skip, 0 fail, 0 TODO**. `shared_grid_quant.test.mjs` có sẵn, nguyên byte, thêm 44 pass vào lệnh `tests/ds/*.test.mjs`.

| Kỳ vọng cũ → mới | Bằng chứng hợp đồng chủ ý |
| --- | --- |
| MARKET: tên VI `Chợ Tam Bạc`, EN `Tam Bạc Market` → cả hai `Chợ Sắt`; giữ id và tọa độ, vẫn `deepEqual` toàn object. | `js/shared/life2.js:14`; `KNOWLEDGE.md:387` ghi C2-C thống nhất tên/điểm quán và chợ. |
| FISHING_SPOTS: 6 → **125** id/điểm/thủy vực theo thứ tự; ghim toàn bộ bảng `[id,x,z,river,cx,cz]` ngay trong test. Sáu id cũ giữ đầu danh sách, thêm 119 điểm. Các mảng vẫn `deepEqual`, tính duy nhất và song ngữ vẫn được kiểm. | `js/shared/life2.js:15`, `js/shared/fish_spots.js:3`; `docs/J12a_REPORT.md:400` chốt 125 = 123 core + 1 cityx + 1 far; `KNOWLEDGE.md:2360`/`:2380` ghi sinh bờ, giữ sáu legacy id. |
| `waterDz` ±1 → thuộc tính cũ không còn (`undefined`); giữ `assert.equal`, bổ sung `assert.equal` cho từng `cx` và `cz` đã ghim. | `js/shared/fish_spots.js:3`; `tests/j12a_spots.test.mjs:19` kiểm đích thả trong nước và khoảng cách stand→cast. |
| `kiteWeatherOk`: tại `(13.999,.4,0)`, `(18.001,.4,0)`, `(16,.249999,0)`, `(16,-1,0)`, `(NaN,.4,0)`, `(16,NaN,0)`: **false → true**; giữ mọi `assert.equal` và các kiểm tra mưa/NaN precipitation. | `js/shared/life2.js:35` chỉ còn `precipitation<=.15`; `docs/J12b_REPORT.md:14` và `:61` ghi quyết định cho bay mọi giờ/gió yếu. |

Tọa độ đứng sáu điểm legacy, đều so sánh chính xác:

| Id | `[x,z]` cũ → mới | Dòng nguồn mới |
| --- | --- | --- |
| `tam_bac_ke_1` | `[-450,-52] → [-441.9,-58.8]` | `js/shared/fish_spots.js:3` |
| `tam_bac_ke_2` | `[-600,-13] → [-599.4,-18.7]` | `js/shared/fish_spots.js:4` |
| `tam_bac_ke_3` | `[-900,-47] → [-902,-41.4]` | `js/shared/fish_spots.js:5` |
| `cam_ben_1` | `[300,-1312] → [299.7,-1307.6]` | `js/shared/fish_spots.js:6` |
| `cam_ben_2` | `[600,-1422] → [601.5,-1420.1]` | `js/shared/fish_spots.js:7` |
| `lach_tray_ke_1` | `[-3000,3555] → [-3000,3555]` | `js/shared/fish_spots.js:8` |

Hai finding PRODUCT đã có skip trong nguồn; không thêm quarantine mới, không xóa assertion:

| Test | Bất đồng đã xác nhận lại | Owner trong reason |
| --- | --- | --- |
| `cleanQuanName: homoglyph brands and profanity bypass the filter` | Ba đầu vào đồng hình còn trả chuỗi, trong khi `assert.deepEqual` yêu cầu `[null,null,null]`; chuẩn hóa NFC/NFD ở `js/shared/quan.js:29` không quy về bảng chữ cái gốc. | `owner decision` |
| `play: a non-finite timestamp must not poison a timed clock` | `play(newGame(1000,0),54,45,NaN)` làm `clock[0]`/`at` NaN; hai `assert.ok(Number.isFinite(...))` sai, `expire(n,1000).winner` là null thay vì `'black'`. Nguồn `js/shared/xiangqi.js:47`, `:57`. | `owner decision` |

Reason đều dạng `disagrees with code: <nguyên nhân> — owner: owner decision`. Chi tiết đối chiếu: `ds_product_findings.txt`; log trước chuyển `ds_base_*.tap`, log sau `ds_port.tap`. Lịch sử trong hộp chỉ có snapshot base nên kết luận kỳ vọng cũ dựa trên source và tài liệu đã commit, không bịa git history.

## Số assertion và phạm vi

Đếm số dòng khớp đúng yêu cầu: Items 1–5 dùng `grep -c 'assert'`; DS dùng `grep -c 'assert\.'`. Đây là số dòng, không phải số lần assertion chạy trong vòng lặp.

| Tệp | Base / bản đính kèm | Final |
| --- | ---: | ---: |
| `tests/a7_audio.test.mjs` | 59 | 62 |
| `tests/act_compact.test.mjs` | 19 | 24 |
| `tests/j12b_spots.test.mjs` | 20 | 20 |
| `tests/a6_shopsign_atlas.test.mjs` | 72 | 74 |
| `tests/ui3_fonts.test.mjs` | 28 | 28 |
| `tests/ui3_brand.test.mjs` | 39 | 39 |
| `tests/phone_activities.test.mjs` | 9 | 9 |
| `tests/ds/economy.test.mjs` | 76 | 76 |
| `tests/ds/life2.test.mjs` | 101 | 104 |
| `tests/ds/quan.test.mjs` | 78 | 78 |
| `tests/ds/xiangqi.test.mjs` | 301 | 301 |

`verify_scope.mjs` so byte mọi đoạn phải giữ, ba tệp Item 5, `act_compact_copy.json`, năm file sinh và phần KNOWLEDGE cũ; kiểm toàn bộ path sửa/tạo thuộc allowlist và chỉ file thường. `scope_check.txt`, `fixture_checks.txt` và `generated_base.sha256` giữ kết quả. Các tab Hoạt động, Board host API v1 và hold cá/diều nguyên vẹn vì không có diff mã game.

## Đối chiếu base → final

Lệnh mục tiêu được giao đạt rc=0: **190 test, 188 pass, 0 fail, 2 skip PRODUCT có owner, 0 TODO**. Node 24 mặc định xuất spec, nên lưu lần đúng lệnh trong `final_targets_default.log` và chạy lại cùng tập với `--test-reporter=tap` thành `final_targets.tap`. Hai lượt đều cùng kết quả.

Lệnh full final:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/*.test.mjs tests/ds/*.test.mjs > /work/evidence/f5/final_full.tap 2>&1
```

Lượt full final đầu bị loại khỏi đối chiếu vì race ở watchdog: nó dùng thời gian log đứng của child trước để dừng child kế tiếp quá sớm. Giữ nguyên log trong `final_full_watchdog_race.tap` và `final_watchdog_race.jsonl`. Watchdog đã được sửa để đòi diagnostic của đúng file con và ít nhất 120 giây kể từ khi quan sát lỗi của chính child đó; `final_full.tap` là lượt chạy lại toàn bộ, không ghép hay sửa TAP.

Full final: **1691 test; 1589 pass, 84 fail kế thừa, 17 skip, 1 TODO; rc=1**. Không có pass→fail/mất test: **0**.

| Chuyển trạng thái theo tên | Số test |
| --- | ---: |
| pass → pass | 1437 |
| fail → fail | 84 |
| todo → todo | 1 |
| skip → skip | 15 |
| fail → pass | 2 |
| absent → pass | 150 |
| absent → skip | 2 |

`compare_runs.mjs` ghép **tên test/suite**, không ghép số TAP; bảng đủ từng tên nằm trong `base_vs_final.md`. Fixture được kiểm bằng `node -e`; SHA A7 trùng input/SHA256SUMS, JSON A6 chuẩn hóa trùng JSON giải nén ban đầu. `git status --porcelain js/` rỗng và chỉ path cho phép xuất hiện trong diff/status.

## Lỗi kế thừa ngoài phạm vi F5

84 dòng fail dưới đây đều có trên base; không sửa/skip các test này. Một dòng cha A13 tổng hợp 56 dòng con; bảng giữ cả cha và con để khớp mọi tên TAP.

| Tên test | File:line | Nguyên nhân / assertion | Owner |
| --- | --- | --- | --- |
| all 32 clothing GLBs: budgets, no identity meshes/maps, all clips, five poses and 12 CPU depth orbits | `tests/a12_n2_split.test.mjs:144:1` | ENV: thiếu input/output GLB A12; ENOENT: no such file or directory, open '/work/attach/A12-in/src/assets/n2/anh_trang_bien_male.glb' | A12F / A20 |
| same input gives identical GLB bytes in both tiers and supplied repaints are the texture source | `tests/a12_n2_split.test.mjs:225:1` | ENV: thiếu input/output GLB A12; ENOENT: no such file or directory, open '/work/attach/A12-in/src/assets/N1_Nam.glb' | A12F / A20 |
| pending outfit keeps body/mixer/hold, rapid selection is atomic, and 404 uses old actor | `tests/a12_n2_split.test.mjs:238:1` | ENV: thiếu input/output GLB A12; Cannot read properties of undefined (reading 'traverse') | A12F / A20 |
| invalid outfit leaves the previously visible actor intact | `tests/a12_n2_split.test.mjs:257:1` | ENV: thiếu input/output GLB A12; Cannot read properties of undefined (reading 'traverse') | A12F / A20 |
| both shared body profiles preserve every N1 geometry/skin/clip accessor and adds no second lossy image encode | `tests/a12_n2_split.test.mjs:265:1` | ENV: thiếu input/output GLB A12; ENOENT: no such file or directory, open '/work/attach/A12-in/src/assets/N1_Nam.glb' | A12F / A20 |
| Design repaints encode once; A12F trung_thu changes only forearms and preserves all hem accents | `tests/a12_n2_split.test.mjs:281:1` | ENV: thiếu input/output GLB A12; ENOENT: no such file or directory, open '/work/evidence/out-assets/assets/n2s/hai_dang_male.glb.gz' | A12F / A20 |
| two actors share outfit resources, retain independent bones and release only after the last wearer | `tests/a12_n2_split.test.mjs:307:1` | ENV: thiếu input/output GLB A12; Cannot read properties of undefined (reading 'geometry') | A12F / A20 |
| rig B reserves a resolved outfit before rig A releases during its base await | `tests/a12_n2_split.test.mjs:318:1` | ENV: thiếu input/output GLB A12; Cannot read properties of undefined (reading 'material') | A12F / A20 |
| failed base acquire releases its reservation without disposing the remaining wearer | `tests/a12_n2_split.test.mjs:333:1` | ENV: thiếu input/output GLB A12; Cannot read properties of undefined (reading 'material') | A12F / A20 |
| bare lite keeps legacy body; wearing and removing clothes swaps surfaces on the live rig | `tests/a12_n2_split.test.mjs:347:1` | ENV: thiếu input/output GLB A12; Cannot read properties of undefined (reading 'traverse') | A12F / A20 |
| partial lite publication falls back atomically when its shared body has not arrived | `tests/a12_n2_split.test.mjs:379:1` | ENV: thiếu input/output GLB A12; Expected values to be strictly equal: + actual - expected + "ENOENT: no such file or directory, open '/work/attach/A12-in/src/assets/N1_Nam.glb'" - null | A12F / A20 |
| a reordered garment joint palette binds by name, as required after host gltfpack | `tests/a12_n2_split.test.mjs:386:1` | ENV: thiếu input/output GLB A12; Expected values to be strictly equal: + actual - expected + "ENOENT: no such file or directory, open '/work/attach/A12-in/src/assets/N1_Nam.glb'" - null | A12F / A20 |
| CPU visibility gate detects an accidentally restored covered body | `tests/a12_n2_split.test.mjs:402:1` | ENV: thiếu input/output GLB A12; Cannot read properties of undefined (reading 'traverse') | A12F / A20 |
| the same selected outfit can be retried after a failed attachment | `tests/a12_n2_split.test.mjs:412:1` | ENV: thiếu input/output GLB A12; The input did not match the regular expression /skeleton/. Input: "ENOENT: no such file or directory, open '/work/attach/A12-in/src/assets/N1_Nam.glb'" | A12F / A20 |
| whole worn actor stays below 64 MiB at TIER 2, including retained base buffers and grip textures | `tests/a12_n2_split.test.mjs:420:1` | ENV: thiếu input/output GLB A12; ENOENT: no such file or directory, open '/work/evidence/out-assets/MANIFEST.json' | A12F / A20 |
| assets/art/cde/D_portrait_binh_giao.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 2c62ebc4e5929428a7cb6c0bcf6beb96f2baf894 fatal: git cat-file 2c62ebc4e5929428a7cb6c0bcf6beb96f2baf894: bad file | A13F |
| assets/art/cde/D_portrait_hien_lai.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 31466c19290787a6984f75c8ca5134145d96e26b fatal: git cat-file 31466c19290787a6984f75c8ca5134145d96e26b: bad file | A13F |
| assets/art/cde/D_portrait_loc_ho.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 99369bec8ceaeece968c96d2467fe1203df23fb7 fatal: git cat-file 99369bec8ceaeece968c96d2467fe1203df23fb7: bad file | A13F |
| assets/art/cde/D_portrait_mai_nhac.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 02a6e5f142992020dbaf90dc11b5b92c7fc6af97 fatal: git cat-file 02a6e5f142992020dbaf90dc11b5b92c7fc6af97: bad file | A13F |
| assets/art/cde/D_portrait_man_ga.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 837c4eefae7538aee3bb72541b060539e8fafd2b fatal: git cat-file 837c4eefae7538aee3bb72541b060539e8fafd2b: bad file | A13F |
| assets/art/cde/D_portrait_nghiem_buu.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 1419d450de3c6f65c81e23315db890b851f85f0e fatal: git cat-file 1419d450de3c6f65c81e23315db890b851f85f0e: bad file | A13F |
| assets/art/cde/D_portrait_phuc_anh.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 3cd4a3dd9d80963ce80d20718833f1146199be90 fatal: git cat-file 3cd4a3dd9d80963ce80d20718833f1146199be90: bad file | A13F |
| assets/art/cde/D_portrait_sau_bien3.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 69bd0a84003d224a218e99fc50ea3c79827a2bb1 fatal: git cat-file 69bd0a84003d224a218e99fc50ea3c79827a2bb1: bad file | A13F |
| assets/art/cde/D_portrait_thao_hoa.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob d452499db0e4dbbf7e1dbea24f30eda3fc47d693 fatal: git cat-file d452499db0e4dbbf7e1dbea24f30eda3fc47d693: bad file | A13F |
| assets/art/cde/D_portrait_truc_so.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 73b5f97ddd26f856300fb2ebd67754aeee3e8e46 fatal: git cat-file 73b5f97ddd26f856300fb2ebd67754aeee3e8e46: bad file | A13F |
| assets/art/cde/D_portrait_yen_tra.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob f6b390a17d6430b8a67fa22006cd322e1e2e68d8 fatal: git cat-file f6b390a17d6430b8a67fa22006cd322e1e2e68d8: bad file | A13F |
| assets/brand/ui3-out/entry-female.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 63ee3e7c63a22e3f9c78fa0292180a91d0268301 fatal: git cat-file 63ee3e7c63a22e3f9c78fa0292180a91d0268301: bad file | A13F |
| assets/brand/ui3-out/entry-male.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 19c0be15b11b2146259ef94b5315a566b306ce41 fatal: git cat-file 19c0be15b11b2146259ef94b5315a566b306ce41: bad file | A13F |
| assets/brand/ui3-out/hero-day.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 75f1c30c556434af75f73549d58b09eeb2c45eaf fatal: git cat-file 75f1c30c556434af75f73549d58b09eeb2c45eaf: bad file | A13F |
| assets/brand/ui3-out/hero-night.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob a19f51f9b64958911654d2a681bb572ccb7d0dbe fatal: git cat-file a19f51f9b64958911654d2a681bb572ccb7d0dbe: bad file | A13F |
| assets/brand/ui3-out/wall-day.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 3dea6c351db6dd4f1c1c35c9bb57d9e2ced8dec2 fatal: git cat-file 3dea6c351db6dd4f1c1c35c9bb57d9e2ced8dec2: bad file | A13F |
| assets/brand/ui3-out/wall-night.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 39d620724031219e42c5f5506eec17d578ea7f7a fatal: git cat-file 39d620724031219e42c5f5506eec17d578ea7f7a: bad file | A13F |
| assets/uikit/art/C_map_station-128.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 4546e624e7bd87b9f188ebfea16ec942b67c5242 fatal: git cat-file 4546e624e7bd87b9f188ebfea16ec942b67c5242: bad file | A13F |
| assets/uikit/art/C_map_station-128.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob e2a6bf33bc8d9b8500e240b46660416fd1d98fed fatal: git cat-file e2a6bf33bc8d9b8500e240b46660416fd1d98fed: bad file | A13F |
| assets/uikit/art/C_map_station-256.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob fd19ff1a10a64d8b1397206c52112bcd45311e1a fatal: git cat-file fd19ff1a10a64d8b1397206c52112bcd45311e1a: bad file | A13F |
| assets/uikit/art/C_map_station-256.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 5e97061135b008237e86c57491fecbe83a60e98b fatal: git cat-file 5e97061135b008237e86c57491fecbe83a60e98b: bad file | A13F |
| assets/uikit/art/C_map_station-64.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 98dc0150860a1ddc92945993543857bf929c51ff fatal: git cat-file 98dc0150860a1ddc92945993543857bf929c51ff: bad file | A13F |
| assets/uikit/art/C_map_station-64.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 4892e509ee2376b35180be4a5c582a0c393c89c7 fatal: git cat-file 4892e509ee2376b35180be4a5c582a0c393c89c7: bad file | A13F |
| assets/uikit/art/achievement-128.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob b877341fbe803c2c9e336f5865740399bbf47e60 fatal: git cat-file b877341fbe803c2c9e336f5865740399bbf47e60: bad file | A13F |
| assets/uikit/art/achievement-128.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob da0bf91c76a99d179396451f73de1fec7473e56c fatal: git cat-file da0bf91c76a99d179396451f73de1fec7473e56c: bad file | A13F |
| assets/uikit/art/achievement-256.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 95fcb97868950e0ad416fe7167e3241e9917a5f4 fatal: git cat-file 95fcb97868950e0ad416fe7167e3241e9917a5f4: bad file | A13F |
| assets/uikit/art/achievement-256.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 89cb2b5a7cd3d1538bec26647f39f3ee0ee19242 fatal: git cat-file 89cb2b5a7cd3d1538bec26647f39f3ee0ee19242: bad file | A13F |
| assets/uikit/art/achievement-64.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 340c50c184c893c9d29653d3cc8b8866552db340 fatal: git cat-file 340c50c184c893c9d29653d3cc8b8866552db340: bad file | A13F |
| assets/uikit/art/achievement-64.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 0a5087dd9ef363fc376b7dd4e393cc9d83411a02 fatal: git cat-file 0a5087dd9ef363fc376b7dd4e393cc9d83411a02: bad file | A13F |
| assets/uikit/art/club-flag-128.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob fbfb34581281ed1e5448dd6c574e5537c8782db6 fatal: git cat-file fbfb34581281ed1e5448dd6c574e5537c8782db6: bad file | A13F |
| assets/uikit/art/club-flag-128.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 1ffdce5d9cc0e1c4dda4c5a728a9014f3e70f180 fatal: git cat-file 1ffdce5d9cc0e1c4dda4c5a728a9014f3e70f180: bad file | A13F |
| assets/uikit/art/club-flag-256.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 720d6f854420550e2b9ba7bd8212251523ad1bc7 fatal: git cat-file 720d6f854420550e2b9ba7bd8212251523ad1bc7: bad file | A13F |
| assets/uikit/art/club-flag-256.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob be3a9723f84756e4d4ddfb0d17efea73a27d1a89 fatal: git cat-file be3a9723f84756e4d4ddfb0d17efea73a27d1a89: bad file | A13F |
| assets/uikit/art/club-flag-64.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 5d3379fa8240494cc9f04fdb259104619393dbfb fatal: git cat-file 5d3379fa8240494cc9f04fdb259104619393dbfb: bad file | A13F |
| assets/uikit/art/club-flag-64.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob f70d5730217c9cbfed06b67c52200003c0507ad7 fatal: git cat-file f70d5730217c9cbfed06b67c52200003c0507ad7: bad file | A13F |
| assets/uikit/art/club-frame-128.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob f238bef548b9657e371983e02920d7e63a334a95 fatal: git cat-file f238bef548b9657e371983e02920d7e63a334a95: bad file | A13F |
| assets/uikit/art/club-frame-128.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob c4bd67522923705b844081cdf298c516bcdb2bd8 fatal: git cat-file c4bd67522923705b844081cdf298c516bcdb2bd8: bad file | A13F |
| assets/uikit/art/club-frame-256.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob e168b73b9999b6b7eafa94b22fd36c69482f0a38 fatal: git cat-file e168b73b9999b6b7eafa94b22fd36c69482f0a38: bad file | A13F |
| assets/uikit/art/club-frame-256.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 2eb0412a3e2c3043701d1c04826e7dfa58e5a6bd fatal: git cat-file 2eb0412a3e2c3043701d1c04826e7dfa58e5a6bd: bad file | A13F |
| assets/uikit/art/club-frame-64.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob cb50c33d09c23fa628347ee7b167c5ac60292ce3 fatal: git cat-file cb50c33d09c23fa628347ee7b167c5ac60292ce3: bad file | A13F |
| assets/uikit/art/club-frame-64.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 547b52602c9a5ea821408ef954bf5e3685218428 fatal: git cat-file 547b52602c9a5ea821408ef954bf5e3685218428: bad file | A13F |
| assets/uikit/art/club-shirt-128.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob a14f18d772123c2753621678ded0890a2909e63a fatal: git cat-file a14f18d772123c2753621678ded0890a2909e63a: bad file | A13F |
| assets/uikit/art/club-shirt-128.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob e67637c6dc95ef7bdde7cda71e5642dff422e0b2 fatal: git cat-file e67637c6dc95ef7bdde7cda71e5642dff422e0b2: bad file | A13F |
| assets/uikit/art/club-shirt-256.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 422a7df746140cefac3b29a4ead2bf83d4057f82 fatal: git cat-file 422a7df746140cefac3b29a4ead2bf83d4057f82: bad file | A13F |
| assets/uikit/art/club-shirt-256.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 1730ec7702662d0f6a6952142efa18414a6d1bcc fatal: git cat-file 1730ec7702662d0f6a6952142efa18414a6d1bcc: bad file | A13F |
| assets/uikit/art/club-shirt-64.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob b6c8ad82a8d038af075e600e5c931cb69bf68635 fatal: git cat-file b6c8ad82a8d038af075e600e5c931cb69bf68635: bad file | A13F |
| assets/uikit/art/club-shirt-64.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 2672d86d4ce7e56b48d406fc2d1120c443cd54a7 fatal: git cat-file 2672d86d4ce7e56b48d406fc2d1120c443cd54a7: bad file | A13F |
| assets/uikit/art/map-club-128.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 40aa4465df252c4d185fc121efa1693271b0b901 fatal: git cat-file 40aa4465df252c4d185fc121efa1693271b0b901: bad file | A13F |
| assets/uikit/art/map-club-256.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob ee3a07e5e50b08a432903b184113f43708c109ba fatal: git cat-file ee3a07e5e50b08a432903b184113f43708c109ba: bad file | A13F |
| assets/uikit/art/map-club-64.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob a2b257acf663a8425d3795ee5e697531cdd0a25a fatal: git cat-file a2b257acf663a8425d3795ee5e697531cdd0a25a: bad file | A13F |
| assets/uikit/art/title-badge-128.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 7db47c7e79fe4bf662e62fbd2f2e74f775b4eadb fatal: git cat-file 7db47c7e79fe4bf662e62fbd2f2e74f775b4eadb: bad file | A13F |
| assets/uikit/art/title-badge-128.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob baf0bd19ad7e8485c2242d99a65fa8b3dd8c9ea5 fatal: git cat-file baf0bd19ad7e8485c2242d99a65fa8b3dd8c9ea5: bad file | A13F |
| assets/uikit/art/title-badge-256.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob d695ca0bac2161918c1e42c69dee530c8f2339c2 fatal: git cat-file d695ca0bac2161918c1e42c69dee530c8f2339c2: bad file | A13F |
| assets/uikit/art/title-badge-256.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 5d9d64ffd6c6bf95dce1cd63daccc256e4eea494 fatal: git cat-file 5d9d64ffd6c6bf95dce1cd63daccc256e4eea494: bad file | A13F |
| assets/uikit/art/title-badge-64.png | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 58054095452c68edb681d7639982d0af3a1227eb fatal: git cat-file 58054095452c68edb681d7639982d0af3a1227eb: bad file | A13F |
| assets/uikit/art/title-badge-64.webp | `tests/a13_2d.test.mjs:25:13` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 7e12bbf8863456022d79f33c72b9c297e1410b49 fatal: git cat-file 7e12bbf8863456022d79f33c72b9c297e1410b49: bad file | A13F |
| A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds | `tests/a13_2d.test.mjs:22:1` | ENV: thiếu object ảnh nguồn Git; 56 subtests failed | A13F |
| A13F: desktop and phone each fit 2,400,000 bytes; on-disk total is informational | `tests/a13_2d.test.mjs:38:1` | ENV: thiếu object ảnh nguồn Git; Expected values to be strictly equal: 11 !== 67 | A13F |
| A13: deterministic encodes use pinned originals and reject untrusted source bytes | `tests/a13_2d.test.mjs:72:1` | ENV: thiếu object ảnh nguồn Git; Command failed: git cat-file blob 837c4eefae7538aee3bb72541b060539e8fafd2b fatal: git cat-file 837c4eefae7538aee3bb72541b060539e8fafd2b: bad file | A13F |
| full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times | `tests/a3_n1_shoes.test.mjs:146:3` | ENV: thiếu bộ input thiết kế/full/lite A3; A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance. | A3 |
| full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times | `tests/a3_n1_shoes.test.mjs:146:3` | ENV: thiếu bộ input thiết kế/full/lite A3; A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance. | A3 |
| lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times | `tests/a3_n1_shoes.test.mjs:146:3` | ENV: thiếu bộ input thiết kế/full/lite A3; A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance. | A3 |
| lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times | `tests/a3_n1_shoes.test.mjs:146:3` | ENV: thiếu bộ input thiết kế/full/lite A3; A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance. | A3 |
| tests/j5_fidelity.test.mjs | `tests/j5_fidelity.test.mjs:1:1` | ENV: thiếu audit/facade_fp.json; assertion đầu module: Materialize the committed audit/facade_fp.json in sparse checkouts. | J5 / ASSET1 |
| first page code transfer delta stays under 10 KiB and art references have provenance | `tests/ld_invite.test.mjs:128:1` | ENV: thiếu object HTML 4c29ddead; Command failed: git show 4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481:index.html fatal: path 'index.html' exists on disk, but not in '4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481' | REL2 |
| mandatory content has no frontage requirement, and all leased fronts leave story/jobs/party APIs usable | `tests/ld_queue_frontage.test.mjs:9:1` | ENV: preload thiếu window.location.pathname; PGlite: Cannot read properties of undefined (reading 'substring') | LD-QUEUE |
| disposable capacity 2: burst and two tabs preserve cap, reconnect preserves session and durable balance/progress | `tests/ld_queue_server.test.mjs:7:1` | ENV: preload thiếu window.location.pathname; PGlite: Cannot read properties of undefined (reading 'substring') | LD-QUEUE |
| rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | `tests/preship_fixset.test.mjs:127:1` | ENV: preload thiếu window.location.pathname; PGlite: Cannot read properties of undefined (reading 'substring') | F1 |
| save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | `tests/tour_overlay_policy.test.mjs:5:1` | ENV: launcher ghim đường dẫn trình duyệt Windows không tồn tại. | F-TOUR |

TODO kế thừa, không tính vào fail: `facade texture memory acceptance: actual runtime TIER 2-3 must fit 22 MiB`, `tests/a16a_facade.test.mjs:222`; PRODUCT ngân sách runtime 46,667 MiB > 22 MiB (assertion dòng 240); owner **ASSET1 / REL2 (A16a2)**. Giữ nguyên TODO và assertion.

## Còn mở

- Hai bất đồng PRODUCT của DS cần `owner decision`: quy tắc đồng hình Unicode cho tên và cách xử lý timestamp không hữu hạn của engine cờ cũ. Assertion vẫn ở đúng test đã skip, không đổi mã sản phẩm.
- Những lỗi kế thừa ở bảng trên thuộc các owner tương ứng. Hộp không có asset/input các job cũ, lịch sử host, trình duyệt ở đường dẫn Windows; preload PGlite còn gây boot kẹt ở hai tệp hàng đợi. F5 không xác nhận các case sau chỗ kẹt, không chứng nhận full suite xanh hoặc bản phát hành.
- J12b không tái hiện lỗi trên base hiện tại; chỉ kết luận byte thực đo trùng. Nhánh đối chiếu fixture với Git host chưa thể chạy trong hộp; đường chính và trường hợp CRLF/không Git đã được kiểm.

STATUS: GO
