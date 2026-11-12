"""CPU-only geometry/pose helpers; glTF metres map (x,y,z) -> Blender (x,-z,y)."""
from pathlib import Path
import hashlib
import json
import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def dump(path, value):
    Path(path).write_text(json.dumps(value, sort_keys=True, indent=2, allow_nan=False) + '\n')


def load(path):
    return json.loads(Path(path).read_text())


def gltf_matrix(values):
    return Matrix(np.asarray(values, dtype=float).reshape((4, 4)).T.tolist())


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path), import_pack_images=True)
    objects = [o for o in bpy.data.objects if o not in before]
    rigs = [o for o in objects if o.type == 'ARMATURE']
    for rig in rigs:
        if rig.animation_data:
            rig.animation_data_clear()
        rig.data.pose_position = 'REST'
    shapes = {bone.custom_shape for rig in rigs for bone in rig.pose.bones if bone.custom_shape}
    for shape in shapes:
        shape.hide_render = True
    objects = [o for o in objects if o not in shapes]
    bpy.context.view_layer.update()
    return objects


def mesh_objects(objects=None):
    return sorted([o for o in (objects if objects is not None else bpy.data.objects)
                   if o.type == 'MESH' and not any(c.name.startswith('glTF_not_exported') for c in o.users_collection)], key=lambda o: o.name)


def arrays(objects, evaluated=False):
    vertices, faces = [], []
    offset = 0
    deps = bpy.context.evaluated_depsgraph_get()
    for ob in mesh_objects(objects):
        ev = ob.evaluated_get(deps) if evaluated else ob
        mesh = ev.to_mesh() if evaluated else ob.data
        mesh.calc_loop_triangles()
        p = np.empty(len(mesh.vertices) * 3, dtype=np.float64)
        mesh.vertices.foreach_get('co', p)
        p = p.reshape((-1, 3))
        matrix = np.array(ev.matrix_world, dtype=np.float64)
        p = p @ matrix[:3, :3].T + matrix[:3, 3]
        t = np.empty(len(mesh.loop_triangles) * 3, dtype=np.int32)
        mesh.loop_triangles.foreach_get('vertices', t)
        vertices.append(p)
        faces.append(t.reshape((-1, 3)) + offset)
        offset += len(p)
        if evaluated:
            ev.to_mesh_clear()
    if not vertices:
        raise ValueError('no mesh')
    return np.concatenate(vertices), np.concatenate(faces)


def topology(p, t):
    # Position weld only for the audit: do not alter UV wedges or input geometry.
    _, ids = np.unique(np.rint(p / 1e-7).astype(np.int64), axis=0, return_inverse=True)
    welded = ids[t]
    a, b, c = p[t[:, 0]], p[t[:, 1]], p[t[:, 2]]
    degenerate = (np.linalg.norm(np.cross(b - a, c - a), axis=1) * .5 <= 1e-12)
    degenerate |= (welded[:, 0] == welded[:, 1]) | (welded[:, 1] == welded[:, 2]) | (welded[:, 0] == welded[:, 2])
    edges = np.sort(welded[:, [[0, 1], [1, 2], [2, 0]]].reshape((-1, 2)), axis=1)
    _, inverse, counts = np.unique(edges, axis=0, return_inverse=True, return_counts=True)
    bad = counts[inverse].reshape((-1, 3)) != 2
    return dict(tris=int(len(t)), vertices=int(len(p)), weldedVertices=int(ids.max() + 1),
                nonManifoldFaces=int(np.any(bad, axis=1).sum()), nonManifoldEdges=int((counts != 2).sum()),
                boundaryEdges=int((counts == 1).sum()), degenerateFaces=int(degenerate.sum()),
                weldToleranceM=1e-7, degenerateAreaM2=1e-12)


def surface_samples(p, t, count, rng):
    v = p[t]
    areas = np.linalg.norm(np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]), axis=1)
    if areas.sum() <= 0:
        raise ValueError('empty surface area')
    ids = rng.choice(len(t), size=count, p=areas / areas.sum())
    uv = rng.random((count, 2))
    a = np.sqrt(uv[:, 0])
    bary = np.column_stack((1 - a, a * (1 - uv[:, 1]), a * uv[:, 1]))
    return np.sum(p[t[ids]] * bary[:, :, None], axis=1)


def hausdorff(source, target, seed=471, count=20000):
    rng = np.random.default_rng(seed)
    distances = []
    for (p, t), (q, u) in [(source, target), (target, source)]:
        bvh = BVHTree.FromPolygons([Vector(v) for v in q], u.tolist(), all_triangles=True, epsilon=0)
        samples = surface_samples(p, t, count, rng)
        d = np.array([bvh.find_nearest(Vector(v))[3] for v in samples], dtype=np.float64) * 1000
        if not np.isfinite(d).all():
            raise ValueError('invalid nearest surface distance')
        distances.append(d)
    both = np.concatenate(distances)
    directed = [float(np.percentile(d, 99)) for d in distances]
    return dict(p99Mm=max(directed), maxMm=float(both.max()),
                sourceToTargetP99Mm=directed[0], targetToSourceP99Mm=directed[1],
                samplesPerDirection=count, seed=seed,
                method='area-weighted surface samples to exact triangle BVH; maximum of directed 99th percentiles')


def collapse(objects, limit):
    meshes = mesh_objects(objects)
    actual = len(arrays(meshes)[1])
    # Blender's ratio is approximate when boundary components cannot collapse.
    # Re-measure each pass; never delete faces to manufacture a triangle cap.
    for attempt in range(8):
        if actual <= limit:
            break
        before = actual
        for ob in meshes:
            bpy.ops.object.select_all(action='DESELECT')
            bpy.context.view_layer.objects.active = ob
            ob.select_set(True)
            dec = ob.modifiers.new('NPCM0', 'DECIMATE')
            dec.decimate_type = 'COLLAPSE'
            dec.ratio = min(.999, (limit - 1) / actual)
            dec.use_collapse_triangulate = True
            bpy.ops.object.modifier_move_to_index(modifier=dec.name, index=0)
            bpy.ops.object.modifier_apply(modifier=dec.name)
        actual = len(arrays(meshes)[1])
        print('COLLAPSE', limit, attempt + 1, before, actual, flush=True)
        if actual >= before:
            break
    if actual > limit:
        raise ValueError(f'decimation exceeded limit: {actual} > {limit}')
    return actual


def normalize_weights(objects, joint_names):
    max_error, max_influences = 0.0, 0
    for ob in mesh_objects(objects):
        by_id = {g.index: g.name for g in ob.vertex_groups}
        for v in ob.data.vertices:
            weights = sorted([(g.group, g.weight) for g in v.groups if g.weight > 0 and by_id[g.group] in joint_names], key=lambda x: (-x[1], x[0]))[:4]
            if not weights:
                raise ValueError(f'unweighted vertex {ob.name}:{v.index}')
            total = sum(w for _, w in weights)
            # Blender invalidates deform-group element references on removal.
            for group_index in [g.group for g in v.groups]:
                ob.vertex_groups[group_index].remove([v.index])
            for index, weight in weights:
                ob.vertex_groups[index].add([v.index], weight / total, 'REPLACE')
        for v in ob.data.vertices:
            weights = [g.weight for g in v.groups if g.weight > 0]
            max_error = max(max_error, abs(sum(weights) - 1))
            max_influences = max(max_influences, len(weights))
    return dict(maxWeightSumError=max_error, maxInfluences=max_influences)


def validate_meshes(objects):
    records = []
    for ob in mesh_objects(objects):
        ob.data.calc_loop_triangles()
        before = len(ob.data.loop_triangles)
        repaired = ob.data.validate(verbose=False, clean_customdata=False)
        ob.data.update()
        ob.data.calc_loop_triangles()
        records.append(dict(repaired=bool(repaired), trisBefore=before, trisAfter=len(ob.data.loop_triangles)))
    return records


def weld_uv_duplicates(objects, split_nonmanifold=False, preserve_uv_seams=False):
    """Join coincident position wedges without changing any face-corner UV.

    The importer splits UV seams into disconnected vertices. At the 1500 cap,
    those islands impose a collapse floor. Blender stores UVs on corners, so a
    position-only weld retains discontinuous UVs and the deform-group layer.
    """
    records = []
    for ob in mesh_objects(objects):
        def uv_digest():
            hashes = []
            for layer in ob.data.uv_layers:
                values = np.empty(len(layer.data) * 2, dtype=np.float32)
                layer.data.foreach_get('uv', values)
                values = values.reshape((-1, 2))
                values = values[np.lexsort((values[:, 1], values[:, 0]))]
                hashes.append(hashlib.sha256(values.tobytes()).hexdigest())
            return hashes
        before, uv_before = len(ob.data.vertices), uv_digest()
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        # remove_doubles also coalesces duplicate faces and removes collapsed
        # edges/faces. After COLLAPSE, two split components can have coincident
        # triangles: joining their vertices would silently discard UV corners.
        # Keep those wedges separate, while still welding ordinary UV seams.
        target = bmesh.ops.find_doubles(bm, verts=list(bm.verts), dist=1e-7)['targetmap']
        seam_merges = set()
        if preserve_uv_seams:
            # Hero collapse must not turn distinct charts into one surface.
            # UVs remain corner data even in the general position-only weld,
            # but COLLAPSE can interpolate across that newly joined seam and
            # place clothing triangles in a skin/cream part of the atlas.
            layers = list(bm.loops.layers.uv.values())
            signatures = {v: tuple(frozenset(tuple(loop[layer].uv) for loop in v.link_loops)
                                   for layer in layers) for v in bm.verts}
            seam_merges = {v for v, to in target.items() if signatures[v] != signatures[to]}
        protected = set()
        mapped_faces = {}
        for face in bm.faces:
            mapped = frozenset(target.get(v, v) for v in face.verts)
            if len(mapped) != len(face.verts):
                protected.update(face.verts)
            previous = mapped_faces.get(mapped)
            if previous is not None:
                protected.update(previous.verts)
                protected.update(face.verts)
            else:
                mapped_faces[mapped] = face
        safe_target = {v: to for v, to in target.items() if v not in protected and to not in protected and v not in seam_merges}
        bmesh.ops.weld_verts(bm, targetmap=safe_target)
        after_weld = len(bm.verts)
        bad_edges = [e for e in bm.edges if len(e.link_faces) > 2] if split_nonmanifold else []
        if bad_edges:
            # Duplicate edge/vertex data, never remove a face or its UVs. The
            # source's non-manifold edges otherwise pin Blender's collapses.
            bmesh.ops.split_edges(bm, edges=bad_edges)
        bm.to_mesh(ob.data)
        bm.free()
        if uv_digest() != uv_before:
            raise ValueError('weld altered face-corner UV multiset')
        records.append(dict(verticesBefore=before, verticesAfterWeld=after_weld, verticesAfter=len(ob.data.vertices),
                            nonManifoldEdgesSplit=len(bad_edges),
                            protectedCornerVertices=len(protected), safeMerges=len(safe_target),
                            uvSeamMergesSkipped=len(seam_merges),
                            distanceLocal=1e-7, distanceWorldMaxM=1e-7 * max(ob.matrix_world.to_scale()),
                            uvCornerMultisetUnchanged=True))
    return records


def pose(objects, frame, rest):
    rigs = [o for o in objects if o.type == 'ARMATURE']
    if len(rigs) != 1:
        raise ValueError('expected one armature')
    rig = rigs[0]
    if frame is None:
        rig.data.pose_position = 'REST'
    else:
        rig.data.pose_position = 'POSE'
        def depth(bone):
            return 1 + depth(bone.parent) if bone.parent else 0
        for bone in sorted(rig.pose.bones, key=lambda b: (depth(b), b.name)):
            if bone.name not in frame['joints']:
                raise ValueError('unknown pose bone ' + bone.name)
            g_pose = gltf_matrix(frame['joints'][bone.name]['matrix'])
            g_rest = gltf_matrix(rest['joints'][bone.name]['matrix'])
            world_rest = rig.matrix_world @ rig.data.bones[bone.name].matrix_local
            bone.matrix = rig.matrix_world.inverted() @ C @ g_pose @ g_rest.inverted() @ C.inverted() @ world_rest
            bpy.context.view_layer.update()
    bpy.context.view_layer.update()
    if frame is not None:
        error = max((rig.matrix_world @ bone.matrix.translation - C @ Vector(frame['joints'][bone.name]['worldPosition'])).length for bone in rig.pose.bones)
        if error > 5e-5:
            raise ValueError(f'pose world-origin mismatch: {error} metres')
        return error
    return 0.0


def save_scene(path):
    bpy.ops.wm.save_as_mainfile(filepath=str(path), check_existing=False, compress=True)


def export_fixture(objects, path):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objects:
        if ob.type in ('ARMATURE', 'MESH'):
            ob.select_set(True)
    bpy.context.view_layer.objects.active = next(o for o in objects if o.type == 'ARMATURE')
    options = dict(filepath=str(path), export_format='GLB', use_selection=True,
                   export_skins=True, export_animations=False, export_def_bones=False,
                   export_materials='NONE', export_texcoords=True, export_normals=True,
                   export_tangents=False, export_attributes=False, export_morph=False,
                   export_all_influences=False, export_influence_nb=4,
                   export_yup=True, export_extras=False, export_leaf_bone=False)
    available = {p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties}
    bpy.ops.export_scene.gltf(**{k: v for k, v in options.items() if k in available})


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()
