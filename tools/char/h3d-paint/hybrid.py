"""CPU-only hybrid bake. Reuses Paint UVs; replaces only embedded image bytes.

Run with h3d/venv/Scripts/python.exe hybrid.py. No inference, downloads or GPU.
Projection uses orthographic z buffers, cos^6 weights and silhouette feathering.
"""
import io
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from pygltflib import GLTF2
from scipy.ndimage import distance_transform_edt

ROOT = Path('C:/Users/Admin/hp-world-work/char/h3d')
SIZE = 2048
DTYPES = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}
WIDTHS = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def concept_path():
    matches = sorted((ROOT.parent/'concept').glob('*sunburst*.png'))
    assert len(matches) == 1, 'Face landmarks require exactly one retained sunburst sheet'
    return matches[0]


def accessor(g, index):
    a = g.accessors[index]
    v = g.bufferViews[a.bufferView]
    d = np.dtype(DTYPES[a.componentType])
    n = WIDTHS[a.type]
    assert not a.sparse
    return np.ndarray((a.count, n), dtype=d, buffer=g.binary_blob(),
                      offset=(v.byteOffset or 0)+(a.byteOffset or 0),
                      strides=(v.byteStride or n*d.itemsize, d.itemsize)).copy()


def raster(points, triangles, width, height):
    """Yield triangle barycentrics at pixel centres, clipping degenerate/outside faces."""
    for ids in triangles:
        p = points[ids]
        lo = np.maximum(np.ceil(p.min(0)).astype(int), 0)
        hi = np.minimum(np.floor(p.max(0)).astype(int), [width-1, height-1])
        if np.any(hi < lo):
            continue
        x, y = np.meshgrid(np.arange(lo[0], hi[0]+1), np.arange(lo[1], hi[1]+1))
        a, b, c = p
        den = (b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(den) < 1e-9:
            continue
        u = ((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den
        v = ((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den
        inside = (u >= -1e-5) & (v >= -1e-5) & (u+v <= 1.00001)
        yield ids, y[inside], x[inside], np.stack((u[inside], v[inside], 1-u[inside]-v[inside]), 1)


def sample(im, x, y):
    # OpenCV remap has a signed 16-bit image-size limit; process packed texels in rows.
    shape = x.shape
    flatx, flaty = x.ravel(), y.ravel()
    result = []
    for start in range(0, len(flatx), 16000):
        result.append(cv2.remap(im, flatx[start:start+16000][None].astype('f4'),
                               flaty[start:start+16000][None].astype('f4'),
                               cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)[0])
    return np.concatenate(result).reshape((*shape, *im.shape[2:]))


def replace_image(source, destination, image):
    """Keep every non-image bufferView byte-identical; compact the old image out."""
    g = GLTF2().load(str(source))
    assert len(g.images) == 1 and g.images[0].bufferView is not None
    stream = io.BytesIO()
    image.save(stream, format='PNG')
    blob = g.binary_blob()
    packed = bytearray()
    for index, view in enumerate(g.bufferViews):
        packed.extend(b'\0'*((-len(packed)) % 4))
        data = stream.getvalue() if index == g.images[0].bufferView else blob[(view.byteOffset or 0):(view.byteOffset or 0)+view.byteLength]
        view.byteOffset = len(packed)
        view.byteLength = len(data)
        packed.extend(data)
    g.images[0].mimeType = 'image/png'
    g.set_binary_blob(bytes(packed))
    g.buffers[0].byteLength = len(g.binary_blob())
    g.save_binary(str(destination))


def region_masks(p, color, height):
    """Soft geometric/material masks: jacket, trousers, skin, hair; shoes excluded."""
    z = p[:, 2]/height
    rgb = color/255.
    skin_color = (rgb[:, 0] > rgb[:, 2]*1.18) & (rgb[:, 0] > rgb[:, 1]*1.025)
    head = z > .865
    hands = (z > .37) & (z < .63) & (np.abs(p[:, 0]) > .17*height)
    skin = skin_color & (head | hands)
    hair = (z > .87) & ~skin & (rgb.mean(1) < .32)
    pants = (z > .09) & (z < .52) & ~skin
    jacket = (z >= .52) & (z < .87) & ~skin
    return dict(jacket=jacket, trousers=pants, skin=skin, hair=hair)


def lab_match(base, reference, regions, ref_regions):
    """Robust LAB moments per material, bounded gain and shift; retain Paint detail."""
    lab = cv2.cvtColor(base[None].astype('f4')/255, cv2.COLOR_RGB2LAB)[0]
    ref = cv2.cvtColor(reference[None].astype('f4')/255, cv2.COLOR_RGB2LAB)[0]
    report = {}
    for name, mask in regions.items():
        rm = ref_regions[name]
        if mask.sum() < 30 or rm.sum() < 30:
            continue
        a, b = lab[mask], ref[rm]
        am, bm = np.median(a, 0), np.median(b, 0)
        av = np.percentile(a, 80, axis=0)-np.percentile(a, 20, axis=0)
        bv = np.percentile(b, 80, axis=0)-np.percentile(b, 20, axis=0)
        gain = np.clip(bv/np.maximum(av, 2), .8, 1.25)
        shift = np.clip(bm-am, [-14, -9, -9], [14, 9, 9])
        lab[mask] = (a-am)*gain+am+shift
        report[name] = dict(pixels=int(mask.sum()), gain=gain.tolist(), shift=shift.tolist())
    lab[:, 0] = np.clip(lab[:, 0], 2, 96)
    return np.clip(cv2.cvtColor(lab[None], cv2.COLOR_LAB2RGB)[0]*255, 0, 255), report


def bake(cid):
    source = ROOT/'out'/f'{cid}_paint.glb'
    g = GLTF2().load(str(source))
    assert len(g.meshes) == 1 and len(g.meshes[0].primitives) == 1
    prim = g.meshes[0].primitives[0]
    # Exported positions are glTF Y-up; projection/render use Blender Z-up.
    raw = accessor(g, prim.attributes.POSITION)
    p = raw[:, [0, 2, 1]]*np.array([1, -1, 1], dtype='f4')
    n = accessor(g, prim.attributes.NORMAL)[:, [0, 2, 1]]*np.array([1, -1, 1], dtype='f4')
    uv = accessor(g, prim.attributes.TEXCOORD_0)
    tri = accessor(g, prim.indices).reshape(-1, 3)
    assert len(tri) == 19800 and len(g.skins[0].joints) == 52
    assert {a.name for a in g.animations} == {'Idle', 'Walk'}
    pos = np.zeros((SIZE, SIZE, 3), 'f4')
    norm = np.zeros_like(pos)
    valid = np.zeros((SIZE, SIZE), bool)
    for ids, y, x, b in raster(uv*(SIZE-1), tri, SIZE, SIZE):
        pos[y, x] = b@p[ids]
        norm[y, x] = b@n[ids]
        valid[y, x] = True
    yy, xx = np.where(valid)
    pp, nn = pos[valid], norm[valid]
    nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-8)
    del pos, norm
    paint = np.array(Image.open(ROOT/'out'/f'{cid}_paint_2048.png').convert('RGB'))
    assert paint.shape == (SIZE, SIZE, 3)
    base = paint[valid].astype('f4')
    accum = np.zeros_like(base)
    weights = np.zeros(len(base), 'f4')
    maxcos = np.zeros(len(base), 'f4')
    views = []
    mn, mx = p.min(0), p.max(0)
    height = mx[2]-mn[2]
    # Same orthographic calibration as the previous concept projection, now continuous.
    for view, angle, mirror in [('front', 0, False), ('back', 180, False),
                                ('side', -90, False), ('side', 90, True), ('q34', -35, False)]:
        rad = np.radians(angle)
        right = np.array([np.cos(rad), np.sin(rad), 0], 'f4')
        toward = np.array([np.sin(rad), -np.cos(rad), 0], 'f4')
        screen = p@right
        depth = p@toward
        sw = 768
        sh = 1536
        projected = np.stack(((screen-screen.min())/np.ptp(screen)*(sw-1),
                              (mx[2]-p[:, 2])/height*(sh-1)), 1)
        zbuf = np.full((sh, sw), -1e6, 'f4')
        for ids, y, x, b in raster(projected, tri, sw, sh):
            zbuf[y, x] = np.maximum(zbuf[y, x], b@depth[ids])
        # Conservative 3x3 max covers subpixel surface and thin triangle edges.
        zbuf = cv2.dilate(zbuf, np.ones((3, 3), 'u1'))
        u = (pp@right-screen.min())/np.ptp(screen)
        v = (mx[2]-pp[:, 2])/height
        z = sample(zbuf, u*(sw-1), v*(sh-1))
        visible = np.abs(z-pp@toward) < .006*height
        if view == 'front':
            front_visible = visible.copy()
        cosine = np.clip(nn@toward, 0, 1)
        rgba = np.array(Image.open(ROOT/'input'/f'{cid}_{view}.png').convert('RGBA'))
        ay, ax = np.where(rgba[:, :, 3] > 127)
        x0, x1, y0, y1 = ax.min(), ax.max(), ay.min(), ay.max()
        rx = (1-u if mirror else u)*(x1-x0)+x0
        ry = v*(y1-y0)+y0
        rgb = sample(rgba[:, :, :3].astype('f4'), rx, ry)
        edge = cv2.distanceTransform((rgba[:, :, 3] > 127).astype('u1'), cv2.DIST_L2, 3)
        feather = np.clip(sample(edge, rx, ry)/3, 0, 1)
        if view == 'front':
            front_filled = np.array(Image.open(ROOT/'input'/f'{cid}_front_filled.png').convert('RGB'))
            front_rgb = sample(front_filled.astype('f4'), rx, ry)
            front_feather = feather.copy()
        w = cosine**6*visible*feather
        # Only one real 3/4 view: constrain it to the visible side, never mirror asymmetry.
        if view == 'q34':
            w *= .35
        accum += rgb*w[:, None]
        weights += w
        maxcos = np.maximum(maxcos, cosine*visible*feather*(.35 if view == 'q34' else 1))
        views.append(dict(view=view, angle=angle, mirrored=mirror, accepted=int((w > .01).sum())))
    reference = accum/np.maximum(weights[:, None], 1e-8)
    regions = region_masks(pp, base, height)
    ref_regions = region_masks(pp, reference, height)
    for name in ref_regions:
        ref_regions[name] &= weights > .15
    corrected, color_report = lab_match(base, reference, regions, ref_regions)
    alpha = np.clip((maxcos-.28)/.57, 0, 1)
    alpha = alpha*alpha*(3-2*alpha)
    alpha[weights < 1e-5] = 0
    # Blend in linear light to avoid dark borders.
    linear = lambda c: np.where(c/255 <= .04045, c/255/12.92, ((c/255+.055)/1.055)**2.4)
    def srgb(c):
        return np.where(c <= .0031308, c*12.92, 1.055*np.maximum(c, 0)**(1/2.4)-.055)*255
    mixed = srgb(linear(corrected)*(1-alpha[:, None])+linear(reference)*alpha[:, None])
    # Multiple illustrations do not share a consistent head silhouette. Keep the
    # frontal head coherent instead of mixing side-view hair into cheeks/eyebrows.
    head_alpha = np.clip((pp[:, 2]/height-.855)/.025, 0, 1)
    head_alpha *= np.clip((-nn[:, 1]+.05)/.3, 0, 1)*front_visible*front_feather
    mixed = srgb(linear(mixed)*(1-head_alpha[:, None])+linear(front_rgb)*head_alpha[:, None])
    # Close-up registration: paired eyes, nose, mouth, chin, temples, forehead and neck.
    # Full-body points are in source-crop coordinates; close-up points in original sheet.
    if cid == 'N1_Nam':
        body = np.array([[122,64],[149,64],[135,78],[135,88],[135,101],
                         [106,68],[162,68],[135,42],[118,124],[153,124]], 'f4')
        close = np.array([[76,817],[121,817],[99,843],[99,865],[99,897],
                          [47,830],[148,830],[99,777],[69,944],[132,944]], 'f4')
    else:
        body = np.array([[103,72],[130,72],[117,86],[117,96],[117,108],
                         [96,80],[138,80],[117,54],[104,133],[132,133],
                         [100,95],[134,95]], 'f4')
        close = np.array([[842,826],[885,820],[864,850],[867,866],[866,899],
                          [825,839],[908,834],[863,781],[838,952],[897,952],
                          [835,874],[902,870]], 'f4')
    rgba = np.array(Image.open(ROOT/'input'/f'{cid}_front.png').convert('RGBA'))
    ay, ax = np.where(rgba[:, :, 3] > 127)
    fx = (pp[:, 0]-mn[0])/(mx[0]-mn[0])*(ax.max()-ax.min())+ax.min()
    fy = (mx[2]-pp[:, 2])/height*(ay.max()-ay.min())+ay.min()
    from scipy.spatial import Delaunay
    tess = Delaunay(body)
    query = np.stack((fx, fy), 1)
    simplex = tess.find_simplex(query)
    inside = simplex >= 0
    indices = np.where(inside)[0]
    transform = tess.transform[simplex[inside]]
    bary = np.einsum('nij,nj->ni', transform[:, :2], query[inside]-transform[:, 2])
    bary = np.column_stack((bary, 1-bary.sum(1)))
    coords = np.einsum('ni,nij->nj', bary, close[tess.simplices[simplex[inside]]])
    sheet = np.array(Image.open(concept_path()).convert('RGB'))
    face = sample(sheet.astype('f4'), coords[:, 0], coords[:, 1])
    # Elliptical feather keeps ears/hair/body views, fading down the neck.
    center = body[:2].mean(0)
    ellipse = ((fx[inside]-center[0])/(29 if cid == 'N1_Nam' else 24))**2+((fy[inside]-(center[1]+13))/49)**2
    fa = np.clip((1-ellipse)/.3, 0, 1)
    fa *= np.clip((-nn[inside, 1]-.15)/.4, 0, 1)
    # Reuse front z-test: a face decal must never hit the back of the head.
    fa *= front_visible[inside]
    # Feather the convex-hull border too: Delaunay membership alone is a hard cut.
    from scipy.spatial import ConvexHull
    hull = ConvexHull(body)
    signed = query[inside]@hull.equations[:, :2].T+hull.equations[:, 2]
    fa *= np.clip(-signed.max(1)/5, 0, 1)
    # Close-up background and loose hair must not be painted onto facial skin.
    fa *= np.clip((face[:, 0]-face[:, 2]-8)/14, 0, 1)
    mixed[indices] = srgb(linear(mixed[indices])*(1-fa[:, None])+linear(face)*fa[:, None])
    texture = np.clip(mixed, 0, 255).astype('u1')
    output = np.zeros_like(paint)
    output[valid] = texture
    nearest = distance_transform_edt(~valid, return_distances=False, return_indices=True)
    output[~valid] = output[nearest[0][~valid], nearest[1][~valid]]
    image = Image.fromarray(output)
    image.save(ROOT/'out'/f'{cid}_hybrid_2048.png')
    for suffix, size in [('', 2048), ('_lite', 1024)]:
        tier = image if size == SIZE else image.resize((size, size), Image.Resampling.LANCZOS)
        if size != SIZE:
            tier.save(ROOT/'out'/f'{cid}_hybrid_{size}.png')
        replace_image(source, ROOT/'out'/f'{cid}_hybrid{suffix}.glb', tier)
    report = dict(id=cid, valid_texels=len(xx), body_projected_fraction=float((alpha > .5).mean()),
                  face_texels=int((fa > .5).sum()), views=views, lab=color_report,
                  face_registration=dict(body_points=body.tolist(), closeup_points=close.tolist()),
                  notes='Non-image Paint GLB bufferViews retained byte-identically. Mirrored side is fallback, not independent reference.')
    (ROOT/'out'/f'{cid}_hybrid_bake.json').write_text(json.dumps(report, indent=2))
    print(json.dumps(report), flush=True)


if __name__ == '__main__':
    for character in ('N1_Nam', 'N1_Nu'):
        bake(character)
