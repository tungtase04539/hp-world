import bpy,json,sys
from pathlib import Path
from mathutils import Vector
r=Path('C:/Users/Admin/hp-world-work/npc4');bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(r/'web/near/P1_look0_face0.glb'))
a=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE');act=next(x for x in bpy.data.actions if x.name=='Serve')
for tr in a.animation_data.nla_tracks:tr.mute=True
a.animation_data.action=act;a.animation_data.action_slot=act.slots[0];bpy.context.scene.frame_set(round(sum(act.frame_range)/2));bpy.context.view_layer.update()
print('SOCKETS',json.dumps({b.name:{'head':list(a.matrix_world@b.head),'tail':list(a.matrix_world@b.tail)} for b in a.pose.bones if 'Hand' in b.name}))
