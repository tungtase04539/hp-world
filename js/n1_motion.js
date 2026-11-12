// Pure locomotion policy; network callers supply server-validated modes/emotes.
export function n1Clip({ speed = 0, seated = false, phone = false, wave = false, previous = 'Idle' } = {}) {
  speed = Number.isFinite(speed) ? Math.max(0, speed) : 0;
  if (seated) return 'Sit';
  if (speed > (previous === 'Run' ? 3.4 : 4.2)) return 'Run';
  if (speed > (previous === 'Walk' ? 0.08 : 0.16)) return 'Walk';
  if (wave) return 'Wave';
  if (phone) return 'Phone';
  return 'Idle';
}
export function n1Interval(distance, tier) {
  if (!Number.isFinite(distance) || distance < 12) return 0;
  return distance < 30 ? 1 / (tier <= 1 ? 15 : 30) : distance < 60 ? 1 / 10 : 1 / 5;
}
