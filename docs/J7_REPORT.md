# J7 — sửa test client sau UI3

Bốn lỗi UI3 được giao đã sửa trong test/fixture. Suite client giảm **15 → 9 lỗi**, net giữ **5 → 5**; hợp hai danh sách giảm **20 → 14**, là tập con thực sự của base, không có lỗi mới. Nhóm test đích đạt **21/22** khi dùng suite import. Chưa thể nghiệm thu tất cả file đích xanh: test gzip của `ld_invite` cần một commit lịch sử không có trong hộp. Assertion này được giữ nguyên, không skip và không thay bằng số liệu suy đoán.

## Mốc và cách kiểm

- Task cung cấp snapshot `tonghop 3df64070`; Git trong hộp bắt đầu ở commit gốc `121fdcf12bd40077b5976e8f7cfae3c48d33709d` (`base`), working tree sạch. Hai object `3df64070` và mốc gzip `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481` không nằm trong lịch sử local; chứng cứ `base-environment.json`.
- Bắt đầu 31/10/2026 09:31 UTC. Mọi lệnh base hoàn tất trước thay đổi repo đầu tiên. Node `v24.21.0`, concurrency 1 cho hai suite; không cài gói, không mạng, không GPU/perf acceptance. File `base-results.json` và `after-results.json` ghi từng lệnh, exit code, thời điểm và SHA-256 TAP.
- Lệnh nguyên văn của task đã chạy và lưu dưới `initial-spec/`; Node 24 mặc định dùng reporter spec. Một lượt chuyển TAP qua `NODE_OPTIONS` gây bốn lỗi runner con nightfix nhận trùng reporter; toàn bộ lượt đó được giữ riêng ở `tap-env-attempt/`, không dùng làm baseline chuẩn. Baseline chuẩn và lượt sau sửa chỉ thêm `--test-reporter=tap` trên CLI cha, không truyền reporter qua biến môi trường. Lượt spec đầu còn có lỗi ngưỡng thời gian roadprobe 173,2 ms > 150 ms; các lượt TAP chuẩn base/sau sửa đều qua. Không dùng biến động này để kết luận hoặc tối ưu hiệu năng.
- Bằng chứng ở `/work/evidence/j7/`; TAP được lưu ngay khi từng lệnh xong rồi gzip. `run_checks.py`, `summarize.py`, `remaining-proof.json`, manifest source và script mutation được giữ để tái kiểm.

```sh
for f in en_polish ld_invite audio_review npc_talk_runtime wave7_atlas; do
  node --test-reporter=tap --test tests/$f.test.mjs
done
node --test-reporter=tap --import ./tests/net/register.mjs --test --test-concurrency=1 tests/en_polish.test.mjs tests/ld_invite.test.mjs tests/audio_review.test.mjs tests/npc_talk_runtime.test.mjs tests/wave7_atlas.test.mjs
node --test-reporter=tap --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
node --test-reporter=tap --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs
```

## Kết quả trước/sau

Cột số là **pass / fail / skip**. Không có test bị cancel. Số test tăng vì có thêm kiểm tra collector và canvas; atlas trên base khi import chết ngay lúc nạp module nên chỉ được đếm là một test file lỗi.

| Lệnh/nhóm | Base | Sau sửa |
|---|---:|---:|
| `en_polish` | 3 / 1 / 0 | 4 / 0 / 0 |
| `ld_invite` | 1 / 3 / 0 | 4 / 1 / 0 |
| `audio_review` | 5 / 1 / 0 | 6 / 0 / 0 |
| `npc_talk_runtime` | 1 / 1 / 0 | 2 / 0 / 0 |
| `wave7_atlas` | 4 / 0 / 0 | 5 / 0 / 0 |
| `import-targets` | 10 / 7 / 0 | 21 / 1 / 0 |
| `suite-client` | 725 / 15 / 2 | 736 / 9 / 2 |
| `suite-net` | 521 / 5 / 2 | 521 / 5 / 2 |

Client: 742 → 747 test, 725 → 736 pass. Net: 528 test, 521 pass ở cả hai lượt. Các skip có sẵn giữ nguyên. Năm file đích và fixture chung không có skip; bốn file test đích xanh hoàn toàn, `ld_invite` còn đúng một lỗi lịch sử như base.

## Bốn defect

### 1. Nhãn EN của app nhiệm vụ

UI3 bỏ `Active tasks · your progress`; test cũ tìm literal không còn hiển thị. Sau khi đọc `js/phone/quests.js` và `js/i18n.js`, test khóa nhãn dictionary `Quests`, ba tab `City tour` / `Daily` / `Optional`, dòng tiến độ `Today · Complete ` và cặp dịch `Passport · discovered landmarks`. Kiểm cặp `tr(vi,en)` mạnh hơn chỉ tìm literal EN. Kiểm Contacts/Call history/Directions/Missed call, tên địa danh và đồng bộ dictionary vẫn giữ. Standalone 3/4 → 4/4; case cũ trượt nay qua trong import và full suite.

### 2. Thu ref ảnh và nhánh PUBLIC_SOLO

Regex cũ đọc cả `.src="assets/brand/ui3-out/hero-"+...` trong script. Collector mới bỏ script/style/comment rồi chỉ đọc thuộc tính `src`, `srcset`, `content` của `img`/`source`/`meta`; nhận cả dấu nháy đơn, srcset có descriptor, và bỏ đuôi `-`. Test collector có mẫu âm cho script chứa thẻ giả, style, comment, `data-src` và fragment. Mọi `out.assets` từ `docs/brand/ui3-out-art.json` vẫn được thêm, gồm cả hai hero thực.

**Base thu 9 ref**, trong đó một ref giả; vòng hash chỉ đi hết hai file trước khi lỗi ENOENT. **Sau sửa kiểm đủ 8 ref thật**, đúng `9 − 1`, không mất ref thật nào (`refs-comparison.json`). Mỗi file vẫn được đọc, so byte count và SHA-256; thêm cổng số ref tối thiểu 8 và bắt buộc có entry provenance. Bỏ đường tắt fullbleed chỉ kiểm tên/docs/non-empty để ảnh không còn được qua mà thiếu hash. Ledger UI3-out hiện chỉ ghi hash; đối với sáu entry đó, phép so byte count vẫn dùng `stat` như base, không được mô tả thành một mốc byte độc lập. Hai entry OG/mark dùng byte count của ledger; SHA-256 của cả tám lấy từ ledger đã có.

| Ref thật đã đọc và hash | Byte |
|---|---:|
| `assets/brand/og.jpg` | 258,832 |
| `assets/brand/mark-128.webp` | 20,362 |
| `assets/brand/ui3-out/hero-day.webp` | 375,968 |
| `assets/brand/ui3-out/hero-night.webp` | 276,964 |
| `assets/brand/ui3-out/wall-day.webp` | 260,930 |
| `assets/brand/ui3-out/wall-night.webp` | 97,228 |
| `assets/brand/ui3-out/entry-male.webp` | 8,512 |
| `assets/brand/ui3-out/entry-female.webp` | 8,934 |

Nhánh solo nay được tách theo khối `if (PUBLIC_SOLO)` và thực thi trong VM cho cả false/true. Cả VI/EN phải nằm trong chính khối; selector phải là `[data-brand="statusPage"]`; status ẩn đúng ở solo, còn các nhãn `serverPending` đổi thành `Độc lập` / `Solo` và giữ giá trị online khi false. Những hook legal/age/login/boot và cấm eager net import vẫn giữ nguyên.

Hai case UI3 cũ trượt đã qua; standalone 1 pass/3 fail → 4 pass/1 fail, với một case collector mới. Case còn trượt là `first page code transfer delta stays under 10 KiB and art references have provenance`: `git show 4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481:index.html` thất bại trên cả base và sau sửa. Không tìm thấy fixture kích thước gzip đã xác minh trong docs, không đổi mốc, không nới 10 KiB và không bỏ assertion. Phần provenance sau lệnh Git trong case này vẫn chưa tới được; kiểm byte/hash riêng phía trên đã chạy đủ cả tám file.

### 3. DOM giả và audio test 4

Hai fixture thiếu `append`, nên `showLine` chết trước các kiểm hành vi. Nay `append`/`prepend` thực sự lưu `childNodes`; `children` chỉ gồm phần tử, đọc text ghép chữ con, gán text xoá con cũ. Test NPC giữ nguyên social/story/EN/voice-index/action/onEnd và thêm kiểm `1/2 → 2/2`, một dãy chấm mỗi lần, trạng thái `is-current`/`is-done` đúng sau advance.

`audio_review` vẫn giữ **test thứ 4** và mọi assertion cũ. Dấu hoàn tất từng nhóm, assertion cuối và `t.after` làm thiếu nhóm hoặc return sớm thành lỗi. Bốn dòng `J7 group executed` có trong TAP standalone, import và full suite:

| Nhóm đã thực thi | Assertion hành vi |
|---|---|
| Esc close | `closeTopModal()` trả true; đóng thoại; nhả dialogue ducking; dừng speech; không gọi onEnd. |
| forced room/home close | Giữ hai assertion hook `adopt(adapter)` và nhánh `releaseKeys` trong interior; chạy hàm đóng chung, xác nhận thoại/speech/ducking đã tắt và onEnd vẫn 0. Đây là kiểm hook và hàm đóng, không phải chạy cả cảnh nội thất. |
| mic ducking kept | Đóng thoại khi mic giữ ducking vẫn duck; chỉ hết sau nhả nguồn mic. |
| skip completion | Advance sau khi hủy không hoàn thành; hội thoại mới hoàn tất bình thường đúng một lần, không lặp callback khi advance/close thêm. |

Standalone audio 5/6 → 6/6, NPC 1/2 → 2/2; cả hai xanh dưới suite import. Mutation trong bộ nhớ bỏ đúng một `audio.setDucking(false, 'dialogue')` của `closeDialogue` (được `closeTopModal` gọi): **exit 1**, `ERR_ASSERTION`, thông báo `Esc releases dialogue ducking`, expected false / actual true. Control trước và sau đều exit 0, đủ 4 nhóm. `mutation-results.json` lưu cùng SHA-256 `js/ui.js` trước/sau; file sản phẩm không bị sửa. Mutation riêng chèn return sau nhóm Esc cũng exit 1 với `all four dialogue assertion groups must execute`, chứng minh after-hook bắt thoát sớm (`mutation-early-return.json`).

### 4. Canvas 2D giả

Proxy cũ trả no-op cho `getImageData`, khiến `textMask` đọc `.data` của undefined khi có `document` từ register. Nay `getImageData(x,y,w,h)` và `createImageData(w,h)` trả `{data: Uint8ClampedArray(w*h*4), width:w, height:h}`, bộ đệm mới toàn 0 mỗi lần. Các lệnh vẽ vẫn no-op; đây là hợp đồng dữ liệu, không giả lập raster/font thật.

Thêm test kích thước 3×2, 2×5, 4×3, offset không ảnh hưởng kích thước, kiểu typed array, zero fill và độc lập bộ nhớ giữa các lần đọc/tạo. Bốn test atlas cũ về alias/số ô, SIGN_EXT/M_SIGN, OPEN_BOX, độ chói giữ nguyên. Standalone dựng atlas trước khi import fixture, tiếp tục phủ nhánh không DOM; suite import phủ `textMask` với canvas. Standalone 4/4 → 5/5; khi import, từ lỗi module → 5/5. **Không cần guard và không sửa `js/facade_atlas.js`**. Hợp đồng fake-DOM/fake-canvas được ghi vào `KNOWLEDGE.md` cùng commit sửa register.

## Danh sách assertion thay đổi (cũ → mới)

Không thêm skip/only, catch nuốt lỗi hoặc giảm ngưỡng. Những assertion không liệt kê là giữ nguyên.

| File / assertion cũ | Thay thế hoặc bổ sung |
|---|---|
| en_polish: literal `Active tasks · your progress` | Bốn cặp `tr(vi,en)` cho City tour, Daily, Optional, Today · Complete. |
| en_polish: literal `Passport · discovered landmarks` | Giữ cùng EN và bắt đúng cặp `tr('Hộ chiếu · địa danh đã khám phá', ...)`. |
| en_polish: chưa khóa nhãn dictionary | Thêm `dictionaries.en.quests === 'Quests'`. |
| ld_invite: chưa kiểm collector độc lập / số lượng ref | Thêm deepEqual chính xác bốn ref mẫu; các mẫu script/style/comment/data-src/fragment phải vắng mặt; thêm `refs.size >= 8`. |
| ld_invite: fallback `assert.match(path, fullbleed...)`, `assert.match(D7b.md, fullbleed...)`, `assert.ok(bytes.length > 0)` | Cả ba được thay bằng bắt buộc entry provenance, rồi áp dụng byte equality và SHA-256 equality cho mọi ref. Không còn nhánh bỏ kiểm hash. |
| ld_invite: regex bắt Object.assign VI ngay đầu PUBLIC_SOLO | Bắt buộc có khối solo, giữ kiểm Object.assign VI trong khối; cho phép dòng ẩn status đứng trước. |
| ld_invite: Object.assign EN tìm ở toàn brand | Phải có Object.assign EN trong chính khối solo. |
| ld_invite: chưa kiểm hành vi status/copy theo mode | Thêm selector equality, `statusPage.hidden === PUBLIC_SOLO`, VI/EN `serverPending` đúng cho cả false và true khi thực thi khối. |
| audio test 4: ducking false sau Esc | Giữ nguyên expected/actual, chỉ thêm thông báo `Esc releases dialogue ducking` để mutation xác định đúng lỗi. |
| audio test 4: hai regex hook interior ở cuối | Chuyển nguyên vẹn vào nhóm forced room/home; không bỏ assertion. |
| audio test 4: chưa có lượt đóng cưỡng bức riêng không mic | Thêm speaking true trước đóng; sau đóng: open false, ducking false, speaking false, ended 0. |
| audio test 4: chưa chống silent early return | Thêm deepEqual danh sách bốn nhóm ở cuối và trong `t.after`, độc lập với đường return trong thân test. |
| audio test 4: chỉ kiểm normal completion ended 1 | Giữ assertion cũ; thêm ended 0 khi advance sau skip, ended 1 khi advance/close thêm sau completion. |
| npc_talk_runtime: chưa kiểm tiến độ UI3 | Thêm ba assertion lúc mở (text 1/2, một dãy chấm, current/blank) và ba sau advance (2/2, vẫn một dãy, done/current); mọi assertion story/voice/action cũ giữ. |
| wave7_atlas: chưa kiểm hợp đồng image data | Thêm width, height, Uint8ClampedArray, length, zero-fill cho ba ảnh (15 assertion) và ba assertion độc lập bộ đệm; bốn test atlas cũ không đổi. |
| tests/net/register.mjs | Không có assertion cũ bị sửa; chỉ bổ sung hai phương thức canvas và hàm tạo image data. |

## Mọi lỗi suite còn lại và bằng chứng trên base

`suite-client-comparison.json` xác nhận 9 lỗi sau là tập con thực sự của 15 lỗi base; sáu lỗi biến mất đúng là EN, hai case invitation, audio test 4, NPC dialogue và file atlas chết lúc import. Net giữ cùng năm tên lỗi. `remaining-proof.json` đối chiếu từng tên, vị trí, lỗi gốc và dòng TAP của tất cả **14** lỗi; hợp hai suite là tập con thực sự **20 → 14**.

### suite-client

| Test còn trượt | File | Lý do | Dòng TAP base → sau sửa |
|---|---|---|---|
| activities retain actual state counts and every authored coach key | `tests/act_compact.test.mjs:49:1` | Thiếu Git object `74050a34`. | 22 → 22 |
| first page code transfer delta stays under 10 KiB and art references have provenance | `tests/ld_invite.test.mjs:105:1` | Thiếu commit `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481` dùng làm mốc gzip. | 1970 → 1743 |
| tests/ld_queue_frontage.test.mjs | `tests/ld_queue_frontage.test.mjs:1:1` | Import thất bại vì thiếu package `ws` từ server/test/core_util.mjs. | 2206 → 1979 |
| tests/ld_queue_server.test.mjs | `tests/ld_queue_server.test.mjs:1:1` | Import thất bại vì thiếu package `ws` từ server/test/core_util.mjs. | 2235 → 2008 |
| rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | `tests/preship_fixset.test.mjs:117:1` | Thiếu `@electric-sql/pglite`. | 3518 → 3280 |
| rollback executes recovery in order when cleanup succeeds (all production calls stubbed) | `tests/preship_fixset.test.mjs:133:43` | Không chạy được `powershell.exe`: status null, kỳ vọng 0. | 3539 → 3301 |
| rollback executes recovery in order when cleanup fails (all production calls stubbed) | `tests/preship_fixset.test.mjs:133:43` | Không chạy được `powershell.exe`: status null, kỳ vọng 0. | 3565 → 3327 |
| save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | `tests/tour_overlay_policy.test.mjs:5:1` | Test ghim đường dẫn Chrome Windows không có trong hộp Linux. | 4051 → 3813 |
| tests/ui3_brand.test.mjs | `tests/ui3_brand.test.mjs:1:1` | Import thất bại vì thiếu `sharp`. | 4311 → 4073 |

Hai cột dòng tra trong `/work/evidence/j7/base-suite-client.tap.gz` và `after-suite-client.tap.gz` sau giải nén gzip. Từng tên và lỗi gốc có trong `remaining-proof.json`.

### suite-net

| Test còn trượt | File | Lý do | Dòng TAP base → sau sửa |
|---|---|---|---|
| all sixteen N2 full assets split below Pages limit; actor parser receives reassembled bytes, lite loads whole | `tests/net/economy_review.test.mjs:82:1` | Thiếu Git tree asset pin `f61725749d67c352b62bc02e674064be9f69eaac`. | 621 → 621 |
| shipped N1 normals stay bit-identical; cover owns only position, with no stale tangent | `tests/net/helmet_relb_regression.test.mjs:8:1` | Thiếu blob `assets/N1_Nam.glb` tại pin `6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae`. | 1048 → 1048 |
| shipped actor spawn timing sample (owned geometry, 30 fresh clones) | `tests/net/helmet_relb_regression.test.mjs:58:1` | Thiếu cùng blob N1 ở pin trên; không có số đo hiệu năng hợp lệ. | 1090 → 1090 |
| local motorcycle passenger root is seat minus .86 and N1 uses the ride hip offset | `tests/net/helmet_remote_relb.test.mjs:11:1` | Assertion có sẵn trên base: `root 0`; giữ nguyên ngoài phạm vi J7. | 1115 → 1115 |
| manifest and favicon reference exact approved F3 branded derivatives | `tests/net/icons.test.mjs:107:1` | Thiếu `sharp`. | 1218 → 1218 |

Hai cột dòng tra trong `/work/evidence/j7/base-suite-net.tap.gz` và `after-suite-net.tap.gz` sau giải nén gzip. Từng tên và lỗi gốc có trong `remaining-proof.json`.


## Commit, phạm vi và điều kiện còn thiếu

1. `7c2d8f3` — `test: cập nhật nhãn nhiệm vụ tiếng Anh theo UI3`.
2. `af10338` — `test: sửa kiểm chứng ảnh và chế độ độc lập UI3`.
3. `3ae4fd1` — `test: khôi phục kiểm tra hội thoại và giảm âm UI3`.
4. Commit chứa báo cáo này — `test: hoàn thiện canvas giả cho bộ kiểm tra client`; chứa register, test atlas, KNOWLEDGE và báo cáo.

Cả bốn commit kết thúc bằng `Co-Authored-By: gpt-6-astra <noreply@openai.com>`. Hoàn tất trước mốc checkpoint 90 phút; đã có ba commit trung gian và tiến độ ghi dần trong evidence. Chỉ sửa sáu file test/fixture được phép, `KNOWLEDGE.md`, `docs/J7_REPORT.md`; không sửa JS/CSS sản phẩm, server, mapdata, hook hay asset. Không sub-agent, push hoặc deploy. `after-source-manifest.json` ghim mã đã chạy và `final-audit.json` kiểm lại sau commit; hash ui/facade bằng base. TAP nén và bằng chứng nằm dưới trần 50 MB.

Yêu cầu 1, 3, 4, 5 và đối chiếu lỗi của yêu cầu 6 có bằng chứng đầy đủ. Yêu cầu 2 chưa đạt do riêng test gzip trong ld_invite: cần cung cấp lịch sử gốc `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481` (hoặc fixture gzip có nguồn xác minh từ đúng commit này), rồi chạy lại ma trận. Không thể chứng nhận GO bằng cách lấy snapshot hiện tại thay mốc hoặc bỏ phép so 10 KiB.

STATUS: NO-GO: ld_invite còn lỗi thiếu commit lịch sử 4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481; chưa đạt tất cả test đích xanh.

## Kiểm lại trên máy chủ (rev/J7, 31/10/2026)

NO-GO ở trên là do hộp không có lịch sử git (thiếu commit `4c29ddea`), không phải lỗi của thay đổi. Chạy lại trong container
`hp-box:1 --network none` trên bản sao có đủ lịch sử: ld_invite 5/5, cả 5 file đích đạt khi chạy riêng, `--import ./tests/net/register.mjs`
22/22; lỗi bộ client còn lại là tập con nghiêm ngặt của gốc (19 → 13). Thêm cổng riêng cho ref lấy từ `index.html` (đủ 4 ref thật:
og.jpg, mark-128.webp, hero-day, hero-night) trước khi gộp `ui3-out-art.json`.

STATUS: GO (kiểm lại trên bản sao có lịch sử gốc)
