# CIFIX17 — kiểm lại hồi quy NXKc trên base hiện tại

Base: `cb87465350c7eeec46b92aa07866d92e166d3d15`, cây làm việc sạch lúc bắt đầu; Node `v24.21.0`. Đã đọc primer trước, sau đó đọc đặc tả NXKc, `culprit.diff`, nhật ký CI và quy tắc repo. Bằng chứng lưu ở `/work/evidence/cifix17/`.

## Kết quả tái hiện và nguyên nhân

**Cả hai tệp đã xanh trên `cb874653`.** Theo mục 1 của nhiệm vụ, giữ nguyên toàn bộ mã chạy và test. Không cần sửa orchestration đọc/action, retry, receipt hoặc callback của NXKc.

Tư liệu CI ở `268c260` ghi mỗi tệp **0 đạt / 1 hỏng / 0 skip**, với `signal: SIGKILL`; đây là lỗi tiến trình bao ngoài, không có assertion hoặc stack xác định nguyên nhân bên trong. Trên base hiện tại, REL1 đạt 4 ca, bỏ qua 1 ca theo ENV gate có sẵn; REL2 đạt đủ 18 ca. Vì không còn tái hiện lỗi, chưa có bằng chứng để quy SIGKILL lịch sử cho một nhánh logic của NXKc hoặc khẳng định đã sửa được nguyên nhân đó. Không dựng lại tổ tiên noibo.

`js/v2/services_ui.js` hiện có Git blob `2c64f0914e808e8cd42a692a88bc6115071a8145`, khớp blob mới trong `culprit.diff`. Kiểm riêng source này qua `releaseText`, `scanBrandText`, `checkContent`, `signFindings` và `classifySourceText` đều hoàn tất, không có lỗi/hit mới. Như vậy việc tái hiện xanh không dựa vào hoàn nguyên NXKc. Spec gốc yêu cầu read cũ không ghi đè action mới, retry giữ nguyên intent và receipt kết thúc mutation; không thay đổi các yêu cầu hoặc mã này.

Base hiện tại đã có `readCatalogBlobs` của NX106 trong `tools/build_pages.mjs:649`: spool các batch Git trước khi giữ payload, hoàn tất đọc source rồi mới nạp/kiểm catalog. `docs/NX106_REPORT.md:53` mô tả vấn đề cũ: subarray giữ backing buffer toàn catalog, bản sao stdout tạm của `execFileSync` và resident pages khi fork có thể làm tăng RSS cả cây tiến trình. `docs/NX106_REPORT.md:83` cũng đã ghi hai tệp này đạt 4/0/1 và 18/0/0 sau sửa NX106. Đây là sửa có sẵn, ngoài bốn tệp của diff NXKc; không nhận thành công đó là bản vá CIFIX17. Báo cáo NX106 vẫn phân biệt vấn đề overhead đã đo với nguyên nhân SIGKILL lịch sử chưa chứng minh; lượt này cũng giữ giới hạn đó.

REL1 skip đúng ca `REL1 real HEAD release paths each get one Cache-Control even while content refuses release`: thiếu Git audio storage commit `c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea`. Không xoá/đổi gate, không ép skip và không coi ca này đã đạt. REL2 thực sự chạy ca `REL2 R7: the real planBuild text path strips fixture references from the release`; ca này kiểm nội dung/đường dẫn được phát hành, không đòi kế hoạch tổng thể đủ asset để deploy. Các kết quả ở đây không chứng nhận một bản phát hành có đủ audio/GLB.

Lượt REL2 đầu có gắn rồi tháo Node inspector để quan sát khi chưa có output; stack quan sát ở `signFindings`/`classifySourceText` của `lib/three.module.js`. Sau đó chạy lại nguyên lệnh, không gắn inspector, để xác nhận kết quả và lưu mã thoát riêng. Không thay cờ test, giới hạn bộ nhớ, timeout hoặc kỳ vọng.

## Thay đổi

- `docs/CIFIX17_REPORT.md:1`: báo cáo kết quả, phạm vi và giới hạn bằng chứng.
- Mã chạy, asset, ASSETS_SHA, tools/ai và mọi test đều không đổi. Không có giá trị kỳ vọng cũ → mới cần biện minh; không thêm test/skip/todo, không nới điều kiện.
- Không bổ sung `KNOWLEDGE.md`: chưa tìm được nguyên nhân/bẫy mới; giới hạn ENV skip và việc Pages đọc blob đã commit đã có trong primer/sổ tay.

## Kiểm thử trước/sau

Chạy từng tệp riêng từ gốc repo, đúng lệnh CI:

```sh
node --test --test-concurrency=1 tests/pages/rel1_headers.test.mjs
node --test --test-concurrency=1 tests/pages/rel2_release_blockers.test.mjs
```

| Tệp | Trước, trên cb874653 (đạt/hỏng/skip) | Kiểm cuối (đạt/hỏng/skip) | Mã thoát cuối |
| --- | --- | --- | --- |
| tests/pages/rel1_headers.test.mjs | 4 / 0 / 1 | 4 / 0 / 1 | 0 |
| tests/pages/rel2_release_blockers.test.mjs | 18 / 0 / 0 | 18 / 0 / 0 | 0 |

Đây là kiểm trước/sau bổ sung tài liệu; không có bản vá mã chạy. Không chạy toàn bộ suite hoặc test khu vực dịch vụ vì không sửa khu vực đó.

Chạy thêm bộ chọn test theo primer cho chính báo cáo mới (17/1.357 tệp, `full=no`), vì các test quét cây tài liệu có thể phụ thuộc tệp mới:

```sh
node /work/attach/primer/test_select.mjs --base cb87465350c7eeec46b92aa07866d92e166d3d15 --json
node /work/attach/primer/test_select.mjs --base cb87465350c7eeec46b92aa07866d92e166d3d15 --run
```

Danh sách/lý do chọn trong `selection.json`; kết quả đầy đủ trong `test-select.log`, mã thoát 0. Dòng tổng kết nguyên văn:

```text
TEST_SELECT pass=220 fail=0 files=17 ms=863773 skip=11
```

11 skip là các gate có sẵn của nhóm root/net (1), Pages (4), và nhóm còn lại (6); tên và lý do nằm trong log. Không thêm hoặc sửa gate.

Kiểm chốt: `git diff --check`; sau commit chạy `node /work/attach/primer/accept_check.mjs --tag CIFIX17 --no-tests --out /work/evidence/cifix17/acceptance.json`. Bộ chọn đã chạy riêng và đạt ở trên nên kiểm chốt dùng `--no-tests` để tránh chạy lại cùng 17 tệp; output được lưu trong `acceptance.log`/`acceptance.json`.

Bằng chứng: `before-rel1.tap`, `before-rel2.tap`, `verify-rel1.tap`, `verify-rel2.tap`, `verify-rel1.exit`, `verify-rel2.exit`; các kiểm source nằm trong `classify-services-before.txt` và `services-release-before.txt`. Profile/stack của lượt đầu được giữ để phân biệt quan sát với kết luận nguyên nhân. Kiểm chốt diff, commit và acceptance được ghi ở `progress.md` cùng thư mục bằng chứng.

STATUS: GO
