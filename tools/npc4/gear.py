"""Small original removable occupation accessories, local socket coordinates in metres."""
import bpy,json,math
from pathlib import Path
ROOT=Path('C:/Users/Admin/hp-world-work/npc4')
def mat(name,c):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);return m
wood=None
def box(name,xyz,size,m):
 bpy.ops.mesh.primitive_cube_add(size=1,location=xyz);o=bpy.context.object;o.name=name;o.scale=size;o.data.materials.append(m);return o

def ellipsoid(name,xyz,size,m):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=6,radius=1,location=xyz);o=bpy.context.object;o.name=name;o.scale=size;o.data.materials.append(m);return o

def cyl(name,xyz,r,depth,m):
 bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=r,depth=depth,location=xyz);o=bpy.context.object;o.name=name;o.data.materials.append(m);return o

manifest=[]
for id in ['P1','P2','P3','P4','P5','P6']:
 for gear in [0,1]:
  bpy.ops.wm.read_factory_settings(use_empty=True)
  wood=mat('wood',(.36,.15,.045));cloth=mat('cloth',(.04,.16,.22) if not gear else (.32,.18,.08));gray=mat('steel',(.38,.4,.42));orange=mat('safety',(.8,.35,.03));white=mat('ceramic',(.8,.77,.67));black=mat('dark',(.025,.02,.015))
  slots={}
  if id=='P1':
   ellipsoid('Bowl',(0,0,0),(.11,.11,.055),white);cyl('Soup',(0,0,.04),.095,.006,wood)
   box('LadleHandle',(.28,0,0),(.018,.018,.25),gray);ellipsoid('LadleCup',(.28,0,-.12),(.04,.04,.014),gray)
   if gear:cyl('Pot',(.6,0,0),.17,.2,gray)
   slots={'Bowl':'LeftHand','Soup':'LeftHand','LadleHandle':'RightHand','LadleCup':'RightHand','Pot':'world_counter'}
  elif id=='P2':
   ellipsoid('PlainHelmet',(0,0,0),(.135,.17,.12),cloth);box('HelmetBrim',(0,-.14,-.035),(.24,.10,.025),cloth)
   box('DeliveryBag',(.4,0,0),(.31,.22,.36) if not gear else (.35,.25,.3),cloth);box('Parcel',(.8,0,0),(.25,.2,.18),wood)
   slots={'PlainHelmet':'Head','HelmetBrim':'Head','DeliveryBag':'Spine','Parcel':'both_hands'}
  elif id=='P3':
   ellipsoid('Hardhat',(0,0,0),(.14,.17,.10),orange);ellipsoid('HardhatBrim',(0,0,-.04),(.17,.19,.02),orange)
   box('Load',(.5,0,0),(.44,.32,.32) if not gear else (.38,.35,.27),wood)
   slots={'Hardhat':'Head','HardhatBrim':'Head','Load':'both_hands'}
  elif id=='P4':
   box('FoldedTowel',(0,0,0),(.18,.1,.035),white);cyl('WaterBottle',(.3,0,0),.034,.19,cloth)
   slots={'FoldedTowel':'world_bench','WaterBottle':'world_bench'}
  elif id=='P5':
   box('Backpack',(0,0,0),(.26,.12,.34) if not gear else (.24,.16,.31),cloth)
   for x in [-.09,.09]:box('BackpackStrap',(x,-.075,0),(.025,.025,.34),black)
   slots={'Backpack':'Spine','BackpackStrap':'Spine'}
  else:
   ellipsoid('GuitarLower',(0,0,0),(.19,.065,.21),wood);ellipsoid('GuitarUpper',(0,0,.22),(.14,.06,.15),wood)
   box('GuitarNeck',(0,0,.52),(.055,.04,.42),black);ellipsoid('SoundHole',(0,-.065,.15),(.055,.005,.055),black)
   for x in [-.018,-.011,-.004,.004,.011,.018]:box('String',(x,-.07,.35),(.001,.001,.7),gray)
   box('Stool',(.6,0,0),(.38,.33,.045),wood)
   for x in [-.14,.14]:
    for y in [-.12,.12]:box('StoolLeg',(.6+x,y,-.22),(.025,.025,.44),wood)
   slots={'GuitarLower':'guitar_assembly','GuitarUpper':'guitar_assembly','GuitarNeck':'guitar_assembly','SoundHole':'guitar_assembly','String':'guitar_assembly','Stool':'world_seat','StoolLeg':'world_seat'}
  meshes=[o for o in bpy.context.scene.objects if o.type=='MESH'];tri=sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in meshes)
  dest=ROOT/'gear'/f'{id}_gear{gear}.glb';dest.parent.mkdir(exist_ok=True)
  bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath=str(dest),export_format='GLB',use_selection=True,export_animations=False)
  manifest.append({'id':f'{id}_G{gear}','base':id,'file':str(dest),'triangles':tri,'slots':slots,'note':'Original procedural rigid parts. Exploded assembly layout; socket fitting belongs to per-character work preview.'})
(ROOT/'gear_manifest.json').write_text(json.dumps(manifest,indent=2))
print('NPC4_GEAR',len(manifest))
