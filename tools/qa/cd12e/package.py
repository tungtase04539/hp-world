"""Export exact inputs, sealed sources, every commit patch, and a bounded inventory."""
import subprocess,json,gzip,shutil,hashlib,os
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3];E=Path('/work/evidence');ATTACH=Path('/work/attach/CD10')
def git(*args):return subprocess.check_output(['git',*args],cwd=ROOT)
def sha(p):
 h=hashlib.sha256()
 with p.open('rb') as f:\n  for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
 return h.hexdigest()
# Keep raw historical cells available after the read-only attachments disappear.
for rel in ['cd9/src-own','cd8/src-own','cd8/src-live','cd6']:
 for p in (ATTACH/rel).rglob('*.json.gz'):
  q=E/'inputs'/p.relative_to(ATTACH);q.parent.mkdir(parents=True,exist_ok=True)
  if not q.exists():shutil.copyfile(p,q)
# JSON bundles contain browser source text, not a second checkout with metadata.
for label in ['base-repro','e1c-final']:
 source=Path('/work/cd9-sources')/label;out=E/'sources'/(label+'.json.gz');out.parent.mkdir(exist_ok=True)
 if not out.exists():
  manifest=json.loads((source/'manifest.json').read_text());files={}
  for name,digest in manifest['files'].items():
   p=source/name;assert sha(p)==digest,name;files[name]=p.read_text()
  with gzip.open(out,'wt') as f:json.dump({'manifest':manifest,'files':files},f)
base=git('rev-list','--max-parents=0','HEAD').decode().strip();commits=git('rev-list','--reverse',base+'..HEAD').decode().splitlines();pieces=[]
for i,commit in enumerate(commits,1):
 out=E/'pieces'/f'{i:02d}-{commit[:7]}.patch.gz';patch=git('format-patch','-1',commit,'--stdout')
 if out.exists():
  with gzip.open(out,'rb') as f:assert f.read()==patch
 else:
  with gzip.open(out,'wb') as f:f.write(patch)
 pieces.append({'commit':commit,'patch':str(out.relative_to(E)),'sha256':sha(out)})
for p in E.rglob('*.log'):
 out=Path(str(p)+'.gz')
 with p.open('rb') as source,gzip.open(out,'wb') as dest:shutil.copyfileobj(source,dest)
 p.unlink()
files=[]
for p in sorted(E.rglob('*')):
 if not p.is_file() or p==E/'analysis/package.json':continue
 rel=str(p.relative_to(E));assert not p.is_symlink(),rel
 assert len(p.name.encode())<=99 and len(rel.encode())<=240,rel
 files.append({'path':rel,'bytes':p.stat().st_size,'sha256':sha(p)})
total=sum(r['bytes'] for r in files);assert total<200*1024**2
r={'base':base,'head':git('rev-parse','HEAD').decode().strip(),'bytesBeforeOuterCompression':total,'limitBytes':200*1024**2,'pieces':pieces,'files':files}
(E/'analysis/package.json').write_text(json.dumps(r,ensure_ascii=False,indent=1));print(json.dumps({'files':len(files),'bytes':total,'commits':len(commits)}))
