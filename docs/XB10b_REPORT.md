# XB10b-FOLLOWUP — preconditions không đạt (2026-11-08)

Dừng tại mục 0 theo stop rule: P1 và P2 đều không đạt trên nội dung tệp của bản dispatch. Owner cần hoàn tất hai phụ thuộc trước khi triển khai XB10b.

| Precondition | Bằng chứng đã chạy | Kết quả | Owner |
| --- | --- | --- | --- |
| P1: đủ tám street pass | Import thật `PASSES` từ `js/gfx/street/place.js` in `[1,2]` (poles, wires). `content/gfx/street_rules.json` khai báo đủ `1 poles, 2 wires, 3 facade, 4 kerb, 5 seating, 6 bikes, 7 clutter, 8 decals`; registry runtime thiếu pass 3–8. | FAIL | XB5b |
| P2: hook runtime kit ngoài `js/gfx/kits/` | Tìm toàn bộ `.js`/`.mjs` dưới `js/`, loại `js/gfx/kits/**`: không có `prepareKits` hoặc `kits/runtime.js`; stdout rỗng, exit 1. | FAIL | XB2cH |
| P3: trạng thái báo cáo đầu lượt | Dòng cuối trước khi sửa là `STATUS: PARTIAL`. | PASS | — |

Lệnh tái hiện P1 và P2 từ gốc repo:

```sh
node --import ./tests/net/register.mjs --input-type=module -e "import {PASSES} from './js/gfx/street/place.js'; console.log(JSON.stringify(PASSES.map(p=>p.id)))"
# [1,2]
rg -n --glob '*.js' --glob '*.mjs' --glob '!js/gfx/kits/**' 'prepareKits|kits/runtime\.js' js
# Không có kết quả; exit 1.
```

Bằng chứng thô và SHA-256 của các tệp đã kiểm tra: `/work/evidence/xb10b/preconditions.json`, `preconditions.log`; reproducer `/work/evidence/xb10b/preconditions.mjs` trả exit 1 do P1/P2 thất bại. Kiểm preconditions chỉ dùng nội dung tệp, không dùng lịch sử Git.

STATUS: PARTIAL
