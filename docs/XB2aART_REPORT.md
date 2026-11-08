# XB2aART — dừng tại tiền điều kiện XB2c

Ngày: 2026-11-08. Base là root snapshot `e669601e972494020c27d8103717f0601cc31ef4`, được gắn tag local `noibo` trước kiểm tra. Không dùng lịch sử/ancestry, không push.

## Kết luận preflight

**Dừng trước triển khai theo stop rule của task.** `docs/XB2c_REPORT.md` tồn tại nhưng trạng thái cuối là NO-GO; task chỉ cho tiếp tục khi báo cáo này là GO hoặc PARTIAL với điều kiện về API runtime/cache/worker. Việc đủ các export không thay thế điều kiện trạng thái báo cáo. Không sửa báo cáo của owner XB2c để vượt gate.

Primer được đọc đầu tiên: `/work/attach/primer/PROJECT_PRIMER.md`. Đã đọc `CLAUDE.md`, `KNOWLEDGE.md` và kiểm đầu vào trên bytes của root/noibo. Script kiểm, kết quả từng tệp và bản sao hai báo cáo dependency nằm tại `/work/evidence/xb2aart/`.

| Gate | Kết quả | Raw |
| --- | --- | --- |
| Attachment theo MANIFEST.json | 79/79 đúng SHA-256 và số byte | `preflight.json`, `manifest.json` |
| REQUIRES trên noibo | 30/30 khớp | `preflight.json` |
| XB2bcFU STATUS | PARTIAL; cả hai dòng STATUS giống nhau | `XB2bcFU_REPORT.md`, `preflight.json` |
| XB2c STATUS được phép | FAIL — NO-GO | `XB2c_REPORT.md`, `preflight.json` |

Các dòng STATUS dùng nguyên văn từ base:

```text
docs/XB2bcFU_REPORT.md:3: STATUS: PARTIAL
docs/XB2bcFU_REPORT.md:339: STATUS: PARTIAL
docs/XB2c_REPORT.md:78: STATUS: NO-GO: XB2cH strict OFF T3 lệch1pixel; night T1 signsRight=0,799673<0,8; selector17lỗi nền
```

Các số trong dòng trạng thái XB2c là kết luận do owner ghi trên base, không phải số đo mới của lượt XB2aART. Phần đầu báo cáo XB2c có ghi hook đã nối lại sau follow-up; dòng STATUS cuối vẫn NO-GO, nên không đủ điều kiện dispatch này.

Hash của đầu vào và báo cáo dependency, tính bằng `preflight.mjs`:

| Tệp | SHA-256 |
| --- | --- |
| `PROJECT_PRIMER.md` | 0644e1c3e4ae8f77974e6aa46a1feb7dff6f6356fd810e53e394065f8db0fe2e |
| `XB2-in/MANIFEST.json` | 1741beca707a59a4aed22e48e77b26959d4e1a64c95b8dbc4ba56a61abb7abba |
| `docs/XB2bcFU_REPORT.md` | bcf59436e73815cc2e498cdcc82a76d6ebbd32934e5a2c493739c274b8dbaaeb |
| `docs/XB2c_REPORT.md` | 19ae95d68ea51fb0b92c284a48a26638b7729f7ce96aa926ced8836235209f41 |

Tái hiện preflight:

```sh
node /work/evidence/xb2aart/preflight.mjs
```

## Phạm vi đã làm và chưa làm

Chỉ tạo báo cáo này và evidence preflight ngoài repo. Không có thay đổi hình học, runtime, cache, budget, content, material, asset hoặc dữ liệu sinh. Không có kỹ thuật mới cần bổ sung KNOWLEDGE.

Theo thứ tự commit của task, các việc sau đều chưa bắt đầu vì gate thất bại:

1. Chuỗi `kitGeometry`, stale-card fallback, từ chối stale bake và chứng minh cache signature.
2. Khối/retrofit/góc vát Pháp.
3. Civic pavilion/mặt bằng và ngoại lệ clipping.
4. Crown/podium/tower cao tầng.
5. Quần thể đình chùa.
6. LOD1/LOD2 theo khối mới.
7. Generator-only plan/catalogue/fixture regeneration; các mục best effort cũng chưa làm.

Card decision vẫn là re-bake theo task khi dependency gate đạt; lượt này chưa chạy generator, sample bake hoặc publish. Không tuyên bố catalogue hiện tại fresh. Closure file list, hash chain, material ref/uid mới và constants provisional: chưa phát sinh.

## Kiểm tra và bằng chứng

Base suite/background jobs, cost `--core-caps`/`--all`, silhouette, red tests, X12/X13, night parity, ΔE, waterbfs và browser smoke không chạy: stop rule xảy ra trước giai đoạn đó. Không tạo worktree base hay khởi Chromium. Không có số liệu trước/sau hoặc acceptance 1–9 được nhận PASS từ lần kiểm này.

Hồi quy tài liệu được chạy riêng bằng selector của primer: `TEST_SELECT pass=75 fail=0 files=7 ms=69444 skip=5`. Raw: `test_select.txt`. Selector chọn 7 tệp; 5 skip là điều kiện môi trường/đầu vào của test hiện có, không được nhận PASS. Không có test thêm/sửa. Đây không phải nghiệm thu phần triển khai XB2aART.

Diff duy nhất so với noibo là báo cáo này; `diff-stat.txt` ghi kết quả `git diff --stat --cached noibo`.

## Still open và bàn giao

Cần owner hoàn tất hoặc làm rõ dependency XB2c và cung cấp base có `docs/XB2c_REPORT.md` thỏa stop rule, rồi dispatch lại XB2aART. Các thiếu sót art/placement đã liệt kê trong task vẫn còn nguyên; không coi lượt này là đã đóng chúng.

Các mục ngoài scope vẫn dành cho package tương ứng: parcel/yard và villa low-tier boundary, F11 row-wide end caps, DESIGN numeric-p, spectra, light-grid, legacy signs, cây/vườn, texture/atlas, thay budget và publishing cards.

Giới hạn của hộp không được dùng để giải thích gate dependency này. Khi triển khai lại, HOST vẫn cần real-GPU review qua gpulock, GPU time của tam giác mới, phone memory/soak, kiểm màu và full-art KTX2 bake/publish theo runbook; SwiftShader không chứng minh các mục đó. Base có nhánh `--check` trong `tools/gfx/material_budget.mjs`: giữ bước HOST **XB3 residency `material_budget --check` after merge** nếu lượt triển khai sau có thêm material binding; không chạy công cụ đó trong lượt này. Không có kit material ref/uid mới được dùng.

STATUS: NO-GO: XB2c chưa gộp
