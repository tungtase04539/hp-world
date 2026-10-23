# N1 — TÓC khối tạc: lưới cột θ × hàng (cực ở đỉnh đầu). Phần BÁM DA đi theo mặt đầu (head_base) + độ dày; phần RỦ
# (tóc dài/bob/mái) bước dọc đường cong có trọng lực, mỗi bước đẩy ra khỏi thân/đầu/tai (BVH) → không xuyên ở tư thế
# nghỉ. Gờ lọn tóc = điều biến độ dày theo θ; đuôi so le theo lọn. Solidify tạo bề dày mép (mái/đuôi không "mỏng giấy").
import math
import numpy as np
import bpy
from mathutils import Vector
from .common import keys, smoothstep, clamp, hash01, lerp
from .head import head_base

PI = math.pi

def _scalp(HP, origin, s, th):
    x, y, z = head_base(HP, s, th)
    return Vector((origin[0] + x, origin[1] + y, origin[2] + z))

def _normal(HP, origin, s, th):
    e = 1e-3
    p = _scalp(HP, origin, s, th)
    ds = _scalp(HP, origin, min(1, s + e), th) - _scalp(HP, origin, max(0, s - e), th)
    dt = _scalp(HP, origin, s, th + e) - _scalp(HP, origin, s, th - e)
    n = ds.cross(dt)
    c = Vector(origin) + Vector((0, 0.005, -0.01))
    if n.length < 1e-9:
        n = p - c
    if n.dot(p - c) < 0:
        n = -n
    return n.normalized()

def style_def(name):
    a = abs
    if name == 'm_crop':
        hl = [(0, 0.212), (0.28, 0.222), (0.48, 0.246), (0.66, 0.236), (1.0, 0.29), (1.30, 0.40), (1.42, 0.465), (1.52, 0.38), (1.62, 0.355),
              (1.95, 0.355), (2.3, 0.58), (2.75, 0.73), (PI, 0.765)]
        return dict(closed=True, NC=40, NS=13, NH=0, send=lambda th: keys(a(th), hl) + (0.020 + 0.016 * (hash01(int((th + 4) * 40), 3) - 0.5)) * smoothstep(0.9, 0.2, a(th)),
                    hline=lambda th: keys(a(th), hl),
                    thick=lambda s, th: 0.0035 + 0.0085 * (1 - smoothstep(0.12, 0.42, s)),
                    ridge=(26, 0.0016), lat=lambda s, th: 0.0, clear=0.003)
    if name == 'm_swept':
        hl = [(0, 0.212), (0.28, 0.222), (0.48, 0.244), (0.66, 0.236), (1.0, 0.29), (1.30, 0.40), (1.42, 0.45), (1.52, 0.37), (1.62, 0.35),
              (1.95, 0.35), (2.3, 0.56), (2.75, 0.70), (PI, 0.735)]
        def thick(s, th):
            top = 1 - smoothstep(0.16, 0.36, s)
            t = 0.0026 + 0.020 * top
            t += 0.013 * math.exp(-((s - 0.17) / 0.06) ** 2) * smoothstep(1.3, 0.2, a(th))
            t -= 0.010 * math.exp(-((th - 0.55) / 0.07) ** 2) * (1 - smoothstep(0.20, 0.30, s))
            return max(0.0018, t)
        def send(th):
            base = keys(a(th), hl)
            return base + ((0.05 if th < 0 else 0.018) + 0.014 * (hash01(int((th + 4) * 40), 5) - 0.5)) * smoothstep(1.0, 0.15, a(th))
        return dict(closed=True, NC=44, NS=14, NH=0, send=send, hline=lambda th: keys(a(th), hl), thick=thick,
                    ridge=(20, 0.0030), lat=lambda s, th: -0.010 * (1 - smoothstep(0.15, 0.34, s)) * (1 if th > -0.4 else 0.5),
                    clear=0.003)
    if name == 'f_long':
        # ngôi giữa: lọn phía trước chải chéo qua trán xuống thái dương (dịch θ theo s) rồi mới rủ
        sw = lambda th: math.copysign(1.0 + 0.5 * a(th) / 1.5, th) if a(th) < 1.5 else th
        return dict(closed=False, part=0.05, NC=46, NS=10, NH=15, sweep=sw,
                    send=lambda th: 0.33, hline=lambda th: 0.33,
                    hang=lambda th: keys(a(th), [(0, 0.20), (0.6, 0.235), (1.2, 0.30), (2.0, 0.36), (PI, 0.38)]),
                    thick=lambda s, th: 0.0095 + 0.003 * smoothstep(0.1, 0.33, s),
                    ridge=(30, 0.0040), lat=lambda s, th: 0.0, clear=0.010, side=0.0, curl=0.0)
    if name == 'f_bob':
        b = lambda th: smoothstep(0.30, 0.80, a(th))
        sw = lambda th: math.copysign(a(th) + b(th) * (1.05 + 0.35 * (a(th) - 0.3) / 1.1 - a(th)), th) if a(th) < 1.4 else th
        return dict(closed=True, NC=46, NS=10, NH=9, sweep=sw,
                    send=lambda th: lerp(0.205, 0.320, b(th)) if a(th) < 1.2 else keys(a(th), [(1.2, 0.32), (PI, 0.33)]),
                    hline=lambda th: 0.33,
                    hang=lambda th: lerp(0.036, 0.120, b(th)) if a(th) < 1.2 else keys(a(th), [(1.2, 0.125), (2.2, 0.132), (PI, 0.128)]),
                    thick=lambda s, th: 0.0105 + 0.004 * smoothstep(0.1, 0.33, s),
                    ridge=(28, 0.0030), lat=lambda s, th: 0.0, clear=0.005, side=0.0, curl=0.006)
    raise ValueError(name)

def build_hair(HP, origin, name, bvh):
    st = style_def(name)
    NC, NS, NH = st['NC'], st['NS'], st['NH']
    if st['closed']:
        TH = [-PI + 2 * PI * (j + 0.5) / NC for j in range(NC)]
    else:
        p = st['part']
        TH = [p + (2 * PI - 2 * p) * j / (NC - 1) for j in range(NC)]
        TH = [t if t <= PI else t - 2 * PI for t in TH]
    K, ramp = st['ridge']
    rows_total = NS + NH
    verts = [None] * (1 + rows_total * NC)
    w_hang = [0.0] * len(verts)
    uv = [None] * len(verts)
    crown = _scalp(HP, origin, 0.0, 0.0) + Vector((0, 0, st['thick'](0.0, 0.0)))
    verts[0] = crown; uv[0] = (0.5, 0.0)
    for j, th in enumerate(TH):
        se = st['send'](th)
        hl = st['hline'](th)
        ridge = (0.5 + 0.5 * math.cos(th * K + 1.7 * math.sin(th * 3))) ** 2
        last, lastn = None, None
        th0 = th
        for i in range(1, NS + 1):
            s = se * (i / NS) ** 0.92
            if 'sweep' in st:
                th = th0 + (st['sweep'](th0) - th0) * smoothstep(0.02, se, s)
            pnt = _scalp(HP, origin, s, th)
            n = _normal(HP, origin, s, th)
            t = st['thick'](s, th) + ramp * 0.35 * ridge
            if NH == 0:
                t *= 0.10 + 0.90 * smoothstep(se, se - 0.06, s)
                if s > hl:              # mái/tóc mai vượt chân tóc: nằm sát da
                    t = max(t, 0.0022)
            q = pnt + n * t
            lat = st['lat'](s, th)
            if lat:
                q += Vector((lat, 0, 0))
            # đẩy khỏi tai/thân
            q = _push(bvh, q, st['clear'] * (0.6 if NH == 0 else 1.0))
            verts[1 + (i - 1) * NC + j] = q
            uv[1 + (i - 1) * NC + j] = (j / NC * 4.0, i / rows_total)
            last, lastn = q, n
        if NH:
            L = st['hang'](th0) * (1 - 0.12 * hash01(int((th0 + 4) * 40) // 2, 7))
            d_s = (_scalp(HP, origin, se, th) - _scalp(HP, origin, max(0, se - 0.02), th)).normalized()
            side = st.get('side', 0.0) * (1 - smoothstep(0.25, 1.3, abs(th0)))
            d = (d_s + Vector((math.copysign(side, th), 0, 0))).normalized()
            p = last.copy()
            step = L / NH
            for k in range(1, NH + 1):
                g = Vector((0, 0, -1))
                d = (d.lerp(g, 0.30)).normalized()
                p = p + d * step
                # gờ lọn tóc: đẩy ra theo phương ngang từ trục đầu
                rad = Vector((p.x - origin[0], p.y - origin[1] - 0.01, 0))
                if rad.length > 1e-6:
                    rad.normalize()
                    p = p + rad * (ramp * ridge * (0.4 + 0.6 * k / NH))
                    if st.get('curl') and k >= NH - 1:
                        p = p - rad * st['curl'] * (0.5 if k == NH - 1 else 1.0)
                p = _push(bvh, p, st['clear'])
                idx = 1 + (NS + k - 1) * NC + j
                verts[idx] = p.copy()
                w_hang[idx] = k / NH
                uv[idx] = (j / NC * 4.0, (NS + k) / rows_total)
    # mặt
    faces = []
    vid = lambda i, j: 1 + (i - 1) * NC + j
    ncol = NC if st['closed'] else NC - 1
    for j in range(ncol):
        j2 = (j + 1) % NC
        faces.append((0, vid(1, j2), vid(1, j)))
    for i in range(1, rows_total):
        for j in range(ncol):
            j2 = (j + 1) % NC
            faces.append((vid(i, j), vid(i, j2), vid(i + 1, j2), vid(i + 1, j)))
    return dict(verts=[tuple(v) for v in verts], faces=faces, uv=uv, w_hang=w_hang, NS=NS, NH=NH, style=name)

def _push(bvh, p, clear):
    loc, nrm, _, dist = bvh.find_nearest(p)
    if loc is None:
        return p
    v = p - loc
    inside = v.dot(nrm) < 0
    if inside or dist < clear:
        return loc + nrm * clear
    return p

def hair_texture(path, w=256, h=512, seed=3):
    """vân sợi dọc theo v (xám sáng, nhân với màu tóc trong vật liệu) — tự sinh, không tải từ đâu."""
    rng = np.random.default_rng(seed)
    u = np.linspace(0, 1, w, endpoint=False)
    acc = np.zeros(w)
    for f, a in ((7, 0.25), (19, 0.18), (43, 0.14), (97, 0.10), (181, 0.08)):
        ph = rng.uniform(0, 2 * np.pi)
        acc += a * np.sin(2 * np.pi * f * u + ph)
    acc += 0.08 * rng.standard_normal(w)
    col = 0.80 + 0.22 * acc
    img = np.tile(col[None, :], (h, 1))
    v = np.linspace(0, 1, h)[:, None]
    img *= 0.92 + 0.08 * np.sin(2 * np.pi * (v * 3 + 0.2 * np.sin(u[None, :] * 40)))
    img = np.clip(img, 0.25, 1.0)
    rgba = np.stack([img, img * 0.98, img * 0.96, np.ones_like(img)], -1)
    im = bpy.data.images.new('N1_HairStrands', w, h, alpha=False)
    im.pixels.foreach_set(rgba.astype(np.float32).ravel())
    im.filepath_raw = path
    im.file_format = 'PNG'
    im.save()
    im.pack()
    return im
