import { getV2Enabled } from './registry.js';
import { effects, lazyValue } from '../shared/v2/needs.js';
import { STAT, S2C } from '../shared/protocol.js';

let owner = null;
const neutral = Object.freeze({ moveMul: 1, canRun: true, heavyTaskMul: 1 });
export const needsEffects = () => owner ? effects(owner.values) : neutral;

/** Needs HUD uses the approved D2 symbols beside its HTML labels.
 * I1 supplies the resolved flag, parsed tables, decoded STATS subscription and
 * viewer identity. Solo refresh uses the adapter's authoritative local state.
 */
export function mountNeedsHud({ host, tables, enabled = getV2Enabled(), viewerId = 'solo',
  document: doc = globalThis.document, window: win = globalThis.window, storage,
  tier = 0, lite = true, language = 'vi', solo = null, subscribeStats = null } = {}) {
  if (enabled !== true) return null;
  if (!doc || !tables?.needs) throw new TypeError('needs_hud_requires_tables');
  const rule = tables.needs, english = language === 'en', key = `hp.v2.needs.hidden:${viewerId}`;
  const words = english ? { hunger: 'Fullness', energy: 'Energy', low: 'Low', hide: 'Hide needs', show: 'Show needs' }
    : { hunger: 'Bụng no', energy: 'Sức', low: 'Thấp', hide: 'Ẩn chỉ số', show: 'Hiện chỉ số' };
  let hidden = false, disposed = false, lastEffects = null;
  let savedStorage;
  try { savedStorage = storage ?? win?.localStorage; hidden = savedStorage?.getItem(key) === 'hidden'; } catch {}
  const element = doc.createElement('aside'); element.className = 'v2-needs';
  element.setAttribute('aria-label', english ? 'Needs' : 'Chỉ số sinh hoạt');
  element.dataset.lite = String(lite || tier <= 1);
  const rings = doc.createElement('div'); rings.className = 'v2-needs-rings';
  const nodes = {};
  for (const stat of ['hunger', 'energy']) {
    const group = doc.createElement('div'); group.className = 'v2-need';
    const ring = doc.createElement('div'); ring.className = 'v2-need-ring'; ring.setAttribute('role', 'progressbar');
    ring.setAttribute('aria-label', words[stat]); ring.setAttribute('aria-valuemin', String(rule.min)); ring.setAttribute('aria-valuemax', String(rule.max));
    const value = doc.createElement('span'); value.className = 'v2-need-value'; ring.appendChild(value);
    const label = doc.createElement('span'); label.className = 'v2-need-label'; label.textContent = words[stat];
    if (typeof doc.createElementNS === 'function') {
      const ns = 'http://www.w3.org/2000/svg', icon = doc.createElementNS(ns, 'svg');
      icon.setAttribute('viewBox', '0 0 24 24'); icon.setAttribute('width', '18'); icon.setAttribute('height', '18');
      icon.setAttribute('aria-hidden', 'true'); icon.setAttribute('focusable', 'false'); icon.style.verticalAlign = 'middle';
      const use = doc.createElementNS(ns, 'use'), sprite = new URL('../../assets/v2/d2-icons.svg', import.meta.url);
      sprite.hash = stat === 'hunger' ? 'd2-need-bung-no' : 'd2-need-suc';
      use.setAttribute('href', sprite.href); icon.appendChild(use); label.appendChild(icon);
    }
    const status = doc.createElement('span'); status.className = 'v2-need-status';
    group.appendChild(ring); group.appendChild(label); group.appendChild(status); rings.appendChild(group);
    nodes[stat] = { group, ring, value, status };
  }
  const toggle = doc.createElement('button'); toggle.type = 'button'; toggle.className = 'v2-needs-toggle';
  element.appendChild(rings); element.appendChild(toggle);
  const css = doc.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('../../css/v2/needs.css', import.meta.url).href;
  doc.head.appendChild(css); (host ?? doc.body).appendChild(element);
  function setHidden(value, remember = true) {
    hidden = !!value; rings.hidden = hidden; toggle.textContent = hidden ? words.show : words.hide;
    toggle.setAttribute('aria-label', toggle.textContent); toggle.setAttribute('aria-pressed', String(hidden));
    if (remember) { try { savedStorage?.setItem(key, hidden ? 'hidden' : 'visible'); } catch {} }
  }
  const click = () => setHidden(!hidden);
  toggle.addEventListener('click', click); setHidden(hidden, false);
  let values = { hunger: rule.max, energy: rule.max };
  const token = { values };
  function update(state) {
    if (disposed || !state || !Number.isFinite(state.bungNo) || !Number.isFinite(state.suc)) return;
    values = { hunger: lazyValue(state.bungNo, 0, 0), energy: lazyValue(state.suc, 0, 0) };
    for (const stat of ['hunger', 'energy']) {
      const node = nodes[stat], value = values[stat], low = value < rule.lowThreshold;
      node.ring.style.setProperty('--need-fraction', String(value / rule.max));
      node.ring.setAttribute('aria-valuenow', String(Math.round(value)));
      node.ring.setAttribute('aria-valuetext', `${Math.round(value)} / ${rule.max}${low ? ', ' + words.low : ''}`);
      node.value.textContent = String(Math.round(value)); node.group.dataset.low = String(low);
      node.status.textContent = low ? words.low : '';
    }
    if (owner !== token) return;
    token.values = values;
    const detail = effects(values), signature = JSON.stringify(detail);
    if (signature !== lastEffects) {
      lastEffects = signature;
      const CustomEventClass = win?.CustomEvent ?? globalThis.CustomEvent;
      if (win?.dispatchEvent && CustomEventClass) win.dispatchEvent(new CustomEventClass('hp-v2-needs', { detail }));
    }
  }
  function acceptStats(frame) {
    if (frame?.op !== S2C.STATS || !Array.isArray(frame.v)) return;
    const hunger = frame.mask & (1 << STAT.HUNGER) ? frame.v[STAT.HUNGER] : values.hunger;
    const energy = frame.mask & (1 << STAT.STAMINA) ? frame.v[STAT.STAMINA] : values.energy;
    update({ bungNo: hunger, suc: energy });
  }
  const refresh = () => { if (!disposed && solo) update(solo.state()); };
  owner = token;
  update({ bungNo: rule.max, suc: rule.max });
  refresh();
  const off = subscribeStats?.(acceptStats);
  return Object.freeze({ element, update, acceptStats, refresh, setHidden,
    dispose() {
      if (disposed) return; disposed = true;
      off?.(); toggle.removeEventListener('click', click); element.remove(); css.remove();
      if (owner === token) owner = null;
    },
  });
}
