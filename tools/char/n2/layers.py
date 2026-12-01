"""C: separate fitted clothing layers on the unmodified N1 body/armature.
No cloth simulation/new bones. Split tunic panels inherit the existing leg joints.
"""
from pathlib import Path
import bpy,sys,json,math,hashlib
from mathutils import Vector,Matrix
ROOT=Path('C:/Users/Admin/hp-world-work/char/n2')
sex=sys.argv[sys.argv.index('--')+1];h=1.75 if sex=='male' else 1.63
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps=30
bpy.ops.import_scene.gltf(filepath=str(ROOT/f'{sex}_B.glb'))
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE')
body=next(o for o in bpy.data.objects if o.type=='MESH' and len(o.vertex_groups))
arm.animation_data.action=None
for tr in arm.animation_data.nla_tracks:tr.mute=True
for b in arm.pose.bones:b.matrix_basis=Matrix.Identity(4)
bpy.context.view_layer.update()
original_vertices=[list(v.co) for v in body.data.vertices]
original_bones={b.name:[list(r) for r in b.matrix_local] for b in arm.data.bones}
# Explicitly keep the original complete body: no estimated hidden anatomy.
body.name='N1_identity_body'
# Samples are original owner-approved fabric pixels, not generated replacement identity.
concept=bpy.data.images.load('C:/Users/Admin/hp-world-work/imgb/final/phuong_do-0.png',check_existing=True)
def clothmat(name,base=None):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Roughness'].default_value=.82;p.inputs['Metallic'].default_value=0
 if base:
  t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=concept;m.node_tree.links.new(t.outputs['Color'],p.inputs['Base Color'])
 else:p.inputs['Base Color'].default_value=(.19,.012,.008,1)
 m.use_backface_culling=False
 return m
fabric=clothmat('PhuongDo_original_concept_fabric',True)
red=clothmat('Scarlet_tailoring')
green=clothmat('Forest_green_pants');green.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.012,.04,.023,1)
def make(name,verts,faces,uvs,weights,mat):
 me=bpy.data.meshes.new(name);me.from_pydata([body.matrix_world.inverted()@Vector(v) for v in verts],[],faces);me.update()
 ob=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(ob);ob.matrix_world=body.matrix_world.copy();me.materials.append(mat)
 layer=me.uv_layers.new(name='UVMap')
 for p in me.polygons:
  p.use_smooth=True
  for li in p.loop_indices:layer.data[li].uv=uvs[me.loops[li].vertex_index]
 for bone in arm.data.bones:ob.vertex_groups.new(name=bone.name)
 for i,w in enumerate(weights):
  for n,v in w.items():
   if v>1e-6:ob.vertex_groups[n].add([i],v,'REPLACE')
 mod=ob.modifiers.new('Same_N1_skeleton','ARMATURE');mod.object=arm
 return ob
layers=[]
# Full long sleeves cover the existing rolled jacket cuffs. Their only deform joints
# are the matching N1 upper arm, forearm and hand; broad cuffs remain independent.
for side,leg in [(1,'Left'),(-1,'Right')]:
 shoulder=arm.matrix_world@arm.data.bones[leg+'Arm'].head_local
 elbow=arm.matrix_world@arm.data.bones[leg+'ForeArm'].head_local
 wrist=arm.matrix_world@arm.data.bones[leg+'Hand'].head_local
 verts=[];faces=[];uv=[];weights=[];nr=20;nc=24
 for j in range(nr+1):
  t=j/nr
  center=shoulder.lerp(elbow,t*2) if t<.5 else elbow.lerp(wrist,(t-.5)*2)
  axis=(elbow-shoulder).normalized() if t<.5 else (wrist-elbow).normalized()
  along=Vector((0,1,0));across=axis.cross(along).normalized()
  radius=(.039 if sex=='female' else .048)*(1-.30*t)
  flare=max(0,(t-.45)/.55)*(.045 if sex=='female' else .008)
  fore=max(0,min(1,(t-.35)/.30));hand=max(0,(t-.90)/.10)*.15
  for i in range(nc+1):
   a=2*math.pi*i/nc;point=center+along*math.cos(a)*(radius+flare)+across*math.sin(a)*(radius+flare)
   verts.append(point);uv.append((i/nc,t));weights.append({leg+'Arm':1-fore,leg+'ForeArm':fore*(1-hand),leg+'Hand':fore*hand})
 for j in range(nr):
  for i in range(nc):
   a=j*(nc+1)+i;faces.append((a,a+1,a+nc+2,a+nc+1))
 layers.append(make(leg+'_long_sleeve',verts,faces,uv,weights,red))
# A closed fitted outer bodice covers the original jacket opening. It follows
# the existing spine chain and uses the approved front/back embroidery pixels.
verts=[];faces=[];uv=[];weights=[];nr=14;nc=48
for j in range(nr+1):
 t=j/nr;z=h*(.575+.215*t)
 width=h*(.111+.012*math.sin(t*math.pi)-.028*max(0,(t-.8)/.2))
 depth=h*(.093-.018*max(0,(t-.8)/.2))
 for i in range(nc+1):
  a=2*math.pi*i/nc;x=width*math.sin(a);y=-depth*math.cos(a)
  verts.append((x,y,z))
  back=math.cos(a)<0
  if sex=='male':px=(1143 if back else 385)+(x/(h*.12))*48;py=210-t*113
  else:px=(1155 if back else 370)+(x/(h*.12))*38;py=666-t*74
  uv.append((px/1536,1-py/1024))
  z1=h*0.62;z2=h*0.69;z3=h*0.755
  if z<z1:wa={'Hips':max(0,(z1-z)/(h*.055)),'Spine02':1-max(0,(z1-z)/(h*.055))}
  elif z<z2:q=(z-z1)/(z2-z1);wa={'Spine02':1-q,'Spine01':q}
  else:q=max(0,min(1,(z-z2)/(z3-z2)));wa={'Spine01':1-q,'Spine':q}
  weights.append(wa)
for j in range(nr):
 for i in range(nc):
  a=j*(nc+1)+i;faces.append((a,a+1,a+nc+2,a+nc+1))
layers.append(make('Embroidered_outer_bodice',verts,faces,uv,weights,fabric))
# Four disconnected panels retain centre/side slits instead of bridging both legs.
for back in [False,True]:
 for side in [-1,1]:
  verts=[];faces=[];uv=[];weights=[];rows=24;cols=16
  for j in range(rows+1):
   t=j/rows;z=h*(.57-t*(.48 if sex=='male' else .525));width=h*(.108+.108*t);depth=h*(.088+.026*t)
   for i in range(cols+1):
    u=i/cols;x=side*h*.006+side*u*width
    y=(1 if back else -1)*(depth*math.sqrt(max(0,1-u*u))+.004*h*math.sin(u*math.pi*8)*t)
    verts.append((x,y,z))
    # Project only the garment rectangle, avoiding reference head/background.
    if sex=='male':px=(1145 if back else 385)+side*u*(40+65*t);py=220+220*t
    else:px=(1160 if back else 370)+side*u*(32+96*t);py=(695+270*t) if back else (735+230*t)
    uv.append((px/1536,1-py/1024))
    hip=max(0,min(1,(z/h-.48)/.09));shin=max(0,min(1,(.32-z/h)/.20))*.92
    leg='Left' if side>0 else 'Right'
    weights.append({'Hips':hip,leg+'UpLeg':(1-hip)*(1-shin),leg+'Leg':(1-hip)*shin})
  for j in range(rows):
   for i in range(cols):
    a=j*(cols+1)+i;f=(a,a+1,a+cols+2,a+cols+1)
    if (side>0)==back:f=f[::-1]
    faces.append(f)
  layers.append(make(('Back' if back else 'Front')+('_Left' if side>0 else '_Right')+'_tunic_panel',verts,faces,uv,weights,fabric))
# Waist belt hides the join, follows original pelvis only.
verts=[];uv=[];weights=[];faces=[]
for row in range(3):
 z=h*(.565+row*.009)
 for i in range(65):
  a=2*math.pi*i/64;verts.append((h*.114*math.sin(a),h*.091*math.cos(a),z));uv.append((i/64,row/2));weights.append({'Hips':1})
for j in range(2):
 for i in range(64):
  a=j*65+i;faces.append((a,a+1,a+66,a+65))
layers.append(make('Separate_scarlet_waist_belt',verts,faces,uv,weights,red))
# Flatten skin object hierarchy, preserving matrix_world (glTF skin root requirement).
for ob in [body]+layers:
 world=ob.matrix_world.copy();ob.parent=None;ob.matrix_world=world
# All original geometry, material identities, bone matrices and clips remain intact.
assert original_vertices==[list(v.co) for v in body.data.vertices]
assert original_bones=={b.name:[list(r) for r in b.matrix_local] for b in arm.data.bones}
arm.animation_data.action=None
for tr in arm.animation_data.nla_tracks:tr.mute=False
bpy.ops.object.select_all(action='DESELECT')
for o in [arm,body]+layers:o.select_set(True)
bpy.context.view_layer.objects.active=body
out=ROOT/f'{sex}_C_layers.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_force_sampling=True,export_skins=True,export_influence_nb=4,export_all_influences=False,export_tangents=True,export_image_format='AUTO')
report={'sex':sex,'height':h,'same_body_vertices_before_export':True,'same_bone_rest_matrices_before_export':True,'layers':[{'name':o.name,'vertices':len(o.data.vertices),'triangles':sum(len(p.vertices)-2 for p in o.data.polygons)} for o in layers],'actions':[a.name for a in bpy.data.actions],'output':str(out),'limitations':['Fitted bodice/sleeves are approximate tailoring, not exact concept reconstruction','Split tunic panels use leg skinning, no cloth dynamics','Hair accessories and trailing translucent cape omitted to preserve N1 hair; visual delta must be reviewed']}
(ROOT/f'{sex}_C_report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report))
