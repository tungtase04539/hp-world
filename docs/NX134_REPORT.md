# NX134 — kiểm tra bàn phím và tên điều khiển điện thoại

Kết luận nghiệm thu: **NO-GO** vì lượt thật A2 là `PARTIAL`, exit 2, với 233 mục bao phủ chưa giải quyết và phần EN chưa quét hết khi chạm deadline. A1 đạt 19/19, không skip. Chỉ lỗi trả focus của Camera đã được xác nhận lại bằng CLI từ phiên mới; các quan sát khác giữ là candidate. 15 lỗi selected giống base/env không phải lý do NO-GO.

Nguồn dispatch: `ad37da55eb9216e1214e1d3bed643e2f106bee81`, ngày 11/11/2026. Nhánh làm việc: `mac/NYCb`. Đây là kiểm tra chức năng bằng CPU trên macOS arm64; không có kết luận GPU hoặc hiệu năng.

Công cụ mới `tools/qa/a11y_focus.mjs` xuất `auditPhoneFocus(page, options)` và không mở trình duyệt hoặc máy chủ khi import. Các tùy chọn API gồm `root`, `app`, `route`, `tab`, `state`, `lang`, `maxSteps`, `timeoutMs`, `screenshotsDir`, `closeSelectors`. Kết quả tách `findings`, `coverage`, `controls`, `focus`, `traces`, `counts`; trạng thái `PARTIAL` luôn chặn kết luận đầy đủ. Lượt đầu chọn toàn bộ điều khiển; trạng thái chưa đo đủ vẫn là PARTIAL. Replay độc lập dùng `focusSelectors` để lặp phép đo focus cho các điều khiển đã báo lỗi, vẫn đọc toàn bộ AX và chạy chu kỳ bàn phím; `focusScope` ghi rõ phạm vi này.

CLI sở hữu máy chủ `node:http` trên `127.0.0.1`, từ chối đường dẫn vượt thư mục, URL từ xa và cổng đã có chủ. Mã thoát: 0 = hoàn tất, không phát hiện lỗi; 1 = hoàn tất, có lỗi ứng dụng; 2 = thiếu bao phủ hoặc lỗi bộ kiểm tra. `--fixture` chạy cùng máy chủ thuộc công cụ. `--app`, `--lang`, `--state`, `--check` dùng để tái hiện một trạng thái; không thay thế lượt quét đầy đủ.

Trước import động `launch.mjs`, công cụ giải quyết Playwright đã cài, đặt `PW_PATH`, xác minh `PW_URL`, rồi chọn `CHROME_PATH` theo thứ tự yêu cầu. Lượt thật gọi `openGame({software:true, quality:'lite', port})`. Tiền kiểm xác nhận WebGL, solo, launcher và stylesheet sản phẩm đã nạp. Khi không khởi động được, trình duyệt cũ được đóng trước khi dùng host DOM với module/CSS thật và ngữ cảnh local bất hoạt; nhánh này luôn `PARTIAL`.

Tên lấy từ `Accessibility.getFullAXTree`, ghép theo `backendDOMNodeId`. Tab và Shift+Tab được điều khiển thật. Chu kỳ chỉ thành lỗi khi bỏ sót điều khiển khả dụng và không thoát được bằng Escape hoặc Back/Close tới được bằng bàn phím. Bao quanh Tab của modal là hợp lệ. Kiểu focus so sánh outline, shadow, border, background; nếu không đổi, công cụ so ảnh PNG cắt vùng trước/sau, có proxy focus-within và kiểm tra nền ảnh có chuyển động. Vùng bị che, ngoài màn hình hoặc không đo được là bao phủ chưa giải quyết. Nội dung trong details đóng và nền bị native modal làm inert không được nhận nhầm là điều khiển đang hiện.

Inventory lấy từ chính instance `/js/phone/registry.js` đã được trò chơi dùng, đối chiếu `PHONE_APPS`, `PHONE_GROUPS`, `V2_APPS`. Mở bằng P, Tab, Enter; chuyển tab bằng bàn phím; đổi VI/EN bằng `setLang` trong cùng phiên. Chọn xuất thân local ban đầu và đóng phần giới thiệu qua nút thật được ghi trong bằng chứng. Không thực thi mua, gửi hoặc nhận thưởng. Mỗi lỗi được mở lại và quét độc lập trước khi ghi kết quả checker. Kiểm tra trả focus về launcher bằng Escape và nút Close.

Các regression mới chạy trình duyệt CPU riêng, qua `envSkip` với tên Playwright/Chromium khi thiếu hạ tầng. Scanner bị thiếu hoặc hành vi sai luôn là lỗi, không được skip. Fixture đầu vào được giữ nguyên; regression được viết và chạy trước khi có scanner, lưu lỗi module thực trong `base-red.log`. Các regression bổ sung kiểm tra handoff máy ảnh, không tạo lỗi restoration khi chưa thực thi close, radio group native, input trong suốt với proxy được vẽ và animation không liên quan ở parent. Máy ảnh được quét trên surface thật và thoát qua điều khiển thật; không chụp/lưu ảnh trong ứng dụng.

Phạm vi chỉ gồm công cụ mới, test/fixture mới và báo cáo này. Không sửa ứng dụng, CSS, Activities, Board API v1, hành vi giữ phím câu cá/thả diều, thế giới hoặc renderer. Diag không áp dụng vì không đổi world/render. Bài học chờ nối vào sổ kiến thức nằm ở cuối báo cáo; `KNOWLEDGE.md` được giữ chỉ đọc.

<!-- NX134_EVIDENCE -->

## Bằng chứng nghiệm thu

Nguồn: `ad37da55eb9216e1214e1d3bed643e2f106bee81`. Tool SHA-256: `b9cb3142305f5996369100c5203e9d54efe86c335e4f0838934aa6655f4d2ee7`. Lượt thật: `live`, `PARTIAL`, exit `2`. Viewport 1280×720, cùng một phiên VI rồi EN.

Đầu vào MAC_ATTACH: `NYCb-in.tar` khớp checksum cung cấp, SHA-256 `d3a5c64fb4929d7d7f84fc04577d651a31cd5a05867855bbe38a0d7581adad2e`; xem `archive-check.json` và `inputs-check.log`. Chỉ tar đầu vào tự soạn được giải nén, không dùng evidence archive.

A1: 19/19 pass, 0 fail, 0 skip. Base đỏ là `ERR_MODULE_NOT_FOUND` của scanner chưa tồn tại. Fixture gốc giữ nguyên byte, SHA-256 `38a98283a6923c6b492797328a469b62c76f4f6947d77f568205baf44c75c90d`.

```sh
HP_TEST_STRICT=1 NX134_EVIDENCE_DIR=/Users/macstudio/hp-world-work/jobs-out/NYCb/evidence timeout 600s node --test tests/a11y/nx134_focus.test.mjs
timeout 1800s node tools/qa/a11y_focus.mjs --url http://127.0.0.1:8177/index.html --out /Users/macstudio/hp-world-work/jobs-out/NYCb/audit
timeout 120s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ad37da55eb9216e1214e1d3bed643e2f106bee81 --json > /Users/macstudio/hp-world-work/jobs-out/NYCb/selection.json
timeout 1800s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ad37da55eb9216e1214e1d3bed643e2f106bee81 --run > /Users/macstudio/hp-world-work/jobs-out/NYCb/selected.log 2>&1
```

A1 logs: `base-red.log`, `a1.log`; các trace `NX134_BAD`, `NX134_GOOD`, `NX134_PIXEL`, `NX134_INVISIBLE`, `NX134_CLOSE`, `NX134_BLUR_TRAP` nằm trong TAP. Bad = đúng unnamed-control + focus-trap; good/native/wrap/Close/pixel = không có lỗi; invisible = đúng một invisible-focus. CLI 0/1/2, strict reproducer, import an toàn, dependency thiếu và dọn cổng sau SIGTERM đều được kiểm bằng tiến trình thật.

A3: 36/1314 tệp, full=false. Không chạy toàn bộ bộ test.

```text
TEST_SELECT pass=362 fail=15 files=36 ms=530416 skip=10
```

Lỗi mới trong selected: 0. Cả 15 lỗi từ lượt selected đầu đã được tái hiện trên byte module Git của base, với filesystem tracked không đổi; xem `base-env-loader.mjs`, `base-env-v2.log`, `base-env-pages.log`, `base-env-v2-modules.jsonl`, `base-env-modules.jsonl`, `base-comparison.json`. `base-error-comparison.json` xác nhận trùng tên, vị trí, thông điệp lỗi đầu tiên, code và operator cho đủ 15 lỗi ở lượt cuối. Không sửa assertion. Watcher chỉ dọn các interval fixture thuộc tiến trình I1e sau lỗi /proc; xem `selected-cleanup.json`.

| base/env | Số lỗi | Nguyên nhân / bằng chứng |
|---|---:|---|
| E10 | 1 | Input host chưa có gate ở test NPC có sẵn; cùng assertion trên base. |
| NX87 | 5 | `prctl` không có trên Darwin; cùng lỗi supervisor trên base. |
| I1e | 1 | Supervisor phụ thuộc `/proc`; cùng lỗi và fixture interval trên base. |
| NX07 | 2 | Supervisor fixture Linux, cùng assertion trên base. |
| NX75 | 4 | Chỉ hỗ trợ Linux `/proc`/subreaper; cùng lỗi trên base. |
| Pages | 2 | Các refusal source-context đã có; base giống nhau. Test guard dùng dry-run và stub, không phát hành. |

Các lỗi base/env không được dùng riêng để kết luận NO-GO cho NYCb. Kết luận dưới đây dựa vào A1, checker mới và bao phủ A2.

A4 và hợp đồng:

```sh
timeout 30s node /Users/macstudio/hp-world-work/jobs-out/NYCb/inputs/check.mjs requires ad37da55eb9216e1214e1d3bed643e2f106bee81
timeout 30s node /Users/macstudio/hp-world-work/jobs-out/NYCb/inputs/check.mjs provides
timeout 30s node /Users/macstudio/hp-world-work/jobs-out/NYCb/inputs/check.mjs scope ad37da55eb9216e1214e1d3bed643e2f106bee81
timeout 120s node /Users/macstudio/hp-world-work/jobs-out/NYCb/inputs/check.mjs brands ad37da55eb9216e1214e1d3bed643e2f106bee81
timeout 30s git diff --stat ad37da55eb9216e1214e1d3bed643e2f106bee81
```

Kết quả/lệnh gốc được lưu ở `requires.log`, `provides.log`, `scope.log`, `brands.log`, `diff-stat.txt`, `allowlist-diff.txt`, `validation.json`. REQUIRES gồm 16 export của registry/apps/routes/launch/i18n/env gate/brand scanner; Provides là `auditPhoneFocus`. Kết quả A4: PASS tất cả gate. Diff có 18 tệp mới trong allowlist; không đổi world/render, nên diag không áp dụng.

## Native và tiền kiểm

Playwright: `/Users/macstudio/hp-world-work/mac-kit/runtime/node_modules/playwright-core/index.mjs`; PW_URL: `file:///Users/macstudio/hp-world-work/mac-kit/runtime/node_modules/playwright-core/index.mjs`. Binary: `/Users/macstudio/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`, nguồn `CHROME_PATH`. Các ứng viên và tồn tại được ghi tại `audit/environment.json`.

WebGL=true; solo=true; TIER=1. Renderer được giữ nguyên trong `audit/preflight.json`: đây là WebGL phần mềm, chỉ dùng cho chức năng. Các stylesheet bắt buộc đều được tiền kiểm. Không có kết luận GPU, FPS hay hiệu năng.

Một lượt phát triển có filter sai với `tokens.css`; đã thêm regression, sửa filter và tiền kiểm stylesheet. Thư mục `audit-invalid-styles` là bằng chứng không hợp lệ, không được dùng làm lỗi ứng dụng. Những lượt phát triển bị dừng nằm riêng, không thay cho lượt cuối `audit/`.

## Inventory và bảng bao phủ

Instance registry: `/js/phone/registry.js`; 22 app hiện trong solo; 52 trạng thái được kiểm. Có 102 lần kiểm tra trả focus đã thực thi. Online-only là hidden-solo với lý do và việc theo sau, không giả lập online. Các alias compatibility bị ẩn có thể có tab placeholder trong app unified; bảng trạng thái bên dưới ghi đúng các tab thực sự hiện.

| App | Tab/alias | Nguồn | Trạng thái inventory | Lý do / theo sau |
|---|---|---|---|---|
| maps | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| quests | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| messages | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| friends | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| wallet | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| tour-stamps | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| talents | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| club | — | PHONE_APPS | hidden-solo | Production registry/soloOk excludes this entry in local solo Audit the real online app in a later authorized online lane |
| home | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| quan | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| activities | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| photo | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| settings | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| guide | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| wardrobe | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| jobs4 | — | V2_APPS | visible | same-instance visiblePhoneApps()  |
| shop4 | — | V2_APPS | visible | same-instance visiblePhoneApps()  |
| fleet | — | V2_APPS | visible | same-instance visiblePhoneApps()  |
| house | — | V2_APPS | visible | same-instance visiblePhoneApps()  |
| so | — | V2_APPS | visible | same-instance visiblePhoneApps()  |
| album | — | V2_APPS | visible | same-instance visiblePhoneApps()  |
| rep | — | V2_APPS | hidden-solo | Production registry/soloOk excludes this entry in local solo Audit the real online app in a later authorized online lane |
| origin | — | V2_APPS | visible | same-instance visiblePhoneApps()  |
| npc-contacts | — | V2_APPS | visible | same-instance visiblePhoneApps()  |
| quests | tour | PHONE_GROUPS | required-tab | Reconcile with actual rendered app-owned or compatibility tabs  |
| quests | resident | PHONE_GROUPS | required-tab | Reconcile with actual rendered app-owned or compatibility tabs  |
| messages | story | PHONE_GROUPS | required-tab | Reconcile with actual rendered app-owned or compatibility tabs  |
| messages | mail | PHONE_GROUPS | hidden-solo | PHONE_GROUPS explicitly online-only Audit with a real online session in a later package |
| messages | calls | PHONE_GROUPS | hidden-solo | PHONE_GROUPS explicitly online-only Audit with a real online session in a later package |
| friends | contacts | PHONE_GROUPS | required-tab | Reconcile with actual rendered app-owned or compatibility tabs  |
| friends | together | PHONE_GROUPS | hidden-solo | PHONE_GROUPS explicitly online-only Audit with a real online session in a later package |
| friends | classmates | PHONE_GROUPS | hidden-solo | PHONE_GROUPS explicitly online-only Audit with a real online session in a later package |
| friends | groups | PHONE_GROUPS | hidden-solo | PHONE_GROUPS explicitly online-only Audit with a real online session in a later package |

| App | Ngôn ngữ | State | Tab | Controls | Findings | Chưa giải quyết | Kết quả |
|---|---|---|---|---:|---:|---:|---|
| phone-home | vi | initial | — | 32 | 0 | 0 | COMPLETE |
| maps | vi | initial | — | 22 | 0 | 2 | PARTIAL |
| quests | vi | tab-0 | Chuyến làm quen | 18 | 0 | 0 | COMPLETE |
| quests | vi | tab-1 | Hằng ngày | 25 | 0 | 0 | COMPLETE |
| quests | vi | tab-2 | Tuỳ chọn | 23 | 0 | 0 | COMPLETE |
| quests | vi | group-resident | Chuyến làm quen | 23 | 0 | 0 | COMPLETE |
| messages | vi | tab-0 | Tất cả | 9 | 1 | 0 | COMPLETE |
| messages | vi | tab-1 | Bạn bè | 8 | 1 | 0 | COMPLETE |
| messages | vi | tab-2 | Hội | 8 | 1 | 0 | COMPLETE |
| messages | vi | tab-3 | Thư quà | 8 | 0 | 0 | COMPLETE |
| friends | vi | tab-0 | Bạn bè | 6 | 0 | 0 | COMPLETE |
| friends | vi | tab-1 | Người đã gặp | 6 | 0 | 0 | COMPLETE |
| friends | vi | tab-2 | Gợi ý | 5 | 0 | 0 | COMPLETE |
| wallet | vi | initial | — | 12 | 0 | 0 | COMPLETE |
| tour-stamps | vi | initial | — | 9 | 0 | 0 | COMPLETE |
| talents | vi | tab-0 | Cây thiên phú | 22 | 0 | 0 | COMPLETE |
| talents | vi | tab-1 | Nhiệm vụ nhóm | 9 | 0 | 0 | COMPLETE |
| talents | vi | tab-2 | Hồ sơ | 11 | 0 | 0 | COMPLETE |
| home | vi | initial | — | 8 | 0 | 0 | COMPLETE |
| quan | vi | initial | — | 8 | 0 | 0 | COMPLETE |
| activities | vi | tab-0 | Đời sống phố | 17 | 0 | 1 | PARTIAL |
| activities | vi | tab-1 | Câu cá & diều | 50 | 2 | 4 | PARTIAL |
| activities | vi | tab-2 | Bàn cờ | 8 | 0 | 4 | PARTIAL |
| photo | vi | initial | — | 21 | 0 | 9 | PARTIAL |
| settings | vi | initial | — | 36 | 0 | 30 | PARTIAL |
| guide | vi | initial | — | 8 | 0 | 6 | PARTIAL |
| wardrobe | vi | initial | — | 28 | 0 | 13 | PARTIAL |
| jobs4 | vi | initial | — | 14 | 0 | 0 | COMPLETE |
| shop4 | vi | initial | — | 15 | 0 | 2 | PARTIAL |
| fleet | vi | initial | — | 3 | 0 | 0 | COMPLETE |
| house | vi | initial | — | 8 | 0 | 2 | PARTIAL |
| so | vi | initial | — | 10 | 0 | 5 | PARTIAL |
| album | vi | initial | — | 5 | 0 | 0 | COMPLETE |
| origin | vi | initial | — | 2 | 0 | 0 | COMPLETE |
| npc-contacts | vi | initial | — | 4 | 0 | 0 | COMPLETE |
| phone-home | en | initial | — | 34 | 0 | 19 | PARTIAL |
| maps | en | initial | — | 22 | 0 | 13 | PARTIAL |
| quests | en | tab-0 | City tour | 18 | 0 | 13 | PARTIAL |
| quests | en | tab-1 | Daily | 25 | 0 | 20 | PARTIAL |
| quests | en | tab-2 | Optional | 23 | 0 | 18 | PARTIAL |
| quests | en | group-resident | City tour | 23 | 0 | 18 | PARTIAL |
| messages | en | tab-0 | All | 9 | 0 | 3 | PARTIAL |
| messages | en | tab-1 | Friends | 8 | 0 | 3 | PARTIAL |
| messages | en | tab-2 | Club | 8 | 0 | 3 | PARTIAL |
| messages | en | tab-3 | Gifts | 8 | 0 | 2 | PARTIAL |
| friends | en | tab-0 | Friends | 6 | 0 | 2 | PARTIAL |
| friends | en | tab-1 | People met | 6 | 0 | 2 | PARTIAL |
| friends | en | tab-2 | Suggestions | 5 | 0 | 1 | PARTIAL |
| wallet | en | initial | — | 12 | 0 | 9 | PARTIAL |
| tour-stamps | en | initial | — | 9 | 0 | 1 | PARTIAL |
| talents | en | tab-0 | Talent tree | 22 | 0 | 17 | PARTIAL |
| talents | en | tab-1 | Group missions | 9 | 0 | 6 | PARTIAL |
| talents | en | tab-2 | Profile | — | — | 1 | Chưa quét sau lỗi mount/navigation/harness |
| home | en | chưa quét | — | — | — | 1 | Chưa có bằng chứng; xem lỗi harness/deadline |
| quan | en | chưa quét | — | — | — | 1 | Chưa có bằng chứng; xem lỗi harness/deadline |
| activities | en | chưa quét | — | — | — | 1 | Chưa có bằng chứng; xem lỗi harness/deadline |
| photo | en | chưa quét | — | — | — | 1 | Chưa có bằng chứng; xem lỗi harness/deadline |
| settings | en | chưa quét | — | — | — | 1 | Chưa có bằng chứng; xem lỗi harness/deadline |
| guide | en | chưa quét | — | — | — | 1 | Chưa có bằng chứng; xem lỗi harness/deadline |
| wardrobe | en | chưa quét | — | — | — | 1 | Chưa có bằng chứng; xem lỗi harness/deadline |
| jobs4 | en | chưa quét | — | — | — | 1 | Chưa có bằng chứng; xem lỗi harness/deadline |
| shop4 | en | chưa quét | — | — | — | 1 | Chưa có bằng chứng; xem lỗi harness/deadline |
| fleet | en | chưa quét | — | — | — | 1 | Chưa có bằng chứng; xem lỗi harness/deadline |
| house | en | chưa quét | — | — | — | 1 | Chưa có bằng chứng; xem lỗi harness/deadline |
| so | en | chưa quét | — | — | — | 1 | Chưa có bằng chứng; xem lỗi harness/deadline |
| album | en | chưa quét | — | — | — | 1 | Chưa có bằng chứng; xem lỗi harness/deadline |
| origin | en | chưa quét | — | — | — | 1 | Chưa có bằng chứng; xem lỗi harness/deadline |
| npc-contacts | en | chưa quét | — | — | — | 1 | Chưa có bằng chứng; xem lỗi harness/deadline |

## Phát hiện và checker

1 lỗi đã xác nhận qua replay trong lượt quét và lệnh CLI từ phiên mới; 1 checker thất bại đúng vì tái hiện lỗi. 5 quan sát ban đầu chưa được xác nhận đầy đủ, chỉ được ghi là candidate/coverage. Thành công phát hiện lỗi không đồng nghĩa ứng dụng đạt accessibility. Không thêm test CI đỏ cố định cho lỗi ứng dụng.

| ID | App / ngôn ngữ / state | Loại | Selector | AX name | Checker |
|---|---|---|---|---|---|
| focus-restore-ed335f3631759796 | photo/vi/initial | focus-restore | `#phoneLauncher` | Mở điện thoại · 3 thông báo | exit 1; executed=true; reproduced=true |

### focus-restore-ed335f3631759796

Role: button; backend DOM node: 70. Keys, AX matching và bằng chứng gốc ở `audit/audit.json`; replay độc lập ở `checks` của JSON.

```sh
timeout 1800s node tools/qa/a11y_focus.mjs --url 'http://127.0.0.1:8177/index.html' --app 'photo' --lang vi --state initial --check focus-restore-ed335f3631759796 --out '/Users/macstudio/hp-world-work/jobs-out/NYCb/audit/repro/focus-restore-ed335f3631759796'
```

Checker: FAIL (launcher focus restoration); exit 1.

Bằng chứng trả focus: {"checks":[{"method":"Escape","expected":"#phoneLauncher","actual":"body > section:nth-of-type(3) > div:nth-of-type(1) > button:nth-of-type(1)","hidden":true,"traces":[{"key":"Escape","before":"body > section:nth-of-type(3) > div:nth-of-type(1) > button:nth-of-type(1)","after":"body > section:nth-of-type(3) > div:nth-of-type(1) > button:nth-of-type(1)"}]},{"method":"Close","expected":"#phoneLauncher","actual":"body > section:nth-of-type(3) > div:nth-of-type(1) > button:nth-of-type(1)","hidden":true,"traces":[{"key":"Enter","after":"body > section:nth-of-type(3) > div:nth-of-type(1) > button:nth-of-type(1)"}]}]}.

### CLI tái hiện từ phiên mới

Các lệnh dưới đây được thực thi riêng sau lượt đầy đủ. Checker exit 1 xác nhận assertion accessibility thất bại. Process exit 2 vẫn là thiếu bao phủ và không được đổi thành một lượt hoàn tất.

| ID | Process exit | Checker | Replay checker | Tái hiện | Log / JSON |
|---|---:|---:|---:|---|---|
| focus-restore-ed335f3631759796 | 2 | 1 | 1 | true | `strict-repro-logs/focus-restore-ed335f3631759796.log`; `audit/repro/focus-restore-ed335f3631759796/audit.json` |
| invisible-focus-8b49839ab2be81b0 | 2 | 2 | — | false | `strict-repro-logs/invisible-focus-8b49839ab2be81b0.log`; `audit/repro/invisible-focus-8b49839ab2be81b0/audit.json` |

Lệnh gốc và mã thoát được lưu trong `strict-repro.json`; mỗi lỗi đã xác nhận có nguyên lệnh ở trên. Candidate thất bại ở phiên mới được giữ là chưa xác nhận, ngay cả khi replay trong lượt đầu từng báo lỗi.

Camera: từ launcher dùng P, Tab tới Camera, Enter; sau đó Escape hoặc Tab tới nút Back/Close thật và Enter. Kỳ vọng focus về `#phoneLauncher`; trace ghi focus còn ở nút thuộc surface camera đã đóng. Không thực thi nút chụp ảnh.

Phiên mới của Messages chỉ có 9 điều khiển ở tab-0, trong khi lượt đầy đủ có 18; strict `--check` đã từ chối khi finding không xuất hiện. Đây là thiếu tái hiện ngữ cảnh, không phải kết luận ứng dụng đã hết lỗi.

Quan sát bổ sung trong các phiên tái hiện (không cộng vào sáu quan sát của lượt đầy đủ):

| ID | App / language / state | Loại | Checker | Kết luận |
|---|---|---|---:|---|
| invisible-focus-c27df71fa57f9b98 | photo/vi/initial | invisible-focus | 2 | candidate chưa xác nhận; xem `audit/repro/focus-restore-ed335f3631759796/audit.json` và `strict-repro.json` |

## Giới hạn và phần chưa hoàn tất

233 mục coverage chưa giải quyết. Đây là thiếu bằng chứng, không tự chuyển thành invisible-focus hoặc ứng dụng PASS. Chi tiết đầy đủ và ảnh cần thiết ở `audit/audit.json`, `audit/audit.md`, `audit/screenshots/`.

| App | Ngôn ngữ | State/tab | Code | Selector | Lý do |
|---|---|---|---|---|---|
| maps | vi | initial | focus-unmeasurable | `#map2Labels > button:nth-of-type(2)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":1009,"y":414,"width":44,"height":44},"blocker":{"tag":"BUTTON","id":"map2SheetHandle","class":""}} |
| maps | vi | initial | focus-unmeasurable | `#map2Labels > button:nth-of-type(3)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":895,"y":567,"width":44,"height":44},"blocker":{"tag":"DIV","id":"map2Sheet","class":""}} |
| messages | vi | tab-1 | finding-not-reproduced | `#phoneScreen > section > label > input` | focus-trap-918e5f22d526a5b4 |
| messages | vi | tab-2 | finding-not-reproduced | `#phoneScreen > section > label > input` | focus-trap-1f76222a4e421c4b |
| activities | vi | tab-0 | focus-unmeasurable | `#a4-activity-panel > section > div > div:nth-of-type(2) > article:nth-of-type(4) > button` | Pixel baseline was moving |
| activities | vi | tab-1 | focus-unmeasurable | `#a4-activity-panel > section > section:nth-of-type(3) > section > article:nth-of-type(7) > button` | Pixel baseline was moving |
| activities | vi | tab-1 | focus-unmeasurable | `#a4-activity-panel > section > article:nth-of-type(1) > button` | Pixel baseline was moving |
| activities | vi | tab-1 | focus-unmeasurable | `#a4-activity-panel > section > article:nth-of-type(2) > button` | Page.captureScreenshot exceeded 343ms |
| activities | vi | tab-1 | scanner-failure | `—` | State audit deadline exceeded |
| activities | vi | tab-1 | finding-not-reproduced | `#a4-activity-panel > section > section:nth-of-type(1) > article:nth-of-type(2) > button` | invisible-focus-2ce4cb227bdc822e |
| activities | vi | tab-1 | finding-not-reproduced | `#a4-activity-panel > section > section:nth-of-type(1) > article:nth-of-type(3) > button` | invisible-focus-1a42594ce21f15e8 |
| activities | vi | tab-2 | focus-unmeasurable | `#a4-activity-ban-co` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":45,"y":8,"width":8,"height":96},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| activities | vi | tab-2 | focus-unmeasurable | `#a4-activity-panel > article:nth-of-type(1) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":17,"y":23,"width":44,"height":66},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| activities | vi | tab-2 | focus-unmeasurable | `#a4-activity-panel > div > article:nth-of-type(1) > aside > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":40,"width":44,"height":32},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| activities | vi | tab-2 | focus-unmeasurable | `#a4-activity-panel > div > article:nth-of-type(2) > aside > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":40,"width":44,"height":32},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| photo | vi | initial | focus-unmeasurable | `body > section:nth-of-type(3) > div:nth-of-type(1) > button:nth-of-type(1)` | locator.scrollIntoViewIfNeeded: Timeout 3997.8910000000615ms exceeded. Call log:   - attempting scroll into view action   -   waiting for element to be stable  |
| photo | vi | initial | focus-unmeasurable | `body > section:nth-of-type(3) > div:nth-of-type(1) > button:nth-of-type(3)` | Pixel baseline was moving |
| photo | vi | initial | focus-unmeasurable | `body > section:nth-of-type(3) > div:nth-of-type(3) > div:nth-of-type(1) > label:nth-of-type(2) > input` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":6.328125,"y":-255,"width":1,"height":1},"blocker":{"tag":"CANVAS","id":"scene","class":""}} |
| photo | vi | initial | focus-unmeasurable | `body > section:nth-of-type(3) > div:nth-of-type(3) > div:nth-of-type(2) > label:nth-of-type(1) > input` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":21,"y":-197,"width":1,"height":1},"blocker":{"tag":"BUTTON","id":"","class":"pc-btn a4-photo-library"}} |
| photo | vi | initial | focus-unmeasurable | `body > section:nth-of-type(3) > div:nth-of-type(3) > div:nth-of-type(3) > label:nth-of-type(1) > input` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":16,"y":-132,"width":1,"height":1},"blocker":{"tag":"BUTTON","id":"","class":"pc-btn a4-photo-library"}} |
| photo | vi | initial | focus-unmeasurable | `body > section:nth-of-type(3) > section:nth-of-type(2) > details > summary` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":16,"y":0,"width":24,"height":60},"blocker":{"tag":"use","id":"","class":""}} |
| photo | vi | initial | focus-unmeasurable | `body > section:nth-of-type(3) > section:nth-of-type(2) > details > select` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":17,"width":283,"height":21},"blocker":{"tag":"CANVAS","id":"scene","class":""}} |
| photo | vi | initial | focus-unmeasurable | `body > section:nth-of-type(3) > section:nth-of-type(2) > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":4,"width":103.234375,"height":48},"blocker":{"tag":"CANVAS","id":"scene","class":""}} |
| photo | vi | initial | focus-unmeasurable | `body > section:nth-of-type(3) > section:nth-of-type(2) > button:nth-of-type(2)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":4,"width":80.15625,"height":48},"blocker":{"tag":"CANVAS","id":"scene","class":""}} |
| settings | vi | initial | focus-unmeasurable | `#phoneScreen > section > div > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":23,"y":16,"width":33.0625,"height":80},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| settings | vi | initial | focus-unmeasurable | `#phoneScreen > section > section:nth-of-type(1) > div > div > label:nth-of-type(1) > input` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":11,"y":56,"width":1,"height":1},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| settings | vi | initial | focus-unmeasurable | `#phoneScreen > section > section:nth-of-type(2) > div > label:nth-of-type(1) > input` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":34.5,"width":0,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| settings | vi | initial | focus-unmeasurable | `#phoneScreen > section > section:nth-of-type(2) > div > label:nth-of-type(2) > input` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":34.5,"width":0,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| settings | vi | initial | focus-unmeasurable | `#phoneScreen > section > section:nth-of-type(2) > div > label:nth-of-type(3) > input` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":34.5,"width":0,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| settings | vi | initial | focus-unmeasurable | `#phoneScreen > section > section:nth-of-type(2) > div > label:nth-of-type(4) > input` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":34.5,"width":0,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| settings | vi | initial | focus-unmeasurable | `#phoneScreen > section > section:nth-of-type(2) > div > label:nth-of-type(5) > input` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":34,"width":0,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| settings | vi | initial | focus-unmeasurable | `#phoneScreen > section > section:nth-of-type(3) > div > label > input` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-23,"y":40,"width":52,"height":32},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| settings | vi | initial | focus-unmeasurable | `#phoneScreen > section > section:nth-of-type(4) > div > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":29,"y":-44,"width":0,"height":200},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| settings | vi | initial | focus-unmeasurable | `#phoneScreen > section > section:nth-of-type(5) > div > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":29,"y":18,"width":0,"height":76},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| settings | vi | initial | focus-unmeasurable | `#phoneScreen > section > section:nth-of-type(5) > div > label:nth-of-type(1) > input` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":15,"y":14.5,"width":26,"height":44},"blocker":{"tag":"svg","id":"","class":""}} |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(5) > div > label:nth-of-type(2) > input` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(5) > div > label:nth-of-type(3) > input` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(5) > div > label:nth-of-type(4) > input` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(5) > div > label:nth-of-type(5) > input` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(5) > div > label:nth-of-type(6) > input` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(5) > div > button:nth-of-type(2)` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(5) > div > label:nth-of-type(7) > input` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(5) > div > label:nth-of-type(8) > input` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(5) > div > label:nth-of-type(9) > input` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(5) > div > label:nth-of-type(10) > input` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(5) > div > label:nth-of-type(11) > input` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(6) > div > label:nth-of-type(1) > input` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(6) > div > label:nth-of-type(2) > input` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(6) > div > label:nth-of-type(3) > input` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(6) > div > label:nth-of-type(4) > select` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(6) > div > label:nth-of-type(5) > input` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(6) > div > label:nth-of-type(6) > input` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(8) > div > div > label:nth-of-type(1) > input` | Enabled tab stop was not reached in either direction |
| settings | vi | initial | keyboard-unvisited | `#phoneScreen > section > section:nth-of-type(9) > div > button` | Enabled tab stop was not reached in either direction |
| guide | vi | initial | focus-unmeasurable | `#phoneScreen > section > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":16,"y":-6,"width":32,"height":124},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| guide | vi | initial | focus-unmeasurable | `#phoneScreen > section > section > div > a:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":24,"y":32,"width":32,"height":48},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| guide | vi | initial | focus-unmeasurable | `#phoneScreen > section > section > div > a:nth-of-type(2)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":24,"y":32,"width":32,"height":48},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| guide | vi | initial | focus-unmeasurable | `#phoneScreen > section > section > div > a:nth-of-type(3)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":24,"y":32,"width":32,"height":48},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| guide | vi | initial | focus-unmeasurable | `#phoneScreen > section > section > div > a:nth-of-type(4)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":24,"y":32,"width":32,"height":48},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| guide | vi | initial | focus-unmeasurable | `#phoneScreen > section > a` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":11,"y":32,"width":34,"height":48},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| wardrobe | vi | initial | focus-unmeasurable | `#rpPanel > div:nth-of-type(3) > div > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":18,"y":-81.21875,"width":18,"height":258},"blocker":{"tag":"BUTTON","id":"","class":"rpItem"}} |
| wardrobe | vi | initial | focus-unmeasurable | `#rpPanel > div:nth-of-type(3) > div > button:nth-of-type(3)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-131.21875,"width":18,"height":358},"blocker":{"tag":"BUTTON","id":"","class":"rpItem"}} |
| wardrobe | vi | initial | focus-unmeasurable | `#rpPanel > div:nth-of-type(3) > div > button:nth-of-type(5)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-101.21875,"width":18,"height":298},"blocker":{"tag":"BUTTON","id":"","class":"rpItem"}} |
| wardrobe | vi | initial | focus-unmeasurable | `#rpPanel > div:nth-of-type(3) > div > button:nth-of-type(7)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-71.21875,"width":18,"height":238},"blocker":{"tag":"BUTTON","id":"","class":"rpItem"}} |
| wardrobe | vi | initial | focus-unmeasurable | `#rpPanel > div:nth-of-type(3) > div > button:nth-of-type(9)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-101.21875,"width":18,"height":298},"blocker":{"tag":"BUTTON","id":"","class":"rpItem"}} |
| wardrobe | vi | initial | focus-unmeasurable | `#rpPanel > div:nth-of-type(3) > div > button:nth-of-type(11)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-81.21875,"width":18,"height":258},"blocker":{"tag":"BUTTON","id":"","class":"rpItem"}} |
| wardrobe | vi | initial | focus-unmeasurable | `#rpPanel > div:nth-of-type(4) > div > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-61.21875,"width":18,"height":218},"blocker":{"tag":"BUTTON","id":"","class":"rpItem"}} |
| wardrobe | vi | initial | focus-unmeasurable | `#rpPanel > div:nth-of-type(4) > div > button:nth-of-type(3)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-31.21875,"width":18,"height":158},"blocker":{"tag":"BUTTON","id":"","class":"rpItem"}} |
| wardrobe | vi | initial | focus-unmeasurable | `#rpPanel > div:nth-of-type(4) > div > button:nth-of-type(5)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-51.21875,"width":18,"height":198},"blocker":{"tag":"BUTTON","id":"","class":"rpItem"}} |
| wardrobe | vi | initial | focus-unmeasurable | `#rpPanel > div:nth-of-type(4) > div > button:nth-of-type(7)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-61.21875,"width":18,"height":218},"blocker":{"tag":"BUTTON","id":"","class":"rpItem"}} |
| wardrobe | vi | initial | focus-unmeasurable | `#rpPanel > div:nth-of-type(4) > div > button:nth-of-type(9)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-51.21875,"width":18,"height":198},"blocker":{"tag":"BUTTON","id":"","class":"rpItem"}} |
| wardrobe | vi | initial | focus-unmeasurable | `#rpPanel > div:nth-of-type(4) > div > button:nth-of-type(11)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-31.21875,"width":18,"height":158},"blocker":{"tag":"BUTTON","id":"","class":"rpItem"}} |
| wardrobe | vi | initial | scanner-failure | `—` | key Shift+Tab exceeded 394ms |
| shop4 | vi | initial | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":5,"y":20,"width":46,"height":48},"blocker":{"tag":"BUTTON","id":"","class":"u3-button u3-button-secondary i1-phone-button"}} |
| shop4 | vi | initial | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > div:nth-of-type(9) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":5,"y":20,"width":46,"height":48},"blocker":{"tag":"BUTTON","id":"","class":"u3-button u3-button-secondary i1-phone-button"}} |
| house | vi | initial | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > section > section:nth-of-type(1) > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":5,"y":20,"width":46,"height":48},"blocker":{"tag":"BUTTON","id":"","class":"u3-button u3-button-secondary i1-phone-button"}} |
| house | vi | initial | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > section > section:nth-of-type(3) > div:nth-of-type(2) > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":5,"y":20,"width":46,"height":48},"blocker":{"tag":"BUTTON","id":"","class":"u3-button u3-button-secondary i1-phone-button"}} |
| so | vi | initial | focus-unmeasurable | `#phoneBack` | locator.scrollIntoViewIfNeeded: Timeout 3998.25ms exceeded. Call log:   - attempting scroll into view action   -   waiting for element to be stable  |
| so | vi | initial | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > section > div > aside > nav > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":14,"y":-96,"width":26,"height":280},"blocker":{"tag":"use","id":"","class":""}} |
| so | vi | initial | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > section > div > aside > nav > button:nth-of-type(3)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":2,"y":-96,"width":26,"height":280},"blocker":{"tag":"use","id":"","class":""}} |
| so | vi | initial | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > section > div > aside > nav > button:nth-of-type(5)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":2,"y":-54,"width":26,"height":196},"blocker":{"tag":"svg","id":"","class":""}} |
| so | vi | initial | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > section > div > aside > nav > button:nth-of-type(7)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":2,"y":-65,"width":26,"height":217},"blocker":{"tag":"svg","id":"","class":""}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneHome > section:nth-of-type(2) > article > div:nth-of-type(2) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":21,"width":131.046875,"height":48},"blocker":{"tag":"DIV","id":"","class":"phoneShell"}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneHome > nav:nth-of-type(1) > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":12,"width":1.5,"height":66},"blocker":{"tag":"SPAN","id":"","class":"phoneAppIcon phoneTint-sun"}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneHome > nav:nth-of-type(1) > button:nth-of-type(2)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":7.5,"y":12,"width":1.5,"height":66},"blocker":{"tag":"SPAN","id":"","class":"phoneAppIcon phoneTint-sun"}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneHome > nav:nth-of-type(1) > button:nth-of-type(3)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":15,"y":12,"width":1.5,"height":66},"blocker":{"tag":"svg","id":"","class":""}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneHome > nav:nth-of-type(1) > button:nth-of-type(5)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":12,"width":1.5,"height":66},"blocker":{"tag":"SPAN","id":"","class":"phoneAppIcon phoneTint-accent"}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneHome > nav:nth-of-type(1) > button:nth-of-type(6)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":7.5,"y":12,"width":1.5,"height":66},"blocker":{"tag":"SPAN","id":"","class":"phoneAppIcon phoneTint-accent"}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneHome > nav:nth-of-type(1) > button:nth-of-type(7)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":15,"y":12,"width":1.5,"height":66},"blocker":{"tag":"svg","id":"","class":""}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneHome > nav:nth-of-type(1) > button:nth-of-type(9)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":12,"width":1.5,"height":66},"blocker":{"tag":"SPAN","id":"","class":"phoneAppIcon phoneTint-teal"}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneHome > nav:nth-of-type(1) > button:nth-of-type(10)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":7.5,"y":12,"width":1.5,"height":66},"blocker":{"tag":"SPAN","id":"","class":"phoneAppIcon phoneTint-teal"}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneHome > nav:nth-of-type(1) > button:nth-of-type(11)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":15,"y":12,"width":1.5,"height":66},"blocker":{"tag":"svg","id":"","class":""}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneHome > nav:nth-of-type(1) > button:nth-of-type(13)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":12,"width":1.5,"height":66},"blocker":{"tag":"SPAN","id":"","class":"phoneAppIcon phoneTint-teal"}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneHome > nav:nth-of-type(1) > button:nth-of-type(14)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":7.5,"y":12,"width":1.5,"height":66},"blocker":{"tag":"SPAN","id":"","class":"phoneAppIcon phoneTint-teal"}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneHome > nav:nth-of-type(1) > button:nth-of-type(15)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":15,"y":12,"width":1.5,"height":66},"blocker":{"tag":"svg","id":"","class":""}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneHome > nav:nth-of-type(1) > button:nth-of-type(17)` | locator.scrollIntoViewIfNeeded: Element is not attached to the DOM Call log:   - attempting scroll into view action   -   waiting for element to be stable  |
| phone-home | en | initial | focus-unmeasurable | `#phoneHome > nav:nth-of-type(1) > button:nth-of-type(18)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":7.5,"y":12,"width":1.5,"height":66},"blocker":{"tag":"SPAN","id":"","class":"phoneAppIcon phoneTint-teal"}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneHome > nav:nth-of-type(1) > button:nth-of-type(19)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":15,"y":12,"width":1.5,"height":66},"blocker":{"tag":"svg","id":"","class":""}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneDock > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":8,"y":-5,"width":48,"height":66},"blocker":{"tag":"svg","id":"","class":""}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneDock > button:nth-of-type(2)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":8,"y":-5,"width":48,"height":66},"blocker":{"tag":"svg","id":"","class":""}} |
| phone-home | en | initial | focus-unmeasurable | `#phoneDock > button:nth-of-type(3)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":8,"y":-5,"width":48,"height":66},"blocker":{"tag":"svg","id":"","class":""}} |
| maps | en | initial | focus-unmeasurable | `#map2Search` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":1,"y":36,"width":70,"height":52},"blocker":{"tag":"SECTION","id":"map2","class":""}} |
| maps | en | initial | focus-unmeasurable | `#map2Filters > button:nth-of-type(2)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":1,"y":32,"width":44,"height":44},"blocker":{"tag":"use","id":"","class":""}} |
| maps | en | initial | focus-unmeasurable | `#map2SheetHandle` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":11,"y":43,"width":44,"height":44},"blocker":{"tag":"SECTION","id":"map2","class":""}} |
| maps | en | initial | focus-unmeasurable | `#map2Modes > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":11,"y":-10,"width":44,"height":118},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| maps | en | initial | focus-unmeasurable | `#map2Go` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":11,"y":-40,"width":44,"height":178},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| maps | en | initial | focus-unmeasurable | `#map2Ride` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":11,"y":-40,"width":44,"height":178},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| maps | en | initial | focus-unmeasurable | `#map2Locate` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-9,"y":-22,"width":48,"height":48},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| maps | en | initial | keyboard-unvisited | `#map2Labels > button:nth-of-type(1)` | Enabled tab stop was not reached in either direction |
| maps | en | initial | keyboard-unvisited | `#map2Labels > button:nth-of-type(2)` | Enabled tab stop was not reached in either direction |
| maps | en | initial | keyboard-unvisited | `#map2Labels > button:nth-of-type(3)` | Enabled tab stop was not reached in either direction |
| maps | en | initial | keyboard-unvisited | `#map2Labels > button:nth-of-type(4)` | Enabled tab stop was not reached in either direction |
| maps | en | initial | keyboard-unvisited | `#map2Labels > button:nth-of-type(5)` | Enabled tab stop was not reached in either direction |
| maps | en | initial | keyboard-unvisited | `#map2Labels > button:nth-of-type(6)` | Enabled tab stop was not reached in either direction |
| quests | en | tab-0 | focus-unmeasurable | `#u3-quest-tab-tour` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":21,"y":34,"width":8,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-0 | focus-unmeasurable | `#u3-quest-content > section > article > div:nth-of-type(2) > div > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":17,"y":32,"width":121.828125,"height":48},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-0 | focus-unmeasurable | `#u3-quest-content > section > article > div:nth-of-type(2) > div > button:nth-of-type(2)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-17.171875,"y":32,"width":89.71875,"height":48},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-0 | focus-unmeasurable | `#u3-quest-content > section > ol > li:nth-of-type(1) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":29,"y":22,"width":16,"height":68},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| quests | en | tab-0 | focus-unmeasurable | `#u3-quest-content > section > ol > li:nth-of-type(2) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":29,"y":22,"width":16,"height":68},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| quests | en | tab-0 | focus-unmeasurable | `#u3-quest-content > section > ol > li:nth-of-type(3) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":29,"y":32,"width":16,"height":48},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| quests | en | tab-0 | focus-unmeasurable | `#u3-quest-content > section > ol > li:nth-of-type(4) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":29,"y":22,"width":16,"height":68},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| quests | en | tab-0 | focus-unmeasurable | `#u3-quest-content > section > ol > li:nth-of-type(5) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":29,"y":22,"width":16,"height":68},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| quests | en | tab-0 | focus-unmeasurable | `#u3-quest-content > section > ol > li:nth-of-type(6) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":29,"y":32,"width":16,"height":48},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| quests | en | tab-0 | focus-unmeasurable | `#u3-quest-content > section > ol > li:nth-of-type(7) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":29,"y":22,"width":16,"height":68},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| quests | en | tab-0 | focus-unmeasurable | `#u3-quest-content > section > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":16,"y":34,"width":24,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-0 | focus-unmeasurable | `#u3-quest-content > details:nth-of-type(1) > summary` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":29,"y":29,"width":0,"height":54},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-0 | focus-unmeasurable | `#u3-quest-content > details:nth-of-type(2) > summary` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":29,"y":-4,"width":0,"height":120},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-tab-daily` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":33,"y":34,"width":8,"height":44},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > ul > li:nth-of-type(1) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34.5,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > ul > li:nth-of-type(2) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34.5,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > ul > li:nth-of-type(3) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34.5,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > details > summary` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":29,"y":29,"width":0,"height":54},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > section > div > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":16,"y":34,"width":164.28125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > section > div > button:nth-of-type(2)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-51.71875,"y":34,"width":158.65625,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > section > div > button:nth-of-type(3)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-57.0625,"y":34,"width":170.5,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > section > div > button:nth-of-type(4)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-66.5625,"y":34,"width":189.671875,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > section > div > button:nth-of-type(5)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-52.890625,"y":34,"width":162.6875,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > section > div > button:nth-of-type(6)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-59.203125,"y":34,"width":173.90625,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > section > div > button:nth-of-type(7)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-76.296875,"y":34,"width":208.78125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > section > div > button:nth-of-type(8)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-82.515625,"y":34,"width":221.390625,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > section > div > button:nth-of-type(9)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-58.125,"y":34,"width":172.53125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > section > div > button:nth-of-type(10)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-75.59375,"y":34,"width":207.15625,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > section > div > button:nth-of-type(11)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-50.4375,"y":34,"width":157.109375,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > section > div > button:nth-of-type(12)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-37.328125,"y":34,"width":129.921875,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > section > div > button:nth-of-type(13)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-58.40625,"y":34,"width":172.640625,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > section > div > button:nth-of-type(14)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-141.765625,"y":34,"width":339.046875,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-1 | focus-unmeasurable | `#u3-quest-content > section > div > button:nth-of-type(15)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-95.71875,"y":34,"width":247.84375,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-tab-optional` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":45,"y":34,"width":8,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > article:nth-of-type(1) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > article:nth-of-type(2) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > article:nth-of-type(3) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > article:nth-of-type(4) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > article:nth-of-type(5) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > article:nth-of-type(6) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > article:nth-of-type(7) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > article:nth-of-type(8) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > article:nth-of-type(9) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > article:nth-of-type(10) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > article:nth-of-type(11) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > article:nth-of-type(12) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > article:nth-of-type(13) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > article:nth-of-type(14) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > article:nth-of-type(15) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-33,"y":34,"width":121.828125,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > details:nth-of-type(1) > summary` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":26,"width":0,"height":60},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | tab-2 | focus-unmeasurable | `#u3-quest-content > details:nth-of-type(2) > summary` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":29,"width":0,"height":54},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > details:nth-of-type(2) > summary` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":-4,"width":0,"height":120},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > details:nth-of-type(2) > div > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":34,"width":63.71875,"height":44},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > details:nth-of-type(2) > div > details:nth-of-type(1) > summary` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":16,"width":0,"height":80},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > details:nth-of-type(2) > div > details:nth-of-type(2) > summary` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":26,"width":0,"height":60},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > details:nth-of-type(2) > div > details:nth-of-type(3) > summary` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":16,"width":0,"height":80},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > details:nth-of-type(2) > div > details:nth-of-type(4) > summary` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":26,"width":0,"height":60},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-tab-tour` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":19,"y":34,"width":8,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > section > article > div:nth-of-type(2) > div > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-35,"y":32,"width":121.828125,"height":48},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > section > article > div:nth-of-type(2) > div > button:nth-of-type(2)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-19.171875,"y":32,"width":89.71875,"height":48},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > section > ol > li:nth-of-type(1) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":22,"width":16,"height":68},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > section > ol > li:nth-of-type(2) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":22,"width":16,"height":68},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > section > ol > li:nth-of-type(3) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":32,"width":16,"height":48},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > section > ol > li:nth-of-type(4) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":22,"width":16,"height":68},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > section > ol > li:nth-of-type(5) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":22,"width":16,"height":68},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > section > ol > li:nth-of-type(6) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":32,"width":16,"height":48},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > section > ol > li:nth-of-type(7) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":22,"width":16,"height":68},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > section > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":14,"y":34,"width":24,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| quests | en | group-resident | focus-unmeasurable | `#u3-quest-content > details:nth-of-type(1) > summary` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":27,"y":29,"width":0,"height":54},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| messages | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > label > input` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":42,"width":64,"height":48},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| messages | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":5,"y":34,"width":16,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| messages | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > div > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":1,"y":20,"width":24,"height":72},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| messages | en | tab-1 | focus-unmeasurable | `#phoneScreen > section > label > input` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":42,"width":64,"height":48},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| messages | en | tab-1 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(2)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":25,"y":34,"width":16,"height":44},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| messages | en | tab-1 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(4)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":31,"y":34,"width":16,"height":44},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| messages | en | tab-2 | focus-unmeasurable | `#phoneScreen > section > label > input` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-8,"y":42,"width":64,"height":48},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| messages | en | tab-2 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(3)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":37,"y":34,"width":16,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| messages | en | tab-2 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(4)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":31,"y":34,"width":16,"height":44},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| messages | en | tab-3 | focus-unmeasurable | `#phoneScreen > section > label > input` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":-8,"y":42,"width":64,"height":48},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| messages | en | tab-3 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(4)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":31,"y":34,"width":16,"height":44},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| friends | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":20,"y":34,"width":16,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| friends | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":15,"y":34,"width":38,"height":44},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| friends | en | tab-1 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(2)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":40,"y":34,"width":16,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| friends | en | tab-1 | focus-unmeasurable | `#phoneScreen > section > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":15,"y":34,"width":38,"height":44},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| friends | en | tab-2 | focus-unmeasurable | `#phoneScreen > section > div > button:nth-of-type(3)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":20,"y":34,"width":16,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| wallet | en | initial | focus-unmeasurable | `#phoneScreen > section > nav:nth-of-type(1) > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-11,"width":44,"height":134},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| wallet | en | initial | focus-unmeasurable | `#phoneScreen > section > nav:nth-of-type(1) > button:nth-of-type(3)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-11,"width":44,"height":134},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| wallet | en | initial | focus-unmeasurable | `#phoneScreen > section > nav:nth-of-type(1) > button:nth-of-type(4)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-11,"width":44,"height":134},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| wallet | en | initial | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":9.921875,"y":34,"width":44,"height":44},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| wallet | en | initial | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(3) > article:nth-of-type(1) > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":32,"width":48,"height":48},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| wallet | en | initial | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(3) > article:nth-of-type(2) > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":8,"y":32,"width":48,"height":48},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| wallet | en | initial | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(3) > article:nth-of-type(3) > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":32,"width":48,"height":48},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| wallet | en | initial | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(3) > article:nth-of-type(4) > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":8,"y":32,"width":48,"height":48},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| wallet | en | initial | focus-unmeasurable | `#phoneScreen > section > nav:nth-of-type(2) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":-33,"width":44,"height":178},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| tour-stamps | en | initial | focus-unmeasurable | `#phoneScreen > section:nth-of-type(1) > article:nth-of-type(1) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":22,"y":2,"width":12,"height":76},"blocker":{"tag":"use","id":"","class":""}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > nav > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":21,"y":34,"width":8,"height":44},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":34,"width":44,"height":44},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-35,"width":44,"height":182},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(2)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":11.65625,"y":-35,"width":44,"height":182},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(3)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12.328125,"y":-35,"width":44,"height":182},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(4)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":-35,"width":44,"height":182},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(5)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":10.65625,"y":-35,"width":44,"height":182},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(6)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12.328125,"y":-35,"width":44,"height":182},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(7)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":-35,"width":44,"height":182},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(8)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":10.65625,"y":-35,"width":44,"height":182},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > ol > li:nth-of-type(1) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":32,"width":44,"height":48},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > ol > li:nth-of-type(2) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":8,"y":32,"width":44,"height":48},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > ol > li:nth-of-type(3) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":32,"width":44,"height":48},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > ol > li:nth-of-type(4) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":32,"width":44,"height":48},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > ol > li:nth-of-type(5) > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":32,"width":44,"height":48},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(3) > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":-83,"width":44,"height":278},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| talents | en | tab-0 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(3) > button:nth-of-type(2)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":0,"y":-93,"width":44,"height":298},"blocker":{"tag":"HEADER","id":"","class":"phoneAppHeader"}} |
| — | — | — | harness-failure | `—` | overall phone sweep exceeded 1696188ms |
| talents | en | tab-1 | focus-unmeasurable | `#phoneScreen > section > nav > button:nth-of-type(2)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":33,"y":34,"width":8,"height":44},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| talents | en | tab-1 | focus-unmeasurable | `#phoneScreen > section > button` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":34,"width":44,"height":44},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| talents | en | tab-1 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > button:nth-of-type(1)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-83,"width":44,"height":278},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| talents | en | tab-1 | focus-unmeasurable | `#phoneScreen > section > div:nth-of-type(2) > button:nth-of-type(2)` | {"measurable":false,"reason":"offscreen, clipped or blocked","rect":{"x":12,"y":-93,"width":44,"height":298},"blocker":{"tag":"BUTTON","id":"phoneBack","class":""}} |
| talents | en | tab-1 | focus-unmeasurable | `#phoneHeaderAction` | page.evaluate: Target page, context or browser has been closed |
| talents | en | tab-1 | scanner-failure | `—` | page.evaluate: Target page, context or browser has been closed |

Các candidate chưa được xác nhận, không dùng làm lỗi ứng dụng đã chứng minh:

| Candidate | App / language / state | Checker |
|---|---|---|
| focus-trap-1f76222a4e421c4b | messages/vi/tab-2 | UNRESOLVED; exit 2; fresh CLI reproduced=not run: initial replay unconfirmed |
| focus-trap-918e5f22d526a5b4 | messages/vi/tab-1 | UNRESOLVED; exit 2; fresh CLI reproduced=not run: initial replay unconfirmed |
| invisible-focus-1a42594ce21f15e8 | activities/vi/tab-1 | UNRESOLVED; exit 2; fresh CLI reproduced=not run: initial replay unconfirmed |
| invisible-focus-2ce4cb227bdc822e | activities/vi/tab-1 | UNRESOLVED; exit 2; fresh CLI reproduced=not run: initial replay unconfirmed |
| invisible-focus-8b49839ab2be81b0 | messages/vi/tab-0 | FAIL (defect independently reproduced); exit 1; fresh CLI reproduced=false |

```sh
timeout 1800s node tools/qa/a11y_focus.mjs --url 'http://127.0.0.1:8177/index.html' --app 'messages' --lang vi --state tab-2 --check focus-trap-1f76222a4e421c4b --out '/Users/macstudio/hp-world-work/jobs-out/NYCb/audit/repro/focus-trap-1f76222a4e421c4b'
```

```sh
timeout 1800s node tools/qa/a11y_focus.mjs --url 'http://127.0.0.1:8177/index.html' --app 'messages' --lang vi --state tab-1 --check focus-trap-918e5f22d526a5b4 --out '/Users/macstudio/hp-world-work/jobs-out/NYCb/audit/repro/focus-trap-918e5f22d526a5b4'
```

```sh
timeout 1800s node tools/qa/a11y_focus.mjs --url 'http://127.0.0.1:8177/index.html' --app 'activities' --lang vi --state tab-1 --check invisible-focus-1a42594ce21f15e8 --out '/Users/macstudio/hp-world-work/jobs-out/NYCb/audit/repro/invisible-focus-1a42594ce21f15e8'
```

```sh
timeout 1800s node tools/qa/a11y_focus.mjs --url 'http://127.0.0.1:8177/index.html' --app 'activities' --lang vi --state tab-1 --check invisible-focus-2ce4cb227bdc822e --out '/Users/macstudio/hp-world-work/jobs-out/NYCb/audit/repro/invisible-focus-2ce4cb227bdc822e'
```

```sh
timeout 1800s node tools/qa/a11y_focus.mjs --url 'http://127.0.0.1:8177/index.html' --app 'messages' --lang vi --state tab-0 --check invisible-focus-8b49839ab2be81b0 --out '/Users/macstudio/hp-world-work/jobs-out/NYCb/audit/repro/invisible-focus-8b49839ab2be81b0'
```

Các asset world/audio không có trên checkout được giữ trong `serverFailures`/`bootErrors`; không lấy chúng làm bằng chứng render hay hiệu năng. HTTP của chính UI/stylesheet và các lỗi mount vẫn được ghi rõ. Phiên solo mới không bao phủ dữ liệu tài khoản online, mua/gửi/nhận thưởng hoặc phần chơi phụ; những mục online-only có follow-up riêng. Các API Board v1 và hold câu cá/thả diều giữ nguyên.

## Bài học chờ nối vào KNOWLEDGE.md

2026-11-11 / NX134: Trên native Mac, giải quyết module Playwright và binary trước import động launch vì các mặc định được chốt lúc import. Tiền kiểm phải chứng minh CSS sản phẩm thực sự nạp; filter bảo vệ đường dẫn không được chặn tên token CSS hợp lệ. Layout rect không đủ để suy ra hiển thị: details đóng và native modal inert cần lọc rõ. Không kết luận thiếu focus từ outline:none; dùng ảnh cắt vùng, proxy focus-within và nền ảnh ổn định. Chu kỳ Tab của điện thoại là hợp lệ nếu có lối Escape/Back/Close tới được bằng bàn phím. Báo cáo tách lỗi ứng dụng, lỗi checker và thiếu bao phủ; không sửa Activities/Board/hold để làm audit xanh.

STATUS: PARTIAL: A2 PARTIAL/exit 2: 233 unresolved coverage records
