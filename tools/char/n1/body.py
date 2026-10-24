# N1 — THÂN: đồ thị nút → Skin modifier (lưới quad, vòng cạnh vuông góc chi ở vai/khuỷu/gối/hông) → Subsurf 2 →
# chỉnh mặt cắt về elip đích (ra, rb) từng đoạn → cơ (gauss theo pháp tuyến) → vùng vật liệu da/áo/quần/giày.
import math
import bpy
import numpy as np
from .params import skin_graph, node_region

def _segments(N, E):
    segs = []
    for i, j in E:
        pi = np.array(N[i][:3]); pj = np.array(N[j][:3])
        ri = N[i][3:5]; rj = N[j][3:5]
        ax = N[j][5]
        a = {'X': (1, 0, 0), 'Y': (0, 1, 0), 'F': (1, 0, 0)}[ax]
        segs.append(dict(i=i, j=j, pi=pi, pj=pj, rai=ri[0], rbi=ri[1], raj=rj[0], rbj=rj[1], a=np.array(a, float),
                         region=node_region(j)))
    return segs

def _arm_arclen(N, E):
    """độ dài cung dọc tay tính từ nút vai (âm ở xương đòn) — để cắt tay áo ngắn."""
    out = {}
    for L in 'LR':
        chain = ['clav', 'shld', 'uarm', 'elbow', 'farm', 'wrist', 'palm']
        s = 0.0
        out['shld' + L] = 0.0
        c = np.array(N['clav' + L][:3]); sh = np.array(N['shld' + L][:3])
        out['clav' + L] = -float(np.linalg.norm(sh - c))
        prev = sh
        for nm in chain[2:]:
            p = np.array(N[nm + L][:3]); s += float(np.linalg.norm(p - prev)); out[nm + L] = s; prev = p
    return out

def classify(P, segs):
    """P (n,3) → (đoạn gần nhất theo khoảng cách CHUẨN HOÁ bán kính, t, nd, trọng số mềm (n,S), o (n,S,3), t (n,S))."""
    Pi = np.stack([s['pi'] for s in segs]); Pj = np.stack([s['pj'] for s in segs])
    D = Pj - Pi
    L2 = (D * D).sum(1)
    rel = P[:, None, :] - Pi[None]
    t = np.clip((rel * D[None]).sum(2) / L2[None], 0, 1)
    proj = Pi[None] + t[..., None] * D[None]
    o = P[:, None, :] - proj
    dist = np.linalg.norm(o, axis=2)
    ra = np.array([[s['rai'], s['raj']] for s in segs]); rb = np.array([[s['rbi'], s['rbj']] for s in segs])
    r = 0.5 * ((ra[:, 0] + rb[:, 0])[None] * (1 - t) + (ra[:, 1] + rb[:, 1])[None] * t)
    nd = dist / r
    best = nd.argmin(1)
    ndmin = nd[np.arange(len(P)), best]
    w = np.exp(-((nd - ndmin[:, None]) / 0.10) ** 2)
    return best, t, nd, w, o, r

def build_body(P, sexp):
    sex = P['sex'] if isinstance(P, dict) and 'sex' in P else sexp['sex']
    N, E = skin_graph(sex)
    names = list(N.keys())
    idx = {n: k for k, n in enumerate(names)}
    verts = [N[n][:3] for n in names]
    edges = [(idx[a], idx[b]) for a, b in E]
    me = bpy.data.meshes.new('skin_src')
    me.from_pydata(verts, edges, [])
    ob = bpy.data.objects.new('skin_src', me)
    bpy.context.scene.collection.objects.link(ob)
    sk = ob.modifiers.new('skin', 'SKIN')
    sk.branch_smoothing = 0.35
    sk.use_smooth_shade = True
    for k, n in enumerate(names):
        ra, rb = N[n][3], N[n][4]
        r = 0.5 * (ra + rb)
        me.skin_vertices[0].data[k].radius = (r, r)
    me.skin_vertices[0].data[idx['hips0']].use_root = True
    ss = ob.modifiers.new('ss', 'SUBSURF')
    ss.levels = 2; ss.render_levels = 2
    dg = bpy.context.evaluated_depsgraph_get()
    body_me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    body_me.name = 'N1_Body'
    nv = len(body_me.vertices)
    V = np.zeros(nv * 3); body_me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    segs = _segments(N, E)

    # --- 1. chỉnh mặt cắt về elip đích ---
    best, t, nd, w, o, r = classify(V, segs)
    S = len(segs)
    D = np.stack([s['pj'] - s['pi'] for s in segs]); dh = D / np.linalg.norm(D, axis=1)[:, None]
    A = np.stack([s['a'] for s in segs])
    A = A - (A * dh).sum(1)[:, None] * dh
    A /= np.linalg.norm(A, axis=1)[:, None]
    B = np.cross(dh, A)
    oa = (o * A[None]).sum(2); ob_ = (o * B[None]).sum(2)
    # k: bán kính thật sau subsurf / bán kính skin (đo trên đoạn thân/chân, phần giữa đoạn)
    bi = best
    tb = t[np.arange(nv), bi]
    good = np.array([segs[b]['region'] in ('torso', 'leg') for b in bi]) & (tb > 0.3) & (tb < 0.7)
    perp = np.sqrt(oa ** 2 + ob_ ** 2)[np.arange(nv), bi]
    k = float(np.median(perp[good] / r[np.arange(nv), bi][good]))
    ra = np.array([[s['rai'], s['raj']] for s in segs]); rb = np.array([[s['rbi'], s['rbj']] for s in segs])
    ra_t = ra[:, 0][None] * (1 - t) + ra[:, 1][None] * t
    rb_t = rb[:, 0][None] * (1 - t) + rb[:, 1][None] * t
    sa = ra_t / (k * r); sb = rb_t / (k * r)
    disp = oa[..., None] * (sa - 1)[..., None] * A[None] + ob_[..., None] * (sb - 1)[..., None] * B[None]
    wsum = w.sum(1)
    V = V + (w[..., None] * disp).sum(1) / wsum[:, None]

    # --- 2. làm mượt nhẹ (trừ bàn tay) ---
    ne = len(body_me.edges)
    EV = np.zeros(ne * 2, dtype=np.int64); body_me.edges.foreach_get('vertices', EV); EV = EV.reshape(-1, 2)
    region_v = np.array([segs[b]['region'] for b in best])
    movable = (region_v != 'hand').astype(float)
    for _ in range(2):
        acc = np.zeros_like(V); cnt = np.zeros(nv)
        np.add.at(acc, EV[:, 0], V[EV[:, 1]]); np.add.at(acc, EV[:, 1], V[EV[:, 0]])
        np.add.at(cnt, EV[:, 0], 1); np.add.at(cnt, EV[:, 1], 1)
        avg = acc / np.maximum(cnt, 1)[:, None]
        V = V + 0.30 * movable[:, None] * (avg - V)

    body_me.vertices.foreach_set('co', V.ravel()); body_me.update()
    nrm = _normals(body_me)

    # --- 3. cơ / hình thể theo giới (gauss dọc pháp tuyến) ---
    sz = 1.0 if sex == 'm' else 1.63 / 1.75
    bumps = []
    def bump(c, sig, amp, mirror=True):
        for s in ((1, -1) if mirror else (1,)):
            bumps.append((np.array([c[0] * s, c[1], c[2]]) * sz, np.array(sig) * sz, amp))
    if sex == 'm':
        bump((0.068, -0.092, 1.315), (0.055, 0.05, 0.040), 0.0075)
        bump((0.066, 0.098, 0.860), (0.065, 0.06, 0.075), 0.016)
        bump((0.192, 0.000, 1.385), (0.040, 0.045, 0.050), 0.0075)
        bump((0.103, 0.050, 0.360), (0.035, 0.030, 0.070), 0.008)
        bump((0.085, 0.098, 1.360), (0.050, 0.030, 0.050), 0.004)
        bump((0.075, 0.040, 1.445), (0.050, 0.040, 0.025), 0.009)
        bump((0.000, -0.105, 1.100), (0.060, 0.040, 0.060), -0.004, False)
    else:
        bump((0.083, -0.090, 1.285), (0.046, 0.050, 0.044), 0.028)
        bump((0.068, 0.098, 0.855), (0.070, 0.065, 0.080), 0.022)
        bump((0.158, 0.020, 0.880), (0.040, 0.060, 0.080), 0.008)
        bump((0.103, 0.050, 0.360), (0.035, 0.030, 0.070), 0.006)
        bump((0.070, 0.040, 1.445), (0.050, 0.040, 0.025), 0.004)
        bump((0.000, -0.100, 1.090), (0.050, 0.040, 0.060), -0.003, False)
    dv = np.zeros(nv)
    for c, sig, amp in bumps:
        dv += amp * np.exp(-(((V - c) / sig) ** 2).sum(1))
    dv *= (region_v != 'hand')
    V = V + nrm * dv[:, None]
    body_me.vertices.foreach_set('co', V.ravel()); body_me.update()

    # --- 3b. giảm lưới bàn tay (vỏ nối 6 nhánh ở lòng bàn tay sinh ~5 k quad) và bàn chân/giày ---
    for reg_name, keep in (('hand', 0.20), ('foot', 0.50)):
        C0 = np.zeros(len(body_me.polygons) * 3); body_me.polygons.foreach_get('center', C0); C0 = C0.reshape(-1, 3)
        fb0 = classify(C0, segs)[0]
        nf_reg = int(sum(1 for b in fb0 if segs[b]['region'] == reg_name))
        nf = len(body_me.polygons)
        tmp = bpy.data.objects.new('dec_tmp', body_me); bpy.context.scene.collection.objects.link(tmp)
        vg = tmp.vertex_groups.new(name='dec')
        bv = classify(V, segs)[0]
        sel = [i for i in range(len(V)) if segs[bv[i]]['region'] == reg_name]
        vg.add(sel, 1.0, 'REPLACE')
        dm = tmp.modifiers.new('dec', 'DECIMATE'); dm.decimate_type = 'COLLAPSE'
        dm.vertex_group = 'dec'; dm.ratio = (nf - nf_reg * (1 - keep)) / nf
        dg = bpy.context.evaluated_depsgraph_get()
        new_me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
        bpy.data.objects.remove(tmp)
        bpy.data.meshes.remove(body_me)
        body_me = new_me; body_me.name = 'N1_Body'
        V = np.zeros(len(body_me.vertices) * 3); body_me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    nv = len(V)
    best = classify(V, segs)[0]
    region_v = np.array([segs[b]['region'] for b in best])

    # --- 4. vùng vật liệu (mặt) ---
    npoly = len(body_me.polygons)
    C = np.zeros(npoly * 3); body_me.polygons.foreach_get('center', C); C = C.reshape(-1, 3)
    fb, ft, _, _, fo, _ = classify(C, segs)
    arc = _arm_arclen(N, E)
    zsc = lambda z: z * sz
    z_hem = zsc(1.005); z_cuff = zsc(0.105); z_sole = zsc(0.026)
    kind = np.zeros(npoly, dtype=np.int32)       # 0 da, 1 áo, 2 viền áo, 3 quần, 4 gấu quần, 5 giày, 6 đế
    for f in range(npoly):
        sgi = fb[f]; sg = segs[sgi]; reg = sg['region']; c = C[f]
        if reg in ('torso', 'neck', 'uarm') :
            # cổ áo tròn: thấp phía trước
            dx, dy = c[0], c[1] - 0.012 * sz
            rr = math.hypot(dx, dy) + 1e-9
            front = max(0.0, -dy / rr)
            z_neck = zsc(1.448)
            if reg == 'uarm':
                ai, aj = arc.get(sg['i'], -0.2), arc.get(sg['j'], -0.2)
                s_arm = ai + ft[f, sgi] * (aj - ai)
                if s_arm < 0.145 * sz:
                    kind[f] = 2 if s_arm > 0.122 * sz else 1
                continue
            if reg == 'neck':
                # cổ tròn trên ống cổ (vòng cạnh nằm ngang → mép sạch); dải sát vai = viền cổ áo
                kind[f] = 0 if c[2] > z_neck - zsc(0.012) * front else 2
            elif c[2] > z_hem:
                kind[f] = 2 if c[2] < z_hem + 0.022 * sz else 1
            else:
                kind[f] = 3
        elif reg == 'leg':
            kind[f] = 3 if c[2] > z_cuff + 0.020 * sz else (4 if c[2] > z_cuff else 5)
        elif reg == 'foot':
            kind[f] = 6 if c[2] < z_sole else 5
        else:
            kind[f] = 0
    # bàn chân: mọi mặt thấp hơn cổ chân là giày (kể cả mặt đoạn bắp→cổ chân)
    kind[(C[:, 2] < z_cuff) & (kind == 3)] = 5
    kind[(kind == 5) & (C[:, 2] < z_sole)] = 6

    # --- 5. phồng vải theo vùng (đỉnh lấy max các mặt kề) ---
    infl = {0: 0.0, 1: 0.0045, 2: 0.0055, 3: 0.0040, 4: 0.0060, 5: 0.0070, 6: 0.0075}
    LS = np.zeros(npoly, dtype=np.int64); body_me.polygons.foreach_get('loop_start', LS)
    LT = np.zeros(npoly, dtype=np.int64); body_me.polygons.foreach_get('loop_total', LT)
    LV = np.zeros(len(body_me.loops), dtype=np.int64); body_me.loops.foreach_get('vertex_index', LV)
    vin = np.zeros(nv)
    for f in range(npoly):
        a = infl[int(kind[f])]
        vs = LV[LS[f]:LS[f] + LT[f]]
        vin[vs] = np.maximum(vin[vs], a)
    # ống quần thẳng: phồng thêm phía dưới gối
    shin = (region_v == 'leg') & (V[:, 2] < zsc(0.46)) & (vin > 0)
    vin[shin] += 0.004 * np.clip((zsc(0.46) - V[shin, 2]) / zsc(0.30), 0, 1)
    nrm = _normals(body_me)
    V = V + nrm * vin[:, None]
    V[:, 2] = np.maximum(V[:, 2], 0.0)
    body_me.vertices.foreach_set('co', V.ravel()); body_me.update()

    # vật liệu + màu góc (mỗi mặt một màu → biên áo/quần sắc nét)
    mat_index = np.where(kind == 0, 0, 1).astype(np.int32)
    body_me.polygons.foreach_set('material_index', mat_index)
    body_me.polygons.foreach_set('use_smooth', np.ones(npoly, dtype=bool))
    col = {0: (1, 1, 1), 1: sexp['shirt'], 2: tuple(c * 0.82 for c in sexp['shirt']), 3: sexp['pants'],
           4: tuple(c * 0.80 for c in sexp['pants']), 5: sexp['shoes'], 6: sexp['sole']}
    loop_col = np.zeros((len(body_me.loops), 4))
    for f in range(npoly):
        cc = col[int(kind[f])]
        loop_col[LS[f]:LS[f] + LT[f]] = (cc[0], cc[1], cc[2], 1.0)
    attr = body_me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    attr.data.foreach_set('color', loop_col.ravel())
    body_me.color_attributes.active_color = attr
    info = dict(N=N, E=E, segs=segs, region_v=region_v, kind=kind, sz=sz, k=k, nv=nv)
    return body_me, info

def _normals(me):
    n = np.zeros(len(me.vertices) * 3)
    me.vertices.foreach_get('normal', n)
    return n.reshape(-1, 3)
