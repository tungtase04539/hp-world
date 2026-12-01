"""Export exact measured JS, verifying manifests before repairing patch metadata."""
from common import *
import json,gzip,subprocess,shutil,tempfile,hashlib
from source_patch import source_diff
base=SOURCES/'base-repro';rows=[]
for manifest in sorted(SOURCES.glob('*/manifest.json')):
    data=json.loads(manifest.read_text());source=manifest.parent
    if 'files' not in data or not (OUT/source.name/'source-manifest.json').exists():continue
    actual={str(p.relative_to(source)):digest(p) for p in (source/'js').rglob('*.js')}
    assert actual==data['files'],source
    origin=SOURCES/data['source'] if data.get('counterfactual') else base
    patch=source_diff(origin,source)
    with tempfile.TemporaryDirectory(prefix='cd11-source-export-',dir='/work') as temporary:
        restored=Path(temporary)
        shutil.copytree(origin/'js',restored/'js')
        if patch:
            result=subprocess.run(['git','apply','-'],cwd=restored,input=patch,capture_output=True)
            assert result.returncode==0,(source,result.stderr)
        rebuilt={str(p.relative_to(restored)):digest(p) for p in (restored/'js').rglob('*.js')}
        assert rebuilt==data['files'],('export does not reconstruct source',source)
    out=OUT/source.name/'source.patch.gz';old=gzip.open(out,'rb').read() if out.exists() else None
    if old!=patch:
        if out.exists():
            previous=out.with_name('source.previous-'+hashlib.sha256(old).hexdigest()[:16]+'.patch.gz')
            if not previous.exists():shutil.copyfile(out,previous)
        with gzip.open(out,'wb') as f:f.write(patch)
    rows.append({'label':source.name,'basis':origin.name,'filesVerified':len(actual),'patchBytes':len(patch),
                 'reconstructedFilesVerified':len(rebuilt),'metadataRepaired':old!=patch,
                 'previousPatchSHA256':hashlib.sha256(old).hexdigest() if old is not None else None,
                 'sourceManifestSHA256':digest(OUT/source.name/'source-manifest.json'),'sha256':digest(out)})
save(OUT/'analysis/source-patch-verification.json',rows)
print(rows)
