"""E2b replay: all five guards and all four headline jobs, full deterministic fields."""
import sys,gzip,json,argparse,importlib.util
from pathlib import Path
spec=importlib.util.spec_from_file_location('cd12b_reproduce',Path(__file__).resolve().parents[1]/'cd12b/reproduce.py')
prior=importlib.util.module_from_spec(spec);spec.loader.exec_module(prior)
prior.FILES=[f'harness/t{t}-b{b}.json.gz' for t,b in [(3,25),(1,25),(1,10),(3,10),(1,22)]]+[f'matrix-15/t{t}-s{s}{suffix}.json.gz' for t,s in [(3,3),(1,1),(3,2),(1,2)] for suffix in ['', '.diag']]
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--before',default='/work/attach/E2a-in/cd11-final');p.add_argument('--after',default='/work/evidence/base-repro');p.add_argument('--out',default='/work/evidence/e2b/reproduction.json.gz');a=p.parse_args()
 r=prior.compare(Path(a.before),Path(a.after));Path(a.out).parent.mkdir(parents=True,exist_ok=True)
 with gzip.open(a.out,'wt') as f:json.dump(r,f)
 print(json.dumps({'passed':r['passed'],'files':len(r['files']),'different':[v['file'] for v in r['files'] if not v['equal']]}));raise SystemExit(0 if r['passed'] else 1)
