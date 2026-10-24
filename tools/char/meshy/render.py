"""Blender review renderer. Run via render.mjs (GPU lock), never directly.

Arguments after --: GLB output-directory [--height 1.75] [--yaw 0]
Optional --animation renders three samples per action as well as static views.
Meshy glTF Y-up is imported by Blender to Z-up; front is -Y by default.
"""
import argparse
import json
import math
import sys
from pathlib import Path
import bpy
from mathutils import Vector, Matrix

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from n1 import render as R
from materials import relink_source_png

def main():
    p = argparse.ArgumentParser()
    p.add_argument('glb', type=Path); p.add_argument('output', type=Path)
    p.add_argument('--height',type=float,default=1.75)
    p.add_argument('--yaw',type=float,default=0)
    p.add_argument('--animation',action='store_true')
    p.add_argument('--human-material',action='store_true')
    p.add_argument('--views',default='front,q34,side,back,face')
    p.add_argument('--source-png',type=Path,help='Verified same-task, same-UV original PNG map directory')
    args = p.parse_args(sys.argv[sys.argv.index('--')+1:])
    args.output.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(args.glb))
    png_maps = relink_source_png(args.source_png) if args.source_png else None
    if args.human_material:
        for material in bpy.data.materials:
            if not material.use_nodes: continue
            nodes = material.node_tree.nodes; links = material.node_tree.links
            for node in list(nodes):
                if node.type == 'NORMAL_MAP': node.inputs['Strength'].default_value = .25
                if node.type != 'BSDF_PRINCIPLED': continue
                metallic = node.inputs['Metallic']
                for link in list(metallic.links): links.remove(link)
                metallic.default_value = 0
                roughness = node.inputs['Roughness']
                if roughness.links:
                    source = roughness.links[0].from_socket
                    for link in list(roughness.links): links.remove(link)
                    clamp = nodes.new('ShaderNodeMath'); clamp.operation = 'MAXIMUM'
                    links.new(source,clamp.inputs[0]); clamp.inputs[1].default_value = .7
                    links.new(clamp.outputs[0],roughness)
                else: roughness.default_value = max(.7,roughness.default_value)
    objects = list(bpy.context.scene.objects)
    meshes = [o for o in objects if o.type == 'MESH']
    rigs = [o for o in objects if o.type == 'ARMATURE']
    if rigs:
        skinned = [o for o in meshes if any(m.type == 'ARMATURE' for m in o.modifiers)]
        if not skinned: raise RuntimeError('Rigged review has no skinned meshes')
        # Bone-shape helpers can be imported as meshes; they must not alter
        # character normalization or triangle statistics.
        meshes = skinned
    actions = list(bpy.data.actions)
    for rig in rigs:
        if rig.animation_data:
            rig.animation_data.action = None
            for track in rig.animation_data.nla_tracks: track.mute = True
        for bone in rig.pose.bones: bone.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()
    vertices = [o.matrix_world @ Vector(corner) for o in meshes for corner in o.bound_box]
    low = Vector(tuple(min(v[i] for v in vertices) for i in range(3)))
    high = Vector(tuple(max(v[i] for v in vertices) for i in range(3)))
    scale = args.height / (high.z-low.z)
    parent = bpy.data.objects.new('ReviewNormalization',None)
    bpy.context.scene.collection.objects.link(parent)
    for ob in objects:
        if ob.parent is None: ob.parent = parent
    parent.scale = (scale,)*3
    parent.location = (-(low.x+high.x)*scale/2,-(low.y+high.y)*scale/2,-low.z*scale)
    cam = R.setup()
    def shoot(view, angle, filename, animated=False):
        face = view == 'face'
        target = Vector((0,0,(.925 if face else .5)*args.height))
        rad = math.radians(angle+args.yaw)
        distance = 1.25 if face else 4.4
        if animated:
            bpy.context.view_layer.update()
            depsgraph = bpy.context.evaluated_depsgraph_get()
            points = [evaluated.matrix_world @ Vector(corner)
                      for obj in meshes for evaluated in [obj.evaluated_get(depsgraph)]
                      for corner in evaluated.bound_box]
            low = Vector(tuple(min(v[i] for v in points) for i in range(3)))
            high = Vector(tuple(max(v[i] for v in points) for i in range(3)))
            target = (low+high)/2
            right = Vector((math.cos(rad),math.sin(rad),0))
            width = max(v.dot(right) for v in points)-min(v.dot(right) for v in points)
            distance = max(distance,1.15*(high.z-low.z)/.48,1.15*width/(.48*700/1100))
        pos = target + Vector((math.sin(rad)*distance,-math.cos(rad)*distance,0))
        # Wider body canvas keeps API A-pose fingertips in frame while preserving
        # the hybrid review's vertical field of view and character scale.
        R.shoot(str(filename),pos,target,70 if face else 50,(600,640) if face else (700,1100),cam)
    for angle, view in ((0,'front'),(-35,'q34'),(-90,'side'),(180,'back'),(0,'face')):
        if view not in args.views.split(','): continue
        shoot(view,angle,args.output/f'{view}.png')
    frames = []
    if args.animation:
        for rig in rigs:
            rig.animation_data_create()
            for index, action in enumerate(actions):
                rig.animation_data.action = action
                if hasattr(action, 'slots') and len(action.slots):
                    rig.animation_data.action_slot = action.slots[0]
                start,end = action.frame_range
                # Walk export contains repeated strides; thirds of its total
                # duration land on the same gait phase and hide actual motion.
                fractions = (0,.08,.16) if action.name == 'Walk' else (0,.33,.67)
                for sample,fraction in enumerate(fractions):
                    frame = round(start+(end-start)*fraction)
                    bpy.context.scene.frame_set(frame)
                    path = args.output/f'action_{index}_{sample}.png'
                    shoot('q34',-35,path,animated=True)
                    frames.append({'action': action.name,'frame':frame,'path':str(path)})
    report = {'glb':str(args.glb),'triangles':sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in meshes),
              'bones':sum(len(r.data.bones) for r in rigs),'actions':[a.name for a in actions],
              'normalization_scale':scale,'yaw':args.yaw,'human_material':args.human_material,'source_png_maps':png_maps,'frames':frames}
    (args.output/'report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report))

if __name__ == '__main__': main()
