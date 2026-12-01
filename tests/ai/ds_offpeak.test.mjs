// ds_offpeak: tính thời gian phải chờ để gọi DeepSeek (chủ dự án 21/10/2026: mọi việc DeepSeek chỉ chạy giờ thấp điểm).
import test from 'node:test';
import assert from 'node:assert/strict';
import { isPeak, offPeakDelay } from '../../tools/ai/ds_offpeak.mjs';

const min = (iso, run = 0) => Math.round(offPeakDelay(new Date(iso), run) / 60000);

test('isPeak: 01–04 và 06–10 UTC thứ Hai–Sáu; cuối tuần luôn thấp điểm', () => {
  assert.equal(isPeak(new Date('2026-10-21T02:30:00Z')), true);
  assert.equal(isPeak(new Date('2026-10-21T04:00:00Z')), false);
  assert.equal(isPeak(new Date('2026-10-21T09:59:00Z')), true);
  assert.equal(isPeak(new Date('2026-10-24T03:00:00Z')), false);
});

test('offPeakDelay: 0 khi đang thấp điểm, chờ tới hết cao điểm khi đang cao điểm', () => {
  assert.equal(min('2026-10-21T04:10:00Z'), 0);
  assert.equal(min('2026-10-21T02:30:00Z'), 91);   // tới 04:00:30
  assert.equal(min('2026-10-24T03:00:00Z'), 0);
});

test('offPeakDelay: minRunMin bỏ qua khung thấp điểm quá ngắn trước cao điểm kế tiếp', () => {
  assert.equal(min('2026-10-21T05:30:00Z', 20), 0);
  assert.equal(min('2026-10-21T05:50:00Z', 20), 251);   // 05:50 → 10:00:30 (khung 04–06 còn 10 phút < 20)
  assert.equal(min('2026-10-26T00:50:00Z', 20), 191);   // thứ Hai 00:50 → 04:00:30
  assert.equal(min('2026-10-23T23:59:00Z', 20), 0);     // thứ Sáu đêm → thứ Bảy, không có cao điểm gần
});
