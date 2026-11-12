// Daily-cap receipt annotations describe pay; they do not mark abnormal work.
export const INFO_RECEIPT_FLAGS = Object.freeze(['daily_cap_crossed', 'daily_soft_cap', 'daily_cap_clamped']);

// Callers keep their existing missing/malformed flag checks.
export function abnormalFlags(flags) {
  return Array.from(flags).filter(flag => !INFO_RECEIPT_FLAGS.includes(flag));
}
