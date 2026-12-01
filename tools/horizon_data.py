"""Offline D13b open-data acquisition. No credentials or commercial imagery.
python tools/horizon_data.py --out C:/.../horizon-source
"""
import argparse, pathlib, json, math, time, urllib.request
import duckdb

p = argparse.ArgumentParser()
p.add_argument('--out', required=True)
p.add_argument('--release', default='2026-09-23.0')
a = p.parse_args()
out = pathlib.Path(a.out); out.mkdir(parents=True, exist_ok=True)
ux = 111320 * math.cos(math.radians(20.85750))
b = [106.68182-6900/ux, 20.85750-24800/110574, 106.68182+48000/ux, 20.85750+6800/110574]
db = duckdb.connect(str(out/'source.duckdb'))
db.execute("INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET s3_region='us-west-2'; SET threads=2;")
index=out/'collections.parquet'
if not index.exists():urllib.request.urlretrieve(f'https://stac.overturemaps.org/{a.release}/collections.parquet',index)
# STAC file extents avoid fetching the footer of every worldwide partition.
files=[r[0] for r in db.execute(f"SELECT assets.aws.href FROM read_parquet('{index.as_posix()}') WHERE collection='building' AND bbox.xmin < {b[2]} AND bbox.xmax > {b[0]} AND bbox.ymin < {b[3]} AND bbox.ymax > {b[1]}").fetchall()]
if not files:raise RuntimeError('No STAC partitions overlap WORLD')
print('STAC partitions',len(files),flush=True)
target = out/'buildings.parquet'
if not target.exists():
    db.execute(f"""COPY (SELECT id, height, num_floors, class, subtype, ST_AsText(geometry) AS wkt
    FROM read_parquet({files!r}, hive_partitioning=1)
    WHERE bbox.xmin < {b[2]} AND bbox.xmax > {b[0]} AND bbox.ymin < {b[3]} AND bbox.ymax > {b[1]})
    TO '{target.as_posix()}' (FORMAT PARQUET)""")
print('buildings', db.execute(f"SELECT count(*) FROM read_parquet('{target.as_posix()}')").fetchone(), flush=True)
(out/'source.json').write_text(json.dumps(dict(release=a.release,bbox=b,buildings='https://docs.overturemaps.org/guides/buildings/',license='ODbL-1.0',attribution='© OpenStreetMap contributors; Overture Maps Foundation',created=time.time()),indent=2))
print('source complete', flush=True)
