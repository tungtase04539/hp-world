"""Head-conforming scalp and layered skinned hair ribbons, deterministic and web-safe."""
import bpy, math, random
from mathutils import Vector
from mathutils.bvhtree import BVHTree

def build(body,rig,c,texture,lite=False):
    rng=random.Random(17 if c['sex']=='m' else 31); female=c['sex']=='f'
    top=max(v.co.z for v in body.data.vertices)
    skull=[v.co for v in body.data.vertices if top-.10<v.co.z<top-.03 and abs(v.co.x)<.065]
    cy=(min(v.y for v in skull)+max(v.y for v in skull))*.5
    center=Vector((0,cy,top-.095))
    tree=BVHTree.FromPolygons([v.co for v in body.data.vertices],[list(p.vertices) for p in body.data.polygons])
    verts=[]; faces=[]; uvs=[]
    def surface(direction,lift=.008):
        p,n,_,_=tree.ray_cast(center,Vector(direction).normalized(),.35)
        if p is None: p=center+Vector(direction).normalized()*.09; n=Vector(direction).normalized()
        return p+n*lift
    def front(x,z,lift=.009):
        p,n,_,_=tree.ray_cast(Vector((x,cy-.4,z)),Vector((0,1,0)),.7)
        if p is None: return Vector((x,cy-.10,z))
        return p+n*lift
    def ribbon(points,width):
        base=len(verts); n=len(points)
        for j,p in enumerate(points):
            p=Vector(p); tangent=Vector(points[min(n-1,j+1)])-Vector(points[max(0,j-1)])
            radial=(p-center).normalized(); side=tangent.cross(radial)
            if side.length<.001: side=Vector((1,0,0))
            side.normalize(); w=width*(.32+.68*math.sin(math.pi*(.12+.84*j/(n-1))))
            for sign in (-1,1): verts.append(tuple(p+side*w*.5*sign)); uvs.append(((sign+1)/2,1-j/(n-1)))
        for j in range(n-1): faces.append((base+2*j,base+2*j+1,base+2*j+3,base+2*j+2))
    count=44 if lite else 88
    for i in range(count):
        a=2*math.pi*i/count+rng.uniform(-.04,.04); toward_face=math.cos(a)>0
        end=1.20 if toward_face else 1.98
        points=[]
        for j in range(9):
            t=j/8; th=.10+(end-.10)*t; az=a+(.27*t if female else .12*math.sin(3*t))
            direction=(math.sin(az)*math.sin(th),-math.cos(az)*math.sin(th),math.cos(th))
            points.append(surface(direction,.007+(.024 if female else .016)*math.sin(math.pi*t)))
        ribbon(points,.025 if female else .027)
    # Wispy swept fringe, ray projected to the forehead so roots cannot enter skin.
    count=14 if lite else 27
    for i in range(count):
        x=-.074+.148*i/(count-1); side=abs(x)/.074; points=[]
        if female and abs(x)<.006:
            continue
        depth=(.052+.061*side) if female else rng.uniform(.038,.068)+.009*(x/.074)
        for j in range(9):
            t=j/8
            sweep=(math.copysign(.016,x)*math.sin(t*math.pi*.5) if female else .029*math.sin(t*math.pi*.7))
            xt=x*(.55+.45*t)+sweep
            z=top-.032-depth*t
            points.append(front(xt,z,.010+.013*math.sin(math.pi*t)))
        ribbon(points,.020)
    if female:
        # A low tie and outward-bowing ponytail attached behind the true occiput.
        back=surface((0,1,-.40),.008); count=15 if lite else 32
        for i in range(count):
            a=2*math.pi*i/count; points=[]; length=rng.uniform(.215,.282)
            for j in range(11):
                t=j/10; radius=.034*math.sin(math.pi*(.10+.80*t))
                points.append((math.cos(a)*radius+.020*math.sin(4*t),back.y+.014+.055*math.sin(math.pi*.8*t)+math.sin(a)*radius,back.z-length*t))
            ribbon(points,.025)
    else:
        for i in range(15 if lite else 32):
            a=rng.uniform(0,6.28); th=rng.uniform(.10,.85); p=surface((math.sin(a)*math.sin(th),-math.cos(a)*math.sin(th),math.cos(th)),.012)
            sweep=rng.uniform(.018,.036); height=rng.uniform(.012,.018)
            ribbon([p+Vector((sweep*j/5,-.013*j/5,height*math.sin(math.pi*j/5))) for j in range(6)],.022)
    def obj(name,vs,fs,kind):
        mesh=bpy.data.meshes.new(name); mesh.from_pydata(vs,[],fs); mesh.update()
        ob=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(ob); ob.parent=rig; ob['n1kind']=kind
        group=ob.vertex_groups.new(name='Head'); group.add(list(range(len(vs))),1,'REPLACE')
        md=ob.modifiers.new('Skin','ARMATURE'); md.object=rig
        for p in mesh.polygons: p.use_smooth=True
        return ob
    ob=obj(c['id']+'_haircards',verts,faces,'hair'); uv=ob.data.uv_layers.new(name='UVMap')
    for p in ob.data.polygons:
        for li in p.loop_indices: uv.data[li].uv=uvs[ob.data.loops[li].vertex_index]
    ob['atlas_path']=texture
    # Opaque scalp follows source topology. It stops above the forehead and ears.
    capverts=[]; capfaces=[]; remap={}
    for p in body.data.polygons:
        mid=p.center; frontness=max(0,min(1,(cy-mid.y)/.07))
        cutoff=top-(.145-.102*frontness)
        if min(body.data.vertices[i].co.z for i in p.vertices)<cutoff: continue
        face=[]
        for i in p.vertices:
            if i not in remap:
                v=body.data.vertices[i]; remap[i]=len(capverts); capverts.append(tuple(v.co+v.normal*.003))
            face.append(remap[i])
        capfaces.append(face)
    cap=obj(c['id']+'_scalp',capverts,capfaces,'haircap')
    return [cap,ob]
