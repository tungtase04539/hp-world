"""Export only E2aB regular evidence, genuine patches and source hash checks."""
import gzip,json,hashlib,subprocess,shutil,argparse
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3];OUT=Path('/work/evidence');E=OUT/'e2aB'
p=argparse.ArgumentParser();p.add_argument('--final',action='store_true');args=p.parse_args()
if args.final:
 assert not subprocess.check_output(['git','status','--porcelain'],cwd=ROOT,text=True).strip(),'commit before final export'
 with gzip.open(E/'continuation.mbox.gz','wb') as f:f.write(subprocess.check_output(['git','format-patch','d6f8311..HEAD','--stdout'],cwd=ROOT))
# Keep the exact imported traffic runtime; other full source bytes are already on base.
for label in ['base-repro','e2aB-handoff','e2aB-storage']:
 root=Path('/work/cd9-sources')/label
 manifest=json.loads((root/'manifest.json').read_text())
 assert all(hashlib.sha256((root/name).read_bytes()).hexdigest()==sha for name,sha in manifest['files'].items())
 dest=E/'sources'/label;dest.mkdir(parents=True,exist_ok=True)
 (dest/'manifest.json').write_text(json.dumps(manifest,indent=1))
 with gzip.open(dest/'traffic_control.js.gz','wb') as f:f.write((root/'js/traffic_control.js').read_bytes())
if args.final:
 for log in OUT.rglob('*.log'):
  if log.parent.name in ['water-base','water-final']:continue
  with log.open('rb') as src,gzip.open(str(log)+'.gz','wb') as dst:shutil.copyfileobj(src,dst)
  log.unlink()
files=[]
for path in sorted(OUT.rglob('*')):
 if path.is_symlink():raise AssertionError('symlink in evidence '+str(path))
 if not path.is_file() or path==E/'inventory.json.gz':continue
 rel=path.relative_to(OUT).as_posix()
 assert len(rel.encode())<=240 and all(len(part.encode())<=99 for part in path.relative_to(OUT).parts),rel
 files.append({'path':rel,'size':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()})
r={'head':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),'files':files,'totalBytes':sum(r['size'] for r in files),'keptRepairs':[],'runtimeIdenticalToBase':subprocess.run(['git','diff','--quiet','d6f8311','--','js'],cwd=ROOT).returncode==0}
assert r['totalBytes']<200*1024*1024
with gzip.open(E/'inventory.json.gz','wt') as f:json.dump(r,f)
print(json.dumps({k:v for k,v in r.items() if k!='files'}),'files',len(files))
