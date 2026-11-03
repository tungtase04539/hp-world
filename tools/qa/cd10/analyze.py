"""CD10 gates: D is a three-seed mean; whole tests compare actual base names."""
from common import *
from traffic_cd9_analyze import read,summary,live_summary,compare as old_compare,key
import argparse,json

def compare(a,b):
    r=old_compare(a,b)
    r['oneSeedDProbes']=[c for c in r['gateWorse'] if c['metric'].startswith('D.')]
    r['gateWorse']=[c for c in r['gateWorse'] if not c['metric'].startswith('D.')]
    save(OUT/f'AB-{a["label"]}-{b["label"]}.json.gz',r)
    return r

def tests(base=BASE_TESTS,final='final-all'):
    a=read(OUT/'tests'/f'{base}.json');b=read(OUT/'tests'/f'{final}.json')
    old=set(a['failures']);new=set(b['failures'])
    old_files={r['file'] for r in a['records']};new_files={r['file'] for r in b['records']}
    r={'base':base,'final':final,'complete':a['complete'] and b['complete'],
       'new':sorted(new-old),'inherited':sorted(new&old),'resolved':sorted(old-new),
       'missingBaseFiles':sorted(old_files-new_files),'baseCounts':a['counts'],'finalCounts':b['counts']}
    r['pass']=r['complete'] and bool(old_files) and not r['new'] and not r['missingBaseFiles'];save(OUT/'analysis/test-comparison.json',r);return r

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('mode',choices=['baselines','compare','tests']);p.add_argument('labels',nargs='*');a=p.parse_args()
    if a.mode=='baselines':
        rows=[live_summary(),summary('cd8',ATTACH/'cd8/src-own'),summary('cd9',ATTACH/'cd9/src-own')]
        print([{k:len(r[k]) for k in ['harness','headline']} for r in rows])
    elif a.mode=='tests':
        r=tests(*a.labels);print({k:len(v) if isinstance(v,list) else v for k,v in r.items()})
    else:
        for l in a.labels:
            if l not in ['live','cd8','cd9']:summary(l)
        r=compare(*[read(OUT/l/'summary.json.gz') for l in a.labels]);print({k:v if k=='counts' else len(v) for k,v in r.items() if k in ['counts','changes','gateWorse','oneSeedDProbes','DMeanFailures']})
