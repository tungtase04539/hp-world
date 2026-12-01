"""Local N1 polish, no API/GPU. Run after polish_commands.sh export step.

Always starts from *_polish_input.glb (one-time preserved post-motion exports).
UV raster uses glTF image coordinates: v increases down the embedded PNG.
"""
import json,shutil,sys
from pathlib import Path
import cv2
_search=sys.path[:]
sys.path[:]=[p for p in sys.path if Path(p).resolve()!=Path(__file__).parent.resolve()]
import inspect
sys.path[:]=_search
import numpy as np
from PIL import Image,ImageFilter
from polish_common import GLB,raster,sample
ROOT=Path('C:/Users/Admin/hp-world-work/meshy')
SHEET=next((ROOT.parent/'char/concept').glob('*sunburst*.png'))

def smoothstep(a,b,x):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)

def unique_mesh(p,tri):
 unique,inv=np.unique(np.round(p,6),axis=0,return_inverse=True)
 edges=np.concatenate((tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]));edges=inv[edges];edges=np.unique(np.sort(edges,axis=1),axis=0)
 return unique,inv,edges

def geometry(g,cid):
 p=g.attr('POSITION');original=p.copy();tri=g.array(g.p['indices']).reshape(-1,3);j=g.attr('JOINTS_0');w=g.attr('WEIGHTS_0');names=[g.g['nodes'][i]['name'] for i in g.g['skins'][0]['joints']]
 dense=np.zeros((len(p),len(names)),dtype='f4')
 for k in range(4):dense[np.arange(len(p)),j[:,k]]+=w[:,k]
 unique,inv,edges=unique_mesh(p,tri);counts=np.bincount(inv);d=np.zeros((len(unique),len(names)),dtype='f4');np.add.at(d,inv,dense);d/=counts[:,None]
 h=p[:,1].max();u=unique;ax=np.abs(u[:,0]);patch=smoothstep(.09*h,.14*h,ax)*(1-smoothstep(.23*h,.28*h,ax))*smoothstep(.61*h,.67*h,u[:,1])*(1-smoothstep(.79*h,.84*h,u[:,1]))
 # Spatial smoothing on welded vertices, independent of UV splits; blend at boundary.
 allowed=[names.index(n) for n in ['Spine02','Spine01','Spine','LeftShoulder','LeftArm','LeftForeArm','RightShoulder','RightArm','RightForeArm']]
 adj=np.concatenate((edges,edges[:,::-1]));deg=np.bincount(adj[:,0],minlength=len(u));dw=d.copy()
 for _ in range(10):
  total=np.zeros_like(dw);np.add.at(total,adj[:,0],dw[adj[:,1]]);avg=total/np.maximum(deg[:,None],1);dw[:,allowed]=dw[:,allowed]*.55+avg[:,allowed]*.45
 change=patch[:,None]*.85;new=d*(1-change)+dw*change;new/=np.maximum(new.sum(1,keepdims=True),1e-8)
 new=new[inv];order=np.argsort(new,axis=1)[:,-4:][:,::-1];weights=np.take_along_axis(new,order,axis=1);weights/=weights.sum(1,keepdims=True)
 # Original joint order/weights survive outside patch, including finger/leg boundaries.
 active=patch[inv]>.001;j[active]=order[active];w[active]=weights[active]
 w[w<1e-8]=0;w/=w.sum(1,keepdims=True);j[w==0]=0
 g.put(g.p['attributes']['JOINTS_0'],j);g.put(g.p['attributes']['WEIGHTS_0'],w)
 handmask=np.zeros(len(p),bool);hand_report=[]
 for name in ['LeftHand','RightHand']:
  weight=dense[:,names.index(name)];ids=np.where(weight>.45)[0];q=p[ids];center=np.mean(q,0);_,_,axes=np.linalg.svd(q-center,full_matrices=False);long=axes[0];side=axes[1];thin=axes[2]
  # Orient longitudinal axis toward fingertips (farther from body centre).
  if long[0]*np.sign(center[0])<0:long=-long
  coords=(q-center)@np.array([long,side,thin]).T;dist=coords[:,0];fade=smoothstep(np.percentile(dist,35),np.percentile(dist,75),dist)*smoothstep(.45,.9,weight[ids])
  delta=(coords[:,1,None]*side*.12-coords[:,2,None]*thin*.10)*fade[:,None];p[ids]+=delta;handmask[ids]=True
  hand_report.append(dict(hand=name,vertices=len(ids),max_displacement_mm=float(np.linalg.norm(delta,axis=1).max()*1000)))
 # Recompute smooth vertex normals only for hands; preserve all other normals.
 moved=np.linalg.norm(p-original,axis=1)>1e-8
 normals=g.attr('NORMAL');surf=np.cross(p[tri[:,1]]-p[tri[:,0]],p[tri[:,2]]-p[tri[:,0]]);ns=np.zeros((len(unique),3),dtype='f4')
 for k in range(3):np.add.at(ns,inv[tri[:,k]],surf)
 ns/=np.maximum(np.linalg.norm(ns,axis=1,keepdims=True),1e-9)
 # Smoothed face normals remove faceting in UV-separated facial triangles.
 face=(p[:,1]>.86*h)&(p[:,2]>.015)&(np.abs(p[:,0])<.065)
 selected=moved|face;normals[selected]=ns[inv[selected]]
 g.put(g.p['attributes']['POSITION'],p);g.put(g.p['attributes']['NORMAL'],normals)
 # Reorthogonalize existing tangents to changed normals; preserve handedness.
 if 'TANGENT'in g.p['attributes']:
  t=g.attr('TANGENT');xyz=t[:,:3];xyz[selected]-=normals[selected]*np.sum(xyz[selected]*normals[selected],axis=1,keepdims=True);xyz[selected]/=np.maximum(np.linalg.norm(xyz[selected],axis=1,keepdims=True),1e-8);t[:,:3]=xyz;g.put(g.p['attributes']['TANGENT'],t)
 return dict(underarm_vertices=int(active.sum()),hand_shape=hand_report,normal_vertices=int(selected.sum())),dense

def face_registration(cid,h):
 if cid=='Nam':
  target=np.array([[259,310],[369,310],[310,376],[309,418],[310,490],[207,340],[410,340],[310,210],[235,535],[382,535]],'f4')
  source=np.array([[449,389],[623,389],[531,490],[532,573],[530,696],[340,440],[722,440],[530,250],[420,880],[668,880]],'f4')
 else:
  target=np.array([[245,294],[350,294],[300,357],[298,404],[300,454],[214,324],[390,324],[300,225],[250,535],[354,535],[235,408],[372,405]],'f4')
  source=np.array([[378,417],[550,393],[466,496],[477,580],[480,690],[310,470],[640,440],[470,240],[370,900],[600,900],[350,600],[625,575]],'f4')
 # Calibration orthographic raster: x=300+1700*X, y=60+1700*(height-Y).
 world=np.stack(((target[:,0]-300)/1700,h-(target[:,1]-60)/1700),1)
 return target,source,world

def bake(g,cid,dense):
 p=g.attr('POSITION');n=g.attr('NORMAL');uv=g.attr('TEXCOORD_0');tri=g.array(g.p['indices']).reshape(-1,3);h=1.75 if cid=='Nam' else 1.63;base=np.array(g.image(1));size=base.shape[0];normal=np.array(g.image(0));output=base.copy();normalout=normal.copy()
 # Raster only affected upper body and hands, keeping all other texels byte-identical.
 relevant=(p[:,1]>.59*h)|(np.abs(p[:,0])>.25*h)&(p[:,1]>.39*h)
 pos=np.zeros((size,size,3),'f4');norm=np.zeros_like(pos);valid=np.zeros((size,size),bool);headmap=np.zeros((size,size),'f4');bone_names=[g.g['nodes'][i]['name'] for i in g.g['skins'][0]['joints']];headid=bone_names.index('Head');neckid=bone_names.index('neck')
 for ids,y,x,b in raster(uv*(size-1),tri[np.any(relevant[tri],axis=1)],size,size):pos[y,x]=b@p[ids];norm[y,x]=b@n[ids];headmap[y,x]=b@(dense[ids,headid]+dense[ids,neckid]);valid[y,x]=True
 yy,xx=np.where(valid);pp=pos[valid];nn=norm[valid];nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-8);colors=base[valid].astype('f4');result=colors.copy();nm=normal[valid].astype('f4')
 # Orthographic front z-buffer rejects hidden hair/back surfaces from face decal.
 sw,sh=600,650;screen=np.stack((300+p[:,0]*1700,60+(h-p[:,1])*1700),1);zbuf=np.full((sh,sw),-1e6,'f4')
 for ids,y,x,b in raster(screen,tri,sw,sh):zbuf[y,x]=np.maximum(zbuf[y,x],b@p[ids,2])
 zbuf=cv2.dilate(zbuf,np.ones((3,3),'u1'));fx=300+pp[:,0]*1700;fy=60+(h-pp[:,1])*1700;visible=np.abs(sample(zbuf,fx,fy)-pp[:,2])<.003
 target,source,world=face_registration(cid,h);sub=cv2.Subdiv2D((0,0,600,650))
 for point in target:sub.insert(tuple(map(float,point)))
 query=np.stack((fx,fy),1);coords=np.zeros((len(pp),2),'f4');inside=np.zeros(len(pp),bool)
 for t in sub.getTriangleList().reshape(-1,3,2):
  ids=np.argmin(np.linalg.norm(t[:,None]-target[None],axis=2),axis=1)
  if np.max(np.linalg.norm(target[ids]-t,axis=1))>1:continue
  a,b,c=target[ids];mat=np.column_stack((a-c,b-c));bary=(query-c)@np.linalg.inv(mat).T;ok=(bary.min(1)>=-1e-5)&(bary.sum(1)<=1.00001);coords[ok]=bary[ok]@source[ids[:2]]+(1-bary[ok].sum(1))[:,None]*source[ids[2]];inside|=ok
 sheet=np.array(Image.open(ROOT/'polish_faces'/f'{cid}_detail.png').convert('RGB'));ref=sample(sheet,coords[:,0],coords[:,1]).astype('f4')
 # Ellipse/hull feather and chroma mask never recolour hair as skin.
 hull=cv2.convexHull(target).reshape(-1,2);hullmask=np.zeros((650,600),'u1');cv2.fillConvexPoly(hullmask,hull.astype('i4'),1);distance=cv2.distanceTransform(hullmask,cv2.DIST_L2,3);edge=np.clip(sample(distance,fx,fy)/18,0,1)
 skin=smoothstep(8,24,colors[:,0]-colors[:,2])*smoothstep(42,85,colors.mean(1));refskin=smoothstep(8,22,ref[:,0]-ref[:,2]);core=(((fx-302)/88)**2+((fy-313)/36)**2<1)|(((fx-302)/49)**2+((fy-398)/60)**2<1)
 a=edge*inside*visible*smoothstep(.15,.65,nn[:,2])*np.maximum(skin,core)*np.maximum(refskin,core)
 # Match close-up luminance to base at feather border without suppressing eye/lip detail.
 a*=.94*(1-smoothstep(480 if cid=='Nam' else 445,510 if cid=='Nam' else 480,fy))
 result=result*(1-a[:,None])+ref*a[:,None]
 nm=nm*(1-a[:,None]*.78)+np.array([128,128,255])*a[:,None]*.78
 hair=np.zeros(len(pp),bool);hairpatch=np.zeros(len(pp),bool)
 if cid=='Nu':
  # Keep face and ears excluded. Curl/ponytail silhouettes contain pale baked skin contamination.
  lateral=(np.abs(pp[:,0])>.075)&(pp[:,1]>h*.825)&(pp[:,1]<h*.97)
  rear=(pp[:,2]<-.055)&(pp[:,1]>1.35)
  hair=(lateral|rear|((pp[:,1]>h*.93)&(colors.mean(1)<65)))&(headmap[valid]>.35)
  # Exclude the anatomical ear band from lateral pale-patch painting.
  ear=(pp[:,1]>h*.89)&(pp[:,1]<h*.93)&(np.abs(pp[:,0])<.081)&(pp[:,2]>-.02)&(pp[:,2]<.045)
  temple=(pp[:,1]>h*.93)&(pp[:,2]>.025)&(np.abs(pp[:,0])<.085)
  ear |= temple
  hair &= ~ear
  hairpatch=hair&(colors.mean(1)>65)
  haircol=np.array([40,29,24],'f4')
  variation=np.clip(colors.mean(1)/95,.8,1.4);result[hairpatch]=haircol*variation[hairpatch,None]
  # Suppress the original bead/rope normal-map artifacts on hair only.
  nm[hair]=nm[hair]*.15+np.array([128,128,255])*.85
  blur=cv2.GaussianBlur(base,(0,0),2.0)[valid].astype('f4');darkhair=hair&~hairpatch;result[darkhair]=colors[darkhair]*.35+blur[darkhair]*.65
 # Denoise the female neck's baked stipple without extending the face projection.
 if cid=='Nu':
  neck=(pp[:,1]>h*.79)&(pp[:,1]<h*.865)&(np.abs(pp[:,0])<.082)&(pp[:,2]>0)&(colors[:,0]>colors[:,2]+18)&(colors.mean(1)>85)
  clean=cv2.bilateralFilter(base,7,25,3)[valid].astype('f4');result[neck]=colors[neck]*.25+clean[neck]*.75;nm[neck]=nm[neck]*.25+np.array([128,128,255])*.75
 # Quiet navy gusset under the arm: avoid a high-contrast wave crossing the fold.
 ax=np.abs(pp[:,0])/h;ay=pp[:,1]/h
 panel=smoothstep(.125,.145,ax)*(1-smoothstep(.19,.215,ax))*smoothstep(.635,.665,ay)*(1-smoothstep(.715,.745,ay))
 panel*=1-smoothstep(.065,.10,np.abs(pp[:,2]))
 panel*=1-smoothstep(95,145,cv2.GaussianBlur(base,(0,0),7)[valid].mean(1))
 dark=(panel>.1)&(colors[:,2]>colors[:,0]*1.1)&(colors.mean(1)<85)
 if dark.sum()>20:
  navy=np.median(colors[dark],axis=0);shade=np.clip(colors.mean(1)/max(navy.mean(),1),.75,1.25)
  # Keep fabric shading but suppress stretched gold/white lines on this tiny panel.
  cloth=navy[None]*shade[:,None];blend=panel*.72
  result=result*(1-blend[:,None])+cloth*blend[:,None]
  nm=nm*(1-blend[:,None]*.35)+np.array([128,128,255])*blend[:,None]*.35
 # Modest texture sharpening on hands improves creases without painting invented nails.
 hands=(np.abs(pp[:,0])>.205*h)&(pp[:,1]>.40*h)&(pp[:,1]<.58*h)&(colors[:,0]>colors[:,2]+12)
 sharp=np.array(Image.fromarray(base).filter(ImageFilter.UnsharpMask(radius=1.2,percent=65,threshold=3)))[valid];result[hands]=sharp[hands]
 output[valid]=np.clip(result,0,255).astype('u1');normalout[valid]=np.clip(nm,0,255).astype('u1')
 # Bleed edits 2 texels across UV island margins; only into unoccupied texels to avoid seams.
 occupied=np.zeros((size,size),'u1')
 for ids,y,x,b in raster(uv*(size-1),tri,size,size):occupied[y,x]=1
 edited=np.max(np.abs(output.astype('i2')-base.astype('i2')),axis=2)>3
 for _ in range(2):
  growth=(cv2.dilate(edited.astype('u1'),np.ones((3,3),'u1'))>0)&~occupied.astype(bool)&~edited
  count=cv2.boxFilter(edited.astype('f4'),-1,(3,3),normalize=False)
  for image in [output,normalout]:
   avg=cv2.boxFilter(image.astype('f4')*edited[:,:,None],-1,(3,3),normalize=False)/np.maximum(count[:,:,None],1)
   image[growth]=np.clip(avg[growth],0,255).astype('u1')
  edited|=growth
 return {0:Image.fromarray(normalout),1:Image.fromarray(output)},dict(face_texels=int((a>.3).sum()),hair_repaired_texels=int(hairpatch.sum()),hair_normal_texels=int(hair.sum()),hand_texels=int(hands.sum()),underarm_panel_texels=int((panel>.2).sum()),face_target_pixels=target.tolist(),face_reference_pixels=source.tolist(),face_reference_image=str(ROOT/'polish_faces'/f'{cid}_detail.png'),concept_source=str(SHEET))

def main():
 report=json.loads((ROOT/'polish_report.json').read_text()) if (ROOT/'polish_report.json').exists() else {}
 for tier in ([sys.argv[2]] if len(sys.argv)>2 else ['full','lite']):
  for cid in ([sys.argv[1]] if len(sys.argv)>1 else ['Nam','Nu']):
   dest=ROOT/'web'/tier/f'N1_{cid}.glb';source=dest.with_name(f'N1_{cid}_polish_input.glb')
   if not source.exists():shutil.copy2(dest,source)
   g=GLB(source);geom,dense=geometry(g,cid);images,baked=bake(g,cid,dense);g.save(dest,images)
   for index,im in images.items():im.save(ROOT/'out'/f'N1_{cid}_{tier}_polish_{index}.png')
   report[f'{cid}_{tier}']={'source':str(source),'output':str(dest),**geom,**baked}
   (ROOT/'polish_report.json').write_text(json.dumps(report,indent=2));print(json.dumps({cid:tier,**geom,**{k:v for k,v in baked.items() if 'pixels'not in k}}),flush=True)
if __name__=='__main__':main()
