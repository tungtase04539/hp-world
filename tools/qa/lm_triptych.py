# tools/qa/lm_triptych.py — ghép ảnh 3 khung có NHÃN cho tools/qa/lm_compare.mjs: GLB cũ (?lmproc=off) | THỦ TỤC | ẢNH THẬT.
# Khung thật cắt đúng FOV game + che UI xám ở MỌI khung (pano_pair.real_crop_box/masks_pane — cùng hình học §8b); view 'cam' (không có
# ảnh thật) chỉ 2 khung. Ảnh thật chỉ đối chiếu nội bộ (audit/), không phát hành.
# usage: python -I tools/qa/lm_triptych.py <out_dir> <tên>   (đọc <out_dir>/views.json, glb/*.png, proc/*.png → tri/*.jpg)
import json, os, sys
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path: sys.path.insert(0, HERE)
import pano_pair as pp  # noqa: E402
from PIL import Image, ImageDraw  # noqa: E402

REAL_DIRS = [pp.REAL_DIR, 'C:/Users/Admin/hp-world/audit/550_pano_dai_trung_tam_hai_phong']


def pane(path):
    if os.path.exists(path): return Image.open(path).convert('RGB').resize((pp.PANE_W, pp.PANE_H), Image.LANCZOS)
    return Image.new('RGB', (pp.PANE_W, pp.PANE_H), (40, 40, 40))


def main(out, name):
    views = json.load(open(os.path.join(out, 'views.json'), encoding='utf-8'))
    os.makedirs(os.path.join(out, 'tri'), exist_ok=True)
    made = []
    for v in views:
        vid = v['id']
        g, p = pane(os.path.join(out, 'glb', vid + '.png')), pane(os.path.join(out, 'proc', vid + '.png'))
        panes, labels = [g, p], [f'GLB cũ (?lmproc=off)  {vid}', f'THỦ TỤC js/lm/{name}.js  {vid}']
        if v['kind'] == 'pano':
            rf = next((os.path.join(d, vid + '_p0.jpg') for d in REAL_DIRS if os.path.exists(os.path.join(d, vid + '_p0.jpg'))), None)
            if rf:
                R = Image.open(rf).convert('RGB'); lay = pp.LAYOUTS.get(R.size)
                if lay:
                    box, _, _ = pp.real_crop_box(R.size[0], lay['vb'])
                    rp = R.crop(tuple(round(x) for x in box)).resize((pp.PANE_W, pp.PANE_H), Image.LANCZOS)
                    for b in pp.masks_pane(R.size[0], lay['vb'], lay):
                        for q in (g, p, rp): ImageDraw.Draw(q).rectangle(b, fill=pp.GRAY)
                    panes.append(rp); labels.append(f'ẢNH THẬT (đối chiếu nội bộ)  {vid}')
        W = len(panes) * pp.PANE_W + (len(panes) - 1) * pp.GAP
        M = Image.new('RGB', (W, pp.PANE_H + pp.LABEL_H), (255, 255, 255)); d = ImageDraw.Draw(M)
        for i, (q, t) in enumerate(zip(panes, labels)):
            x = i * (pp.PANE_W + pp.GAP); M.paste(q, (x, pp.LABEL_H)); d.text((x + 6, 3), t, fill=(0, 0, 0), font=pp.FONT)
        of = os.path.join(out, 'tri', vid + '.jpg'); M.save(of, quality=88); made.append(of)
    print(json.dumps({'name': name, 'tri': len(made), 'dir': os.path.join(out, 'tri')}, ensure_ascii=False))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
