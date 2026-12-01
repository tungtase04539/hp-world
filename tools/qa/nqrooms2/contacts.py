"""Index fixed-camera proof without changing the original screenshots."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

out = Path('/Users/macstudio/hp-world-work/jobs-out/ROOMS2_SHARED')
before, after = sys.argv[1:3]
report = json.loads((out / f'{after}_capture.json').read_text())
available = {c['id'] for c in report['cameras']}
groups = {'yard': ['yard_' + side for side in ['north', 'east', 'south', 'west']],
          'narrow_doors': ['D1_into_0_0', 'D4_into_0_1', 'D6_into_1_1', 'G1a_into_0_0', 'G1b_into_0_0']}
for host in ['D7', 'D8', 'D6', 'D4', 'D1', 'J1', 'J2']:
    for floor in [0, 1]:
        views = [f'{host}_veranda_{floor}'] + [f'{host}_into_{floor}_{i}' for i in range(3)]
        groups[f'{host}_floor_{floor}'] = [v for v in views if v in available]
index = []
for tier in [3, 1]:
    for time in ['day', 'night']:
        for group, cameras in groups.items():
            if not cameras:
                continue
            sheet = Image.new('RGB', (1600, 52 + 330 * len(cameras)), '#eee9df')
            draw = ImageDraw.Draw(sheet)
            draw.text((18, 14), f'NQROOMS2 | T{tier} | {time} | {group} | before (left), after (right)', fill='#243e35')
            for row, camera in enumerate(cameras):
                for column, label in enumerate([before, after]):
                    image = ImageOps.contain(Image.open(out / f'{label}_T{tier}_{time}_{camera}.jpg'), (780, 298))
                    sheet.paste(image, (column * 800 + (800 - image.width) // 2, 76 + 330 * row))
                    draw.text((column * 800 + 18, 54 + 330 * row), camera, fill='#243e35')
            name = f'{after}-contact-T{tier}-{time}-{group}.jpg'
            sheet.save(out / name, quality=82)
            assert (out / name).stat().st_size <= 2_000_000
            index.append({'file': name, 'tier': tier, 'time': time, 'cameras': cameras})
(out / f'{after}-contacts.json').write_text(json.dumps(index, indent=2) + '\n')
print(len(index), 'contact sheets')
