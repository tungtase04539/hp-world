"""CPU-only crops of the chosen sheets. Run with Blender's bundled numpy.

The paper flood fill measures the head centre only. Its mask is never applied
to an output: every output pixel is a box-filtered original sRGB sample.
"""
import argparse
from collections import deque
import json
from pathlib import Path
import sys

import bpy
import numpy as np

PAPER_DE76 = 12.0


def load_rgb(path):
    image = bpy.data.images.load(str(path), check_existing=False)
    try:
        # Access encoded source samples, without the scene's display transform.
        image.colorspace_settings.name = 'Non-Color'
        width, height = image.size
        pixels = np.empty(width * height * 4, dtype=np.float32)
        image.pixels.foreach_get(pixels)
        rgba = pixels.reshape(height, width, 4)[::-1]
        if not np.all(rgba[:, :, 3] == 1):
            raise ValueError('source must be opaque: ' + str(path))
        return np.rint(rgba[:, :, :3] * 255).clip(0, 255).astype(np.uint8)
    finally:
        bpy.data.images.remove(image)


def lab(rgb):
    srgb = np.asarray(rgb, dtype=np.float64) / 255
    linear = np.where(srgb <= .04045, srgb / 12.92, ((srgb + .055) / 1.055) ** 2.4)
    xyz = linear @ np.array([[.4124564, .3575761, .1804375],
                             [.2126729, .7151522, .0721750],
                             [.0193339, .1191920, .9503041]]).T
    xyz /= np.array([.95047, 1, 1.08883])
    f = np.where(xyz > (6 / 29) ** 3, np.cbrt(xyz), xyz / (3 * (6 / 29) ** 2) + 4 / 29)
    return np.stack((116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]),
                     200 * (f[..., 1] - f[..., 2])), axis=-1)


def figure_pixels(rgb, paper_rgb):
    """Complement of 4-connected low-dE paper reached from the panel border.

    Enclosed light skin and cream garments remain figure, even when their
    colour resembles the paper. No global colour threshold is a figure mask.
    """
    paper = np.linalg.norm(lab(rgb) - lab(paper_rgb), axis=2) <= PAPER_DE76
    height, width = paper.shape
    outside = np.zeros_like(paper)
    queue = deque()

    def visit(y, x):
        if paper[y, x] and not outside[y, x]:
            outside[y, x] = True
            queue.append((y, x))

    for x in range(width):
        visit(0, x)
        visit(height - 1, x)
    for y in range(height):
        visit(y, 0)
        visit(y, width - 1)
    while queue:
        y, x = queue.popleft()
        if y:
            visit(y - 1, x)
        if y + 1 < height:
            visit(y + 1, x)
        if x:
            visit(y, x - 1)
        if x + 1 < width:
            visit(y, x + 1)
    return ~outside


def portrait_box(rgb, crop):
    front = next(p for p in crop['panels'] if p['name'] == '1_front')
    bx0, by0, bx1, by1 = front['bbox']
    cx0, cy0, cx1, cy1 = front['crop_box']
    height, width = rgb.shape[:2]
    if (crop['size'] != [width, height] or
            not all(isinstance(n, int) for n in front['bbox'] + front['crop_box']) or
            not (0 <= cx0 <= bx0 < bx1 <= cx1 <= width and
                 0 <= cy0 <= by0 < by1 <= cy1 <= height)):
        raise ValueError('invalid front bbox/crop_box')
    h = by1 - by0
    # The older guide/captain schema has only the top-level paper colour.
    paper_rgb = front.get('canvas_rgb', crop.get('bg_rgb'))
    if paper_rgb is None or len(paper_rgb) != 3:
        raise ValueError('missing front canvas_rgb / bg_rgb')
    figure = figure_pixels(rgb[cy0:cy1, cx0:cx1], paper_rgb)
    rows = np.arange(cy0, cy1)
    head_rows = (rows >= by0 + .02 * h) & (rows <= by0 + .10 * h)
    xs = np.nonzero(figure[head_rows])[1] + cx0
    if not xs.size:
        raise ValueError('no figure samples in the head band')
    centre = float(np.median(xs))
    side = round(.30 * h)
    # Move the whole prescribed square; never truncate or shrink it.
    if side < .26 * h or side > min(cx1 - cx0, cy1 - cy0):
        raise ValueError('prescribed portrait square cannot fit the front crop_box')
    left = min(max(round(centre - side / 2), cx0), cx1 - side)
    top = min(max(by0 - round(.03 * h), cy0), cy1 - side)
    return dict(box=[left, top, left + side, top + side], h=h, centre=centre,
                headRows=[int(rows[head_rows][0]), int(rows[head_rows][-1])],
                headSamples=int(xs.size), crop_box=front['crop_box'],
                paper_rgb=paper_rgb, paperDE76=PAPER_DE76)


def box_resample(rgb, size):
    """Exact separable pixel-area box filter, in the source's sRGB encoding."""
    side = rgb.shape[0]
    if rgb.shape != (side, side, 3):
        raise ValueError('resampling requires a square RGB source')
    edges = np.linspace(0, side, size + 1)
    pixels = np.arange(side)
    weights = np.maximum(0, np.minimum(edges[1:, None], pixels + 1) -
                         np.maximum(edges[:-1, None], pixels)) / (side / size)
    vertical = np.einsum('ij,jkc->ikc', weights, rgb.astype(np.float64), optimize=True)
    result = np.einsum('ikc,jk->ijc', vertical, weights, optimize=True)
    return np.rint(result).clip(0, 255).astype(np.uint8)


def save_rgb(path, rgb, quality=80):
    height, width = rgb.shape[:2]
    image = bpy.data.images.new(path.stem, width=width, height=height, alpha=False, float_buffer=False)
    try:
        # A byte buffer plus Image.save preserves encoded sRGB samples. Do not
        # use save_render, which would apply the scene's colour/view transform.
        image.colorspace_settings.name = 'sRGB'
        rgba = np.ones((height, width, 4), dtype=np.float32)
        rgba[:, :, :3] = rgb[::-1].astype(np.float32) / 255
        image.pixels.foreach_set(rgba.ravel())
        image.file_format = 'JPEG' if path.suffix.lower() in ('.jpg', '.jpeg') else 'WEBP'
        image.filepath_raw = str(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        image.save(quality=quality)
    finally:
        bpy.data.images.remove(image)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--request', type=Path)
    parser.add_argument('--out', type=Path)
    parser.add_argument('--record', type=Path)
    parser.add_argument('--sheet', type=Path)
    parser.add_argument('--portraits', type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    if 'WEBP' not in bpy.types.ImageFormatSettings.bl_rna.properties['file_format'].enum_items.keys():
        raise ValueError('Blender lacks WEBP write support')
    if args.sheet:
        # Four columns, three rows, original decoded 256 crops, no added marks.
        if not args.request or not args.portraits:
            parser.error('--sheet requires --request and --portraits')
        request = json.loads(args.request.read_text())
        if len(request) != 12:
            raise ValueError('sheet requires twelve crops')
        grid = np.empty((3 * 256, 4 * 256, 3), dtype=np.uint8)
        for index, row in enumerate(request):
            rgb = load_rgb(args.portraits / (row['id'] + '_256.webp'))
            if rgb.shape != (256, 256, 3):
                raise ValueError('invalid sheet crop size')
            y, x = divmod(index, 4)
            grid[y * 256:(y + 1) * 256, x * 256:(x + 1) * 256] = rgb
        save_rgb(args.sheet, grid, quality=90)
        print('NPCM_PORTRAITS_SHEET', args.sheet, flush=True)
        return
    if not args.request or not args.out or not args.record:
        parser.error('crop build requires --request, --out and --record')
    request = json.loads(args.request.read_text())
    records = []
    for row in request:
        rgb = load_rgb(Path(row['sheet']))
        crop = json.loads(Path(row['crop']).read_text())
        record = dict(id=row['id'], **portrait_box(rgb, crop))
        left, top, right, bottom = record['box']
        original = rgb[top:bottom, left:right]
        record['bytes'] = {}
        for size in (128, 256):
            path = args.out / (row['id'] + '_' + str(size) + '.webp')
            save_rgb(path, box_resample(original, size))
            record['bytes'][str(size)] = path.stat().st_size
        records.append(record)
        print('NPCM_PORTRAIT', json.dumps(record, sort_keys=True), flush=True)
    args.record.write_text(json.dumps(records, indent=2, sort_keys=True) + '\n')


if __name__ == '__main__':
    main()
