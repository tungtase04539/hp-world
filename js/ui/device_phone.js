// D6 and D15 share one touch launcher and the same phone lifecycle.
export function initDevicePhone() {
  if (!('ontouchstart' in window || navigator.maxTouchPoints > 0)) return;
  const launcher = document.getElementById('phoneLauncher');
  if (!launcher) return;
  launcher.dataset.devicePhone = 'true';
  launcher.setAttribute('data-hud', '');
}
