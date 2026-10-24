"""Blender render matching the previous Paint review lighting/camera, under gpulock."""
import sys
import math
from pathlib import Path
import bpy
from mathutils import Vector

ROOT = Path('C:/Users/Admin/hp-world-work/char/h3d')
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from n1 import render as R

for cid in ('N1_Nam', 'N1_Nu'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT/'out'/f'{cid}_hybrid.glb'))
    rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    rig.animation_data.action = None
    for tr in rig.animation_data.nla_tracks:
        tr.mute = True
    from mathutils import Matrix
    for bone in rig.pose.bones:
        bone.matrix_basis = Matrix.Identity(4)
    bpy.context.scene.frame_set(1)
    cam = R.setup()
    height = 1.75 if cid == 'N1_Nam' else 1.63
    output = ROOT/'out'/'render_hybrid'
    output.mkdir(exist_ok=True)
    for angle, name in ((0,'front'),(-35,'q34'),(-90,'side'),(180,'back'),(0,'face')):
        face = name == 'face'
        target = Vector((0, 0, (.925 if face else .5)*height))
        rad = math.radians(angle)
        distance = 1.25 if face else 4.4
        pos = Vector((math.sin(rad)*distance, -math.cos(rad)*distance, target.z))
        R.shoot(str(output/f'{cid}_{name}.png'), pos, target, 70 if face else 50,
                (600,640) if face else (560,1100), cam)
