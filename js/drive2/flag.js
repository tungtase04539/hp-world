// Luôn bật cho người chơi. Tắt toàn bộ thay đổi trong một lần tải bằng ?drive2=0.
export const HP_DRIVE2 = new URLSearchParams(globalThis.location?.search || '').get('drive2') !== '0';
