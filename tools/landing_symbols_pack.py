# tools/landing_symbols_pack.py — LANDING2: đóng gói biểu tượng Hải Phòng cho trang chủ Tri ân 20/11.
#   python tools/landing_symbols_pack.py <thư mục ảnh gốc PNG> [thư mục đích = assets/brand/tri-an]
# Ảnh gốc: GPT Image (gpt-image-2.5-sunburst), nền trong suốt; câu lệnh + tên tệp gốc ghi ở assets/brand/tri-an/SOURCES.md.
# Dải chân trời: cắt theo vùng có hình, làm mờ dần hai mép ngang và mép dưới (phần nước do canvas tô tiếp), WebP có alpha.
# Huy hiệu tròn: cắt sát, đưa về ô vuông 240 px (hiển thị 96–120 px, ×2), WebP có alpha.
# In ra: kích thước, số byte, toạ độ đường mặt đất (tỉ lệ theo chiều cao) và màu nước trung bình — các số này ghim trong js/landing_tri_an.js.
import os, sys, hashlib, json
from PIL import Image

SRC = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/brand/tri-an'
SKY = {  # đích: (tệp gốc, chiều rộng đích)
    'skyline-day.webp': ('sky_day_b', 1640), 'skyline-night.webp': ('sky_night_a', 1640),
    'skyline-wide-day.webp': ('sky2_day_a', 2048), 'skyline-wide-night.webp': ('sky2_night_a', 2048),
}
VIG = {'sym-nhahat.webp': 'v_nhahat', 'sym-cau.webp': 'v_cau', 'sym-cang.webp': 'v_cang', 'sym-lechan.webp': 'v_lechan',
       'sym-nhaken.webp': 'v_nhaken2', 'sym-phuong.webp': 'v_phuong'}
SKY_MAX, VIG_MAX = 120_000, 25_000
PAD_TOP, WATER, FADE_Y, FADE_X = 14, 72, 52, 56   # px trên ảnh gốc 2048


def find(prefix):
    hits = sorted(f for f in os.listdir(SRC) if f.startswith(prefix + '_') and f.endswith('.png'))
    if not hits: raise SystemExit('thiếu ảnh gốc ' + prefix)
    return os.path.join(SRC, hits[-1])


def save(im, path, cap):
    # hạ chất lượng trước, rồi mới thu nhỏ (10 % mỗi nấc) cho tới khi vừa trần
    for scale in (1.0, 0.9, 0.8, 0.7):
        cur = im if scale == 1.0 else im.resize((round(im.width * scale / 2) * 2, round(im.height * scale / 2) * 2), Image.LANCZOS)
        for q in (86, 82, 78, 74, 70, 66):
            cur.save(path, 'WEBP', quality=q, alpha_quality=90, method=6)
            if os.path.getsize(path) <= cap: return q, cur.size
    raise SystemExit(path + ' vượt trần ' + str(cap))


def skyline(src, width):
    im = Image.open(src).convert('RGBA'); W, H = im.size; a = im.getchannel('A'); px = a.load()
    rows = [sum(1 for x in range(0, W, 4) if px[x, y] > 128) for y in range(H)]
    top = next(y for y, c in enumerate(rows) if c > 0)
    ground = next(y for y, c in enumerate(rows) if c >= W // 4 - 2)      # hàng đầu tiên kín hết chiều ngang = mép nước
    y0, y1 = max(0, top - PAD_TOP), min(H, ground + WATER)
    water = im.crop((0, min(H - 8, ground + 24), W, min(H, ground + WATER))).convert('RGB').resize((1, 1), Image.BOX).getpixel((0, 0))
    im = im.crop((0, y0, W, y1)); w, h = im.size; a = im.getchannel('A'); px = a.load()
    for y in range(h):
        fy = min(1.0, (h - 1 - y) / FADE_Y)
        for x in range(w):
            f = min(fy, x / FADE_X, (w - 1 - x) / FADE_X, 1.0)
            if f < 1.0: px[x, y] = int(px[x, y] * max(0.0, f))
    im.putalpha(a)
    if width != w: im = im.resize((width, round(h * width / w)), Image.LANCZOS)
    return im, (ground - y0) / (y1 - y0), water


def vignette(src):
    im = Image.open(src).convert('RGBA'); im = im.crop(im.getbbox()); w, h = im.size; s = max(w, h)
    sq = Image.new('RGBA', (s, s), (0, 0, 0, 0)); sq.alpha_composite(im, ((s - w) // 2, (s - h) // 2))
    return sq.resize((240, 240), Image.LANCZOS)


os.makedirs(OUT, exist_ok=True)
report, total = [], 0
for name, (prefix, width) in SKY.items():
    src = find(prefix); im, ground, water = skyline(src, width); path = os.path.join(OUT, name); q, size = save(im, path, SKY_MAX)
    report.append({'file': name, 'source': os.path.basename(src), 'size': size, 'bytes': os.path.getsize(path), 'q': q,
                   'ground': round(ground, 4), 'water': '#%02X%02X%02X' % water, 'sha256': hashlib.sha256(open(path, 'rb').read()).hexdigest()})
for name, prefix in VIG.items():
    src = find(prefix); im = vignette(src); path = os.path.join(OUT, name); q, size = save(im, path, VIG_MAX)
    report.append({'file': name, 'source': os.path.basename(src), 'size': size, 'bytes': os.path.getsize(path), 'q': q,
                   'sha256': hashlib.sha256(open(path, 'rb').read()).hexdigest()})
for r in report: print(json.dumps(r))
print('total bytes', sum(r['bytes'] for r in report))
