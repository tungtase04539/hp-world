# CIFIX90 — sửa phụ thuộc sampler bị thiếu trong Pages

## Base và phạm vi

- Worktree: `/Users/macstudio/hp-world-work/macq/wt/CIFIX90`, nhánh `mac/CIFIX90`.
- Base ghim: `c28a44a791756b2cd2d84ce66661e4c6b9e49676`; HEAD ban đầu đúng base, cây sạch. Không dùng ref `noibo` cục bộ.
- Đọc `CLAUDE.md`, mục GSAMPFFUF trong `KNOWLEDGE.md` và các attachment `orig_spec.md`, `failures.txt`, `ids.txt`, `culprit.diff`, `culprit_log.txt` qua MAC_ATTACH.
- Môi trường: macOS Apple Silicon arm64, Node v24.22.2, dependency cài sẵn; chứng cứ ở `/Users/macstudio/hp-world-work/jobs-out/CIFIX90` (E), fixture tạm dưới `E/tmp`.
- Không chạy full suite, không fetch/install, không push/deploy, không dùng child agent, không thay asset/ASSETS_SHA hay `tools/ai`.

## Nguyên nhân gốc

Merge GSAMPFFUF2c `531f7efb1855451e18a406bd23bc9b6f26b272a5` thêm `js/gfx/caps.js` với import JSON tĩnh từ `../../docs/gfx/sampler_budget.json` (`culprit.diff:6767`). `samplerNeed` và `pickKitBanks` dùng ledger này để quyết định ngân sách shader. Node chạy trên source tree tìm thấy ledger, nên `tests/gfx/sampler_budget.test.mjs` vẫn đạt 42/42 trên base.

Pages chỉ phát hành các đường dẫn allowlist; `tools/pages_manifest.json` cấm `docs/**` vì tài liệu nội bộ. Bản dựng có `caps.js` nhưng thiếu đích import. Lệnh CZP2 gốc trên base ghim tái hiện đúng một missing edge như CI: 3 đạt, 1 hỏng, 0 skip. Đây là lỗi đóng gói runtime, không phải kỳ vọng CZP2 sai.

## Sửa đổi

- `js/gfx/caps.js:2`: dùng `./sampler_budget_data.js`; toàn bộ logic sampler/admission và diagnostic giữ nguyên.
- `tools/gfx/gen_sampler_budget.mjs:5`: producer xác định, lấy đúng `headroom`, `variants`, `atlasSavings` từ ledger đo shader hiện có. Chạy `node tools/gfx/gen_sampler_budget.mjs` sau khi cập nhật ledger.
- `js/gfx/sampler_budget_data.js:1`: module dữ liệu sinh sẵn, 47.206 byte; được wildcard `js/**/*.js` hiện có phát hành. Ledger gốc và manifest không đổi; không đưa `docs/**` vào bản dựng.
- `tests/pages/cifix90_sampler_release.test.mjs:1`: tự nạp register đầu tệp; dựng Git fixture theo include/exclude/deny thật, import mã đã transform từ release, so 960 hàng sampler (cả có/không atlas) và 3.960 cấu hình admission với ledger; kiểm byte sinh lại. Đối chứng giữ import docs phải tiếp tục bị từ chối.
- `KNOWLEDGE.md:1`: ghi nguyên nhân, producer và bẫy source-tree test đạt trong khi release thiếu module.

Ý định GSAMPFFUF2c được giữ: không thay số sampler, headroom, chọn bank, tier/profile, fallback `two-bank-legacy`, shell/shopfront publication guards hay trạng thái NO-GO của GSAMP. Báo cáo này chỉ nghiệm thu sửa hồi quy đóng gói.

## Kiểm thử trước/sau

Mọi lệnh dưới chạy từ gốc worktree, có timeout bên ngoài; `TMPDIR=E/tmp`. Lệnh selector có timeout tối thiểu 90 phút. Lệnh Node của CZP2 giữ nguyên như yêu cầu.

| Lệnh | Trước (đạt/hỏng/skip) | Sau (đạt/hỏng/skip) | Chứng cứ |
| --- | --- | --- | --- |
| `node --test --test-concurrency=1 tests/pages/czp2_release_refs.test.mjs` | 3/1/0 | Chờ kiểm tra trên commit sửa | `base-czp2.tap`, `final-czp2.tap` |
| `node --test tests/pages/cifix90_sampler_release.test.mjs` | 1/1/0 | 2/0/0 | `base-regression.tap`, `final-regression-plain.tap` |
| `node --import ./tests/net/register.mjs --test tests/pages/cifix90_sampler_release.test.mjs` | — | 2/0/0 | `final-regression-preload.tap` |
| `node --test tests/gfx/sampler_budget.test.mjs` | 42/0/0 | 42/0/0 | `base-sampler.tap`, `final-sampler.tap` |

Fails-on-base: regression mới đã chạy trước khi đổi production, trên HEAD `c28a44a…`; `git diff --quiet <base> -- js/gfx/caps.js docs/gfx/sampler_budget.json tools/pages_manifest.json` đạt. Ca đóng gói hỏng đúng missing edge docs, ca đối chứng vẫn đạt. Không gọi lỗi thiếu producer là bằng chứng đỏ.

## Regression selector

Plan: `TEST_SELECT_INFO base=c28a44a791756b2cd2d84ce66661e4c6b9e49676 changed=6 selected=624/1808 full=no graph_ms=1567 parsed=5208 reparsed=5208`. Chờ chạy tập đã chọn và ghi nguyên dòng `TEST_SELECT`.

## Test oracles updated

Không sửa test có sẵn; không đổi kỳ vọng, ngưỡng, skip hoặc guard. Chỉ thêm regression mới. Không có ngoại lệ oracle cần chứng minh.

## Incidental

Không có.

STATUS: NO-GO: đang hoàn tất kiểm thử và selector
