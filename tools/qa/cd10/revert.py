"""Revert one measured repair, preserving the chronological notebook ledger."""
from common import *
import argparse,subprocess,gzip
p=argparse.ArgumentParser();p.add_argument('commit');p.add_argument('reason');a=p.parse_args()
notebook=ROOT/'KNOWLEDGE.md';before=notebook.read_text()
subject=subprocess.check_output(['git','show','-s','--format=%s',a.commit],cwd=ROOT,text=True).strip()
r=subprocess.run(['git','revert','--no-commit',a.commit],cwd=ROOT)
unmerged=subprocess.check_output(['git','diff','--name-only','--diff-filter=U'],cwd=ROOT,text=True).splitlines()
assert not [x for x in unmerged if x!='KNOWLEDGE.md'],unmerged
assert r.returncode==0 or unmerged==['KNOWLEDGE.md']
notebook.write_text(before+'\n- **2026-11-01 TRAFFIC-CD10 rejected '+a.commit+':** '+a.reason+'\n')
subprocess.run(['git','add','KNOWLEDGE.md'],cwd=ROOT,check=True)
subprocess.run(['git','diff','--cached','--check'],cwd=ROOT,check=True)
subprocess.run(['git','commit','-m','Revert "'+subject+'"','-m','This reverts commit '+a.commit+'. '+a.reason],cwd=ROOT,check=True)
with gzip.open(OUT/'pieces'/('revert-'+a.commit+'.patch.gz'),'wb') as f:f.write(subprocess.check_output(['git','format-patch','-1','--stdout'],cwd=ROOT))
