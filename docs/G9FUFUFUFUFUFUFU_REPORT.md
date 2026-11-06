# G9FUFUFUFUFUFUFU — két Fleet ở mọi chiều rộng và baseline 390px mới

Ngày 2026-11-06, base hộp `14d8490` (snapshot noibo), checkout ban đầu sạch. Đọc `/work/attach/primer/PROJECT_PRIMER.md` trước thao tác. Bằng chứng: `/work/evidence/G9FUFUFUFUFUFUFU/`; summary trước lượt được giữ tại `baseline/jobs-out-summary.json`.

`css/ui3/apps4.css` bỏ đúng gate `@media(min-width:601px)` của selector `#phone .u3-apps4-fleet .a4-fleet-till .a4-primary:disabled`. Nút Thu tiền khi két 0 đ dùng `border-color:var(--line);box-shadow:none` ở mọi chiều rộng. Nâng tầng vẫn dùng primary. Phần sửa mã chỉ gồm rule này và comment kèm theo; `js/`, Activities tabs, chess Board host API v1, fishing/kite hold split, runner/fixture/test đều giữ nguyên.

Lệnh kiểm chính (mỗi lượt chỉ một Chromium, DOM-only):

```sh
CHROME_PATH=/usr/bin/chromium PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs G9_PHONE_OUT=/work/evidence/G9FUFUFUFUFUFUFU/baseline/phone node --test --test-reporter=tap tests/v2/g9_phone.test.mjs
CHROME_PATH=/usr/bin/chromium PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs G9_PHONE_OUT=/work/evidence/G9FUFUFUFUFUFUFU/candidate/phone node --test --test-reporter=tap tests/v2/g9_phone.test.mjs
node --test --test-reporter=tap tests/ui3_apps4.test.mjs
node /work/evidence/G9FUFUFUFUFUFUFU/inspect-styles.mjs
node /work/evidence/G9FUFUFUFUFUFUFU/desktop-capture.mjs
```

Phone đạt 4/4 ở base và candidate; UI3apps4 đạt 3/3, không fail/skip. Chromium `156.0.8078.73` chạy đủ 8 tổ hợp VI/EN × ngày/đêm × 390×540/960×540, 960 mẫu contrast (ngưỡng 4,5; min ngày 5,231093864655697 / đêm 5,615632711440831), shell 8 tổ hợp/24 PNG và replay sau mất phản hồi. Không pageerror, console error hoặc request hỏng. Populated 960×720 đủ 8 card; shell/header cố định, document scroll 0, screen cuộn 1118px, nút mua cuối chạm được.

Kiểm computed style trên app/CSS production ở 390, 600, 601, 960px × ngày/đêm đạt 8/8: nút Thu tiền disabled có border bằng token `--line`, shadow `none`; style Thu tiền enabled và Nâng tầng bằng base; Nâng tầng giữ class primary và nền `--accent`. Kết quả thô ở `computed-styles.json`. Đây là kiểm giao diện trong hộp, không phải lượt host hay bằng chứng GPU.

Bốn frame **baseline 390px mới — AWAITING_OWNER_APPROVAL**, được chụp lại từ candidate ở két 0 đ và đã mở xem trong hộp:

| Ngôn ngữ / theme | Frame 390×540 mới | SHA-256 (12 ký tự đầu) |
|---|---|---|
| VI / ngày | [390-vi-day.png](/work/evidence/G9FUFUFUFUFUFUFU/candidate/phone/390-vi-day.png) | `a459faa2e071` |
| VI / đêm | [390-vi-night.png](/work/evidence/G9FUFUFUFUFUFUFU/candidate/phone/390-vi-night.png) | `7e213cae5074` |
| EN / ngày | [390-en-day.png](/work/evidence/G9FUFUFUFUFUFUFU/candidate/phone/390-en-day.png) | `2df9de6199e7` |
| EN / đêm | [390-en-night.png](/work/evidence/G9FUFUFUFUFUFUFU/candidate/phone/390-en-night.png) | `955d286c7cda` |

`new-baselines-390.json` liệt kê đầy đủ đường dẫn và SHA-256 của 4 frame trên cùng 24 frame shell vừa chụp lại: `candidate/phone/shell/<vi|en>-<day|night>-<half|full>-<till|vehicles|buy>.png`. Cả 24 frame shell giống byte base (két trong fixture shell đang có tiền); đã mở thêm 4 frame `*-full-vehicles.png` để xác nhận Nâng tầng giữ màu primary. Việc xem ảnh trong hộp không thay việc chủ dự án duyệt baseline mới.

Bộ baseline **960px được giữ nguyên**, không đề xuất thay bằng ảnh candidate. Năm frame cũ (4 ảnh 960×540 và populated 960×720) nằm trong `baseline/phone/`, có đường dẫn/hash tại `retained-baselines-960.json`. So hai lượt độc lập được 4/5 ảnh 960px giống byte; riêng `960-en-day.png` lệch 26 pixel, tối đa 2/255 mỗi kênh, tại viền thông báo Saved (x314–645, y77–79), ngoài két. Lặp cả base và candidate vẫn đạt phone 4/4 mỗi lượt; toàn bộ ảnh/log lặp được giữ tại `baseline-repeat/` và `candidate-repeat/`, không ghi đè lần đầu. Sai khác raster giữa các lượt độc lập chưa xác định nguyên nhân.

Để kiểm riêng ảnh EN/ngày bị lệch, `desktop-capture.mjs` giữ nguyên DOM, trạng thái, viewport và thay stylesheet base bằng candidate ngay trên cùng trang đã hoàn tất journey. Hai PNG 960×540 trong `controlled-desktop/` giống nguyên byte, SHA-256 `9421dee5e8764ed3599e6dad5a5f5785544eb9cbbcba3ecba8726a0942b62c5e`, không lỗi JS/request. Không nhận so byte độc lập là 5/5; `frame-parity*.json`, `pixel-diff.json` và `controlled-desktop/summary.json` giữ bằng chứng riêng. Đã xem thêm ảnh populated và cả hai ảnh 960 EN/ngày ban đầu.

Theo yêu cầu HOST-ONLY, không thử INPUTS/gpulock, GPU/software driver, diag hoặc phone host trong hộp. Claude/chủ dự án chuẩn bị `assets/lechan.glb` từ `assets-storage`, cùng các input host còn lại và chạy các lệnh tại [G9FU_GPU.md](G9FU_GPU.md). `jobs-out/G9FU/summary.json` giữ `hardwareProof=false`, `gpu.executed=false`, `phone.host.status=NOT_RUN`, `phone.host.source='not-run'`. Kết quả local là `phone.source='box-run'`; chỉ recorder chạy thực tế trên host mới ghi `source:'host-run'`. Các lỗi GPU/software và preflight của lượt cũ vẫn được đánh dấu là lịch sử; không có kết quả host mới trong lượt này.

TAP/exit code, source hash, đối chiếu ảnh, kiểm style và nhận xét ảnh nằm trong bằng chứng, tổng hợp ở `validation.json`. Không cài dependency hoặc thêm asset. `git diff --check` đạt; commit gồm CSS, tài liệu, KNOWLEDGE và summary.

STATUS: PARTIAL — polish và QA trong hộp PASS; baseline 390px mới chờ chủ dự án duyệt; GPU/diag và phone host để Claude/chủ dự án chạy trên host.
