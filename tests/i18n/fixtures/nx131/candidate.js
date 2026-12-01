import { t, tf } from '../i18n.js';
import { tr as contextual } from './helpers.js';

const lang = 'vi';
const tr = (vi, en) => lang === 'en' ? en : vi;
const name = 'visitor';

button.textContent = 'Mưa rào';
tr('x');

tr('Chào {name}', 'Hello {name}');
tr(`Chào ${name}`, `Hello ${name}`);
contextual(ctx, 'Đang tải', 'Loading');
const heading = { vi: 'Mục lục', en: 'Contents' };
const catalogue = { vi: { title: 'Trang mới' }, en: { title: 'New page' } };
t('settingsTitle');
tf('mpSec', { N: 2 });
const place = 'Hải Phòng';
const food = 'Bánh đa cua';
const pattern = /Mưa rào ['"`]/u;
// Mưa rào, tr('x'), and 'Đang tải' in a comment are inert.
/* 'Mưa rào' */

globalThis.__nx131_fixture_executed = true;
throw new Error('NX131 source fixture must remain inert');
