# N1 — ảnh duyệt Eevee: nền xám trung tính, 3 đèn vùng (chính ấm trước-trái, phụ lạnh trước-phải, viền sau), sàn nhận bóng.
import math
import bpy
from mathutils import Vector

def setup(scene_scale=1.0):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    try:
        sc.eevee.taa_render_samples = 48
    except Exception:
        pass
    sc.render.film_transparent = False
    try:
        sc.view_settings.view_transform = 'Khronos PBR Neutral'
    except Exception:
        sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'PNG'
    w = bpy.data.worlds.new('N1_World'); sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes.get('Background')
    bg.inputs[0].default_value = (0.32, 0.34, 0.38, 1); bg.inputs[1].default_value = 0.30
    def area(name, loc, power, size, color):
        ld = bpy.data.lights.new(name, 'AREA'); ld.energy = power; ld.size = size; ld.color = color
        ob = bpy.data.objects.new(name, ld); sc.collection.objects.link(ob)
        ob.location = loc
        d = Vector((0, 0, 0.95)) - Vector(loc)
        ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        return ob
    area('N1_Key', (2.4, -3.2, 3.4), 320, 2.0, (1.0, 0.95, 0.88))
    area('N1_Fill', (-3.4, -2.6, 1.9), 110, 3.0, (0.85, 0.92, 1.0))
    area('N1_Rim', (-1.2, 3.6, 3.0), 260, 2.0, (1.0, 1.0, 1.0))
    me = bpy.data.meshes.new('N1_Floor')
    s = 6.0
    me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)])
    fl = bpy.data.objects.new('N1_Floor', me); sc.collection.objects.link(fl)
    m = bpy.data.materials.new('N1_FloorMat'); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (0.30, 0.30, 0.31, 1); p.inputs['Roughness'].default_value = 0.85
    fl.data.materials.append(m)
    cam_d = bpy.data.cameras.new('N1_Cam'); cam = bpy.data.objects.new('N1_Cam', cam_d)
    sc.collection.objects.link(cam); sc.camera = cam
    cam_d.sensor_fit = 'VERTICAL'; cam_d.sensor_height = 24
    return cam

def shoot(path, pos, target, focal, res, cam=None):
    sc = bpy.context.scene
    cam = cam or sc.camera
    cam.location = pos
    cam.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = focal
    cam.data.clip_start = 0.02
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)

def seat(on, sz):
    ob = bpy.data.objects.get('N1_Seat')
    if on and not ob:
        bpy.ops.mesh.primitive_cube_add(size=1.0)
        ob = bpy.context.active_object; ob.name = 'N1_Seat'
        ob.scale = (0.5 * sz, 0.42 * sz, 0.44 * sz)
        ob.location = (0, -0.06 * sz, 0.22 * sz)
        m = bpy.data.materials.new('N1_SeatMat'); m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.35, 0.22, 0.12, 1)
        ob.data.materials.append(m)
    if ob:
        ob.hide_render = not on
