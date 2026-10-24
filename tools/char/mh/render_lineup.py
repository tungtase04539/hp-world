# N1 bản 2 — ảnh xếp hàng các lớp nhân vật từ GLB đã xuất (kiểm luôn GLB nạp lại được).
#   blender --background --python tools/char/mh/render_lineup.py -- --dir <out_v2> --ids A,B,C --out <ảnh.png> [--w 3200 --h 1100]
import bpy, sys, os, math
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
from n1 import render as R

def arg(k, d=None):
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return a[a.index('--' + k) + 1] if '--' + k in a else d

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
ids = arg('ids').split(',')
gap = float(arg('gap', '1.05'))
x0 = -gap * (len(ids) - 1) / 2
for i, cid in enumerate(ids):
    pre = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(arg('dir'), cid + '.glb'))
    new = [o for o in bpy.data.objects if o not in pre]
    for o in new:
        if o.parent is None:
            o.location.x += x0 + i * gap
        if o.type == 'ARMATURE':
            o.data.pose_position = 'REST'
            if o.animation_data:
                o.animation_data.action = None
cam = R.setup()
W, H = int(arg('w', '3200')), int(arg('h', '1100'))
span = gap * len(ids)
# phối cảnh nhẹ (tiêu cự dài, lùi xa) để hàng người không méo
cam.data.sensor_fit = 'HORIZONTAL'; cam.data.sensor_width = 36
dist = span * 85 / 36 * 1.08
R.shoot(arg('out'), (0, -dist, 0.95), (0, 0, 0.88), 85, (W, H), cam)
