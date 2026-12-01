"""Render actual exported NPC4 GLBs; GPU invocation must hold gpulock."""
import bpy,sys,json,math,os
from pathlib import Path
from mathutils import Vector,Matrix
ROOT=Path('C:/Users/Admin/hp-world-work/npc4')
probe='--probe' in sys.argv
id=sys.argv[sys.argv.index('--')+1]
mode=sys.argv[sys.argv.index('--')+2] if len(sys.argv)>sys.argv.index('--')+2 else 'still'
sc=bpy.context.scene

def load(file):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(file))
 global sc,arm,meshes,h,z0,cz,cam
 sc=bpy.context.scene
 arm=next(o for o in sc.objects if o.type=='ARMATURE')
 meshes=[o for o in sc.objects if o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers)]
 for o in sc.objects:
  if o.type=='MESH' and o not in meshes:o.hide_render=True
 # glTF may activate a seated first clip on import. Contact views need
 # actual rest-pose bounds before the camera and face crop are calculated.
 if mode=='still':arm.data.pose_position='REST';bpy.context.view_layer.update()
 graph=bpy.context.evaluated_depsgraph_get()
 pts=[o.evaluated_get(graph).matrix_world@Vector(p) for o in meshes for p in o.evaluated_get(graph).bound_box]
 z0=min(p.z for p in pts);h=max(p.z for p in pts)-z0;cz=z0+h*.5
 sc.render.engine='BLENDER_EEVEE';sc.render.resolution_x=360;sc.render.resolution_y=540;sc.render.resolution_percentage=100
 sc.render.image_settings.file_format='PNG';sc.render.fps=12;sc.view_settings.exposure=-0.6
 if os.environ.get('HPW_NPC4_CPU')=='1':
  sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=16;sc.cycles.use_denoising=True;sc.render.threads_mode='FIXED';sc.render.threads=8
 sc.world=bpy.data.worlds.new('Studio');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.24,.26,.29,1)
 sc.world.node_tree.nodes['Background'].inputs[1].default_value=.55
 bpy.ops.mesh.primitive_plane_add(size=30,location=(0,0,z0-.005));floor=bpy.context.object
 fm=mat('floor',(.18,.19,.21,1));floor.data.materials.append(fm)
 for name,loc,power,size in [('Key',(2,-3,3.5),650,3),('Fill',(-3,-2,2),350,3),('Rim',(1,3,3),450,2)]:
  d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size
  o=bpy.data.objects.new(name,d);sc.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector((0,0,cz))-o.location).to_track_quat('-Z','Y').to_euler()
 d=bpy.data.cameras.new('Camera');cam=bpy.data.objects.new('Camera',d);sc.collection.objects.link(cam);sc.camera=cam;d.type='ORTHO';d.ortho_scale=h*1.2
 camera(0)
 arm.animation_data.action=None
 for tr in arm.animation_data.nla_tracks:tr.mute=True

def mat(name,color):
 m=bpy.data.materials.new(name);m.diffuse_color=color;m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=color
 return m

def camera(angle,face=False):
 target=Vector((0,0,z0+h*(.92 if face else .52)))
 cam.location=(math.sin(angle)*h*3,-math.cos(angle)*h*3,target.z+h*.04)
 cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=h*(.29 if face else 1.22)

def cube(name,loc,scale,color):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.scale=scale;o.data.materials.append(mat(name,color));return o

def ball(name,loc,scale,color):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=6,radius=1,location=loc);o=bpy.context.object;o.name=name;o.scale=scale;o.data.materials.append(mat(name,color));return o

def helmet(name,color):
 count=24;rings=7;vertices=[(0,0,1)]
 for row in range(rings):
  theta=(row+1)*1.8/rings
  vertices.extend((math.sin(theta)*math.cos(i*math.tau/count),math.sin(theta)*math.sin(i*math.tau/count),math.cos(theta)) for i in range(count))
 faces=[(0,1+i,1+(i+1)%count) for i in range(count)]
 faces.extend((1+row*count+i,1+row*count+(i+1)%count,1+(row+1)*count+(i+1)%count,1+(row+1)*count+i) for row in range(rings-1) for i in range(count))
 mesh=bpy.data.meshes.new(name+'Shell');mesh.from_pydata(vertices,[],faces);mesh.update()
 ob=bpy.data.objects.new(name,mesh);sc.collection.objects.link(ob);ob.data.materials.append(mat(name,color))
 for face in mesh.polygons:face.use_smooth=True
 shell=ob.modifiers.new('Helmet shell thickness','SOLIDIFY');shell.thickness=.045
 return ob

def soup_bowl():
 profile=[(0,-.055),(.055,-.055),(.10,0),(.115,.045),(.105,.045),(.095,0),(.05,-.045),(0,-.045)];count=16
 vertices=[(radius*math.cos(i*math.tau/count),radius*math.sin(i*math.tau/count),z) for radius,z in profile for i in range(count)]
 faces=[(row*count+i,row*count+(i+1)%count,(row+1)*count+(i+1)%count,(row+1)*count+i) for row in range(len(profile)-1) for i in range(count)]
 mesh=bpy.data.meshes.new('OriginalSoupBowl');mesh.from_pydata(vertices,[],faces);mesh.update()
 ob=bpy.data.objects.new('Bowl',mesh);sc.collection.objects.link(ob);ob.data.materials.append(mat('Ceramic',(.8,.78,.68,1)));return ob

def guitar_body():
 half=[(0,.29),(.11,.28),(.16,.20),(.145,.11),(.10,.035),(.145,-.04),(.21,-.14),(.215,-.24),(.15,-.32),(0,-.35)]
 outline=half+[(-x,z) for x,z in half[-2:0:-1]];n=len(outline)
 vertices=[(x,y,z) for y in [-.065,.065] for x,z in outline]
 faces=[tuple(range(n-1,-1,-1)),tuple(range(n,n*2))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 mesh=bpy.data.meshes.new('OriginalAcousticBody');mesh.from_pydata(vertices,[],faces);mesh.update()
 ob=bpy.data.objects.new('GuitarBody',mesh);sc.collection.objects.link(ob);ob.scale=(.8,.8,.8);ob.data.materials.append(mat('WarmWood',(.42,.18,.055,1)));return ob

def hand(side):
 names=[b for b in arm.pose.bones if side.lower() in b.name.lower() and 'hand' in b.name.lower()]
 if not names:names=[b for b in arm.pose.bones if side.lower() in b.name.lower() and 'forearm' in b.name.lower()]
 return arm.matrix_world@(names[0].head if 'hand' in names[0].name.lower() else names[0].tail) if names else Vector((-.3 if side=='Left' else .3,-.25,cz))

def props():
 objs=[]
 if id=='P1':
  objs=[soup_bowl(),cube('Ladle',(0,0,0),(.018,.018,.25),(.4,.42,.44,1)),ball('LadleCup',(0,0,0),(.04,.035,.012),(.4,.42,.44,1)),ball('Soup',(0,0,0),(.095,.095,.006),(.30,.12,.035,1))]
 elif id in ['P2','P3']:
  objs=[cube('Parcel' if id=='P2' else 'Load',(0,0,0),(.34,.25,.22) if id=='P2' else (.5,.38,.38),(.5,.32,.17,1)),helmet('PlainHelmet' if id=='P2' else 'Hardhat',(.04,.25,.29,1) if id=='P2' else (.85,.36,.025,1))]
 elif id=='P5':
  objs=[cube('Backpack',(0,0,0),(.26,.13,.33),(.025,.13,.20,1))]
 elif id=='P6':
  objs=[guitar_body(),cube('GuitarNeck',(0,0,0),(.05,.04,.42),(.12,.07,.035,1)),ball('SoundHole',(0,0,0),(.045,.003,.045),(.025,.018,.01,1))]
  seat=cube('Seat',(0,0,z0+h*.28),(.44,.38,.055),(.25,.16,.08,1));objs.append(seat)
  for x in [-.17,.17]:
   for y in [-.13,.13]:objs.append(cube('SeatLeg',(x,y,z0+h*.14),(.035,.035,h*.28),(.15,.10,.06,1)))
 return objs

def position(objs):
 l,r=hand('Left'),hand('Right')
 if id=='P1':
  objs[0].location=l+Vector((0,-.04,.025));objs[1].location=r+Vector((0,0,-.09));objs[2].location=r+Vector((0,0,-.21));objs[3].location=objs[0].location+Vector((0,0,.025))
 elif id in ['P2','P3']:
  objs[0].location=(l+r)/2+Vector((0,-.04,-.06))
  if id=='P3':objs[0].scale.x=max(.34,abs(l.x-r.x)+.06)
  body=meshes[0];group=body.vertex_groups.get('Head')
  indices=[v.index for v in body.data.vertices if any(g.group==group.index and g.weight>.3 for g in v.groups)]
  evaluated=body.evaluated_get(bpy.context.evaluated_depsgraph_get());surface=evaluated.to_mesh()
  points=[evaluated.matrix_world@surface.vertices[i].co for i in indices];evaluated.to_mesh_clear()
  top=max(p.z for p in points);bottom=min(p.z for p in points);crown=[p for p in points if p.z>bottom+(top-bottom)*.65]
  xmin,xmax=min(p.x for p in crown),max(p.x for p in crown);ymin,ymax=min(p.y for p in crown),max(p.y for p in crown)
  center=Vector(((xmin+xmax)*.5,(ymin+ymax)*.5+.01,top-.065))
  size=Vector((max(.115,min(.145,(xmax-xmin)*.5+.02)),max(.135,min(.17,(ymax-ymin)*.5+.025)),.12))
  objs[1].matrix_world=Matrix.LocRotScale(center,None,size)
 elif id=='P5':
  for ob,rig in zip(objs,[arm]+peers):
   bone=next(b for b in rig.pose.bones if b.name=='Spine');ob.location=rig.matrix_world@bone.head+Vector((0,.15,-.12))
 elif id=='P6':
  direction=(l-r).normalized();center=r-direction*.08+Vector((0,.02,0))
  angle=math.atan2(direction.x,direction.z)
  objs[0].location=center;objs[0].rotation_euler[1]=angle
  objs[1].location=center+direction*.30;objs[1].rotation_euler[1]=angle
  objs[2].location=center+Vector((0,-.073,0))+direction*.05
  hips=arm.matrix_world@arm.pose.bones['Hips'].head;seat_z=hips.z-.13
  objs[3].location=(hips.x,hips.y,seat_z)
  for ob,(x,y) in zip(objs[4:],[(-.17,-.13),(-.17,.13),(.17,-.13),(.17,.13)]):
   ob.location=(hips.x+x,hips.y+y,z0+(seat_z-z0)*.5);ob.scale.z=seat_z-z0

out=ROOT/('probe' if probe else 'renders')/id;out.mkdir(parents=True,exist_ok=True)
if mode=='still':
 load(ROOT/'web/near'/f'{id}_look0_face0.glb');arm.data.pose_position='REST'
 for name,angle in [('front',0),('side',math.pi/2),('back',math.pi),('q34',math.pi/4),('face',0)]:
  camera(angle,name=='face');sc.render.filepath=str(out/f'{name}.png');bpy.ops.render.render(write_still=True)
 for look in [1,2]:
  load(ROOT/'web/near'/f'{id}_look{look}_face1.glb');arm.data.pose_position='REST';camera(math.pi/6);sc.render.filepath=str(out/f'variant{look}.png');bpy.ops.render.render(write_still=True)
else:
 load(ROOT/'web/near'/f'{id}_look0_face0.glb')
 plan=json.loads((ROOT/'plan.json').read_text())[id]
 role=plan.get('role','Carry' if id=='P3' else 'Walk')
 if id=='P5':role='StudentWalk'
 action=next(a for a in bpy.data.actions if a.name==role or a.name.startswith(role+'.'))
 arm.animation_data.action=action
 if hasattr(arm.animation_data,'action_slot') and action.slots:arm.animation_data.action_slot=action.slots[0]
 start,end=action.frame_range
 os=props();camera(math.pi/8)
 if id=='P4':cam.data.ortho_scale=h*1.65
 if id=='P6':cam.data.ortho_scale=h*1.5
 # Export original local accessories separately; scene placement remains a preview only.
 if os:
  bpy.ops.object.select_all(action='DESELECT')
  for o in os:o.select_set(True)
  dest=ROOT/'props'/f'{id}.glb';dest.parent.mkdir(exist_ok=True)
  bpy.ops.export_scene.gltf(filepath=str(dest),export_format='GLB',use_selection=True,export_animations=False)
 peers=[]
 if id=='P5':
  for index,(look,face) in enumerate([(1,1),(2,0)]):
   old=set(bpy.data.objects)
   bpy.ops.import_scene.gltf(filepath=str(ROOT/'web/near'/f'{id}_look{look}_face{face}.glb'))
   new=set(bpy.data.objects)-old
   peer=next(o for o in new if o.type=='ARMATURE')
   for tr in peer.animation_data.nla_tracks:tr.mute=True
   peer.animation_data.action=None
   track=peer.animation_data.nla_tracks.new();track.name='PreviewGroupWalk'
   strip=track.strips.new('StudentWalk',round(start)-12*(index+1),action);strip.repeat=2
   if hasattr(strip,'action_slot') and action.slots:strip.action_slot=action.slots[0]
   shift=Vector((-.65 if index==0 else .65,.18 if index==0 else -.15,0))
   for o in new:
    if not o.parent:o.location+=shift
    if o.type=='MESH' and not any(m.type=='ARMATURE' for m in o.modifiers):o.hide_render=True
   peers.append(peer)
   os.append(cube('PeerBackpack',(0,0,0),(.25,.13,.31),(.24,.14,.06,1) if index else (.09,.16,.22,1)))
  cam.data.ortho_scale=h*1.75
 frames=out/'motion';frames.mkdir(exist_ok=True)
 foot_samples=[]
 for i in range(1 if probe else 48):
  sc.frame_set(round(start+(end-start)*(.5 if probe else i/47)));bpy.context.view_layer.update()
  foot_samples.append({b.name:list(arm.matrix_world@b.head) for b in arm.pose.bones if any(k in b.name.lower() for k in ['foot','toe'])})
  if os:position(os)
  sc.render.filepath=str(frames/f'{i:04d}.png');bpy.ops.render.render(write_still=True)
 if id in ['P3','P5','P6']:cam.data.ortho_scale=max(cam.data.ortho_scale,h*1.55)
 secondary={'P1':'Walk','P2':'Sit','P3':'Wave','P4':'ElderWalk','P5':'Wave','P6':'Wave'}[id]
 second=next(a for a in bpy.data.actions if a.name==secondary or a.name.startswith(secondary+'.'))
 arm.animation_data.action=second
 if hasattr(arm.animation_data,'action_slot') and second.slots:arm.animation_data.action_slot=second.slots[0]
 if id!='P5':
  for index,o in enumerate(os):o.hide_render=not (id in ['P2','P3'] and index==1)
 a,b=second.frame_range
 if id=='P2':
  sc.frame_set(round(a));bpy.context.view_layer.update();hips=arm.matrix_world@arm.pose.bones['Hips'].head;seat_z=hips.z-.13
  vehicle=[]
  for name,offset,size,color in [('Seat',(0,.08,seat_z),(.29,.45,.06),(.035,.04,.045,1)),('Floorboard',(0,-.1,z0+.28),(.3,.82,.09),(.12,.22,.23,1)),('Shield',(0,-.48,z0+.5),(.31,.13,.48),(.12,.22,.23,1)),('Handlebar',(0,-.52,seat_z+.20),(.58,.035,.035),(.14,.15,.16,1))]:
   vehicle.append(cube('Scooter'+name,(hips.x+offset[0],hips.y+offset[1],offset[2]),size,color))
  for y in [-.56,.40]:
   bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=.21,depth=.075,location=(hips.x,hips.y+y,z0+.21));wheel=bpy.context.object;wheel.rotation_euler[1]=math.pi/2;wheel.data.materials.append(mat('Tire',(.025,.025,.03,1)));vehicle.append(wheel)
  bpy.ops.object.select_all(action='DESELECT')
  for o in vehicle:o.select_set(True)
  bpy.ops.export_scene.gltf(filepath=str(ROOT/'props/P2_parked_scooter.glb'),export_format='GLB',use_selection=True,export_animations=False)
 for i in range(1 if probe else 36):
  sc.frame_set(round(a+(b-a)*(.5 if probe else i/35)));bpy.context.view_layer.update()
  if os and id in ['P2','P3','P5']:position(os)
  sc.render.filepath=str(frames/f'{i+48:04d}.png');bpy.ops.render.render(write_still=True)
 (out/'motion.json').write_text(json.dumps({'role':role,'source_frames':[start,end],'frames':84,'fps':12,'secondary':secondary,'props':'procedural preview, hand-positioned each frame; needs contact review','feet':foot_samples}))
(out/'render_device.json').write_text(json.dumps({'engine':sc.render.engine,'device':sc.cycles.device if sc.render.engine=='CYCLES' else 'GPU','samples':sc.cycles.samples if sc.render.engine=='CYCLES' else None,'threads':sc.render.threads,'resolution':[sc.render.resolution_x,sc.render.resolution_y]}))
print('NPC4_RENDERED',id,mode)
