"""Render an already built v3 blend under gpulock (no rebuild/API call)."""
import bpy, sys, os, math
from mathutils import Vector
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(here, '..'))
from n1 import render as R
a = sys.argv[sys.argv.index('--') + 1:]
blend, out = a[:2]
bpy.ops.wm.open_mainfile(filepath=blend)
os.makedirs(out, exist_ok=True)
cid = os.path.basename(blend).split('.')[0]
rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
rig.data.pose_position = 'POSE'
for tr in rig.animation_data.nla_tracks: tr.mute = True
idle = next(a for a in bpy.data.actions if a.name == 'Idle')
rig.animation_data.action = idle
if idle.slots: rig.animation_data.action_slot = idle.slots[0]
bpy.context.scene.frame_set(1)
H = 1.75 if cid == 'N1_Nam' else 1.63
cam = R.setup()
views = [(0, 'front'), (-35, 'q34'), (-90, 'side'), (180, 'back')]
if '--face-only' in a: views = []
for angle, name in views + [(0, 'face'), (-35, 'face34')]:
    face = name.startswith('face')
    target = Vector((0, 0, (.925 if face else .5)*H))
    dist = 1.25 if face else 4.4
    rad = math.radians(angle)
    pos = Vector((math.sin(rad)*dist, -math.cos(rad)*dist, target.z))
    R.shoot(os.path.join(out, cid+'_'+name+'.png'), pos, target,
            70 if face else 50, (600,640) if face else (560,1100), cam)
