"""Method B: transplant PBR only; retain N1 geometry, skeleton and clips.

No network or GPU usage. python tools/char/n2/b2_build.py --one phuong_do male
"""
import argparse
import copy
import hashlib
import io
import json
import shutil
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image
from glb import GLB

ROOT = Path('C:/Users/Admin/hp-world-work/char')
OUTFITS = ('phuong_do', 'hai_dang', 'long_van', 'anh_trang_bien', 'pho_cang', 'cong_so', 'tet', 'trung_thu')
IDENTITY_JOINTS = {'Head', 'head_end', 'headfront', 'neck', 'LeftHand', 'RightHand'}


def guard_disk():
    if shutil.disk_usage(ROOT).free <= 45 * 1024 ** 3:
        raise RuntimeError('C: must have more than 45 GiB free')


def protected_mask(joints, weights, names, triangles):
    protected = np.sum(np.where(np.isin(joints, [i for i, n in enumerate(names) if n in IDENTITY_JOINTS]), weights, 0), axis=1) > .30
    return np.any(protected[triangles], axis=1)


def uv_triangles(model, primitive):
    uv = model.array(primitive['attributes']['TEXCOORD_0'])
    idx = model.array(primitive['indices']).reshape(-1, 3)
    return Counter(tuple(sorted(tuple(np.round(v.astype(float), 4)) for v in uv[t])) for t in idx)


def image_bytes(model, image):
    view = model.g['bufferViews'][image['bufferView']]
    start = view.get('byteOffset', 0)
    return bytes(model.bin[start:start + view['byteLength']])


def png_lite(data):
    with Image.open(io.BytesIO(data)) as im:
        im.load()
        if max(im.size) > 1024:
            im.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
        if im.mode not in ('RGB', 'RGBA', 'L', 'LA'):
            im = im.convert('RGBA')
        stream = io.BytesIO()
        im.save(stream, format='PNG', optimize=True)
        return stream.getvalue()


def repack(model):
    """Copy only live views, deduplicate exact payloads, preserve accessor layout."""
    needed = set(a['bufferView'] for a in model.g.get('accessors', []) if 'bufferView' in a)
    needed.update(i['bufferView'] for i in model.g.get('images', []))
    for a in model.g.get('accessors', []):
        if 'sparse' in a:
            needed.update(a['sparse'][k]['bufferView'] for k in ('indices', 'values'))
    old = model.bin
    views = model.g['bufferViews']
    model.bin = bytearray()
    model.g['bufferViews'] = []
    mapping, seen = {}, {}
    for i in sorted(needed):
        v = views[i]
        data = bytes(old[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])
        meta = {k: val for k, val in v.items() if k not in ('buffer', 'byteOffset', 'byteLength')}
        key = (data, json.dumps(meta, sort_keys=True))
        if key not in seen:
            j = model.view(data)
            model.g['bufferViews'][j].update(meta)
            seen[key] = j
        mapping[i] = seen[key]
    for a in model.g.get('accessors', []):
        if 'bufferView' in a:
            a['bufferView'] = mapping[a['bufferView']]
        if 'sparse' in a:
            for k in ('indices', 'values'):
                a['sparse'][k]['bufferView'] = mapping[a['sparse'][k]['bufferView']]
    for im in model.g.get('images', []):
        im['bufferView'] = mapping[im['bufferView']]


def indices_counter(a):
    return Counter(tuple(map(int, row)) for row in a.reshape(-1, 3))


def audit(source, output, lite=False, expected_texture=None):
    assert len(source.g['meshes']) == len(output.g['meshes']) == 1
    p = source.g['meshes'][0]['primitives'][0]
    body, identity = output.g['meshes'][0]['primitives']
    assert source.g.get('skins') == output.g.get('skins'), 'skin differs'
    assert source.g.get('nodes') == output.g.get('nodes'), 'nodes differ'
    assert source.g.get('animations') == output.g.get('animations'), 'animation definitions differ'
    assert len(source.g['animations']) == 10, 'N1 must have 10 clips'
    for i in range(len(source.g['accessors'])):
        assert np.array_equal(source.array(i), output.array(i)), f'accessor {i} differs'
    for pr in (body, identity):
        assert pr['attributes'] == p['attributes'], 'attribute references differ'
        for key, value in p.items():
            if key not in ('material', 'indices'):
                assert pr[key] == value, f'primitive {key} differs'
    triangles = source.array(p['indices']).reshape(-1, 3)
    names = [source.g['nodes'][n]['name'] for n in source.g['skins'][0]['joints']]
    mask = protected_mask(source.array(p['attributes']['JOINTS_0']), source.array(p['attributes']['WEIGHTS_0']), names, triangles)
    assert indices_counter(output.array(identity['indices'])) == indices_counter(triangles[mask]), 'identity triangle mask differs'
    assert indices_counter(output.array(body['indices'])) == indices_counter(triangles[~mask]), 'body coverage differs'
    assert identity['material'] == p['material'], 'identity material index differs'
    assert output.g['materials'][:len(source.g['materials'])] == source.g['materials'], 'original materials differ'
    assert output.g['textures'][:len(source.g['textures'])] == source.g['textures'], 'original textures differ'
    assert output.g.get('samplers', [])[:len(source.g.get('samplers', []))] == source.g.get('samplers', []), 'original samplers differ'
    for i, im in enumerate(source.g['images']):
        expected = image_bytes(source, im)
        if lite:
            expected = png_lite(expected)
        assert image_bytes(output, output.g['images'][i]) == expected, f'identity image {i} differs'
    if expected_texture is not None:
        expected_pbr = copy.deepcopy(source)
        material_offset = expected_pbr.materials_from(expected_texture)
        returned = expected_texture.g['meshes'][0]['primitives'][0]
        assert body['material'] == material_offset + returned.get('material', 0)
        for key in ('materials', 'textures', 'samplers'):
            assert output.g.get(key, []) == expected_pbr.g.get(key, []), f'transplanted {key} differ'
        for i, im in enumerate(expected_texture.g['images'], len(source.g['images'])):
            expected = image_bytes(expected_texture, im)
            if lite:
                expected = png_lite(expected)
            assert image_bytes(output, output.g['images'][i]) == expected, 'retexture image differs'
    if lite:
        for im in output.g['images']:
            with Image.open(io.BytesIO(image_bytes(output, im))) as picture:
                assert max(picture.size) <= 1024 and picture.format == 'PNG'
    return {'clips': [a['name'] for a in output.g['animations']], 'triangles': len(triangles), 'protected_triangles': int(mask.sum()), 'geometry_skin_animation_exact': True, 'identity_pbr_verified': True, 'lite': lite}


def build(outfit, sex):
    result = ROOT / ('n2/B_' + sex + '/result.json' if outfit == 'phuong_do' else f'n2_b2/tasks/{outfit}_{sex}/result.json')
    payload = json.loads(result.read_text(encoding='utf-8'))
    files = [Path(f) for f in payload['files'] if 'model_url' in Path(f).name and str(f).endswith('.glb')]
    assert len(files) == 1, 'Expected one downloaded retexture GLB'
    source = GLB(ROOT / f'n2/{sex}_N1.glb')
    texture = GLB(files[0])
    assert len(source.g['meshes']) == len(texture.g['meshes']) == 1
    assert len(source.g['meshes'][0]['primitives']) == len(texture.g['meshes'][0]['primitives']) == 1
    primitive = source.g['meshes'][0]['primitives'][0]
    returned = texture.g['meshes'][0]['primitives'][0]
    assert uv_triangles(source, primitive) == uv_triangles(texture, returned), 'UV triangle multiset differs'
    original = copy.deepcopy(primitive)
    offset = source.materials_from(texture)
    primitive['material'] = offset + returned.get('material', 0)
    triangles = source.array(primitive['indices']).reshape(-1, 3)
    names = [source.g['nodes'][n]['name'] for n in source.g['skins'][0]['joints']]
    mask = protected_mask(source.array(primitive['attributes']['JOINTS_0']), source.array(primitive['attributes']['WEIGHTS_0']), names, triangles)
    primitive['indices'] = source.accessor(triangles[~mask].reshape(-1, 1), 5125, 'SCALAR')
    original['indices'] = source.accessor(triangles[mask].reshape(-1, 1), 5125, 'SCALAR')
    source.g['meshes'][0]['primitives'] = [primitive, original]
    reports = {}
    canonical = GLB(ROOT / f'n2/{sex}_N1.glb')
    for lite, directory in ((False, 'assets'), (True, 'assets_lite')):
        target = ROOT / f'n2_b2/{directory}/n2/{outfit}_{sex}.glb'
        guard_disk()
        output = copy.deepcopy(source)
        if lite:
            for im in output.g['images']:
                im['bufferView'] = output.view(png_lite(image_bytes(output, im)))
                im['mimeType'] = 'image/png'
        repack(output)
        target.parent.mkdir(parents=True, exist_ok=True)
        temporary = target.with_suffix('.tmp.glb')
        output.save(temporary)
        report = audit(canonical, GLB(temporary), lite, texture)
        temporary.replace(target)
        report.update(path=str(target), bytes=target.stat().st_size, sha256=hashlib.sha256(target.read_bytes()).hexdigest())
        reports[directory] = report
    return reports


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--one', nargs=2, metavar=('OUTFIT', 'SEX'))
    parser.add_argument('--audit', nargs=2, metavar=('SOURCE', 'OUTPUT'))
    parser.add_argument('--lite', action='store_true')
    args = parser.parse_args()
    if args.audit:
        print(json.dumps(audit(GLB(args.audit[0]), GLB(args.audit[1]), args.lite)))
        return
    guard_disk()
    jobs = [args.one] if args.one else [(o, s) for o in OUTFITS for s in ('male', 'female')]
    report_path = ROOT / 'n2_b2/build_audit.json'
    report = json.loads(report_path.read_text()) if report_path.exists() else {}
    for outfit, sex in jobs:
        assert outfit in OUTFITS and sex in ('male', 'female')
        report[f'{outfit}_{sex}'] = build(outfit, sex)
        guard_disk()
        report_path.parent.mkdir(parents=True, exist_ok=True)
        temporary = report_path.with_suffix('.tmp')
        temporary.write_text(json.dumps(report, indent=2), encoding='utf-8')
        temporary.replace(report_path)
        print(f'{outfit}_{sex}: full/lite verified')


if __name__ == '__main__':
    main()
