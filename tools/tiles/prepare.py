"""Offline conversion only; source acquisition is tools/horizon_data.py/horizon_cover.py.
python tools/tiles/prepare.py --source .../horizon-source --out .../exp/out/source
"""
import argparse,json,pathlib,hashlib
import duckdb
from shapely import wkt
from PIL import Image
p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--out',required=True);a=p.parse_args()
src=pathlib.Path(a.source);out=pathlib.Path(a.out);out.mkdir(parents=True,exist_ok=True)
# All footprint parts and holes survive conversion. Node selects the corridor.
rows=duckdb.connect().execute("SELECT id,height,num_floors,class,subtype,wkt FROM read_parquet(?)",[str(src/'buildings.parquet')]).fetchall()
with (out/'buildings.ndjson').open('w',encoding='utf8') as f:
 for ident,h,levels,kind,subtype,text in rows:
  g=wkt.loads(text)
  parts=list(g.geoms) if g.geom_type=='MultiPolygon' else [g]
  for i,poly in enumerate(parts):
   if poly.geom_type!='Polygon' or not poly.is_valid:continue
   f.write(json.dumps(dict(id=f'{ident}:{i}',height=h,levels=levels,kind=kind,subtype=subtype,rings=[list(poly.exterior.coords)]+[list(r.coords) for r in poly.interiors]),separators=(',',':'))+'\n')
im=Image.open(src/'cover.png').convert('L');(out/'cover.raw').write_bytes(im.tobytes())
meta=dict(width=im.width,height=im.height,origin=[-30000,-15000],step=20,sources=[])
for name in ['source.json','cover-source.json']:
 meta['sources'].append(json.loads((src/name).read_text(encoding='utf8')))
meta['inputs']={name:hashlib.sha256((src/name).read_bytes()).hexdigest() for name in ['buildings.parquet','cover.png','source.json','cover-source.json']}
(out/'source.json').write_text(json.dumps(meta,indent=2),encoding='utf8')
print(json.dumps(dict(rows=len(rows),cover=[im.width,im.height],out=str(out))))
