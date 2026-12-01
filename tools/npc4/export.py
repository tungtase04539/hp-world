"""Export NPC4 sources, LODs and two geometry faces without rebinding skin."""
import bpy,json,sys,math
from pathlib import Path
from mathutils import Vector
ROOT=Path('C:/Users/Admin/hp-world-work/npc4')
id=sys.argv[sys.argv.index('--')+1]
s=json.loads((ROOT/'characters'/f'{id}.json').read_text())
find=lambda r,key: next(f for f in r['r']['files'] if key in f and f.endswith('.glb'))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT/f'{id}_merged.glb'))
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers)]
assert len(meshes)==1
body=meshes[0]
# Restore original rig PBR; animation service can strip non-color maps.
existing=set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=find(s['rig'],'rigged_character_glb_url'))
extra=set(bpy.data.objects)-existing
source=next(o for o in extra if o.type=='MESH' and len(o.data.materials))
assert len(source.data.vertices)==len(body.data.vertices)
assert len(source.data.loops)==len(body.data.loops)
assert all((a.uv-b.uv).length<1e-5 for a,b in zip(source.data.uv_layers.active.data,body.data.uv_layers.active.data))
materials=[source.data.materials[0]]
for o in extra:bpy.data.objects.remove(o,do_unlink=True)
for v in [1,2]:
 existing=set(bpy.data.objects)
 bpy.ops.import_scene.gltf(filepath=find(s['variant'+str(v)],'model_url'))
 extra=set(bpy.data.objects)-existing
 ob=next(o for o in extra if o.type=='MESH' and len(o.data.materials))
 # Rigging may split seam vertices; per-corner UV/topology is authoritative.
 assert len(ob.data.loops)==len(body.data.loops)
 assert all((a.uv-b.uv).length<1e-5 for a,b in zip(ob.data.uv_layers.active.data,body.data.uv_layers.active.data)),'Retexture changed UV'
 materials.append(ob.data.materials[0])
 for o in extra:bpy.data.objects.remove(o,do_unlink=True)
# Preserve object world transform when flattening.
w=body.matrix_world.copy();body.parent=None;body.matrix_world=w
# Analytic leg correction uses joint heads, never glTF-imported bone tails.
if id in ['P4','P7'] and any(a.name=='Exercise' for a in bpy.data.actions):
 action=next(a for a in bpy.data.actions if a.name=='Exercise')
 for tr in arm.animation_data.nla_tracks:tr.mute=True
 arm.animation_data.action=action;arm.animation_data.action_slot=action.slots[0]
 first,last=[round(v) for v in action.frame_range];scene=bpy.context.scene
 cache={}
 for frame in range(first,last+1):
  scene.frame_set(frame);bpy.context.view_layer.update()
  cache[frame]={b.name:b.matrix_basis.copy() for b in arm.pose.bones}
 # Keep the gentle first half and reverse it; discard the unwanted deep
 # squat that the motion service put at the end despite the prompt.
 original=cache
 cache={frame:original[first+min(frame-first,last-frame)] for frame in range(first,last+1)}
 scene.frame_set(first);bpy.context.view_layer.update()
 world=lambda b:arm.matrix_world@b.matrix
 point=lambda b:arm.matrix_world@b.head
 anchors={side:world(arm.pose.bones[side+'Foot']).copy() for side in ['Left','Right']}
 from mathutils import Matrix
 def rotate_joint(bone,old,new):
  delta=old.rotation_difference(new).to_matrix().to_4x4();origin=point(bone)
  bone.matrix=arm.matrix_world.inverted()@Matrix.Translation(origin)@delta@Matrix.Translation(-origin)@world(bone)
  bpy.context.view_layer.update()
 for frame in range(first,last+1):
  scene.frame_set(frame)
  for name,basis in cache[frame].items():arm.pose.bones[name].matrix_basis=basis
  bpy.context.view_layer.update()
  # A small pelvis correction keeps both targets reachable without stretching.
  dz=0.0
  for side in ['Left','Right']:
   up,leg,foot=[arm.pose.bones[side+n] for n in ['UpLeg','Leg','Foot']]
   hip,knee,ankle=point(up),point(leg),point(foot);target=anchors[side].translation
   length=(knee-hip).length+(ankle-knee).length-.005
   horizontal=(hip.xy-target.xy).length
   maximum=target.z+math.sqrt(max(.0001,length*length-horizontal*horizontal))
   dz=min(dz,maximum-hip.z)
  hips=arm.pose.bones['Hips']
  if dz<0:
   m=world(hips);m.translation.z+=dz;hips.matrix=arm.matrix_world.inverted()@m;bpy.context.view_layer.update()
  for side in ['Left','Right']:
   up,leg,foot=[arm.pose.bones[side+n] for n in ['UpLeg','Leg','Foot']]
   hip,knee,ankle=point(up),point(leg),point(foot);target=anchors[side].translation
   u,l=(knee-hip).length,(ankle-knee).length;axis=target-hip;distance=axis.length;axis.normalize()
   distance=min(distance,u+l-.00001);along=(u*u-l*l+distance*distance)/(2*distance)
   bend=(knee-hip)-axis*(knee-hip).dot(axis)
   if bend.length<1e-6:bend=Vector((0,-1,0))-axis*Vector((0,-1,0)).dot(axis)
   desired=hip+axis*along+bend.normalized()*math.sqrt(max(0,u*u-along*along))
   rotate_joint(up,knee-hip,desired-hip)
   rotate_joint(leg,point(foot)-point(leg),target-point(leg))
   current=world(foot);location=current.translation.copy();scale=current.to_scale()
   foot.matrix=arm.matrix_world.inverted()@Matrix.LocRotScale(location,anchors[side].to_quaternion(),scale)
   bpy.context.view_layer.update()
   for bone in [up,leg,foot]:
    bone.rotation_mode='QUATERNION'
    for channel in ['location','rotation_quaternion','scale']:bone.keyframe_insert(data_path=channel,frame=frame,group=bone.name)
  for bone in arm.pose.bones:
   bone.rotation_mode='QUATERNION'
   for channel in ['location','rotation_quaternion','scale']:bone.keyframe_insert(data_path=channel,frame=frame,group=bone.name)
arm.animation_data.action=None
for tr in arm.animation_data.nla_tracks:tr.mute=False
clips=[tr.name for tr in arm.animation_data.nla_tracks]
report={'id':id,'bones':len(arm.data.bones),'clips':clips,'uv_verified':True,'exports':[]}
base=body.data.copy()
for face in [0,1]:
 for look,material in enumerate(materials):
  for tier,limit,tex in [('near',6900,1024),('lod',1900,512)]:
   material=materials[look].copy()
   body.data=base.copy();body.data.materials.clear();body.data.materials.append(material)
   # Distinct jaw/cheek geometry, smoothly constrained to the head region.
   if face:
    vs=body.data.vertices;zmax=max(v.co.z for v in vs);zmin=min(v.co.z for v in vs);h=zmax-zmin
    for v in vs:
     t=(v.co.z-(zmin+h*.86))/(h*.14)
     if t>0:
      blend=math.sin(math.pi*min(t,1))**2
      v.co.x*=1+.10*blend
      v.co.y+=h*.008*blend
   bpy.ops.object.select_all(action='DESELECT');body.select_set(True);bpy.context.view_layer.objects.active=body
   tris=sum(len(p.vertices)-2 for p in body.data.polygons)
   if tris>limit:
    mod=body.modifiers.new('NPC triangle budget','DECIMATE');mod.ratio=(limit-50)/tris
    while body.modifiers.find(mod.name)>0:bpy.ops.object.modifier_move_up(modifier=mod.name)
    bpy.ops.object.modifier_apply(modifier=mod.name)
   for node in material.node_tree.nodes:
    if node.type=='TEX_IMAGE' and node.image:
     target=tex//2 if any(k in node.image.name.lower() for k in ['normal','roughness','metallic']) else tex
     if max(node.image.size)>target:
      node.image=node.image.copy();node.image.scale(target,target)
   for v in body.data.vertices:
    gs=sorted([(g.group,g.weight) for g in v.groups],key=lambda g:g[1],reverse=True)
    for index,weight in gs[4:]:body.vertex_groups[index].remove([v.index])
    total=sum(weight for index,weight in gs[:4])
    if total:
     for index,weight in gs[:4]:body.vertex_groups[index].add([v.index],weight/total,'REPLACE')
   arm.select_set(True);bpy.context.view_layer.objects.active=arm
   dest=ROOT/'web'/tier/f'{id}_look{look}_face{face}.glb';dest.parent.mkdir(parents=True,exist_ok=True)
   temporary=dest.with_name(dest.stem+'.building.glb')
   bpy.ops.export_scene.gltf(filepath=str(temporary),export_format='GLB',use_selection=True,export_animation_mode='NLA_TRACKS',export_skins=True,export_animations=True,export_yup=True,export_tangents=True)
   temporary.replace(dest)
   triangles=sum(len(p.vertices)-2 for p in body.data.polygons)
   assert triangles<=limit
   report['exports'].append({'look':look,'face':face,'tier':tier,'triangles':triangles,'materials':len(body.data.materials),'baseColorSize':tex,'normalOrmSize':tex//2,'bytes':dest.stat().st_size,'file':str(dest)})
(ROOT/f'{id}_export.json').write_text(json.dumps(report,indent=2))
print('NPC4_EXPORTED',id)
