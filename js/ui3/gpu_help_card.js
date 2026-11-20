// GPUHELP1 — loaded only for a reminder or an explicit post-reload check.
import { helpText, helpPlan } from './gpu_help_copy.js';
import { pageLanguage } from './outgame.js';
import { markBootNavigation } from '../boot_session.js';

export function shortGpuName(renderer) {
  return String(renderer || '').replace(/^.*?ANGLE Metal Renderer:\s*/i, '').replace(/^ANGLE\s*\([^,]+,\s*/i, '').replace(/,?\s*(?:Direct3D|D3D|OpenGL|Unspecified Version|vs_\d).*$/i, '')
    .replace(/[\u0000-\u001f<>]/g, '').replace(/[),\s]+$/, '').slice(0, 64);
}
export async function copySettings(address, clipboard = globalThis.navigator?.clipboard) {
  try { if (!clipboard?.writeText) return false; await clipboard.writeText(address); return true; } catch { return false; }
}
export function appendHelpSteps(root, plan, lang, doc = document) {
  const make = (tag, key, parent = root) => {
    const el = doc.createElement(tag); if (key) el.textContent = helpText(key, lang); parent.append(el); return el;
  };
  const list = make('ol');
  for (const [index, key] of plan.steps.entries()) {
    const li = make('li', key, list);
    if (index === 0 && plan.address) {
      const row = make('div', null, li); row.className = 'gpu-help-address';
      const address = make('code', null, row); address.textContent = plan.address; address.tabIndex = 0;
      const copy = make('button', 'copy', row); copy.type = 'button'; copy.className = 'u3-button u3-button-secondary';
      const status = make('span', null, li); status.setAttribute('role', 'status');
      copy.onclick = async () => { status.textContent = helpText(await copySettings(plan.address) ? 'copied' : 'copyFailed', lang); };
    }
    if (index === 0 && plan.windows) {
      const link = make('a', 'windowsLink', li); link.href = 'ms-settings:display-advancedgraphics';
      make('p', 'windowsFallback', li);
    }
  }
  if (plan.windows) make('p', 'charger');
  return list;
}
export function mountGpuHelp({ result, state, record, onClose, doc = document, reload = () => location.reload() }) {
  const lang = doc.documentElement?.lang || pageLanguage(), plan = helpPlan(result.kind, result.environment);
  const card = doc.createElement('aside'); card.id = 'gpuHelp'; card.className = 'u3-gpu-help';
  card.lang = lang;
  card.setAttribute('role', 'region'); card.setAttribute('aria-labelledby', 'gpuHelpTitle');
  const make = (tag, key, parent = card) => {
    const el = doc.createElement(tag); if (key) el.textContent = helpText(key, lang); parent.append(el); return el;
  };
  const known = result.available && result.renderer && !/^(?:WebKit WebGL|WebGL|Mozilla|ANGLE)$/i.test(result.renderer);
  const success = result.recheck && result.kind === 'ok' && known;
  const header = make('div'); header.className = 'gpu-help-header';
  const title = make('h2', result.recheck ? success ? 'success' : result.kind === 'ok' ? 'unknown' : 'still' : result.kind, header);
  title.id = 'gpuHelpTitle'; title.setAttribute('aria-live', 'polite');
  if (success) { const name = make('span', null, title); name.textContent = ' ' + shortGpuName(result.renderer); }
  let closed = false;
  const close = permanent => {
    if (closed) return; closed = true;
    const hadFocus = card.contains(doc.activeElement);
    state.dismiss(permanent); record(permanent ? 'dismissed=quiet' : 'dismissed=later'); card.remove(); onClose();
    if (hadFocus) { const canvas = doc.querySelector('canvas'); if (canvas) { canvas.setAttribute('tabindex', '-1'); canvas.focus({ preventScroll: true }); } }
  };
  const dismiss = make('button', success ? 'done' : 'dismiss', header); dismiss.type = 'button';
  dismiss.className = 'u3-button u3-button-quiet'; dismiss.onclick = () => close(false);
  if (!success) {
    make('p', 'benefit');
    if (result.kind === 'integrated') make('p', 'suspect');
    appendHelpSteps(card, plan, lang, doc);
    if (result.recheck) make('p', 'limitation');
    const actions = make('div'); actions.className = 'gpu-help-actions';
    const recheck = make('button', 'recheck', actions); recheck.type = 'button'; recheck.className = 'u3-button u3-button-primary';
    recheck.onclick = () => { state.checkAgain(); record('recheck'); markBootNavigation(); reload(); };
    const quiet = make('button', 'quiet', actions); quiet.type = 'button'; quiet.className = 'u3-button u3-button-quiet'; quiet.onclick = () => close(true);
    const note = make('p', 'reloadNote'); note.className = 'gpu-help-note';
    if (result.recheck) {
      const lite = make('a', 'lite'); const url = new URL(location.href); url.searchParams.set('quality', 'lite');
      lite.href = url.href; lite.onclick = () => { markBootNavigation(); close(false); };
      // GPUHELP2: the failed-recheck Lite suggestion includes the shared check/enable block.
      import('./gpu_help_block.js').then(m => { if (!closed && card.isConnected) m.mountGpuCheck(card, { doc }); }).catch(() => {});
    }
  }
  const guide = make('a', 'guide'); guide.href = 'cam-nang/' + (lang === 'en' ? '?lang=en' : '') + '#tang-toc-do-hoa';
  guide.target = '_blank'; guide.rel = 'noopener';
  card.addEventListener('keydown', event => { event.stopPropagation(); if (event.key === 'Escape') { event.preventDefault(); close(false); } });
  card.addEventListener('keyup', event => event.stopPropagation());
  doc.body.append(card);
  return card;
}
