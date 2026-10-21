# tools/qa/fb_probe.py — WP7-E: đo mặt tiền game vs thật, KHÔNG gọi DeepSeek (Pillow + numpy).
#
# Đầu vào là ảnh ghép 2 khung của pano_pair.py: <pairs>/<id>.jpg (1928×498: REAL x 0..959 | khe 8 | GAME x 968..1927,
# hàng ảnh y 22..497). Dải mặt tiền = hàng 68..278 trong mỗi khung (= hàng 90..300 của ảnh ghép).
# Loại khỏi dải: cây (hue 65–170°, S > 0,18), UI đã che xám (mọi kênh trong 128 ± 2), trời (hue 185–250°, V > 0,75).
# Mỗi bên cần ≥ 2000 pixel còn lại, nếu không view bị bỏ.
#
# Chỉ số mỗi bên: medianS, medianV, chromaShare (S > 0,25), speckle (phương sai Laplacian 4 lân cận của độ sáng
# convert('L') sau GaussianBlur(2), trên mask đã ăn mòn 3 px), hueBins (white/grey/cream/yellow/other, đúng thứ tự ưu tiên).
# Báo cáo = trung bình qua các view mỗi bên + ratio game/real; --per-view thêm chi tiết từng view.
#
# usage: python -I tools/qa/fb_probe.py --pairs DIR [all | <id …> | ids.json] [--sample N] [--seed 7]
#                                       [--out report.json] [--per-view]
import argparse
import json
import os
import sys

sys.dont_write_bytecode = True   # không để __pycache__ trong tools/qa khi import pano_pair
HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import pano_pair as pp  # noqa: E402  (hằng số khung)

import numpy as np  # noqa: E402
from PIL import Image, ImageFilter  # noqa: E402

BAND_Y0, BAND_Y1 = 68, 278          # hàng trong PANE (thêm LABEL_H = hàng 90..300 của ảnh ghép)
MIN_PIXELS = 2000


def mulberry32(seed):
    a = int(seed) & 0xFFFFFFFF

    def rnd():
        nonlocal a
        a = (a + 0x6D2B79F5) & 0xFFFFFFFF
        t = a
        t = ((t ^ (t >> 15)) * (t | 1)) & 0xFFFFFFFF
        t = (t ^ ((t + (((t ^ (t >> 7)) * (t | 61)) & 0xFFFFFFFF)) & 0xFFFFFFFF)) & 0xFFFFFFFF
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296.0
    return rnd


def expand_ids(tokens, pairs_dir):
    if not tokens or (len(tokens) == 1 and tokens[0] == 'all'):
        return sorted(f[:-4] for f in os.listdir(pairs_dir)
                      if f.endswith('.jpg') and not f.startswith('_'))
    out = pp.expand(list(tokens), pairs_dir)
    seen, uniq = set(), []
    for vid in out:
        if vid not in seen:
            seen.add(vid)
            uniq.append(vid)
    return uniq


def side_stats(band):
    """band = PIL RGB 960×210 → dict chỉ số (hoặc None nếu < MIN_PIXELS pixel hợp lệ)."""
    rgb = np.asarray(band.convert('RGB'))
    hsv = np.asarray(band.convert('HSV')).astype(np.float32)
    h = hsv[..., 0] * (360.0 / 255.0)
    s = hsv[..., 1] / 255.0
    v = hsv[..., 2] / 255.0
    r = rgb[..., 0].astype(np.int32)
    g = rgb[..., 1].astype(np.int32)
    b = rgb[..., 2].astype(np.int32)
    veg = (h >= 65) & (h <= 170) & (s > 0.18)
    ui = (np.abs(r - 128) <= 2) & (np.abs(g - 128) <= 2) & (np.abs(b - 128) <= 2)
    sky = (h >= 185) & (h <= 250) & (v > 0.75)
    inc = ~(veg | ui | sky)
    n = int(inc.sum())
    if n < MIN_PIXELS:
        return None

    medianS = float(np.median(s[inc]))
    medianV = float(np.median(v[inc]))
    chromaShare = float((s[inc] > 0.25).mean())

    # speckle: Laplacian 4 lân cận của độ sáng sau blur 2 px; mask ăn mòn 3 px (MinFilter(7))
    lum = np.asarray(band.convert('L').filter(ImageFilter.GaussianBlur(2)), dtype=np.float64)
    lap = np.zeros_like(lum)
    lap[1:-1, 1:-1] = (4.0 * lum[1:-1, 1:-1] - lum[:-2, 1:-1] - lum[2:, 1:-1]
                       - lum[1:-1, :-2] - lum[1:-1, 2:])
    eroded = np.asarray(Image.fromarray((inc.astype(np.uint8) * 255), 'L').filter(ImageFilter.MinFilter(7))) > 0
    inner = np.zeros_like(eroded)
    inner[1:-1, 1:-1] = eroded[1:-1, 1:-1]
    vals = lap[inner]
    speckle = float(np.var(vals)) if vals.size else None

    white = (s < 0.15) & (v >= 0.75)
    grey = (s < 0.15) & ~white
    cream = (s < 0.35) & (h >= 20) & (h < 65) & ~(white | grey)
    yellow = (s >= 0.35) & (h >= 35) & (h < 65)
    other = ~(white | grey | cream | yellow)
    denom = float(n)
    hueBins = {
        'white': float((white & inc).sum()) / denom,
        'grey': float((grey & inc).sum()) / denom,
        'cream': float((cream & inc).sum()) / denom,
        'yellow': float((yellow & inc).sum()) / denom,
        'other': float((other & inc).sum()) / denom,
    }
    return {'medianS': medianS, 'medianV': medianV, 'chromaShare': chromaShare,
            'speckle': speckle, 'hueBins': hueBins}


def r5(x):
    return None if x is None else round(float(x), 5)


def round_stats(st):
    if st is None:
        return None
    return {
        'medianS': r5(st['medianS']), 'medianV': r5(st['medianV']),
        'chromaShare': r5(st['chromaShare']), 'speckle': r5(st['speckle']),
        'hueBins': {k: r5(v) for k, v in st['hueBins'].items()},
    }


def mean_stats(list_stats):
    if not list_stats:
        return None
    out = {}
    for key in ('medianS', 'medianV', 'chromaShare', 'speckle'):
        vals = [st[key] for st in list_stats if st.get(key) is not None]
        out[key] = r5(np.mean(vals)) if vals else None
    bins = {}
    for key in ('white', 'grey', 'cream', 'yellow', 'other'):
        bins[key] = r5(np.mean([st['hueBins'][key] for st in list_stats]))
    out['hueBins'] = bins
    return out


def ratio_of(real, game):
    out = {}
    for key in ('medianS', 'medianV', 'chromaShare', 'speckle'):
        a, b = real.get(key), game.get(key)
        out[key] = r5(b / a) if (a is not None and b is not None and a != 0) else None
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(prog='fb_probe.py')
    ap.add_argument('--pairs', required=True)
    ap.add_argument('--sample', type=int, default=None)
    ap.add_argument('--seed', type=int, default=7)
    ap.add_argument('--out', default=None)
    ap.add_argument('--per-view', dest='per_view', action='store_true')
    ap.add_argument('ids', nargs='*')
    a = ap.parse_args(argv)

    pairs_dir = a.pairs
    if not os.path.isdir(pairs_dir):
        print(f'ERROR: --pairs không tồn tại: {pairs_dir}', file=sys.stderr)
        return 2
    ids = expand_ids(a.ids, pairs_dir)
    if a.sample is not None and 0 <= a.sample < len(ids):
        arr = sorted(ids)
        rnd = mulberry32(a.seed)
        for i in range(len(arr) - 1, 0, -1):
            j = int(rnd() * (i + 1))
            arr[i], arr[j] = arr[j], arr[i]
        ids = sorted(arr[:a.sample])

    expect = (pp.PANE_W * 2 + pp.GAP, pp.PANE_H + pp.LABEL_H)   # 1928 × 498
    real_list, game_list, per_view = [], [], []
    skipped = 0
    y0, y1 = pp.LABEL_H + BAND_Y0, pp.LABEL_H + BAND_Y1
    for vid in ids:
        f = os.path.join(pairs_dir, f'{vid}.jpg')
        try:
            im = Image.open(f).convert('RGB')
        except Exception:
            skipped += 1
            continue
        if im.size != expect:
            skipped += 1
            continue
        try:
            rb = im.crop((0, y0, pp.PANE_W, y1))
            gb = im.crop((pp.PANE_W + pp.GAP, y0, 2 * pp.PANE_W + pp.GAP, y1))
            rs, gs = side_stats(rb), side_stats(gb)
        except Exception:
            skipped += 1
            continue
        if rs is None or gs is None:
            skipped += 1
            continue
        real_list.append(rs)
        game_list.append(gs)
        if a.per_view:
            per_view.append({'id': vid, 'real': round_stats(rs), 'game': round_stats(gs), 'ratio': ratio_of(rs, gs)})

    real_mean = mean_stats(real_list)
    game_mean = mean_stats(game_list)
    report = {
        'n': len(real_list),
        'skipped': skipped,
        'real': real_mean,
        'game': game_mean,
        'ratio': ratio_of(real_mean, game_mean) if (real_mean and game_mean) else {k: None for k in ('medianS', 'medianV', 'chromaShare', 'speckle')},
    }
    if a.per_view:
        report['perView'] = per_view
    if a.out:
        os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
        with open(a.out, 'w', encoding='utf8') as fh:
            json.dump(report, fh, ensure_ascii=False)
    printed = {k: v for k, v in report.items() if k != 'perView'}
    print(json.dumps(printed))
    return 0


if __name__ == '__main__':
    sys.exit(main())
