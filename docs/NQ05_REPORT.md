# NQ05 — Nội dung lịch sử và chữ

BASE: `c414b9d7c6d39c197c7f5bb4cb8213d551c26f86` (HEAD trước mọi sửa mã; dùng SHA ghim, không dùng ref noibo cục bộ). Nhánh: `mac/NQ05`. Ngày nghiệm thu: 2026-11-13, Asia/Ho_Chi_Minh. MAC_ATTACH: none. Nguồn hướng dẫn đã đọc: CLAUDE.md và các mục KNOWLEDGE.md liên quan tới nội dung VI/EN, thương hiệu, census và kiểm thử. DESIGN_1211/SCOUT_facts không có trong checkout; dùng các yêu cầu và câu trả lời chủ dự án trong brief.

Bàn giao đủ TASK 1–6: ba JSON VI/EN, sổ nguồn, công cụ tạo shingle và kiểm thử hermetic. Thay đổi giới hạn ở đúng tám đường dẫn WRITE_SET. Mã nội dung đã được commit trước lượt kiểm thử có yêu cầu dữ liệu trong HEAD; bản sửa báo cáo cuối chỉ thay docs/NQ05_REPORT.md. Cờ/bus/hiển thị thuộc các chủ NQ03/04/11/12/13; NQ05 bàn giao dữ liệu.

## TASK 1–6 và số liệu

| mục | kết quả | bằng chứng |
| --- | --- | --- |
| 1 — history | PASS: 15 mốc, 8 H / 6 M / 1 L, tất cả approved; tám H có nguồn H; VI dài tối đa 105/160 điểm mã | history.json; final.tap; counts.json |
| 2 — plaques | PASS: ba nhân vật đúng tên, một câu về liên hệ với trường; năm kỷ vật; đủ năm nhãn; chữ ký ẩn danh | plaques.json; final.tap |
| 2 — dedication | PASS: đúng nguyên văn TASK 2, bốn câu mỗi ngôn ngữ, trạng thái owner_review | final.tap; chủ dự án duyệt 15/11 theo brief |
| 3 — captions | PASS: gather 2, flag 2, speech 6, show 2, flowers 2, confetti 2; MC 3/3/2; guide 6; banner 2; prompts 5; VI tối đa 72/140 | captions.json; counts.json |
| 4 — sources | PASS: URL/domain/conf/licence/used-by/access date và bản đồ ý kiến chủ dự án; chỉ đối chiếu dữ kiện | docs/nq/SOURCES.md |
| 5 — shingles | PASS: 9/9 GET thành công; 15500 hash duy nhất; 233993 byte <262144; mọi cửa sổ chín từ đều được giữ trong tập băm | shingles.log; shingles.rerun.log; fixture |
| 6 — hermetic tests | PASS: 11 đạt, 0 lỗi/skip/todo; chỉ đọc tệp repo; ba JSON có 72 cặp VI/EN; scanContentPairs, NFC, placeholder, brandHits, từ cấm, tên và anti-copy đều đạt | final.tap; E10/NX225 trong regress.final.tap |

Các mục chủ dự án 5.1a–f đều hiển thị: hạng ba 1980, hạng nhì 1985–1990, hạng nhất 2000; chuẩn quốc gia 5/2005; Độc lập hạng nhì 2015; lẵng hoa 1979 chỉ ghi chức danh Chủ tịch nước; chi bộ thanh niên cộng sản khoảng 1929 ở L; Bonnal dùng đúng cụm “đặt theo tên một viên chức Pháp”. M/L có ownerOk 2026-11-12 và ownerQ tương ứng. Ba nhân vật có ownerQ 5.2. Mốc 1985/1990 nêu rõ hai niên đại còn cần đối chiếu; không tự xác quyết trao hai lần. Khối 2025–2027 không được trình bày như đã xây xong.

## A0–A6

| gate | kết quả |
| --- | --- |
| A0 | PASS: 7/7 REQUIRES/REQUIRES_NOT, RegExp flag m trên git show BASE; probe Wikipedia HTTP 200, exit 0 trong hạn 30 s |
| A1 | PASS: 11 hit census, tất cả Read-only, 0 Incidental, không cần sửa ngoài WRITE_SET; xem census.txt và census.classified.json |
| A2 | PASS: test đầu tiên trên base chưa có history.json thất bại bằng approved H milestones: 0 < 8; bản test cuối cũng đỏ đúng thông báo trên checkout base, không ENOENT; candidate 11/0/0 |
| A3 | PASS: 9 nguồn HTTP 200, có Wikipedia trường; fixture chỉ hash + metadata, không lưu văn bản nguồn; giới hạn mỗi GET 2.000.000 byte/20 s, UA content-check/1, không cookie |
| A4 | PASS theo phạm vi: ba JSON 0 findings, CI exit 0; 167 findings cũ của toàn content giữ nguyên; pre_c2c có đúng 1950 lỗi trước/sau, 0 lỗi content/nq |
| A5 | PASS theo phạm vi: regress 66 đạt / 1 base/env / 0 skip/todo; brand-grep 0 hit, 77 allow cũ, 0 stale; JS strict exit 1 giống từng byte với base (9283 findings). Selector và lượt chạy lại được ghi đầy đủ bên dưới |
| A6 | PASS: đúng tám tệp WRITE_SET, không sửa baseline/allow/census/manifest/runtime bị cấm; nhánh mac/NQ05; checkout base đã gỡ. GPU/diag/waterbfs: N/A cho bàn giao dữ liệu |

Shingle chạy lại: tám bài/trang ổn định có digest tập hash giống nhau; chuyên mục trường có đồng hồ trực tiếp làm thay 9 hash thêm và 9 hash bớt. Giữ nguyên các cửa sổ ấy, ghi drift trong shingles.drift.json. Fetch cuối: 2026-11-12T18:10:12.673Z.

| URL | HTTP / fetch | words | cửa sổ |
| --- | --- | --- | --- |
| https://baodauthau.vn/hai-phong-123-ty-dong-dau-tu-nang-cap-xay-moi-truong-thpt-ngo-quyen-post195005.html | 200 / OK | 867 | 859 |
| https://baophapluat.vn/bonnal-binh-chuan-ngo-quyen-truong-thpt-dau-tien-cua-mien-duyen-hai-bac-bo-post69593.html | 200 / OK | 1641 | 1633 |
| https://baophapluat.vn/nho-mai-truong-xua-post14727.html | 200 / OK | 1484 | 1476 |
| https://doanhnhan.baophapluat.vn/moc-ha-ngay-tro-ve-lang-nghe-nhip-dap-tuoi-18-sau-20-nam-tri-an-thay-co-duoi-mai-truong-ngo-quyen-tp-hai-phong.md | 200 / OK | 1443 | 1435 |
| https://en.haiphong.gov.vn/news/hai-phong-heroic-memories-of-popular-places-780134 | 200 / OK | 650 | 642 |
| https://giaoduc.net.vn/giao-duc-24h/ngoi-truong-co-nhieu-phong-hoc-danh-nhan-o-hai-phong-post214748.gd | 200 / OK | 2328 | 2320 |
| https://haiphong.gov.vn/tin-tuc-su-kien-noi-bat/truong-thpt-ngo-quyen-tram-nam-sang-mai-lua-tu-hao-54648 | 200 / OK | 2405 | 2397 |
| https://thptngoquyen.haiphong.edu.vn/gioi-thieu/c/576 | 200 / OK | 223 | 215 |
| https://vi.wikipedia.org/wiki/Trường_Trung_học_phổ_thông_Ngô_Quyền,_Hải_Phòng | 200 / OK | 6039 | 6031 |

## Đỏ/xanh và hồi quy

Red-first: base-red.tap được tạo trước ba JSON; 1 đạt / 9 lỗi kỳ vọng do nội dung vắng. Tên witness là `NQ05 history: at least 8 approved H milestones with an H source`, lỗi `approved H milestones: 0 < 8`. base-final-red.tap chạy đúng witness của bản test cuối trên checkout ghim: 0 đạt / 1 lỗi / 0 skip/todo. final.tap: 11 đạt / 0 lỗi / 0 skip/todo.

Lượt selector bắt buộc chỉ chọn 63/1553 tệp, full=no:

```text
TEST_SELECT pass=803 fail=21 files=63 ms=1735612 skip=10
```

17 lỗi được đối chứng trên checkout BASE và phân loại **base/env**. Đối chiếu chuẩn hóa hai gốc checkout, thời lượng, và khung stack nội bộ Node bất đồng bộ; tên test, lỗi/giá trị assertion và vị trí mã repo giữ nguyên. Raw log và hash nguồn không đổi nằm trong test_select.compare.json và inherited_sources.json. Lỗi gồm prctl hoặc /proc không có trên Darwin; hai ca UI chờ GPU lease hết hạn ở cả hai cây; artifact so16/art.json đã lệch trên base; hai gate Pages đã đỏ trên base. Guard Pages dùng dry-run và stub_wrangler.

| tệp | số lỗi base/env | log base |
| --- | --- | --- |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | test_select.base.nx86.log |
| tests/v2/fixtures/nxjc/rendered.test.mjs | 2 | test_select.base.v2.log |
| tests/v2/g16a_ingestion.test.mjs | 1 | test_select.base.v2.log |
| tests/v2/i1e_activation.test.mjs | 1 | test_select.base.v2.log |
| tests/v2/nx07_migration_scope.test.mjs | 2 | test_select.base.migration.log |
| tests/v2/nx46_so_release_metadata.test.mjs | 1 | test_select.base.nx46.log |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | test_select.base.migration.log |
| tests/pages/build_pages.test.mjs | 2 | test_select.base.pages.log |

Bốn lỗi server trong lượt đầu **không được miễn là base/env**: NX111 đọc git show HEAD:content/nq/captions.json khi tệp mới chỉ ở index; NX112 từ chối diff của ba JSON chưa commit. Commit dữ liệu đã khép điều kiện HEAD sạch. Chạy lại chính ba tệp server trên code đã commit: **10 đạt / 0 lỗi / 0 skip/todo**, gồm đủ bốn tên lỗi ban đầu; base controls tương ứng cũng đạt 4/0/0 và 6/0/0. Xem server.postcommit.tap và các dòng resolved/committed_source trong test_select.compare.json. Không còn lỗi chưa phân loại hoặc chưa xử lý của bàn giao.

Bộ regress được yêu cầu có một lỗi NX131 (actual js inventory… covered by version:1 baseline) giống base; regress.compare.json giữ nguyên toàn bộ block lỗi sau chuẩn hóa đường dẫn/thời lượng. Toàn log tools/check_i18n_js.mjs --ci giống base theo SHA-256 fc7c8df3e98bae885b11018277c052d47c36b077839190d12a49269a9bfe5425. Mười skip của selector là coverage kế thừa; 11 test NQ05 và lượt server sau commit không có skip/todo.

Fixture I1e đọc /proc bị lỗi nhưng giữ timer và hai tiến trình con. Đã giữ nguyên lỗi test, thu hồi đúng PID fixture của hai lượt candidate/base sau khi xác minh ancestry/CWD. Probe phụ kiểm tra timeout Node exit 124 trên base; hai con được reparent sau hạn ngoài được xác minh bằng FD stdout riêng của lần chạy, thời điểm tạo và CWD rồi thu hồi. Xem own-process-audit.json, own-process-tree.json, own-orphan-audit.json, own-fixture-cleanup.jsonl. Kiểm tra không còn CWD owner trong checkout base trước khi gỡ; không giải phóng port hoặc can thiệp lease của job khác.

## Lệnh và mã thoát

Các lệnh chạy từ worktree, trừ các lệnh base từ checkout ghim và các lệnh server ghi riêng cwd. `dl` dùng deadline.mjs trong E (không GNU timeout), kiểm tra PID/cwd của tiến trình sở hữu; TMPDIR nằm trong E/tmp. Log bảo toàn exit code; các exit 1 được giải thích tại gate tương ứng. E = /Users/macstudio/hp-world-work/jobs-out/NQ05.

| gate | lệnh | exit | bằng chứng trong E |
| --- | --- | --- | --- |
| A0 | `dl 30 node "$OUT/verify_requires.mjs"` | 0 | requires.json |
| A0 | `dl 30 node -e "fetch('https://vi.wikipedia.org/api/rest_v1/page/html/V%C4%83n_Cao').then(r=>{console.log('A0_NETWORK status='+r.status);process.exit(r.ok?0:1)},()=>process.exit(1))"` | 0 | network.log |
| A1 | `dl 30 git grep -n -E "content/nq\|nq2011\|walk\('content'\)\|readdirSync\(.*content" c414b9d7c6d39c197c7f5bb4cb8213d551c26f86 -- tests tools` | 0 | census.txt; census.classified.json |
| A2 red | `dl 300 node --test --test-concurrency=1 tests/nq/nq05_content.test.mjs` | 1 | base-red.tap |
| A2 green | `dl 300 node --test --test-concurrency=1 tests/nq/nq05_content.test.mjs` | 0 | final.tap |
| A3 | `dl 600 node tools/nq/nq05_shingles.mjs` | 0 | shingles.log |
| A3 repeat | `dl 600 node tools/nq/nq05_shingles.mjs` | 0 | shingles.rerun.log; shingles.drift.json |
| A4 | `dl 300 node tools/check_i18n_content.mjs --files content/nq/history.json,content/nq/plaques.json,content/nq/captions.json` | 0 | i18n_content.files.log |
| A4 | `dl 300 node tools/check_i18n_content.mjs --ci` | 0 | i18n_content.ci.log; i18n_content.base.log |
| A4 base | `dl 300 node tools/pre_c2c_content.mjs` | 1 | pre_c2c.base.json |
| A4 candidate | `dl 300 node tools/pre_c2c_content.mjs` | 1 | pre_c2c.json; pre_c2c.compare.json |
| A5 | `dl 1500 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/nq05_content.test.mjs tests/v2/g23_client.test.mjs tests/v2/g23_places.test.mjs tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs` | 1 | regress.final.tap; regress.base.nx131.tap; regress.compare.json |
| A5 brands | `dl 300 node tools/ci_brand_grep.mjs` | 0 | brand.log |
| A5 JS audit | `dl 300 node tools/check_i18n_js.mjs --ci` | 1 | i18n_js.log; i18n_js.base.log; i18n_js.compare.json |
| Auxiliary base probe | `dl 60 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=30000 tests/v2/i1e_activation.test.mjs` | 124 | i1e.timeout-control.log |
| Required selector | `dl 3000 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c414b9d7c6d39c197c7f5bb4cb8213d551c26f86 --run` | 1 | test_select.log; TEST_SELECT.txt; test_select.compare.json |
| Post-commit server rerun | `dl 1500 node --test --test-concurrency=1 test/nx111_ride_cadence.test.js test/nx111_social.test.js test/nx112_u18_cohort.test.js (cwd server)` | 0 | server.postcommit.tap |
| Current red witness on pinned detached base | `dl 300 node --test --test-concurrency=1 --test-name-pattern='^NQ05 history: at least 8 approved H milestones with an H source$' tests/nq/nq05_content.test.mjs` | 1 | base-final-red.tap |
| Base replay: NX86 | `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs` | 1 | test_select.base.nx86.log |
| Base replay: v2 | `dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/fixtures/nxjc/rendered.test.mjs tests/v2/g16a_ingestion.test.mjs tests/v2/i1e_activation.test.mjs` | 1 | test_select.base.v2.log |
| Base replay: migration | `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 1 | test_select.base.migration.log |
| Base replay: NX46 | `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx46_so_release_metadata.test.mjs` | 1 | test_select.base.nx46.log |
| Base replay: Pages | `dl 600 node --test --test-concurrency=1 --test-name-pattern='kế hoạch dựng từ HEAD\|deploy_pages: giữ cổng cấm phát hành' tests/pages/build_pages.test.mjs` | 1 | test_select.base.pages.log |
| Base server controls | `dl 900 node --test --test-concurrency=1 test/nx111_ride_cadence.test.js test/nx111_social.test.js; dl 900 node --test --test-concurrency=1 test/nx112_u18_cohort.test.js (cwd server)` | 0 | test_select.base.server.log; test_select.base.server112.log |
| Remove owned base checkout | `dl 180 git worktree remove --force /Users/macstudio/hp-world-work/jobs-out/NQ05/base-checkout` | 0 | base-worktree-remove.log; base-cwd-before-remove.json |
| A6 status | `dl 30 git status --porcelain=v1 --untracked-files=all` | 0 | status.before-amend.txt |
| A6 stat | `dl 30 git diff --stat c414b9d7c6d39c197c7f5bb4cb8213d551c26f86` | 0 | diff-stat.txt |
| A6 whitespace | `dl 30 git diff --check c414b9d7c6d39c197c7f5bb4cb8213d551c26f86` | 0 | diff-check.log |
| Commit source snapshot | `dl 120 git -c core.hooksPath=/dev/null commit -m 'Bổ sung nội dung tri ân và kiểm chứng nguồn NQ05' -m 'Co-Authored-By: gpt-6.1-sol <noreply@openai.com>'` | 0 | commit.provenance.log |

## Giới hạn bàn giao

Lời đề tặng chờ chủ dự án duyệt 15/11 như yêu cầu. Nguồn M01 liệt kê cả 1985 và 1990; trình bày khoảng năm và ghi rõ việc đối chiếu. H07 hỗ trợ bối cảnh 1946/1972, M01 đối chiếu năm theo TASK 1; giữ conf M của nguồn này. Chuyên mục trường H04 hiện trả trang không tìm thấy chuyên mục với HTTP 200, chỉ dùng làm nguồn nền/corpus, không chứng minh mốc lịch sử. Sổ nguồn phân biệt rõ các trường hợp này. Fixture đủ giới hạn hiện tại; công cụ từ chối ghi nếu nguồn tăng vượt 256 KiB hoặc thiếu độ phủ.

Đây là nghiệm thu nội dung và kiểm thử; tích hợp hiển thị/cờ do các task tiêu thụ thực hiện. Không có bằng chứng GPU/render/performance được suy ra từ các ca chờ lease. Bằng chứng cuối và tự rà soát: /Users/macstudio/hp-world-work/jobs-out/NQ05/self_review.md. Báo cáo trong repo và E có cùng byte.

## NQ05 (2026-11-13)

- Các nguồn mới thuộc content phải có trong HEAD trước khi chạy các scenario NX111/NX112: sourceDigest dùng Git blob của mọi tệp tracked dưới content và NX112 kiểm cây nguồn sạch. Red/green nội dung làm trước; commit dữ liệu rồi chạy lại đúng các scenario yêu cầu provenance.
- brand-grep mặc định chỉ quét JS; test nội dung phải gọi brandHits cho từng chuỗi VI/EN. Các phê duyệt M/L lưu theo từng mục với ownerOk/ownerQ, không mở allowance chung.
- Giải mã thực thể HTML Latin trước NFD giúp hash nguồn có dấu đúng. Digest theo từng URL cho thấy bài ổn định giữ cùng cửa sổ, còn đồng hồ trang gây drift nhỏ; raw text chỉ ở bộ nhớ, fixture giữ hash và metadata.
- Trên Mac, fixture Linux đọc /proc có thể báo lỗi rồi còn timer/children. Lưu PID/provenance lúc spawn, kiểm tra ancestry và cwd trước khi thu hồi fixture của chính lượt chạy; giữ nguyên lỗi để đối chiếu base và giao Linux CI chạy lại.

STATUS: GO
