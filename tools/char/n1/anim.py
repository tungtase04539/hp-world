# N1 — CHUYỂN ĐỘNG tự làm: mỗi clip là bảng KHOÁ (thời điểm → góc) nội suy Catmull-Rom (mượt, liên tục vận tốc) +
# độ trễ pha giữa hông → ngực → đầu/tay (quán tính). Chân dùng IK của Blender (đích = cổ chân tính theo điểm tựa
# gót/mũi bàn chân trượt đều về sau với tốc độ tham chiếu → bàn chân không trượt), rồi NƯỚNG thành keyframe
# quaternion từng xương mỗi khung (30 fps) vào action riêng + rãnh NLA (glTF xuất mỗi action = 1 clip).
# Quy ước góc (trục armature lúc nghỉ, bên TRÁI; bên phải tự soi gương trục (x, −y, −z)):
#   X+: xương chĩa xuống (đùi/cánh tay) đưa về SAU; xương chĩa lên (cột sống) cúi về TRƯỚC; bàn chân mũi XUỐNG.
#   Y+: cánh tay trái HẠ xuống (từ chữ A); thân nghiêng sang trái.   Z+: quay sang trái.
import math
import bpy
from mathutils import Vector, Quaternion, Matrix
from .common import keys, smoother, lerp, smoothstep, clamp

FPS = 30
X = Vector((1, 0, 0)); Y = Vector((0, 1, 0)); Z = Vector((0, 0, 1))
A45 = math.radians(45)
NE = Vector((math.cos(A45), 0, math.sin(A45)))          # trục bản lề khuỷu trái (lúc nghỉ chữ A)
DARM = Vector((math.cos(A45), 0, -math.sin(A45)))       # hướng cánh tay trái lúc nghỉ

def mirror(axis):
    return Vector((axis.x, -axis.y, -axis.z))

class Pose:
    def __init__(self):
        self.q = {}; self.loc = Vector((0, 0, 0)); self.ik = {}; self.ik_on = 1.0

    def rot(self, bone, axis, deg):
        if abs(deg) < 1e-6:
            return
        q = Quaternion(Vector(axis).normalized(), math.radians(deg))
        self.q[bone] = q @ self.q.get(bone, Quaternion())

    def side(self, L, bone, axis, deg):
        nm = ('Left' if L == 'L' else 'Right') + bone
        self.rot(nm, axis if L == 'L' else mirror(Vector(axis)), deg)

    def set_q(self, bone, q):
        self.q[bone] = q

def orient(d0, n0, d1, n1):
    d0 = d0.normalized(); n0 = (n0 - n0.dot(d0) * d0).normalized()
    d1 = d1.normalized(); n1 = (n1 - n1.dot(d1) * d1).normalized()
    M0 = Matrix((d0, n0, d0.cross(n0))).transposed()
    M1 = Matrix((d1, n1, d1.cross(n1))).transposed()
    return (M1 @ M0.transposed()).to_quaternion()

class Rig:
    def __init__(self, arm, N, sz):
        self.arm = arm; self.sz = sz; self.N = N
        self.rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}
        self.restq = {k: m.to_quaternion() for k, m in self.rest.items()}
        self.ankle = {L: Vector(N['ankle' + L][:3]) for L in 'LR'}
        self.ball = {L: Vector(N['ball' + L][:3]) for L in 'LR'}
        self.hipj = {L: Vector(N['hipj' + L][:3]) for L in 'LR'}
        self.knee = {L: Vector(N['knee' + L][:3]) for L in 'LR'}
        self.shin = (self.knee['L'] - self.ankle['L']).length
        self.order = [b.name for b in arm.data.bones]   # cha trước con
        self.tgt = {}; self.pole = {}

    def setup_ik(self):
        for L, side in (('L', 'Left'), ('R', 'Right')):
            t = bpy.data.objects.new('IKT_' + L, None); bpy.context.scene.collection.objects.link(t)
            p = bpy.data.objects.new('IKP_' + L, None); bpy.context.scene.collection.objects.link(p)
            t.rotation_mode = 'QUATERNION'
            self.tgt[L] = t; self.pole[L] = p
            pb = self.arm.pose.bones[side + 'Leg']
            c = pb.constraints.new('IK'); c.name = 'N1_IK'
            c.target = t; c.pole_target = p; c.chain_count = 2; c.use_stretch = False
            pf = self.arm.pose.bones[side + 'Foot']
            cr = pf.constraints.new('COPY_ROTATION'); cr.name = 'N1_FOOT'; cr.target = t
            cr.target_space = 'WORLD'; cr.owner_space = 'WORLD'
        # chọn pole_angle: thử 4 góc, lấy góc giữ đùi ít xoắn nhất so với tư thế nghỉ (gối chĩa trước)
        best = None
        for ang in (-90, 0, 90, 180):
            for L, side in (('L', 'Left'), ('R', 'Right')):
                self.arm.pose.bones[side + 'Leg'].constraints['N1_IK'].pole_angle = math.radians(ang)
            pose = Pose(); pose.loc = Vector((0, 0, -0.06 * self.sz))
            for L in 'LR':
                pose.ik[L] = (self.ankle[L].copy(), 0.0)
            self.apply(pose); bpy.context.view_layer.update()
            m = self.arm.pose.bones['LeftUpLeg'].matrix
            rx = self.rest['LeftUpLeg'].to_3x3().col[0]
            score = m.to_3x3().col[0].dot(rx)
            knee_y = self.arm.pose.bones['LeftLeg'].head.y
            if knee_y > self.knee['L'].y + 0.005:
                score -= 2
            if best is None or score > best[0]:
                best = (score, ang)
        for L, side in (('L', 'Left'), ('R', 'Right')):
            self.arm.pose.bones[side + 'Leg'].constraints['N1_IK'].pole_angle = math.radians(best[1])
        return best

    def apply(self, pose):
        for pb in self.arm.pose.bones:
            pb.rotation_mode = 'QUATERNION'
            q = pose.q.get(pb.name)
            if q is not None:
                R = self.restq[pb.name]
                pb.rotation_quaternion = R.inverted() @ q @ R
            else:
                pb.rotation_quaternion = Quaternion()
            pb.location = (0, 0, 0)
        R = self.restq['Hips']
        self.arm.pose.bones['Hips'].location = R.inverted() @ pose.loc
        for L, side in (('L', 'Left'), ('R', 'Right')):
            pb = self.arm.pose.bones[side + 'Leg']
            pf = self.arm.pose.bones[side + 'Foot']
            if self.tgt and L in pose.ik and pose.ik_on > 0:
                pos, pitch = pose.ik[L]
                self.tgt[L].location = pos
                self.tgt[L].rotation_quaternion = Quaternion(X, math.radians(-pitch)) @ self.restq[side + 'Foot']
                self.pole[L].location = self.hipj[L] + pose.loc + Vector((0.02 * (1 if L == 'L' else -1), -0.6, -0.35))
                pb.constraints['N1_IK'].influence = pose.ik_on
                pf.constraints['N1_FOOT'].influence = pose.ik_on
            elif self.tgt:
                pb.constraints['N1_IK'].influence = 0.0
                pf.constraints['N1_FOOT'].influence = 0.0

    # đặt bàn chân: điểm tựa (gót khi mũi hếch, mũi bàn chân khi gót nhấc) cố định trên mặt "lift"
    def foot(self, L, offy, lift, pitch, x=None):
        A0 = self.ankle[L]; sz = self.sz
        xx = A0.x if x is None else x
        base = Vector((xx, A0.y + offy, A0.z + lift))
        if pitch > 0:
            piv = Vector((xx, A0.y + 0.030 * sz + offy, lift))
        else:
            piv = Vector((xx, self.ball[L].y + offy, lift))
        Rm = Matrix.Rotation(math.radians(-pitch), 3, 'X')
        return (piv + Rm @ (base - piv), pitch)

    def capture(self, fn, nframes):
        out = []
        for f in range(nframes + 1):
            self.apply(fn(f / FPS)); bpy.context.view_layer.update()
            out.append({pb.name: pb.matrix.copy() for pb in self.arm.pose.bones})
        return out

    def basis_from(self, mats):
        res = {}
        for name in self.order:
            b = self.arm.data.bones[name]
            if b.parent:
                rel = self.rest[b.parent.name].inverted() @ self.rest[name]
                res[name] = rel.inverted() @ (mats[b.parent.name].inverted() @ mats[name])
            else:
                res[name] = self.rest[name].inverted() @ mats[name]
        return res

    def clear_ik(self):
        for pb in self.arm.pose.bones:
            for c in list(pb.constraints):
                pb.constraints.remove(c)
        for d in (self.tgt, self.pole):
            for o in d.values():
                bpy.data.objects.remove(o)
        self.tgt = {}; self.pole = {}

    def bake(self, name, frames, loop):
        arm = self.arm
        arm.animation_data_create()
        ad = arm.animation_data
        ad.action = None
        prev = {}
        for f, mats in enumerate(frames):
            basis = self.basis_from(mats)
            for nm in self.order:
                pb = arm.pose.bones[nm]
                loc, q, _ = basis[nm].decompose()
                if nm in prev and prev[nm].dot(q) < 0:
                    q = Quaternion((-q.w, -q.x, -q.y, -q.z))
                prev[nm] = q
                pb.rotation_quaternion = q
                pb.keyframe_insert('rotation_quaternion', frame=f, group=nm)
                if nm == 'Hips':
                    pb.location = loc
                    pb.keyframe_insert('location', frame=f, group=nm)
        act = ad.action
        act.name = name
        act.use_fake_user = True
        act.use_frame_range = True
        act.frame_start = 0; act.frame_end = len(frames) - 1
        act.use_cyclic = bool(loop)
        tr = ad.nla_tracks.new(); tr.name = name
        tr.strips.new(name, 0, act)
        tr.mute = True
        ad.action = None
        return act

# ---------------------------------------------------------------- thư viện tư thế
def arms_common(P, L, lower, swing, flex, curl=18, thumb=10, wrist=0.0):
    P.side(L, 'Arm', Y, lower)
    P.side(L, 'Arm', X, swing)
    P.side(L, 'ForeArm', NE, -flex)
    if wrist:
        P.side(L, 'Hand', Y, wrist)
    for f in ('Index', 'Middle', 'Ring', 'Pinky'):
        k = {'Index': 0.85, 'Middle': 1.0, 'Ring': 1.08, 'Pinky': 1.15}[f]
        for j, kk in ((1, 0.8), (2, 1.0), (3, 0.8)):
            P.side(L, 'Hand' + f + str(j), Y, curl * k * kk)
    for j in (1, 2, 3):
        P.side(L, 'HandThumb' + str(j), DARM, thumb * (0.6 if j == 1 else 1.0))

def clip_idle(R):
    sz = R.sz
    def fn(t):
        P = Pose(); w = 2 * math.pi * t / 4.0
        b = math.sin(w); s = math.sin(w + 0.9)
        P.loc = Vector((0.010 * sz * s, 0, -0.012 * sz + 0.002 * sz * b))
        P.rot('Hips', Y, -1.2 * s)
        P.rot('Spine', Y, 0.8 * s)
        P.rot('Spine', X, -0.5 * b); P.rot('Spine2', X, -1.2 * b)
        P.rot('Spine1', Y, 0.5 * s)
        P.rot('Neck', X, 1.5); P.rot('Head', Z, 3.0 * math.sin(w + 2.0)); P.rot('Head', X, 1.0 * math.sin(2 * w))
        for L in 'LR':
            P.side(L, 'Shoulder', Y, -1.0 * b)
            arms_common(P, L, 38 + 0.8 * b, 2 + 1.0 * math.sin(w + (0.3 if L == 'L' else 1.1)), 13 + 1.0 * b, curl=20)
            P.ik[L] = R.foot(L, 0.0, 0.0, 0.0, x=(0.104 if L == 'L' else -0.104) * sz)
        return P
    return fn, 120, True

def clip_walk(R, T=1.0, stance=0.62):
    sz = R.sz; speed = 1.4 * sz
    trav = speed * T * stance
    y0 = -0.36 * sz
    def fn(t):
        p = (t / T) % 1.0
        P = Pose()
        for L, ph in (('L', p), ('R', (p + 0.5) % 1.0)):
            x = (0.090 if L == 'L' else -0.090) * sz
            if ph < stance:
                u = ph / stance
                offy = y0 + speed * T * ph
                pitch = keys(u, [(0, 16), (0.14, 0), (0.55, 0), (0.80, -12), (1.0, -34)])
                lift = 0.0
            else:
                u = (ph - stance) / (1 - stance)
                offy = lerp(y0 + trav, y0, smoother(u))
                lift = 0.075 * sz * math.sin(math.pi * u ** 0.8)
                pitch = keys(u, [(0, -34), (0.25, -22), (0.55, 0), (0.82, 14), (1.0, 16)])
            P.ik[L] = R.foot(L, offy, lift, pitch, x=x)
        c1 = math.cos(2 * math.pi * p)
        P.loc = Vector((0.016 * sz * math.sin(2 * math.pi * p), 0, -0.030 * sz + 0.016 * sz * math.cos(4 * math.pi * (p - 0.30))))
        P.rot('Hips', Y, -2.0 * math.sin(2 * math.pi * p))
        P.rot('Hips', X, 3)
        P.rot('Hips', Z, -5 * c1)
        P.rot('Spine', X, 2); P.rot('Spine', Y, 1.6 * math.sin(2 * math.pi * p))
        P.rot('Spine1', Z, 3.0 * math.cos(2 * math.pi * (p - 0.04)))
        P.rot('Spine2', Z, 3.0 * math.cos(2 * math.pi * (p - 0.07)))
        P.rot('Neck', Z, -1.0 * math.cos(2 * math.pi * (p - 0.09)))
        P.rot('Head', X, -2 + 1.0 * math.cos(4 * math.pi * (p - 0.35)))
        for L, a in (('L', p), ('R', (p + 0.5) % 1.0)):
            ca = math.cos(2 * math.pi * (a - 0.54))
            swing = 2 - 14 * ca
            flex = 16 + 14 * (0.5 + 0.5 * math.cos(2 * math.pi * (a - 0.58)))
            P.side(L, 'Shoulder', Z, 2.0 * ca)
            arms_common(P, L, 37, swing, flex, curl=22)
        return P
    return fn, int(round(T * FPS)), True

def clip_run(R, T=0.6, stance=0.33):
    sz = R.sz; speed = 4.0 * sz
    trav = speed * T * stance
    y0 = -0.28 * sz
    def fn(t):
        p = (t / T) % 1.0
        P = Pose()
        for L, ph in (('L', p), ('R', (p + 0.5) % 1.0)):
            x = (0.080 if L == 'L' else -0.080) * sz
            if ph < stance:
                u = ph / stance
                offy = y0 + speed * T * ph
                pitch = keys(u, [(0, 8), (0.18, 0), (0.50, 0), (0.78, -18), (1.0, -42)])
                lift = 0.0
            else:
                u = (ph - stance) / (1 - stance)
                offy = keys(u, [(0, y0 + trav), (0.25, 0.40 * sz), (0.5, 0.05 * sz), (0.75, -0.30 * sz), (1.0, y0)])
                lift = keys(u, [(0, 0.0), (0.22, 0.26 * sz), (0.48, 0.34 * sz), (0.75, 0.15 * sz), (1.0, 0.0)])
                pitch = keys(u, [(0, -42), (0.30, -48), (0.58, -12), (0.82, 12), (1.0, 8)])
            P.ik[L] = R.foot(L, offy, lift, pitch, x=x)
        c1 = math.cos(2 * math.pi * p)
        P.loc = Vector((0.010 * sz * math.sin(2 * math.pi * p), 0, -0.045 * sz - 0.030 * sz * math.cos(4 * math.pi * (p - 0.165))))
        P.rot('Hips', X, 9); P.rot('Hips', Z, -9 * c1); P.rot('Hips', Y, -2.5 * math.sin(2 * math.pi * p))
        P.rot('Spine', X, 3); P.rot('Spine1', X, 2)
        P.rot('Spine1', Z, 4.0 * math.cos(2 * math.pi * (p - 0.04)))
        P.rot('Spine2', Z, 4.0 * math.cos(2 * math.pi * (p - 0.07)))
        P.rot('Neck', Z, -1.5 * math.cos(2 * math.pi * (p - 0.09)))
        P.rot('Head', X, -9 + 1.5 * math.cos(4 * math.pi * (p - 0.30)))
        for L, a in (('L', p), ('R', (p + 0.5) % 1.0)):
            ca = math.cos(2 * math.pi * (a - 0.53))
            P.side(L, 'Shoulder', Z, 4.0 * ca)
            arms_common(P, L, 30, -4 - 34 * ca, 86 + 14 * math.cos(2 * math.pi * (a - 0.56)), curl=62, thumb=30)
        return P
    return fn, int(round(T * FPS)), True

def clip_jump_start(R):
    sz = R.sz
    def fn(t):
        P = Pose()
        P.loc = Vector((0, 0, keys(t, [(0, -0.012), (0.10, -0.05), (0.22, -0.17), (0.32, -0.02), (0.40, 0.03)]) * sz))
        P.rot('Hips', X, keys(t, [(0, 0), (0.22, 20), (0.33, 4), (0.40, 0)]))
        P.rot('Spine', X, keys(t, [(0, 0), (0.22, 10), (0.33, -5), (0.40, -3)]))
        P.rot('Spine1', X, keys(t, [(0, 0), (0.24, 6), (0.35, -3), (0.40, -2)]))
        P.rot('Head', X, keys(t, [(0, 0), (0.22, -16), (0.33, 2), (0.40, 0)]))
        for L in 'LR':
            arms_common(P, L, keys(t, [(0, 38), (0.22, 30), (0.33, 12), (0.40, 2)]),
                        keys(t, [(0, 2), (0.22, 45), (0.33, -90), (0.40, -120)]),
                        keys(t, [(0, 13), (0.22, 20), (0.33, 25), (0.40, 22)]), curl=25)
            pitch = keys(t, [(0, 0), (0.24, 0), (0.33, -28), (0.40, -40)])
            lift = keys(t, [(0, 0), (0.33, 0), (0.40, 0.04 * sz)])
            P.ik[L] = R.foot(L, 0.0, lift, pitch, x=(0.104 if L == 'L' else -0.104) * sz)
        return P
    return fn, 12, False

def clip_jump_loop(R, T=0.6):
    sz = R.sz
    def fn(t):
        P = Pose(); w = 2 * math.pi * t / T
        P.loc = Vector((0, 0, 0.03 * sz + 0.005 * sz * math.sin(w)))
        P.rot('Hips', X, 3 + 1.5 * math.sin(w)); P.rot('Spine', X, -3)
        P.rot('Head', X, 2 * math.sin(w + 0.6))
        for L in 'LR':
            k = 1 if L == 'L' else -1
            arms_common(P, L, 2 + 3 * math.sin(w + 0.4), -120 + 5 * math.sin(w + 0.4), 22 + 4 * math.sin(w + 0.8), curl=25)
            lift = (0.21 + 0.04 * k) * sz + 0.015 * sz * math.sin(w + k)
            P.ik[L] = R.foot(L, 0.06 * sz, lift, -25 + 4 * math.sin(w + k), x=(0.104 if L == 'L' else -0.104) * sz)
        return P
    return fn, int(round(T * FPS)), True

def clip_jump_land(R):
    sz = R.sz
    def fn(t):
        P = Pose()
        P.loc = Vector((0, 0, keys(t, [(0, 0.0), (0.10, -0.17), (0.24, -0.07), (0.36, -0.025), (0.5, -0.012)]) * sz))
        P.rot('Hips', X, keys(t, [(0, 3), (0.10, 22), (0.24, 8), (0.36, 2), (0.5, 0)]))
        P.rot('Spine', X, keys(t, [(0, 0), (0.12, 12), (0.26, 2), (0.38, -1), (0.5, 0)]))
        P.rot('Spine1', X, keys(t, [(0, 0), (0.14, 6), (0.28, 0), (0.5, 0)]))
        P.rot('Head', X, keys(t, [(0, 0), (0.10, -14), (0.25, -3), (0.5, 0)]))
        for L in 'LR':
            arms_common(P, L, keys(t, [(0, 4), (0.10, 22), (0.24, 34), (0.5, 38)]),
                        keys(t, [(0, -110), (0.10, -40), (0.24, -5), (0.36, 4), (0.5, 2)]),
                        keys(t, [(0, 24), (0.10, 30), (0.30, 16), (0.5, 13)]), curl=22)
            P.ik[L] = R.foot(L, 0.0, 0.0, keys(t, [(0, -10), (0.06, 0), (0.5, 0)]), x=(0.104 if L == 'L' else -0.104) * sz)
        return P
    return fn, 15, False

def clip_sit(R):
    sz = R.sz
    dz = (R.ankle['L'].z + R.shin) - R.hipj['L'].z
    def fn(t):
        P = Pose(); w = 2 * math.pi * t / 4.0; b = math.sin(w)
        P.ik_on = 0.0
        P.loc = Vector((0, 0.0, dz))
        P.rot('Hips', X, -6)
        P.rot('Spine', X, 6 - 0.5 * b); P.rot('Spine1', X, 4); P.rot('Spine2', X, -1.0 * b)
        P.rot('Neck', X, 3); P.rot('Head', X, -2); P.rot('Head', Z, 4 * math.sin(w + 1.5))
        for L in 'LR':
            P.side(L, 'UpLeg', X, -86); P.side(L, 'UpLeg', Z, 5)
            P.side(L, 'Leg', X, 84)
            P.side(L, 'Foot', X, 2)
            P.side(L, 'Shoulder', Y, -0.8 * b)
            arms_common(P, L, 34, -24, 40, curl=26, thumb=12, wrist=-10)
        return P
    return fn, 120, True

def clip_wave(R, T=2.0):
    sz = R.sz
    d0 = Vector((-math.cos(A45), 0, -math.sin(A45)))
    n0 = mirror(NE)
    idle_fn = clip_idle(R)[0]
    def fn(t):
        P = idle_fn(t * 2.0)
        w = 2 * math.pi * t / T
        P.q.pop('RightArm', None); P.q.pop('RightForeArm', None); P.q.pop('RightHand', None)
        for f in ('Index', 'Middle', 'Ring', 'Pinky', 'Thumb'):
            for j in (1, 2, 3):
                P.q.pop('RightHand' + f + str(j), None)
        sw = math.sin(3 * w - 0.5)
        d1 = Vector((-0.62 + 0.03 * sw, -0.28, 0.73)).normalized()
        n1 = d1.cross(Z).normalized()
        P.set_q('RightArm', orient(d0, n0, d1, n1))
        P.rot('RightForeArm', n0, 70 + 22 * math.sin(3 * w))
        P.rot('RightHand', DARM, 0.0)
        P.rot('RightHand', mirror(Y), -8 + 10 * math.sin(3 * w - 0.9))
        for f in ('Index', 'Middle', 'Ring', 'Pinky'):
            for j in (1, 2, 3):
                P.rot('RightHand' + f + str(j), mirror(Y), 4)
        P.rot('Spine1', Y, 2.0); P.rot('Head', Y, -3.0)
        return P
    return fn, int(round(T * FPS)), True

CLIPS = [('Idle', clip_idle), ('Walk', clip_walk), ('Run', clip_run), ('Jump_Start', clip_jump_start),
         ('Jump_Loop', clip_jump_loop), ('Jump_Land', clip_jump_land), ('Sit', clip_sit), ('Wave', clip_wave)]

# tư thế khó chỉ để kiểm biến dạng (không xuất)
def test_poses(R):
    sz = R.sz
    out = {}
    P = Pose()
    for L in 'LR':
        P.side(L, 'Arm', Y, -100); P.side(L, 'ForeArm', NE, -8); P.side(L, 'Shoulder', Y, -12)
        P.ik[L] = R.foot(L, 0.0, 0.0, 0.0, x=(0.104 if L == 'L' else -0.104) * sz)
    out['arms_up'] = P
    P = Pose(); P.loc = Vector((0, 0.06 * sz, -0.42 * sz))
    P.rot('Hips', X, 38); P.rot('Spine', X, 10); P.rot('Spine1', X, 6); P.rot('Head', X, -40)
    for L in 'LR':
        arms_common(P, L, 22, -80, 20)
        P.ik[L] = R.foot(L, 0.0, 0.0, 0.0, x=(0.13 if L == 'L' else -0.13) * sz)
    out['squat'] = P
    P = Pose(); P.loc = Vector((0, 0.07 * sz, -0.02 * sz))
    P.rot('Hips', X, 55); P.rot('Spine', X, 14); P.rot('Spine1', X, 10); P.rot('Spine2', X, 6); P.rot('Head', X, -25)
    for L in 'LR':
        arms_common(P, L, 34, -80, 10)
        P.ik[L] = R.foot(L, 0.0, 0.0, 0.0, x=(0.104 if L == 'L' else -0.104) * sz)
    out['bend'] = P
    out['sit'] = clip_sit(R)[0](0.0)
    return out
