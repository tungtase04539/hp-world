"""Cycles CPU renders, measured colour/silhouette comparisons, numeric contact sheets.
No GPU, browser, network, new asset design, or game/performance claims.
"""
from pathlib import Path
import argparse
import binascii
import hashlib
import math
import struct
import subprocess
import sys
import zlib
import bpy
import numpy as np
from mathutils import Vector
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_common import reset, import_glb, mesh_objects, arrays, pose, load, dump


def srgb(linear):
    x = np.clip(linear, 0, 1)
    return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)


def linear(rgb):
    x = rgb.astype(float) / 255
    return np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)


def png_write(path, rgba):
    rgba = np.asarray(rgba, dtype=np.uint8)
    h, w, channels = rgba.shape
    assert channels == 4
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', binascii.crc32(kind + data) & 0xffffffff)
    rows = np.column_stack((np.zeros(h, dtype=np.uint8), rgba.reshape(h, w * 4))).tobytes()
    Path(path).write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows, 6)) + chunk(b'IEND', b''))


def png_read(path):
    data = Path(path).read_bytes()
    assert data[:8] == b'\x89PNG\r\n\x1a\n'
    offset, compressed = 8, []
    while offset < len(data):
        size = struct.unpack_from('>I', data, offset)[0]
        kind, content = data[offset + 4:offset + 8], data[offset + 8:offset + 8 + size]
        if kind == b'IHDR':
            w, h, depth, colour, *_ = struct.unpack('>IIBBBBB', content)
            assert depth == 8 and colour == 6
        if kind == b'IDAT':
            compressed.append(content)
        offset += size + 12
    rows = np.frombuffer(zlib.decompress(b''.join(compressed)), dtype=np.uint8).reshape(h, w * 4 + 1)
    assert not rows[:, 0].any(), 'only deterministic filter-zero renders are cached'
    return rows[:, 1:].reshape(h, w, 4).copy()


def setup(objects, reference, view='front', resolution=1024, samples=16, crossplay=False):
    scene = bpy.context.scene
    for o in list(bpy.data.objects):
        if o.type in ('CAMERA', 'LIGHT'):
            bpy.data.objects.remove(o, do_unlink=True)
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.seed = 471
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 8
    scene.render.resolution_x = scene.render.resolution_y = resolution
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'OPEN_EXR'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '32'
    scene.render.image_settings.exr_codec = 'ZIP'
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0
    scene.view_settings.gamma = 1
    scene.world = bpy.data.worlds.new('0')
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.65, .65, .65, 1)
    scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = .45
    low, high = reference
    center = (low + high) * .5
    height = high[2] - low[2]
    if view == 'face':
        center[2] = high[2] - height * .085
        scale = height * .24
        angle = 0
    else:
        scale = height * (1.4 if crossplay else 1.10)
        if crossplay:
            center[2] += height * .05
        angle = {'front': 0, 'quarter': math.pi / 4, 'back': math.pi}[view]
    camera = bpy.data.objects.new('0', bpy.data.cameras.new('0'))
    scene.collection.objects.link(camera)
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = scale
    camera.data.lens = 50
    camera.location = center + np.array([math.sin(angle) * 5, -math.cos(angle) * 5, 0])
    camera.rotation_euler = (Vector(center) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = camera
    for i, (location, energy, size) in enumerate([((-3, -4, 5), 300, 4), ((4, -2, 3), 180, 3), ((0, 3, 4), 220, 3)]):
        light = bpy.data.objects.new(str(i + 1), bpy.data.lights.new(str(i + 1), 'AREA'))
        scene.collection.objects.link(light)
        light.location = Vector(location) + Vector((center[0], center[1], low[2]))
        light.data.energy, light.data.shape, light.data.size = energy, 'DISK', size
        light.rotation_euler = (Vector(center) - light.location).to_track_quat('-Z', 'Y').to_euler()
    return dict(view=view, resolution=resolution, samples=samples, engine='CYCLES', device='CPU',
                camera=list(camera.location), target=center.tolist(), orthoScale=float(scale), seed=471)


def bounds(objects):
    p, _ = arrays(objects, evaluated=True)
    return p.min(axis=0), p.max(axis=0)


def render(path):
    path = Path(path)
    if path.exists():
        return png_read(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    assert scene.render.engine == 'CYCLES' and scene.cycles.device == 'CPU' and scene.cycles.samples <= 32
    exr = path.with_suffix('.exr')
    scene.render.filepath = str(exr)
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(str(exr), check_existing=False)
    w, h = im.size
    data = np.empty(w * h * 4, dtype=np.float32)
    im.pixels.foreach_get(data)
    data = data.reshape(h, w, 4)[::-1]
    rgba = np.empty((h, w, 4), dtype=np.uint8)
    # EXR stores associated scene-linear colour; the PNG cache is straight RGBA.
    alpha = data[:, :, 3:4]
    straight = np.divide(data[:, :, :3], alpha, out=np.zeros_like(data[:, :, :3]), where=alpha > 1e-8)
    rgba[:, :, :3] = np.rint(srgb(straight) * 255).astype(np.uint8)
    rgba[:, :, 3] = np.rint(np.clip(data[:, :, 3], 0, 1) * 255).astype(np.uint8)
    bpy.data.images.remove(im)
    png_write(path, rgba)
    exr.unlink()
    print('RENDER_DONE', path.name, flush=True)
    return rgba


def lab(rgba):
    a = rgba[:, :, 3:4].astype(float) / 255
    rgb = linear(rgba[:, :, :3]) * a + .94 * (1 - a)
    xyz = rgb @ np.array([[.4124564, .3575761, .1804375], [.2126729, .7151522, .0721750], [.0193339, .1191920, .9503041]]).T
    xyz /= np.array([.95047, 1, 1.08883])
    delta = 6 / 29
    f = np.where(xyz > delta ** 3, np.cbrt(xyz), xyz / (3 * delta ** 2) + 4 / 29)
    return np.stack((116 * f[:, :, 1] - 16, 500 * (f[:, :, 0] - f[:, :, 1]), 200 * (f[:, :, 1] - f[:, :, 2])), axis=-1)


def seam(raw, candidate):
    mask = (raw[:, :, 3] >= 128) | (candidate[:, :, 3] >= 128)
    if not mask.any():
        raise ValueError('empty silhouette')
    d = np.linalg.norm(lab(raw) - lab(candidate), axis=-1)
    return dict(seamPct=float((d[mask] > 12).mean() * 100), silhouettePixels=int(mask.sum()),
                thresholdCIE76=12, mask='union of raw/candidate alpha >= 0.5', colour='Standard sRGB, D65 CIE76, neutral linear .94 background')


def iou(raw, candidate):
    a, b = raw[:, :, 3] >= 128, candidate[:, :, 3] >= 128
    union = int((a | b).sum())
    if not union:
        raise ValueError('empty silhouette')
    return float((a & b).sum() / union)


DIGITS = {
    '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'],
    '2': ['111', '001', '111', '100', '111'], '3': ['111', '001', '111', '001', '111'],
    '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'],
    '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'],
    '8': ['111', '101', '111', '101', '111'], '9': ['111', '101', '111', '001', '111'],
    '.': ['0', '0', '0', '0', '1'], '-': ['000', '000', '111', '000', '000']}


def number(image, x, y, value, scale=3):
    for char in str(value):
        glyph = DIGITS[char]
        for row, line in enumerate(glyph):
            for col, cell in enumerate(line):
                if cell == '1':
                    image[y + row * scale:y + (row + 1) * scale, x + col * scale:x + (col + 1) * scale, :3] = 20
        x += (len(glyph[0]) + 1) * scale


def jpeg(path, pixels):
    path = Path(path)
    temporary = path.with_suffix('.png')
    png_write(temporary, pixels)
    subprocess.run(['/usr/bin/sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '82', str(temporary), '--out', str(path)],
                   check=True, stdout=subprocess.DEVNULL, timeout=30)
    temporary.unlink()
    if path.stat().st_size > 2 * 1024 * 1024:
        raise ValueError('sheet exceeds 2 MiB: ' + str(path))


def sheet(path, rows, row_labels, column_labels, cell=384):
    h, w = len(rows) * (cell + 30) + 30, len(rows[0]) * cell + 40
    pixels = np.full((h, w, 4), 255, dtype=np.uint8)
    for col, label in enumerate(column_labels):
        number(pixels, 45 + col * cell, 6, label)
    for row, images in enumerate(rows):
        number(pixels, 3, 40 + row * (cell + 30), row_labels[row])
        for col, image in enumerate(images):
            ih, iw = image.shape[:2]
            sample = image[(np.arange(cell) * ih // cell)[:, None], (np.arange(cell) * iw // cell)[None, :]]
            a = sample[:, :, 3:4].astype(float) / 255
            rgb = np.rint(sample[:, :, :3] * a + 245 * (1 - a)).astype(np.uint8)
            pixels[30 + row * (cell + 30):30 + row * (cell + 30) + cell, 40 + col * cell:40 + (col + 1) * cell, :3] = rgb
    jpeg(path, pixels)


def rest_sheet(out, rest):
    pixels = np.full((800, 1400, 4), 255, dtype=np.uint8)
    joint_order = ['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'Spine02', 'Spine01', 'Spine', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'neck', 'Head', 'head_end', 'headfront', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand']
    for col, pair in enumerate(['npcM~N1_Nam', 'npcF~N1_Nu', 'npcM~npcF', 'N1_Nam~N1_Nu']):
        number(pixels, 100 + col * 325, 8, col + 1)
        for row, joint in enumerate(joint_order):
            y = 35 + row * 31
            if col == 0:
                number(pixels, 5, y, row + 1, 2)
            number(pixels, 65 + col * 325, y, f"{rest['pairs'][pair]['joints'][joint]:.2f}", 2)
            direction = rest['pairs'][pair]['boneDirections'][joint]
            number(pixels, 190 + col * 325, y, '-' if direction is None else f'{direction:.2f}', 2)
    jpeg(out / 'rest_deltas.jpg', pixels)
    return dict(columns=['npcM~N1_Nam', 'npcF~N1_Nu', 'npcM~npcF', 'N1_Nam~N1_Nu'],
                rows=joint_order, values=['world quaternion delta degrees', 'primary bone direction delta degrees'],
                missingDirection='-')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--input', type=Path, required=True)
    parser.add_argument('--feas', type=Path, required=True)
    parser.add_argument('--sheets', type=Path, required=True)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    args.sheets.mkdir(parents=True, exist_ok=True)
    renders = args.feas / 'renders'
    renders.mkdir(parents=True, exist_ok=True)
    fingerprint = dict(blender=bpy.app.version_string, files={str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in
        [Path(__file__), Path(__file__).with_name('blender_common.py'), Path(__file__).with_name('decimate.py'),
         args.feas / 'decimation.json', args.feas / 'poses.json', args.feas / 'rests.json', args.input / 'MANIFEST.json']})
    cache = renders / 'fingerprint.json'
    if not cache.exists() or load(cache) != fingerprint:
        for p in renders.glob('*.png'):
            p.unlink()
    dump(cache, fingerprint)
    rests = load(args.feas / 'rests.json')
    poses = load(args.feas / 'poses.json')
    metric = dict(schema='npcm-renders/1', engine='CYCLES', device='CPU', seed=471, remesh={}, skinnedDecimate={}, crossplay=[], sheets={})
    metric['sheets']['rest_deltas.jpg'] = rest_sheet(args.sheets, load(args.feas / 'rest.json'))
    for subject in ['npcM', 'npcF']:
        refs, images = {}, {}
        for variant in ['raw', 'local', 'meshy']:
            if variant == 'local':
                bpy.ops.wm.open_mainfile(filepath=str(args.feas / (subject + '_local.blend')))
                objects = list(bpy.context.scene.objects)
            else:
                reset()
                suffix = '_gen.glb' if variant == 'raw' else ('_remesh30k.glb' if subject == 'npcF' else '_remesh.glb')
                objects = import_glb(args.input / 'glb' / (subject + suffix))
            if variant == 'raw':
                reference = bounds(objects)
            images[variant] = {}
            for view in ['front', 'quarter', 'back', 'face']:
                refs[view] = setup(objects, reference, view=view, resolution=1024, samples=16)
                images[variant][view] = render(renders / f'{subject}_{variant}_{view}.png')
        metric['remesh'][subject] = {variant: {view: seam(images['raw'][view], images[variant][view]) for view in refs} for variant in ['local', 'meshy']}
        metric['remesh'][subject]['cameras'] = refs
        for index, view in enumerate(refs):
            filename = f'decimate_{subject}_{index + 1}.jpg'
            sheet(args.sheets / filename, [[images[v][view] for v in ['raw', 'local', 'meshy']]], [index + 1], [0, 1, 2], cell=512)
            metric['sheets'][filename] = dict(subject=subject, view=view, columns=['raw', 'local', 'meshy'])
        dump(args.feas / 'rendering.json', metric)
    for subject in ['npcM', 'npcF']:
        own_walk = next(p for p in poses if p['source'] == subject and p['clip'] == 'Walk')
        states = [('rest', None), ('walk25', own_walk['samples'][1]['source']), ('walk75', own_walk['samples'][3]['source'])]
        pictures = {}
        for level in ['source', '12000', '6000', '1500']:
            if level == 'source':
                reset()
                objects = import_glb(args.input / 'glb' / (subject + '_rigged.glb'))
                reference = bounds(objects)
            else:
                bpy.ops.wm.open_mainfile(filepath=str(args.feas / f'{subject}_{level}.blend'))
                objects = list(bpy.context.scene.objects)
            pictures[level] = {}
            for state, frame in states:
                pose(objects, frame, rests[subject])
                pictures[level][state] = {}
                for view in ['front', 'quarter', 'back']:
                    setup(objects, reference, view=view, resolution=1024, samples=8)
                    pictures[level][state][view] = render(renders / f'{subject}_{level}_{state}_{view}.png')
            if level != 'source':
                metric['skinnedDecimate'].setdefault(level, {})[subject] = {state: {view: iou(pictures['source'][state][view], pictures[level][state][view]) for view in ['front', 'quarter', 'back']} for state, _ in states}
            dump(args.feas / 'rendering.json', metric)
        for view_index, view in enumerate(['front', 'quarter', 'back']):
            filename = f'lod_{subject}_{view_index + 1}.jpg'
            sheet(args.sheets / filename, [[pictures[level][state][view] for level in ['source', '12000', '6000', '1500']] for state, _ in states], [0, 25, 75], [0, 12000, 6000, 1500], cell=384)
            metric['sheets'][filename] = dict(subject=subject, view=view, rows=['rest', 'Walk25', 'Walk75'], columns=['source', '12000', '6000', '1500'])
    target_files = dict(N1_Nam='n1_nam.glb', N1_Nu='n1_nu.glb', npcM='npcM_rigged.glb', npcF='npcF_rigged.glb')
    pair_index = 0
    for target in sorted(target_files):
        reset()
        objects = import_glb(args.input / 'glb' / target_files[target])
        reference = bounds(objects)
        groups = sorted({(p['source'], p['clip']) for p in poses if p['target'] == target})
        for source, clip in groups:
            pair_index += 1
            rows = []
            for method in ['naive', 'compensated']:
                row = next(p for p in poses if (p['source'], p['target'], p['clip'], p['method']) == (source, target, clip, method))
                shots = []
                for sample in row['samples']:
                    pose(objects, sample['target'], rests[target])
                    setup(objects, reference, view='quarter', resolution=512, samples=4, crossplay=True)
                    shots.append(render(renders / f'cross_{pair_index}_{method}_{int(sample["fraction"] * 100)}.png'))
                rows.append(shots)
            filename = f'cross_{pair_index:02d}.jpg'
            sheet(args.sheets / filename, rows, [0, 1], [0, 25, 50, 75], cell=384)
            info = dict(index=pair_index, source=source, target=target, clip=clip, rows=['naive', 'compensated'], columns=[0, 25, 50, 75])
            metric['crossplay'].append(info)
            metric['sheets'][filename] = info
            dump(args.feas / 'rendering.json', metric)
    dump(args.sheets / 'index.json', metric['sheets'])
    if len(metric['sheets']) != 39 or len(list(renders.glob('*.png'))) != 288:
        raise ValueError('incomplete render/sheet evidence')
    print('RENDERING_DONE', len(metric['sheets']), 'sheets; 288 renders', flush=True)


if __name__ == '__main__':
    main()
