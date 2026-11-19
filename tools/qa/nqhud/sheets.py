"""NQHUD1 screenshot contact sheets, without altering the captured UI."""
import json
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path('/Users/macstudio/hp-world-work/jobs-out/HUD_SHARED')
font = ImageFont.load_default(size=18)
small = ImageFont.load_default(size=15)
made = []

def save(im, name):
    for quality in [85, 75, 65, 55, 45]:
        buf = BytesIO()
        im.save(buf, 'JPEG', quality=quality, optimize=True)
        if len(buf.getvalue()) <= 2_000_000:
            break
    if len(buf.getvalue()) > 2_000_000:
        raise ValueError(name + ' exceeds 2 MB')
    (root / name).write_bytes(buf.getvalue())
    made.append({'file': name, 'bytes': len(buf.getvalue()), 'size': im.size})

def load(name):
    p = root / name / 'inventory.json'
    return json.loads(p.read_text()) if p.exists() else None

for theme, before_name, after_name in [
    ('day', 'NQHUD1-before-safe-day', 'NQHUD1-verified-day'),
    ('night', 'NQHUD1-before-night', 'NQHUD1-verified-night')
]:
    before, after = load(before_name), load(after_name)
    if not before or not after:
        continue
    for b_run in before['runs']:
        variant = b_run['variant']
        a_run = next((r for r in after['runs'] if r['variant'] == variant), None)
        if not a_run or len(a_run['shots']) != 6:
            continue
        width = b_run['viewport']['width'] if variant != 'pc' else 960
        height = round(b_run['viewport']['height'] * width / b_run['viewport']['width'])
        row_h = height + 54
        sheet = Image.new('RGB', (2 * width, 6 * row_h + 38), '#f4f1e8')
        draw = ImageDraw.Draw(sheet)
        draw.text((12, 10), f'NQHUD1 | {variant} | {theme} | real Metal | safe areas emulated', fill='#142d34', font=font)
        for i, b in enumerate(b_run['shots']):
            a = next(s for s in a_run['shots'] if s['situation'] == b['situation'])
            for col, shot, folder, label in [(0, b, before_name, 'BASE b30550e'), (1, a, after_name, 'AFTER')]:
                x, y = col * width, 38 + i * row_h
                targets = shot.get('actionableTargets', len([r for r in shot['interactive'] if r['actionable']]))
                draw.text((x + 10, y + 4), f"{label} | {shot['situation']}", fill='#142d34', font=font)
                draw.text((x + 10, y + 28), f"{targets} targets | {shot['textBlocks']} text blocks | {len(shot['surfaces'])} DOM groups", fill='#36515a', font=small)
                im = Image.open(root / folder / shot['file']).convert('RGB').resize((width, height))
                sheet.paste(im, (x, y + 54))
        save(sheet, f'NQHUD1-{variant}-{theme}-before-after.jpg')

for folder in ['NQHUD1-verified-portrait', 'NQHUD1-verified-landscape', 'NQHUD1-verified-pc', 'NQHUD1-verified-gift', 'NQHUD1-verified-host', 'NQHUD1-verified-walk', 'NQHUD1-verified-flag', 'NQHUD1-verified-controls', 'NQHUD1-verified-keyboard', 'NQHUD1-verified-clap-hub', 'NQHUD1-verified-clap-context', 'NQHUD1-verified-phone-apps', 'NQHUD1-verified-wall']:
    for path in (root / folder).glob('*-flows.json'):
        variant = path.stem.removesuffix('-flows')
        rows = json.loads(path.read_text())
        for activity in ['drum', 'flowers', 'teacher', 'board', 'wall', 'timeline', 'photo', 'salute', 'clap', 'walk-yard', 'walk-corridor', 'hub', 'info', 'rooms', 'notice', 'idle', 'english', 'host', 'identity', 'uniform', 'vehicle', 'city', 'controls', 'keyboard']:
            frames = [r for r in rows if r.get('file') and r['name'].startswith(activity + '-') and not r['name'].endswith('-failure')]
            if not frames:
                continue
            width = {'portrait':430, 'landscape':560, 'pc':640}[variant]
            images = [Image.open(root / folder / r['file']).convert('RGB') for r in frames]
            height = round(images[0].height * width / images[0].width)
            sheet = Image.new('RGB', (width * len(frames), height + 58), '#f4f1e8')
            draw = ImageDraw.Draw(sheet)
            for i, (row, im) in enumerate(zip(frames, images)):
                x = i * width
                draw.text((x + 8, 5), variant + ' | ' + row['name'], fill='#142d34', font=small)
                draw.text((x + 8, 30), f"{row.get('actionableTargets', row['targets'])} targets | {row['textBlocks']} text blocks", fill='#36515a', font=small)
                sheet.paste(im.resize((width, height)), (x, 58))
            suffix = '-fresh' if folder.endswith(('-gift', '-wall')) else '-routing' if folder.endswith('-host') else '-apps' if folder.endswith('-phone-apps') else '-hub' if folder.endswith('-clap-hub') else '-context' if folder.endswith('-clap-context') else ''
            save(sheet, f'NQHUD1-{variant}-{activity}{suffix}-strip.jpg')

for variant in ['portrait', 'landscape']:
    folders = ['NQHUD1-base-controls', 'NQHUD1-verified-controls']
    paths = [root / folder / (variant + '-flows.json') for folder in folders]
    if not all(p.exists() for p in paths):
        continue
    rows = [next(r for r in json.loads(p.read_text()) if r.get('file') and r['name'].startswith('controls-idle')) for p in paths]
    images = [Image.open(root / folder / row['file']).convert('RGB') for folder, row in zip(folders, rows)]
    width = 430 if variant == 'portrait' else 932
    height = round(images[0].height * width / images[0].width)
    sheet = Image.new('RGB', (2 * width, height + 74), '#f4f1e8')
    draw = ImageDraw.Draw(sheet)
    for i, (row, im, label) in enumerate(zip(rows, images, ['BASE b30550e', 'AFTER cb56984'])):
        x = i * width
        draw.text((x + 8, 6), label + ' | 9 seconds without input', fill='#142d34', font=font)
        controls = {r['id']: r['opacity'] for r in row.get('controls', [])}
        draw.text((x + 8, 32), 'Stick / map opacity: ' + str(controls.get('joystick', 'hidden')) + ' / ' + str(controls.get('hud-map', 'hidden')), fill='#36515a', font=small)
        draw.text((x + 8, 52), f"{row.get('actionableTargets', row['targets'])} targets | {row['textBlocks']} text blocks", fill='#36515a', font=small)
        sheet.paste(im.resize((width, height)), (x, 74))
    save(sheet, f'NQHUD1-{variant}-controls-before-after.jpg')

made = list({row['file']: row for row in made}.values())
(root / 'NQHUD1-sheets.json').write_text(json.dumps(made, indent=2) + '\n')
print(json.dumps({'sheets':len(made),'maxBytes':max((r['bytes'] for r in made),default=0)}))
