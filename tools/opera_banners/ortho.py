# Ảnh chiếu trực giao mặt tiền (+Z nhìn về −Z) của GLB đã dump: màu texture + bản đồ z + id tam giác.
# python ortho.py <dir> <res> [x0 x1 y0 y1 [tag]] — env VIEW=front|left|right, ZMAX (bỏ tam giác có z > ZMAX: nhìn sau cột)
import numpy as np, sys
from PIL import Image
d = sys.argv[1]; res = float(sys.argv[2])
x0, x1, y0, y1 = [float(v) for v in sys.argv[3:7]] if len(sys.argv) > 6 else (-0.96, 0.96, -0.41, 0.41)
P = np.fromfile(f'{d}/pos.f32', np.float32).reshape(-1, 3).astype(np.float64)
import os
VIEW = os.environ.get('VIEW', 'front')
if VIEW == 'left': P = np.stack([P[:, 2], P[:, 1], -P[:, 0]], 1)
if VIEW == 'right': P = np.stack([-P[:, 2], P[:, 1], P[:, 0]], 1)
UV = np.fromfile(f'{d}/uv.f32', np.float32).reshape(-1, 2).astype(np.float64)
I = np.fromfile(f'{d}/idx.u32', np.uint32).reshape(-1, 3)
tex = np.asarray(Image.open(f'{d}/img2.jpeg').convert('RGB'))
TH, TW = tex.shape[:2]
Wp = int((x1 - x0) / res); Hp = int((y1 - y0) / res)
zb = np.full((Hp, Wp), -9.0); tid = np.full((Hp, Wp), -1, np.int64)
img = np.zeros((Hp, Wp, 3), np.uint8)
uvb = np.zeros((Hp, Wp, 2))
T = P[I]
mnx = T[:, :, 0].min(1); mxx = T[:, :, 0].max(1); mny = T[:, :, 1].min(1); mxy = T[:, :, 1].max(1)
keep = (mxx > x0) & (mnx < x1) & (mxy > y0) & (mny < y1)
ZMAX = float(os.environ.get('ZMAX', '9'))
keep &= T[:, :, 2].max(1) < ZMAX
idxs = np.nonzero(keep)[0]
for t in idxs:
    a, b, c = T[t]
    ia = int(np.floor((mnx[t] - x0) / res)); ib = int(np.ceil((mxx[t] - x0) / res))
    ja = int(np.floor((y1 - mxy[t]) / res)); jb = int(np.ceil((y1 - mny[t]) / res))
    ia = max(ia, 0); ja = max(ja, 0); ib = min(ib, Wp - 1); jb = min(jb, Hp - 1)
    if ib < ia or jb < ja: continue
    xs = x0 + (np.arange(ia, ib + 1) + 0.5) * res
    ys = y1 - (np.arange(ja, jb + 1) + 0.5) * res
    X, Y = np.meshgrid(xs, ys)
    det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(det) < 1e-14: continue
    l1 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / det
    l2 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / det
    l3 = 1 - l1 - l2
    ins = (l1 >= -1e-6) & (l2 >= -1e-6) & (l3 >= -1e-6)
    if not ins.any(): continue
    z = l1 * a[2] + l2 * b[2] + l3 * c[2]
    sub = zb[ja:jb + 1, ia:ib + 1]
    m = ins & (z > sub)
    if not m.any(): continue
    ua, ub_, uc = UV[I[t]]
    u = l1 * ua[0] + l2 * ub_[0] + l3 * uc[0]
    v = l1 * ua[1] + l2 * ub_[1] + l3 * uc[1]
    sub[m] = z[m]
    tid[ja:jb + 1, ia:ib + 1][m] = t
    uvb[ja:jb + 1, ia:ib + 1, 0][m] = u[m]
    uvb[ja:jb + 1, ia:ib + 1, 1][m] = v[m]
px = np.clip((uvb[:, :, 0] * TW).astype(int), 0, TW - 1)
py = np.clip((uvb[:, :, 1] * TH).astype(int), 0, TH - 1)
img = tex[py, px]
img[zb < -8] = 0
tag = sys.argv[7] if len(sys.argv) > 7 else 'front'
Image.fromarray(img).save(f'{d}/{tag}.png')
np.save(f'{d}/{tag}_z.npy', zb); np.save(f'{d}/{tag}_tid.npy', tid)
np.save(f'{d}/{tag}_meta.npy', np.array([x0, x1, y0, y1, res]))
print(Wp, Hp, len(idxs))
