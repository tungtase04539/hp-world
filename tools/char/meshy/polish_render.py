"""Matched N1 polish crops. Execute Blender only through the GPU lock.

Arguments after --: before-male after-male before-female after-female output-dir.
All camera definitions come from BEFORE geometry and are reused unchanged.
"""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector


def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = 30  # Set before import: glTF seconds become Blender frames.
    bpy.ops.import_scene.gltf(filepath=str(path))
    arm = next(o for o in sc.objects if o.type == 'ARMATURE')
    meshes = [o for o in sc.objects if o.type == 'MESH' and
              any(m.type == 'ARMATURE' and m.object == arm for m in o.modifiers)]
    assert meshes, 'No skinned meshes'
    for ob in sc.objects:
        if ob.type == 'MESH' and ob not in meshes:
            ob.hide_render = True
    rest(arm)
    return sc, arm, meshes


def rest(arm):
    ad = arm.animation_data_create()
    ad.action = None
    for tr in ad.nla_tracks:
        tr.mute = True
    for bone in arm.pose.bones:
        bone.matrix_basis = Matrix.Identity(4)
    bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()


def wave(arm):
    rest(arm)
    ad = arm.animation_data
    action = bpy.data.actions.get('Wave')
    if action is None:
        tracks = [t for t in ad.nla_tracks if t.name == 'Wave']
        assert len(tracks) == 1 and len(tracks[0].strips), 'Wave action missing'
        action = tracks[0].strips[0].action
    assert action is not None, 'Wave action missing'
    ad.action = action
    if hasattr(ad, 'action_slot') and getattr(action, 'slots', None) and len(action.slots):
        ad.action_slot = action.slots[0]
    bpy.context.scene.frame_set(43)
    arm.update_tag(refresh={'OBJECT', 'DATA', 'TIME'})
    bpy.context.view_layer.update()
    bpy.context.evaluated_depsgraph_get().update()


def points(meshes, group=None):
    deps = bpy.context.evaluated_depsgraph_get()
    deps.update()
    result = []
    for ob in meshes:
        evaluated = ob.evaluated_get(deps)
        data = evaluated.to_mesh()
        try:
            assert len(data.vertices) == len(ob.data.vertices), 'Unexpected evaluation topology'
            group_ids = {g.index for g in ob.vertex_groups if g.name == group}
            for source, vertex in zip(ob.data.vertices, data.vertices):
                if group is None or sum(g.weight for g in source.groups if g.group in group_ids) > .5:
                    result.append(evaluated.matrix_world @ vertex.co)
        finally:
            evaluated.to_mesh_clear()
    assert result, f'Empty geometry group: {group}'
    return result


def bounds(pts):
    return (Vector(tuple(min(p[i] for p in pts) for i in range(3))),
            Vector(tuple(max(p[i] for p in pts) for i in range(3))))


def camera_def(target, scale, yaw, pose='rest'):
    target = Vector(target)
    angle = math.radians(yaw)
    location = target + Vector((math.sin(angle)*4, -math.cos(angle)*4, 0))
    return {'target': list(target), 'location': list(location),
            'ortho_scale': scale, 'yaw': yaw, 'pose': pose,
            'frame': 43 if pose == 'Wave' else 0}


def define_views(arm, meshes, sex):
    rest_points = points(meshes)
    lo, hi = bounds(rest_points)
    height = hi.z-lo.z
    head_lo, head_hi = bounds(points(meshes, 'Head'))
    face_target = Vector(((head_lo.x+head_hi.x)/2, head_lo.y,
                          lo.z+height*.925))
    hand_lo, hand_hi = bounds(points(meshes, 'LeftHand'))
    hand_target = (hand_lo+hand_hi)/2
    hand_scale = max(hand_hi-hand_lo)*1.65
    views = {'face_front': camera_def(face_target, height*.20, 0),
             'face_q34': camera_def(face_target, height*.20, -35),
             'hand_front': camera_def(hand_target, hand_scale, 0),
             'hand_q34': camera_def(hand_target, hand_scale, -35)}
    if sex == 'Nu':
        hair_target = (head_lo+head_hi)/2
        hair_scale = max(max(head_hi-head_lo)*1.2, height*.42)
        hair_target.z = lo.z+height*.84
        views['hair_side'] = camera_def(hair_target, hair_scale, -90)
        views['hair_back'] = camera_def(hair_target, hair_scale, 180)
    wave(arm)
    # Retargeted helper-bone heads need not agree with the visible skin. Pick
    # the raised side from evaluated hand vertices, then follow a REST garment
    # patch through the actual armature deformation to find its visible axilla.
    hand_centres = {}
    for side in ('Left', 'Right'):
        hand_points = points(meshes, side+'Hand')
        hand_centres[side] = sum(hand_points, Vector())/len(hand_points)
    raised = max(hand_centres, key=lambda side: hand_centres[side].z)
    rest(arm)
    raised_rest_hand = points(meshes, raised+'Hand')
    side_sign = 1 if sum(p.x for p in raised_rest_hand) > 0 else -1
    patch_indices = [i for i, p in enumerate(rest_points)
                     if .10*height < side_sign*p.x < .20*height
                     and lo.z+.67*height < p.z < lo.z+.80*height]
    assert patch_indices, 'No rest-world axilla garment patch'
    wave(arm)
    posed_points = points(meshes)
    target = sum((posed_points[i] for i in patch_indices), Vector())/len(patch_indices)
    views['axilla_wave'] = camera_def(target, height*.29, 0, 'Wave')
    wlo, whi = bounds(points(meshes))
    views['wide_wave'] = camera_def((wlo+whi)/2,
                                   max(whi.z-wlo.z, whi.x-wlo.x)*1.12, 0, 'Wave')
    return views, {'height': height, 'bounds': [list(lo), list(hi)],
                   'raised_arm': raised, 'wave_frame': 43,
                   'wave_evaluated_bounds': [list(wlo), list(whi)],
                   'wave_pose_method': 'direct Wave action, first action slot, NLA muted',
                   'hand_centres_wave': {k: list(v) for k, v in hand_centres.items()},
                   'axilla_target_method': 'mean evaluated skin of matching rest-world garment patch',
                   'axilla_patch_vertices': len(patch_indices)}


def setup(sc, height):
    for engine in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
        try:
            sc.render.engine = engine
            break
        except TypeError:
            pass
    sc.render.resolution_x = sc.render.resolution_y = 600
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.film_transparent = False
    sc.world = bpy.data.worlds.new('Neutral world')
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (.19, .20, .22, 1)
    bg.inputs['Strength'].default_value = .65
    try:
        sc.view_settings.view_transform = 'AgX'
    except TypeError:
        pass
    target = Vector((0, 0, height*.7))
    for name, loc, energy, size in [
        ('Key', (2.5, -3.5, 3.5), 650, 3),
        ('Fill', (-3, -2, 2), 350, 3),
        ('Rim', (1, 3, 3), 450, 3),
    ]:
        data = bpy.data.lights.new(name, 'AREA')
        data.energy, data.size = energy, size
        ob = bpy.data.objects.new(name, data)
        sc.collection.objects.link(ob)
        ob.location = loc
        ob.rotation_euler = (target-ob.location).to_track_quat('-Z', 'Y').to_euler()
    data = bpy.data.cameras.new('Matched camera')
    data.type = 'ORTHO'
    cam = bpy.data.objects.new('Matched camera', data)
    sc.collection.objects.link(cam)
    sc.camera = cam
    return cam


def main():
    args = sys.argv[sys.argv.index('--')+1:]
    assert len(args) == 5, 'Expected four GLBs and output directory'
    before_m, after_m, before_f, after_f, output = map(Path, args)
    output.mkdir(parents=True, exist_ok=True)
    receipt = {'fps': 30, 'resolution': [600, 600], 'camera_source': 'before', 'characters': {}}
    for sex, before, after in [('Nam', before_m, after_m), ('Nu', before_f, after_f)]:
        _, arm, meshes = load(before)
        views, meta = define_views(arm, meshes, sex)
        entry = {'before': str(before), 'after': str(after), 'views': views, **meta}
        receipt['characters'][sex] = entry
        for label, path in [('before', before), ('after', after)]:
            sc, arm, meshes = load(path)
            cam = setup(sc, meta['height'])
            for name, definition in views.items():
                wave(arm) if definition['pose'] == 'Wave' else rest(arm)
                target = Vector(definition['target'])
                cam.location = definition['location']
                cam.rotation_euler = (target-cam.location).to_track_quat('-Z', 'Y').to_euler()
                cam.data.ortho_scale = definition['ortho_scale']
                sc.render.filepath = str(output/f'{sex}_{label}_{name}.png')
                bpy.ops.render.render(write_still=True)
                print(f'POLISH_RENDER {sex} {label} {name}', flush=True)
        (output/'camera_receipt.json').write_text(json.dumps(receipt, indent=2), encoding='utf-8')


if __name__ == '__main__':
    main()
