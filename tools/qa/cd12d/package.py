"""Preserve sealed runtimes, commit exports and hashes within the evidence budget."""
import argparse,gzip,hashlib,json,subprocess,zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3];E=Path('/work/evidence');D=E/'e2b';S=Path('/work/cd9-sources')
p=argparse.ArgumentParser();p.add_argument('--final',action='store_true');a=p.parse_args()
sourceDir=E/'sources';sourceDir.mkdir(exist_ok=True)
for label in ['base-repro','e2b-p1']:
 source=S/label;out=sourceDir/(label+'.zip')
 if source.exists() and not out.exists():
  with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
   for f in sorted(source.rglob('*')):
    if f.is_file():z.write(f,f.relative_to(source))
with gzip.open(D/'commits.patch.gz','wb') as f:f.write(subprocess.check_output(['git','format-patch','fcc93c8..HEAD','--stdout'],cwd=ROOT))
if a.final:
 for f in E.rglob('*.log'):
  if not f.is_file():continue
  with f.open('rb') as src,gzip.open(str(f)+'.gz','wb') as dst:
   while chunk:=src.read(1024*1024):dst.write(chunk)
  f.unlink()
result=[]
for f in sorted(E.rglob('*')):
 if not f.is_file() or f.name=='manifest.json.gz':continue
 h=hashlib.sha256()
 with f.open('rb') as stream:
  while chunk:=stream.read(1024*1024):h.update(chunk)
 rel=f.relative_to(E).as_posix();result.append({'path':rel,'bytes':f.stat().st_size,'sha256':h.hexdigest(),'validPath':len(rel.encode())<=240 and all(len(v.encode())<=99 for v in f.relative_to(E).parts)})
with gzip.open(D/'manifest.json.gz','wt') as f:json.dump({'files':result,'totalBytes':sum(r['bytes'] for r in result)},f)
print(json.dumps({'files':len(result),'bytes':sum(r['bytes'] for r in result),'invalidPaths':[r['path'] for r in result if not r['validPath']]}))
