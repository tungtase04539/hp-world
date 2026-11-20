"""Pair the fixed, packaged native-GPU cameras. No product assets are created."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

root = Path(sys.argv[1])
before, after = sys.argv[2:4]
report = json.loads((root / (after + '_capture.json')).read_text())
written = []
for run in report['runs']:
    for shot in run['shots']:
        suffix = f"_T{run['tier']}_{run['time']}_{shot['camera']}.jpg"
        a, b = root / (before + suffix), root / (after + suffix)
        if not a.exists() or not b.exists():
            continue
        sheet = Image.new('RGB', (1920, 800), '#ede9dd')
        draw = ImageDraw.Draw(sheet)
        draw.text((18, 12), f"NQROOMS3 | {shot['camera']} | T{run['tier']} | {run['time']} | ANGLE Metal / Apple M5 Ultra", fill='#23382e')
        for i, (file, label) in enumerate([(a, 'Before: pinned hotfix base'), (b, 'After: NQROOMS3 shared room interiors')]):
            picture = ImageOps.contain(Image.open(file), (944, 730))
            sheet.paste(picture, (i * 960 + (960 - picture.width) // 2, 60 + (730 - picture.height) // 2))
            draw.text((i * 960 + 18, 37), label, fill='#23382e')
        file = root / ('sheet_' + after + suffix)
        sheet.save(file, quality=87)
        assert file.stat().st_size < 2000000
        written.append(file.name)
    for room, count in [('P2', 3), ('P12', 2)]:
        if not all((root / f"{prefix}_T{run['tier']}_{run['time']}_{room}_window_{i + 1}.jpg").exists() for prefix in [before, after] for i in range(count)):
            continue
        sheet = Image.new('RGB', (1920, 1040), '#ede9dd')
        draw = ImageDraw.Draw(sheet)
        draw.text((18, 10), f"{room}: neighbouring openings share one room | T{run['tier']} | {run['time']}", fill='#23382e')
        for row, (prefix, label) in enumerate([(before, 'Before'), (after, 'After')]):
            draw.text((18, 36 + row * 500), label, fill='#23382e')
            for col in range(count):
                file = root / f"{prefix}_T{run['tier']}_{run['time']}_{room}_window_{col + 1}.jpg"
                picture = ImageOps.contain(Image.open(file), (1920 // count - 16, 470))
                sheet.paste(picture, (col * (1920 // count) + (1920 // count - picture.width) // 2, 62 + row * 500))
        file = root / f"continuity_{after}_T{run['tier']}_{run['time']}_{room}.jpg"
        sheet.save(file, quality=87)
        assert file.stat().st_size < 2000000
        written.append(file.name)
(root / (after + '_sheets.json')).write_text(json.dumps(written, indent=2) + '\n')
print(len(written), 'paired sheets')
