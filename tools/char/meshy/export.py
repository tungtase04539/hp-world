"""Build web tiers from Meshy animation GLB without rebinding the skin.
Run Blender --background --python export.py -- male|female.
"""
from pathlib import Path
import bpy, sys, json, math
import struct
import numpy as np
ROOT=Path('C:/Users/Admin/hp-world-work/meshy')
sex=sys.argv[sys.argv.index('--')+1]
plan=json.loads((ROOT/'selection.json').read_text())
source=Path(plan[sex]['animation_glb'])
def mesh_arrays(path):
    blob=Path(path).read_bytes()
    length=struct.unpack_from('<I',blob,12)[0]
    g=json.loads(blob[20:20+length]); raw=blob[28+length:]
    assert len(g['meshes'])==1 and len(g['meshes'][0]['primitives'])==1
    primitive=g['meshes'][0]['primitives'][0]
    def read(index):
        a=g['accessors'][index];v=g['bufferViews'][a['bufferView']]
        width={'VEC2':2,'VEC3':3,'SCALAR':1}[a['type']]
        dtype=np.dtype({5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']])
        return np.ndarray((a['count'],width),dtype=dtype,buffer=raw,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',width*dtype.itemsize),dtype.itemsize)).copy()
    return read(primitive['attributes']['TEXCOORD_0']),read(primitive['indices'])
rig_receipt=json.loads((ROOT/'out'/f'{sex}_rig'/'result.json').read_text())
rig_glb=next(Path(f) for f in rig_receipt['files'] if 'rigged_character_glb_url' in f and f.endswith('.glb'))
for actual,expected in zip(mesh_arrays(source),mesh_arrays(rig_glb)):
    assert actual.shape==expected.shape and np.allclose(actual,expected,rtol=0,atol=1e-6), 'Animation changed UV/topology; cannot safely restore PBR'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
animation_objects=set(bpy.data.objects)
animation_actions=set(bpy.data.actions)
bpy.ops.import_scene.gltf(filepath=str(rig_glb))
temporary_objects=set(bpy.data.objects)-animation_objects
material_source=next(o for o in temporary_objects if o.type=='MESH' and len(o.data.materials) and any(m.type=='ARMATURE' for m in o.modifiers))
assert len(material_source.data.materials)==1
restored_material=material_source.data.materials[0]
for ob in animation_objects:
    if ob.type=='MESH' and any(m.type=='ARMATURE' for m in ob.modifiers):
        ob.data.materials.clear()
        ob.data.materials.append(restored_material)
for ob in temporary_objects:
    bpy.data.objects.remove(ob,do_unlink=True)
for action in set(bpy.data.actions)-animation_actions:
    if action.users==0:
        bpy.data.actions.remove(action)
restored_maps={'source_rig_glb':str(rig_glb),'maps':'Original embedded PNG baseColor, normal, metallicRoughness'}
rigs=[o for o in bpy.data.objects if o.type=='ARMATURE']
assert len(rigs)==1, f'Expected one rig, got {len(rigs)}'
rig=rigs[0]
meshes=[o for o in bpy.data.objects if o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers)]
assert meshes and all(any(m.type=='ARMATURE' for m in o.modifiers) for o in meshes)
for ob in meshes:
    # Skin modifier retains the rig; flatten only the object hierarchy, preserving
    # the world transform so the glTF skinned mesh can be a scene root.
    world=ob.matrix_world.copy()
    ob.parent=None
    ob.matrix_world=world
renames={'Idle':'Idle','Casual Walk':'Walk','Run 2':'Run','Big Wave Hello':'Wave','Phone Call Gesture':'Phone',
'Chair Sit Idle Female':'Sit','Chair Sit Idle Male':'Sit','Sit to Stand Transition Female':'Stand','Sit to Stand Transition Male':'Stand','Step to Sit Transition':'SitDown'}
renames.update({'Casual_Walk':'Walk','Run_02':'Run','Big_Wave_Hello':'Wave','Phone_Call_Gesture':'Phone','Chair_Sit_Idle_F':'Sit','Chair_Sit_Idle_M':'Sit','Sit_to_Stand_Transition_F':'Stand','Sit_to_Stand_Transition_M':'Stand','Step_to_Sit_Transition':'SitDown'})
tracks=list(rig.animation_data.nla_tracks)
if plan[sex].get('gender_v2'):
    renames={n:n for n in ['Idle','Walk','WalkHappy','Run','Wave','Phone','SitDown','Sit','Stand','Pocket','HairTuck']}
for tr in tracks:
    for old,new in renames.items():
        if tr.name==old or tr.name.startswith(old+'.'):
            tr.name=new
            for strip in tr.strips:
                strip.name=new
                if strip.action: strip.action.name=new
            break
expected={'Idle','Walk','Run','Wave','Phone','Sit','Stand','SitDown'}
if plan[sex].get('gender_v2'): expected.add('Pocket' if sex=='male' else 'HairTuck')
if plan[sex].get('walk_v3'): expected.add('WalkHappy')
assert len(tracks)==len(expected), [(tr.name,len(tr.strips)) for tr in tracks]
assert expected=={tr.name for tr in tracks}, [tr.name for tr in tracks]
rig.animation_data.action=None
for tr in tracks: tr.mute=False
# Record the actual rest-frame transforms: name correspondence alone cannot retarget rotations.
bones=[]
for b in rig.data.bones:
    bones.append({'name':b.name,'parent':b.parent.name if b.parent else None,'head':list(b.head_local),'tail':list(b.tail_local),'matrix_local':[list(r) for r in b.matrix_local]})
(ROOT/f'{sex}_skeleton.json').write_text(json.dumps(bones,indent=2))
images={node.image for node in restored_material.node_tree.nodes if node.type=='TEX_IMAGE' and node.image}
tri=lambda:sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in meshes)
initial=tri()
report={'source':str(source),'source_triangles':initial,'bones':len(bones),'clips':[tr.name for tr in tracks],'restored_pbr_maps':restored_maps,'uv_topology_equivalent':True,'tiers':{}}
for tier,limit,size in [('full',29900,2048),('lite',14900,1024)]:
    current=tri()
    if current>limit:
        for ob in meshes:
            bpy.context.view_layer.objects.active=ob
            ob.select_set(True)
            mod=ob.modifiers.new('Web triangle budget','DECIMATE')
            mod.ratio=limit/current
            while ob.modifiers.find(mod.name)>0:
                bpy.ops.object.modifier_move_up(modifier=mod.name)
            bpy.ops.object.modifier_apply(modifier=mod.name)
            ob.select_set(False)
    for im in images:
        if im.size[0]>size or im.size[1]>size:
            im.scale(size,size)
        im.file_format='PNG'
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True)
    for ob in meshes: ob.select_set(True)
    bpy.context.view_layer.objects.active=rig
    out=ROOT/'web'/tier
    out.mkdir(parents=True,exist_ok=True)
    dest=out/('N1_Nam.glb' if sex=='male' else 'N1_Nu.glb')
    bpy.ops.export_scene.gltf(filepath=str(dest),export_format='GLB',use_selection=True,export_animation_mode='NLA_TRACKS',export_skins=True,export_animations=True,export_yup=True,export_def_bones=False,export_force_sampling=True,export_image_format='AUTO',export_tangents=True)
    report['tiers'][tier]={'triangles':tri(),'texture_dimensions':{im.name:list(im.size) for im in images},'path':str(dest),'bytes':dest.stat().st_size}
    assert tri()<=30000 if tier=='full' else tri()<=15000
(ROOT/f'{sex}_export.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report))
