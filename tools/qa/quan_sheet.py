from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[2] / 'phaseD' / 'ld' / 'quan_review'
items = [('online-owner.png', 'Chủ quán · trực tuyến'), ('online-buyer.png', 'Khách mua · trực tuyến'),
         ('solo-local.png', 'Một mình · lưu cục bộ'), ('inworld-phone.png', 'App Quán trong game'),
         ('inworld-cart.png', 'Xe đẩy trên vỉa hè')]
sheet = Image.new('RGB', (1280, 1690), '#092a2e')
draw = ImageDraw.Draw(sheet)
font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 26)
for i, (filename, title) in enumerate(items):
    src = Image.open(root / filename).convert('RGB')
    src.thumbnail((600, 490))
    x = 20 + (i % 2) * 630 + (600 - src.width) // 2
    y = 28 + (i // 2) * 550
    draw.rounded_rectangle((20 + (i % 2) * 630, y, 620 + (i % 2) * 630, y + 510), radius=16, fill='#16484c')
    sheet.paste(src, (x, y + 12))
    draw.text((30 + (i % 2) * 630, y + 502), title, font=font, fill='#fff3db')
sheet.save(root / 'quan_contact.jpg', quality=88)
