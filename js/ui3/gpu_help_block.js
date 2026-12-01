// GPUHELP2: one desktop disclosure for recovery, quality controls and performance advice.
import { currentDesktopEnvironment } from '../boot_dialog.js';
import { probeGpu, classifyGpu } from './gpu_help.js';
import { helpText, helpPlan } from './gpu_help_copy.js';
import { appendHelpSteps, shortGpuName } from './gpu_help_card.js';
const languageObservers = new Map();

export function liveGpuText(result, lang = 'vi') {
  if (!result.available) return helpText('liveUnknown', lang);
  if (classifyGpu(result) === 'software') return helpText('liveSoftware', lang);
  if (!result.renderer || /^(?:WebKit WebGL|WebGL(?: Renderer)?|Mozilla|ANGLE)$/i.test(result.renderer.trim())) return helpText('liveUnknown', lang);
  return helpText('liveHardware', lang) + ' ' + shortGpuName(result.renderer);
}

function readGpu(doc, environment) {
  let gl;
  try { gl = (doc.defaultView || globalThis.window)?.__hp?.renderer?.getContext(); } catch {}
  return { ...probeGpu(doc, gl), environment };
}

export function mountGpuCheck(root, { doc = document, lang = doc.documentElement?.lang || 'vi', environment = currentDesktopEnvironment(), open = false, detect = () => readGpu(doc, environment) } = {}) {
  if (!root || !environment.desktop) return null;
  // Reopening transient cards must not retain their old language observers.
  for (const [node, observer] of languageObservers) if (!node.isConnected) { observer.disconnect(); languageObservers.delete(node); }
  const make = (tag, key, parent) => { const el = doc.createElement(tag); if (key) el.textContent = helpText(key, lang); parent.append(el); return el; };
  const block = make('aside', null, root); block.className = 'u3-gpu-check'; block.lang = lang;
  make('p', 'checkLead', block);
  const details = make('details', null, block), summary = make('summary', 'checkLabel', details);
  const body = make('div', null, details); body.className = 'gpu-check-body';
  const result = make('p', null, body); result.className = 'gpu-check-result'; result.setAttribute('role', 'status'); result.setAttribute('aria-live', 'polite');
  const refresh = () => { try { result.textContent = liveGpuText(detect(), lang); } catch { result.textContent = helpText('liveUnknown', lang); } };
  const again = make('button', 'checkAgain', body); again.type = 'button'; again.className = 'u3-button u3-button-secondary'; again.onclick = refresh;
  make('h4', 'checkHeading', body); appendHelpSteps(body, helpPlan('check', environment), lang, doc);
  make('h4', 'enableHeading', body); appendHelpSteps(body, helpPlan('software', environment), lang, doc);
  if (environment.os === 'windows') {
    const windows = make('details', null, body); make('summary', 'windowsExtra', windows); make('p', 'suspect', windows);
    appendHelpSteps(windows, helpPlan('integrated', environment), lang, doc);
  }
  make('p', 'driver', body); make('p', 'checkReload', body); make('p', 'limitation', body);
  const guide = make('a', 'guide', body), guideUrl = new URL('../../cam-nang/', import.meta.url);
  if (lang === 'en') guideUrl.searchParams.set('lang', 'en'); guideUrl.hash = 'tang-toc-do-hoa';
  guide.href = guideUrl.href; guide.target = '_blank'; guide.rel = 'noopener';
  const close = make('button', 'collapse', body); close.type = 'button'; close.className = 'u3-button u3-button-quiet';
  const collapse = () => { details.open = false; summary.focus(); };
  close.onclick = collapse;
  details.addEventListener('toggle', () => { if (details.open) refresh(); });
  details.addEventListener('keydown', event => { if (event.key !== 'Tab') event.stopPropagation(); if (event.key === 'Escape') { event.preventDefault(); collapse(); } });
  details.addEventListener('keyup', event => event.stopPropagation());
  details.open = open;
  if (open) refresh();
  const Observer = doc.defaultView?.MutationObserver;
  if (Observer) {
    const observer = new Observer(() => {
      if (!block.isConnected) { observer.disconnect(); languageObservers.delete(block); return; }
      const next = doc.documentElement.lang || 'vi';
      if (next === lang) return;
      const focused = block.contains(doc.activeElement);
      observer.disconnect(); languageObservers.delete(block);
      const replacement = mountGpuCheck(root, { doc, lang: next, environment, open: details.open, detect });
      block.replaceWith(replacement);
      if (focused) replacement.querySelector('summary').focus();
    });
    observer.observe(doc.documentElement, { attributes: true, attributeFilter: ['lang'] });
    languageObservers.set(block, observer);
  }
  return block;
}

// An explicit recovery action is a dialog, so it stays usable while the notice lane changes owners.
export function openGpuCheck({ doc = document, opener = doc.activeElement } = {}) {
  if (!currentDesktopEnvironment().desktop) return null;
  const existing = doc.getElementById('gpuCheckDialog');
  if (existing) { existing.querySelector('summary')?.focus(); return existing; }
  const dialog = doc.createElement('dialog'); dialog.id = 'gpuCheckDialog'; dialog.className = 'gpu-check-dialog';
  dialog.setAttribute('aria-label', helpText('checkLabel', doc.documentElement.lang));
  mountGpuCheck(dialog, { doc, open: true });
  const close = doc.createElement('button'); close.type = 'button'; close.className = 'u3-button u3-button-secondary'; close.textContent = helpText('close', doc.documentElement.lang);
  close.onclick = () => dialog.close(); dialog.append(close);
  dialog.addEventListener('cancel', event => { event.preventDefault(); dialog.close(); });
  dialog.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); dialog.close(); } }, true);
  dialog.addEventListener('close', () => { dialog.remove(); if (opener?.isConnected) opener.focus({ preventScroll: true }); });
  doc.body.append(dialog); dialog.showModal(); dialog.querySelector('summary').focus();
  return dialog;
}

export function mountGpuAction(root, { doc = document } = {}) {
  if (!root || root.isConnected === false || !currentDesktopEnvironment().desktop) return null;
  const button = doc.createElement('button'); button.type = 'button'; button.className = 'u3-button u3-button-secondary gpu-check-action';
  button.textContent = helpText('checkAction', doc.documentElement.lang); button.onclick = () => openGpuCheck({ doc, opener: button }); root.append(button);
  return button;
}

export function mountGpuGuideLink(root, lang, doc = document) {
  if (!currentDesktopEnvironment().desktop) return null;
  const link = doc.createElement('a'); link.className = 'gpu-check-guide-link'; link.href = '#tang-toc-do-hoa'; link.textContent = helpText('checkLabel', lang); root.append(link);
  return link;
}
