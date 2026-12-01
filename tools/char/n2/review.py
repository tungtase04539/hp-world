"""Render actual GLBs; static comparisons and ten real animated clips (no slideshow)."""
import bpy,sys,math,json
from pathlib import Path
from mathutils import Vector,Matrix
ROOT=Path('C:/Users/Admin/hp-world-work/char/n2')
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'n1'))
import render as R
args=sys.argv[sys.argv.index('--')+1:];sex=args[0];variant=args[1];mode=args[2] if len(args)>2 else 'static';h=1.75 if sex=='male' else 1.63
out=ROOT/'render'/(f'{sex}_{variant}_cpu' if '--cpu' in args and mode=='motion' else f'{sex}_{variant}');out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT/f'{sex}_{variant}.glb'))
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE')
meshes=[o for o in bpy.data.objects if o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers)]
for o in bpy.data.objects:
 if o.type=='MESH' and o not in meshes:o.hide_render=True
arm.animation_data.action=None
for tr in arm.animation_data.nla_tracks:tr.mute=True
for b in arm.pose.bones:b.matrix_basis=Matrix.Identity(4)
bpy.context.view_layer.update()
cam=R.setup();sc=bpy.context.scene
if '--cpu' in args:
 sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=(4 if mode=='motion' else 8);sc.cycles.use_denoising=True;sc.cycles.denoiser='OPENIMAGEDENOISE';sc.render.threads_mode='FIXED';sc.render.threads=8
 if hasattr(sc.cycles,'denoising_use_gpu'):sc.cycles.denoising_use_gpu=False
try:sc.eevee.taa_render_samples=16
except Exception:pass
# Same camera/lighting/scale for all methods: no garment-dependent normalization.
static=[('front',0),('q34',-35),('back',180),('face',0)]
def shoot(name,angle,face=False):
 target=Vector((0,0,h*(.925 if face else .50)));rad=math.radians(angle);dist=1.25 if face else 4.4
 R.shoot(str(out/f'{name}.png'),target+Vector((math.sin(rad)*dist,-math.cos(rad)*dist,0)),target,70 if face else 50,(480,480) if face else (520,820),cam)
if mode=='static':
 for name,a in static:shoot(name,a,name=='face')
else:
 acts={a.name:a for a in bpy.data.actions}
 order=[n for n in ['Idle','Walk','Run','Wave','Phone','SitDown','Sit','Stand','Pocket','HairTuck','WalkHappy','WaveHello'] if n in acts]
 assert len(order)==10,(order,list(acts))
 # Exporter action data slots are assigned explicitly for Blender 5.x.
 summary={'fps':10,'frames_per_clip':20,'clips':[]}
 sc.render.fps=30
 for index,name in enumerate(order):
  a=acts[name];arm.animation_data.action=a
  if hasattr(a,'slots') and len(a.slots):arm.animation_data.action_slot=a.slots[0]
  start,end=a.frame_range;seconds=(end-start)/30;duration=min(2,seconds)
  points=[]
  for sample in range(20):
   frame=start+min((sample/10)*30,end-start);sc.frame_set(int(frame),subframe=frame-int(frame));bpy.context.view_layer.update()
   deps=bpy.context.evaluated_depsgraph_get();allp=[]
   for o in meshes:
    ev=o.evaluated_get(deps);me=ev.to_mesh();allp.extend(ev.matrix_world@v.co for v in me.vertices);ev.to_mesh_clear()
   floor=min(p.z for p in allp);points.append({'frame':float(frame),'minimum_z':floor,'maximum_z':max(p.z for p in allp)})
   target=Vector((0,0,h*.50));dist=4.65;rad=math.radians(-25)
   R.shoot(str(out/f'anim_{index:02d}_{sample:03d}.png'),target+Vector((math.sin(rad)*dist,-math.cos(rad)*dist,0)),target,46,(384,576) if '--cpu' in args else (480,720),cam)
  summary['clips'].append({'name':name,'source_frame_range':[float(start),float(end)],'source_seconds':seconds,'preview_seconds':2,'samples':points})
 (out/'motion.json').write_text(json.dumps(summary,indent=2))
