"""Self-authored numeric/UV controls, no external art or network."""
from pathlib import Path
import json
import struct
import sys
import tempfile
sys.dont_write_bytecode = True
import bpy
import numpy as np
sys.path.insert(0, str(Path.cwd() / 'tools/npcm'))
from tintmask import (rgb_to_lab, lab_to_rgb, png_write, image_pixels, classify,
                      raster_geometry, analysis_weld, rules_for)
from albedo import delta_e_2000, paper_flood, concept_target, correct_pixels

# Published CIEDE2000 reference pairs; an independently known numeric oracle.
pairs = [([50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425),
         ([50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615),
         ([50, 2.8361, -74.0200], [50, 0, -82.7485], 3.4412),
         ([50, 0, 0], [50, -1, 2], 2.3669)]
for a, b, expected in pairs:
    assert abs(float(delta_e_2000(a, b)) - expected) < .0001
    assert abs(float(delta_e_2000(b, a)) - expected) < .0001
rgb = np.array([[0, 0, 0], [255, 255, 255], [227, 211, 180], [100, 150, 200]], dtype=np.uint8)
assert np.array_equal(lab_to_rgb(rgb_to_lab(rgb)), rgb)

verts, faces, uv_faces, skin_groups = [], [], [], []
def rect(x0, x1, z0, z1, uv, group=None):
    start = len(verts)
    verts.extend([(x0, -.02, z0), (x1, -.02, z0), (x1, -.02, z1), (x0, -.02, z1)])
    faces.extend([(start, start + 1, start + 2), (start, start + 2, start + 3)])
    u0, v0, u1, v1 = uv
    corners = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    uv_faces.extend([[corners[i] for i in [0, 1, 2]], [corners[i] for i in [0, 2, 3]]])
    if group:
        skin_groups.append((group, list(range(start, start + 4))))
rect(-.15, .15, .50, .80, [0, .5, .5, 1])
rect(-.15, .15, .10, .49, [0, 0, .5, .5])
rect(-.045, .045, .84, .935, [.5, .5, .75, 1], 'Head')
rect(.30, .35, .50, .60, [.75, .5, 1, 1], 'RightHand')
rect(-.35, -.30, .50, .60, [.75, .5, 1, 1], 'LeftHand')
rect(-.01, .01, .96, 1, [.5, 0, .6, .1])
rect(-.01, .01, 0, .04, [.6, 0, .7, .1])
mesh = bpy.data.meshes.new('synthetic-uv'); mesh.from_pydata(verts, [], faces); mesh.update()
layer = mesh.uv_layers.new(name='UVMap')
for face, values in zip(mesh.polygons, uv_faces):
    for index, value in zip(face.loop_indices, values):
        layer.data[index].uv = value
ob = bpy.data.objects.new('synthetic-body', mesh); bpy.context.scene.collection.objects.link(ob)
for name, indices in skin_groups:
    group = ob.vertex_groups.get(name) or ob.vertex_groups.new(name=name)
    group.add(indices, 1, 'REPLACE')
bpy.context.view_layer.update()
geometry = raster_geometry([ob], 128, 128)
pixels = np.zeros((128, 128, 4), dtype=np.uint8); pixels[:] = [30, 30, 30, 255]
pixels[:64, :64, :3] = [210, 193, 160]
pixels[64:, :64, :3] = [40, 50, 65]
pixels[:64, 64:, :3] = [175, 123, 100]
rules = {'skinLabRadius': 8, 'regions': [
    {'id': 'shirt', 'value': 1, 'heightBand': [.5, .8], 'front': True, 'seedHeightBand': [.60, .70], 'seedAbsX': [0, .13], 'labRadius': 10},
    {'id': 'trousers', 'value': 2, 'heightBand': [.10, .49], 'seedHeightBand': [.2, .4], 'seedAbsX': [0, .13], 'labRadius': 10}]}
labels, regions, skin = classify(pixels, geometry, rules)
assert labels[20, 20] == 1 and labels[100, 20] == 2  # UV/image Y is not inverted.
assert np.all(labels[:60, 68:124] == 0)  # Hands/face skin remains protected after dilation.
assert all(r['dilationPx'] == 2 and r['pixels'] >= r['corePixels'] for r in regions)
assert skin['seedPixels'] >= 16 and len(regions[0]['islands']) > 0
# Front-side classification is a geometric gate, independent of cloth colour.
back = {**geometry, 'fronts': np.zeros_like(geometry['fronts'])}
try:
    classify(pixels, back, rules)
    raise AssertionError('back faces must not provide front/skin seeds')
except ValueError as error:
    assert 'SEED' in str(error)
# Ordinary shared-edge weld keeps the full UV-corner multiset.
clean = ob.copy(); clean.data = ob.data.copy()
# The deliberately repeated hand geometry is retained as an exceptional UV face set.
analysis, weld_records = analysis_weld([clean])
assert sum(len(o.data.polygons) for o in analysis) == len(clean.data.polygons)
assert any(r.get('uvCornerMultisetUnchanged') for r in weld_records)

with tempfile.TemporaryDirectory(prefix='npcm-colour-') as temporary:
    out = Path(temporary)
    png_write(out / 'mask.png', labels)
    header = (out / 'mask.png').read_bytes()
    assert header[24:26] == bytes([8, 0])
    assert struct.unpack_from('>II', header, 16) == (128, 128)
    png_write(out / 'pixels.png', pixels)
    assert np.array_equal(image_pixels(out / 'pixels.png'), pixels)
    # Cream interior is close to paper: contour-aware border flood must retain it.
    concept = np.empty((160, 160, 4), dtype=np.uint8); concept[:] = [202, 185, 165, 255]
    concept[20:140, 30:130, :3] = [218, 202, 173]
    paper, lab = paper_flood(concept, [202, 185, 165])
    assert paper[0, 0] and not paper[80, 80]
    png_write(out / 'concept.png', concept)
    crop = {'size': [160, 160], 'panels': [{'name': '1_front', 'crop_box': [0, 0, 160, 160], 'bbox': [20, 10, 140, 150], 'canvas_rgb': [202, 185, 165]}]}
    target, target_record, _ = concept_target(out / 'concept.png', crop, {'heightBand': [.1, .9], 'conceptXBand': [.25, .75]}, '#E3D3B4', out)
    assert target_record['conceptPixels'] >= 2000
    too_small = {'heightBand': [.49, .51], 'conceptXBand': [.49, .51]}
    try:
        concept_target(out / 'concept.png', crop, too_small, '#E3D3B4', out)
        raise AssertionError('2000-pixel target gate must reject a tiny selection')
    except ValueError as error:
        assert 'TOO_FEW_CREAM' in str(error)
    corrected, record = correct_pixels(pixels, labels, 1, target)
    assert record['dE2000After'] <= 3 and record['dE2000Before'] > record['dE2000After']
    assert np.array_equal(corrected[labels != 1], pixels[labels != 1])
    assert np.array_equal(corrected[:, :, 3], pixels[:, :, 3])
    assert .8 <= record['luminanceScale'] <= 1.25
    _, dark = correct_pixels(pixels, labels, 1, np.array([20, 3, 12])); assert dark['luminanceScale'] == .8
    _, light = correct_pixels(pixels, labels, 2, np.array([95, 3, 12])); assert light['luminanceScale'] == 1.25
print('NPCM_OFFLINE_CONTROLS ' + json.dumps({'deltaEReferences': len(pairs), 'uvOrigin': 'PASS', 'skin': 'PASS', 'dilation': 'PASS', 'weld': 'PASS', 'R8': 'PASS', 'rawImageChannels': 'PASS', 'paperFlood': 'PASS', 'minimumConceptPixels': 'PASS', 'protectedTexels': 'PASS', 'luminanceClamps': 'PASS'}))
