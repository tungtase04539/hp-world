"""Generate a local evidence index and labeled contact sheets; never publish."""
from pathlib import Path
from html import escape
from PIL import Image, ImageOps, ImageDraw

root = Path('C:/Users/Admin/hp-world-work/phaseD/qa/QA-MP')
images = sorted(p for p in root.rglob('*') if p.suffix.lower() in ('.png', '.jpg', '.webp') and not p.name.startswith('sheet-'))
cards = []
for p in images:
    rel = p.relative_to(root).as_posix()
    cards.append(f'<figure><a href="{escape(rel)}"><img loading="lazy" src="{escape(rel)}" alt="{escape(rel)}"></a><figcaption>{escape(rel)}</figcaption></figure>')
logs = sorted(p for p in root.rglob('*') if p.suffix in ('.json', '.log'))
root.joinpath('index.html').write_text('<!doctype html><html lang="vi"><meta charset="utf-8"><title>QA-MP 26/10/2026</title><style>body{background:#102f35;color:#fff3db;font:16px system-ui;margin:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:16px}figure{margin:0}img{width:100%}a{color:#ffd178}figcaption{overflow-wrap:anywhere}</style><h1>QA-MP · bằng chứng cục bộ</h1><p>Ảnh không tự chứng nhận PASS. Xem QA-MP_REPORT.md và JSON/log; attempts-initial là lượt harness lỗi, giữ để đối chiếu. Các lượt fixture không phải hành trình người mới liên tục.</p><details><summary>JSON và log</summary>'+''.join(f'<p><a href="{escape(p.relative_to(root).as_posix())}">{escape(p.relative_to(root).as_posix())}</a></p>' for p in logs)+'</details><main>'+''.join(cards)+'</main></html>',encoding='utf-8')
for start in range(0, len(images), 12):
    sheet = Image.new('RGB', (1440, 4*300), '#102f35')
    draw = ImageDraw.Draw(sheet)
    for i, p in enumerate(images[start:start+12]):
        x, y = i%3*480, i//3*300
        with Image.open(p) as source:
            thumb = ImageOps.contain(source.convert('RGB'), (472, 268))
            sheet.paste(thumb, (x, y))
        label = p.relative_to(root).as_posix().encode('ascii','replace').decode()
        draw.text((x+4,y+272), label, fill='white')
    sheet.save(root / f'sheet-{start//12+1:02}.jpg', quality=88)
print(f'{len(images)} images indexed')
