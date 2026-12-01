"""Verify read-only sidecars against the exact replay, preserving all deltas."""
import argparse,gzip,importlib.util,json
from pathlib import Path
spec=importlib.util.spec_from_file_location('prior',Path(__file__).resolve().parents[1]/'cd12b/reproduce.py');prior=importlib.util.module_from_spec(spec);spec.loader.exec_module(prior)
prior.FILES=[f'matrix-15/t{t}-s{s}{suffix}.json.gz' for t,s in [(3,3),(1,1),(3,2),(1,2)] for suffix in ['', '.diag']]
p=argparse.ArgumentParser();p.add_argument('--label',default='base-repro');p.add_argument('--tag',default='v2');a=p.parse_args()
result=prior.compare(Path('/work/evidence')/a.label,Path('/work/evidence')/(a.label+'-attribution-'+a.tag))
out=Path('/work/evidence/e2b')/('attribution-reproduction.json.gz' if a.label=='base-repro' and a.tag=='v2' else a.label+'-'+a.tag+'-reproduction.json.gz')
with gzip.open(out,'wt') as f:json.dump(result,f)
print(json.dumps({'passed':result['passed'],'files':[(r['file'],r['equal'],len(r.get('differences',[]))) for r in result['files']]}))
raise SystemExit(0 if result['passed'] else 1)
