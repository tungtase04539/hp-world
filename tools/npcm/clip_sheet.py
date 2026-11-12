"""Numeric M/F motion contact sheet from the shipped compensated class packs.

Blender is used only for this sheet: Cycles CPU, eight threads, eight samples.
The pose data is evaluated by the same Three.js load-time correction as apply.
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
from blender_common import reset, import_glb, pose, dump
from render import bounds, setup, render, sheet


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--packs', required=True, type=Path)
    parser.add_argument('--glb', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    args.out.mkdir(parents=True, exist_ok=True)
    command = ['node', str(Path(__file__).with_name('clipbank.mjs')), 'poses',
               '--packs', str(args.packs), '--glb', str(args.glb), '--out', str(args.out)]
    subprocess.run(command, check=True, timeout=600)
    data_file = args.out / 'motion_poses.json'
    data = json.loads(data_file.read_text())
    if data['schema'] != 'npcm-sheet-poses/1' or len(data['poses']) != 32:
        raise ValueError('expected 32 measured poses')
    inputs = {str(p): sha(p) for p in [args.packs / 'm_y.glb', args.packs / 'f_y.glb',
              args.glb / 'npcM_rigged.glb', args.glb / 'npcF_rigged.glb', data_file,
              Path(__file__), Path(__file__).with_name('clipbank.mjs'),
              Path(__file__).parents[2] / 'js/npcm/retarget.js']}
    signature = hashlib.sha256(json.dumps(inputs, sort_keys=True).encode()).hexdigest()
    renders = args.out / 'renders' / signature[:16]
    pictures, errors, camera_records = {}, [], []
    # One shared camera extent covers every pose for both bodies. Bounds are
    # measured on evaluated meshes, so Wave hands and seated feet stay visible.
    lows, highs = [], []
    for body_name in ['npcM', 'npcF']:
        reset()
        objects = import_glb(args.glb / (body_name + '_rigged.glb'))
        for item in [p for p in data['poses'] if p['body'] == body_name]:
            if not item['frame']['finite']:
                raise ValueError('non-finite sheet pose')
            pose(objects, item['frame'], item['rest'])
            low, high = bounds(objects)
            lows.append(low)
            highs.append(high)
    reference = (np.min(lows, axis=0), np.max(highs, axis=0))
    for body_name in ['npcM', 'npcF']:
        reset()
        objects = import_glb(args.glb / (body_name + '_rigged.glb'))
        for item in [p for p in data['poses'] if p['body'] == body_name]:
            errors.append(pose(objects, item['frame'], item['rest']))
            settings = setup(objects, reference, view='quarter', resolution=512, samples=8, crossplay=True)
            scene = bpy.context.scene
            if scene.render.engine != 'CYCLES' or scene.cycles.device != 'CPU' or scene.cycles.samples > 16:
                raise ValueError('sheet must use Cycles CPU <= 16 samples')
            scene.render.threads_mode = 'FIXED'
            scene.render.threads = 8
            key = (body_name, item['clip'], int(item['fraction'] * 100))
            filename = '_'.join(map(str, key)) + '.png'
            pictures[key] = render(renders / filename)
            camera_records.append(dict(body=body_name, clip=item['clip'], fraction=item['fraction'], **settings))
    rows = [[pictures[(body_name, clip, fraction)] for body_name in ['npcM', 'npcF']
             for fraction in [0, 25, 50, 75]] for clip in ['Idle', 'Walk', 'Wave', 'Sit']]
    output = args.out / 'motion_mf.jpg'
    sheet(output, rows, [1, 2, 3, 4], [100, 125, 150, 175, 200, 225, 250, 275], cell=320)
    if output.stat().st_size > 2_000_000:
        raise ValueError('motion_mf.jpg exceeds 2 MB')
    dump(args.out / 'motion_mf.json', {
        'schema': 'npcm-motion-sheet/1', 'file': str(output), 'bytes': output.stat().st_size,
        'sha256': sha(output), 'engine': 'CYCLES', 'device': 'CPU', 'samples': 8, 'threads': 8,
        'renderCount': len(pictures), 'maxPoseWorldOriginErrorM': max(errors),
        'numericRows': {'1': 'Idle', '2': 'Walk', '3': 'Wave', '4': 'Sit'},
        'numericColumns': {str(base + fraction): {'body': body, 'class': cls, 'percent': fraction}
                           for base, body, cls in [(100, 'npcM', 'm_y'), (200, 'npcF', 'f_y')]
                           for fraction in [0, 25, 50, 75]},
        'elder': 'pending: no donor until P4', 'inputs': inputs, 'cameras': camera_records,
    })
    print('MOTION_SHEET', output, output.stat().st_size, 'CYCLES CPU 8 samples; 32 poses', flush=True)


if __name__ == '__main__':
    main()
