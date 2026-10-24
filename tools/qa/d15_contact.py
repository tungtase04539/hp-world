from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

root = Path('C:/Users/Admin/hp-world-work/phaseD/phone_review')
src = root if (root / '1366x768-home.jpg').exists() else root / 'software'
panels = [('home', 'Màn chính'), ('contacts', 'Danh bạ'), ('quests', 'Sổ tay'), ('route', 'Bản đồ · chỉ đường')]
canvas = Image.new('RGB', (1480, 1320), '#092a2e')
draw = ImageDraw.Draw(canvas)
font_path = Path('C:/Windows/Fonts/arial.ttf')
font = ImageFont.truetype(str(font_path), 25) if font_path.exists() else ImageFont.load_default()
title = ImageFont.truetype(str(font_path), 37) if font_path.exists() else font
draw.text((42, 20), 'PHỐ CẢNG · ĐIỆN THOẠI TRONG GAME', fill='#fff3db', font=title)
for i, (name, label) in enumerate(panels):
    file = src / f'1366x768-{name}.jpg'
    if not file.exists():
        continue
    image = Image.open(file).convert('RGB')
    if image.width > 600:
        image = image.crop((image.width - 420, 35, image.width - 8, min(image.height, 735)))
    image.thumbnail((335, 535))
    x, y = 40 + i * 355, 105
    canvas.paste(image, (x + (335 - image.width) // 2, y))
    draw.text((x, 660), label, fill='#ffd178', font=font)
expanded = src / '1366x768-expanded.jpg'
if expanded.exists():
    image = Image.open(expanded).convert('RGB')
    image.thumbnail((1380, 520))
    canvas.paste(image, ((1480 - image.width) // 2, 735))
    draw.text((45, 1280), 'Bản đồ phóng lớn · tuyến giữ từ map2', fill='#ffd178', font=font)
canvas.save(root / 'contact.jpg', quality=89)
