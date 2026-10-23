# N1 — ghép ảnh duyệt thành tờ JPG (python thường + Pillow).
# python tools/char/sheet.py <out.jpg> <cao mỗi ô px> <số cột> <tiêu đề> <ảnh1> [ảnh2 ...]   (ảnh "-" = ô trống)
import sys
from PIL import Image, ImageDraw, ImageFont

def main():
    out, h, cols, title = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
    paths = sys.argv[5:]
    ims = []
    for p in paths:
        if p == '-':
            ims.append(None); continue
        im = Image.open(p).convert('RGB')
        ims.append(im.resize((max(1, round(im.width * h / im.height)), h), Image.LANCZOS))
    w = max((im.width for im in ims if im), default=h)
    rows = (len(ims) + cols - 1) // cols
    top = 34 if title else 0
    sheet = Image.new('RGB', (cols * w, rows * h + top), (24, 24, 26))
    d = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype('arial.ttf', 20)
    except Exception:
        font = ImageFont.load_default()
    if title:
        d.text((10, 6), title, fill=(235, 235, 235), font=font)
    for k, im in enumerate(ims):
        if im is None:
            continue
        x = (k % cols) * w + (w - im.width) // 2; y = top + (k // cols) * h
        sheet.paste(im, (x, y))
    sheet.save(out, quality=90)

if __name__ == '__main__':
    main()
