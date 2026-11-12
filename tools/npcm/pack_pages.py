"""Deterministic orthographic hero_lite masks and optional C pages, CPU only.

The Node driver decodes meshopt and validates every body before this process.
glTF UVs/images use a top-left origin; page rectangles and coverage use a
bottom-left origin, matching three's flipY=false texture upload convention.
"""
from pathlib import Path
import argparse
import copy
import json
import math
import random
import struct
import sys
import zlib

sys.dont_write_bytecode = True
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

# Reuse the established glTF transform, colour and bilinear sampling helpers.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from export import node_worlds, sample, linear, srgb

LUMA = np.array([.2126, .7152, .0722])
TOP = {'Spine', 'Spine01', 'Spine02'}
BOTTOM = {side + part for side in ['Left', 'Right'] for part in ['UpLeg', 'Leg', 'Foot']}
DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111',
          '101101111001001', '111100111001111', '111100111101111', '111001001001001',
          '111101111101111', '111101111001111']


def write_json(file, value):
    Path(file).write_text(json.dumps(value, sort_keys=True, indent=2, allow_nan=False) + '\n')


def load_pixels(file):
    image = bpy.data.images.load(str(file), check_existing=False)
    image.colorspace_settings.name = 'Non-Color'
    data = np.empty(image.size[0] * image.size[1] * 4, dtype=np.float32)
    image.pixels.foreach_get(data)
    # Returned array has bottom-left origin, without a colour transfer.
    data = data.reshape((image.size[1], image.size[0], 4))
    return image, data


def resize_rgba(data, width, height):
    x, y = np.meshgrid((np.arange(width) + .5) / width, (np.arange(height) + .5) / height)
    return sample(data, np.stack([x, y], axis=-1))


def save_jpeg(file, data, transfer=False):
    h, w = data.shape[:2]
    image = bpy.data.images.new('npcm-page', width=w, height=h, alpha=False, float_buffer=True)
    image.colorspace_settings.name = 'Non-Color'
    rgba = np.ones((h, w, 4), dtype=np.float32)
    # An sRGB transfer preserves dark luma through JPEG's 8-bit quantization.
    # The texture sampler decodes all three channels back to linear masks/luma.
    rgb = srgb(data[:, :, :3]) if transfer else data[:, :, :3]
    rgba[:, :, :3] = np.clip(rgb, 0, 1)
    image.pixels.foreach_set(rgba.ravel())
    scene = bpy.context.scene
    scene.view_settings.view_transform = 'Raw'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0
    scene.view_settings.gamma = 1
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.quality = 90
    image.save_render(str(file), scene=scene)
    bpy.data.images.remove(image)


def save_png(file, data):
    # Contact sheet only: RGB, numeric labels, fixed PNG/zlib parameters.
    rgb = np.rint(np.clip(data, 0, 1) * 255).astype(np.uint8)[::-1]
    def chunk(kind, body):
        return struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body) & 0xffffffff)
    rows = b''.join(b'\0' + row.tobytes() for row in rgb)
    Path(file).write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', rgb.shape[1], rgb.shape[0], 8, 2, 0, 0, 0))
                          + chunk(b'IDAT', zlib.compress(rows, 9)) + chunk(b'IEND', b''))


def animation_value(sampler, path, time):
    times = np.asarray(sampler['input'])
    size = 4 if path == 'rotation' else 3
    cubic = sampler['interpolation'] == 'CUBICSPLINE'
    values = np.asarray(sampler['output']).reshape((-1, 3, size) if cubic else (-1, size))
    index = max(0, min(len(times) - 1, int(np.searchsorted(times, time, side='right') - 1)))
    if index == len(times) - 1 or sampler['interpolation'] == 'STEP':
        return values[index, 1] if cubic else values[index]
    dt = times[index + 1] - times[index]
    t = float((time - times[index]) / dt) if dt else 0
    if cubic:
        a, b = values[index, 1], values[index + 1, 1]
        result = (2*t**3-3*t*t+1)*a + (t**3-2*t*t+t)*dt*values[index, 2] + (-2*t**3+3*t*t)*b + (t**3-t*t)*dt*values[index+1, 0]
    elif path == 'rotation':
        a, b = values[index], values[index + 1]
        q = Quaternion((a[3], *a[:3])).slerp(Quaternion((b[3], *b[:3])), t)
        result = np.array([q.x, q.y, q.z, q.w])
    else:
        result = values[index] * (1 - t) + values[index + 1] * t
    if path == 'rotation':
        result = result / np.linalg.norm(result)
    return result


def posed_worlds(body, walk=None):
    nodes = copy.deepcopy(body['nodes'])
    if walk:
        animation, time = walk
        for channel in animation['channels']:
            target = channel['target']
            if target['path'] not in ['rotation', 'translation', 'scale']:
                continue
            node = nodes[target['node']]
            assert 'matrix' not in node, 'animated matrix node unsupported'
            node[target['path']] = animation_value(animation['samplers'][channel['sampler']], target['path'], time).tolist()
    return node_worlds({'nodes': nodes})


def skin_positions(body, worlds):
    a, skin = body['arrays'], body['skin']
    positions = np.asarray(a['POSITION']).reshape((-1, 3))
    positions = np.column_stack([positions, np.ones(len(positions))])
    weights = np.asarray(a['WEIGHTS_0']).reshape((-1, 4))
    joints = np.asarray(a['JOINTS_0']).reshape((-1, 4)).astype(int)
    binds = np.asarray(skin['inverseBindMatrices']).reshape((-1, 4, 4)).transpose((0, 2, 1))
    matrices = np.array([np.array(worlds[joint]) @ binds[i] for i, joint in enumerate(skin['joints'])])
    result = np.zeros((len(positions), 3))
    for c in range(4):
        result += np.einsum('nij,nj->ni', matrices[joints[:, c]], positions)[:, :3] * weights[:, c, None]
    return result


def body_data(body, work):
    raw = Path(body['baseGLB']).read_bytes()
    json_length = struct.unpack_from('<I', raw, 12)[0]
    view = body['baseImage']
    image_file = work / (body['id'] + '-base.jpg')
    image_file.write_bytes(raw[28 + json_length + view['offset']:28 + json_length + view['offset'] + view['length']])
    image, pixels = load_pixels(image_file)
    # glTF UV v=0 is the encoded image's top row.
    base = linear(pixels[::-1, :, :3])
    uv = np.asarray(body['arrays']['TEXCOORD_0']).reshape((-1, 2))
    colours = sample(base, uv)
    weights = np.asarray(body['arrays']['WEIGHTS_0']).reshape((-1, 4))
    joints = np.asarray(body['arrays']['JOINTS_0']).reshape((-1, 4)).astype(int)
    names = [body['nodes'][i]['name'] for i in body['skin']['joints']]
    dominant = np.array([names[i] for i in joints[np.arange(len(joints)), weights.argmax(axis=1)]])
    rest = posed_worlds(body)
    positions = skin_positions(body, rest)
    top = np.isin(dominant, list(TOP))
    # Spine-dominant vertices with significant arm influences are excluded.
    arm_weight = np.zeros(len(weights))
    for c in range(4):
        arm_weight += weights[:, c] * np.array([any(part in names[i] for part in ['Arm', 'Hand', 'Shoulder']) for i in joints[:, c]])
    top &= arm_weight < .2
    bottom = np.isin(dominant, list(BOTTOM))
    head = dominant == 'Head'
    assert head.any(), 'no Head vertices for skin tint'
    head_index = next(i for i, n in enumerate(body['nodes']) if n.get('name') == 'Head')
    front_index = next(i for i, n in enumerate(body['nodes']) if n.get('name') == 'headfront')
    front = np.array(rest[front_index].translation) - np.array(rest[head_index].translation)
    front /= np.linalg.norm(front)
    front_half = (positions - np.median(positions[head], axis=0)) @ front >= 0
    # Exclude the upper 35% of the Head vertex heights as the baked hairline.
    below_hairline = positions[:, 1] < np.quantile(positions[head, 1], .65)
    face = head & front_half & below_hairline
    assert face.any(), 'no front Head vertices below hairline'
    luma = colours @ LUMA
    threshold = max(.05, float(np.quantile(luma[face], .4)))
    face &= luma > threshold
    assert face.any(), 'no skin candidates above linear luminance threshold'
    selects = {'top': top, 'bottom': bottom, 'skin': face}
    tints, counts = {}, {}
    for key, selected in selects.items():
        assert selected.any(), 'empty tint group ' + key
        tints[key] = np.round(np.median(colours[selected], axis=0), 7).tolist()
        counts[key] = int(selected.sum())
    walk = next((a for a in body['animations'] if a['name'].lower() == 'walk'), None)
    if walk:
        times = [s['input'] for s in walk['samplers']]
        start, end = min(min(t) for t in times), max(max(t) for t in times)
        time = start + (end - start) * .25
        frames = [positions, skin_positions(body, posed_worlds(body, (walk, time)))]
        animation = {'name': 'Walk', 'fallback': False, 'midStrideTime': time}
    else:
        frames = [positions, positions.copy()]
        animation = {'name': 'stand', 'fallback': True, 'midStrideTime': None, 'reason': 'own Walk unavailable in hero_lite; stand twice'}
    mask = np.column_stack([top.astype(float), bottom.astype(float), np.ones(len(top)), np.ones(len(top))])
    return {'image': image, 'mask': mask, 'uv': uv, 'frames': frames, 'indices': np.asarray(body['indices']).reshape((-1, 3)),
            'impostorTint': tints, 'tintSamples': counts, 'skinLumaThreshold': threshold, 'animation': animation}


def make_material(image):
    material = bpy.data.materials.new('npcm-mask')
    material.use_nodes = True
    nodes = material.node_tree.nodes
    nodes.clear()
    output = nodes.new('ShaderNodeOutputMaterial')
    emit = nodes.new('ShaderNodeEmission')
    vertex = nodes.new('ShaderNodeVertexColor')
    vertex.layer_name = 'mask'
    separate = nodes.new('ShaderNodeSeparateColor')
    combine = nodes.new('ShaderNodeCombineColor')
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = image
    # The raw image samples are sRGB and need a transfer before luma.
    image.colorspace_settings.name = 'sRGB'
    tex.interpolation = 'Linear'
    luma = nodes.new('ShaderNodeRGBToBW')
    links = material.node_tree.links
    links.new(vertex.outputs['Color'], separate.inputs['Color'])
    links.new(separate.outputs['Red'], combine.inputs['Red'])
    links.new(separate.outputs['Green'], combine.inputs['Green'])
    links.new(tex.outputs['Color'], luma.inputs['Color'])
    links.new(luma.outputs['Val'], combine.inputs['Blue'])
    links.new(combine.outputs['Color'], emit.inputs['Color'])
    links.new(emit.outputs[0], output.inputs['Surface'])
    return material


def render_rgba(scene, work):
    # File-backed EXR avoids host-specific empty Render Result pixel buffers.
    file = work / 'render.exr'
    scene.render.image_settings.file_format = 'OPEN_EXR'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '32'
    scene.render.filepath = str(file)
    bpy.ops.render.render(write_still=True)
    image, rgba = load_pixels(file)
    rgba = rgba.copy()
    bpy.data.images.remove(image)
    alpha = rgba[:, :, 3:4]
    # EXR combined is premultiplied; JPEG stores the straight mask/luma.
    rgba[:, :, :3] = np.divide(rgba[:, :, :3], alpha, out=np.zeros_like(rgba[:, :, :3]), where=alpha > 1e-6)
    return np.clip(rgba, 0, 1)


def camera_at(camera, centre, yaw, distance=4):
    camera.location = Vector((centre[0] + math.sin(yaw) * distance, centre[1] - math.cos(yaw) * distance, centre[2]))
    camera.rotation_euler = (Vector(centre) - camera.location).to_track_quat('-Z', 'Y').to_euler()


def render_proxy(data, scene, camera, work):
    positions = data['frames'][0]
    # glTF (X right,Y up,Z front) -> Blender (X right,Y back,Z up).
    convert = lambda p: np.column_stack([p[:, 0], -p[:, 2], p[:, 1]])
    mesh = bpy.data.meshes.new('npcm-proxy')
    mesh.from_pydata(convert(positions).tolist(), [], data['indices'].tolist())
    mesh.update()
    uv = mesh.uv_layers.new(name='UVMap')
    for polygon in mesh.polygons:
        for loop_index in polygon.loop_indices:
            u, v = data['uv'][mesh.loops[loop_index].vertex_index]
            uv.data[loop_index].uv = (u, 1 - v)
    colours = mesh.color_attributes.new(name='mask', type='FLOAT_COLOR', domain='POINT')
    colours.data.foreach_set('color', data['mask'].astype(np.float32).ravel())
    obj = bpy.data.objects.new('npcm-proxy', mesh)
    scene.collection.objects.link(obj)
    material = make_material(data['image'])
    mesh.materials.append(material)
    scene.render.resolution_x, scene.render.resolution_y = 64, 128
    combined = np.concatenate([convert(frame) for frame in data['frames']])
    centre = (combined.min(axis=0) + combined.max(axis=0)) * .5
    radius = np.linalg.norm(combined[:, :2] - centre[:2], axis=1).max()
    height = np.ptp(combined[:, 2])
    camera.data.ortho_scale = 1
    view = np.array(camera.data.view_frame(scene=scene))
    camera.data.ortho_scale = float(max(2 * radius / np.ptp(view[:, 0]), height / np.ptp(view[:, 1])) * 1.08)
    images = []
    for frame in data['frames']:
        mesh.vertices.foreach_set('co', convert(frame).astype(np.float32).ravel())
        mesh.update()
        for direction in range(8):
            camera_at(camera, centre, direction * math.pi / 4)
            images.append(render_rgba(scene, work))
    assert all(image[:, :, 3].max() > .9 for image in images), 'empty proxy coverage'
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.meshes.remove(mesh)
    bpy.data.materials.remove(material)
    return images


def render_helmet(scene, camera, work):
    scene.render.resolution_x = scene.render.resolution_y = 64
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, location=(0, 0, 0))
    obj = bpy.context.object
    obj.name = 'helmet-ellipsoid'
    obj.scale = (.16, .19, .12)
    material = bpy.data.materials.new('helmet-mask')
    material.use_nodes = True
    material.node_tree.nodes.clear()
    emit = material.node_tree.nodes.new('ShaderNodeEmission')
    emit.inputs['Color'].default_value = (1, 0, .5, 1)
    output = material.node_tree.nodes.new('ShaderNodeOutputMaterial')
    material.node_tree.links.new(emit.outputs[0], output.inputs['Surface'])
    obj.data.materials.append(material)
    camera.data.ortho_scale = .44
    result = []
    for direction in range(8):
        camera_at(camera, (0, 0, 0), direction * math.pi / 4)
        result.append(render_rgba(scene, work))
    mesh = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.meshes.remove(mesh)
    bpy.data.materials.remove(material)
    return result


def label(canvas, x, y, number, scale=2):
    for digit in str(number):
        pattern = DIGITS[int(digit)]
        for row in range(5):
            for col in range(3):
                if pattern[row * 3 + col] == '1':
                    canvas[y + (4-row)*scale:y + (5-row)*scale, x+col*scale:x+(col+1)*scale] = .85
        x += 4 * scale


def contact_sheet(file, assignment, rendered, body_data_map):
    selected = assignment['proxies'][:2]
    sheet = np.full((len(selected)*2*276, 8*128, 3), .15)
    for index, proxy in enumerate(selected):
        tint = body_data_map[proxy['representative']]['impostorTint']
        for frame in range(2):
            for direction in range(8):
                rgba = resize_rgba(rendered[proxy['id']][frame*8+direction], 128, 256)
                r, g, luma = [rgba[:, :, i:i+1] for i in range(3)]
                colour = r*np.array(tint['top']) + g*np.array(tint['bottom']) + np.clip(1-r-g, 0, 1)*np.array(tint['skin'])
                colour *= luma / np.maximum(.015, colour @ LUMA)[:, :, None]
                colour = srgb(np.clip(colour, 0, 1))
                colour = colour * rgba[:, :, 3:4] + .15*(1-rgba[:, :, 3:4])
                x, y = direction*128, (len(selected)*2-1-index*2-frame)*276
                sheet[y:y+256, x:x+128] = colour
                label(sheet, x+8, y+261, index+1)
                label(sheet, x+40, y+261, direction)
                label(sheet, x+72, y+261, frame)
    save_png(file, sheet)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--request', type=Path, required=True)
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    request = json.loads(args.request.read_text())
    assert request['schema'] == 'npcm-pack-request/1'
    random.seed(request['seed'])
    np.random.seed(request['seed'])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 4
    scene.cycles.seed = request['seed']
    scene.cycles.use_animated_seed = False
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 4
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.use_file_extension = True
    scene.world = bpy.data.worlds.new('npcm-world')
    camera = bpy.data.objects.new('npcm-camera', bpy.data.cameras.new('npcm-camera'))
    camera.data.type = 'ORTHO'
    camera.data.clip_start = .01
    camera.data.clip_end = 100
    scene.collection.objects.link(camera)
    scene.camera = camera
    work = Path(request['out'])
    data = {body['id']: body_data(body, work) for body in request['bodies']}
    rendered = {proxy['id']: render_proxy(data[proxy['representative']], scene, camera, work) for proxy in request['assignment']['proxies']}
    helmet = render_helmet(scene, camera, work)
    contact_rendered = {}
    for tier, plan in enumerate(request['plans']):
        p, c = plan['items']
        rgba = np.zeros((p['h'], p['w'], 4))
        for proxy_index, proxy in enumerate(request['assignment']['proxies']):
            for frame_index, image in enumerate(rendered[proxy['id']]):
                i = proxy_index*16 + frame_index
                x, y = i % p['cols']*p['tileW'], i // p['cols']*p['tileH']
                rgba[y:y+p['tileH'], x:x+p['tileW']] = resize_rgba(image, p['tileW'], p['tileH'])
        for direction, image in enumerate(helmet):
            i = 8 + direction
            x, y = i % p['cols']*p['tileW'], p['bodyRows']*p['tileH'] + i // p['cols']*p['tileW']
            rgba[y:y+p['tileW'], x:x+p['tileW']] = resize_rgba(image, p['tileW'], p['tileW'])
        save_jpeg(work / f'impostor_t{tier}.jpg', rgba, transfer=True)
        (work / f'impostor_t{tier}.alpha').write_bytes(np.rint(rgba[:, :, 3]*255).astype(np.uint8).tobytes())
        if tier == 1:
            image, decoded = load_pixels(work / f'impostor_t{tier}.jpg')
            decoded[:, :, :3] = linear(decoded[:, :, :3])
            decoded[:, :, 3] = np.rint(rgba[:, :, 3]*255)/255
            for proxy_index, proxy in enumerate(request['assignment']['proxies']):
                tiles = []
                for frame_index in range(16):
                    i = proxy_index*16 + frame_index
                    x, y = i % p['cols']*p['tileW'], i // p['cols']*p['tileH']
                    tiles.append(decoded[y:y+p['tileH'], x:x+p['tileW']].copy())
                contact_rendered[proxy['id']] = tiles
            bpy.data.images.remove(image)
        if request['atlas']:
            page = np.zeros((c['h'], c['w'], 3))
            cols = c['w'] // c['tileW']
            for i, body in enumerate(request['bodies']):
                image, tile = load_pixels(body['tile128'])
                x, y = i % cols*c['tileW'], i // cols*c['tileH']
                # Preserve the tile's top-left UV orientation inside its rect.
                page[y:y+c['tileH'], x:x+c['tileW']] = resize_rgba(tile[:, :, :3], c['tileW'], c['tileH'])
                bpy.data.images.remove(image)
            save_jpeg(work / f'C_t{tier}.jpg', page)
    contact_sheet(request['contact'], request['assignment'], contact_rendered, data)
    report = {'schema': 'npcm-pack-render/1', 'complete': True, 'cpuOnly': True, 'seed': request['seed'],
              'blender': bpy.app.version_string, 'samples': 4,
              'tintMethod': 'linear RGB median; dominant-joint torso/legs; front Head below 65th height percentile; luma above max(40th percentile,.05)',
              'bodies': {id: {key: d[key] for key in ['impostorTint', 'tintSamples', 'skinLumaThreshold', 'animation']} for id, d in data.items()}}
    write_json(work / 'render.json', report)


if __name__ == '__main__':
    main()
