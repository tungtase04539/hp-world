# G5-INT — Integration report

Ngày: 2026-10-27  Worktree: `phaseD/g5-int`

Ðã ghép theo th? t? `g5-auth`, `g5-inv`, `g5-xp`, `g5-e2e`; m?i gói có merge commit trên nhánh tích h?p. H?p d?ng `production.js` gi? authority/world c?a auth, inventory reservation idempotency c?a inv, và trusted activity intervals/XP dedupe c?a xp. `npm ci --prefix server` và `npm ci --prefix tools/qa` d?u PASS (0 vulnerabilities).

E2E production-like dã ch?y nhi?u vòng và t? d?n Compose/Chrome. Vòng cu?i: migration hi?n t?i 201, health PASS, b?n session WebSocket, b?n Chrome context (2 desktop/2 mobile), friendship/party PASS, `group_create` 200, d? b?n role/ready, restart d?c l?i d? 4 group rows (HTTP 200). JSON/?nh/log: `C:/Users/Admin/hp-world-work/phaseD/g5-int/phaseD/c2/g5-e2e-evidence/` (`compose-result.json`, `browser-summary.json`, `client-*-login.png`, `client-*-reload.png`).

Ði?m d?: authority t? ch?i bu?c inventory production (`403 not_eligible`) vì accepted STATE t?i station chua du?c công nh?n qua gateway; do dó chua có completion, XP/reward ho?c merit ledger. Ðây là NO-GO tích h?p, không che b?ng DB fixture. E2E vòng cu?i dùng `GROUP_E2E_SKIP_GPU=1` vì dGPU lock dang b?n; runner dã có gpulock path và các vòng tru?c xác nh?n Chrome th?t khi lock r?nh. `tests/talent/group/*.test.mjs` cùng regression G5: 69 pass, 0 fail. `npm test` máy ch? dang ch?y; net suite có các test ph? thu?c package `three` d? do repo không có root install (ngoài G5 code).

STATUS: GROUP-NO-GO: accepted STATE station b? gateway t? ch?i, nên inventory/completion/reward/merit chua ch?y; xem `C:/Users/Admin/hp-world-work/phaseD/g5-int/phaseD/c2/g5-e2e-evidence/compose-result.json` và `browser-summary.json`.
