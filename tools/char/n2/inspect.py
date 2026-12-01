import bpy,json
from pathlib import Path
from mathutils import Vector
root=Path('C:/Users/Admin/hp-world-work/char/n2')
for sex,cid in [('male','Nam'),('female','Nu')]:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=f'C:/Users/Admin/hp-world-work/meshy/web/full/N1_{cid}.glb')
 arm=next(o for o in bpy.data.objects if o.type=='ARMATURE')
 mesh=next(o for o in bpy.data.objects if o.type=='MESH' and len(o.vertex_groups))
 arm.animation_data.action=None
 for t in arm.animation_data.nla_tracks:t.mute=True
 bpy.context.view_layer.update()
 pts=[mesh.matrix_world@v.co for v in mesh.data.vertices]
 report={'bounds':[[min(p[i] for p in pts),max(p[i] for p in pts)] for i in range(3)],'matrix':[list(r) for r in mesh.matrix_world], 'bones':{b.name:{'head':list(arm.matrix_world@b.head_local),'tail':list(arm.matrix_world@b.tail_local)} for b in arm.data.bones},'vertex_groups':[g.name for g in mesh.vertex_groups]}
 (root/f'{sex}_inspect.json').write_text(json.dumps(report,indent=2))
 print(sex,json.dumps(report))
