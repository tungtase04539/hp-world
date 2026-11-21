// SITE1 (21/11/2026): nội dung trang Tải về / thêm vào màn hình chính. Mỗi chuỗi là [tiếng Việt, English].
// Đối chiếu manifest.json: name "Phố Cảng — Một ngày sống ở thành phố cảng", short_name "Phố Cảng", display "standalone",
// start_url "./" (trang đầu), biểu tượng logo Phố Cảng (assets/brand/icon-*.png, maskable-*.png); index.html có
// apple-mobile-web-app-capable + apple-mobile-web-app-title "Phố Cảng". sw.js chỉ giữ tệp mô hình 3D nặng (không giữ
// HTML/JS/CSS) ⇒ mỗi lần mở là bản mới nhất. Tên trình duyệt/hệ điều hành chỉ dùng ở trang này để hướng dẫn.
// Ảnh minh hoạ là hình vẽ đơn giản bằng CSS/SVG của Phố Cảng, không chụp màn hình hệ điều hành.
import { CHAT_APP, PHONE_BROWSER } from './names.js';

export const PLATFORMS = ['ios', 'android', 'pc'];

// Không dùng tên máy trong chuỗi so khớp: i(?:Phone|Pad|Pod) đủ nhận iOS; máy tính bảng iOS mới báo "Macintosh" + cảm ứng.
export function detectPlatform(nav = globalThis.navigator) {
  const ua = String(nav?.userAgent || ''), touch = Number(nav?.maxTouchPoints) > 1;
  if (/\bi(?:Phone|Pad|Pod)\b/.test(ua) || (/Macintosh/.test(ua) && touch)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'pc';
}

export const UI = {
  title: ['Đưa Phố Cảng ra màn hình chính', 'Put Phố Cảng on your home screen'],
  eyebrow: ['Tải về', 'Install'],
  intro: ['Phố Cảng chạy ngay trên trình duyệt, không cần tải tệp cài đặt. Thêm vào màn hình chính để mở bằng một chạm, toàn màn hình như một ứng dụng.',
    'Phố Cảng runs right in your browser with no installer. Add it to your home screen to open it in one tap, full screen, like an app.'],
  pick: ['Chọn máy của bạn', 'Choose your device'],
  detected: ['Đã chọn sẵn theo máy bạn đang dùng.', 'Pre-selected for the device you are using.'],
  tabs: { ios: ['Điện thoại iOS', 'iOS phone'], android: ['Android', 'Android'], pc: ['Máy tính', 'Computer'] },
  installNow: ['Cài ngay', 'Install now'],
  installReady: ['Trình duyệt này cài được Phố Cảng bằng một chạm:', 'This browser can install Phố Cảng in one tap:'],
  installed: ['Đã cài xong! Tìm biểu tượng Phố Cảng trên màn hình chính.', 'Installed! Look for the Phố Cảng icon on your home screen.'],
  copy: ['Sao chép liên kết', 'Copy link'],
  copied: ['Đã chép! Mở trình duyệt rồi dán vào thanh địa chỉ.', 'Copied! Open your browser and paste it into the address bar.'],
  openChrome: ['Mở bằng Chrome', 'Open in Chrome'],
  faq: ['Hỏi đáp', 'Questions'],
  play: ['Vào phố', 'Enter the city'],
  inApp: [`Bạn đang mở trang trong một ứng dụng (${CHAT_APP}, Facebook…). Ứng dụng này không thêm được vào màn hình chính — hãy mở bằng trình duyệt trước.`,
    `You are viewing this inside an app (${CHAT_APP}, Facebook…). It cannot add to the home screen; open the page in your browser first.`],
};

// Hình minh hoạ: 'share' (nút Chia sẻ), 'addhome' (dòng Thêm vào MH chính), 'kebab' (⋮), 'dots' (⋯), 'burger' (☰), 'pcbar' (thanh địa chỉ có nút cài).
export const GUIDES = {
  ios: [
    { title: ['1. Mở bằng Safari', '1. Open in Safari'], art: 'dots', steps: [
      [`Trong ${CHAT_APP}, Facebook hay Messenger: bấm nút ⋯ ở góc trên bên phải → chọn “Mở bằng trình duyệt” (hoặc “Mở trong Safari”).`, `In ${CHAT_APP}, Facebook or Messenger: tap ⋯ in the top-right corner → “Open in browser” (or “Open in Safari”).`],
      ['Không thấy mục đó? Bấm “Sao chép liên kết” bên dưới, mở Safari rồi dán vào thanh địa chỉ.', 'Not there? Tap “Copy link” below, open Safari and paste it into the address bar.'],
      ['Nên thêm từ trang đầu Phố Cảng để biểu tượng mở thẳng vào phố.', 'Add from the Phố Cảng home page so the icon opens straight into the city.'],
    ] },
    { title: ['2. Bấm nút Chia sẻ', '2. Tap Share'], art: 'share', steps: [
      ['Bấm nút Chia sẻ (ô vuông có mũi tên chỉ lên) ở thanh dưới cùng của Safari.', 'Tap the Share button (a square with an arrow pointing up) in Safari’s bottom bar.'],
      ['Thanh dưới bị ẩn? Chạm nhẹ vào cuối màn hình hoặc vuốt xuống một chút để hiện lại.', 'Bottom bar hidden? Tap near the bottom edge or scroll up a little to bring it back.'],
      ['Bản iOS mới có thể gom Chia sẻ vào nút ⋯ ở thanh dưới: bấm ⋯ rồi chọn Chia sẻ.', 'Newer iOS versions may tuck Share inside the ⋯ button in the bottom bar: tap ⋯, then Share.'],
    ] },
    { title: ['3. Chọn “Thêm vào MH chính”', '3. Choose “Add to Home Screen”'], art: 'addhome', steps: [
      ['Kéo danh sách lên, chọn “Thêm vào MH chính” (biểu tượng dấu cộng trong ô vuông).', 'Scroll the list up and choose “Add to Home Screen” (a plus inside a square).'],
      ['Không thấy? Kéo xuống cuối danh sách, chọn “Sửa tác vụ…” và bật mục này.', 'Not there? Scroll to the bottom, choose “Edit Actions…” and turn it on.'],
      ['Tên gợi ý sẵn là “Phố Cảng” — sửa nếu thích. Nếu có tuỳ chọn “Mở dưới dạng ứng dụng web”, để bật.', 'The suggested name is “Phố Cảng”; change it if you like. If there is an “Open as Web App” option, leave it on.'],
      ['Bấm “Thêm” ở góc trên bên phải.', 'Tap “Add” in the top-right corner.'],
    ] },
    { title: ['4. Mở từ biểu tượng', '4. Open from the icon'], art: 'icon', steps: [
      ['Biểu tượng Phố Cảng xuất hiện trên màn hình chính. Chạm vào là mở toàn màn hình, không còn thanh địa chỉ.', 'The Phố Cảng icon appears on your home screen. Tap it to open full screen without the address bar.'],
      ['Biểu tượng có bộ nhớ riêng với Safari: nếu đã chơi bằng tài khoản khách trong Safari, hãy liên kết tài khoản trước (xem Cẩm nang) rồi đăng nhập lại trong biểu tượng.', 'The icon keeps its own storage, separate from Safari: if you played as a guest in Safari, link your account first (see the Guide), then sign in again from the icon.'],
    ] },
  ],
  iosNotes: [
    ['iOS cũ: chỉ Safari thêm được vào màn hình chính. Từ bản iOS 16.4, một số trình duyệt khác cũng có mục này trong nút Chia sẻ.', 'Older iOS: only Safari can add to the home screen. From iOS 16.4, some other browsers also offer it under Share.'],
    ['Máy tính bảng iOS: nút Chia sẻ nằm ở phía trên, cạnh thanh địa chỉ; các bước còn lại giống hệt.', 'iOS tablets: the Share button sits at the top next to the address bar; the other steps are the same.'],
    ['Tab Riêng tư không thêm được vào màn hình chính — dùng tab thường.', 'Private tabs cannot add to the home screen; use a normal tab.'],
  ],
  android: [
    { title: ['1. Mở bằng Chrome', '1. Open in Chrome'], art: 'kebab', steps: [
      [`Trong ${CHAT_APP} hay Facebook: bấm ⋮ hoặc ⋯ ở góc trên bên phải → “Mở bằng trình duyệt” / “Mở trong Chrome”. Hoặc bấm nút “Mở bằng Chrome” bên dưới.`, `In ${CHAT_APP} or Facebook: tap ⋮ or ⋯ in the top-right corner → “Open in browser” / “Open in Chrome”. Or use the “Open in Chrome” button below.`],
      ['Nên thêm từ trang đầu Phố Cảng để biểu tượng mở thẳng vào phố.', 'Add from the Phố Cảng home page so the icon opens straight into the city.'],
    ] },
    { title: ['2. Cài từ menu ⋮', '2. Install from the ⋮ menu'], art: 'kebab', steps: [
      ['Bấm nút ⋮ ở góc trên bên phải của Chrome.', 'Tap ⋮ in Chrome’s top-right corner.'],
      ['Chọn “Cài đặt ứng dụng” (máy khác có thể ghi “Thêm vào màn hình chính”).', 'Choose “Install app” (some phones say “Add to Home screen”).'],
      ['Bấm “Cài đặt” (hoặc “Thêm”) để xác nhận. Biểu tượng Phố Cảng xuất hiện trên màn hình chính và trong ngăn ứng dụng.', 'Tap “Install” (or “Add”) to confirm. The Phố Cảng icon appears on your home screen and in the app drawer.'],
    ] },
    { title: ['Lời mời cài tự động', 'The automatic install prompt'], art: 'addhome', steps: [
      ['Đôi khi Chrome tự hiện một dải nhỏ ở cuối màn hình mời cài Phố Cảng — bấm “Cài đặt” là xong.', 'Sometimes Chrome shows a small bar at the bottom inviting you to install Phố Cảng; tap “Install” and you are done.'],
      ['Nếu trang này hiện nút “Cài ngay” ở trên cùng, bấm vào cũng được kết quả y hệt.', 'If this page shows an “Install now” button at the top, tapping it does exactly the same.'],
    ] },
    { title: [`Dùng ${PHONE_BROWSER}?`, `Using ${PHONE_BROWSER}?`], art: 'burger', steps: [
      ['Bấm nút ☰ (menu) ở thanh dưới cùng.', 'Tap the ☰ (menu) button in the bottom bar.'],
      ['Chọn “Thêm trang vào” → “Màn hình chờ” (hoặc “Màn hình chính”).', 'Choose “Add page to” → “Home screen”.'],
      ['Một số bản có sẵn biểu tượng cài ở thanh địa chỉ: bấm vào đó rồi chọn “Cài đặt”.', 'Some versions show an install icon in the address bar: tap it, then “Install”.'],
    ] },
  ],
  pc: [
    { title: ['1. Mở bằng Chrome hoặc Edge', '1. Open in Chrome or Edge'], art: 'pcbar', steps: [
      ['Vào trang đầu Phố Cảng bằng Chrome hoặc Edge trên máy tính.', 'Open the Phố Cảng home page in Chrome or Edge on your computer.'],
      ['Ở cuối thanh địa chỉ có biểu tượng cài đặt (màn hình nhỏ có mũi tên xuống). Bấm vào rồi chọn “Cài đặt”.', 'At the right end of the address bar there is an install icon (a small screen with a down arrow). Click it, then “Install”.'],
    ] },
    { title: ['2. Không thấy biểu tượng?', '2. No icon?'], art: 'kebab', steps: [
      ['Chrome: bấm ⋮ → “Truyền, lưu và chia sẻ” → “Cài đặt trang dưới dạng ứng dụng”.', 'Chrome: click ⋮ → “Cast, save and share” → “Install page as app”.'],
      ['Edge: bấm ⋯ → “Ứng dụng” → “Cài đặt trang web này dưới dạng ứng dụng”.', 'Edge: click ⋯ → “Apps” → “Install this site as an app”.'],
      ['Safari trên máy Mac: menu Tệp → “Thêm vào Dock”.', 'Safari on a Mac: File menu → “Add to Dock”.'],
    ] },
    { title: ['3. Mở như một ứng dụng', '3. Open it like an app'], art: 'icon', steps: [
      ['Phố Cảng mở trong cửa sổ riêng, gọn gàng không có thanh địa chỉ.', 'Phố Cảng opens in its own clean window without the address bar.'],
      ['Ghim vào thanh tác vụ hoặc Dock để lần sau mở bằng một cú bấm.', 'Pin it to the taskbar or Dock to open it with one click next time.'],
    ] },
  ],
};

export const FAQ = [
  [['Không thấy mục “Thêm vào màn hình chính”?', `Thường là do đang mở trong ứng dụng khác (${CHAT_APP}, Facebook) hoặc tab ẩn danh — mở bằng trình duyệt ở tab thường. Trên iOS cũ, dùng Safari. Nếu đã cài rồi, trình duyệt sẽ hiện “Mở ứng dụng” thay cho mục cài.`],
    ['No “Add to Home Screen” option?', `Usually you are inside another app (${CHAT_APP}, Facebook) or a private tab; open the page in your browser in a normal tab. On older iOS, use Safari. If it is already installed, the browser shows “Open app” instead.`]],
  [['Có phải cập nhật bằng tay không?', 'Không. Biểu tượng luôn mở bản mới nhất của Phố Cảng; không cần cài lại khi có bản mới.'],
    ['Do I need to update it by hand?', 'No. The icon always opens the latest Phố Cảng; there is nothing to reinstall when updates arrive.']],
  [['Gỡ biểu tượng thế nào?', 'iOS: nhấn giữ biểu tượng → “Xoá ứng dụng” → “Xoá khỏi MH chính”. Android: nhấn giữ → “Gỡ cài đặt”. Máy tính: mở cửa sổ Phố Cảng → menu ⋮ hoặc ⋯ → “Gỡ cài đặt”. Nhân vật đã liên kết tài khoản vẫn còn nguyên.'],
    ['How do I remove it?', 'iOS: press and hold the icon → “Remove App” → “Remove from Home Screen”. Android: press and hold → “Uninstall”. Computer: open the Phố Cảng window → ⋮ or ⋯ menu → “Uninstall”. A character linked to an account stays safe.']],
  [['Có tốn nhiều bộ nhớ máy không?', 'Bản thân biểu tượng gần như không tốn chỗ. Phần lớn dung lượng là dữ liệu phố (nhà cửa, cây, xe) mà trình duyệt giữ lại để lần sau mở nhanh hơn. Muốn dọn, xoá dữ liệu trang trong cài đặt trình duyệt — nhưng nhớ liên kết tài khoản trước, vì nhân vật khách sẽ mất theo.'],
    ['Does it use a lot of storage?', 'The icon itself takes almost no space. Most of the space is city data (buildings, trees, vehicles) that the browser keeps so the next visit is faster. To free it, clear the site data in browser settings, but link your account first, as a guest character is cleared too.']],
  [['Có mất phí không?', 'Không. Phố Cảng miễn phí và không có gì bán bằng tiền thật.'], ['Does it cost anything?', 'No. Phố Cảng is free and nothing is sold for real money.']],
];
