// node --import ./tests/net/register.mjs --test tests/net/durtext.test.mjs — NET-PERMAMUTE-SHOWN-AS-DAYS:
// EVENT SANCTION gửi thời hạn trong arg i32; máy chủ kẹp "vĩnh viễn" 0xFFFFFFFF còn 0x7FFFFFFF
// (server/src/game/gateway.js:509 → shared/protocol.js:81,94), nên client phải coi 0x7FFFFFFF là vĩnh viễn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { durText } from '../../js/net/net.js';
import { t, tf } from '../../js/i18n.js';

test('durText: 0x7FFFFFFF (giá trị máy chủ kẹp cho "vĩnh viễn") → vĩnh viễn', () => {
  assert.equal(durText(0x7fffffff, t, tf), t('mpForever'));
});

test('durText: sentinel u32 0xFFFFFFFF và -1 (i32) vẫn là vĩnh viễn', () => {
  assert.equal(durText(0xffffffff, t, tf), t('mpForever'));
  assert.equal(durText(-1, t, tf), t('mpForever'));
});

test('EVENT SANCTION MUTE với 0x7FFFFFFF hiện "vĩnh viễn", không phải "24855 ngày"', () => {
  const txt = tf('chatMuted', { FOR: durText(0x7fffffff, t, tf) });
  assert.equal(txt, '🔇 Bạn bị khoá chat vĩnh viễn.');
  assert.ok(!/ngày/.test(txt), `phải không còn hiện số ngày: ${txt}`);
});

test('durText: thời hạn hữu hạn giữ nguyên cách hiển thị cũ', () => {
  assert.equal(durText(30, t, tf), tf('mpSec', { N: 30 }));
  assert.equal(durText(60, t, tf), tf('mpSec', { N: 60 }));
  assert.equal(durText(120, t, tf), tf('mpMin', { N: 2 }));
  assert.equal(durText(3600, t, tf), tf('mpMin', { N: 60 }));
  assert.equal(durText(7200, t, tf), tf('mpHour', { N: 2 }));
  assert.equal(durText(3 * 86400, t, tf), tf('mpDay', { N: 3 }));
});

test('durText: ngay dưới ngưỡng vĩnh viễn vẫn là thời hạn hữu hạn', () => {
  assert.notEqual(durText(0x7ffffffe, t, tf), t('mpForever'));
});
