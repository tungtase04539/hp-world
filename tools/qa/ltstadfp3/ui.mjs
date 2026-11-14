// CSS color-mix() serializes as color(srgb ...), whose channels are 0..1.
// Report a conservative contrast bound for translucent glass over ANY canvas
// pixel, rather than treating its alpha as opaque or its channels as 0..255.
export function cssColor(value) {
  const numbers = value.match(/[\d.]+/g)?.map(Number);
  if (!numbers || numbers.length < 3) throw Error('unsupported computed color ' + value);
  const scale = value.startsWith('color(srgb ') ? 255 : 1;
  return { rgb: numbers.slice(0, 3).map(n => n * scale), alpha: numbers[3] ?? 1 };
}
export function contrastBound(foreground, background) {
  const f = cssColor(foreground), b = cssColor(background);
  if (f.alpha !== 1) throw Error('opaque UI text required for contrast bound');
  const luminance = rgb => rgb.map(n => { n /= 255; return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; })
    .reduce((sum, n, i) => sum + n * [.2126, .7152, .0722][i], 0);
  const ink = luminance(f.rgb), dark = luminance(b.rgb.map(n => n * b.alpha)), light = luminance(b.rgb.map(n => n * b.alpha + 255 * (1 - b.alpha)));
  if (ink >= dark && ink <= light) return 1;
  const contrast = paper => (Math.max(ink, paper) + .05) / (Math.min(ink, paper) + .05);
  return Math.min(contrast(dark), contrast(light));
}
export function controlUi() {
  const button = document.getElementById('standFirstPerson'); if (!button) return null;
  const r = button.getBoundingClientRect(), style = getComputedStyle(button);
  return { title: button.title, label: button.getAttribute('aria-label'), pressed: button.getAttribute('aria-pressed'), hidden: button.hidden,
    hintDisplay: getComputedStyle(button.querySelector('kbd')).display, radius: style.borderRadius, bottom: style.bottom,
    color: style.color, background: style.backgroundColor, contrast: contrastBound(style.color, style.backgroundColor), contrastMethod: 'lower bound over any canvas RGB backdrop',
    bounds: { x: r.x, y: r.y, width: r.width, height: r.height }, hit: button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
    overlaps: [...document.querySelectorAll('#ctxBtn,#joystick,#btnJumpT,#btnRideT,#touchChatT,#chatBox')].filter(node => {
      const b = node.getBoundingClientRect(); return b.width && b.height && getComputedStyle(node).visibility !== 'hidden' && r.x < b.right && r.right > b.x && r.y < b.bottom && r.bottom > b.y;
    }).map(node => node.id) };
}
