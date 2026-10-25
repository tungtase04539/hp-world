## ?? s?a

F-D1-economy ? 25/10/2026, nh?nh `d-econ`, m?t commit s?a sau so?t (kh?ng push/ph?t h?nh).

- **BLOCKER**: ??ng k? ?? 16 N2 full trong OVERSIZE; b? t?i actor d?ng fetchBuffer/fetchGlbParts r?i GLTFLoader.parseAsync. Full Pages chia nguy?n byte t?i ?a 24 MiB/ph?n; lite v?n nguy?n t?p. Kh?ng ??i ch?t l??ng hay ASSETS_SHA.
- **HIGH**: pending RAM kh?a theo net + account, b?n l?u c? account; ch?n callback/retry v? ph?n h?i c? khi ??i t?i kho?n, h?y mount c?. HTTP adapter ki?m account tr??c/sau accessToken ?? kh?ng g?i ? ??nh A b?ng token B. Gi? pending A ri?ng cho A th? l?i.
- **NOTE solo**: ?n fallback khi kh?ng online, ki?m l?i khi m? v? c?p nh?t khi ??i ch? ??; ??ng modal khi v? solo.
- **NOTE thu? xe**: ACK mua/rent/upgrade c?p nh?t ngay xe ?? spawn; sync quy?n c?ng c?p nh?t timer/t?ng. Mua ??t h?y timer thu?, callback ?? v?o h?ng ??i ki?m quy?n m?i tr??c khi x?a.
- Th?m 5 test h?i quy trong `tests/net/economy_review.test.mjs`, bao ph? c? b?n m?c v? race accessToken; c?p nh?t test OVERSIZE c? cho N2.

Ki?m tra:

- `node --test tests/net/economy_review.test.mjs`: **5/5**.
- `node --test --test-concurrency=1 server/test/economy.test.js server/test/economy_http.test.js`: **8/8** (DB + HTTP/WS th?t, c?ng 9708?9709).
- `node --import ./tests/net/register.mjs --test tests/net/economy_vehicle.test.mjs tests/net/roleplay_wardrobe.test.mjs tests/net/n1_rig.test.mjs tests/net/n1_remote.test.mjs`: **12/12**.
- `node tools/check_assets.mjs`: ?? full/lite, g?m 16 N2; audio hash 422 t?p ??t. ASSETS_SHA gi? ghim, kh?c ??u origin/assets-storage l? th?ng tin, kh?ng thi?u asset.
- `node tools/economy_sim.mjs` + `node tools/economy_audit.mjs`: ??t; xu?t l?i b?o c?o, ngu?n tr? ti?u kh?p s? d?, 100.000 m?u/ch? ??, kho?ng c?ch hi?m t?i ?a 50.
- `node tools/qa/economy.mjs`: ??t, ch?y l?i sau s?a cu?i; SwiftShader CPU, c?ng 9707; kh?ng c?n GPU th?t. Fixture VI/EN, mobile/desktop, preview/unmount, kh?ng page error/404.
- `node --test tests/pages/glb_parts.test.mjs tests/pages/build_pages.test.mjs`: **36/37**, m?t test SHA th?t b?i v? amend HEAD trong l?c ch?y; ch?y l?i ri?ng `--test-name-pattern="^k? ho?ch d?ng t? HEAD: kh?ng l?i"` v?i HEAD c? ??nh ??t **1/1**. To?n b? 37 ki?m tra ?? ??t qua hai l??t; planBuild kh?ng l?i, ?? 16 N2 chia ph?n v? lite nguy?n t?p.
- Parse ph?t h?nh b?ng esbuild c?a c? 6 module s?a: ??t. L?n ??u Pages thi?u esbuild; ?? `npm ci --ignore-scripts --no-audit --no-fund` ? tools/qa r?i ch?y l?i.

Kh?ng b? l?i m?c BLOCKER/HIGH/NOTE n?o trong b?o c?o. Gi?i h?n nghi?m thu g?c v?n c?n: Supabase th?t sau g?p D14, ?i?n tho?i v?t l?/to?n c?nh v? skin xe qua wire; kh?ng suy c?c ki?m tra n?y th?nh ?? ??t. Server QA ?? ??ng; kh?ng d?ng c?ng 9600?9699, kh?ng push/ph?t h?nh.
