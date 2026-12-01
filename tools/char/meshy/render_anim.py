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
all_names = names[:]
original_indices = {name: i for i, name in enumerate(all_names)}
keep_indices = '--keep-indices' in argv
summary_path = out / 'render_summary.json'
summary = {'fps': fps, 'clips': []}
if keep_indices and summary_path.exists():
    summary = json.loads(summary_path.read_text(encoding='utf-8'))
    assert summary['fps'] == fps, 'Cannot mix frame rates in retained summary'
    previous_names = [clip['name'] for clip in summary['clips']]
    assert len(previous_names) == len(set(previous_names)), 'Duplicate retained clips'
    assert set(previous_names) == set(all_names), 'Retained summary does not match imported actions'
    # Existing directories follow this original complete ordering.
    original_indices = {name: i for i, name in enumerate(previous_names)}
if '--clips' in argv:
    requested = argv[argv.index('--clips') + 1].split(',')
    assert all(n in acts for n in requested), requested
    names = requested


def fit_action_camera(start, end):
    """Fit every rendered integer frame using evaluated skin, with one camera."""
    import numpy as np
    from itertools import product
    from bpy_extras.object_utils import world_to_camera_view
    low, high = np.full(3, np.inf), np.full(3, -np.inf)
    for frame in range(start, end + 1):
        sc.frame_set(frame)
        arm.update_tag(refresh={'OBJECT', 'DATA', 'TIME'})
        bpy.context.view_layer.update()
        deps = bpy.context.evaluated_depsgraph_get()
        deps.update()
        for ob in meshes:
            evaluated = ob.evaluated_get(deps)
            data = evaluated.to_mesh()
            try:
                xyz = np.empty(len(data.vertices)*3, dtype='f4')
                data.vertices.foreach_get('co', xyz)
                xyz = xyz.reshape(-1, 3)
                matrix = np.array(evaluated.matrix_world)
                xyz = xyz @ matrix[:3, :3].T + matrix[:3, 3]
                assert len(xyz) and np.isfinite(xyz).all(), 'Invalid evaluated geometry'
                low = np.minimum(low, xyz.min(0))
                high = np.maximum(high, xyz.max(0))
            finally:
                evaluated.to_mesh_clear()
    centre = Vector((low+high)/2)
    corners = [Vector(p) for p in product(*zip(low, high))]
    direction = Vector((.42, -.9, .08/2.15)).normalized()
    distance = max(h*2.15, float(np.max(high-low)))
    for attempt in range(300):
        cam.location = centre + direction*distance
        cam.rotation_euler = (centre-cam.location).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.view_layer.update()
        projected = [world_to_camera_view(sc, cam, p) for p in corners]
        if all(.08 <= p.x <= .92 and .08 <= p.y <= .87 and p.z > 0 for p in projected):
            break
        distance *= 1.025
    else:
        raise RuntimeError('Could not fit animated bounds in camera')
    return {'method': 'all integer frames, evaluated skin, combined world bounding box',
            'frame_start': start, 'frame_end': end, 'frames_measured': end-start+1,
            'bounds': [low.tolist(), high.tolist()], 'target': list(centre),
            'camera_location': list(cam.location), 'camera_rotation_euler': list(cam.rotation_euler),
            'distance': distance, 'lens_mm': cam.data.lens,
            'required_projection': {'x': [.08, .92], 'y': [.08, .87]},
            'projected_bounds': [[min(p.x for p in projected), min(p.y for p in projected)],
                                 [max(p.x for p in projected), max(p.y for p in projected)]]}


for i, name in enumerate(names):
    a = acts[name]
    ad.action = a
    if hasattr(ad, 'action_slot') and getattr(a, 'slots', None) and len(a.slots):
        ad.action_slot = a.slots[0]
    s, e = (int(round(v)) for v in a.frame_range)
    clip = {'name':name, 'start':s, 'end':e, 'seconds':(e-s)/fps}
    if '--fit' in argv:
        # Action and slot have already been assigned; all NLA tracks stay muted.
        clip['fit'] = fit_action_camera(s, e)
    if keep_indices:
        old = next((c for c in summary['clips'] if c['name'] == name), None)
        if old is not None:
            summary['clips'][summary['clips'].index(old)] = clip
        else:
            summary['clips'].append(clip)
    else:
        summary['clips'].append(clip)
    if '--test' in argv: s = e = (s + e) // 2  # thử khung hình: 1 ảnh giữa mỗi động tác
    sc.frame_start, sc.frame_end = s, e
    index = original_indices[name] if keep_indices else i
    d = out / f'{index:02d}_{name}'; d.mkdir(parents=True, exist_ok=True)
    if '--samples' in argv:
        count = int(argv[argv.index('--samples') + 1])
        assert count >= 2
        assert not list(d.glob('*.png')), f'Sample directory must be empty: {d}'
        summary['mode'] = 'samples'
        clip['sampled_frames'] = []
        for sample in range(count):
            frame = round(s + (e-s)*sample/(count-1))
            clip['sampled_frames'].append(frame)
            sc.frame_set(frame)
            r.filepath = str(d / f'{sample:04d}.png')
            bpy.ops.render.render(write_still=True)
        continue
    r.filepath = str(d) + '/'
    bpy.ops.render.render(animation=True)
    print(f'RENDERED {name} {s}-{e} -> {d}', flush=True)

if keep_indices:
    summary['clips'].sort(key=lambda c: original_indices[c['name']])
summary_path.write_text(json.dumps(summary, indent=2), encoding='utf-8')
