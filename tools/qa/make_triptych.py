# tools/qa/make_triptych.py — WP7-E: ảnh ba khung REAL | IMAGE X | IMAGE Y cho giám khảo PAIRED (ds_pano_ab).
#
# `build`: mỗi (view, sample) một JPEG 2896×498 (nhãn 22 px | REAL 960×476 | khe 8 | X 960×476 | khe 8 | Y 960×476),
#   REAL cắt đúng FOV như pano_pair.make_pair, hai khung game lấy từ --before / --after, che UI xám y hệt pano_pair.
#   Thứ tự X/Y sinh từ seed, CHỈ ghi vào <out>/_key.json (không bao giờ nằm trong đề hay tên tệp).
#   Quy tắc: b = sha256(f"{seed}:{id}").digest()[0]; mẫu 1 đặt AFTER vào X nếu b & 1 == 1, ngược lại BEFORE vào X;
#   mẫu lẻ giống mẫu 1, mẫu chẵn đảo lại (mẫu 2 luôn ngược mẫu 1).
# `degrade`: giảm bão hoà vùng tường (không đụng cây/trời), tuỳ chọn --flatten lọc trung vị 7×7 như proxy "xoá dải biển".
#
# usage: python -I tools/qa/make_triptych.py build --before DIR --after DIR --out DIR [--real DIR] [--seed 7] [--samples 2]
#                                                    [--force] (all | <id …> | ids.json)
#        python -I tools/qa/make_triptych.py degrade --in DIR --out DIR [--desat 0.35] [--flatten] (all | <id …> | ids.json)
# Chạy bằng python -I: thư mục script KHÔNG tự vào sys.path → chèn HERE trước khi import pano_pair.
import argparse
import hashlib
import json
import os
import sys

sys.dont_write_bytecode = True   # không để __pycache__ trong tools/qa khi import pano_pair
HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import pano_pair as pp  # noqa: E402  (real_crop_box, masks_pane, LAYOUTS, REAL_DIR, FONT, GRAY, …)

from PIL import Image, ImageDraw, ImageFilter  # noqa: E402

CANVAS_W = pp.PANE_W * 3 + pp.GAP * 2          # 2896
CANVAS_H = pp.PANE_H + pp.LABEL_H              # 498
PANE_X = (0, pp.PANE_W + pp.GAP, 2 * (pp.PANE_W + pp.GAP))   # 0, 968, 1936
PNG_EXTS = '.png'


def order_for(seed, vid, k):
    """Danh sách nguồn đặt vào khung X cho mẫu 1..k (phần tử i = mẫu i+1)."""
    b = hashlib.sha256(f'{seed}:{vid}'.encode()).digest()[0]
    first, other = ('after', 'before') if (b & 1) else ('before', 'after')
    return [(first if i % 2 == 0 else other) for i in range(k)]


def _all_intersection(before_dir, after_dir):
    def names(d):
        return {f[:-4] for f in os.listdir(d) if f.endswith(PNG_EXTS) and not f.endswith('.tmp.png')}
    return sorted(names(before_dir) & names(after_dir))


def _expand_build(tokens, before_dir, after_dir):
    if not tokens or (len(tokens) == 1 and tokens[0] == 'all'):
        return _all_intersection(before_dir, after_dir)
    out = pp.expand(list(tokens), before_dir)
    seen, uniq = set(), []
    for vid in out:
        if vid not in seen:
            seen.add(vid)
            uniq.append(vid)
    return uniq


def _pano_heading(vid):
    if '_h' in vid:
        pano, h = vid.rsplit('_h', 1)
        try:
            return pano, int(h)
        except ValueError:
            return pano, 0
    return vid, 0


def _real_pane(vid, real_dir):
    """→ (pane RGB 960×476, W, layout, flags, error) — logic y hệt pano_pair.make_pair."""
    rf = os.path.join(real_dir, f'{vid}_p0.jpg')
    if not os.path.exists(rf):
        return None, None, None, [], 'no_real'
    flags = []
    R = Image.open(rf).convert('RGB')
    lay = pp.LAYOUTS.get(R.size)
    if lay is None:
        return None, None, None, [], f'layout_unknown ({R.size[0]}, {R.size[1]})'
    W, vb = R.size[0], lay['vb']
    box, cx, cy = pp.real_crop_box(W, vb)
    top = R.crop((int(W * 0.3), 60, int(W * 0.7), 200)).convert('L')
    if sum(top.getdata()) / (top.width * top.height) < 70:
        flags.append('real_dark')
    pane = R.crop(tuple(round(v) for v in box)).resize((pp.PANE_W, pp.PANE_H), Image.LANCZOS)
    return pane, W, lay, flags, None


def _game_pane(path, flags, flag_prefix=''):
    G = Image.open(path).convert('RGB')
    if G.size != (pp.GAME_W, pp.GAME_H):
        flags.append(f'{flag_prefix}game_size_{G.size[0]}x{G.size[1]}')
    return G.resize((pp.PANE_W, pp.PANE_H), Image.LANCZOS)


def _load_key(out_dir):
    f = os.path.join(out_dir, '_key.json')
    if not os.path.exists(f):
        return None
    try:
        with open(f, encoding='utf8') as fh:
            return json.load(fh)
    except Exception:
        return None


def _load_manifest(out_dir):
    f = os.path.join(out_dir, '_manifest.json')
    if not os.path.exists(f):
        return {}
    try:
        with open(f, encoding='utf8') as fh:
            arr = json.load(fh)
        return {m['id']: m for m in arr if isinstance(m, dict) and 'id' in m}
    except Exception:
        return {}


def _write_json(path, obj):
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf8') as fh:
        json.dump(obj, fh, ensure_ascii=False, indent=0)
    os.replace(tmp, path)


def cmd_build(a):
    before_dir, after_dir, out_dir = a.before, a.after, a.out
    real_dir = a.real or pp.REAL_DIR
    seed, samples = int(a.seed), max(1, int(a.samples))
    key_path = os.path.join(out_dir, '_key.json')
    old = _load_key(out_dir)
    old_seed = seed
    if old is not None:
        try:
            old_seed = int(old.get('seed'))
        except (TypeError, ValueError):
            old_seed = seed
    # Kiểm seed TRƯỚC khi ghi bất cứ thứ gì.
    if old is not None and old_seed != seed and not a.force:
        print(f'ERROR: seed mismatch — {out_dir} đang dùng seed {old.get("seed")}, yêu cầu seed {seed}; '
              f'dùng --force để dựng lại', file=sys.stderr)
        return 2

    ids = _expand_build(a.ids, before_dir, after_dir)
    os.makedirs(out_dir, exist_ok=True)

    same_seed = old is not None and old_seed == seed
    old_views = dict(old.get('views') or {}) if same_seed else {}
    prev_samples = int(old.get('samples') or 0) if same_seed else 0
    if a.force and not same_seed:
        prev_samples = 0
    key_samples = max(prev_samples, samples)

    manifest = _load_manifest(out_dir)
    built = skipped = errors = 0

    for vid in ids:
        rf = os.path.join(real_dir, f'{vid}_p0.jpg')
        bf = os.path.join(before_dir, f'{vid}.png')
        af = os.path.join(after_dir, f'{vid}.png')
        err = None
        if not os.path.exists(rf):
            err = 'no_real'
        elif not os.path.exists(bf):
            err = 'no_before'
        elif not os.path.exists(af):
            err = 'no_after'
        if err:
            manifest[vid] = {'id': vid, 'error': err}
            errors += 1
            continue
        # resume nhanh: mọi mẫu đã có trong khoá + trên đĩa → không mở/resize ảnh (lượt 1.500 view chạy tiếp)
        old_list = old_views.get(vid) or []
        if (not a.force and len(old_list) >= samples and 'files' in manifest.get(vid, {})
                and all(os.path.exists(os.path.join(out_dir, f'{vid}_s{s}.jpg')) for s in range(1, samples + 1))):
            skipped += samples
            continue

        try:
            rp, real_W, lay, flags, err = _real_pane(vid, real_dir)
        except Exception as e:
            rp, real_W, lay, flags, err = None, None, None, [], f'image_error {e}'
        if err:
            manifest[vid] = {'id': vid, 'error': err}
            errors += 1
            continue
        try:
            xp_from = {
                'before': _game_pane(bf, flags),
                'after': _game_pane(af, flags),
            }
        except Exception as e:  # ảnh hỏng — coi như lỗi view, các view khác tiếp tục
            manifest[vid] = {'id': vid, 'error': f'image_error {e}'}
            errors += 1
            continue

        # che UI xám lên CẢ BA khung, đúng pano_pair
        for b in pp.masks_pane(real_W, lay['vb'], lay):
            for p in (rp, xp_from['before'], xp_from['after']):
                ImageDraw.Draw(p).rectangle(b, fill=pp.GRAY)

        order = order_for(seed, vid, key_samples)
        old_list = old_views.get(vid) or []
        pano, hdg = _pano_heading(vid)
        for s in range(1, samples + 1):
            of = os.path.join(out_dir, f'{vid}_s{s}.jpg')
            in_key = len(old_list) >= s
            if not a.force and in_key and os.path.exists(of):
                skipped += 1
                continue
            src_x = order[s - 1]
            canvas = Image.new('RGB', (CANVAS_W, CANVAS_H), (255, 255, 255))
            canvas.paste(rp, (PANE_X[0], pp.LABEL_H))
            canvas.paste(xp_from[src_x], (PANE_X[1], pp.LABEL_H))
            canvas.paste(xp_from['after' if src_x == 'before' else 'before'], (PANE_X[2], pp.LABEL_H))
            d = ImageDraw.Draw(canvas)
            d.text((6, 3), f'REAL photo  {pano}  heading {hdg}°  (gray = masked UI, ignore)', fill=(0, 0, 0), font=pp.FONT)
            d.text((PANE_X[1] + 6, 3), 'IMAGE X', fill=(0, 0, 0), font=pp.FONT)
            d.text((PANE_X[2] + 6, 3), 'IMAGE Y', fill=(0, 0, 0), font=pp.FONT)
            canvas.save(of, 'JPEG', quality=90)
            built += 1

        files = [f'{vid}_s{s}.jpg' for s in range(1, key_samples + 1)
                 if os.path.exists(os.path.join(out_dir, f'{vid}_s{s}.jpg'))]
        manifest[vid] = {'id': vid, 'files': files, 'layout': lay['name'], 'flags': flags}
        old_views[vid] = order

    # danh sách order đủ dài cho mọi view đang có trong khoá (mẫu tăng thì nối thêm theo cùng quy tắc)
    for vid in list(old_views):
        old_views[vid] = order_for(seed, vid, key_samples)

    key = {'version': 1, 'seed': seed, 'samples': key_samples, 'views': old_views}
    _write_json(key_path, key)
    _write_json(os.path.join(out_dir, '_manifest.json'),
                [manifest[k] for k in sorted(manifest)])
    status = {'ok': errors == 0, 'built': built, 'skipped': skipped, 'errors': errors,
              'seed': seed, 'samples': key_samples, 'out': out_dir}
    print(json.dumps(status))
    return 0


def cmd_degrade(a):
    in_dir, out_dir = a.inp, a.out
    if not os.path.isdir(in_dir):
        print(f'ERROR: --in không tồn tại: {in_dir}', file=sys.stderr)
        return 2
    ids = pp.expand(list(a.ids) if a.ids else ['all'], in_dir)
    seen, uniq = set(), []
    for vid in ids:
        if vid not in seen:
            seen.add(vid)
            uniq.append(vid)
    os.makedirs(out_dir, exist_ok=True)
    import numpy as np

    desat = max(0.0, min(1.0, float(a.desat)))
    built = errors = 0
    for vid in uniq:
        src = os.path.join(in_dir, f'{vid}.png')
        if not os.path.exists(src):
            errors += 1
            continue
        try:
            im = Image.open(src).convert('RGB')
            arr = np.asarray(im)
            hsv = np.asarray(im.convert('HSV')).copy()
            H = hsv[..., 0].astype(np.float32) * (360.0 / 255.0)
            S = hsv[..., 1].astype(np.float32) / 255.0
            V = hsv[..., 2].astype(np.float32) / 255.0
            veg = (H >= 65) & (H <= 170) & (S > 0.18)
            sky = (H >= 185) & (H <= 250) & (V > 0.75)
            wall = ~(veg | sky)
            hsv[..., 1] = np.clip(np.rint(hsv[..., 1].astype(np.float32) * (1.0 - desat)), 0, 255).astype(np.uint8)
            out = np.asarray(Image.fromarray(hsv, 'HSV').convert('RGB')).copy()
            # pixel cây/trời giữ nguyên bit-đúng như ảnh gốc
            out[veg | sky] = arr[veg | sky]
            if a.flatten:
                med = np.asarray(Image.fromarray(out, 'RGB').filter(ImageFilter.MedianFilter(7)))
                h, w = out.shape[:2]
                rows = np.zeros((h, w), bool)
                rows[int(0.25 * h):int(0.75 * h), :] = True
                sel = wall & rows
                out[sel] = med[sel]
            Image.fromarray(out, 'RGB').save(os.path.join(out_dir, f'{vid}.png'), 'PNG')
            built += 1
        except Exception as e:
            print(f'WARN {vid}: {e}', file=sys.stderr)
            errors += 1
    status = {'ok': errors == 0, 'built': built, 'skipped': 0, 'errors': errors, 'out': out_dir}
    print(json.dumps(status))
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(prog='make_triptych.py')
    sub = ap.add_subparsers(dest='cmd')
    b = sub.add_parser('build')
    b.add_argument('--before', required=True)
    b.add_argument('--after', required=True)
    b.add_argument('--out', required=True)
    b.add_argument('--real', default=None)
    b.add_argument('--seed', type=int, default=7)
    b.add_argument('--samples', type=int, default=2)
    b.add_argument('--force', action='store_true')
    b.add_argument('ids', nargs='*')
    d = sub.add_parser('degrade')
    d.add_argument('--in', dest='inp', required=True)
    d.add_argument('--out', required=True)
    d.add_argument('--desat', type=float, default=0.35)
    d.add_argument('--flatten', action='store_true')
    d.add_argument('ids', nargs='*')
    a = ap.parse_args(argv)
    if a.cmd == 'build':
        return cmd_build(a)
    if a.cmd == 'degrade':
        return cmd_degrade(a)
    ap.print_usage(sys.stderr)
    return 2


if __name__ == '__main__':
    sys.exit(main())
