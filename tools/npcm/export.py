"""Build web tiers from a rigged GLB without rebinding the skin (Blender CPU).

The NPCM0 collapse/weld implementation is reused unchanged. Original glTF node
transforms and inverse binds are copied, not reconstructed from Blender bones.
"""
from pathlib import Path
import argparse
import copy
import hashlib
import json
import math
import random
import struct
import sys
import zlib

sys.dont_write_bytecode = True
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent / 'feasibility'))
from blender_common import (C, import_glb, mesh_objects, weld_uv_duplicates,
                            collapse, normalize_weights, validate_meshes)


def dump(file, obj):
    Path(file).write_text(json.dumps(obj, sort_keys=True, indent=2, allow_nan=False) + '\n')


def read_glb(file):
    data = Path(file).read_bytes()
    assert struct.unpack_from('<III', data) == (0x46546c67, 2, len(data))
    length = struct.unpack_from('<I', data, 12)[0]
    g = json.loads(data[20:20 + length])
    assert struct.unpack_from('<I', data, 24 + length)[0] == 0x004e4942
    return g, data[28 + length:]


def read_accessor(g, binary, index):
    a = g['accessors'][index]
    v = g['bufferViews'][a['bufferView']]
    assert not a.get('sparse') and not v.get('extensions')
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    dtype = np.dtype({5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']])
    values = np.ndarray((a['count'], n), dtype=dtype, buffer=binary,
                        offset=v.get('byteOffset', 0) + a.get('byteOffset', 0),
                        strides=(v.get('byteStride', n * dtype.itemsize), dtype.itemsize)).copy()
    if a.get('normalized'):
        values = values.astype(float) / np.iinfo(dtype).max
    return values


def node_worlds(g):
    parents = {c: i for i, n in enumerate(g['nodes']) for c in n.get('children', [])}
    cache = {}

    def world(i):
        if i not in cache:
            n = g['nodes'][i]
            if 'matrix' in n:
                m = Matrix(np.array(n['matrix']).reshape(4, 4).T.tolist())
            else:
                x, y, z, w = n.get('rotation', [0, 0, 0, 1])
                m = Matrix.LocRotScale(Vector(n.get('translation', [0, 0, 0])),
                                       Quaternion((w, x, y, z)), Vector(n.get('scale', [1, 1, 1])))
            cache[i] = world(parents[i]) @ m if i in parents else m
        return cache[i]
    return [world(i) for i in range(len(g['nodes']))]


class GLB:
    def __init__(self, g):
        self.g = g
        self.g['accessors'] = []
        self.g['bufferViews'] = []
        self.binary = bytearray()

    def view(self, data, target=None):
        self.binary.extend(b'\0' * (-len(self.binary) % 4))
        v = dict(buffer=0, byteOffset=len(self.binary), byteLength=len(data))
        if target:
            v['target'] = target
        self.g['bufferViews'].append(v)
        self.binary.extend(data)
        return len(self.g['bufferViews']) - 1

    def accessor(self, data, kind, component=5126, target=None):
        dtype = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[component]
        a = np.asarray(data, dtype=dtype)
        n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[kind]
        a = a.reshape((-1, n))
        v = self.view(a.tobytes(), target)
        item = dict(bufferView=v, componentType=component, count=len(a), type=kind)
        if kind == 'VEC3':
            item.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
        self.g['accessors'].append(item)
        return len(self.g['accessors']) - 1

    def save(self, file):
        self.g['buffers'] = [dict(byteLength=len(self.binary))]
        raw = json.dumps(self.g, sort_keys=True, separators=(',', ':'), allow_nan=False).encode()
        raw += b' ' * (-len(raw) % 4)
        binary = bytes(self.binary) + b'\0' * (-len(self.binary) % 4)
        Path(file).write_bytes(struct.pack('<IIIII', 0x46546c67, 2, 28 + len(raw) + len(binary), len(raw), 0x4e4f534a)
                              + raw + struct.pack('<II', len(binary), 0x004e4942) + binary)


def pixels(image):
    data = np.empty(image.size[0] * image.size[1] * 4, dtype=np.float32)
    image.pixels.foreach_get(data)
    # Use glTF image/UV orientation everywhere outside the Blender API boundary.
    return data.reshape((image.size[1], image.size[0], 4))[::-1, :, :3]


def sample(data, uv):
    uv = np.asarray(uv, dtype=float)
    x = np.clip(uv[..., 0] * data.shape[1] - .5, 0, data.shape[1] - 1)
    y = np.clip(uv[..., 1] * data.shape[0] - .5, 0, data.shape[0] - 1)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    x1, y1 = np.minimum(x0 + 1, data.shape[1] - 1), np.minimum(y0 + 1, data.shape[0] - 1)
    fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    return (data[y0, x0] * (1 - fx) + data[y0, x1] * fx) * (1 - fy) + (data[y1, x0] * (1 - fx) + data[y1, x1] * fx) * fy


def resize(data, size):
    xy = (np.arange(size, dtype=float) + .5) / size
    x, y = np.meshgrid(xy, xy)
    return sample(data, np.stack([x, y], axis=-1))


def srgb(linear):
    return np.where(linear <= .0031308, linear * 12.92, 1.055 * np.maximum(linear, 0) ** (1 / 2.4) - .055)


def linear(s):
    return np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)


def save_jpeg(file, linear_pixels):
    size = linear_pixels.shape[0]
    im = bpy.data.images.new('npcm-jpeg', width=size, height=size, alpha=False, float_buffer=True)
    im.colorspace_settings.name = 'Linear Rec.709'
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = linear_pixels[::-1]
    im.pixels.foreach_set(rgba.ravel())
    scene = bpy.context.scene
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0
    scene.view_settings.gamma = 1
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.quality = 90
    im.save_render(str(file), scene=scene)
    bpy.data.images.remove(im)


def save_png(file, values):
    # Adaptive PNG filters, deterministic zlib; normals never pass a colour view.
    rgb = np.rint(np.clip(values, 0, 1) * 255).astype(np.uint8)
    rows = rgb.reshape((rgb.shape[0], -1)).astype(np.int16)
    encoded = []
    previous = np.zeros(rows.shape[1], dtype=np.int16)
    for row in rows:
        left = np.concatenate([np.zeros(3, dtype=np.int16), row[:-3]])
        upper_left = np.concatenate([np.zeros(3, dtype=np.int16), previous[:-3]])
        p = left + previous - upper_left
        pa, pb, pc = np.abs(p - left), np.abs(p - previous), np.abs(p - upper_left)
        paeth = np.where((pa <= pb) & (pa <= pc), left, np.where(pb <= pc, previous, upper_left))
        filters = [row, row - left, row - previous, row - ((left + previous) // 2), row - paeth]
        index = min(range(5), key=lambda i: int(np.abs(filters[i].astype(np.uint8).view(np.int8).astype(np.int16)).sum()))
        encoded.append(bytes([index]) + filters[index].astype(np.uint8).tobytes())
        previous = row

    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)
    header = struct.pack('>IIBBBBB', rgb.shape[1], rgb.shape[0], 8, 2, 0, 0, 0)
    Path(file).write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header)
                           + chunk(b'IDAT', zlib.compress(b''.join(encoded), 9)) + chunk(b'IEND', b''))


def lod_arrays(ob, mesh_world, joints, source_uv_layer=None, smooth=False):
    mesh = ob.data
    mesh.calc_loop_triangles()
    into = mesh_world.inverted() @ C.inverted() @ ob.matrix_world
    normal_into = into.to_3x3().inverted().transposed()
    uv = mesh.uv_layers.active.data
    source_uv = mesh.uv_layers[source_uv_layer].data if source_uv_layer else uv
    by_group = {g.index: joints.index(g.name) for g in ob.vertex_groups if g.name in joints}
    smooth_normals = {}
    if smooth:
        # Low LODs have no normal map. Recalculate area-weighted normals across
        # coincident source wedges, retaining positions, UV seams and weights.
        world = C.inverted() @ ob.matrix_world
        keys = [tuple(round(x * 1e6) for x in world @ v.co) for v in mesh.vertices]
        for tri in mesh.loop_triangles:
            a, b, c = [mesh.vertices[i].co for i in tri.vertices]
            normal = (b - a).cross(c - a)
            for i in tri.vertices:
                key = keys[i]
                smooth_normals[key] = smooth_normals.get(key, Vector((0, 0, 0))) + normal
        smooth_normals = {i: smooth_normals.get(keys[i], mesh.vertices[i].normal).normalized() for i in range(len(mesh.vertices))}
    vertices, normals, texcoords, indices, skin_joints, weights, lookup = [], [], [], [], [], [], {}
    source_tri_uv = []
    # Preserve corner discontinuities; share only identical complete attributes.
    for tri in mesh.loop_triangles:
        source_tri_uv.append([(float(source_uv[li].uv.x), 1 - float(source_uv[li].uv.y)) for li in tri.loops])
        for li in tri.loops:
            vi = mesh.loops[li].vertex_index
            v = mesh.vertices[vi]
            p = tuple(into @ v.co)
            source_normal = smooth_normals.get(vi, mesh.corner_normals[li].vector)
            if source_normal.length < 1e-8: source_normal = mesh.corner_normals[li].vector
            n = tuple((normal_into @ source_normal).normalized())
            t = (float(uv[li].uv.x), 1 - float(uv[li].uv.y))
            w = sorted([(by_group[g.group], g.weight) for g in v.groups if g.group in by_group and g.weight > 0], key=lambda a: (-a[1], a[0]))[:4]
            assert w
            total = sum(x[1] for x in w)
            j = tuple([x[0] for x in w] + [0] * (4 - len(w)))
            w = tuple([x[1] / total for x in w] + [0] * (4 - len(w)))
            key = (vi, n, t, j, w)
            if key not in lookup:
                lookup[key] = len(vertices)
                vertices.append(p)
                normals.append(n)
                texcoords.append(t)
                skin_joints.append(j)
                weights.append(w)
            indices.append(lookup[key])
    return dict(positions=vertices, normals=normals, uv=texcoords, indices=indices,
                joints=skin_joints, weights=weights, sourceTriUV=source_tri_uv)


def unwrap_lod(ob):
    old = ob.data.uv_layers.active.name
    new = ob.data.uv_layers.new(name='npcmLOD')
    ob.data.uv_layers.active = new
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    # Six anatomical regions, each split into front/back charts. A conformal
    # unwrap keeps the seam count low; normal-based projection fragments the
    # source's many small disconnected surface patches into thousands of UV
    # wedges. Only UV seams change here, never triangles or bone weights.
    names = {g.index: g.name for g in ob.vertex_groups}

    def region(name):
        if name in ['Head', 'head_end', 'headfront']: return 1
        if name.startswith('Left') and any(s in name for s in ['Shoulder', 'Arm', 'Hand']): return 2
        if name.startswith('Right') and any(s in name for s in ['Shoulder', 'Arm', 'Hand']): return 3
        if name.startswith('Left'): return 4
        if name.startswith('Right'): return 5
        return 0
    labels, front = [], []
    world = C.inverted() @ ob.matrix_world
    for face in ob.data.polygons:
        scores = np.zeros(6)
        for vi in face.vertices:
            for group in ob.data.vertices[vi].groups:
                scores[region(names[group.group])] += group.weight
        labels.append(int(scores.argmax()))
        front.append(float((world @ face.center).z))
    edge_faces = {}
    for face in ob.data.polygons:
        for edge in face.edge_keys: edge_faces.setdefault(tuple(sorted(edge)), []).append(face.index)
    neighbours = [[] for _ in labels]
    for adjacent in edge_faces.values():
        if len(adjacent) == 2:
            a, b = adjacent
            if labels[a] == labels[b]:
                neighbours[a].append(b)
                neighbours[b].append(a)
    split_labels = labels.copy()
    visited = set()
    for start in range(len(labels)):
        if start in visited: continue
        component, stack = [], [start]
        visited.add(start)
        while stack:
            i = stack.pop()
            component.append(i)
            for j in neighbours[i]:
                if j not in visited:
                    visited.add(j)
                    stack.append(j)
        # Detached closed fragments need their own cut plane, too.
        centre = float(np.median([front[i] for i in component]))
        for i in component: split_labels[i] = labels[i] * 2 + int(front[i] >= centre)
    labels = split_labels
    for edge in ob.data.edges:
        adjacent = edge_faces.get(tuple(sorted(edge.vertices)), [])
        edge.use_seam = len(adjacent) != 2 or labels[adjacent[0]] != labels[adjacent[1]]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=.01, correct_aspect=True)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin=.01, scale=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    return old


def bake_tile(base, data, size, dest):
    # Raster the LOD's own retained corner UVs. For each covered texel, the
    # barycentric source UV evaluates the original base-colour image, in linear.
    # No high-LOD image is attached to the low-LOD GLB.
    uv = np.asarray(data['uv'])
    tile = np.zeros((size, size, 3), dtype=np.float32)
    occupied = np.zeros((size, size), dtype=bool)
    point_samples = []
    for ti, ids in enumerate(np.asarray(data['indices']).reshape((-1, 3))):
        t = uv[ids] * size - .5
        lo = np.maximum(0, np.floor(t.min(axis=0)).astype(int))
        hi = np.minimum(size - 1, np.ceil(t.max(axis=0)).astype(int))
        if np.any(lo > hi):
            continue
        den = (t[1, 1] - t[2, 1]) * (t[0, 0] - t[2, 0]) + (t[2, 0] - t[1, 0]) * (t[0, 1] - t[2, 1])
        if abs(den) < 1e-12:
            point_samples.append((uv[ids].mean(axis=0), np.asarray(data['sourceTriUV'][ti]).mean(axis=0)))
            continue
        x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
        a = ((t[1, 1] - t[2, 1]) * (x - t[2, 0]) + (t[2, 0] - t[1, 0]) * (y - t[2, 1])) / den
        b = ((t[2, 1] - t[0, 1]) * (x - t[2, 0]) + (t[0, 0] - t[2, 0]) * (y - t[2, 1])) / den
        c = 1 - a - b
        inside = (a >= -1e-6) & (b >= -1e-6) & (c >= -1e-6)
        source_uv = np.asarray(data['sourceTriUV'][ti])
        if not inside.any(): point_samples.append((uv[ids].mean(axis=0), source_uv.mean(axis=0)))
        u = a[..., None] * source_uv[0] + b[..., None] * source_uv[1] + c[..., None] * source_uv[2]
        tile[y[inside], x[inside]] = sample(base, u[inside])
        occupied[y[inside], x[inside]] = True
    covered = int(occupied.sum())
    assert covered > 0, 'LOD UV raster is empty'
    splats = 0
    for target, source in point_samples:
        x, y = np.clip(np.floor(target * size).astype(int), 0, size - 1)
        if not occupied[y, x]:
            tile[y, x] = sample(base, source)
            occupied[y, x] = True
            splats += 1
    # Four-texel edge dilation; unoccupied tiny islands retain the source sample.
    for _ in range(4):
        old = occupied.copy()
        for dy, dx in [(0, 1), (0, -1), (1, 0), (-1, 0)]:
            mask = np.roll(old, (dy, dx), (0, 1))
            if dy > 0: mask[:dy] = False
            if dy < 0: mask[dy:] = False
            if dx > 0: mask[:, :dx] = False
            if dx < 0: mask[:, dx:] = False
            mask &= ~occupied
            tile[mask] = np.roll(tile, (dy, dx), (0, 1))[mask]
            occupied[mask] = True
    save_jpeg(dest, tile)
    return dict(method='LOD corner-UV barycentric base-colour raster; bilinear source; 4px dilation',
                width=size, height=size, coveredTexels=covered, paddedTexels=int(occupied.sum()),
                subtexelTriangles=len(point_samples), centroidTexels=splats)


def source_measurements(g, binary, worlds, mesh_node, bind_shape, base, joints, defaults, sex):
    p = g['meshes'][g['nodes'][mesh_node]['mesh']]['primitives'][0]
    pos = read_accessor(g, binary, p['attributes']['POSITION'])
    uv = read_accessor(g, binary, p['attributes']['TEXCOORD_0'])
    # Skinned GLB geometry is positioned by jointWorld * inverseBind, rather
    # than the mesh node's ancestor scale. These trial files differ by 100x.
    mw = np.array(bind_shape)
    pos = pos @ mw[:3, :3].T + mw[:3, 3]
    skin = g['skins'][g['nodes'][mesh_node]['skin']]
    names = [g['nodes'][i]['name'] for i in skin['joints']]
    weights = np.zeros((len(pos), len(joints)))
    for key, index in p['attributes'].items():
        if key.startswith('WEIGHTS_'):
            w = read_accessor(g, binary, index)
            j = read_accessor(g, binary, p['attributes'][key.replace('WEIGHTS_', 'JOINTS_')]).astype(int)
            for i in range(4):
                for k, name in enumerate(names):
                    weights[j[:, i] == k, joints.index(name)] += w[j[:, i] == k, i]
    crown = float(pos[:, 1].max())
    dominant = weights.argmax(axis=1)
    head = weights[:, joints.index('Head')] > .5
    assert head.any()
    matrices = {g['nodes'][i]['name']: worlds[i] for i in skin['joints']}
    head_point = np.array(matrices['Head'].translation)
    front = np.array(matrices['headfront'].translation) - head_point
    front /= np.linalg.norm(front)
    front_half = (pos - np.median(pos[head], axis=0)) @ front >= 0
    arms = [i for i, name in enumerate(joints) if any(part in name for part in ['Arm', 'Hand', 'Shoulder'])]
    selects = dict(top=np.isin(dominant, [joints.index(n) for n in ['Spine', 'Spine01', 'Spine02']]) & (weights[:, arms].sum(axis=1) < .2),
                   bottom=np.isin(dominant, [joints.index(n) for n in ['LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg']]),
                   skin=(dominant == joints.index('Head')) & front_half)
    colours, counts = {}, {}
    for key, selected in selects.items():
        assert selected.any(), 'empty tint region ' + key
        values = sample(base, uv[selected])
        med = np.median(values, axis=0)
        rgb = np.rint(np.clip(srgb(med), 0, 1) * 255).astype(int)
        colours[key] = '#' + ''.join(f'{x:02x}' for x in rgb)
        counts[key] = int(selected.sum())
    indices = read_accessor(g, binary, p['indices']).astype(int).reshape((-1, 3))
    bvh = BVHTree.FromPolygons(pos.tolist(), indices.tolist(), all_triangles=True)
    sockets, methods = [], {}
    for sid, joint, offset in defaults:
        measured = True
        if sid == 'S_HEAD_TOP':
            candidates = np.flatnonzero(head)
            target = pos[candidates[np.argmax(pos[candidates, 1])]].copy()
            target[1] += .005
            method = 'highest Head-weight>.5 vertex +5mm world Y'
        elif sid == 'S_FACE':
            candidates = np.flatnonzero(head & front_half & (abs(pos[:, 1] - head_point[1]) < crown * .075))
            assert len(candidates)
            target = pos[candidates[np.argmax((pos[candidates] - head_point) @ front)]]
            method = 'frontmost face surface near headfront height'
        elif sid in ['S_RH', 'S_LH']:
            selected = weights[:, joints.index(joint)] > .5
            assert selected.any()
            target = pos[selected].mean(axis=0)
            method = 'centroid of Hand-weight>.5 vertices'
        elif sid in ['S_BACK', 'S_FOREARM_L', 'S_SH_L']:
            origin = matrices[joint].translation
            direction = Vector(offset).normalized()
            hit = bvh.ray_cast(origin, direction, crown)
            if hit[0] is None:
                hit = bvh.find_nearest(origin + Vector(offset) * (crown / (1.63 if sex == 'F' else 1.75)))
                method = 'nearest surface to default-direction target (ray missed)'
            else:
                method = 'mesh surface ray along default direction'
            assert hit[0] is not None
            target = np.array(hit[0])
        else:
            target = np.array(matrices[joint].translation) + np.array(offset) * crown / (1.630000114440918 if sex == 'F' else 1.75)
            measured = False
            method = 'default world-metre offset scaled crown/default-crown, converted to joint space'
        local = matrices[joint].inverted() @ Vector(target.tolist())
        sockets.append([sid, joint, list(local), measured])
        methods[sid] = method
    return dict(crown=crown, sockets=sockets, socketMethods=methods, tint=colours, tintSamples=counts,
                tintMethod='component median in linear RGB at dominant-joint vertices; torso arm weight <.2; Head front half; hex encoded sRGB')


def export_level(g, binary, worlds, mesh_node, data, joints, crown, dest, base=None, normal=None):
    nodes = [{k: copy.deepcopy(v) for k, v in n.items() if k in ['name', 'children', 'translation', 'rotation', 'scale', 'matrix']} for n in g['nodes']]
    nodes[mesh_node].update(mesh=0, skin=0)
    out = dict(asset=dict(version='2.0', generator='npcm-body/1'), scene=g.get('scene', 0),
               scenes=[{k: copy.deepcopy(v) for k, v in s.items() if k in ['name', 'nodes']} for s in g['scenes']], nodes=nodes,
               skins=[], meshes=[], materials=[dict(name='body', doubleSided=True,
                 pbrMetallicRoughness=dict(roughnessFactor=.8, metallicFactor=0))])
    pack = GLB(out)
    attrs = dict(POSITION=pack.accessor(data['positions'], 'VEC3', target=34962),
                 NORMAL=pack.accessor(data['normals'], 'VEC3', target=34962),
                 TEXCOORD_0=pack.accessor(data['uv'], 'VEC2', target=34962),
                 JOINTS_0=pack.accessor(data['joints'], 'VEC4', 5121, 34962),
                 WEIGHTS_0=pack.accessor(data['weights'], 'VEC4', target=34962))
    prim = dict(attributes=attrs, indices=pack.accessor(data['indices'], 'SCALAR', 5123, 34963),
                material=0, mode=4, extras=dict(npc5Crown=crown))
    out['meshes'] = [dict(name='body', primitives=[prim])]
    source_skin = g['skins'][g['nodes'][mesh_node]['skin']]
    source_names = [g['nodes'][i]['name'] for i in source_skin['joints']]
    binds = read_accessor(g, binary, source_skin['inverseBindMatrices'])
    order = [source_names.index(name) for name in joints]
    out['skins'] = [dict(name='body-rig', joints=[source_skin['joints'][i] for i in order],
                        inverseBindMatrices=pack.accessor(binds[order], 'MAT4'))]
    if base:
        out['images'], out['textures'] = [], []
        out['samplers'] = [dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)]
        for role, file in [('base', base), ('normal', normal)]:
            if file:
                index = len(out['images'])
                out['images'].append(dict(name=role, bufferView=pack.view(Path(file).read_bytes()),
                                          mimeType='image/jpeg' if role == 'base' else 'image/png'))
                out['textures'].append(dict(source=index, sampler=0))
                if role == 'base': out['materials'][0]['pbrMetallicRoughness']['baseColorTexture'] = dict(index=index)
                else: out['materials'][0]['normalTexture'] = dict(index=index)
    pack.save(dest)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--rigged', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--request', type=Path, required=True)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    request = json.loads(args.request.read_text())
    random.seed(471)
    np.random.seed(471)
    args.out.mkdir(parents=True, exist_ok=True)
    g, binary = read_glb(args.rigged)
    assert all('uri' not in image and isinstance(image.get('bufferView'), int) for image in g.get('images', [])), 'offline export requires embedded images'
    assert len(g['skins']) == 1 and len(g['meshes']) == 1 and len(g['meshes'][0]['primitives']) == 1, 'one skinned body required'
    mesh_node = next(i for i, n in enumerate(g['nodes']) if n.get('skin') == 0)
    worlds = node_worlds(g)
    joints = request['joints']
    assert len(g['skins'][0]['joints']) == 24 and set(joints) == {g['nodes'][i]['name'] for i in g['skins'][0]['joints']}
    skin = g['skins'][0]
    binds = read_accessor(g, binary, skin['inverseBindMatrices'])
    bind_shape = worlds[skin['joints'][0]] @ Matrix(binds[0].reshape(4, 4).T.tolist())
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.engine = 'CYCLES'
    bpy.context.scene.cycles.device = 'CPU'
    bpy.context.scene.cycles.samples = 1
    objects = import_glb(args.rigged)
    ob = mesh_objects(objects)[0]
    material = ob.data.materials[0]
    bsdf = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    base_image = bsdf.inputs['Base Color'].links[0].from_node.image
    normal_node = bsdf.inputs['Normal'].links[0].from_node
    normal_image = normal_node.inputs['Color'].links[0].from_node.image
    base = pixels(base_image)
    # Byte image buffers expose encoded values; explicitly linearize for tints,
    # interpolation and JPEG Standard output, with no repeated lossy encode.
    base = linear(base)
    normal = pixels(normal_image)
    measurements = source_measurements(g, binary, worlds, mesh_node, bind_shape, base, joints, request['sockets'], request['sex'])
    original_mesh = ob.data.copy()
    report = dict(schema='npcm-export/1', blender=bpy.app.version_string,
                  sourceSha256=hashlib.sha256(args.rigged.read_bytes()).hexdigest(),
                  seed=471, cpuOnly=True, noSkinRebind=True, levels={}, tiles={}, **measurements)
    # Every collapse starts independently from the same source mesh.
    for level in [12000, 6000, 1500]:
        ob.data = original_mesh.copy()
        weld = weld_uv_duplicates([ob], split_nonmanifold=True)
        collapse([ob], level)
        repaired = validate_meshes([ob])
        normalized = normalize_weights([ob], set(joints))
        data = lod_arrays(ob, bind_shape, joints)
        p = np.asarray(data['positions'])
        mw = np.asarray(bind_shape)
        crown = float((p @ mw[:3, :3].T + mw[:3, 3])[:, 1].max())
        tris = len(data['indices']) // 3
        assert tris <= level
        report['levels'][str(level)] = dict(tris=tris, crown=crown, weld=weld, meshValidation=repaired, **normalized)
        variants = [('hero_t3', 1024, 256), ('hero_t2', 512, 512)] if level == 12000 else [('hero_lite', 512, 0), ('l0', 0, 0)] if level == 6000 else [('l1', 0, 0)]
        for name, base_size, normal_size in variants:
            if name in ['l0', 'l1']:
                # The feasibility split protected COLLAPSE at source junctions.
                # Rejoin coincident result vertices before UV charting; retain
                # all faces/corner UVs and renormalize the retained skin groups.
                report['levels'][str(level)]['lodChartWeld'] = weld_uv_duplicates([ob], split_nonmanifold=False)
                normalize_weights([ob], set(joints))
                old_uv = unwrap_lod(ob)
                data = lod_arrays(ob, bind_shape, joints, old_uv, smooth=True)
                report['levels'][str(level)]['lodNormals'] = 'area-weighted across coincident 1-micrometre position wedges; no geometry change'
                # L1 uses dyadic 10-bit tile UVs (<=1/16 texel rounding at
                # 128px); L0 retains 16 bits. Floats avoid a hidden material
                # texture transform on texture-free atlas geometry. Bake the
                # same UVs and explicitly sample subtexel triangles, too.
                precision = 65536 if name == 'l0' else 1024
                data['uv'] = (np.rint(np.asarray(data['uv']) * precision) / precision).tolist()
            base_file = args.out / (name + '-base.jpg') if base_size else None
            normal_file = args.out / (name + '-normal.png') if normal_size else None
            if base_file: save_jpeg(base_file, resize(base, base_size))
            if normal_file:
                values = resize(normal, normal_size)
                vectors = values * 2 - 1
                vectors /= np.maximum(np.linalg.norm(vectors, axis=-1, keepdims=True), 1e-12)
                save_png(normal_file, vectors * .5 + .5)
            export_level(g, binary, worlds, mesh_node, data, joints, crown, args.out / (name + '.raw.glb'), base_file, normal_file)
            print('EXPORT', name, tris, 'crown', crown, flush=True)
        if level == 6000: report['tiles']['tile256'] = bake_tile(base, data, 256, args.out / 'tile256.jpg')
        if level == 1500: report['tiles']['tile128'] = bake_tile(base, data, 128, args.out / 'tile128.jpg')
        dump(args.out / 'export.json', report)
    report['complete'] = True
    dump(args.out / 'export.json', report)
    print('NPCM_EXPORT_DONE', flush=True)


if __name__ == '__main__':
    main()
