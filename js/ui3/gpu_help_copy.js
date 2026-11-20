// GPUHELP1 — original bilingual UI3 copy, shared by the card and Cẩm nang.
// Like ui3/outgame.js, this is an authored JS i18n table (no player/JSON text).
import { BOOT_GPU_COPY } from '../boot_dialog.js'; // GPUHELP2: boot-safe copy has no late dependencies.
const COPY = {
  ...BOOT_GPU_COPY,
  liveHardware: { vi: 'Trình duyệt đang dùng GPU:', en: 'Your browser is using the GPU:' },
  liveSoftware: { vi: 'Trình duyệt đang vẽ bằng phần mềm (chưa dùng GPU)', en: 'Your browser is rendering in software (not using the GPU)' },
  checkHeading: { vi: 'Cách kiểm tra', en: 'How to check' },
  enableHeading: { vi: 'Cách bật', en: 'How to enable' },
  checkAgain: { vi: 'Kiểm tra lại', en: 'Check again' },
  checkReload: { vi: 'Sau khi đổi cài đặt, khởi động lại trình duyệt và tải lại trang này, rồi kiểm tra lại.', en: 'After changing settings, restart the browser and reload this page, then check again.' },
  checkPaste: { vi: 'Mở thẻ mới, sao chép địa chỉ dưới đây rồi dán vào thanh địa chỉ. Trang web không thể mở hộ địa chỉ nội bộ này.', en: 'Open a new tab, copy the address below and paste it into the address bar. A website cannot open this internal address for you.' },
  chromiumStatus: { vi: 'Trong Graphics Feature Status, xem WebGL / WebGL2: Hardware accelerated là đang dùng GPU; Software only hoặc Disabled là chưa dùng GPU.', en: 'In Graphics Feature Status, check WebGL / WebGL2: Hardware accelerated means the GPU is in use; Software only or Disabled means it is not.' },
  firefoxStatus: { vi: 'Trong Graphics / Đồ hoạ của about:support, xem WebGL 1 / WebGL 2 Driver Renderer và Compositing. Tên GPU và WebRender cho thấy tăng tốc; Software, SwiftShader, llvmpipe hoặc WebRender (Software) cho thấy vẽ bằng phần mềm. Nếu chưa rõ, nhờ người quản lý máy kiểm tra.', en: 'In Graphics in about:support, inspect WebGL 1 / WebGL 2 Driver Renderer and Compositing. A GPU name and WebRender indicate acceleration; Software, SwiftShader, llvmpipe or WebRender (Software) indicate software rendering. If unclear, ask the computer administrator to check.' },
  safariCheck: { vi: 'Safari không có trang chrome://gpu. Xem kết quả ở trên; nếu chưa xác định được, tải lại khi cảnh 3D đã sẵn sàng rồi kiểm tra lại.', en: 'Safari has no chrome://gpu page. Use the result above; if it is unknown, reload once the 3D scene is ready and check again.' },
  driver: { vi: 'Nếu vẫn chưa dùng GPU, cập nhật trình điều khiển đồ hoạ từ nhà sản xuất máy hoặc GPU (trên macOS: cập nhật hệ thống), rồi khởi động lại trình duyệt.', en: 'If the GPU is still unavailable, update the graphics driver from the computer or GPU manufacturer (on macOS, update the system), then restart the browser.' },
  windowsExtra: { vi: 'Máy Windows có hai GPU?', en: 'Two GPUs on Windows?' },
  close: { vi: 'Đóng', en: 'Close' },
  collapse: { vi: 'Thu gọn hướng dẫn', en: 'Collapse instructions' },
  title: { vi: 'Tăng tốc đồ hoạ', en: 'Graphics acceleration' },
  software: { vi: 'Máy bạn đang chạy đồ hoạ bằng phần mềm', en: 'Your computer is rendering graphics in software' },
  integrated: { vi: 'Trình duyệt đang dùng card đồ hoạ tích hợp', en: 'Your browser is using integrated graphics' },
  benefit: { vi: 'Bật tăng tốc phần cứng để thành phố mượt và nét hơn.', en: 'Enable hardware acceleration for a smoother, clearer city.' },
  suspect: { vi: 'Nếu máy có card rời, bạn có thể chọn card đó. Phố Cảng không biết máy có card thứ hai hay không.', en: 'If your computer has a separate graphics card, you can select it. Phố Cảng cannot tell whether a second card exists.' },
  paste: { vi: 'Sao chép địa chỉ bên dưới, dán vào thanh địa chỉ trình duyệt rồi nhấn Enter.', en: 'Copy the address below, paste it into the browser address bar and press Enter.' },
  chromeSwitch: { vi: 'Cài đặt / Settings → Hệ thống / System → bật “Sử dụng tính năng tăng tốc đồ hoạ khi có / Use graphics acceleration when available”.', en: 'Settings → System → turn on “Use graphics acceleration when available / Sử dụng tính năng tăng tốc đồ hoạ khi có”.' },
  edgeSwitch: { vi: 'Bật “Sử dụng tăng tốc đồ hoạ khi khả dụng / Use graphics acceleration when available”.', en: 'Turn on “Use graphics acceleration when available / Sử dụng tăng tốc đồ hoạ khi khả dụng”.' },
  relaunch: { vi: 'Nhấn “Khởi chạy lại / Relaunch”, rồi mở lại Phố Cảng.', en: 'Select “Relaunch / Khởi chạy lại”, then reopen Phố Cảng.' },
  edgeRestart: { vi: 'Nhấn “Khởi động lại / Restart”, rồi mở lại Phố Cảng.', en: 'Select “Restart / Khởi động lại”, then reopen Phố Cảng.' },
  firefoxSwitch: { vi: 'Vào Chung / General → Hiệu suất / Performance; bỏ “Dùng thiết lập hiệu suất được đề xuất / Use recommended performance settings”, rồi bật “Dùng tăng tốc phần cứng khi khả dụng / Use hardware acceleration when available”.', en: 'Go to General / Chung → Performance / Hiệu suất; clear “Use recommended performance settings / Dùng thiết lập hiệu suất được đề xuất”, then select “Use hardware acceleration when available / Dùng tăng tốc phần cứng khi khả dụng”.' },
  restart: { vi: 'Đóng rồi mở lại trình duyệt, sau đó mở Phố Cảng.', en: 'Close and reopen the browser, then open Phố Cảng.' },
  safariAuto: { vi: 'Safari trên macOS tự quản lý tăng tốc đồ hoạ, không có công tắc để bật.', en: 'Safari on macOS manages graphics acceleration automatically; there is no switch to turn on.' },
  safariCare: { vi: 'Đóng các thẻ đang chạy nặng và cập nhật macOS, rồi mở lại Phố Cảng.', en: 'Close demanding tabs and update macOS, then reopen Phố Cảng.' },
  windowsOpen: { vi: 'Mở cài đặt đồ hoạ của Windows bằng liên kết bên dưới; đồng ý mở Cài đặt khi trình duyệt hỏi.', en: 'Use the link below to open Windows graphics settings; allow the browser to open Settings when asked.' },
  windowsChoose: { vi: 'Thêm hoặc chọn trình duyệt → Tuỳ chọn / Options → Hiệu suất cao / High performance → Lưu / Save.', en: 'Add or select your browser → Options / Tuỳ chọn → High performance / Hiệu suất cao → Save / Lưu.' },
  windowsLink: { vi: 'Mở cài đặt đồ hoạ của Windows', en: 'Open Windows graphics settings' },
  windowsFallback: { vi: 'Nếu liên kết không mở: Cài đặt / Settings → Hệ thống / System → Màn hình / Display → Đồ hoạ / Graphics (Windows 10/11).', en: 'If the link does not open: Settings / Cài đặt → System / Hệ thống → Display / Màn hình → Graphics / Đồ hoạ (Windows 10/11).' },
  charger: { vi: 'Máy tính xách tay: cắm sạc khi dạo phố.', en: 'On a laptop, plug in the charger while exploring.' },
  unknownSteps: { vi: 'Mở phần cài đặt hiệu suất của trình duyệt và tìm mục tăng tốc phần cứng; xem Cẩm nang bên dưới để chọn đúng trình duyệt.', en: 'Open your browser performance settings and look for hardware acceleration; use the guide below to choose your browser.' },
  limitation: { vi: 'Trang web không thể tự đổi cài đặt này. Nếu tuỳ chọn bị khoá hoặc vẫn chưa bật, hãy nhờ người quản lý máy kiểm tra; bạn vẫn có thể dạo phố ở chất lượng Nhẹ.', en: 'A website cannot change this setting. If it is locked or acceleration remains unavailable, ask the computer administrator to check; you can still explore in Lite quality.' },
  copy: { vi: 'Sao chép địa chỉ', en: 'Copy address' },
  copied: { vi: 'Đã sao chép — dán vào thanh địa chỉ.', en: 'Copied — paste into the address bar.' },
  copyFailed: { vi: 'Chưa sao chép được. Chọn địa chỉ bên trên rồi sao chép thủ công.', en: 'Copy was unavailable. Select the address above and copy it manually.' },
  recheck: { vi: 'Tôi đã bật — kiểm tra lại', en: 'I enabled it — check again' },
  reloadNote: { vi: 'Nút kiểm tra sẽ tải lại trang. Nếu vừa đổi cài đặt, hãy khởi động lại trình duyệt trước.', en: 'Checking reloads this page. If you changed settings, restart the browser first.' },
  success: { vi: 'Đã dùng card đồ hoạ:', en: 'Now using graphics:' },
  still: { vi: 'Vẫn chưa bật', en: 'Acceleration still needs attention' },
  unknown: { vi: 'Chưa xác nhận được card đồ hoạ', en: 'Could not confirm the graphics card' },
  lite: { vi: 'Vẫn chơi ở chế độ nhẹ', en: 'Continue in Lite mode' },
  quiet: { vi: 'Đừng nhắc lại', en: 'Don’t remind me again' },
  dismiss: { vi: 'Để sau', en: 'Later' },
  done: { vi: 'Tiếp tục dạo phố', en: 'Continue exploring' },
  guide: { vi: 'Xem Cẩm nang', en: 'Read the guide' },
  guideTitle: { vi: 'Phố Cảng chạy chậm trên máy tính?', en: 'Phố Cảng running slowly on your computer?' },
  caseA: { vi: '1. Đồ hoạ chạy bằng phần mềm', en: '1. Graphics rendered in software' },
  caseABody: { vi: 'Trình duyệt có thể đang tắt tăng tốc phần cứng hoặc không dùng được GPU. Chọn hướng dẫn đúng với trình duyệt của bạn bên dưới.', en: 'Hardware acceleration may be disabled or unavailable. Choose your browser instructions below.' },
  chromium: { vi: 'Chrome / Cốc Cốc / Opera', en: 'Chrome / Cốc Cốc / Opera' },
  edge: { vi: 'Edge', en: 'Edge' },
  firefox: { vi: 'Firefox', en: 'Firefox' },
  safari: { vi: 'Safari trên macOS', en: 'Safari on macOS' },
  caseB: { vi: '2. Máy Windows dùng card tích hợp và chạy chậm', en: '2. A Windows computer using slow integrated graphics' },
  caseC: { vi: '3. Máy vẫn chậm dù đã dùng GPU', en: '3. The computer is still slow with the GPU enabled' },
  caseCBody: { vi: 'GPU đang hoạt động vẫn có thể chưa đủ mạnh cho cảnh đông. Đóng thẻ nặng, mở Cài đặt của Phố Cảng và chọn chất lượng Nhẹ nếu muốn. Không cần đổi card khi máy đang chạy mượt.', en: 'An active GPU may still struggle in busy scenes. Close demanding tabs and choose Lite quality in Phố Cảng settings if you wish. No need to change cards when the city runs smoothly.' },
};
export const GPU_HELP_COPY = Object.fromEntries(Object.entries(COPY).map(([key, pair]) => [key, [pair.vi, pair.en]]));
export const helpText = (key, lang = 'vi') => GPU_HELP_COPY[key][lang === 'en' ? 1 : 0];
export function helpPlan(kind, { browser, os } = {}) {
  // GPUHELP2: check and enable plans share the same copy renderer.
  if (kind === 'check') {
    if (browser === 'safari') return { steps: ['safariCheck'] };
    if (browser === 'firefox') return { address: 'about:support', steps: ['checkPaste', 'firefoxStatus'] };
    if (['chrome', 'coccoc', 'opera', 'edge'].includes(browser)) return { address: browser === 'edge' ? 'edge://gpu' : 'chrome://gpu', steps: ['checkPaste', 'chromiumStatus'] };
    return { steps: ['unknownSteps'] };
  }
  if (kind === 'integrated' && os === 'windows') return { steps: ['windowsOpen', 'windowsChoose', 'restart'], windows: true };
  if (browser === 'safari' && os === 'macos') return { steps: ['safariAuto', 'safariCare'] };
  if (browser === 'firefox') return { address: 'about:preferences', steps: ['paste', 'firefoxSwitch', 'restart'] };
  if (['chrome', 'coccoc', 'opera', 'edge'].includes(browser)) return {
    address: browser === 'edge' ? 'edge://settings/system' : 'chrome://settings/system',
    steps: ['paste', browser === 'edge' ? 'edgeSwitch' : 'chromeSwitch', browser === 'edge' ? 'edgeRestart' : 'relaunch'],
  };
  return { steps: ['unknownSteps', 'restart'] };
}
