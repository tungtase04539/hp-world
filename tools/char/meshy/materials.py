"""Blender helper: relink original PNG maps only for explicitly verified matching UVs.

Caller must establish that maps come from this exact model task / unchanged UVs.
Converting an embedded JPEG to PNG does not restore discarded source detail.
"""
from pathlib import Path
import bpy

def relink_source_png(source_dir, materials=None):
    source_dir = Path(source_dir)
    maps = {}
    for kind in ('base_color','normal','roughness','metallic'):
        found = list(source_dir.glob(f'texture_urls_0_{kind}-*.png'))
        if len(found) != 1:
            raise RuntimeError(f'Expected exactly one original {kind} PNG in {source_dir}, found {len(found)}')
        maps[kind] = found[0]
    materials = list(materials if materials is not None else bpy.data.materials)
    # One source map set cannot safely describe multiple independent materials.
    used = [m for m in materials if m.use_nodes and any(n.type == 'BSDF_PRINCIPLED' for n in m.node_tree.nodes)]
    if len(used) != 1:
        raise RuntimeError(f'Single-map-set relink requires one material, found {len(used)}')
    for material in used:
        nodes = material.node_tree.nodes; links = material.node_tree.links
        shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
        for kind, filename in maps.items():
            image = bpy.data.images.load(str(filename),check_existing=True)
            image.colorspace_settings.name = 'sRGB' if kind == 'base_color' else 'Non-Color'
            texture = nodes.new('ShaderNodeTexImage'); texture.image = image
            texture.label = f'Original source PNG: {kind}'
            if kind == 'normal':
                normal = nodes.new('ShaderNodeNormalMap'); links.new(texture.outputs['Color'],normal.inputs['Color'])
                socket = shader.inputs['Normal']; output = normal.outputs['Normal']
            else:
                socket = shader.inputs[{'base_color':'Base Color','roughness':'Roughness','metallic':'Metallic'}[kind]]
                output = texture.outputs['Color']
            for link in list(socket.links): links.remove(link)
            links.new(output,socket)
    return {kind:str(filename) for kind,filename in maps.items()}
