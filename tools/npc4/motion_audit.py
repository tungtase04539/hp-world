"""Sample real clip foot/root transforms without opening a renderer."""
import bpy,json,math
from pathlib import Path
R=Path('C:/Users/Admin/hp-world-work/npc4');plans=json.loads((R/'plan.json').read_text());report=[]
for id,p in plans.items():
 f=R/'web/near'/f'{id}_look0_face0.glb'
 if not f.exists():continue
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f))
 arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE');role=p.get('role','Carry')
 for track in arm.animation_data.nla_tracks:track.mute=True
 action=next(a for a in bpy.data.actions if a.name==role);arm.animation_data.action=action;arm.animation_data.action_slot=action.slots[0]
 start,end=action.frame_range;names=['LeftFoot','LeftToeBase','RightFoot','RightToeBase','Hips'];points={n:[] for n in names}
 for i in range(48):
  bpy.context.scene.frame_set(round(start+(end-start)*i/47));bpy.context.view_layer.update()
  for name in names:points[name].append(list(arm.matrix_world@arm.pose.bones[name].head))
 ranges={n:{'horizontalRange':math.hypot(max(p[0] for p in v)-min(p[0] for p in v),max(p[1] for p in v)-min(p[1] for p in v)),'verticalRange':max(p[2] for p in v)-min(p[2] for p in v)} for n,v in points.items()}
 static=id in ['P1','P2','P4','P6'];value=max(v['horizontalRange'] for n,v in ranges.items() if n!='Hips')
 report.append({'id':id,'clip':role,'samples':48,'markers':ranges,'staticClip':static,'maxFootHorizontalRange':value,'rangeOver5cm':static and value>.05,'note':'Marker motion range is a screening measurement, not a measured stance-phase slip or contact pass.'})
(R/'motion_audit.json').write_text(json.dumps(report,indent=2));print('NPC4_MOTION_AUDIT',json.dumps([{k:v for k,v in x.items() if k in ['id','clip','maxFootHorizontalRange','rangeOver5cm']} for x in report]))

assert len(report)==6 and all(not x['rangeOver5cm'] for x in report), 'Stationary foot motion screening failed'
