"""Lossless RGB-only grading of the curated atlas, from an immutable baseline.

No reference image is read. HSV gains are selected using framebuffer statistics.
Usage: python tools/qa/color_facades.py BASE_DIR OUT_DIR --saturation 1.6 --gamma .75
Offline dependencies: Pillow, numpy, zopfli (pip install Pillow numpy zopfli).
"""
import argparse
import io
import hashlib
import json
from pathlib import Path
import numpy as np
from PIL import Image
import zopfli.png


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('baseline', type=Path)
    ap.add_argument('out', type=Path)
    ap.add_argument('--saturation', type=float, required=True)
    ap.add_argument('--gamma', type=float, required=True)
    args = ap.parse_args()
    if not (1 <= args.saturation <= 4 and 0 < args.gamma <= 1):
        ap.error('expected saturation in [1,4] and gamma in (0,1]')
    if args.out.resolve() == args.baseline.resolve():
        ap.error('output must differ from immutable baseline')
    args.out.mkdir(parents=True, exist_ok=True)
    report = {}
    outputs = {}
    for tier in ('full', 'lite'):
        src = args.baseline / (tier + '.png')
        baseline_bytes = src.stat().st_size
        image = Image.open(src).convert('RGB')
        expected_size = (2048, 3584) if tier == 'full' else (1024, 1792)
        if image.size != expected_size:
            raise ValueError(f'{tier}: unexpected dimensions')
        rgb = np.asarray(image).astype(np.float64) / 255
        mask = Image.open(args.baseline / (tier + '-mask.png')).convert('RGB')
        if mask.size != image.size:
            raise ValueError(f'{tier}: mask dimensions differ')
        active = np.asarray(mask)[..., 0] != 0
        value = rgb.max(axis=2)
        # Increase distance from the neutral axis, preserving hue and value;
        # then lift value with a monotone gamma curve. No spatial operations.
        saturation = np.minimum(args.saturation, np.divide(value, value - rgb.min(axis=2), out=np.ones_like(value) * args.saturation, where=value != rgb.min(axis=2)))
        graded = np.maximum(0, value[..., None] - (value[..., None] - rgb) * saturation[..., None])
        lift = np.power(value, args.gamma)
        graded *= np.divide(lift, value, out=np.ones_like(value), where=value > 0)[..., None]
        out = np.asarray(image).copy()
        out[active] = np.clip(np.rint(graded[active] * 255), 0, 255).astype(np.uint8)
        dest = args.out / src.name
        buffer = io.BytesIO()
        Image.fromarray(out).save(buffer, format='PNG', optimize=True, compress_level=9)
        encoded = zopfli.png.optimize(buffer.getvalue(), num_iterations=5, filter_strategies='01234mepb', lossy_transparent=False, lossy_8bit=False)
        if len(encoded) > baseline_bytes:
            stronger = zopfli.png.optimize(encoded, num_iterations=30, num_iterations_large=30,
                                           filter_strategies='me', lossy_transparent=False, lossy_8bit=False)
            encoded = min((encoded, stronger), key=len)
        if len(encoded) > baseline_bytes:
            raise ValueError(f'{tier}: output exceeds baseline byte budget')
        if not np.array_equal(np.asarray(Image.open(io.BytesIO(encoded)).convert('RGB')), out):
            raise ValueError(f'{tier}: compressor changed pixels')
        outputs[dest] = encoded
        report[tier] = {'beforeBytes': baseline_bytes, 'afterBytes': len(encoded), 'size': image.size,
                        'sourceSha256': hashlib.sha256(src.read_bytes()).hexdigest(),
                        'maskSha256': hashlib.sha256((args.baseline / (tier + '-mask.png')).read_bytes()).hexdigest()}
    for dest, encoded in outputs.items():
        dest.write_bytes(encoded)
    print(json.dumps({'saturation': args.saturation, 'gamma': args.gamma, 'tiers': report}, indent=2))


if __name__ == '__main__':
    main()
