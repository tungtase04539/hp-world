"""NPC-only N1 scalp and continuous morph fields; no IO at import."""
import collections
import copy
import json
import math
from pathlib import Path

FACE = "jawW faceL cheek noseW noseB browR eyeH eyeS lipF chin sag".split()
BUILD = ["build_slim", "build_heavy", "build_athletic"]
LIMIT_MM = dict(zip(FACE, [8, 6, 5, 4, 3, 3, 2.5, 1.5, 2, 4, 5]))
MULTIPLIERS = {"build_slim": (.94, .97), "build_heavy": (1.10, 1.03), "build_athletic": (1.02, 1.05)}


def mip_chain(width, height):
    result = []
    while True:
        result.append({"width": width, "height": height, "bytes": width * height * 4})
        if width == 1 and height == 1:
            return result
        width, height = max(1, width // 2), max(1, height // 2)


def welded_ids(points):
    import numpy as np
    # Source UV/normal splits are preserved in output, welded only for analysis.
    table = {}
    # Match the Node union audit's Math.round(value * 1e6), including negative
    # half ties. Rounding in float32 can collapse a different set of vertices.
    keys = np.floor(np.asarray(points, dtype=np.float64) * 1e6 + .5).astype(np.int64)
    return np.array([table.setdefault(tuple(p), len(table)) for p in keys], dtype=np.int32)


def seam_vertices(points, triangles, joints, weights, names):
    """The actual A12 identity-mask boundary, including both sides of UV splits."""
    import numpy as np
    identity = [names.index(n) for n in ["Head", "head_end", "headfront", "neck", "LeftHand", "RightHand"]]
    keep = np.sum(weights * np.isin(joints, identity), axis=1) > .30
    selected = np.any(keep[triangles], axis=1)
    weld = welded_ids(points)
    edges = collections.defaultdict(set)
    for ti, tri in enumerate(weld[triangles]):
        for k in range(3):
            edges[tuple(sorted((int(tri[k]), int(tri[(k + 1) % 3]))))].add(bool(selected[ti]))
    boundary = set(v for edge, flags in edges.items() if len(flags) == 2 for v in edge)
    # Interior neck/hand vertices are protected from body builds as well.
    return np.isin(weld, list(boundary)), keep


def morph_field(points, sex, crown, head_weight, protected):
    """Same spatial field for skin, eyes, teeth, mouth and class A topology.

    No mesh/component index controls displacement. Coincident subpart points
    receive identical deltas. Garment consumers can reuse this function or the
    retained source-index mapping, without a nearest-object transfer heuristic.
    """
    import numpy as np
    p = np.asarray(points, dtype=np.float64)
    x, y, z = p.T
    cx = 0.0
    # Anatomical landmarks measured against the pinned metre-space source.
    eye = crown - (.147 if sex == "male" else .140)
    mouth = crown - (.211 if sex == "male" else .211)
    chin = crown - (.263 if sex == "male" else .265)
    nose = eye - .034
    front = np.clip((z - .005) / .045, 0, 1)
    head = (head_weight > .30).astype(float) * (~protected)
    def gauss(center, spread):
        return np.exp(-.5 * ((y - center) / spread) ** 2)
    def bell(center_x, center_y, sx, sy):
        return np.exp(-.5 * (((np.abs(x) - center_x) / sx) ** 2 + ((y - center_y) / sy) ** 2))
    face_gate = head * front * np.clip((y - chin + .018) / .028, 0, 1)
    raw = {}
    raw["jawW"] = np.column_stack((np.tanh(x / .028) * gauss(chin + .025, .035), x * 0, x * 0))
    # Uniform translation around the eye/mouth, with a smooth neck falloff.
    raw["faceL"] = np.column_stack((x * 0, np.clip((y - mouth) / .06, -1, 1), x * 0))
    raw["cheek"] = np.column_stack((np.tanh(x / .035) * bell(.048, eye - .043, .032, .026), x * 0,
                                     .35 * bell(.048, eye - .043, .032, .026)))
    raw["noseW"] = np.column_stack((np.tanh(x / .009) * bell(0, nose, .020, .025), x * 0, x * 0))
    raw["noseB"] = np.column_stack((x * 0, x * 0, bell(0, eye - .015, .017, .030)))
    raw["browR"] = np.column_stack((x * 0, x * 0, bell(.035, eye + .022, .032, .016)))
    raw["eyeH"] = np.column_stack((x * 0, -bell(.035, eye + .009, .024, .012), x * 0))
    raw["eyeS"] = np.column_stack((x * 0, np.tanh((y - eye) / .006) * bell(.035, eye, .026, .018), x * 0))
    raw["lipF"] = np.column_stack((x * 0, x * 0, bell(0, mouth, .028, .011)))
    raw["chin"] = np.column_stack((x * 0, -.35 * bell(0, chin + .012, .036, .020),
                                    bell(0, chin + .012, .036, .020)))
    sag = np.maximum(bell(.049, mouth - .006, .028, .034),
                     .65 * bell(.035, eye - .016, .027, .011))
    raw["sag"] = np.column_stack((x * 0, -sag, .20 * sag))
    result = {}
    for name, delta in raw.items():
        delta *= face_gate[:, None]
        norm = np.linalg.norm(delta, axis=1)
        delta *= (LIMIT_MM[name] / 1000) / max(1.0, float(norm.max(initial=0)))
        result[name] = delta.astype("<f4")
    t = y / crown
    # All three girth sections sit on a constant plateau: exact radial scale.
    shoulder = np.clip((t - .72) / .035, 0, 1) * np.clip((.85 - t) / .045, 0, 1)
    body_gate = np.clip((t - .08) / .12, 0, 1) * np.clip((.865 - t) / .035, 0, 1)
    body_gate *= (head_weight < .05) * (~protected)
    for name, (girth, width) in MULTIPLIERS.items():
        sx = ((girth - 1) * (1 - shoulder) + (width - 1) * shoulder) / .7
        sz = (girth - 1) / .7
        delta = np.column_stack(((x - cx) * sx * body_gate, x * 0, z * sz * body_gate))
        result[name] = delta.astype("<f4")
    return result


def decode_images(document, binary, work):
    import bpy
    import numpy as np
    result = []
    for i, image in enumerate(document["images"]):
        v = document["bufferViews"][image["bufferView"]]
        payload = binary[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]]
        file = Path(work) / ("decode_" + str(i) + (".png" if image["mimeType"] == "image/png" else ".jpg"))
        file.write_bytes(payload)
        decoded = bpy.data.images.load(str(file), check_existing=False)
        decoded.colorspace_settings.name = "Non-Color"
        pixels = np.empty(len(decoded.pixels), dtype=np.float32)
        decoded.pixels.foreach_get(pixels)
        h, w = decoded.size[1], decoded.size[0]
        # Blender rows are bottom-up, glTF texture coordinates are top-down.
        pixels = np.clip(np.floor(pixels.reshape(h, w, 4)[::-1] * 255 + .5), 0, 255).astype(np.uint8)
        result.append(pixels)
        bpy.data.images.remove(decoded)
        file.unlink()
    return result


def sample_forehead_skin(points, uv, image, head_weight, sex, crown, return_receipt=False):
    """One source-image swatch for the retained forehead and added scalp."""
    import numpy as np
    eye = crown - (.147 if sex == "male" else .140)
    h, w = image.shape[:2]
    forehead = ((head_weight > .5) & (np.abs(points[:, 0]) < .035)
                & (points[:, 1] > eye + .030) & (points[:, 1] < eye + .075)
                & (points[:, 2] > .070))
    samples = image[np.clip((uv[forehead, 1] * h).astype(int), 0, h - 1),
                    np.clip((uv[forehead, 0] * w).astype(int), 0, w - 1), :3].astype(float)
    samples = samples[(samples[:, 0] > 155) & (samples[:, 1] > 105) & (samples[:, 2] > 75)]
    forehead_samples = len(samples)
    if not len(samples):
        cheek = ((head_weight > .5) & (points[:, 2] > .065) & (np.abs(points[:, 0]) > .035)
                 & (np.abs(points[:, 0]) < .060) & (points[:, 1] > eye - .055) & (points[:, 1] < eye - .020))
        samples = image[np.clip((uv[cheek, 1] * h).astype(int), 0, h - 1),
                        np.clip((uv[cheek, 0] * w).astype(int), 0, w - 1), :3]
    rgb = np.median(samples, axis=0) if len(samples) else np.array([207., 160., 124.])
    receipt = {"region": "forehead" if forehead_samples else "cheek fallback" if len(samples) else "fixture fallback",
               "sampleCount": len(samples), "sampleEncoding": "RGB8 rows",
               "sampleSha256": __import__('hashlib').sha256(samples.astype(np.uint8).tobytes()).hexdigest(),
               "rgb": rgb.tolist()}
    return (rgb, receipt) if return_receipt else rgb


def load_hair_table(triangles, entry, source_hash, visual_review):
    """Decode the reviewed ordinal table. No build-time reclassification."""
    import hashlib
    import numpy as np
    index_hash = hashlib.sha256(triangles.astype("<u4").tobytes()).hexdigest()
    if (entry.get("sourceSha256") != source_hash or entry.get("sourceIndexSha256") != index_hash
            or entry.get("sourceTriangles") != len(triangles)):
        raise ValueError("HAIR_TABLE_SOURCE")
    values = []
    for count, label in entry["runs"]:
        if type(count) is not int or count <= 0 or label not in [0, 1]:
            raise ValueError("HAIR_TABLE_RUN")
        values.extend([label] * count)
    labels = np.asarray(values, dtype=np.uint8)
    if len(labels) != len(triangles) or hashlib.sha256(labels.tobytes()).hexdigest() != entry["labelsSha256"]:
        raise ValueError("HAIR_TABLE_HASH")
    seen = set()
    for row in entry["overrides"]:
        i = row["ordinal"]
        if type(i) is not int or i < 0 or i >= len(labels) or i in seen or labels[i] != row["label"] or not row["reason"]:
            raise ValueError("HAIR_TABLE_OVERRIDE")
        seen.add(i)
    return labels.astype(bool), index_hash


def rebake_head_pixels(points, triangles, uv, image, head_weight, sex, crown,
                       skin_rgb=None, protection_triangles=None, return_protected=False):
    """Erase photo-baked fringe on retained skin without changing source bytes.

    UV rasterization uses actual metre-space positions. Small anatomical eye,
    brow, nostril and lip ellipses protect dark facial features. Only selected
    dark head pixels receive sampled cheek skin; body/garment pixels are fixed.
    """
    import numpy as np
    base = image.copy()
    h, w = base.shape[:2]
    eye = crown - (.147 if sex == "male" else .140)
    skin = (sample_forehead_skin(points, uv, image, head_weight, sex, crown)
            if skin_rgb is None else np.asarray(skin_rgb))
    painted = np.zeros((h, w), dtype=bool)
    legacy_protected = np.zeros((h, w), dtype=bool)
    if protection_triangles is not None:
        _, _, legacy_protected = rebake_head_pixels(points, protection_triangles, uv, image,
            head_weight, sex, crown, skin_rgb=skin, return_protected=True)
    protected_pixels = legacy_protected.copy()
    for tri in triangles:
        if head_weight[tri].max() < .3:
            continue
        q = uv[tri] * np.array([w, h])
        xmin, xmax = max(0, int(np.floor(q[:, 0].min()))), min(w - 1, int(np.ceil(q[:, 0].max())))
        ymin, ymax = max(0, int(np.floor(q[:, 1].min()))), min(h - 1, int(np.ceil(q[:, 1].max())))
        det = (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (q[1, 1] - q[0, 1])
        if abs(det) < 1e-8 or xmax < xmin or ymax < ymin:
            continue
        xx, yy = np.meshgrid(np.arange(xmin, xmax + 1) + .5, np.arange(ymin, ymax + 1) + .5)
        b1 = ((xx - q[0, 0]) * (q[2, 1] - q[0, 1]) - (yy - q[0, 1]) * (q[2, 0] - q[0, 0])) / det
        b2 = ((yy - q[0, 1]) * (q[1, 0] - q[0, 0]) - (xx - q[0, 0]) * (q[1, 1] - q[0, 1])) / det
        b0 = 1 - b1 - b2
        p = b0[:, :, None] * points[tri[0]] + b1[:, :, None] * points[tri[1]] + b2[:, :, None] * points[tri[2]]
        x, y, z = p[:, :, 0], p[:, :, 1], p[:, :, 2]
        def ellipse(cx, cy, rx, ry):
            return ((np.abs(x) - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1
        features = (ellipse(.033, eye - .002, .020, .010) | ellipse(.033, eye + .023, .022, .004)
                    | ellipse(.012, eye - .043, .016, .010) | ellipse(0, eye - .064, .033, .012))
        ear = (np.abs(x) > .073) & (z < .035) & (z > -.045) & (y > eye - .085) & (y < eye + .025)
        region = (y > eye - .035) & (z > .030)
        color = image[ymin:ymax + 1, xmin:xmax + 1, :3]
        inside = (b0 >= -1e-8) & (b1 >= -1e-8) & (b2 >= -1e-8)
        protected_pixels[ymin:ymax + 1, xmin:xmax + 1] |= inside & (features | ear)
        # Blend the new scalp tone over its forehead join. This also erases
        # light photo-baked fringe pixels, whose colour alone is ambiguous.
        forehead = (y > eye + .025) & (z > .035)
        selected = inside & region & ~features & ~ear & ((color.max(axis=2) < 155) | forehead)
        blend = np.clip((y - eye - .015) / .035, 0, 1)
        blend = blend * blend * (3 - 2 * blend)
        alpha = np.where(color.max(axis=2) < 155, 1., blend)
        replacement = np.clip(np.floor(color * (1-alpha[:, :, None])
            + skin[None, None, :] * alpha[:, :, None] + .5), 0, 255).astype(np.uint8)
        base[ymin:ymax + 1, xmin:xmax + 1, :3][selected] = replacement[selected]
        painted[ymin:ymax + 1, xmin:xmax + 1] |= selected
    # UV islands can overlap. Restore the union of every feature window after
    # all triangles, so traversal order cannot erase an eye through another UV.
    base[protected_pixels] = image[protected_pixels]
    painted = np.any(base != image, axis=2)
    receipt = {"skinSampleRgb": skin.tolist(), "blendMethod": "35 mm smoothstep forehead blend; full dark-fringe replacement",
                  "paintedPixels": int(painted.sum()), "protectedPixels": int(protected_pixels.sum()),
                  "protectedOriginalSha256": __import__('hashlib').sha256(image[protected_pixels].tobytes()).hexdigest(),
                  "protectedRebakedSha256": __import__('hashlib').sha256(base[protected_pixels].tobytes()).hexdigest(),
                  "originalPixelSha256": __import__('hashlib').sha256(image.tobytes()).hexdigest(),
                  "rebakedPixelSha256": __import__('hashlib').sha256(base.tobytes()).hexdigest(),
                  "changedPixelMaskSha256": __import__('hashlib').sha256(painted.tobytes()).hexdigest()}
    if protection_triangles is not None:
        receipt.update({"legacyProtectedPixels": int(legacy_protected.sum()),
            "legacyProtectedOriginalSha256": __import__('hashlib').sha256(image[legacy_protected].tobytes()).hexdigest(),
            "legacyProtectedRebakedSha256": __import__('hashlib').sha256(base[legacy_protected].tobytes()).hexdigest()})
    return (base, receipt, protected_pixels) if return_protected else (base, receipt)


def repair_topology(points, triangles):
    """One-micrometre weld, oriented incidence and strict vertex links."""
    import numpy as np
    weld = welded_ids(points)
    edges, incident = collections.defaultdict(list), collections.defaultdict(list)
    links = collections.defaultdict(lambda: collections.defaultdict(list))
    keys, duplicate, degenerate = set(), [], []
    geometry = np.asarray(points, dtype=float)[np.asarray(triangles, dtype=int)]
    areas = np.cross(geometry[:, 1]-geometry[:, 0], geometry[:, 2]-geometry[:, 0])
    squares = np.sum(areas*areas, axis=1)
    for ti, tri in enumerate(triangles):
        wt = weld[tri]; key = tuple(sorted(int(v) for v in wt))
        if key in keys:
            duplicate.append(ti)
        keys.add(key)
        if squares[ti] <= 1e-16:
            degenerate.append(ti)
        for k in range(3):
            v, a, b = [int(wt[(k+j) % 3]) for j in range(3)]
            incident[v].append(ti); links[v][a].append(b); links[v][b].append(a)
            edges[tuple(sorted((v, a)))].append((ti, int(tri[k]), int(tri[(k+1) % 3]), 1 if v < a else -1))
    bowties, nm_vertices = [], []
    for v, link in sorted(links.items()):
        remaining, components = set(link), 0
        while remaining:
            todo = [min(remaining)]; components += 1
            while todo:
                i = todo.pop()
                if i in remaining:
                    remaining.remove(i); todo.extend(link[i])
        if components > 1:
            bowties.append(v)
        if components > 1 or any(len(nb) != 2 for nb in link.values()):
            nm_vertices.append(v)
    return {"weld": weld, "edges": edges, "incident": incident,
            "boundary": [e for e, rows in sorted(edges.items()) if len(rows) == 1],
            "nmEdges": [e for e, rows in sorted(edges.items()) if len(rows) > 2],
            "winding": [e for e, rows in sorted(edges.items()) if len(rows) == 2 and sum(r[3] for r in rows)],
            "bowties": bowties, "nmVertices": nm_vertices, "degenerate": degenerate, "duplicate": duplicate}


def repair_coverage(points, triangles, ordinal, active, source_ordinals):
    """Sixteen interior barycentric samples, raycast along both normal signs."""
    import numpy as np
    q = np.asarray(points, dtype=float)[np.asarray(triangles, dtype=int)]; candidate = q[ordinal]
    normal = np.cross(candidate[1]-candidate[0], candidate[2]-candidate[0])
    normal /= max(1e-30, float(np.linalg.norm(normal)))
    ids = [i for i in active if i != ordinal and source_ordinals[i] >= 0]
    if not ids:
        return None
    rows = q[ids]; e1, e2 = rows[:, 1]-rows[:, 0], rows[:, 2]-rows[:, 0]
    h = np.cross(np.broadcast_to(normal, e2.shape), e2); det = np.sum(e1*h, axis=1)
    valid = np.abs(det) > 1e-20; inv = np.divide(1., det, out=np.zeros_like(det), where=valid); maximum = 0.
    for i in range(4):
        for j in range(4):
            u, v = math.sqrt((i+.5)/4), (j+.5)/4
            sample = (1-u)*candidate[0]+u*(1-v)*candidate[1]+u*v*candidate[2]
            s = sample-rows[:, 0]; b = np.sum(s*h, axis=1)*inv; cross = np.cross(s, e1)
            c = np.sum(cross*normal, axis=1)*inv; d = np.sum(e2*cross, axis=1)*inv
            inside = valid & (b >= -1e-8) & (c >= -1e-8) & (b+c <= 1+1e-8)
            if not inside.any():
                return None
            distance = float(np.min(np.abs(d[inside])))
            if distance > .0005:
                return None
            maximum = max(maximum, distance)
    return maximum


def biharmonic_membrane(rim):
    """Fixed-rim disk: least-squares Laplacian geometry, harmonic attributes."""
    import numpy as np
    n = len(rim); count = 2*n+1
    triangles = []
    for k in range(n):
        kk = (k+1) % n
        triangles.extend([[k, kk, n+kk], [k, n+kk, n+k], [n+k, n+kk, 2*n]])
    adjacency = [set() for _ in range(count)]
    for tri in triangles:
        for k in range(3):
            adjacency[tri[k]].add(tri[(k+1) % 3]); adjacency[tri[(k+1) % 3]].add(tri[k])
    laplacian = np.zeros((count, count), dtype=float)
    for i, neighbors in enumerate(adjacency):
        laplacian[i, i] = len(neighbors)
        for j in sorted(neighbors):
            laplacian[i, j] = -1
    free, fixed = laplacian[:, n:], laplacian[:, :n]
    positions = np.concatenate([rim, np.linalg.solve(free.T@free, -free.T@fixed@rim)])
    harmonic = np.maximum(0., np.linalg.solve(laplacian[n:, n:], -laplacian[n:, :n]))
    harmonic /= harmonic.sum(axis=1)[:, None]
    coefficients = np.concatenate([np.eye(n), harmonic])
    angles = np.arange(n)*math.tau/n
    rim_uv = np.column_stack([.5+.42*np.cos(angles), .5+.42*np.sin(angles)])
    uv = coefficients@rim_uv
    q = positions.astype('<f4')[triangles].astype(float)
    cross = np.cross(q[:, 1]-q[:, 0], q[:, 2]-q[:, 0])
    if np.any(np.sum(cross*cross, axis=1) <= 4e-16):
        return None
    return positions.astype('<f4'), coefficients, np.asarray(triangles, dtype=int), uv.astype('<f4')


def liepa_rim(points, loop, top, normal_of):
    """Rim-only DP: lexicographic minimum of max dihedral, then total area."""
    import numpy as np
    q = points[loop]; n = len(loop); scores, choice, normals = {}, {}, {}
    for span in range(2, n):
        for i in range(n-span):
            j = i+span; best = None
            for k in range(i+1, j):
                cross = np.cross(q[k]-q[i], q[j]-q[i]); square = float(cross@cross)
                if square <= 4e-16:
                    continue
                normal = cross/math.sqrt(square); area = math.sqrt(square)/2; maximum = 0.; valid = True
                for a, b in [(i, k), (k, j), (j, i)]:
                    key = (min(a, b), max(a, b)); rim_edge = abs(a-b) == 1 or {a,b} == {0,n-1}
                    edge = tuple(sorted((int(top['weld'][loop[a]]), int(top['weld'][loop[b]]))))
                    if rim_edge:
                        neighbors = top['edges'].get(edge, [])
                        if len(neighbors) != 1:
                            valid = False; break
                        maximum = max(maximum, math.acos(float(np.clip(normal@normal_of(top['faceIds'][neighbors[0][0]]), -1, 1))))
                    elif key == (i, j):
                        if edge in top['edges']:
                            valid = False; break
                    else:
                        if key not in scores:
                            valid = False; break
                        maximum = max(maximum, scores[key][0], math.acos(float(np.clip(normal@normals[key], -1, 1)))); area += scores[key][1]
                score = (maximum, area, k)
                if valid and (best is None or score < best[0]):
                    best = (score, normal)
            if best:
                scores[(i, j)] = best[0][:2]; choice[(i, j)] = best[0][2]; normals[(i, j)] = best[1]
    if (0, n-1) not in choice:
        return None
    pending, output = [(0, n-1)], []
    while pending:
        i, j = pending.pop()
        if j-i >= 2:
            k = choice[(i, j)]; output.append([loop[i], loop[k], loop[j]]); pending.extend([(k, j), (i, k)])
    return output


def repair_source(attrs, triangles, hair_deleted, fields, protected, names, sex, crown):
    """Edit a separate mesh; every removed source ordinal gets a checked receipt.

    Source vertex arrays are never mutated. Unresolved operations stay visible
    in defectsAfter. No source defect is exempted from the global union gate.
    """
    import numpy as np
    data = {key: [row.copy() for row in values] for key, values in attrs.items()}
    deltas = {key: [row.copy() for row in values] for key, values in fields.items()}
    faces = [list(map(int, row)) for row in triangles]; origins = list(range(len(faces))); orientation = [False]*len(faces)
    active = set(np.flatnonzero(~hair_deleted).tolist())
    provenance = [{'source': i, 'mode': 'copy'} for i in range(len(attrs['POSITION']))]
    changed, reversed_faces, deleted, fills, notes = set(), set(), [], [], []
    classes = collections.defaultdict(set); eye = crown-(.147 if sex == 'male' else .140)
    def point_array():
        return np.asarray(data['POSITION'], dtype=float)
    def scan():
        ids = sorted(active); result = repair_topology(point_array(), np.asarray([faces[i] for i in ids], dtype=int))
        result['faceIds'] = ids
        return result
    def region(vertices):
        votes = np.zeros(24)
        for v in vertices:
            for j, w in zip(data['JOINTS_0'][v], data['WEIGHTS_0'][v]):
                votes[int(j)] += float(w)
        return names[int(np.argmax(votes))]
    initial = scan(); hair_edges = set()
    for tri in triangles[hair_deleted]:
        for k in range(3):
            hair_edges.add(tuple(sorted((int(initial['weld'][tri[k]]), int(initial['weld'][tri[(k+1) % 3]])))))
    boundary_graph = collections.defaultdict(set)
    for a, b in initial['boundary']:
        boundary_graph[a].add(b); boundary_graph[b].add(a)
    pp = point_array(); representatives = {int(w): i for i, w in reversed(list(enumerate(initial['weld'])))}
    remaining, scalp_components = set(boundary_graph), []
    while remaining:
        todo, group = [min(remaining)], set()
        while todo:
            v = todo.pop()
            if v in remaining:
                remaining.remove(v); group.add(v); todo.extend(boundary_graph[v])
        coords = pp[[representatives[v] for v in sorted(group)]]; center = coords.mean(axis=0)
        cut = any(a in group and b in group for a, b in hair_edges)
        scalp = np.max(coords[:, 1]) > eye+.07 and np.min(coords[:, 1]) > eye-.12
        nape = center[2] < -.025 and center[1] > eye-.12 and np.max(coords[:, 1]) > eye-.02
        if cut or scalp or nape:
            scalp_components.append({'sourceIds': [representatives[v] for v in sorted(group)], 'reason': 'hair cut' if cut else 'scalp' if scalp else 'nape'})
    scalp_ids = {i for row in scalp_components for i in row['sourceIds']}
    scalp_keys = {tuple(np.floor(pp[i]*1e6+.5).astype('int64')) for i in scalp_ids}
    def is_scalp_vertex(v):
        return tuple(np.floor(np.asarray(data['POSITION'][v], dtype=float)*1e6+.5).astype('int64')) in scalp_keys
    def summary(top):
        scalp = {int(top['weld'][i]) for i in range(len(data['POSITION'])) if is_scalp_vertex(i)}
        counts = {}; full = {}
        for label, values in [('boundary', top['boundary']), ('nonManifoldEdges', top['nmEdges']), ('winding', top['winding'])]:
            counts[label] = sum(not scalp.intersection(e) for e in values); full[label] = len(values)
        for label, values in [('nonManifoldVertices', top['nmVertices']), ('bowties', top['bowties'])]:
            counts[label] = sum(v not in scalp for v in values); full[label] = len(values)
        for label in ['degenerate', 'duplicate']:
            counts[label] = full[label] = len(top[label])
        rows = []
        for label, values in [('boundary', top['boundary']), ('nonManifoldEdge', top['nmEdges']), ('winding', top['winding'])]:
            for e in values:
                ids = sorted({origins[top['faceIds'][r[0]]] for r in top['edges'][e]}); vs = top['edges'][e][0][1:3]
                rows.append({'class': label, 'region': region(vs), 'ordinals': ids, 'positions': [np.asarray(data['POSITION'][v], dtype=float).tolist() for v in vs], 'outsideScalp': not bool(scalp.intersection(e)), 'incidence': len(top['edges'][e])})
        return {'outsideScalp': counts, 'full': full, 'elements': rows}
    before = summary(initial)
    protected_incident = {int(v): set() for v in np.flatnonzero(protected)}
    for ordinal in np.flatnonzero(~hair_deleted):
        for v in triangles[ordinal]:
            if int(v) in protected_incident:
                protected_incident[int(v)].add(int(ordinal))
    protected_incident = {v: rows for v, rows in protected_incident.items() if rows}
    def removable(ids):
        absent = changed | {row['ordinal'] for row in deleted} | {origins[i] for i in ids if origins[i] >= 0}
        return all(rows-absent for rows in protected_incident.values())
    def copy_vertex(v, position=None, partner=None, mode='split', interpolation=None):
        i = len(provenance)
        for key in data:
            value = data[key][v].copy()
            if key == 'POSITION' and position is not None:
                value = np.asarray(position, dtype=attrs[key].dtype)
            if partner is not None and key in ['POSITION', 'JOINTS_0', 'WEIGHTS_0']:
                value = data[key][partner].copy()
            if interpolation is not None and key in ['NORMAL', 'TANGENT', 'TEXCOORD_0']:
                a, b, t = interpolation
                value = (1-t)*np.asarray(data[key][a], dtype=float)+t*np.asarray(data[key][b], dtype=float)
                if key in ['NORMAL', 'TANGENT']:
                    value[:3] /= max(1e-20, float(np.linalg.norm(value[:3])))
                value = np.asarray(value, dtype=attrs[key].dtype)
            data[key].append(value)
        for key in deltas:
            deltas[key].append(deltas[key][partner if partner is not None else v].copy())
        row = dict(provenance[v]); row['mode'] = mode
        row['positionSource'] = provenance[v].get('positionSource', provenance[v].get('partner', provenance[v]['source']))
        if partner is not None:
            row['partner'] = int(provenance[partner].get('partner', provenance[partner]['source']))
            if mode == 'tjunction':
                row['positionSource'] = row['partner']
        if interpolation is not None:
            a, b, t = interpolation; row['interpolation'] = [int(provenance[a]['source']), int(provenance[b]['source']), float(t)]
        provenance.append(row)
        return i
    def touch(i, cls):
        if origins[i] >= 0:
            changed.add(origins[i]); classes[origins[i]].add(cls)
    def geometric_normal(i):
        q = np.asarray([data['POSITION'][v] for v in faces[i]], dtype=float); n = np.cross(q[1]-q[0], q[2]-q[0])
        return n/max(1e-30, float(np.linalg.norm(n)))
    for pass_id in range(3):
        print('SOURCE_REPAIR', sex, 'pass', pass_id+1, 'active', len(active), flush=True)
        top = scan(); nm_count = collections.Counter(top['faceIds'][r[0]] for e in top['nmEdges'] for r in top['edges'][e])
        candidates = sorted(i for i, n in nm_count.items() if n >= 2)
        candidates += sorted({top['faceIds'][r[0]] for e in top['nmEdges'] if len(top['edges'][e]) == 3 for r in top['edges'][e]}-set(candidates))
        for i in candidates:
            if i not in active or i >= len(triangles) or origins[i] in changed or len(deleted) >= 60 or any(is_scalp_vertex(v) for v in faces[i]) or not removable([i]):
                continue
            maximum = repair_coverage(point_array(), faces, i, sorted(active), origins)
            if maximum is not None:
                active.remove(i); changed.discard(origins[i]); deleted.append({'ordinal': int(origins[i]), 'class': 'lid' if nm_count[i] >= 2 else 'fin', 'coverageMaxM': maximum, 'region': region(faces[i])})
        top = scan(); pairings = {}
        for edge, rows in sorted(top['edges'].items()):
            if len(rows) <= 2:
                if len(rows) == 2:
                    pairings[edge] = [(rows[0][0], rows[1][0])]
                continue
            a, b = rows[0][1:3]; axis = np.asarray(data['POSITION'][b], dtype=float)-data['POSITION'][a]; axis /= max(1e-30, float(np.linalg.norm(axis)))
            seed = np.eye(3)[int(np.argmin(np.abs(axis)))]; xaxis = np.cross(axis, seed); xaxis /= np.linalg.norm(xaxis); yaxis = np.cross(axis, xaxis)
            midpoint = (np.asarray(data['POSITION'][a], dtype=float)+data['POSITION'][b])*.5
            def angle(row):
                tri = faces[top['faceIds'][row[0]]]; q = np.mean(np.asarray([data['POSITION'][v] for v in tri], dtype=float), axis=0)-midpoint
                return (math.atan2(float(q@yaxis), float(q@xaxis)), top['faceIds'][row[0]])
            ordered = sorted(rows, key=angle); options = []
            for offset in range(len(ordered)):
                seq = ordered[offset:]+ordered[:offset]; pairs = [(seq[k], seq[k+1]) for k in range(0, len(seq)-1, 2)]
                score = (sum(a[3] == b[3] for a, b in pairs), sum(1-float(geometric_normal(top['faceIds'][a[0]]) @ geometric_normal(top['faceIds'][b[0]])) for a, b in pairs), offset)
                options.append((score, [(a[0], b[0]) for a, b in pairs]))
            pairings[edge] = min(options, key=lambda row: row[0])[1]
        graph = collections.defaultdict(lambda: collections.defaultdict(set))
        for edge, pairs in pairings.items():
            for v in edge:
                for a, b in pairs:
                    graph[v][a].add(b); graph[v][b].add(a)
        occupied = {tuple(np.floor(p*1e6+.5).astype('int64')) for p in point_array()}
        def previous_weld(k):
            return int(top['weld'][k]) if k < len(top['weld']) else -1
        for v, incident in sorted(top['incident'].items()):
            if any(is_scalp_vertex(k) for i in incident for k in faces[top['faceIds'][i]] if previous_weld(k) == v):
                continue
            remaining, components = set(incident), []
            while remaining:
                todo, component = [min(remaining)], []
                while todo:
                    i = todo.pop()
                    if i in remaining:
                        remaining.remove(i); component.append(top['faceIds'][i]); todo.extend(sorted(graph[v][i]))
                components.append(sorted(component))
            def area(component):
                total = 0.
                for i in component:
                    q = np.asarray([data['POSITION'][k] for k in faces[i]], dtype=float); total += float(np.linalg.norm(np.cross(q[1]-q[0], q[2]-q[0])))
                return total
            components.sort(key=lambda group: (-area(group), group))
            for component in components[1:]:
                if len(changed | {origins[i] for i in component if origins[i] >= 0}) > len(triangles)*.10 or not removable(component):
                    notes.append({'class': 'split-blocked', 'ordinals': [origins[i] for i in component], 'reason': 'budget or protected source vertex'}); continue
                old = sorted({k for i in component for k in faces[i] if previous_weld(k) == v})
                if not old:
                    continue
                if any(provenance[k]['source'] < 0 or provenance[k]['mode'] == 'snap' for k in old):
                    notes.append({'class': 'split-blocked', 'ordinals': [origins[i] for i in component], 'reason': 'harmonic interior or previously snapped corner'}); continue
                base = attrs['POSITION'][provenance[old[0]].get('positionSource', provenance[old[0]].get('partner', provenance[old[0]]['source']))].astype(float)
                center = np.mean(np.asarray([data['POSITION'][k] for i in component for k in faces[i]], dtype=float), axis=0); direction = center-base
                if np.linalg.norm(direction) < 1e-15:
                    direction = np.mean(np.asarray([data['NORMAL'][k] for k in old], dtype=float), axis=0)
                direction /= max(1e-30, float(np.linalg.norm(direction))); target = (base+direction*.000003).astype('<f4')
                key = tuple(np.floor(target.astype(float)*1e6+.5).astype('int64'))
                if key in occupied or any(np.linalg.norm(target.astype(float)-attrs['POSITION'][provenance[k].get('positionSource', provenance[k].get('partner', provenance[k]['source']))]) > .000005 for k in old):
                    notes.append({'class': 'split-blocked', 'ordinals': [origins[i] for i in component], 'reason': 'unique micrometre key or five-micrometre bound'}); continue
                occupied.add(key); copies = {k: copy_vertex(k, target, mode='split') for k in old}
                for i in component:
                    faces[i] = [copies.get(k, k) for k in faces[i]]; touch(i, 'split')
        top = scan(); adj = collections.defaultdict(list)
        for rows in top['edges'].values():
            if len(rows) == 2:
                a, b = rows; flip = a[3] == b[3]; adj[a[0]].append((b[0], flip)); adj[b[0]].append((a[0], flip))
        seen, desired_orientation = set(), {}
        for start in range(len(top['faceIds'])):
            if start in seen:
                continue
            todo, parity = [start], {start: False}
            while todo:
                i = todo.pop(); seen.add(i)
                for nb, flip in sorted(adj[i]):
                    if nb not in parity:
                        parity[nb] = parity[i] ^ flip; todo.append(nb)
            signs = [float(geometric_normal(top['faceIds'][i]) @ np.mean(np.asarray([data['NORMAL'][v] for v in faces[top['faceIds'][i]]], dtype=float), axis=0))*(-1 if flip else 1) for i, flip in parity.items()]
            invert = sum(s < 0 for s in signs) > len(signs)/2
            for i, flip in sorted(parity.items()):
                ti = top['faceIds'][i]
                desired_orientation[ti] = orientation[ti] ^ flip ^ invert
        by_origin = collections.defaultdict(list)
        for i in sorted(active):
            by_origin[origins[i] if origins[i] >= 0 else -i-1].append(i)
        for ordinal, group in sorted(by_origin.items()):
            target = sum(desired_orientation.get(i, orientation[i]) for i in group) > len(group)/2
            changes = [i for i in group if orientation[i] != target]
            if changes and removable(changes) and not any(is_scalp_vertex(v) for i in changes for v in faces[i]) and len(changed | {origins[i] for i in changes if origins[i] >= 0}) <= len(triangles)*.10:
                for i in changes:
                    faces[i] = list(reversed(faces[i])); orientation[i] = target; touch(i, 'winding')
        # Near-coincident boundary pairs: move the entire smaller kept fan.
        # Accept only a strict boundary reduction without a new incidence,
        # winding, collapsed triangle, disconnected vertex link or orphan.
        top = scan(); boundary_vertices = sorted({v for edge in top['boundary'] for row in top['edges'][edge] for v in row[1:3] if not is_scalp_vertex(v)})
        points_now = point_array(); candidates = []
        for at, a in enumerate(boundary_vertices):
            if provenance[a]['mode'] not in ['copy', 'split']:
                continue
            d = np.linalg.norm(points_now[boundary_vertices[at+1:]]-points_now[a], axis=1)
            for k in np.flatnonzero((d > .000001) & (d <= .0005)):
                b = boundary_vertices[at+1+int(k)]
                if int(top['weld'][a]) != int(top['weld'][b]):
                    candidates.append((float(d[k]), a, b))
        snapped = set()
        for distance, a, b in sorted(candidates):
            wa, wb = int(top['weld'][a]), int(top['weld'][b])
            if wa in snapped or wb in snapped:
                continue
            from_v, to_v = (a, b) if (len(top['incident'][wa]), wa) <= (len(top['incident'][wb]), wb) else (b, a)
            source_weld, target_weld = int(top['weld'][from_v]), int(top['weld'][to_v])
            partner = provenance[to_v].get('partner', provenance[to_v]['source'])
            if partner < 0 or not np.array_equal(data['POSITION'][to_v], attrs['POSITION'][partner]):
                continue
            fan = sorted({top['faceIds'][i] for i in top['incident'][source_weld]})
            if any(v >= len(top['weld']) for i in fan for v in faces[i]):
                continue
            old = sorted({v for i in fan for v in faces[i] if int(top['weld'][v]) == source_weld})
            if any(provenance[v]['mode'] not in ['copy', 'split'] or 'interpolation' in provenance[v] or np.linalg.norm(attrs['POSITION'][partner].astype(float)-attrs['POSITION'][provenance[v]['source']]) > .0005 for v in old):
                continue
            if any(target_weld in top['weld'][faces[i]] for i in fan) or not removable(fan) or len(changed | {origins[i] for i in fan if origins[i] >= 0}) > len(triangles)*.10:
                continue
            incidence = {e: len(rows) for e, rows in top['edges'].items()}; directions = {e: sum(r[3] for r in rows) for e, rows in top['edges'].items()}
            hypothetical = {}
            good = True
            for i in fan:
                tri = [int(top['weld'][v]) for v in faces[i]]; new = [target_weld if v == source_weld else v for v in tri]
                geometry = points_now[faces[i]].copy()
                for k, v in enumerate(tri):
                    if v == source_weld:
                        geometry[k] = attrs['POSITION'][partner]
                area = np.cross(geometry[1]-geometry[0], geometry[2]-geometry[0])
                if float(area@area) <= 4e-16 or float(area@geometric_normal(i)) <= 0:
                    good = False; break
                hypothetical[i] = new
                for values, sign in [(tri, -1), (new, 1)]:
                    for k in range(3):
                        u, v = values[k], values[(k+1) % 3]; edge = tuple(sorted((u, v)))
                        incidence[edge] = incidence.get(edge, 0)+sign; directions[edge] = directions.get(edge, 0)+sign*(1 if u < v else -1)
            if not good or sum(n == 1 for n in incidence.values()) >= len(top['boundary']):
                continue
            if any(n > max(2, len(top['edges'].get(e, []))) or n == 2 and directions[e] != 0 for e, n in incidence.items() if e not in top['winding']):
                continue
            link = collections.defaultdict(list)
            around = {top['faceIds'][i] for i in top['incident'][source_weld]+top['incident'][target_weld]}
            if any(v >= len(top['weld']) for i in around for v in faces[i]):
                continue
            for i in sorted(around):
                tri = hypothetical.get(i, [int(top['weld'][v]) for v in faces[i]])
                others = [v for v in tri if v != target_weld]
                if len(others) == 2:
                    u, v = others; link[u].append(v); link[v].append(u)
            todo, visited = [min(link)] if link else [], set()
            while todo:
                v = todo.pop()
                if v not in visited:
                    visited.add(v); todo.extend(link[v])
            if len(visited) != len(link) or any(len(rows) > 2 for rows in link.values()):
                continue
            copies = {v: copy_vertex(v, partner=partner, mode='snap') for v in old}
            for i in fan:
                faces[i] = [copies.get(v, v) for v in faces[i]]; touch(i, 'snap')
            notes.append({'class': 'snap', 'region': region(old), 'sourceVertices': old, 'partner': partner,
                          'maxOffsetM': max(float(np.linalg.norm(attrs['POSITION'][partner].astype(float)-attrs['POSITION'][provenance[v]['source']])) for v in old),
                          'maxMorphChangeM': max(float(np.linalg.norm(deltas[name][partner].astype(float)-deltas[name][v])) for name in deltas for v in old),
                          'maxWeightChange': max(float(np.max(np.abs(data['WEIGHTS_0'][partner].astype(float)-data['WEIGHTS_0'][v]))) for v in old)})
            snapped.update([source_weld, target_weld])
        # Branch pinches have been split above. Insert exact partner seam
        # corners in their opposite edge's own UV island before triangulation.
        for _ in range(3):
            top = scan(); boundary = [e for e in top['boundary'] if not any(is_scalp_vertex(v) for v in top['edges'][e][0][1:3])]
            rim = sorted({top['edges'][e][0][k] for e in boundary for k in [1, 2]}); did_split = False
            rim_points = point_array()[rim]
            rim_weld = top['weld'][rim]
            partner_ids = [provenance[v].get('partner', provenance[v]['source']) for v in rim]
            seam_valid = np.array([np.array_equal(data['POSITION'][v], attrs['POSITION'][partner]) for v, partner in zip(rim, partner_ids)])
            triangle_keys = collections.Counter(tuple(sorted(int(top['weld'][v]) for v in faces[i])) for i in active)
            for edge in boundary:
                ti0, a, b, _ = top['edges'][edge][0]; ti = top['faceIds'][ti0]
                if ti not in active or origins[ti] < 0 or any('interpolation' in provenance[v] for v in [a, b]):
                    continue
                A, B = np.asarray(data['POSITION'][a], dtype=float), np.asarray(data['POSITION'][b], dtype=float); d = B-A; denom = float(d@d)
                if denom < 1e-20:
                    continue
                parameters = (rim_points-A)@d/denom
                distances = np.linalg.norm(rim_points-(A+parameters[:, None]*d), axis=1)
                valid = seam_valid & (parameters > 1e-6) & (parameters < 1-1e-6) & (distances <= .00005) & ~np.isin(rim_weld, top['weld'][faces[ti]])
                candidates = [(float(distances[k]), rim[k], float(parameters[k])) for k in np.flatnonzero(valid)]
                original_a = attrs['POSITION'][provenance[a]['source']].astype(float)
                original_b = attrs['POSITION'][provenance[b]['source']].astype(float)
                candidates = [(distance, v, t) for distance, v, t in candidates
                              if np.linalg.norm(attrs['POSITION'][provenance[v].get('partner', provenance[v]['source'])].astype(float)-((1-t)*original_a+t*original_b)) <= .00005]
                if not candidates or not removable([ti]) or 'tjunction' in classes[origins[ti]]:
                    continue
                _, v, t = min(candidates); k = next(k for k in range(3) if faces[ti][k] == a and faces[ti][(k+1) % 3] == b); c = faces[ti][(k+2) % 3]
                new_keys = [tuple(sorted(int(top['weld'][w]) for w in tri)) for tri in [[a, v, c], [v, b, c]]]
                if len(set(new_keys)) != 2 or any(triangle_keys[key] for key in new_keys):
                    continue
                geometry = np.asarray([data['POSITION'][a], data['POSITION'][v], data['POSITION'][b], data['POSITION'][c]], dtype=float)
                if any(float(n@n) <= 4e-16 for n in [np.cross(geometry[1]-geometry[0], geometry[3]-geometry[0]), np.cross(geometry[2]-geometry[1], geometry[3]-geometry[1])]):
                    continue
                new = copy_vertex(a, partner=v, mode='tjunction', interpolation=(a, b, t)); active.remove(ti); touch(ti, 'tjunction')
                for tri in [[a, new, c], [new, b, c]]:
                    active.add(len(faces)); faces.append(tri); origins.append(origins[ti]); orientation.append(orientation[ti])
                for key in new_keys:
                    triangle_keys[key] += 1
                did_split = True
            if not did_split:
                break
        top = scan(); outgoing = collections.defaultdict(list)
        for edge in top['boundary']:
            _, a, b, _ = top['edges'][edge][0]
            if not (is_scalp_vertex(a) or is_scalp_vertex(b)):
                outgoing[int(top['weld'][b])].append((int(top['weld'][a]), b, a))
        remaining = {(a, b) for a, rows in outgoing.items() for b, _, _ in rows}; loops = []
        while remaining:
            start = min(remaining)[0]; current = start; group = []; visited = set()
            while current not in visited:
                visited.add(current); choices = sorted(row for row in outgoing[current] if (current, row[0]) in remaining)
                if len(choices) != 1:
                    break
                nb, a, b = choices[0]; remaining.remove((current, nb)); group.append(a); current = nb
            if current == start and len(group) >= 3:
                loops.append(group)
            else:
                remaining.difference_update(edge for edge in list(remaining) if edge[0] in visited)
        for loop in loops:
            q = point_array()[loop]; diameter = float(np.sqrt(np.max(np.sum((q[:, None]-q[None, :])**2, axis=2))))
            _, _, vh = np.linalg.svd(q-q.mean(axis=0), full_matrices=False); deviation = float(np.max(np.abs((q-q.mean(axis=0)) @ vh[-1])))
            membrane = diameter > .05 or deviation > .25*diameter
            tile_vertices, rim_sources = [], []
            if membrane:
                result = biharmonic_membrane(q)
                if result is None:
                    notes.append({'class': 'membrane-degenerate-blocked', 'loop': loop, 'region': region(loop), 'diameterM': diameter}); continue
                positions, coefficients, disk, tile_uv = result
                original_keys = {tuple(np.floor(p*1e6+.5).astype('int64')) for p in point_array()}
                if any(tuple(np.floor(p.astype(float)*1e6+.5).astype('int64')) in original_keys for p in positions[len(loop):]):
                    notes.append({'class': 'membrane-weld-blocked', 'loop': loop, 'region': region(loop), 'diameterM': diameter}); continue
                rim_sources = [provenance[v].get('partner', provenance[v]['source']) for v in loop]
                mapping = []
                for k, position in enumerate(positions):
                    if k < len(loop):
                        v = copy_vertex(loop[k], mode='fill-rim')
                        data['TEXCOORD_0'][v] = tile_uv[k].copy()
                    else:
                        v = len(provenance); weights = coefficients[k]
                        for key in data:
                            value = weights@np.asarray([data[key][old] for old in loop], dtype=float)
                            if key == 'POSITION':
                                value = position
                            elif key == 'TEXCOORD_0':
                                value = tile_uv[k]
                            elif key in ['NORMAL', 'TANGENT']:
                                value[:3] /= max(1e-30, float(np.linalg.norm(value[:3])))
                                if key == 'TANGENT':
                                    value[3] = -1 if value[3] < 0 else 1
                            data[key].append(np.asarray(value, dtype=attrs[key].dtype))
                        votes = np.zeros(24)
                        for old, alpha in zip(loop, weights):
                            for joint, weight in zip(data['JOINTS_0'][old], data['WEIGHTS_0'][old]):
                                votes[int(joint)] += float(alpha*weight)
                        order = sorted(range(24), key=lambda j: (-votes[j], j))[:4]
                        skin = votes[order]; skin /= max(1e-30, float(skin.sum()))
                        data['JOINTS_0'][v] = np.asarray(order, dtype=attrs['JOINTS_0'].dtype)
                        data['WEIGHTS_0'][v] = skin.astype('<f4')
                        for key in deltas:
                            deltas[key].append((weights@np.asarray([deltas[key][old] for old in loop], dtype=float)).astype('<f4'))
                        provenance.append({'source': -1, 'mode': 'harmonic-interior'})
                    mapping.append(v)
                new_faces = [[mapping[k] for k in tri] for tri in disk]
                tile_vertices = mapping
            else:
                new_faces = liepa_rim(point_array(), loop, top, geometric_normal)
            if new_faces is None:
                notes.append({'class': 'slit-unresolved', 'loop': loop, 'region': region(loop), 'diameterM': diameter}); continue
            fill_weld = welded_ids(point_array())
            # A split sheet is closed independently. Never bridge the original
            # source vertex to its offset copy in one repair triangle.
            invalid_split_bridge = False
            for tri in new_faces:
                source_roots = [int(initial['weld'][provenance[v]['source']]) for v in tri if provenance[v]['source'] >= 0]
                if len(set(source_roots)) != len(source_roots):
                    invalid_split_bridge = True
            if invalid_split_bridge:
                notes.append({'class': 'split-bridge-blocked', 'loop': loop, 'region': region(loop), 'diameterM': diameter}); continue
            existing_triangles = {tuple(sorted(int(fill_weld[v]) for v in faces[i])) for i in active}
            if any(tuple(sorted(int(fill_weld[v]) for v in tri)) in existing_triangles for tri in new_faces):
                notes.append({'class': 'duplicate-fill-blocked', 'loop': loop, 'region': region(loop), 'diameterM': diameter}); continue
            incidence = collections.Counter(tuple(sorted((int(fill_weld[tri[k]]), int(fill_weld[tri[(k+1) % 3]])))) for i in active for tri in [faces[i]] for k in range(3))
            proposed = collections.Counter(tuple(sorted((int(fill_weld[tri[k]]), int(fill_weld[tri[(k+1) % 3]])))) for tri in new_faces for k in range(3))
            if any(incidence[e]+number > 2 for e, number in proposed.items()):
                notes.append({'class': 'incidence-fill-blocked', 'loop': loop, 'region': region(loop), 'diameterM': diameter}); continue
            fill = {'loop': tile_vertices[:len(loop)] if membrane else loop, 'faceIds': [], 'class': 'biharmonic' if membrane else 'liepa', 'region': region(loop), 'diameterM': diameter,
                    'tileVertices': tile_vertices, 'rimSourceIds': rim_sources, 'rimOriginalVertices': loop}
            for tri in new_faces:
                fill['faceIds'].append(len(faces)); active.add(len(faces)); faces.append(tri); origins.append(-1); orientation.append(False)
            fills.append(fill)
        current = summary(scan()); notes.append({'pass': pass_id+1, 'counts': current['outsideScalp']})
        print('SOURCE_REPAIR', sex, 'pass', pass_id+1, current['outsideScalp'], flush=True)
        if not any(current['outsideScalp'].values()):
            break
    # Move the join one source ring at a time, preserving every copied normal.
    # This changes the primitive partition only, never the working surface.
    for ring in range(3):
        top = scan(); source_use, patch_use = collections.defaultdict(set), collections.defaultdict(set)
        source_faces = collections.defaultdict(set)
        for i in sorted(active):
            retained = origins[i] >= 0 and origins[i] not in changed
            for v in faces[i]:
                w = int(top['weld'][v]); (source_use if retained else patch_use)[w].add(v)
                if retained:
                    source_faces[w].add(i)
        bad = []
        for w in sorted(set(source_use).intersection(patch_use)):
            if any(is_scalp_vertex(v) for v in source_use[w]):
                continue
            maximum = 0.
            for a in source_use[w]:
                for b in patch_use[w]:
                    na, nb = np.asarray(data['NORMAL'][a], dtype=float), np.asarray(data['NORMAL'][b], dtype=float)
                    cosine = float(na@nb)/max(1e-30, float(np.linalg.norm(na)*np.linalg.norm(nb)))
                    maximum = max(maximum, math.acos(float(np.clip(cosine, -1, 1))))
            if maximum > .30:
                bad.append((-maximum, w))
        if not bad:
            break
        moved = []
        for negative_angle, w in sorted(bad):
            fan = sorted(i for i in source_faces[w] if origins[i] not in changed)
            if not fan:
                continue
            if not removable(fan) or len(changed | {origins[i] for i in fan}) > len(triangles)*.10:
                notes.append({'class': 'join-growth-blocked', 'ring': ring+1, 'region': region([min(source_use[w])]),
                              'sourceVertices': sorted(source_use[w]), 'maxAngleRad': -negative_angle, 'reason': 'protected source usage or ten-percent relocation budget'})
                continue
            for i in fan:
                touch(i, 'join-normal-ring'); moved.append(origins[i])
        notes.append({'class': 'join-growth', 'ring': ring+1, 'badJoinVertices': len(bad), 'relocatedOrdinals': sorted(set(moved))})
    covered = []
    for row in deleted:
        row['coverageMaxM'] = repair_coverage(point_array(), faces, row['ordinal'], sorted(active), origins)
        if row['coverageMaxM'] is None:
            active.add(row['ordinal'])
            notes.append({'class': 'deletion-restored', 'ordinal': row['ordinal'], 'region': row['region'], 'reason': 'final sixteen-sample coverage lost'})
        else:
            covered.append(row)
    deleted = covered
    absent = changed | {row['ordinal'] for row in deleted}
    if any(not (rows-absent) for rows in protected_incident.values()):
        raise ValueError('SOURCE_REPAIR_RECEIPT: SCALP_A12_BOUNDARY_UNRESOLVED')
    # A restored source face owns its original geometry. Remove an additive
    # fill if that face would otherwise duplicate it after restoration.
    final_weld = welded_ids(point_array())
    source_keys = {tuple(sorted(int(final_weld[v]) for v in faces[i])) for i in active if origins[i] >= 0}
    for i in list(active):
        if origins[i] < 0 and tuple(sorted(int(final_weld[v]) for v in faces[i])) in source_keys:
            active.remove(i)
            notes.append({'class': 'fill-removed-after-restore', 'face': i})
    return {'attrs': {key: np.asarray(rows, dtype=attrs[key].dtype) for key, rows in data.items()},
            'fields': {key: np.asarray(rows, dtype='<f4') for key, rows in deltas.items()}, 'faces': faces, 'origins': origins,
            'active': sorted(active), 'changed': sorted(changed), 'windingFix': sorted({origins[i] for i in active if origins[i] >= 0 and orientation[i]}),
            'classes': {i: sorted(rows) for i, rows in classes.items()}, 'provenance': provenance,
            'deleted': sorted(deleted, key=lambda row: row['ordinal']), 'fills': fills,
            'scalpComponents': scalp_components, 'scalpSourceIds': sorted(scalp_ids),
            'defectsBefore': before, 'defectsAfter': summary(scan()), 'notes': notes}


def calc_tangents(points, normals, uv, triangles):
    """Deterministic float64 accumulation; preserve copied source tangents later."""
    import numpy as np
    tangent = np.zeros((len(points), 3), dtype=float)
    bitangent = tangent.copy()
    for tri in triangles:
        p = points[tri].astype(float); q = uv[tri].astype(float)
        e1, e2, d1, d2 = p[1]-p[0], p[2]-p[0], q[1]-q[0], q[2]-q[0]
        determinant = d1[0]*d2[1]-d1[1]*d2[0]
        if abs(determinant) > 1e-20:
            a = (e1*d2[1]-e2*d1[1])/determinant; b = (e2*d1[0]-e1*d2[0])/determinant
            for v in tri:
                tangent[v] += a; bitangent[v] += b
    result = np.zeros((len(points), 4), dtype='<f4')
    for i, n in enumerate(normals.astype(float)):
        t = tangent[i]-n*float(n@tangent[i])
        if np.linalg.norm(t) < 1e-15:
            t = np.cross(n, np.eye(3)[int(np.argmin(np.abs(n)))])
        result[i, :3] = t/max(1e-30, float(np.linalg.norm(t)))
        result[i, 3] = -1 if float(np.cross(n, t)@bitangent[i]) < 0 else 1
    return result


def reserve_repair_tile(image, uv, triangles, protected, size=32):
    """Reserve a tile whose four-texel guard touches no retained UV footprint."""
    import numpy as np
    h, w = image.shape[:2]; occupied = protected.copy()
    for tri in triangles:
        q = uv[tri].astype(float)*np.array([w, h]); lo = np.maximum(0, np.floor(q.min(axis=0)).astype(int)); hi = np.minimum([w-1, h-1], np.ceil(q.max(axis=0)).astype(int))
        if np.any(hi < lo):
            continue
        # AABB coverage is deliberately conservative: even a subpixel UV
        # triangle must reserve its footprint before the four-texel guard.
        occupied[lo[1]:hi[1]+1, lo[0]:hi[0]+1] = True
    for y in range(4, h-size-4, size+8):
        for x in range(4, w-size-4, size+8):
            if not occupied[y-4:y+size+4, x-4:x+size+4].any():
                return [x, y, size, size]
    raise ValueError('SOURCE_REPAIR_ATLAS_FULL')


def inpaint_repair_tiles(repair, image, source_image, uv, triangles, protected):
    """Harmonic RGB Dirichlet inpaint in free tiles with four-texel guards."""
    import numpy as np
    h, w = image.shape[:2]; blocked = protected.copy(); receipts = []
    for fill in repair['fills']:
        if not fill['tileVertices'] or not any(i in repair['active'] for i in fill['faceIds']):
            continue
        x, y, size, _ = reserve_repair_tile(image, uv, triangles, blocked)
        blocked[y-4:y+size+4, x-4:x+size+4] = True
        rim = repair['attrs']['TEXCOORD_0'][fill['rimOriginalVertices']]
        colors = source_image[np.clip((rim[:, 1]*h).astype(int), 0, h-1), np.clip((rim[:, 0]*w).astype(int), 0, w-1), :3].astype(float)
        yy, xx = np.indices((size, size)); u, v = xx/(size-1), yy/(size-1)
        angle = np.mod(np.arctan2(v-.5, u-.5), math.tau)/math.tau*len(colors)
        lo = np.floor(angle).astype(int) % len(colors); alpha = angle-np.floor(angle)
        boundary = colors[lo]*(1-alpha[:, :, None])+colors[(lo+1) % len(colors)]*alpha[:, :, None]
        radius = np.sqrt((u-.5)**2+(v-.5)**2); fixed = radius >= .40
        paint = np.broadcast_to(colors.mean(axis=0), (size, size, 3)).copy(); paint[fixed] = boundary[fixed]
        for _ in range(256):
            average = (paint[:-2, 1:-1]+paint[2:, 1:-1]+paint[1:-1, :-2]+paint[1:-1, 2:])*.25
            inside = ~fixed[1:-1, 1:-1]; paint[1:-1, 1:-1][inside] = average[inside]
        image[y:y+size, x:x+size, :3] = np.clip(np.floor(paint+.5), 0, 255).astype(np.uint8)
        vertices = sorted({v for i in fill['faceIds'] if i in repair['active'] for v in repair['faces'][i]})
        local_uv = repair['attrs']['TEXCOORD_0'][vertices].astype(float)
        repair['attrs']['TEXCOORD_0'][vertices] = ((local_uv*(size-1)+np.array([x+.5, y+.5]))/np.array([w, h])).astype('<f4')
        selected = [i for i in fill['faceIds'] if i in repair['active']]
        if 'TANGENT' in repair['attrs']:
            ids = sorted({v for i in selected for v in repair['faces'][i]}); mapping = {v: k for k, v in enumerate(ids)}
            tri = np.array([[mapping[v] for v in repair['faces'][i]] for i in selected])
            repair['attrs']['TANGENT'][ids] = calc_tangents(repair['attrs']['POSITION'][ids], repair['attrs']['NORMAL'][ids], repair['attrs']['TEXCOORD_0'][ids], tri)
        receipts.append({'class': 'biharmonic', 'region': fill['region'], 'rect': [x, y, size, size],
                         'keptUvGuardTexels': 4, 'colorMethod': '256 fixed Jacobi steps, Dirichlet rim RGB',
                         'rimSourceIds': fill['rimSourceIds'], 'recessM': 0})
    return receipts


def merge_repair_patch(cap, cap_fields, attrs, fields, repair, names, source_hash):
    """Append repair faces to primitive 1 and emit source-bound corner receipts."""
    import numpy as np
    count = len(cap['POSITION']); scalp_triangles = len(cap['indices'])
    cap['JOINTS_0'] = np.zeros((count, 4), dtype=attrs['JOINTS_0'].dtype); cap['JOINTS_0'][:, 0] = names.index('Head')
    cap['WEIGHTS_0'] = np.zeros((count, 4), dtype=attrs['WEIGHTS_0'].dtype); cap['WEIGHTS_0'][:, 0] = 1
    for new, old in cap['seamPairs']:
        cap['JOINTS_0'][new] = attrs['JOINTS_0'][old]; cap['WEIGHTS_0'][new] = attrs['WEIGHTS_0'][old]
    if 'TANGENT' in attrs:
        cap['TANGENT'] = calc_tangents(cap['POSITION'], cap['NORMAL'], cap['TEXCOORD_0'], cap['indices'])
    selected = [i for i in repair['active'] if repair['origins'][i] < 0 or repair['origins'][i] in repair['changed']]
    vertices = sorted({v for i in selected for v in repair['faces'][i]}); mapping = {v: count+i for i, v in enumerate(vertices)}
    for key in attrs:
        if key not in cap:
            raise ValueError('SOURCE_REPAIR_ATTRIBUTE: '+key)
        cap[key] = np.concatenate([cap[key], repair['attrs'][key][vertices]])
    for key in fields:
        cap_fields[key] = np.concatenate([cap_fields[key], repair['fields'][key][vertices]])
    for v in vertices:
        provenance = repair['provenance'][v]
        old = provenance.get('partner', provenance['source'])
        if old >= 0 and np.array_equal(repair['attrs']['POSITION'][v], attrs['POSITION'][old]):
            if all(np.array_equal(repair['fields'][name][v], fields[name][old]) for name in fields):
                cap['seamPairs'].append([mapping[v], old])
    cap['seamPairs'].sort()
    extra_triangles = [[mapping[v] for v in repair['faces'][i]] for i in selected]
    cap['indices'] = np.concatenate([cap['indices'], np.asarray(extra_triangles, dtype='<u4')])
    face_map = {i: scalp_triangles+k for k, i in enumerate(selected)}
    def region(vertices):
        votes = np.zeros(24)
        for v in vertices:
            for j, w in zip(repair['attrs']['JOINTS_0'][v], repair['attrs']['WEIGHTS_0'][v]):
                votes[int(j)] += float(w)
        return names[int(np.argmax(votes))]
    relocated = []
    for ordinal in repair['changed']:
        copies = []
        for i in selected:
            if repair['origins'][i] != ordinal:
                continue
            corners = []
            for v in repair['faces'][i]:
                row = dict(repair['provenance'][v]); row['positionSource'] = row.get('positionSource', row.get('partner', row['source']))
                row['offsetM'] = (repair['attrs']['POSITION'][v].astype(float)-attrs['POSITION'][row['positionSource']].astype(float)).tolist(); corners.append(row)
            copies.append({'capTriangle': face_map[i], 'corners': corners})
        if not copies:
            continue
        relocated.append({'ordinal': ordinal, 'capTriangle': copies[0]['capTriangle'], 'offsets': [row['offsetM'] for row in copies[0]['corners']],
                          'windingFix': ordinal in repair['windingFix'], 'class': '+'.join(repair['classes'][ordinal]),
                          'region': region(repair['faces'][next(i for i in selected if repair['origins'][i] == ordinal)]), 'copies': copies})
    fills = []
    for fill in repair['fills']:
        ids = [face_map[i] for i in fill['faceIds'] if i in face_map]
        if ids:
            fills.append({'loop': repair['attrs']['POSITION'][fill['loop']].astype(float).tolist(), 'capTriangles': ids, 'class': fill['class'], 'region': fill['region'], 'diameterM': fill['diameterM']})
    receipt = {'schema': 'npc5-source-repair/1', 'sourceSha256': source_hash, 'relocated': relocated, 'deleted': repair['deleted'], 'fills': fills,
               'scalpTriangleCount': scalp_triangles, 'scalpRimSourceIds': repair['scalpSourceIds'],
               'defectsBefore': repair['defectsBefore'], 'defectsAfter': repair['defectsAfter'], 'operations': repair['notes']}
    return receipt


def source_cut_boundary(points, triangles, deleted, weld, sex, crown):
    """Directed retained cut edges, plus inherited open edges on the head.

    Inherited source defects are never exempted from the union audit. Including
    the head's open edges here lets the patch close them when they form loops.
    Edges elsewhere on the immutable scan remain visible in the strict audit.
    """
    kept, removed = collections.defaultdict(list), set()
    for ti, tri in enumerate(triangles):
        for k in range(3):
            a, b = int(tri[k]), int(tri[(k + 1) % 3])
            key = tuple(sorted((int(weld[a]), int(weld[b]))))
            if deleted[ti]:
                removed.add(key)
            else:
                kept[key].append((a, b))
    eye = crown - (.147 if sex == "male" else .140)
    result = []
    for key, rows in sorted(kept.items()):
        if len(rows) != 1 or key[0] == key[1]:
            continue
        a, b = rows[0]
        mid = (points[a] + points[b]) * .5
        on_head = abs(mid[0]) < .15 and mid[1] > eye - .08
        if key in removed or on_head:
            result.append((b, a))
    return result


def scalp_cap(points, boundary, weld, sex, crown, skin_vertices, source_normals):
    """Boundary-fitted Hermite patches, with no detached skull shell.

    The exact kept skin coordinates and normals define every patch boundary.
    A large crown patch interpolates those boundary tangents to a measured
    head-width apex; small scan holes use local tangent patches. Open chains
    remain explicit defects. The global union audit decides acceptance.
    """
    import numpy as np
    if not boundary:
        raise ValueError("SCALP_NO_BOUNDARY")
    outgoing = collections.defaultdict(list)
    connected = {}
    def root(i):
        connected.setdefault(i, i)
        if connected[i] != i:
            connected[i] = root(connected[i])
        return connected[i]
    for i, (a, b) in enumerate(boundary):
        outgoing[int(weld[a])].append(i)
        connected[root(int(weld[b]))] = root(int(weld[a]))
    component_vertices = collections.defaultdict(set)
    for a, b in boundary:
        component_vertices[root(int(weld[a]))].update([a, b])
    remaining = set(range(len(boundary)))
    paths = []
    while remaining:
        first = min(remaining)
        edge_ids, vertices = [], [boundary[first][0]]
        current = first
        visited_nodes = {int(weld[vertices[0]]): 0}
        while current in remaining:
            remaining.remove(current)
            edge_ids.append(current)
            a, b = boundary[current]
            vertices.append(b)
            key = int(weld[b])
            if key in visited_nodes:
                at = visited_nodes[key]
                if at:
                    # Split a pinched trail into simple cycles. Reusing the
                    # same radial strip at a repeated point makes incidence
                    # four/six after welding and is not a valid patch.
                    paths.append((vertices[at:-1], True))
                    remaining.update(edge_ids[:at])
                    vertices = []
                break
            visited_nodes[key] = len(vertices) - 1
            candidates = [i for i in outgoing[int(weld[b])] if i in remaining]
            if not candidates:
                break
            previous = points[b].astype(float) - points[a]
            # Minimize turning at a pinched source boundary, with ordinal
            # tie-breaking. Every directed edge is consumed exactly once.
            def turn(i):
                c, d = boundary[i]
                following = points[d].astype(float) - points[c]
                return (-float(np.dot(previous, following)) /
                        max(1e-12, np.linalg.norm(previous) * np.linalg.norm(following)), i)
            current = min(candidates, key=turn)
        if not vertices:
            continue
        closed = weld[vertices[0]] == weld[vertices[-1]]
        paths.append((vertices[:-1] if closed else vertices, closed))
    vertices, normals, uv, indices, pairs = [], [], [], [], []
    mapping = {}
    def add(p, normal=None, old=None):
        i = len(vertices)
        vertices.append(np.asarray(p, dtype=float))
        normals.append(normal)
        uv.append([.5 + float(p[0]) / .30, .5 + float(p[2]) / .36])
        if old is not None:
            pairs.append([i, int(old)])
        return i
    def seam(old):
        key = int(weld[old])
        if key not in mapping:
            mapping[key] = add(points[old], source_normals[old].astype(float), old)
        return mapping[key]
    eye = crown - (.147 if sex == "male" else .140)
    skin = points[skin_vertices & (points[:, 1] > eye - .08)].astype(float)
    skull_center = ((skin.min(axis=0) + skin.max(axis=0)) * .5
                    if len(skin) else np.array([0., eye, 0.]))
    def fitted_apex(base, ns):
        width, depth = float(np.ptp(base[:, 0])), float(np.ptp(base[:, 2]))
        span = max(width, depth, float(np.ptp(base[:, 1])))
        large = width > .08 and depth > .06 and base[:, 1].min() > eye - .12
        if large:
            # Hair volume is not skull height. Fit the dome to the retained
            # forehead/temple ring, and reserve 20 mm beneath the source hair
            # crown. An aspect-ratio multiplier produced a pointed silhouette.
            height = min(crown - .020, max(float(base[:, 1].max()) + .003,
                         eye + (.120 if sex == "male" else .110)))
            return np.array([skull_center[0], height, skull_center[2]]), True
        normal = ns.mean(axis=0)
        normal /= max(1e-12, np.linalg.norm(normal))
        return base.mean(axis=0) + normal * min(.004, span * .08), False
    component_apex = {}
    for key, ids in component_vertices.items():
        ids = sorted(ids)
        component_apex[key] = fitted_apex(points[ids].astype(float), source_normals[ids].astype(float))
    groups, open_chains = [], []
    for source_ids, closed in paths:
        # Repeated welded points at pinches are not hidden or disconnected.
        if len(source_ids) < 2:
            open_chains.append(source_ids)
            continue
        outer = [seam(i) for i in source_ids]
        base = np.asarray([vertices[i] for i in outer])
        ns = np.asarray([normals[i] for i in outer])
        # Open trails in one boundary component share the same interior point
        # and radial interpolation, so coincident endpoint strips sew together.
        apex, large = (fitted_apex(base, ns) if closed else
                       component_apex[root(int(weld[source_ids[0]]))])
        if closed and len(outer) == 3 and not large:
            indices.append(outer)
            groups.append({"vertices": len(outer), "closed": True, "crown": False})
            continue
        direction = apex - base
        # At r=0 the derivative lies in the retained surface's tangent plane.
        tangent = direction - np.sum(direction * ns, axis=1)[:, None] * ns
        length = np.linalg.norm(direction, axis=1)
        tangent *= np.minimum(2., length / np.maximum(np.linalg.norm(tangent, axis=1), 1e-12))[:, None]
        end_tangent = apex - base
        if large:
            end_tangent[:, 1] = 0
        bands = 24 if large else 1
        previous = outer
        edges = len(outer) if closed else len(outer) - 1
        for band in range(1, bands):
            r = band / bands
            if large:
                # Loft each measured boundary radius to a horizontal crown
                # tangent. The nonplanar source ring supplies its own radii
                # and height; no detached ellipsoid or single cone is added.
                theta = r * math.pi / 2
                row = apex + math.cos(theta) * (base - apex)
                row[:, 1] = base[:, 1] + math.sin(theta) * (apex[1] - base[:, 1])
            else:
                row = ((2*r**3 - 3*r**2 + 1) * base + (-2*r**3 + 3*r**2) * apex
                       + (r**3 - 2*r**2 + r) * tangent + (r**3 - r**2) * end_tangent)
            ring = [add(p) for p in row]
            for k in range(edges):
                kk = (k + 1) % len(outer)
                indices.extend([[previous[k], previous[kk], ring[kk]],
                                [previous[k], ring[kk], ring[k]]])
            previous = ring
        top = add(apex)
        for k in range(edges):
            indices.append([previous[k], previous[(k + 1) % len(outer)], top])
        groups.append({"vertices": len(outer), "closed": bool(closed), "crown": bool(large)})
        if not closed:
            open_chains.append(source_ids)
    vertices = np.asarray(vertices, dtype="<f4")
    triangles = np.asarray(indices, dtype="<u4")
    smooth = np.zeros_like(vertices, dtype=np.float64)
    q = vertices[triangles].astype(np.float64)
    area = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
    for k in range(3):
        np.add.at(smooth, triangles[:, k], area)
    smooth /= np.maximum(np.linalg.norm(smooth, axis=1)[:, None], 1e-12)
    for i, normal in enumerate(normals):
        if normal is not None:
            smooth[i] = normal
    return {"POSITION": vertices, "NORMAL": smooth.astype("<f4"),
            "TEXCOORD_0": np.clip(np.asarray(uv, dtype="<f4"), .01, .99),
            "indices": triangles, "seamPairs": pairs, "groups": groups,
            "method": "kept-boundary radial dome and tangent patches/2", "openChains": open_chains}


def girth_at(points, triangles, height, torso=None):
    """Convex torso section perimeter from actual triangle-plane intersections."""
    import numpy as np
    rows = []
    for tri in triangles:
        if torso is not None and not torso[tri].all():
            continue
        q = points[tri]
        if q[:, 1].min() > height or q[:, 1].max() < height:
            continue
        for k in range(3):
            a, b = q[k], q[(k + 1) % 3]
            if (a[1] <= height < b[1]) or (b[1] <= height < a[1]):
                p = a + (b - a) * ((height - a[1]) / (b[1] - a[1]))
                if abs(p[0]) < .23:
                    rows.append((float(p[0]), float(p[2])))
    rows = sorted(set(rows))
    if len(rows) < 3:
        raise ValueError("GIRTH_EMPTY_SECTION")
    def cross(a, b, c):
        return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    lower, upper = [], []
    for row in rows:
        while len(lower) > 1 and cross(lower[-2], lower[-1], row) <= 0:
            lower.pop()
        lower.append(row)
    for row in reversed(rows):
        while len(upper) > 1 and cross(upper[-2], upper[-1], row) <= 0:
            upper.pop()
        upper.append(row)
    hull = lower[:-1] + upper[:-1]
    return sum(math.dist(a, b) for a, b in zip(hull, hull[1:] + hull[:1]))


def build_body(sources, d4, upstream, out, context):
    import numpy as np
    from core import (GLB, accessor, png_bytes, read_glb, rounded, save_blend,
                      sha, socket_anchors, stable_json, write_immutable)
    receipt = context["bodyContract"]
    source_contract = context["sourceContract"]
    for pin in receipt["sources"]:
        file = Path(sources) / pin["path"]
        if sha(file.read_bytes()) != pin["sha256"]:
            raise ValueError("SOURCE_HASH: " + pin["path"])
    parts, textures, evidence = [], [], {}
    work = Path(out) / ".decode"
    work.mkdir(exist_ok=False)
    try:
        for sex, short, filename in [("male", "M", "N1_Nam.glb"), ("female", "F", "N1_Nu.glb")]:
            source = (Path(sources) / "assets" / filename).read_bytes()
            document, binary = read_glb(source)
            names = [document["nodes"][i]["name"] for i in document["skins"][0]["joints"]]
            if names != receipt["rig"]["jointNames"]:
                raise ValueError("SOURCE_JOINT_ORDER")
            primitive = document["meshes"][0]["primitives"][0]
            attrs = {k: accessor(document, binary, v) for k, v in primitive["attributes"].items()}
            points = attrs["POSITION"]
            triangles = accessor(document, binary, primitive["indices"]).reshape(-1, 3).astype(np.int32)
            if len(triangles) != 29900:
                raise ValueError("SOURCE_TOPOLOGY")
            crown = float(points[:, 1].max())
            protected, identity = seam_vertices(points, triangles, attrs["JOINTS_0"], attrs["WEIGHTS_0"], names)
            head_weight = np.sum(attrs["WEIGHTS_0"] * np.isin(attrs["JOINTS_0"],
                [names.index(n) for n in ["Head", "head_end", "headfront"]]), axis=1)
            decoded = decode_images(document, binary, work)
            albedo_image = document["textures"][document["materials"][0]["pbrMetallicRoughness"]["baseColorTexture"]["index"]]["source"]
            annotation = context["hairTable"]["sources"][sex]
            deleted, index_hash = load_hair_table(triangles, annotation, sha(source), context["hairTable"]["visualReview"])
            hair_deleted = deleted.copy()
            weld = welded_ids(points)
            legacy_deleted = np.zeros(len(triangles), dtype=bool)
            legacy_deleted[annotation["legacyProtectionRemovedTriangleIds"]] = True
            biological = (head_weight[triangles].max(axis=1) > .30)
            hand_weight = np.sum(attrs["WEIGHTS_0"] * np.isin(attrs["JOINTS_0"], [15, 23]), axis=1)
            biological |= hand_weight[triangles].max(axis=1) > .30
            labels = np.where(deleted, 2, np.where(biological, 1, 3)).astype(np.uint8)
            region_audit = {"schema": "npc5-source-triangle-audit/1", "sourceSha256": sha(source),
                "sourceIndexSha256": index_hash, "reviewStatus": "complete", "complete": True,
                "visualReview": context["hairTable"]["visualReview"],
                "method": {"id": "nk1b-reviewed-hair-table/1", "labelsSha256": __import__('hashlib').sha256(labels.tobytes()).hexdigest(),
                    "hairTableLabelsSha256": annotation["labelsSha256"], "pinnedTableChecked": True},
                "counts": {name: {"total": int(np.sum(labels == code)), "kept": int(np.sum((labels == code) & ~deleted))}
                    for code, name in enumerate(["unreviewed", "biological", "hair", "other"])},
                "triangles": [[i, int(labels[i]), bool(not deleted[i])] for i in range(len(triangles))]}
            # Morph fields remain the frozen noibo fields on primitive 0.
            fields = morph_field(points, sex, crown, head_weight, protected | identity)
            face_fields = morph_field(points, sex, crown, head_weight, protected)
            fields.update({n: face_fields[n] for n in FACE})
            repair = repair_source(attrs, triangles, hair_deleted, fields, protected, names, sex, crown)
            deleted[repair["changed"]] = True
            deleted[[row["ordinal"] for row in repair["deleted"]]] = True
            kept = triangles[~deleted]
            boundary = source_cut_boundary(points, triangles, hair_deleted, weld, sex, crown)
            scalp_weld = {int(weld[i]) for i in repair["scalpSourceIds"]}
            boundary = [(a, b) for a, b in boundary if int(weld[a]) in scalp_weld and int(weld[b]) in scalp_weld]
            skin_vertices = np.zeros(len(points), dtype=bool)
            skin_vertices[triangles[labels == 1].reshape(-1)] = True
            skin_rgb, skin_sample = sample_forehead_skin(points, attrs["TEXCOORD_0"], decoded[albedo_image], head_weight, sex, crown, return_receipt=True)
            original_albedo = decoded[albedo_image].copy()
            decoded[albedo_image], rebake, protected_pixels = rebake_head_pixels(points, triangles[~hair_deleted], attrs["TEXCOORD_0"],
                decoded[albedo_image], head_weight, sex, crown, skin_rgb=skin_rgb,
                protection_triangles=triangles[~legacy_deleted], return_protected=True)
            rebake["skinSample"] = skin_sample
            if (rebake["legacyProtectedOriginalSha256"] != annotation["legacyProtectedPixelSha256"]
                    or rebake["legacyProtectedOriginalSha256"] != rebake["legacyProtectedRebakedSha256"]):
                raise ValueError("SCALP_PROTECTED_PIXEL_RECEIPT")
            cap = scalp_cap(points, boundary, weld, sex, crown, skin_vertices, attrs["NORMAL"])
            # Primitive 1 has one material. Exact source UV copies therefore
            # share the source atlas; only the scalp uses a guarded free tile.
            repair_tiles = inpaint_repair_tiles(repair, decoded[albedo_image], original_albedo, attrs["TEXCOORD_0"], triangles[~hair_deleted], protected_pixels)
            atlas_blocked = protected_pixels.copy()
            for allocated in repair_tiles:
                ax, ay, aw, ah = allocated["rect"]
                atlas_blocked[ay-4:ay+ah+4, ax-4:ax+aw+4] = True
            tile = reserve_repair_tile(decoded[albedo_image], attrs["TEXCOORD_0"], triangles[~hair_deleted], atlas_blocked)
            tx, ty, tw, th = tile
            decoded[albedo_image][ty:ty+th, tx:tx+tw, :3] = np.floor(skin_rgb+.5).astype(np.uint8)
            atlas_h, atlas_w = decoded[albedo_image].shape[:2]
            cap["TEXCOORD_0"] = ((cap["TEXCOORD_0"].astype(float)*np.array([tw-8, th-8])+np.array([tx+4, ty+4]))/np.array([atlas_w, atlas_h])).astype('<f4')
            changed_pixels = np.any(decoded[albedo_image] != original_albedo, axis=2)
            rebake.update({"paintedPixels": int(changed_pixels.sum()), "rebakedPixelSha256": sha(decoded[albedo_image].tobytes()),
                "changedPixelMaskSha256": sha(changed_pixels.tobytes()), "repairAtlasTiles": repair_tiles + [{"class": "scalp", "rect": tile, "keptUvGuardTexels": 4}]})
            ranges = {n: ([0, .8] if n in ["eyeH", "sag"] else [-.8, .8]) for n in FACE}
            ranges.update({n: [0, .7] for n in BUILD})
            cap_fields = morph_field(cap["POSITION"], sex, crown, np.ones(len(cap["POSITION"])),
                                      np.zeros(len(cap["POSITION"]), dtype=bool))
            for name in BUILD:
                cap_fields[name][:] = 0
            for new, old in cap["seamPairs"]:
                for name in FACE + BUILD:
                    cap_fields[name][new] = fields[name][old]
            source_repair = merge_repair_patch(cap, cap_fields, attrs, fields, repair, names, sha(source))
            writer = GLB(document, binary)
            j = writer.document
            j["asset"]["generator"] = "NPC5 scalp/body v2; original N1 rig/clip bytes"
            # Original images are decoded once to deterministic lossless PNG.
            # No source/player file is ever written or re-encoded in place.
            texture_ids = []
            for i, pixels in enumerate(decoded):
                target = 2048 if i == albedo_image else 1024 if i == document["textures"][document["materials"][0]["normalTexture"]["index"]]["source"] else 512
                factor = max(1, pixels.shape[0] // target)
                if factor > 1:
                    hh, ww = pixels.shape[:2]
                    if hh % factor or ww % factor:
                        raise ValueError("TEXTURE_RESIZE_RATIO")
                    pixels = np.floor(pixels.reshape(hh // factor, factor, ww // factor, factor, 4).mean(axis=(1, 3)) + .5).astype(np.uint8)
                payload = png_bytes(pixels)
                relative = "assets/npc5/textures/" + sex + "_source_" + str(i) + ".png"
                entry = write_immutable(out, relative, payload)
                texture_id = sex + "_source_" + str(i)
                textures.append({"id": texture_id, "role": "other", "file": entry,
                    "contentSha256": entry["sha256"], "allocationId": texture_id, "width": pixels.shape[1],
                    "height": pixels.shape[0], "format": "rgba8", "encoding": "png",
                    "mipGeneration": "complete-gpu-chain", "mips": mip_chain(pixels.shape[1], pixels.shape[0])})
                texture_ids.append(texture_id)
                j["images"][i] = {"bufferView": writer.view(payload), "mimeType": "image/png", "name": texture_id}
            size = 512
            yy, xx = np.indices((size, size))
            # A low-amplitude, deterministic stubble field in the D4 G channel.
            noise = ((xx * 73 + yy * 151 + (xx * yy) % 97) % 29).astype(np.uint8)
            mask = np.zeros((size, size, 4), dtype=np.uint8)
            mask[:, :, 1] = np.where((xx * 7 + yy * 11) % 13 < 2, 25 + noise, 0)
            mask[:, :, 3] = 124 + noise // 3
            # Use the exact same forehead swatch as the retained skin rebake.
            scalp = np.empty_like(mask)
            scalp[:, :, :3] = np.clip(skin_rgb[None, None, :], 0, 255)
            scalp[:, :, 3] = 255
            for role, pixels in [("albedo", scalp), ("mask", mask)]:
                payload = png_bytes(pixels)
                texture_id = sex + "_scalp_" + role
                entry = write_immutable(out, "assets/npc5/textures/" + texture_id + ".png", payload)
                textures.append({"id": texture_id, "role": "mask" if role == "mask" else "other", "file": entry,
                    "contentSha256": entry["sha256"], "allocationId": texture_id, "width": size, "height": size,
                    "format": "rgba8", "encoding": "png", "mipGeneration": "complete-gpu-chain", "mips": mip_chain(size, size)})
                texture_ids.append(texture_id)
                if role == "albedo":
                    image_id = len(j["images"])
                    j["images"].append({"bufferView": writer.view(payload), "mimeType": "image/png", "name": texture_id})
                    texture_index = len(j["textures"])
                    j["textures"].append({"source": image_id})
            material_id = len(j["materials"])
            j["materials"].append({"name": "NPC5 scalp skin", "pbrMetallicRoughness": {
                "baseColorTexture": {"index": document["materials"][0]["pbrMetallicRoughness"]["baseColorTexture"]["index"]}, "roughnessFactor": .6, "metallicFactor": 0},
                "extras": {"materialClass": "PartTint", "aSlot": [10, 4, 11, 3],
                           "maskTextureId": sex + "_scalp_mask", "scalpOffsetM": 0}})
            retained = copy.deepcopy(primitive)
            retained["indices"] = writer.array(kept, "SCALAR", 5125)
            retained["attributes"]["_NPC5_SOURCE"] = writer.array(np.arange(len(points)), "SCALAR", 5125)
            retained["attributes"]["_ASLOT"] = writer.array(np.tile([10, 4, 11, 3], (len(points), 1)), "VEC4")
            retained["targets"] = [{"POSITION": writer.array(fields[name], bounds=True)} for name in FACE + BUILD]
            cap_attrs = {}
            for key in attrs:
                width = cap[key].shape[1]
                component = 5121 if cap[key].dtype == np.dtype('uint8') else 5123 if cap[key].dtype == np.dtype('uint16') else 5126
                cap_attrs[key] = writer.array(cap[key], {2: "VEC2", 3: "VEC3", 4: "VEC4"}[width], component, bounds=key == "POSITION")
            cap_attrs["_ASLOT"] = writer.array(np.tile([10, 4, 11, 3], (len(cap["POSITION"]), 1)), "VEC4")
            new_cap = {"attributes": cap_attrs, "indices": writer.array(cap["indices"], "SCALAR", 5125),
                "material": material_id, "targets": [{"POSITION": writer.array(cap_fields[name], bounds=True)} for name in FACE + BUILD],
                "extras": {"npc5Scalp": True, "offsetM": 0,
                    "sourceBoundaryPatch": True, "method": cap["method"]}}
            mesh = j["meshes"][0]
            mesh["primitives"] = [retained, new_cap]
            mesh["weights"] = [0] * len(FACE + BUILD)
            mesh["extras"] = {**mesh.get("extras", {}), "targetNames": FACE + BUILD,
                "morphRanges": ranges, "faceSculptLimitMm": LIMIT_MM, "classATransfer": "_NPC5_SOURCE"}
            source_hash = sha(source)
            j["scenes"][0]["extras"] = {**j["scenes"][0].get("extras", {}), "n2SharedBody": {
                "version": 2, "gender": sex, "npcOnly": True, "sourceSha256": source_hash,
                "scalp": {"algorithm": "nk1b-total-uv-geodesic/2; kept-boundary radial dome and tangent patches/2",
                    "qualityStatus": "unvalidated",
                    "removedTriangles": int(deleted.sum()), "capTriangles": len(cap["indices"]), "offsetM": 0},
                "crownHeightM": crown, "heightScaleClamp": [.9, 1.06]}}
            emitted = writer.finish()
            ibm = accessor(document, binary, document["skins"][0]["inverseBindMatrices"])
            anchors = socket_anchors(document, source_contract["sockets"])
            measures = {}
            torso = np.sum(attrs["WEIGHTS_0"] * np.isin(attrs["JOINTS_0"],
                [names.index(n) for n in ["Hips", "Spine02", "Spine01", "Spine", "LeftUpLeg", "RightUpLeg"]]), axis=1) > .5
            for name in BUILD:
                morphed = points.astype(np.float64) + fields[name] * .7
                measurements = {}
                for key, at in [("chest", .69), ("waist", .58), ("hip", .51)]:
                    before = girth_at(points, triangles, crown * at, torso)
                    after = girth_at(morphed, triangles, crown * at, torso)
                    measurements[key] = {"baseM": before, "atPoint7M": after, "multiplier": after / before}
                band = ((points[:, 1] > crown * .76) & (points[:, 1] < crown * .79) & ~identity)
                width0 = float(np.ptp(points[band, 0]))
                width1 = float(np.ptp(morphed[band, 0]))
                measurements["shoulder"] = {"baseM": width0, "atPoint7M": width1, "multiplier": width1 / width0}
                measures[name] = measurements
            indexed = np.zeros(len(points), dtype=bool)
            indexed[kept.reshape(-1)] = True
            incident = np.zeros(len(points), dtype=np.uint8)
            for k in range(3):
                np.bitwise_or.at(incident, triangles[:, k], (1 << labels).astype(np.uint8))
            boundary_usage = [[int(i), bool(indexed[i]), int(incident[i])] for i in np.flatnonzero(protected)]
            audit = rounded({"schema": "npc5-body-audit/2", "sex": sex, "sourceSha256": source_hash,
                "sourceVertices": len(points), "sourceTriangles": len(triangles), "sourceCrownHeightM": crown,
                "protectedSourceIds": np.flatnonzero(protected).tolist(),
                "identitySourceIds": np.flatnonzero(identity).tolist(),
                "sourceTriangleAudit": region_audit,
                "scalpEditMask": {"schema": "npc5-scalp-edit-mask/1", "sourceSha256": source_hash,
                    "sourceIndexSha256": region_audit["sourceIndexSha256"],
                    "triangleIds": [], "editedTriangleIds": [],
                    "policy": "Scalp skin edits are separate from reviewed hair removal and global source repair. Empty in Part A."},
                "a12Boundary": {"vertices": boundary_usage, "total": len(boundary_usage),
                    "retained": int(np.sum(indexed[protected])), "classificationComplete": region_audit["complete"]},
                "removedTriangleIds": np.flatnonzero(deleted).tolist(), "boundaryEdges": boundary,
                "capSeamPairs": cap["seamPairs"], "capGroups": cap["groups"],
                "capMethod": cap["method"], "capOpenChains": cap["openChains"],
                "morphSupport": {name: {"moved": int(np.sum(np.linalg.norm(fields[name], axis=1) > 1e-9)),
                    "maxMm": float(np.linalg.norm(fields[name], axis=1).max()) * 1000} for name in FACE + BUILD},
                "measurements": measures, "headRebake": rebake,
                "clips": [a["name"] for a in document.get("animations", [])],
                "anchors": anchors, "removedHairIndexSha256": sha(triangles[deleted].astype("<u4").tobytes())})
            audit["sourceRepair"] = source_repair
            audit_entry = write_immutable(out, "audits/N1_body_" + sex + ".json", stable_json(audit) + b"\n")
            for variant, tree, other in [("full", "assets", "lite"), ("lite", "assets_lite", "full")]:
                part_id = "body_" + sex + "_hero_" + variant
                entry = write_immutable(out, tree + "/npc5/N1_body_" + sex + ".glb", emitted)
                parts.append({"id": part_id, "kind": "body", "designId": "N1_body_" + sex, "sex": short,
                    "lod": "hero", "variant": variant, "file": entry,
                    "triangles": len(kept) + len(cap["indices"]), "twinId": "body_" + sex + "_hero_" + other,
                    "morphNames": FACE + BUILD, "morphs": {n: 0 for n in FACE + BUILD},
                    "skin": {"jointNames": names, "inverseBindSha256": sha(ibm.astype("<f4").tobytes())},
                    "materialClass": "PartTint", "aSlot": [10, 4, 11, 3], "anchors": anchors, "sockets": [],
                    "textureIds": texture_ids, "audit": audit_entry, "sourceSha256": source_hash,
                    "profile": {"n2SharedBody": 2, "npcOnly": True},
                    "blend": "blends/N1_body_" + sex + ".blend", "decimationOwner": "NK1k"})
            blend = Path(out) / "blends" / ("N1_body_" + sex + ".blend")
            blend.parent.mkdir(exist_ok=True)
            if blend.exists():
                raise ValueError("IMMUTABLE_BLEND_EXISTS")
            save_blend(Path(out) / "assets/npc5" / ("N1_body_" + sex + ".glb"), blend, ranges)
            evidence[sex] = {"audit": audit_entry, "measurements": measures, "sourceCrownHeightM": crown,
                             "sourceVertices": len(points), "sourceTriangles": len(triangles),
                             "removedTriangles": int(deleted.sum()), "capTriangles": len(cap["indices"]),
                             "qualityStatus": "partial", "sourceTriangleReviewComplete": region_audit["complete"],
                             "sourceRegionCounts": region_audit["counts"]}
    finally:
        if work.exists() and not any(work.iterdir()):
            work.rmdir()
    return {"parts": parts, "textures": textures, "evidence": evidence}
