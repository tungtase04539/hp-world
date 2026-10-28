# M-UI3B5 — gộp Phone A R2 vào tonghop

- Worktree: `C:/Users/Admin/hp-world-work/phaseC/wt`, nhánh `tonghop`; trạng thái ban đầu sạch.
- Đã đọc `CLAUDE.md`, các mục liên quan trong `KNOWLEDGE.md`, `phaseD/C2_final.md` ngoài repo, review D15 và báo cáo/review UI3 Phone A R2.
- Lệnh: `git merge --no-ff u3-q-phone-a-r2`.
- Merge commit: `b801a7b78098557e0611eba13d5f7680a2e3fc70`; hai parent `3e6d22d8` và `9163a13f`.
- Merge sạch, không xung đột; giữ PUBLIC_SOLO, mọi tích hợp trước trên tonghop (gồm UI3B4/Phone B R2), cùng token/map/POI/stamp và shell Phone A R2. Nhánh nguồn là ancestor của bản chốt. Không phát hiện lỗi do merge nên không có commit sửa sản phẩm riêng.

## Kiểm chứng trên merge commit

| Kiểm tra | Kết quả |
|---|---|
| `node --check` mọi JS/MJS tracked | 1.575 tệp, 0 lỗi |
| `tests/pages/*.test.mjs` + wave7, concurrency 1 | 87 pass, 1 skip, 0 fail; skip W7D-14 do sparse checkout thiếu `audit/facade_fp.json` |
| Toàn bộ `tests/net`, loader chuẩn, concurrency 1 | 500/500 pass |
| Phone/map/stamps/UI3 tokens + Phone C regression | 85/85 pass |
| Coach/story/solo/resume/touch liên quan | 51/51 pass |
| `tools/gen_ui3_tokens.mjs --check` | exit 0 |
| `npm test` trong `server` | 892 tổng: 888 pass, 4 skip, 0 fail; SO-9 cũng pass |
| Diag lite/full | exit 0, bất biến đạt, 0 lỗi JS; Radeon 890M, TIER 1/3 |
| Browser riêng `tools/qa/ui3_qphone_a.mjs` | 16/16 màn Home/Map/Quests/Stamps, ngày/đêm × PC1280×720/cảm ứng390×844; 0 lỗi JS/HTTP, contrast ≥4.5:1, đích chạm ≥44px, không tràn ngang; 13 app mỗi thiết bị có đường Back/Home, cảm ứng ngang844×390 phủ đủ màn |
| Pages dry build | exit 0: 3.158 tệp, 1.322,2 MB, phần lớn nhất24MB; SHA đúng merge commit |
| `git diff --check`, dấu conflict | sạch, không có marker |

Lệnh build: `node tools/build_pages.mjs --out C:/Users/Admin/hp-world-work/rel/dist-merge --json`. Đây chỉ là bản dựng cục bộ, không phát hành.

Diag chạy qua `gpulock` + `.sh`, các cổng15950/15952/15954; browser Phone A dùng15956. Lượt source-only đầu thiếu asset trong sparse checkout; lượt artifact-only tiếp theo đạt0JS nhưng HTTP còn hỏi GLB nguyên đã được Pages tách part. Lượt chốt dùng server QA-only ngoài repo: ưu tiên source hiện tại, fallback asset từ dry build, hỗ trợ ghép part cho URL GLB nguyên. Lượt này đạt lite/full0JS, không404; không sửa sản phẩm để né lỗi. Browser riêng dùng source + asset fallback có sẵn trong harness và cũng không có HTTP thất bại. Các tiến trình server/Chrome của lượt đã đóng, không còn listener15950–15959; không dùng9600–9699.

## Bằng chứng ngoài repo

Gốc: `C:/Users/Admin/hp-world-work/phaseD/`.

- `ui3b5-nodecheck.log`, `ui3b5-pages-wave7.log`, `ui3b5-net.log`, `ui3b5-phone-tests.log`, `ui3b5-related.log`, `ui3b5-server.log`, `ui3b5-build.log`.
- Diag chốt: `ui3b5-diag-merged/diag-lite.log`, `diag-full.log`; script `ui3b5-diag-merged.sh`, server `ui3b5-serve.mjs`. Giữ cả các lượt trước để đối chiếu.
- Browser riêng: `ui3b5-phone/browser.json`, ảnh game/crop/reference/comparison; lệnh ghi trong `ui3b5-phone.sh`, log `ui3b5-phone-browser.log`. JSON xác nhận revision đúng `b801a7b7` và `complete:true`.

Không đo hiệu năng/A-B, không tạo tác tử con, không push/deploy/phát hành, không in hoặc commit khóa. Báo cáo được commit riêng sau merge; không đổi sản phẩm sau kiểm chứng.

STATUS: ready
