/** UI3 line icons. Colour comes from the caller's theme; no state or listeners. */
import { ICON_NAMES, ICON_ALIASES } from './icon-catalog.js';
export { ICON_NAMES, ICON_ALIASES, LEGACY_ICON_MAP } from './icon-catalog.js';

const sprite = new URL('../../assets/ui3/icons.svg', import.meta.url).href;
const names = new Set(ICON_NAMES);
const namespace = 'http://www.w3.org/2000/svg';

export function resolveIconName(name) {
  if (typeof name !== 'string' || !/^[a-z][a-z-]*$/.test(name)) {
    throw new TypeError('Invalid UI3 icon name');
  }
  const resolved = Object.hasOwn(ICON_ALIASES, name) ? ICON_ALIASES[name] : name;
  if (!names.has(resolved)) throw new RangeError(`Unknown UI3 icon: ${name}`);
  return resolved;
}

/** Returns an SVG element. Label the parent button when the icon is decorative. */
export function icon(name, { size = 24, label } = {}) {
  const resolved = resolveIconName(name);
  if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) {
    throw new TypeError('UI3 icon size must be a positive finite number');
  }
  if (label !== undefined && typeof label !== 'string') {
    throw new TypeError('UI3 icon label must be text');
  }
  const createSvg = typeof document.createElementNS === 'function'
    ? (tag) => document.createElementNS(namespace, tag)
    : (tag) => document.createElement(tag);
  const svg = createSvg('svg');
  svg.classList.add('u3-icon');
  for (const [key, value] of Object.entries({
    viewBox: '0 0 24 24', width: size, height: size, fill: 'none',
    stroke: 'currentColor', 'stroke-width': 1.75,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round', focusable: 'false',
  })) svg.setAttribute(key, String(value));
  // Icons retain their aspect ratio in flex rows without a CSS dependency.
  svg.style.flexShrink = '0';
  svg.style.verticalAlign = 'middle';
  if (label?.trim()) {
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
  } else {
    svg.setAttribute('aria-hidden', 'true');
  }
  const use = createSvg('use');
  use.setAttribute('href', `${sprite}#u3-${resolved}`);
  if (typeof svg.append === 'function') svg.append(use);
  else svg.appendChild(use);
  return svg;
}
