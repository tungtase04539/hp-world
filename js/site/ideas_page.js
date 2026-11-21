// SITE1 (21/11/2026): trang Góp ý tưởng (/gop-y/) — giao diện; logic ở js/site/ideas.js.
import { lang, en, t, el, icon, mountChrome, GROUP_URL } from './chrome.js';
import { CHAT_APP } from './names.js';
import { CATEGORIES, BODY_MAX, NICK_MAX, charLength, validateIdea, buildPayload, loadIdeaConfig, sendIdea, cooldownLeft, markSent } from './ideas.js';
import { resolveServer, parseServer, DEFAULT_SERVER } from '../server-config.js';

const $ = id => document.getElementById(id);
mountChrome('ideas');
document.title = t('Góp ý tưởng · Phố Cảng', 'Share an idea · Phố Cảng');
$('eyebrow').textContent = t('Góp ý tưởng', 'Share an idea');
$('title').textContent = t('Bạn muốn phố có thêm gì?', 'What should the city have next?');
$('intro').textContent = t('Một tính năng mới, một lỗi cần sửa, một góc phố nên đẹp hơn — viết vài dòng, chúng tôi đọc từng ý.',
  'A new feature, a bug to fix, a corner that could look better: write a few lines and we will read every one.');

const LABELS = { feature: ['Tính năng mới', 'New feature'], bug: ['Sửa lỗi', 'Bug fix'], graphics: ['Đồ hoạ', 'Graphics'], other: ['Khác', 'Other'] };
const ICONS = { feature: 'u3-lightbulb', bug: 'u3-repair', graphics: 'u3-camera', other: 'u3-chat-smile' };
const HINTS = {
  feature: ['Ví dụ: “Cho thuê thuyền ở hồ Tam Bạc, đi một vòng ngắm phố.”', 'For example: “Rent a boat on Tam Bạc lake for a short ride.”'],
  bug: ['Kể: bạn đang ở đâu, làm gì, điều gì xảy ra, máy gì (điện thoại hay máy tính).', 'Tell us where you were, what you did, what happened and on what device (phone or computer).'],
  graphics: ['Góc phố nào nên đẹp hơn? Nhà nào trông chưa giống?', 'Which corner could look better? Which building does not look right?'],
  other: ['Điều gì bạn muốn nói với Phố Cảng.', 'Anything you want to tell Phố Cảng.'],
};
const ERRORS = {
  category: ['Chọn một loại góp ý.', 'Pick a type.'],
  short: ['Viết thêm chút nữa nhé (ít nhất 10 ký tự).', 'Write a bit more (at least 10 characters).'],
  long: ['Dài quá rồi — tối đa 2000 ký tự.', 'Too long: 2000 characters at most.'],
  personal: ['Bỏ số điện thoại, email hay thông tin cá nhân ra nhé.', 'Please remove phone numbers, emails or personal details.'],
  nickLong: ['Tên tối đa 40 ký tự.', 'Name: 40 characters at most.'],
};
const L = pair => pair[en ? 1 : 0];

const box = $('ideaBox');
const form = el('form', { class: 'idea-form', novalidate: true });
const legend = el('legend', { text: t('Loại góp ý', 'Type') });
const fieldset = el('fieldset', { class: 'idea-cats' }, legend);
for (const [i, key] of CATEGORIES.entries()) {
  const input = el('input', { type: 'radio', name: 'category', value: key, id: 'cat-' + key, checked: i === 0 });
  fieldset.append(el('label', { for: 'cat-' + key, class: 'idea-cat' }, input, icon(ICONS[key]), el('span', { text: L(LABELS[key]) })));
}
const catError = el('p', { class: 'idea-error', id: 'catError', role: 'alert' });
const bodyLabel = el('label', { for: 'ideaBody', text: t('Ý tưởng của bạn', 'Your idea') });
const body = el('textarea', { id: 'ideaBody', name: 'body', rows: 7, maxlength: String(BODY_MAX), required: true, 'aria-describedby': 'ideaHint ideaCount bodyError' });
const hint = el('p', { class: 'site-note', id: 'ideaHint' });
const count = el('span', { class: 'idea-count', id: 'ideaCount', 'aria-live': 'polite' });
const bodyError = el('p', { class: 'idea-error', id: 'bodyError', role: 'alert' });
const nickLabel = el('label', { for: 'ideaNick' }, t('Tên trong phố', 'Name in the city'), el('span', { class: 'site-note', text: t(' (không bắt buộc)', ' (optional)') }));
const nick = el('input', { id: 'ideaNick', name: 'nickname', type: 'text', maxlength: String(NICK_MAX), autocomplete: 'nickname', 'aria-describedby': 'nickError' });
const nickError = el('p', { class: 'idea-error', id: 'nickError', role: 'alert' });
// Bẫy máy: người thật không thấy, không tab tới.
const trap = el('div', { class: 'idea-trap', 'aria-hidden': 'true' }, el('label', { for: 'ideaWebsite', text: 'Website' }),
  el('input', { id: 'ideaWebsite', name: 'website', type: 'text', tabindex: '-1', autocomplete: 'off' }));
const privacy = el('p', { class: 'site-tip' }, icon('u3-shield'), el('span', { text: t('Đừng ghi số điện thoại, địa chỉ, mật khẩu hay mã đăng nhập. Góp ý chỉ đội làm phố đọc, không hiện công khai.',
  'Do not include phone numbers, addresses, passwords or sign-in codes. Ideas are read only by the team and are never shown publicly.') }));
const submit = el('button', { class: 'site-button', type: 'submit' }, icon('u3-send'), el('span', { text: t('Gửi góp ý', 'Send idea') }));
const status = el('div', { class: 'idea-status', id: 'ideaStatus', role: 'status', 'aria-live': 'polite' });
form.append(fieldset, catError, bodyLabel, hint, body, el('div', { class: 'idea-meta' }, count), bodyError, nickLabel, nick, nickError, trap, privacy,
  el('div', { class: 'idea-actions' }, submit), status);
box.append(form);

const selected = () => form.querySelector('input[name="category"]:checked')?.value;
const updateHint = () => { hint.textContent = L(HINTS[selected()] || HINTS.other); };
const updateCount = () => {
  const n = charLength(body.value);
  count.textContent = `${n}/${BODY_MAX}`;
  count.classList.toggle('warn', n > BODY_MAX - 100);
};
form.addEventListener('change', e => { if (e.target.name === 'category') updateHint(); });
body.addEventListener('input', () => { updateCount(); bodyError.textContent = ''; });
updateHint(); updateCount();

function showStatus(kind, message, withGroup) {
  status.replaceChildren();
  status.className = 'idea-status ' + kind;
  status.append(icon(kind === 'ok' ? 'u3-check-circle' : 'u3-warning', '../', 26), el('div', null, el('p', { text: message }),
    withGroup ? el('p', null, t('Hoặc nhắn ngay trong ', 'Or post it straight to the '), el('a', { href: GROUP_URL, target: '_blank', rel: 'noopener noreferrer', text: t(`nhóm ${CHAT_APP} Phố Cảng`, `Phố Cảng ${CHAT_APP} group`) }), '.') : null));
}

let timer = 0;
function lockFor(ms) {
  clearInterval(timer);
  const tick = () => {
    const left = Math.ceil(cooldownLeft() / 1000);
    submit.disabled = left > 0;
    submit.lastChild.textContent = left > 0 ? t(`Gửi tiếp sau ${left} giây`, `Send again in ${left}s`) : t('Gửi góp ý', 'Send idea');
    if (left <= 0) clearInterval(timer);
  };
  if (ms > 0) { tick(); timer = setInterval(tick, 1000); }
}
lockFor(cooldownLeft());

let config = null, busy = false;
function serverHttp() {
  const resolved = resolveServer();
  const server = resolved && !resolved.untrusted ? resolved : parseServer(DEFAULT_SERVER);
  return server?.http || '';
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || cooldownLeft() > 0) return;
  catError.textContent = bodyError.textContent = nickError.textContent = '';
  const check = validateIdea({ category: selected(), body: body.value, nickname: nick.value, website: $('ideaWebsite').value });
  if (!check.ok) {
    if (check.errors.category) catError.textContent = L(ERRORS.category);
    if (check.errors.body) { bodyError.textContent = L(ERRORS[check.errors.body]); body.focus(); }
    if (check.errors.nickname) nickError.textContent = L(check.errors.nickname === 'long' ? ERRORS.nickLong : ERRORS.personal);
    return;
  }
  busy = true; submit.disabled = true; form.setAttribute('aria-busy', 'true');
  showStatus('wait', t('Đang gửi…', 'Sending…'));
  let result;
  if (check.bot) result = { ok: true }; // bẫy máy: giả vờ thành công, không gửi gì
  else {
    try {
      config ||= await loadIdeaConfig(serverHttp());
      result = await sendIdea(config, buildPayload(check.value, { lang }));
    } catch (e) { result = { ok: false, kind: e?.kind || (navigator.onLine === false ? 'offline' : 'server') }; }
  }
  busy = false; form.removeAttribute('aria-busy');
  if (result.ok) {
    markSent();
    body.value = ''; updateCount();
    showStatus('ok', t('Đã nhận! Cảm ơn bạn — ý của bạn đã nằm trong hộp góp ý. Ghé Nhật ký để xem phố đổi khác ra sao nhé.',
      'Got it, thank you! Your idea is in the box. Check the updates page to see how the city changes.'));
    lockFor(cooldownLeft());
    status.focus?.();
    return;
  }
  submit.disabled = false;
  const message = {
    offline: t('Chưa kết nối được tới hộp góp ý. Kiểm tra mạng rồi bấm gửi lại — chữ bạn viết vẫn còn đây.', 'Could not reach the ideas box. Check your connection and send again; your text is still here.'),
    rate: t('Bạn vừa gửi khá nhiều ý trong một giờ qua. Nghỉ tay một lát rồi gửi tiếp nhé.', 'You have sent quite a few ideas in the last hour. Take a short break and try again.'),
    server: t('Hộp góp ý đang bận hoặc chưa mở. Thử lại sau ít phút nhé.', 'The ideas box is busy or not open yet. Please try again in a few minutes.'),
  }[result.kind] || '';
  showStatus('error', message, true);
});
document.documentElement.classList.add('site-ready');
