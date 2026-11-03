"""Export chronological commits and inventory the evidence without archiving assets."""
from common import *
from traffic_cd9_analyze import read
import gzip,stat

assert not subprocess.check_output(['git','status','--porcelain'],cwd=ROOT),'commit the final report before packaging'
head=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
series=subprocess.check_output(['git','format-patch','--stdout',BASE+'..'+head],cwd=ROOT)
with gzip.open(OUT/'continuation/commits.patch.gz','wb') as f:f.write(series)
commits=subprocess.check_output(['git','log','--reverse','--format=%H %s',BASE+'..'+head],cwd=ROOT,text=True)
(OUT/'continuation/commits.txt').write_text(commits)
ledger=read(OUT/'pieces.json')
for row in ledger:
    commit=row['commit']
    if row['status']!='kept' or subprocess.run(['git','cat-file','-e',commit+'^{commit}'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode:continue
    expected=subprocess.check_output(['git','format-patch','-1','--stdout',commit],cwd=ROOT)
    assert any(gzip.open(p,'rb').read()==expected for p in (OUT/'pieces').glob('*.patch.gz')),commit
(OUT/'README.md').write_text('''# TRAFFIC-CD10 evidence

Open the host evidence archive with `node tools/ai/box_codex.mjs --open-evidence <run-folder>`.
Do not extract it with `tar -x`.

`candidate-a/` contains the complete measured composition:54harness cells,
12headline jobs (36area cells), source manifest/patch, all final CPU pairs and
acceptance. `analysis/` contains raw-derived tables and the final conclusion.
`tests/base-git-all.json` and `tests/candidate-a-all.json` are the actual whole
suite comparison; `candidate-a-strict.json` is the strict traffic suite.

`pieces.json` records kept, reverted, rejected and superseded proposals.
`pieces/` contains individual genuine continuation format-patches and explicitly
labelled ordinary reconstructed inherited pose/idle diffs. The latter have no
recoverable original Git objects in this box. `continuation/commits.patch.gz`
contains the complete chronological continuation series, including reverts,
starting from the flattened imported root recorded in `export-manifest.json`.
Apply the series to that input; do not apply its repairs a second time from
pieces/. Individual patches are retained for review and host reconstruction.

Every measured source has its own manifest and a CD9-relative source.patch.gz.
Earlier patch metadata and failed/incomplete development logs remain separately
labelled. `continuation/inherited-report.md` is historical context only: its
original raw CD10 outputs were not imported and are not current evidence.

The frozen plan, observer and attached live/CD8/CD9 baselines are unchanged.
Container-only reproduction tools are in `tools/qa/cd10/` in the repository.
No runtime assets or dependency code are included in this evidence export.
''')
files=[]
for p in sorted(OUT.rglob('*')):
    if p.name=='export-manifest.json':continue
    mode=p.lstat().st_mode
    assert stat.S_ISDIR(mode) or stat.S_ISREG(mode),p
    if not p.is_file():continue
    relative=str(p.relative_to(OUT))
    assert len(relative.encode())<=240 and all(len(part.encode())<=99 for part in Path(relative).parts),relative
    files.append({'path':relative,'bytes':p.stat().st_size,'sha256':digest(p)})
total=sum(r['bytes'] for r in files)
assert total<300*1024*1024,total
save(OUT/'export-manifest.json',{'inputRoot':BASE,'finalCommit':head,'files':files,'fileCount':len(files),'uncompressedTotalBytes':total})
print({'finalCommit':head,'files':len(files),'evidenceMiB':round(total/1048576,2),'continuationCommits':len(commits.splitlines())})
