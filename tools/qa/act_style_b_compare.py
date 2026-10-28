"""Pair unmodified real game captures with the approved DC reference renders."""
from pathlib import Path
from PIL import Image, ImageDraw
import json

OUT = Path('C:/Users/Admin/hp-world-work/phaseD/ui3/act-style-b')
report = json.loads((OUT / 'browser.json').read_text(encoding='utf-8'))
assert report.get('ok'), 'Capture must pass before making the review sheet'
figures = []
for run in report['runs']:
    for filename in run['shots']:
        device, theme, activity = filename.removesuffix('.png').split('-', 2)
        reference = (f'{device}-{activity}-reference.png' if activity.startswith('fish-')
                     else f'{device}-{"kite" if activity == "kite" else "checkin"}-reference.png')
        actual, design = Image.open(OUT / filename).convert('RGB'), Image.open(OUT / reference).convert('RGB')
        target = 720 if device == 'pc' else (844 if activity.startswith('fish-') else 562)
        design = design.resize((round(design.width * target / design.height), target), Image.Resampling.LANCZOS)
        pair = Image.new('RGB', (actual.width + design.width, max(actual.height, design.height) + 28), 'white')
        pair.paste(actual, (0, 28)); pair.paste(design, (actual.width, 28))
        draw = ImageDraw.Draw(pair); draw.text((8, 8), 'REAL GAME: ' + filename, fill='black')
        draw.text((actual.width + 8, 8), 'APPROVED DESIGN: ' + reference, fill='black')
        destination = filename.removesuffix('.png') + '-comparison.png'
        pair.save(OUT / destination)
        figures.append(f'<figure><h2>{filename}</h2><a href="{destination}"><img loading="lazy" src="{destination}"></a></figure>')
(OUT / 'index.html').write_text('''<!doctype html><html lang="vi"><meta charset="utf-8"><title>ACT-STYLE-B</title>
<style>body{font:16px system-ui;margin:24px}img{max-width:100%}figure{margin:0 0 36px}a{color:inherit}</style>
<h1>ACT-STYLE-B: game / design</h1><p>Left: real Chrome game, native 1280x720 / 390x844. Right: approved original DC HTML/JS.
Kite and Checkin have PC references; their phone layouts adapt that composition. Design data is illustrative; game data is real.
Fishing/Checkin references are night; Kite is day. The other live theme uses generated UI3 tokens.</p>
<p><a href="browser.json">Browser checks</a> | <a href="online.json">Online receipts</a> |
<a href="diag-lite.txt">Diag lite</a> | <a href="perf.json">Performance</a></p>''' + ''.join(figures) + '</html>', encoding='utf-8')
print(f'{len(figures)} real/reference pairs: {OUT / "index.html"}')
