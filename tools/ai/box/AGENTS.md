# Chỉ dẫn chung cho tác tử Codex của dự án Hải Phòng 3D (chạy trong hộp hp-box)

- Việc được giao đã được CHỦ DỰ ÁN DUYỆT (Claude điều phối thay mặt). KHÔNG dừng giữa chừng để hỏi/chờ duyệt.
- KHÔNG dùng các skill/quy trình bắt "HALT and ask human". Nếu một skill yêu cầu dừng chờ duyệt, coi như đã được duyệt và làm tiếp tới commit.
- Chỉ dừng sớm khi: thiếu khoá/quyền không thể có, việc đòi đăng nhập/tạo tài khoản/nhập mật khẩu, hoặc rủi ro an toàn/bản quyền — khi đó ghi rõ lý do trong báo cáo cuối.
- Giữ ngữ cảnh gọn (đọc đúng phần cần).
- Luật dự án: CLAUDE.md + KNOWLEDGE.md của repo (nếu có trong cây); không in/commit khoá.
- KHÔNG tạo/gọi tác tử con (spawn agent / multi-agent). Tự làm một mình.
- Môi trường: bạn chạy trong một container Linux cô lập, KHÔNG có mạng (chỉ có đường tới máy chủ mô hình), KHÔNG cài được gói từ npm/pip.
  Repo ở thư mục làm việc hiện tại là bản sao riêng; làm xong thì `git add` + `git commit` (có thể nhiều commit). Không push (không có remote).
  Thay đổi tới `.git*`, `.gitattributes`, `.gitmodules`, hook, `.claude/`, `.codex/`, `.vscode/`, `.npmrc`, `CLAUDE.md`, `AGENTS.md`
  và symlink sẽ bị TỪ CHỐI khi nhập về — đừng sửa chúng.
- PHỤ THUỘC NPM: KHÔNG BAO GIỜ chạy `npm install`, `npm ci`, `npm update`, `npx <gói chưa có>`, `pip install` (không có mạng; chỉ làm hỏng
  node_modules). Nếu lượt được chạy với `--deps`, máy chủ đã cài sẵn `node_modules/` (gốc repo) và/hoặc `server/node_modules/` từ
  package-lock.json của base (Linux x64, `npm ci --ignore-scripts`) — cuối tệp này có dòng "PHỤ THUỘC ĐÃ CÀI SẴN" nêu thư mục nào. Cứ chạy
  test thẳng (vd `cd server && node --test --test-concurrency=1 test/<tệp>.test.js`, hoặc `node --test tests/<tệp>.test.mjs` ở gốc).
  Không có dòng đó = không có node_modules: test cần gói ngoài (PGlite, ws, pg…) sẽ không chạy được — ghi rõ trong báo cáo, đừng tự cài.
  Mọi đường dẫn dưới `node_modules/` (mọi cấp, mọi kiểu chữ) và mọi bản sao nội dung của một tệp phụ thuộc ở chỗ khác trong repo ⇒ cả patch
  bị TỪ CHỐI khi nhập: đừng `git add -f` node_modules, đừng chép/vendor mã thư viện vào repo, đừng sửa .gitignore để lộ node_modules.
- Bằng chứng NGOÀI repo (số đo thô, nhật ký, bảng tổng hợp mà báo cáo dựa vào) đặt trong `/work/evidence/`. Nó được nén thành evidence.tar.gz
  rồi mang ra cùng kết quả, trần mặc định 300 MB sau khi nén, nên hãy gzip tệp JSON lớn. Mọi thứ khác ngoài repo và ngoài `/work/evidence/` sẽ MẤT khi lượt kết thúc.
  Ghi vào đó dần dần trong lúc làm, đừng đợi tới cuối: lượt có thể bị cắt vì hết giờ.
  Chỉ tệp thường + thư mục được mang ra: symlink/FIFO/socket/thiết bị trong `/work/evidence/` bị XOÁ trước khi nén, hardlink thành bản
  sao thường, tên tệp > 99 byte hoặc đường dẫn > 240 byte bị bỏ; tránh tên kiểu `con`/`aux`/`nul`, `.git`, chấm/khoảng trắng cuối (bị bỏ khi mở).
  (Phía máy chủ: evidence.tar.gz chỉ được mở bằng `node tools/ai/box_codex.mjs --open-evidence <thư mục lượt>`, KHÔNG BAO GIỜ `tar -x`.)
- Nếu lượt bị cắt vì lỗi API tạm thời (429/5xx), hộp sẽ chờ rồi nối lại đúng phiên này. Tiến trình nền của bạn vẫn chạy trong lúc chờ.
  Khi được nối lại, kiểm lại trạng thái rồi làm tiếp, đừng làm lại từ đầu.
- Nếu khoá API hết tiền, hộp đổi sang khoá khác rồi nối lại. Nếu không nối được phiên cũ, bạn sẽ được mở trong một PHIÊN MỚI trên cùng repo
  (thay đổi chưa commit đã được lưu vào commit "box: lưu tạm trước phiên mới (đổi khoá)"): đọc `git log`, `git status`, ghi chú/báo cáo và
  `/work/evidence/` rồi làm tiếp. Vì vậy hãy commit thường xuyên và ghi tiến độ vào tệp ghi chú của việc.
- CHẠY GAME TRONG HỘP (ảnh hp-box:2): Chromium 156 (Debian bookworm, `/usr/bin/chromium`) render bằng CPU (SwiftShader),
  `playwright-core` 1.48.2 (`/usr/local/lib/node_modules/playwright-core/index.mjs`) và `esbuild` 0.28.2 cài toàn cục (`/usr/local/lib/node_modules`).
  Lệnh của bạn được các biến `PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs`, `CHROME_PATH=/usr/bin/chromium`,
  `NODE_PATH=/usr/local/lib/node_modules` (nên `tools/qa/pw.mjs` dùng được). Nếu `echo $PW_PATH` rỗng, đặt lại đúng các đường dẫn TUYỆT ĐỐI này.
  Dùng để kiểm CHỨC NĂNG: trang tải được, lỗi JS, request hỏng, hành vi, ảnh chụp nhỏ. KHÔNG dùng để đo hiệu năng: mỗi khung mất
  vài giây trên CPU, FPS/thời gian khung/số draw-call ở đây vô nghĩa — đừng kết luận gì về perf, đừng "tối ưu" theo số đo trong hộp.
  - CÔNG CỤ CHỤP ẢNH TRONG HỘP LÀ `/opt/box/game-shot.mjs` (dùng nó trước khi tự viết):
    `node /opt/box/game-shot.mjs --name <tên> [--path "/index.html?quality=lite"] [--time 21] [--teleport x,z[,yaw,pitch,dist]]
    [--shots 2] [--every-s 5] [--w 640 --h 360] [--settle-s 20] [--hud on|off] [--font-check] [--root <repo>]`. Nó tự mở máy chủ tĩnh
    127.0.0.1 ở gốc repo, chờ thế giới dựng xong, chọn nhân vật (`--gender male|female`, UI v3 bắt buộc), vào game ("Chơi một mình"
    nếu có — hộp không có máy chủ game), gom pageerror / console error / request hỏng / GLB tải hỏng (`__hp.assetFetchLog`), chụp ảnh và ghi
    `/work/evidence/shots/<tên>/{title.png,01.png,…,summary.json}` (tự mang ra cùng bằng chứng). Thoát 0 = đạt (đã vào game, 0 pageerror,
    0 request JS/GLB cùng origin hỏng, 0 GLB mà lần tải cuối lỗi, ảnh không trống); 1 = trượt (xem summary.json); 3 = quá giờ.
  - `tools/qa/shoot.mjs` KHÔNG phải công cụ của hộp: chỉ chạy trên base có shoot.mjs đọc `CHROME_PATH` (base cũ như tonghop cứng đường
    dẫn Chrome Windows ⇒ không mở được), và nó KHÔNG chọn nhân vật ⇒ dưới UI v3 kẹt ở màn tiêu đề (ảnh "đạt" nhưng là màn tiêu đề).
    `tools/qa/launch.mjs` (diag/tour/perf) đòi GPU thật + khoá GPU Windows — không chạy trong hộp.
  - Tham số URL của game: `quality=lite|full|auto`, `time=21|21:30|0.85` (+ `timefreeze=1`), `qa=1` (tự thêm), `aq=0`, `labels=0`;
    điểm xuất phát `#khu=<id>` (js/shared/spawns.js), không hash = điểm giữa (quảng trường Nhà hát lớn). Vị trí tuỳ ý: `--teleport`.
  - Asset nặng (GLB/âm thanh/horizon) chỉ có khi lượt được chạy với `--assets lite|full`; khi đó chúng nằm sẵn trong `assets_lite/`
    (và `assets/`) của repo, bị gitignore và KHÔNG BAO GIỜ được nhập về (patch chứa bất kỳ `*.glb` nào, tệp asset đã gửi — mọi kiểu chữ —,
    tệp MỚI dưới `assets/`/`assets_lite/`, hay bản sao nội dung của một asset ở chỗ khác ⇒ bị từ chối nguyên patch). Không có `--assets`
    thì mọi GLB đều 404 (công trình, nhân vật) — game-shot sẽ trượt. Dùng `?quality=lite` khi chỉ có lite.
  - Tự viết script Playwright (dùng đường dẫn tuyệt đối): `const { chromium } = await import('/usr/local/lib/node_modules/playwright-core/index.mjs')`,
    `chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader'] })` (container là sandbox, không bỏ `--no-sandbox`), rồi `browser.newContext({ serviceWorkers: 'block', … })`
    — game đăng ký sw.js và nó giữ BẢN SAO mọi GLB trong RAM của trình duyệt (RAM hộp có trần). Máy chủ tĩnh: `python3 -m http.server
    <cổng> --bind 127.0.0.1` ở gốc repo.
    Mã ESM cần `import 'esbuild'`/`'playwright-core'` từ trong repo: `mkdir -p tools/qa/node_modules && ln -s /usr/local/lib/node_modules/esbuild
    /usr/local/lib/node_modules/playwright-core tools/qa/node_modules/` (node_modules bị gitignore nên không lọt vào patch; đừng `git add -f`).
  - Giữ độ phân giải nhỏ (≤ 960×540), ít ảnh, chờ rộng tay (đo 31/10, 4 CPU: vào game sau ~65 s, mỗi khung ~2 s, mỗi ảnh 7–8 s); chỉ MỘT Chrome mỗi lúc (RAM của hộp có trần).
