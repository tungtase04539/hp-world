"""NQHUD2: compose unmodified full screenshots; captions sit outside the images."""
import argparse
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

parser = argparse.ArgumentParser()
parser.add_argument('--root', required=True)
parser.add_argument('--a', default='NQHUD2-A-after')
parser.add_argument('--owners', default='NQHUD2-A-owners')
parser.add_argument('--activities', default='NQHUD2-D-activities')
args = parser.parse_args()
root = Path(args.root)
font = ImageFont.load_default(size=20)
manifest = []


def sheet(name, cells, columns=3):
    width = 430 if 'portrait' in name else 640
    images = [(label, Image.open(file).convert('RGB')) for label, file in cells if file.exists()]
    if not images:
        return
    height = max(round(image.height * width / image.width) for _, image in images)
    canvas = Image.new('RGB', (columns * (width + 16) + 16, ((len(images) + columns - 1) // columns) * (height + 52) + 16), '#edf1ee')
    draw = ImageDraw.Draw(canvas)
    for index, (label, image) in enumerate(images):
        x, y = 16 + index % columns * (width + 16), 16 + index // columns * (height + 52)
        draw.text((x, y), label, font=font, fill='#182e31')
        scaled = image.resize((width, round(image.height * width / image.width)), Image.Resampling.LANCZOS)
        canvas.paste(scaled, (x, y + 32))
    target = root / name
    for quality in [83, 76, 68, 60, 50, 40]:
        canvas.save(target, 'JPEG', quality=quality, optimize=True)
        if target.stat().st_size <= 2_000_000:
            break
    assert target.stat().st_size <= 2_000_000, target
    manifest.append({'file': name, 'bytes': target.stat().st_size, 'width': canvas.width, 'height': canvas.height, 'sources': [str(file.relative_to(root)) for _, file in cells if file.exists()]})


for variant in ['portrait', 'landscape', 'pc']:
    before, after = root / 'NQHUD2-A-base', root / args.a
    data = json.loads((after / (variant + '-hud2.json')).read_text())
    for result in data:
        zone = result['name'].split('-')[0]
        cells = [('Base / critical', before / (variant + '-' + zone + '-critical.jpg')), ('Base / blocked', before / (variant + '-' + zone + '-deferred.jpg')),
                 ('After / critical', after / result['critical']['file']), ('After / blocked', after / result['deferred']['file'])]
        cells += [('FIFO / ' + str(i + 1), after / row['file']) for i, row in enumerate(result['samples'])]
        sheet('NQHUD2-' + variant + '-A-' + zone + '-strip.jpg', cells, 4)
    cells = [('Base / value change', root / 'NQHUD2-C-base' / (variant + '-info-expanded.jpg'))]
    cells += [('After / ' + state, root / 'NQHUD2-C-after' / (variant + '-info-' + state + '.jpg')) for state in ['collapsed', 'expanded', 'recollapsed']]
    sheet('NQHUD2-' + variant + '-C-before-after.jpg', cells, 4)
    for category, directory, names in [
        ('A-owners', args.owners, ['owners-held'] + ['owners-' + str(i) for i in range(14)]),
        ('A-cards', 'NQHUD2-A-cards-final', ['cards-held', 'cards-gpu-collapsed', 'cards-gpu-reading', 'cards-update-reading']),
        ('A-save', 'NQHUD2-A-save-final', ['save-held', 'save-reading']),
        ('A-voice', 'NQHUD2-A-voice-final', ['voice-critical-dialog', 'voice-incoming']),
        ('D-activities', args.activities, ['flow-hub', 'flow-drum-context-menu', 'flow-drum-context-playing', 'flow-drum-context-result', 'flow-flowers-context', 'flow-teacher-context-gift', 'flow-wall-context', 'flow-photo-context', 'flow-photo-context-preview', 'flow-city', 'flow-vehicle']),
    ]:
        sheet('NQHUD2-' + variant + '-' + category + '-strip.jpg', [(name, root / directory / (variant + '-' + name + '.jpg')) for name in names], 4)
    if variant == 'portrait':
        sheet('NQHUD2-portrait-A-save-before-after.jpg', [('Base / hub open', root / 'NQHUD2-A-save-base' / 'portrait-save-held.jpg'), ('Base / reading', root / 'NQHUD2-A-save-base' / 'portrait-save-reading.jpg'), ('After / hub open', root / 'NQHUD2-A-save-final' / 'portrait-save-held.jpg'), ('After / reading', root / 'NQHUD2-A-save-final' / 'portrait-save-reading.jpg')], 4)
    for door in ['P6', 'P11', 'P24', 'P32', 'A2-1', 'D4-1']:
        sheet('NQHUD2-' + variant + '-D-' + door + '-strip.jpg', [(state, root / 'NQHUD2-D-doors' / ('NQHUD2_' + variant + '_' + door + '_' + state + '.jpg')) for state in ['prompt', 'inside', 'back']])
    for door in ['D4-4', 'D4-5', 'D4-6']:
        sheet('NQHUD2-' + variant + '-D-' + door + '-strip.jpg', [(state, root / 'NQHUD2-D-upper' / ('NQHUD2-upper_' + variant + '_' + door + '_' + state + '.jpg')) for state in ['prompt', 'inside', 'back']])

(root / 'NQHUD2-sheets.json').write_text(json.dumps(manifest, indent=2) + '\n')
print(json.dumps({'sheets': len(manifest), 'maxBytes': max(row['bytes'] for row in manifest)}))
