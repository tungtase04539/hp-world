# Ghép ảnh render N1 bản 2: python montage.py <out.jpg> <cao ô> <số cột> "<tiêu đề>" ảnh… ("-" = ô trống)
import sys
from PIL import Image, ImageDraw, ImageFont
out, H, cols, title = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
fs = sys.argv[5:]
ims = [None if f == '-' else Image.open(f).convert('RGB') for f in fs]
ims = [None if i is None else i.resize((max(1, round(i.width * H / i.height)), H), Image.LANCZOS) for i in ims]
W = [max((ims[r * cols + c].width for r in range((len(ims) + cols - 1) // cols)
          if r * cols + c < len(ims) and ims[r * cols + c] is not None), default=H // 2) for c in range(cols)]
rows = (len(ims) + cols - 1) // cols
try:
    font = ImageFont.truetype('arial.ttf', 22)
except Exception:
    font = ImageFont.load_default()
sheet = Image.new('RGB', (sum(W) + 4 * (cols + 1), rows * (H + 4) + 40), (40, 40, 44))
d = ImageDraw.Draw(sheet)
d.text((8, 8), title, fill=(235, 235, 235), font=font)
for k, im in enumerate(ims):
    if im is None:
        continue
    r, c = divmod(k, cols)
    x = 4 + sum(W[:c]) + 4 * c + (W[c] - im.width) // 2
    sheet.paste(im, (x, 40 + r * (H + 4)))
sheet.save(out, quality=90)
