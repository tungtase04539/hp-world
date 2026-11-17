// BACKLOG_Q4: Release 2 giữ CVH release 1; bản dựng lại dành cho 2b.
export const CVH2_LIVE = false;

// QA có thể đối chiếu bằng ?cvh2=1; thiếu/sai/trùng tham số giữ mặc định.
export function cvh2Enabled(search = globalThis.location?.search ?? '') {
  const values = new URLSearchParams(search).getAll('cvh2');
  if (values.length !== 1) return CVH2_LIVE;
  return values[0] === '1' ? true : values[0] === '0' ? false : CVH2_LIVE;
}
