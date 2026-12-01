NX20 chuyển mười consumer sang nguồn kiểm thử được kiểm trong repo hoặc literal có sẵn; lịch sử chỉ chạy khi khai báo input rõ ràng. Census giảm đúng **11 → 1**, còn NK1. **Chưa đạt nghiệm thu xanh toàn bộ**: hai kiểm tra generator mặc định phát hiện provenance đã stale trên BASE. Không sửa generated data, không thay pin hay nới equality để che lỗi.

BASE dispatch: `5e8351c92869e210536df942db90dcff2db63488`, gốc Git duy nhất trước thay đổi. Packet mô tả noibo `9e3d9735f3efd56f689c813ed0f0176a835cdd14`; lịch sử pre-G5b là `263834c6ac5e6c7350756108f00ecc4c12e32a0d`. Không dùng ref noibo hoặc tìm ancestor cho chế độ mặc định. Các REQUIRES/REQUIRES_NOT trên BASE đạt 9/9; hai Provides version 1/function được kiểm bằng regex và import thực trong test mới.

Bằng chứng tại `/work/evidence/nx20/`. Đã đọc primer, CLAUDE, mục E10 của KNOWLEDGE, báo cáo/helper NX13 và bài học lifecycle NX08/CIFIX8. Không đổi handbook chung; ghi chú tích hợp nằm ở [NX20_KNOWLEDGE_APPEND.md](NX20_KNOWLEDGE_APPEND.md).

| Consumer | Nguồn/hợp đồng mặc định và override | Đối chứng/mutation thực |
| --- | --- | --- |
| `gfx_street_data` | Ba JSON XD3 gốc; giữ nguyên raw/semantic pin, 67 items, counts và validate. `XD3_INPUT` chỉ tới thư mục chứa ba JSON. | Default + override hợp lệ đạt; thiếu/hỏng/version/override sai đều lỗi; đổi source SHA hoặc part reference bị consumer từ chối. |
| `gfx_xb8a_shaderpin` | Giữ mọi pin building/terrain/core và candidate assertions. Chỉ `XB8A_PRE_BASE` yêu cầu so lịch sử; bỏ dò đường dẫn ngầm. | Shader GLSL đổi hệ số fade bị pin bắt; pin JSON thiếu/hỏng và lịch sử sai đều lỗi trong hai strict mode. Không cấp archive pre-XB8a thật nên phần lịch sử này chưa đo. |
| `nx08/bootstrap` | Output mặc định ở temp riêng, hoặc nhánh con của `NX08_OUT`. `NX08_SESSION` là input sống; kiểm file, real Playwright/bridge, owner/deadline, CDP loopback và health trước reuse. | Stub child/metadata/fetch kiểm đồng thời một owner, reuse không kill owner ngoài, idempotent stop, env restore, thiếu/hỏng/session hết hạn/owner/bridge/CDP sai; không browser trong negative tests. Selector dùng đúng một owner thật. |
| `g15d_transit` | Chỉ thay cách viết regex thành `[0-9]{2}:[0-9]{2}`; không có input ngoài. Mọi bus/ferry/17-versus-9/route03 assertions giữ nguyên. | So ngôn ngữ regex cũ/mới trên 10.000 cặp chữ số và chuỗi biên, gồm newline; không tự siết range giờ/phút. |
| `g2d_host` | Chỉ bỏ absolute path trong comment; literal `{valid:true,quality:1.25,flags:[],verifiedMinutes:4}` và evaluate assertion giữ nguyên. | Evaluator gốc đạt; literal quality bị đổi thành 1.24 làm chính consumer lỗi. Không chế ra input hoặc missing-input case. |
| `g4b_data` | 18 nguồn gốc thay self-reconstruction; `G4B_INPUT` là strict override. Giữ 30 foods/plating/stations/anchors/glyph assertions. | Projection độc lập từ nguồn và 18 hash đạt; dish/anchor đổi bị bắt; thiếu/hỏng/version/override sai đều lỗi. Actual generator `--check` còn FAIL do hai hash provenance cũ. |
| `g5a_data` | 25 nguồn + SHA256SUMS gốc; bỏ attachment skip. `HPW_G5A_ATTACH` kiểm nguồn đầy đủ, không fallback. | Source/map/layout/road/door provenance đạt; layout đổi bị bắt; generator kiểm đúng output vừa tái tạo rồi từ chối output thêm byte, không ghi đè. Actual committed output `--check` còn FAIL do hai hash nguồn cũ. |
| `g5b_integration` | Snapshot contract được cấp từ pre-G5b; deep-equal toàn bộ constants/templates/hooks/transforms/geometry attributes/rides. Chỉ `G5B_BASE` hoặc `G5B_BASE_REF` bật two-source compare và bound ≤14 dòng. | Default full equality đạt; callback tạo tên mesh khác hoặc constant thay đổi bị snapshot bắt. Source archive thật đạt cả equality old/fixture/current và bound; bad path/ref lỗi ở cả strict mode. Không commit source tree. |
| `g5d_acceptance` | Hai SVG gốc luôn kiểm SHA/viewBox/element count; pure-source và G0 named modifier-port giữ nguyên. `G5D_INPUT` override nguồn; `G5D_HISTORY_BASE` opt-in dispatch root. | Default + valid override đạt; SVG thay viewBox bị từ chối; thiếu/hỏng/version/override/history sai đều lỗi; so toàn bộ 11 tệp dispatch root đạt khi opt-in. |
| `g7_rules` | D3 furniture/layout originals luôn kiểm đủ 166 IDs/parts/flags/tris/price/cells; `G7_D3_DATA` strict override. Bỏ early return. Các rule khác nguyên byte. | Default + valid override đạt; part đổi trong committed table bị exact-source comparison bắt; thiếu/hỏng/version/override sai đều lỗi. |

Helper [nx20_inputs.mjs](../tests/helpers/nx20_inputs.mjs) không đọc host khi import. `resolveNx20Inputs(group,{override})` trả `{dir,dispose}`; default giải nén raw bytes đã kiểm vào temp sở hữu riêng, `dispose()` lặp lại được. Override được kiểm member và không bị xoá khi dispose; override lỗi không fallback. Lỗi nêu group/member, input/owner/hint. Manifest thiếu/hỏng/sai version cũng fail khi không strict. History kiểm explicit opt-in trước khi dùng env_gate; `envSkip` trả false trong strict không thể kích hoạt lịch sử chưa yêu cầu. Các current assertions không skip.

MANIFEST của packet được kiểm RAW trước mọi extraction. Cả 51 source members và 36 historical members khớp hash/size; từ chối absolute/traversal/backslash/drive/link/special/duplicate trước khi ghi regular bytes vào thư mục temp mới. Chỉ giải nén hai source archives; không đọc/giải nén evidence archive. Kế hoạch G5a trong packet chỉ là provenance được generator hash, không thực thi hoặc coi là task. Xem `verify_inputs.py`, `input_verification.json`, `requires-base.json`.

Fixture gồm 52 gzip thường, tổng RAW **9,665,321 B**, gzip **949,732 B**, manifest **39,963 B**. [manifest.json](../tests/fixtures/nx20/manifest.json) ghi từng origin/member/derivation/raw SHA/size, gzip SHA/size, text-LF SHA và semantic JSON SHA khi thích hợp. Hash text đổi CRLF→LF trước khi băm; raw hash giữ nguyên byte. Semantic hash dùng `JSON.stringify(JSON.parse(LF-text))`; không coi nó là raw checksum. Digest nhóm dưới đây là SHA256 của các dòng `member + space + rawSha256`, nối LF theo thứ tự manifest, không LF cuối.

| Nhóm | Members | RAW B | Gzip B | Digest danh sách raw SHA256 |
| --- | ---: | ---: | ---: | --- |
| xd3 | 3 | 142,924 | 24,106 | `e69b6589326b23be2974ed3d4af464a4ec80e9350afcb290ff95a5a256c1feae` |
| g4b | 18 | 205,534 | 35,481 | `d77e8c503e05e5ddab3fb8ef956e053f4106cbe722a71f75f115a6d939f52bd9` |
| g5a | 26 | 886,188 | 219,005 | `e7fcac231087ecaa147c6bb28cd287359a6e02817abee251ee59f65e97865739` |
| g5d | 2 | 21,996 | 2,874 | `2173226d7ddc2e8362947325afc40caac18e0f89503df2e7f9a5e65bb3ede2b8` |
| g7 | 2 | 537,979 | 41,480 | `9a1c1c562ac1e623702d307cf57f982b4c2dfda9b23fbe4ab67b0a0d51d89d9f` |
| g5b | 1 | 7,870,700 | 626,786 | `2eaa769d0e8b5db3c323912176657a77d0f3f2fcda23a8a23370470537f08b89` |

SHA256 manifest fixture: `c09d7833f759640e32ec4c409492efb1ada16565014c3842ffbc3f76d5f9b1bc`. SHA256 packet MANIFEST: `18a9186aafcd74721ca0374687179dcca921d3c2115a5f46bc9cdd2b16e898a2`. Hash và size từng tệp cũng được lưu riêng ở `fixture_inventory.json`.

Legacy gzip giữ nguyên SHA `ad8dd0ac02ee7806e888d22c157a6695338a3a198cf6600b610557b295c71b92`; RAW `f89169bd12ab0995d07660e72ad07fa2250f2c29a2c46bc190d0aaded89e9066`. Bỏ đúng LF cuối của serialization đã cấp cho SHA `f0c46f0e938460068105d0d89a6774c1b0b1dc618877f5fd18b3ac4235b9ac4b`, khớp FACTS. Tái chạy chính snapshot() của harness BASE đã kiểm hash trên cả source archive pre-G5b và current cho parsed deep-equality đầy đủ, 5 frames/35 ride events; serialization theo thứ tự field của harness có SHA `6dd0ee7d46559d30f50816ec158a47ec8657a8085d6512ca2f39bc1cd44031ea` ở cả hai cây. Không dùng khác biệt thứ tự key/format số làm tolerance cho equality. Xem `legacy-reproduction.json`, hai `legacy-*.json.gz` và `g5b-explicit-history.tap`.

Lượt red đầu tiên của regression chưa thu được assertion vì Node test context/reporter con; `regression-base-red.tap` không được tính làm bằng chứng. Đã sửa reporter, xoá NODE_TEST_CONTEXT của child và overlay test cuối lên checkout BASE bất biến. `regression-final-overlay-base-red.tap` exit 1 đúng assertion “ten NX20 input contracts must close”, lấy actual missing array của E10 thật. Không sao chép scanner, không dùng helper thiếu làm red proof. `regression-final-green.tap` đạt **26/26**, 0 fail/skip/TODO. Các overlay đọc/module trong test đều ở temp, dọn trong finally, chạy consumer/generator/snapshot thật; không sửa source runtime hoặc fixture repo để làm negative.

Lệnh acceptance yêu cầu được chạy đúng danh sách, serial với loader, thêm reporter TAP để lưu bằng chứng; outer timeout 300s. `acceptance-default-command.json` và `acceptance-strict-command.json` ghi argv/CWD/exit. Cả hai: **87 tests, 85 pass, 2 fail, 0 skip/TODO, exit 1**. Không có historical env trong hai lượt này. Test cuối sau thay đổi nhỏ ở diagnostics/env-stub cũng được chạy lại riêng: **26/26**, 0 skip. Các case thiếu/hỏng/version và explicit override/history sai đều chứng minh status 1 và diagnostic trong hai mode, không chấp nhận timeout/process crash làm negative proof.

Hai lỗi cùng tên đã chạy trên BASE với đúng byte nguồn đã kiểm, không dùng kết quả suite mặc định cũ làm bằng chứng xanh:

- `G4b generator: two checks preserve bytes and mtimes; source reproduction is exact`: `OUTDATED content/v2/jobs_food_look.json`. 18 source hashes và toàn bộ body sinh từ originals khớp; food-glyphs SVG cũng byte-equal. Chỉ `source.roomSourceHash` và `source.dishSpriteHash` phản ánh nguồn runtime đã đổi sau lần sinh output.
- `G5a regression: generator --check verifies the actual generated owner G5 table without writing`: `stale content/v2/jobs_transport.json`. 25 input hashes/map/layout/door/road đều khớp. Chỉ `provenance.sources` cho `content/v2/places.json` và `js/shared/constants.js` lệch; mọi field còn lại khớp.

`base-original-inputs.tap` là 6 pass/2 fail, không skip, cùng hai tên/input như hai lượt mới. `generator-drift.json` ghi các expected/actual hash. Đây là lỗi provenance có sẵn được mặc định mới phơi bày; BASE mặc định cũ có self-reconstruction/attachment skip nên không được diễn giải rằng nó vốn đỏ trong môi trường thiếu attachment. Hai default failures này chặn GO. Cần owner được phép tái sinh/review generated outputs từ nguồn hiện tại và rerun cả hai acceptance modes; package NX20 không được sửa content/assets/tools nên giữ nguyên failure.

E10 được chạy với timeout 90s trước và sau, stage toàn bộ tệp mới trước lượt cuối. `census-base.tap`: 11 misses; `census-final.tap`: đúng `tests/npc5/nk1b.test.mjs: host path`, vẫn exit 1. Đúng mười đường dẫn NX20 biến mất, không thêm miss. Regression nhận actual list từ structured events của chính assertion E10, không bản scanner riêng. NK1 giữ quyền sở hữu mục còn lại; riêng lỗi NK1 không chặn GO của NX20 và không được dùng để nhận tổng census đã đóng.

Selector preview timeout 90s xác nhận `full === false`; không chạy full fallback hoặc full suite. Lượt run có timeout 7200s, qua một startSharedSession wrapper, kế thừa NX08_SESSION/PW_PATH rồi dừng chính owner đó trong finally:

```text
TEST_SELECT_INFO base=5e8351c92869e210536df942db90dcff2db63488 changed=65 selected=56/1228 full=no graph_ms=1140 parsed=3631 reparsed=0
TEST_SELECT pass=556 fail=3 files=56 ms=469334 skip=15
```

Ba failed files: E10, G4b data, G5a data. Đối chiếu BASE theo đúng tên/input ở `failure-comparison.json`; không có failed file khác. 15 skip thuộc các consumer ngoài acceptance NX20; không coi là chứng minh input đã có. Lượt selector xét 65 changed files trước khi thêm hai tài liệu; preview cuối kiểm lại cả tài liệu. `selector-command.json`/`selector-preview*.json`/`selector-lines.txt` giữ argv, plan và các dòng chính xác.

History tách biệt: `g5b-explicit-history.tap` **5/5**, `g5d-explicit-history.tap` **18/18**, cùng exit 0 và 0 skip. Invalid XB8A_PRE_BASE, G5B_BASE/G5B_BASE_REF, G5D_HISTORY_BASE đều exit 1 ở strict 0/1. Không có archive pre-XB8a thật để chứng nhận lịch sử đó; default pins đầy đủ vẫn đạt.

Selector browser có đúng **1 native-start**, native Chromium exit 0, không native launch bị bridge từ chối, caller disconnect giữ owner sống. Controller game-shot cần SIGKILL sau grace period 10s trong cleanup sẵn có của session.mjs; đã ghi session-stop.json và không còn Chromium. Xem `browser-summary.json`, owner/client logs và `selector-owner-stopped.txt`. Đây là browser kiểm chức năng fixture UI; không đo FPS/GPU hoặc chạy world/scene diag.

Brand/scope/contract audit và tự kiểm cuối ghi ở `self_review.md`, `final-audit.json`, `brand-compare.json`. Không sửa scanner/allowlist, NX13, runtime js/css/content/assets/server, shared session/bridge/pipe/register, package/dependency, handbook hoặc pin shader. G2d/G15d khác đúng comment/regex; các rule G7 khác nguyên byte; Activities/chess Board host v1/fishing–kite hold không đổi. Không npm/pip install, sub-agent, push, deploy, amend hoặc viết lại lịch sử.

Brand scan cuối `timeout 120s node tools/ci_brand_grep.mjs --json` và BASE đều exit 0, 0 hits; JSON trùng nhau. Quét riêng mọi tệp text thay đổi cũng 0 hits, không thêm exception. Preview cuối: `TEST_SELECT_INFO base=5e8351c92869e210536df942db90dcff2db63488 changed=67 selected=56/1228 full=no graph_ms=980 parsed=3631 reparsed=3`. Audit phạm vi đạt 67 tệp hợp lệ, 17 kiểm tra bảo toàn assertion/loader và 10 REQUIRES/Provides hiện tại. Self-review còn kiểm lỗi tạo temp được helper gắn tên group/member; targeted Provides chạy lại cả strict 0/1 đạt.

Tự phê bình: bộ acceptance tổng chưa xanh; integrity negatives chứng minh loader từ chối input hỏng, còn các mutations trên projection/runtime chứng minh consumer thực sự đọc dữ liệu. Những negative khác hình học quá lớn ban đầu cho failure không hữu ích đã bị loại khỏi bằng chứng đạt, thay bằng callback trả tên mesh khác và reporter giới hạn phần in lỗi; equality snapshot vẫn đầy đủ. Chỉ red replay đúng assertion và các lượt cuối thành công được dùng làm chứng cứ. Kết quả không chứng nhận scene/render/performance hoặc đóng mục NK1.

STATUS: PARTIAL: cần owner xử lý provenance stale trong generated output G4b/G5a và chạy lại acceptance default/strict; không nới các check.

## Fix round — NX20F (2026-11-09)

Đã tái sinh `content/v2/jobs_food_look.json` và `content/v2/jobs_transport.json` bằng generator hiện tại, offline, từ raw inputs được `resolveNx20Inputs('g4b')` / `resolveNx20Inputs('g5a')` xác minh. CLI chạy chế độ ghi (không `--check`): G4b dùng `--input <verified-input> --out <evidence-output>`, G5a dùng `--input <verified-input> --out-root <evidence-output>`. Chỉ sao chép hai JSON đã kiểm vào repo; SVG G4b sinh ra byte-equal với asset hiện tại và không được ghi vào repo.

Diff được kiểm bằng Git, so cấu trúc JSON và so toàn bộ byte: chỉ bốn SHA-256 đổi, gồm `source.roomSourceHash`, `source.dishSpriteHash` và `provenance.sources` của `content/v2/places.json`, `js/shared/constants.js`. Mọi byte ngoài bốn giá trị này giữ nguyên; không đổi gameplay, test/fixture, generator hay runtime. Activities “Đời sống phố / Câu cá & diều / Bàn cờ”, chess Board host API v1 và fishing/kite split giữ nguyên.

Hai test dữ liệu trên snapshot hộp `1b8a875b7de143c263de156d6ebb449ce45bbdc8` tái hiện đúng hai lỗi đã báo (**7 pass / 2 fail**); sau tái sinh đạt **9/9**. Nghiệm thu NX20 đạt **87/87 ở cả `HP_TEST_STRICT=0` và `=1`**, mỗi lượt 0 fail/cancelled/skip/TODO, exit 0:

```sh
for strict in 0 1; do
  HP_TEST_STRICT="$strict" node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap \
    tests/gfx_street_data.test.mjs tests/gfx_xb8a_shaderpin.test.mjs \
    tests/v2/g15d_transit.test.mjs tests/v2/g2d_host.test.mjs \
    tests/v2/g4b_data.test.mjs tests/v2/g5a_data.test.mjs \
    tests/v2/g5b_integration.test.mjs tests/v2/g5d_acceptance.test.mjs \
    tests/v2/g7_rules.test.mjs tests/nx20_hermetic_inputs.test.mjs
done
```

Bằng chứng riêng tại `/work/evidence/nx20f/`: `provenance-diff.json`, `content-provenance.patch`, generator command JSON, TAP và command/count JSON của baseline, targeted và hai lượt acceptance. `jobs/NX20.md` không có trong snapshot/attachment được cấp; danh sách nghiệm thu được đối chiếu từ chín consumer trong báo cáo NX20 và regression NX20, khớp 87 tests. Selector chọn 443/1228 tệp (`full=no`); hộp không có `node_modules/` hoặc `server/node_modules/`, không cài phụ thuộc. Kết quả 87/87 trên đây là nghiệm thu NX20, không phải toàn bộ suite dự án.

Kiểm tra bàn giao đầy đủ đã chạy sau commit: `TEST_SELECT pass=2163 fail=579 files=443 ms=1164516 skip=12`. `accept_check` exit 1, phân loại 189 tệp lỗi cả trên base và báo `tests/v2/g6f_contract.test.mjs` là lỗi mới. Điều tra xác nhận lỗi quy thuộc: hai tệp server `jobs4_service_core`/`jobs4_service_flag` nhập test G6f, hook DB thiếu `@electric-sql/pglite` làm cả test nhập lỗi `hookFailed`. Cùng hai importer chạy trên checkout base bất biến tái hiện chính ba tên G6f/cùng lỗi thiếu PGlite; chạy riêng G6f bằng runner selector ba lượt đều 3/3. Xem `g6f-importers.log`, `g6f-base-importers.tap`, `g6f-selector-isolated.json`, `accept-check.json`. Không sửa checker/test hoặc cài phụ thuộc để che lỗi. Lượt kiểm metadata `accept_check --no-tests` trước đó không thay thế kết quả kiểm đầy đủ và không đủ để kết luận GO.

Box round 1 tiếp tục trả `ACCEPT_FAIL tests_failed` cho `tests/v2/g6f_contract.test.mjs`, với 2163 pass / 579 fail / 12 skip qua 443 tệp; bản đầy đủ ở `/work/evidence/accept/round1.txt`. Theo chỉ dẫn phản hồi, hạ trạng thái thành PARTIAL vì nghiệm thu tổng chưa xanh. Thiếu PGlite không thể khắc phục trong hộp không có phụ thuộc, cấm cài gói; 189 tệp `tests_preexisting` giữ nguyên. Hai JSON vẫn chỉ đổi bốn hash provenance; kết quả acceptance NX20 87/87 ở cả strict=0/1 được giữ làm bằng chứng riêng, không dùng để tuyên bố toàn bộ kiểm tra đã đạt.

STATUS: PARTIAL — accept_check còn báo tests_failed tại tests/v2/g6f_contract.test.mjs do hook server thiếu @electric-sql/pglite; đã tái hiện qua cùng importer trên base. NX20 strict=0/1 đều 87/87.
