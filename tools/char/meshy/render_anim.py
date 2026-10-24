"""Dựng từng động tác của GLB Meshy (bản game) ra chuỗi PNG để ghép MP4.
Chạy: blender -b --python render_anim.py -- <glb> <out_dir> [--fps 30] [--res 720x1080]
Meshy glTF Y-up → Blender Z-up, mặt trước nhìn về -Y.
"""
import sys, math, json
from pathlib import Path
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
glb, out = Path(argv[0]), Path(argv[1])
fps = int(argv[argv.index('--fps') + 1]) if '--fps' in argv else 30
rw, rh = (int(v) for v in (argv[argv.index('--res') + 1] if '--res' in argv else '720x1080').split('x'))
ORDER = ['Idle', 'Walk', 'Run', 'Wave', 'Phone', 'SitDown', 'Sit', 'Stand']

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = fps
bpy.ops.import_scene.gltf(filepath=str(glb))
sc = bpy.context.scene
arm = next(o for o in sc.objects if o.type == 'ARMATURE')
meshes = [o for o in sc.objects if o.type == 'MESH' and any(m.type == 'ARMATURE' and m.object == arm for m in o.modifiers)]
# Trình nhập glTF của Blender tạo thêm Icosphere làm hình hiển thị xương — không phải của GLB, ẩn khỏi ảnh.
for o in sc.objects:
    if o.type == 'MESH' and o not in meshes: o.hide_render = True

# Khung nhìn theo chiều cao nhân vật ở tư thế nghỉ.
pts = [m.matrix_world @ Vector(c) for m in meshes for c in m.bound_box]
zmin, zmax = min(p.z for p in pts), max(p.z for p in pts)
h = zmax - zmin
cz = zmin + h * 0.5

# Sàn + nền.
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, zmin))
floor = bpy.context.object
fm = bpy.data.materials.new('floor'); fm.use_nodes = True
fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.32, 0.33, 0.35, 1)
fm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.85
floor.data.materials.append(fm)
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.16, 0.17, 0.19, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.6

def light(name, kind, loc, energy, size=None):
    d = bpy.data.lights.new(name, kind); d.energy = energy
    if size is not None: d.size = size
    o = bpy.data.objects.new(name, d); o.location = loc; sc.collection.objects.link(o)
    o.rotation_euler = (Vector((0, 0, cz)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o
light('key', 'AREA', (2.2, -3.0, zmin + h * 1.6), 900, 2.5)
light('fill', 'AREA', (-2.8, -2.2, zmin + h * 0.9), 300, 3.0)
light('rim', 'AREA', (0.5, 3.0, zmin + h * 1.4), 500, 2.0)

# Máy quay 3/4 phía trước, đủ chỗ cho động tác giơ tay/ngồi.
cam_d = bpy.data.cameras.new('cam'); cam_d.lens = 50
cam = bpy.data.objects.new('cam', cam_d); sc.collection.objects.link(cam); sc.camera = cam
dist = h * 2.15
cam.location = (dist * 0.42, -dist * 0.9, cz + h * 0.08)
cam.rotation_euler = (Vector((0, 0, cz)) - cam.location).to_track_quat('-Z', 'Y').to_euler()

r = sc.render
for eng in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
    try: r.engine = eng; break
    except TypeError: pass
if '--cpu' in argv:
    r.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 16
    sc.cycles.use_denoising = True
r.resolution_x, r.resolution_y, r.resolution_percentage = rw, rh, 100
r.fps = fps
r.image_settings.file_format = 'PNG'
r.film_transparent = False
try: sc.view_settings.view_transform = 'AgX'
except TypeError: pass

ad = arm.animation_data or arm.animation_data_create()
for track in ad.nla_tracks: track.mute = True
acts = {a.name: a for a in bpy.data.actions}
names = [n for n in ORDER if n in acts] + [n for n in acts if n not in ORDER]
if '--clips' in argv:
    requested = argv[argv.index('--clips') + 1].split(',')
    assert all(n in acts for n in requested), requested
    names = requested
summary = {'fps': fps, 'clips': []}
for i, name in enumerate(names):
    a = acts[name]
    ad.action = a
    if hasattr(ad, 'action_slot') and getattr(a, 'slots', None) and len(a.slots):
        ad.action_slot = a.slots[0]
    s, e = (int(round(v)) for v in a.frame_range)
    summary['clips'].append({'name':name, 'start':s, 'end':e, 'seconds':(e-s)/fps})
    if '--test' in argv: s = e = (s + e) // 2  # thử khung hình: 1 ảnh giữa mỗi động tác
    sc.frame_start, sc.frame_end = s, e
    d = out / f'{i:02d}_{name}'; d.mkdir(parents=True, exist_ok=True)
    if '--samples' in argv:
        count = int(argv[argv.index('--samples') + 1])
        assert count >= 2
        assert not list(d.glob('*.png')), f'Sample directory must be empty: {d}'
        summary['mode'] = 'samples'
        summary['clips'][-1]['sampled_frames'] = []
        for sample in range(count):
            frame = round(s + (e-s)*sample/(count-1))
            summary['clips'][-1]['sampled_frames'].append(frame)
            sc.frame_set(frame)
            r.filepath = str(d / f'{sample:04d}.png')
            bpy.ops.render.render(write_still=True)
        continue
    r.filepath = str(d) + '/'
    bpy.ops.render.render(animation=True)
    print(f'RENDERED {name} {s}-{e} -> {d}', flush=True)

(out / 'render_summary.json').write_text(json.dumps(summary, indent=2), encoding='utf-8')
