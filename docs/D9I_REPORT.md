# D9I — nạp gói thiết kế Đồ Sơn

BASE: 079a7d6b7b106f66647e370bc1d227f7f7a529a4
HEAD mã tại nghiệm thu: 2e71b7868184b5952bfe21580b95fe149489002a
Nhánh: mac/D9I. Commit chỉ bổ sung báo cáo được ghi tại /Users/macstudio/hp-world-work/jobs-out/D9I/git_commits.txt; báo cáo không tự nhúng SHA của commit chứa chính nó.
Ngày: 2026-11-13. Môi trường: macOS arm64, Node v24.22.2. Bằng chứng E: /Users/macstudio/hp-world-work/jobs-out/D9I.

Đã nạp nguyên byte 1 SPEC / 14 JSON / 9 SVG, cùng SHA256SUMS nguyên bản, vào docs/v2/design/D9/. PROVENANCE.md có 6 dòng. Test mới chỉ đọc repo, dùng brandHits và compileRules/selectFiles thật, không cần attachment, jobs-out hoặc mạng. Mọi thay đổi so BASE là thêm mới: 28 tệp trong WRITE_SET; 0 incidental.

## Nguồn và nguyên byte

Nguồn đọc qua MAC_ATTACH: /Users/macstudio/hp-world-work/macq/jobs/D9I/incoming/inputs/box-attach/D9I-in. Gói Claude Design D9 ngày 2026-11-05, self-made; hình học OSM-derived © OpenStreetMap contributors (ODbL). SHA256SUMS SHA-256: 41783e5405d04c5d9ced32df8a84ddc878a0fcd030bf98abb9b0430e747552f9. Cây đầu vào chính xác 24 tệp nguồn; attach_check.txt và repo_check.txt đều có 24 × OK. Không sửa SVG, JSON, SPEC hoặc newline.

## Cổng A0–A6

| Cổng | Exit / kết quả | Bằng chứng |
|---|---|---|
| A0 | 0; 8/8 REQUIRES và REQUIRES_NOT trên git show BASE | requires.json; đã đọc CLAUDE.md và KNOWLEDGE.md, đặc biệt G14, NK1a, J7 và các ghi chú Mac/base |
| A1 | git grep exit 1 là không có kết quả; 0 tham chiếu cần sửa ngoài phạm vi | census.txt rỗng; census_exit.txt |
| A2 | 0 / 0; cây nguồn chính xác; checksum 24 OK hai lần | attachment_tree.json, attach_check.txt, repo_check.txt |
| A3 | base exit 1 đúng kỳ vọng: 0 pass / 12 fail / 0 skip; cuối exit 0 ở cả hai mode: 12 pass / 0 fail / 0 skip | base_red.tap, base_red_final_test.tap, final.tap, final_with_import.tap |
| A4 | 0; chỉ A trong WRITE_SET; mọi tệp có sẵn giữ nguyên | flagoff.txt, scope.json |
| A5 | hồi quy bắt buộc 0: 34 pass / 0 fail / 0 skip; ba CLI exit 0; hai selector exit 1 với toàn bộ lỗi base/env đã đối chiếu | regression.tap, regression_exits.json, selection.json, TEST_SELECT.txt, TEST_SELECT_canonical.txt, các *_base_compare.json |
| A6 | 0; 28 A trong WRITE_SET, 0 untracked ngoài phạm vi; 7/7 Provides; whitespace đạt | scope.json, diff_stat.txt, provides.json, diff_check.txt |

Điểm đỏ đầu tiên là assertion D9I corridor ringEdge missing, actual null / expected [4780, 8792]; không phải lỗi loader, SyntaxError, timeout hoặc skip. Bản test cuối cũng được chép riêng vào detached BASE để xác nhận lại 12 assertion đỏ, sau đó xóa test tạm trước mọi replay môi trường tiếp theo. Read helper trả null khi ENOENT.

Test xanh kiểm đầy đủ 24 checksum và hash của manifest; đúng 26 đường dẫn D9, không có capture list hoặc thư mục phụ; 14 JSON parse/package; 6 section liên tục 0→11041 và tổng familyMix; 222 hàng path50 tăng nghiêm ngặt; caps 220/180/90/50/20; 9 SVG không text/tspan/script/image/remote href; brandHits = [] cho cả 26 tệp; provenance và Pages exclusion. index.json và SPEC vẫn giữ các tham chiếu văn bản sv_coords_doson.js đúng byte nguồn.

js/mapdata.js có cùng Git blob ở BASE và worktree: 6c9721f6a6aec19dde93b2d2b669354a63f6c8d0. Không đổi js/**, content/**, tools/**, index.html, Pages manifest, KNOWLEDGE.md hoặc bất kỳ nguồn street-plan XB10bKM có sẵn nào. selectFiles trên tracked + new paths với compileRules của manifest thật không chọn hoặc refuse tệp nào dưới docs/v2/design/D9/; tập payload không tăng.

## Hồi quy được chọn

Selector MAC_ATTACH và đường dẫn host có cùng SHA-256 db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43. selection.json: 47/1657, full=false. Không chạy full suite; không cần SELECTOR_FULL_SKIPPED.

MAC_ATTACH: TEST_SELECT pass=694 fail=15 files=47 ms=822482 skip=10
Host: TEST_SELECT pass=694 fail=15 files=47 ms=620959 skip=10

Cả hai lượt chạy đủ 47 tệp được chọn. 15 lỗi trong 5 tệp đều có cùng tên, mã lỗi và nội dung lỗi trên detached BASE; chỉ chuẩn hóa đường dẫn repo khi so sánh. Các skip là của test cũ; test D9I có 0 skip.

| Phân loại | Test | Số lỗi | Nguyên nhân và đối chiếu |
|---|---|---:|---|
| base/env | tests/fix2fu_watchdog.test.mjs | 3 | ENOENT scandir /proc trên Mac; watchdog_base_compare.json, head_watchdog.tap, base_watchdog.tap |
| base/env | tests/nx86_mackit_negative_fixture.test.mjs | 4 | Python ctypes không có prctl của Linux; nx86_nx07_base_compare.json |
| base/env | tests/v2/nx07_migration_scope.test.mjs | 2 | NX75 supervisor đòi Linux /proc và PR_SET_CHILD_SUBREAPER; nx86_nx07_base_compare.json |
| base/env | tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | cùng Linux-only supervisor, gồm ready marker không xuất hiện; nx75_base_compare.json |
| base/env (inherited) | tests/pages/build_pages.test.mjs | 2 | source-context findings trên các nguồn runtime BASE có sẵn; lỗi plan kéo theo dry-run với stub; pages_base_compare.json |

Lỗi /proc giữ worker sống sau các assertion đã đỏ. Đã kết thúc chỉ các PID con được tạo bởi chính lượt chạy này, kiểm chứng ancestry từ shell của job và cwd trong worktree/E trước từng tín hiệu. Các bản replay BASE/HEAD dùng cùng cách giới hạn; chứng cứ PID, chain, cwd, SIGTERM/SIGKILL: owned_watchdog_cleanup.json, owned_watchdog_worker_cleanup.json, canonical_owned_watchdog_cleanup.json. Không sửa hoặc skip test cũ để qua cổng.

Detached BASE dùng lại dependency server/node_modules đã có trong worktree bằng symlink chỉ đọc, không cài hoặc tải gói; base_dependencies.txt. Lần replay đầu thiếu symlink được giữ riêng dưới base_nx86_nx07_without_deps.tap; bản có cùng dependency mới được dùng cho đối chiếu. Detached worktree đã được gỡ sau khi hoàn tất đối chiếu; bằng chứng gỡ tại base_worktree_remove.txt. Test Pages dùng --dry-run cùng tests/pages/stub_wrangler.mjs, không dùng tài khoản hoặc phát hành thật.

Hai tệp NX125/NX142 có entry browser headless riêng; selector chạy mode node --test mặc định, không bật --gpu/--box-functional. selected_browser_scan.txt và browser_modes.txt ghi điều kiện. Các gate mới của D9I chỉ dùng Node; không có đo GPU hoặc chứng nhận hình ảnh. Mọi cổng browser cũ do selector thực sự chọn được giữ theo mode mặc định/headless, không dừng vì ràng buộc Node-only của test mới.

CLI brand-grep exit 0, và test D9I quét trực tiếp mọi tệp nạp với 0 hit. i18n content exit 0 với 167 findings có sẵn/339 files; i18n JS exit 0 với 9071 strict findings có sẵn/981 owner files. Các nguồn này không đổi; không nhận exit 0 thành 0 findings.

Lệnh đã chạy với deadline.mjs native, TMPDIR=E/tmp, không GNU timeout:

    dl 300 node --test --test-concurrency=1 --test-reporter=tap tests/v2/d9i_ingest.test.mjs
    dl 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/v2/d9i_ingest.test.mjs
    dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs tests/pages/rel2_release_blockers.test.mjs
    dl 300 node tools/ci_brand_grep.mjs
    dl 300 node tools/check_i18n_content.mjs --ci
    dl 300 node tools/check_i18n_js.mjs --ci
    dl 180 node /Users/macstudio/hp-world-work/macq/jobs/D9I/incoming/inputs/box-attach/primer/test_select.mjs --base 079a7d6b7b106f66647e370bc1d227f7f7a529a4 --json --no-cache
    dl 1500 node /Users/macstudio/hp-world-work/macq/jobs/D9I/incoming/inputs/box-attach/primer/test_select.mjs --base 079a7d6b7b106f66647e370bc1d227f7f7a529a4 --run --no-cache
    dl 1500 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 079a7d6b7b106f66647e370bc1d227f7f7a529a4 --run --no-cache

## Tệp, byte và SHA-256

Bảng gồm 26 tệp D9 và test mới. Hash/byte của chính báo cáo được ghi riêng trong E/final_files.json để tránh tự tham chiếu.

| Path | Bytes | SHA-256 |
|---|---:|---|
| docs/v2/design/D9/PROVENANCE.md | 392 | e8148ac49bcbc5b98d26ed6b4d4736a2f6c3f39641b9dac49dd6a996b40ca4a5 |
| docs/v2/design/D9/SHA256SUMS | 2102 | 41783e5405d04c5d9ced32df8a84ddc878a0fcd030bf98abb9b0430e747552f9 |
| docs/v2/design/D9/SPEC.md | 51970 | 1c35344783cc9954332f5c0ba66b944ec38ab5f0bf17f3a87a0beb53dbdc0c0b |
| docs/v2/design/D9/assets/ds_beach_profiles.svg | 4049 | b9ecdbed1f4cf263d270a45dbbd0efa593290dcf5ae0ff7dab1ea8c59a3027bf |
| docs/v2/design/D9/assets/ds_boats.svg | 3210 | e79cc950ab6c13294dbc45dbeda74ff9103981881e3993fd4c5c986c6ede6667 |
| docs/v2/design/D9/assets/ds_coast_khu2.svg | 18245 | 63ee429f0195d9ebd72fbdc80772078adb7d0388c918cc34d31eee49c64010c1 |
| docs/v2/design/D9/assets/ds_corridor_strip.svg | 7119 | 3f85222c583e52ab58d03e06fc8ce64802edcdf99aea98ec46c29aa07ebf4807 |
| docs/v2/design/D9/assets/ds_items.svg | 13963 | e6da9d3f504cb5d9a347aa6ed43cac7c184818de20f359c23cde6b185b8e1195 |
| docs/v2/design/D9/assets/ds_landmarks.svg | 6403 | 5124d1e9ed423dc546865d42ae079106cb89de1cc01de105d0d9087068afa1a6 |
| docs/v2/design/D9/assets/ds_map_overview.svg | 80334 | 5d18fa804b3100021499b0cedad22ead21e8d9b0c76deb3be7bb9460368f95eb |
| docs/v2/design/D9/assets/ds_palette.svg | 6758 | c0621a54c5fa0c62f08ae9ca3c2b611f040374dc7eae9e3cdeeafbcb30f3f51a |
| docs/v2/design/D9/assets/ds_xsections.svg | 4482 | 2825ba9af27df24237f13a12ac86a4beb78dfccad060657ebbe490d56ead0e88 |
| docs/v2/design/D9/data/boats.json | 5414 | a670ac3a7492c5f1d6a38fbcbccd167fd8bf0e99b06a1833b45697add43d118a |
| docs/v2/design/D9/data/coast.json | 26381 | 23dbd2df71d7bc00d552d1cb19204ffe93f78a151a874a57d6e8eedce8a10ced |
| docs/v2/design/D9/data/corridor.json | 19483 | d364d713255ff15a34f30f424605c54e01cab625b3b5c9061664be200ec87a5f |
| docs/v2/design/D9/data/cross_sections.json | 6171 | 023e5434155e97a8b1ec991c7e99c7817f45f8700418d4b2243d5d3ee0086550 |
| docs/v2/design/D9/data/dressing_rules.json | 7126 | 72debe95f1e527d8b51a33daf2610f87260c9c86d5ca43ce9657f434669657d4 |
| docs/v2/design/D9/data/g6b_visual.json | 3096 | 2e807ca67e2b4062db8696da1771d1bd471eb381ff6606c20b5de76cf443f752 |
| docs/v2/design/D9/data/golden_scenes.json | 2041 | 9aca36f0615a62cd861771005c908c951e7c5c43a6d338ed67d3c9f3eb75b3e5 |
| docs/v2/design/D9/data/index.json | 1397 | 0b5c58ef8d854f64b82a9fc32eacb96ec29a1a013997eff088fa6aeef383bf9a |
| docs/v2/design/D9/data/items.json | 26884 | cbde0abfc715f6d278bf9c45a8286fe267610154708e4f22049129b35bb520ec |
| docs/v2/design/D9/data/kits_coastal.json | 5543 | 09d67321b472af6d6e828e818e991bb090e5d826999c70b981d6e007552b7a78 |
| docs/v2/design/D9/data/landmarks.json | 13714 | 223eb3aaffc2a22166348af7a6de7948b0bf2ae0cefa7d89e38ed26f590f65a0 |
| docs/v2/design/D9/data/materials_coast.json | 8490 | 672d2a9c9a40a7556b4184aeb319bb4b67836377e9198af4c7b8feb06efbcaa6 |
| docs/v2/design/D9/data/so_proposal.json | 3011 | 3e62f6f1891358522518197533fad309cb712e36f16280b01750be1cd4f7aab4 |
| docs/v2/design/D9/data/vegetation.json | 5218 | 468fb335740c7fefe1de3a1b9b68ed93f9ec8bfb2575ebe5509e713b8069e6e3 |
| tests/v2/d9i_ingest.test.mjs | 8749 | 251504dddf0282738dcf52d4f6a70ca218f271238d8af3ef800e7adc5bb7693a |

## Loại trừ và phần tiếp theo

| Đường dẫn | Lý do |
|---|---|
| sv_coords_doson.* | capture list nội bộ của owner, SPEC §12b.4; không có tệp trong repo; tham chiếu văn bản giữ nguyên |
| img/**, kể cả img/prompts*.jsonl | texture source đi qua X0e/XB3 vào assets-storage sau; concept/look frames không nạp hoặc làm runtime texture |
| _check/ | ảnh kiểm tra của design, ngoài repo |
| src/ | snapshot OSM và công cụ nguồn giữ ngoài repo theo §12b |
| README.txt của gói host | hướng dẫn vận chuyển, ngoài 24 tệp thiết kế được chỉ định |

X0e/XB3 còn xử lý texture, không thuộc D9I. OQ1–OQ10 trong SPEC §14 đều còn mở: Sổ slots, capture run, nhãn Khu, tide, carts/lots, km-post cap, stele wording, boat flags, graves, buffalo-fighting. GO chỉ áp dụng việc ingestion đã kiểm; owner và visual approval vẫn chưa có trong công việc này. M1a/M2/G6b đọc dữ liệu D9 từ docs và tự thực hiện runtime/content ở task sau.

## Incidental

Không có. Không đổi census row hoặc assertion ngoài WRITE_SET. Diff BASE chỉ có 28 A; diff_stat.txt và scope.json ghi đầy đủ.

## D9I (2026-11-13)

- Giữ manifest nguyên byte và ghim hash manifest trong test để không thể thay cả dữ liệu lẫn checksum mà vẫn tự xác nhận.
- Test ingestion trả null trên ENOENT, cho base-red thể hiện đúng thiếu deliverable bằng assertion đầu tiên.
- Phân biệt đường dẫn capture list bị cấm với tham chiếu văn bản được giữ; index.json không được sửa để xóa mô tả owner.
- Trên Mac, đối chiếu lỗi /proc/prctl bằng detached BASE và dependency có sẵn; lưu lỗi thực, không nới assertion hoặc thêm skip. KNOWLEDGE.md giữ read-only theo WRITE_SET.

Tự duyệt TASK 1–4 và A0–A6: E/self_review.md; không còn FAIL bắt buộc chưa xử lý trong deliverable.

STATUS: GO
