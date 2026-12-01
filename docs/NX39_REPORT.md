# NX39 — khôi phục ngân sách nguồn bàn cờ

Ngày 2026-11-10. Chỉ thu gọn khoảng trắng giữa các token trong literal FX_DATA; giữ nguyên thụt dòng, xuống dòng, hai dòng provenance và hai export. Giảm **585 byte**, từ **225644** xuống **225059 byte**, đạt cổng cũ **<225280 byte** với khoảng cách **221 byte**. Toàn bộ giá trị và thứ tự dữ liệu không đổi.

## Nền bất biến và admission

- Nhánh làm việc: fix/NX39; worktree sạch lúc bắt đầu.
- BASE = `dca77711e1e69b6be718d6d58dff08bdc3a9f11c`, ghi trước lần sửa đầu vào evidence/BASE.txt. HEAD và noibo cục bộ cùng SHA này; các SHA e4c879d0/463b212f trong đề là tham chiếu lịch sử, không dùng làm nền thay thế.
- admission.log giữ nguyên văn: `HOSTQ_DONE NX37 rc=0 STATUS: GO 19:37` và `DEPS_OK NX39 19:37 (; depsd)`. Luật NX39 trong phaseD/deps.json vẫn là []; queue vẫn giữ AFTER='^DEPS_OK NX39 '. NX37 chỉ là điều kiện nối tiếp công việc trên máy.
- Đã đọc CLAUDE.md và các bài học J13/ACT1/8e trong KNOWLEDGE.md. Đề xuất append ở cuối báo cáo; không sửa KNOWLEDGE.md.

## Byte nguồn thực, cùng phạm vi với cổng gốc

Đếm 21 tệp .js trực tiếp trong js/act3d bằng Buffer.byteLength(UTF-8), cộng stat.size của css/ui3/board3d.css. Bảng dùng byte Git blob của BASE và byte thô trên worktree, không dùng kích thước nén. Không đổi .gitattributes hoặc chuẩn hóa tệp khác.

| Tệp | BASE Git | BASE worktree | Cuối worktree | Delta |
| --- | ---: | ---: | ---: | ---: |
| `js/act3d/board-boot.js` | 6285 | 6285 | 6285 | 0 |
| `js/act3d/board-copy.js` | 5731 | 5731 | 5731 | 0 |
| `js/act3d/board-hud.js` | 12453 | 12453 | 12453 | 0 |
| `js/act3d/board-lighting.js` | 583 | 583 | 583 | 0 |
| `js/act3d/board-math.js` | 4004 | 4004 | 4004 | 0 |
| `js/act3d/board-sound.js` | 4413 | 4413 | 4413 | 0 |
| `js/act3d/board3d.js` | 20072 | 20072 | 20072 | 0 |
| `js/act3d/chess-ai.js` | 14814 | 14814 | 14814 | 0 |
| `js/act3d/chess-fx.js` | 19849 | 19849 | 19849 | 0 |
| `js/act3d/chess-game.js` | 19706 | 19706 | 19706 | 0 |
| `js/act3d/chess-outline.js` | 5321 | 5321 | 5321 | 0 |
| `js/act3d/chess-pieces.js` | 22938 | 22938 | 22938 | 0 |
| `js/act3d/chess-set-data.js` | 9393 | 9393 | 9393 | 0 |
| `js/act3d/fx-data.js` | 9567 | 9567 | 8982 | -585 |
| `js/act3d/fx-timeline.js` | 3452 | 3452 | 3452 | 0 |
| `js/act3d/seat-state.js` | 2580 | 2580 | 2580 | 0 |
| `js/act3d/seat.js` | 22296 | 22296 | 22296 | 0 |
| `js/act3d/tables.js` | 1263 | 1263 | 1263 | 0 |
| `js/act3d/textures.js` | 15043 | 15043 | 15043 | 0 |
| `js/act3d/xq-game.js` | 10990 | 10990 | 10990 | 0 |
| `js/act3d/xq-pieces.js` | 5158 | 5158 | 5158 | 0 |
| `css/ui3/board3d.css` | 9733 | 9733 | 9733 | 0 |
| **Tổng** | **225644** | **225644** | **225059** | **-585** |

Các tệp đếm còn lại (20 JS và 1 CSS) giống BASE từng byte. board-boot.js giữ **6285/8192 byte**. chess-set-data.js giữ SHA256 **9ff69d7ca359b20955b83b89d758648bf0538adefc9c77a27796de75aa080474**. audit.json lưu byte/hash từng tệp, baseline.json lưu số liệu trước sửa.

## Chứng minh dữ liệu và export

- Source FX_DATA gốc: **9567 byte**, SHA256 **49f9ed2dc20f0bdb1f2179d19216a9e58d8b83df14c9a956f97d4ba4848ea6df**.
- tests/fixtures/nx39/fx-data.base.json được tạo bằng cách đánh giá module đơn giản từ Git blob BASE, sau đó JSON.stringify toàn bộ đối tượng theo thứ tự khóa, với kiểm tra Object.is qua vòng serialize/parse. Không lấy fixture từ candidate đã sửa. provenance.json ghi commit, đường dẫn, byte, hash nguồn và cách sinh.
- SHA256 fixture tuần tự hóa: **0b59d01f69074ff1e97115ce7681dfb0092e5a27dbec6378618cd97c84ef25df**.
- Test so sánh đệ quy kiểu, từng primitive bằng Object.is, danh sách/thứ tự khóa, loại/độ dài/thứ tự mảng; giữ đủ mô tả Việt/Anh, màu, số, thời gian, tier và reduced motion.
- So sánh token JSON độc lập xác nhận mọi token chuỗi/số/dấu câu và thứ tự giữ nguyên; header và phần ngoài literal giống BASE từng byte. FX_DATA sau sửa là **8982 byte**. Không đổi dữ liệu nguồn thiết kế, không chuyển dữ liệu runtime vào fixture.

| Provides (RegExp m) | Tên test chứng minh |
| --- | --- |
| ^export const FX_DATA\b | NX39: named FX_DATA declaration is preserved |
| ^export default FX_DATA; | NX39: default FX_DATA declaration preserves export identity |

Hai export được import thật và strictEqual cùng đối tượng. Test “NX39: FX_DATA exactly preserves every BASE value and key/array order” kiểm tra toàn bộ dữ liệu. Chín REQUIRES và hai Provides đều đạt bằng JS RegExp với cờ m; audit.json giữ từng kết quả.

## Đỏ/xanh và các cổng gốc

- Đỏ: private snapshot evidence/base-source chứa các Git blob nguồn cần thiết cho phép đếm và module FX_DATA, loader và regression/fixture. Import runtime nằm trong snapshot. red-base.log: **4 pass / 1 fail / 0 skip / 0 TODO**, exit **1**; lỗi duy nhất là payload **225644 must be strictly <225280**. Không lỗi import/fixture.
- Xanh: lệnh dưới chạy đầy đủ bốn tệp, exit **0**, **20 pass / 0 fail / 0 skip / 0 TODO**. New regression **5/5**, allocation **2/2**, timeline **11/11**, ACT1 **2/2**. core-tests.log chứa toàn bộ kết quả.

```bash
timeout 240s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx39_board_payload.test.mjs tests/j13a_allocation.test.mjs tests/j13a_fx_timeline.test.mjs tests/act1_chess_look.test.mjs
```

Allocation gốc giữ nguyên: **37** thân @frame trong nguồn; kiểm cú pháp không cấp phát và chữ sông trống đạt. Đã chạy **30000 frame warm-up + 10000 actual board/fx frames** và GC thật; retained heap **-5664 byte**, đạt **<65536 byte**. Số âm là chênh lệch heap sau GC, không phải số byte cấp phát âm. Không rút gọn hoặc tăng giới hạn test gốc.

| Test gốc không sửa | SHA256 BASE = cuối |
| --- | --- |
| `tests/j13a_allocation.test.mjs` | `024eafc30bea05699768ac666b9a7b0875810f58e506c4d96f41560538f16d5a` |
| `tests/j13a_fx_timeline.test.mjs` | `c8e68f82f827b459b669ab1dd77d68c9d6b3be445ab66db69627a1d112a25408` |
| `tests/act1_chess_look.test.mjs` | `4b7165a639db8336988a2bfe06a32a0fb8b89784d3568ad2b2148c8890446a2b` |

## Test selector và giới hạn

Preflight exit 0: **full=false**, chọn **70/1252 tệp**; graph lấy merge-base với noibo, không chạy toàn bộ suite. selector-preflight.json và selector-preflight.err giữ đầu ra nguyên bản.

```bash
timeout 180s node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base noibo --merge-base --json --no-cache
timeout 1200s node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base noibo --merge-base --run --no-cache --concurrency 1
```

Lệnh selector đã chạm timeout 1200 giây, exit 124; chưa có dòng tổng TEST_SELECT. Đối chứng theo tên trên BASE đang được bổ sung; không nhận toàn bộ selector đạt. Chỉ một lệnh test chạy tại mỗi thời điểm, mọi lệnh dài có timeout; các subprocess mới có cwd và timeout hữu hạn. Không cài dependency, không tải input, không mở phiên browser/GPU. Diag không áp dụng vì chỉ thay khoảng trắng và toàn bộ dữ liệu giữ nguyên; không nhận thêm kết quả render hay perf GPU.

## Kiểm tra phạm vi và bàn giao

audit.log/audit.json: kiểm cú pháp hai tệp code sửa/thêm; byte/hash tệp không sở hữu; cap/boot; token/value/order/export identity; REQUIRES/Provides; hai admission gate và [] deps; allowlist. brand-scan.json dùng trực tiếp brandHits và scanBrandText từ tools/ci_brand_grep.mjs, không có hit ở bốn tệp hiện tại. Bản cuối sẽ quét cả báo cáo và ghi git diff --stat/name-only đối chiếu WRITE. Không xóa thư mục đệ quy; giữ các snapshot nhỏ và bằng chứng tại:

`C:/Users/Admin/hp-world-work/jobs-out/NX39/evidence/`

self_review.md được ghi sau khi đọc lại acceptance, với từng mục PASS/FAIL, lệnh, exit và đường dẫn bằng chứng.

## NX39 (2026-11-10)

Đề xuất append KNOWLEDGE.md cho người tích hợp nối tiếp:

- Ngân sách cờ dùng byte nguồn của mọi .js trực tiếp trong js/act3d cộng CSS, strict <220*1024. FX_DATA chỉ bỏ khoảng trắng giữa token, giữ thụt dòng/xuống dòng/provenance/export; tổng 225644 → 225059 byte, không nới cap hoặc sửa chess-set-data.js đã được ACT1 ghim byte.
- Fixture tương đương phải sinh từ Git blob BASE bất biến trước sửa; lưu source SHA/byte và đối tượng đầy đủ. So giá trị đệ quy kèm thứ tự khóa/mảng và named/default identity, cộng token nguồn để giữ cả chính tả số và chuỗi Việt/Anh.
- Đo Git blob và worktree riêng để thấy ảnh hưởng CRLF; không chuẩn hóa tệp khác. Giữ nguyên cổng board-boot <=8192, @frame không cấp phát và heap <65536 sau 10000 frame thật.
- Thay định dạng thuần không cần mở GPU/diag; vẫn chạy trọn allocation/timeline/ACT1 và test selector full=false. Lỗi selector phải đối chứng trên BASE theo tên, không suy đoán từ trạng thái môi trường.

STATUS: PARTIAL: selector timeout 1200 giây (exit 124); đang hoàn tất đối chứng BASE và self-review cuối
