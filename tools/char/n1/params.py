# N1 — tham số hình thể (mét, toạ độ Blender: Z lên, mặt nhìn −Y, bên TRÁI nhân vật = +X).
# Nam cao 1,75 m, nữ 1,63 m; tỉ lệ ~7,5 đầu. Một bảng nút "skin" (đồ thị khung) cho cả hai giới:
# vị trí nam × hệ số giới, bán kính nam × hệ số riêng từng nút.
import math

A_POSE = math.radians(45.0)          # tay chữ A: 45° dưới phương ngang

def sex_params(sex):
    m = sex == 'm'
    return dict(
        sex=sex,
        height=1.75 if m else 1.63,
        sz=1.0 if m else 1.63 / 1.75,
        name='N1_Nam' if m else 'N1_Nu',
        # da (tuyến tính) — người Việt: nam nâu sáng, nữ sáng hơn chút
        skin=(0.56, 0.36, 0.25) if m else (0.66, 0.44, 0.33),
        hair=(0.030, 0.022, 0.018) if m else (0.040, 0.026, 0.020),
        iris=(0.10, 0.055, 0.030) if m else (0.12, 0.065, 0.035),
        shirt=(0.40, 0.44, 0.48) if m else (0.62, 0.58, 0.56),
        pants=(0.070, 0.075, 0.085) if m else (0.085, 0.080, 0.090),
        shoes=(0.12, 0.12, 0.13),
        sole=(0.70, 0.70, 0.68),
    )

# nút: tên → (x, y, z, ra, rb, trục a, hệ số ra nữ, hệ số rb nữ)
#   trục a: 'X' (thân/chân: ra theo X, rb theo Y), 'Y' (tay/bàn tay/ngón: ra theo Y = bề ngang bàn tay khi lòng
#   bàn tay úp vào đùi), 'F' (bàn chân nằm ngang: ra theo X, rb theo Z)
def skin_graph(sex):
    m = sex == 'm'
    sz = 1.0 if m else 1.63 / 1.75
    N, E = {}, []

    def node(name, x, y, z, ra, rb, ax, fa=1.0, fb=1.0):
        if not m:
            ra, rb = ra * fa, rb * fb
        N[name] = (x * sz, y * sz, z * sz, ra * (1 if m else sz), rb * (1 if m else sz), ax)

    # thân (trục giữa)
    node('hips0', 0, 0.006, 0.935, 0.162, 0.112, 'X', 1.10, 1.05)
    node('abd', 0, 0.000, 1.020, 0.148, 0.104, 'X', 1.00, 1.00)
    node('waist', 0, -0.002, 1.105, 0.136, 0.098, 'X', 0.86, 0.94)
    node('rib', 0, -0.004, 1.200, 0.146, 0.102, 'X', 0.90, 0.95)
    node('chest', 0, -0.004, 1.300, 0.160, 0.108, 'X', 0.90, 0.95)
    node('uchest', 0, 0.006, 1.390, 0.148, 0.098, 'X', 0.90, 0.94)
    node('neckb', 0, 0.020, 1.462, 0.060, 0.058, 'X', 0.86, 0.86)
    node('neckt', 0, 0.014, 1.562, 0.054, 0.054, 'X', 0.86, 0.86)
    E += [('hips0', 'abd'), ('abd', 'waist'), ('waist', 'rib'), ('rib', 'chest'), ('chest', 'uchest'),
          ('uchest', 'neckb'), ('neckb', 'neckt')]
    for s in (1, -1):
        L = 'L' if s > 0 else 'R'
        def nd(name, x, y, z, ra, rb, ax, fa=1.0, fb=1.0):
            node(name + L, s * x, y, z, ra, rb, ax, fa, fb)
        # vai / tay (chữ A)
        dx, dz = math.cos(A_POSE), -math.sin(A_POSE)
        sx, sy, szz = 0.180, 0.012, 1.405
        if not m:
            sx = 0.170
        nd('clav', 0.088, 0.004, 1.425, 0.070, 0.066, 'Y', 0.90, 0.90)
        nd('shld', sx, sy, szz, 0.056, 0.058, 'Y', 0.86, 0.86)
        def arm(t):
            return (sx + dx * t, sy, szz + dz * t)
        x, y, z = arm(0.130); nd('uarm', x, y, z, 0.048, 0.047, 'Y', 0.84, 0.84)
        x, y, z = arm(0.290); nd('elbow', x, y, z, 0.037, 0.039, 'Y', 0.84, 0.84)
        x, y, z = arm(0.370); nd('farm', x, y, z, 0.041, 0.035, 'Y', 0.84, 0.84)
        x, y, z = arm(0.545); nd('wrist', x, y, z, 0.029, 0.020, 'Y', 0.86, 0.86)
        x, y, z = arm(0.600); nd('palm', x, y, z, 0.040, 0.016, 'Y', 0.88, 0.88)
        E += [('uchest', 'clav' + L), ('clav' + L, 'shld' + L), ('shld' + L, 'uarm' + L), ('uarm' + L, 'elbow' + L),
              ('elbow' + L, 'farm' + L), ('farm' + L, 'wrist' + L), ('wrist' + L, 'palm' + L)]
        # ngón: gốc (đốt bàn) → đầu ngón; lệch theo Y (trỏ phía trước −Y, út phía sau)
        nx, nz = -math.cos(A_POSE), -math.sin(A_POSE)     # pháp tuyến lòng bàn tay (hướng vào đùi), bên trái
        for f, (yo, ln, r0) in dict(index=(-0.024, 0.088, 0.0098), middle=(-0.008, 0.094, 0.0102),
                                    ring=(0.008, 0.088, 0.0096), pinky=(0.023, 0.070, 0.0088)).items():
            x0, y0, z0 = arm(0.640)
            nd(f + '0', x0, y0 + yo, z0, r0, r0, 'Y', 0.88, 0.88)
            x1, y1, z1 = arm(0.640 + ln)
            # ngón hơi cong vào lòng bàn tay ở tư thế nghỉ
            nd(f + '1', x1 + nx * 0.010, y1 + yo * 1.15, z1 + nz * 0.010, r0 * 0.78, r0 * 0.74, 'Y', 0.88, 0.88)
            E += [('palm' + L, f + '0' + L), (f + '0' + L, f + '1' + L)]
        # ngón cái: từ gốc bàn tay chĩa ra trước + xuống
        x0, y0, z0 = arm(0.575)
        nd('thumb0', x0 + nx * 0.012, y0 - 0.026, z0 + nz * 0.012, 0.0125, 0.0125, 'Y', 0.88, 0.88)
        x1 = x0 + dx * 0.050 + nx * 0.018
        z1 = z0 + dz * 0.050 + nz * 0.018
        nd('thumb1', x1, y0 - 0.068, z1, 0.0088, 0.0085, 'Y', 0.88, 0.88)
        E += [('wrist' + L, 'thumb0' + L), ('thumb0' + L, 'thumb1' + L)]
        # chân
        nd('hipj', 0.092, 0.002, 0.900, 0.088, 0.092, 'X', 1.06, 1.02)
        nd('thigh', 0.098, -0.006, 0.700, 0.072, 0.076, 'X', 1.00, 1.00)
        nd('knee', 0.102, -0.010, 0.490, 0.050, 0.052, 'X', 0.94, 0.94)
        nd('calf', 0.103, 0.008, 0.370, 0.052, 0.057, 'X', 0.92, 0.92)
        nd('ankle', 0.106, 0.018, 0.086, 0.032, 0.036, 'X', 0.90, 0.90)
        nd('heel', 0.106, 0.044, 0.040, 0.032, 0.030, 'X', 0.90, 0.90)
        nd('ball', 0.112, -0.095, 0.032, 0.044, 0.024, 'F', 0.90, 0.90)
        nd('toe', 0.115, -0.163, 0.028, 0.036, 0.019, 'F', 0.90, 0.90)
        E += [('hips0', 'hipj' + L), ('hipj' + L, 'thigh' + L), ('thigh' + L, 'knee' + L), ('knee' + L, 'calf' + L),
              ('calf' + L, 'ankle' + L), ('ankle' + L, 'heel' + L), ('ankle' + L, 'ball' + L), ('ball' + L, 'toe' + L)]
    return N, E

# vùng của nút (để chọn vật liệu áo/quần/giày và trọng số)
def node_region(name):
    base = name.rstrip('LR') if name[-1] in 'LR' and name not in ('hips0',) else name
    if base in ('hips0', 'abd', 'waist', 'rib', 'chest', 'uchest'):
        return 'torso'
    if base in ('neckb', 'neckt'):
        return 'neck'
    if base in ('clav', 'shld', 'uarm'):
        return 'uarm'
    if base in ('elbow', 'farm', 'wrist'):
        return 'farm'
    if base == 'palm' or base.startswith(('index', 'middle', 'ring', 'pinky', 'thumb')):
        return 'hand'
    if base in ('hipj', 'thigh', 'knee', 'calf', 'ankle'):
        return 'leg'
    return 'foot'

# ĐẦU: mặt cắt dọc theo tham số s (0 = đỉnh đầu, 1 = trong cổ); mỗi hàng nối điểm trước (yf,zf) với điểm sau (yb,zb),
# nửa bề ngang w. Gốc toạ độ đầu: ngang tầm mắt, giữa hai tai. Nam; nữ nhân hệ số riêng.
HEAD_KNOTS_M = [
    # s,    yf,     zf,     yb,     zb,     w
    (0.00, 0.008, 0.120, 0.008, 0.120, 0.000),
    (0.06, -0.036, 0.113, 0.046, 0.110, 0.040),
    (0.13, -0.066, 0.094, 0.080, 0.090, 0.062),
    (0.20, -0.084, 0.068, 0.099, 0.061, 0.073),
    (0.27, -0.092, 0.042, 0.107, 0.032, 0.077),
    (0.33, -0.094, 0.022, 0.108, 0.010, 0.0775),
    (0.38, -0.091, 0.008, 0.105, -0.008, 0.0765),
    (0.43, -0.090, -0.006, 0.101, -0.024, 0.0750),
    (0.48, -0.090, -0.020, 0.096, -0.040, 0.0730),
    (0.54, -0.089, -0.036, 0.089, -0.055, 0.0695),
    (0.60, -0.088, -0.050, 0.081, -0.068, 0.0635),
    (0.66, -0.088, -0.063, 0.073, -0.080, 0.0590),
    (0.72, -0.085, -0.077, 0.065, -0.090, 0.0550),
    (0.78, -0.083, -0.093, 0.058, -0.100, 0.0510),
    (0.84, -0.082, -0.108, 0.052, -0.110, 0.0430),
    (0.89, -0.071, -0.122, 0.048, -0.118, 0.0370),
    (0.94, -0.050, -0.129, 0.046, -0.126, 0.0450),
    (1.00, -0.034, -0.136, 0.044, -0.136, 0.0440),
]

def head_params(sex):
    m = sex == 'm'
    sz = 1.0 if m else 1.63 / 1.75
    hs = 1.0 if m else 0.955                     # đầu nữ nhỏ hơn ít hơn thân (tỉ lệ đẹp)
    knots = []
    for (s, yf, zf, yb, zb, w) in HEAD_KNOTS_M:
        if not m:
            # hàm dưới thon, cằm nhỏ, trán tròn
            jaw = max(0.0, (s - 0.55) / 0.35)
            w = w * (1 - 0.17 * jaw)
            if 0.80 <= s <= 0.92:
                yf = yf + 0.004
            if s >= 0.76:
                zf, zb = zf + 0.005 * min(1, (s - 0.76) / 0.08), zb + 0.003
        knots.append((s, yf * hs, zf * hs, yb * hs, zb * hs, w * hs))
    return dict(
        knots=knots, hs=hs,
        origin=(0.0, 0.004 * sz, 1.633 * sz + (0 if m else 0.004)),
        eye_x=0.0318 * hs, eye_z=0.0005 * hs, eye_r=0.0128 * hs, cornea_y=-0.0815 * hs,
        fis_w=0.0126 * hs, fis_up=0.0057 * hs, fis_lo=0.0045 * hs, tilt=(0.0010 if m else 0.0018) * hs,
        brow=(0.0040 if m else 0.0018), chin=(0.0050 if m else 0.0030), cheek=(0.0035 if m else 0.0040),
        lip_u=(0.0040 if m else 0.0050), lip_l=(0.0046 if m else 0.0056), mouth_z=-0.0660 * hs, mouth_w=(0.0245 if m else 0.0225) * hs,
        nose_s=(1.0 if m else 0.86),
        blush=(0.03 if m else 0.11),
    )
