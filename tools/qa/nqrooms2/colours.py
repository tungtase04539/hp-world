"""Measure fixed world-projected frame patches and make a same-light tier sheet."""
import json
import statistics
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

out = Path('/Users/macstudio/hp-world-work/jobs-out/ROOMS2_SHARED')
label = sys.argv[1]
data = json.loads((out / f'{label}_capture.json').read_text())
table = []
for time in ['day', 'night']:
    for camera in ['N047', 'colour_D6']:
        samples = []
        sheet = Image.new('RGB', (1280,630), '#eee9df')
        draw = ImageDraw.Draw(sheet)
        for column, tier in enumerate([3, 1]):
            run = next(r for r in data['runs'] if r['tier'] == tier and r['time'] == time)
            assert run['ok'] and not run['pageErrors'] and not run['errors'] and not run['http']
            image = Image.open(out / f'{label}_T{tier}_{time}_{camera}.jpg')
            pixels = []
            for point in run['patches'][camera]:
                x, y = round(point['x']), round(point['y'])
                pixels += list(image.crop((x-1, y-1, x+2, y+2)).getdata())
            rgb = [statistics.median(p[c] for p in pixels) for c in range(3)]
            samples.append(rgb)
            # Mark only after sampling; keep the original capture untouched.
            marked = image.copy()
            mark = ImageDraw.Draw(marked)
            for point in run['patches'][camera]:
                x, y = point['x'], point['y']
                mark.rectangle((x-7,y-7,x+7,y+7), outline='#ff7171', width=2)
            marked = ImageOps.contain(marked, (620,480))
            sheet.paste(marked, (column*640+(640-marked.width)//2,45))
            draw.text((column*640+18,18), f'Tier {tier} | {camera} | {time}', fill='#243e35')
            draw.rectangle((column*640+18,535,column*640+118,595), fill=tuple(round(v) for v in rgb))
            draw.text((column*640+135,552), f'Median RGB {rgb}', fill='#243e35')
        delta = [samples[1][c] - samples[0][c] for c in range(3)]
        row = {'camera': camera, 'time': time, 'T3': samples[0], 'T1': samples[1], 'delta': delta, 'pass': all(abs(v) <= 8 for v in delta)}
        table.append(row)
        draw.text((18,610), f'Four projected 3x3 patches; T1-T3 {delta}; native Metal, same camera/light/viewport', fill='#243e35')
        target = out / f'{label}-colour-{camera}-{time}.jpg'
        sheet.save(target, quality=86)
        assert target.stat().st_size <= 2000000
(out / f'{label}-colours.json').write_text(json.dumps(table, indent=2)+'\n')
print(json.dumps(table))
if not all(row['pass'] for row in table):
    sys.exit(1)
