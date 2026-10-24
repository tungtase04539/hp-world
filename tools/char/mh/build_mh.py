# N1 bản 2 — dựng nhân vật từ MakeHuman CC0 qua MPFB 2 (Blender 5.2, chạy nền, KHÔNG --factory-startup vì cần extension MPFB).
#   blender --background --python tools/char/mh/build_mh.py -- --id N1_Nam --out <thư mục> [--anim <glb bản 1>] [--clips all|basic]
#           [--render <thư mục ảnh>] [--blend 1]
# Các bước: phenotype + target mặt (classes.py) → lần 1 đo chiều cao → dựng lại với scale đúng height_m → tóc/mày/mi/mắt/áo/giày CC0
# → khung xương MPFB "mixamo" (52 xương, bỏ tiền tố "mixamorig:" cho khớp bản 1 / js) → nướng target, cắt đỉnh trợ giúp + đỉnh
# thân bị áo che → vật liệu Principled đơn giản (xuất glTF được) → retarget clip bản 1 (xoay thế giới + bù hướng xương lúc nghỉ)
# → xuất GLB → (tuỳ chọn) render Eevee 4 góc + cận mặt.
import bpy, sys, os, json, time, math, struct
from mathutils import Vector, Matrix, Quaternion

T0 = time.time()
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from classes import BY_ID

def arg(k, d=None):
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return a[a.index('--' + k) + 1] if '--' + k in a else d

C = BY_ID[arg('id', 'N1_Nam')]
OUT = arg('out'); os.makedirs(OUT, exist_ok=True)
LOG = dict(id=C['id'], label=C['label'])
V3 = os.environ.get('N1_V3') == '1'
if V3:
    sys.path.insert(0, os.path.join(HERE, '..', 'v3'))
    from hair import build as build_cards
    from skin import project as project_skin
    TEXTURES = arg('textures', os.path.join(OUT, '..', 'v3_textures'))
    LITE = arg('lite', '0') == '1'
    LOG['version'] = 3
    LOG['lite'] = LITE
    LOG['race'] = C['race']
    LOG['macro'] = C['macro']
    LOG['regional_targets'] = {k: v for k, v in C['targets'].items() if v > 0}
    LOG['textures'] = dict(hair=os.path.join(TEXTURES, 'hair.png'),
                           portrait=os.path.join(TEXTURES, 'female.png' if C['sex'] == 'f' else 'male.png'))

from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.locationservice import LocationService

def clear():
    bpy.ops.object.select_all(action='SELECT') if bpy.context.object else None
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.armatures, bpy.data.materials, bpy.data.images, bpy.data.actions):
        for x in list(coll):
            if x.users == 0:
                coll.remove(x)

def human_info(full):
    hi = HumanService._create_default_human_info_dict()
    hi['name'] = C['id']
    ph = dict(C['macro']); ph['race'] = C.get('race', dict(asian=0.85, caucasian=0.15, african=0.0))
    hi['phenotype'] = ph
    hi['targets'] = [dict(target=k, value=v) for k, v in C['targets'].items() if v > 0]
    if full:
        hi['rig'] = arg('rig', 'mixamo')
        hi['eyes'] = 'high-poly/high-poly.mhclo'
        hi['eyebrows'] = '%s/%s.mhclo' % (C['eyebrows'], C['eyebrows'])
        hi['eyelashes'] = '%s/%s.mhclo' % (C['eyelashes'], C['eyelashes'])
        hi['hair'] = '%s/%s.mhclo' % (C['hair'], C['hair'])
        hi['clothes'] = ['%s/%s.mhclo' % (c, c) for c in C['clothes']]
        hi['skin_mhmat'] = '%s/%s.mhmat' % (C['skin'], C['skin'])
        hi['skin_material_type'] = 'MAKESKIN'
        hi['eyes_material_type'] = 'MAKESKIN'
    return hi

def settings(scale):
    s = HumanService.get_default_deserialization_settings()
    s.update(scale=scale, subdiv_levels=0, load_clothes=True, detailed_helpers=True, extra_vertex_groups=True)
    # detailed_helpers PHẢI bật: MPFB khớp xương theo nhóm đỉnh joint-* — tắt thì xương tay/chân lệch tới 35 cm, ~3.400 đỉnh
    # bám sai xương (đo bằng bad_weights)
    return s

def body_height(bm):
    vg = bm.vertex_groups.get('body')
    idx = vg.index
    zs = [v.co.z for v in bm.data.vertices if any(g.group == idx for g in v.groups)]
    return max(zs) - min(zs)

# --- lần 1: đo ---
clear()
bm = HumanService.deserialize_from_dict(human_info(False), settings(0.1))
TargetService.bake_targets(bm)
h0 = body_height(bm)
scale = 0.1 * C['height_m'] / h0 if arg('noscale', '0') != '1' else 0.1
LOG['h_macro'] = round(h0, 3)
clear()
# --- lần 2: dựng đủ ---
bm = HumanService.deserialize_from_dict(human_info(True), settings(scale))
rig = bm.parent
assert rig and rig.type == 'ARMATURE', 'không có khung xương'
kids = [o for o in bpy.data.objects if o.type == 'MESH' and o != bm]
def bad_weights(o):
    # số đỉnh có xương ảnh hưởng lớn nhất cách đỉnh > 20 cm lúc nghỉ (trọng số lệch chỉ số)
    from mathutils.geometry import intersect_point_line
    n = 0
    for v in o.data.vertices:
        if not v.groups:
            continue
        gs = [g for g in v.groups if o.vertex_groups[g.group].name in rig.data.bones]
        if not gs:
            continue
        g = max(gs, key=lambda x: x.weight)
        b = rig.data.bones[o.vertex_groups[g.group].name]
        p = o.matrix_world @ v.co; h = rig.matrix_world @ b.head_local; t = rig.matrix_world @ b.tail_local
        q, f = intersect_point_line(p, h, t); f = min(1, max(0, f))
        n += (p - (h + (t - h) * f)).length > 0.2
    return n
LOG['parts'] = [o.name for o in kids]

def apply_mods(o, keep=('ARMATURE',)):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    if o.data.shape_keys:
        TargetService.bake_targets(o) if o == bm else bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    for m in list(o.modifiers):
        if m.type in keep:
            continue
        if m.type == 'MASK':
            # MASK cắt đỉnh trợ giúp / đỉnh thân dưới áo — giữ nguyên trọng số các đỉnh còn lại
            bpy.ops.object.modifier_apply(modifier=m.name)
        else:
            bpy.ops.object.modifier_apply(modifier=m.name)

for o in kids:
    apply_mods(o)

# xoá mặt thân bị áo/giày che hẳn: đọc delete_verts của từng mhclo (nhóm Delete.* của MPFB 2.0.18 ra rỗng ở chế độ nền),
# chỉ xoá mặt có MỌI đỉnh trong danh sách → biên cổ/cổ tay không hở. Làm TRƯỚC khi cắt đỉnh trợ giúp (chỉ số đỉnh gốc).
import bmesh
def mhclo_delverts(path):
    out, on = set(), False
    for ln in open(path, encoding='utf8', errors='ignore'):
        t = ln.split()
        if not t:
            continue
        if t[0] == 'delete_verts':
            on = True; continue
        if on:
            if not t[0].isdigit():
                break
            i = 0
            while i < len(t):
                if i + 2 < len(t) and t[i + 1] == '-':
                    out.update(range(int(t[i]), int(t[i + 2]) + 1)); i += 3
                else:
                    out.add(int(t[i])); i += 1
    return out
DEL = set()
for c in C['clothes']:
    DEL |= mhclo_delverts(os.path.join(LocationService.get_user_data(), 'clothes', c, c + '.mhclo'))
b = bmesh.new(); b.from_mesh(bm.data); b.verts.ensure_lookup_table()
kill = [f for f in b.faces if all(v.index in DEL for v in f.verts)]
bmesh.ops.delete(b, geom=kill, context='FACES_ONLY')
loose = [v for v in b.verts if not v.link_faces and v.index in DEL]
bmesh.ops.delete(b, geom=loose, context='VERTS')
b.to_mesh(bm.data); b.free()
LOG['deleted_under_clothes'] = len(kill)
apply_mods(bm)
# Nhóm đỉnh không phải xương (body/helper/Delete.*, Left/Mid/Right…): exporter glTF chọn 4 ảnh hưởng lớn nhất TÍNH CẢ các nhóm
# này rồi mới bỏ → đỉnh mất hết trọng số, three.js kéo về gốc (gai từ tay tới hông). Không dùng vertex_groups.remove()
# (Blender 5.2 làm lệch trọng số ~3.400 đỉnh, đo bằng bad_weights) → chỉ rút hết đỉnh khỏi nhóm.
def strip_nonbone_groups(o):
    names = {b.name for b in rig.data.bones} | {'mixamorig:' + b.name for b in rig.data.bones}
    allv = [v.index for v in o.data.vertices]
    for g in o.vertex_groups:
        if g.name not in names:
            g.remove(allv)

# đổi tên xương: bỏ tiền tố mixamorig:
for b in rig.data.bones:
    if b.name.startswith('mixamorig:'):
        b.name = b.name[len('mixamorig:'):]
rig.name = rig.data.name = C['id'] + '_Rig'
for o in [bm] + kids:
    strip_nonbone_groups(o)
bm.name = C['id'] + '_Body'

# --- vật liệu: Principled + texture CC0 gốc (glTF xuất được); giữ ảnh, bỏ node MakeSkin ---
def tex_nodes(o):
    out = []
    for s in o.material_slots:
        if s.material and s.material.use_nodes:
            out += [n for n in s.material.node_tree.nodes if n.bl_idname == 'ShaderNodeTexImage' and n.image]
    return out

def kind_of(o):
    if o.get('n1kind'):
        return o['n1kind']
    n = o.name.lower()
    for k in ('eyebrow', 'eyelash', 'eyes', 'high-poly', 'shoes'):
        if k in n:
            return {'high-poly': 'eyes'}.get(k, k)
    if C['hair'] in n:
        return 'hair'
    if o == bm:
        return 'skin'
    return 'cloth'

DATA = LocationService.get_user_data()
def img(path):
    return bpy.data.images.load(path, check_existing=True)

def make_mat(name, kind, diffuse, normal=None, color=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    p.inputs['Roughness'].default_value = dict(skin=0.52, hair=0.55, eyes=0.12, cloth=0.85, shoes=0.6).get(kind, 0.7)
    p.inputs['Specular IOR Level'].default_value = dict(skin=0.35, hair=0.18, eyes=0.5).get(kind, 0.2)
    if V3 and kind in ('hair', 'haircap'):
        p.inputs['Roughness'].default_value = .8
        p.inputs['Specular IOR Level'].default_value = .08
        p.inputs['Base Color'].default_value = (.012, .009, .008, 1)
    if diffuse:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = diffuse
        if color:
            mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
            mix.inputs['Factor'].default_value = 1.0
            nt.links.new(t.outputs['Color'], mix.inputs['A']); mix.inputs['B'].default_value = (*color, 1)
            nt.links.new(mix.outputs['Result'], p.inputs['Base Color'])
        else:
            nt.links.new(t.outputs['Color'], p.inputs['Base Color'])
        if kind in ('hair', 'eyebrow', 'eyelash', 'eyes'):
            if kind in ('eyebrow', 'eyelash'):
                mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.use_clamp = True
                mu.inputs[1].default_value = 1.3
                nt.links.new(t.outputs['Alpha'], mu.inputs[0]); nt.links.new(mu.outputs[0], p.inputs['Alpha'])
            else:
                nt.links.new(t.outputs['Alpha'], p.inputs['Alpha'])
            m.surface_render_method = 'DITHERED'
            m.use_backface_culling = False
    if normal:
        tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = normal; tn.image.colorspace_settings.name = 'Non-Color'
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 0.6
        nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], p.inputs['Normal'])
    if kind == 'skin':
        p.inputs['Subsurface Weight'].default_value = 0.12
        p.inputs['Subsurface Radius'].default_value = (1.0, 0.45, 0.25)
        p.inputs['Subsurface Scale'].default_value = 0.012
    m['n1kind'] = kind
    return m

def darken_iris(im):
    # mắt CC0 'brown' hơi đỏ/sáng → tròng đen sẫm như concept (chỉ điểm ảnh có sắc độ cao = tròng)
    import numpy as np
    px = np.array(im.pixels[:], dtype=np.float32).reshape(-1, 4)
    sat = px[:, :3].max(1) - px[:, :3].min(1)
    m = sat > 0.12
    px[m, :3] = px[m, :3] * np.array([0.42, 0.40, 0.40], np.float32)
    nim = bpy.data.images.new(im.name + '_n1', im.size[0], im.size[1], alpha=True)
    nim.pixels[:] = px.ravel(); nim.file_format = 'PNG'; nim.pack()
    return nim

def clean_tee(im, tee, pants):
    # male_casualsuit06 (áo thun trắng + jeans): bỏ chữ/logo MakeHuman trên áo (nửa trên texture) → áo trơn màu `tee`;
    # jeans → quần màu `pants` (giữ độ sáng/nếp gấp của vải). Ảnh sinh ra đóng gói trong .blend/.glb, không ghi đè tài sản gốc.
    import numpy as np
    w, h = im.size
    px = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    rgb = px[..., :3]
    lum = rgb @ np.array([0.3, 0.59, 0.11], dtype=np.float32)
    sat = rgb.max(-1) - rgb.min(-1)
    top = np.zeros((h, w), bool); top[int(h * 0.56):, :] = True        # hàng ảnh tính từ dưới lên → nửa trên = áo
    shirt = top & (lum > 0.35)
    base = float(np.median(lum[shirt & (sat < 0.06) & (lum > 0.7)]))
    shade = np.clip(lum / base, 0.75, 1.05)
    shade[shirt & ((sat > 0.08) | (lum < base * 0.85))] = 1.0            # chữ/logo → vải phẳng
    out = rgb.copy()
    out[shirt] = np.array(tee, np.float32) * shade[shirt][:, None]
    jeans = (~top) & (rgb[..., 2] > rgb[..., 0] + 0.04)
    jl = np.clip(lum / max(1e-3, float(np.median(lum[jeans]))), 0.5, 1.6) ** 1.2
    out[jeans] = np.array(pants, np.float32) * jl[jeans][:, None]
    # chữ ký makehuman.org góc dưới phải
    out[: int(h * 0.04), int(w * 0.8):] = rgb[: int(h * 0.04), int(w * 0.8):].mean((0, 1))
    px[..., :3] = out
    nim = bpy.data.images.new(im.name + '_n1', w, h, alpha=True)
    nim.pixels[:] = px.ravel(); nim.file_format = 'PNG'; nim.pack()
    return nim

MATS = {}
if V3:
    for o in list(kids):
        if kind_of(o) == 'hair':
            kids.remove(o)
            bpy.data.objects.remove(o, do_unlink=True)
    kids.extend(build_cards(bm, rig, C, os.path.join(TEXTURES, 'hair.png'), LITE))
for o in [bm] + kids:
    k = kind_of(o)
    tn = tex_nodes(o)
    dif = next((t.image for t in tn if not any(s in t.image.name.lower() for s in ('normal', 'bump', '_ao', 'spec', 'rough'))), None)
    nor = next((t.image for t in tn if 'normal' in t.image.name.lower()), None)
    if k == 'eyes':
        dif = darken_iris(img(os.path.join(DATA, 'eyes', 'materials', C['eyes'] + '_eye.png')))
    if k == 'hair' and C.get('hair_drop'):
        # hạ chân tóc trước trán (tóc CC0 buộc sau để trán rất cao so với concept)
        zc = 0.90 * C['height_m']
        for v in o.data.vertices:
            if v.co.z > zc:
                v.co.z -= C['hair_drop'] * min(1.0, (v.co.z - zc) / 0.08)
    if k == 'eyebrow':
        # mày CC0 nằm sát da → chỉ lộ viền; nhấc 1,5 mm theo pháp tuyến
        for v in o.data.vertices:
            v.co += v.normal * 0.0015
    if k == 'cloth':
        # áo nới ra 3 mm theo pháp tuyến → da vai/ngực không xuyên áo khi đứng và khi chuyển động
        for v in o.data.vertices:
            v.co += v.normal * 0.003
    color = None
    if k == 'hair':
        # tóc CC0 nhuộm theo lớp: texture → xám sáng rồi nhân màu (texture gốc nâu/vàng)
        color = tuple(min(1.0, c * 1.4) for c in C['hair_color'])
    if k == 'skin':
        color = C.get('skin_tint', (1.0, 0.86, 0.74))     # da CC0 hơi xám → ấm hơn theo concept
        if V3:
            dif, LOG['skin_projection'] = project_skin(bm, dif, os.path.join(TEXTURES, 'female.png' if C['sex'] == 'f' else 'male.png'), C, OUT)
            color = None
    if V3 and k == 'hair':
        dif = img(o['atlas_path'])
        color = None
    if k == 'eyebrow':
        color = tuple(min(1.0, 0.05 + c * 1.2) for c in C['hair_color'])
    if k == 'cloth' and dif is not None and 'male_casualsuit06_diffuse' in dif.name:
        dif = clean_tee(dif, C.get('tee', (0.93, 0.92, 0.90)), C.get('pants', (0.035, 0.045, 0.085)))
    mat =make_mat(C['id'] + '_' + k + ('_' + o.name.split('.')[-1] if k == 'cloth' else ''), k, dif, nor if k != 'skin' else None, color)
    o.data.materials.clear(); o.data.materials.append(mat)
    MATS[o.name] = k
LOG['mats'] = MATS

# tóc: texture gốc có màu → khử bão hoà ngay trên ảnh (để màu nhân ra đúng sắc)
for o in kids:
    if MATS[o.name] == 'hair' and not V3:
        im = o.data.materials[0].node_tree.nodes['Image Texture'].image
        import numpy as np
        px = np.array(im.pixels[:], dtype=np.float32).reshape(-1, 4)
        g = px[:, :3] @ np.array([0.3, 0.59, 0.11], dtype=np.float32)
        g = np.clip(g / max(1e-3, float(np.percentile(g[px[:, 3] > 0.5], 90))), 0, 1.3)
        px[:, 0] = px[:, 1] = px[:, 2] = g
        gim = bpy.data.images.new(im.name + '_grey', im.size[0], im.size[1], alpha=True)
        gim.pixels[:] = px.ravel(); gim.file_format = 'PNG'; gim.pack()
        o.data.materials[0].node_tree.nodes['Image Texture'].image = gim

# --- giảm lưới cho web: áo 0,7, giày 0,3; thân mặc định KHÔNG giảm (phần bị áo che đã xoá; giảm cổ/tay làm da xuyên cổ áo — đã thử 0,45)
DEC = dict(skin=float(arg('dec_body', '1.0')), cloth=float(arg('dec_cloth', '0.7')), shoes=float(arg('dec_shoes', '0.3')))
if V3 and LITE:
    # Keep the source neck and forearm surface: decimation creates visible facets
    # under Tier 1 Lambert even when exported skin weights and positions are valid.
    DEC = dict(skin=float(arg('dec_body', '1.0')), cloth=float(arg('dec_cloth', '0.45')), shoes=float(arg('dec_shoes', '0.18')))
for o in [bm] + kids:
    k = MATS[o.name]
    if k not in DEC or DEC[k] >= 0.999:
        continue
    md = o.modifiers.new('N1Dec', 'DECIMATE'); md.ratio = DEC[k]; md.use_collapse_triangulate = True
    if k == 'skin':
        keep = {g.index for g in o.vertex_groups if g.name in ('Head', 'Neck') or 'Hand' in g.name}
        vg = o.vertex_groups.new(name='N1_dec')
        for v in o.data.vertices:
            w = sum(x.weight for x in v.groups if x.group in keep)
            vg.add([v.index], max(0.0, 1.0 - min(1.0, w * 1.5)), 'REPLACE')
        md.vertex_group = 'N1_dec'; md.vertex_group_factor = 1.0
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.modifier_move_to_index(modifier='N1Dec', index=0)
    bpy.ops.object.modifier_apply(modifier='N1Dec')

# Decimation may create the protection group N1_dec after the first cleanup.
# glTF chooses four weights before discarding nonbone groups, so clear it again.
if V3:
    for o in [bm] + kids:
        strip_nonbone_groups(o)

def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)
LOG['tris'] = {o.name: tris(o) for o in [bm] + kids}
LOG['tris_total'] = sum(LOG['tris'].values())
LOG['bones'] = len(rig.data.bones)
print('N1V2 built', json.dumps(LOG, ensure_ascii=False))

LOG['bad_weights'] = {o.name: bad_weights(o) for o in [bm] + kids}
print('BADW', LOG['bad_weights'])

# --- retarget clip bản 1 ---
def retarget(src_glb, clips):
    pre = set(bpy.data.objects)
    acts_pre = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=src_glb)
    new = [o for o in bpy.data.objects if o not in pre]
    src = next(o for o in new if o.type == 'ARMATURE')
    acts = [a for a in bpy.data.actions if a not in acts_pre and (clips is None or a.name.split('|')[-1] in clips or a.name in clips)]
    sc = bpy.context.scene
    tb = rig.data.bones
    order = [b.name for b in tb]  # cha luôn trước con trong danh sách bone của Blender? → sắp lại theo độ sâu
    order.sort(key=lambda n: len(tb[n].parent_recursive))
    names = [n for n in order if n in src.pose.bones]
    Msw = src.matrix_world; Mtw = rig.matrix_world
    Rtw_inv = Mtw.to_quaternion().inverted()
    # hướng xương lúc nghỉ = đầu xương → đầu xương con chính (KHÔNG dùng đuôi: glTF không lưu đuôi, importer tự đoán
    # → ngón/bàn tay lệch tới 90°); xương lá dùng bù của cha.
    def main_child(n):
        ks = [c.name for c in tb[n].children if c.name in src.pose.bones]
        for pref in ('Middle1', 'Neck', 'Spine', 'ToeBase', 'Leg', 'ForeArm', 'Hand', 'Arm', '2', '3'):
            for k in ks:
                if k.endswith(pref) and not (pref == 'Hand' and 'Hand' in n):
                    return k
        return ks[0] if len(ks) == 1 else None
    corr = {}
    for n in names:
        k = main_child(n)
        if k is None:
            corr[n] = corr.get(tb[n].parent.name, Quaternion()) if tb[n].parent else Quaternion()
            continue
        sb, sk = src.data.bones[n], src.data.bones[k]
        ds = (Msw.to_3x3() @ (sk.head_local - sb.head_local)).normalized()
        dt = (Mtw.to_3x3() @ (tb[k].head_local - tb[n].head_local)).normalized()
        corr[n] = dt.rotation_difference(ds)
    hs = (Msw @ src.data.bones['Hips'].head_local); ht = (Mtw @ tb['Hips'].head_local)
    kscale = ht.z / max(1e-4, hs.z)
    rig.animation_data_create()
    out = []
    for a in acts:
        src.animation_data_create(); src.animation_data.action = a
        if hasattr(src.animation_data, 'action_slot') and a.slots:
            src.animation_data.action_slot = a.slots[0]
        f0, f1 = [int(round(x)) for x in a.frame_range]
        cname = a.name.split('|')[-1]
        ta = bpy.data.actions.new(cname)
        rig.animation_data.action = ta
        for pb in rig.pose.bones:
            pb.rotation_mode = 'QUATERNION'
        for f in range(f0, f1 + 1):
            sc.frame_set(f)
            P = {}
            for n in names:
                spb = src.pose.bones[n]; sb = src.data.bones[n]; tbn = tb[n]
                q_rest_s = (Msw @ sb.matrix_local).to_quaternion()
                q_pose_s = (Msw @ spb.matrix).to_quaternion()
                delta = q_pose_s @ q_rest_s.inverted()
                q_rest_t = (Mtw @ tbn.matrix_local).to_quaternion()
                q_want = Rtw_inv @ (delta @ corr[n] @ q_rest_t)   # trong không gian armature đích
                if tbn.parent and tbn.parent.name in P:
                    par = tbn.parent
                    Pm = P[par.name] @ par.matrix_local.inverted() @ tbn.matrix_local
                else:
                    Pm = tbn.matrix_local.copy()
                head = Pm.to_translation()
                if n == 'Hips':
                    dw = (Msw @ spb.head) - hs
                    head = Mtw.inverted() @ (ht + dw * kscale)
                want = Matrix.Translation(head) @ q_want.to_matrix().to_4x4()
                P[n] = want
                basis = Pm.inverted() @ want
                pb = rig.pose.bones[n]
                pb.rotation_quaternion = basis.to_quaternion()
                pb.keyframe_insert('rotation_quaternion', frame=f)
                if n == 'Hips':
                    pb.location = basis.to_translation()
                    pb.keyframe_insert('location', frame=f)
        out.append((cname, f1 - f0 + 1))
        ta.use_fake_user = True
        # NLA track để exporter thấy mọi action
        tr = rig.animation_data.nla_tracks.new(); tr.name = cname
        st = tr.strips.new(cname, f0, ta); st.name = cname
        rig.animation_data.action = None
    for o in new:
        bpy.data.objects.remove(o, do_unlink=True)
    for a in acts:
        bpy.data.actions.remove(a)
    return out

anim = arg('anim')
if anim:
    clips = None if arg('clips', 'all') == 'all' else ['Idle', 'Walk']
    LOG['clips'] = retarget(anim, clips)
    for pb in rig.pose.bones:
        pb.matrix_basis = Matrix()

idle_v3 = None
if V3:
    rig.animation_data_create()
    rig.animation_data.action = None
    for tr in list(rig.animation_data.nla_tracks):
        if tr.name == 'Idle':
            rig.animation_data.nla_tracks.remove(tr)
        else:
            tr.mute = True
    for pb in rig.pose.bones:
        pb.matrix_basis = Matrix()
        pb.rotation_mode = 'QUATERNION'
    bpy.context.view_layer.update()
    for side, sign in (('Left', 1), ('Right', -1)):
        name = side + 'Arm'
        pb = rig.pose.bones.get(name)
        if pb:
            bone = rig.data.bones[name]
            child = rig.data.bones.get(side + 'ForeArm')
            direction = ((child.head_local if child else bone.tail_local) - bone.head_local).normalized()
            target = Vector((sign * .13, -.025, -1)).normalized()
            rotation = direction.rotation_difference(target) @ bone.matrix_local.to_quaternion()
            pb.matrix = Matrix.Translation(bone.head_local) @ rotation.to_matrix().to_4x4()
    bpy.context.view_layer.update()
    idle_v3 = bpy.data.actions.new('Idle')
    rig.animation_data.action = idle_v3
    for pb in rig.pose.bones:
        pb.keyframe_insert('rotation_quaternion', frame=1)
        pb.keyframe_insert('rotation_quaternion', frame=60)
        if pb.name == 'Hips':
            pb.keyframe_insert('location', frame=1)
            pb.keyframe_insert('location', frame=60)
    idle_v3.use_fake_user = True
    tr = rig.animation_data.nla_tracks.new(); tr.name = 'Idle'
    tr.strips.new('Idle', 1, idle_v3)
    rig.animation_data.action = None
    for tr in rig.animation_data.nla_tracks:
        tr.mute = False
    LOG['natural_pose'] = 'Idle: arms 7.4 degrees from vertical'

# --- xuất ---
glb = os.path.join(OUT, C['id'] + '.glb')
bpy.ops.object.select_all(action='DESELECT')
for o in [rig, bm] + kids:
    o.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_animation_mode='NLA_TRACKS' if anim or V3 else 'ACTIONS',
                          export_animations=bool(anim or V3), export_skins=True, export_morph=False, export_yup=True, export_apply=False,
                          export_force_sampling=True, export_optimize_animation_size=True, export_image_format='WEBP',
                          export_image_quality=88, export_materials='EXPORT', export_def_bones=False)

def patch_glb(path):
    b = open(path, 'rb').read()
    jl = struct.unpack_from('<I', b, 12)[0]
    J = json.loads(b[20:20 + jl].decode('utf8')); rest = b[20 + jl:]
    for m in J.get('materials', []):
        n = m['name']
        if n.endswith('_hair'):
            m['alphaMode'] = 'MASK'; m['alphaCutoff'] = 0.4; m['doubleSided'] = True
        elif n.endswith('_eyes'):
            m['alphaMode'] = 'MASK'; m['alphaCutoff'] = 0.5
        elif n.endswith('_eyebrow') or n.endswith('_eyelash'):
            m['alphaMode'] = 'BLEND'; m['doubleSided'] = True
    J.setdefault('asset', {})['extras'] = dict(n1v2=dict(id=C['id'], sex=C['sex'], label=C['label'], height=C['height_m'], gait=C['gait'],
        source='MakeHuman system assets CC0 via MPFB 2.0.18', generator='tools/char/mh/build_mh.py'))
    if V3:
        meta = J['asset']['extras'].pop('n1v2')
        meta.update(generator='tools/char/v3/build_v3.py', tier='lite' if LITE else 'full',
                    skin='GPT Image original portrait UV projection; original CC0 neck/body',
                    hair='scripted skinned cards, GPT Image alpha atlas',
                    race=C['race'], textures=LOG['textures'], version=3,
                    pose='natural Idle; original rest bind retained')
        J['asset']['extras']['n1v3'] = meta
    js = json.dumps(J, separators=(',', ':')).encode('utf8'); js += b' ' * ((4 - len(js) % 4) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + len(rest)) + struct.pack('<II', len(js), 0x4E4F534A) + js + rest)
    return J
J = patch_glb(glb)
LOG['glb_bytes'] = os.path.getsize(glb)
LOG['joints'] = [len(s['joints']) for s in J.get('skins', [])]
LOG['animations'] = [a['name'] for a in J.get('animations', [])]
LOG['draw_prims'] = sum(len(m['primitives']) for m in J['meshes'])
if V3:
    rig.data.pose_position = 'POSE'
    for tr in rig.animation_data.nla_tracks:
        tr.mute = True
    rig.animation_data.action = idle_v3
    bpy.context.scene.frame_set(1)

# --- render ---
rdir = arg('render')
if rdir:
    sys.path.insert(0, os.path.join(HERE, '..'))
    from n1 import render as R
    os.makedirs(rdir, exist_ok=True)
    cam = R.setup()
    rig.data.pose_position = 'POSE' if V3 else 'REST'
    if V3:
        for tr in rig.animation_data.nla_tracks:
            tr.mute = True
        rig.animation_data.action = idle_v3
        bpy.context.scene.frame_set(1)
    H = C['height_m']
    # vị trí mắt ~ 0,936 H; mặt nhìn −Y
    eye = Vector((0, 0, 0.935 * H))
    def ring(a_deg, dist, tgt, focal, res, name):
        a = math.radians(a_deg)
        pos = Vector((math.sin(a) * dist, -math.cos(a) * dist, tgt.z))
        R.shoot(os.path.join(rdir, C['id'] + '_' + name + '.png'), pos, tgt, focal, res, cam)
    body_t = Vector((0, 0, 0.5 * H))
    if arg('views', 'all') == 'all':
        for a, nm in ((0, 'front'), (-35, 'q34'), (-90, 'side'), (180, 'back')):
            ring(a, 4.4, body_t, 50, (560, 1100), nm)
    face_t = Vector((0, 0, 0.925 * H))
    ring(0, 1.25, face_t, 70, (600, 640), 'face')
    ring(-35, 1.25, face_t, 70, (600, 640), 'face34')
if arg('blend', '0') == '1':
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, C['id'] + '.blend'))
LOG['seconds'] = round(time.time() - T0, 1)
json.dump(LOG, open(os.path.join(OUT, C['id'] + '_log.json'), 'w'), indent=1, ensure_ascii=False)
print('N1V2LOG', json.dumps(LOG, ensure_ascii=False))
