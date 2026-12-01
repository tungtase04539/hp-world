"""One discarded LCG draw at N seconds, once per traffic instance."""
import argparse, gzip, json, shutil, subprocess
from shared import ROOT, OUT, SOURCES, save, digest, verify_snapshot

p = argparse.ArgumentParser(description=__doc__)
p.add_argument('seconds', type=int, choices=[300, 450])
a = p.parse_args()
base = SOURCES / 'base-repro'
verify_snapshot(base)
label = f'null-{a.seconds}'
source = SOURCES / label
assert not source.exists(), f'Already created: {source}'
shutil.copytree(base / 'js', source / 'js')
path = source / 'js/traffic.js'
code = path.read_text()
anchor = '    logicMs += elapsed * 1000;\n'
assert code.count(anchor) == 1
code = code.replace(anchor, anchor + f'    if(logicMs>={a.seconds}*1000&&logicMs-elapsed*1000<{a.seconds}*1000)rnd();\n')
path.write_text(code)
manifest = {'label': label, 'base': 'base-repro', 'seconds': a.seconds,
            'files': {str(p.relative_to(source)): digest(p) for p in (source / 'js').rglob('*.js')}}
save(source / 'manifest.json', manifest)
save(OUT / label / 'source-manifest.json', manifest)
patch = subprocess.run(['git', 'diff', '--no-index', '--', str(base / 'js/traffic.js'), str(path)], capture_output=True)
assert patch.returncode == 1
with gzip.open(OUT / label / 'source.patch.gz', 'wb') as f:
    f.write(patch.stdout)
verify_snapshot(source)
print(source)
