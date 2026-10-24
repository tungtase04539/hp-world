"""Blender: transfer Paint UV corners to the unchanged rigged mesh, export both tiers."""
import bpy
import sys
import math
import json
import shutil
from pathlib import Path
from mathutils import Vector, Matrix
from mathutils.kdtree import KDTree

ROOT = Path('C:/Users/Admin/hp-world-work/char/h3d')
def disk_guard():
    if shutil.disk_usage(ROOT).free < 40.1 * 1024**3:
        raise RuntimeError('STOP: insufficient disk reserve for export/render')
disk_guard()
cid = sys.argv[sys.argv.index('--') + 1]
sys.path.insert(0, str(ROOT.parent / 'n1_wt' / 'tools' / 'char'))
from n1 import render as R

bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'out' / f'{cid}.blend'))
rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
target = next(o for o in bpy.data.objects if o.type == 'MESH' and o.parent == rig)
for ob in list(bpy.data.objects):
    if ob not in (rig, target):
        bpy.data.objects.remove(ob, do_unlink=True)
rig.animation_data.action = None
for tr in rig.animation_data.nla_tracks:
    tr.mute = True
for bone in rig.pose.bones:
    bone.matrix_basis = Matrix.Identity(4)
bpy.ops.import_scene.gltf(filepath=str(ROOT / 'out' / f'{cid}_paint_surface.glb'))
source = next(o for o in bpy.context.selected_objects if o.type == 'MESH')
tree = KDTree(len(source.data.polygons))
for p in source.data.polygons:
    tree.insert(source.matrix_world @ p.center, p.index)
tree.balance()
uv = target.data.uv_layers.active
uv.name = 'HunyuanPaint'
max_error = 0.0
for p in target.data.polygons:
    _, idx, distance = tree.find(target.matrix_world @ p.center)
    max_error = max(max_error, distance)
    sp = source.data.polygons[idx]
    for li in p.loop_indices:
        co = target.matrix_world @ target.data.vertices[target.data.loops[li].vertex_index].co
        sli = min(sp.loop_indices, key=lambda l: (source.matrix_world @ source.data.vertices[source.data.loops[l].vertex_index].co - co).length)
        error = (source.matrix_world @ source.data.vertices[source.data.loops[sli].vertex_index].co - co).length
        max_error = max(max_error, error)
        uv.data[li].uv = source.data.uv_layers.active.data[sli].uv
assert max_error < 1e-5, f'Paint surface correspondence mismatch: {max_error}'
bpy.data.objects.remove(source, do_unlink=True)
mat = bpy.data.materials.new('HunyuanPaint_turbo_delight')
mat.use_nodes = True
node = mat.node_tree.nodes.new('ShaderNodeTexImage')
image = bpy.data.images.load(str(ROOT / 'out' / f'{cid}_paint_2048.png'), check_existing=False)
node.image = image
bsdf = mat.node_tree.nodes.get('Principled BSDF')
mat.node_tree.links.new(node.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = .78
target.data.materials.clear()
target.data.materials.append(mat)
assert len(rig.data.bones) == 52
assert sum(len(p.vertices)-2 for p in target.data.polygons) <= 20000
assert {'Idle', 'Walk'} <= {tr.name for tr in rig.animation_data.nla_tracks}
for resolution, suffix in ((2048, ''), (1024, '_lite')):
    disk_guard()
    if resolution == 1024:
        image = image.copy()
        image.scale(1024, 1024)
        image.filepath_raw = str(ROOT / 'out' / f'{cid}_paint_1024.png')
        image.file_format = 'PNG'
        image.save()
        node.image = image
    for tr in rig.animation_data.nla_tracks:
        tr.mute = False
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True)
    target.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(filepath=str(ROOT / 'out' / f'{cid}_paint{suffix}.glb'), export_format='GLB', use_selection=True, export_animation_mode='NLA_TRACKS', export_skins=True, export_animations=True, export_yup=True, export_def_bones=False, export_force_sampling=True)
node.image = bpy.data.images.get(f'{cid}_paint_2048.png')
for tr in rig.animation_data.nla_tracks:
    tr.mute = True
rig.animation_data.action = None
for bone in rig.pose.bones:
    bone.matrix_basis = Matrix.Identity(4)
bpy.context.scene.frame_set(1)
cam = R.setup()
height = 1.75 if cid == 'N1_Nam' else 1.63
render = ROOT / 'out' / 'render_paint'
render.mkdir(exist_ok=True)
for angle, name in ((0,'front'),(-35,'q34'),(-90,'side'),(180,'back'),(0,'face')):
    disk_guard()
    face = name == 'face'
    target_pos = Vector((0,0,(.925 if face else .5)*height))
    rad = math.radians(angle)
    distance = 1.25 if face else 4.4
    pos = Vector((math.sin(rad)*distance,-math.cos(rad)*distance,target_pos.z))
    R.shoot(str(render / f'{cid}_{name}.png'),pos,target_pos,70 if face else 50,(600,640) if face else (560,1100),cam)
(ROOT / 'out' / f'{cid}_paint_export.json').write_text(json.dumps({'bones':52,'triangles':len(target.data.polygons),'clips':['Idle','Walk'],'uv_correspondence_max_error_m':max_error,'textures':[2048,1024]},indent=2))
