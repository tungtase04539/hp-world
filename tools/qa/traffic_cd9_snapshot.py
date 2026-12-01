"""Seal an unmeasured local prototype, retaining its complete base-relative patch."""
import argparse, difflib, gzip, json, subprocess
from pathlib import Path
from traffic_cd9_run import ROOT, OUT, SOURCES, save, digest

def seal(label, description):
    source = SOURCES / label
    assert not list((OUT / label).glob('**/*.run.json')), 'Never reseal a measured source'
    files = {str(p.relative_to(source)): digest(p) for p in (source / 'js').rglob('*.js')}
    old_files = set(subprocess.check_output(['git','ls-tree','-r','--name-only','ab6b2ac','js'],cwd=ROOT,text=True).splitlines())
    patch=[]
    for name in sorted(old_files | files.keys()):
        before = subprocess.check_output(['git','show','ab6b2ac:'+name],cwd=ROOT).decode() if name in old_files else ''
        p=source/name;after=p.read_text() if p.exists() else ''
        if before.replace('\r\n','\n') == after.replace('\r\n','\n'):continue
        patch.extend(difflib.unified_diff(before.splitlines(keepends=True),after.splitlines(keepends=True),
            fromfile='a/'+name if name in old_files else '/dev/null',tofile='b/'+name if p.exists() else '/dev/null'))
    manifest=dict(label=label,base='ab6b2ac',description=description,files=files)
    save(source/'manifest.json',manifest);save(OUT/label/'source-manifest.json',manifest)
    with gzip.open(OUT/label/'source.patch.gz','wt') as f:f.write(''.join(patch))
    print(label,len(files),len(patch))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('label');p.add_argument('description');a=p.parse_args();seal(a.label,a.description)
