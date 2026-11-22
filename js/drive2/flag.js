// Luôn bật cho người chơi. Tắt toàn bộ thay đổi trong một lần tải bằng ?drive2=0.
export const HP_DRIVE2 = new URLSearchParams(globalThis.location?.search || '').get('drive2') !== '0';

// The original mobile renderer schedules auto at 30. Honour explicit limits on every device.
export function drivingFrameCap(base, mobile, mounted, graphics) {
  return HP_DRIVE2 && base === 30 && mobile && mounted && graphics.fps === 'auto' && !graphics.battery ? 60 : base;
}
