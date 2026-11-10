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


def apply_source_annotations(triangles, deleted, annotation, source_hash):
    """Apply reviewed source ordinals; never call unreviewed candidates ground truth.

    The sparse annotation is deliberately incomplete. Every source triangle gets
    a row, including the unreviewed ones, and the host quality gate rejects that
    incomplete coverage. No rig/anatomical threshold can silently certify it.
    """
    import hashlib
    import numpy as np
    canonical_hash = hashlib.sha256(triangles.astype("<u4").tobytes()).hexdigest()
    if (not annotation or annotation["sourceSha256"] != source_hash
            or annotation["sourceIndexSha256"] != canonical_hash
            or annotation["sourceTriangles"] != len(triangles)):
        raise ValueError("SCALP_ANNOTATION_SOURCE")
    labels = np.zeros(len(triangles), dtype=np.uint8)
    hair = annotation["verifiedHair"]
    biological = [i for region in annotation["biologicalWitnesses"] for i in region["triangles"]]
    other = annotation.get("verifiedOther", [])
    for ids, label in [(hair, 2), (biological, 1), (other, 3)]:
        if (len(set(ids)) != len(ids) or any(type(i) is not int or i < 0 or i >= len(triangles) for i in ids)
                or any(labels[i] != 0 for i in ids)):
            raise ValueError("SCALP_ANNOTATION_IDS")
        labels[ids] = label
    result = deleted.copy()
    result[labels == 2] = True
    result[(labels == 1) | (labels == 3)] = False
    counts = {name: {"total": int(np.sum(labels == label)),
                     "kept": int(np.sum((labels == label) & ~result))}
              for label, name in enumerate(["unreviewed", "biological", "hair", "other"])}
    evidence = {"schema": "npc5-source-triangle-audit/1", "sourceSha256": source_hash,
                "sourceIndexSha256": canonical_hash, "reviewStatus": annotation["reviewStatus"],
                "complete": (counts["unreviewed"]["total"] == 0 and annotation["reviewStatus"] == "complete"
                             and counts["biological"]["total"] > 0 and counts["hair"]["total"] > 0),
                "regionNames": ["unreviewed", "biological", "hair", "other"], "counts": counts,
                "triangles": [[i, int(labels[i]), bool(not result[i])] for i in range(len(triangles))]}
    return result, evidence, labels


def partition_source(points, triangles, uv, image, head_weight, joints, weights,
                     names, sex, annotation, source_hash):
    """Classify every ordinal before removal; UV islands and skin guards are pinned.

    Geodesics traverse only two-face welded edges. Brown fringe sheets must not
    become biological merely because they project into an eye/neck rectangle.
    The reviewed full table, when present, is an independent reproducibility
    check, not an unlabelled-triangle fallback. See docs/NK1b_REPORT.md.
    """
    import hashlib
    import heapq
    import numpy as np
    q = points[triangles].astype(np.float64)
    center = q.mean(axis=1)
    x, y, z = center.T
    crown = float(points[:, 1].max())
    eye = crown - (.147 if sex == "male" else .140)
    h, w = image.shape[:2]
    # Ten interior barycentric samples, including pale card edges.
    barycentric = [(a/6, b/6, (6-a-b)/6)
                   for a in range(1, 5) for b in range(1, 6-a)]
    colors = []
    for bary in barycentric:
        sample = np.sum(uv[triangles] * np.array(bary)[None, :, None], axis=1)
        colors.append(image[np.clip((sample[:, 1] * h).astype(int), 0, h-1),
                            np.clip((sample[:, 0] * w).astype(int), 0, w-1), :3].astype(float))
    colors = np.array(colors)
    r, g, b = colors[:, :, 0], colors[:, :, 1], colors[:, :, 2]
    skin_fraction = np.mean((r > 130) & (r-g > 24) & (g-b > 8), axis=0)
    brown_fraction = np.mean((r < 145) & (r >= g-3) & (g >= b-3)
                            & (r-g < 60) & (g-b < 38), axis=0)
    head = head_weight[triangles].max(axis=1) > .30
    head_volume = (np.abs(x) < .14) & (y > eye-.20)
    ponytail = ((sex == "female") & (np.abs(x) < .13) & (z < -.065)
                & (y > crown-.85) & (brown_fraction >= .4))
    eligible = (head_volume & (head | (y > eye+.04))) | ponytail
    front = np.sin(np.arctan2(z-.014, x))
    hairline = eye + .048 + .032*np.maximum(front, 0)**2 - .105*np.maximum(-front, 0)**2
    above = eligible & (y > hairline)
    def ellipse(cx, cy, rx, ry):
        return ((np.abs(x)-cx)/rx)**2 + ((y-cy)/ry)**2 < 1
    # Narrow anatomical guards preserve actual eyes/brows/lips; projecting
    # strands in front of the face envelope are not admitted by this guard.
    face_depth = .108 if sex == "male" else .104
    face = head_volume & (z > .035) & (z < face_depth) & (np.abs(x) < .076)
    features = face & (ellipse(.033, eye-.002, .020, .010)
        | ellipse(.033, eye+.023, .022, .004)
        | ellipse(.012, eye-.043, .016, .010)
        | ellipse(0., eye-.064, .033, .012))
    ear = ((np.abs(x) > .064) & (np.abs(x) < .092) & (z > -.045) & (z < .040)
           & (y > eye-.085) & (y < eye+.025))
    neck = ((np.abs(x) < .074) & (z > -.055) & (z < .075)
            & (y < eye-.07) & (y > eye-.24))
    face_skin = (head_volume & (z > .025) & (z < .13)
                 & (np.abs(x) < .083) & (y < eye+.085))
    hand_weight = np.sum(weights*np.isin(joints, [names.index(n) for n in ['LeftHand','RightHand']]), axis=1)
    hands = hand_weight[triangles].max(axis=1) > .30
    anatomical_skin = face_skin | ear | neck
    bio_seed = (skin_fraction >= .5) & anatomical_skin
    bio_seed |= features
    # Darker ear/temple skin is accepted only when its swatch has a skin-like
    # warm chroma. This avoids preserving black curls solely by their location.
    warm = np.mean((r-g > 38) & (g-b > 9), axis=0) >= .5
    bio_seed |= (ear | neck) & warm
    hair_seed = eligible & ((brown_fraction >= .6) | above) & ~bio_seed
    labels = np.full(len(triangles), 3, dtype=np.uint8)
    labels[anatomical_skin & head] = 1
    labels[above | (eligible & (brown_fraction >= .4))] = 2
    labels[bio_seed | hands] = 1
    links = collections.defaultdict(list)
    for ti, tri in enumerate(triangles):
        for vi in tri:
            links[int(vi)].append(ti)
    seen = np.zeros(len(triangles), dtype=bool)
    component_ids = np.zeros(len(triangles), dtype=np.uint32)
    hair_witness = set(annotation['verifiedHair'])
    bio_witness = {i for row in annotation['biologicalWitnesses'] for i in row['triangles']}
    components, mixed = 0, []
    for start in range(len(triangles)):
        if seen[start]:
            continue
        todo, group = [start], []
        seen[start] = True
        while todo:
            ti = todo.pop()
            group.append(ti)
            for vi in triangles[ti]:
                for nb in links[int(vi)]:
                    if not seen[nb]:
                        seen[nb] = True
                        todo.append(nb)
        component_ids[group] = components
        components += 1
        known_bio = bool(bio_witness.intersection(group))
        if known_bio and hair_witness.intersection(group):
            mixed.append(group)
        if (eligible[group].all() and np.mean(brown_fraction[group]) > .80
                and np.mean(skin_fraction[group]) < .15 and not known_bio):
            hair_seed[group] = True
            bio_seed[group] = False
    welded = welded_ids(points)
    edge_faces = collections.defaultdict(list)
    for ti, tri in enumerate(welded[triangles]):
        for k in range(3):
            edge_faces[tuple(sorted((int(tri[k]), int(tri[(k+1)%3]))))].append(ti)
    graph = [[] for _ in triangles]
    for ids in edge_faces.values():
        if len(ids) == 2 and ids[0] != ids[1]:
            a, b = ids
            distance = max(1e-7, float(np.linalg.norm(center[a]-center[b])))
            graph[a].append((b, distance))
            graph[b].append((a, distance))
    for i in bio_witness:
        bio_seed[i], hair_seed[i] = True, False
    for i in hair_witness:
        bio_seed[i], hair_seed[i] = False, True
    def geodesic(seed, penalty):
        distance = np.full(len(triangles), np.inf)
        heap = [(0., int(i)) for i in np.flatnonzero(seed & eligible)]
        for _, i in heap:
            distance[i] = 0
        heapq.heapify(heap)
        while heap:
            current, i = heapq.heappop(heap)
            if current != distance[i]:
                continue
            for nb, length in graph[i]:
                if not eligible[nb]:
                    continue
                candidate = current+length*(1+12*penalty[nb])
                if candidate < distance[nb]:
                    distance[nb] = candidate
                    heapq.heappush(heap, (candidate, nb))
        return distance
    bio_distance = geodesic(bio_seed, np.maximum(0., brown_fraction-skin_fraction))
    hair_distance = geodesic(hair_seed, np.maximum(0., skin_fraction-brown_fraction))
    reached = np.isfinite(bio_distance) | np.isfinite(hair_distance)
    labels[eligible & reached] = np.where(bio_distance[eligible & reached] <= hair_distance[eligible & reached], 1, 2)
    labels[hands] = 1
    deleted, _, sparse = apply_source_annotations(triangles, labels == 2, annotation, source_hash)
    labels[sparse != 0] = sparse[sparse != 0]
    # Render-reviewed corrections are explicit source ordinals, applied after
    # the reproducible classifier. Never infer skin/hair from retained usage.
    for row in annotation.get('renderCorrections', []):
        ids = row['triangles']
        if any(type(i) is not int or i < 0 or i >= len(labels) for i in ids):
            raise ValueError('PARTITION_RENDER_CORRECTION')
        if row['label'] not in [1, 2, 3]:
            raise ValueError('PARTITION_RENDER_CORRECTION')
        labels[ids] = row['label']
    label_hash = hashlib.sha256(labels.tobytes()).hexdigest()
    reviewed = annotation.get('pinnedPartition')
    if not reviewed:
        raise ValueError('PARTITION_PINNED_TABLE_MISSING')
    if reviewed:
        if any(type(count) is not int or count < 1 or label not in [1, 2, 3]
               for count, label in reviewed['runs']):
            raise ValueError('PARTITION_PINNED_TABLE_ENCODING')
        table = [label for count, label in reviewed['runs'] for _ in range(count)]
        if (len(table) != len(labels) or table != labels.tolist()
                or reviewed['labelsSha256'] != label_hash):
            raise ValueError('PARTITION_PINNED_TABLE_MISMATCH')
    deleted = labels == 2
    counts = {name: {'total': int(np.sum(labels == value)),
                     'kept': int(np.sum((labels == value) & ~deleted))}
              for value, name in enumerate(['unreviewed','biological','hair','other'])}
    evidence = {'schema': 'npc5-source-triangle-audit/1', 'sourceSha256': source_hash,
        'sourceIndexSha256': hashlib.sha256(triangles.astype('<u4').tobytes()).hexdigest(),
        'reviewStatus': 'complete', 'complete': True,
        'visualReview': annotation['renderReview'],
        'regionNames': ['unreviewed','biological','hair','other'],
        'classification': 'total UV/geodesic partition v2; render review and strict geometry gates separate',
        'method': {'id': 'nk1b-total-uv-geodesic/2', 'uvComponents': components,
            'mixedWitnessComponents': mixed, 'uvSamplesPerTriangle': len(barycentric),
            'geodesicBiologicalSeeds': int(np.sum(bio_seed & eligible)),
            'geodesicHairSeeds': int(np.sum(hair_seed & eligible)),
            'geodesicReachedTriangles': int(np.sum(eligible & reached)),
            'anatomicalFallbackTriangles': int(np.sum(eligible & ~reached)),
            'labelsSha256': label_hash, 'pinnedTableChecked': bool(reviewed),
            'componentsSha256': hashlib.sha256(component_ids.astype('<u4').tobytes()).hexdigest()},
        'counts': counts, 'triangles': [[i,int(labels[i]),bool(not deleted[i])] for i in range(len(labels))]}
    return deleted, evidence, labels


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


def hair_region(points, triangles, uv, albedo, head_weight, protected, sex, annotation, source_hash):
    """Reproducible hairline: crown-connected dark UV region, anatomical guard.

    The eye/lip/brow window is excluded from the UV classifier. The explicit
    anatomical hairline defines the scalp replacement region. Original vertex
    arrays remain unchanged; detached highlight islands use connectivity.
    """
    import numpy as np
    p = points
    centers = p[triangles].mean(axis=1)
    crown = float(p[:, 1].max())
    h, w = albedo.shape[:2]
    bary = [(1/3, 1/3, 1/3), (.6, .2, .2), (.2, .6, .2), (.2, .2, .6)]
    dark = np.zeros(len(triangles), dtype=np.int32)
    for b in bary:
        sample = np.sum(uv[triangles] * np.array(b)[None, :, None], axis=1)
        color = albedo[np.clip((sample[:, 1] * h).astype(int), 0, h - 1),
                       np.clip((sample[:, 0] * w).astype(int), 0, w - 1), :3].astype(float)
        r, g, b = color.T
        dark += ((color.max(axis=1) < 140) & (r - g < 45) & (g - b < 35)
                 & (b <= r + 6) & (g <= r + 6))
    eye = crown - (.147 if sex == "male" else .140)
    x, y, z = centers.T
    def feature(cx, cy, rx, ry):
        return ((np.abs(x) - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1
    eye_mouth = ((z > .055) & (z < .111) &
                (feature(.033, eye, .024, .014) | feature(.033, eye + .023, .025, .009)
                 | feature(0, eye - .064, .035, .013)))
    eye_mouth |= (np.abs(x) < .022) & (np.abs(y - eye + .042) < .025) & (z > .07)
    feature_guard = eye_mouth.copy()
    biological = ((np.abs(x) < .073) & (z > .035) & (z < .112)
                  & (y > eye - .155) & (y < eye + .075) & (dark < 2))
    biological |= ((np.abs(x) < .065) & (z > .035) & (y < eye - .032) & (y > eye - .17))
    biological |= ((np.abs(x) < .032) & (z > .035) & (y < eye - .025) & (y > eye - .17))
    biological |= ((np.abs(x) > .060) & (np.abs(x) < .10) & (z > -.040) & (z < .035)
                   & (y > eye - .080) & (y < eye + .018) & (dark < 2))
    biological |= ((np.abs(x) < .062) & (z > -.045) & (z < .070)
                   & (y < eye - .075) & (y > eye - .22))
    eye_mouth |= biological
    candidate = ((dark >= 2) & (centers[:, 1] > crown - (.34 if sex == "male" else .60))
                 & (np.abs(centers[:, 0]) < .15) & ~eye_mouth)
    eligible = ((head_weight[triangles].max(axis=1) > .30) | (y > eye - .030)
                | ((z < -.055) & (y > crown - .60)))
    candidate &= eligible
    q = points[triangles]
    geometric_normal = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
    # Double-sided source curls include inward-facing sheets over the brow.
    # Their pale edge pixels cannot be identified by albedo darkness alone.
    inward_fringe = ((geometric_normal[:, 2] < -.1 * np.linalg.norm(geometric_normal, axis=1))
                    & (z > .045) & (y > eye + .005) & (head_weight[triangles].max(axis=1) > .30)
                    & ~feature_guard)
    angle = np.arctan2(centers[:, 2] - .014, centers[:, 0])
    front = np.sin(angle)
    line = eye - .005 + .075 * np.maximum(front, 0) ** 2 - .087 * np.maximum(-front, 0) ** 2
    above_hairline = ((centers[:, 1] > line) & (head_weight[triangles].max(axis=1) > .3)
                      & (dark > 0))
    weld = welded_ids(points)
    # Source UV seams and detached cards do not form a single crown component.
    deleted = candidate | above_hairline
    # UV islands are split in the pinned scan, unlike welded biological skin.
    # Classifying their aggregate removes pale antialiased edges of dark hair
    # cards without punching a checkerboard of holes in shaded face/ear skin.
    uv_links = collections.defaultdict(list)
    for ti, tri in enumerate(triangles):
        for vi in tri:
            uv_links[int(vi)].append(ti)
    visited = np.zeros(len(triangles), dtype=bool)
    hair_island = np.zeros(len(triangles), dtype=bool)
    for start in range(len(triangles)):
        if visited[start]:
            continue
        todo, group = [start], []
        visited[start] = True
        while todo:
            ti = todo.pop()
            group.append(ti)
            for vi in triangles[ti]:
                for nb in uv_links[int(vi)]:
                    if not visited[nb]:
                        visited[nb] = True
                        todo.append(nb)
        q = centers[group]
        if (q[:, 1].min() > crown - (.34 if sex == "male" else .60)
                and np.abs(q[:, 0]).max() < .15 and np.mean(dark[group] >= 2) > .55):
            deleted[group] = ~eye_mouth[group]
            vertices = points[triangles[group]].reshape(-1, 3)
            if (vertices[:, 1].max() > eye + .055 or vertices[:, 2].max() > .113
                    or np.abs(vertices[:, 0]).max() > .075 or vertices[:, 2].min() < -.045):
                hair_island[group] = eligible[group] & ~eye_mouth[group]
    deleted &= ~eye_mouth
    deleted |= hair_island
    deleted |= inward_fringe
    deleted[np.any(protected[triangles], axis=1) & ~hair_island] = False
    # A highlighted hair card can have no dark sample. Remove detached retained
    # head islands, while requiring every triangle to be in the rig/anatomy
    # hair region. This requirement is essential: collar islands are garment
    # geometry even when their height lies near the nape.
    adjacency = collections.defaultdict(list)
    for ti in np.flatnonzero(~deleted):
        for vi in weld[triangles[ti]]:
            adjacency[int(vi)].append(int(ti))
    seen = np.zeros(len(triangles), dtype=bool)
    for start in np.flatnonzero(~deleted):
        if seen[start]:
            continue
        todo, group = [int(start)], []
        seen[start] = True
        while todo:
            ti = todo.pop()
            group.append(ti)
            for vi in weld[triangles[ti]]:
                for nb in adjacency[int(vi)]:
                    if not seen[nb]:
                        seen[nb] = True
                        todo.append(nb)
        q = centers[group]
        face = ((q[:, 2] > .040) & (q[:, 1] < eye + .027) & (np.abs(q[:, 0]) < .065))
        ear = ((np.abs(q[:, 0]) > .060) & (q[:, 2] > -.045) & (q[:, 2] < .045)
               & (q[:, 1] > eye - .085) & (q[:, 1] < eye + .018) & (dark[group] == 0))
        if len(group) < 1000 and eligible[group].all() and not face.any() and not ear.any():
            deleted[group] = True
    legacy_deleted = deleted.copy()
    deleted, region_audit, labels = apply_source_annotations(triangles, deleted, annotation, source_hash)
    if deleted.sum() < 100:
        raise ValueError("HAIRLINE_NOT_IDENTIFIED")
    kept_edges = collections.defaultdict(list)
    removed_edges = set()
    for ti, tri in enumerate(triangles):
        for k in range(3):
            a, b = int(tri[k]), int(tri[(k + 1) % 3])
            key = tuple(sorted((int(weld[a]), int(weld[b]))))
            if deleted[ti]:
                removed_edges.add(key)
            else:
                kept_edges[key].append((a, b))
    # Reverse the retained face edge: cap winds away from the original surface.
    boundary = [tuple(reversed(rows[0])) for key, rows in sorted(kept_edges.items())
                if key in removed_edges and len(rows) == 1]
    return deleted, boundary, weld, legacy_deleted, region_audit, labels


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
            annotation = context["scalpAnnotations"]["sources"][sex]
            deleted, boundary, weld, legacy_deleted, region_audit, labels = hair_region(points, triangles, attrs["TEXCOORD_0"],
                decoded[albedo_image], head_weight, protected, sex, annotation, sha(source))
            deleted, region_audit, labels = partition_source(points, triangles, attrs["TEXCOORD_0"],
                decoded[albedo_image], head_weight, attrs["JOINTS_0"], attrs["WEIGHTS_0"], names,
                sex, annotation, sha(source))
            boundary = source_cut_boundary(points, triangles, deleted, weld, sex, crown)
            kept = triangles[~deleted]
            skin_vertices = np.zeros(len(points), dtype=bool)
            skin_vertices[triangles[labels == 1].reshape(-1)] = True
            skin_rgb, skin_sample = sample_forehead_skin(points, attrs["TEXCOORD_0"], decoded[albedo_image], head_weight, sex, crown, return_receipt=True)
            decoded[albedo_image], rebake = rebake_head_pixels(points, kept, attrs["TEXCOORD_0"],
                decoded[albedo_image], head_weight, sex, crown, skin_rgb=skin_rgb,
                protection_triangles=triangles[~legacy_deleted])
            rebake["skinSample"] = skin_sample
            if (rebake["legacyProtectedOriginalSha256"] != annotation["legacyProtectedPixelSha256"]
                    or rebake["legacyProtectedOriginalSha256"] != rebake["legacyProtectedRebakedSha256"]):
                raise ValueError("SCALP_PROTECTED_PIXEL_RECEIPT")
            cap = scalp_cap(points, boundary, weld, sex, crown, skin_vertices, attrs["NORMAL"])
            # Every source vertex/attribute stays verbatim. Deleted hair indices
            # are unreferenced; keeping this array enables exact class A transfer.
            fields = morph_field(points, sex, crown, head_weight, protected | identity)
            face_fields = morph_field(points, sex, crown, head_weight, protected)
            fields.update({n: face_fields[n] for n in FACE})
            ranges = {n: ([0, .8] if n in ["eyeH", "sag"] else [-.8, .8]) for n in FACE}
            ranges.update({n: [0, .7] for n in BUILD})
            cap_fields = morph_field(cap["POSITION"], sex, crown, np.ones(len(cap["POSITION"])),
                                      np.zeros(len(cap["POSITION"]), dtype=bool))
            for name in BUILD:
                cap_fields[name][:] = 0
            for new, old in cap["seamPairs"]:
                for name in FACE + BUILD:
                    cap_fields[name][new] = fields[name][old]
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
                "baseColorTexture": {"index": texture_index}, "roughnessFactor": .6, "metallicFactor": 0},
                "extras": {"materialClass": "PartTint", "aSlot": [10, 4, 11, 3],
                           "maskTextureId": sex + "_scalp_mask", "scalpOffsetM": 0}})
            retained = copy.deepcopy(primitive)
            retained["indices"] = writer.array(kept, "SCALAR", 5125)
            retained["attributes"]["_NPC5_SOURCE"] = writer.array(np.arange(len(points)), "SCALAR", 5125)
            retained["attributes"]["_ASLOT"] = writer.array(np.tile([10, 4, 11, 3], (len(points), 1)), "VEC4")
            retained["targets"] = [{"POSITION": writer.array(fields[name], bounds=True)} for name in FACE + BUILD]
            cap_attrs = {k: writer.array(cap[k], "VEC2" if k == "TEXCOORD_0" else "VEC3", bounds=k == "POSITION")
                         for k in ["POSITION", "NORMAL", "TEXCOORD_0"]}
            cap_joints = np.zeros((len(cap["POSITION"]), 4), dtype=np.uint8)
            cap_joints[:, 0] = names.index("Head")
            cap_weights = np.zeros((len(cap["POSITION"]), 4), dtype="<f4")
            cap_weights[:, 0] = 1
            for new, old in cap["seamPairs"]:
                cap_joints[new] = attrs["JOINTS_0"][old]
                cap_weights[new] = attrs["WEIGHTS_0"][old]
            cap_attrs["JOINTS_0"] = writer.array(cap_joints, "VEC4", 5121)
            cap_attrs["WEIGHTS_0"] = writer.array(cap_weights, "VEC4")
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
                    "policy": "No biological source edits; only reviewed hair ordinals deleted. Cap is additive."},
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
