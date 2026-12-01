"""Two-method clay evidence: own-class Walk, never an in-game approval.

Run only with Blender 5.2 --background --factory-startup --threads 8.
Columns 0/1 mean swing/swing-twist; view numbers 0/45 mean front/quarter.
Only ASCII NPC ids and numbers are printed on the plain contact sheet.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent / 'feasibility'))
import bpy
import numpy as np
from blender_common import reset, import_glb, mesh_objects, pose, dump
from render import bounds, setup, render, png_write, DIGITS


GLYPHS = {
    'a': ['000', '110', '001', '111', '111'], 'b': ['100', '100', '110', '101', '110'],
    'c': ['000', '011', '100', '100', '011'], 'd': ['001', '001', '011', '101', '011'],
    'e': ['000', '010', '101', '110', '011'], 'f': ['011', '010', '111', '010', '010'],
    'g': ['000', '011', '101', '011', '110'], 'h': ['100', '100', '110', '101', '101'],
    'i': ['010', '000', '010', '010', '010'], 'j': ['001', '000', '001', '101', '010'],
    'k': ['100', '101', '110', '110', '101'], 'l': ['100', '100', '100', '100', '011'],
    'm': ['00000', '11010', '10101', '10101', '10101'], 'n': ['000', '000', '110', '101', '101'],
    'o': ['000', '010', '101', '101', '010'], 'p': ['000', '110', '101', '110', '100'],
    'q': ['000', '011', '101', '011', '001'], 'r': ['000', '000', '101', '110', '100'],
    's': ['000', '011', '100', '001', '110'], 't': ['010', '111', '010', '010', '011'],
    'u': ['000', '000', '101', '101', '011'], 'v': ['000', '000', '101', '101', '010'],
    'w': ['00000', '00000', '10101', '10101', '01010'], 'x': ['000', '000', '101', '010', '101'],
    'y': ['000', '101', '101', '011', '110'], 'z': ['000', '111', '001', '010', '111'],
    '_': ['000', '000', '000', '000', '111'], ' ': ['0', '0', '0', '0', '0'], **DIGITS,
}
METHODS = ['swing', 'swing-twist']


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def label(pixels, x, y, text, scale=3):
    if not text.isascii():
        raise ValueError('ASCII labels only')
    for char in text:
        glyph = GLYPHS[char]
        for row, line in enumerate(glyph):
            for col, bit in enumerate(line):
                if bit == '1':
                    pixels[y + row * scale:y + (row + 1) * scale,
                           x + col * scale:x + (col + 1) * scale, :3] = 25
        x += (len(glyph[0]) + 1) * scale


def clay(objects):
    material = bpy.data.materials.new('0')
    material.use_nodes = True
    shader = material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (.55, .55, .55, 1)
    shader.inputs['Roughness'].default_value = .82
    for ob in mesh_objects(objects):
        ob.data.materials.clear()
        ob.data.materials.append(material)


def contact_sheet(path, rows, pictures, cell=384):
    left, top, gap = 180, 32, 22
    pixels = np.full((top + len(rows) * (cell + gap), left + 2 * cell, 4), 245, dtype=np.uint8)
    pixels[:, :, 3] = 255
    for col in range(2):
        label(pixels, left + col * cell + 12, 6, str(col))
    for i, row in enumerate(rows):
        y = top + i * (cell + gap)
        label(pixels, 6, y + 12, row['body'])
        label(pixels, 6, y + 38, f"{round(row['fraction'] * 100)} {0 if row['view'] == 'front' else 45}")
        for col, method in enumerate(METHODS):
            image = pictures[(i, method)]
            h, w = image.shape[:2]
            sample = image[(np.arange(cell) * h // cell)[:, None], (np.arange(cell) * w // cell)[None, :]]
            alpha = sample[:, :, 3:4].astype(float) / 255
            pixels[y:y + cell, left + col * cell:left + (col + 1) * cell, :3] = np.rint(
                sample[:, :, :3] * alpha + 245 * (1 - alpha)).astype(np.uint8)
    temporary = path.with_suffix('.png')
    png_write(temporary, pixels)
    subprocess.run(['/usr/bin/sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '82',
                    str(temporary), '--out', str(path)], check=True, timeout=30, stdout=subprocess.DEVNULL)
    temporary.unlink()
    if path.stat().st_size > 3_000_000:
        raise ValueError('twist_sheet.jpg exceeds 3 MB')


def main():
    parser = argparse.ArgumentParser()
    for name in ['packs', 'glb', 'classes', 'out']:
        parser.add_argument('--' + name, required=True, type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    if bpy.app.version[:2] != (5, 2):
        raise ValueError('Blender 5.2.x required')
    args.out.mkdir(parents=True, exist_ok=True)
    source = Path(__file__).with_name('clipbank.mjs')
    subprocess.run(['node', str(source), 'twist-poses', '--packs', str(args.packs), '--glb', str(args.glb),
                    '--classes', str(args.classes), '--out', str(args.out)], check=True, timeout=600)
    poses_file = args.out / 'twist_poses.json'
    data = json.loads(poses_file.read_text())
    membership = json.loads(args.classes.read_text())['bodies']
    rows = data['rows']
    expected = [(b['npc'], .25, 'front') for b in membership]
    expected += [(b['npc'], f, view) for b in membership if b['npc'] in ['thao_hoa', 'hue_nhanghi', 'sau_bien3']
                 for f in [0, .5, .75] for view in ['front', 'quarter']]
    if data['schema'] != 'npcm-twist-poses/1' or [(r['body'], r['fraction'], r['view']) for r in rows] != expected:
        raise ValueError('expected 12 own-class rows plus 18 additional views')
    own = {b['npc']: b['class'] for b in membership}
    if any(r['class'] != own[r['body']] or r['clip'] != 'Walk' or list(r['methods']) != METHODS for r in rows):
        raise ValueError('sheet must compare both methods using each body own class Walk')
    paths = [Path(__file__), source, Path(__file__).parents[2] / 'js/npcm/retarget.js',
             Path(__file__).parent / 'feasibility/blender_common.py', Path(__file__).parent / 'feasibility/render.py',
             args.classes, poses_file]
    paths += [args.glb / (b['npc'] + '.glb') for b in membership]
    paths += [args.packs / (c + suffix) for c in sorted(set(own.values())) for suffix in ['.glb', '.json']]
    inputs = {str(p): sha(p) for p in paths}
    signature = hashlib.sha256(json.dumps(inputs, sort_keys=True).encode()).hexdigest()
    renders = args.out / 'renders' / signature[:16]
    pictures, errors, cameras = {}, [], []
    # Import one body at a time, and measure both methods before selecting the
    # shared camera for each row. pose() enforces <=5e-5 m world-origin error.
    for body in membership:
        reset()
        objects = import_glb(args.glb / (body['npc'] + '.glb'))
        clay(objects)
        for i, row in enumerate(rows):
            if row['body'] != body['npc']:
                continue
            lows, highs = [], []
            for method in METHODS:
                frame = row['methods'][method]
                if not frame['finite']:
                    raise ValueError('non-finite sheet pose')
                errors.append(pose(objects, frame, row['rest']))
                low, high = bounds(objects)
                lows.append(low)
                highs.append(high)
            reference = (np.min(lows, axis=0), np.max(highs, axis=0))
            shared = None
            for method in METHODS:
                errors.append(pose(objects, row['methods'][method], row['rest']))
                settings = setup(objects, reference, view=row['view'], resolution=384, samples=8)
                scene = bpy.context.scene
                if scene.render.engine != 'CYCLES' or scene.cycles.device != 'CPU' or scene.cycles.samples > 16 or scene.render.threads != 8:
                    raise ValueError('requires Cycles CPU, <=16 samples, eight threads')
                if shared is not None and settings != shared:
                    raise ValueError('method cameras differ')
                shared = settings
                filename = f"{i:02d}_{body['npc']}_{round(row['fraction'] * 100)}_{row['view']}_{method}.png"
                pictures[(i, method)] = render(renders / filename)
                print('TWIST_RENDER', i, body['npc'], row['fraction'], row['view'], method, flush=True)
            cameras.append(dict(row=i, body=body['npc'], fraction=row['fraction'], **shared))
    if len(pictures) != 60:
        raise ValueError('expected 60 renders')
    output = args.out / 'twist_sheet.jpg'
    contact_sheet(output, rows, pictures)
    dump(args.out / 'twist_sheet.json', dict(
        schema='npcm-twist-sheet/1', file=str(output), sha256=sha(output), bytes=output.stat().st_size,
        blender=bpy.app.version_string, engine='CYCLES', device='CPU', samples=8, threads=8, renderCount=len(pictures),
        maxPoseWorldOriginErrorM=max(errors), inputs=inputs, cameras=cameras,
        columns={'0': 'swing', '1': 'swing-twist'}, views={'0': 'front', '45': 'quarter'},
        rows=[{k: r[k] for k in ['body', 'class', 'clip', 'fraction', 'view']} for r in rows],
        approval='numeric and clay evidence only; no visual or in-game approval'))
    print('TWIST_SHEET', output, output.stat().st_size, 'CYCLES CPU 8 samples 8 threads 60 renders', flush=True)


if __name__ == '__main__':
    main()
