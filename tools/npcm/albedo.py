"""Offline cream correction and CPU evidence. Never exports a rigged GLB.

Only writes a lossless replacement base PNG, R8 mask, metrics and text-free
Cycles CPU sheets. albedo.mjs performs the image-only splice afterward.
"""
from pathlib import Path
import argparse
from collections import deque
import json
import math
import sys

sys.dont_write_bytecode = True
import bpy
import numpy as np
from mathutils import Vector
sys.path.insert(0, str(Path(__file__).resolve().parent))
from tintmask import (dump, sha, png_write, image_pixels, rgb_to_lab, lab_to_rgb,
                      rules_for, make_mask, dilate)


def delta_e_2000(a, b):
    """CIEDE2000, D65 Lab, kL=kC=kH=1 (including hue wrap/zero chroma)."""
    a, b = np.asarray(a, dtype=float), np.asarray(b, dtype=float)
    l1, a1, b1 = np.moveaxis(a, -1, 0); l2, a2, b2 = np.moveaxis(b, -1, 0)
    c1, c2 = np.hypot(a1, b1), np.hypot(a2, b2)
    cbar = (c1 + c2) / 2
    g = .5 * (1 - np.sqrt(cbar ** 7 / (cbar ** 7 + 25 ** 7)))
    ap1, ap2 = (1 + g) * a1, (1 + g) * a2
    cp1, cp2 = np.hypot(ap1, b1), np.hypot(ap2, b2)
    hp1, hp2 = np.mod(np.degrees(np.arctan2(b1, ap1)), 360), np.mod(np.degrees(np.arctan2(b2, ap2)), 360)
    dl, dc = l2 - l1, cp2 - cp1
    dh = hp2 - hp1
    dh = np.where(cp1 * cp2 == 0, 0, np.where(dh > 180, dh - 360, np.where(dh < -180, dh + 360, dh)))
    dH = 2 * np.sqrt(cp1 * cp2) * np.sin(np.radians(dh / 2))
    lb, cb = (l1 + l2) / 2, (cp1 + cp2) / 2
    hb = np.where(cp1 * cp2 == 0, hp1 + hp2,
                  np.where(abs(hp1 - hp2) <= 180, (hp1 + hp2) / 2,
                           np.where(hp1 + hp2 < 360, (hp1 + hp2 + 360) / 2, (hp1 + hp2 - 360) / 2)))
    t = 1 - .17 * np.cos(np.radians(hb - 30)) + .24 * np.cos(np.radians(2 * hb)) + .32 * np.cos(np.radians(3 * hb + 6)) - .20 * np.cos(np.radians(4 * hb - 63))
    sl = 1 + .015 * (lb - 50) ** 2 / np.sqrt(20 + (lb - 50) ** 2)
    sc, sh = 1 + .045 * cb, 1 + .015 * cb * t
    rt = -2 * np.sqrt(cb ** 7 / (cb ** 7 + 25 ** 7)) * np.sin(np.radians(60 * np.exp(-((hb - 275) / 25) ** 2)))
    return np.sqrt(np.maximum(0, (dl / sl) ** 2 + (dc / sc) ** 2 + (dH / sh) ** 2 + rt * (dc / sc) * (dH / sh)))


def paper_flood(panel, canvas_rgb, threshold=8):
    """Four-connected paper component(s), seeded at every panel-border pixel."""
    lab = rgb_to_lab(panel[:, :, :3])
    canvas = rgb_to_lab(np.asarray(canvas_rgb))
    # Paper and linen may share a Lab range. A contour barrier prevents the
    # border component from flowing through the garment merely for that reason.
    edges = np.zeros(lab.shape[:2], dtype=bool)
    vertical = np.linalg.norm(lab[1:] - lab[:-1], axis=2) > 1.8
    horizontal = np.linalg.norm(lab[:, 1:] - lab[:, :-1], axis=2) > 1.8
    edges[1:] |= vertical; edges[:-1] |= vertical
    edges[:, 1:] |= horizontal; edges[:, :-1] |= horizontal
    candidate = (np.linalg.norm(lab - canvas, axis=2) <= threshold) & ~dilate(edges, 1)
    h, w = candidate.shape
    paper = np.zeros((h, w), dtype=bool)
    queue = deque()
    for x in range(w):
        for y in (0, h - 1):
            if candidate[y, x] and not paper[y, x]:
                paper[y, x] = True; queue.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if candidate[y, x] and not paper[y, x]:
                paper[y, x] = True; queue.append((y, x))
    while queue:
        y, x = queue.popleft()
        for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= yy < h and 0 <= xx < w and candidate[yy, xx] and not paper[yy, xx]:
                paper[yy, xx] = True; queue.append((yy, xx))
    return paper, lab


def concept_target(concept, crop, rule, token_hex, out):
    pixels = image_pixels(concept)
    panel_info = next((p for p in crop['panels'] if p['name'] == '1_front'), None)
    if not panel_info or list(pixels.shape[1::-1]) != crop['size']:
        raise ValueError('NPCM_CONCEPT_CROP')
    left, top, right, bottom = panel_info['crop_box']
    if not (0 <= left < right <= pixels.shape[1] and 0 <= top < bottom <= pixels.shape[0]):
        raise ValueError('NPCM_CONCEPT_CROP_BOUNDS')
    panel = pixels[top:bottom, left:right]
    paper, lab = paper_flood(panel, panel_info['canvas_rgb'])
    token_rgb = np.array([int(token_hex[i:i + 2], 16) for i in (1, 3, 5)])
    token_lab = rgb_to_lab(token_rgb)
    bbox = panel_info['bbox']; low, high = rule.get('conceptBand', rule['heightBand'])
    yn = (bbox[3] - (np.arange(top, bottom) + .5)) / (bbox[3] - bbox[1])
    band = ((yn >= low) & (yn <= high))[:, None]
    xlow, xhigh = rule.get('conceptXBand', [0, 1])
    xn = ((np.arange(left, right) + .5) - bbox[0]) / (bbox[2] - bbox[0])
    region_width = ((xn >= xlow) & (xn <= xhigh))[None, :]
    selection = band & region_width & ~paper & (np.linalg.norm(lab - token_lab, axis=2) <= 14)
    count = int(selection.sum())
    png_write(out / 'concept_paper.png', paper.astype(np.uint8) * 255)
    png_write(out / 'concept_selection.png', selection.astype(np.uint8) * 255)
    if count < 2000:
        raise ValueError('NPCM_CONCEPT_TOO_FEW_CREAM_PIXELS: %d < 2000' % count)
    return np.median(lab[selection], axis=0), dict(conceptPixels=count, paperPixels=int(paper.sum()),
               paperFloodDeltaE76=8, paperContourDeltaE76=1.8, paperContourDilationPx=1, tokenSelectionDeltaE76=14, conceptBand=[low, high], conceptXBand=[xlow, xhigh], panelCrop=panel_info['crop_box']), panel


def correct_pixels(pixels, labels, value, target):
    mask = labels == value
    if int(mask.sum()) < 16:
        raise ValueError('NPCM_ALBEDO_MASK_TOO_SMALL')
    labs = rgb_to_lab(pixels[:, :, :3][mask])
    source = np.median(labs, axis=0)
    scale = float(np.clip(target[0] / max(source[0], 1e-8), .8, 1.25))
    corrected = labs.copy(); corrected[:, 0] *= scale; corrected[:, 1:] += target[1:] - source[1:]
    result = pixels.copy(); result[:, :, :3][mask] = lab_to_rgb(corrected)
    actual = np.median(rgb_to_lab(result[:, :, :3][mask]), axis=0)
    if not np.array_equal(result[~mask], pixels[~mask]):
        raise ValueError('NPCM_ALBEDO_PROTECTED_TEXEL_CHANGED')
    return result, dict(maskPixels=int(mask.sum()), targetLab=target.tolist(), sourceLab=source.tolist(), correctedLab=actual.tolist(),
                        luminanceScale=scale, luminanceScaleClamps=[.8, 1.25],
                        dE2000Before=float(delta_e_2000(source, target)), dE2000After=float(delta_e_2000(actual, target)),
                        protectedTexelsIdentical=True)


def render_setup(objects):
    scene = bpy.context.scene
    for ob in bpy.data.objects:
        if ob.type == 'MESH' and ob not in objects:
            ob.hide_render = True
    for ob in list(bpy.data.objects):
        if ob.type in ['CAMERA', 'LIGHT']:
            bpy.data.objects.remove(ob, do_unlink=True)
    meshes = [ob for ob in objects if ob.type == 'MESH']
    positions = np.concatenate([np.array([ob.matrix_world @ v.co for v in ob.data.vertices]) for ob in meshes])
    low, high = positions.min(axis=0), positions.max(axis=0); center = (low + high) / 2
    scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 8
    scene.cycles.use_denoising = False; scene.cycles.use_adaptive_sampling = False; scene.cycles.seed = 535
    scene.render.threads_mode = 'FIXED'; scene.render.threads = 8
    scene.render.resolution_x = 384; scene.render.resolution_y = 640; scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGB'; scene.render.image_settings.color_depth = '8'
    scene.view_settings.view_transform = 'Standard'; scene.view_settings.look = 'None'; scene.view_settings.exposure = 0; scene.view_settings.gamma = 1
    scene.world = bpy.data.worlds.new('npcm-plain'); scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.60, .58, .55, 1)
    scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = .65
    camera = bpy.data.objects.new('npcm-camera', bpy.data.cameras.new('npcm-camera')); scene.collection.objects.link(camera)
    camera.data.type = 'ORTHO'; camera.data.ortho_scale = (high[2] - low[2]) * 1.14
    camera.location = Vector(center) + Vector((0, -5, 0)); camera.rotation_euler = (Vector(center) - camera.location).to_track_quat('-Z', 'Y').to_euler(); scene.camera = camera
    for i, (offset, energy, size) in enumerate([((-3, -4, 4), 260, 4), ((3, -2, 3), 170, 3)]):
        light = bpy.data.objects.new('npcm-light-%d' % i, bpy.data.lights.new('npcm-light-%d' % i, 'AREA')); scene.collection.objects.link(light)
        light.location = Vector(center) + Vector(offset); light.data.energy = energy; light.data.shape = 'DISK'; light.data.size = size
        light.rotation_euler = (Vector(center) - light.location).to_track_quat('-Z', 'Y').to_euler()
    nodes = []
    for ob in meshes:
        for material in ob.data.materials:
            if not material or not material.use_nodes:
                continue
            for node in material.node_tree.nodes:
                if node.type == 'BSDF_PRINCIPLED' and node.inputs['Base Color'].is_linked:
                    image_node = node.inputs['Base Color'].links[0].from_node
                    if image_node.type != 'TEX_IMAGE':
                        raise ValueError('NPCM_ALBEDO_RENDER_BASE_LINK')
                    nodes.append(image_node)
    if not nodes:
        raise ValueError('NPCM_ALBEDO_RENDER_BASE_MISSING')
    return scene, nodes


def resize_fit(pixels, width, height, background=(208, 204, 196)):
    source = pixels[:, :, :3]
    scale = min(width / source.shape[1], height / source.shape[0]); w, h = max(1, round(source.shape[1] * scale)), max(1, round(source.shape[0] * scale))
    xs = np.clip(np.rint((np.arange(w) + .5) / scale - .5).astype(int), 0, source.shape[1] - 1)
    ys = np.clip(np.rint((np.arange(h) + .5) / scale - .5).astype(int), 0, source.shape[0] - 1)
    result = np.empty((height, width, 3), dtype=np.uint8); result[:] = background
    x, y = (width - w) // 2, (height - h) // 2; result[y:y + h, x:x + w] = source[ys[:, None], xs[None, :]]
    return result


def save_jpeg(path, pixels, scene):
    h, w = pixels.shape[:2]
    rgb = pixels.astype(np.float32) / 255
    linear = np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4)
    rgba = np.ones((h, w, 4), dtype=np.float32); rgba[:, :, :3] = linear
    image = bpy.data.images.new('npcm-sheet', width=w, height=h, alpha=False, float_buffer=True)
    image.colorspace_settings.name = 'Linear Rec.709'; image.pixels.foreach_set(rgba[::-1].ravel())
    scene.render.image_settings.file_format = 'JPEG'; scene.render.image_settings.color_mode = 'RGB'; scene.render.image_settings.quality = 88
    image.save_render(str(path), scene=scene); bpy.data.images.remove(image)
    if path.stat().st_size > 2000000:
        raise ValueError('NPCM_ALBEDO_SHEET_TOO_LARGE')


def evidence_sheet(objects, original, corrected, labels, panel, out, body_id):
    scene, nodes = render_setup(objects); render_dir = out / 'renders'; render_dir.mkdir(exist_ok=True)
    originals = [node.image for node in nodes]
    renders = []
    for name, file in [('before', None), ('after', out / 'base_corrected.png'), ('mask_overlay', out / 'mask_overlay.png')]:
        if name == 'mask_overlay':
            overlay = original.copy(); mask = labels > 0
            overlay[:, :, :3][mask] = np.rint(overlay[:, :, :3][mask] * .40 + np.array([64, 225, 110]) * .60).astype(np.uint8)
            png_write(file, overlay)
        if file:
            image = bpy.data.images.load(str(file.resolve()), check_existing=False); image.colorspace_settings.name = 'sRGB'
            for node in nodes:
                node.image = image
        else:
            for node, image in zip(nodes, originals):
                node.image = image
        scene.render.image_settings.file_format = 'PNG'; scene.render.filepath = str(render_dir / (name + '.png'))
        bpy.ops.render.render(write_still=True)
        renders.append(image_pixels(scene.render.filepath))
    for node, image in zip(nodes, originals):
        node.image = image
    sheet = np.concatenate([resize_fit(p, 384, 640) for p in [panel] + renders], axis=1)
    sheets = out.parent.parent / 'sheets'; sheets.mkdir(exist_ok=True); path = sheets / ('cream_' + body_id + '.jpg')
    save_jpeg(path, sheet, scene)
    return dict(sheet=str(path), sheetSha256=sha(path), sheetBytes=path.stat().st_size, renderEngine='Cycles', renderDevice='CPU', renderSamples=8,
                sheetPanels=['concept front', 'before', 'after', 'mask overlay'], visualApproval=False)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--rigged', required=True); parser.add_argument('--concept', required=True); parser.add_argument('--crop', required=True)
    parser.add_argument('--id', required=True, choices=['tour_hong', 'tour_nu']); parser.add_argument('--out', required=True)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    out = Path(args.out); out.mkdir(parents=True, exist_ok=True)
    document = json.loads((Path(__file__).resolve().parents[2] / 'content/v2/npcm/variants.json').read_text())
    rules = rules_for(document, args.id); rule = rules['regions'][0]
    objects, pixels, labels, mask_record = make_mask(args.rigged, rules, args.id, out)
    target, concept_record, panel = concept_target(args.concept, json.loads(Path(args.crop).read_text()), rule, '#E3D3B4', out)
    corrected, metrics = correct_pixels(pixels, labels, rule['value'], target)
    png_write(out / 'base_corrected.png', corrected)
    record = dict(schema='npcm-albedo-correction/1', id=args.id, region=rule['id'], inputSha256=sha(args.rigged),
                  maskSha256=mask_record['maskSha256'], conceptSha256=sha(args.concept), cropSha256=sha(args.crop),
                  correctedPngSha256=sha(out / 'base_corrected.png'), tokenHex='#E3D3B4',
                  method='UV-island/3D-band seeded Lab minus skin + 2px; border-flood paper removal; concept dE76<=14; masked ab shift and L median ratio clamped .8..1.25; lossless PNG; image-only GLB splice',
                  **concept_record, **metrics)
    dump(out / 'record.json', record)
    print('NPCM_ALBEDO_METRICS', json.dumps(record), flush=True)
    if metrics['dE2000After'] > 3:
        raise ValueError('NPCM_ALBEDO_DELTA_E_AFTER: %.6f > 3' % metrics['dE2000After'])
    record.update(evidence_sheet(objects, pixels, corrected, labels, panel, out, args.id))
    dump(out / 'record.json', record)
    print('NPCM_ALBEDO_COMPLETE', json.dumps(record), flush=True)


if __name__ == '__main__':
    main()
