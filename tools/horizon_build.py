"""Bake open footprints + WorldCover to streaming HLOD. Heavy output stays off code branch.
python tools/horizon_build.py --source .../horizon-source --repo .
"""
import argparse, pathlib, json, math, gzip, struct, hashlib
from collections import defaultdict
import duckdb, numpy as np
import shapely
from shapely import wkt
from shapely.ops import transform, triangulate
from PIL import Image, ImageDraw
p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--repo',default='.');a=p.parse_args()
src=pathlib.Path(a.source);repo=pathlib.Path(a.repo)
ux=111320*math.cos(math.radians(20.8575))
cover=Image.open(src/'cover.png');classes=np.array(cover)
palette={10:(65,99,57),20:(104,121,68),30:(118,139,76),40:(142,151,89),50:(121,120,113),60:(159,146,111),70:(210,210,210),80:(62,104,112),90:(92,122,85),95:(68,110,75),100:(135,139,98)}
rgb=np.zeros((*classes.shape,3),dtype=np.uint8)
for k,c in palette.items():rgb[classes==k]=c
base=Image.fromarray(np.dstack((rgb,np.where(classes==80,0,255).astype('u1'))));draw=ImageDraw.Draw(base)
def px(x,z):return ((x+30000)/20,(z+15000)/20)
tiles=defaultdict(list);roads=defaultdict(list);count=0;inferred=0
db=duckdb.connect()
rows=db.execute(f"SELECT id,height,num_floors,class,subtype,wkt FROM read_parquet('{(src/'buildings.parquet').as_posix()}')").fetchall()
geometries=shapely.from_wkt([r[-1] for r in rows])
geometries=shapely.transform(geometries,lambda coords:np.column_stack(((coords[:,0]-106.68182)*ux,-(coords[:,1]-20.8575)*110574)))
print('projected',len(geometries),'footprints',flush=True)
for (ident,h,levels,kind,subtype,_),g in zip(rows,geometries):
    polys=list(g.geoms) if g.geom_type=='MultiPolygon' else [g]
    for poly in polys:
        if not poly.is_valid:poly=poly.buffer(0)
        if poly.geom_type!='Polygon' or poly.area<8:continue
        x,z=poly.centroid.coords[0]
        if not(-6900<=x<=48000 and -6800<=z<=24800):continue
        if math.hypot(x,z)<1600:continue
        industrial=kind=='industrial' or subtype in ('warehouse','factory','industrial')
        height=float(h or (float(levels)*3.3 if levels else (10 if industrial else 7.5)))
        inferred+=not bool(h or levels);height=max(2.8,min(250,height))
        roof=(132,148,151) if industrial else ((164,117,93) if int(hashlib.sha256(ident.encode()).hexdigest()[:4],16)%3==0 else (161,158,146))
        draw.polygon([px(xx,zz) for xx,zz in poly.exterior.coords],fill=roof)
        # 1 km ownership; preserve actual footprint, simplify <= 1 metre.
        poly=poly.simplify(1,preserve_topology=True)
        tiles[(math.floor(x/1000),math.floor(z/1000))].append((poly,height,roof))
        count+=1
print('footprints',count,'tiles',len(tiles),flush=True)
for name in ['osm_roads_region.json','osm_roads_dt.json']:
    path=pathlib.Path('C:/Users/Admin/hp-world/tools')/name
    for way in json.loads(path.read_text(encoding='utf8'))['elements']:
        tags=way.get('tags',{});pts=[((v['lon']-106.68182)*ux,-(v['lat']-20.8575)*110574) for v in way.get('geometry',[])]
        width={'motorway':24,'trunk':18,'primary':14,'secondary':11,'tertiary':8}.get(tags.get('highway'),6)
        deck=18 if tags.get('bridge') not in (None,'no') else 0
        for (x,z),(xx,zz) in zip(pts,pts[1:]):
            if math.hypot((x+xx)/2,(z+zz)/2)<1620:continue
            if not(-6900<(x+xx)/2<48000 and -6800<(z+zz)/2<24800):continue
            dx,dz=xx-x,zz-z;length=math.hypot(dx,dz)
            if length<.1:continue
            nx,nz=dz/length*width/2,-dx/length*width/2
            key=(math.floor((x+xx)/2000),math.floor((z+zz)/2000));tiles[key]
            roads[key].append(([(x+nx,deck+.12,z+nz),(xx+nx,deck+.12,zz+nz),(x-nx,deck+.12,z-nz),(xx-nx,deck+.12,zz-nz)],(90,91,85)))
            draw.line([px(x,z),px(xx,zz)],fill=(97,99,91),width=max(1,round(width/20)))
manifest={'version':1,'bounds':[-30000,-15000,60000,40000],'world':[-6900,-6800,48000,24800],'cell':1000,'coreRadius':1600,'buildings':count,'inferredHeights':inferred,'files':[],'tiles':[],'sources':[json.loads((src/'source.json').read_text()),json.loads((src/'cover-source.json').read_text())]}
def save(path,data):
    target=repo/path;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(data)
    manifest['files'].append({'path':path,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
for variant in ['assets','assets_lite']:
    d=repo/variant/'horizon';d.mkdir(parents=True,exist_ok=True)
    tex=base if variant=='assets' else base.resize((2250,1375),Image.Resampling.BOX)
    import io
    f=io.BytesIO();tex.save(f,format='PNG',optimize=True);save(f'{variant}/horizon/land.png',f.getvalue())
    f=io.BytesIO();cover.save(f,format='PNG',optimize=True);save(f'{variant}/horizon/classes.png',f.getvalue())
    for (tx,tz),items in sorted(tiles.items()):
        pos=[];norm=[];col=[];colors={}
        def tri(points,normal,color):
            if color not in colors:colors[color]=tuple(round(255*(v/255)**2.2) for v in color)
            for x,y,z in points:pos.extend((x-tx*1000,y,z-tz*1000));norm.extend(normal);col.extend(colors[color])
        for poly,h,roof in items:
            if variant=='assets_lite' and poly.area<30:continue
            if variant=='assets_lite':poly=poly.simplify(2,preserve_topology=True)
            coords=list(poly.exterior.coords)
            # Winding independent; normals point out from centroid.
            cx,cz=poly.centroid.coords[0]
            for (x,z),(xx,zz) in zip(coords,coords[1:]):
                dx,dz=xx-x,zz-z;length=math.hypot(dx,dz)
                if length<.01:continue
                nx,nz=dz/length,-dx/length
                if nx*((x+xx)/2-cx)+nz*((z+zz)/2-cz)<0:nx,nz=-nx,-nz
                n=(round(nx*127),0,round(nz*127));c=(181,174,155)
                tri([(x,0,z),(x,h,z),(xx,h,zz)],n,c);tri([(x,0,z),(xx,h,zz),(xx,0,zz)],n,c)
            for t in triangulate(poly):
                if not poly.covers(t.representative_point()):continue
                pts=list(t.exterior.coords)[:3];tri([(x,h,z) for x,z in pts],(0,127,0),roof)
        for pts,c in roads[(tx,tz)]:
            tri([pts[0],pts[1],pts[2]],(0,127,0),c);tri([pts[2],pts[1],pts[3]],(0,127,0),c)
        n=len(pos)//3
        positions=np.asarray(pos,dtype='<f4').reshape((-1,3,3));normals=np.asarray(norm,dtype='i1').reshape((-1,3,3))
        cross=np.cross(positions[:,1]-positions[:,0],positions[:,2]-positions[:,0])
        flip=np.sum(cross*normals[:,0],axis=1)<0
        positions[flip,1],positions[flip,2]=positions[flip,2].copy(),positions[flip,1].copy()
        data=struct.pack('<I',n)+positions.tobytes()+normals.tobytes()+np.asarray(col,dtype='u1').tobytes()
        name=f'{tx}_{tz}.bin.gz';save(f'{variant}/horizon/{name}',gzip.compress(data,compresslevel=6,mtime=0))
        if variant=='assets':manifest['tiles'].append({'x':tx,'z':tz,'file':name,'buildings':len(items),'vertices':n})
manifest['bytes']=sum(f['bytes'] for f in manifest['files'])
path=repo/'content/horizon/manifest.json';path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(manifest,separators=(',',':')),encoding='utf8')
print('baked',manifest['bytes'],'bytes',flush=True)
