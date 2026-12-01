# Đo đường biên + mặt vải của 4 băng rôn/biển trên nhahat.glb (hệ toạ độ root GLB, trước scale 21).
# Xuất measure.json: mỗi băng = lưới hàng (y, xL, xR) + mặt z(x,y) lấy max(full, lite) và bảng z riêng.
import numpy as np, json, cv2
from PIL import Image

def load(d, tag):
    im = np.asarray(Image.open(f'{d}/{tag}.png')).astype(int)
    z = np.load(f'{d}/{tag}_z.npy'); meta = np.load(f'{d}/{tag}_meta.npy')
    return im, z, meta

def bannermask(im):
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    red = (r > 100) & (g < 120) & (r > 1.5 * g)
    pink = (r > 150) & (b > g + 5) & (b > 110) & (r > g + 25)
    blue = (b > r + 20) & (b > 90)
    yel = (r > 160) & (g > 120) & (b < 90) & (r - b > 100)
    return red | pink | blue | yel

out = {}
for tag, kind in [('leftc', 'side'), ('rightc', 'side'), ('main', 'main')]:
    im, z, (x0, x1, y0, y1, res) = load('full', tag)
    m = bannermask(im).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    k = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); m = lab == k
    # lấp lỗ (chữ vàng/đen bên trong)
    rows = np.nonzero(m.any(1))[0]
    H = m.shape[0]
    Y = lambda j: y1 - (j + 0.5) * res
    X = lambda i: x0 + (i + 0.5) * res
    cover = m.sum(1)
    wmax = cover.max()
    good = np.nonzero(cover > 0.6 * wmax)[0]
    jt, jb = good.min(), good.max()
    table = []
    for j in range(jt, jb + 1, 4):
        cols = np.nonzero(m[j])[0]
        table.append([round(Y(j), 5), round(X(cols.min()), 5), round(X(cols.max()), 5)])
    fac = z > -8
    facrows = []
    for j in range(jt, jb + 1, 4):
        c = np.nonzero(fac[j])[0]
        facrows.append([round(Y(j), 5), round(X(c.min()), 5), round(X(c.max()), 5)])
    # mặt vải: z tại pixel băng (full & lite)
    surf = {}
    for d in ['full', 'lite']:
        imd, zd, _ = load(d, tag)
        zz = np.where(m & (zd > -8), zd, np.nan)
        surf[d] = zz
    out[tag] = dict(kind=kind, res=res, x0=x0, y1=y1, top=round(Y(jt), 5), bot=round(Y(jb), 5), rows=table, fac=facrows,
                    partialTop=[[round(Y(j), 5), int(cover[j])] for j in range(max(0, jt - 40), jt, 4)])
    np.save(f'mask_{tag}.npy', m)
    for d in ['full', 'lite']:
        np.save(f'surf_{tag}_{d}.npy', surf[d])
    print(tag, 'top', Y(jt), 'bot', Y(jb), 'wmax', wmax * res)
    for d in ['full', 'lite']:
        zz = surf[d]; print('  ', d, 'z pct', np.nanpercentile(zz, [1, 5, 50, 95, 99]).round(4))
json.dump(out, open('measure.json', 'w'), indent=0)
