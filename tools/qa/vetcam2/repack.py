"""Blender UV transfer. Original GLB rig/attributes are reattached by finish.mjs.

CPU Cycles emission bake transfers every original texture channel independently.
No chart rotation: tangent-space normal components remain in the original frame.
"""
import bpy
import json
import sys
from pathlib import Path
import numpy as np

args = sys.argv[sys.argv.index('--') + 1:]
directory = Path(args[0]).resolve()
manifest = json.loads((directory / 'input.json').read_text())
size = 2048
margin_px = int(args[1]) if len(args) > 1 else 32
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 1
scene.render.threads_mode = 'FIXED'
scene.render.threads = 4
scene.render.bake.margin = 16
scene.render.bake.margin_type = 'EXTEND'
scene.render.bake.use_clear = True
scene.view_settings.view_transform = 'Standard'
audit = {'blender': bpy.app.version_string, 'size': size,
         'marginPx': margin_px, 'dilatePx': 16, 'rotate': False, 'primitives': []}
for pi, primitive in enumerate(manifest['primitives']):
    pos = np.fromfile(directory / primitive['POSITION'], dtype='<f4').reshape(-1, 3)
    uv = np.fromfile(directory / primitive['TEXCOORD_0'], dtype='<f4').reshape(-1, 2)
    indices = np.fromfile(directory / primitive['indices'], dtype='<u4').reshape(-1, 3)
    # glTF duplicates vertices at hard-normal/skin splits, including INSIDE a UV
    # island. Weld only the disposable bake proxy by equal position + original
    # UV, or Blender would pack those normal fans as thousands of tiny charts.
    keys = np.round(np.concatenate([pos, uv], axis=1), 6)
    _, unique, inverse = np.unique(keys, axis=0, return_index=True, return_inverse=True)
    bake_indices = inverse[indices]
    mesh = bpy.data.meshes.new(f'p{pi}')
    mesh.from_pydata(pos[unique].tolist(), [], bake_indices.tolist())
    mesh.update()
    obj = bpy.data.objects.new(f'p{pi}', mesh)
    scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    source = mesh.uv_layers.new(name='OriginalUV')
    target = mesh.uv_layers.new(name='RepackedUV')
    # glTF V grows down from the top; Blender UV/image coordinates grow up.
    bake_uv = uv.copy()
    bake_uv[:, 1] = 1 - bake_uv[:, 1]
    for layer in [source, target]:
        layer.data.foreach_set('uv', bake_uv[indices.ravel()].ravel())
    normals = np.fromfile(directory / primitive['NORMAL'], dtype='<f4').reshape(-1, 3)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    mesh.normals_split_custom_set(normals[indices.ravel()].tolist())
    mesh.uv_layers.active = target
    target.active_render = True
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=False, scale='--fit' in args, margin_method='FRACTION',
                           margin=margin_px / size, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')
    # Edit-mode round trips invalidate RNA layer handles in Blender 5.2.
    source = mesh.uv_layers['OriginalUV']
    target = mesh.uv_layers['RepackedUV']
    packed = np.empty(len(mesh.loops) * 2, dtype=np.float32)
    target.data.foreach_get('uv', packed)
    packed = packed.reshape(-1, 2)
    gltf_uv = packed.copy()
    gltf_uv[:, 1] = 1 - gltf_uv[:, 1]
    gltf_uv.astype('<f4').tofile(directory / f'p{pi}-corneruv.bin')
    mesh.calc_tangents(uvmap=target.name)
    tangents = np.array([list(loop.tangent) + [loop.bitangent_sign] for loop in mesh.loops], dtype='<f4')
    tangents.tofile(directory / f'p{pi}-cornertangent.bin')
    vertex_uv = np.full_like(uv, np.nan)
    splits = 0
    for vi, value in zip(indices.ravel(), gltf_uv):
        if not np.isnan(vertex_uv[vi]).any() and not np.allclose(vertex_uv[vi], value, atol=1e-7):
            splits += 1
        vertex_uv[vi] = value
    vertex_uv[np.isnan(vertex_uv)] = uv[np.isnan(vertex_uv)]
    vertex_uv.astype('<f4').tofile(directory / f'p{pi}-newuv.bin')
    before = np.linalg.norm(uv[indices[:, 1]] - uv[indices[:, 0]], axis=1)
    after = np.linalg.norm(vertex_uv[indices[:, 1]] - vertex_uv[indices[:, 0]], axis=1)
    ratio = after[before > 1e-6] / before[before > 1e-6]
    stats = {'primitive': pi, 'vertices': len(pos), 'triangles': len(indices),
             'minUV': vertex_uv.min(axis=0).tolist(), 'maxUV': vertex_uv.max(axis=0).tolist(),
             'densityScaleMedian': float(np.median(ratio)), 'densityScaleMin': float(ratio.min()),
             'densityScaleMax': float(ratio.max())}
    stats['cornersWithNewSeam'] = splits
    audit['primitives'].append(stats)
    (directory / 'blender.json').write_text(json.dumps(audit, indent=2) + '\n')
    print('VETCAM2_PACK', json.dumps(stats), flush=True)
    if '--pack-only' in args:
        obj.select_set(False)
        continue
    if vertex_uv.min() < -1e-6 or vertex_uv.max() > 1 + 1e-6:
        raise ValueError('Requested margin/chart count does not fit a single UV tile')
    material = bpy.data.materials.new(f'transfer{pi}')
    material.use_nodes = True
    mesh.materials.append(material)
    nodes, links = material.node_tree.nodes, material.node_tree.links
    nodes.clear()
    output = nodes.new('ShaderNodeOutputMaterial')
    emission = nodes.new('ShaderNodeEmission')
    image_node = nodes.new('ShaderNodeTexImage')
    image_node.interpolation = 'Linear'
    image_node.extension = 'EXTEND'
    uv_node = nodes.new('ShaderNodeUVMap')
    uv_node.uv_map = source.name
    links.new(uv_node.outputs['UV'], image_node.inputs['Vector'])
    links.new(image_node.outputs['Color'], emission.inputs['Color'])
    links.new(emission.outputs['Emission'], output.inputs['Surface'])
    destination = nodes.new('ShaderNodeTexImage')
    nodes.active = destination
    mat = manifest['materials'][primitive['material']]
    maps = [('baseColor', mat.get('pbrMetallicRoughness', {}).get('baseColorTexture')),
            ('normal', mat.get('normalTexture')),
            ('orm', mat.get('pbrMetallicRoughness', {}).get('metallicRoughnessTexture')),
            ('occlusion', mat.get('occlusionTexture')), ('emissive', mat.get('emissiveTexture'))]
    # Image indices are supplied explicitly so shared ORM/occlusion is baked once.
    for channel, info in maps:
        if info is None:
            continue
        image_index = manifest['textureSources'][info['index']]
        donor = bpy.data.images.load(str(directory / manifest['images'][image_index]['file']), check_existing=True)
        donor.colorspace_settings.name = 'sRGB' if channel in ['baseColor', 'emissive'] else 'Non-Color'
        image_node.image = donor
        baked = bpy.data.images.new(f'p{pi}-{channel}', width=size, height=size, alpha=False)
        baked.colorspace_settings.name = donor.colorspace_settings.name
        destination.image = baked
        nodes.active = destination
        bpy.ops.object.bake(type='EMIT')
        baked.filepath_raw = str(directory / f'p{pi}-{channel}.png')
        baked.file_format = 'PNG'
        baked.save()
        print('VETCAM2_BAKE', pi, channel, image_index, flush=True)
    mesh.uv_layers.remove(source)
    obj.select_set(False)
bpy.ops.export_scene.gltf(filepath=str(directory / 'blender-transfer.glb'), export_format='GLB',
                          export_animations=False, export_yup=True)
(directory / 'blender.json').write_text(json.dumps(audit, indent=2) + '\n')
