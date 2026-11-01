"""Export exact measured JS, verifying manifests before repairing patch metadata."""
from common import *
import json,gzip,subprocess,shutil
base=SOURCES/'base-repro';rows=[]
for manifest in sorted(SOURCES.glob('*/manifest.json')):
    data=json.loads(manifest.read_text());source=manifest.parent
    if 'files' not in data or not (OUT/source.name/'source-manifest.json').exists():continue
    actual={str(p.relative_to(source)):digest(p) for p in (source/'js').rglob('*.js')}
    assert actual==data['files'],source
    result=subprocess.run(['git','diff','--no-index','--',str(base/'js'),str(source/'js')],capture_output=True)
    assert result.returncode in (0,1),(source,result.stderr)
    patch=result.stdout.replace((str(base)+'/').encode(),b'').replace((str(source)+'/').encode(),b'')
    out=OUT/source.name/'source.patch.gz';old=gzip.open(out,'rb').read() if out.exists() else None
    if old!=patch:
        if out.exists() and not out.with_name('source.previous.patch.gz').exists():shutil.copyfile(out,out.with_name('source.previous.patch.gz'))
        with gzip.open(out,'wb') as f:f.write(patch)
    rows.append({'label':source.name,'filesVerified':len(actual),'patchBytes':len(patch),'metadataRepaired':old!=patch})
save(OUT/'analysis/source-patch-verification.json',rows)
print(rows)
