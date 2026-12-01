"""Bake a single far-only core proxy, preserving normal gameplay geometry."""
import pathlib,json,math,gzip,struct,hashlib,argparse
import numpy as np,duckdb,shapely
from shapely.ops import triangulate
from PIL import Image,ImageDraw
p=argparse.ArgumentParser();p.add_argument('--source',required=True);a=p.parse_args()
root=pathlib.Path(__file__).resolve().parent.parent;src=pathlib.Path(a.source);ux=111320*math.cos(math.radians(20.8575))
db=duckdb.connect();rows=db.execute(f"SELECT id,height,num_floors,class,subtype,wkt FROM read_parquet('{(src/'buildings.parquet').as_posix()}')").fetchall()
g=shapely.from_wkt([r[-1] for r in rows]);g=shapely.transform(g,lambda c:np.column_stack(((c[:,0]-106.68182)*ux,-(c[:,1]-20.8575)*110574)))
centers=shapely.centroid(g);inside=np.hypot(shapely.get_x(centers),shapely.get_y(centers))<1600
items=[];inferred=0;image=Image.open(root/'assets/horizon/land.png').convert('RGBA');draw=ImageDraw.Draw(image)
for index in np.nonzero(inside)[0]:
 ident,h,levels,kind,subtype,_=rows[index];geometry=g[index]
 for poly in list(geometry.geoms) if geometry.geom_type=='MultiPolygon' else [geometry]:
  if poly.geom_type!='Polygon' or not poly.is_valid or poly.area<8:continue
  inferred+=not bool(h or levels)
  industrial=kind=='industrial' or subtype in ('warehouse','factory','industrial');height=max(2.8,min(250,float(h or (float(levels)*3.3 if levels else (10 if industrial else 7.5)))))
  roof=(132,148,151) if industrial else ((164,117,93) if int(hashlib.sha256(ident.encode()).hexdigest()[:4],16)%3==0 else (161,158,146))
  draw.polygon([((x+30000)/20,(z+15000)/20) for x,z in poly.exterior.coords],fill=roof+(255,));items.append((poly.simplify(1,preserve_topology=True),height,roof))
manifestPath=root/'content/horizon/manifest.json';m=json.loads(manifestPath.read_text());m['files']=[f for f in m['files'] if not f['path'].endswith('/core.bin.gz')]
def save(path,b):
 (root/path).write_bytes(b);m['files']=[f for f in m['files'] if f['path']!=path];m['files'].append(dict(path=path,bytes=len(b),sha256=hashlib.sha256(b).hexdigest()))
for variant in ['assets','assets_lite']:
 pos=[];normal=[];color=[];colors={}
 def tri(points,n,c):
  if c not in colors:colors[c]=tuple(round(255*(v/255)**2.2) for v in c)
  for x,y,z in points:pos.extend((x,y,z));normal.extend(n);color.extend(colors[c])
 for poly,h,roof in items:
  if variant=='assets_lite' and poly.area<30:continue
  coords=list(poly.exterior.coords);cx,cz=poly.centroid.coords[0]
  for (x,z),(xx,zz) in zip(coords,coords[1:]):
   dx,dz=xx-x,zz-z;length=math.hypot(dx,dz)
   if length<.01:continue
   nx,nz=dz/length,-dx/length
   if nx*((x+xx)/2-cx)+nz*((z+zz)/2-cz)<0:nx,nz=-nx,-nz
   n=(round(nx*127),0,round(nz*127));c=(181,174,155);tri([(x,0,z),(x,h,z),(xx,h,zz)],n,c);tri([(x,0,z),(xx,h,zz),(xx,0,zz)],n,c)
  for t in triangulate(poly):
   if poly.covers(t.representative_point()):tri([(x,h,z) for x,z in list(t.exterior.coords)[:3]],(0,127,0),roof)
 n=len(pos)//3;positions=np.asarray(pos,dtype='<f4').reshape((-1,3,3));normals=np.asarray(normal,dtype='i1').reshape((-1,3,3));cross=np.cross(positions[:,1]-positions[:,0],positions[:,2]-positions[:,0]);flip=np.sum(cross*normals[:,0],axis=1)<0;positions[flip,1],positions[flip,2]=positions[flip,2].copy(),positions[flip,1].copy()
 save(f'{variant}/horizon/core.bin.gz',gzip.compress(struct.pack('<I',n)+positions.tobytes()+normals.tobytes()+np.asarray(color,dtype='u1').tobytes(),compresslevel=6,mtime=0))
 import io
 f=io.BytesIO();(image if variant=='assets' else image.resize((2250,1375),Image.Resampling.BOX)).save(f,format='PNG',optimize=True);save(f'{variant}/horizon/land.png',f.getvalue())
m['buildings']=m['buildings']-m.get('core',{}).get('buildings',0)+len(items);m['core']={'file':'core.bin.gz','buildings':len(items),'inferredHeights':inferred};m['bytes']=sum(f['bytes'] for f in m['files']);m['inferredHeightsOutsideCore']=m.pop('inferredHeights',m.get('inferredHeightsOutsideCore',0));manifestPath.write_text(json.dumps(m,separators=(',',':')),encoding='utf8');print('core proxy',len(items),'buildings',m['bytes'],'bytes',flush=True)
