# tools/qa/pano_pair.py — ảnh đầu vào cho model chấm (DeepSeek…) của MỘT view: REAL (Street View, cắt đúng FOV game) | GAME,
# mỗi bên 960×476, JPEG q90, có nhãn nhỏ. Dùng cho lượt pano_full (551 pano × 8 hướng = 4.408 view, 2026-10-19).
#
# HÌNH HỌC (đo 2026-10-19 bằng SIFT + homography quay thuần trên 160 cặp ảnh thật h/h+45, KNOWLEDGE §8b):
#   ảnh thật = khung viewer Street View hàng 0..843 (ảnh 1912×948) hoặc 0..904 (ảnh 1910×1035, trang zoom 125 %),
#   phép chiếu phẳng (rectilinear), tâm chiếu = TÂM KHUNG VIEWER, pitch 0, tiêu cự f = 478 px (cả 2 kiểu) ⇒ FOV ngang ≈ 127°
#   (KHÔNG phải 98° như ghi chú cũ). Góc giữa 2 ảnh kề nhau đo được đúng 45,0°.
#   Ảnh game (shoot.mjs, 1280×634, FOV dọc 60° → f = 549,1 px, pitch 0,02 nhìn xuống) phủ đúng vùng giữa ảnh thật
#   rộng 1280·478/549,1 = 1114 px × 552 px, tâm (W/2, viewer/2 + 478·tan 0,02). Cắt vùng đó ra → 2 bên CÙNG FOV, cùng tâm.
#   Vùng cắt tự loại gần hết lớp giao diện Google (thanh trên, ô địa chỉ, nút phải, link dưới, bản đồ nhỏ của ảnh 1912).
#   Còn lại — che XÁM ở CẢ HAI bên (công bằng): mũi tên điều hướng giữa-dưới (mọi ảnh) + mép bản đồ nhỏ (ảnh 1910×1035).
#
# usage: python tools/qa/pano_pair.py <game_dir> <out_dir> (all | <id …> | ids.json) [--real DIR] [--force] [--debug]
#        id = pano_100_h090 | pano_100 (= cả 8 hướng) | 100 ; 'all' = mọi PNG trong game_dir.
#        Ghi <out_dir>/<view>.jpg (bỏ qua nếu đã có, trừ --force) + <out_dir>/_manifest.json
#        ({id, real, game, layout, flags}); flags: 'real_dark' (ảnh thật có thể là rác — dải trên tối, vd screenshot video),
#        'no_game' (thiếu PNG game). --debug: vẽ khung cắt lên ảnh thật đầy đủ (<out_dir>/_debug_<id>.jpg).
import json, math, os, sys
from PIL import Image, ImageDraw, ImageFont

REAL_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audit', '550_pano_dai_trung_tam_hai_phong')
F_REAL = 478.0                                  # px, đo SIFT (p25..p75 = 478..478)
GAME_W, GAME_H, GAME_VFOV, GAME_PITCH = 1280, 634, 60.0, 0.02
F_GAME = (GAME_H / 2) / math.tan(math.radians(GAME_VFOV / 2))
PANE_W, PANE_H, LABEL_H, GAP = 960, 476, 22, 8
GRAY = (128, 128, 128)
# kiểu bố cục ảnh thật theo kích thước file: (đáy khung viewer, các vùng UI còn lọt vào vùng cắt — toạ độ ẢNH THẬT x0,y0,x1,y1)
LAYOUTS = {
    (1912, 948): dict(name='sv1912', vb=843, ui=[]),
    (1910, 1035): dict(name='sv1910z125', vb=904, ui=[(0, 458, 496, 904)]),     # bản đồ nhỏ (zoom 125 %) + bóng viền
}
# mũi tên điều hướng Street View (giữa-dưới): toạ độ theo tâm khung viewer (cx, cy); phủ mọi vị trí gặp ở mẫu 2 kiểu
ARROWS = (-150, 195, 150, 340)


def real_crop_box(W, vb):
    cx, cy = W / 2, vb / 2 + F_REAL * math.tan(GAME_PITCH)
    s = F_REAL / F_GAME
    w, h = GAME_W * s, GAME_H * s
    return (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2), cx, vb / 2


def masks_pane(W, vb, lay):
    """Các hộp che, quy về toạ độ khung PANE (960×476) — dùng chung cho cả 2 bên."""
    (x0, y0, x1, y1), cx, cy = real_crop_box(W, vb)
    sx, sy = PANE_W / (x1 - x0), PANE_H / (y1 - y0)
    boxes = [(cx + ARROWS[0], cy + ARROWS[1], cx + ARROWS[2], cy + ARROWS[3])] + list(lay['ui'])
    out = []
    for bx0, by0, bx1, by1 in boxes:
        a = (max(0, (bx0 - x0) * sx), max(0, (by0 - y0) * sy), min(PANE_W, (bx1 - x0) * sx), min(PANE_H, (by1 - y0) * sy))
        if a[2] > a[0] and a[3] > a[1]: out.append(tuple(round(v) for v in a))
    return out


def font(sz):
    for f in ('C:/Windows/Fonts/arial.ttf', 'C:/Windows/Fonts/segoeui.ttf', 'DejaVuSans.ttf'):
        try: return ImageFont.truetype(f, sz)
        except Exception: pass
    return ImageFont.load_default()


FONT = font(14)


def make_pair(vid, game_dir, out_dir, real_dir=REAL_DIR, debug=False):
    rf = os.path.join(real_dir, f'{vid}_p0.jpg')
    gf = os.path.join(game_dir, f'{vid}.png')
    flags = []
    if not os.path.exists(rf): return {'id': vid, 'error': 'no_real'}
    R = Image.open(rf).convert('RGB')
    lay = LAYOUTS.get(R.size)
    if lay is None: return {'id': vid, 'error': f'layout_unknown {R.size}'}
    W, vb = R.size[0], lay['vb']
    box, cx, cy = real_crop_box(W, vb)
    # ảnh rác (screenshot video…) — heuristic KNOWLEDGE §8b: dải trên (dưới thanh UI) rất tối
    top = R.crop((int(W * 0.3), 60, int(W * 0.7), 200)).convert('L')
    if sum(top.getdata()) / (top.width * top.height) < 70: flags.append('real_dark')
    rp = R.crop(tuple(round(v) for v in box)).resize((PANE_W, PANE_H), Image.LANCZOS)
    if os.path.exists(gf):
        G = Image.open(gf).convert('RGB')
        if G.size != (GAME_W, GAME_H): flags.append(f'game_size_{G.size[0]}x{G.size[1]}')
        gp = G.resize((PANE_W, PANE_H), Image.LANCZOS)
    else:
        flags.append('no_game'); gp = Image.new('RGB', (PANE_W, PANE_H), (40, 40, 40))
    for b in masks_pane(W, vb, lay):
        for p in (rp, gp): ImageDraw.Draw(p).rectangle(b, fill=GRAY)
    pano, h = vid.rsplit('_h', 1)
    M = Image.new('RGB', (PANE_W * 2 + GAP, PANE_H + LABEL_H), (255, 255, 255))
    M.paste(rp, (0, LABEL_H)); M.paste(gp, (PANE_W + GAP, LABEL_H))
    d = ImageDraw.Draw(M)
    d.text((6, 3), f'REAL photo  {pano}  heading {int(h)}°  (gray = masked UI, ignore)', fill=(0, 0, 0), font=FONT)
    d.text((PANE_W + GAP + 6, 3), f'GAME render  {pano}  heading {int(h)}°  (same position, direction, FOV)', fill=(0, 0, 0), font=FONT)
    os.makedirs(out_dir, exist_ok=True)
    of = os.path.join(out_dir, f'{vid}.jpg')
    M.save(of, quality=90)
    if debug:
        D = R.copy(); dd = ImageDraw.Draw(D)
        dd.rectangle(tuple(round(v) for v in box), outline=(255, 0, 255), width=3)
        dd.line((cx - 20, cy, cx + 20, cy), fill=(255, 0, 255), width=2); dd.line((cx, cy - 20, cx, cy + 20), fill=(255, 0, 255), width=2)
        D.resize((D.width // 2, D.height // 2)).save(os.path.join(out_dir, f'_debug_{vid}.jpg'), quality=85)
    return {'id': vid, 'pair': of, 'real': rf, 'game': gf, 'layout': lay['name'], 'flags': flags}


def expand(tokens, game_dir):
    if tokens == ['all']:
        return sorted(f[:-4] for f in os.listdir(game_dir) if f.endswith('.png') and not f.endswith('.tmp.png'))
    out = []
    for t in tokens:
        if t.endswith('.json'):
            out += expand([str(x['id'] if isinstance(x, dict) else x) for x in json.load(open(t, encoding='utf8'))], game_dir); continue
        if '_h' in t: out.append(t); continue
        pid = t if t.startswith('pano_') else 'pano_' + t.zfill(3)
        out += [f'{pid}_h{h:03d}' for h in range(0, 360, 45)]
    return out


if __name__ == '__main__':
    a = sys.argv[1:]
    force, debug = '--force' in a, '--debug' in a
    real_dir = REAL_DIR
    if '--real' in a: i = a.index('--real'); real_dir = a[i + 1]; del a[i:i + 2]
    a = [x for x in a if x not in ('--force', '--debug')]
    if len(a) < 3: print(__doc__ or 'usage: python tools/qa/pano_pair.py <game_dir> <out_dir> (all | <id …> | ids.json)'); sys.exit(1)
    game_dir, out_dir, ids = a[0], a[1], expand(a[2:], a[0])
    os.makedirs(out_dir, exist_ok=True)
    mf = os.path.join(out_dir, '_manifest.json')
    man = {}
    if os.path.exists(mf):
        try: man = {m['id']: m for m in json.load(open(mf, encoding='utf8'))}
        except Exception: man = {}
    n = skip = err = 0
    for vid in ids:
        of = os.path.join(out_dir, f'{vid}.jpg')
        if not force and not debug and os.path.exists(of) and vid in man and 'no_game' not in man[vid].get('flags', []):
            skip += 1; continue
        r = make_pair(vid, game_dir, out_dir, real_dir, debug)
        man[vid] = r
        if 'error' in r: err += 1
        else: n += 1
    json.dump(sorted(man.values(), key=lambda m: m['id']), open(mf, 'w', encoding='utf8'), ensure_ascii=False, indent=0)
    flagged = sum(1 for m in man.values() if m.get('flags'))
    print(f'pairs {n} new, {skip} skipped (exists), {err} errors, {flagged} flagged → {out_dir} (manifest {len(man)})')
