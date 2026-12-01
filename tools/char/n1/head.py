# N1 — ĐẦU: lưới quad tham số (s dọc mặt cắt trước–sau, θ quanh đầu; dày ở mắt/mũi/miệng), nét mặt là trường dịch
# chuyển giải tích (mũi, cánh mũi, môi + khe miệng, cằm, gò má, cung mày), hốc mắt "ôm" nhãn cầu elip: mi trên/dưới
# là mặt da cách nhãn cầu 1,6 mm, trong khe mắt (hình hạnh nhân) da lùi SAU nhãn cầu → nhãn cầu lộ ra đúng khe.
# Mắt: nhãn cầu riêng (tròng đen/con ngươi bằng màu đỉnh trên vòng tròn thật), xương LeftEye/RightEye.
import math
import numpy as np
import bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from .common import interp_rows, inverse_cdf, smoothstep, clamp, keys, lerp

def head_base(HP, s, th):
    yf, zf, yb, zb, w = interp_rows(HP['knots'], s)
    c, sn = math.cos(th), math.sin(th)
    ef, eb = 0.80, 0.91
    e = ef if c > 0 else eb
    ex = lerp(eb, ef, clamp(0.5 + 0.5 * c))
    yc = 0.5 * (yf + yb)
    x = w * math.copysign(abs(sn) ** ex, sn)
    if c > 0:
        y = yc - (yc - yf) * abs(c) ** e
    else:
        y = yc + (yb - yc) * abs(c) ** e
    z = zf * (1 + c) / 2 + zb * (1 - c) / 2
    return x, y, z

# khoá theo z TĂNG dần (hàm keys yêu cầu)
NOSE_P = sorted([(0.014, 0.0), (0.004, 0.0030), (-0.008, 0.0068), (-0.020, 0.0125), (-0.030, 0.0185), (-0.037, 0.0200),
                 (-0.043, 0.0145), (-0.048, 0.0045), (-0.053, 0.0)])
NOSE_W = sorted([(0.014, 0.010), (0.004, 0.0072), (-0.012, 0.0066), (-0.026, 0.0080), (-0.036, 0.0102), (-0.046, 0.0112),
                 (-0.053, 0.012)])

def eye_geom(HP):
    r = HP['eye_r']
    return dict(r=r, rxb=1.22 * r, rzb=1.05 * r, ey=HP['cornea_y'] + r, ex=HP['eye_x'], ez=HP['eye_z'])

def fissure(HP, u):
    """khe mắt theo u ∈ [−1 (khoé trong), 1 (đuôi mắt)] → (z trên, z dưới)."""
    uu = clamp(u, -1, 1)
    zc = HP['eye_z'] + HP['tilt'] * uu
    zu = zc + HP['fis_up'] * (1 - uu * uu) ** 0.7 * (1 - 0.12 * uu)
    zl = zc - HP['fis_lo'] * (1 - uu * uu) ** 0.85 * (1 + 0.10 * uu)
    return zu, zl

def face_point(HP, x, y, z, c):
    """nét mặt: trả (x, y, z, màu nhân, trọng số hàm)."""
    hs = HP['hs']
    fw = smoothstep(0.10, 0.55, c)
    ax = abs(x); sgn = 1 if x >= 0 else -1
    col = [1.0, 1.0, 1.0]
    zr = z / hs; axr = ax / hs                 # toạ độ quy về đầu nam
    # mũi
    P = keys(zr, NOSE_P) * HP['nose_s']; W = keys(zr, NOSE_W) * (0.92 if HP['nose_s'] < 1 else 1.0)
    prot = P * math.exp(-(axr / W) ** 2.2) * hs
    prot += 0.0085 * HP['nose_s'] * math.exp(-((axr - 0.0150) / 0.0055) ** 2 - ((zr + 0.0405) / 0.0065) ** 2) * hs
    # môi + khe miệng
    mz = HP['mouth_z']; mw = HP['mouth_w']
    zu_l = mz + 0.0058 * hs + 0.0009 * hs * math.exp(-((ax - 0.0052 * hs) / (0.003 * hs)) ** 2)
    fu = max(0.0, 1 - (ax / mw) ** 2) ** 1.2
    fl = max(0.0, 1 - (ax / (0.86 * mw)) ** 2) ** 1.3
    up = HP['lip_u'] * fu * math.exp(-((z - zu_l) / (0.0042 * hs)) ** 2)
    lo = HP['lip_l'] * fl * math.exp(-((z - (mz - 0.0062 * hs)) / (0.0048 * hs)) ** 2)
    slit = 0.0032 * max(0.0, 1 - (ax / (1.06 * mw))) ** 0.5 * math.exp(-((z - mz) / (0.0011 * hs)) ** 2)
    muzzle = 0.0022 * math.exp(-(ax / 0.030) ** 2 - ((z - mz) / 0.018) ** 2)
    mento = 0.0018 * math.exp(-(ax / 0.015) ** 2 - ((z - (mz - 0.0165 * hs)) / 0.004) ** 2)
    prot += up + lo - slit + muzzle - mento
    # cằm, cung mày, gò má, thái dương
    prot += HP['chin'] * math.exp(-(axr / 0.017) ** 2 - ((zr + 0.104) / 0.011) ** 2)
    prot += HP['brow'] * math.exp(-((axr - 0.030) / 0.021) ** 2 - ((zr - 0.0195) / 0.0065) ** 2)
    ck = HP['cheek'] * math.exp(-((axr - 0.047) / 0.015) ** 2 - ((zr + 0.018) / 0.012) ** 2)
    prot += ck
    x += sgn * ck * 0.6 * smoothstep(0.2, 0.8, c)
    x -= sgn * 0.0020 * math.exp(-((axr - 0.062) / 0.010) ** 2 - ((zr - 0.030) / 0.020) ** 2)
    y_face = y - prot * fw
    # màu: môi, khe miệng, má hồng, lỗ mũi
    lipm = clamp((up + lo) / (0.80 * max(HP['lip_u'], HP['lip_l'])) - 0.15)
    lc = (0.80, 0.50, 0.48) if HP['blush'] < 0.1 else (0.80, 0.44, 0.46)
    for k in range(3):
        col[k] *= lerp(1.0, lc[k], lipm * fw)
    sm = math.exp(-((z - mz) / (0.0009 * hs)) ** 2) * (1.0 if ax < mw * 1.02 else 0.0) * fw
    for k in range(3):
        col[k] *= lerp(1.0, (0.40, 0.24, 0.24)[k], sm)
    b = HP['blush'] * math.exp(-((axr - 0.050) / 0.016) ** 2 - ((zr + 0.041) / 0.014) ** 2) * fw
    col[1] *= 1 - 0.9 * b; col[2] *= 1 - 1.0 * b
    nm = math.exp(-((axr - 0.0072) / 0.0032) ** 2 - ((zr + 0.0465) / 0.0024) ** 2) * fw
    for k in range(3):
        col[k] *= lerp(1.0, (0.30, 0.18, 0.17)[k], nm)
    # hốc mắt ôm nhãn cầu
    eg = eye_geom(HP)
    dxe = ax - eg['ex']; dze = z - eg['ez']
    rxl = eg['rxb'] + 0.0045 * hs; rzl = eg['rzb'] + 0.0040 * hs; ryl = eg['r'] + 0.0016 * hs
    ell = (dxe / rxl) ** 2 + (dze / rzl) ** 2
    y_out = y_face
    if ell < 1 and fw > 0:
        ylid = eg['ey'] - ryl * math.sqrt(1 - ell)
        u = dxe / HP['fis_w']
        zu, zl = fissure(HP, u)
        fin = 0.0
        if abs(u) < 1:
            m = min(zu - z, z - zl)
            fin = smoothstep(-0.00035, 0.00035, m)
        q = 1 - (dxe / eg['rxb']) ** 2 - (dze / eg['rzb']) ** 2
        yball = eg['ey'] - eg['r'] * math.sqrt(max(q, 0.0))
        yeye = ylid + (yball + 0.0035 - ylid) * fin
        if abs(u) < 1.3:
            zuc, _ = fissure(HP, u)
            yeye += 0.0007 * math.exp(-((z - (zuc + 0.0058 * hs)) / (0.0016 * hs)) ** 2)
        wl = (1 - smoothstep(0.55, 0.95, ell)) * fw
        y_out = y_face * (1 - wl) + yeye * wl
        # màu mi trên sẫm nhẹ, thành khe mắt hồng sẫm
        if abs(u) < 1.2 and z > zl:
            lidd = math.exp(-((z - zu - 0.003 * hs) / (0.004 * hs)) ** 2) * wl
            col[0] *= 1 - 0.10 * lidd; col[1] *= 1 - 0.16 * lidd; col[2] *= 1 - 0.16 * lidd
        for k in range(3):
            col[k] *= lerp(1.0, (0.55, 0.30, 0.30)[k], fin * wl)
    # trọng số hàm dưới
    jw = smoothstep(mz - 0.003, mz - 0.015, z) * (1 - smoothstep(0.030, 0.058, ax)) * smoothstep(-0.2, 0.3, c)
    return x, y_out, z, col, jw

def _quad_grid_faces(nr, nc, closed=True, pole=True):
    """hàng 0 = cực (1 đỉnh), hàng 1..nr mỗi hàng nc đỉnh."""
    faces = []
    vid = lambda i, j: 1 + (i - 1) * nc + (j % nc)
    if pole:
        for j in range(nc if closed else nc - 1):
            faces.append((0, vid(1, j + 1), vid(1, j)))
    for i in range(1, nr):
        for j in range(nc if closed else nc - 1):
            faces.append((vid(i, j), vid(i, j + 1), vid(i + 1, j + 1), vid(i + 1, j)))
    return faces

def build_head(HP, NR=42, NC_HALF=24):
    g_th = lambda t: 0.30 + 1.1 * math.exp(-(t / 0.85) ** 2) + 0.9 * math.exp(-((t - 0.36) / 0.14) ** 2) \
        + 0.3 * math.exp(-((t - 1.55) / 0.25) ** 2)
    half = inverse_cdf(g_th, 0.0, math.pi, NC_HALF)
    TH = [-h for h in reversed(half[1:-1])] + half
    NC = len(TH)
    g_s = lambda s: 0.45 + (1.0 if 0.30 < s < 0.90 else 0.0) + 2.5 * math.exp(-((s - 0.425) / 0.03) ** 2) \
        + 1.6 * math.exp(-((s - 0.665) / 0.035) ** 2) + 0.5 * math.exp(-((s - 0.57) / 0.04) ** 2)
    S = inverse_cdf(g_s, 0.0, 1.0, NR)
    verts, cols, jaw, uvs = [], [], [], []
    x, y, z = head_base(HP, 0.0, 0.0)
    verts.append((x, y, z)); cols.append((1, 1, 1)); jaw.append(0.0); uvs.append((0.5, 1.0))
    for i in range(1, NR + 1):
        s = S[i]
        for j in range(NC):
            th = TH[j]
            x, y, z = head_base(HP, s, th)
            x, y, z, col, jw = face_point(HP, x, y, z, math.cos(th))
            verts.append((x, y, z)); cols.append(tuple(col)); jaw.append(jw)
            uvs.append(((th + math.pi) / (2 * math.pi), 1 - s))
    faces = _quad_grid_faces(NR, NC)
    return dict(verts=verts, faces=faces, cols=cols, jaw=jaw, uvs=uvs, TH=TH, S=S, NC=NC, NR=NR)

def build_eye(HP, sx, seg=14):
    eg = eye_geom(HP); r = eg['r']; hs = HP['hs']
    front = [0.0018, 0.0024, 0.0040, 0.0054, 0.0061, 0.0067, 0.0082, 0.0100, 0.0116]
    front = [f * hs for f in front] + [r]
    corn = lambda rho: 0.0011 * hs * max(0.0, 1 - (rho / (0.0066 * hs)) ** 2)
    verts, cols = [], []
    def ycap(x, z):
        q = 1 - (x / eg['rxb']) ** 2 - (z / eg['rzb']) ** 2
        return -r * math.sqrt(max(q, 0.0))
    verts.append((0, ycap(0, 0) - corn(0), 0)); cols.append((0.012, 0.010, 0.010))
    iris = HP['iris']
    def colf(rho):
        rr = rho / hs
        if rr < 0.0021:
            return (0.012, 0.010, 0.010)
        if rr < 0.0064:
            t = (rr - 0.0021) / (0.0064 - 0.0021)
            k = 1.7 - 0.9 * t
            if rr > 0.0053:
                k *= 0.45
            return tuple(min(1.0, c * k) for c in iris)
        if rr > 0.0105:
            return (0.70, 0.60, 0.57)
        return (0.80, 0.77, 0.74)
    for rho in front:
        b = smoothstep(0.0067 * hs, r, rho)
        for k in range(seg):
            ph = 2 * math.pi * k / seg
            x = rho * math.cos(ph) * (1 + 0.22 * b); z = rho * math.sin(ph) * (1 + 0.05 * b)
            verts.append((x, ycap(x, z) - corn(rho), z)); cols.append(colf(rho))
    for (yy, sc) in ((0.45 * r, 0.88), (0.85 * r, 0.50)):
        for k in range(seg):
            ph = 2 * math.pi * k / seg
            verts.append((eg['rxb'] * sc * math.cos(ph), yy, eg['rzb'] * sc * math.sin(ph))); cols.append((0.6, 0.5, 0.5))
    nr = len(front) + 2
    faces = _quad_grid_faces(nr, seg)
    last0 = 1 + (nr - 1) * seg
    verts.append((0, r, 0)); cols.append((0.6, 0.5, 0.5))
    bp = len(verts) - 1
    for k in range(seg):
        faces.append((last0 + k, last0 + (k + 1) % seg, bp))
    c = (sx * eg['ex'], eg['ey'], eg['ez'])
    verts = [(sx * v[0] + c[0], v[1] + c[1], v[2] + c[2]) for v in verts]
    if sx < 0:
        faces = [tuple(reversed(f)) for f in faces]
    return dict(verts=verts, faces=faces, cols=cols, center=c)

def build_ear(HP, sx, nu=14, nv=9):
    hs = HP['hs']
    H, W, T = 0.058 * hs, 0.031 * hs, 0.011 * hs
    z_ear, y_ear = -0.024 * hs, 0.012 * hs
    best = min((abs(head_base(HP, s / 200, math.pi / 2)[2] - z_ear), s / 200) for s in range(40, 160))[1]
    w_ear = head_base(HP, best, math.pi / 2)[0]
    verts = [(T / 2, 0, 0)]
    for i in range(1, nv):
        v = math.pi * i / nv
        for j in range(nu):
            u = 2 * math.pi * j / nu
            rho = math.sin(v)
            xl = T / 2 * math.cos(v)
            yl = W / 2 * rho * math.cos(u); zl = H / 2 * rho * math.sin(u)
            if xl > 0:
                if rho < 0.78:
                    xl -= 0.0058 * hs * (1 - (rho / 0.78) ** 2)
                elif rho > 0.86:
                    xl += 0.0012 * hs
            if zl < -0.22 * H:
                f = 1 - 0.28 * smoothstep(-0.22 * H, -0.5 * H, zl)
                yl *= f; xl *= f
            yl += 0.16 * zl
            verts.append((xl, yl, zl))
    verts.append((-T / 2, 0, 0))
    faces = _quad_grid_faces(nv - 1, nu)
    lastr = 1 + (nv - 2) * nu
    bp = len(verts) - 1
    for j in range(nu):
        faces.append((lastr + j, lastr + (j + 1) % nu, bp))
    a = math.radians(-20)
    out = []
    for (xl, yl, zl) in verts:
        xr = xl * math.cos(a) - yl * math.sin(a); yr = xl * math.sin(a) + yl * math.cos(a)
        out.append((sx * (w_ear - 0.0035 * hs + T / 2 + xr), y_ear + yr, z_ear + zl))
    if sx < 0:
        faces = [tuple(reversed(f)) for f in faces]
    return dict(verts=out, faces=faces)

def _strip(points_bottom, points_top):
    verts = list(points_bottom) + list(points_top)
    n = len(points_bottom)
    faces = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
    return verts, faces

def build_brows_lashes(HP, bvh, sex):
    """lông mày (dải 3 hàng bám mặt) + mi trên (dải chĩa ra trước/lên) — vật liệu tóc."""
    hs = HP['hs']; m = sex == 'm'
    parts = []
    def surf(x, z, off):
        hit = bvh.ray_cast(Vector((x, -0.3, z)), Vector((0, 1, 0)))
        if hit[0] is None:
            return Vector((x, -0.09, z))
        n = hit[1] if hit[1].y < 0 else -hit[1]      # BVH trả pháp tuyến theo thứ tự đỉnh gốc → ép quay ra trước
        return hit[0] + n * off
    for sx in (1, -1):
        # lông mày
        n = 12
        rows = [[], [], []]
        for i in range(n + 1):
            u = i / n
            x = (0.0135 + 0.040 * u) * hs
            arch = (0.0030 if m else 0.0050) * keys(u, [(0, 0), (0.35, 0.75), (0.68, 1.0), (1.0, 0.25 if m else -0.1)])
            zb = (0.0160 if m else 0.0165) * hs + arch * hs
            th = ((0.0068 if m else 0.0042) * (1 - u) + (0.0030 if m else 0.0014) * u) * hs
            for k, f in enumerate((0.0, 0.5, 1.0)):
                rows[k].append(surf(sx * x, zb + th * f - 0.001 * hs, 0.0009 + 0.0005 * math.sin(math.pi * f)))
        vs = rows[0] + rows[1] + rows[2]
        fs = []
        for r in range(2):
            for i in range(n):
                a = r * (n + 1) + i
                fs.append((a, a + 1, a + n + 2, a + n + 1))
        if sx < 0:
            fs = [tuple(reversed(f)) for f in fs]
        parts.append((vs, fs))
        # mi trên
        n = 10
        eg = eye_geom(HP)
        bot, top = [], []
        L = (0.0022 if m else 0.0034) * hs
        for i in range(n + 1):
            u = -1 + 2 * i / n
            zu, _ = fissure(HP, u)
            x = eg['ex'] + u * HP['fis_w'] * 1.02
            p = surf(sx * x, zu + 0.0002, -0.0012)
            p.y -= 0.0006
            flick = (1.0 + (0.8 if not m else 0.3) * smoothstep(0.3, 1.0, u))
            bot.append(p)
            top.append(p + Vector((sx * 0.0006 * u, -L * 0.75 * flick, L * 0.8 * flick)))
        vs, fs = _strip(bot, top)
        if sx < 0:
            fs = [tuple(reversed(f)) for f in fs]
        parts.append((vs, fs))
    return parts
