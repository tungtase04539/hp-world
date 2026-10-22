# Sinh lưới phủ cho 4 băng/biển Nhà hát (toạ độ root GLB nhahat, trước scale 21) + kiểm mặt phủ luôn NẰM TRƯỚC
# mặt GLB và không lơ lửng quá xa. Chạy trong thư mục làm việc của run.sh (full/, lite/, mask_*.npy, measure.json).
# 2 bộ độ sâu cùng lưới x/y: z = theo max(full, lite) (bản gốc + twin lite LOD xa ≥ 280 m), zl = CHỈ theo lite (TIER ≤ 1 đặt
# chính file lite gần camera — lưới theo nếp vải của bản full sẽ thành "vây" lơ lửng ở chỗ bản lite giản lược).
# python gen.py <đích js/opera_banners_data.js>
import numpy as np, json, sys
from PIL import Image

M = json.load(open('measure.json'))
OFF = 0.0010           # 2,1 cm ở scale 21 — trước mặt vải

def load(d, tag):
    z = np.load(f'{d}/{tag}_z.npy'); meta = np.load(f'{d}/{tag}_meta.npy'); return z, meta

def polyfit(xs, ys, zs):
    A = np.stack([np.ones_like(xs), xs, ys, xs * xs, xs * ys, ys * ys], 1)
    c, *_ = np.linalg.lstsq(A, zs, rcond=None); return c
def polyev(c, x, y): return c[0] + c[1] * x + c[2] * y + c[3] * x * x + c[4] * x * y + c[5] * y * y

SRC = 'both'
def surface(tag, mask):
    zf, meta = load('full', tag); zl, _ = load('lite', tag)
    nf, nl = np.where(zf > -8, zf, np.nan), np.where(zl > -8, zl, np.nan)
    S = np.where(mask, nl if SRC == 'lite' else np.fmax(nf, nl), np.nan)
    return S, zf, zl, meta

def grid(tag, mask, rowsY, edgeFn, nx, win=None):
    S, zf, zl, (x0, x1, y0, y1, res) = surface(tag, mask)
    jj, ii = np.nonzero(~np.isnan(S))
    xs = x0 + (ii + 0.5) * res; ys = y1 - (jj + 0.5) * res; zs = S[jj, ii]
    c = polyfit(xs, ys, zs)
    for _ in range(2):   # cột/đầu cột đứng TRƯỚC băng (lẫn màu vào mặt nạ) ⇒ không phải mặt vải: bỏ (vải cuộn ra sát cột thì GIỮ)
        occ = (zs - polyev(c, xs, ys) > 0.006) & (ys > 0.10)
        if tag == 'leftc': occ |= xs > -0.3365 - (0.16 - ys) * 0.0189
        if tag == 'rightc': occ |= xs < 0.3470 + (0.16 - ys) * 0.0245
        S[jj[occ], ii[occ]] = np.nan
        keep = ~occ; xs, ys, zs, jj, ii = xs[keep], ys[keep], zs[keep], jj[keep], ii[keep]
        c = polyfit(xs, ys, zs)
    print(tag, 'occluder px bỏ', int(np.isnan(S[mask]).sum()))
    resid = zs - polyev(c, xs, ys)
    print(tag, 'poly resid pct', np.percentile(resid, [1, 50, 99]).round(4))
    V = []
    dy = abs(rowsY[1] - rowsY[0])
    for y in rowsY:
        xL, xR = edgeFn(y)
        dx = (xR - xL) / nx
        wx = int((win or dx * 0.6) / res) + 1; wy = int((win or dy * 0.6) / res) + 1
        for k in range(nx + 1):
            x = xL + (xR - xL) * k / nx
            i = int((x - x0) / res); j = int((y1 - y) / res)
            patch = S[max(0, j - wy):j + wy + 1, max(0, i - wx):i + wx + 1]
            zp = polyev(c, x, y)
            if patch.size and np.isfinite(patch).any(): zp = max(zp, np.nanmax(patch))
            V.append([x, y, zp + OFF])
    return np.array(V), (zf, zl, x0, y1, res, mask), S

# PHỦ TRỌN giữa các đỉnh: đỉnh lấy max mặt vải trong ô, nhưng mặt phẳng tam giác giữa 2 đỉnh vẫn có thể nằm SAU một "vách"
# vải dựng đứng (bản lite: 2 vạt gấp bậc thang sát cột băng trái, cao ~0,3 m, vách ở giữa ô ⇒ dốc nội suy của lưới chui sau
# vách; nhìn chéo 3/4 trái thấy vách đỏ sẫm Meshy che đuôi dòng chữ). Nâng đỉnh tới khi MỌI điểm vải (S, đã bỏ cột/đầu cột)
# dưới lưới cách ≥ MARGIN: mỗi vòng nâng đỉnh v của tam giác theo max(thiếu × trọng số v) ⇒ đỉnh gần vách lên nhiều, đỉnh xa
# (phía chữ) gần như đứng yên; hội tụ hình học. Điểm thiếu > CAP từ đầu = vật đứng trước (như luật cột 0,006) ⇒ không đuổi.
MARGIN, CAP = 0.5 * OFF, 0.006

def cover(V, nx, ny, S, x0, y1, res, name):
    H, W = S.shape
    tris, pix, wts = [], [], []
    for r in range(ny):
        for k in range(nx):
            a = r * (nx + 1) + k
            for tri in ((a, a + 1, a + nx + 1), (a + 1, a + nx + 2, a + nx + 1)):
                T = V[list(tri)]
                ia = max(0, int((T[:, 0].min() - x0) / res)); ib = min(W - 1, int((T[:, 0].max() - x0) / res) + 1)
                ja = max(0, int((y1 - T[:, 1].max()) / res)); jb = min(H - 1, int((y1 - T[:, 1].min()) / res) + 1)
                if ib < ia or jb < ja: continue
                X, Y = np.meshgrid(x0 + (np.arange(ia, ib + 1) + .5) * res, y1 - (np.arange(ja, jb + 1) + .5) * res)
                (ax, ay, _), (bx, by, _), (cx, cy, _) = T
                det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
                if abs(det) < 1e-14: continue
                l1 = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / det
                l2 = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / det
                l3 = 1 - l1 - l2
                Sz = S[ja:jb + 1, ia:ib + 1]
                ins = (l1 >= -1e-9) & (l2 >= -1e-9) & (l3 >= -1e-9) & np.isfinite(Sz)
                if not ins.any(): continue
                tris.append(tri); pix.append(Sz[ins] + MARGIN); wts.append(np.stack([l1[ins], l2[ins], l3[ins]], 1))
    def deficits():
        return [p - w @ V[list(t), 2] for t, p, w in zip(tris, pix, wts)]
    D0 = deficits()
    elig = [d <= CAP for d in D0]
    n0 = sum(int(((d > 1e-7) & e).sum()) for d, e in zip(D0, elig)); skip = sum(int((~e).sum()) for e in elig)
    raised = np.zeros(len(V))
    for it in range(400):
        D = deficits()
        worst = max((float(d[e].max()) if e.any() else 0.0) for d, e in zip(D, elig))
        if worst <= 1e-7: break
        up = np.zeros(len(V))
        for t, d, w, e in zip(tris, D, wts, elig):
            m = e & (d > 0)
            if not m.any(): continue
            for q in range(3): up[t[q]] = max(up[t[q]], float((d[m] * w[m, q]).max()))
        V[:, 2] += up; raised += up
    print(f'  {name} cover: px vải dưới lưới thiếu khoảng cách {n0}, bỏ qua (vật trước > CAP) {skip}, vòng {it}, '
          f'đỉnh nâng {int((raised > 1e-7).sum())}, nâng max {raised.max()*21:.3f} m@21, còn thiếu {worst*21:.4f} m@21')
    return V

def raster_check(V, nx, ny, chk, name):
    zf, zl, x0, y1, res, mask = chk
    H, W = mask.shape
    over = np.full((H, W), np.nan)
    for r in range(ny):
        for k in range(nx):
            a = r * (nx + 1) + k
            for tri in ((a, a + 1, a + nx + 1), (a + 1, a + nx + 2, a + nx + 1)):
                T = V[list(tri)]
                ia = max(0, int((T[:, 0].min() - x0) / res)); ib = min(W - 1, int((T[:, 0].max() - x0) / res) + 1)
                ja = max(0, int((y1 - T[:, 1].max()) / res)); jb = min(H - 1, int((y1 - T[:, 1].min()) / res) + 1)
                if ib < ia or jb < ja: continue
                X, Y = np.meshgrid(x0 + (np.arange(ia, ib + 1) + .5) * res, y1 - (np.arange(ja, jb + 1) + .5) * res)
                (ax, ay, az), (bx, by, bz), (cx, cy, cz) = T
                det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
                if abs(det) < 1e-14: continue
                l1 = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / det
                l2 = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / det
                l3 = 1 - l1 - l2
                ins = (l1 >= -1e-9) & (l2 >= -1e-9) & (l3 >= -1e-9)
                Z = l1 * az + l2 * bz + l3 * cz
                sub = over[ja:jb + 1, ia:ib + 1]; sub[ins] = Z[ins]
    cov = mask & np.isnan(over)
    np.save(f'over_{name}_{SRC}.npy', over); np.save(f'cov_{name}_{SRC}.npy', cov)
    print(f'  {name}: mask px chưa phủ {cov.sum()} / {mask.sum()}')
    for d, zz in ((('full', zf), ('lite', zl)) if SRC == 'both' else (('lite', zl),)):
        ok = mask & ~np.isnan(over) & (zz > -8)
        gap = over[ok] - zz[ok]
        print(f'  [{SRC}] {name} {d}: (phủ − mặt) m@21: min {gap.min()*21:.3f} p1 {np.percentile(gap,1)*21:.3f} p50 {np.median(gap)*21:.3f} p99 {np.percentile(gap,99)*21:.3f} max {gap.max()*21:.3f}  âm={int((gap<0).sum())}')
    return cov

def edges_from_rows(rows, fac, outer, pad_in, pad_out):
    R = np.array(rows); F = np.array(fac)
    ys = R[:, 0]
    # nới: min/max trên ±2 hàng mẫu
    xl = np.array([R[max(0, i - 2):i + 3, 1].min() for i in range(len(R))])
    xr = np.array([R[max(0, i - 2):i + 3, 2].max() for i in range(len(R))])
    fl = np.array([F[max(0, i - 2):i + 3, 1].min() for i in range(len(F))])
    fr = np.array([F[max(0, i - 2):i + 3, 2].max() for i in range(len(F))])
    def fn(y):
        i = int(np.clip(np.searchsorted(-ys, -y), 0, len(ys) - 1))
        if outer == 'L':
            L = max(fl[i], xl[i] - pad_out); Rr = xr[i] + pad_in
        else:
            L = xl[i] - pad_in; Rr = min(fr[i], xr[i] + pad_out)
        return L, Rr
    return fn

def build():
    out = {}
    # ---- băng dọc trái/phải
    for tag, outer, name in (('leftc', 'L', 'left'), ('rightc', 'R', 'right')):
        m = np.load(f'mask_{tag}.npy'); D = M[tag]
        yt = D['top'] + 0.0035; yb = -0.1105
        ny = 46; rowsY = [yb + (yt - yb) * r / ny for r in range(ny + 1)]
        fn = edges_from_rows(D['rows'], D['fac'], outer, 0.0020, 0.0015)
        # hàng ngoài khoảng đo: dùng hàng biên gần nhất (searchsorted kẹp)
        nx = 14
        V, chk, S = grid(tag, m, rowsY, fn, nx)
        V = cover(V, nx, ny, S, chk[2], chk[3], chk[4], name)
        raster_check(V, nx, ny, chk, name)
        out[name] = dict(nx=nx, ny=ny, v=V)
    # ---- băng ngang chính
    m = np.load('mask_main.npy')
    xL, xR, yb, yt = -0.3092, 0.3217, -0.1137, -0.0322
    ny = 4; nx = 24
    V, chk, S = grid('main', m, [yb + (yt - yb) * r / ny for r in range(ny + 1)], lambda y: (xL, xR), nx)
    V = cover(V, nx, ny, S, chk[2], chk[3], chk[4], 'main')
    raster_check(V, nx, ny, chk, 'main')
    out['main'] = dict(nx=nx, ny=ny, v=V)
    # ---- biển attic
    zf, meta = load('full', 'attic'); x0, x1, y0, y1, res = meta
    im = np.asarray(Image.open('full/attic.png')).astype(int)
    H, W = zf.shape
    X, Y = np.meshgrid(x0 + (np.arange(W) + .5) * res, y1 - (np.arange(H) + .5) * res)
    pxL, pxR, pyb, pyt = -0.0987, 0.1072, 0.3416, 0.3790
    m = (X > pxL + 0.002) & (X < pxR - 0.002) & (Y > pyb + 0.002) & (Y < pyt - 0.002) & (zf > -8)
    nx, ny = 4, 1
    V, chk, _ = grid('attic', m, [pyb, pyt], lambda y: (pxL, pxR), nx, win=0.002)   # biển phẳng: không cần cover()
    V[:, 2] -= OFF - 0.0007   # biển phẳng trong khung: 1,5 cm đủ
    raster_check(V, nx, ny, chk, 'plaque')
    out['plaque'] = dict(nx=nx, ny=ny, v=V)
    return out

OUT = build()
SRC = 'lite'
OUTL = build()

# xuất js/opera_banners_data.js: hàng y đều, x đều giữa 2 mép mỗi hàng (băng dọc: mép theo hàng), z = z0 + z/1e5
D = {}
for k in ('main', 'left', 'right', 'plaque'):
    g = OUT[k]; nx, ny = g['nx'], g['ny']; V = g['v'].reshape(ny + 1, nx + 1, 3)
    y = V[:, 0, 1]; xl = V[:, 0, 0]; xr = V[:, -1, 0]
    t = np.linspace(0, 1, nx + 1)
    assert np.abs(V[:, :, 0] - (xl[:, None] + (xr - xl)[:, None] * t[None, :])).max() < 1e-6
    assert np.abs(np.diff(y) - np.diff(y).mean()).max() < 1e-6
    z0 = V[:, :, 2].min(); zi = np.round((V[:, :, 2] - z0) * 1e5).astype(int)
    per_row = k in ('left', 'right')
    D[k] = dict(nx=nx, ny=ny, y=[round(float(y[0]), 5), round(float(y[-1]), 5)],
                xl=[round(float(a), 5) for a in (xl if per_row else xl[:1])],
                xr=[round(float(a), 5) for a in (xr if per_row else xr[:1])],
                z0=round(float(z0), 5), z=zi.ravel().tolist())
    VL = OUTL[k]['v'].reshape(ny + 1, nx + 1, 3)
    assert np.abs(VL[:, :, :2] - V[:, :, :2]).max() < 1e-9
    D[k]['zl'] = np.round((VL[:, :, 2] - z0) * 1e5).astype(int).ravel().tolist()
    print(k, 'box m@21', round((V[:, :, 0].max() - V[:, :, 0].min()) * 21, 2), 'x', round((y[-1] - y[0]) * 21, 2), 'đỉnh', V.shape[0] * V.shape[1])
dst = sys.argv[1] if len(sys.argv) > 1 else '../../js/opera_banners_data.js'
HDR = ['// SINH TỰ ĐỘNG bởi tools/opera_banners/gen.py (đo nhahat.glb full + lite) — KHÔNG sửa tay. Xem js/opera_banners.js.',
       '// Hệ toạ độ ROOT GLB (trước scale 21 của world.js). Mỗi tấm: nx×ny ô; hàng y đều y[0]→y[1]; x đều giữa xl..xr',
       '// (1 giá trị hoặc theo hàng); z = z0 + z[r*(nx+1)+c]/1e5 (bản full / twin xa), zl = cùng công thức cho file lite đặt gần (TIER ≤ 1).',
       'export const OPERA_BANNER_GRIDS = {']
body = [f'  {k}: {json.dumps(v, separators=(",", ":"))},' for k, v in D.items()]
open(dst, 'w', encoding='utf8', newline='').write(chr(10).join(HDR + body + ['};', '']))
print('ghi', dst)
