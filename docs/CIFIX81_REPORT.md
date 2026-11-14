# CIFIX81 — sửa phạm vi source identity của schools sau TRSIG

Base duy nhất: 2b652887a1181cf116d774191edc51c94ac9986f. Nhánh mac/CIFIX81; Darwin arm64, Node v24.22.2.
Evidence E: /Users/macstudio/hp-world-work/jobs-out/CIFIX81.
Đã đọc CLAUDE.md, KNOWLEDGE.md phần liên quan, kiến thức schools,
docs/CIFIX72_REPORT.md và các tư liệu chính qua MAC_ATTACH.

## Kết quả

Hai tệp CI đều đỏ trên base ghim, cùng lỗi hash như attachment.
Trước → sau: **19/2/0/0 → 21/0/0/0** (đạt/hỏng/skip/TODO).
Regression mới: **4/4/0/0 → 8/0/0/0**, đúng ở cả plain Node và preload.
Gate giữ ý định TRSIG đạt **9/0/0/0**. Không có tệp đích đã xanh để giữ nguyên.
Không sửa mã chạy: đây là ngoại lệ test sai có bằng chứng dưới đây.

## Nguyên nhân gốc và vì sao CIFIX72 chưa đủ

Hai assertion lấy SHA-256 của toàn bộ world.js sau khi bỏ các block trường học.
Chúng biến kiểm diff ngoài phạm vi SC07 tại thời điểm triển khai thành lệnh
đóng băng mọi byte world về sau. [Báo cáo SC07](SC07_REPORT.md) ghi rõ:
“The source outside these additions is byte-identical to BASE” và A3 kiểm
29 dòng thêm/0 dòng xóa trong job đó. [SC07R A4](SC07R_REPORT.md) cũng kiểm
strip marker khôi phục BASE của SC07R.

Spec TRSIG được cấp chủ đích yêu cầu “world.js: deletions only” và TASK 1:
“Delete both w4Traffic(...) calls, the helper if it is then unused, and the Cầu Đất loop with its comment.”
Merge f90f58c xóa đúng 20 dòng đèn giả ngoài các block schools. Khôi phục byte
world cũ để lấy lại hash sẽ trái yêu cầu TRSIG. Sau CIFIX72, OPSQFUF còn sửa
riêng nền lát/đài phun; [báo cáo OPSQFUF](OPSQFUF_REPORT.md) giới hạn world từ
sqTex tới collider r5,5 và giữ SCHOOLS nguyên byte. Không nhận đây là duyệt mỹ thuật.

E/source-proof.json và hai diff world lưu đối chiếu Git blob chính xác:

| Nguồn | Hash world sau strip schools |
| --- | --- |
| f90f58c^1 | 1a81bb4f0d192907bd4b42dc3ed4e050682534f2e8abc58d91447191f36f9f9a |
| f90f58c | b9782bdf24ea920d8613083d0db2269ed3015d17e08912556002f9671b98027b |
| CIFIX72 6ffb9c1d7 | 2216e6f14ae18ad4ebbe7f0016f40d49daa4a24c68061a878e4f0a82202f4151 |
| Base CIFIX81 | f8041425cbfdc35727e0371dde37c5dc216247018606a6b636f5230fffb93ce5 |

Cả năm block trường học có cùng thứ tự và cùng SHA-256 ở cả bốn nguồn.
Diff sau CIFIX72 chỉ đổi vùng quảng trường/đài phun (33 thêm/30 xóa).
Vì vậy không tiếp tục đổi pin toàn world như CIFIX72.

## Ngoại lệ test sai: chứng minh từng thay đổi

| Test đổi | Kỳ vọng cũ → mới | Căn cứ và kiểm giữ lại |
| --- | --- | --- |
| tests/schools/sc07_integration.test.mjs:209 | SHA(world bỏ schools)=2216e6f1…4151 → SHA nguyên byte của từng block flag/flag/legacy/claim/init theo fixture, cấm hook/import schools ngoài marker | SC07 yêu cầu tích hợp schools OFF/ON và diff giới hạn tại thời điểm SC07; TRSIG yêu cầu xóa đèn giả ngoài block. Giữ claim ordering, OFF không gọi dependency, init/tick đúng một lần, reference content tables, danh sách block, scan chữ và brand. |
| tests/schools/sc07r_legacy.test.mjs:467 | Cùng pin toàn world cũ → cùng năm pin block và guard hook ngoài marker | SC07R A4 là proof của patch lịch sử; các sửa TRSIG/OPSQ độc lập giữ cả năm block. Giữ toàn bộ 13 ca, lightbox world centre, KEEP/REMOVE, collider/FC/strip, dynamic root và scan chữ/brand. |

Fixture tests/schools/fixtures/sc07_source_blocks.json:1 ghi đủ năm hash,
gắn sourceCommit đúng base ghim; tất cả hash cũng khớp nguồn trước TRSIG.
Đây là sửa phạm vi kỳ vọng có yêu cầu đối chiếu, không cập nhật hash sang f804…,
không thêm skip, điều kiện bỏ qua, thay ngưỡng hoặc đổi assertion hành vi.
E/scope-audit.json chứng minh mọi byte khác của cả hai tệp test giữ nguyên.

tests/schools/cifix81_source_identity.test.mjs:1 self-load register ở câu đầu,
chỉ import repo động. Nó chạy nguyên hai tệp CI trong tiến trình Node riêng:
nguồn hiện tại và thay đổi độc lập ngoài block đều phải đạt; chèn comment
vào từng block (10 đối chứng) và thêm hook schools ngoài marker (2 đối chứng)
phải hỏng đúng ca identity, mọi ca khác vẫn đạt. Chỉ thay source read trong
tiến trình fixture, không sửa/nạp world chạy thật và không dùng browser.

## Lệnh và kết quả trước/sau

P/F/S/T = đạt/hỏng/skip/TODO. Hai lệnh CI chạy riêng, trước mọi sửa và sau sửa,
mỗi lệnh bọc timeout 300s, cùng argv CI:

    node --test --test-concurrency=1 tests/schools/sc07_integration.test.mjs
    node --test --test-concurrency=1 tests/schools/sc07r_legacy.test.mjs

| Gate | Base P/F/S/T | Final P/F/S/T |
| --- | --- | --- |
| SC07 integration | 7/1/0/0 | 8/0/0/0 |
| SC07R legacy | 12/1/0/0 | 13/0/0/0 |
| Regression mới, plain | 4/4/0/0 | 8/0/0/0 |
| Regression mới, preload | 4/4/0/0 | 8/0/0/0 |
| TRSIG intent, mã chạy nguyên byte | — | 9/0/0/0 |

    node --test --test-concurrency=1 tests/schools/cifix81_source_identity.test.mjs
    node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/schools/cifix81_source_identity.test.mjs
    node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/trsig_signals.test.mjs

Mỗi lệnh trên timeout 300s. Regression đỏ trên đúng blob test base và world
base nguyên byte; E/replay_base.mjs tạm phục hồi hai blob trong worktree rồi
khôi phục byte candidate trong finally. Cùng byte regression được kiểm ở cả
hai chế độ; lỗi là assertion f804… khác 2216…, không phải import, cú pháp,
timeout hoặc skip. E/base-replay.json, new-base-*.tap, new-final-*.tap và
owned-results.json giữ lệnh/hash/kết quả.

## Selector và đối chứng các lỗi kế thừa

    timeout 6000s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2b652887a1181cf116d774191edc51c94ac9986f --json --no-cache

Selector yêu cầu FULL vì fixture mới được 54 test quét tới (>40);
selectedBeforeFull=61/1763. **SELECTOR_FULL_SKIPPED**: task cấm full suite.
E/select_scope.mjs dùng chính exports reach/modesOf/stemOf/stemHits của
selector cho từng tệp đổi, kiểm union đúng 61 selection trước FULL; thêm gate
TRSIG thành 62, giữ host quarantine thành 61 tệp manifest.
CLI mở rộng dependency lên 103/1763, full=no; cách ly một watchdog, thực thi
đủ 102 tệp duy nhất. E/selector-coverage.json xác nhận không thiếu gate nào.

    TMPDIR=E/tmp timeout 6000s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2b652887a1181cf116d774191edc51c94ac9986f --files-from E/selected-files.txt --run --no-cache --test-timeout 300000

E trong lệnh viết tắt là đường dẫn evidence ở đầu báo cáo; argv đầy đủ trong
selector-owner.json. Mọi lệnh test_select có timeout ≥90 phút. CLI ghi
base=files vì --files-from; tập gốc đã được tính từ đúng base ghim ở trên.
Đã chờ test slot; không lấy chờ slot làm lý do NO-GO.
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs là host quarantine
WDMAC có sẵn, base/env; Linux CI chạy lại. Không sửa test để tạo skip này.
E9 real-font atlas được selector chọn đã chạy headless và đạt; không nhận GPU/perf.

Footer nguyên văn, exit 1:

    TEST_SELECT pass=1293 fail=17 files=102 ms=1525483 skip=12

Chạy lại riêng cả bảy tệp đỏ trên candidate rồi base Git-clean, cùng dependency
có sẵn và cùng root. E/replay_base_failures.mjs phục hồi đúng ba blob sửa,
tạm bỏ đúng ba tệp mới của job, xác nhận git status sạch trên base ghim,
chạy đối chứng và khôi phục mọi byte candidate trong finally.
Mỗi tệp có timeout 420s, Node test timeout 300000ms, TAP và reporter JSON;
root/net/v2 dùng register như selector, Pages/other chạy plain.

| Tệp | Candidate P/F/S/T | Base P/F/S/T | Phân loại |
| --- | --- | --- | --- |
| tests/nx20_hermetic_inputs.test.mjs | 24/2/0/0 | 24/2/0/0 | base/env: G5b có cùng sai số ARM một ULP trong matrix/position; không nới số thực. |
| tests/nx86_mackit_negative_fixture.test.mjs | 2/4/0/0 | 2/4/0/0 | base/env: supervisor Linux/prctl không có trên Darwin. |
| tests/pages/build_pages.test.mjs | 32/2/0/0 | 32/2/0/0 | base/inherited: cùng hai refusal policy của plan/deploy gate; không đổi tool hoặc allowance. |
| tests/tools/tsport_test_select.test.mjs | 14/2/0/0 | 14/2/0/0 | base/env: logger ghi job=CIFIX81, fixture đòi job=-; giữ nguyên regex. |
| tests/v2/i1e_activation.test.mjs | 10/1/0/0 | 10/1/0/0 | base/env: đọc /proc trên Darwin; giữ lỗi test sau khi thu hồi con của phiên. |
| tests/v2/nx07_migration_scope.test.mjs | 1/2/0/0 | 1/2/0/0 | base/env: hai target yêu cầu supervisor Linux. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 2/4/0/0 | 2/4/0/0 | base/env: startup-held không đến và các ca đòi /proc/prctl trên Linux. |

Cả 17 failure khớp base về số lượng và error signature (name/message/code,
actual/expected/operator/cause). Sáu tệp khớp signature thô; riêng TSPORT
chuẩn hóa PID/timestamp và wait_ms/held_ms trong log lease, giữ nguyên
job=CIFIX81, slot và regex đòi job=-. Hash và số assertion/geometry giữ nguyên.
E/regression-comparison.json,
base-overlay.json, *-replay-results.json và replays/ giữ dữ liệu thô/đối chiếu.

I1e thất bại vì /proc rồi giữ fixture con. Chỉ signal từng PID của phiên sau
khi kiểm mới ancestry về shell/runner riêng, start time và cwd trong worktree/E;
không signal theo tên/command/port. Bằng chứng: selector-manual-cleanup.json, candidate-replay-signals.jsonl, base-replay-signals.jsonl.
Các PID được thu hồi đã thoát; không biến lỗi môi trường thành pass.

## Phạm vi và kiểm cuối

Chỉ sáu tệp: hai test đích, fixture block, regression mới, báo cáo này và
KNOWLEDGE.md:14227 (append-only). Incidental: không có.
Giữ nguyên byte production js/content/tools/server, asset và ASSETS_SHA;
không đổi tools/ai hoặc ba công cụ text guard. Không install, network fetch,
push, deploy, release, restart hoặc tác tử con. Chỉ commit trên mac/CIFIX81;
SHA commit cuối lưu tại E/commit.txt.

E/scope-audit.json, selector-coverage.json và self-review.json giữ kiểm tra
phạm vi, toàn bộ assertion ngoài ngoại lệ, source identity lịch sử và các
kết quả bắt buộc. git diff --check sạch. Hai báo cáo docs/E có cùng byte.

Sau khi đưa tệp mới vào Git index, kiểm lại census đọc git ls-files: timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs đạt 3/0/0/0; E/e10-staged.tap.

STATUS: GO
