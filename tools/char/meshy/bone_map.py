"""Generate a measured Meshy-to-N1 map with glTF rest transforms for retargeting."""
from pathlib import Path
import json,struct,re,sys
import numpy as np
ROOT=Path('C:/Users/Admin/hp-world-work/meshy')
WORK=Path(__file__).resolve().parents[3]
def skeleton(path):
 b=Path(path).read_bytes();g=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
 nodes=g['nodes'];parents={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
 def local(n):
  if 'matrix'in n:return np.array(n['matrix']).reshape(4,4).T
  x,y,z,w=n.get('rotation',[0,0,0,1]);m=np.eye(4)
  m[:3,:3]=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])@np.diag(n.get('scale',[1,1,1]))
  m[:3,3]=n.get('translation',[0,0,0]);return m
 cache={}
 def world(i):
  if i not in cache:cache[i]=(world(parents[i]) if i in parents else np.eye(4))@local(nodes[i])
  return cache[i]
 return {nodes[i]['name']:{'node':i,'parent':nodes[parents[i]].get('name') if i in parents else None,'local':local(nodes[i]).tolist(),'world':world(i).tolist()} for s in g['skins'] for i in s['joints']}
def key(name):return re.sub('[^a-z0-9]','',name.split(':')[-1].lower().removeprefix('mixamorig'))
for sex in ['male','female']:
 source=skeleton(ROOT/'web/full'/('N1_Nam.glb' if sex=='male' else 'N1_Nu.glb'))
 target=skeleton(WORK/'tools/char/out'/('N1_Nam.glb' if sex=='male' else 'N1_Nu.glb'))
 reverse={key(n):n for n in target}
 mapping={n:reverse[key(n)] for n in source if key(n) in reverse}
 # Meshy names run in the opposite numerical direction to N1. Measured API
 # hierarchy: Hips -> Spine02 -> Spine01 -> Spine -> neck -> Head.
 spine_chain={'Spine02':'Spine','Spine01':'Spine1','Spine':'Spine2','neck':'Neck'}
 for name, target_name in spine_chain.items():
  if name in source:
   mapping[name]=target_name
 assert source['Spine02']['parent']=='Hips' and source['Spine01']['parent']=='Spine02' and source['Spine']['parent']=='Spine01', 'Unrecognized Meshy spine hierarchy'
 data={'source':'Meshy animation API','target':'N1 tools/char/out 55-bone rig','coordinate_system':'glTF Y-up +Z forward, matrices row-major in this JSON','mapping':mapping,'unmapped_meshy':[n for n in source if n not in mapping],'missing_n1':[n for n in target if n not in mapping.values()],'meshy_rest':source,'n1_rest':target,'retarget':'Evaluate source global rotations, D=sourcePoseWorldRot*inverse(sourceRestWorldRot); targetPoseWorldRot=D*targetRestWorldRot, then local= inverse(targetParentPoseWorldRot)*targetPoseWorldRot. Retain target rest translations; Hips displacement scales by rest hip height ratio. Orthonormalize rotation matrices before quaternion conversion. Do not copy local quaternions by name.'}
 (ROOT/f'{sex}_bone_map.json').write_text(json.dumps(data,indent=2))
 print(json.dumps({'sex':sex,'source_bones':len(source),'matched':len(mapping),'missing_n1':data['missing_n1'],'unmapped_meshy':data['unmapped_meshy']}))
