# N1 — KHUNG XƯƠNG 55 xương tên chuẩn kiểu Mixamo (không tiền tố) để dùng lại được thư viện chuyển động người:
# Hips, Spine, Spine1, Spine2, Neck, Head, LeftEye/RightEye, Jaw, {Left,Right}{Shoulder,Arm,ForeArm,Hand},
# {Left,Right}Hand{Thumb,Index,Middle,Ring,Pinky}{1,2,3}, {Left,Right}{UpLeg,Leg,Foot,ToeBase}.
# Trọng số: nhiệt tự động (Blender) cho thân, rồi SỬA: đỉnh thiếu trọng số → xương gần nhất; làm mượt Laplace vùng
# vai/nách/hông/đáy chậu; giới hạn 4 ảnh hưởng/đỉnh (glTF). Đầu/mắt/tai/tóc gán tay (cứng theo Head/Eye; tóc dài
# lan dần sang Neck/Spine2).
import math
import bpy
import numpy as np
from mathutils import Vector

FWD = Vector((0, -1, 0)); UP = Vector((0, 0, 1))
FINGERS = ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')

def bone_defs(N, HP, origin, eye_centers, sz):
    V = lambda n: Vector(N[n][:3])
    o = Vector(origin); hs = HP['hs']
    B = []
    def add(name, h, t, parent, roll=FWD):
        B.append((name, Vector(h), Vector(t), parent, roll))
    hip_z = N['hipjL'][2] + 0.035 * sz
    add('Hips', (0, 0.004 * sz, hip_z), (0, 0.004 * sz, 1.02 * sz), None)
    add('Spine', (0, 0.006 * sz, 1.02 * sz), (0, 0.008 * sz, 1.13 * sz), 'Hips')
    add('Spine1', (0, 0.008 * sz, 1.13 * sz), (0, 0.008 * sz, 1.27 * sz), 'Spine')
    add('Spine2', (0, 0.008 * sz, 1.27 * sz), (0, 0.012 * sz, 1.43 * sz), 'Spine1')
    add('Neck', (0, 0.016 * sz, 1.452 * sz), (0, 0.012 * sz, 1.556 * sz), 'Spine2')
    add('Head', (0, 0.012 * sz, 1.556 * sz), (0, 0.012 * sz, 1.556 * sz + 0.17 * hs), 'Neck')
    for nm, c in zip(('LeftEye', 'RightEye'), eye_centers):
        add(nm, c, Vector(c) + Vector((0, -0.025, 0)), 'Head')
    add('Jaw', (0, o.y + 0.004, o.z - 0.036 * hs), (0, o.y - 0.075 * hs, o.z - 0.108 * hs), 'Head')
    for L, side in (('L', 'Left'), ('R', 'Right')):
        sx = 1 if L == 'L' else -1
        add(side + 'Shoulder', (sx * 0.022 * sz, 0.006 * sz, 1.432 * sz), V('shld' + L), 'Spine2')
        add(side + 'Arm', V('shld' + L), V('elbow' + L), side + 'Shoulder')
        add(side + 'ForeArm', V('elbow' + L), V('wrist' + L), side + 'Arm')
        add(side + 'Hand', V('wrist' + L), V('middle0' + L), side + 'ForeArm')
        pn = Vector((-sx * math.cos(math.radians(45)), 0, -math.sin(math.radians(45))))
        t0, t1 = V('thumb0' + L), V('thumb1' + L)
        add(side + 'HandThumb1', V('wrist' + L).lerp(t0, 0.35), t0, side + 'Hand', pn)
        add(side + 'HandThumb2', t0, t0.lerp(t1, 0.55), side + 'HandThumb1', pn)
        add(side + 'HandThumb3', t0.lerp(t1, 0.55), t1, side + 'HandThumb2', pn)
        for f, key in (('Index', 'index'), ('Middle', 'middle'), ('Ring', 'ring'), ('Pinky', 'pinky')):
            a, b = V(key + '0' + L), V(key + '1' + L)
            add(side + 'Hand' + f + '1', a, a.lerp(b, 0.45), side + 'Hand')
            add(side + 'Hand' + f + '2', a.lerp(b, 0.45), a.lerp(b, 0.75), side + 'Hand' + f + '1')
            add(side + 'Hand' + f + '3', a.lerp(b, 0.75), b, side + 'Hand' + f + '2')
        add(side + 'UpLeg', V('hipj' + L), V('knee' + L), 'Hips')
        add(side + 'Leg', V('knee' + L), V('ankle' + L), side + 'UpLeg')
        add(side + 'Foot', V('ankle' + L), V('ball' + L), side + 'Leg', UP)
        add(side + 'ToeBase', V('ball' + L), V('toe' + L), side + 'Foot', UP)
    return B

def build_armature(name, B):
    ad = bpy.data.armatures.new(name + '_Rig')
    ob = bpy.data.objects.new(name + '_Rig', ad)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for (nm, h, t, parent, roll) in B:
        b = ad.edit_bones.new(nm)
        b.head = h; b.tail = t
        b.align_roll(roll)
        if parent:
            b.parent = eb[parent]
            b.use_connect = (parent and (eb[parent].tail - b.head).length < 1e-5)
        eb[nm] = b
    bpy.ops.object.mode_set(mode='OBJECT')
    ad.display_type = 'STICK'
    return ob

def _weights_matrix(ob, names):
    nv = len(ob.data.vertices)
    W = np.zeros((nv, len(names)))
    gi = {g.index: names.index(g.name) for g in ob.vertex_groups if g.name in names}
    for v in ob.data.vertices:
        for g in v.groups:
            if g.group in gi:
                W[v.index, gi[g.group]] = g.weight
    return W

def _write_weights(ob, names, W):
    for g in list(ob.vertex_groups):
        ob.vertex_groups.remove(g)
    groups = [ob.vertex_groups.new(name=n) for n in names]
    nz = np.nonzero(W)
    for vi, bi in zip(*nz):
        groups[bi].add([int(vi)], float(W[vi, bi]), 'REPLACE')

def _limit4(W):
    if W.shape[1] > 4:
        idx = np.argsort(-W, axis=1)[:, 4:]
        np.put_along_axis(W, idx, 0.0, axis=1)
    s = W.sum(1, keepdims=True)
    return np.where(s > 0, W / np.maximum(s, 1e-9), W)

def seg_dist(P, a, b):
    d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1)
    return np.linalg.norm(P - (a + t[:, None] * d), axis=1)

def skin_body(body_ob, arm_ob, N, sz):
    """nhiệt tự động + sửa vai/hông. Trả số đỉnh phải vá."""
    deform_off = ('LeftEye', 'RightEye', 'Jaw')
    for nm in deform_off:
        arm_ob.data.bones[nm].use_deform = False
    bpy.ops.object.select_all(action='DESELECT')
    body_ob.select_set(True); arm_ob.select_set(True)
    bpy.context.view_layer.objects.active = arm_ob
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    for nm in deform_off:
        arm_ob.data.bones[nm].use_deform = True
    names = [b.name for b in arm_ob.data.bones]
    W = _weights_matrix(body_ob, names)
    nv = W.shape[0]
    P = np.zeros(nv * 3); body_ob.data.vertices.foreach_get('co', P); P = P.reshape(-1, 3)
    # đỉnh thiếu trọng số → xương biến dạng gần nhất
    bones = arm_ob.data.bones
    heads = np.array([b.head_local for b in bones]); tails = np.array([b.tail_local for b in bones])
    deform = np.array([b.name not in deform_off for b in bones])
    empty = W.sum(1) < 1e-4
    fixed = int(empty.sum())
    if fixed:
        D = np.stack([seg_dist(P[empty], heads[k], tails[k]) if deform[k] else np.full(fixed, 9.0) for k in range(len(bones))], 1)
        W[np.where(empty)[0], D.argmin(1)] = 1.0
    # làm mượt Laplace vùng vai/nách và hông/đáy chậu
    E = np.zeros(len(body_ob.data.edges) * 2, dtype=np.int64); body_ob.data.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
    reg = np.zeros(nv)
    for L in 'LR':
        sh = np.array(N['shld' + L][:3]); hj = np.array(N['hipj' + L][:3])
        reg = np.maximum(reg, 1 - np.clip(np.linalg.norm(P - sh, axis=1) / (0.12 * sz), 0, 1))
        reg = np.maximum(reg, 1 - np.clip(np.linalg.norm(P - hj, axis=1) / (0.14 * sz), 0, 1))
    crotch = np.array([0, 0, N['hipjL'][2] - 0.07 * sz])
    reg = np.maximum(reg, 1 - np.clip(np.linalg.norm(P - crotch, axis=1) / (0.10 * sz), 0, 1))
    reg = np.clip(reg * 1.6, 0, 1)
    for _ in range(6):
        acc = np.zeros_like(W); cnt = np.zeros(nv)
        np.add.at(acc, E[:, 0], W[E[:, 1]]); np.add.at(acc, E[:, 1], W[E[:, 0]])
        np.add.at(cnt, E[:, 0], 1); np.add.at(cnt, E[:, 1], 1)
        avg = acc / np.maximum(cnt, 1)[:, None]
        W = W + 0.5 * reg[:, None] * (avg - W)
    W = _limit4(W)
    _write_weights(body_ob, names, W)
    return fixed

def rigid_groups(ob, names, assign):
    """assign: hàm(i_vertex) → dict{tên xương: trọng số}. Tạo đủ nhóm theo thứ tự names."""
    for g in list(ob.vertex_groups):
        ob.vertex_groups.remove(g)
    groups = {n: ob.vertex_groups.new(name=n) for n in names}
    for v in ob.data.vertices:
        for n, w in assign(v.index).items():
            if w > 0:
                groups[n].add([v.index], w, 'REPLACE')
