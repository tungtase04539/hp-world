// Public demo registration. Year stays in memory for this request only.
import { focusText } from '../ui/soft_focus.js';
export async function publicRegistration(options) {
  if (!options.open) throw new Error('Đăng ký đang đóng / Registration is closed');
  const birthYear = await new Promise(resolve => {
    const overlay = document.createElement('div'); overlay.className = 'mpCodeOverlay';
    const form = document.createElement('form'); form.className = 'mpCodeCard';
    const label = document.createElement('label'); label.textContent = 'Năm sinh (từ 16 tuổi) / Birth year (16+)';
    const input = document.createElement('input'); input.type = 'number'; input.inputMode = 'numeric'; input.required = true; input.min = new Date().getFullYear()-110; input.max = new Date().getFullYear(); label.append(input);
    const button = document.createElement('button'); button.textContent = 'Tiếp tục / Continue'; button.type = 'submit';
    const cancel = document.createElement('button'); cancel.textContent = 'Huỷ / Cancel'; cancel.type = 'button';
    cancel.onclick = () => { overlay.remove(); resolve(null); };
    form.onsubmit = e => { e.preventDefault(); const year = Number(input.value); input.value = ''; overlay.remove(); resolve(year); };
    form.append(label, button, cancel); overlay.append(form); document.body.append(overlay); focusText(input);
  });
  if (birthYear === null) return null;
  if (new Date().getFullYear() - birthYear < 16) throw new Error('Phố Cảng dành cho người từ 16 tuổi / Ages 16+');
  if (options.siteKey) {
    const turnstileToken = await new Promise((resolve, reject) => {
      const box = document.createElement('div'); box.className = 'mpCodeOverlay'; document.body.append(box);
      const finish = (error, token) => { clearTimeout(timer); box.remove(); error ? reject(new Error('Không xác minh được / Verification failed')) : resolve(token); };
      const timer = setTimeout(() => finish(true), 120000);
      const render = () => window.turnstile.render(box, {sitekey:options.siteKey, callback:token => finish(false,token), 'error-callback':() => finish(true), 'expired-callback':() => finish(true)});
      if (window.turnstile) render();
      else { const script = document.createElement('script'); script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; script.onload = render; script.onerror = () => finish(true); document.head.append(script); }
    });
    return { birthYear, turnstileToken };
  }
  const p = options.proof;
  if (!p || p.bits < 1 || p.bits > 20 || !/^[a-f0-9]{48}$/.test(p.nonce)) throw new Error('Không lấy được xác minh / Verification unavailable');
  const encoder = new TextEncoder();
  for (let answer = 0; answer < 10000000; answer++) {
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(p.nonce + ':' + answer)));
    if ((new DataView(hash.buffer).getUint32(0) >>> (32-p.bits)) === 0) return { birthYear, proofNonce:p.nonce, proofAnswer:String(answer) };
    if (answer % 256 === 0) await new Promise(r => setTimeout(r,0));
  }
  throw new Error('Xác minh hết hạn / Verification expired');
}
