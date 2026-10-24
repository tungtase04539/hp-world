# N1 — dựng 1 nhân vật mẫu (thân + đầu + tóc 2 kiểu + 55 xương + 8 clip) bằng script, xuất .glb, tuỳ chọn render ảnh duyệt.
# Chạy:  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup \
#          --python tools/char/build_char.py -- --sex m|f --out <thư mục> [--render 1] [--blend 1]
# Render Eevee dùng GPU → bọc bằng tools/qa/gpulock.mjs (xem README.md).
# 100 % tự dựng: không nạp mô hình/texture/chuyển động ngoài; texture duy nhất (vân tóc) sinh bằng numpy.
import sys, os, math, json, struct, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from n1.params import sex_params, head_params, skin_graph
from n1.body import build_body, _normals
from n1.head import build_head, build_eye, build_ear, build_brows_lashes
from n1.hair import build_hair, hair_texture
from n1.rig import bone_defs, build_armature, skin_body, rigid_groups
from n1 import anim as AN
from n1 import render as RD

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d=None):
    return argv[argv.index('--' + k) + 1] if '--' + k in argv else d
SEX = arg('sex', 'm'); OUT = arg('out', os.path.join(os.getcwd(), 'out')); DO_RENDER = arg('render', '0') == '1'
os.makedirs(OUT, exist_ok=True)
T0 = time.time()
LOG = {}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = 30   # clip khoá theo 30 fps (mặc định cảnh 24 → clip dài sai 25 %)
P = sex_params(SEX); HP = head_params(SEX); sz = P['sz']
HP['iris'] = P['iris']
HAIRS = {'m': ('m_crop', 'm_swept'), 'f': ('f_long', 'f_bob')}[SEX]

# ---------------------------------------------------------------- vật liệu
def _mix(nt, a_link, b_color):
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'
    mx.inputs[0].default_value = 1.0
    nt.links.new(a_link, mx.inputs[6]); mx.inputs[7].default_value = (*b_color, 1)
    return mx.outputs[2]

def make_mat(name, rough, color=None, vcol=False, image=None, sss=0.0, double=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; pr = nt.nodes['Principled BSDF']
    pr.inputs['Roughness'].default_value = rough
    src = None
    if vcol:
        vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; src = vc.outputs['Color']
    if image is not None:
        tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = image; src = tx.outputs['Color']
    if src is not None and color is not None:
        nt.links.new(_mix(nt, src, color), pr.inputs['Base Color'])
    elif src is not None:
        nt.links.new(src, pr.inputs['Base Color'])
    elif color is not None:
        pr.inputs['Base Color'].default_value = (*color, 1)
    if sss:
        pr.inputs['Subsurface Weight'].default_value = sss
        pr.inputs['Subsurface Radius'].default_value = (1.0, 0.35, 0.2)
        pr.inputs['Subsurface Scale'].default_value = 0.006
    m.use_backface_culling = not double
    m['n1'] = dict(rough=rough, color=list(color) if color else [1, 1, 1], double=double)
    return m

hair_img = hair_texture(os.path.join(OUT, 'hair_strands.png'))
M_SKIN = make_mat('N1_Skin', 0.52, P['skin'], vcol=True, sss=0.10)
M_CLOTH = make_mat('N1_Cloth', 0.88, None, vcol=True)
M_EYE = make_mat('N1_Eye', 0.07, None, vcol=True)
M_BROW = make_mat('N1_Brow', 0.70, P['hair'], double=True)
M_HAIR = make_mat('N1_Hair', 0.58, P['hair'], image=hair_img, double=True)
SLOTS = [M_SKIN, M_CLOTH, M_EYE, M_BROW]

def make_mesh(name, parts, mats):
    """parts: [dict(verts, faces, cols|None, uvs|None (theo đỉnh), mat, w: dict | list[dict])] → (mesh, trọng số theo đỉnh)."""
    V, F, C, U, MI, W = [], [], [], [], [], []
    for p in parts:
        base = len(V)
        n = len(p['verts'])
        faces = p['faces']
        # hướng mặt: 'out' = ra xa tâm phần (đầu/mắt/tai/tóc), vector = quay về phía đó (dải lông mày/mi)
        o = p.get('orient', 'out')
        pv = np.array(p['verts'], float)
        f3 = np.array([f[:3] for f in faces])
        nrm = np.cross(pv[f3[:, 1]] - pv[f3[:, 0]], pv[f3[:, 2]] - pv[f3[:, 0]])
        ctr = pv[f3].mean(1)
        ref = (ctr - (np.array(p['center']) if 'center' in p else pv.mean(0))) if isinstance(o, str) else np.array(o)[None]
        if (nrm * ref).sum() < 0:
            faces = [tuple(reversed(f)) for f in faces]
        V += [tuple(v) for v in p['verts']]
        F += [tuple(base + i for i in f) for f in faces]
        MI += [p['mat']] * len(p['faces'])
        C += list(p['cols']) if p.get('cols') else [(1, 1, 1)] * n
        U += list(p['uvs']) if p.get('uvs') else [(0.98, 0.98)] * n
        w = p['w']
        W += list(w) if isinstance(w, list) else [w] * n
    me = bpy.data.meshes.new(name)
    me.from_pydata(V, [], F); me.update()
    me.polygons.foreach_set('material_index', np.array(MI, dtype=np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(len(F), dtype=bool))
    for m in mats:
        me.materials.append(m)
    uvl = me.uv_layers.new(name='UVMap')
    attr = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    lc = np.zeros((len(me.loops), 4)); luv = np.zeros((len(me.loops), 2))
    for poly in me.polygons:
        li = list(poly.loop_indices)
        vs = [me.loops[l].vertex_index for l in li]
        us = [list(U[v]) for v in vs]
        if max(u[0] for u in us) - min(u[0] for u in us) > 0.5:      # nối mép UV quanh đầu
            for u in us:
                if u[0] < 0.5:
                    u[0] += 1.0
        for l, v, u in zip(li, vs, us):
            lc[l] = (*C[v], 1.0); luv[l] = u
    attr.data.foreach_set('color', lc.ravel())
    uvl.data.foreach_set('uv', luv.ravel())
    me.color_attributes.active_color = attr
    return me, W

# ---------------------------------------------------------------- 1. thân
body_me, BI = build_body(P, P)
for m in SLOTS:
    body_me.materials.append(m)
body = bpy.data.objects.new(P['name'], body_me)
bpy.context.scene.collection.objects.link(body)
bpy.context.view_layer.objects.active = body
body.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004)
bpy.ops.object.mode_set(mode='OBJECT')
nv_body = len(body_me.vertices)
V_body = np.zeros(nv_body * 3); body_me.vertices.foreach_get('co', V_body); V_body = V_body.reshape(-1, 3)
N_body = _normals(body_me)

# ---------------------------------------------------------------- 2. đầu, mắt, tai
origin = Vector(HP['origin'])
H = build_head(HP)
head_world = [tuple(Vector(v) + origin) for v in H['verts']]
eyes = [build_eye(HP, 1), build_eye(HP, -1)]
eye_centers = [tuple(Vector(e['center']) + origin) for e in eyes]
N_, E_ = skin_graph(SEX)
B = bone_defs(N_, HP, origin, eye_centers, sz)
arm = build_armature(P['name'], B)
bone_names = [b[0] for b in B]
LOG['bones'] = len(bone_names)
LOG['heat_fixed'] = skin_body(body, arm, N_, sz)

parts = [dict(verts=head_world, faces=H['faces'], cols=H['cols'], uvs=H['uvs'], mat=0, center=tuple(origin),
              w=[{'Head': 1 - j, 'Jaw': j} for j in H['jaw']])]
for sx in (1, -1):
    e = build_ear(HP, sx)
    parts.append(dict(verts=[tuple(Vector(v) + origin) for v in e['verts']], faces=e['faces'], mat=0, w={'Head': 1.0}))
for e, nm in zip(eyes, ('LeftEye', 'RightEye')):
    parts.append(dict(verts=[tuple(Vector(v) + origin) for v in e['verts']], faces=e['faces'], cols=e['cols'], mat=2,
                      w={nm: 1.0}))
bvh_head = BVHTree.FromPolygons([tuple(Vector(v)) for v in H['verts']], H['faces'])
for vs, fs in build_brows_lashes(HP, bvh_head, SEX):
    n = len(vs)
    parts.append(dict(verts=[tuple(v + origin) for v in vs], faces=fs, mat=3, w={'Head': 1.0}, orient=(0, -1, 0.3),
                      uvs=[(0.1 + 0.8 * (i % (n // 2 if n > 1 else 1)) / max(1, n // 2), 0.5) for i in range(n)]))
hp_me, hp_w = make_mesh('N1_HeadParts', parts, SLOTS)
hp_ob = bpy.data.objects.new('N1_HeadParts', hp_me); bpy.context.scene.collection.objects.link(hp_ob)
rigid_groups(hp_ob, bone_names, lambda i: hp_w[i])
bpy.ops.object.select_all(action='DESELECT')
hp_ob.select_set(True); body.select_set(True); bpy.context.view_layer.objects.active = body
bpy.ops.object.join()

# ---------------------------------------------------------------- 3. vóc dáng: shape key Gay / DayDan
def shape_disp(kind):
    reg = BI['region_v']; V = V_body; z = V[:, 2] / sz
    d = np.zeros(nv_body)
    fem = SEX == 'f'
    g = lambda c, s: np.exp(-(((V - np.array(c) * sz) / (np.array(s) * sz)) ** 2).sum(1))
    tor = reg == 'torso'
    d += tor * 0.014
    d += (0.026 if fem else 0.040) * g((0, -0.11, 1.08), (0.13, 0.09, 0.13))
    d += (0.024 if fem else 0.014) * (g((0.10, 0.06, 0.90), (0.09, 0.10, 0.10)) + g((-0.10, 0.06, 0.90), (0.09, 0.10, 0.10)))
    d += (reg == 'neck') * 0.008
    d += (reg == 'uarm') * (0.012 if fem else 0.010)
    d += (reg == 'farm') * 0.005
    d += (reg == 'leg') * np.where(z > 0.52, 0.022 if fem else 0.019, 0.008)
    d += (reg == 'hand') * 0.0015
    d *= ~np.isin(reg, ['foot'])
    d *= np.clip((z - 0.10) / 0.06, 0, 1)
    if kind == 'slim':
        belly = (0.010 if fem else 0.016) * g((0, -0.11, 1.08), (0.13, 0.09, 0.13))
        d = -(0.55 * (d - (0.026 if fem else 0.040) * g((0, -0.11, 1.08), (0.13, 0.09, 0.13))) + belly)
    return d

body.shape_key_add(name='Basis', from_mix=False)
for nm, kind in (('Gay', 'slim'), ('DayDan', 'heavy')):
    k = body.shape_key_add(name=nm, from_mix=False)
    co = np.zeros(len(body.data.vertices) * 3); k.data.foreach_get('co', co); co = co.reshape(-1, 3)
    co[:nv_body] += N_body * shape_disp(kind)[:, None]
    k.data.foreach_set('co', co.ravel())
body.data.shape_keys.use_relative = True

# ---------------------------------------------------------------- 4. tóc
me = body.data
Vall = [tuple(v.co) for v in me.vertices]
bvh = BVHTree.FromPolygons(Vall, [tuple(p.vertices) for p in me.polygons])
hair_obs = []
for k, style in enumerate(HAIRS):
    hd = build_hair(HP, origin, style, bvh)
    w = []
    for i, wh in enumerate(hd['w_hang']):
        if style == 'f_long' and wh > 0:
            f = AN.smoothstep(0.15, 1.0, wh)
            w.append({'Head': 1 - 0.75 * f, 'Neck': 0.45 * f, 'Spine2': 0.30 * f})
        else:
            w.append({'Head': 1.0})
    hme, hw = make_mesh('N1_Hair_' + 'AB'[k], [dict(verts=hd['verts'], faces=hd['faces'], uvs=hd['uv'], mat=0, w=w, center=tuple(origin + Vector((0, 0.005, -0.01))))], [M_HAIR])
    hme.color_attributes.remove(hme.color_attributes['Col'])
    hob = bpy.data.objects.new('N1_Hair_' + 'AB'[k], hme); bpy.context.scene.collection.objects.link(hob)
    rigid_groups(hob, bone_names, lambda i: hw[i])
    so = hob.modifiers.new('solid', 'SOLIDIFY'); so.thickness = 0.0035 if SEX == 'm' else 0.0045
    so.offset = -1; so.use_rim = True; so.use_even_offset = False
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = hob; hob.select_set(True)
    bpy.ops.object.modifier_apply(modifier='solid')
    hob.parent = arm
    am = hob.modifiers.new('arm', 'ARMATURE'); am.object = arm
    hob['n1_style'] = style
    hair_obs.append(hob)

# ---------------------------------------------------------------- 5. chuyển động
R = AN.Rig(arm, N_, sz)
LOG['pole_angle'] = R.setup_ik()[1]
captured = {}
for name, maker in AN.CLIPS:
    fn, nfr, loop = maker(R)
    captured[name] = (R.capture(fn, nfr), loop)

# ---------------------------------------------------------------- 6. ảnh duyệt (trong lúc IK còn bật: đặt tư thế trực tiếp)
def tri_count(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    m = ob.evaluated_get(dg).to_mesh()
    t = sum(len(p.vertices) - 2 for p in m.polygons)
    ob.evaluated_get(dg).to_mesh_clear()
    return t
LOG['tris'] = {ob.name: tri_count(ob) for ob in [body] + hair_obs}
LOG['tris_per_material_body'] = {}
for p in body.data.polygons:
    mn = SLOTS[p.material_index].name
    LOG['tris_per_material_body'][mn] = LOG['tris_per_material_body'].get(mn, 0) + len(p.vertices) - 2
zs = [v.co.z for v in body.data.vertices]
LOG['height_body_m'] = round(max(zs), 4)
LOG['height_with_hair_m'] = {h.name: round(max(v.co.z for v in h.data.vertices), 4) for h in hair_obs}

if DO_RENDER:
    rd = os.path.join(OUT, 'render'); os.makedirs(rd, exist_ok=True)
    cam = RD.setup()
    tgt = (0, 0, 0.90 * sz)
    def pose_idle(t=0.0):
        R.apply(AN.clip_idle(R)[0](t)); bpy.context.view_layer.update()
    def show_hair(k):
        for i, h in enumerate(hair_obs):
            h.hide_render = i != k
    pre = os.path.join(rd, SEX + '_')
    show_hair(0); pose_idle(0.6)
    d = 6.2
    views = dict(front=(0, -d, 1.0), q34=(d * 0.707, -d * 0.707, 1.0), side=(d, 0, 1.0), back=(0, d, 1.0))
    for nm, pos in views.items():
        RD.shoot(pre + nm + '.png', pos, tgt, 70, (720, 1080))
    show_hair(1)
    for nm in ('front', 'q34'):
        RD.shoot(pre + nm + '_B.png', views[nm], tgt, 70, (720, 1080))
    fo = Vector((0, 0, origin.z - 0.012))
    show_hair(0)
    RD.shoot(pre + 'face_front.png', (0, -1.15, fo.z + 0.01), fo, 85, (800, 800))
    RD.shoot(pre + 'face_q34.png', (0.80, -0.82, fo.z + 0.03), fo, 85, (800, 800))
    show_hair(1)
    RD.shoot(pre + 'face_q34_B.png', (0.80, -0.82, fo.z + 0.03), fo, 85, (800, 800))
    RD.shoot(pre + 'face_side_B.png', (1.15, 0.0, fo.z + 0.01), fo, 85, (800, 800))
    show_hair(0)
    for nm, pz in AN.test_poses(R).items():
        RD.seat(nm == 'sit', sz)
        R.apply(pz); bpy.context.view_layer.update()
        RD.shoot(pre + 'pose_' + nm + '.png', (d * 0.62, -d * 0.78, 1.0), (0, 0, 0.75 * sz), 70, (720, 1080))
    RD.seat(False, sz)
    for clip in ('Walk', 'Run'):
        fn, nfr, _ = dict(AN.CLIPS)[clip](R)
        for k in range(8):
            R.apply(fn(k / 8 * nfr / AN.FPS)); bpy.context.view_layer.update()
            RD.shoot(pre + 'strip_%s_%d.png' % (clip.lower(), k), (d, -0.4, 1.0), tgt, 70, (360, 600))
    pose_idle(0.0)

# ---------------------------------------------------------------- 7. nướng keyframe + xuất glTF
R.clear_ik()
for name, (frames, loop) in captured.items():
    R.bake(name, frames, loop)
for pb in arm.pose.bones:
    pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
# vật liệu xuất: màu gốc nối thẳng (hệ số màu da/tóc ghi vào JSON sau)
for m in (M_SKIN, M_HAIR):
    nt = m.node_tree; pr = nt.nodes['Principled BSDF']
    src = [n for n in nt.nodes if n.bl_idname in ('ShaderNodeVertexColor', 'ShaderNodeTexImage')][0]
    nt.links.new(src.outputs['Color'], pr.inputs['Base Color'])
    pr.inputs['Subsurface Weight'].default_value = 0.0
glb = os.path.join(OUT, P['name'] + '.glb')
bpy.ops.object.select_all(action='DESELECT')
for o in [arm, body] + hair_obs:
    o.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_animation_mode='ACTIONS',
                          export_vertex_color='ACTIVE', export_morph=True, export_morph_normal=True, export_skins=True,
                          export_yup=True, export_apply=False, export_force_sampling=True, export_frame_step=1,
                          export_optimize_animation_size=False, export_image_format='AUTO', export_materials='EXPORT')

def patch_glb(path):
    b = open(path, 'rb').read()
    jl = struct.unpack_from('<I', b, 12)[0]
    J = json.loads(b[20:20 + jl].decode('utf8'))
    rest = b[20 + jl:]
    for m in J.get('materials', []):
        src = {'N1_Skin': M_SKIN, 'N1_Cloth': M_CLOTH, 'N1_Eye': M_EYE, 'N1_Brow': M_BROW, 'N1_Hair': M_HAIR}.get(m['name'])
        if not src:
            continue
        meta = src['n1']
        pbr = m.setdefault('pbrMetallicRoughness', {})
        pbr['baseColorFactor'] = [*[float(c) for c in meta['color']], 1.0]
        pbr['metallicFactor'] = 0.0; pbr['roughnessFactor'] = float(meta['rough'])
        if meta['double']:
            m['doubleSided'] = True
    J.setdefault('asset', {})['extras'] = dict(n1=dict(sex=SEX, height=P['height'], hairs=[h.name for h in hair_obs],
        clips=dict(Walk=dict(speed=round(1.4 * sz, 3)), Run=dict(speed=round(4.0 * sz, 3))),
        shape_keys=['Gay', 'DayDan'], generator='tools/char/build_char.py (N1)'))
    js = json.dumps(J, separators=(',', ':')).encode('utf8')
    js += b' ' * ((4 - len(js) % 4) % 4)
    total = 12 + 8 + len(js) + len(rest)
    out = struct.pack('<III', 0x46546C67, 2, total) + struct.pack('<II', len(js), 0x4E4F534A) + js + rest
    open(path, 'wb').write(out)
    return J
J = patch_glb(glb)
LOG['glb'] = glb
LOG['glb_bytes'] = os.path.getsize(glb)
LOG['animations'] = [(a['name'], len(a['channels'])) for a in J.get('animations', [])]
LOG['skins_joints'] = [len(s['joints']) for s in J.get('skins', [])]
LOG['meshes'] = [(m['name'], len(m['primitives']), len(m['primitives'][0].get('targets', []))) for m in J['meshes']]
LOG['seconds'] = round(time.time() - T0, 1)
if arg('blend', '0') == '1':
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, P['name'] + '.blend'))
json.dump(LOG, open(os.path.join(OUT, P['name'] + '_log.json'), 'w'), indent=1, ensure_ascii=False)
print('N1LOG', json.dumps(LOG, ensure_ascii=False))
