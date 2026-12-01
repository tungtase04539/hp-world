"""CPU UV-island/3D-band tint labels. Imported geometry is an analysis copy only.

Run with Blender --background --factory-startup --python-exit-code 1 --python
this_file -- <glb> --rules <json> --id <body> --out <directory-or-mask.png>.
Meshopt is decoded by validate.mjs/inspectGLB into OUT/plain.glb, never re-exported.
PNG rows use top-left image coordinates; Blender UV V is flipped exactly once.
"""
from pathlib import Path
import argparse
import binascii
import hashlib
import json
import math
import shutil
import struct
import subprocess
import sys
import zlib

sys.dont_write_bytecode = True
import bpy
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent / 'feasibility'))
from blender_common import import_glb, mesh_objects, weld_uv_duplicates


def dump(path, value):
    Path(path).write_text(json.dumps(value, sort_keys=True, indent=2, allow_nan=False) + '\n')


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def read_glb(path):
    data = Path(path).read_bytes()
    if len(data) < 28 or struct.unpack_from('<III', data) != (0x46546c67, 2, len(data)):
        raise ValueError('NPCM_GLB_HEADER')
    size, kind = struct.unpack_from('<II', data, 12)
    if kind != 0x4e4f534a or struct.unpack_from('<I', data, 24 + size)[0] != 0x004e4942:
        raise ValueError('NPCM_GLB_CHUNKS')
    return json.loads(data[20:20 + size]), data[28 + size:]


def png_write(path, pixels):
    pixels = np.asarray(pixels, dtype=np.uint8)
    if pixels.ndim == 2:
        h, w = pixels.shape
        colour, channels = 0, 1  # Actual R8/grayscale PNG, not an RGBA imitation.
    else:
        h, w, channels = pixels.shape
        colour = {3: 2, 4: 6}[channels]
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', binascii.crc32(kind + data) & 0xffffffff)
    rows = np.column_stack((np.zeros(h, dtype=np.uint8), pixels.reshape(h, w * channels))).tobytes()
    Path(path).write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, colour, 0, 0, 0))
                          + chunk(b'IDAT', zlib.compress(rows, 9)) + chunk(b'IEND', b''))


def image_pixels(path):
    image = bpy.data.images.load(str(Path(path).resolve()), check_existing=False)
    # Non-Color reads the original encoded channel values, before any transfer.
    image.colorspace_settings.name = 'Non-Color'
    w, h = image.size
    values = np.empty(w * h * 4, dtype=np.float32)
    image.pixels.foreach_get(values)
    bpy.data.images.remove(image)
    return np.rint(np.clip(values.reshape(h, w, 4)[::-1], 0, 1) * 255).astype(np.uint8)


def rgb_to_lab(rgb):
    x = np.asarray(rgb, dtype=np.float64) / 255
    linear = np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
    xyz = linear @ np.array([[.4124564, .3575761, .1804375], [.2126729, .7151522, .0721750], [.0193339, .1191920, .9503041]]).T
    xyz /= np.array([.95047, 1, 1.08883])
    f = np.where(xyz > (6 / 29) ** 3, np.cbrt(xyz), xyz / (3 * (6 / 29) ** 2) + 4 / 29)
    return np.stack((116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])), axis=-1)


def lab_to_rgb(lab):
    lab = np.asarray(lab, dtype=np.float64)
    fy = (lab[..., 0] + 16) / 116
    f = np.stack((fy + lab[..., 1] / 500, fy, fy - lab[..., 2] / 200), axis=-1)
    xyz = np.where(f > 6 / 29, f ** 3, 3 * (6 / 29) ** 2 * (f - 4 / 29)) * np.array([.95047, 1, 1.08883])
    linear = xyz @ np.array([[3.2404542, -1.5371385, -.4985314], [-.9692660, 1.8760108, .0415560], [.0556434, -.2040259, 1.0572252]]).T
    encoded = np.where(linear <= .0031308, linear * 12.92, 1.055 * np.maximum(linear, 0) ** (1 / 2.4) - .055)
    return np.rint(np.clip(encoded, 0, 1) * 255).astype(np.uint8)


def dilate(mask, radius=2):
    h, w = mask.shape
    padded = np.pad(mask, radius)
    result = np.zeros_like(mask)
    for dy in range(radius * 2 + 1):
        for dx in range(radius * 2 + 1):
            result |= padded[dy:dy + h, dx:dx + w]
    return result


def rules_for(document, body_id):
    rules = document.get('tintRules', document)
    if body_id in rules:
        rules = rules[body_id]
    if not isinstance(rules.get('regions'), list) or not rules['regions']:
        raise ValueError('NPCM_TINT_RULES')
    values = [r.get('value') for r in rules['regions']]
    if any(not isinstance(v, int) or not 1 <= v <= 255 for v in values) or len(set(values)) != len(values):
        raise ValueError('NPCM_TINT_REGION_LABEL')
    return rules


def uv_islands(mesh):
    """Union only shared geometric edges with matching corner UVs at both ends."""
    mesh.calc_loop_triangles()
    triangles = list(mesh.loop_triangles)
    parent = list(range(len(triangles)))
    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    edges = {}
    uv = mesh.uv_layers.active.data
    for i, tri in enumerate(triangles):
        keys = [(int(v), int(round(uv[loop].uv.x * 1e6)), int(round(uv[loop].uv.y * 1e6))) for v, loop in zip(tri.vertices, tri.loops)]
        for j in range(3):
            key = tuple(sorted((keys[j], keys[(j + 1) % 3])))
            if key in edges:
                a, b = find(i), find(edges[key])
                if a != b:
                    parent[max(a, b)] = min(a, b)
            else:
                edges[key] = i
    roots = sorted({find(i) for i in range(len(triangles))})
    ids = {r: i for i, r in enumerate(roots)}
    return triangles, np.array([ids[find(i)] for i in range(len(triangles))], dtype=np.int32), len(roots)


def raster_geometry(objects, width, height):
    rows, all_positions = [], []
    island_count = 0
    for ob in mesh_objects(objects):
        mesh = ob.data
        if not mesh.uv_layers.active:
            raise ValueError('NPCM_TINT_UV_REQUIRED')
        local = np.empty(len(mesh.vertices) * 3, dtype=np.float64)
        mesh.vertices.foreach_get('co', local)
        local = local.reshape(-1, 3)
        matrix = np.array(ob.matrix_world)
        positions = local @ matrix[:3, :3].T + matrix[:3, 3]
        triangles, islands, count = uv_islands(mesh)
        groups = {g.index: g.name for g in ob.vertex_groups}
        skin = np.zeros(len(mesh.vertices), dtype=np.float32)
        for v in mesh.vertices:
            skin[v.index] = sum(g.weight for g in v.groups if groups.get(g.group) in ['Head', 'LeftHand', 'RightHand'])
        rows.append((ob, positions, triangles, islands + island_count, skin))
        island_count += count
        all_positions.append(positions)
    p = np.concatenate(all_positions)
    low, high = p.min(axis=0), p.max(axis=0)
    crown = high[2] - low[2]
    if crown <= 0:
        raise ValueError('NPCM_TINT_HEIGHT')
    xcenter, ycenter = (low[0] + high[0]) / 2, (low[1] + high[1]) / 2
    heights = np.full((height, width), np.nan, dtype=np.float32)
    xs = np.full((height, width), np.nan, dtype=np.float32)
    fronts = np.zeros((height, width), dtype=bool)
    skin_seed = np.zeros((height, width), dtype=bool)
    island_map = np.full((height, width), -1, dtype=np.int32)
    triangles_per_island = np.zeros(island_count, dtype=np.int32)
    for ob, positions, triangles, islands, skin in rows:
        uv_data = ob.data.uv_layers.active.data
        for tri, island in zip(triangles, islands):
            triangles_per_island[island] += 1
            uv = np.array([[uv_data[l].uv.x, 1 - uv_data[l].uv.y] for l in tri.loops])
            uv = uv * [width, height] - .5
            left, top = np.maximum(np.floor(uv.min(axis=0)).astype(int), 0)
            right, bottom = np.minimum(np.ceil(uv.max(axis=0)).astype(int), [width - 1, height - 1])
            if right < left or bottom < top:
                continue
            a, b, c = uv
            den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(den) < 1e-12:
                continue
            yy, xx = np.mgrid[top:bottom + 1, left:right + 1]
            wa = ((b[1] - c[1]) * (xx - c[0]) + (c[0] - b[0]) * (yy - c[1])) / den
            wb = ((c[1] - a[1]) * (xx - c[0]) + (a[0] - c[0]) * (yy - c[1])) / den
            wc = 1 - wa - wb
            inside = (wa >= -1e-7) & (wb >= -1e-7) & (wc >= -1e-7)
            if not inside.any():
                continue
            py, px = yy[inside], xx[inside]
            bary = np.column_stack((wa[inside], wb[inside], wc[inside]))
            v = positions[list(tri.vertices)]
            world = bary @ v
            h = (world[:, 2] - low[2]) / crown
            x = abs(world[:, 0] - xcenter) / crown
            normal = np.cross(v[1] - v[0], v[2] - v[0]); normal /= max(np.linalg.norm(normal), 1e-12)
            front = (normal[1] < .05) & (world[:, 1] <= ycenter + crown * .02)
            weights = bary @ skin[list(tri.vertices)]
            seed = (weights >= .5) & front & (((h > .84) & (h < .935) & (x < .055)) | ((x > .20) & (h > .35) & (h < .72)))
            heights[py, px] = h; xs[py, px] = x; fronts[py, px] = front
            skin_seed[py, px] = seed; island_map[py, px] = island
    return dict(heights=heights, xs=xs, fronts=fronts, skinSeed=skin_seed, islands=island_map,
                islandCount=island_count, trianglesPerIsland=triangles_per_island, crown=float(crown), bounds=[low.tolist(), high.tolist()])


def seeded_cluster(lab, candidate, seed, radius):
    selected = lab[candidate]
    seeded = lab[candidate & seed]
    if len(seeded) < 16:
        raise ValueError('NPCM_TINT_SEED_TOO_SMALL')
    initial = np.median(seeded, axis=0)
    sample = selected[::max(1, len(selected) // 20000)]
    # Deterministic Lab clustering with the first centre anchored by the band seed.
    centres = [initial]
    for _ in range(3):
        distance = np.min(np.sum((sample[:, None] - np.array(centres)[None]) ** 2, axis=2), axis=1)
        centres.append(sample[int(np.argmax(distance))])
    centres = np.array(centres)
    for _ in range(8):
        labels = np.argmin(np.sum((sample[:, None] - centres[None]) ** 2, axis=2), axis=1)
        updated = np.array([np.median(sample[labels == i], axis=0) if (labels == i).any() else centres[i] for i in range(len(centres))])
        if np.max(abs(updated - centres)) < .02:
            centres = updated
            break
        centres = updated
    seed_labels = np.argmin(np.sum((seeded[:, None] - centres[None]) ** 2, axis=2), axis=1)
    chosen = int(np.argmax(np.bincount(seed_labels, minlength=len(centres))))
    # Adjacent shading clusters are part of the same seeded cloth family.
    allowed = np.linalg.norm(centres - centres[chosen], axis=1) <= radius
    assigned = np.argmin(np.sum((selected[:, None] - centres[None]) ** 2, axis=2), axis=1)
    accepted = allowed[assigned] & (np.linalg.norm(selected - centres[chosen], axis=1) <= radius)
    result = np.zeros(candidate.shape, dtype=bool); result[candidate] = accepted
    return result, dict(seedPixels=int(len(seeded)), seedLab=initial.tolist(), clusterLab=centres[chosen].tolist(), clustersLab=centres.tolist(), selectedCluster=chosen)


def classify(pixels, geometry, rules):
    lab = rgb_to_lab(pixels[:, :, :3]).astype(np.float32)
    skin_seed = geometry['skinSeed'] & (lab[:, :, 0] > 25) & (lab[:, :, 0] < 90) & (lab[:, :, 1] > 4) & (lab[:, :, 2] > 4)
    if np.count_nonzero(skin_seed) < 16:
        raise ValueError('NPCM_TINT_SKIN_SEED_TOO_SMALL')
    skin_lab = np.median(lab[skin_seed], axis=0)
    skin = (np.linalg.norm(lab - skin_lab, axis=2) <= rules.get('skinLabRadius', 12)) & (geometry['islands'] >= 0)
    labels = np.zeros(pixels.shape[:2], dtype=np.uint8)
    island_map = geometry['islands']; valid = island_map >= 0
    island_sizes = np.bincount(island_map[valid], minlength=geometry['islandCount'])
    regions = []
    for rule in rules['regions']:
        lo, hi = rule['heightBand']; slo, shi = rule.get('seedHeightBand', [lo, hi]); xlo, xhi = rule.get('seedAbsX', [0, 1])
        candidate = (geometry['heights'] >= lo) & (geometry['heights'] <= hi)
        if rule.get('front'):
            candidate &= geometry['fronts']
        # An island must actually occupy the 3D region; a stray boundary texel
        # cannot classify an otherwise unrelated UV island as clothing.
        in_band = np.bincount(island_map[candidate], minlength=geometry['islandCount'])
        eligible = in_band >= np.maximum(1, island_sizes * rules.get('islandBandFraction', .08))
        candidate &= eligible[np.maximum(island_map, 0)] & valid
        seed = (geometry['heights'] >= slo) & (geometry['heights'] <= shi) & (geometry['xs'] >= xlo) & (geometry['xs'] <= xhi) & geometry['fronts']
        before_skin = int(np.count_nonzero(candidate))
        candidate &= ~skin
        selected, clustering = seeded_cluster(lab, candidate, seed, rule.get('labRadius', 24))
        selected &= labels == 0
        core_pixels = int(selected.sum())
        # Protect the skin cluster even where dilation crosses a UV island boundary.
        expanded = dilate(selected, 2) & ~skin & (labels == 0)
        labels[expanded] = rule['value']
        values, counts = np.unique(geometry['islands'][selected], return_counts=True)
        region = dict(id=rule['id'], value=rule['value'], heightBand=rule['heightBand'], front=bool(rule.get('front')), dilationPx=2,
                      corePixels=core_pixels, pixels=int(expanded.sum()), skinPixelsRemoved=before_skin - int(candidate.sum()),
                      islandBandFraction=rules.get('islandBandFraction', .08),
                      islands=[dict(id=int(i), pixels=int(n), bandPixels=int(in_band[i]), surfacePixels=int(island_sizes[i])) for i, n in zip(values, counts) if i >= 0], **clustering)
        if core_pixels < 16:
            raise ValueError('NPCM_TINT_MASK_TOO_SMALL')
        regions.append(region)
    return labels, regions, dict(seedPixels=int(skin_seed.sum()), lab=skin_lab.tolist(), radius=rules.get('skinLabRadius', 12), protectedPixels=int(skin.sum()))


def analysis_weld(objects):
    """Preserve exceptional quantized faces separately from the weld audit.

    remove_doubles drops collapsed/duplicate topology. Partition those faces in
    the analysis copy first, so its strict UV-corner assertion still holds. All
    original UV faces, including those exceptions, remain available to rasterize.
    The imported render objects and input GLB are never modified.
    """
    import bmesh
    analysis, records = [], []
    for ob in mesh_objects(objects):
        mesh = ob.data
        mesh.calc_loop_triangles()
        p = np.array([v.co[:] for v in mesh.vertices])
        _, canonical = np.unique(np.rint(p / 1e-7).astype(np.int64), axis=0, return_inverse=True)
        seen, exceptions = set(), set()
        for face in mesh.polygons:
            key = tuple(sorted(canonical[list(face.vertices)]))
            if len(set(key)) != len(key) or key in seen:
                exceptions.add(face.index)
            seen.add(key)
        for exceptional in ([False, True] if exceptions else [False]):
            clone = ob.copy(); clone.data = mesh.copy(); clone.name = ob.name + ('-uv-exceptions' if exceptional else '-uv-analysis')
            if exceptions:
                bm = bmesh.new(); bm.from_mesh(clone.data); bm.faces.ensure_lookup_table()
                remove = [face for face in bm.faces if (face.index in exceptions) != exceptional]
                bmesh.ops.delete(bm, geom=remove, context='FACES_ONLY'); bm.to_mesh(clone.data); bm.free()
            if exceptional:
                records.append(dict(exceptionalFaces=len(exceptions), reason='quantized collapsed/duplicate topology; original corner UVs rasterized separately'))
            else:
                records.extend(weld_uv_duplicates([clone]))
            analysis.append(clone)
    return analysis, records


def prepare(glb, out):
    g, binary = read_glb(glb)
    meshopt = any(any(k in v.get('extensions', {}) for k in ['EXT_meshopt_compression', 'KHR_meshopt_compression']) for v in g.get('bufferViews', []))
    import_path = Path(glb)
    if meshopt:
        import_path = out / 'plain.glb'
        tool = Path(__file__).with_name('albedo.mjs')
        subprocess.run(['node', str(tool), 'plain', '--glb', str(glb), '--out', str(import_path)], check=True, timeout=180)
    objects = import_glb(import_path)
    analysis, weld = analysis_weld(objects)
    texture_ids = {m['pbrMetallicRoughness']['baseColorTexture']['index'] for m in g.get('materials', []) if m.get('pbrMetallicRoughness', {}).get('baseColorTexture')}
    if len(texture_ids) == 1:
        image_id = g['textures'][next(iter(texture_ids))]['source']; image = g['images'][image_id]
        if image.get('uri') or image.get('bufferView') is None:
            raise ValueError('NPCM_TINT_EMBEDDED_IMAGE')
        view = g['bufferViews'][image['bufferView']]
        if view.get('extensions'):
            raise ValueError('NPCM_TINT_COMPRESSED_IMAGE')
        offset = view.get('byteOffset', 0); data = binary[offset:offset + view['byteLength']]
        texture = out / ('base_source.png' if image['mimeType'] == 'image/png' else 'base_source.jpg')
        texture.write_bytes(data)
    elif not texture_ids and Path(glb).name == 'l0.glb' and Path(glb).with_name('tile256.jpg').is_file():
        texture = out / 'base_source.jpg'; shutil.copyfile(Path(glb).with_name('tile256.jpg'), texture)
    else:
        raise ValueError('NPCM_TINT_ONE_BASE_TEXTURE')
    pixels = image_pixels(texture)
    geometry = raster_geometry(analysis, pixels.shape[1], pixels.shape[0])
    for clone in analysis:
        mesh = clone.data; bpy.data.objects.remove(clone); bpy.data.meshes.remove(mesh)
    return objects, pixels, geometry, dict(meshoptDecoded=meshopt, plainGlb=str(import_path) if meshopt else None, weld=weld, textureSha256=sha(texture))


def make_mask(glb, rules, body_id, output):
    output = Path(output)
    mask_path = output if output.suffix.lower() == '.png' else output / 'mask.png'
    out = mask_path.parent; out.mkdir(parents=True, exist_ok=True)
    objects, pixels, geometry, preparation = prepare(glb, out)
    labels, regions, skin = classify(pixels, geometry, rules)
    png_write(mask_path, labels)
    valid = geometry['islands'] >= 0
    island_ids = geometry['islands'][valid]
    counts = np.bincount(island_ids, minlength=geometry['islandCount'])
    front_counts = np.bincount(island_ids, weights=geometry['fronts'][valid], minlength=geometry['islandCount'])
    min_height = np.full(geometry['islandCount'], np.inf); max_height = np.full(geometry['islandCount'], -np.inf)
    np.minimum.at(min_height, island_ids, geometry['heights'][valid]); np.maximum.at(max_height, island_ids, geometry['heights'][valid])
    islands = [dict(id=i, triangles=int(geometry['trianglesPerIsland'][i]), pixels=int(counts[i]),
                    heightBand=[float(min_height[i]), float(max_height[i])] if counts[i] else None,
                    frontFraction=float(front_counts[i] / counts[i]) if counts[i] else 0) for i in range(geometry['islandCount'])]
    record = dict(schema='npcm-tintmask/1', id=body_id, sourceSha256=sha(glb), maskSha256=sha(mask_path),
                  mask=str(mask_path), format='R8', width=pixels.shape[1], height=pixels.shape[0], uvOrigin='top-left glTF; texture.flipY=false; nearest sampling',
                  regions=regions, skin=skin, islands=islands, islandCount=geometry['islandCount'], crown=geometry['crown'], bounds=geometry['bounds'],
                  method='weld_uv_duplicates; UV-continuous edge islands; 3D height/front bands; seeded Lab clusters minus hands/face skin; 2px dilation', **preparation)
    record_path = mask_path.with_suffix('.json') if output.suffix.lower() == '.png' else out / 'regions.json'
    dump(record_path, record)
    print('NPCM_TINT_MASK', json.dumps({k: record[k] for k in ['id', 'format', 'width', 'height', 'islandCount', 'maskSha256', 'meshoptDecoded']}), flush=True)
    return objects, pixels, labels, record


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('glb'); parser.add_argument('--rules', required=True); parser.add_argument('--id'); parser.add_argument('--out', required=True)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    document = json.loads(Path(args.rules).read_text())
    body_id = args.id or document.get('id') or ('x_' + Path(args.glb).parent.name if 'x_' + Path(args.glb).parent.name in document.get('tintRules', {}) else Path(args.glb).stem)
    make_mask(args.glb, rules_for(document, body_id), body_id, args.out)


if __name__ == '__main__':
    main()
