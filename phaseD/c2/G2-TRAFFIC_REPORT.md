# G2-TRAFFIC report — 2026-10-26

## Ðã s?a

- `js/traffic.js`: gi?m ngu?ng replan c?a xe b? d?ng t? 110 xu?ng 90 giây. Xe ch?n l?i nhánh tru?c khi k?t kéo dài vu?t ngu?ng nghi?m thu 150 giây.
- `js/traffic_control.js`: gi? ki?m tra kho?ng tr?ng l?i ra; n?u xe ? l?i ra dã d?ng 40 giây thì không ti?p t?c gi? reservation, cho phép gi?i phóng deadlock dây chuy?n t?i các nút giao.
- Không s?a assertion ho?c t?p server.

## B?ng ch?ng

- `node --import ./tests/net/register.mjs --test tests/net/traffic16_sim.test.mjs`: PASS, `stalledOver150: 0`, wrong-way/off-road/overlap d?u 0.
- `node --import ./tests/net/register.mjs --test tests/traffic16.test.mjs`: PASS 18/18.
- `npm ci` trong `server/`: PASS. Root `npm ci` không th? ch?y vì repository không có lockfile; không t?o lockfile m?i.
- `git diff --check`: PASS.

## Còn l?i

Các gate ngoài ph?m vi D16 (TOUR d?y d?, group mission, SFU/mic, v?n hành production) v?n theo các báo cáo ch? qu?n; gói này ch? dóng l?i traffic congestion.
