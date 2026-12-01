// Shared by lightweight pages; never imports the renderer or account client.
export const LANGUAGE_KEY = 'hp3d.language';
export function pageLanguage(search = globalThis.location?.search || '', storage) {
  const requested = new URLSearchParams(search).get('lang');
  if (requested === 'vi' || requested === 'en') return requested;
  try { return (storage || globalThis.localStorage)?.getItem(LANGUAGE_KEY) === 'en' ? 'en' : 'vi'; } catch { return 'vi'; }
}
export function rememberLanguage(lang) {
  try { localStorage.setItem(LANGUAGE_KEY, lang); } catch { /* private mode */ }
}
const ERRORS = {
  age_blocked: ['Bạn chưa đủ tuổi vào phố. Phố Cảng dành cho người từ 16 tuổi.', 'You are not old enough to enter. Phố Cảng is for ages 16+.'],
  nick_taken: ['Tên này đã có người dùng. Thử tên khác nhé.', 'This name is taken. Please try another.'],
  nickname_invalid: ['Chọn tên 3–16 ký tự phù hợp, không giả danh người khác nhé.', 'Choose an appropriate name of 3–16 characters without impersonating anyone.'],
  captcha_failed: ['Chưa xác minh được. Thử lại bước xác minh nhé.', 'Verification failed. Please try the verification again.'],
  anonymous_provider_disabled: ['Chơi khách tạm chưa sẵn sàng. Bạn có thể đăng nhập tài khoản đã liên kết hoặc quay lại sau.', 'Guest play is unavailable. Sign in with your linked account or return later.'],
  registration_closed: ['Máy chủ đang tạm đóng đăng ký. Bạn quay lại sau nhé.', 'Registration is temporarily closed. Please return later.'],
  terms_required: ['Bạn cần đồng ý điều khoản và xử lý dữ liệu cần thiết để vào phố.', 'Agree to the terms and necessary data processing to enter.'],
  maintenance: ['Máy chủ đang bảo trì. Bạn quay lại sau nhé.', 'The server is under maintenance. Please return later.'],
  playtime_over: ['Bạn đã hết thời gian chơi hôm nay. Hẹn bạn ngày mai.', 'You have reached today’s play time limit. See you tomorrow.'],
  rate_limited: ['Bạn thao tác hơi nhanh. Đợi một chút rồi thử lại nhé.', 'Please wait a moment before trying again.'],
  identity_conflict: ['Tài khoản này gắn với nhân vật khác. Chọn nhân vật muốn tiếp tục.', 'This account belongs to another character. Choose which one to continue.'],
  link_failed: ['Chưa liên kết được tài khoản. Thử lại từ trình duyệt ngoài nhé.', 'Account linking failed. Please retry in an external browser.'],
  network: ['Chưa liên lạc được máy chủ. Kiểm tra mạng rồi thử lại nhé.', 'The server could not be reached. Check your connection and retry.'],
  unauthorized: ['Phiên đăng nhập đã hết hạn. Đăng nhập lại để tiếp tục nhé.', 'Your session has expired. Please sign in again.'],
};
export function entryError(error, lang = 'vi') {
  const raw = typeof error === 'string' ? error : error?.code || error?.message;
  const code = ({ invalid_nickname: 'nickname_invalid', nick_invalid: 'nickname_invalid', over_request_rate_limit: 'rate_limited', request_rate_limit_reached: 'rate_limited' })[raw] || raw;
  return (ERRORS[code] || ['Chưa vào được phố. Thử lại sau một chút nhé.', 'Unable to enter the city. Please try again shortly.'])[lang === 'en' ? 1 : 0];
}
export function inAppBrowser(agent = globalThis.navigator?.userAgent || '') {
  return /Zalo|FBAN|FBAV|Instagram|\bLine\//i.test(agent);
}
