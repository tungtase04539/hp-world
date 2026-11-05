"""Lossless image identity checks against a separately captured noise floor.

SSIM uses luminance, an 11-pixel Gaussian window (sigma 1.5), population
covariance and the usual C1/C2 constants. MAD measures all RGB channels.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw


def blur(value):
    weights = np.exp(-np.arange(-5, 6, dtype=np.float32) ** 2 / (2 * 1.5 ** 2))
    weights /= weights.sum()
    result = value
    for axis in (0, 1):
        pad = [(0, 0)] * result.ndim
        pad[axis] = (5, 5)
        padded = np.pad(result, pad, mode='reflect')
        target = np.zeros_like(result)
        for offset, weight in enumerate(weights):
            slices = [slice(None)] * result.ndim
            slices[axis] = slice(offset, offset + result.shape[axis])
            target += weight * padded[tuple(slices)]
        result = target
    return result


def compare(left, right):
    if left.shape != right.shape:
        raise ValueError(f'Image shapes differ: {left.shape} / {right.shape}')
    delta = np.abs(left - right)
    a = left @ np.array([.2126, .7152, .0722], dtype=np.float32)
    b = right @ np.array([.2126, .7152, .0722], dtype=np.float32)
    ma, mb = blur(a), blur(b)
    va, vb = np.maximum(0, blur(a * a) - ma * ma), np.maximum(0, blur(b * b) - mb * mb)
    cov = blur(a * b) - ma * mb
    score = ((2 * ma * mb + .01 ** 2) * (2 * cov + .03 ** 2)
             / ((ma * ma + mb * mb + .01 ** 2) * (va + vb + .03 ** 2)))
    return {'ssim': float(np.mean(score[5:-5, 5:-5], dtype=np.float64)),
            'mad': float(np.mean(delta, dtype=np.float64)),
            'differentPixels': int(np.count_nonzero(np.max(delta, axis=2))),
            'maxDifference': float(delta.max())}


def image_array(file):
    return np.asarray(Image.open(file).convert('RGB'), dtype=np.float32) / 255


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--base-a', required=True, type=Path)
    parser.add_argument('--base-b', required=True, type=Path)
    parser.add_argument('--fix', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    options = parser.parse_args()
    options.out.mkdir(parents=True, exist_ok=True)
    rows = []
    for file in sorted(options.base_a.glob('v*.png')):
        a, b, f = [image_array(root / file.name) for root in (options.base_a, options.base_b, options.fix)]
        floor, fix_a, fix_b = compare(a, b), compare(a, f), compare(b, f)
        row = {'view': file.stem, 'baseBase': floor, 'fixBaseA': fix_a, 'fixBaseB': fix_b,
               'ssimThreshold': floor['ssim'] - .001, 'madThreshold': floor['mad'] + .1 / 255}
        row['pass'] = all(c['ssim'] >= row['ssimThreshold'] and c['mad'] <= row['madThreshold'] for c in (fix_a, fix_b))
        rows.append(row)
        # Full-size pairs and an RGB difference heatmap retain static detail.
        width, height = a.shape[1], a.shape[0]
        pair = Image.new('RGB', (width * 2, height + 24), '#eef0eb')
        pair.paste(Image.fromarray(np.rint(a * 255).astype('uint8')), (0, 24))
        pair.paste(Image.fromarray(np.rint(f * 255).astype('uint8')), (width, 24))
        draw = ImageDraw.Draw(pair)
        draw.text((8, 5), 'BASE ' + file.stem, fill='#202820')
        draw.text((width + 8, 5), 'FIX ' + file.stem, fill='#202820')
        pair.save(options.out / (file.stem + '-pair.png'), optimize=True)
        diff = np.max(np.abs(a - f), axis=2)
        heat = np.zeros_like(a)
        heat[..., 0] = np.clip(diff * 8, 0, 1)
        heat[..., 1] = np.clip(diff * 3 - .2, 0, 1)
        Image.fromarray(np.rint(heat * 255).astype('uint8')).save(options.out / (file.stem + '-diff.png'), optimize=True)
        print(file.stem, json.dumps(row))
    (options.out / 'identity.json').write_text(json.dumps({'method': __doc__, 'views': rows}, indent=2), encoding='utf8')
    if not rows or not all(row['pass'] for row in rows):
        raise SystemExit(1)


if __name__ == '__main__':
    main()
