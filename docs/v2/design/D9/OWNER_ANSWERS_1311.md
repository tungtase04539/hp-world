# D9 owner answers — 13/11/2026

Source: owner, chat 13/11/2026. These decisions record the owner's answers to SPEC §14; they do not change runtime or the ingested data/assets.

| # | answer | consumers |
|---|---|---|
| OQ1 | YES. Use the Sổ landmarks page's 4 "chờ mở" slots for Đồ Sơn per `data/so_proposal.json` `waiting4`: `so.landmarks.lm_doson` (Bãi biển Đồ Sơn), `so.landmarks.lm_hondau` (Hải đăng Hòn Dấu), `so.landmarks.lm_baodai` (Biệt thự Bảo Đại), `so.landmarks.lm_tuonglong` (Tháp Tường Long). Cát Bà leaves the Sổ; Quán Hoa folds into the Nhà hát lớn entry (same square, about 120 m; the card mentions Quán Hoa): 23 + 4 = 27. Only with the Đồ Sơn flag ON; OFF means the Sổ is identical to today. No Sổ row for Chùa Hang (Đồ Sơn), Bến Nghiêng or Đền Bà Đế. Đền Bà Đế has no known position and is not built. | M2, G16, D6, G13d |
| OQ2 | YES. Capture the 194 points in `data/sv_coords_doson.js`; captures are internal reference only, never used as textures, committed or published. | owner, M1, M2 |
| OQ3 | Use Khu labels exactly as §5.2; confidence marks are notes, not label text; the `khu3_a` QA note stays. | M2, H4 |
| OQ4 | Static sea (y 0) + painted wet band; no tide. | M2, G6b |
| OQ5 | Player carts/stalls on beaches move to wave 3; lot id pattern unchanged. | G0, M2 |
| OQ6 | YES. Km posts have a green cap; the plate "Đồ Sơn + km" is drawn by the game. | M1 |
| OQ7 | YES. Bến Nghiêng stele has only a short game-drawn title (place name + 13/5/1955); never copy the inscription. | M2, landmark builder |
| OQ8 | YES. Fishing boats (skiff, trawler, passenger variant) fly the national flag: plain red flag, yellow five-point star, game-drawn. Still no registration numbers, names or other flags; net poles keep the orange pennant. | G6b, M2, D7 |
| OQ9 | Field graves stay OFF. | M1, M2 |
| OQ10 | The buffalo-fighting arena/festival stays OUT. | M1, M2 |

Where the body differs:

- §5.2 "to confirm": OQ3 confirms the labels, excludes confidence marks from label text and retains the `khu3_a` QA note.
- §7.6 "text by the game": OQ7 permits only the short place-name/date title; the inscription must never be copied.
- §8 "no flags" and §12 G6b's visual check: OQ8 allows the specified game-drawn national flag on the three boat variants; the other bans and orange net-pole pennant remain.
- §1 "not in D9": OQ5 defers player beach carts/stalls to wave 3 without changing the lot id pattern; OQ10 keeps the arena/festival out.
- §12/§12b Sổ conditions and `data/so_proposal.json`: OQ1 selects `waiting4` with the flag gate, Quán Hoa fold and Cát Bà removal; the three extra Sổ rows are not selected and Đền Bà Đế is not built. Data/assets retain their source bytes.
