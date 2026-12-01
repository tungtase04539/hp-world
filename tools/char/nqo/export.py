"""NQOC: parameterised N1 export, restoring rig PBR before either tier.
Blender --background --factory-startup --python export.py -- --anim A --rig R
    --tag T --sex male|female --drape none|gown|aodai --out D [--drape-set 1|2|3]
"""
from pathlib import Path
import argparse, json, sys, struct
import bpy
import numpy as np
from mathutils import Vector


def mesh_arrays(path):
    blob = Path(path).read_bytes()
    length = struct.unpack_from('<I', blob, 12)[0]
    g, raw = json.loads(blob[20:20 + length]), blob[28 + length:]
    result = []
    for mesh in g['meshes']:
        for p in mesh['primitives']:
            def read(index):
                a = g['accessors'][index]
                v = g['bufferViews'][a['bufferView']]
                width = {'VEC2': 2, 'VEC3': 3, 'SCALAR': 1}[a['type']]
                dtype = np.dtype({5126: '<f4', 5123: '<u2', 5125: '<u4'}[a['componentType']])
                return np.ndarray((a['count'], width), dtype=dtype, buffer=raw,
                    offset=v.get('byteOffset', 0) + a.get('byteOffset', 0),
                    strides=(v.get('byteStride', width * dtype.itemsize), dtype.itemsize)).copy()
            result += [read(p['attributes']['TEXCOORD_0']), read(p['indices'])]
    return result


def clip_role(name, renames):
    key = name.removeprefix('Armature|').removesuffix('|baselayer')
    for old in sorted(renames, key=lambda s: (-len(s), s)):
        if key.startswith(old):
            return renames[old]
    raise ValueError('NQOC_CLIP_UNMAPPED ' + name)


def normalise(ob):
    for v in ob.data.vertices:
        weights = sorted([(g.group, g.weight) for g in v.groups if g.weight > 1e-8],
                         key=lambda p: (-p[1], p[0]))[:4]
        for g in list(v.groups):
            ob.vertex_groups[g.group].remove([v.index])
        total = sum(w for _, w in weights)
        if not total:
            raise ValueError('NQOC_UNWEIGHTED ' + str(v.index))
        for group, weight in weights:
            ob.vertex_groups[group].add([v.index], weight / total, 'REPLACE')


def drape_weights(ob, rig, kind, parameter_set):
    if kind == 'none':
        return {'kind': kind, 'vertices': 0}
    world = [ob.matrix_world @ v.co for v in ob.data.vertices]
    lo, hi = min(v.z for v in world), max(v.z for v in world)
    height = hi - lo
    hips = rig.matrix_world @ rig.data.bones['Hips'].head_local
    hem = lo + height * (.20 if kind == 'gown' else .13)
    capsules = []
    for name in ['LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg']:
        bone = rig.data.bones[name]
        capsules.append((rig.matrix_world @ bone.head_local, rig.matrix_world @ bone.tail_local))
    def distance(p, a, b):
        d = b - a
        t = max(0, min(1, (p - a).dot(d) / max(d.length_squared, 1e-12)))
        return (p - (a + t * d)).length
    radius = height * {1: .043, 2: .036, 3: .050}[parameter_set]
    upper_limb_groups = {g.index for g in ob.vertex_groups if 'Arm' in g.name or 'Hand' in g.name}
    protected_limb = {v.index for v in ob.data.vertices
                      if sum(g.weight for g in v.groups if g.group in upper_limb_groups) > .25}
    excluded_low_limb = 0
    selected = set()
    for i, p in enumerate(world):
        gap = abs(p.x - hips.x) < height * .035
        if hem <= p.z < hips.z and (gap or all(distance(p, a, b) > radius for a, b in capsules)):
            if i in protected_limb:
                excluded_low_limb += 1
                continue
            selected.add(i)
    # UV seams must share the same smoothing neighbourhood and final weights.
    welded = {}
    for i, point in enumerate(world):
        key = tuple(round(float(v), 5) for v in point)
        welded.setdefault(key, []).append(i)
    groups = list(welded.values())
    group_of = {i: group for group in groups for i in group}
    selected = {i for group in groups if any(j in selected for j in group)
                and not any(j in protected_limb for j in group) for i in group}
    neighbours = [set() for _ in world]
    for edge in ob.data.edges:
        a, b = edge.vertices
        for i in group_of[a]:
            neighbours[i].update(group_of[b])
        for i in group_of[b]:
            neighbours[i].update(group_of[a])
    hips_index = ob.vertex_groups['Hips'].index
    leg = {g.index for g in ob.vertex_groups if g.name in ['LeftLeg', 'RightLeg']}
    upper = {g.index for g in ob.vertex_groups if g.name in ['LeftUpLeg', 'RightUpLeg']}
    weights = [{g.group: g.weight for g in v.groups} for v in ob.data.vertices]
    dominance = {1: .72, 2: .85, 3: .92}[parameter_set]
    upper_maximum = .08 if parameter_set == 3 else .30
    def constrain(w):
        w = {k: v for k, v in w.items() if k not in leg and v > 1e-8}
        total = sum(w.values()) or 1
        w = {k: v / total for k, v in w.items()}
        other = sum(v for k, v in w.items() if k != hips_index)
        factor = min(1, (1 - dominance) / max(other, 1e-12))
        w = {k: min(v * factor, upper_maximum) if k in upper else v * factor
             for k, v in w.items() if k != hips_index}
        w[hips_index] = 1 - sum(w.values())
        return w
    for i in selected:
        weights[i] = constrain(weights[i])
    for _ in range(3):
        updated = dict()
        for i in selected:
            adjacent = sorted(neighbours[i] & selected)
            keys = set(weights[i]) | {k for j in adjacent for k in weights[j]}
            updated[i] = constrain({k: .5 * weights[i].get(k, 0) +
                .5 * sum(weights[j].get(k, 0) for j in adjacent) / max(1, len(adjacent)) for k in keys})
        for group in groups:
            members = [i for i in group if i in updated]
            if not members:
                continue
            keys = {k for i in members for k in updated[i]}
            shared = constrain({k: sum(updated[i].get(k, 0) for i in members) / len(members) for k in keys})
            for i in members:
                weights[i] = shared
    for i in sorted(selected):
        for g in list(ob.data.vertices[i].groups):
            ob.vertex_groups[g.group].remove([i])
        for group, weight in weights[i].items():
            ob.vertex_groups[group].add([i], weight, 'REPLACE')
    return {'kind': kind, 'parameterSet': parameter_set, 'vertices': len(selected),
            'smoothingPasses': 3, 'hipsMinimum': dominance, 'upLegMaximum': upper_maximum,
            'legMaximum': 0, 'capsuleRadiusHeight': radius / height,
            'protectedUpperLimbVertices': len(protected_limb),
            'excludedLowLimbCandidates': excluded_low_limb,
            'limbRule': 'Arm/Hand sum >0.25: preserve original weights for the entire welded group'}


def main():
    p = argparse.ArgumentParser()
    for name in ['anim', 'rig', 'tag', 'out']:
        p.add_argument('--' + name, required=True)
    p.add_argument('--sex', choices=['male', 'female'], required=True)
    p.add_argument('--drape', choices=['none', 'gown', 'aodai'], required=True)
    p.add_argument('--reserve-tris', type=int, choices=[0, 2], default=0)
    p.add_argument('--drape-set', type=int, choices=[1, 2, 3], default=1)
    args = p.parse_args(sys.argv[sys.argv.index('--') + 1:])
    actual, expected = mesh_arrays(args.anim), mesh_arrays(args.rig)
    assert len(actual) == len(expected)
    for a, b in zip(actual, expected):
        assert a.shape == b.shape and np.allclose(a, b, rtol=0, atol=1e-6), 'NQOC_PBR_UV_INDEX_MISMATCH'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # The supplied clips use a 30 Hz key grid. A 24 fps bake adds out-of-strip
    # samples and changes stance windows / endpoints on short locomotion clips.
    bpy.context.scene.render.fps = 30
    bpy.context.scene.render.fps_base = 1.0
    bpy.context.scene.render.engine = 'BLENDER_EEVEE'
    bpy.ops.import_scene.gltf(filepath=str(Path(args.anim).resolve()))
    objects, actions = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=str(Path(args.rig).resolve()))
    temporary = set(bpy.data.objects) - objects
    donor = next(o for o in temporary if o.type == 'MESH' and o.data.materials)
    assert len(donor.data.materials) == 1
    material = donor.data.materials[0]
    images = {n.image for n in material.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image}
    assert len(images) == 3, 'NQOC_PBR_MAP_COUNT'
    meshes = [o for o in objects if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers)]
    for ob in meshes:
        ob.data.materials.clear()
        ob.data.materials.append(material)
        world = ob.matrix_world.copy()
        ob.parent = None
        ob.matrix_world = world
    for ob in temporary:
        bpy.data.objects.remove(ob, do_unlink=True)
    for action in set(bpy.data.actions) - actions:
        if action.users == 0:
            bpy.data.actions.remove(action)
    rigs = [o for o in bpy.data.objects if o.type == 'ARMATURE']
    assert len(rigs) == 1
    rig = rigs[0]
    renames = json.loads(Path(__file__).with_name('clip_names.json').read_text())
    tracks = list(rig.animation_data.nla_tracks)
    nla_timing = []
    for track in tracks:
        role = clip_role(track.name, renames)
        track.name = role
        track.mute = False
        for strip in track.strips:
            # Import starts each source at Blender frame 1. Exporting that empty
            # leading frame changes the stance fit even at the correct FPS.
            start, end = float(strip.frame_start), float(strip.frame_end)
            duration = end - start
            if abs(duration - round(duration)) < 1e-3:
                duration = float(round(duration))
            strip.frame_start = 0.0
            strip.frame_end = duration
            nla_timing.append({'clip': role, 'importStartFrame': start,
                               'exportStartFrame': float(strip.frame_start),
                               'exportEndFrame': float(strip.frame_end),
                               'scale': float(strip.scale)})
            strip.name = role
            if strip.action:
                strip.action.name = role
    roles = {'Idle', 'Walk', 'Run', 'Wave', 'Phone', 'SitDown', 'Sit', 'Stand'}
    if len(tracks) != 8 or {t.name for t in tracks} != roles:
        raise ValueError('NQOC_CLIP_UNMAPPED missing/duplicate ' + str([t.name for t in tracks]))
    rig.animation_data.action = None
    rig.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    drape = [drape_weights(ob, rig, args.drape, args.drape_set) for ob in meshes]
    for ob in meshes:
        normalise(ob)
    rig.data.pose_position = 'POSE'
    def tris():
        return sum(sum(len(p.vertices) - 2 for p in ob.data.polygons) for ob in meshes)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    report = {'tag': args.tag, 'sex': args.sex, 'sourceTriangles': tris(), 'uvIndexEquivalent': True,
              'pbrRestoredFromRig': True, 'joints': len(rig.data.bones), 'bakeFps': bpy.context.scene.render.fps, 'nlaTiming': nla_timing, 'drape': drape, 'tiers': {}}
    for tier, limit, size in [('full', 29900 - args.reserve_tris, 2048), ('lite', 14900 - args.reserve_tris, 1024)]:
        for attempt in range(3):
            current = tris()
            if current <= limit:
                break
            for ob in meshes:
                bpy.context.view_layer.objects.active = ob
                mod = ob.modifiers.new('NQOC triangle budget', 'DECIMATE')
                mod.ratio = (limit - 2 * attempt) / current
                while ob.modifiers.find(mod.name) > 0:
                    bpy.ops.object.modifier_move_up(modifier=mod.name)
                bpy.ops.object.modifier_apply(modifier=mod.name)
                normalise(ob)
        assert tris() <= limit, 'NQOC_TRIANGLE_BUDGET'
        for im in sorted(images, key=lambda i: i.name):
            if tuple(im.size) != (size, size):
                im.scale(size, size)
            im.file_format = 'PNG'
        bpy.ops.object.select_all(action='DESELECT')
        rig.select_set(True)
        for ob in meshes:
            ob.select_set(True)
        bpy.context.view_layer.objects.active = rig
        dest = out / (tier + '.glb')
        bpy.ops.export_scene.gltf(filepath=str(dest), export_format='GLB', use_selection=True,
            export_animation_mode='NLA_TRACKS', export_skins=True, export_animations=True,
            export_yup=True, export_def_bones=False, export_force_sampling=True,
            export_image_format='AUTO', export_tangents=True)
        report['tiers'][tier] = {'triangles': tris(), 'maps': [list(i.size) for i in sorted(images, key=lambda i: i.name)],
                                'file': dest.name, 'bytes': dest.stat().st_size}
    (out / 'export.json').write_text(json.dumps(report, indent=2) + '\n')
    print('NQOC_EXPORT ' + json.dumps(report))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print(str(error), file=sys.stderr)
        raise
